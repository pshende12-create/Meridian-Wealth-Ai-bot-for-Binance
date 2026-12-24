import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFeeClearedFloorPrice,
  computeSmartPullbackLimitPrice,
  evaluateFearGreedSmartSizing,
  evaluateMtfVolumeSpreadGate,
  evaluatePortfolioCorrelationGuard,
  evaluateZeroLossProfitTrailing,
  resolveCoinCalibratedTargets,
  type MiniCandle,
} from './spotProfitMaxEngine';
import {
  analyzeCoinAllTimeHistory,
  buildAllTimeCryptoHistorySummary,
  type HistoricalCandle,
} from './cryptoHistoricalBrain';

function makeTrendingCandles(count: number, start: number, stepPct: number, vol = 1000): MiniCandle[] {
  const out: MiniCandle[] = [];
  let p = start;
  for (let i = 0; i < count; i += 1) {
    const open = p;
    p = p * (1 + stepPct / 100);
    out.push({
      open,
      high: Math.max(open, p) * 1.003,
      low: Math.min(open, p) * 0.997,
      close: p,
      volume: i === count - 1 ? vol * 1.4 : vol,
    });
  }
  return out;
}

test('1. Zero-Loss Profit-Only Trailing TP arms above TP, rides big pumps, and never exits red', () => {
  // Below +2.5% TP activation -> HOLD patiently
  const below = evaluateZeroLossProfitTrailing({
    entryPrice: 100,
    livePrice: 97.5,
    highestSeenPrice: 100.5,
    activationTpPct: 2.5,
    callbackPct: 0.8,
    trailingArmed: false,
  });
  assert.equal(below.action, 'HOLD');
  assert.ok(below.profitFloorPrice >= computeFeeClearedFloorPrice(100));

  // Crosses +2.5% -> ARM_PROFIT_TRAIL (never caps upside!)
  const armed = evaluateZeroLossProfitTrailing({
    entryPrice: 100,
    livePrice: 102.8,
    highestSeenPrice: 102.8,
    activationTpPct: 2.5,
    callbackPct: 0.8,
    trailingArmed: false,
  });
  assert.equal(armed.action, 'ARM_PROFIT_TRAIL');
  assert.ok(armed.profitFloorPrice >= 101.3);

  // Pumps to +10% ($110) -> HOLD_TRAILING with ratcheted floor ~$109.12
  const riding = evaluateZeroLossProfitTrailing({
    entryPrice: 100,
    livePrice: 110,
    highestSeenPrice: 108,
    activationTpPct: 2.5,
    callbackPct: 0.8,
    trailingArmed: true,
  });
  assert.equal(riding.action, 'HOLD_TRAILING');
  assert.equal(riding.nextHighestPrice, 110);
  assert.ok(riding.profitFloorPrice > 109.0);

  // Pulls back -0.9% from $110 peak ($109.00) -> EXIT_PROFIT_TRAIL locking +9% profit!
  const exit = evaluateZeroLossProfitTrailing({
    entryPrice: 100,
    livePrice: 109.0,
    highestSeenPrice: 110,
    activationTpPct: 2.5,
    callbackPct: 0.8,
    trailingArmed: true,
  });
  assert.equal(exit.action, 'EXIT_PROFIT_TRAIL');

  // Flash crash wick below entry + fees -> refuses red exit (HOLD)!
  const flashCrash = evaluateZeroLossProfitTrailing({
    entryPrice: 100,
    livePrice: 99.5,
    highestSeenPrice: 103,
    activationTpPct: 2.5,
    callbackPct: 0.8,
    trailingArmed: true,
  });
  assert.equal(flashCrash.action, 'HOLD');
});

test('2. Coin-Wise All-Time Historical TP & DCA calibrator resolves per-coin values and respects toggle', () => {
  const startMs = Date.parse('2020-01-01T00:00:00.000Z');
  const candles: HistoricalCandle[] = [];
  let p = 10000;
  for (let i = 0; i < 600; i += 1) {
    const open = p;
    p = Math.max(500, p * (1 + Math.sin(i / 6) * 0.025 + 0.0012));
    candles.push({
      openTime: startMs + i * 86_400_000,
      open,
      high: Math.max(open, p) * 1.025,
      low: Math.min(open, p) * 0.975,
      close: p,
      volume: 1000,
    });
  }
  const btc = analyzeCoinAllTimeHistory({
    symbol: 'BTC',
    pair: 'BTCUSDT',
    candles,
    source: 'binance_all_time_live',
  });
  const summary = buildAllTimeCryptoHistorySummary([btc]);

  const calibrated = resolveCoinCalibratedTargets({
    symbol: 'BTC',
    useHistoricalAutoTpDca: true,
    fallbackTpPct: 2.5,
    fallbackDcaDipStepPct: 4.5,
    historySummary: summary,
  });
  assert.equal(calibrated.source, 'all_time_history');
  assert.ok(calibrated.tpPct >= 2.0 && calibrated.tpPct <= 8.5);
  assert.ok(calibrated.dcaDipStepPct >= 3.5 && calibrated.dcaDipStepPct <= 11.5);

  const manual = resolveCoinCalibratedTargets({
    symbol: 'BTC',
    useHistoricalAutoTpDca: false,
    fallbackTpPct: 3.0,
    fallbackDcaDipStepPct: 5.0,
    historySummary: summary,
  });
  assert.equal(manual.source, 'manual_config');
  assert.equal(manual.tpPct, 3.0);
  assert.equal(manual.dcaDipStepPct, 5.0);
});

test('3. MTF (15m/1h/4h) + Volume + Bid/Ask Spread Gate approves clean breakouts and blocks wide spreads & falling knives', () => {
  const bull15 = makeTrendingCandles(12, 100, 0.25);
  const bull1h = makeTrendingCandles(14, 98, 0.3);
  const bull4h = makeTrendingCandles(12, 95, 0.4);

  const pass = evaluateMtfVolumeSpreadGate({
    symbol: 'SOL',
    candles15m: bull15,
    candles1h: bull1h,
    candles4h: bull4h,
    bestBid: 103.0,
    bestAsk: 103.05, // 0.048% spread
    maxSpreadPct: 0.15,
  });
  assert.equal(pass.approved, true);
  assert.equal(pass.alignedCount, 3);
  assert.ok(pass.scoreDelta >= 2);

  // Wide illiquid spread (0.48%) -> blocked
  const wideSpread = evaluateMtfVolumeSpreadGate({
    symbol: 'SOL',
    candles15m: bull15,
    candles1h: bull1h,
    candles4h: bull4h,
    bestBid: 100.0,
    bestAsk: 100.5,
    maxSpreadPct: 0.15,
  });
  assert.equal(wideSpread.approved, false);
  assert.match(wideSpread.reason, /Spread Guard/i);

  // Falling knife across 15m/1h/4h -> blocked
  const bear15 = makeTrendingCandles(12, 100, -0.5);
  const bear1h = makeTrendingCandles(14, 105, -0.6);
  const bear4h = makeTrendingCandles(12, 112, -0.7);
  const knife = evaluateMtfVolumeSpreadGate({
    symbol: 'ETH',
    candles15m: bear15,
    candles1h: bear1h,
    candles4h: bear4h,
    bestBid: 94.0,
    bestAsk: 94.03,
    maxSpreadPct: 0.15,
  });
  assert.equal(knife.approved, false);
  assert.match(knife.reason, /falling knife/i);
});

test('4. Fee-Cleared Floor (>= +0.30%) and Smart Pullback Limit-Buy tick snapping work accurately', () => {
  const floor = computeFeeClearedFloorPrice(1000);
  assert.equal(floor, 1003); // Strictly clears 0.10% + 0.10% Spot fees + buffer

  const limitPx = computeSmartPullbackLimitPrice({
    bestBid: 64000,
    bestAsk: 64005,
    pullbackPct: 0.2,
    tickSize: 0.1,
  });
  assert.ok(limitPx < 64000);
  assert.ok(limitPx >= 63800);
  assert.equal(Number((limitPx * 10).toFixed(4)) % 1, 0);
});

test('5. Portfolio Correlation Guard & Fear-Greed Smart Sizing protect exposure and scale conviction', () => {
  // Already holding ETH -> blocks stacking SOL simultaneously
  const blockedAlt = evaluatePortfolioCorrelationGuard({
    enabled: true,
    candidateSymbol: 'SOL',
    openSymbols: ['ETH'],
    lastEntryAtIso: new Date(Date.now() - 60 * 60_000).toISOString(),
  });
  assert.equal(blockedAlt.allowed, false);
  assert.match(blockedAlt.reason, /Correlation Guard/i);

  // BTC anchor IS allowed alongside ETH
  const btcAllowed = evaluatePortfolioCorrelationGuard({
    enabled: true,
    candidateSymbol: 'BTC',
    openSymbols: ['ETH'],
    lastEntryAtIso: new Date(Date.now() - 60 * 60_000).toISOString(),
  });
  assert.equal(btcAllowed.allowed, true);

  // Extreme Fear boosts sizing to 1.15x; Extreme Greed cuts to 0.65x and tightens score +6
  const fear = evaluateFearGreedSmartSizing(
    { value: 18, classification: 'Extreme Fear', updatedAtIso: new Date().toISOString(), source: 'alternative_me_live' },
    true
  );
  assert.equal(fear.sizeMultiplier, 1.15);
  assert.equal(fear.minScoreBoost, -2);

  const greed = evaluateFearGreedSmartSizing(
    { value: 84, classification: 'Extreme Greed', updatedAtIso: new Date().toISOString(), source: 'alternative_me_live' },
    true
  );
  assert.equal(greed.sizeMultiplier, 0.65);
  assert.equal(greed.minScoreBoost, 6);
});

test('6. Spot Smart Pullback Limit-Buy supports user-configured deeper Sniper offsets up to 3.0%', () => {
  const dip1Pct = computeSmartPullbackLimitPrice({
    bestBid: 1000,
    bestAsk: 1000.5,
    pullbackPct: 1.0,
    tickSize: 0.01,
  });
  assert.equal(dip1Pct, 990);

  const clampedMax = computeSmartPullbackLimitPrice({
    bestBid: 1000,
    bestAsk: 1000.5,
    pullbackPct: 8.5,
    tickSize: 0.01,
  });
  assert.equal(clampedMax, 970, 'Offsets above 3.0% must safely clamp to 3.0%');
});

