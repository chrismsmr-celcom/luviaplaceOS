const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const api = fs.readFileSync(path.join(__dirname, '..', 'pos', 'index.js'), 'utf8');
const views = fs.readFileSync(path.join(__dirname, '..', 'pos', 'public', 'views.js'), 'utf8');
const nav = fs.readFileSync(path.join(__dirname, '..', 'pos', 'public', 'os.js'), 'utf8');

function route(method, routePath) {
  const marker = "router." + method + "('" + routePath + "'";
  const start = api.indexOf(marker);
  assert.notEqual(start, -1, 'Route missing: ' + method.toUpperCase() + ' ' + routePath);
  const tail = api.slice(start);
  const next = tail.search(/\nrouter\.(?:get|post|put|patch|delete)\(/);
  return next < 0 ? tail : tail.slice(0, next);
}

test('operational overview is role protected and tenant scoped', () => {
  const source = route('get', '/admin/overview');
  assert.match(source, /allow\('owner','admin','manager'\)/);
  assert.match(source, /organization_id=\$1/);
  assert.match(source, /org\(req\)/);
  assert.match(source, /byAgent/);
  assert.match(source, /bookingsByStatus/);
  assert.match(source, /GROUP BY currency/);
  assert.match(source, /salesByCurrency/);
});

test('audit log is restricted and tenant scoped', () => {
  const source = route('get', '/audit-logs');
  assert.match(source, /allow\('owner','admin'\)/);
  assert.match(source, /a\.organization_id=\$1/);
  assert.match(source, /org\(req\)/);
  assert.match(source, /LIMIT \$6/);
});

// Audit payloads must not expose arbitrary metadata that could contain sensitive values.
test('audit endpoint does not return raw metadata', () => {
  const source = route('get', '/audit-logs');
  assert.doesNotMatch(source, /a\.metadata/);
});

test('role definitions and role changes are protected', () => {
  assert.match(route('get', '/roles'), /allow\('owner','admin'\)/);
  assert.match(route('post', '/team'), /req\.user\.role!=='owner'&&b\.role==='admin'/);
  const source = route('patch', '/team/:id/role');
  assert.match(source, /allow\('owner','admin'\)/);
  assert.match(source, /req\.params\.id===req\.user\.id/);
  assert.match(source, /target\.rows\[0\]\.role==='owner'/);
  assert.match(source, /token_version=token_version\+1/);
  assert.match(source, /await audit\(/);
});

test('account status changes revoke sessions and prevent self lockout', () => {
  const source = route('patch', '/team/:id/status');
  assert.match(source, /allow\('owner','admin'\)/);
  assert.match(source, /req\.params\.id===req\.user\.id/);
  assert.match(source, /target\.rows\[0\]\.role==='owner'/);
  assert.match(source, /token_version=token_version\+1/);
  assert.match(source, /await audit\(/);
});

test('admin pages are wired into the agency navigation and frontend', () => {
  assert.match(nav, /'admin-control'/);
  assert.match(nav, /'activity-log'/);
  assert.match(nav, /'roles'/);
  assert.match(views, /VIEWS\['admin-control'\]/);
  assert.match(views, /VIEWS\.roles/);
  assert.match(views, /VIEWS\['activity-log'\]/);
});
