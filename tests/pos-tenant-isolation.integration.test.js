'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const databaseUrl = process.env.POS_TEST_DATABASE_URL;
const explicitlyAllowed = process.env.POS_TEST_ALLOW_DATABASE_WRITES === '1';

test('POS API enforces tenant isolation, role permissions and session revocation over HTTP', {
  skip: !databaseUrl || !explicitlyAllowed
    ? 'Set POS_TEST_DATABASE_URL and POS_TEST_ALLOW_DATABASE_WRITES=1 for an isolated test database.'
    : false
}, async t => {
  // This test writes and removes fixture rows. Never point it at production.
  process.env.DATABASE_URL = databaseUrl;
  process.env.POS_JWT_SECRET = 'luvia-pos-integration-secret-at-least-32-chars';

  const express = require('express');
  const jwt = require('jsonwebtoken');
  const { Pool } = require('pg');
  const router = require('../pos/index');

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
    options: '-c search_path=pos,public',
    max: 2
  });

  const app = express();
  app.use(express.json());
  app.use('/api/pos/v1', router);
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/api/pos/v1';

  let organizationIds = [];
  const request = async (path, token, options = {}) => {
    const response = await fetch(base + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
        ...(options.headers || {})
      }
    });
    return { status: response.status, body: await response.json().catch(() => ({})) };
  };

  try {
    const organizations = await pool.query(
      "INSERT INTO organizations(name,slug,country_code,default_currency) VALUES ('Integration Agency A',$1,'CD','USD'),('Integration Agency B',$2,'CD','USD') RETURNING id,slug",
      ['it-a-' + Date.now(), 'it-b-' + Date.now()]
    );
    organizationIds = organizations.rows.map(row => row.id);
    const orgA = organizations.rows.find(row => row.slug.startsWith('it-a-')).id;
    const orgB = organizations.rows.find(row => row.slug.startsWith('it-b-')).id;

    const users = await pool.query(
      "INSERT INTO users(organization_id,full_name,email,password_hash,role) VALUES ($1,'Owner A',$2,'test-hash','owner'),($3,'Owner B',$4,'test-hash','owner'),($1,'Agent A',$5,'test-hash','agent') RETURNING id,organization_id,role",
      [orgA, 'owner-a-' + Date.now() + '@example.test', orgB, 'owner-b-' + Date.now() + '@example.test', 'agent-a-' + Date.now() + '@example.test']
    );
    const userA = users.rows.find(row => row.organization_id === orgA && row.role === 'owner');
    const userB = users.rows.find(row => row.organization_id === orgB && row.role === 'owner');
    const agentA = users.rows.find(row => row.organization_id === orgA && row.role === 'agent');

    const customers = await pool.query(
      "INSERT INTO customers(organization_id,first_name,last_name,created_by) VALUES ($1,'Customer','A',$2),($3,'Customer','B',$4) RETURNING id,organization_id",
      [orgA, userA.id, orgB, userB.id]
    );
    const customerA = customers.rows.find(row => row.organization_id === orgA);
    const customerB = customers.rows.find(row => row.organization_id === orgB);
    const secret = process.env.POS_JWT_SECRET;
    const tokenFor = user => jwt.sign(
      {
        sub: user.id,
        organizationId: user.organization_id,
        tokenVersion: Number(user.token_version || 0)
      },
      secret,
      { expiresIn: '5m', issuer: 'luvia-pos' }
    );
    const tokenA = tokenFor(userA);
    const tokenB = tokenFor(userB);
    const tokenAgentA = tokenFor(agentA);

    const listA = await request('/customers', tokenA);
    assert.equal(listA.status, 200);
    assert.ok(listA.body.data.some(customer => customer.id === customerA.id));
    assert.ok(!listA.body.data.some(customer => customer.id === customerB.id));

    const patchForeignCustomer = await request('/customers/' + customerB.id, tokenA, {
      method: 'PATCH', body: JSON.stringify({ firstName: 'Tampered' })
    });
    assert.equal(patchForeignCustomer.status, 404);

    const foreignRequest = await request('/travel-requests', tokenA, {
      method: 'POST',
      body: JSON.stringify({ customerId: customerB.id, requestType: 'flight' })
    });
    assert.equal(foreignRequest.status, 404);

    const foreignQuote = await request('/quotes', tokenA, {
      method: 'POST',
      body: JSON.stringify({
        customerId: customerB.id,
        currency: 'USD',
        items: [{ description: 'Must not be linked', serviceType: 'other', unitPrice: 10 }]
      })
    });
    assert.equal(foreignQuote.status, 404);

    const orderB = await request('/orders', tokenB, {
      method: 'POST',
      body: JSON.stringify({
        customerId: customerB.id,
        currency: 'USD',
        items: [{ description: 'Agency B order', serviceType: 'other', unitCost: 5, unitPrice: 10 }]
      })
    });
    assert.equal(orderB.status, 201);
    const orderId = orderB.body.data.id;

    const orderA = await request('/orders', tokenA, {
      method: 'POST',
      body: JSON.stringify({
        customerId: customerA.id,
        currency: 'USD',
        items: [{ description: 'Agency A order', serviceType: 'other', unitCost: 4, unitPrice: 9 }]
      })
    });
    assert.equal(orderA.status, 201);
    const orderAId = orderA.body.data.id;

    // Full commercial cycle: quote validation, conversion, partial payments,
    // invoice state transitions, duplicate protection and agent reporting.
    const quote = await request('/quotes', tokenA, {
      method: 'POST',
      body: JSON.stringify({
        customerId: customerA.id,
        currency: 'USD',
        tax: 10,
        agencyFee: 5,
        discount: 5,
        items: [{ description: 'Round-trip ticket', serviceType: 'flight', quantity: 1, unitCost: 60, unitPrice: 100 }]
      })
    });
    assert.equal(quote.status, 201);
    assert.equal(quote.body.data.status, 'draft');

    const acceptDraft = await request('/quotes/' + quote.body.data.id + '/accept', tokenA, { method: 'POST' });
    assert.equal(acceptDraft.status, 409);

    const sentQuote = await request('/quotes/' + quote.body.data.id + '/send', tokenA, { method: 'POST' });
    assert.equal(sentQuote.status, 200);
    assert.equal(sentQuote.body.data.status, 'sent');

    const acceptedQuote = await request('/quotes/' + quote.body.data.id + '/accept', tokenA, { method: 'POST' });
    assert.equal(acceptedQuote.status, 200);
    assert.equal(acceptedQuote.body.data.status, 'accepted');

    const commercialOrder = await request('/orders', tokenA, {
      method: 'POST',
      body: JSON.stringify({ customerId: customerA.id, quoteId: quote.body.data.id })
    });
    assert.equal(commercialOrder.status, 201);
    assert.equal(Number(commercialOrder.body.data.total), 110);
    assert.equal(Number(commercialOrder.body.data.margin), 40);
    const commercialOrderId = commercialOrder.body.data.id;

    const duplicateConversion = await request('/orders', tokenA, {
      method: 'POST',
      body: JSON.stringify({ customerId: customerA.id, quoteId: quote.body.data.id })
    });
    assert.equal(duplicateConversion.status, 409);

    const firstPartialPayment = await request('/orders/' + commercialOrderId + '/payments', tokenA, {
      method: 'POST',
      body: JSON.stringify({ amount: 40.005, method: 'bank_transfer', reference: 'partial-001' })
    });
    assert.equal(firstPartialPayment.status, 201);
    assert.equal(Number(firstPartialPayment.body.data.amount), 40.01);

    const invoiceIssued = await request('/orders/' + commercialOrderId + '/invoices', tokenA, {
      method: 'POST',
      body: JSON.stringify({ dueDate: '2027-03-20' })
    });
    assert.equal(invoiceIssued.status, 201);
    assert.equal(invoiceIssued.body.data.status, 'issued');

    const finalPartialPayment = await request('/orders/' + commercialOrderId + '/payments', tokenA, {
      method: 'POST',
      body: JSON.stringify({ amount: 69.99, method: 'mobile_money', reference: 'partial-002' })
    });
    assert.equal(finalPartialPayment.status, 201);

    const paidOrder = await request('/orders/' + commercialOrderId, tokenA);
    assert.equal(paidOrder.status, 200);
    assert.equal(Number(paidOrder.body.data.amount_paid), 110);
    assert.equal(Number(paidOrder.body.data.balance_due), 0);
    assert.equal(paidOrder.body.data.invoices[0].status, 'paid');

    const repeatedInvoice = await request('/orders/' + commercialOrderId + '/invoices', tokenA, {
      method: 'POST',
      body: JSON.stringify({})
    });
    assert.equal(repeatedInvoice.status, 200);
    assert.equal(repeatedInvoice.body.created, false);
    assert.equal(repeatedInvoice.body.data.id, invoiceIssued.body.data.id);

    const salesReport = await request('/reports/sales?from=2026-01-01&to=2027-12-31', tokenA);
    assert.equal(salesReport.status, 200);
    assert.ok(salesReport.body.byCurrency.some(row => row.currency === 'USD'));
    assert.ok(salesReport.body.byAgent.some(row => row.id === userA.id && Number(row.margin) >= 40));

    const expiredQuote = await request('/quotes', tokenA, {
      method: 'POST',
      body: JSON.stringify({
        customerId: customerA.id,
        currency: 'USD',
        validUntil: '2020-01-01',
        items: [{ description: 'Expired offer', serviceType: 'other', unitPrice: 10 }]
      })
    });
    assert.equal(expiredQuote.status, 201);
    const sendExpiredQuote = await request('/quotes/' + expiredQuote.body.data.id + '/send', tokenA, { method: 'POST' });
    assert.equal(sendExpiredQuote.status, 409);

    // Suppliers: list isolation and foreign-supplier rejection.
    const supplierA = await request('/suppliers', tokenA, {
      method: 'POST',
      body: JSON.stringify({ name: 'Agency A Supplier', type: 'hotel' })
    });
    assert.equal(supplierA.status, 201);
    const supplierB = await request('/suppliers', tokenB, {
      method: 'POST',
      body: JSON.stringify({ name: 'Agency B Supplier', type: 'airline' })
    });
    assert.equal(supplierB.status, 201);

    const suppliersA = await request('/suppliers', tokenA);
    assert.equal(suppliersA.status, 200);
    assert.ok(suppliersA.body.data.some(row => row.id === supplierA.body.data.id));
    assert.ok(!suppliersA.body.data.some(row => row.id === supplierB.body.data.id));

    // Team membership must not reveal users belonging to the other agency.
    const teamA = await request('/team', tokenA);
    assert.equal(teamA.status, 200);
    assert.ok(teamA.body.data.some(row => row.id === userA.id));
    assert.ok(!teamA.body.data.some(row => row.id === userB.id));

    const agentTeamAccess = await request('/team', tokenAgentA);
    assert.equal(agentTeamAccess.status, 403);
    const agentInvoiceAccess = await request('/orders/' + orderAId + '/invoices', tokenAgentA, {
      method: 'POST',
      body: JSON.stringify({})
    });
    assert.equal(agentInvoiceAccess.status, 403);

    // An agent cannot create an administrator, even inside their own agency.
    const agentAdminCreation = await request('/team', tokenAgentA, {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Unauthorized Admin',
        email: 'unauthorized-admin-' + Date.now() + '@example.test',
        password: 'integration-password-123',
        role: 'admin'
      })
    });
    assert.equal(agentAdminCreation.status, 403);

    // Role changes must invalidate the member's previously issued JWT.
    const changeAgentRole = await request('/team/' + agentA.id + '/role', tokenA, {
      method: 'PATCH',
      body: JSON.stringify({ role: 'accountant' })
    });
    assert.equal(changeAgentRole.status, 200);
    assert.equal(changeAgentRole.body.data.role, 'accountant');

    const staleAgentSession = await request('/customers', tokenAgentA);
    assert.equal(staleAgentSession.status, 401);

    const accountantA = { ...agentA, role: 'accountant', token_version: 1 };
    const tokenAccountantA = tokenFor(accountantA);
    const accountantTeamAccess = await request('/team', tokenAccountantA);
    assert.equal(accountantTeamAccess.status, 403);
    const accountantInvoiceAccess = await request('/orders/' + orderAId + '/invoices', tokenAccountantA, {
      method: 'POST',
      body: JSON.stringify({})
    });
    assert.equal(accountantInvoiceAccess.status, 201);

    // Deactivation also revokes an already issued session immediately.
    const deactivateAgent = await request('/team/' + agentA.id + '/status', tokenA, {
      method: 'PATCH',
      body: JSON.stringify({ active: false })
    });
    assert.equal(deactivateAgent.status, 200);
    assert.equal(deactivateAgent.body.data.active, false);
    const inactiveAgentSession = await request('/customers', tokenAccountantA);
    assert.equal(inactiveAgentSession.status, 401);

    // An owner cannot change a member belonging to another agency.
    const changeForeignRole = await request('/team/' + userB.id + '/role', tokenA, {
      method: 'PATCH',
      body: JSON.stringify({ role: 'manager' })
    });
    assert.equal(changeForeignRole.status, 404);

    // A foreign order or supplier cannot be used to create a booking.
    const foreignBooking = await request('/orders/' + orderId + '/bookings', tokenA, {
      method: 'POST',
      body: JSON.stringify({
        serviceType: 'hotel',
        supplierId: supplierA.body.data.id,
        startDate: '2027-03-10',
        endDate: '2027-03-12'
      })
    });
    assert.equal(foreignBooking.status, 404);

    const foreignSupplierBooking = await request('/orders/' + orderAId + '/bookings', tokenA, {
      method: 'POST',
      body: JSON.stringify({
        serviceType: 'hotel',
        supplierId: supplierB.body.data.id,
        startDate: '2027-03-10',
        endDate: '2027-03-12'
      })
    });
    assert.equal(foreignSupplierBooking.status, 404);

    const bookingB = await request('/orders/' + orderId + '/bookings', tokenB, {
      method: 'POST',
      body: JSON.stringify({
        serviceType: 'hotel',
        supplierId: supplierB.body.data.id,
        startDate: '2027-03-10',
        endDate: '2027-03-12',
        travelerName: 'Agency B traveler'
      })
    });
    assert.equal(bookingB.status, 201);

    const patchForeignBooking = await request('/bookings/' + bookingB.body.data.id, tokenA, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed' })
    });
    assert.equal(patchForeignBooking.status, 404);

    // Invoices must remain private and cannot be issued against a foreign order.
    const invoiceB = await request('/orders/' + orderId + '/invoices', tokenB, {
      method: 'POST',
      body: JSON.stringify({ dueDate: '2027-03-20' })
    });
    assert.equal(invoiceB.status, 201);
    const invoicesA = await request('/invoices', tokenA);
    assert.equal(invoicesA.status, 200);
    assert.ok(!invoicesA.body.data.some(row => row.id === invoiceB.body.data.id));

    const foreignInvoice = await request('/orders/' + orderId + '/invoices', tokenA, {
      method: 'POST',
      body: JSON.stringify({})
    });
    assert.equal(foreignInvoice.status, 404);

    const readForeignOrder = await request('/orders/' + orderId, tokenA);
    assert.equal(readForeignOrder.status, 404);

    const payForeignOrder = await request('/orders/' + orderId + '/payments', tokenA, {
      method: 'POST',
      body: JSON.stringify({ amount: 1, method: 'cash' })
    });
    assert.equal(payForeignOrder.status, 404);

    const paymentB = await request('/orders/' + orderId + '/payments', tokenB, {
      method: 'POST',
      body: JSON.stringify({ amount: 1, method: 'cash', reference: 'integration-test' })
    });
    assert.equal(paymentB.status, 201);

    // Audit events are recorded under the organization and actor that caused them.
    const auditA = await pool.query(
      'SELECT action, actor_id FROM audit_logs WHERE organization_id=$1',
      [orgA]
    );
    const auditB = await pool.query(
      'SELECT action, actor_id FROM audit_logs WHERE organization_id=$1',
      [orgB]
    );
    assert.ok(auditA.rows.length > 0);
    assert.ok(auditB.rows.length > 0);
    // Agency A actions were performed by both its owner and its agent (later promoted to accountant).
    assert.ok(auditA.rows.every(row => [userA.id, agentA.id].includes(row.actor_id)));
    assert.ok(auditB.rows.every(row => row.actor_id === userB.id));
  } finally {
    if (organizationIds.length) {
      await pool.query('DELETE FROM organizations WHERE id = ANY($1::uuid[])', [organizationIds]);
    }
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
});
