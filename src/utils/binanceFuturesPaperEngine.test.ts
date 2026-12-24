import test from 'node:test';
import assert from 'node:assert/strict';
import {
  closePaperFuturesPositionManual,
  computePaperFuturesMetrics,
  createInitialFuturesPaperState,
  openPaperFuturesPosition,
  PAPER_FUTURES_WARMUP_TICKS,
  simulatePaperFuturesImpulse,
  startPaperFuturesAutopilot,
  stepPaperFuturesPositions,
} from './binanceFuturesPaperEngine';
import type { FuturesScalpSetup } from './binanceFuturesScalper';

function mockSetup(overrides?: Partial<FuturesScalpSetup>): FuturesScalpSetup {
  return {
    symbol: 'BNB',
    pair: 'BNBUSDT',
    direction: 'LONG',
    markPrice: 450,
    change24hPct: 1.8,
    emaFast: 450.5,
    emaSlow: 449.6,
    emaSpreadPct: 0.2,
    rsi1m: 60,
    volumeSurgeRatio: 1.7,
    takerBuyRatio: 0.62,
    scalpScore: 86,
    qualified: true,
    setupLabel: 'EMA-9/21 + 15m Trend Bull Scalp',
    entryPrice: 450,
    feeClearedBreakEvenPrice: 450.63,
    breakEvenTriggerPrice: 452.03,
    stopLossPrice: 447.84,
    stopLossDistancePct: 0.48,
    takeProfit1Price: 453.56,
    takeProfit2Price: 455.51,
    trailingTriggerPrice: 453.06,
    trailingCallbackPct: 0.24,
    rewardToRiskRatio: 1.65,
    notionalUsdt: 30,
    marginUsdt: 10,
    leverage: 3,
    estQty: 0.066667,
    estRoundTripFeeUsdt: 0.03,
    maxSlLossUsdt: 0.17,
    projectedNetProfitTp1Usdt: 0.21,
    projectedNetProfitTp2Usdt: 0.34,
    projectedRoeTp1Pct: 2.1,
    projectedRoeTp2Pct: 3.4,
    reasonSummary: 'Strong 1m bull impulse',
    ...overrides,
  };
}

test('Paper Futures opens isolated 3x position, deducts fee cleanly, and computes metrics', () => {
  const s0 = createInitialFuturesPaperState();
  const setup = mockSetup();
  const { nextState: s1, opened } = openPaperFuturesPosition(
    s0,
    setup,
    '2026-12-08T11:00:00.000Z'
  );
  assert.equal(opened, true);
  assert.equal(s1.positions.length, 1);
  assert.equal(s1.positions[0].leverage, 3);
  assert.equal(s1.positions[0].marginUsdt, 10);
  assert.ok(s1.walletBalanceUsdt < 9990); // $10 margin + $0.012 open fee deducted

  const metrics = computePaperFuturesMetrics(s1);
  assert.equal(metrics.allocatedMarginUsdt, 10);
  assert.ok(metrics.totalEquityUsdt <= 10000);
});

test('Paper Futures locks Smart Break-Even on +0.49% move in Fast 1m mode and saves pullback as net green', () => {
  const s0 = createInitialFuturesPaperState({ highAccuracySwingMode: false });
  const { nextState: s1 } = openPaperFuturesPosition(
    s0,
    mockSetup(),
    '2026-12-08T11:00:00.000Z'
  );

  // Move +0.49% to arm Fee-Cleared BE (+0.20% = 450.90)
  const s2 = stepPaperFuturesPositions(
    s1,
    [mockSetup({ markPrice: 450 * 1.0049 })],
    '2026-12-08T11:00:05.000Z'
  );
  assert.equal(s2.positions.length, 1);
  assert.equal(s2.positions[0].breakEvenLocked, true);
  assert.ok(s2.positions[0].activeStopLossPrice! >= 450.9);

  // Pull back right to BE trigger (450.90) -> closes NET GREEN after real 0.05% taker fees!
  const s3AtStop = stepPaperFuturesPositions(
    s2,
    [mockSetup({ markPrice: 450.9 })],
    '2026-12-08T11:00:10.000Z'
  );
  assert.equal(s3AtStop.positions.length, 0);
  assert.equal(s3AtStop.closedTrades.length, 1);
  assert.ok(s3AtStop.closedTrades[0].netPnlUsdt > 0);
  assert.equal(s3AtStop.consecutiveLosses, 0);

  // Gap down straight to entry (450.00) -> fills honestly at 450.00 (no zero-slippage fantasy!)
  const s3Gap = stepPaperFuturesPositions(
    s2,
    [mockSetup({ markPrice: 450.0 })],
    '2026-12-08T11:00:10.000Z'
  );
  assert.equal(s3Gap.closedTrades[0].exitPrice, 450.0);
  assert.ok(s3Gap.closedTrades[0].netPnlUsdt < 0);
});

test('Paper Futures books 50% TP1 partial profit at +0.55% and closes runner via 0.24% Peak Trail in Fast 1m mode', () => {
  const s0 = createInitialFuturesPaperState({ highAccuracySwingMode: false });
  const s1 = simulatePaperFuturesImpulse(
    s0,
    'pump_profit',
    [mockSetup()],
    '2026-12-08T11:05:00.000Z'
  );
  assert.equal(s1.positions.length, 0);
  // Both 50% TP1 partial profit AND remaining 50% Peak Trail runner booked!
  assert.equal(s1.closedTrades.length, 2);
  const totalNet = s1.closedTrades.reduce((sum, t) => sum + t.netPnlUsdt, 0);
  assert.ok(totalNet > 0.14);
  assert.equal(s1.closedTrades[0].exitReason, 'Peak Trail / Quick TP Booked Profit');
  assert.equal(s1.closedTrades[1].exitReason, '50% Fast TP1 Booked (+0.55%)');
});

test('Paper Futures Hard SL trips 3-loss daily circuit breaker cleanly without liquidation', () => {
  let state = createInitialFuturesPaperState({ cooldownSec: 20 });
  assert.equal(state.config.maxConsecutiveSlHalt, 3);

  state = simulatePaperFuturesImpulse(
    state,
    'flash_dump_sl',
    [mockSetup()],
    '2026-12-08T11:10:00.000Z'
  );
  assert.equal(state.consecutiveLosses, 1);
  assert.equal(state.circuitBreakerTripped, false);

  state = simulatePaperFuturesImpulse(
    state,
    'flash_dump_sl',
    [mockSetup()],
    '2026-12-08T11:11:00.000Z'
  );
  assert.equal(state.consecutiveLosses, 2);
  assert.equal(state.circuitBreakerTripped, false);

  state = simulatePaperFuturesImpulse(
    state,
    'flash_dump_sl',
    [mockSetup()],
    '2026-12-08T11:12:00.000Z'
  );
  assert.equal(state.consecutiveLosses, 3);
  assert.equal(state.circuitBreakerTripped, true);

  // Manual close helper also works cleanly
  const sFresh = openPaperFuturesPosition(
    createInitialFuturesPaperState(),
    mockSetup(),
    '2026-12-08T11:13:00.000Z'
  ).nextState;
  const closed = closePaperFuturesPositionManual(sFresh, 'BNBUSDT', 453);
  assert.equal(closed.positions.length, 0);
  assert.ok(closed.closedTrades[0].netPnlUsdt > 0);
});

test('startPaperFuturesAutopilot requires 3 warmup ticks before first entry and keeps config ref stable', () => {
  const initial = createInitialFuturesPaperState();
  const started = startPaperFuturesAutopilot(initial, PAPER_FUTURES_WARMUP_TICKS);
  assert.equal(started.isRunning, true);
  assert.equal(started.warmupTicksRemaining, 3);

  const setup = mockSetup();
  // Ticks 1, 2, 3 analyze market trend without instant blind entry
  const t1 = stepPaperFuturesPositions(started, [setup], '2026-12-08T12:00:05.000Z');
  assert.equal(t1.positions.length, 0);
  assert.equal(t1.warmupTicksRemaining, 2);
  assert.equal(t1.config, started.config, 'Config reference must stay stable across ticks');

  const t2 = stepPaperFuturesPositions(t1, [setup], '2026-12-08T12:00:10.000Z');
  assert.equal(t2.positions.length, 0);
  assert.equal(t2.warmupTicksRemaining, 1);

  const t3 = stepPaperFuturesPositions(t2, [setup], '2026-12-08T12:00:15.000Z');
  assert.equal(t3.positions.length, 0);
  assert.equal(t3.warmupTicksRemaining, 0);

  // Tick 4 (post-warmup): with Pullback Sniper ON (default), arms sniper waiting for better price instead of blind market fill!
  const t4 = stepPaperFuturesPositions(t3, [setup], '2026-12-08T12:00:20.000Z');
  assert.equal(t4.positions.length, 0);
  assert.equal(t4.pendingSnipers.length, 1);
  assert.equal(t4.pendingSnipers[0].pair, 'BNBUSDT');
  assert.ok(t4.pendingSnipers[0].targetEntryPrice < 450);

  // Tick 5: price dips into sniper target zone -> touches zone; Tick 6: bounces slightly -> fills at BETTER price!
  const sniperTarget = t4.pendingSnipers[0].targetEntryPrice;
  const bouncePrice = Number((sniperTarget + 0.1).toFixed(3));
  const t5 = stepPaperFuturesPositions(
    t4,
    [mockSetup({ markPrice: sniperTarget, entryPrice: sniperTarget })],
    '2026-12-08T12:00:25.000Z'
  );
  const t6 = stepPaperFuturesPositions(
    t5,
    [mockSetup({ markPrice: bouncePrice, entryPrice: bouncePrice })],
    '2026-12-08T12:00:30.000Z'
  );
  assert.equal(t6.positions.length, 1);
  assert.equal(t6.pendingSnipers.length, 0);
  assert.ok(t6.positions[0].entryPrice < 450, 'Sniper must fill at better price than initial $450 signal');
});

test('Paper Futures opt-in Pump & Crash Radar auto-trade opens radar setup only when explicitly enabled', () => {
  const radarSetup = mockSetup({
    symbol: 'SUI',
    pair: 'SUIUSDT',
    markPrice: 2.0,
    entryPrice: 2.0,
    sourceTag: 'PUMP_CRASH_RADAR',
  });
  const radarAlert = {
    pair: 'SUIUSDT',
    symbol: 'SUI',
    eventType: 'EARLY_PUMP_IGNITION' as const,
    recommendedDirection: 'LONG' as const,
    move1mPct: 0.7,
    move3mPct: 1.4,
    change24hPct: 8.5,
    quoteVolume24hUsdt: 140_000_000,
    volumeSurgeRatio: 3.6,
    rsi1m: 65,
    rejectionWickPct: 8,
    markPrice: 2.0,
    radarScore: 88,
    summary: 'Early Pump Ignition on SUIUSDT',
    detectedAtIso: '2026-12-08T12:05:00.000Z',
    setup: radarSetup,
  };

  // OFF by default -> does NOT auto-open radar coin when core setups are unqualified
  const sOff = startPaperFuturesAutopilot(
    createInitialFuturesPaperState({ pullbackSniperEnabled: false, pumpCrashAutoTradeEnabled: false }),
    0
  );
  const resOff = stepPaperFuturesPositions(
    sOff,
    [mockSetup({ qualified: false, scalpScore: 50 })],
    '2026-12-08T12:05:05.000Z',
    { skipWarmup: true, pumpAlerts: [radarAlert] }
  );
  assert.equal(resOff.positions.length, 0);

  // Explicitly ON -> auto-opens verified radar coin cleanly!
  const sOn = startPaperFuturesAutopilot(
    createInitialFuturesPaperState({ pullbackSniperEnabled: false, pumpCrashAutoTradeEnabled: true }),
    0
  );
  const resOn = stepPaperFuturesPositions(
    sOn,
    [mockSetup({ qualified: false, scalpScore: 50 })],
    '2026-12-08T12:05:05.000Z',
    { skipWarmup: true, pumpAlerts: [radarAlert] }
  );
  assert.equal(resOn.positions.length, 1);
  assert.equal(resOn.positions[0].pair, 'SUIUSDT');
});

test('Paper Futures Self-Learning AI Brain blocks repeat losing coin in Mistake Guard cooldown and arms sniper with custom pullbackOffsetPct', () => {
  const nowIso = '2026-12-10T12:00:00.000Z';
  const base = startPaperFuturesAutopilot(
    createInitialFuturesPaperState({
      pullbackSniperEnabled: true,
      pullbackOffsetPct: 0.6,
      adaptiveLearningEnabled: true,
      cooldownSec: 20,
    }),
    0
  );

  // Seed 2 recent losses on SOLUSDT so Learning Brain activates Mistake Guard cooldown on SOL
  const withLosses = {
    ...base,
    closedTrades: [
      {
        id: 'loss-1',
        pair: 'SOLUSDT',
        symbol: 'SOL',
        direction: 'LONG' as const,
        leverage: 3,
        marginUsdt: 10,
        notionalUsdt: 30,
        qty: 0.3,
        entryPrice: 100,
        exitPrice: 99.4,
        grossPnlUsdt: -0.18,
        feesUsdt: 0.024,
        netPnlUsdt: -0.204,
        roePct: -2.04,
        exitReason: 'Hard SL',
        breakEvenSaved: false,
        openedAtIso: '2026-12-10T11:20:00.000Z',
        closedAtIso: '2026-12-10T11:25:00.000Z',
      },
      {
        id: 'loss-2',
        pair: 'SOLUSDT',
        symbol: 'SOL',
        direction: 'LONG' as const,
        leverage: 3,
        marginUsdt: 10,
        notionalUsdt: 30,
        qty: 0.3,
        entryPrice: 100,
        exitPrice: 99.4,
        grossPnlUsdt: -0.18,
        feesUsdt: 0.024,
        netPnlUsdt: -0.204,
        roePct: -2.04,
        exitReason: 'Hard SL',
        breakEvenSaved: false,
        openedAtIso: '2026-12-10T11:40:00.000Z',
        closedAtIso: '2026-12-10T11:45:00.000Z',
      },
    ],
  };

  // SOL is blocked by AI Brain Mistake Guard, while A+ clean ETH (score 93 >= capped 92) arms sniper with exact 0.60% offset ($2982 for LONG from $3000)
  const solSetup = mockSetup({ symbol: 'SOL', pair: 'SOLUSDT', markPrice: 100, entryPrice: 100, direction: 'LONG', scalpScore: 94 });
  const ethSetup = mockSetup({ symbol: 'ETH', pair: 'ETHUSDT', markPrice: 3000, entryPrice: 3000, direction: 'LONG', scalpScore: 93 });
  const next = stepPaperFuturesPositions(withLosses, [solSetup, ethSetup], nowIso, { skipWarmup: true });

  assert.equal(next.pendingSnipers.some((s) => s.pair === 'SOLUSDT'), false, 'SOL should be blocked by AI Brain cooldown');
  assert.ok(next.events.some((e) => e.kind === 'BRAIN' && e.pair === 'SOLUSDT'), 'Should log BRAIN block event for SOL');

  const ethSniper = next.pendingSnipers.find((s) => s.pair === 'ETHUSDT');
  assert.ok(ethSniper, 'Clean ETH should arm sniper');
  assert.equal(ethSniper!.targetEntryPrice, 2982, 'ETH LONG sniper target should be -0.60% below $3000');
});

test('Paper Futures charges 50% lower Maker Limit fee (0.02%) when enabled and executes High-Accuracy 35% TP1 / 65% Progressive Peak Trail Runner', () => {
  const makerState = createInitialFuturesPaperState({ makerLimitEntryEnabled: true, highAccuracySwingMode: true });
  const takerState = createInitialFuturesPaperState({ makerLimitEntryEnabled: false, highAccuracySwingMode: true });

  const openedMaker = openPaperFuturesPosition(makerState, mockSetup(), '2026-12-11T10:00:00.000Z').nextState;
  const openedTaker = openPaperFuturesPosition(takerState, mockSetup(), '2026-12-11T10:00:00.000Z').nextState;

  // $30 notional: Maker = $0.006 (0.02%) vs real non-VIP Taker = $0.015 (0.05%)
  assert.equal(openedMaker.positions[0].openFeeUsdt, 0.006);
  assert.equal(openedTaker.positions[0].openFeeUsdt, 0.015);

  // High-Accuracy impulse pump_profit books 35% TP1 (+1.45%) and maximizes 65% runner via 0.55% Progressive Peak Trail
  const highAccPump = simulatePaperFuturesImpulse(
    makerState,
    'pump_profit',
    [mockSetup({ stopLossPrice: 445.7, takeProfit1Price: 457.7, takeProfit2Price: 461.1 })],
    '2026-12-11T10:05:00.000Z'
  );
  assert.equal(highAccPump.positions.length, 0);
  assert.equal(highAccPump.closedTrades.length, 2);
  assert.match(highAccPump.closedTrades[1].exitReason, /35% TP1 Booked \(\+1\.45% · 65% Runner Armed\)/);
  const netSum = highAccPump.closedTrades.reduce((s, t) => s + t.netPnlUsdt, 0);
  assert.ok(netSum > 0.48, `Expected maximized runner net profit > $0.48, got ${netSum}`);
});
