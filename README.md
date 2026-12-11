# Shop Reverb Daily Media

Multipage commerce platform foundation for Reverb Daily Media (Pty) Ltd.

## Stack
Cloudflare Pages, Pages Functions, D1, R2, HTML/CSS/JavaScript, PayFast integration scaffolding.

## Structure
- public/: independent HTML pages and shared assets
- functions/api/: server-side API routes
- migrations/: D1 schema
- docs/: deployment and integration setup

## Local setup
1. Install Node.js 20+.
2. Run npm install.
3. Copy .dev.vars.example to .dev.vars and fill local secrets.
4. Create D1 database, set database_id in wrangler.toml.
5. Run npm run db:local.
6. Run npm run dev.

See docs/DEPLOYMENT.md and docs/INTEGRATIONS.md. Recurring PayFast, Google OAuth, transactional email and R2 protected file delivery are not live yet. Do not accept production orders until these are implemented and tested.