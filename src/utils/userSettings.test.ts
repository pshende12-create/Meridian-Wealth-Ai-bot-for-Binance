import test from 'node:test';
import assert from 'node:assert/strict';
import { getOptimizedDefaultSettings, sanitizeUserSettings } from './userSettings';

test('getOptimizedDefaultSettings enforces worldwide GLOBAL + USD standard by default', () => {
  const fromIndiaTz = getOptimizedDefaultSettings('Asia/Kolkata', 'en-IN');
  assert.equal(fromIndiaTz.theme, 'dark');
  assert.equal(fromIndiaTz.preferredCountry, 'GLOBAL');
  assert.equal(fromIndiaTz.baseCurrency, 'USD');
  assert.equal(fromIndiaTz.chartTimeframe, '1D');
  assert.equal(fromIndiaTz.projectionHorizon, 12);
  assert.equal(fromIndiaTz.opportunityScope, 'strong_buy');
  assert.equal(fromIndiaTz.volatilityThresholdPct, 2.5);
  assert.deepEqual(fromIndiaTz.watchlistSymbols, ['BTC', 'NVDA', 'ETH']);

  const fromUsTz = getOptimizedDefaultSettings('America/New_York', 'en-US');
  assert.equal(fromUsTz.preferredCountry, 'GLOBAL');
  assert.equal(fromUsTz.baseCurrency, 'USD');
});

test('sanitizeUserSettings preserves valid user choices and safely recovers invalid fields', () => {
  const fallback = getOptimizedDefaultSettings('UTC', 'en');
  const valid = sanitizeUserSettings(
    {
      theme: 'light',
      preferredCountry: 'IN',
      baseCurrency: 'INR',
      chartTimeframe: '1W',
      projectionHorizon: 24,
      opportunityScope: 'India',
      marketsRegionFilter: 'India',
      portfolioRange: '3M',
      volatilityThresholdPct: 4.0,
      activeTab: 'markets',
      watchlistSymbols: ['nvda', 'BTC', 'NVDA'],
    },
    fallback
  );

  assert.equal(valid.theme, 'light');
  assert.equal(valid.preferredCountry, 'IN');
  assert.equal(valid.baseCurrency, 'INR');
  assert.equal(valid.chartTimeframe, '1W');
  assert.equal(valid.projectionHorizon, 24);
  assert.equal(valid.opportunityScope, 'India');
  assert.equal(valid.marketsRegionFilter, 'India');
  assert.equal(valid.portfolioRange, '3M');
  assert.equal(valid.volatilityThresholdPct, 4.0);
  assert.equal(valid.activeTab, 'markets');
  assert.deepEqual(valid.watchlistSymbols, ['NVDA', 'BTC']);

  const corrupted = sanitizeUserSettings(
    {
      theme: 'neon',
      preferredCountry: 'INVALID',
      baseCurrency: 'FAKE',
      chartTimeframe: '99Z',
      projectionHorizon: 999,
      volatilityThresholdPct: -50,
    },
    fallback
  );
  assert.equal(corrupted.theme, 'dark');
  assert.equal(corrupted.preferredCountry, fallback.preferredCountry);
  assert.equal(corrupted.baseCurrency, fallback.baseCurrency);
  assert.equal(corrupted.chartTimeframe, '1D');
  assert.equal(corrupted.projectionHorizon, 12);
  assert.equal(corrupted.volatilityThresholdPct, 2.5);
});
