// 1. SEARCH + LEVEL FILTER (courses page)
const search = document.getElementById('search');
const level = document.getElementById('level');
function filterCourses() {
  const q = search.value.toLowerCase();
  const l = level.value;
  document.querySelectorAll('#courseTable tbody tr').forEach(row => {
    const matchName = row.cells[0].textContent.toLowerCase().includes(q);
    const matchLevel = l === 'all' || row.dataset.level === l;
    row.style.display = matchName && matchLevel ? '' : 'none';
  });
}
if (search) {
  search.addEventListener('input', filterCourses);
  level.addEventListener('change', filterCourses);
}

// 2. ACCORDION (course outlines)
document.querySelectorAll('.accordion-btn').forEach(btn => {
  btn.addEventListener('click', () => btn.nextElementSibling.classList.toggle('open'));
});

// 3. FORM VALIDATION + PAYMENT (enrol page)
// An enrolment is only saved AFTER payment is confirmed.
function setError(id, msg) {
  document.getElementById(id + 'Error').textContent = msg;
  return msg === '';            // true when valid
}
const form = document.getElementById('enrolForm');
if (form) {
  const msg = document.getElementById('formMessage');
  const payBox = document.getElementById('payBox');
  let pending = null;           // enrolment waiting for payment

  // keep only digits and + while typing the phone numbers
  ['phone', 'mpesaPhone'].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('input', () => { el.value = el.value.replace(/[^\d+]/g, ''); });
  });

  // STEP 1: validate the enrol form, then show the payment box
  form.addEventListener('submit', e => {
    e.preventDefault();
    msg.className = ''; msg.textContent = '';
    const phone = cleanPhone(form.phone.value);
    const email = form.email.value.trim().toLowerCase();
    let ok = true;
    ok = setError('fullName', form.fullName.value.trim().length < 3 ? 'Enter your full name (min 3 letters).' : '') && ok;
    ok = setError('email', !EMAIL_RE.test(email) ? 'Enter a valid email address, e.g. name@gmail.com.' : '') && ok;
    ok = setError('phone', !phone ? 'Phone must look like 0712345678 or 0112345678.' : '') && ok;
    ok = setError('course', form.course.value === '' ? 'Please choose a course.' : '') && ok;
    ok = setError('terms', !form.terms.checked ? 'You must accept the terms.' : '') && ok;
    if (!ok) { payBox.hidden = true; return; }

    // block double enrolment in the same course
    const exists = getEnrolments().some(x => x.email === email && x.course === form.course.value);
    if (exists) { setError('course', 'You are already enrolled in this course.'); return; }

    pending = { name: form.fullName.value.trim(), email, phone, course: form.course.value };
    const fee = feeOf(pending.course);
    document.getElementById('payInfo').textContent = 'You are enrolling in ' + pending.course + '. Fee: KES ' + fee.toLocaleString() + '.';
    document.getElementById('mpesaPhone').value = phone;
    document.getElementById('payAmount').value = fee;     // pre-filled, but the student can change it
    setError('payAmount', '');
    document.getElementById('codeStep').hidden = true;
    payBox.hidden = false;
    payBox.scrollIntoView({ behavior: 'smooth' });
  });

  const DARAJA = typeof PAYMENT_MODE !== 'undefined' && PAYMENT_MODE === 'daraja';   // set in config.js
  const testMode = typeof PAYMENT_TEST_MODE !== 'undefined' && PAYMENT_TEST_MODE;
  const payBtn = document.getElementById('payBtn');

  // Save the paid enrolment (called only after payment is confirmed)
  function finishEnrolment(code, amount, extra) {
    const payments = getPayments();
    if (payments.some(p => p.code === code)) { setError('mpesaCode', 'This code was already used.'); return false; }
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    payments.push(Object.assign({ code, enrolmentId: id, phone: pending.mpesaPhone, amount, fee: feeOf(pending.course),
                    status: 'paid', date: new Date().toISOString() }, extra));
    savePayments(payments);
    const list = getEnrolments();
    list.push({ id, name: pending.name, email: pending.email, phone: pending.phone, course: pending.course,
                date: new Date().toISOString().slice(0, 10), status: 'pending', progress: 0,
                payment: Object.assign({ code, amount, fee: feeOf(pending.course), status: 'paid' }, extra) });
    saveEnrolments(list);
    payBox.hidden = true;
    msg.className = 'success';     // (also triggers the admin alert email in extras.js)
    msg.textContent = 'Payment received! Thank you ' + pending.name + '. Your enrolment in ' + pending.course +
                      ' is awaiting admin approval. We will email you at ' + pending.email + '.';
    form.reset(); pending = null;
    return true;
  }

  // show / hide the "type your M-Pesa code" box
  function showCodeBox(show) {
    ['mpesaCode', 'confirmBtn'].forEach(id => { document.getElementById(id).style.display = show ? '' : 'none'; });
    document.querySelector('label[for="mpesaCode"]').style.display = show ? '' : 'none';
    document.getElementById('mpesaCodeError').textContent = '';
  }
  // Sandbox only: Safaricom accepted the request but its test system cannot finish the payment
  const SANDBOX_OK = typeof SANDBOX_FALLBACK !== 'undefined' && SANDBOX_FALLBACK;
  function sandboxFallback(info, amount, checkoutId) {
    pending.amount = amount; pending.sandboxUnconfirmed = true; pending.checkoutId = checkoutId;
    info.textContent = 'Sandbox test: Safaricom accepted the payment request for KES ' + amount.toLocaleString() +
      ' but its test system cannot complete payments. To continue the demo, type a test code (10 letters/numbers, e.g. TEST123456) below.';
    showCodeBox(true);
  }

  // STEP 2: send the M-Pesa prompt
  payBtn.addEventListener('click', async () => {
    const mp = cleanPhone(document.getElementById('mpesaPhone').value);
    const amountInput = document.getElementById('payAmount');
    const fee = feeOf(pending.course);
    const amount = DARAJA ? fee : Number(amountInput.value);     // real mode: always the full fee
    let ok = true;
    ok = setError('mpesaPhone', mp ? '' : 'Enter a valid M-Pesa number, e.g. 0712345678.') && ok;
    ok = setError('payAmount',
      !Number.isInteger(amount) || amount < 1 ? 'Enter a whole amount of at least KES 1.' :
      (!testMode && amount < fee ? 'Amount must be at least the course fee: KES ' + fee.toLocaleString() + '.' : '')) && ok;
    if (!ok) return;
    pending.mpesaPhone = mp;
    const info = document.getElementById('codeInfo');

    if (!DARAJA) {                       // ---- simulation: type the code yourself ----
      info.textContent = 'A payment prompt for KES ' + amount.toLocaleString() + ' was sent to ' + mp +
        '. Enter your M-Pesa PIN, then type the confirmation code from the M-Pesa SMS below.';
      document.getElementById('codeStep').hidden = false;
      pending.amount = amount;
      return;
    }

    // ---- real mode: ask the server to send the STK push, then wait for the result ----
    payBtn.disabled = true; info.textContent = 'Sending the M-Pesa prompt to ' + mp + '...';
    document.getElementById('codeStep').hidden = false;
    showCodeBox(false);
    try {
      const r = await fetch('/api/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify({ phone: mp, course: pending.course }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Payment request failed.');
      info.textContent = 'Check your phone: enter your M-Pesa PIN to pay KES ' + j.amount.toLocaleString() + '. Waiting for confirmation...';
      for (let n = 0; n < 30; n++) {                          // wait up to about 90 seconds
        await new Promise(res => setTimeout(res, 3000));
        const s = await (await fetch('/api/pay/status/' + encodeURIComponent(j.checkoutId))).json();
        if (s.status === 'paid') {
          finishEnrolment(s.receipt || j.checkoutId, s.amount, { checkoutId: j.checkoutId, receiptKnown: !!s.receipt });
          payBtn.disabled = false; return;
        }
        if (s.status === 'failed') {
          // 1037 = no answer, 1025 = could not deliver the prompt: normal in the sandbox
          if (s.sandbox && SANDBOX_OK && ['1037', '1025'].includes(String(s.code))) { sandboxFallback(info, s.amount, j.checkoutId); payBtn.disabled = false; return; }
          throw new Error('Payment not completed: ' + (s.reason || 'cancelled'));
        }
      }
      if (SANDBOX_OK) { const s2 = await (await fetch('/api/pay/status/' + encodeURIComponent(j.checkoutId))).json();
        if (s2.sandbox) { sandboxFallback(info, j.amount, j.checkoutId); payBtn.disabled = false; return; } }
      throw new Error('No answer from your phone. Please try again.');
    } catch (err) {
      info.textContent = ''; setError('mpesaPhone', err.message === 'Failed to fetch'
        ? 'Payment server is not running. Start it with: node server/server.js' : err.message);
      document.getElementById('codeStep').hidden = true;
    }
    payBtn.disabled = false;
  });

  // STEP 3 (simulation only): confirm with the typed M-Pesa code
  document.getElementById('confirmBtn').addEventListener('click', () => {
    const code = document.getElementById('mpesaCode').value.trim().toUpperCase();
    if (!setError('mpesaCode', MPESA_CODE_RE.test(code) ? '' : 'Code must be 10 letters/numbers, e.g. QGH7XYZ123.')) return;
    finishEnrolment(code, pending.amount, pending.sandboxUnconfirmed ? { sandboxUnconfirmed: true, checkoutId: pending.checkoutId } : {});
  });
}
