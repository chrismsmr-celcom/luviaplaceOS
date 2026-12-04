# Operational control — LuviaPlace OS

## Scope

The operational control module is an agency-level administration workspace. It does not expose a global cross-agency control plane. Every request derives its organization ID from the authenticated membership on the server.

## Included capabilities

- **Operational dashboard:** period-based sales totals, recorded amounts, outstanding balances, estimated margin, quote conversion, active staff, customer count, booking status distribution, agent performance and recent activity.
- **Roles and permissions:** fixed roles (`owner`, `admin`, `manager`, `agent`, `accountant`) with a permission matrix. This version does not support custom roles or arbitrary permission editing.
- **Team administration:** owner/admin can update eligible member roles and activate/deactivate accounts. The owner account and the current user's own role/status are protected. Only the owner can assign or change an administrator.
- **Activity log:** owner/admin can inspect up to 100 recent audit events for their own agency. Sensitive credentials are not returned by the endpoint.

## Permission summary

| Role | Operational dashboard | Team list | Manage roles/status | Audit log | Sales / finance |
| --- | --- | --- | --- | --- | --- |
| Owner | Yes | Yes | Yes | Yes | Yes |
| Admin | Yes | Yes | Yes, except admin accounts | Yes | Yes |
| Manager | Yes | Yes | No | No | Sales |
| Agent | No admin console | Existing operational access | No | No | Assigned operational access |
| Accountant | No admin console | No | No | No | Reports / finance |

The API is authoritative. Hiding navigation items in the browser is only a usability measure and never a security boundary.

## KPI interpretation

- Revenue is the sum of non-cancelled/non-refunded orders created in the selected period.
- Recorded paid and outstanding amounts reflect current order balances for those orders, not payment-provider settlement.
- Margin is based on recorded supplier costs. Orders without supplier cost are counted separately and should not be treated as zero-cost profitable sales.
- Quote conversion is the proportion of quotes in the period that are accepted or converted.
- Revenue, recorded payments, outstanding balances and margin are grouped and displayed separately by order currency. No cross-currency sum or implicit FX conversion is performed.
- The commercial agent table is also grouped by currency, so one agent can appear in more than one currency.
- Agent attribution uses the existing `orders.agent_id` relationship.

## Data and security

The activity-log endpoint intentionally returns action, entity, actor label, entity reference and timestamp only. It does not return the raw `audit_logs.metadata` JSON payload to the browser.

No new database table or migration is required. The module reuses `users`, `orders`, `quotes`, `bookings`, `customers` and `audit_logs`. All queries filter by the authenticated organization. Role/status changes increment the target user's token version; deactivation is enforced by the existing authentication middleware on the next request.

## Validation

Run:

    npm test

For end-to-end validation, use two agencies in a disposable PostgreSQL environment and verify that an owner/admin from Agency A cannot inspect or mutate Agency B's team, audit events or KPIs. Never use production credentials for integration tests.
