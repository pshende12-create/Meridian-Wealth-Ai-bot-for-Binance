import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitialWorkspaceBundle,
  isAppAdminAccount,
} from './portfolioIsolation';

test('isAppAdminAccount grants admin access strictly to the owner email or explicit admin preview', () => {
  assert.equal(isAppAdminAccount('pshende12@gmail.com', false), true);
  assert.equal(isAppAdminAccount('PSHENDE12@GMAIL.COM', false), true);
  assert.equal(isAppAdminAccount('investor@example.com', false), false);
  assert.equal(isAppAdminAccount(null, false), false);
  assert.equal(isAppAdminAccount(undefined, true), true);
});

test('regular non-admin users receive 100% clean empty workspace with zero dummy data', () => {
  const bundle = buildInitialWorkspaceBundle({
    isAdmin: false,
    includeAdminDemoData: true, // Even if passed true, must be ignored for non-admin!
    displayName: 'Sarah Miller',
    preferredCountry: 'GLOBAL',
    baseCurrency: 'USD',
  });

  assert.equal(bundle.profile.displayName, 'Sarah Miller');
  assert.equal(bundle.profile.preferredCountry, 'GLOBAL');
  assert.equal(bundle.profile.baseCurrency, 'USD');
  assert.equal(bundle.accounts.length, 0);
  assert.equal(bundle.holdings.length, 0);
  assert.equal(bundle.expenses.length, 0);
  assert.equal(bundle.alerts.length, 0);
  assert.equal(bundle.auditLogs.length, 0);
  assert.equal(bundle.notifications.length, 0);
});

test('signed-out non-admin guest never sees Alex Chen or mock holdings', () => {
  const bundle = buildInitialWorkspaceBundle({
    isAdmin: false,
    preferredCountry: 'GLOBAL',
    baseCurrency: 'USD',
  });

  assert.notEqual(bundle.profile.displayName, 'Alex Chen');
  assert.equal(bundle.profile.displayName, 'Global Investor');
  assert.equal(bundle.holdings.length, 0);
  assert.equal(bundle.accounts.length, 0);
});

test('admin can enable demo portfolio preview while retaining clean empty mode when disabled', () => {
  const withDemo = buildInitialWorkspaceBundle({
    isAdmin: true,
    includeAdminDemoData: true,
    displayName: 'Prashant',
    preferredCountry: 'GLOBAL',
    baseCurrency: 'USD',
  });
  assert.ok(withDemo.holdings.length > 0);
  assert.ok(withDemo.accounts.length > 0);

  const withoutDemo = buildInitialWorkspaceBundle({
    isAdmin: true,
    includeAdminDemoData: false,
    displayName: 'Prashant',
    preferredCountry: 'GLOBAL',
    baseCurrency: 'USD',
  });
  assert.equal(withoutDemo.holdings.length, 0);
  assert.equal(withoutDemo.accounts.length, 0);
});
