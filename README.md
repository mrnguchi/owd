# Outlet Wholesale Distributors

Standalone Next.js 16 App Router application with React and SQLite on Node.js 24. The original Laravel project is the migration source in the Desktop projects folder.

## Run locally

From this directory:

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open http://127.0.0.1:3188. Set a unique recovery administrator password of at least 16 characters in `.env.local` to enable sign-in at http://127.0.0.1:3188/admin. Leave the email field empty for the recovery administrator. For a production-mode preview, stop the development server and run `npm run build` followed by `npm start`.

## Data sources

The bundled Laravel `database/outlet/catalog.json` contains 110 products and related public data. `database/outlet/schema.sql` and `database/outlet/schema-mariadb.sql` define the original tables. The project folder does not contain a database file or a transactional SQL dump. The configured login was rejected by the running local MariaDB service.

On first use the new app seeds `data/outlet.sqlite` from `content/catalog.json`. This database holds products, posts, carts, orders, coupons, appointments, payments, email and admin sessions. Existing SQLite databases receive new tables at startup. Use `OUTLET_DATA_DIR` to choose a persistent data directory. Use a SQLite-consistent backup method, including the journal state if the app remains open. Existing Laravel customers, orders, coupons, appointments, accounts and payment settings require an authorized database export to migrate.

The seed command `node scripts/import-catalog.mjs <Laravel-project-path>` refreshes public catalog content for new databases. Lots with no photo in the supplied files use the site's existing placeholder. Public buying guides and legacy redirects are available in `content/legacy-routes.json`.

## Checkout and appointments

Coupons support fixed amounts, percentages, activity flags, UTC validity windows, minimum subtotals and usage limits. Checkout rechecks the code and increments usage in the order transaction. The original $50-per-unit minimum applies after discounts. Buyer offers are saved for manual review. Standard U.S. freight carries no checkout shipping fee. Export coordination requires review before hosted payment.

Eligible lots have at least 12 units in stock. The calendar uses the Laravel schedule of Pacific time, weekdays from 9 a.m. to 5 p.m., 50-minute slots, and 45 hours' lead time. Selecting a time puts the single lot into checkout. Successful order placement holds the slot for two hours. Payment confirmation confirms the appointment. Orders below $600 require full payment, and orders at $600 or more require a 35% deposit. Late settlement requires manual review before fulfillment. Admin can review appointments and record manual payment for an active hold.

## PayMeGate and email

PayMeGate stays disabled in the local preview. To enable it, set a public HTTPS `SITE_URL`, `PAYMEGATE_ENABLED=true`, the merchant API key, and the matching webhook signing secret. Set the merchant webhook URL to `/webhooks/paymegate` on that origin. Optional `PAYMEGATE_METHOD_KEYS` restricts hosted methods. Checkout creates a hosted payment session and the webhook verifies settlement against the local order, amount and currency. If session creation returns an ambiguous result, look up the order in the merchant dashboard before creating another payment. The production merchant account and webhook delivery have not been tested. See the [PayMeGate merchant API](https://auth.paymegate.com/developers/api).

The mail worker delivers queued order receipts, admin notices, payment receipts with PDF attachments, and fulfillment notices. Set `MAIL_ENABLED=true`, `ORDER_EMAIL_ADMIN`, and the SMTP values, then schedule `npm run mail:send` from this directory. The admin email view shows delivery state. Entries flagged for review or interrupted while sending should be confirmed with the SMTP provider before being retried. Tests used a mock transport. No live messages were sent.

## Port status

The app includes the storefront, catalog, cart, checkout, orders, warehouse scheduling, coupons, hosted PayMeGate, order email, product and blog administration, primary legacy redirects, product feeds and sitemaps. The environment administrator can create named administrator accounts and revoke access. The message inbox supports chat notes and closing conversations. Remaining Laravel parity includes the installer, the broader role and permission model, product bulk and scrape imports, managed scripts, advanced settings and payment-method editing, some checkout fields, and archive or asset routes outside the imported redirects.

The original Laravel project, database service and live site were not modified. Indexing is disabled by default. Set `ALLOW_INDEXING=true` and configure the public HTTPS origin when ready for launch.

