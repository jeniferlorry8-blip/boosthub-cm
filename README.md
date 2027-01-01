# BoostHub CM — SMM reseller panel

A Next.js storefront and admin panel for reselling social-media boosting services. Buyers pay in XAF through **MooniePay Mobile Money**; approved payments are sent to the supplier API automatically.

## What is included

- Public catalogue with search, platform filters, quantity limits and live FCFA pricing.
- Checkout with MTN Mobile Money, Orange Money and sandbox demo methods.
- Order tracking by order UUID or checkout email.
- MooniePay HMAC-signed webhook handling plus direct payment verification as a fallback.
- Automatic supplier order creation after a confirmed payment and status polling.
- Admin dashboard, service pricing/active controls, order actions, supplier wallet warnings and settings.
- Isolated Postgres schema: `smm.services`, `smm.orders`, `smm.payments`, `smm.settings`, `smm.sync_logs`.
- A local mock supplier and mock payment mode for testing without real money.

## Local development

```bash
npm install
npm run mock:supplier
# in another terminal
npm run dev
```

Open `http://localhost:3000`. The included `.env.local` points at the mock supplier on port 4000 and leaves MooniePay keys empty, so **Demo mode** is used. Use **Simulate payment approval** on the checkout page.

For a fresh local `.env.local`, copy `.env.example` and set:

```bash
SUPPLIER_API_URL=http://127.0.0.1:4000
SUPPLIER_API_KEY=test-key
ADMIN_EMAIL=admin@local.test
ADMIN_PASSWORD=choose-a-strong-password
```

With `DATABASE_URL` empty, development uses an embedded `pg-mem` database and applies `supabase/migrations/001_init.sql` automatically. This is not a production database.

## Connect a real supplier

The adapter supports standard v2 providers including **SMMLIN**, **SMMExclusive**, **9SMM**, **Jeskie Panel**, and FollowerPanel. For Jeskie Panel's Cameroon Mobile Money account, set:

```bash
SUPPLIER_API_URL=https://jeskieinc.com/api/v2
SUPPLIER_API_KEY=your_supplier_api_key
SUPPLIER_HTTP_MODE=post
```

For another provider, replace the URL with its standard v2 endpoint. During **Sync services**, the app reads the supplier balance currency and normalizes XAF rates to USD using `FX_RATE_USD_XAF`. If the supplier does not identify its currency, set `SUPPLIER_RATE_CURRENCY=USD` or `SUPPLIER_RATE_CURRENCY=XAF` explicitly. Verify the live response before placing real orders.

Then sign in to `/admin`, open **Services & pricing**, and use **Sync services**. The supplier wallet must be pre-funded: each supplier order deducts its true cost from that wallet. Your customer payment remains in your MooniePay account, and the configured markup is your margin. The adapter does not attempt to push money to the supplier for each order.

If you use another Postgres database, apply `supabase/migrations/001_init.sql` first. Alternatively, `scripts/seed-services.mjs` can load the demo catalogue into an existing `DATABASE_URL`.

## Connect MooniePay

1. Create a **Payment** API key pair in the MooniePay dashboard (sandbox is fine for testing).
2. Set `MOONIEPAY_PUBLIC_KEY`, `MOONIEPAY_SECRET_KEY`, and `MOONIEPAY_ENVIRONMENT=sandbox` or `live`.
3. Enable the desired payment method for the application. `momo_cm` is MTN Cameroon; `om_cm` is Orange Cameroon; `mooniepay_demo` is sandbox-only.
4. Register this URL on the Payment API key under **Developer → API Keys**:

   ```text
   https://your-site.example/api/webhooks/mooniepay
   ```

5. Set `NEXT_PUBLIC_SITE_URL` to the public site URL. The webhook must be internet-reachable.
6. Protect the scheduled fallback with a long random `CRON_SECRET`, then call:

   ```text
   GET https://your-site.example/api/cron/sync?secret=YOUR_CRON_SECRET
   ```

   A few times per minute is sufficient for status checks. The browser also verifies pending payments when tracking an order; webhooks remain the primary path.

## Production / Netlify

`netlify.toml` is already configured for the Next.js plugin, `npm run build`, and the `.next` publish directory.

Supabase Edge Function secrets and Netlify environment variables are separate. This Next.js app reads `process.env` at runtime, so for a Netlify deployment set the runtime variables below in Netlify; adding them only to Supabase Secrets does not configure this app.

Set these environment variables in Netlify:

- `DATABASE_URL` — Supabase **Postgres connection string (URI)** from Dashboard → Settings → Database (required in production).
- `SUPPLIER_API_URL`, `SUPPLIER_API_KEY`, `SUPPLIER_HTTP_MODE`, and optionally `SUPPLIER_RATE_CURRENCY`.
- `MOONIEPAY_PUBLIC_KEY`, `MOONIEPAY_SECRET_KEY`, `MOONIEPAY_ENVIRONMENT`, `MOONIEPAY_DEFAULT_METHOD`, and optionally `MOONIEPAY_WEBHOOK_SECRET`.
- `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_SITE_URL`.
- `FX_RATE_USD_XAF`, `DEFAULT_MARKUP_PCT`, `MIN_ORDER_XAF`, `SUPPLIER_LOW_BALANCE_USD`.
- `ADMIN_EMAIL`, a strong `ADMIN_PASSWORD`, and `CRON_SECRET`.

Do not use the demo admin password or mock supplier in production. The app intentionally refuses to start its embedded database when `NODE_ENV=production` and `DATABASE_URL` is missing. Production also fails closed when MooniePay credentials are missing, rejects demo payments/webhooks and localhost supplier URLs, and requires `ADMIN_EMAIL` plus `ADMIN_PASSWORD`.

Public catalogue, checkout, and order responses use whitelisted payloads. Supplier IDs, supplier statuses, costs, profit, gateway transaction IDs, and raw payment payloads are returned only by authenticated admin endpoints; Jeskie is never rendered in the visitor UI.

## Useful commands

```bash
npm run dev          # local Next.js server
npm run build        # production type-check and build
npm run start        # serve a production build
npm run mock:supplier# local standard-v2 supplier API double
```

Admin routes are under `/admin`; the local demo login is `admin@local.test` / `admin1234` when using the included `.env.local`.
