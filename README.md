# Shop Reverb Daily Media

Static multipage storefront for Reverb Daily Media (Pty) Ltd, with Cloudflare Pages Functions for server-side customer sessions.

## Cloudflare Pages

- Repository: `LonwaboMMMS/srdm`
- Build command: leave blank
- Build output directory: `public`
- Production domain: `https://shop.reverbdailymedia.co.za`

The root `wrangler.toml` binds the Pages Functions to the existing shared D1 database `reverb-identity-db` using the `DB` binding. It does not create a second database.

## Reverb Identity authentication

Customer credentials, password hashes, email verification and identity sessions are owned by Reverb Identity at `https://identity.reverbdailymedia.co.za`. Shop uses the registered public OIDC client `shop-rdm` with Authorization Code + PKCE (S256).

Shop creates its own opaque, HttpOnly application session after validating the signed ID token. Shop-specific profile metadata and sessions live in the same shared D1 database and reference the central `users.id`. Shop does not store customer passwords or identity refresh tokens.

The registered OIDC callback is `https://shop.reverbdailymedia.co.za/auth/callback`. Preview deployments will not complete OIDC until their callback URLs are separately registered with Reverb Identity.

## One-time shared database setup

Before deploying this branch, apply the Shop-specific schema to the existing `reverb-identity-db` database:

```bash
npx wrangler d1 execute reverb-identity-db --remote --file=shared-db-migrations/0001_shop_identity.sql
```

Do not run the legacy `migrations/` directory against Reverb Identity. It contains the old standalone Shop customer/password schema and category setup, not the shared Identity schema.

## Deployment settings

The Pages project needs the D1 binding:

- Variable name: `DB`
- Database: `reverb-identity-db`
- Database ID: `defe6745-e222-4d82-9793-8becb7d89bb0`

And the Pages environment variable:

- `IDENTITY_ISSUER=https://identity.reverbdailymedia.co.za`

These are also represented in `wrangler.toml`. Do not add any identity private keys or secrets to this repository.

## Current scope

This integration covers shared Reverb account registration/sign-in, verified OIDC callback, Shop application sessions, sign-out and Shop profile metadata. Order processing, payment processing, subscriptions, email notifications and protected downloads remain separate implementation work. Existing legacy customer migrations are retained for reference but must not be applied to the shared database.
