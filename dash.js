// Shared helpers for login + dashboards (data lives in the browser's localStorage)
const DB = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
const session = () => DB.get('sb_session', null);
function requireRole(role) {
    const s = session();
    if (!s || s.role !== role) { location.href = 'login.html'; return null; }
    return s;
}
function logout() { try { localStorage.removeItem('sb_session'); } catch (e) { } location.href = 'login.html'; }
// escape user text before putting it in innerHTML
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COURSES = [
    { name: 'HTML & CSS Basics', level: 'Beginner', fee: 2000 },
    { name: 'JavaScript Essentials', level: 'Beginner', fee: 3000 },
    { name: 'Python Programming', level: 'Intermediate', fee: 4000 },
    { name: 'React Fundamentals', level: 'Intermediate', fee: 5500 },
    { name: 'Machine Learning', level: 'Advanced', fee: 8000 }
];
const getEnrolments = () => DB.get('sb_enrolments', []);
const saveEnrolments = list => DB.set('sb_enrolments', list);