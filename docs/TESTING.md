# LuviaPlace OS — testing guide

## Requirements

- Node.js 22 (see `package.json`)
- npm
- For database integration tests: a disposable PostgreSQL database or isolated Supabase staging project

Never point destructive or migration tests at the production database.

## Install dependencies

```bash
npm install
```

## Run the repository test command

```bash
npm test
```

The current `npm test` script performs:

1. Node's built-in test runner over `tests/*.test.js`.
2. JavaScript syntax checks for the backend, frontend and build script.
3. The Vercel asset preparation step.
4. Checks that required generated static assets exist.

The POS tenant-isolation regression suite checks that selected route handlers retain organization-scoped predicates and that the schema contains the expected composite tenant constraints. The sales-domain suite covers line normalization, totals, agency fees, supplier costs and margin rules. An opt-in two-agency HTTP integration test is also included.

## Understand what the current tests prove

The tenant-isolation tests are source-level regression checks. They can detect some accidental code changes, such as removing a known organization filter or deleting a required schema constraint.

They do **not** prove that every endpoint is tenant-safe. The opt-in integration test below executes a limited set of real HTTP requests against a disposable database; it is not a complete security audit.

## Opt-in two-agency HTTP integration test

The test `tests/pos-tenant-isolation.integration.test.js` is skipped unless both environment variables are set:

```bash
POS_TEST_DATABASE_URL="postgresql://.../dedicated_test_database" \
POS_TEST_ALLOW_DATABASE_WRITES=1 \
npm test
```

The target database must already have the complete `pos/schema.sql` applied. The test creates two temporary agencies, users, customers, suppliers and orders, then exercises customer, supplier, team, booking, invoice, order and payment endpoints over HTTP. It verifies that one agency cannot see or modify the other agency's records, cannot attach a foreign supplier or booking to a foreign order, and cannot issue an invoice or payment against another agency's order. It also checks owner/admin boundaries, role-based access, immediate JWT invalidation after role changes and deactivation, and audit attribution to the correct organization and actor. It removes the fixture agencies at the end.

**Safety:** use a disposable test database or isolated staging project only. The explicit opt-in flag is a second guard, not permission to use production. This test does not apply migrations and does not cover every resource or permission.

## Manual staging verification

Use two test agencies with separate users and unrelated records. For each resource, attempt to access another agency's record using its ID while authenticated as the first agency.

Cover at least:

- Customers and suppliers
- Travel requests and quotes
- Orders and order items
- Payments and invoices
- Bookings
- Team membership, role changes, account deactivation and audit records

Expected result: the API must not disclose or modify the other agency's data. Depending on the endpoint, a denied cross-tenant lookup should normally return `404` (record not found within the current tenant) or `403` (permission denied).

Also verify:

- Inactive users cannot continue using an existing JWT.
- A password reset invalidates existing sessions.
- Changing a user's role takes effect on the next request.
- Finance and team routes reject roles outside their allow-list.
- Composite foreign keys reject cross-organization references.
- Valid same-organization workflows still work end-to-end.

## Operational control regression checks

`tests/pos-admin-control.test.js` checks that the administrative overview, role administration and audit routes are present, apply server-side role checks, and scope queries to the authenticated organization. It also checks that role/status changes invalidate existing sessions and prevent self-lockout. These source-level tests are not a substitute for HTTP integration tests against a disposable PostgreSQL database.

## Database migration checks

On a disposable PostgreSQL database:

1. Apply the complete `pos/schema.sql` to an empty database.
2. Apply it again to confirm the intended idempotent behavior.
3. Load representative legacy data into a staging copy.
4. Apply the tenant-integrity migration and inspect the backfill of `quote_items.organization_id`.
5. Test that valid same-organization references succeed.
6. Test that cross-organization references fail.
7. Check existing rows before validating the `NOT VALID` constraints.

GitHub Actions provisions an ephemeral PostgreSQL 16 service for every relevant pull request and `main` push, applies `pos/schema.sql` twice to check repeatability, and runs the HTTP integration test as part of `npm test`. This CI database is disposable and is never connected to Supabase or production.

## Reporting a test failure

Include the command, Node.js version, failing test name and a sanitized error message. Remove passwords, tokens, database URLs, personal data and provider credentials before sharing logs.
