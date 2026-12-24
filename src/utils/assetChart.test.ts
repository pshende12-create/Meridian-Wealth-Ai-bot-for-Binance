import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  ASSET_CHART_TIMEFRAMES,
  buildAssetTimeframeChart,
  type AssetChartTimeframe,
} from './assetChart';

test('supports all 7 required timeframes: 1m, 1H, 1D, 1W, 1M, 1Y, ALL', () => {
  const ids = ASSET_CHART_TIMEFRAMES.map((t) => t.id);
  assert.deepEqual(ids, ['1m', '1H', '1D', '1W', '1M', '1Y', 'ALL']);
});

test('generates valid OHLC, EMA, Bollinger, VWAP, RSI(14), MACD, Pivots, and Fibonacci levels for every timeframe', () => {
  const asset = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'NVDA')!;
  const timeframes: AssetChartTimeframe[] = ['1m', '1H', '1D', '1W', '1M', '1Y', 'ALL'];

  for (const tf of timeframes) {
    const chart = buildAssetTimeframeChart(asset, tf, 'INR');
    assert.equal(chart.timeframe, tf);
    assert.equal(chart.currency, 'INR');
    assert.ok(chart.points.length >= 24, `expected rich point density for ${tf}`);
    assert.ok(chart.currentPrice > 0);
    assert.ok(chart.highPrice >= chart.lowPrice);
    assert.ok(chart.recommendedTarget > chart.currentPrice);
    assert.ok(chart.recommendedTarget2 >= chart.recommendedTarget);
    assert.ok(chart.recommendedStopLoss < chart.currentPrice);
    assert.ok(chart.recommendedEntryLow <= chart.recommendedEntryHigh);
    assert.ok(chart.latestRsi14 >= 0 && chart.latestRsi14 <= 100);
    assert.ok(chart.bollingerPctB >= 0 && chart.bollingerPctB <= 100);
    assert.ok(chart.pivots.r2 >= chart.pivots.r1 && chart.pivots.r1 >= chart.pivots.pivot);
    assert.ok(chart.pivots.pivot >= chart.pivots.s1 && chart.pivots.s1 >= chart.pivots.s2);
    assert.ok(chart.fibonacci.fib236 >= chart.fibonacci.fib618);

    for (const pt of chart.points) {
      assert.ok(pt.high >= pt.open && pt.high >= pt.close, `high must bound open/close for ${tf}`);
      assert.ok(pt.low <= pt.open && pt.low <= pt.close, `low must bound open/close for ${tf}`);
      assert.ok(pt.bbUpper >= pt.bbMid && pt.bbMid >= pt.bbLower, `bollinger ordering for ${tf}`);
      assert.ok(pt.rsi14 >= 0 && pt.rsi14 <= 100, `rsi bounds for ${tf}`);
      assert.ok(Number.isFinite(pt.ema9) && Number.isFinite(pt.ema21) && Number.isFinite(pt.vwap));
    }
  }
});

test('handles unlisted zero-price assets gracefully without NaN or errors', () => {
  const unlisted = {
    ...GLOBAL_MARKET_WATCHLIST[0],
    symbol: 'RELIANCE JIO',
    price: 0,
    hasVerifiedPrice: false,
    listingStatus: 'private_subsidiary' as const,
  };
  const chart = buildAssetTimeframeChart(unlisted, '1D', 'INR');
  assert.equal(chart.points.length, 0);
  assert.equal(chart.currentPrice, 0);
  assert.equal(chart.latestRsi14, 50);
  assert.equal(Number.isNaN(chart.changePct), false);
});
