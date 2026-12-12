# Cloudflare Pages deployment (static)

1. Connect `LonwaboMMMS/srdm` to Cloudflare Pages.
2. Set the root directory to `/`.
3. Leave the build command empty.
4. Set the build output directory to `public`.
5. Deploy.

This version intentionally contains no D1, R2, Wrangler configuration or Pages Functions. Do not add database bindings for this deployment.

The storefront is a static frontend. Accounts, payment processing, recurring billing, order storage, email and protected downloads are not connected yet.
