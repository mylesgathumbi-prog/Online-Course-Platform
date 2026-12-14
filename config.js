// Settings you can change without touching the main code
// 1) EmailJS template ID for the "enrolment approved" email
const APPROVAL_TEMPLATE = 'template_5w5limg';   // <- paste your real template ID here
// 2) Test mode (sandbox): student may enter ANY amount (e.g. KES 1) and it counts as paid.
//    Admin can later reverse the payment. Set to false to require the full course fee.
const PAYMENT_TEST_MODE = true;
// 3) Payment mode:
//    'simulation' = student types a made-up M-Pesa code (no real prompt, no money moves)
//    'daraja'     = real STK Push prompt on the phone via the Node server (see server/README.md)
const PAYMENT_MODE = 'daraja';
// 4) Sandbox fallback: Safaricom's SANDBOX cannot complete test payments (it never answers the prompt).
//    true  = in sandbox only, the page lets the student continue with a test code and marks it "sandbox test".
//    false = payment must be confirmed by Safaricom. Never used with a real (production) server.
const SANDBOX_FALLBACK = true;
