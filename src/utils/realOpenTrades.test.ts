import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deskToMarketFilter,
  filterRealOpenTrades,
  normalizeRealOpenTrades,
  summarizeRealOpenTrades,
} from './realOpenTrades';
import type { EnrichedLiveSpotHolding } from './binanceLiveMonitor';
import type { OpenFuturesPosition } from './binanceFuturesScalper';

const sampleSpot: EnrichedLiveSpotHolding = {
  symbol: 'BTC',
  pair: 'BTC/USDT',
  freeQty: 0.001,
  lockedQty: 0.001,
  totalQty: 0.002,
  livePrice: 50000,
  estimatedValueUsdt: 100,
  hasOpenSellOrder: true,
  openSellOrderIds: [101, 102],
  avgEntryPrice: 48000,
  entryTimeIso: '2026-12-12T12:00:00.000Z',
  entrySource: 'binance_my_trades',
  costBasisUsdt: 96,
  unrealizedPnlUsdt: 4,
  unrealizedPnlPct: 4.17,
  stopLossPrice: 47000,
  takeProfitPrice: 53000,
  distanceToSlPct: -6,
  distanceToTpPct: 6,
  riskAtSlUsdt: -2,
  rewardAtTpUsdt: 10,
  slToTpProgressPct: 50,
  entryMarkerPct: 16.7,
};

const sampleDustSpot: EnrichedLiveSpotHolding = {
  ...sampleSpot,
  symbol: 'BNB',
  pair: 'BNB/USDT',
  totalQty: 0.0005,
  livePrice: 450,
  estimatedValueUsdt: 0.225,
};

const sampleFutures: OpenFuturesPosition = {
  symbol: 'SOL',
  pair: 'SOLUSDT',
  direction: 'SHORT',
  positionAmt: 3,
  entryPrice: 60,
  markPrice: 58,
  unrealizedPnlUsdt: 6,
  roePct: 10,
  isolatedMarginUsdt: 60,
  leverage: 3,
  liquidationPrice: 78,
  breakEvenLocked: true,
  breakEvenStopPrice: 59.9,
  activeStopLossPrice: 59.8,
  activeTakeProfitPrice: 56,
  peakFavorablePrice: 57.5,
  trailingArmed: true,
  partialTp1Taken: true,
};

test('normalizeRealOpenTrades unifies Real Spot and Real Futures positions while filtering dust', () => {
  const trades = normalizeRealOpenTrades({
    spotHoldings: [sampleSpot, sampleDustSpot],
    futuresPositions: [sampleFutures],
  });

  assert.equal(trades.length, 2);
  assert.equal(trades[0].market, 'futures');
  assert.equal(trades[0].pair, 'SOL/USDT');
  assert.equal(trades[0].side, 'SHORT');
  assert.equal(trades[0].leverage, 3);
  assert.equal(trades[0].notionalValueUsdt, 174);
  assert.equal(trades[0].breakEvenLocked, true);
  assert.equal(trades[0].trailingArmed, true);
  assert.equal(trades[0].protectedOnExchange, true);
  assert.ok(trades[0].liquidationBufferPct !== null && trades[0].liquidationBufferPct > 30);

  assert.equal(trades[1].market, 'spot');
  assert.equal(trades[1].pair, 'BTC/USDT');
  assert.equal(trades[1].capitalDeployedUsdt, 96);
  assert.equal(trades[1].unrealizedPnlUsdt, 4);
  assert.equal(trades[1].openOrderCount, 2);
});

test('filterRealOpenTrades and summarizeRealOpenTrades compute combined real telemetry accurately', () => {
  const trades = normalizeRealOpenTrades({
    spotHoldings: [sampleSpot],
    futuresPositions: [sampleFutures],
  });

  assert.equal(filterRealOpenTrades(trades, 'all').length, 2);
  assert.equal(filterRealOpenTrades(trades, 'spot').length, 1);
  assert.equal(filterRealOpenTrades(trades, 'futures').length, 1);

  const summary = summarizeRealOpenTrades(trades);
  assert.equal(summary.totalOpenCount, 2);
  assert.equal(summary.spotOpenCount, 1);
  assert.equal(summary.futuresOpenCount, 1);
  assert.equal(summary.combinedUnrealizedPnlUsdt, 10);
  assert.equal(summary.combinedCapitalDeployedUsdt, 156);
  assert.equal(summary.combinedNotionalUsdt, 274);
  assert.equal(summary.protectedCount, 2);
  assert.equal(summary.breakEvenLockedCount, 1);
});

test('deskToMarketFilter maps active desk to matching market filter without cross-market leakage', () => {
  assert.equal(deskToMarketFilter('futures_scalp'), 'futures');
  assert.equal(deskToMarketFilter('futures_paper'), 'futures');
  assert.equal(deskToMarketFilter('live'), 'spot');
  assert.equal(deskToMarketFilter('paper'), 'spot');
  assert.equal(deskToMarketFilter(undefined), 'all');
});

test('market-scoped summaries isolate Futures KPIs from Spot positions and vice versa', () => {
  const tradesWithOnlySpot = normalizeRealOpenTrades({
    spotHoldings: [sampleSpot],
    futuresPositions: [],
  });

  const futuresOnlySummary = summarizeRealOpenTrades(
    filterRealOpenTrades(tradesWithOnlySpot, deskToMarketFilter('futures_scalp'))
  );
  assert.equal(futuresOnlySummary.totalOpenCount, 0);
  assert.equal(futuresOnlySummary.combinedUnrealizedPnlUsdt, 0);
  assert.equal(futuresOnlySummary.combinedCapitalDeployedUsdt, 0);
  assert.equal(futuresOnlySummary.protectedCount, 0);

  const spotOnlySummary = summarizeRealOpenTrades(
    filterRealOpenTrades(tradesWithOnlySpot, deskToMarketFilter('live'))
  );
  assert.equal(spotOnlySummary.totalOpenCount, 1);
  assert.equal(spotOnlySummary.combinedUnrealizedPnlUsdt, 4);
  assert.equal(spotOnlySummary.combinedCapitalDeployedUsdt, 96);
  assert.equal(spotOnlySummary.protectedCount, 1);
});

test('normalizeRealOpenTrades preserves Futures ledger/planned SL and unprotected SL diagnostic note', () => {
  const manualNoSlFutures: OpenFuturesPosition = {
    symbol: 'SOXS',
    pair: 'SOXSUSDT',
    direction: 'SHORT',
    positionAmt: 0.29,
    entryPrice: 44.58,
    markPrice: 41.39,
    unrealizedPnlUsdt: 0.925,
    roePct: 12.52,
    isolatedMarginUsdt: 7.39,
    leverage: 2,
    liquidationPrice: 65.558,
    breakEvenLocked: false,
    breakEvenStopPrice: 44.517,
    activeStopLossPrice: null,
    activeTakeProfitPrice: null,
    peakFavorablePrice: 41.39,
    trailingArmed: false,
    partialTp1Taken: false,
    openOrderCount: 0,
    openedAtIso: '2026-12-16T08:05:00.000Z',
    entrySourceLabel: 'Real Futures Bot Ledger',
    plannedStopLossPrice: 45.01,
    plannedTakeProfitPrice: 40.5,
    slDiagnosticNote:
      'Bot trade awaiting exchange SL attachment (click Arm Exchange SL or start auto-guard).',
  };

  const trades = normalizeRealOpenTrades({
    spotHoldings: [],
    futuresPositions: [manualNoSlFutures],
  });

  assert.equal(trades.length, 1);
  assert.equal(trades[0].pair, 'SOXS/USDT');
  assert.equal(trades[0].protectedOnExchange, false);
  assert.equal(trades[0].stopLossPrice, null);
  assert.equal(trades[0].plannedStopLossPrice, 45.01);
  assert.equal(trades[0].plannedTakeProfitPrice, 40.5);
  assert.equal(trades[0].openedAtIso, '2026-12-16T08:05:00.000Z');
  assert.equal(trades[0].entrySourceLabel, 'Real Futures Bot Ledger');
  assert.match(trades[0].slDiagnosticNote || '', /Arm Exchange SL/);
});
