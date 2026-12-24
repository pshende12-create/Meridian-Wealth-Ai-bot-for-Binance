import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssetSentimentSeries,
  computePearsonCorrelation,
  summarizeSentimentCorrelation,
} from './sentiment';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';

test('computePearsonCorrelation returns +1 for perfect positive and -1 for perfect negative correlation', () => {
  assert.equal(computePearsonCorrelation([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]), 1);
  assert.equal(computePearsonCorrelation([1, 2, 3, 4, 5], [10, 8, 6, 4, 2]), -1);
  assert.equal(computePearsonCorrelation([5, 5, 5], [1, 2, 3]), 0);
});

test('buildAssetSentimentSeries anchors final price to live asset price and stays within bounds', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const series30 = buildAssetSentimentSeries(btc, '30D');
  const series1y = buildAssetSentimentSeries(btc, '1Y');

  assert.equal(series30.length, 30);
  assert.equal(series1y.length, 52);
  assert.equal(series30[series30.length - 1].price, btc.price);
  assert.equal(series1y[series1y.length - 1].price, btc.price);

  for (const pt of series30) {
    assert.ok(pt.sentimentScore >= -100 && pt.sentimentScore <= 100);
    assert.ok(pt.newsVolume >= 10 && pt.newsVolume <= 100);
    assert.ok(pt.price > 0);
  }
});

test('summarizeSentimentCorrelation detects positive news-price correlation and catalysts for NVDA', () => {
  const nvda = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'NVDA')!;
  const series = buildAssetSentimentSeries(nvda, '90D');
  const summary = summarizeSentimentCorrelation(series);

  assert.ok(summary.correlationR > 0.25, `Expected positive correlation, got ${summary.correlationR}`);
  assert.ok(summary.catalystCount >= 3);
  assert.ok(['Bullish', 'Constructive', 'Neutral', 'Cautious', 'Bearish'].includes(summary.sentimentLabel));
});

test('summarizeSentimentCorrelation flags Hype Ahead of Price divergence warning', () => {
  const synthetic = [
    { date: '2026-11-15', timestamp: 1, label: 'Nov 15', price: 100, sentimentScore: 45, newsVolume: 60 },
    { date: '2026-11-16', timestamp: 2, label: 'Nov 16', price: 100.2, sentimentScore: 55, newsVolume: 70 },
    { date: '2026-11-17', timestamp: 3, label: 'Nov 17', price: 99.8, sentimentScore: 60, newsVolume: 85 },
    { date: '2026-11-18', timestamp: 4, label: 'Nov 18', price: 99.1, sentimentScore: 68, newsVolume: 90 },
    { date: '2026-11-19', timestamp: 5, label: 'Nov 19', price: 98.5, sentimentScore: 72, newsVolume: 95 },
  ];
  const summary = summarizeSentimentCorrelation(synthetic);
  assert.equal(summary.divergenceStatus, 'Hype Ahead of Price');
  assert.match(summary.divergenceNote, /Warning/i);
});
