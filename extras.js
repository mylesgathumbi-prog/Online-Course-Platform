// ---------- COURSES PAGE ----------
const courseTable = document.getElementById('courseTable');
if (courseTable) {
  // Add an "Enrol" button to every course row
  courseTable.querySelector('thead tr').insertAdjacentHTML('beforeend', '<th>Action</th>');
  courseTable.querySelectorAll('tbody tr').forEach(row => {
    const name = row.cells[0].textContent.trim();
    row.insertAdjacentHTML('beforeend',
      `<td><a class="btn" href="enrol.html?course=${encodeURIComponent(name)}">Enrol</a></td>`);
  });

  // "No results" message for the search and filter
  const note = document.createElement('p');
  note.textContent = 'No courses match your search.';
  note.style.cssText = 'display:none;margin-top:1rem;font-weight:bold;';
  courseTable.after(note);

  const updateNote = () => {
    const anyVisible = [...courseTable.querySelectorAll('tbody tr')]
      .some(r => r.style.display !== 'none');
    note.style.display = anyVisible ? 'none' : 'block';
  };
  document.getElementById('search').addEventListener('input', updateNote);
  document.getElementById('level').addEventListener('change', updateNote);
}

// ---------- ENROL PAGE: preselect the course from the link ----------
const courseSelect = document.getElementById('course');
if (courseSelect) {
  const wanted = new URLSearchParams(location.search).get('course');
  if (wanted) {
    [...courseSelect.options].forEach(o => {
      if (o.value === wanted) courseSelect.value = o.value;
    });
  }
}

// ---------- CONTACT PAGE ----------
(function () {
  const cname = document.getElementById('cname');
  const cemail = document.getElementById('cemail');
  const cmsg = document.getElementById('cmsg');
  if (!cname || !cemail || !cmsg) return;   // not the contact page

  const contactForm = cname.closest('form');
  contactForm.setAttribute('novalidate', ''); // use our messages, not the browser's

  // Add an error line under each field
  [cname, cemail, cmsg].forEach(field => {
    const p = document.createElement('p');
    p.className = 'error';
    p.id = field.id + 'Error';
    field.after(p);
  });

  // Area for the success message
  const result = document.createElement('div');
  contactForm.after(result);

  function showError(field, msg) {
    document.getElementById(field.id + 'Error').textContent = msg;
    return msg === '';   // true when valid
  }

  contactForm.addEventListener('submit', e => {
    e.preventDefault();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    let ok = true;
    ok = showError(cname, cname.value.trim().length < 3 ? 'Enter your name (min 3 letters).' : '') && ok;
    ok = showError(cemail, !emailPattern.test(cemail.value.trim()) ? 'Enter a valid email address.' : '') && ok;
    ok = showError(cmsg, cmsg.value.trim().length < 10 ? 'Message must be at least 10 characters.' : '') && ok;

    if (ok) {
      result.className = 'success';
      result.textContent = 'Thank you ' + cname.value.trim() + '! We have received your message and will reply soon.';
      contactForm.reset();
    } else {
      result.className = '';
      result.textContent = '';
    }
  });
})();

// ---------- DARK MODE TOGGLE ----------
(function () {
  const header = document.querySelector('header');
  if (!header) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-toggle';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    btn.textContent = theme === 'dark' ? '☀ Light' : '🌙 Dark';
    btn.setAttribute('aria-label', 'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode');
  }

  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  if (!saved) {
    saved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  applyTheme(saved);

  btn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  header.appendChild(btn);
})();

// ---------- NAV: Login / Dashboard link ----------
(function () {
    const nav = document.querySelector('header nav');
    if (!nav || nav.querySelector('.auth-link')) return;
    let s = null;
    try { s = JSON.parse(localStorage.getItem('sb_session')); } catch (e) { }
    const a = document.createElement('a');
    a.className = 'auth-link';
    a.href = s ? (s.role === 'admin' ? 'admin.html' : 'student.html') : 'login.html';
    a.textContent = s ? 'Dashboard' : 'Login';
    nav.appendChild(a);
})();

// ---------- ADMIN EMAIL ALERT (EmailJS) ----------
(function () {
  const msg = document.getElementById('formMessage');
  if (!msg || typeof emailjs === 'undefined') return;   // only on the enrol page

  emailjs.init({ publicKey: '0crdkqujaKEw9hYln' });

  let lastSent = null;
  new MutationObserver(() => {
    if (msg.className !== 'success') return;             // only after a valid enrolment
    let list = [];
    try { list = JSON.parse(localStorage.getItem('sb_enrolments')) || []; } catch (e) {}
    const last = list[list.length - 1];
    if (!last || last.id === lastSent) return;           // send each enrolment once
    lastSent = last.id;

    emailjs.send('service_eakfzfo', 'template_o92m6di', {
      name: last.name,
      email: last.email,
      phone: last.phone,
      course: last.course,
      date: last.date
    }).then(
      () => console.log('Admin email sent'),
      err => console.warn('Admin email failed', err)
    );
  }).observe(msg, { attributes: true, childList: true, characterData: true, subtree: true });
})();