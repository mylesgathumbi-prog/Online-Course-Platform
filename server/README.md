# Real M-Pesa prompt (STK Push) - setup

The website can send a real M-Pesa payment prompt to the student's phone through Safaricom's **Daraja** API.
A small Node server does this (the secret keys must never sit in the browser).

## One-time setup
1. Install **Node.js 18 or newer** (check with `node -v`).
2. Create a free account at https://developer.safaricom.co.ke and create an app. Copy the **Consumer Key** and **Consumer Secret**.
   On the "Lipa na M-Pesa Online" simulator page copy the **Passkey** (sandbox shortcode is 174379).
3. Copy `server/.env.example` to `server/.env` and fill in `CONSUMER_KEY`, `CONSUMER_SECRET`, `PASSKEY`.
4. In `config.js` change `PAYMENT_MODE` to `'daraja'`.

## Run
```
node server/server.js
```
Open **http://localhost:3000** (use this address, not the file path). Enrol -> a prompt appears on the phone -> enter the PIN -> the site confirms and saves the enrolment.

## Testing safely
- `TEST_AMOUNT=1` in `.env` charges KES 1 instead of the course fee. Remove that line to charge the full fee.
- The fee is decided by the **server** (`FEES` in `server.js`), not by the browser.
- In the Daraja **sandbox** no real money moves. With a real paybill/till (production) real money moves: test with KES 1.

## Receipt code and reversals
- The status check confirms payment without a public address. The M-Pesa **receipt code** only arrives through Safaricom's callback,
  so set `CALLBACK_URL` to a public https address (e.g. from ngrok) + `/api/callback` if you want it saved automatically.
- Admin -> **Reverse payment** calls `/api/reverse`. It needs `INITIATOR_NAME` and `SECURITY_CREDENTIAL` in `.env`
  (from the Daraja test-credentials page) and the receipt code (the admin is asked for it if it was not received).
  Real reversals depend on Safaricom's rules and your shortcode's permissions.

## Never upload `.env` to GitHub (it is already listed in `.gitignore`).
