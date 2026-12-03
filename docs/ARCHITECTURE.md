# LuviaPlace OS — architecture

## Product overview

LuviaPlace OS is a web platform combining:

- A public travel website for discovering travel services.
- A B2B operations workspace (POS) for travel agencies.
- Server-side integrations with external travel and AI providers.

The repository is a single Node.js application rather than a collection of independently deployed services. The Express application is designed to run as a Vercel Node.js Function and to serve the prepared static frontend assets.

## Main components

| Path | Responsibility |
| --- | --- |
| `server.js` | Express application, public website/API routes, provider integration endpoints and static asset serving |
| `public/` | Public website assets |
| `pos/index.js` | POS API, authentication, authorization, agency operations and supplier-search integration |
| `pos/sales-domain.js` | Shared POS line normalization, totals and agency-margin calculations |
| `pos/public/` | POS workspace frontend |
| `pos/counter/` | Counter interface assets |
| `pos/schema.sql` | PostgreSQL schema and incremental database setup |
| `scripts/prepare-vercel.js` | Prepares static assets for the Vercel deployment layout |
| `tests/` | Sales-domain unit tests, source-level regression checks and opt-in PostgreSQL HTTP integration tests |

## Runtime and data flow

1. A browser loads the public site or the POS workspace.
2. The frontend calls the Express API.
3. POS requests are handled under `/api/pos/v1`.
4. Authenticated POS requests carry a bearer JWT.
5. The POS API verifies the token and reloads the user's active agency membership from PostgreSQL.
6. Data queries are scoped to the authenticated organization.
7. Supplier searches are sent server-side to LiteAPI; private provider credentials are read from server environment variables.

Supabase provides the PostgreSQL database. The POS uses the `pos` schema; do not assume that its tables live in the default `public` schema.

## External services

- **Supabase PostgreSQL:** agency, user, customer, supplier, travel request, quote, order, payment, booking, invoice and audit data.
- **LiteAPI:** hotel and flight rate searches. Search offers should not be represented as confirmed supplier bookings.
- **DeepSeek:** optional server-side translation/AI-related functionality where configured.
- **SMTP provider:** optional transactional email delivery for account recovery.
- **Vercel:** application hosting and static asset deployment.

Credentials for database access, JWT signing and private provider APIs must remain server-side.

## Product boundaries

The POS includes operational records and workflows for agencies. The presence of a search result, quote, order, internal booking record or payment record does not by itself prove that an external supplier has confirmed or fulfilled a reservation.

Provider booking/issuance, payment-gateway settlement, automated reconciliation, and other unfinished capabilities must be treated as unavailable until their integrations are implemented and verified. See [POS deployment and current product boundary](../pos/README.md).

## Related documentation

- [Deployment and environment variables](../pos/README.md)
- [Security model and operational checklist](SECURITY.md)
- [Automated testing and validation](TESTING.md)
