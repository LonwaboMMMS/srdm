# Shop Reverb Daily Media

A multipage digital commerce platform for Reverb Daily Media (Pty) Ltd, built for Cloudflare Pages, Pages Functions, D1 and R2.

## Status
Initial project scaffold. Payment, OAuth, email and production secrets must be configured before live transactions are enabled.

## Architecture
- `public/`: independent HTML documents and shared browser assets.
- `functions/api/`: Cloudflare Pages Functions API.
- `migrations/`: D1 schema migrations.
- `wrangler.toml`: Cloudflare Pages bindings and local development configuration.

## Local development
1. Install Node.js 20+ and Wrangler: `npm install`.
2. Copy `.dev.vars.example` to `.dev.vars` and supply local secrets.
3. Create the D1 database and update `database_id` in `wrangler.toml`.
4. Apply migrations: `npx wrangler d1 migrations apply srdm-db --local`.
5. Run: `npm run dev`.

## Deployment
See `docs/DEPLOYMENT.md` and `docs/INTEGRATIONS.md`. Never commit `.dev.vars`, API secrets, private keys, or production credentials.
