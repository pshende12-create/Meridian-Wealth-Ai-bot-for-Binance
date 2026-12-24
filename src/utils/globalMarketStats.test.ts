import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnchoredGlobalHistoryFromKlines,
  buildAssetDominanceSlices,
  buildAssetSupplySlices,
  buildFallbackAssetStats,
  buildFallbackGlobalCryptoStats,
  classifyFearGreedScore,
  computeAssetSentimentScore,
  computeConsecutiveFearGreedStreak,
  formatAssetPriceUsd,
  formatCompactUsd,
  formatExactUsd,
  GLOBAL_STATS_TIMEFRAMES,
  normalizeMarketDominanceSlices,
  TRACKED_GLOBAL_ASSETS,
} from './globalMarketStats';

test('classifyFearGreedScore maps boundaries accurately', () => {
  assert.equal(classifyFearGreedScore(12), 'Extreme Fear');
  assert.equal(classifyFearGreedScore(24), 'Extreme Fear');
  assert.equal(classifyFearGreedScore(25), 'Fear');
  assert.equal(classifyFearGreedScore(50), 'Neutral');
  assert.equal(classifyFearGreedScore(68), 'Greed');
  assert.equal(classifyFearGreedScore(88), 'Extreme Greed');
});

test('computeConsecutiveFearGreedStreak counts consecutive days in same zone and stops at boundary', () => {
  const streak = computeConsecutiveFearGreedStreak([
    { value: 12 },
    { value: 15 },
    { value: 21 },
    { value: 24 },
    { value: 30 }, // Fear — breaks Extreme Fear streak
    { value: 18 },
  ]);
  assert.equal(streak.value, 12);
  assert.equal(streak.classification, 'Extreme Fear');
  assert.equal(streak.consecutiveDays, 4);
  assert.equal(streak.streakCaption, 'Market has been in Extreme Fear for 4 consecutive days.');
});

test('normalizeMarketDominanceSlices preserves BTC/ETH/USDT and sums to exactly 100%', () => {
  const totalCap = 1_787_485_714_580;
  const slices = normalizeMarketDominanceSlices(
    { btc: 53.73, eth: 10.1, usdt: 9.61 },
    totalCap
  );
  assert.equal(slices.length, 4);
  assert.equal(slices[0].id, 'BTC');
  assert.equal(slices[0].percentage, 53.73);
  assert.equal(slices[1].id, 'ETH');
  assert.equal(slices[1].percentage, 10.1);
  assert.equal(slices[2].id, 'USDT');
  assert.equal(slices[2].percentage, 9.61);
  assert.equal(slices[3].id, 'Others');
  assert.equal(slices[3].percentage, 26.56);

  const sum = Number(slices.reduce((acc, s) => acc + s.percentage, 0).toFixed(2));
  assert.equal(sum, 100);
});

test('buildAnchoredGlobalHistoryFromKlines anchors final bar to live market cap and volume', () => {
  const now = Date.UTC(2026, 11, 14, 3, 0, 0);
  const bars = [
    { closeTimeMs: now - 3 * 3600_000, closePrice: 90_000, quoteVolume: 1_000_000 },
    { closeTimeMs: now - 2 * 3600_000, closePrice: 92_000, quoteVolume: 1_400_000 },
    { closeTimeMs: now - 1 * 3600_000, closePrice: 91_000, quoteVolume: 1_100_000 },
    { closeTimeMs: now, closePrice: 88_000, quoteVolume: 1_250_000 },
  ];
  const series = buildAnchoredGlobalHistoryFromKlines(
    bars,
    1_787_485_714_580,
    40_147_352_477,
    '24H'
  );
  assert.equal(series.length, 4);
  assert.equal(series[series.length - 1].marketCapUsd, 1_787_485_714_580);
  assert.equal(series[series.length - 1].volume24hUsd, 40_147_352_477);
  assert.ok(series[1].marketCapUsd > series[3].marketCapUsd);
});

test('formatExactUsd, formatCompactUsd & formatAssetPriceUsd format values cleanly', () => {
  assert.equal(formatExactUsd(1_787_485_714_580), '$1,787,485,714,580');
  assert.equal(formatExactUsd(40_147_352_477), '$40,147,352,477');
  assert.equal(formatCompactUsd(1_787_485_714_580), '$1.79T');
  assert.equal(formatCompactUsd(40_147_352_477), '$40.15B');
  assert.equal(formatAssetPriceUsd(87400.5), '$87,400.50');
  assert.equal(formatAssetPriceUsd(0.0000084), '$0.00000840');
});

test('buildFallbackGlobalCryptoStats populates all 6 timeframes monotonically', () => {
  const payload = buildFallbackGlobalCryptoStats(Date.UTC(2026, 11, 14, 6, 0, 0));
  for (const tf of GLOBAL_STATS_TIMEFRAMES) {
    const pts = payload.historyByTimeframe[tf];
    assert.ok(pts.length >= 20, `expected >= 20 points for ${tf}`);
    for (let i = 1; i < pts.length; i += 1) {
      assert.ok(pts[i].timestampMs > pts[i - 1].timestampMs, `non-monotonic timestamp in ${tf}`);
    }
  }
});

test('asset-wise stats compute bounded sentiment, 100%-sum dominance & supply slices', () => {
  const btcMeta = TRACKED_GLOBAL_ASSETS.find((a) => a.symbol === 'BTC')!;
  const dom = buildAssetDominanceSlices(btcMeta, 1_100_000_000_000, 2_000_000_000_000);
  assert.equal(Number(dom.reduce((s, d) => s + d.percentage, 0).toFixed(2)), 100);

  const sup = buildAssetSupplySlices(btcMeta, 1_100_000_000_000);
  assert.equal(sup.length, 2);
  assert.equal(Number(sup.reduce((s, d) => s + d.percentage, 0).toFixed(2)), 100);

  const bullSent = computeAssetSentimentScore({
    change24hPct: 6.5,
    priceUsd: 150,
    high24hUsd: 152,
    low24hUsd: 138,
    globalFearGreed: 65,
  });
  assert.ok(bullSent.value >= 70);

  const solStats = buildFallbackAssetStats('SOL', 2_000_000_000_000);
  assert.equal(solStats.symbol, 'SOL');
  assert.equal(solStats.name, 'Solana');
  assert.ok(solStats.historyByTimeframe['7D'].length >= 20);
});
