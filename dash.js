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

// ---------- VALIDATION (shared) ----------
// Email: name@domain.tld (tld at least 2 letters)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
// Kenyan phone: 07XXXXXXXX, 01XXXXXXXX, +2547XXXXXXXX, 2547XXXXXXXX
const PHONE_RE = /^(?:\+254|254|0)(7\d{8}|1[01]\d{7})$/;
// returns 2547XXXXXXXX (format M-Pesa expects) or null when invalid
function cleanPhone(input) {
    const p = String(input).replace(/[\s-]/g, '');
    return PHONE_RE.test(p) ? '254' + p.replace(/^(\+254|254|0)/, '') : null;
}
// M-Pesa confirmation code: 10 characters, e.g. QGH7XYZ123
const MPESA_CODE_RE = /^[A-Z][A-Z0-9]{9}$/;
const feeOf = name => (COURSES.find(c => c.name === name) || { fee: 0 }).fee;

// ---------- PAYMENTS (sb_payments) ----------
const getPayments = () => DB.get('sb_payments', []);
const savePayments = list => DB.set('sb_payments', list);

// ---------- ADMIN LOGIN (details come from data/admin.json) ----------
// Used only if the JSON file cannot be loaded (e.g. page opened with file://)
const ADMIN_FALLBACK = { name: 'Site Admin', email: 'admin@skillbridge.com',
    passwordHash: '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9' };
async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function loadAdmin() {
    try {
        const r = await fetch('data/admin.json', { cache: 'no-store' });
        if (!r.ok) throw new Error('not found');
        return await r.json();
    } catch (e) { return ADMIN_FALLBACK; }
}
// true when email + password match the admin in the JSON file
async function adminLogin(email, password) {
    const admin = await loadAdmin();
    const hash = await sha256(password);          // we compare hashes, never plain passwords
    if (email.trim().toLowerCase() !== admin.email.toLowerCase() || hash !== admin.passwordHash) return false;
    DB.set('sb_session', { role: 'admin', name: admin.name, email: admin.email });   // no password stored
    return true;
}
