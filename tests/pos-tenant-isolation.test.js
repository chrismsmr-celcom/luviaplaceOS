const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const posSource = fs.readFileSync(path.join(__dirname, '..', 'pos', 'index.js'), 'utf8');
const schemaSource = fs.readFileSync(path.join(__dirname, '..', 'pos', 'schema.sql'), 'utf8');

function route(method, routePath) {
  const marker = `router.${method}('${routePath}'`;
  const start = posSource.indexOf(marker);
  assert.notEqual(start, -1, `Route not found: ${method.toUpperCase()} ${routePath}`);

  const tail = posSource.slice(start);
  const nextRoute = tail.search(/\nrouter\.(?:get|post|put|patch|delete)\(/);
  return nextRoute === -1 ? tail : tail.slice(0, nextRoute);
}

function assertTenantScoped(method, routePath, patterns) {
  const source = route(method, routePath);
  for (const pattern of patterns) {
    assert.match(source, pattern, `${method.toUpperCase()} ${routePath} must enforce tenant scope: ${pattern}`);
  }
}

test('API date validation uses strict calendar checks for all date-based routes', () => {
  assert.match(posSource, /isValidDate, normalizeItem, computeTotals/);
  assert.match(posSource, /const dateOK = isValidDate/);
  assertTenantScoped('post', '/orders/:id/bookings', [
    /if\(b\.startDate&&!dateOK\(b\.startDate\)\)/,
    /if\(b\.endDate&&!dateOK\(b\.endDate\)\)/,
    /b\.endDate<b\.startDate/
  ]);
  assertTenantScoped('patch', '/bookings/:id', [
    /if\(b\.startDate&&!dateOK\(b\.startDate\)\)/,
    /if\(b\.endDate&&!dateOK\(b\.endDate\)\)/,
    /b\.endDate<b\.startDate/
  ]);
});

test('customer reads and writes are scoped to the authenticated organization', () => {
  assertTenantScoped('get', '/customers', [/organization_id\s*=\s*\$1/, /org\(req\)/]);
  assertTenantScoped('post', '/customers', [/INSERT INTO customers\s*\(organization_id/, /org\(req\)/]);
  assertTenantScoped('patch', '/customers/:id', [/UPDATE customers/, /organization_id=\$'\+vals\.length/, /org\(req\)/]);
});

test('supplier reads and writes are scoped to the authenticated organization', () => {
  assertTenantScoped('get', '/suppliers', [/FROM suppliers WHERE organization_id\s*=\s*\$1/, /org\(req\)/]);
  assertTenantScoped('post', '/suppliers', [/INSERT INTO suppliers\s*\(organization_id/, /org\(req\)/]);
});

test('travel requests cannot be created against another agency customer', () => {
  assertTenantScoped('post', '/travel-requests', [
    /FROM customers WHERE id=\$2 AND organization_id=\$1/,
    /INSERT INTO travel_requests\s*\(organization_id/,
    /org\(req\)/
  ]);
});

test('quotes validate customer and travel request ownership before insertion', () => {
  assertTenantScoped('post', '/quotes', [
    /FROM customers WHERE id=\$1 AND organization_id=\$2/,
    /FROM travel_requests WHERE id=\$1 AND organization_id=\$2 AND customer_id=\$3/,
    /INSERT INTO quote_items\s*\(organization_id/
  ]);
  assertTenantScoped('post', '/quotes/:id/accept', [/organization_id=\$2/, /org\(req\)/]);
});

test('orders validate tenant ownership of customers, quotes and suppliers', () => {
  assertTenantScoped('post', '/orders', [
    /FROM customers WHERE id=\$1 AND organization_id=\$2/,
    /FROM quotes WHERE id=\$1 AND organization_id=\$2/,
    /FROM suppliers WHERE id=ANY\(\$1::uuid\[\]\) AND organization_id=\$2/,
    /organizationId:org\(req\)/
  ]);
  assertTenantScoped('get', '/orders/:id', [
    /o\.organization_id=\$2/,
    /bookings WHERE order_id=\$1 AND organization_id=\$2/,
    /payments WHERE order_id=\$1 AND organization_id=\$2/,
    /order_items WHERE order_id=\$1 AND organization_id=\$2/,
    /invoices WHERE order_id=\$1 AND organization_id=\$2/
  ]);
});

test('payments and bookings cannot be attached to another agency order', () => {
  assertTenantScoped('post', '/orders/:id/payments', [
    /FROM orders WHERE id=\$1 AND organization_id=\$2/,
    /INSERT INTO payments\s*\(organization_id/,
    /org\(req\)/
  ]);
  assertTenantScoped('post', '/orders/:id/bookings', [
    /FROM orders WHERE id=\$2 AND organization_id=\$1/,
    /INSERT INTO bookings\s*\(organization_id/,
    /org\(req\)/
  ]);
  assertTenantScoped('patch', '/bookings/:id', [
    /UPDATE bookings/,
    /organization_id=\$'\+vals\.length/,
    /org\(req\)/
  ]);
});

test('team, invoices and order status remain tenant-scoped', () => {
  assertTenantScoped('get', '/team', [/FROM users WHERE organization_id=\$1/, /org\(req\)/]);
  assertTenantScoped('get', '/invoices', [/WHERE i\.organization_id=\$1/, /org\(req\)/]);
  assertTenantScoped('post', '/orders/:id/invoices', [
    /FROM orders WHERE id=\$1 AND organization_id=\$2/,
    /INSERT INTO invoices\s*\(organization_id/,
    /org\(req\)/
  ]);
  assertTenantScoped('patch', '/orders/:id/status', [
    /WHERE id=\$2 AND organization_id=\$3/,
    /org\(req\)/
  ]);
});

test('database schema declares tenant-aware composite foreign keys', () => {
  const constraints = [
    'customers_creator_org_fk',
    'travel_requests_customer_org_fk',
    'travel_requests_creator_org_fk',
    'quotes_customer_org_fk',
    'quotes_request_org_fk',
    'quotes_creator_org_fk',
    'quote_items_quote_org_fk',
    'quote_items_supplier_org_fk',
    'orders_customer_org_fk',
    'orders_quote_org_fk',
    'orders_creator_org_fk',
    'orders_agent_org_fk',
    'order_items_order_org_fk',
    'order_items_supplier_org_fk',
    'bookings_order_org_fk',
    'bookings_supplier_org_fk',
    'payments_order_org_fk',
    'payments_receiver_org_fk',
    'invoices_order_org_fk',
    'audit_logs_actor_org_fk',
    'workspace_searches_user_org_fk'
  ];

  for (const name of constraints) {
    assert.match(schemaSource, new RegExp(`ADD CONSTRAINT ${name}\\b`), `Missing tenant constraint: ${name}`);
  }

  assert.match(schemaSource, /ALTER TABLE quote_items ADD COLUMN IF NOT EXISTS organization_id UUID/);
  assert.match(schemaSource, /UPDATE quote_items qi[\s\S]*?SET organization_id = q\.organization_id/);
  assert.match(schemaSource, /ALTER TABLE quote_items ALTER COLUMN organization_id SET NOT NULL/);
});

test('tenant constraints are additive and do not silently drop existing data', () => {
  assert.match(schemaSource, /NOT VALID/);
  assert.doesNotMatch(schemaSource, /DROP TABLE\s+(?:IF EXISTS\s+)?(?:pos\.)?(?:customers|suppliers|orders|quotes)/i);
});
