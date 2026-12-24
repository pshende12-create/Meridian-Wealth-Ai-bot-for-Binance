import test from 'node:test';
import assert from 'node:assert/strict';
import type { BotPnlTradeRecord } from './botPnlAnalytics';
import {
  buildCaAuditJson,
  buildCaTaxCsv,
  buildDurationBucketAnalysis,
  buildEquityDrawdownCurve,
  buildExecutiveShareText,
  buildPivotCsv,
  buildPivotTable,
  classifyHoldBucket,
  computeExecutiveSummary,
  computeTaxSummary,
  createDefaultFullReportFilters,
  createDefaultTaxConfig,
  enrichProfitTrades,
  filterEnrichedTrades,
  formatHoldDurationDetailed,
  getIndiaFinancialYear,
  TAX_REGIME_PRESETS,
} from './fullProfitReportEngine';

function makeTrade(overrides: Partial<BotPnlTradeRecord>): BotPnlTradeRecord {
  return {
    id: 't1',
    botType: 'spot',
    source: 'bot_ledger',
    symbol: 'BTC',
    pair: 'BTC/USDT',
    side: 'LONG',
    status: 'CLOSED',
    orderId: 'ord-1',
    leverage: 1,
    qty: 0.01,
    entryPrice: 90000,
    exitPrice: 95000,
    orderUsdt: 900,
    grossPnlUsdt: 50,
    feeUsdt: 1.8,
    fundingUsdt: 0,
    netPnlUsdt: 48.2,
    roiPct: 5.36,
    openedAtIso: '2026-04-10T10:00:00.000Z',
    closedAtIso: '2026-04-10T14:30:00.000Z',
    timestampMs: Date.parse('2026-04-10T14:30:00.000Z'),
    note: 'Take Profit hit',
    ...overrides,
  };
}

test('formatHoldDurationDetailed formats seconds, minutes, hours, and multi-day spans accurately', () => {
  assert.equal(formatHoldDurationDetailed(0.5), '30s');
  assert.equal(formatHoldDurationDetailed(3.5), '3m 30s');
  assert.equal(formatHoldDurationDetailed(42), '42m');
  assert.equal(formatHoldDurationDetailed(270), '4h 30m');
  assert.equal(formatHoldDurationDetailed(1560), '1d 2h');
  assert.equal(formatHoldDurationDetailed(null), '—');
});

test('getIndiaFinancialYear switches cleanly at April 1 boundary', () => {
  assert.equal(getIndiaFinancialYear(Date.parse('2026-03-31T23:59:59.000Z')), 'FY 2025-26');
  assert.equal(getIndiaFinancialYear(Date.parse('2026-04-01T00:00:00.000Z')), 'FY 2026-27');
  assert.equal(getIndiaFinancialYear(Date.parse('2026-12-19T06:00:00.000Z')), 'FY 2026-27');
});

test('classifyHoldBucket maps durations into expected buckets', () => {
  assert.equal(classifyHoldBucket(2, false), 'lt_5m');
  assert.equal(classifyHoldBucket(30, false), '5m_1h');
  assert.equal(classifyHoldBucket(180, false), '1h_6h');
  assert.equal(classifyHoldBucket(900, false), '6h_24h');
  assert.equal(classifyHoldBucket(3000, false), '1d_7d');
  assert.equal(classifyHoldBucket(12000, false), 'gt_7d');
  assert.equal(classifyHoldBucket(50, true), 'open');
});

test('enrichProfitTrades computes start/end timing, hold hours/days, and India VDA tax without loss offset', () => {
  const tax = createDefaultTaxConfig();
  const sample = [
    makeTrade({
      id: 'w1',
      botType: 'spot',
      orderUsdt: 1000,
      grossPnlUsdt: 100,
      feeUsdt: 2,
      netPnlUsdt: 98,
      openedAtIso: '2026-04-10T10:00:00.000Z',
      closedAtIso: '2026-04-11T16:00:00.000Z', // 30 hours = 1.25 days
    }),
    makeTrade({
      id: 'l1',
      botType: 'futures',
      pair: 'ETH/USDT',
      symbol: 'ETH',
      side: 'SHORT',
      leverage: 3,
      orderUsdt: 500,
      grossPnlUsdt: -40,
      feeUsdt: 1,
      fundingUsdt: -0.5,
      netPnlUsdt: -41.5,
      openedAtIso: '2026-04-12T08:00:00.000Z',
      closedAtIso: '2026-04-12T08:45:00.000Z', // 45m
      note: 'Stop Loss triggered',
    }),
  ];

  const enriched = enrichProfitTrades(sample, tax);
  assert.equal(enriched[0].holdHours, 30);
  assert.equal(enriched[0].holdDays, 1.25);
  assert.equal(enriched[0].holdFormatted, '1d 6h');
  assert.equal(enriched[0].indiaFyKey, 'FY 2026-27');
  // India VDA 30% * 1.04 cess = 31.2% on gross profit 100 = 31.2
  assert.equal(enriched[0].estimatedTaxUsdt, 31.2);
  // 1% TDS on Spot proceeds (1000 + 100 = 1100) = 11
  assert.equal(enriched[0].estimatedTdsUsdt, 11);
  // Loss trade gets 0 tax credit under Sec 115BBH
  assert.equal(enriched[1].estimatedTaxUsdt, 0);
  assert.equal(enriched[1].estimatedTdsUsdt, 0);

  const taxSummary = computeTaxSummary(enriched, tax);
  assert.equal(taxSummary.taxableBaseUsdt, 100);
  assert.equal(taxSummary.lossOffsetDisallowedUsdt, 40);
  assert.equal(Number(taxSummary.totalEstimatedTaxUsdt.toFixed(2)), 31.2);
  assert.equal(Number(taxSummary.estimatedTdsUsdt.toFixed(2)), 11);

  // Business tax allows loss offset & fee deduction
  const bizTax = { ...TAX_REGIME_PRESETS.india_business, usdToInr: 84.5 };
  const bizSummary = computeTaxSummary(enriched, bizTax);
  assert.equal(Number(bizSummary.taxableBaseUsdt.toFixed(2)), 56.5); // 98 - 41.5
  assert.equal(bizSummary.lossOffsetDisallowedUsdt, 0);
});

test('filterEnrichedTrades filters accurately across desk, side, outcome, date range, and FY', () => {
  const tax = createDefaultTaxConfig();
  const enriched = enrichProfitTrades(
    [
      makeTrade({ id: 'a', botType: 'spot', side: 'LONG', netPnlUsdt: 50, openedAtIso: '2026-02-10T10:00:00.000Z', closedAtIso: '2026-02-10T12:00:00.000Z' }),
      makeTrade({ id: 'b', botType: 'futures', side: 'SHORT', pair: 'SOL/USDT', symbol: 'SOL', netPnlUsdt: -12, openedAtIso: '2026-05-01T10:00:00.000Z', closedAtIso: '2026-05-01T11:00:00.000Z' }),
      makeTrade({ id: 'c', botType: 'spot', side: 'LONG', status: 'OPEN', netPnlUsdt: 8, openedAtIso: '2026-05-02T10:00:00.000Z', closedAtIso: null }),
    ],
    tax
  );

  const f1 = { ...createDefaultFullReportFilters(), desk: 'futures' as const };
  assert.deepEqual(filterEnrichedTrades(enriched, f1).map((t) => t.id), ['b']);

  const f2 = { ...createDefaultFullReportFilters(), financialYear: 'FY 2025-26' };
  assert.deepEqual(filterEnrichedTrades(enriched, f2).map((t) => t.id), ['a']);

  const f3 = { ...createDefaultFullReportFilters(), outcome: 'OPEN' as const };
  assert.deepEqual(filterEnrichedTrades(enriched, f3).map((t) => t.id), ['c']);

  const f4 = { ...createDefaultFullReportFilters(), search: 'SOL' };
  assert.deepEqual(filterEnrichedTrades(enriched, f4).map((t) => t.id), ['b']);
});

test('buildPivotTable reconciles row totals, column totals, and grand total across dimensions', () => {
  const tax = createDefaultTaxConfig();
  const enriched = enrichProfitTrades(
    [
      makeTrade({ id: '1', botType: 'spot', pair: 'BTC/USDT', netPnlUsdt: 40, grossPnlUsdt: 41 }),
      makeTrade({ id: '2', botType: 'spot', pair: 'ETH/USDT', netPnlUsdt: -10, grossPnlUsdt: -9 }),
      makeTrade({ id: '3', botType: 'futures', pair: 'BTC/USDT', netPnlUsdt: 25, grossPnlUsdt: 26 }),
    ],
    tax
  );

  const pivot = buildPivotTable(enriched, 'pair', 'desk', 'netPnl');
  assert.equal(pivot.grandTotal.netPnlUsdt, 55);
  assert.equal(pivot.grandTotal.count, 3);
  const btcRow = pivot.rows.find((r) => r.rowKey === 'BTC/USDT');
  assert.ok(btcRow);
  assert.equal(btcRow.total.netPnlUsdt, 65);
  assert.equal(btcRow.cells['Real Spot'].netPnlUsdt, 40);
  assert.equal(btcRow.cells['Real Futures'].netPnlUsdt, 25);

  const csv = buildPivotCsv(pivot, 'Real Bot Desk', 'Pair', 'Net P&L (USDT)');
  assert.ok(csv.includes('GRAND TOTAL'));
  assert.ok(csv.includes('BTC/USDT'));
});

test('computeExecutiveSummary, duration buckets, drawdown curve, and CA exports work cleanly', () => {
  const tax = createDefaultTaxConfig();
  const enriched = enrichProfitTrades(
    [
      makeTrade({ id: '1', netPnlUsdt: 100, grossPnlUsdt: 102, openedAtIso: '2026-04-01T00:00:00.000Z', closedAtIso: '2026-04-01T02:00:00.000Z' }),
      makeTrade({ id: '2', netPnlUsdt: -40, grossPnlUsdt: -38, openedAtIso: '2026-04-02T00:00:00.000Z', closedAtIso: '2026-04-02T00:30:00.000Z' }),
      makeTrade({ id: '3', netPnlUsdt: 60, grossPnlUsdt: 62, openedAtIso: '2026-04-03T00:00:00.000Z', closedAtIso: '2026-04-05T00:00:00.000Z', note: '=SUM(A1:A2) formula test' }),
    ],
    tax
  );

  const summary = computeExecutiveSummary(enriched);
  assert.equal(summary.closedTrades, 3);
  assert.equal(summary.wins, 2);
  assert.equal(summary.losses, 1);
  assert.equal(summary.netRealizedPnlUsdt, 120);
  assert.equal(summary.maxDrawdownUsdt, 40);
  assert.equal(summary.profitFactor, 4); // 160 / 40
  assert.equal(summary.activeTradingDays, 3);

  const durations = buildDurationBucketAnalysis(enriched);
  assert.ok(durations.length >= 3);

  const curve = buildEquityDrawdownCurve(enriched);
  assert.equal(curve.length, 3);
  assert.equal(curve[1].drawdownUsdt, -40);
  assert.equal(curve[2].cumulativePnlUsdt, 120);

  const taxSummary = computeTaxSummary(enriched, tax);
  const csv = buildCaTaxCsv({
    trades: enriched,
    summary,
    taxSummary,
    taxConfig: tax,
    scopeLabel: 'Real Bot Desk',
  });
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('Start Time (IST)'));
  assert.ok(csv.includes('Hold Hours'));
  assert.ok(csv.includes("'=SUM(A1:A2)")); // CSV formula injection neutralized

  const json = JSON.parse(
    buildCaAuditJson({ trades: enriched, summary, taxSummary, taxConfig: tax, scopeLabel: 'Real Bot Desk' })
  );
  assert.equal(json.schemaVersion, '1.0');
  assert.equal(json.trades.length, 3);

  const shareText = buildExecutiveShareText({
    summary,
    taxSummary,
    taxConfig: tax,
    scopeLabel: 'Real Bot Desk',
    currency: 'INR',
  });
  assert.ok(shareText.includes('₹'));
  assert.ok(shareText.includes('CA Tax Estimate'));
});
