'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { num, r2, normalizeItem, computeTotals } = require('../pos/sales-domain');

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
  assert.equal(item.quantity, 0.01);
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
