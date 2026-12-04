# Sales workflow and pilot readiness

## Purpose

This guide defines the minimum commercial workflow for an agency using LuviaPlace OS and the checks required before inviting pilot customers. It describes the current backend contract and distinguishes implemented records from external supplier/payment confirmations.

## Current sales workflow in the POS API

1. Create or select an agency customer.
2. Search hotel or flight offers through the authenticated LiteAPI search endpoints.
3. Assemble one or more service lines for a customer.
4. Create a quote from service lines, or create an order directly.
5. Convert an accepted quote into an order.
6. Record an internal payment against the order.
7. Create or update booking records as supplier confirmation progresses.
8. Issue an invoice and review outstanding balances and sales reports.

The API currently supports quotes, orders, order items, payment records, booking records, invoices, and LiteAPI rate search. The current `main` branch already contains a unified sales workspace UI. The older PR #10 is not mergeable as-is; do not merge its stale branch wholesale. Review any remaining changes individually against the current security-hardened branch.

## Commercial calculation rules

- Line subtotal = quantity × unit selling price.
- Supplier cost = quantity × unit supplier cost.
- Customer total = subtotal + taxes + agency fees − discount, floored at zero.
- Agency fees are stored separately on quotes and carried into the order when an accepted quote is converted; they must not be folded into pass-through tax.
- Agency margin = subtotal + agency fees − discount − supplier cost.
- Taxes are treated as pass-through amounts and are excluded from agency margin.
- If supplier cost is unknown, the order route may deliberately store a null margin. Do not interpret an unknown margin as zero profit.
- All values in a single order must use the same currency. Cross-currency conversion is not implemented in the POS calculation layer.

## Important product boundaries

- A LiteAPI rate search returns an offer, not a confirmed reservation.
- Adding an offer to an order does not book or ticket it with the supplier.
- A POS booking row is an internal operational record. It is not proof of supplier confirmation.
- A manually recorded payment is an internal receipt entry, not a payment gateway settlement.
- Payment-provider routes remain unavailable until provider-side verification and webhook security are implemented.
- An invoice record does not by itself establish tax compliance in every jurisdiction.

## Pilot scope

Start with 5–10 agencies or agency teams, preferably with one accountable owner and a small group of agents per agency. Use staging data first. Do not onboard live customer passport or payment data until the security, privacy, backup, and operational procedures have been reviewed.

### Pilot scenarios

- Register an agency and create its owner account.
- Add two or more customers and suppliers.
- Search hotel and flight rates with realistic dates and passenger counts.
- Create a quote with multiple service lines, quantities, taxes, agency fees and discounts; verify totals.
- Convert that accepted quote and verify its agency fee remains an agency fee, not a tax.
- Accept a quote and convert it into an order.
- Create a direct order without a quote.
- Record a partial payment and verify amount paid and balance due.
- Record a booking as pending, then update its supplier reference/status when independently confirmed.
- Issue an invoice and verify the invoice/order/customer relationship.
- Confirm a user from Agency A cannot read or modify Agency B data.
- Confirm role restrictions for financial and team operations.
- Verify account deactivation and password reset revoke existing sessions.

### Go/no-go criteria

A pilot should not be considered production-ready until:

- Automated tests pass in CI.
- Two-tenant HTTP integration tests pass against a disposable PostgreSQL database.
- Tenant integrity constraints are validated on a staging copy of the intended database.
- Backups and a restore procedure have been tested.
- Error monitoring and support ownership are in place.
- Agency onboarding, data export, and account closure procedures are documented.
- Users understand the distinction between offers, internal booking records, supplier confirmations, and payment settlement.

## Metrics to collect during the pilot

Track these weekly without collecting unnecessary personal data:

- Activated agencies and weekly active users.
- Customers, quotes, and orders created per agency.
- Quote-to-order conversion rate.
- Time from customer request to quote.
- Payment balances and reconciliation exceptions.
- Failed searches and supplier/API response times.
- Support requests and time to resolution.
- Trial-to-paid conversion and monthly churn.

## Known limitations

The current source-level tenant tests are regression checks, not full HTTP/database integration tests. This guide does not certify the live database, provider accounts, payment settlement, production deployment, or legal compliance. Validate these independently before a paid public launch.


## Commercial cycle reliability — December 2026

- Quotes follow an explicit lifecycle: draft → sent → accepted → converted. Expired quotes cannot be sent or accepted.
- A quote can only be converted after acceptance. Conversion is performed in a transaction and locks the quote row; once converted it cannot be converted again.
- Payment amounts are rounded to two decimal places, checked against the locked order balance, and recorded with the corresponding balance update in one transaction.
- When the order balance reaches zero, its active invoice records are marked paid.
- Invoice issuance locks the order and reuses an existing non-void invoice, preventing duplicate invoices from repeated clicks or concurrent requests. Voided invoices can be replaced.
- Sales reports return currency-separated totals and agent performance. Amounts in different currencies are never added together.
