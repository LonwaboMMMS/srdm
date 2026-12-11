# Integrations and credentials

## PayFast
Add encrypted Cloudflare secrets: PAYFAST_MERCHANT_ID, PAYFAST_MERCHANT_KEY and PAYFAST_PASSPHRASE. Start with PAYFAST_MODE=sandbox. Set ITN URL to https://YOUR_DOMAIN/api/payfast/itn. Current handler verifies notification signature, merchant, amount, order reference and duplicate provider reference for a once-off order. **Recurring subscription creation, renewal ITNs, cancellation and reconciliation are not yet implemented. Do not sell recurring products live until these are complete and tested.**

## Google OAuth
Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET after creating an OAuth web client. Google login/callback routes are not yet implemented; email/password is the only active authentication flow.

## Email and R2
EMAIL_API_KEY and EMAIL_FROM are placeholders. Transactional email delivery and protected R2 download/upload endpoints remain to be implemented. Bind the R2 bucket as FILES.

## First administrator
Apply the migration, set a high-entropy BOOTSTRAP_SECRET temporarily, then POST full_name, email and a password of at least 14 characters to /api/setup/admin with header x-bootstrap-secret. Remove the secret immediately afterward. The endpoint refuses a second admin.

Never expose secrets in browser JavaScript or commit real credentials.