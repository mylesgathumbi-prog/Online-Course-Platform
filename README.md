# Online-Course-Platform
A site listing short courses with instructors and an enrollment page searching and filtering courses by level showing and hiding course outline; validating enroll form


## Setup notes
- **Approval email:** in EmailJS create a 2nd template. Set *To Email* = `{{to_email}}`, Subject = `Your enrolment is approved`,
  body uses `{{to_name}}`, `{{course}}`, `{{amount}}`, `{{mpesa_code}}`. Paste its ID in `config.js` (`APPROVAL_TEMPLATE`).
- **Admin login:** details are read from `data/admin.json` (email `admin@skillbridge.com`, password `admin123` - stored as a SHA-256 hash).
  Run the site through a local server (e.g. Live Server) so the JSON file can be fetched.
- **Payment:** sandbox simulation of M-Pesa STK Push; real money needs a backend calling Safaricom Daraja.
- **Instructor photos:** replace `images/instructor1-3.svg` with real photos (same names, or edit `src` in `instructors.html`).
- **Test mode:** `config.js` has `PAYMENT_TEST_MODE`. When true the student can enter any amount (e.g. KES 1) and admin can reverse it later with *Reverse payment*.
- **Real M-Pesa prompt:** see `server/README.md`. Switch with `PAYMENT_MODE` in `config.js`.
