# LuviaPlace OS

LuviaPlace OS is a web platform for travel businesses. It combines the public LuviaPlace travel website with a B2B operations workspace (POS) designed for travel agencies.

The repository currently contains the public website, the POS frontend and API, PostgreSQL schema, and deployment tooling. It is a single Node.js application, not a set of independently deployed microservices.

## Product areas

### Public travel website
- Public-facing travel discovery and booking-oriented pages.
- Server-side integrations for travel supplier search.
- Static assets prepared for Vercel deployment.

### Agency workspace (POS)
- Agency registration, login and account recovery.
- Agency dashboard and operational records.
- Customer and supplier management.
- Travel requests and quotations.
- Orders, internal payment records, bookings and invoices.
- Team roles and audit history.
- LiteAPI hotel and flight rate search.

**Important:** supplier search results are offers, not confirmed reservations. An internal order, booking record or payment entry does not by itself prove supplier confirmation or payment-provider settlement. See the [current POS product boundary](pos/README.md#current-product-boundary).

## Technology and architecture

- **Runtime:** Node.js 22 and Express.
- **Hosting:** Vercel Node.js Function and static asset deployment.
- **Database:** Supabase PostgreSQL, using the POS `pos` schema.
- **Travel supplier search:** LiteAPI.
- **Optional AI/translation:** server-side DeepSeek integration.
- **Account recovery email:** SMTP-compatible provider.

See [Architecture](docs/ARCHITECTURE.md) for component responsibilities and request/data flow.

## Quick start

Requirements: Node.js 22 and npm.

```bash
npm install
npm run dev
```

Run the automated repository checks:

```bash
npm test
```

The POS API is mounted at `/api/pos/v1`; the workspace is served at `/pos`.

## Deployment

The supported hosting setup is Vercel + Supabase.

1. Configure the required server-side environment variables in Vercel.
2. Apply the database schema in `pos/schema.sql` to the intended Supabase PostgreSQL project.
3. Deploy the application.
4. Check `/api/pos/v1/health` and confirm that the database connection and schema are ready.
5. Complete the first agency registration at `/pos`.

Read the full [POS deployment guide](pos/README.md) before configuring a live environment. Do not run schema changes against production without a backup and staging validation.

## Documentation

| Guide | Description |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Application components, request flow and external services |
| [Security](docs/SECURITY.md) | Authentication, tenant isolation, roles, provider credentials and production checklist |
| [Testing](docs/TESTING.md) | Test commands, coverage limits and staging verification |
| [Operational control](docs/OPERATIONAL_CONTROL.md) | Agency admin dashboard, roles, audit log and commercial KPIs |
| [Sales workflow and pilot](docs/SALES_WORKFLOW_AND_PILOT.md) | Sales calculations, product boundaries and agency pilot checklist |
| [POS deployment](pos/README.md) | Supabase setup, Vercel variables, first agency and product boundaries |

## Security overview

The POS uses signed bearer tokens, reloads active user membership on authenticated requests, checks the token version, and scopes agency data by organization. The database schema also defines tenant-aware composite constraints for important relationships.

The current automated tenant-isolation suite is source-level regression coverage. It does not replace HTTP integration tests using two agencies or PostgreSQL migration/constraint tests. Review [Security](docs/SECURITY.md) and [Testing](docs/TESTING.md) before production rollout.

Never commit database URLs, JWT secrets, LiteAPI private keys, SMTP passwords, bearer tokens or customer data. Report security issues privately rather than publishing credentials or exploitable details in public issues.

## Project status

This repository is under active development. Some integrations and product areas remain incomplete. Consult the POS product-boundary section and the relevant documentation before promising a capability to an agency or customer.
