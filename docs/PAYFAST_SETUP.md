# PayFast setup for Shop RDM

Configure these values in Cloudflare Pages > Shop RDM project > Settings > Variables and Secrets, then redeploy.

Secrets:
- PAYFAST_MERCHANT_ID
- PAYFAST_MERCHANT_KEY
- PAYFAST_PASSPHRASE

Non-secret variable:
- PAYFAST_MODE = sandbox

Use credentials from the PayFast Sandbox account while testing. Do not commit credentials to GitHub, put them in frontend JavaScript, or send them in chat.

The integration uses PayFast hosted checkout. The customer is redirected to PayFast; Shop RDM receives the ITN at:
https://shop.reverbdailymedia.co.za/api/payments/payfast/itn

The ITN handler checks the signature, configured merchant ID, PayFast source IP, gross amount against the D1 order total, and PayFast's server-side validation response before marking an order paid. The browser return page is informational only; it never marks an order paid.

After successful sandbox testing, replace the three secrets with the live merchant credentials and set PAYFAST_MODE = live.

Current scope: once-off purchases. Subscription products are deliberately blocked at payment initiation until recurring billing, subscription lifecycle handling, and recurring ITN events are implemented and tested.
