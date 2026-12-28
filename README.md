# RBG New Year Gifts 2027

Production gift-shopping application for Rebero Business Group.

**Slogan:** CELEBRATE MORE. GIFT MORE. MAKE 2027 SPECIAL.

## Technology

- React 18, TypeScript, Vite, Tailwind CSS
- Supabase Auth and PostgreSQL with row-level security
- Netlify frontend hosting
- Supabase Edge Functions for MTN Mobile Money

## Core features

- Customer registration, verification, login and password reset
- Real gift catalogue and gift bundles
- Server-calculated cart checkout and atomic stock reservation
- MTN MoMo request initiation and verified provider callback reconciliation
- Order history, receipts and QR collection references
- Super-admin product, inventory and order operations
- New Year 2027 greeting card generator with WhatsApp sharing

The legacy loyalty points and spinning interface has been removed from the application routes and navigation. Existing loyalty database records are preserved and demo reward/campaign rows are archived.

## Local development

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run build
```

Create `rbg-1-main/.env.local` with the frontend settings:

```dotenv
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-public-anon-key>
API_PROXY_TARGET=http://localhost:3001
```

`API_PROXY_TARGET` is optional and defaults to `http://localhost:3001`. During development, the frontend calls relative `/api/...` URLs and Vite proxies them to Express. Set `VITE_API_URL` only when the API is hosted at a separate origin.

Create `rbg-1-main/.env` for the Express backend:

```dotenv
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_ANON_KEY=<your-public-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>
PORT=3001
FRONTEND_ORIGIN=http://localhost:5173
SMTP_HOST=<smtp-host>
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<smtp-user>
SMTP_PASS=<smtp-password>
SMTP_FROM=<approved-sender>
```

Never put the service-role key, SMTP password, or bootstrap password in `.env.local`, any `VITE_*` setting, or source control. Run both Express (`npm run server`) and Vite (`npm run dev`). Live emails require real SMTP configuration.

## Database migrations

Apply migrations in filename order in the existing Supabase project:

1. `20261227194429_create_core_schema.sql`
2. `20261227194451_create_loyalty_functions.sql`
3. `20261227194509_seed_reference_data.sql`
4. `20261228110213_fix_anon_function_grants_and_admin_bootstrap.sql`
5. `20261228110230_seed_new_year_2027_campaign.sql`
6. `20261228130000_create_gift_shop.sql`
7. `20261228132000_archive_legacy_loyalty_ui.sql`
8. `20261228165000_normalize_rwanda_phone.sql`
9. `20261228170000_add_spin_profit_payment_system.sql`

Do not drop existing tables or customer records. The migration preserves existing profiles and loyalty records.

## Administrator

`nishimwefabri@gmail.com` is assigned `super_admin` by the trusted database trigger. The project's role table is `public.staff_members` (there is no `users_admin` table). After configuring backend `.env`, the idempotent provisioning command creates/updates the Supabase Auth user and verifies the active `super_admin` role:

```bash
npm run provision-admin
```

Set `SUPER_ADMIN_BOOTSTRAP_PASSWORD` securely in the process environment before running the command; it is deliberately not set in `.env.local` or source code.

The administrator password is never stored in source code or environment examples.

## MTN MoMo configuration

Live payments are not active by default. Configure these Supabase Edge secrets only after MTN approval:

- `MTN_MOMO_API_USER`
- `MTN_MOMO_API_KEY`
- `MTN_MOMO_SUBSCRIPTION_KEY`
- `MTN_MOMO_TARGET_ENVIRONMENT`
- `MTN_MOMO_BASE_URL`
- `MTN_MOMO_WEBHOOK_SECRET`

Deploy:

```bash
supabase functions deploy mtn-momo-request
supabase functions deploy mtn-momo-webhook
```

Configure the MTN callback URL to the deployed `mtn-momo-webhook` function and set `X-RBG-Webhook-Secret` as agreed between RBG and the provider integration. The webhook re-verifies the provider transaction before changing an order to paid or creating a receipt.

## Netlify deployment

1. Push the repository to GitHub.
2. Create or import the site in Netlify.
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
6. Configure Supabase Auth redirect URLs and custom domain settings.

Netlify's SPA fallback is already configured in `netlify.toml`.
