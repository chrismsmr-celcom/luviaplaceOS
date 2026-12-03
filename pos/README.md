# Luvia POS — deployment on Vercel + Supabase

Luvia POS is the B2B travel-agency operations workspace. The API is mounted at `/api/pos/v1` and the workspace at `/pos`.

For broader project context, see the root [README](../README.md), [architecture guide](../docs/ARCHITECTURE.md), [security guide](../docs/SECURITY.md), [testing guide](../docs/TESTING.md) and [sales workflow and pilot guide](../docs/SALES_WORKFLOW_AND_PILOT.md).

## Requirements

- Vercel project connected to this GitHub repository
- Supabase PostgreSQL project
- Node.js 22 runtime (configured by `package.json`)
- LiteAPI credentials for live supplier searches

## Database setup

1. In Supabase, open **Connect** and select the **Shared Pooler — Transaction** connection string.
2. Use the complete connection URI (port `6543`) as `DATABASE_URL` in Vercel. Replace the password placeholder with the database password.
3. Back up any existing database and test the migration on a staging copy first.
4. Open Supabase **SQL Editor** and run the complete contents of `pos/schema.sql`.
5. Deploy the Vercel project and check `/api/pos/v1/health`. It must report `database: connected`, `schema: ready`, and `schemaName: pos`.

The POS uses the PostgreSQL `pos` schema and keeps the existing `public` schema untouched. Its registration throttle is persisted in PostgreSQL, so it does not reset when Vercel starts another function instance. The Node PostgreSQL pool is limited to one connection per warm function instance.

The B2C frontend currently uses the existing Supabase project `ukbekfcjfcjcqrpxfpmq` for Google sign-in. Use that same Supabase project for `DATABASE_URL` unless you also update the frontend Supabase URL/key. After choosing the Vercel domain, add it to Supabase **Authentication → URL Configuration → Redirect URLs** (for example, `https://your-project.vercel.app/**`) and set the production Site URL.

### Tenant-integrity migration notes

The schema includes composite indexes and composite foreign keys intended to prevent records from referencing users, customers, suppliers, quotes or orders owned by a different agency. Some constraints are created as `NOT VALID`: PostgreSQL enforces them for new or changed rows, but this does not validate all existing rows.

Before production rollout, inspect legacy data for cross-agency references and orphaned relationships, correct any inconsistencies, then validate the constraints. Follow the [security guide](../docs/SECURITY.md#2-agency--tenant-isolation) and [testing guide](../docs/TESTING.md#database-migration-checks). Do not treat applying the SQL file as proof that existing data is clean.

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
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: optional confirmation and password-recovery email delivery settings. Use port 465 with `SMTP_SECURE=true`, or port 587 with `SMTP_SECURE=false`. Vercel blocks outbound SMTP port 25.

Do not add database passwords, POS secrets, or LiteAPI private keys to any `NEXT_PUBLIC_` variable or frontend code.

## First agency

Open `/pos` and use **Create my agency**. The screen calls `POST /api/pos/v1/auth/register`, which creates the agency and its first owner. Registration is rate-limited using the Supabase-backed `registration_attempts` table.

The protected `POST /api/pos/v1/auth/bootstrap` endpoint is available for manual provisioning only. It requires the optional `POS_BOOTSTRAP_SECRET` environment variable and the matching `x-bootstrap-secret` header. Do not expose that secret in the browser.

The counter URL `/pos/counter` redirects to the integrated workspace.

## Authentication and agency permissions

Authenticated requests use bearer JWTs. The API reloads the active user and organization membership from PostgreSQL on each request and compares the token version with the current database value. Password resets increment that version to revoke existing sessions.

Sensitive operations also use server-side role checks. For example, recording payments and issuing invoices are restricted to owner, admin, manager or accountant; changing order status is restricted to owner, admin or manager. UI visibility is not a substitute for API authorization.

See [Security](../docs/SECURITY.md) for the complete security model and production checklist.

## Current product boundary

The workspace supports agency records, customers, suppliers, travel requests, quotes, orders, manual payment recording, internal booking records, invoices, audit history, and LiteAPI hotel/flight rate searches.

Search results are supplier offers, not confirmed bookings. A manually recorded payment is not proof of a payment-gateway settlement.

Prebooking/issuing flights and hotels, supplier confirmation, payment-gateway processing, native outbound email inbox, generative Luvia AI, accounting exports, automated staff invitations, and Duffel are not implemented in this version. Payment provider endpoints remain unavailable until verified provider integrations and webhook signature checks are implemented.

## Tests

Run:

```bash
npm test
```

The current tenant-isolation tests are source-level regression checks. They inspect route source and schema declarations but do not send HTTP requests or connect to PostgreSQL. Use a disposable staging database and two separate test agencies for end-to-end tenant-isolation checks. See the [testing guide](../docs/TESTING.md).

## Account recovery

The POS supports agency self-registration and password recovery. Apply the latest `pos/schema.sql` in the Supabase SQL Editor before deploying so the `password_reset_tokens` table exists. The API health check reports an incomplete POS schema if this migration has not been applied.

Configure these Vercel environment variables to enable password-reset emails:

- `SMTP_HOST`
- `SMTP_PORT` (usually `587`)
- `SMTP_SECURE` (`false` for STARTTLS on port 587, `true` for implicit TLS on port 465)
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM` (verified sender address; defaults to `SMTP_USER`)
- `APP_URL` (public base URL of the deployed app)

Password reset links are single-use, expire after one hour, and only a SHA-256 hash of each token is stored. If SMTP is not configured, the recovery endpoint returns a configuration error rather than pretending an email was sent.
