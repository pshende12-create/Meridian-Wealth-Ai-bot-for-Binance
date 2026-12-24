import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  buildAssetSocialHopeMetrics,
  buildHistoricalComparisonDataset,
  pickDefaultComparisonPeers,
} from './historicalComparison';

test('pickDefaultComparisonPeers excludes primary asset and returns distinct peers', () => {
  const nvda = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'NVDA')!;
  const peers = pickDefaultComparisonPeers(nvda, GLOBAL_MARKET_WATCHLIST, 2);

  assert.equal(peers.length, 2);
  assert.ok(peers.every((p) => p.symbol !== 'NVDA'));
  assert.equal(new Set(peers.map((p) => p.symbol)).size, 2);
});

test('buildHistoricalComparisonDataset aligns timestamps and starts every asset at 0% / 100 indexed', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const nvda = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'NVDA')!;
  const gld = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'GLD')!;

  const dataset = buildHistoricalComparisonDataset(btc, [nvda, gld], '3Y', 'INR');
  assert.equal(dataset.series.length, 3);
  assert.equal(dataset.baseCurrency, 'INR');
  assert.equal(dataset.yearsSpan, 3);

  const expectedLen = dataset.series[0].points.length;
  assert.ok(expectedLen >= 25);

  for (const s of dataset.series) {
    assert.equal(s.points.length, expectedLen);
    assert.equal(s.points[0].normalizedPct, 0);
    assert.equal(s.points[0].indexedValue, 100);
    assert.ok(s.maxDrawdownPct <= 0);
    assert.ok(Number.isFinite(s.cagrPct));
    assert.ok(s.points[expectedLen - 1].priceInBase > 0);
    assert.ok(
      s.points.every((pt) => pt.socialHopeScore >= 0 && pt.socialHopeScore <= 100)
    );
  }

  // Every series shares aligned timestamps for D3 multi-line hover scrubbing
  for (let i = 0; i < expectedLen; i += 1) {
    const ts = dataset.series[0].points[i].timestamp;
    assert.equal(dataset.series[1].points[i].timestamp, ts);
    assert.equal(dataset.series[2].points[i].timestamp, ts);
  }
});

test('buildAssetSocialHopeMetrics computes bounded hope/fear split and 100% channel share across all asset classes', () => {
  const sampleSymbols = ['BTC', 'NVDA', 'VOO', 'GLD', 'SGOV', 'VNQ', 'RELIANCE.NS'];
  for (const sym of sampleSymbols) {
    const asset = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === sym)!;
    const social = buildAssetSocialHopeMetrics(asset);

    assert.ok(social.hopeIndex >= 0 && social.hopeIndex <= 100);
    assert.equal(social.hopeIndex + social.fearIndex, 100);
    assert.ok(social.hypeVelocity >= 0 && social.hypeVelocity <= 100);
    assert.equal(social.channels.length, 4);
    assert.equal(
      social.channels.reduce((sum, c) => sum + c.mentionSharePct, 0),
      100
    );
    assert.ok(social.trendingNarratives.length >= 2);
  }
});
