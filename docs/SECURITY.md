# LuviaPlace OS — security model

This document describes the protections implemented in the repository and the checks still required before production use. It is not a penetration-test report or a guarantee that the application is free of vulnerabilities.

## 1. Authentication and session lifecycle

The POS API is mounted at `/api/pos/v1`.

- Login returns a signed bearer JWT.
- JWTs include the user ID, organization ID and token version.
- Authenticated requests verify the JWT and reload the user from PostgreSQL.
- The user must still be active and belong to the organization recorded in the token.
- The token version in the JWT must match the current database value.
- Password reset increments the user's token version, invalidating previously issued sessions.
- The configured POS JWT secret must be at least 32 characters. Keep it private and rotate it through a planned credential-rotation procedure.

Do not store JWT signing secrets or database credentials in frontend code, public build variables or committed files.

## 2. Agency / tenant isolation

The organization ID is the tenant boundary.

- API queries must derive the organization from the authenticated server-side user, not from an organization ID supplied by the browser.
- Read, update and delete operations must include organization scope.
- Create operations must attach records to the authenticated organization.
- Related records (for example customers, quotes, orders, suppliers, bookings and invoices) must be checked against the same organization.
- The schema adds composite unique indexes and composite foreign keys so relationships cannot silently cross agency boundaries for new or changed rows.

The schema migration uses PostgreSQL constraints declared `NOT VALID` to avoid requiring an immediate validation scan of all existing rows. PostgreSQL enforces these constraints for new or changed rows, but existing rows are not proven valid until each constraint is validated.

### Existing database validation

Before relying on the migration in production:

1. Take a recoverable database backup.
2. Apply the current `pos/schema.sql` to a staging copy first.
3. Inspect existing relationships for cross-organization references and null or orphaned values.
4. Correct any legacy inconsistencies.
5. Validate the relevant constraints with PostgreSQL `ALTER TABLE ... VALIDATE CONSTRAINT` statements.
6. Run the application and two-agency access tests against the staging database.
7. Schedule production migration and validation with a rollback/recovery plan.

Do not run a new migration against production merely because the SQL file parses.

## 3. Role-based permissions

The API applies role checks to sensitive actions. Current examples include:

| Action | Allowed roles |
| --- | --- |
| Record order payments | owner, admin, manager, accountant |
| Issue invoices | owner, admin, manager, accountant |
| Change order status | owner, admin, manager |
| List team members | owner, admin, manager |
| Create team members | owner, admin |

The role is reloaded from the database for authenticated requests. Keep frontend visibility rules separate from API authorization: hiding a button is not a security control.

### Team role and account administration

- Role changes are limited to the agency owner and administrators; only the owner can assign or change an administrator role.
- The owner account cannot be modified through the team interface, and users cannot change their own role or deactivate their own account.
- Role and active-status changes increment `token_version`, forcing the affected member to sign in again. Deactivation also causes authentication to reject the account immediately.
- Role definitions are currently fixed application roles, not user-defined permission sets. The UI permission matrix is explanatory only; the API is authoritative.

## 4. Password recovery

Password reset uses single-use, expiring tokens. Only a SHA-256 token hash is stored in the database. Reset tokens expire after one hour and are marked used after successful reset. The password reset operation increments the user's token version to revoke existing sessions.

Configure SMTP credentials in the hosting environment. Do not log or expose raw reset tokens.

## 5. Provider credentials and payment endpoints

Private LiteAPI keys must only be read by server-side code using environment variables. Never place them in HTML, JavaScript bundles, public configuration endpoints or client-visible variables.

Some payment initialization, confirmation and webhook endpoints are deliberately unavailable until the relevant provider integration and webhook signature verification are implemented. Do not enable or advertise these flows by removing the protective response. A production payment integration must verify provider signatures, transaction identity, amount, currency, status and replay/idempotency behavior server-side.

A local POS payment record is an accounting record; it is not proof that a card/mobile-money provider settled the transaction.

## 6. Audit and sensitive data

The agency audit endpoint is restricted to owner/admin roles and always scopes records by the authenticated organization. The operational overview is limited to the current agency and is available to owner/admin/manager roles. Raw audit metadata is deliberately excluded from the administrative API response; audit metadata must never contain credentials or unnecessary identity data.

The POS writes audit events for important operations. Review access to audit data and avoid putting passwords, bearer tokens, reset tokens, full payment credentials or unnecessary passport data in logs or audit metadata.

Travel-agency records can contain personal and identity data. Restrict database access, limit staff permissions, define retention rules and use secure backups.

## 7. Production checklist

- [ ] Use a strong unique `POS_JWT_SECRET` and keep it server-side.
- [ ] Keep `DATABASE_URL`, LiteAPI keys and SMTP credentials out of source control and frontend assets.
- [ ] Restrict Supabase database access and use TLS connections.
- [ ] Back up the database before schema changes.
- [ ] Apply and validate migrations on staging before production.
- [ ] Confirm existing tenant relationships before validating composite constraints.
- [ ] Test two separate agencies and verify cross-tenant reads and writes are rejected.
- [ ] Verify role permissions at the API, not only in the UI.
- [ ] Confirm password reset email delivery and session revocation.
- [ ] Keep payment endpoints disabled until provider verification is complete.
- [ ] Review logs, error responses, audit access and dependency updates.

## Reporting a security issue

Do not publish exploitable details, credentials, customer data or personal information in a public issue. Contact the repository maintainers privately through an appropriate GitHub security reporting channel if one is enabled for this repository.
