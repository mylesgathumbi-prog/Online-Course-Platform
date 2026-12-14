// SkillBridge Academy - tiny backend for M-Pesa (Safaricom Daraja) STK Push.
// Run:  node server/server.js   then open http://localhost:3000
// Needs Node 18+ (built-in fetch). No npm install needed.
const http = require('http'), fs = require('fs'), path = require('path');

// ---- read settings from server/.env ----
const env = {};
try {
  fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach(l => {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !l.trim().startsWith('#')) env[m[1]] = m[2];
  });
} catch (e) { /* no .env yet */ }
const cfg = k => process.env[k] || env[k] || '';
const BASE = cfg('DARAJA_BASE') || 'https://sandbox.safaricom.co.ke';
const SHORTCODE = cfg('SHORTCODE') || '174379';
const PORT = Number(cfg('PORT')) || 3000;

// Fees live HERE so a student cannot change the price from the browser
const FEES = { 'HTML & CSS Basics': 2000, 'JavaScript Essentials': 3000, 'Python Programming': 4000,
               'React Fundamentals': 5500, 'Machine Learning': 8000 };

const payments = {};        // CheckoutRequestID -> { status, amount, phone, course, receipt, ... }
const FILE = path.join(__dirname, 'payments.json');
try { Object.assign(payments, JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch (e) { }
const persist = () => { try { fs.writeFileSync(FILE, JSON.stringify(payments, null, 2)); } catch (e) { } };

// ---- Daraja helpers ----
async function token() {
  const auth = Buffer.from(cfg('CONSUMER_KEY') + ':' + cfg('CONSUMER_SECRET')).toString('base64');
  const r = await fetch(BASE + '/oauth/v1/generate?grant_type=client_credentials', { headers: { Authorization: 'Basic ' + auth }, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) { console.log('TOKEN FAILED, HTTP', r.status, JSON.stringify(j));
    throw new Error('Could not get Daraja token - check CONSUMER_KEY / CONSUMER_SECRET in server/.env'); }
  return j.access_token;
}
const stamp = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const password = ts => Buffer.from(SHORTCODE + cfg('PASSKEY') + ts).toString('base64');
async function daraja(pathname, body) {
  const r = await fetch(BASE + pathname, { method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await r.text();
  console.log('DARAJA', pathname, 'HTTP', r.status, text.slice(0, 400));      // see exactly what Safaricom said
  try { return JSON.parse(text); }
  catch (e) { return { errorMessage: 'Safaricom replied HTTP ' + r.status + ': ' + (text.slice(0, 150) || '(empty answer)') }; }
}

// ---- API handlers ----
async function pay({ phone, course }) {
  if (!/^254(7\d{8}|1[01]\d{7})$/.test(phone || '')) return [400, { error: 'Invalid phone. Use 2547XXXXXXXX.' }];
  if (!FEES[course]) return [400, { error: 'Unknown course.' }];
  const amount = Number(cfg('TEST_AMOUNT')) || FEES[course];      // TEST_AMOUNT=1 while testing real money!
  const ts = stamp();
  const j = await daraja('/mpesa/stkpush/v1/processrequest', {
    BusinessShortCode: SHORTCODE, Password: password(ts), Timestamp: ts, TransactionType: 'CustomerPayBillOnline',
    Amount: amount, PartyA: phone, PartyB: SHORTCODE, PhoneNumber: phone,
    CallBackURL: cfg('CALLBACK_URL') || 'https://example.com/api/callback',
    AccountReference: 'SkillBridge', TransactionDesc: 'Course fee: ' + course });
  if (j.ResponseCode !== '0')
    return [502, { error: (j.errorCode ? j.errorCode + ': ' : '') + (j.errorMessage || j.ResponseDescription || 'Safaricom sent no details (sandbox may be down - try again).') }];
  payments[j.CheckoutRequestID] = { status: 'pending', amount, phone, course, created: new Date().toISOString() };
  persist();
  return [200, { checkoutId: j.CheckoutRequestID, amount, message: j.CustomerMessage }];
}
async function status(id) {
  const p = payments[id];
  if (!p) return [404, { error: 'Unknown payment.' }];
  if (p.status === 'pending') {                       // ask Safaricom (works without a public callback URL)
    const ts = stamp();
    const j = await daraja('/mpesa/stkpushquery/v1/query', { BusinessShortCode: SHORTCODE, Password: password(ts), Timestamp: ts, CheckoutRequestID: id });
    if (j.ResultCode !== undefined && String(j.ResultCode) !== '4999') {      // 4999 = "still under processing": keep waiting
      p.status = String(j.ResultCode) === '0' ? 'paid' : 'failed';
      p.code = String(j.ResultCode);
      p.reason = j.ResultDesc; p.finished = new Date().toISOString(); persist();
    }                                                   // no ResultCode yet = customer has not answered
  }
  return [200, { status: p.status, amount: p.amount, receipt: p.receipt || null, reason: p.reason || null,
                 code: p.code || null, sandbox: BASE.includes('sandbox') }];
}
// Safaricom calls this when the customer pays/cancels (needs a public https URL, e.g. ngrok)
function callback(body) {
  const cb = (((body || {}).Body || {}).stkCallback) || {};
  const p = payments[cb.CheckoutRequestID];
  if (p) {
    p.status = cb.ResultCode === 0 ? 'paid' : 'failed'; p.reason = cb.ResultDesc; p.finished = new Date().toISOString();
    ((cb.CallbackMetadata || {}).Item || []).forEach(i => { if (i.Name === 'MpesaReceiptNumber') p.receipt = i.Value; });
    persist();
  }
  return [200, { ResultCode: 0, ResultDesc: 'Accepted' }];
}
// Reverse a payment through Daraja (needs INITIATOR_NAME + SECURITY_CREDENTIAL in .env and the M-Pesa receipt code)
async function reverse({ receipt, amount }) {
  if (!cfg('INITIATOR_NAME') || !cfg('SECURITY_CREDENTIAL')) return [501, { error: 'Reversal is not set up: add INITIATOR_NAME and SECURITY_CREDENTIAL to server/.env.' }];
  if (!/^[A-Z][A-Z0-9]{9}$/.test(receipt || '')) return [400, { error: 'Enter the 10-character M-Pesa receipt code.' }];
  const url = cfg('CALLBACK_URL') ? cfg('CALLBACK_URL').replace('/api/callback', '/api/reversal-result') : 'https://example.com/api/reversal-result';
  const j = await daraja('/mpesa/reversal/v1/request', { Initiator: cfg('INITIATOR_NAME'), SecurityCredential: cfg('SECURITY_CREDENTIAL'),
    CommandID: 'TransactionReversal', TransactionID: receipt, Amount: Number(amount), ReceiverParty: SHORTCODE,
    RecieverIdentifierType: '11', ResultURL: url, QueueTimeOutURL: url, Remarks: 'Course payment reversal', Occasion: 'Test' });
  return j.ResponseCode === '0' ? [200, { ok: true, message: j.ResponseDescription }] : [502, { error: j.errorMessage || j.ResponseDescription || 'Reversal failed.' }];
}

// ---- tiny web server: API + the website files ----
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.md': 'text/plain' };
const send = (res, [code, obj]) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
const readBody = req => new Promise(ok => { let d = ''; req.on('data', c => d += c); req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch (e) { ok({}); } }); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'POST' && url.pathname === '/api/pay') return send(res, await pay(await readBody(req)));
    if (req.method === 'GET' && url.pathname.startsWith('/api/pay/status/')) return send(res, await status(decodeURIComponent(url.pathname.split('/').pop())));
    if (req.method === 'POST' && url.pathname === '/api/callback') return send(res, callback(await readBody(req)));
    if (req.method === 'POST' && url.pathname === '/api/reverse') return send(res, await reverse(await readBody(req)));
    if (req.method === 'POST' && url.pathname === '/api/reversal-result') { console.log('Reversal result:', JSON.stringify(await readBody(req))); return send(res, [200, { ResultCode: 0 }]); }
    // static files (never serve the server folder or dotfiles)
    let rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT) || /(^|[\\/])(server|\.[^\\/]*)([\\/]|$)/.test(path.relative(ROOT, file))) { res.writeHead(404); return res.end('Not found'); }
    fs.readFile(file, (e, data) => {
      if (e) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(data);
    });
  } catch (e) { send(res, [500, { error: e.message }]); }
}).listen(PORT, () => console.log('SkillBridge running at http://localhost:' + PORT + '  (M-Pesa: ' + BASE + ', shortcode ' + SHORTCODE + ')'));
