import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBotLearningBrain,
  evaluateEntryWithLearning,
  getUtcSessionKey,
} from './botLearningEngine';
import type { BotPnlTradeRecord } from './botPnlAnalytics';
import {
  buildBinanceTpOnlyLimitOrderPlan,
  DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
  evaluateAutoEntryEligibility,
  evaluateManagedPositionAction,
  evaluateSafeReentryOpportunity,
  FALLBACK_SYMBOL_FILTERS,
  sanitizeAutoEngineConfig,
} from './binanceAutoEngine';
import type { LiveSpotTradeRecord } from './binanceLiveMonitor';
import {
  createInitialBinanceBotState,
  DEFAULT_BINANCE_BOT_CONFIG,
  runBinanceBotCycle,
} from './binanceAiBot';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';

function makeTrade(overrides: Partial<BotPnlTradeRecord> & { iso?: string }): BotPnlTradeRecord {
  const tsIso = overrides.iso || overrides.closedAtIso || overrides.openedAtIso || '2026-12-10T04:00:00.000Z';
  return {
    id: overrides.id || `t-${Math.random()}`,
    botType: overrides.botType || 'spot',
    source: overrides.source || 'binance_exchange',
    symbol: overrides.symbol || 'BNB',
    pair: overrides.pair || 'BNBUSDT',
    side: overrides.side || 'LONG',
    status: overrides.status || 'CLOSED',
    orderId: overrides.orderId ?? null,
    leverage: overrides.leverage ?? 1,
    qty: overrides.qty ?? 0.02,
    entryPrice: overrides.entryPrice ?? 455,
    exitPrice: overrides.exitPrice ?? 447,
    orderUsdt: overrides.orderUsdt ?? 9.1,
    grossPnlUsdt: overrides.grossPnlUsdt ?? -0.16,
    feeUsdt: overrides.feeUsdt ?? 0.01,
    fundingUsdt: overrides.fundingUsdt ?? 0,
    netPnlUsdt: overrides.netPnlUsdt ?? -0.17,
    roiPct: overrides.roiPct ?? -1.83,
    openedAtIso: overrides.openedAtIso || tsIso,
    closedAtIso: overrides.closedAtIso !== undefined ? overrides.closedAtIso : tsIso,
    timestampMs: overrides.timestampMs ?? Date.parse(tsIso),
    note: overrides.note || 'test trade',
  };
}

function makeOpenSpotTrade(overrides: Partial<LiveSpotTradeRecord> = {}): LiveSpotTradeRecord {
  return {
    id: 'live-eth-1',
    orderId: 5001,
    symbol: 'ETH',
    pair: 'ETHUSDT',
    side: 'BUY',
    executionMode: 'binance_live_spot',
    endpointHost: 'api.binance.com',
    status: 'OPEN',
    executedAtIso: '2026-12-10T01:00:00.000Z',
    updatedAtIso: '2026-12-10T01:00:00.000Z',
    orderUsdt: 10,
    executedQty: 0.0066,
    remainingQty: 0.0066,
    entryPrice: 1500,
    stopLossPrice: 1445,
    breakevenLockPrice: 1504,
    tp1Price: 1545,
    tp2Price: 1590,
    tp3Price: 1650,
    trailingCallbackPct: 1.5,
    highestSeenPrice: 1500,
    ocoStatus: 'PROTECTED',
    ocoOrderListId: 9911,
    activeOcoStopPrice: 1445,
    activeOcoTpPrice: 1635,
    breakevenLocked: false,
    tp1Filled: false,
    tp2Filled: false,
    reentryCount: 0,
    strategyName: 'Momentum Breakout',
    gemScore: 84,
    gemReason: 'Strong breakout',
    note: 'Open live Spot test trade',
    ...overrides,
  };
}

test('buildBotLearningBrain detects tight-SL shakeouts, losing coins, and choppy UTC sessions', () => {
  const trades: BotPnlTradeRecord[] = [
    makeTrade({ id: '1', symbol: 'BNB', pair: 'BNBUSDT', netPnlUsdt: -0.17, roiPct: -1.83, iso: '2026-12-10T03:00:00.000Z' }),
    makeTrade({ id: '2', symbol: 'BNB', pair: 'BNBUSDT', netPnlUsdt: -0.22, roiPct: -2.2, iso: '2026-12-10T04:00:00.000Z' }),
    makeTrade({ id: '3', symbol: 'ETH', pair: 'ETHUSDT', netPnlUsdt: 1.4, roiPct: 4.5, iso: '2026-12-10T15:00:00.000Z' }),
    makeTrade({ id: '4', symbol: 'ETH', pair: 'ETHUSDT', netPnlUsdt: 1.1, roiPct: 3.6, iso: '2026-12-10T16:00:00.000Z' }),
    makeTrade({ id: '5', symbol: 'ETH', pair: 'ETHUSDT', netPnlUsdt: 0.9, roiPct: 2.8, iso: '2026-12-10T17:00:00.000Z' }),
  ];

  const brain = buildBotLearningBrain(trades, '2026-12-10T04:10:00.000Z');
  assert.equal(brain.tightSlLossCount, 2);
  assert.equal(brain.recommendNoSlHoldMode, true);
  assert.ok(brain.recommendedSlBufferMultiplier > 1.2);

  const bnb = brain.coinProfiles.find((c) => c.symbol === 'BNB');
  assert.ok(bnb);
  assert.equal(bnb.status, 'MISTAKE_GUARD');
  assert.ok(bnb.scoreAdjustment >= 10);
  assert.ok(bnb.cooldownMinutes >= 60);

  const eth = brain.coinProfiles.find((c) => c.symbol === 'ETH');
  assert.ok(eth);
  assert.equal(eth.status, 'PROVEN_WINNER');
  assert.equal(eth.scoreAdjustment, -3);

  const asia = brain.sessionProfiles.find((s) => s.key === 'asia');
  assert.ok(asia);
  assert.equal(asia.status, 'CAUTION');
  assert.equal(asia.scorePenalty, 7);
});

test('evaluateEntryWithLearning blocks immediate re-entry on coin in Mistake Guard cooldown and boosts proven winners', () => {
  const trades: BotPnlTradeRecord[] = [
    makeTrade({ id: '1', symbol: 'BNB', pair: 'BNBUSDT', netPnlUsdt: -0.25, roiPct: -2.4, iso: '2026-12-10T04:00:00.000Z' }),
    makeTrade({ id: '2', symbol: 'BNB', pair: 'BNBUSDT', netPnlUsdt: -0.20, roiPct: -2.0, iso: '2026-12-10T03:00:00.000Z' }),
    makeTrade({ id: '3', symbol: 'BTC', pair: 'BTCUSDT', netPnlUsdt: 2.2, roiPct: 4.1, iso: '2026-12-10T15:00:00.000Z' }),
    makeTrade({ id: '4', symbol: 'BTC', pair: 'BTCUSDT', netPnlUsdt: 1.8, roiPct: 3.4, iso: '2026-12-10T16:00:00.000Z' }),
    makeTrade({ id: '5', symbol: 'BTC', pair: 'BTCUSDT', netPnlUsdt: 1.5, roiPct: 2.9, iso: '2026-12-10T17:00:00.000Z' }),
  ];

  const brain = buildBotLearningBrain(trades, '2026-12-10T04:10:00.000Z');

  const bnbBlocked = evaluateEntryWithLearning({
    brain,
    symbol: 'BNB',
    nowMs: Date.parse('2026-12-10T04:10:00.000Z'),
  });
  assert.equal(bnbBlocked.allowed, false);
  assert.match(bnbBlocked.blockReason || '', /cooling down/i);

  const bnbLater = evaluateEntryWithLearning({
    brain,
    symbol: 'BNB',
    nowMs: Date.parse('2026-12-10T06:30:00.000Z'),
  });
  assert.equal(bnbLater.allowed, true);
  assert.ok(bnbLater.minScoreBoost >= 10);

  const btcUs = evaluateEntryWithLearning({
    brain,
    symbol: 'BTC',
    nowMs: Date.parse('2026-12-10T16:00:00.000Z'),
  });
  assert.equal(btcUs.allowed, true);
  assert.ok(btcUs.minScoreBoost < 0);
  assert.equal(getUtcSessionKey('2026-12-10T16:00:00.000Z'), 'us_ny');
});

test('Zero-Loss Hold Mode builds valid TP-Only LIMIT SELL and replaces below-entry SL', () => {
  const filters = FALLBACK_SYMBOL_FILTERS.ETHUSDT;
  const tpPlan = buildBinanceTpOnlyLimitOrderPlan({
    availableQty: 0.0066,
    entryPrice: 1500,
    currentPrice: 1450,
    targetProfitPct: 2.5,
    filters,
  });
  assert.equal(tpPlan.valid, true);
  assert.ok(tpPlan.limitPriceNum >= 1537.5);
  assert.ok(tpPlan.limitPriceNum > 1500);

  const openTradeWithSl = makeOpenSpotTrade({
    entryPrice: 1500,
    activeOcoStopPrice: 1445,
    activeOcoTpPrice: 1635,
  });

  const action = evaluateManagedPositionAction({
    trade: openTradeWithSl,
    livePrice: 1451,
    filters,
    autoAttachOco: true,
    autoTrailingManager: true,
    disableStopLossHoldMode: true,
    tpOnlyTargetPct: 2.5,
  });
  assert.equal(action.action, 'PLACE_TP_ONLY_LIMIT');
  if (action.action === 'PLACE_TP_ONLY_LIMIT') {
    assert.ok(action.targetTp >= 1537.49);
  }

  const tpOnlyTrade = makeOpenSpotTrade({
    entryPrice: 1500,
    activeOcoStopPrice: null,
    activeOcoTpPrice: 1537.5,
  });
  const holdAction = evaluateManagedPositionAction({
    trade: tpOnlyTrade,
    livePrice: 1380,
    filters,
    autoAttachOco: true,
    autoTrailingManager: true,
    disableStopLossHoldMode: true,
    tpOnlyTargetPct: 2.5,
  });
  assert.equal(holdAction.action, 'HOLD');
});

test('Smart Dip DCA in Zero-Loss Hold Mode allows multi-step equal-size averaging while honoring Vault & Blue-Chip guard', () => {
  const cfg = sanitizeAutoEngineConfig({
    ...DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
    disableStopLossHoldMode: true,
    safeReentryEnabled: true,
    blueChipOnlyNoSl: true,
    dcaMaxReentries: 3,
    dcaDipStepPct: 4.5,
    reserveVaultPct: 30,
  });
  const trade = makeOpenSpotTrade({ entryPrice: 1500, reentryCount: 1, orderUsdt: 10 });

  const dcaRes = evaluateSafeReentryOpportunity({
    config: cfg,
    trade,
    livePrice: 1425,
    coinChange1hPct: 0.4,
    btcShield: null,
    freeUsdt: 60,
    totalEquityUsdt: 100,
  });
  assert.equal(dcaRes.shouldReenter, true);
  assert.equal(dcaRes.reentryUsdt, 10);

  const altTrade = makeOpenSpotTrade({ symbol: 'DOGE', pair: 'DOGEUSDT', entryPrice: 0.2, reentryCount: 0 });
  const altBlocked = evaluateSafeReentryOpportunity({
    config: cfg,
    trade: altTrade,
    livePrice: 0.18,
    coinChange1hPct: 0.5,
    btcShield: null,
    freeUsdt: 60,
    totalEquityUsdt: 100,
  });
  assert.equal(altBlocked.shouldReenter, false);
});

test('evaluateAutoEntryEligibility enforces Blue-Chip guard in Zero-Loss Hold Mode and Self-Learning Mistake Guard', () => {
  const cfg = sanitizeAutoEngineConfig({
    ...DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
    disableStopLossHoldMode: true,
    blueChipOnlyNoSl: true,
    adaptiveLearningEnabled: true,
  });
  const baseCandidate = {
    symbol: 'DOGE',
    pair: 'DOGEUSDT',
    spotBuyEligible: true,
    gemScore: 86,
    entryPrice: 0.2,
    stopLossPrice: 0.19,
    tp1Price: 0.21,
    tp2Price: 0.22,
    tp3Price: 0.24,
    trailingCallbackPct: 1.5,
    strategyName: 'Momentum',
    gemReason: 'High score',
  };

  const blueChipBlocked = evaluateAutoEntryEligibility({
    config: cfg,
    botActive: true,
    liveSpotArmed: true,
    openLiveTrades: [],
    candidate: baseCandidate,
    freeUsdt: 80,
    totalEquityUsdt: 100,
    lastAutoEntryAtIso: null,
  });
  assert.equal(blueChipBlocked.shouldEnter, false);
  assert.match(blueChipBlocked.reason, /Blue-Chip Only/i);

  const learningBlocked = evaluateAutoEntryEligibility({
    config: cfg,
    botActive: true,
    liveSpotArmed: true,
    openLiveTrades: [],
    candidate: { ...baseCandidate, symbol: 'BNB', pair: 'BNBUSDT' },
    learningEval: {
      allowed: false,
      minScoreBoost: 12,
      sizeMultiplier: 0.55,
      cfoRecommendedSizeMultiplier: 0.55,
      tiltProtectionActive: false,
      crowdTrapTriggered: false,
      crossBotGuardTriggered: false,
      patternEdgeBoost: 0,
      institutionalSampleCapApplied: false,
      correlationBlocked: false,
      accuracyHaltTriggered: false,
      clusterKey: 'PAYMENTS_EXCHANGE',
      clusterLabel: 'Payments & Exchange Majors',
      appliedReasons: ['BNB Mistake Guard'],
      blockReason: 'BNB cooling down after consecutive stop-outs.',
      coinStatus: 'MISTAKE_GUARD',
      sessionStatus: 'CAUTION',
    },
    freeUsdt: 80,
    totalEquityUsdt: 100,
    lastAutoEntryAtIso: null,
  });
  assert.equal(learningBlocked.shouldEnter, false);
  assert.match(learningBlocked.reason, /cooling down/i);
});

test('100% Local AI Brain generates Loss Autopsies (Revenge Re-Entry, False Breakout, Tight-SL) with zero external API', () => {
  const trades: BotPnlTradeRecord[] = [
    // 1. Tight-SL shakeout on SOL (held 60m, -2.1%)
    makeTrade({
      id: 'loss-1',
      symbol: 'SOL',
      pair: 'SOLUSDT',
      netPnlUsdt: -0.21,
      grossPnlUsdt: -0.2,
      feeUsdt: 0.01,
      roiPct: -2.1,
      openedAtIso: '2026-12-10T01:00:00.000Z',
      closedAtIso: '2026-12-10T02:00:00.000Z',
      timestampMs: Date.parse('2026-12-10T02:00:00.000Z'),
    }),
    // 2. Premature revenge re-entry on SOL 30m later
    makeTrade({
      id: 'loss-2',
      symbol: 'SOL',
      pair: 'SOLUSDT',
      netPnlUsdt: -0.35,
      grossPnlUsdt: -0.33,
      feeUsdt: 0.02,
      roiPct: -3.4,
      openedAtIso: '2026-12-10T02:15:00.000Z',
      closedAtIso: '2026-12-10T02:30:00.000Z',
      timestampMs: Date.parse('2026-12-10T02:30:00.000Z'),
    }),
    // 3. Quick false breakout on XRP (held 12m, -1.9%)
    makeTrade({
      id: 'loss-3',
      symbol: 'XRP',
      pair: 'XRPUSDT',
      netPnlUsdt: -0.19,
      grossPnlUsdt: -0.18,
      feeUsdt: 0.01,
      roiPct: -1.9,
      openedAtIso: '2026-12-10T03:00:00.000Z',
      closedAtIso: '2026-12-10T03:12:00.000Z',
      timestampMs: Date.parse('2026-12-10T03:12:00.000Z'),
    }),
  ];

  const brain = buildBotLearningBrain(trades, '2026-12-10T05:00:00.000Z');
  assert.equal(brain.usesExternalAiApi, false);
  assert.match(brain.engineMode, /Local/i);
  assert.equal(brain.postMortems.length, 3);

  const byId = new Map(brain.postMortems.map((p) => [p.tradeId, p]));
  assert.equal(byId.get('loss-1')?.diagnosisCode, 'TIGHT_SL_SHAKEOUT');
  assert.equal(byId.get('loss-2')?.diagnosisCode, 'PREMATURE_REENTRY_TILT');
  assert.equal(byId.get('loss-3')?.diagnosisCode, 'QUICK_FALSE_BREAKOUT');

  // 3 consecutive losses -> Global Tilt Shield ACTIVE (+8 score, 0.65x global size)
  assert.equal(brain.tiltProtection.status, 'TILT_SHIELD_ACTIVE');
  assert.equal(brain.tiltProtection.globalConsecutiveLosses, 3);
  assert.equal(brain.tiltProtection.extraScoreBoost, 8);
  assert.equal(brain.tiltProtection.globalSizeMultiplier, 0.65);

  const entryCheck = evaluateEntryWithLearning({
    brain,
    symbol: 'BTC',
    nowMs: Date.parse('2026-12-10T15:00:00.000Z'),
  });
  assert.equal(entryCheck.allowed, true);
  assert.equal(entryCheck.tiltProtectionActive, true);
  assert.ok(entryCheck.minScoreBoost >= 8);
  assert.equal(entryCheck.sizeMultiplier, 0.65);
});

test('100% Local AI Brain Profit Maximizer spots fast runners, early exits, and compounds proven winners up to 1.25x', () => {
  const trades: BotPnlTradeRecord[] = [
    // Fast momentum runner (+1.8% in 20m)
    makeTrade({
      id: 'win-fast',
      symbol: 'ETH',
      pair: 'ETHUSDT',
      netPnlUsdt: 1.8,
      grossPnlUsdt: 1.9,
      feeUsdt: 0.1,
      roiPct: 1.8,
      openedAtIso: '2026-12-10T14:00:00.000Z',
      closedAtIso: '2026-12-10T14:20:00.000Z',
      timestampMs: Date.parse('2026-12-10T14:20:00.000Z'),
    }),
    // Early TP exit (+1.3% over 3 hours)
    makeTrade({
      id: 'win-early',
      symbol: 'ETH',
      pair: 'ETHUSDT',
      netPnlUsdt: 1.3,
      grossPnlUsdt: 1.38,
      feeUsdt: 0.08,
      roiPct: 1.3,
      openedAtIso: '2026-12-10T14:00:00.000Z',
      closedAtIso: '2026-12-10T17:00:00.000Z',
      timestampMs: Date.parse('2026-12-10T17:00:00.000Z'),
    }),
    // Strong clean wins to unlock Proven Winner + 1.25x Kelly sizing
    ...([1, 2, 3] as const).map((idx) =>
      makeTrade({
        id: `win-strong-${idx}`,
        symbol: 'ETH',
        pair: 'ETHUSDT',
        netPnlUsdt: 4.5,
        grossPnlUsdt: 4.6,
        feeUsdt: 0.1,
        roiPct: 4.5,
        openedAtIso: `2026-12-10T14:00:00.000Z`,
        closedAtIso: `2026-12-10T18:0${idx}:00.000Z`,
        timestampMs: Date.parse(`2026-12-10T18:0${idx}:00.000Z`),
      })
    ),
  ];

  const brain = buildBotLearningBrain(trades, '2026-12-10T19:00:00.000Z');
  const byId = new Map(brain.postMortems.map((p) => [p.tradeId, p]));
  assert.equal(byId.get('win-fast')?.diagnosisCode, 'FAST_MOMENTUM_RUNNER');
  assert.equal(byId.get('win-early')?.diagnosisCode, 'EARLY_TP_EXIT');
  assert.equal(byId.get('win-strong-1')?.diagnosisCode, 'STRONG_EXECUTION');

  assert.equal(brain.profitOptimization.fastRunnerCount, 1);
  assert.equal(brain.profitOptimization.earlyExitCount, 1);
  assert.ok(brain.profitOptimization.estimatedMissedUpsideUsdt > 0);
  assert.ok(brain.profitOptimization.recommendedTpTargetPct >= 2.8);
  assert.equal(brain.profitOptimization.recommendedTrailingCallbackPct, 1.0);

  // Proven winner (5/5 wins = 100%) in Strong US/NY session -> safely capped at 1.25x
  const ethEval = evaluateEntryWithLearning({
    brain,
    symbol: 'ETH',
    nowMs: Date.parse('2026-12-10T16:00:00.000Z'),
  });
  assert.equal(ethEval.allowed, true);
  assert.equal(ethEval.coinStatus, 'PROVEN_WINNER');
  assert.equal(ethEval.sizeMultiplier, 1.25);
});

test('Paper Spot Zero-Loss Hold Mode holds through deep dip, averages down via Dip DCA, and books static TP-Only profit', () => {
  const initial = createInitialBinanceBotState({
    ...DEFAULT_BINANCE_BOT_CONFIG,
    startingCapitalUsdt: 1000,
    disableStopLossHoldMode: true,
    zeroLossTrailingTpEnabled: false,
    tpOnlyTargetPct: 2.5,
    dcaEnabled: true,
    dcaDipStepPct: 5.0,
    dcaMaxReentries: 2,
    blueChipOnlyNoSl: true,
  });

  const ethSeed = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'ETH');
  assert.ok(ethSeed, 'ETH seed asset exists in GLOBAL_MARKET_WATCHLIST');
  const startEntry = 2000;

  const seeded = {
    ...initial,
    isRunning: true,
    warmupCyclesRemaining: 0,
    availableUsdt: 800,
    positions: [
      {
        id: 'pos-eth-1',
        symbol: 'ETH',
        pair: 'ETHUSDT',
        side: 'LONG' as const,
        strategyId: 'MOMENTUM_BREAKOUT' as const,
        strategyName: 'Trend Breakout',
        entryPrice: startEntry,
        currentPrice: startEntry,
        stopLossPrice: 1940,
        initialStopLossPrice: 1940,
        tp1Price: 2060,
        tp2Price: 2120,
        tp3Price: 2200,
        tp1Hit: false,
        breakevenArmed: false,
        allocatedUsdt: 200,
        remainingUsdt: 200,
        riskUsdt: 6,
        rewardToRiskRatio: 3,
        unrealizedPnlUsdt: 0,
        realizedPnlUsdt: 0,
        dcaCount: 0,
        openedAtIso: '2026-12-10T01:00:00.000Z',
        lastActionNote: 'Opened',
      },
    ],
  };

  // Drop -10% (below $1940 SL) -> MUST NOT stop out, MUST execute Dip DCA #1 lowering Avg Entry to ~$1894.74!
  const afterDip = runBinanceBotCycle(seeded, [{ ...ethSeed, price: startEntry }], 'USD', {
    autoDeployNew: false,
    skipWarmup: true,
    priceOverrides: { ETH: 1800 },
  }).nextState;

  assert.equal(afterDip.closedTrades.length, 0);
  assert.equal(afterDip.positions.length, 1);
  assert.equal(afterDip.positions[0].dcaCount, 1);
  assert.ok(afterDip.positions[0].entryPrice < 1910);
  assert.equal(afterDip.positions[0].allocatedUsdt, 400);

  // Price rebounds to $1960 (still below original $2000 entry, but > +2.5% above new ~$1895 Avg Entry!) -> books clean profit!
  const afterBounce = runBinanceBotCycle(afterDip, [{ ...ethSeed, price: startEntry }], 'USD', {
    autoDeployNew: false,
    skipWarmup: true,
    priceOverrides: { ETH: 1960 },
  }).nextState;

  assert.equal(afterBounce.positions.length, 0);
  assert.equal(afterBounce.closedTrades.length, 1);
  assert.equal(afterBounce.closedTrades[0].outcome, 'TP2_PROFIT');
  assert.ok(afterBounce.closedTrades[0].realizedPnlUsdt > 0);
});

test('Paper Spot Zero-Loss Profit-Only Trailing TP rides rallies past +2.5% and locks higher profit on pullback', () => {
  const initial = createInitialBinanceBotState({
    ...DEFAULT_BINANCE_BOT_CONFIG,
    startingCapitalUsdt: 1000,
    disableStopLossHoldMode: true,
    zeroLossTrailingTpEnabled: true,
    zeroLossTrailingCallbackPct: 0.8,
    tpOnlyTargetPct: 2.5,
  });

  const ethSeed = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'ETH');
  assert.ok(ethSeed);
  const seeded = {
    ...initial,
    isRunning: true,
    warmupCyclesRemaining: 0,
    availableUsdt: 800,
    positions: [
      {
        id: 'pos-eth-trail',
        symbol: 'ETH',
        pair: 'ETHUSDT',
        side: 'LONG' as const,
        strategyId: 'MOMENTUM_BREAKOUT' as const,
        strategyName: 'Trend Breakout',
        entryPrice: 2000,
        currentPrice: 2000,
        stopLossPrice: 1940,
        initialStopLossPrice: 1940,
        tp1Price: 2060,
        tp2Price: 2120,
        tp3Price: 2200,
        tp1Hit: false,
        breakevenArmed: false,
        allocatedUsdt: 200,
        remainingUsdt: 200,
        riskUsdt: 6,
        rewardToRiskRatio: 3,
        unrealizedPnlUsdt: 0,
        realizedPnlUsdt: 0,
        dcaCount: 0,
        openedAtIso: '2026-12-10T01:00:00.000Z',
        lastActionNote: 'Opened',
      },
    ],
  };

  // Crosses +3% ($2060) -> arms trailing instead of capping exit at +2.5%
  const armed = runBinanceBotCycle(seeded, [{ ...ethSeed, price: 2000 }], 'USD', {
    autoDeployNew: false,
    skipWarmup: true,
    priceOverrides: { ETH: 2060 },
  }).nextState;
  assert.equal(armed.positions.length, 1);
  assert.equal(armed.positions[0].zeroLossTrailingArmed, true);

  // Pumps to +8% ($2160) -> keeps riding!
  const riding = runBinanceBotCycle(armed, [{ ...ethSeed, price: 2000 }], 'USD', {
    autoDeployNew: false,
    skipWarmup: true,
    priceOverrides: { ETH: 2160 },
  }).nextState;
  assert.equal(riding.positions.length, 1);
  assert.equal(riding.positions[0].highestPrice, 2160);

  // Pulls back -1.1% from peak ($2136) -> exits with +6.8% locked profit!
  const exited = runBinanceBotCycle(riding, [{ ...ethSeed, price: 2000 }], 'USD', {
    autoDeployNew: false,
    skipWarmup: true,
    priceOverrides: { ETH: 2136 },
  }).nextState;
  assert.equal(exited.positions.length, 0);
  assert.equal(exited.closedTrades.length, 1);
  assert.equal(exited.closedTrades[0].outcome, 'TP2_PROFIT');
  assert.ok(exited.closedTrades[0].returnPct >= 6.5);
});

test('Super Brain CFO Finance Manager computes expectancy, Profit Vault lock, Half-Kelly sizing & Compound vs Lockdown modes', () => {
  const winningSeries: BotPnlTradeRecord[] = [1, 2, 3, 4, 5].map((day) =>
    makeTrade({
      id: `cfo-win-${day}`,
      symbol: 'SOL',
      pair: 'SOLUSDT',
      side: 'LONG',
      netPnlUsdt: 4.0,
      grossPnlUsdt: 4.1,
      feeUsdt: 0.1,
      roiPct: 4.0,
      orderUsdt: 100,
      openedAtIso: `2026-12-0${day}T14:00:00.000Z`,
      closedAtIso: `2026-12-0${day}T14:30:00.000Z`,
      timestampMs: Date.parse(`2026-12-0${day}T14:30:00.000Z`),
      note: 'Rally Selected · Multi-Day Surge Hunter',
    })
  );
  const winBrain = buildBotLearningBrain(winningSeries, '2026-12-06T00:00:00.000Z');
  assert.equal(winBrain.financeManager.capitalMode, 'AGGRESSIVE_COMPOUND');
  assert.ok(winBrain.financeManager.expectancyPerTradeUsdt >= 3.9);
  assert.equal(winBrain.financeManager.profitVaultLockUsdt, 7.0); // 35% of $20
  assert.ok(winBrain.financeManager.recommendedSizeMultiplier >= 1.18);
  assert.equal(winBrain.dailyEvolution.activeTradingDays, 5);
  assert.equal(winBrain.dailyEvolution.dailyGreenStreak, 5);
  assert.ok(winBrain.dailyEvolution.superBrainIq > 140);
  assert.equal(winBrain.dailyEvolution.profitCatcherGrade, 'S+ UNBEATABLE');

  const drawdownSeries: BotPnlTradeRecord[] = [1, 2, 3].map((i) =>
    makeTrade({
      id: `cfo-loss-${i}`,
      symbol: 'DOGE',
      pair: 'DOGEUSDT',
      side: 'SHORT',
      netPnlUsdt: -5.0,
      grossPnlUsdt: -4.9,
      feeUsdt: 0.1,
      roiPct: -5.0,
      orderUsdt: 100,
      iso: `2026-12-10T0${i}:00:00.000Z`,
    })
  );
  const ddBrain = buildBotLearningBrain(drawdownSeries, '2026-12-10T05:00:00.000Z');
  assert.equal(ddBrain.financeManager.capitalMode, 'LOCKDOWN_DEFENSE');
  assert.equal(ddBrain.financeManager.riskOfRuinStatus, 'ELEVATED');
  assert.ok(ddBrain.financeManager.maxDrawdownUsdt >= 15);
  assert.ok(ddBrain.financeManager.recommendedSizeMultiplier <= 0.6);
});

test('Super Brain Pattern DNA & Crowd/Cross-Bot Shields learn from other bots mistakes and block crowded retail squeezes', () => {
  const ownFuturesTrades: BotPnlTradeRecord[] = [
    makeTrade({
      id: 'fut-rally-1',
      botType: 'futures',
      symbol: 'SOL',
      pair: 'SOLUSDT',
      side: 'LONG',
      netPnlUsdt: 3.2,
      roiPct: 3.2,
      openedAtIso: '2026-12-11T14:00:00.000Z',
      closedAtIso: '2026-12-11T14:25:00.000Z',
      timestampMs: Date.parse('2026-12-11T14:25:00.000Z'),
      note: 'Rally Selected · Breakout',
    }),
    makeTrade({
      id: 'fut-rally-2',
      botType: 'futures',
      symbol: 'ETH',
      pair: 'ETHUSDT',
      side: 'LONG',
      netPnlUsdt: 2.8,
      roiPct: 2.8,
      openedAtIso: '2026-12-12T15:00:00.000Z',
      closedAtIso: '2026-12-12T15:20:00.000Z',
      timestampMs: Date.parse('2026-12-12T15:20:00.000Z'),
      note: 'Rally Selected · Surge',
    }),
    makeTrade({
      id: 'fut-short-1',
      botType: 'futures',
      symbol: 'XRP',
      pair: 'XRPUSDT',
      side: 'SHORT',
      netPnlUsdt: -1.8,
      roiPct: -1.8,
      iso: '2026-12-12T02:00:00.000Z',
    }),
    makeTrade({
      id: 'fut-short-2',
      botType: 'futures',
      symbol: 'ADA',
      pair: 'ADAUSDT',
      side: 'SHORT',
      netPnlUsdt: -2.1,
      roiPct: -2.1,
      iso: '2026-12-12T03:00:00.000Z',
    }),
  ];

  // Cross-bot memory: Spot bot got burned twice on MEMEUSDT -> Futures bot must inherit Cross-Bot Shield!
  const crossSpotTrades: BotPnlTradeRecord[] = [
    makeTrade({
      id: 'spot-meme-loss-1',
      botType: 'spot',
      symbol: 'MEME',
      pair: 'MEMEUSDT',
      netPnlUsdt: -2.5,
      roiPct: -2.5,
      iso: '2026-12-12T01:00:00.000Z',
    }),
    makeTrade({
      id: 'spot-meme-loss-2',
      botType: 'spot',
      symbol: 'MEME',
      pair: 'MEMEUSDT',
      netPnlUsdt: -3.0,
      roiPct: -3.0,
      iso: '2026-12-12T04:00:00.000Z',
    }),
  ];

  const brain = buildBotLearningBrain(ownFuturesTrades, '2026-12-13T10:00:00.000Z', {
    crossBotRecords: crossSpotTrades,
  });

  // 10 Universal Crowd Shields always armed
  assert.equal(brain.crowdWisdom.totalUniversalShields, 10);
  assert.equal(brain.crowdWisdom.crossBotShieldedCoins, 1);

  // Pattern DNA detects LONG + Rally Selected as Dominant Edge and SHORT as Avoid Trap
  const longDir = brain.patternBrain.directionProfiles.find((d) => d.key === 'LONG');
  const shortDir = brain.patternBrain.directionProfiles.find((d) => d.key === 'SHORT');
  assert.equal(longDir?.status, 'DOMINANT_EDGE');
  assert.equal(shortDir?.status, 'AVOID_TRAP');

  // Evaluating MEME on Futures inherits Cross-Bot Mistake Shield from Spot bot!
  const memeEval = evaluateEntryWithLearning({
    brain,
    symbol: 'MEME',
    direction: 'SHORT',
    nowMs: Date.parse('2026-12-13T15:00:00.000Z'),
  });
  assert.equal(memeEval.crossBotGuardTriggered, true);
  assert.ok(memeEval.minScoreBoost >= 10); // +7 cross-bot + +6 SHORT trap

  // Evaluating crowded retail LONG (78% retail long + +0.08% funding + whales 35% long) triggers Live Crowd Squeeze Shield!
  const squeezeEval = evaluateEntryWithLearning({
    brain,
    symbol: 'BTC',
    direction: 'LONG',
    setupTag: 'CORE_SNIPER',
    publicLongPct: 78,
    fundingRatePct: 0.08,
    whaleLongPct: 35,
    nowMs: Date.parse('2026-12-13T15:00:00.000Z'),
  });
  assert.equal(squeezeEval.crowdTrapTriggered, true);
  assert.ok(squeezeEval.minScoreBoost >= 10);
  assert.ok(squeezeEval.sizeMultiplier <= 0.75);
});

test('Statistical Sample Guard caps early sizing at 1.05x below 10 trades and unlocks full 1.35x at 20+ trades', () => {
  // Small sample: 4 ETH wins -> still WARMUP_MICRO so winnerSizeCapMultiplier <= 1.05
  const smallSample = [1, 2, 3, 4].map((d) =>
    makeTrade({
      id: `small-eth-${d}`,
      symbol: 'ETH',
      pair: 'ETHUSDT',
      netPnlUsdt: 2.5,
      roiPct: 2.5,
      iso: `2026-12-0${d}T15:00:00.000Z`,
    })
  );
  const smallBrain = buildBotLearningBrain(smallSample, '2026-12-05T15:00:00.000Z');
  assert.equal(smallBrain.sampleGuard.maturityTier, 'WARMUP_MICRO');
  assert.equal(smallBrain.sampleGuard.winnerSizeCapMultiplier, 1.05);

  const cappedEval = evaluateEntryWithLearning({
    brain: smallBrain,
    symbol: 'ETH',
    direction: 'LONG',
    nowMs: Date.parse('2026-12-05T16:00:00.000Z'),
  });
  assert.equal(cappedEval.allowed, true);
  assert.equal(cappedEval.institutionalSampleCapApplied, true);
  assert.ok(cappedEval.sizeMultiplier <= 1.05);
  assert.ok(cappedEval.cfoRecommendedSizeMultiplier <= 1.05);

  // Mature sample: 22 winning trades -> STATISTICALLY_VALIDATED with full 1.35x cap unlocked
  const matureSample = Array.from({ length: 22 }, (_, i) =>
    makeTrade({
      id: `mature-eth-${i}`,
      symbol: 'ETH',
      pair: 'ETHUSDT',
      netPnlUsdt: 3.0,
      roiPct: 3.0,
      iso: new Date(Date.UTC(2026, 11, 1, 15, 0, 0) + i * 3600_000).toISOString(),
    })
  );
  const matureBrain = buildBotLearningBrain(matureSample, '2026-12-05T15:00:00.000Z');
  assert.equal(matureBrain.sampleGuard.maturityTier, 'STATISTICALLY_VALIDATED');
  assert.equal(matureBrain.sampleGuard.winnerSizeCapMultiplier, 1.35);

  const unlockedEval = evaluateEntryWithLearning({
    brain: matureBrain,
    symbol: 'ETH',
    direction: 'LONG',
    nowMs: Date.parse('2026-12-05T16:00:00.000Z'),
  });
  assert.equal(unlockedEval.allowed, true);
  assert.ok(unlockedEval.cfoRecommendedSizeMultiplier > 1.05);
});

test('Portfolio Correlation Cap blocks 3rd same-direction correlated Layer-1 position while permitting hedge or uncorrelated cluster', () => {
  const brain = buildBotLearningBrain([], '2026-12-10T10:00:00.000Z');
  const openL1Longs = [
    { symbol: 'SOL', direction: 'LONG' as const },
    { symbol: 'AVAX', direction: 'LONG' as const },
  ];

  const suiBlocked = evaluateEntryWithLearning({
    brain,
    symbol: 'SUI',
    direction: 'LONG',
    openPositions: openL1Longs,
    nowMs: Date.parse('2026-12-10T10:05:00.000Z'),
  });
  assert.equal(suiBlocked.allowed, false);
  assert.equal(suiBlocked.correlationBlocked, true);
  assert.match(suiBlocked.blockReason || '', /Portfolio Correlation Cap/i);

  const suiShortAllowed = evaluateEntryWithLearning({
    brain,
    symbol: 'SUI',
    direction: 'SHORT',
    openPositions: openL1Longs,
    nowMs: Date.parse('2026-12-10T10:05:00.000Z'),
  });
  assert.equal(suiShortAllowed.allowed, true);
  assert.equal(suiShortAllowed.correlationBlocked, false);

  const btcLongAllowed = evaluateEntryWithLearning({
    brain,
    symbol: 'BTC',
    direction: 'LONG',
    openPositions: openL1Longs,
    nowMs: Date.parse('2026-12-10T10:05:00.000Z'),
  });
  assert.equal(btcLongAllowed.allowed, true);
  assert.equal(btcLongAllowed.clusterKey, 'BTC_ETH_MAJORS');
});

test('Accuracy-Decay Auto-Halt circuit breaker blocks live entries on collapsing rolling edge while permitting shadow testing', () => {
  const decayingTrades: BotPnlTradeRecord[] = [
    makeTrade({ id: 'd1', symbol: 'ADA', pair: 'ADAUSDT', netPnlUsdt: 1.0, roiPct: 1.0, iso: '2026-12-01T10:00:00.000Z' }),
    makeTrade({ id: 'd2', symbol: 'XRP', pair: 'XRPUSDT', netPnlUsdt: -2.5, roiPct: -2.5, iso: '2026-12-02T10:00:00.000Z' }),
    makeTrade({ id: 'd3', symbol: 'DOT', pair: 'DOTUSDT', netPnlUsdt: 0.8, roiPct: 0.8, iso: '2026-12-03T10:00:00.000Z' }),
    makeTrade({ id: 'd4', symbol: 'LINK', pair: 'LINKUSDT', netPnlUsdt: -2.8, roiPct: -2.8, iso: '2026-12-04T10:00:00.000Z' }),
    makeTrade({ id: 'd5', symbol: 'UNI', pair: 'UNIUSDT', netPnlUsdt: -3.1, roiPct: -3.1, iso: '2026-12-05T10:00:00.000Z' }),
    makeTrade({ id: 'd6', symbol: 'AAVE', pair: 'AAVEUSDT', netPnlUsdt: -2.2, roiPct: -2.2, iso: '2026-12-06T10:00:00.000Z' }),
    makeTrade({ id: 'd7', symbol: 'APT', pair: 'APTUSDT', netPnlUsdt: -2.6, roiPct: -2.6, iso: '2026-12-07T10:00:00.000Z' }),
    makeTrade({ id: 'd8', symbol: 'SEI', pair: 'SEIUSDT', netPnlUsdt: -2.9, roiPct: -2.9, iso: '2026-12-08T10:00:00.000Z' }),
  ];

  const decayedBrain = buildBotLearningBrain(decayingTrades, '2026-12-09T12:00:00.000Z');
  assert.equal(decayedBrain.accuracyDecayGuard.status, 'AUTO_HALTED');
  assert.ok(decayedBrain.accuracyDecayGuard.rollingProfitFactor < 0.85);

  const liveBlocked = evaluateEntryWithLearning({
    brain: decayedBrain,
    symbol: 'BTC',
    direction: 'LONG',
    nowMs: Date.parse('2026-12-09T12:00:00.000Z'),
  });
  assert.equal(liveBlocked.allowed, false);
  assert.equal(liveBlocked.accuracyHaltTriggered, true);
  assert.match(liveBlocked.blockReason || '', /Accuracy-Decay Auto-Halt/i);

  const shadowAllowed = evaluateEntryWithLearning({
    brain: decayedBrain,
    symbol: 'BTC',
    direction: 'LONG',
    enforceAccuracyHalt: false,
    nowMs: Date.parse('2026-12-09T12:00:00.000Z'),
  });
  assert.equal(shadowAllowed.allowed, true);
  assert.equal(shadowAllowed.accuracyHaltTriggered, false);
});

test('Paper Chop Shield propagates recent Paper Futures SL streaks to Real Bot entry score, sizing, and coin shields', () => {
  const nowIso = '2026-12-23T12:00:00.000Z';
  const nowMs = Date.parse(nowIso);
  const paperChopTrades: BotPnlTradeRecord[] = [
    { ...makeTrade({ id: 'pf1', symbol: 'DOT', pair: 'DOTUSDT', netPnlUsdt: -352.66, roiPct: -3.53, iso: '2026-12-23T09:56:00.000Z' }), botType: 'paper_futures', source: 'paper_sim' },
    { ...makeTrade({ id: 'pf2', symbol: 'ONDO', pair: 'ONDOUSDT', netPnlUsdt: -466.67, roiPct: -4.67, iso: '2026-12-23T07:31:00.000Z' }), botType: 'paper_futures', source: 'paper_sim' },
    { ...makeTrade({ id: 'pf3', symbol: 'INJ', pair: 'INJUSDT', netPnlUsdt: -298.03, roiPct: -2.98, iso: '2026-12-23T07:03:00.000Z' }), botType: 'paper_futures', source: 'paper_sim' },
    { ...makeTrade({ id: 'pf4', symbol: 'WIF', pair: 'WIFUSDT', netPnlUsdt: -273.45, roiPct: -2.73, iso: '2026-12-23T02:37:00.000Z' }), botType: 'paper_futures', source: 'paper_sim' },
  ];

  // Real Futures brain has 0 losses on ONDO itself, but inherits Paper Futures' chop streak & ONDO shield
  const realBrain = buildBotLearningBrain([], nowIso, { crossBotRecords: paperChopTrades });
  assert.equal(realBrain.crowdWisdom.paperChopShield?.active, true);
  assert.equal(realBrain.crowdWisdom.paperChopShield?.severity, 'CHOP_ALERT');
  assert.equal(realBrain.crowdWisdom.paperChopShield?.extraScoreBoost, 8);
  assert.equal(realBrain.crowdWisdom.paperChopShield?.sizeMultiplier, 0.7);
  assert.ok(realBrain.lessons.some((l) => l.id === 'lesson-paper-chop-shield'));

  const ondoEval = evaluateEntryWithLearning({
    brain: realBrain,
    symbol: 'ONDO',
    direction: 'SHORT',
    nowMs,
  });
  assert.equal(ondoEval.crossBotGuardTriggered, true);
  assert.ok(ondoEval.minScoreBoost >= 12); // +4 ONDO cross-bot loss shield + +8 Paper Chop Shield
  assert.ok(ondoEval.sizeMultiplier <= 0.7);

  // When Paper trades are older than 12h (or stabilized by recent wins), Chop Shield clears automatically
  const clearedBrain = buildBotLearningBrain([], '2026-12-25T12:00:00.000Z', {
    crossBotRecords: paperChopTrades,
  });
  assert.equal(clearedBrain.crowdWisdom.paperChopShield?.active, false);
  assert.equal(clearedBrain.crowdWisdom.paperChopShield?.severity, 'CLEAR');
});



