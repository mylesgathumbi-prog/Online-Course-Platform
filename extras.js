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