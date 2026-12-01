# Luvia POS — deployment on Vercel + Supabase

Luvia POS is the B2B travel-agency operations workspace. The API is mounted at `/api/pos/v1` and the workspace at `/pos`.

## Requirements

- Vercel project connected to this GitHub repository
- Supabase PostgreSQL project
- Node.js 22 runtime (configured by `package.json`)
- LiteAPI credentials for live supplier searches

## Database setup

1. In Supabase, open **Connect** and select the **Shared Pooler — Transaction** connection string.
2. Use the complete connection URI (port `6543`) as `DATABASE_URL` in Vercel. Replace the password placeholder with the database password.
3. Open Supabase **SQL Editor** and run the complete contents of `pos/schema.sql`.
4. Deploy the Vercel project and check `/api/pos/v1/health`. It must report `database: connected`, `schema: ready`, and `schemaName: pos`.

The POS uses the PostgreSQL `pos` schema and keeps the existing `public` schema untouched. Its registration throttle is persisted in PostgreSQL, so it does not reset when Vercel starts another function instance. The Node PostgreSQL pool is limited to one connection per warm function instance.

The B2C frontend currently uses the existing Supabase project `ukbekfcjfcjcqrpxfpmq` for Google sign-in. Use that same Supabase project for `DATABASE_URL` unless you also update the frontend Supabase URL/key. After choosing the Vercel domain, add it to Supabase **Authentication → URL Configuration → Redirect URLs** (for example, `https://your-project.vercel.app/**`) and set the production Site URL.

## Vercel environment variables

Required for POS:
- `DATABASE_URL`: Supabase shared transaction-pooler URI (port 6543)
- `POS_JWT_SECRET`: random secret of at least 32 characters

Required for live supplier searches:
- `LITEAPI_ENV`: `sandbox` or `production`
- `SAND_API_KEY`: LiteAPI sandbox key when using sandbox
- `PROD_API_KEY`: LiteAPI production key when using production

Optional:
- `POS_TOKEN_TTL`: JWT lifetime, defaults to `12h`
- `POS_BOOTSTRAP_SECRET`: optional long random secret for the protected manual bootstrap endpoint; the normal agency registration screen does not need it
- `POS_B2C_ORG_SLUG`: organization slug for B2C-to-POS sync, defaults to `luvia-direct`
- `DEEPSEEK_API_KEY`: enables server-side translation features
- `APP_URL`: canonical site origin, e.g. `https://luviaplace.com`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: optional confirmation email delivery settings. Use port 465 with `SMTP_SECURE=true`, or port 587 with `SMTP_SECURE=false`. Vercel blocks outbound SMTP port 25.

Do not add database passwords, POS secrets, or LiteAPI private keys to any `NEXT_PUBLIC_` variable or frontend code.

## First agency

Open `/pos` and use **Create my agency**. The screen calls `POST /api/pos/v1/auth/register`, which creates the agency and its first owner. Registration is rate-limited using the Supabase-backed `registration_attempts` table.

The protected `POST /api/pos/v1/auth/bootstrap` endpoint is available for manual provisioning only. It requires the optional `POS_BOOTSTRAP_SECRET` environment variable and the matching `x-bootstrap-secret` header. Do not expose that secret in the browser.

The counter URL `/pos/counter` redirects to the integrated workspace.

## Current product boundary

The workspace supports agency records, customers, suppliers, travel requests, quotes, orders, payment recording, invoices, audit history, and LiteAPI hotel/flight rate searches. Search results are supplier offers, not confirmed bookings.

Prebooking/issuing flights and hotels, supplier confirmation, payment-gateway processing, native outbound email inbox, generative Luvia AI, accounting exports, automated staff invitations, and Duffel are not implemented in this version.

Run `npm test` for syntax checks and verification that the Vercel static assets are prepared.
