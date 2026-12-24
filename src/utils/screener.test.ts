import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  ALL_ASSET_CATEGORIES,
  buildScreenerDataset,
  computeEmaConvergence,
  computeVolumePriceCorrelation,
  evaluateAssetScreenerRow,
  evaluateGemBadges,
  summarizeByAssetCategory,
  summarizeGemBadges,
  summarizeMarketBreadth,
} from './screener';

test('evaluateAssetScreenerRow computes valid Buy/Sell signal, EMA convergence, volume-price correlation, and Bullish vs Bearish split summing to 100%', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const row = evaluateAssetScreenerRow(btc, 'INR');

  assert.equal(row.symbol, 'BTC');
  assert.equal(row.baseCurrency, 'INR');
  assert.ok(row.priceInBase > btc.price, 'INR price should be converted above USD price');
  assert.equal(row.bullishPct + row.bearishPct, 100);
  assert.ok(['STRONG BUY', 'BUY', 'HOLD', 'SELL', 'STRONG SELL'].includes(row.signal));
  assert.ok(['Bullish', 'Bearish', 'Neutral'].includes(row.bias));
  assert.equal(row.buyCriteria.length, 4);
  assert.equal(
    row.buyChecksPassed,
    row.buyCriteria.filter((c) => c.passed).length
  );
  assert.equal(row.isBuyReady, row.signal === 'STRONG BUY' || row.signal === 'BUY');
  assert.ok(row.howToIdentifySummary.length > 10);
  assert.ok(row.rsi14 >= 15 && row.rsi14 <= 85);
  assert.ok(Number.isFinite(row.emaConvergence.emaSpreadPct));
  assert.ok(
    row.emaConvergence.volumePriceCorr >= -1 && row.emaConvergence.volumePriceCorr <= 1
  );
  assert.ok(row.supportLevel < row.priceInBase);
  assert.ok(row.resistanceLevel > row.priceInBase);
  assert.ok(row.dataSourceUrl.startsWith('https://'));
  assert.equal(row.isGemAsset, row.gemBadges.length > 0);
});

test('computeEmaConvergence and computeVolumePriceCorrelation dynamically distinguish bullish rallies, flat squeezes, and bearish selloffs', () => {
  const rallyEma = computeEmaConvergence([100, 104, 109, 115, 122, 130], 132);
  assert.ok(rallyEma.emaSpreadPct > 1.5, `Expected bullish EMA spread, got ${rallyEma.emaSpreadPct}`);
  assert.equal(rallyEma.emaConvergenceLabel, 'Golden Convergence');

  const dropEma = computeEmaConvergence([130, 122, 114, 106, 98, 90], 88);
  assert.ok(dropEma.emaSpreadPct < -1.5, `Expected bearish EMA spread, got ${dropEma.emaSpreadPct}`);
  assert.equal(dropEma.emaConvergenceLabel, 'Bearish Divergence');

  const flatEma = computeEmaConvergence([100, 100.1, 99.9, 100.0, 100.1], 100.0);
  assert.equal(flatEma.emaConvergenceLabel, 'Tight Squeeze');

  const rallyVp = computeVolumePriceCorrelation([100, 102, 105, 109, 114, 120], 122, 3.2, '$4.2B', 32, 42);
  assert.ok(rallyVp.volumePriceCorr >= 0.35, `Expected positive Vol-Price corr on rally, got ${rallyVp.volumePriceCorr}`);

  const dropVp = computeVolumePriceCorrelation([120, 114, 107, 100, 93, 86], 84, -4.8, '$2.1B', 48, 42);
  assert.ok(dropVp.volumePriceCorr < rallyVp.volumePriceCorr, 'Selloff correlation should be lower than rally correlation');
});

test('evaluateAssetScreenerRow dynamically flips Gem badges from Undervalued to High Momentum as RSI, EMA convergence, and price action change', () => {
  const baseAsset = {
    symbol: 'DYNX',
    name: 'Dynamic Shift Tech',
    assetClass: 'stocks' as const,
    region: 'US' as const,
    exchange: 'NASDAQ',
    price: 42,
    currency: 'USD' as const,
    change24h: -6.8,
    marketCapLabel: '$4B',
    volumeLabel: '$320M',
    sparkline: [85, 76, 68, 59, 51, 45, 42],
    inceptionYear: 2018,
    volatility: 58,
  };
  const dipRow = evaluateAssetScreenerRow(baseAsset, 'USD');
  assert.equal(dipRow.bias, 'Bearish');
  assert.ok(dipRow.signal === 'SELL' || dipRow.signal === 'STRONG SELL');
  assert.equal(dipRow.isBuyReady, false);
  assert.equal(dipRow.actionVerdict, 'AVOID / SELL');
  assert.ok(dipRow.bearishPct > dipRow.bullishPct);
  assert.equal(dipRow.longTermDca.zone, 'Deep Dip DCA Zone');
  assert.equal(dipRow.longTermDca.isContrarianDipOpportunity, true);
  assert.ok(dipRow.longTermDca.drawdownFromPeakPct <= -45);
  assert.ok(dipRow.longTermDca.tranchePlan.includes('4–5'));
  assert.ok(
    dipRow.gemBadges.some((b) => b.id === 'undervalued'),
    'Deep contrarian dip should receive Undervalued gem badge'
  );
  assert.equal(
    dipRow.gemBadges.some((b) => b.id === 'momentum' || b.id === 'breakout'),
    false,
    'Bearish downtrend must not receive High Momentum or Breakout badges'
  );

  // Same asset after live trend reversal with bullish EMA convergence & strong volume-price correlation
  const rallyRow = evaluateAssetScreenerRow(
    {
      ...baseAsset,
      price: 118,
      change24h: 3.4,
      volatility: 26,
      sparkline: [88, 92, 97, 103, 109, 114, 118],
    },
    'USD'
  );
  assert.ok(rallyRow.emaConvergence.emaSpreadPct > 1.5);
  assert.ok(rallyRow.emaConvergence.volumePriceCorr >= 0.3);
  assert.ok(
    rallyRow.gemBadges.some((b) => b.id === 'momentum' && b.label === 'High Momentum'),
    'Reversing uptrend with strong EMA convergence and volume-price corr should earn High Momentum badge'
  );
  assert.ok(
    rallyRow.gemBadges.some((b) => b.id === 'high_growth'),
    'Strong trend expansion should earn High Growth badge'
  );
});

test('evaluateGemBadges accurately classifies Undervalued, High Growth, High Momentum, Breakout, and Neutral setups', () => {
  const highGrowthMomentum = evaluateGemBadges({
    signal: 'STRONG BUY',
    buyChecksPassed: 4,
    bullishPct: 82,
    convictionScore: 84,
    rsi14: 64.5,
    macdSignal: 'Bullish Crossover',
    trend50vs200: 'Golden Cross',
    emaSpreadPct: 2.4,
    emaConvergenceLabel: 'Golden Convergence',
    volumePriceCorr: 0.72,
    volumePriceLabel: 'Strong Accumulation',
    riskRewardRatio: 1.9,
    change24h: 2.6,
    sparkReturnPct: 14.5,
    drawdownFromPeakPct: 0,
    isContrarianDipOpportunity: false,
    valuationMetric: 'P/E 34.0x',
  });
  assert.deepEqual(
    highGrowthMomentum.map((b) => b.id),
    ['high_growth', 'momentum', 'breakout']
  );
  assert.equal(
    highGrowthMomentum.find((b) => b.id === 'momentum')?.label,
    'High Momentum'
  );

  // Weak volume-price correlation must suppress High Momentum & Breakout even if 24h gain is positive
  const weakVolumeNoMomentum = evaluateGemBadges({
    signal: 'STRONG BUY',
    buyChecksPassed: 4,
    bullishPct: 82,
    convictionScore: 84,
    rsi14: 64.5,
    macdSignal: 'Bullish Crossover',
    trend50vs200: 'Golden Cross',
    emaSpreadPct: 0.1,
    emaConvergenceLabel: 'Tight Squeeze',
    volumePriceCorr: -0.15,
    volumePriceLabel: 'Neutral Flow',
    riskRewardRatio: 1.9,
    change24h: 2.6,
    sparkReturnPct: 14.5,
    drawdownFromPeakPct: 0,
    isContrarianDipOpportunity: false,
    valuationMetric: 'P/E 34.0x',
  });
  assert.equal(weakVolumeNoMomentum.length, 0);

  const undervaluedOnly = evaluateGemBadges({
    signal: 'HOLD',
    buyChecksPassed: 2,
    bullishPct: 51,
    convictionScore: 48,
    rsi14: 38.2,
    macdSignal: 'Neutral',
    trend50vs200: 'Consolidation',
    emaSpreadPct: -1.4,
    emaConvergenceLabel: 'Bearish Divergence',
    volumePriceCorr: 0.12,
    volumePriceLabel: 'Neutral Flow',
    riskRewardRatio: 1.6,
    change24h: -0.4,
    sparkReturnPct: -9.0,
    drawdownFromPeakPct: -11.5,
    isContrarianDipOpportunity: true,
    valuationMetric: 'P/E 19.2x',
  });
  assert.deepEqual(
    undervaluedOnly.map((b) => b.id),
    ['undervalued']
  );

  const flatNeutral = evaluateGemBadges({
    signal: 'HOLD',
    buyChecksPassed: 1,
    bullishPct: 50,
    convictionScore: 42,
    rsi14: 55.0,
    macdSignal: 'Neutral',
    trend50vs200: 'Consolidation',
    emaSpreadPct: 0.05,
    emaConvergenceLabel: 'Tight Squeeze',
    volumePriceCorr: 0.05,
    volumePriceLabel: 'Neutral Flow',
    riskRewardRatio: 1.1,
    change24h: 0.2,
    sparkReturnPct: 1.0,
    drawdownFromPeakPct: -1.5,
    isContrarianDipOpportunity: false,
    valuationMetric: 'P/E 32.0x',
  });
  assert.equal(flatNeutral.length, 0);
});

test('buildScreenerDataset, summarizeMarketBreadth, and summarizeGemBadges cover every tracked asset consistently', () => {
  const rows = buildScreenerDataset(GLOBAL_MARKET_WATCHLIST, 'USD');
  assert.equal(rows.length, GLOBAL_MARKET_WATCHLIST.length);

  for (const r of rows) {
    assert.ok(Number.isFinite(r.emaConvergence.emaSpreadPct));
    assert.ok(Number.isFinite(r.emaConvergence.volumePriceCorr));
    assert.ok(
      r.emaConvergence.volumePriceCorr >= -1 && r.emaConvergence.volumePriceCorr <= 1
    );
  }

  const breadth = summarizeMarketBreadth(rows);
  assert.equal(breadth.total, rows.length);
  assert.equal(
    breadth.bullishCount + breadth.bearishCount + breadth.neutralCount,
    breadth.total
  );
  assert.equal(
    breadth.strongBuyCount + breadth.buyCount + breadth.holdCount + breadth.sellCount,
    breadth.total
  );

  const gems = summarizeGemBadges(rows);
  assert.ok(gems.totalGemAssets > 0, 'Screener dataset should identify high-potential Gem assets');
  assert.ok(gems.undervaluedCount > 0, 'Dataset should surface Undervalued gems');
  assert.ok(gems.highGrowthCount > 0, 'Dataset should surface High Growth gems');
  assert.ok(gems.momentumCount > 0, 'Dataset should surface High Momentum gems');
  assert.ok(gems.breakoutCount > 0, 'Dataset should surface Breakout gems');
  assert.equal(
    gems.totalGemAssets,
    rows.filter((r) => r.isGemAsset).length
  );
});

test('summarizeByAssetCategory populates all 6 asset categories (Stocks, Crypto, ETFs, Commodities, Bonds, REITs) with consistent counts', () => {
  const rows = buildScreenerDataset(GLOBAL_MARKET_WATCHLIST, 'USD');
  const summaries = summarizeByAssetCategory(rows);

  assert.equal(summaries.length, ALL_ASSET_CATEGORIES.length);
  assert.deepEqual(
    summaries.map((s) => s.category),
    ['stocks', 'crypto', 'etf', 'commodities', 'bonds', 'reit']
  );

  let totalAcrossCategories = 0;
  for (const cat of summaries) {
    assert.ok(
      cat.totalCount >= 3,
      `Expected at least 3 assets in category ${cat.category}, got ${cat.totalCount}`
    );
    assert.equal(
      cat.buyReadyCount + cat.holdCount + cat.avoidCount,
      cat.totalCount
    );
    assert.equal(cat.rows.length, cat.totalCount);
    if (cat.buyReadyCount > 0) {
      assert.ok(cat.topBuyPick !== null);
      assert.equal(cat.topBuyPick.isBuyReady, true);
    }
    totalAcrossCategories += cat.totalCount;
  }

  assert.equal(totalAcrossCategories, rows.length);
});
