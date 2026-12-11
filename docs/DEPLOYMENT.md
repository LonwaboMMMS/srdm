# Cloudflare deployment

1. Create a D1 database named srdm-db and replace database_id in wrangler.toml.
2. Create the R2 bucket srdm-product-files.
3. Connect LonwaboMMMS/srdm to Cloudflare Pages. Root directory is /, output directory is public, build command can be empty.
4. Keep functions/ at repository root so Pages detects the Functions routes.
5. Run npx wrangler d1 migrations apply srdm-db --remote after configuring account/database access.
6. Bind D1 as DB and R2 as FILES in Pages settings.
7. Add encrypted secrets listed in docs/INTEGRATIONS.md.
8. Deploy and verify /api/health.

Do not accept live payments until once-off and recurring PayFast workflows, entitlement delivery, cancellation/refund handling and notification verification have passed end-to-end testing.