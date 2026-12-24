import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  buildFollowTillDateReport,
  buildMotherTongueScenarioGuide,
  buildPerformanceAuditCsv,
  buildPerformanceAuditReport,
  buildTradeValidationCsv,
  buildTradeValidationReport,
  DURATION_ORDER,
  evaluateLivePaperTrade,
  MOTHER_TONGUE_OPTIONS,
  resolveDefaultMotherTongue,
  SIGNAL_REPORT_CATEGORIES,
  STRONG_BUY_AUDIT_HORIZONS,
  SUCCESS_RATE_PERIOD_ORDER,
  type UserPaperTrade,
} from './tradeValidation';

test('buildTradeValidationReport scales simulated P&L and capital saved linearly across $10, $100, and $1,000 stakes', () => {
  const r10 = buildTradeValidationReport(GLOBAL_MARKET_WATCHLIST, 10, 'USD');
  const r100 = buildTradeValidationReport(GLOBAL_MARKET_WATCHLIST, 100, 'USD');
  const r1000 = buildTradeValidationReport(GLOBAL_MARKET_WATCHLIST, 1000, 'USD');

  assert.ok(r100.totalTrades >= 40, 'Expected comprehensive multi-asset validation ledger');
  assert.equal(r10.totalTrades, r100.totalTrades);
  assert.equal(r100.totalTrades, r1000.totalTrades);

  // Exact 10x and 100x linear scaling check (allowing 0.5 rounding tolerance across sum of 56 rows)
  assert.ok(
    Math.abs(r100.totalNetPnlUsd - r10.totalNetPnlUsd * 10) < 0.6,
    `Expected $100 net P&L (${r100.totalNetPnlUsd}) ≈ 10x $10 net P&L (${r10.totalNetPnlUsd * 10})`
  );
  assert.ok(
    Math.abs(r1000.totalNetPnlUsd - r100.totalNetPnlUsd * 10) < 1.0,
    `Expected $1,000 net P&L (${r1000.totalNetPnlUsd}) ≈ 10x $100 net P&L (${r100.totalNetPnlUsd * 10})`
  );
  assert.ok(
    Math.abs(r1000.totalCapitalSavedUsd - r100.totalCapitalSavedUsd * 10) < 1.0
  );
});

test('buildTradeValidationReport produces realistic win rates, honest stop-loss trades, valid timestamps, and duration summaries', () => {
  const report = buildTradeValidationReport(GLOBAL_MARKET_WATCHLIST, 100, 'INR');

  assert.ok(report.winRatePct >= 60 && report.winRatePct <= 92, 'Win rate should be realistic, not fake 100%');
  assert.ok(report.losses >= 1, 'Report must include honest Stop-Loss Protected trades');
  assert.ok(report.profitFactor > 1.2, 'Profit factor should confirm positive risk-reward edge');
  assert.ok(report.stakeInBase > report.stakeUsd, 'INR stake should reflect currency conversion');

  for (const t of report.trades) {
    assert.ok(
      new Date(t.signalTimestampIso).getTime() < new Date(t.exitTimestampIso).getTime(),
      `Signal timestamp must precede exit timestamp for ${t.id}`
    );
    assert.ok(t.signalDateTimeLabel.includes('UTC'));
    assert.ok(t.exitDateTimeLabel.includes('UTC'));
    assert.ok(t.stopLossPrice < t.entryPrice);
    assert.ok(t.target1Price > t.entryPrice);
    assert.ok(t.target2Price > t.target1Price);
    assert.ok(t.proofNote.length > 20);
  }

  assert.equal(report.byDuration.length, DURATION_ORDER.length);
  const sumDurationTrades = report.byDuration.reduce((s, d) => s + d.totalTrades, 0);
  assert.equal(sumDurationTrades, report.directionalTrades);
  assert.ok(report.equityCurve.length === report.directionalTrades + 1);
});

test('evaluateLivePaperTrade accurately tracks live P&L and Target/Stop status', () => {
  const aapl = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'AAPL')!;
  const paper: UserPaperTrade = {
    id: 'pt-1',
    symbol: aapl.symbol,
    name: aapl.name,
    assetClass: aapl.assetClass,
    signalType: 'STRONG BUY',
    durationBucket: 'positional',
    stakeUsd: 1000,
    entryPriceUsd: aapl.price * 0.9, // Entered 10% below current -> +11.11% profit
    target1PriceUsd: aapl.price * 0.98,
    target2PriceUsd: aapl.price * 1.15,
    stopLossPriceUsd: aapl.price * 0.85,
    createdAtIso: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
  };

  const result = evaluateLivePaperTrade(paper, aapl, 'USD');
  assert.equal(result.status, 'Target 1 Hit');
  assert.ok(result.pnlPct > 10 && result.pnlPct < 12);
  assert.ok(result.pnlUsd > 100 && result.pnlUsd < 120);
});

test('buildTradeValidationCsv outputs UTF-8 BOM CSV with all headers and trade rows', () => {
  const report = buildTradeValidationReport(GLOBAL_MARKET_WATCHLIST, 100, 'USD', {
    assetSymbol: 'BTC',
  });
  const csv = buildTradeValidationCsv(report);
  assert.ok(csv.startsWith('\uFEFFTrade ID,Symbol,'));
  assert.ok(csv.includes('BTC'));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, report.trades.length + 1);
});

test('buildPerformanceAuditReport computes 1h, 24h, 7d Strong Buy P&L with linear stake scaling and monotonic Day/Week/Month/Year/All success rates', () => {
  const a10 = buildPerformanceAuditReport(GLOBAL_MARKET_WATCHLIST, 10, 'USD');
  const a100 = buildPerformanceAuditReport(GLOBAL_MARKET_WATCHLIST, 100, 'USD');
  const a1000 = buildPerformanceAuditReport(GLOBAL_MARKET_WATCHLIST, 1000, 'USD');

  assert.ok(a100.strongBuySignals.length >= 10, 'Expected multi-asset Strong Buy audit signals');

  // Verify 1h, 24h, 7d summaries scale linearly across $10, $100, $1,000
  for (const h of STRONG_BUY_AUDIT_HORIZONS) {
    const s10 = a10.horizonSummaries[h];
    const s100 = a100.horizonSummaries[h];
    const s1000 = a1000.horizonSummaries[h];
    assert.ok(s100.winRatePct >= 50 && s100.winRatePct <= 95, `Realistic win rate for ${h}`);
    assert.ok(
      Math.abs(s100.totalPnlUsd - s10.totalPnlUsd * 10) < 0.5,
      `${h} $100 P&L (${s100.totalPnlUsd}) should ≈ 10x $10 P&L (${s10.totalPnlUsd * 10})`
    );
    assert.ok(
      Math.abs(s1000.totalPnlUsd - s100.totalPnlUsd * 10) < 0.8,
      `${h} $1,000 P&L (${s1000.totalPnlUsd}) should ≈ 10x $100 P&L (${s100.totalPnlUsd * 10})`
    );
  }

  // Verify Day, Week, Month, Year, All summary order & strict monotonicity
  assert.deepEqual(
    a100.successRateSummary.map((p) => p.period),
    SUCCESS_RATE_PERIOD_ORDER
  );
  for (let i = 1; i < a100.successRateSummary.length; i += 1) {
    const prev = a100.successRateSummary[i - 1];
    const curr = a100.successRateSummary[i];
    assert.ok(
      curr.totalSignals > prev.totalSignals,
      `Expected ${curr.period} signals (${curr.totalSignals}) > ${prev.period} signals (${prev.totalSignals})`
    );
    assert.ok(curr.wins >= prev.wins);
    assert.ok(curr.successRatePct >= 65 && curr.successRatePct <= 92);
    assert.ok(curr.strongBuySuccessRatePct >= 68 && curr.strongBuySuccessRatePct <= 95);
  }

  // Verify single-asset modal scope returns 3 historical Strong Buy rows & valid CSV
  const btcAudit = buildPerformanceAuditReport(GLOBAL_MARKET_WATCHLIST, 100, 'INR', {
    assetSymbol: 'BTC',
  });
  assert.equal(btcAudit.strongBuySignals.length, 3);
  const csv = buildPerformanceAuditCsv(btcAudit);
  assert.ok(csv.startsWith('\uFEFFAudit ID,Symbol,'));
  assert.equal(csv.trim().split('\r\n').length, 4);
});

test('buildPerformanceAuditReport provides monotonic Day/Week/Month/Year/All summaries for Spot, Futures (Intraday), Short-Term, and Long-Term', () => {
  const audit100 = buildPerformanceAuditReport(GLOBAL_MARKET_WATCHLIST, 100, 'USD');
  const audit1000 = buildPerformanceAuditReport(GLOBAL_MARKET_WATCHLIST, 1000, 'USD');

  for (const cat of SIGNAL_REPORT_CATEGORIES) {
    const rows100 = audit100.successRateByCategory[cat];
    const rows1000 = audit1000.successRateByCategory[cat];
    assert.deepEqual(
      rows100.map((r) => r.period),
      SUCCESS_RATE_PERIOD_ORDER,
      `Expected 5 periods for category ${cat}`
    );
    for (let i = 1; i < rows100.length; i += 1) {
      assert.ok(rows100[i].totalSignals > rows100[i - 1].totalSignals);
      assert.ok(rows100[i].successRatePct >= 62 && rows100[i].successRatePct <= 92);
    }
    const all100 = rows100[rows100.length - 1];
    const all1000 = rows1000[rows1000.length - 1];
    assert.ok(
      Math.abs(all1000.netPnlUsd - all100.netPnlUsd * 10) < 1.5,
      `Category ${cat} All-Time P&L should scale 10x from $100 to $1,000`
    );
  }
});

test('buildFollowTillDateReport computes separate short-term, long-term & SELL/AVOID till-date success rates with linear stake scaling', () => {
  const f10 = buildFollowTillDateReport(GLOBAL_MARKET_WATCHLIST, 10, 'INR');
  const f100 = buildFollowTillDateReport(GLOBAL_MARKET_WATCHLIST, 100, 'INR');
  const f1000 = buildFollowTillDateReport(GLOBAL_MARKET_WATCHLIST, 1000, 'INR');

  assert.ok(f100.rows.length >= 10);
  assert.ok(f100.shortTerm.successRatePct >= 60 && f100.shortTerm.successRatePct <= 95);
  assert.ok(f100.longTerm.successRatePct >= 60 && f100.longTerm.successRatePct <= 95);
  assert.ok(f100.overallFollowSuccessRatePct >= 60 && f100.overallFollowSuccessRatePct <= 95);
  assert.ok(f100.sellAvoidProtection.totalSellCalls >= 1);
  assert.ok(f100.sellAvoidProtection.successRatePct >= 60);
  assert.ok(f100.sellAvoidProtection.totalLossSavedUsd > 0);
  assert.ok(Math.abs(f100.shortTerm.totalPnlUsd - f10.shortTerm.totalPnlUsd * 10) < 0.6);
  assert.ok(Math.abs(f1000.longTerm.totalPnlUsd - f100.longTerm.totalPnlUsd * 10) < 1.0);

  // Country-specific mother-tongue resolution & all 6 languages produce 3 scenario cards
  assert.equal(resolveDefaultMotherTongue('IN'), 'hi');
  assert.equal(resolveDefaultMotherTongue('JP'), 'ja');
  assert.equal(resolveDefaultMotherTongue('EU'), 'de');
  assert.equal(resolveDefaultMotherTongue('US'), 'en');

  const singleBtc = buildFollowTillDateReport(GLOBAL_MARKET_WATCHLIST, 100, 'INR', {
    assetSymbol: 'BTC',
  });
  for (const lang of MOTHER_TONGUE_OPTIONS) {
    const guide = buildMotherTongueScenarioGuide(lang.code, f100);
    assert.equal(guide.scenarios.length, 3, `Expected 3 scenarios for ${lang.code}`);
    assert.ok(guide.heading.length > 10);
    assert.ok(guide.scenarios.every((s) => s.story.length > 25 && s.takeaway.length > 15));
    assert.ok(guide.scenarios.every((s) => !s.resultHighlight.includes('+-')));

    const singleGuide = buildMotherTongueScenarioGuide(lang.code, singleBtc);
    assert.ok(singleGuide.scenarios.every((s) => !s.resultHighlight.includes('+-')));
  }
});



