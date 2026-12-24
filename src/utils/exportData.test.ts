import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GLOBAL_MARKET_WATCHLIST,
  SEED_ACCOUNTS,
  SEED_ALERTS,
  SEED_HOLDINGS,
} from '../data/seedData';
import { computePortfolioSummary, computeRiskAssessment } from './finance';
import { buildScreenerDataset } from './screener';
import {
  buildInstitutionalCsv,
  escapeCsvCell,
  filterScreenerRowsForExport,
} from './exportData';

test('escapeCsvCell escapes commas, quotes, and newlines per RFC 4180', () => {
  assert.equal(escapeCsvCell('NVDA'), 'NVDA');
  assert.equal(escapeCsvCell('Apple, Inc.'), '"Apple, Inc."');
  assert.equal(escapeCsvCell('He said "Buy"'), '"He said ""Buy"""');
});

test('filterScreenerRowsForExport filters by ticker, region, or signal cleanly', () => {
  const rows = buildScreenerDataset(GLOBAL_MARKET_WATCHLIST, 'INR');
  const indiaRows = filterScreenerRowsForExport(rows, 'India');
  assert.ok(indiaRows.length >= 4);
  assert.ok(indiaRows.every((r) => r.region === 'India' || r.name.toLowerCase().includes('india')));

  const btcOnly = filterScreenerRowsForExport(rows, 'BTC');
  assert.equal(btcOnly.length, 1);
  assert.equal(btcOnly[0].symbol, 'BTC');
});

test('buildInstitutionalCsv produces UTF-8 BOM CSV for screener, portfolio, opportunities, and complete formats', () => {
  const rows = buildScreenerDataset(GLOBAL_MARKET_WATCHLIST, 'INR');
  const summary = computePortfolioSummary(SEED_ACCOUNTS, SEED_HOLDINGS, 'INR');
  const risk = computeRiskAssessment(SEED_ACCOUNTS, SEED_HOLDINGS, 'INR');

  for (const kind of ['screener', 'portfolio', 'opportunities', 'complete'] as const) {
    const res = buildInstitutionalCsv({
      kind,
      baseCurrency: 'INR',
      preferredCountry: 'IN',
      screenerRows: rows,
      holdings: SEED_HOLDINGS,
      accounts: SEED_ACCOUNTS,
      alerts: SEED_ALERTS,
      summary,
      risk,
      generatedAtIso: '2026-11-25T10:00:00.000Z',
    });
    assert.ok(res.csv.startsWith('\uFEFF'), `${kind} CSV must include UTF-8 BOM`);
    assert.ok(res.filename.endsWith('.csv'));
    assert.ok(res.rowCount > 0, `${kind} CSV should contain rows`);
    assert.ok(res.csv.includes('\r\n'));
  }
});
