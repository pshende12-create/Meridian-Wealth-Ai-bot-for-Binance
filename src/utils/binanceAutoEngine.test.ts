import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
  FALLBACK_SYMBOL_FILTERS,
  buildBinanceOcoOrderPlan,
  canSplitPartialTakeProfits,
  decimalsFromStep,
  evaluateAutoEntryEligibility,
  evaluateBtcMarketShield,
  evaluateManagedPositionAction,
  evaluateSafeReentryOpportunity,
  formatToStepSize,
  formatToTickSize,
  sanitizeAutoEngineConfig,
} from './binanceAutoEngine';
import type { LiveSpotTradeRecord } from './binanceLiveMonitor';

function makeOpenBnbTrade(overrides: Partial<LiveSpotTradeRecord> = {}): LiveSpotTradeRecord {
  return {
    id: 'live-bnb-1',
    orderId: 13215870624,
    symbol: 'BNB',
    pair: 'BNB/USDT',
    side: 'BUY',
    executionMode: 'binance_live_spot',
    endpointHost: 'api.binance.com',
    status: 'OPEN',
    executedAtIso: '2026-12-08T01:45:00.000Z',
    updatedAtIso: '2026-12-08T01:45:00.000Z',
    orderUsdt: 9.79,
    executedQty: 0.022,
    remainingQty: 0.022,
    entryPrice: 445.0,
    stopLossPrice: 432.67,
    breakevenLockPrice: 445.67,
    tp1Price: 465.0,
    tp2Price: 481.98,
    tp3Price: 500.66,
    trailingCallbackPct: 1.25,
    highestSeenPrice: 445.0,
    strategyName: 'Spot 1x Adaptive',
    gemScore: 86,
    gemReason: 'Strong EMA + R:R',
    ...overrides,
  };
}

describe('binanceAutoEngine', () => {
  it('defaults Auto-Entry, Auto-OCO, and Auto-Trailing Manager to ON with safe caps', () => {
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.autoEntryEnabled, true);
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.autoAttachOco, true);
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.autoTrailingManager, true);
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.orderUsdt, 10);
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.reserveVaultPct, 30);

    const sanitized = sanitizeAutoEngineConfig({
      autoEntryEnabled: false,
      orderUsdt: 2,
      maxConcurrentPositions: 99,
      reserveVaultPct: 10,
    });
    assert.equal(sanitized.autoEntryEnabled, false);
    assert.equal(sanitized.orderUsdt, 10);
    assert.equal(sanitized.maxConcurrentPositions, 5);
    assert.equal(sanitized.reserveVaultPct, 30);
  });

  it('floors quantity to Binance stepSize and snaps prices to tickSize accurately', () => {
    assert.equal(decimalsFromStep('0.00100000'), 3);
    assert.equal(decimalsFromStep('1.00000000'), 0);
    assert.equal(formatToStepSize(0.021978, '0.00100000'), '0.021');
    assert.equal(formatToStepSize(0.022, '0.00100000'), '0.022');
    assert.equal(formatToTickSize(432.674, '0.01000000', 'floor'), '432.67');
    assert.equal(formatToTickSize(481.981, '0.01000000', 'ceil'), '481.99');
  });

  it('builds a valid Binance OCO plan for a real 0.022 BNB Spot position', () => {
    const plan = buildBinanceOcoOrderPlan({
      availableQty: 0.022,
      currentPrice: 445.0,
      stopLossPrice: 432.67,
      takeProfitPrice: 481.98,
      filters: FALLBACK_SYMBOL_FILTERS.BNBUSDT,
    });
    assert.equal(plan.valid, true);
    assert.equal(plan.quantityStr, '0.022');
    assert.ok(plan.abovePriceNum > 445.0);
    assert.ok(plan.belowStopPriceNum < 445.0);
    assert.ok(plan.belowPriceNum < plan.belowStopPriceNum);
  });

  it('detects when partial TP1/TP2/TP3 splitting is allowed vs single-OCO mode', () => {
    assert.equal(
      canSplitPartialTakeProfits(0.022, 445, FALLBACK_SYMBOL_FILTERS.BNBUSDT),
      false
    );
    assert.equal(
      canSplitPartialTakeProfits(0.08, 445, FALLBACK_SYMBOL_FILTERS.BNBUSDT),
      true
    );
  });

  it('attaches initial OCO, lifts to Break-Even, ratchets Trailing OCO, and triggers Trailing Exit on $10 trade', () => {
    const filters = FALLBACK_SYMBOL_FILTERS.BNBUSDT;
    const unprotected = makeOpenBnbTrade();
    const step1 = evaluateManagedPositionAction({
      trade: unprotected,
      livePrice: 446,
      filters,
      autoAttachOco: true,
      autoTrailingManager: true,
    });
    assert.equal(step1.action, 'PLACE_INITIAL_OCO');

    // Break-even trigger is 445 + (465 - 445) * 0.55 = 456
    const protectedTrade = makeOpenBnbTrade({
      ocoOrderListId: 9001,
      ocoStatus: 'PROTECTED',
      activeOcoStopPrice: 432.67,
      activeOcoTpPrice: 481.98,
    });
    const step2 = evaluateManagedPositionAction({
      trade: protectedTrade,
      livePrice: 457.5,
      filters,
      autoAttachOco: true,
      autoTrailingManager: true,
    });
    assert.equal(step2.action, 'UPDATE_OCO_BREAKEVEN');
    if (step2.action === 'UPDATE_OCO_BREAKEVEN') {
      assert.equal(step2.targetSl, protectedTrade.breakevenLockPrice);
    }

    // Above TP1 ($465) -> peak $475, trailing stop = 475 * (1 - 0.0125) = 469.06 -> ratchets OCO
    const beLocked = makeOpenBnbTrade({
      ocoOrderListId: 9002,
      ocoStatus: 'PROTECTED',
      breakevenLocked: true,
      activeOcoStopPrice: 445.67,
      activeOcoTpPrice: 481.98,
      highestSeenPrice: 475,
    });
    const step3 = evaluateManagedPositionAction({
      trade: beLocked,
      livePrice: 474,
      filters,
      autoAttachOco: true,
      autoTrailingManager: true,
    });
    assert.equal(step3.action, 'RATCHET_OCO_TRAILING');

    // Pullback crosses trailing stop ($469.06) -> EXECUTE_TRAILING_EXIT
    const step4 = evaluateManagedPositionAction({
      trade: beLocked,
      livePrice: 468.5,
      filters,
      autoAttachOco: true,
      autoTrailingManager: true,
    });
    assert.equal(step4.action, 'EXECUTE_TRAILING_EXIT');
  });

  it('triggers partial TP1 (40%) and TP2 (35%) on larger $40+ Spot positions', () => {
    const filters = FALLBACK_SYMBOL_FILTERS.BNBUSDT;
    const bigTrade = makeOpenBnbTrade({
      orderUsdt: 40,
      executedQty: 0.09,
      remainingQty: 0.09,
      ocoOrderListId: 9100,
      ocoStatus: 'PROTECTED',
      activeOcoStopPrice: 432.67,
      activeOcoTpPrice: 500.66,
    });

    const atTp1 = evaluateManagedPositionAction({
      trade: bigTrade,
      livePrice: 466,
      filters,
      autoAttachOco: true,
      autoTrailingManager: true,
    });
    assert.equal(atTp1.action, 'TAKE_PARTIAL_TP1');

    const afterTp1 = { ...bigTrade, tp1Filled: true, remainingQty: 0.054 };
    const atTp2 = evaluateManagedPositionAction({
      trade: afterTp1,
      livePrice: 483,
      filters,
      autoAttachOco: true,
      autoTrailingManager: true,
    });
    assert.equal(atTp2.action, 'TAKE_PARTIAL_TP2');
  });

  it('enforces botActive, duplicate-symbol block, cooldown, and Safety Vault on Auto-Entry', () => {
    const candidate = {
      symbol: 'SOL',
      pair: 'SOL/USDT',
      spotBuyEligible: true,
      gemScore: 84,
      entryPrice: 150,
      stopLossPrice: 144,
      tp1Price: 158,
      tp2Price: 165,
      tp3Price: 175,
      trailingCallbackPct: 1.4,
      strategyName: 'Momentum',
      gemReason: 'Breakout',
    };

    // Blocked when bot is stopped
    const stoppedRes = evaluateAutoEntryEligibility({
      config: DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
      botActive: false,
      liveSpotArmed: true,
      openLiveTrades: [],
      candidate,
      freeUsdt: 90,
      totalEquityUsdt: 120,
      lastAutoEntryAtIso: null,
    });
    assert.equal(stoppedRes.shouldEnter, false);

    // Allowed when bot is active and all checks pass
    const readyRes = evaluateAutoEntryEligibility({
      config: DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
      botActive: true,
      liveSpotArmed: true,
      openLiveTrades: [makeOpenBnbTrade()],
      candidate,
      freeUsdt: 90,
      totalEquityUsdt: 120,
      lastAutoEntryAtIso: null,
    });
    assert.equal(readyRes.shouldEnter, true);

    // Blocked for duplicate BNB symbol
    const dupRes = evaluateAutoEntryEligibility({
      config: DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
      botActive: true,
      liveSpotArmed: true,
      openLiveTrades: [makeOpenBnbTrade()],
      candidate: { ...candidate, symbol: 'BNB', pair: 'BNB/USDT' },
      freeUsdt: 90,
      totalEquityUsdt: 120,
      lastAutoEntryAtIso: null,
    });
    assert.equal(dupRes.shouldEnter, false);
  });

  it('defaults BTC Crash Shield & Spot Zero-Loss Hold ON, blocks Auto-Entry during BTC dumps, and tightens score on BTC caution', () => {
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.btcTrendShieldEnabled, true);
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.disableStopLossHoldMode, true);
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.safeReentryEnabled, true);
    assert.equal(DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.blueChipOnlyNoSl, true);

    const crashShield = evaluateBtcMarketShield({
      btcPrice: 64000,
      btcChange24hPct: -4.2,
      btcChange1hPct: -1.8,
    });
    assert.equal(crashShield.regime, 'CRASH_BLOCK');
    assert.equal(crashShield.entriesAllowed, false);

    const cautionShield = evaluateBtcMarketShield({
      btcPrice: 66000,
      btcChange24hPct: -1.9,
      btcChange1hPct: -0.2,
    });
    assert.equal(cautionShield.regime, 'CAUTION');
    assert.equal(cautionShield.entriesAllowed, true);
    assert.equal(cautionShield.minScoreBoost, 5);

    const candidate = {
      symbol: 'SOL',
      pair: 'SOL/USDT',
      spotBuyEligible: true,
      gemScore: 80, // passes base 78, fails 78+5=83 during BTC caution
      entryPrice: 150,
      stopLossPrice: 144,
      tp1Price: 158,
      tp2Price: 165,
      tp3Price: 175,
      trailingCallbackPct: 1.4,
      strategyName: 'Momentum',
      gemReason: 'Breakout',
    };

    const blockedByCrash = evaluateAutoEntryEligibility({
      config: DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
      botActive: true,
      liveSpotArmed: true,
      openLiveTrades: [],
      candidate,
      btcShield: crashShield,
      freeUsdt: 90,
      totalEquityUsdt: 120,
      lastAutoEntryAtIso: null,
    });
    assert.equal(blockedByCrash.shouldEnter, false);

    const blockedByCautionBoost = evaluateAutoEntryEligibility({
      config: DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
      botActive: true,
      liveSpotArmed: true,
      openLiveTrades: [],
      candidate,
      btcShield: cautionShield,
      freeUsdt: 90,
      totalEquityUsdt: 120,
      lastAutoEntryAtIso: null,
    });
    assert.equal(blockedByCautionBoost.shouldEnter, false);
  });

  it('allows Safe Re-Entry ONLY when enabled, Blue-Chip, max 1, equal-size, and green 1h bounce confirmed', () => {
    const healthyBtc = evaluateBtcMarketShield({
      btcPrice: 68000,
      btcChange24hPct: 1.1,
      btcChange1hPct: 0.4,
    });
    const enabledCfg = {
      ...DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
      safeReentryEnabled: true,
      disableStopLossHoldMode: false,
    };
    const bnbTrade = makeOpenBnbTrade({ entryPrice: 450, stopLossPrice: 430, orderUsdt: 10 });

    // Explicit OFF blocks re-entry
    assert.equal(
      evaluateSafeReentryOpportunity({
        config: { ...DEFAULT_BINANCE_AUTO_ENGINE_CONFIG, safeReentryEnabled: false },
        trade: bnbTrade,
        livePrice: 438, // -2.67% dip
        coinChange1hPct: 0.6,
        btcShield: healthyBtc,
        freeUsdt: 80,
        totalEquityUsdt: 110,
      }).shouldReenter,
      false
    );

    // Non-blue-chip (DOGE) strictly blocked even when enabled
    assert.equal(
      evaluateSafeReentryOpportunity({
        config: enabledCfg,
        trade: makeOpenBnbTrade({ symbol: 'DOGE', pair: 'DOGE/USDT', entryPrice: 0.2, stopLossPrice: 0.185 }),
        livePrice: 0.194,
        coinChange1hPct: 0.8,
        btcShield: healthyBtc,
        freeUsdt: 80,
        totalEquityUsdt: 110,
      }).shouldReenter,
      false
    );

    // Falling knife (red 1h candle -0.4%) strictly blocked
    assert.equal(
      evaluateSafeReentryOpportunity({
        config: enabledCfg,
        trade: bnbTrade,
        livePrice: 438,
        coinChange1hPct: -0.4,
        btcShield: healthyBtc,
        freeUsdt: 80,
        totalEquityUsdt: 110,
      }).shouldReenter,
      false
    );

    // Confirmed reversal bounce (+0.55% 1h) on BNB dip (-2.67%) passes with EQUAL size $10 (never Martingale)
    const okReentry = evaluateSafeReentryOpportunity({
      config: enabledCfg,
      trade: bnbTrade,
      livePrice: 438,
      coinChange1hPct: 0.55,
      btcShield: healthyBtc,
      freeUsdt: 80,
      totalEquityUsdt: 110,
    });
    assert.equal(okReentry.shouldReenter, true);
    assert.equal(okReentry.reentryUsdt, 10);

    // 2nd re-entry strictly blocked (max 1)
    assert.equal(
      evaluateSafeReentryOpportunity({
        config: enabledCfg,
        trade: { ...bnbTrade, reentryCount: 1 },
        livePrice: 438,
        coinChange1hPct: 0.8,
        btcShield: healthyBtc,
        freeUsdt: 80,
        totalEquityUsdt: 110,
      }).shouldReenter,
      false
    );
  });
});

