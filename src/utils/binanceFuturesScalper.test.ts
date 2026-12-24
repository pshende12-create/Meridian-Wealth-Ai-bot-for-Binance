import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFuturesEntryFilterPreset,
  buildFuturesActivityQueryParams,
  buildFuturesBundleCacheKey,
  createPullbackSniperOrder,
  evaluateFuturesScalpFromKlines,
  evaluateOpenFuturesScalpManagement,
  evaluatePullbackSniperOrder,
  evaluatePumpCrashCandidate,
  FUTURES_CANONICAL_PAIR_ORDER,
  resolveBinanceFuturesEndpoint,
  resolveFuturesActivityScanConfig,
  resolveFuturesEntryFilterThresholds,
  sanitizeFuturesScalpConfig,
  selectFuturesEntryCandidates,
  sortFuturesSetupsFixedOrder,
  validateFuturesScalpGuardrails,
  DEFAULT_FUTURES_SCALP_CONFIG,
  type FuturesKlineBar,
  type OpenFuturesPosition,
} from './binanceFuturesScalper';

function buildBullish1mBars(count = 30, startPrice = 450): FuturesKlineBar[] {
  const bars: FuturesKlineBar[] = [];
  let p = startPrice;
  for (let i = 0; i < count; i += 1) {
    const prev = p;
    // Balanced uptrend with healthy pullbacks -> RSI ~58-63
    const step = i % 3 === 1 ? 0.9988 : 1.0013;
    p = Number((p * step).toFixed(3));
    const hi = Math.max(prev, p) * 1.0012;
    const lo = Math.min(prev, p) * 0.999;
    bars.push({
      openTime: 1700000000000 + i * 60_000,
      open: prev,
      high: Number(hi.toFixed(3)),
      low: Number(lo.toFixed(3)),
      close: p,
      volume: i === count - 1 ? 4800 : 1900,
      takerBuyBaseVolume: i === count - 1 ? 3300 : 1120,
    });
  }
  return bars;
}

function buildBearish1mBars(count = 30, startPrice = 450): FuturesKlineBar[] {
  const bars: FuturesKlineBar[] = [];
  let p = startPrice;
  for (let i = 0; i < count; i += 1) {
    const prev = p;
    // Balanced downtrend with relief bounces -> RSI ~37-42
    const step = i % 3 === 1 ? 1.0012 : 0.9987;
    p = Number((p * step).toFixed(3));
    const hi = Math.max(prev, p) * 1.001;
    const lo = Math.min(prev, p) * 0.9988;
    bars.push({
      openTime: 1700000000000 + i * 60_000,
      open: prev,
      high: Number(hi.toFixed(3)),
      low: Number(lo.toFixed(3)),
      close: p,
      volume: i === count - 1 ? 4600 : 1850,
      takerBuyBaseVolume: i === count - 1 ? 1200 : 750,
    });
  }
  return bars;
}

test('resolveBinanceFuturesEndpoint enforces strict HTTPS Futures allowlist', () => {
  assert.equal(resolveBinanceFuturesEndpoint('live').origin, 'https://fapi.binance.com');
  assert.equal(
    resolveBinanceFuturesEndpoint('testnet').origin,
    'https://testnet.binancefuture.com'
  );
  // Blocks arbitrary SSRF URLs and falls back to live fapi.binance.com
  assert.equal(
    resolveBinanceFuturesEndpoint('live', 'http://169.254.169.254/latest').origin,
    'https://fapi.binance.com'
  );
});

test('evaluateFuturesScalpFromKlines detects high-conviction LONG & SHORT scalps with fee-cleared BE', () => {
  const bullBars = buildBullish1mBars();
  const lastBull = bullBars[bullBars.length - 1].close;
  const longSetup = evaluateFuturesScalpFromKlines({
    symbol: 'BNB',
    klines1m: bullBars,
    markPrice: lastBull,
    change24hPct: 2.1,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });

  assert.equal(longSetup.direction, 'LONG');
  assert.equal(longSetup.qualified, true, longSetup.disqualifyReason);
  assert.ok(longSetup.scalpScore >= 74);
  assert.ok(longSetup.stopLossPrice < longSetup.entryPrice);
  assert.ok(longSetup.feeClearedBreakEvenPrice > longSetup.entryPrice);
  assert.ok(longSetup.takeProfit1Price > longSetup.feeClearedBreakEvenPrice);
  assert.ok(longSetup.rewardToRiskRatio >= 1.5);

  const bearBars = buildBearish1mBars();
  const lastBear = bearBars[bearBars.length - 1].close;
  const shortSetup = evaluateFuturesScalpFromKlines({
    symbol: 'SOL',
    klines1m: bearBars,
    markPrice: lastBear,
    change24hPct: -2.4,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });

  assert.equal(shortSetup.direction, 'SHORT');
  assert.equal(shortSetup.qualified, true, shortSetup.disqualifyReason);
  assert.ok(shortSetup.stopLossPrice > shortSetup.entryPrice);
  assert.ok(shortSetup.feeClearedBreakEvenPrice < shortSetup.entryPrice);
  assert.ok(shortSetup.takeProfit1Price < shortSetup.feeClearedBreakEvenPrice);
});

test('evaluateFuturesScalpFromKlines blocks opposite live candles and overextended top-chasing entries', () => {
  const bullBars = buildBullish1mBars();
  const last = bullBars[bullBars.length - 1];
  // Mild opposite red tick on active LONG bias -> blocks LONG until bounce confirms!
  const mildOppositeBars = [
    ...bullBars.slice(0, -1),
    {
      ...last,
      close: Number((last.open * 0.9994).toFixed(3)),
      low: Number((last.open * 0.9991).toFixed(3)),
    },
  ];
  const oppositeLongCheck = evaluateFuturesScalpFromKlines({
    symbol: 'BNB',
    klines1m: mildOppositeBars,
    markPrice: mildOppositeBars[mildOppositeBars.length - 1].close,
    change24hPct: 1.5,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(oppositeLongCheck.qualified, false);
  assert.match(oppositeLongCheck.disqualifyReason || '', /opposite|waiting|counter-trend/i);

  // Stronger single red bar trying to flip SHORT against a +0.29% 15m uptrend -> blocked too!
  const counterTrendShortBars = [
    ...bullBars.slice(0, -1),
    {
      ...last,
      close: Number((last.open * 0.9985).toFixed(3)),
      low: Number((last.open * 0.9982).toFixed(3)),
    },
  ];
  const oppositeCheck = evaluateFuturesScalpFromKlines({
    symbol: 'BNB',
    klines1m: counterTrendShortBars,
    markPrice: counterTrendShortBars[counterTrendShortBars.length - 1].close,
    change24hPct: 1.5,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(oppositeCheck.qualified, false);
  assert.match(oppositeCheck.disqualifyReason || '', /counter-trend|opposite|waiting/i);

  // Overextended spike +0.6% above EMA-9 -> waits for pullback instead of buying top
  const stretchedBars = [
    ...bullBars.slice(0, -1),
    {
      ...last,
      close: Number((last.open * 1.0055).toFixed(3)),
      high: Number((last.open * 1.006).toFixed(3)),
    },
  ];
  const chaseCheck = evaluateFuturesScalpFromKlines({
    symbol: 'BNB',
    klines1m: stretchedBars,
    markPrice: stretchedBars[stretchedBars.length - 1].close,
    change24hPct: 2.0,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(chaseCheck.qualified, false);
  assert.match(chaseCheck.disqualifyReason || '', /pullback|stretched|overbought/i);
});

test('validateFuturesScalpGuardrails enforces zero withdrawals, daily circuit breaker, and safe isolated cap', () => {
  const safe = validateFuturesScalpGuardrails({
    symbol: 'BNBUSDT',
    direction: 'LONG',
    executionMode: 'futures_live',
    marginUsdt: 10,
    leverage: 3,
    entryPrice: 450,
    stopLossPrice: 447.84, // -0.48%
    takeProfitPrice: 453.56, // +0.79% -> 1.65 R:R
    availableMarginUsdt: 50,
    dailyRealizedPnlUsdt: 0,
    dailyStartingEquityUsdt: 50,
    dailyMaxLossPct: 1.5,
    consecutiveLosses: 0,
    maxConsecutiveSlHalt: 3,
    isolatedMarginOnly: true,
    withdrawalsDisabled: true,
    permissionsVerified: true,
    serverLiveTradingEnabled: true,
  });
  assert.equal(safe.allowed, true);
  assert.equal(safe.notionalUsdt, 30);

  // Halts when consecutive SL hits circuit breaker limit (3)
  const halted = validateFuturesScalpGuardrails({
    symbol: 'BNBUSDT',
    direction: 'LONG',
    executionMode: 'futures_live',
    marginUsdt: 10,
    leverage: 3,
    entryPrice: 450,
    stopLossPrice: 447.84,
    takeProfitPrice: 453.56,
    availableMarginUsdt: 50,
    dailyRealizedPnlUsdt: -0.9,
    dailyStartingEquityUsdt: 50,
    dailyMaxLossPct: 1.5,
    consecutiveLosses: 3,
    maxConsecutiveSlHalt: 3,
    isolatedMarginOnly: true,
    withdrawalsDisabled: true,
    permissionsVerified: true,
    serverLiveTradingEnabled: true,
  });
  assert.equal(halted.allowed, false);
  assert.match(halted.blockingReason || '', /halted/i);
});

test('evaluateOpenFuturesScalpManagement locks +0.14% BE at +0.45%, books 50% TP1 at +0.55%, and trails peak tightly in Fast 1m mode', () => {
  const fast1mConfig = sanitizeFuturesScalpConfig({
    ...DEFAULT_FUTURES_SCALP_CONFIG,
    highAccuracySwingMode: false,
  });
  const basePos: OpenFuturesPosition = {
    symbol: 'BNB',
    pair: 'BNBUSDT',
    direction: 'LONG',
    positionAmt: 0.1,
    entryPrice: 450,
    markPrice: 452.1, // +0.47% move (crossed +0.45% BE trigger!)
    unrealizedPnlUsdt: 0.21,
    roePct: 1.4,
    isolatedMarginUsdt: 15,
    leverage: 3,
    liquidationPrice: 305,
    breakEvenLocked: false,
    breakEvenStopPrice: 450.63,
    activeStopLossPrice: 447.84,
    activeTakeProfitPrice: 455.5,
    peakFavorablePrice: 452.1,
    trailingArmed: false,
    partialTp1Taken: false,
  };

  const beDecision = evaluateOpenFuturesScalpManagement({
    position: basePos,
    config: fast1mConfig,
  });
  assert.equal(beDecision.action, 'LOCK_BREAK_EVEN');
  assert.ok((beDecision.newStopPrice ?? 0) > basePos.entryPrice * 1.0012);

  // Move reaches +0.58% -> Books 50% Fast TP1 immediately!
  const partialTp1Decision = evaluateOpenFuturesScalpManagement({
    position: {
      ...basePos,
      breakEvenLocked: true,
      activeStopLossPrice: 450.63,
      markPrice: 452.61, // +0.58%
      peakFavorablePrice: 452.61,
    },
    config: fast1mConfig,
  });
  assert.equal(partialTp1Decision.action, 'PARTIAL_TP1_BOOK');
  assert.equal(partialTp1Decision.partialCloseFraction, 0.5);

  // Move rises to +0.85% -> Ratchet tight trailing SL upward
  const ratchetDecision = evaluateOpenFuturesScalpManagement({
    position: {
      ...basePos,
      breakEvenLocked: true,
      partialTp1Taken: true,
      activeStopLossPrice: 450.63,
      markPrice: 453.83, // +0.85%
      peakFavorablePrice: 453.83,
      trailingArmed: true,
    },
    config: fast1mConfig,
  });
  assert.equal(ratchetDecision.action, 'RATCHET_TRAILING_SL');
  assert.ok((ratchetDecision.newStopPrice ?? 0) > 452.2);

  // Pulls back 0.28% from peak 454.5 -> Immediate Profit Close!
  const takeProfitDecision = evaluateOpenFuturesScalpManagement({
    position: {
      ...basePos,
      breakEvenLocked: true,
      partialTp1Taken: true,
      activeStopLossPrice: 452.51,
      markPrice: 453.2,
      peakFavorablePrice: 454.5,
      trailingArmed: true,
    },
    config: fast1mConfig,
  });
  assert.equal(takeProfitDecision.action, 'TAKE_PROFIT_CLOSE');
});

test('sortFuturesSetupsFixedOrder locks scanner rows in deterministic canonical pair order', () => {
  const bull = buildBullish1mBars(30, 100);
  const unsorted = ['DOGE', 'SOL', 'BTC', 'XRP', 'ETH', 'BNB'].map((symbol, idx) =>
    evaluateFuturesScalpFromKlines({
      symbol,
      klines1m: bull,
      markPrice: bull[bull.length - 1].close + idx,
      change24hPct: idx,
      config: DEFAULT_FUTURES_SCALP_CONFIG,
    })
  );
  const sorted = sortFuturesSetupsFixedOrder(unsorted);
  assert.deepEqual(
    sorted.map((s) => s.pair),
    [...FUTURES_CANONICAL_PAIR_ORDER]
  );
});

test('selectFuturesEntryCandidates supports Trend Sniper, Volatility Hunter, and Cross-Asset Pair Hedge', () => {
  const bullBars = buildBullish1mBars(30, 100);
  const ethLong = {
    ...evaluateFuturesScalpFromKlines({
      symbol: 'ETH',
      klines1m: bullBars,
      markPrice: bullBars[bullBars.length - 1].close,
      change24hPct: 2.1,
      config: DEFAULT_FUTURES_SCALP_CONFIG,
    }),
    direction: 'LONG' as const,
    qualified: true,
    scalpScore: 86,
    candleRangePct: 0.22,
    volatilityScore: 70,
    volumeSurgeRatio: 1.5,
  };
  const solLongHighVol = {
    ...ethLong,
    symbol: 'SOL',
    pair: 'SOLUSDT',
    scalpScore: 82,
    candleRangePct: 0.42,
    volatilityScore: 95,
    volumeSurgeRatio: 2.4,
  };
  const dogeShort = {
    ...ethLong,
    symbol: 'DOGE',
    pair: 'DOGEUSDT',
    direction: 'SHORT' as const,
    scalpScore: 84,
    candleRangePct: 0.35,
    volatilityScore: 88,
    volumeSurgeRatio: 1.9,
  };

  // 1. Trend Sniper picks top single leader per tick
  const sniperPick = selectFuturesEntryCandidates({
    setups: [solLongHighVol, dogeShort, ethLong],
    openPositions: [],
    config: { ...DEFAULT_FUTURES_SCALP_CONFIG, strategyMode: 'trend_sniper' },
  });
  assert.equal(sniperPick.length, 1);
  assert.equal(sniperPick[0].pair, 'ETHUSDT');

  // 2. Volatility Hunter picks highest clean-volatility mover (SOLUSDT)
  const volPick = selectFuturesEntryCandidates({
    setups: [ethLong, dogeShort, solLongHighVol],
    openPositions: [],
    config: { ...DEFAULT_FUTURES_SCALP_CONFIG, strategyMode: 'volatility_hunter' },
  });
  assert.equal(volPick.length, 1);
  assert.equal(volPick[0].pair, 'SOLUSDT');

  // 3. Pair Hedge pairs #1 strongest LONG (ETHUSDT) + #1 weakest SHORT (DOGEUSDT) on DIFFERENT pairs
  const hedgePick = selectFuturesEntryCandidates({
    setups: [solLongHighVol, dogeShort, ethLong],
    openPositions: [],
    config: { ...DEFAULT_FUTURES_SCALP_CONFIG, strategyMode: 'pair_hedge', maxConcurrentPositions: 2 },
  });
  assert.equal(hedgePick.length, 2);
  assert.equal(hedgePick[0].pair, 'ETHUSDT');
  assert.equal(hedgePick[0].direction, 'LONG');
  assert.equal(hedgePick[1].pair, 'DOGEUSDT');
  assert.equal(hedgePick[1].direction, 'SHORT');
});

test('Whale, Order Book Walls & Funding Intelligence blocks overhead Sell Walls and Crowded Long Squeezes', () => {
  const bullBars = buildBullish1mBars();
  const lastBull = bullBars[bullBars.length - 1].close;

  // Heavy Sell Wall overhead (Ask depth 3x Bid depth -> OB <= -50%) blocks LONG trap
  const sellWallSetup = evaluateFuturesScalpFromKlines({
    symbol: 'BNB',
    klines1m: bullBars,
    markPrice: lastBull,
    change24hPct: 1.8,
    config: { ...DEFAULT_FUTURES_SCALP_CONFIG, whaleOrderBookFilterEnabled: true },
    marketIntelInput: {
      bidDepthUsdt: 120_000,
      askDepthUsdt: 480_000,
      whaleLongPct: 58,
      publicLongPct: 52,
      fundingRatePct: 0.01,
      dataSource: 'live_binance',
    },
  });
  assert.equal(sellWallSetup.qualified, false);
  assert.equal(sellWallSetup.marketIntel?.wallAlert, 'SELL_WALL_OVERHEAD');
  assert.match(sellWallSetup.disqualifyReason || '', /Sell Wall/i);

  // Crowded Retail LONG (74%L) + Extreme Positive Funding (+0.065%) blocks LONG squeeze trap
  const squeezeSetup = evaluateFuturesScalpFromKlines({
    symbol: 'BNB',
    klines1m: bullBars,
    markPrice: lastBull,
    change24hPct: 2.2,
    config: { ...DEFAULT_FUTURES_SCALP_CONFIG, whaleOrderBookFilterEnabled: true },
    marketIntelInput: {
      bidDepthUsdt: 300_000,
      askDepthUsdt: 240_000,
      whaleLongPct: 48,
      publicLongPct: 74,
      fundingRatePct: 0.065,
      dataSource: 'live_binance',
    },
  });
  assert.equal(squeezeSetup.qualified, false);
  assert.equal(squeezeSetup.marketIntel?.crowdTrap, 'CROWDED_LONG_SQUEEZE_RISK');
  assert.match(squeezeSetup.disqualifyReason || '', /squeeze/i);
});

test('Smart Pullback Sniper waits for better entry price, confirms bounce, and auto-cancels trend breaks or runaways', () => {
  const bullBars = buildBullish1mBars(30, 450);
  const setup = evaluateFuturesScalpFromKlines({
    symbol: 'BNB',
    klines1m: bullBars,
    markPrice: 450,
    change24hPct: 1.5,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });

  const armed = createPullbackSniperOrder({ ...setup, markPrice: 450, entryPrice: 450, direction: 'LONG' });
  assert.ok(armed.targetEntryPrice < 450);
  assert.ok(armed.invalidationPrice < armed.targetEntryPrice);

  // 1. Price dips slightly to target zone -> WAIT to confirm bounce
  const dip1 = evaluatePullbackSniperOrder({ order: armed, currentMarkPrice: armed.targetEntryPrice });
  assert.equal(dip1.action, 'WAIT');
  assert.equal(dip1.updatedOrder?.touchedTargetZone, true);

  // 2. Price bounces slightly above target zone -> EXECUTE at better price than signal!
  const bounce = evaluatePullbackSniperOrder({
    order: dip1.updatedOrder!,
    currentMarkPrice: Number((armed.targetEntryPrice + 0.1).toFixed(3)),
  });
  assert.equal(bounce.action, 'EXECUTE');
  assert.ok((bounce.fillPrice ?? 999) < 450);

  // 3. Trend invalidation (>0.24% drop) -> CANCEL (falling knife shield)
  const dump = evaluatePullbackSniperOrder({ order: armed, currentMarkPrice: 448.5 });
  assert.equal(dump.action, 'CANCEL');
  assert.match(dump.reason, /invalidation/i);

  // 4. Price runs away without dipping -> CANCEL (anti-chase shield)
  const runaway = evaluatePullbackSniperOrder({ order: armed, currentMarkPrice: 451.2 });
  assert.equal(runaway.action, 'CANCEL');
  assert.match(runaway.reason, /anti-chase/i);
});

test('Live Pump & Crash Radar detects Early Ignition & Exhaustion Reversal while blocking low-volume scam coins', () => {
  const baseBars: FuturesKlineBar[] = [];
  let p = 1.0;
  for (let i = 0; i < 20; i += 1) {
    const prev = p;
    p = i % 2 === 0 ? 1.001 : 0.999;
    baseBars.push({
      openTime: 1700000000000 + i * 60_000,
      open: prev,
      high: Math.max(prev, p) * 1.001,
      low: Math.min(prev, p) * 0.999,
      close: p,
      volume: 1000,
      takerBuyBaseVolume: 500,
    });
  }

  // Early Pump Ignition (+1.4% in 3m, 4x volume, 72% taker buys)
  const pumpBars: FuturesKlineBar[] = [
    ...baseBars.slice(0, 17),
    { openTime: 1700001020000, open: 1.0, high: 1.005, low: 1.0, close: 1.004, volume: 2200, takerBuyBaseVolume: 1500 },
    { openTime: 1700001080000, open: 1.004, high: 1.01, low: 1.003, close: 1.009, volume: 3500, takerBuyBaseVolume: 2500 },
    { openTime: 1700001140000, open: 1.009, high: 1.015, low: 1.008, close: 1.014, volume: 4200, takerBuyBaseVolume: 3000 },
  ];

  // Low liquidity ($12M < $50M) MUST be rejected
  const illiquid = evaluatePumpCrashCandidate({
    pair: 'SCAMUSDT',
    klines1m: pumpBars,
    markPrice: 1.014,
    change24hPct: 18,
    quoteVolume24hUsdt: 12_000_000,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(illiquid, null);

  // High liquidity ($120M) detects Early Pump Ignition LONG with safe capped leverage
  const liquidPump = evaluatePumpCrashCandidate({
    pair: 'SUIUSDT',
    klines1m: pumpBars,
    markPrice: 1.014,
    change24hPct: 9.5,
    quoteVolume24hUsdt: 120_000_000,
    config: { ...DEFAULT_FUTURES_SCALP_CONFIG, leverage: 8 },
  });
  assert.ok(liquidPump);
  assert.equal(liquidPump.eventType, 'EARLY_PUMP_IGNITION');
  assert.equal(liquidPump.recommendedDirection, 'LONG');
  assert.ok(liquidPump.setup.leverage <= 3, 'Radar must cap leverage conservatively to max 3x');

  // Over-extended +3.0% pump with 45% upper rejection wick -> detects PUMP_EXHAUSTION_SHORT!
  const exhaustBars: FuturesKlineBar[] = [
    ...baseBars.slice(0, 17),
    { openTime: 1700001020000, open: 1.0, high: 1.015, low: 1.0, close: 1.014, volume: 3000, takerBuyBaseVolume: 2200 },
    { openTime: 1700001080000, open: 1.014, high: 1.032, low: 1.013, close: 1.031, volume: 4800, takerBuyBaseVolume: 3400 },
    { openTime: 1700001140000, open: 1.031, high: 1.045, low: 1.028, close: 1.030, volume: 5200, takerBuyBaseVolume: 2100 },
  ];
  const exhaustion = evaluatePumpCrashCandidate({
    pair: 'WIFUSDT',
    klines1m: exhaustBars,
    markPrice: 1.030,
    change24hPct: 16.5,
    quoteVolume24hUsdt: 210_000_000,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.ok(exhaustion);
  assert.equal(exhaustion.eventType, 'PUMP_EXHAUSTION_SHORT');
  assert.equal(exhaustion.recommendedDirection, 'SHORT');
});

test('User-configurable Sniper Entry Offset places LONG lower (-X%) and SHORT higher (+X%) with scaled invalidation', () => {
  const sanitized = sanitizeFuturesScalpConfig({ pullbackOffsetPct: 0.75, adaptiveLearningEnabled: true });
  assert.equal(sanitized.pullbackOffsetPct, 0.75);
  assert.equal(sanitized.adaptiveLearningEnabled, true);
  assert.equal(sanitizeFuturesScalpConfig({ pullbackOffsetPct: 12 }).pullbackOffsetPct, 3.0);
  assert.equal(sanitizeFuturesScalpConfig({ pullbackOffsetPct: 0.001 }).pullbackOffsetPct, 0.05);

  const bullBars = buildBullish1mBars(30, 100);
  const lastClose = bullBars[bullBars.length - 1].close;
  const longSetup = evaluateFuturesScalpFromKlines({
    symbol: 'SOL',
    klines1m: bullBars,
    markPrice: lastClose,
    change24hPct: 1.8,
    config: { ...DEFAULT_FUTURES_SCALP_CONFIG, pullbackOffsetPct: 0.5 },
  });
  assert.equal(longSetup.direction, 'LONG');
  assert.ok(typeof longSetup.recommendedPullbackEntryPrice === 'number');
  assert.ok(
    longSetup.recommendedPullbackEntryPrice < lastClose &&
      Math.abs(longSetup.recommendedPullbackEntryPrice - lastClose * 0.995) < 0.02,
    `Expected LONG recommendedPullbackEntryPrice ~0.5% below ${lastClose}, got ${longSetup.recommendedPullbackEntryPrice}`
  );

  // LONG sniper with 0.50% offset sets target at $99.50 and invalidation below $99.50 (NOT prematurely at -0.24%!)
  const longSniper = createPullbackSniperOrder(
    { ...longSetup, markPrice: 100, entryPrice: 100, direction: 'LONG' },
    '2026-12-10T10:00:00.000Z',
    { pullbackOffsetPct: 0.5 }
  );
  assert.equal(longSniper.targetEntryPrice, 99.5);
  assert.ok(longSniper.invalidationPrice < 99.0, `Expected scaled invalidation < 99.0, got ${longSniper.invalidationPrice}`);
  assert.equal(longSniper.maxWaitTicks, 12);

  // Price dips -0.35% ($99.65) -> still waiting (not invalidated at -0.24%!)
  const midDip = evaluatePullbackSniperOrder({ order: longSniper, currentMarkPrice: 99.65 });
  assert.equal(midDip.action, 'WAIT');

  // Price touches -0.50% ($99.50) -> arms bounce confirmation, then bounces to $99.60 -> EXECUTE!
  const hitTarget = evaluatePullbackSniperOrder({ order: midDip.updatedOrder!, currentMarkPrice: 99.5 });
  assert.equal(hitTarget.action, 'WAIT');
  assert.equal(hitTarget.updatedOrder?.touchedTargetZone, true);
  const longFill = evaluatePullbackSniperOrder({ order: hitTarget.updatedOrder!, currentMarkPrice: 99.6 });
  assert.equal(longFill.action, 'EXECUTE');
  assert.equal(longFill.fillPrice, 99.6);

  // SHORT sniper with 0.50% offset sets target HIGHER at $100.50 and invalidation above $101.00
  const shortSniper = createPullbackSniperOrder(
    { ...longSetup, markPrice: 100, entryPrice: 100, direction: 'SHORT' },
    '2026-12-10T10:00:00.000Z',
    { pullbackOffsetPct: 0.5 }
  );
  assert.equal(shortSniper.targetEntryPrice, 100.5);
  assert.ok(shortSniper.invalidationPrice > 101.0, `Expected scaled short invalidation > 101.0, got ${shortSniper.invalidationPrice}`);

  // Price bounces up to $100.50 then rejects down to $100.40 -> EXECUTE SHORT at better higher price!
  const shortHit = evaluatePullbackSniperOrder({ order: shortSniper, currentMarkPrice: 100.5 });
  assert.equal(shortHit.action, 'WAIT');
  assert.equal(shortHit.updatedOrder?.touchedTargetZone, true);
  const shortFill = evaluatePullbackSniperOrder({ order: shortHit.updatedOrder!, currentMarkPrice: 100.4 });
  assert.equal(shortFill.action, 'EXECUTE');
  assert.equal(shortFill.fillPrice, 100.4);
});

test('High-Accuracy 5m/15m/1h Mode enforces Anti-Chop Shield, 5m/1h MTF alignment, Noise-Safe SL (0.85%-1.15%) & 1:2 R:R management', () => {
  assert.equal(DEFAULT_FUTURES_SCALP_CONFIG.highAccuracySwingMode, true);
  assert.equal(DEFAULT_FUTURES_SCALP_CONFIG.makerLimitEntryEnabled, true);
  assert.equal(DEFAULT_FUTURES_SCALP_CONFIG.pullbackOffsetPct, 0.5);
  assert.equal(DEFAULT_FUTURES_SCALP_CONFIG.cooldownSec, 180);

  const bull1m = buildBullish1mBars(30, 100);
  const lastClose = bull1m[bull1m.length - 1].close;
  const bull5m = buildBullish1mBars(25, 98.5);
  bull5m[bull5m.length - 1].close = lastClose;
  const bull1h = buildBullish1mBars(20, 96);
  bull1h[bull1h.length - 1].close = lastClose;

  // 1. Clean 1m + 5m + 1h bullish alignment passes High-Accuracy Mode with Noise-Safe SL & 1.8x R:R
  const alignedSetup = evaluateFuturesScalpFromKlines({
    symbol: 'ETH',
    klines1m: bull1m,
    klines5m: bull5m,
    klines1h: bull1h,
    markPrice: lastClose,
    change24hPct: 2.5,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(alignedSetup.qualified, true, alignedSetup.disqualifyReason);
  assert.equal(alignedSetup.accuracyProfile, 'high_accuracy_5m_15m');
  assert.ok(alignedSetup.scalpScore >= 82);
  assert.ok(alignedSetup.stopLossDistancePct >= 0.85 && alignedSetup.stopLossDistancePct <= 1.15);
  assert.ok(alignedSetup.rewardToRiskRatio >= 1.8);
  assert.ok((alignedSetup.chopEfficiencyPct ?? 0) >= 28);
  assert.ok((alignedSetup.trend5mPct ?? 0) > 0);
  assert.ok((alignedSetup.trend1hPct ?? 0) > 0);

  // 2. Bearish 5m trend blocks counter-trend LONG trap!
  const bear5m = buildBearish1mBars(25, 104);
  const counter5m = evaluateFuturesScalpFromKlines({
    symbol: 'ETH',
    klines1m: bull1m,
    klines5m: bear5m,
    klines1h: bull1h,
    markPrice: lastClose,
    change24hPct: 1.1,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(counter5m.qualified, false);
  assert.match(counter5m.disqualifyReason || '', /5m trend|Chop Shield/i);

  // 3. Bearish 1h macro trend blocks counter-trend LONG trap!
  const bear1h = buildBearish1mBars(20, 108);
  const counter1h = evaluateFuturesScalpFromKlines({
    symbol: 'ETH',
    klines1m: bull1m,
    klines5m: bull5m,
    klines1h: bear1h,
    markPrice: lastClose,
    change24hPct: -1.5,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(counter1h.qualified, false);
  assert.match(counter1h.disqualifyReason || '', /1h macro trend/i);

  // 4. Sideways choppy zig-zag 5m bars trigger Anti-Chop Shield (ER < 28%)!
  const choppy5m: FuturesKlineBar[] = Array.from({ length: 20 }, (_, i) => {
    const close = i % 2 === 1 ? lastClose * 1.0025 : lastClose * 0.9975;
    return {
      openTime: 1700000000000 + i * 300_000,
      open: lastClose,
      high: close * 1.001,
      low: close * 0.999,
      close,
      volume: 2000,
      takerBuyBaseVolume: 1000,
    };
  });
  const chopped = evaluateFuturesScalpFromKlines({
    symbol: 'ETH',
    klines1m: bull1m,
    klines5m: choppy5m,
    klines1h: bull1h,
    markPrice: lastClose,
    change24hPct: 0.2,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(chopped.qualified, false);
  assert.match(chopped.disqualifyReason || '', /Sideways Chop Shield/i);
  assert.ok((chopped.chopEfficiencyPct ?? 100) < 28);

  // 5. High-Accuracy open position management: +0.50% does NOT prematurely lock BE, +0.88% locks BE (+0.18%), +1.50% books 50% TP1, +2.0% -> 0.42% Peak Trail
  const highAccPos: OpenFuturesPosition = {
    symbol: 'ETH',
    pair: 'ETHUSDT',
    direction: 'LONG',
    positionAmt: 0.1,
    entryPrice: 1000,
    markPrice: 1005, // +0.50% (gives trade breathing room!)
    unrealizedPnlUsdt: 0.5,
    roePct: 1.5,
    isolatedMarginUsdt: 33.3,
    leverage: 3,
    liquidationPrice: 680,
    breakEvenLocked: false,
    breakEvenStopPrice: 1001.8,
    activeStopLossPrice: 990.5,
    activeTakeProfitPrice: 1024.7,
    peakFavorablePrice: 1005,
    trailingArmed: false,
    partialTp1Taken: false,
  };
  const breathe = evaluateOpenFuturesScalpManagement({
    position: highAccPos,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(breathe.action, 'NONE');

  const beLock = evaluateOpenFuturesScalpManagement({
    position: { ...highAccPos, markPrice: 1008.8, peakFavorablePrice: 1008.8 }, // +0.88%
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(beLock.action, 'LOCK_BREAK_EVEN');
  assert.equal(beLock.newStopPrice, 1002.4);

  const partial = evaluateOpenFuturesScalpManagement({
    position: { ...highAccPos, breakEvenLocked: true, activeStopLossPrice: 1002.4, markPrice: 1015, peakFavorablePrice: 1015 }, // +1.50%
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(partial.action, 'PARTIAL_TP1_BOOK');
  assert.equal(partial.partialCloseFraction, 0.35);

  // At +2.2% peak, minor 0.40% wiggle stays alive (breathing room for volatile winners!)
  const breatheVolatile = evaluateOpenFuturesScalpManagement({
    position: {
      ...highAccPos,
      breakEvenLocked: true,
      partialTp1Taken: true,
      trailingArmed: true,
      activeStopLossPrice: 1010,
      peakFavorablePrice: 1022,
      markPrice: 1017.9, // only -0.40% off peak (< 0.55% Tier-1 trail)
    },
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.notEqual(breatheVolatile.action, 'TAKE_PROFIT_CLOSE');

  // Pullback > 0.55% triggers Tier-1 Progressive Peak Trail profit lock
  const peakExit = evaluateOpenFuturesScalpManagement({
    position: {
      ...highAccPos,
      breakEvenLocked: true,
      partialTp1Taken: true,
      trailingArmed: true,
      activeStopLossPrice: 1010,
      peakFavorablePrice: 1022,
      markPrice: 1016.0, // pulled back ~0.59% > 0.55% Tier-1 trail
    },
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(peakExit.action, 'TAKE_PROFIT_CLOSE');
  assert.match(peakExit.reason, /0\.55% Progressive Peak Trail/i);

  // Mega runner (+9.2% above entry) ignores old hard TP2 cap (1024.7) and ratchets SL above +5.5% locked profit!
  const megaRunner = evaluateOpenFuturesScalpManagement({
    position: {
      ...highAccPos,
      breakEvenLocked: true,
      partialTp1Taken: true,
      trailingArmed: true,
      activeStopLossPrice: 1020,
      peakFavorablePrice: 1092,
      markPrice: 1092,
    },
    config: DEFAULT_FUTURES_SCALP_CONFIG,
    targetTpPrice: 1024.7,
  });
  assert.equal(megaRunner.action, 'RATCHET_TRAILING_SL');
  assert.ok((megaRunner.newStopPrice ?? 0) >= 1079);
});

test('3-Level Entry Filter Mode (strict_sniper vs balanced_active vs fast_active) unlocks more valid trades while keeping safety shields active', () => {
  // 1. Default config stays ultra-strict for backwards compatibility
  assert.equal(DEFAULT_FUTURES_SCALP_CONFIG.entryFilterMode, 'strict_sniper');
  const strictThresholds = resolveFuturesEntryFilterThresholds(DEFAULT_FUTURES_SCALP_CONFIG);
  const balancedThresholds = resolveFuturesEntryFilterThresholds({
    ...DEFAULT_FUTURES_SCALP_CONFIG,
    entryFilterMode: 'balanced_active',
  });
  const fastThresholds = resolveFuturesEntryFilterThresholds({
    ...DEFAULT_FUTURES_SCALP_CONFIG,
    entryFilterMode: 'fast_active',
  });
  assert.ok(strictThresholds.minScore > balancedThresholds.minScore);
  assert.ok(balancedThresholds.minScore > fastThresholds.minScore);
  assert.equal(strictThresholds.enforceCrowdSqueeze, true);
  assert.equal(balancedThresholds.enforceCrowdSqueeze, true);
  assert.equal(fastThresholds.enforceCrowdSqueeze, true);

  // 2. Preset applier configures pullback sniper & cooldown cleanly while keeping Isolated Margin ON
  const balancedCfg = applyFuturesEntryFilterPreset(DEFAULT_FUTURES_SCALP_CONFIG, 'balanced_active');
  assert.equal(balancedCfg.entryFilterMode, 'balanced_active');
  assert.equal(balancedCfg.pullbackSniperEnabled, true);
  assert.equal(balancedCfg.pullbackOffsetPct, 0.18);
  assert.equal(balancedCfg.cooldownSec, 90);
  assert.equal(balancedCfg.isolatedMarginOnly, true);

  const fastCfg = applyFuturesEntryFilterPreset(DEFAULT_FUTURES_SCALP_CONFIG, 'fast_active');
  assert.equal(fastCfg.entryFilterMode, 'fast_active');
  assert.equal(fastCfg.pullbackSniperEnabled, false);
  assert.equal(fastCfg.cooldownSec, 45);
  assert.equal(fastCfg.isolatedMarginOnly, true);

  // 3. Strong bullish trend where the live 1m candle flickered red for 1 second:
  //    strict_sniper blocks it, whereas balanced_active & fast_active allow it!
  const bullBars = buildBullish1mBars(30, 120);
  const last = bullBars[bullBars.length - 1];
  const flickeredBars: FuturesKlineBar[] = [
    ...bullBars.slice(0, -1),
    {
      ...last,
      open: Number((last.close * 1.0004).toFixed(3)), // tiny 0.04% red live flicker
      high: Number((last.close * 1.0012).toFixed(3)),
      low: Number((last.close * 0.9992).toFixed(3)),
      close: last.close,
    },
  ];

  const strictEval = evaluateFuturesScalpFromKlines({
    symbol: 'SOL',
    klines1m: flickeredBars,
    markPrice: last.close,
    change24hPct: 2.1,
    config: DEFAULT_FUTURES_SCALP_CONFIG,
  });
  assert.equal(strictEval.qualified, false);
  assert.match(strictEval.disqualifyReason || '', /live 1m candle/i);

  const balancedEval = evaluateFuturesScalpFromKlines({
    symbol: 'SOL',
    klines1m: flickeredBars,
    markPrice: last.close,
    change24hPct: 2.1,
    config: balancedCfg,
  });
  assert.equal(balancedEval.qualified, true, `Expected balanced_active to qualify strong trend with 1m flicker, got: ${balancedEval.disqualifyReason}`);
  assert.ok(balancedEval.stopLossPrice < balancedEval.entryPrice, 'Hard Stop-Loss must remain active');

  // 4. Candidate selector honors lower score floor in balanced_active / fast_active
  const score68Setup = { ...balancedEval, qualified: true, scalpScore: 68 };
  assert.equal(
    selectFuturesEntryCandidates({
      setups: [score68Setup],
      openPositions: [],
      config: DEFAULT_FUTURES_SCALP_CONFIG,
    }).length,
    0
  );
  assert.equal(
    selectFuturesEntryCandidates({
      setups: [score68Setup],
      openPositions: [],
      config: balancedCfg,
    }).length,
    1
  );

  // 5. Extreme Crowd Squeeze Shield STILL blocks dangerous traps even in fast_active mode!
  const trapEval = evaluateFuturesScalpFromKlines({
    symbol: 'BTC',
    klines1m: bullBars,
    markPrice: bullBars[bullBars.length - 1].close,
    change24hPct: 2.4,
    config: { ...fastCfg, whaleOrderBookFilterEnabled: true },
    marketIntelInput: {
      bidDepthUsdt: 300_000,
      askDepthUsdt: 240_000,
      whaleLongPct: 48,
      publicLongPct: 75,
      fundingRatePct: 0.07,
      dataSource: 'live_binance',
    },
  });
  assert.equal(trapEval.qualified, false);
  assert.match(trapEval.disqualifyReason || '', /squeeze/i);
});

test('sanitizeFuturesScalpConfig caps Real Futures at 4 while allowing up to 8 concurrent trades in Paper Futures', () => {
  assert.equal(sanitizeFuturesScalpConfig({ maxConcurrentPositions: 8 }).maxConcurrentPositions, 4);
  assert.equal(sanitizeFuturesScalpConfig({ maxConcurrentPositions: 5 }).maxConcurrentPositions, 4);

  for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const paperCfg = sanitizeFuturesScalpConfig(
      { maxConcurrentPositions: n, maxPositionsMode: 'manual' },
      { maxPositionsCap: 8 }
    );
    assert.equal(paperCfg.maxConcurrentPositions, n);
  }
  assert.equal(
    sanitizeFuturesScalpConfig({ maxConcurrentPositions: 12 }, { maxPositionsCap: 8 })
      .maxConcurrentPositions,
    8
  );
});

test('resolveFuturesActivityScanConfig isolates Paper Futures scanner 100% from Real Futures settings', () => {
  const realCfg = sanitizeFuturesScalpConfig({
    strategyMode: 'top_trader_swing',
    leverage: 8,
    marginPerTradeUsdt: 25,
    allowLongScalps: true,
    allowShortScalps: false,
    btcCrashShieldEnabled: false,
    pullbackSniperEnabled: false,
    pullbackOffsetPct: 1.5,
    makerLimitEntryEnabled: false,
    pumpCrashRadarEnabled: false,
    entryFilterMode: 'fast_active',
  });

  // Even if Paper sends minimal query params with scope=paper, ZERO Real settings leak in
  const minimalPaper = resolveFuturesActivityScanConfig({ scope: 'paper' }, realCfg);
  assert.equal(minimalPaper.scope, 'paper');
  assert.equal(minimalPaper.scanConfig.strategyMode, DEFAULT_FUTURES_SCALP_CONFIG.strategyMode);
  assert.equal(minimalPaper.scanConfig.leverage, DEFAULT_FUTURES_SCALP_CONFIG.leverage);
  assert.equal(
    minimalPaper.scanConfig.marginPerTradeUsdt,
    DEFAULT_FUTURES_SCALP_CONFIG.marginPerTradeUsdt
  );
  assert.equal(minimalPaper.scanConfig.allowShortScalps, true);
  assert.equal(minimalPaper.scanConfig.btcCrashShieldEnabled, true);
  assert.equal(minimalPaper.scanConfig.pullbackSniperEnabled, true);
  assert.equal(minimalPaper.scanConfig.makerLimitEntryEnabled, true);
  assert.equal(minimalPaper.scanConfig.pumpCrashRadarEnabled, true);

  // Full round-trip with Paper's own explicit config preserves Paper values exactly
  const paperCfg = sanitizeFuturesScalpConfig(
    {
      strategyMode: 'volatility_hunter',
      leverage: 3,
      marginPerTradeUsdt: 100,
      allowLongScalps: false,
      allowShortScalps: true,
      btcCrashShieldEnabled: true,
      pullbackSniperEnabled: true,
      pullbackOffsetPct: 0.25,
      makerLimitEntryEnabled: true,
      pumpCrashRadarEnabled: true,
      entryFilterMode: 'balanced_active',
    },
    { maxPositionsCap: 8 }
  );
  const qp = buildFuturesActivityQueryParams(paperCfg, { scope: 'paper', includeArena: true });
  const queryObj: Record<string, string> = {};
  qp.forEach((v, k) => {
    queryObj[k] = v;
  });
  const roundTrip = resolveFuturesActivityScanConfig(queryObj, realCfg);
  assert.equal(roundTrip.scope, 'paper');
  assert.equal(roundTrip.scanConfig.strategyMode, 'volatility_hunter');
  assert.equal(roundTrip.scanConfig.leverage, 3);
  assert.equal(roundTrip.scanConfig.marginPerTradeUsdt, 100);
  assert.equal(roundTrip.scanConfig.allowLongScalps, false);
  assert.equal(roundTrip.scanConfig.allowShortScalps, true);
  assert.equal(roundTrip.scanConfig.pullbackOffsetPct, 0.25);
  assert.equal(roundTrip.scanConfig.entryFilterMode, 'balanced_active');

  // Cache keys for Real ($25 x 8x) vs Paper ($100 x 3x) never collide
  const realKey = buildFuturesBundleCacheKey(realCfg, ['BTCUSDT']);
  const paperKey = buildFuturesBundleCacheKey(roundTrip.scanConfig, ['BTCUSDT']);
  assert.notEqual(realKey, paperKey);
});
