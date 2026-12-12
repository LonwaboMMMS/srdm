# Shop Reverb Daily Media

Static multipage storefront for Reverb Daily Media (Pty) Ltd.

## Current deployment mode
This repository is currently configured as a **static Cloudflare Pages site**. It has no database, server functions, migrations, Wrangler configuration or server-side integrations.

## Cloudflare Pages
- Repository: `LonwaboMMMS/srdm`
- Root directory: `/`
- Build command: leave blank
- Build output directory: `public`

## Current limitations
The storefront pages and styling are retained. Product entries created in the admin interface are stored only in the current browser's local storage. They are not shared between devices or visitors and will not persist as a central catalogue.

Customer accounts, secure admin access, order processing, payment processing, subscriptions, email notifications and protected downloads are intentionally offline. Do not collect payment or customer credentials through this static version.

A backend and database can be selected and connected manually in a later phase.
