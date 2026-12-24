import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTRY_OPTIONS,
  detectDefaultCountry,
  getCountryConfig,
  isValidCountryCode,
  prioritizeAssetsForCountry,
} from './country';

test('country options include India, US, UK, Europe, Japan, Switzerland, and Global with default currencies', () => {
  assert.equal(COUNTRY_OPTIONS.length, 7);
  assert.equal(getCountryConfig('IN').defaultCurrency, 'INR');
  assert.equal(getCountryConfig('US').defaultCurrency, 'USD');
  assert.equal(getCountryConfig('GB').defaultCurrency, 'GBP');
  assert.equal(getCountryConfig('EU').defaultCurrency, 'EUR');
  assert.equal(getCountryConfig('JP').defaultCurrency, 'JPY');
  assert.equal(getCountryConfig('CH').defaultCurrency, 'CHF');
  assert.equal(getCountryConfig('GLOBAL').defaultCurrency, 'USD');
});

test('isValidCountryCode validates only supported country codes', () => {
  assert.equal(isValidCountryCode('IN'), true);
  assert.equal(isValidCountryCode('US'), true);
  assert.equal(isValidCountryCode('GLOBAL'), true);
  assert.equal(isValidCountryCode('ZZ'), false);
  assert.equal(isValidCountryCode(null), false);
});

test('detectDefaultCountry maps timezone and locale to preferred country', () => {
  assert.equal(detectDefaultCountry('Asia/Kolkata', 'en-IN'), 'IN');
  assert.equal(detectDefaultCountry('America/New_York', 'en-US'), 'US');
  assert.equal(detectDefaultCountry('Europe/London', 'en-GB'), 'GB');
  assert.equal(detectDefaultCountry('Europe/Berlin', 'de-DE'), 'EU');
  assert.equal(detectDefaultCountry('Asia/Tokyo', 'ja-JP'), 'JP');
  assert.equal(detectDefaultCountry('Europe/Zurich', 'de-CH'), 'CH');
  assert.equal(detectDefaultCountry('UTC', 'en'), 'GLOBAL');
});

test('prioritizeAssetsForCountry surfaces matching regional assets first while preserving relative order', () => {
  const sample = [
    { symbol: 'AAPL', region: 'US' as const },
    { symbol: 'BTC', region: 'Global' as const },
    { symbol: 'RELIANCE.NS', region: 'India' as const },
    { symbol: 'TCS.NS', region: 'India' as const },
    { symbol: 'ASML', region: 'Europe' as const },
  ];

  const indiaSorted = prioritizeAssetsForCountry(sample, 'IN');
  assert.deepEqual(
    indiaSorted.slice(0, 2).map((a) => a.symbol),
    ['RELIANCE.NS', 'TCS.NS']
  );

  const usSorted = prioritizeAssetsForCountry(sample, 'US');
  assert.equal(usSorted[0].symbol, 'AAPL');

  const euSorted = prioritizeAssetsForCountry(sample, 'EU');
  assert.equal(euSorted[0].symbol, 'ASML');

  const globalSorted = prioritizeAssetsForCountry(sample, 'GLOBAL');
  assert.deepEqual(
    globalSorted.map((a) => a.symbol),
    sample.map((a) => a.symbol)
  );
});
