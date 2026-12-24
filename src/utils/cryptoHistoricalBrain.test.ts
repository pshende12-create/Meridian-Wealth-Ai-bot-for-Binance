import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCoinAllTimeHistory,
  buildAllTimeCryptoHistorySummary,
  computeAtrPct,
  computeEmaSeries,
  computeRsiSeries,
  getHistoricalEntryAdjustment,
  type HistoricalCandle,
} from './cryptoHistoricalBrain';

function generateMultiYearCandles(
  days: number,
  startPrice: number,
  endMode: 'normal' | 'dip' | 'pump' = 'normal'
): HistoricalCandle[] {
  const startMs = Date.parse('2018-01-01T00:00:00.000Z');
  const candles: HistoricalCandle[] = [];
  let price = startPrice;
  for (let i = 0; i < days; i += 1) {
    // Deterministic multi-year cyclical crypto swings (~25-35d mean-reverting pullbacks + secular bull drift)
    const swingWave = Math.sin(i / 6) * 0.022;
    const microWave = Math.cos(i / 3) * 0.011;
    const drift = 0.0014;
    let delta = swingWave + microWave + drift;
    if (endMode === 'dip' && i >= days - 12) {
      delta = -0.026; // Sharp oversold flush into deep accumulation at end
    } else if (endMode === 'pump' && i >= days - 12) {
      delta = 0.036; // Parabolic rally into overheated peak at end
    }
    const open = price;
    price = Math.max(5, price * (1 + delta));
    const high = Math.max(open, price) * 1.022;
    const low = Math.min(open, price) * 0.978;
    candles.push({
      openTime: startMs + i * 86_400_000,
      open,
      high,
      low,
      close: price,
      volume: 1000 + (i % 15) * 80,
    });
  }
  return candles;
}

test('computeEmaSeries, computeRsiSeries, and computeAtrPct produce bounded institutional metrics', () => {
  const candles = generateMultiYearCandles(500, 100);
  const closes = candles.map((c) => c.close);
  const ema = computeEmaSeries(closes, 200);
  const rsi = computeRsiSeries(closes, 14);
  const atrPct = computeAtrPct(candles, 14);

  assert.equal(ema.length, 500);
  assert.equal(rsi.length, 500);
  assert.ok(rsi[499] >= 0 && rsi[499] <= 100);
  assert.ok(atrPct >= 0.8 && atrPct <= 18);
});

test('analyzeCoinAllTimeHistory performs multi-year walk-forward calibration for ATH/ATL, Win Rate, TP & DCA', () => {
  const candles = generateMultiYearCandles(1600, 100, 'dip');
  const profile = analyzeCoinAllTimeHistory({
    symbol: 'BTC',
    pair: 'BTCUSDT',
    candles,
    source: 'binance_all_time_live',
  });

  assert.equal(profile.symbol, 'BTC');
  assert.equal(profile.totalDailyCandles, 1600);
  assert.ok(profile.yearsCovered >= 4.0);
  assert.equal(profile.historyStartDate, '2018-01-01');
  assert.ok(profile.allTimeHighPrice >= profile.currentPrice);
  assert.ok(profile.allTimeLowPrice <= profile.currentPrice);
  assert.ok(profile.historicalMatchesCount >= 5);
  assert.ok(profile.historicalWinRate14dPct >= 0 && profile.historicalWinRate14dPct <= 100);
  assert.ok(profile.historicalWinRate30dPct >= profile.historicalWinRate14dPct);
  assert.ok(profile.optimalTpPct >= 2.0 && profile.optimalTpPct <= 9.5);
  assert.ok(profile.optimalTpPrice > profile.currentPrice);
  assert.ok(profile.optimalDcaDipStepPct >= 3.0 && profile.optimalDcaDipStepPct <= 12.0);
  assert.equal(profile.bestCalendarMonths.length, 3);
  // Deep oversold end flush in a mean-reverting bull cycle should be recognized as prime buy / accumulate
  assert.ok(profile.rsi14 < 40);
  assert.ok(profile.historicalScoreBoost >= 2);

  // Parabolic overheated rally should trigger CAUTION_EXTENDED penalty
  const pumped = analyzeCoinAllTimeHistory({
    symbol: 'SOL',
    pair: 'SOLUSDT',
    candles: generateMultiYearCandles(1200, 20, 'pump'),
    source: 'binance_all_time_live',
  });
  assert.equal(pumped.entryVerdict, 'CAUTION_EXTENDED');
  assert.ok(pumped.historicalScoreBoost <= -4);
});

test('buildAllTimeCryptoHistorySummary aggregates multi-coin totals and getHistoricalEntryAdjustment resolves pair', () => {
  const btc = analyzeCoinAllTimeHistory({
    symbol: 'BTC',
    pair: 'BTCUSDT',
    candles: generateMultiYearCandles(1500, 3000, 'dip'),
    source: 'binance_all_time_live',
  });
  const eth = analyzeCoinAllTimeHistory({
    symbol: 'ETH',
    pair: 'ETHUSDT',
    candles: generateMultiYearCandles(1200, 200, 'normal'),
    source: 'binance_all_time_live',
  });

  const summary = buildAllTimeCryptoHistorySummary([btc, eth], '2026-12-10T10:00:00.000Z');
  assert.equal(summary.usesExternalAiApi, false);
  assert.equal(summary.totalCoinsAnalyzed, 2);
  assert.equal(summary.totalCandlesProcessed, 2700);
  assert.equal(summary.earliestHistoryDate, '2018-01-01');
  assert.equal(summary.source, 'binance_all_time_live');

  const adj = getHistoricalEntryAdjustment(summary, 'BTCUSDT');
  assert.ok(adj);
  assert.equal(adj.optimalTpPct, btc.optimalTpPct);
  assert.match(adj.note, /All-Time/i);
  assert.equal(getHistoricalEntryAdjustment(summary, 'UNKNOWN'), null);
});
