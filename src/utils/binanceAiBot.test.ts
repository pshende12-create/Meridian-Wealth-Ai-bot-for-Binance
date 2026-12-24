import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  buildBinanceBotTradePlan,
  closeBinanceBotPositionManual,
  computeBinanceBotMetrics,
  createInitialBinanceBotState,
  DEFAULT_BINANCE_BOT_CONFIG,
  getBinanceEligibleAssets,
  openBinanceBotPosition,
  runBinanceBotCycle,
  scanBinanceUniverse,
  simulateBinanceScenarioShock,
} from './binanceAiBot';

test('getBinanceEligibleAssets strictly filters Binance crypto pairs and excludes stocks/ETFs', () => {
  const eligible = getBinanceEligibleAssets(GLOBAL_MARKET_WATCHLIST);
  assert.ok(eligible.length >= 4, 'Expected multiple Binance crypto pairs');
  assert.ok(eligible.every((a) => a.assetClass === 'crypto'));
  assert.ok(!eligible.some((a) => a.symbol === 'AAPL' || a.symbol === 'RELIANCE.NS'));
});

test('buildBinanceBotTradePlan enforces minimum 1:3 R:R and caps max risk at riskPerTradePct', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const config = {
    ...DEFAULT_BINANCE_BOT_CONFIG,
    startingCapitalUsdt: 10000,
    riskPerTradePct: 1.0,
    minRiskRewardRatio: 3.0,
  };
  const plan = buildBinanceBotTradePlan(btc, config, 10000, 'USD');

  assert.equal(plan.pair, 'BTC/USDT');
  assert.ok(plan.rewardToRiskRatio >= 3.0, `Expected R:R >= 3.0, got ${plan.rewardToRiskRatio}`);
  assert.equal(plan.maxRiskUsdt, 100);
  assert.ok(plan.recommendedSizeUsdt <= 2800, 'Single position capped <= 28% equity');
  assert.ok(plan.binanceTradeUrl.startsWith('https://www.binance.com/en/trade/BTC_USDT'));
});

test('runBinanceBotCycle opens protected positions, books TP1, and arms break-even stop-loss in Short-Term SL mode', () => {
  const initial = createInitialBinanceBotState({
    ...DEFAULT_BINANCE_BOT_CONFIG,
    disableStopLossHoldMode: false,
  });
  const cycle1 = runBinanceBotCycle(initial, GLOBAL_MARKET_WATCHLIST, 'USD', {
    autoDeployNew: true,
    now: new Date('2026-12-05T10:00:00.000Z'),
  });

  assert.ok(cycle1.nextState.positions.length > 0, 'Bot should deploy approved Binance positions');
  assert.ok(
    cycle1.nextState.positions.length <= DEFAULT_BINANCE_BOT_CONFIG.maxOpenPositions
  );

  // Move first LONG position to TP1 to verify partial booking + break-even SL lock
  const longPos = cycle1.nextState.positions.find((p) => p.side === 'LONG');
  assert.ok(longPos, 'Expected at least one LONG position');

  const cycle2 = runBinanceBotCycle(cycle1.nextState, GLOBAL_MARKET_WATCHLIST, 'USD', {
    autoDeployNew: false,
    now: new Date('2026-12-05T11:00:00.000Z'),
    priceOverrides: {
      [longPos.symbol]: longPos.tp1Price * 1.002,
    },
  });

  const updatedLong = cycle2.nextState.positions.find((p) => p.id === longPos.id);
  assert.ok(updatedLong, 'Position should remain open with 60% runner after TP1');
  assert.equal(updatedLong.tp1Hit, true);
  assert.equal(updatedLong.breakevenArmed, true);
  assert.equal(updatedLong.riskUsdt, 0, 'Remaining downside risk should be 0 after break-even lock');
  assert.ok(updatedLong.realizedPnlUsdt > 0, 'TP1 should realize positive profit');
});

test('simulateBinanceScenarioShock FLASH_CRASH triggers Pre-Emptive Capital Shield in Short-Term SL mode and defaults Zero-Loss Hold ON', () => {
  assert.equal(DEFAULT_BINANCE_BOT_CONFIG.disableStopLossHoldMode, true);
  assert.equal(DEFAULT_BINANCE_BOT_CONFIG.dcaEnabled, true);
  assert.equal(DEFAULT_BINANCE_BOT_CONFIG.blueChipOnlyNoSl, true);

  const initial = createInitialBinanceBotState({
    ...DEFAULT_BINANCE_BOT_CONFIG,
    disableStopLossHoldMode: false,
  });
  const { nextState, report } = simulateBinanceScenarioShock(
    initial,
    GLOBAL_MARKET_WATCHLIST,
    'FLASH_CRASH',
    'USD',
    new Date('2026-12-05T12:00:00.000Z')
  );

  assert.ok(report.includes('Pre-Emptive Capital Shield'));
  assert.ok(
    nextState.switchLog.some((e) => e.toStrategy.includes('Capital Shield')),
    'Switch log should record pre-emptive switch to Capital Shield'
  );

  const metrics = computeBinanceBotMetrics(nextState, GLOBAL_MARKET_WATCHLIST);
  // Capital preserved tightly (far better than an unhedged -8% crash)
  assert.ok(
    metrics.netReturnPct > -3.5,
    `Expected capital preservation better than -3.5%, got ${metrics.netReturnPct}%`
  );
});

test('openBinanceBotPosition and closeBinanceBotPositionManual update cash and closed trade ledger cleanly', () => {
  const initial = createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  const plans = scanBinanceUniverse(GLOBAL_MARKET_WATCHLIST, initial.config, 10000, 'USD');
  const approved = plans.find((p) => p.gateApproved)!;

  const { nextState: openedState, opened } = openBinanceBotPosition(
    initial,
    approved,
    new Date('2026-12-05T13:00:00.000Z')
  );
  assert.equal(opened, true);
  assert.equal(openedState.positions.length, 1);

  const pos = openedState.positions[0];
  const profitableExit =
    pos.side === 'SHORT_HEDGE' ? pos.entryPrice * 0.95 : pos.entryPrice * 1.05;
  const closedState = closeBinanceBotPositionManual(
    openedState,
    pos.id,
    profitableExit,
    new Date('2026-12-05T14:00:00.000Z')
  );

  assert.equal(closedState.positions.length, 0);
  assert.equal(closedState.closedTrades.length, 1);
  assert.ok(closedState.closedTrades[0].realizedPnlUsdt > 0);
  assert.ok(closedState.availableUsdt > DEFAULT_BINANCE_BOT_CONFIG.startingCapitalUsdt);
});

test('Anti-FOMO filter blocks parabolic spike tops and 30% USDT Safety Vault is never breached', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const overheatedPump = { ...btc, change24h: 18.5, price: btc.price * 1.18 };
  const plan = buildBinanceBotTradePlan(
    overheatedPump,
    { ...DEFAULT_BINANCE_BOT_CONFIG, antiFomoFilterEnabled: true },
    10000,
    'USD'
  );
  // Either shifts to DISTRIBUTION_HEDGE or blocks LONG FOMO chase
  if (plan.side === 'LONG') {
    assert.equal(plan.gateApproved, false);
    assert.ok(plan.gateReason.includes('Anti-FOMO'));
  }

  // Test 30% USDT Safety Vault floor ($3,000 protected out of $10,000)
  const initial = createInitialBinanceBotState({
    ...DEFAULT_BINANCE_BOT_CONFIG,
    startingCapitalUsdt: 10000,
    usdtSafetyVaultPct: 30,
    maxOpenPositions: 10,
  });
  const cycle = runBinanceBotCycle(initial, GLOBAL_MARKET_WATCHLIST, 'USD', {
    autoDeployNew: true,
    now: new Date('2026-12-05T15:00:00.000Z'),
  });
  assert.ok(
    cycle.nextState.availableUsdt >= 2999,
    `Expected >= $3,000 USDT Safety Vault untouched, got $${cycle.nextState.availableUsdt}`
  );
});

test('emergencyExitAllToUsdt exits all open positions and parks 100% capital in USDT', async () => {
  const { emergencyExitAllToUsdt } = await import('./binanceAiBot');
  const initial = createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  const { nextState: deployed } = runBinanceBotCycle(initial, GLOBAL_MARKET_WATCHLIST, 'USD', {
    autoDeployNew: true,
    now: new Date('2026-12-05T15:30:00.000Z'),
  });
  assert.ok(deployed.positions.length > 0);

  const { nextState: shielded, closedCount } = emergencyExitAllToUsdt(
    deployed,
    GLOBAL_MARKET_WATCHLIST,
    new Date('2026-12-05T15:35:00.000Z')
  );
  assert.equal(closedCount, deployed.positions.length);
  assert.equal(shielded.positions.length, 0);
  assert.equal(shielded.isRunning, false);
  assert.ok(shielded.availableUsdt > 9500);
});

test('startBinanceSpotAutopilot enforces 3-cycle warmup and staggered max-1 entry per cycle', async () => {
  const {
    startBinanceSpotAutopilot,
    sortSpotPlansFixedOrder,
    scanBinanceUniverse,
    SPOT_BOT_WARMUP_CYCLES,
  } = await import('./binanceAiBot');

  const initial = createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  const started = startBinanceSpotAutopilot(initial, SPOT_BOT_WARMUP_CYCLES);
  assert.equal(started.warmupCyclesRemaining, 3);

  // Cycle 1-3 analyze market trend without opening blind trades
  const c1 = runBinanceBotCycle(started, GLOBAL_MARKET_WATCHLIST, 'USD', { autoDeployNew: true });
  assert.equal(c1.nextState.positions.length, 0);
  assert.equal(c1.nextState.warmupCyclesRemaining, 2);

  const c2 = runBinanceBotCycle(c1.nextState, GLOBAL_MARKET_WATCHLIST, 'USD', { autoDeployNew: true });
  assert.equal(c2.nextState.positions.length, 0);
  assert.equal(c2.nextState.warmupCyclesRemaining, 1);

  const c3 = runBinanceBotCycle(c2.nextState, GLOBAL_MARKET_WATCHLIST, 'USD', { autoDeployNew: true });
  assert.equal(c3.nextState.positions.length, 0);
  assert.equal(c3.nextState.warmupCyclesRemaining, 0);

  // Cycle 4 deploys at most 1 highest-conviction asset (never 3 correlated assets in one tick!)
  const c4 = runBinanceBotCycle(c3.nextState, GLOBAL_MARKET_WATCHLIST, 'USD', { autoDeployNew: true });
  assert.ok(c4.nextState.positions.length <= 1);

  // Fixed Spot row order never jumps across refreshes
  const ranked = scanBinanceUniverse(GLOBAL_MARKET_WATCHLIST, DEFAULT_BINANCE_BOT_CONFIG, 10000, 'USD');
  const refOrder = GLOBAL_MARKET_WATCHLIST.map((a) => a.symbol);
  const fixed1 = sortSpotPlansFixedOrder(ranked, refOrder);
  const fixed2 = sortSpotPlansFixedOrder([...ranked].reverse(), refOrder);
  assert.deepEqual(
    fixed1.map((p) => p.symbol),
    fixed2.map((p) => p.symbol)
  );
});

test('buildAnchoredLiveSparkline re-anchors stale seed baselines cleanly without creating artificial -25% EMA cliffs', async () => {
  const { buildAnchoredLiveSparkline } = await import('./binanceAiBot');

  // Stale ONDO seed ($1.64) jumping to live $0.2310 with +1.5% 24h change
  const anchored = buildAnchoredLiveSparkline(
    [1.86, 1.81, 1.79, 1.74, 1.72, 1.69, 1.64],
    0.231,
    1.5
  );
  assert.equal(anchored.length, 7);
  assert.equal(anchored[6], 0.231);
  // Every point must be tightly anchored near $0.22-$0.24, never mixing $1.64!
  assert.ok(anchored.every((v) => v >= 0.20 && v <= 0.26));

  // Normal live update within ±12% slides smoothly
  const slid = buildAnchoredLiveSparkline([100, 101, 102, 103, 104, 105, 106], 107.5, 1.4);
  assert.deepEqual(slid, [101, 102, 103, 104, 105, 106, 107.5]);
});

test('runBinanceBotCycle blocks entries until live feed syncs and voids stale-baseline >35% single-tick price jumps cleanly', async () => {
  const { isAnomalousSingleTickPriceJump } = await import('./binanceAiBot');
  assert.equal(isAnomalousSingleTickPriceJump(1.64, 0.231), true);
  assert.equal(isAnomalousSingleTickPriceJump(0.25, 0.231), false);

  // 1. Live feed guard blocks entries when marketSource is baseline
  const initial = createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  const blocked = runBinanceBotCycle(initial, GLOBAL_MARKET_WATCHLIST, 'USD', {
    autoDeployNew: true,
    requireLiveFeed: true,
    isLiveMarketFeed: false,
  });
  assert.equal(blocked.nextState.positions.length, 0);
  assert.match(blocked.summaryNote, /Waiting for live market prices/i);

  // 2. An existing open position opened on stale $1.64 that suddenly jumps to $0.2310 is voided cleanly (0 fake profit!)
  const staleState: typeof initial = {
    ...initial,
    availableUsdt: 7200,
    positions: [
      {
        id: 'stale-ondo-1',
        symbol: 'ONDO',
        pair: 'ONDO/USDT',
        side: 'SHORT_HEDGE',
        strategyId: 'CAPITAL_SHIELD_HEDGE',
        strategyName: 'Pre-Emptive Capital Shield & Hedge',
        entryPrice: 1.64,
        currentPrice: 1.64,
        stopLossPrice: 1.68,
        initialStopLossPrice: 1.68,
        tp1Price: 1.56,
        tp2Price: 1.49,
        tp3Price: 1.42,
        tp1Hit: false,
        breakevenArmed: false,
        allocatedUsdt: 2800,
        remainingUsdt: 2800,
        riskUsdt: 100,
        rewardToRiskRatio: 3.0,
        unrealizedPnlUsdt: 0,
        realizedPnlUsdt: 0,
        openedAtIso: '2026-12-09T22:00:00.000Z',
        lastActionNote: 'Stale seed entry',
      },
    ],
  };

  const liveAssets = GLOBAL_MARKET_WATCHLIST.map((a) =>
    a.symbol === 'ONDO' ? { ...a, price: 0.231, change24h: 1.5 } : a
  );
  const cleaned = runBinanceBotCycle(staleState, liveAssets, 'USD', {
    autoDeployNew: false,
  });
  assert.equal(cleaned.nextState.positions.length, 0, 'Stale anomaly position should be voided');
  assert.equal(cleaned.nextState.closedTrades.length, 0, 'No fake +85.9% closed profit should be booked');
  assert.equal(cleaned.nextState.availableUsdt, 10000, 'Original $2,800 stake refunded cleanly');
  assert.match(cleaned.summaryNote, /Voided ONDO\/USDT stale-baseline price jump/i);
});

test('Paper Spot Sniper Entry Offset lowers LONG buy entry by -X% and raises SHORT_HEDGE entry by +X%', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const bullishBtc = { ...btc, price: 100000, change24h: 2.5 };
  const planLong = buildBinanceBotTradePlan(
    bullishBtc,
    {
      ...DEFAULT_BINANCE_BOT_CONFIG,
      smartLimitEntryEnabled: true,
      smartLimitPullbackPct: 0.5,
    },
    10000,
    'USD'
  );
  assert.equal(planLong.currentPrice, 100000);
  if (planLong.side === 'LONG') {
    assert.equal(planLong.entryPrice, 99500, 'LONG Spot entry should be -0.50% lower than live price');
  } else {
    assert.equal(planLong.entryPrice, 100500, 'SHORT_HEDGE entry should be +0.50% higher than live price');
  }

  // Disabled smart limit -> exact market price
  const planMarket = buildBinanceBotTradePlan(
    bullishBtc,
    {
      ...DEFAULT_BINANCE_BOT_CONFIG,
      smartLimitEntryEnabled: false,
      smartLimitPullbackPct: 0.5,
    },
    10000,
    'USD'
  );
  assert.equal(planMarket.entryPrice, 100000);
});



