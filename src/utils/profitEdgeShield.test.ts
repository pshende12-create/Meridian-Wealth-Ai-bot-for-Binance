import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateProfitEdgeShield,
  isHighWhipUtcWindow,
  type ShieldKlineBar,
} from './profitEdgeShield.ts';
import type { BotPnlTradeRecord } from './botPnlAnalytics.ts';

function makeTrendBars(start: number, stepPct: number, count = 20): ShieldKlineBar[] {
  const out: ShieldKlineBar[] = [];
  let price = start;
  for (let i = 0; i < count; i++) {
    const next = price * (1 + stepPct / 100);
    out.push({
      openTime: i * 60_000,
      open: price,
      high: Math.max(price, next) * 1.001,
      low: Math.min(price, next) * 0.999,
      close: next,
    });
    price = next;
  }
  return out;
}

function makeClosedLoss(
  id: string,
  symbol: string,
  netPnlUsdt: number,
  closedAtIso: string,
  isSettlement = false
): BotPnlTradeRecord {
  return {
    id,
    botType: 'futures',
    source: 'binance_exchange',
    symbol,
    pair: `${symbol}/USDT`,
    side: 'LONG',
    directionVerified: true,
    status: 'CLOSED',
    orderId: id,
    leverage: 3,
    qty: isSettlement ? 0 : 10,
    entryPrice: isSettlement ? 0 : 10,
    exitPrice: isSettlement ? null : 9.8,
    orderUsdt: isSettlement ? 0 : 100,
    grossPnlUsdt: isSettlement ? 0 : netPnlUsdt,
    feeUsdt: isSettlement ? Math.abs(netPnlUsdt) : 0.03,
    fundingUsdt: 0,
    netPnlUsdt,
    roiPct: 0,
    openedAtIso: closedAtIso,
    closedAtIso,
    timestampMs: Date.parse(closedAtIso),
    note: isSettlement ? 'Binance Futures entry fee' : 'Binance Futures realized fill',
  };
}

// Calm UTC hour: 06:00 UTC
const CALM_NOW = Date.parse('2026-12-23T06:00:00.000Z');
// High-whip UTC hour: 15:10 UTC
const WHIP_NOW = Date.parse('2026-12-23T15:10:00.000Z');

test('isHighWhipUtcWindow flags 11 UTC and 14:30-15:59 UTC', () => {
  assert.equal(isHighWhipUtcWindow(CALM_NOW), false);
  assert.equal(isHighWhipUtcWindow(Date.parse('2026-12-23T11:20:00.000Z')), true);
  assert.equal(isHighWhipUtcWindow(WHIP_NOW), true);
  assert.equal(isHighWhipUtcWindow(Date.parse('2026-12-23T14:15:00.000Z')), false);
  assert.equal(isHighWhipUtcWindow(Date.parse('2026-12-23T14:35:00.000Z')), true);
});

test('allows clean High-Accuracy LONG setup aligned with BTC & 1h trend (TP1 partial does not conflict with TP2 R:R)', () => {
  const res = evaluateProfitEdgeShield({
    symbol: 'OP',
    pair: 'OPUSDT',
    direction: 'LONG',
    entryPrice: 100,
    stopLossPrice: 99.0, // 1.0% SL
    takeProfit1Price: 101.8, // 1.8% TP1 (High-Accuracy partial)
    takeProfit2Price: 102.6, // 2.6% TP2 -> net R:R = (2.6-0.07)/(1.0+0.07) = 2.36 >= 1.8
    usesMakerLimitEntry: true,
    openPositions: [],
    closedArchiveRecords: [],
    pairBars5m: makeTrendBars(99, 0.08),
    pairBars1h: makeTrendBars(95, 0.35),
    btcBars5m: makeTrendBars(90000, 0.04),
    btcBars1h: makeTrendBars(88000, 0.15),
    nowMs: CALM_NOW,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.ruleCode, 'ALLOWED');
  assert.ok(res.metrics.netRrTp2 >= 2.0);
  assert.ok(res.metrics.feeMultipleTp1 >= 10);
});

test('blocks Cluster SL Pause when 2 real losses occurred in last 1h, ignoring entry-fee settlements', () => {
  // 2 standalone fee settlements must NOT trigger cluster pause
  const onlySettlements = [
    makeClosedLoss('s1', 'DOT', -0.02, '2026-12-23T05:50:00.000Z', true),
    makeClosedLoss('s2', 'SPX', -0.02, '2026-12-23T05:55:00.000Z', true),
  ];
  const passRes = evaluateProfitEdgeShield({
    symbol: 'SOL',
    pair: 'SOLUSDT',
    direction: 'LONG',
    entryPrice: 100,
    stopLossPrice: 99.0,
    takeProfit1Price: 101.8,
    takeProfit2Price: 102.6,
    usesMakerLimitEntry: true,
    openPositions: [],
    closedArchiveRecords: onlySettlements,
    pairBars1h: makeTrendBars(95, 0.35),
    nowMs: CALM_NOW,
  });
  assert.equal(passRes.allowed, true);

  // 2 actual realized losses in 1h MUST pause new entries
  const twoRealLosses = [
    makeClosedLoss('l1', 'TRUMP', -0.63, '2026-12-23T05:20:00.000Z'),
    makeClosedLoss('l2', 'ETC', -0.57, '2026-12-23T05:45:00.000Z'),
  ];
  const blockRes = evaluateProfitEdgeShield({
    symbol: 'SOL',
    pair: 'SOLUSDT',
    direction: 'LONG',
    entryPrice: 100,
    stopLossPrice: 99.0,
    takeProfit1Price: 101.8,
    takeProfit2Price: 102.6,
    usesMakerLimitEntry: true,
    openPositions: [],
    closedArchiveRecords: twoRealLosses,
    nowMs: CALM_NOW,
  });
  assert.equal(blockRes.allowed, false);
  assert.equal(blockRes.ruleCode, 'CLUSTER_SL_PAUSE');
});

test('quarantines coin with 2 losses in 48h (like DOT)', () => {
  const dotLosses = [
    makeClosedLoss('d1', 'DOT', -0.34, '2026-12-22T12:00:00.000Z'),
    makeClosedLoss('d2', 'DOT', -0.90, '2026-12-23T01:00:00.000Z'),
  ];
  const res = evaluateProfitEdgeShield({
    symbol: 'DOT',
    pair: 'DOTUSDT',
    direction: 'LONG',
    entryPrice: 100,
    stopLossPrice: 99.0,
    takeProfit1Price: 101.8,
    takeProfit2Price: 102.6,
    usesMakerLimitEntry: true,
    openPositions: [],
    closedArchiveRecords: dotLosses,
    nowMs: CALM_NOW,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.ruleCode, 'COIN_QUARANTINE');
});

test('blocks altcoin LONG during fast BTC intraday dump', () => {
  const res = evaluateProfitEdgeShield({
    symbol: 'AVAX',
    pair: 'AVAXUSDT',
    direction: 'LONG',
    entryPrice: 100,
    stopLossPrice: 99.0,
    takeProfit1Price: 101.8,
    takeProfit2Price: 102.6,
    usesMakerLimitEntry: true,
    openPositions: [],
    closedArchiveRecords: [],
    pairBars1h: makeTrendBars(95, 0.2),
    btcBars5m: makeTrendBars(90000, -0.09), // fast BTC dump
    btcBars1h: makeTrendBars(92000, -0.2),
    nowMs: CALM_NOW,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.ruleCode, 'BTC_MACRO_VETO');
});

test('blocks counter-trend SHORT when 1h is bullish & blocks weak TP1 fee ratio on forced market entry', () => {
  const mtfBlock = evaluateProfitEdgeShield({
    symbol: 'FET',
    pair: 'FETUSDT',
    direction: 'SHORT',
    entryPrice: 100,
    stopLossPrice: 101.0,
    takeProfit1Price: 98.2,
    takeProfit2Price: 97.4,
    usesMakerLimitEntry: true,
    openPositions: [],
    closedArchiveRecords: [],
    pairBars1h: makeTrendBars(90, 0.3), // bullish 1h
    nowMs: CALM_NOW,
  });
  assert.equal(mtfBlock.allowed, false);
  assert.equal(mtfBlock.ruleCode, 'MTF_TREND_CONFLICT');

  const feeBlock = evaluateProfitEdgeShield({
    symbol: 'SOL',
    pair: 'SOLUSDT',
    direction: 'LONG',
    entryPrice: 100,
    stopLossPrice: 99.8,
    takeProfit1Price: 100.3, // 0.3% < 4 * 0.11% (0.44%) when forced market taker
    takeProfit2Price: 100.9,
    usesMakerLimitEntry: true,
    forceMarketEntry: true,
    openPositions: [],
    closedArchiveRecords: [],
    pairBars1h: makeTrendBars(95, 0.2),
    nowMs: CALM_NOW,
  });
  assert.equal(feeBlock.allowed, false);
  assert.equal(feeBlock.ruleCode, 'FEE_TO_TP1_LOW');
});

test('tightens correlation cap to 1 during UTC high-whip window (15:10 UTC)', () => {
  const res = evaluateProfitEdgeShield({
    symbol: 'TIA',
    pair: 'TIAUSDT',
    direction: 'LONG',
    entryPrice: 100,
    stopLossPrice: 99.0,
    takeProfit1Price: 101.8,
    takeProfit2Price: 102.6,
    usesMakerLimitEntry: true,
    openPositions: [{ symbol: 'SOL', direction: 'LONG' }],
    closedArchiveRecords: [],
    pairBars1h: makeTrendBars(95, 0.3),
    nowMs: WHIP_NOW,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.ruleCode, 'CORRELATION_CAP');
  assert.equal(res.isHighWhipSession, true);
});
