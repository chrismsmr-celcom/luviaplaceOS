'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { num, r2, isValidDate, normalizeItem, computeTotals } = require('../pos/sales-domain');
const posSource = fs.readFileSync(path.join(__dirname, '..', 'pos', 'index.js'), 'utf8');
const schemaSource = fs.readFileSync(path.join(__dirname, '..', 'pos', 'schema.sql'), 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '..', 'pos', 'public', 'app.js'), 'utf8');

test('validates real ISO calendar dates, including leap years', () => {
  assert.equal(isValidDate('2028-02-29'), true);
  assert.equal(isValidDate('2027-03-10'), true);
  assert.equal(isValidDate('2027-02-29'), false);
  assert.equal(isValidDate('2027-02-31'), false);
  assert.equal(isValidDate('2027-13-10'), false);
  assert.equal(isValidDate('2027-2-03'), false);
  assert.equal(isValidDate('not-a-date'), false);
});

test('normalizes supported travel service types and maps activity to tour', () => {
  assert.equal(normalizeItem({ serviceType: 'flight' }).type, 'flight');
  assert.equal(normalizeItem({ serviceType: 'activity' }).type, 'tour');
  assert.equal(normalizeItem({ serviceType: 'unknown' }).type, 'other');
});

test('normalizes quantities, prices, descriptions and optional metadata safely', () => {
  const item = normalizeItem({
    description: 'x'.repeat(600),
    quantity: 0,
    unitCost: -12,
    unitPrice: '89.995',
    provider: 'p'.repeat(60),
    details: null,
    startDate: 'not-a-date'
  });

  assert.equal(item.description.length, 500);
  assert.equal(item.quantity, 1);
  assert.equal(item.cost, 0);
  assert.equal(item.price, 89.995);
  assert.equal(item.provider.length, 40);
  assert.deepEqual(item.details, {});
  assert.equal(item.startDate, null);
});

test('normalizes valid dates and caps provider references and traveler names', () => {
  const item = normalizeItem({
    startDate: '2027-03-10',
    endDate: '2027-03-17',
    providerOfferId: 'o'.repeat(600),
    travelerName: 't'.repeat(240)
  });

  assert.equal(item.startDate, '2027-03-10');
  assert.equal(item.endDate, '2027-03-17');
  assert.equal(item.offerId.length, 500);
  assert.equal(item.travelerName.length, 200);
});

test('rejects impossible calendar dates instead of normalizing them', () => {
  const item = normalizeItem({
    startDate: '2027-02-31',
    endDate: '2027-13-10'
  });

  assert.equal(item.startDate, null);
  assert.equal(item.endDate, null);
});

test('converts invalid and negative numeric inputs to zero', () => {
  assert.equal(num(-1), 0);
  assert.equal(num('not-a-number'), 0);
  assert.equal(num('12.50'), 12.5);
  assert.equal(r2(10.236), 10.24);
});

test('computes subtotal, supplier cost, customer total and margin consistently', () => {
  const items = [
    normalizeItem({ quantity: 2, unitCost: 60, unitPrice: 100 }),
    normalizeItem({ quantity: 1, unitCost: 30, unitPrice: 50 })
  ];

  assert.deepEqual(computeTotals(items, 20, 15, 10), {
    subtotal: 250,
    costTotal: 150,
    tax: 20,
    agencyFee: 15,
    discount: 10,
    total: 275,
    margin: 105
  });
});

test('does not include pass-through tax in agency margin', () => {
  const item = normalizeItem({ quantity: 1, unitCost: 70, unitPrice: 100 });
  const withTax = computeTotals([item], 30, 0, 0);
  const withoutTax = computeTotals([item], 0, 0, 0);

  assert.equal(withTax.total, 130);
  assert.equal(withTax.margin, 30);
  assert.equal(withTax.margin, withoutTax.margin);
});

test('does not produce a negative customer total when discount exceeds subtotal', () => {
  const item = normalizeItem({ unitPrice: 50, unitCost: 20 });
  const totals = computeTotals([item], 0, 0, 80);

  assert.equal(totals.total, 0);
  assert.equal(totals.margin, -50);
});

test('quote API persists agency fees and restores them when converting to an order', () => {
  assert.match(schemaSource, /agency_fee NUMERIC\(14,2\) NOT NULL DEFAULT 0/);
  assert.match(posSource, /agencyFee=num\(b\.agencyFee\)/);
  assert.match(posSource, /subtotal,discount,tax,agency_fee,total/);
  assert.match(posSource, /\.\.\.item\.details,provider:item\.provider,providerOfferId:item\.offerId/);
  assert.match(posSource, /provider:r\.metadata\?\.provider,providerOfferId:r\.metadata\?\.providerOfferId/);
  assert.match(posSource, /agencyFee=num\(q\.rows\[0\]\.agency_fee\)/);
  assert.match(posSource, /UPDATE quotes SET status='converted' WHERE id=\$1 AND organization_id=\$2/);
});

test('quote item reads are scoped to the authenticated organization', () => {
  assert.match(posSource, /SELECT \* FROM quote_items WHERE quote_id=\$1 AND organization_id=\$2/);
});

test('sales workspace preserves manual service quantities through totals and API payloads', () => {
  assert.match(appSource, /Number\(i\.quantity\|\|1\)\*Number\(i\.unitPrice\|\|0\)/);
  assert.match(appSource, /quantity:Number\(i\.quantity\|\|1\)/);
  assert.match(appSource, /quantity:q,unitCost:c,unitPrice:p/);
});

test('sales workspace lets agents record supplier costs for provider offers', () => {
  assert.match(appSource, /data-sale-cost/);
  assert.match(appSource, /unitCost:\s*i\.unitCost\|\|0/);
  assert.match(appSource, /Coût fournisseur/);
});

test('sales workspace sends agency fees separately from pass-through taxes on quotes', () => {
  assert.match(appSource, /tax:t\.tax,agencyFee:t\.fee,discount:t\.discount/);
});


test('quote lifecycle requires sending before acceptance and blocks expired quotes', () => {
  assert.match(posSource, /router\.post\('\/quotes\/:id\/send'/);
  assert.match(posSource, /status='sent'.*status='draft'/);
  assert.match(posSource, /status='accepted'.*status='sent'/);
  assert.match(posSource, /valid_until>=CURRENT_DATE/);
});

test('invoice issuance is serialized per order and reuses an existing active invoice', () => {
  assert.match(posSource, /SELECT \* FROM orders WHERE id=\$1 AND organization_id=\$2 FOR UPDATE/);
  assert.match(posSource, /SELECT \* FROM invoices WHERE order_id=\$1 AND organization_id=\$2 AND status<>'void'/);
  assert.match(posSource, /invoice:existing\.rows\[0\],created:false/);
});

test('fully paid orders automatically mark active invoices as paid', () => {
  assert.match(posSource, /if\(balance===0\)await db\.query\("UPDATE invoices SET status='paid'/);
});

test('sales reports group all monetary totals by currency', () => {
  assert.match(posSource, /GROUP BY o\.currency ORDER BY o\.currency/);
  assert.match(posSource, /GROUP BY o\.currency,u\.id,u\.full_name/);
  assert.match(posSource, /ne sont jamais additionnés entre devises/);
});
