import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBotThoughtStream,
  computeLiveTradePnl,
  computeTradeExecutionBlueprint,
  evaluateSpotBalanceReadiness,
  formatTradeDateTime,
  rankBinanceSpotGems,
  type LiveSpotTradeRecord,
} from './binanceLiveMonitor';
import type { BinanceBotTradePlan } from './binanceAiBot';
import type { BinanceLiveConnectionStatus } from './binanceLiveSetup';

function makePlan(overrides: Partial<BinanceBotTradePlan> = {}): BinanceBotTradePlan {
  return {
    symbol: 'SOL',
    pair: 'SOL/USDT',
    name: 'Solana',
    binanceTradeUrl: 'https://www.binance.com/en/trade/SOL_USDT',
    currentPrice: 200,
    change24h: 3.8,
    regime: 'BULL_BREAKOUT',
    strategyId: 'MOMENTUM_BREAKOUT',
    strategyName: 'Trend Breakout + Trailing Lock',
    side: 'LONG',
    entryPrice: 200,
    stopLossPrice: 193, // 3.5% stop
    tp1Price: 211.2, // +5.6%
    tp2Price: 221, // +10.5%
    tp3Price: 231.5, // +15.75%
    stopDistancePct: 3.5,
    rewardToRiskRatio: 3.0,
    blendedExpectedR: 3.0,
    recommendedSizeUsdt: 100,
    maxRiskUsdt: 3.5,
    confidenceScore: 86,
    gateApproved: true,
    gateReason: 'Passed all 7 layers',
    diagnostics: {
      rsi14: 56,
      emaSpreadPct: 4.1,
      volumePriceCorr: 0.94,
      drawdownFromPeakPct: 8.5,
      volatility: 0.032,
      preemptiveWarning: null,
      earlySwitchScore: 18,
    },
    ...overrides,
  };
}

test('computeTradeExecutionBlueprint calculates exact SL, Break-Even, TP1/TP2/TP3, Trailing TP & net profit for $10 trade', () => {
  const plan = makePlan();
  const bp = computeTradeExecutionBlueprint(plan, 10);

  assert.equal(bp.orderUsdt, 10);
  assert.equal(bp.estimatedQty, 0.05);
  assert.equal(bp.stopLossPct, 3.5);
  assert.equal(bp.maxLossUsdt, 0.35);
  assert.ok(bp.breakevenTriggerPrice > 200 && bp.breakevenTriggerPrice < 211.2);
  assert.ok(bp.breakevenLockPrice > 200);
  assert.equal(bp.tp1AllocationPct, 40);
  assert.equal(bp.tp2AllocationPct, 35);
  assert.equal(bp.tp3AllocationPct, 25);
  assert.ok(bp.tp1ProfitUsdt > 0);
  assert.ok(bp.tp2ProfitUsdt > 0);
  assert.ok(bp.tp3ProfitUsdt > 0);
  assert.equal(bp.trailingActivationPrice, bp.tp1Price);
  assert.ok(bp.trailingCallbackPct >= 1.2 && bp.trailingCallbackPct <= 2.2);
  assert.ok(bp.trailingTightCallbackPct < bp.trailingCallbackPct);
  assert.equal(bp.estimatedRoundTripFeeUsdt, 0.02);
  assert.ok(bp.blendedNetProfitUsdt > 0.9);
});

test('rankBinanceSpotGems prioritizes healthy Spot LONG gem over bearish SHORT_HEDGE and overbought setups', () => {
  const healthyGem = makePlan({
    symbol: 'SOL',
    pair: 'SOL/USDT',
    rewardToRiskRatio: 3.3,
    diagnostics: {
      rsi14: 54,
      emaSpreadPct: 4.2,
      volumePriceCorr: 0.96,
      drawdownFromPeakPct: 9,
      volatility: 0.03,
      preemptiveWarning: null,
      earlySwitchScore: 15,
    },
  });
  const bearishHedge = makePlan({
    symbol: 'ONDO',
    pair: 'ONDO/USDT',
    side: 'SHORT_HEDGE',
    regime: 'DISTRIBUTION_HEDGE',
    diagnostics: {
      rsi14: 35,
      emaSpreadPct: -4.0,
      volumePriceCorr: 0.52,
      drawdownFromPeakPct: 18,
      volatility: 0.04,
      preemptiveWarning: 'Distribution detected',
      earlySwitchScore: 76,
    },
  });
  const overheated = makePlan({
    symbol: 'BTC',
    pair: 'BTC/USDT',
    change24h: 12.5,
    gateApproved: false,
    gateReason: 'Anti-FOMO blocked parabolic spike',
    diagnostics: {
      rsi14: 78,
      emaSpreadPct: 7.5,
      volumePriceCorr: 0.85,
      drawdownFromPeakPct: 0,
      volatility: 0.03,
      preemptiveWarning: null,
      earlySwitchScore: 40,
    },
  });

  const ranked = rankBinanceSpotGems([bearishHedge, overheated, healthyGem], 10);
  assert.equal(ranked[0].plan.symbol, 'SOL');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[0].spotBuyEligible, true);
  assert.equal(ranked[0].gemTier, 'Top Gem');

  const ondoRow = ranked.find((r) => r.plan.symbol === 'ONDO')!;
  assert.equal(ondoRow.spotBuyEligible, false);
  assert.equal(ondoRow.gemTier, 'Avoid (Defensive)');
});

test('evaluateSpotBalanceReadiness detects exact shortfall when free USDT is below $14.29 for a $10 trade at 30% Vault', () => {
  const connectedLowBalance: BinanceLiveConnectionStatus = {
    configured: true,
    connected: true,
    status: 'connected',
    environment: 'live_global',
    endpointHost: 'api.binance.com',
    serverLiveTradingEnabled: true,
    spotTradingEnabled: true,
    withdrawalsDisabled: true,
    permissionsVerified: true,
    freeUsdtBalance: 11.0,
    totalSpotUsdtEstimate: 11.0,
    safetyVaultFloorUsdt: 3.3,
    deployableUsdt: 7.7,
    requiredEnvVars: [],
    checkedAtIso: '2026-12-07T09:45:00.000Z',
    message: 'Connected',
  };

  const lowReadiness = evaluateSpotBalanceReadiness({
    liveStatus: connectedLowBalance,
    paperFreeUsdt: 10000,
    paperTotalEquityUsdt: 10000,
    plannedOrderUsdt: 10,
    maxCapUsdt: 10,
    reserveVaultPct: 30,
  });

  assert.equal(lowReadiness.isLiveBalance, true);
  assert.equal(lowReadiness.sufficient, false);
  assert.equal(lowReadiness.minRequiredFreeUsdt, 14.29);
  assert.equal(lowReadiness.shortfallUsdt, 3.29);
  assert.equal(lowReadiness.maxAffordableTrades, 0);

  const sufficientReadiness = evaluateSpotBalanceReadiness({
    liveStatus: {
      ...connectedLowBalance,
      freeUsdtBalance: 50,
      totalSpotUsdtEstimate: 50,
      safetyVaultFloorUsdt: 15,
      deployableUsdt: 35,
    },
    paperFreeUsdt: 10000,
    paperTotalEquityUsdt: 10000,
    plannedOrderUsdt: 10,
    maxCapUsdt: 25,
    reserveVaultPct: 30,
  });

  assert.equal(sufficientReadiness.sufficient, true);
  assert.equal(sufficientReadiness.shortfallUsdt, 0);
  assert.equal(sufficientReadiness.deployableUsdt, 35);
  assert.equal(sufficientReadiness.remainingFreeAfterTradeUsdt, 40);
  assert.equal(sufficientReadiness.maxAffordableTrades, 3);
});

test('computeLiveTradePnl activates Break-Even lock and Trailing TP stop accurately as price climbs', () => {
  const trade: LiveSpotTradeRecord = {
    id: 'live-1',
    orderId: 987654,
    symbol: 'SOL',
    pair: 'SOL/USDT',
    side: 'BUY',
    executionMode: 'binance_live_spot',
    endpointHost: 'api.binance.com',
    status: 'OPEN',
    executedAtIso: '2026-12-07T09:30:00.000Z',
    updatedAtIso: '2026-12-07T09:30:00.000Z',
    orderUsdt: 10,
    executedQty: 0.05,
    entryPrice: 200,
    stopLossPrice: 193,
    breakevenLockPrice: 200.3,
    tp1Price: 211.2,
    tp2Price: 221,
    tp3Price: 231.5,
    trailingCallbackPct: 1.5,
    highestSeenPrice: 200,
    strategyName: 'Trend Breakout + Trailing Lock',
    gemScore: 91,
    gemReason: 'Top Spot Gem',
  };

  // Price at +6.5% ($213 > TP1 $211.2): TP1 hit, Trailing TP active
  const snap = computeLiveTradePnl(trade, 213);
  assert.equal(snap.pnlPct, 6.5);
  assert.equal(snap.pnlUsdt, 0.65);
  assert.equal(snap.breakevenActive, true);
  assert.equal(snap.tp1Reached, true);
  assert.equal(snap.trailingActive, true);
  assert.ok(snap.activeTrailingStopPrice !== null && snap.activeTrailingStopPrice > 209);
  assert.ok(snap.activeStopPrice >= snap.activeTrailingStopPrice!);
});

test('buildBotThoughtStream returns timestamped thoughts covering scan, gem pick, balance, plan, and execution', () => {
  const ranked = rankBinanceSpotGems([makePlan()], 10);
  const balance = evaluateSpotBalanceReadiness({
    liveStatus: null,
    paperFreeUsdt: 10000,
    paperTotalEquityUsdt: 10000,
    plannedOrderUsdt: 10,
    maxCapUsdt: 10,
    reserveVaultPct: 30,
  });

  const thoughts = buildBotThoughtStream({
    rankedGems: ranked,
    selectedGem: ranked[0],
    balance,
    executionMode: 'paper',
    liveStatus: null,
    openTradesCount: 0,
    nowIso: '2026-12-07T09:45:12.000Z',
  });

  assert.equal(thoughts.length, 5);
  assert.deepEqual(
    thoughts.map((t) => t.stage),
    ['SCAN', 'GEM_PICK', 'BALANCE', 'PLAN', 'EXECUTION']
  );
  assert.ok(formatTradeDateTime('2026-12-07T09:45:12.000Z').includes('2026'));
});

test('recordBotLifecycleEvent tracks Bot Started and Bot Stopped exact date & time chronologically', async () => {
  const { INITIAL_BOT_LIFECYCLE_STATE, recordBotLifecycleEvent } = await import('./binanceLiveMonitor');
  const started = recordBotLifecycleEvent(
    INITIAL_BOT_LIFECYCLE_STATE,
    'STARTED',
    'binance_live_spot',
    'User started Live 1x Spot Monitor',
    '2026-12-07T09:51:00.000Z'
  );
  assert.equal(started.isActive, true);
  assert.equal(started.lastStartedAtIso, '2026-12-07T09:51:00.000Z');
  assert.equal(started.lastStoppedAtIso, null);
  assert.equal(started.events[0].action, 'STARTED');

  const stopped = recordBotLifecycleEvent(
    started,
    'STOPPED',
    'binance_live_spot',
    'User stopped Spot Bot',
    '2026-12-07T09:55:30.000Z'
  );
  assert.equal(stopped.isActive, false);
  assert.equal(stopped.lastStartedAtIso, '2026-12-07T09:51:00.000Z');
  assert.equal(stopped.lastStoppedAtIso, '2026-12-07T09:55:30.000Z');
  assert.equal(stopped.events.length, 2);
  assert.equal(stopped.events[0].action, 'STOPPED');
  assert.equal(stopped.events[1].action, 'STARTED');
});

test('computeBinanceHoldingCostBasis calculates moving weighted-average entry from Binance myTrades', async () => {
  const { computeBinanceHoldingCostBasis } = await import('./binanceLiveMonitor');
  const basis = computeBinanceHoldingCostBasis(
    [
      // Older closed cycle: buy 0.02 @ 400, sell 0.02 @ 420
      { price: 400, qty: 0.02, quoteQty: 8.0, isBuyer: true, time: 1700000001000 },
      { price: 420, qty: 0.02, quoteQty: 8.4, isBuyer: false, time: 1700000002000 },
      // Current active cycle: buy 0.022 BNB @ 445.00
      { price: 445, qty: 0.022, quoteQty: 9.79, isBuyer: true, time: 1700000005000 },
    ],
    0.021984
  );

  assert.ok(basis);
  assert.equal(basis!.avgEntryPrice, 445);
  assert.equal(basis!.costBasisUsdt, 9.78);
  assert.equal(basis!.source, 'binance_my_trades');
  assert.equal(basis!.entryTimeIso, new Date(1700000005000).toISOString());
});

test('enrichLiveSpotHoldingPnl and summarizeOpenPositionsPnl compute real P&L, SL risk, TP target & progress bar', async () => {
  const { enrichLiveSpotHoldingPnl, summarizeOpenPositionsPnl } = await import('./binanceLiveMonitor');

  const bnb = enrichLiveSpotHoldingPnl({
    symbol: 'BNB',
    pair: 'BNB/USDT',
    freeQty: 0.000984,
    lockedQty: 0.021,
    totalQty: 0.021984,
    livePrice: 455.0,
    avgEntryPrice: 445.0,
    entryTimeIso: '2026-12-08T01:47:00.000Z',
    entrySource: 'binance_my_trades',
    openSellOrders: [
      { orderId: 1, type: 'STOP_LOSS_LIMIT', price: 433.87, stopPrice: 435.4, origQty: 0.021 },
      { orderId: 2, type: 'LIMIT_MAKER', price: 485.03, stopPrice: 0, origQty: 0.021 },
    ],
  });

  assert.equal(bnb.hasOpenSellOrder, true);
  assert.equal(bnb.costBasisUsdt, 9.78);
  assert.equal(bnb.estimatedValueUsdt, 10.0);
  assert.equal(bnb.unrealizedPnlUsdt, 0.22);
  assert.equal(bnb.unrealizedPnlPct, 2.25);
  assert.equal(bnb.stopLossPrice, 435.4);
  assert.equal(bnb.takeProfitPrice, 485.03);
  assert.ok(bnb.riskAtSlUsdt !== null && bnb.riskAtSlUsdt < 0);
  assert.ok(bnb.rewardAtTpUsdt !== null && bnb.rewardAtTpUsdt > 0);
  assert.ok(bnb.slToTpProgressPct !== null && bnb.slToTpProgressPct > 35 && bnb.slToTpProgressPct < 45);
  assert.ok(bnb.entryMarkerPct !== null && bnb.entryMarkerPct < bnb.slToTpProgressPct!);

  const summary = summarizeOpenPositionsPnl([bnb]);
  assert.equal(summary.openCount, 1);
  assert.equal(summary.protectedCount, 1);
  assert.equal(summary.unprotectedCount, 0);
  assert.equal(summary.totalUnrealizedPnlUsdt, 0.22);
  assert.equal(summary.totalUnrealizedPnlPct, 2.25);
});

test('repriceCachedSpotHoldings updates live value, P&L & SL/TP progress from fresh public ticker prices', async () => {
  const { enrichLiveSpotHoldingPnl, repriceCachedSpotHoldings } = await import('./binanceLiveMonitor');

  const initial = enrichLiveSpotHoldingPnl({
    symbol: 'BNB',
    pair: 'BNB/USDT',
    freeQty: 0,
    lockedQty: 0.087,
    totalQty: 0.087,
    livePrice: 452.73,
    avgEntryPrice: 449.51,
    entryTimeIso: '2026-12-08T07:16:57.000Z',
    entrySource: 'binance_my_trades',
    openSellOrders: [
      { orderId: 1, type: 'STOP_LOSS_LIMIT', price: 434.0, stopPrice: 435.4, origQty: 0.087 },
      { orderId: 2, type: 'LIMIT_MAKER', price: 485.03, stopPrice: 0, origQty: 0.087 },
    ],
  });

  const repriced = repriceCachedSpotHoldings([initial], { BNB: 465.0 });
  assert.equal(repriced.length, 1);
  assert.equal(repriced[0].livePrice, 465.0);
  assert.equal(repriced[0].estimatedValueUsdt, 40.45);
  assert.ok((repriced[0].unrealizedPnlUsdt ?? 0) > (initial.unrealizedPnlUsdt ?? 0));
  assert.ok((repriced[0].slToTpProgressPct ?? 0) > (initial.slToTpProgressPct ?? 0));
});

test('evaluateSpotBalanceReadiness retains cached live balances when live Binance key hits temporary IP mismatch', () => {
  const disconnectedWithIpErr: BinanceLiveConnectionStatus = {
    configured: true,
    connected: false,
    status: 'error',
    environment: 'live_global',
    endpointHost: 'api.binance.com',
    serverLiveTradingEnabled: true,
    spotTradingEnabled: false,
    withdrawalsDisabled: true,
    permissionsVerified: false,
    freeUsdtBalance: 0,
    totalSpotUsdtEstimate: 0,
    safetyVaultFloorUsdt: 0,
    deployableUsdt: 0,
    requiredEnvVars: [],
    checkedAtIso: '2026-12-08T08:40:00.000Z',
    message: 'Binance (-2015)',
    outboundIp: '34.34.244.11',
  };

  const readiness = evaluateSpotBalanceReadiness({
    liveStatus: disconnectedWithIpErr,
    paperFreeUsdt: 10000,
    paperTotalEquityUsdt: 10000,
    plannedOrderUsdt: 10,
    maxCapUsdt: 10,
    reserveVaultPct: 30,
    cachedLiveBalances: {
      freeUsdtBalance: 89.99,
      totalSpotUsdtEstimate: 114.95,
    },
  });

  assert.equal(readiness.isLiveBalance, true);
  assert.equal(readiness.currentFreeUsdt, 89.99);
  assert.equal(readiness.totalEquityUsdt, 114.95);
  assert.match(readiness.sourceLabel, /Cached Snapshot/);
});

test('evaluateSpotBalanceReadiness with allowPaperFallback=false never leaks Paper funds into Real Live Bot', () => {
  const disconnectedNoCache: BinanceLiveConnectionStatus = {
    configured: true,
    connected: false,
    status: 'error',
    environment: 'live_global',
    endpointHost: 'api.binance.com',
    serverLiveTradingEnabled: true,
    spotTradingEnabled: false,
    withdrawalsDisabled: true,
    permissionsVerified: false,
    freeUsdtBalance: 0,
    totalSpotUsdtEstimate: 0,
    safetyVaultFloorUsdt: 0,
    deployableUsdt: 0,
    requiredEnvVars: [],
    checkedAtIso: '2026-12-08T14:55:00.000Z',
    message: 'Binance (-2015)',
    outboundIp: '34.34.244.11',
  };

  const readiness = evaluateSpotBalanceReadiness({
    liveStatus: disconnectedNoCache,
    paperFreeUsdt: 9609.73,
    paperTotalEquityUsdt: 9609.73,
    plannedOrderUsdt: 10,
    maxCapUsdt: 10,
    reserveVaultPct: 30,
    cachedLiveBalances: null,
    allowPaperFallback: false,
  });

  assert.equal(readiness.isLiveBalance, false);
  assert.equal(readiness.currentFreeUsdt, 0);
  assert.equal(readiness.totalEquityUsdt, 0);
  assert.equal(readiness.deployableUsdt, 0);
  assert.equal(readiness.maxAffordableTrades, 0);
  assert.equal(readiness.sufficient, false);
  assert.equal(readiness.sourceLabel, 'Live Binance Spot Wallet (Sync Required)');
  assert.equal(readiness.verdictLabel, 'AWAITING LIVE BINANCE SYNC');
});

test('resolveSpotBotRuntimeStatus shows Paused (Binance API Disconnected) instead of Running when API is disconnected', async () => {
  const { resolveSpotBotRuntimeStatus } = await import('./binanceLiveMonitor');
  const disconnectedStatus: BinanceLiveConnectionStatus = {
    configured: true,
    connected: false,
    status: 'error',
    environment: 'live_global',
    endpointHost: 'api.binance.com',
    serverLiveTradingEnabled: true,
    spotTradingEnabled: false,
    withdrawalsDisabled: true,
    permissionsVerified: false,
    freeUsdtBalance: 0,
    totalSpotUsdtEstimate: 0,
    safetyVaultFloorUsdt: 0,
    deployableUsdt: 0,
    requiredEnvVars: [],
    checkedAtIso: '2026-12-09T16:49:20.000Z',
    message: 'Binance (-2015)',
    outboundIp: '34.34.244.149',
  };

  const paused = resolveSpotBotRuntimeStatus({
    isActive: true,
    lastStoppedAtIso: null,
    liveStatus: disconnectedStatus,
    snapshotCapturedAtIso: '2026-12-08T07:16:57.000Z',
    nowMs: Date.parse('2026-12-09T16:49:20.000Z'),
  });

  assert.equal(paused.state, 'paused_disconnected');
  assert.equal(paused.isLiveConnected, false);
  assert.match(paused.bannerLabel, /Bot Paused.*Disconnected/i);
  assert.match(paused.stoppedCardLabel, /Paused.*Binance Sync Needed/i);
  assert.match(paused.watcherHint, /34\.34\.244\.149/);
  assert.equal(paused.isSnapshotStale, true);

  const live = resolveSpotBotRuntimeStatus({
    isActive: true,
    lastStoppedAtIso: null,
    liveStatus: {
      ...disconnectedStatus,
      connected: true,
      status: 'connected',
      spotTradingEnabled: true,
      permissionsVerified: true,
    },
    snapshotCapturedAtIso: '2026-12-09T16:49:00.000Z',
    nowMs: Date.parse('2026-12-09T16:49:20.000Z'),
  });
  assert.equal(live.state, 'running_live');
  assert.match(live.bannerLabel, /Bot Running.*Live Binance Connected/i);
  assert.equal(live.stoppedCardLabel, 'Currently Running');

  const stopped = resolveSpotBotRuntimeStatus({
    isActive: false,
    lastStoppedAtIso: null,
    liveStatus: disconnectedStatus,
  });
  assert.equal(stopped.state, 'stopped');
  assert.match(stopped.bannerLabel, /Bot Stopped/i);
});

test('isLiveSnapshotExpired automatically expires snapshots older than 5 minutes', async () => {
  const { isLiveSnapshotExpired, formatSnapshotAgeLabel } = await import('./binanceLiveMonitor');
  const nowMs = Date.parse('2026-12-09T16:50:00.000Z');
  assert.equal(isLiveSnapshotExpired('2026-12-09T16:47:00.000Z', nowMs), false);
  assert.equal(isLiveSnapshotExpired('2026-12-09T16:44:59.000Z', nowMs), true);
  assert.equal(isLiveSnapshotExpired('2026-12-08T07:16:57.000Z', nowMs), true);
  assert.equal(isLiveSnapshotExpired(null, nowMs), true);

  assert.equal(formatSnapshotAgeLabel(0.4), 'just now');
  assert.equal(formatSnapshotAgeLabel(12), '12m ago');
  assert.equal(formatSnapshotAgeLabel(135), '2h 15m ago');
  assert.equal(formatSnapshotAgeLabel(26 * 60), '1d 2h ago');
});



