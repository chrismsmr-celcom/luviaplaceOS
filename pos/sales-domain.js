'use strict';

const SERVICE_TYPES = ['flight', 'hotel', 'transfer', 'visa', 'tour', 'other'];

function num(value) {
  return Math.max(0, Number(value) || 0);
}

function r2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeItem(item = {}) {
  const type = item.serviceType === 'activity'
    ? 'tour'
    : (SERVICE_TYPES.includes(item.serviceType) ? item.serviceType : 'other');

  return {
    type,
    description: String(item.description || 'Travel service').slice(0, 500),
    quantity: Math.max(0.01, Number(item.quantity) || 1),
    cost: num(item.unitCost),
    price: num(item.unitPrice),
    supplierId: item.supplierId || null,
    provider: String(item.provider || 'manual').slice(0, 40),
    offerId: item.providerOfferId ? String(item.providerOfferId).slice(0, 500) : null,
    details: item.details && typeof item.details === 'object' ? item.details : {},
    startDate: isValidDate(item.startDate) ? item.startDate : null,
    endDate: isValidDate(item.endDate) ? item.endDate : null,
    travelerName: item.travelerName ? String(item.travelerName).slice(0, 200) : null
  };
}

function computeTotals(items, tax, agencyFee, discount) {
  const subtotal = r2(items.reduce((sum, item) => sum + item.quantity * item.price, 0));
  const costTotal = r2(items.reduce((sum, item) => sum + item.quantity * item.cost, 0));

  return {
    subtotal,
    costTotal,
    tax,
    agencyFee,
    discount,
    total: Math.max(0, r2(subtotal + tax + agencyFee - discount)),
    // Taxes are treated as pass-through amounts, not agency revenue.
    margin: r2(subtotal + agencyFee - discount - costTotal)
  };
}

module.exports = { SERVICE_TYPES, num, r2, isValidDate, normalizeItem, computeTotals };
