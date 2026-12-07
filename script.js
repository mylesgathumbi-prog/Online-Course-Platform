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

// 3. FORM VALIDATION (enrol page)
function setError(id, msg) {
  document.getElementById(id + 'Error').textContent = msg;
  return msg === '';            // true when valid
}
const form = document.getElementById('enrolForm');
if (form) {
  form.addEventListener('submit', e => {
    e.preventDefault();         // stop page reload
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phonePattern = /^(07|01)\d{8}$/;   // Kenyan number
    let ok = true;
    ok = setError('fullName', form.fullName.value.trim().length < 3 ? 'Enter your full name (min 3 letters).' : '') && ok;
    ok = setError('email', !emailPattern.test(form.email.value) ? 'Enter a valid email address.' : '') && ok;
    ok = setError('phone', !phonePattern.test(form.phone.value) ? 'Phone must look like 0712345678.' : '') && ok;
    ok = setError('course', form.course.value === '' ? 'Please choose a course.' : '') && ok;
    ok = setError('terms', !form.terms.checked ? 'You must accept the terms.' : '') && ok;
    const msg = document.getElementById('formMessage');
      if (ok) {
          // save the enrolment so the dashboards can show it
          try {
              const list = JSON.parse(localStorage.getItem('sb_enrolments')) || [];
              list.push({
                  id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                  name: form.fullName.value.trim(),
                  email: form.email.value.trim().toLowerCase(),
                  phone: form.phone.value,
                  course: form.course.value,
                  date: new Date().toISOString().slice(0, 10),
                  status: 'pending',
                  progress: 0
              });
              localStorage.setItem('sb_enrolments', JSON.stringify(list));
          } catch (err) { }
          msg.className = 'success';
      msg.textContent = 'Thank you ' + form.fullName.value.trim() + '! You are enrolled in ' + form.course.value + '.';
      form.reset();
    } else {
      msg.className = '';
      msg.textContent = '';
    }
  });
}
