import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BINANCE_LEADERBOARD_PATTERNS,
  TOP_TRADER_SWING_PRESET_CONFIG,
  runTopTraderStrategyBenchmark,
} from './binanceTopTraderStrategy.ts';
import {
  DEFAULT_FUTURES_SCALP_CONFIG,
  evaluateFuturesScalpFromKlines,
  evaluateOpenFuturesScalpManagement,
  sanitizeFuturesScalpConfig,
  type FuturesKlineBar,
} from './binanceFuturesScalper.ts';

function buildTrendingBars(direction: 'LONG' | 'SHORT', count = 40): FuturesKlineBar[] {
  const bars: FuturesKlineBar[] = [];
  let price = 100;
  const step = direction === 'LONG' ? 0.0022 : -0.0022;
  for (let i = 0; i < count; i += 1) {
    const open = price;
    const close = Number((open * (1 + step)).toFixed(4));
    const high = Math.max(open, close) * 1.0015;
    const low = Math.min(open, close) * 0.9985;
    bars.push({
      openTime: 1_700_000_000_000 + i * 60_000,
      open,
      high,
      low,
      close,
      volume: i >= count - 3 ? 2400 : 1200,
      takerBuyBaseVolume: direction === 'LONG' ? 1600 : 750,
    });
    price = close;
  }
  return bars;
}

test('Top-Trader 4x Swing benchmark outperforms tight-SL scalp and avoids 35x liquidations', () => {
  const report = runTopTraderStrategyBenchmark();
  assert.equal(report.rows.length, 4);
  assert.ok(report.candlesTested >= 300);

  const baseline = report.rows.find((r) => r.key === 'fast_1m_scalp')!;
  const swing4x = report.rows.find((r) => r.key === 'top_trader_swing_4x')!;
  const raw35x = report.rows.find((r) => r.key === 'raw_high_leverage_copy')!;

  assert.ok(swing4x.totalTrades >= 4, 'Top-Trader Swing should execute real benchmark trades');
  assert.equal(swing4x.liquidations, 0, '4x isolated swing must have zero liquidations');
  assert.ok(
    swing4x.winRatePct > baseline.winRatePct,
    `Expected Top-Trader 4x Swing WR (${swing4x.winRatePct}%) > Fast 1m Scalp (${baseline.winRatePct}%)`
  );
  assert.ok(
    swing4x.profitFactor > baseline.profitFactor,
    `Expected Top-Trader 4x Swing PF (${swing4x.profitFactor}) > Fast 1m Scalp (${baseline.profitFactor})`
  );
  assert.ok(
    swing4x.netReturnPct > baseline.netReturnPct,
    `Expected Top-Trader 4x Swing return (${swing4x.netReturnPct}%) > Fast 1m Scalp (${baseline.netReturnPct}%)`
  );
  assert.ok(
    raw35x.maxDrawdownPct > swing4x.maxDrawdownPct || raw35x.liquidations > 0,
    '35x raw copy must demonstrate higher liquidation/drawdown risk than 4x swing'
  );
  assert.equal(BINANCE_LEADERBOARD_PATTERNS.length, 4);
  assert.equal(TOP_TRADER_SWING_PRESET_CONFIG.strategyMode, 'top_trader_swing');
  assert.equal(TOP_TRADER_SWING_PRESET_CONFIG.leverage, 4);
});

test('evaluateFuturesScalpFromKlines in top_trader_swing mode uses wide breathing SL (2.2%-2.8%) and funding-carry edge', () => {
  const config = sanitizeFuturesScalpConfig({
    ...DEFAULT_FUTURES_SCALP_CONFIG,
    ...TOP_TRADER_SWING_PRESET_CONFIG,
  });
  assert.equal(config.strategyMode, 'top_trader_swing');

  const bars1m = buildTrendingBars('LONG', 40);
  const bars5m = buildTrendingBars('LONG', 30);
  const bars1h = buildTrendingBars('LONG', 30);

  const setup = evaluateFuturesScalpFromKlines({
    symbol: 'ANT',
    klines1m: bars1m,
    klines5m: bars5m,
    klines1h: bars1h,
    markPrice: bars1m[bars1m.length - 1].close,
    change24hPct: 4.5,
    config,
    marketIntelInput: {
      fundingRatePct: -0.04, // Overcrowded shorts paying longs!
      publicLongPct: 31,
      whaleLongPct: 62,
      bidDepthUsdt: 400_000,
      askDepthUsdt: 250_000,
    },
  });

  assert.equal(setup.direction, 'LONG');
  assert.equal(setup.setupLabel, 'Top-Trader 4x Macro Bull Swing');
  assert.ok(setup.stopLossDistancePct >= 2.2 && setup.stopLossDistancePct <= 2.8);
  assert.ok(setup.takeProfit2Price > setup.entryPrice * 1.055);
  assert.ok(setup.scalpScore >= 85);
});

test('evaluateOpenFuturesScalpManagement in top_trader_swing holds normal swings, locks BE at +1.2%, and books 35% TP1 at +2.6%', () => {
  const config = sanitizeFuturesScalpConfig({
    ...DEFAULT_FUTURES_SCALP_CONFIG,
    ...TOP_TRADER_SWING_PRESET_CONFIG,
  });

  const basePos = {
    symbol: 'SOL',
    pair: 'SOLUSDT',
    direction: 'SHORT' as const,
    positionAmt: 10,
    entryPrice: 100,
    markPrice: 99.1, // +0.9% favorable (below +1.2% BE trigger)
    unrealizedPnlUsdt: 9,
    roePct: 3.6,
    isolatedMarginUsdt: 250,
    leverage: 4,
    liquidationPrice: 123,
    breakEvenLocked: false,
    breakEvenStopPrice: 99.78,
    activeStopLossPrice: 102.4,
    activeTakeProfitPrice: 93.2,
    peakFavorablePrice: 99.1,
    trailingArmed: false,
    partialTp1Taken: false,
  };

  // At +0.9%, should NOT lock BE prematurely (gives swing breathing room)
  const d1 = evaluateOpenFuturesScalpManagement({ position: basePos, config });
  assert.equal(d1.action, 'NONE');

  // At +1.35% favorable -> locks fee-cleared BE (+0.22%)
  const d2 = evaluateOpenFuturesScalpManagement({
    position: { ...basePos, markPrice: 98.65, peakFavorablePrice: 98.65 },
    config,
  });
  assert.equal(d2.action, 'LOCK_BREAK_EVEN');
  assert.ok(d2.newStopPrice! <= 99.78);

  // At +2.65% favorable (below +3.2% trail arm) -> books 35% TP1 and lets 65% ride
  const d3 = evaluateOpenFuturesScalpManagement({
    position: {
      ...basePos,
      markPrice: 97.35,
      peakFavorablePrice: 97.35,
      breakEvenLocked: true,
      activeStopLossPrice: 99.78,
    },
    config,
  });
  assert.equal(d3.action, 'PARTIAL_TP1_BOOK');
  assert.equal(d3.partialCloseFraction, 0.35);
});
