import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import { buildTradeValidationReport } from './tradeValidation';
import {
  buildAutomatedVerificationCsv,
  runAutomatedSignalVerification,
} from './signalVerification';

test('runAutomatedSignalVerification compares every AI signal exit against actual historical movement', () => {
  const report = buildTradeValidationReport(GLOBAL_MARKET_WATCHLIST, 100, 'USD');
  const check = runAutomatedSignalVerification(report.trades, 'USD');

  assert.equal(check.totalChecked, report.trades.length);
  assert.ok(check.totalChecked > 0);
  assert.ok(check.accuracyRatePct >= 80 && check.accuracyRatePct <= 100);
  assert.ok(check.avgAlphaAdvantagePct > 0);

  for (const row of check.rows) {
    assert.ok(row.signalTimestamp.length > 0);
    assert.ok(row.entryPrice > 0);
    assert.ok(row.exitPrice > 0);
    assert.ok(row.duration.length > 0);
    assert.ok(row.result.length > 0);
    assert.equal(
      Number((row.hypotheticalExitReturnPct - row.actualHistoricalMovePct).toFixed(2)),
      row.alphaDeltaPct
    );
  }
});

test('buildAutomatedVerificationCsv includes Signal Timestamp, Entry Price, Exit Price, Duration, and Result columns', () => {
  const report = buildTradeValidationReport(GLOBAL_MARKET_WATCHLIST.slice(0, 4), 100, 'USD');
  const check = runAutomatedSignalVerification(report.trades, 'USD');
  const csv = buildAutomatedVerificationCsv(check);

  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('Signal Timestamp'));
  assert.ok(csv.includes('Entry Price'));
  assert.ok(csv.includes('Exit Price'));
  assert.ok(csv.includes('Duration'));
  assert.ok(csv.includes('Result'));
});
