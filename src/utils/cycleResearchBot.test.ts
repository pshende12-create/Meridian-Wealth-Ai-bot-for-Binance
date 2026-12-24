import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  ALL_VOLATILE_CRYPTO_GEMS_NOV_2026,
  CYCLE_LANGUAGE_OPTIONS,
  NOV_2026_MACRO_SNAPSHOT,
  STABLECOIN_EXCLUDED_SYMBOLS,
  TOP_10_VOLATILE_CRYPTOS_NOV_2026,
  applyDailyLiveQuotes,
  buildCycleResearchUniverse,
  buildRollingMacroSnapshot,
  calculateEmaSeries,
  calculateWealthMultiplierProjection,
  calculateWeeklyRsiSeries,
  evaluateOnceInLifetimeOpportunity,
  getCycleLocalizedCopy,
  getLocalizedAssetVerdict,
  resolveDefaultCycleLanguage,
  runTwoYearCycleBacktest,
  toGlobalMarketAsset,
} from './cycleResearchBot';

test('Top 10 and Full All-Cap Crypto & Stock Universe strictly exclude stablecoins', () => {
  assert.equal(TOP_10_VOLATILE_CRYPTOS_NOV_2026.length, 10);
  assert.equal(ALL_VOLATILE_CRYPTO_GEMS_NOV_2026.length, 20);

  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);
  assert.equal(universe.length, 36);

  const symbols = universe.map((a) => a.symbol.toUpperCase());
  for (const stable of STABLECOIN_EXCLUDED_SYMBOLS) {
    assert.ok(!symbols.includes(stable), `Stablecoin ${stable} must be excluded`);
  }

  // Verify Small, Mid, and Large cap tiers are all represented in both Crypto and Stocks
  const cryptoTiers = new Set(universe.filter((a) => a.category === 'crypto').map((a) => a.capTier));
  const stockTiers = new Set(universe.filter((a) => a.category === 'stocks').map((a) => a.capTier));
  assert.deepEqual([...cryptoTiers].sort(), ['large', 'mid', 'small']);
  assert.deepEqual([...stockTiers].sort(), ['large', 'mid', 'small']);

  // Verify India NSE + US Small-Cap Gems exist
  for (const gem of ['PENDLE', 'AERO', 'VIRTUAL', 'SUI', 'TAO', 'CDSL.NS', 'KPITTECH.NS', 'KAYNES.NS', 'IONQ']) {
    assert.ok(symbols.includes(gem), `Expected gem ${gem} in universe`);
  }
});

test('evaluateOnceInLifetimeOpportunity flags genuine generational gems and excludes overbought tops', () => {
  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);

  const sol = universe.find((a) => a.symbol === 'SOL')!;
  const pendle = universe.find((a) => a.symbol === 'PENDLE')!;
  const cdsl = universe.find((a) => a.symbol === 'CDSL.NS')!;
  const zec = universe.find((a) => a.symbol === 'ZEC')!;

  assert.equal(sol.isOnceInLifetime, true);
  assert.ok(sol.onceInLifetimeScore >= 84);
  assert.equal(pendle.isOnceInLifetime, true);
  assert.equal(pendle.capTier, 'small');
  assert.ok(pendle.onceInLifetimeReasons.length >= 2);
  assert.equal(cdsl.isOnceInLifetime, true);
  assert.equal(cdsl.capTier, 'small');

  // ZEC has Weekly RSI 81 (SELL HIGH ZONE) -> must NEVER be flagged as Once-in-a-Lifetime BUY
  assert.equal(zec.isOnceInLifetime, false);
  assert.ok(zec.onceInLifetimeScore < 50);

  const customCheck = evaluateOnceInLifetimeOpportunity(pendle, NOV_2026_MACRO_SNAPSHOT);
  assert.equal(customCheck.tier, 'ONCE_IN_A_LIFETIME');
  assert.ok(customCheck.maxMultiple >= 5);
});

test('calculateWealthMultiplierProjection scales accurately across 3 tranches and targets', () => {
  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);
  const pendle = universe.find((a) => a.symbol === 'PENDLE')!;
  const proj = calculateWealthMultiplierProjection(pendle, 1000);

  assert.equal(proj.tranche1Amount, 400);
  assert.equal(proj.tranche2Amount, 350);
  assert.equal(proj.tranche3Amount, 250);
  assert.ok(proj.t1Value > 1000);
  assert.ok(proj.t2Value > proj.t1Value);
  assert.ok(proj.cyclePeakValue > proj.t2Value);
  assert.ok(proj.cyclePeakMultiple >= 6);
  assert.ok(proj.stopLossValue < 1000 && proj.stopLossValue > 400);
  assert.ok(proj.riskRewardRatio >= 4);

  const proj5x = calculateWealthMultiplierProjection(pendle, 5000);
  assert.equal(proj5x.tranche1Amount, 2000);
  assert.ok(Math.abs(proj5x.cyclePeakValue - proj.cyclePeakValue * 5) < 0.1);
});

test('All 7 app languages return complete, distinct localized copy and asset verdicts', () => {
  assert.equal(CYCLE_LANGUAGE_OPTIONS.length, 7);
  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);
  const pendle = universe.find((a) => a.symbol === 'PENDLE')!;
  const zec = universe.find((a) => a.symbol === 'ZEC')!;

  const seenHeadings = new Set<string>();
  for (const opt of CYCLE_LANGUAGE_OPTIONS) {
    const copy = getCycleLocalizedCopy(opt.code);
    assert.ok(copy.heading.length > 10, `Missing heading for ${opt.code}`);
    assert.ok(copy.onceInLifetimeTitle.length > 5, `Missing title for ${opt.code}`);
    assert.ok(copy.theory1Body.length > 20, `Missing theory1 for ${opt.code}`);
    seenHeadings.add(copy.heading);

    const gemVerdict = getLocalizedAssetVerdict(pendle, opt.code);
    const sellVerdict = getLocalizedAssetVerdict(zec, opt.code);
    assert.ok(gemVerdict.includes('PENDLE'));
    assert.ok(sellVerdict.includes('ZEC'));
  }

  assert.ok(seenHeadings.size >= 6, 'Languages must have distinct translations');
  assert.equal(resolveDefaultCycleLanguage('JP'), 'ja');
  assert.equal(resolveDefaultCycleLanguage('EU'), 'de');
  assert.equal(resolveDefaultCycleLanguage('US'), 'en');
  assert.equal(resolveDefaultCycleLanguage('IN'), 'hinglish');
});

test('applyDailyLiveQuotes updates valid prices safely and ignores invalid/extreme inputs', () => {
  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);
  const updated = applyDailyLiveQuotes(universe, {
    SOL: { symbol: 'SOL', price: 69.5, change24hPct: -2.4 },
    BTC: { symbol: 'BTC', price: -500 }, // invalid negative -> ignore
    ETH: { symbol: 'ETH', price: Number.NaN }, // invalid NaN -> ignore
    PENDLE: { symbol: 'PENDLE', price: 9999 }, // absurd outlier (>4x) -> ignore
  });

  const sol = updated.find((a) => a.symbol === 'SOL')!;
  const btc = updated.find((a) => a.symbol === 'BTC')!;
  const pendle = updated.find((a) => a.symbol === 'PENDLE')!;

  assert.equal(sol.currentPrice, 69.5);
  assert.equal(sol.liveQuoteSynced, true);
  assert.ok(sol.distanceFromEma200Pct < -40);
  assert.equal(btc.currentPrice, 60400);
  assert.equal(pendle.currentPrice, 2.65);
});

test('EMA and Wilder Weekly RSI stay finite and bounded within [0, 100]', () => {
  const prices = [100, 102, 105, 101, 98, 95, 92, 96, 104, 112, 118, 125, 130, 128, 120, 115, 110, 108, 116, 124];
  const ema = calculateEmaSeries(prices, 10);
  const rsi = calculateWeeklyRsiSeries(prices, 14);

  assert.equal(ema.length, prices.length);
  assert.equal(rsi.length, prices.length);
  for (let i = 0; i < prices.length; i++) {
    assert.ok(Number.isFinite(ema[i]) && ema[i] > 0);
    assert.ok(Number.isFinite(rsi[i]) && rsi[i] >= 0 && rsi[i] <= 100);
  }
});

test('runTwoYearCycleBacktest produces 104 weeks and valid swing cycles for Large, Mid, and Small gems', () => {
  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);
  for (const sym of ['BTC', 'SOL', 'HYPE', 'SUI', 'PENDLE', 'CDSL.NS', 'KPITTECH.NS']) {
    const asset = universe.find((a) => a.symbol === sym)!;
    const bt = runTwoYearCycleBacktest(asset);
    assert.equal(bt.points.length, 104);
    assert.equal(bt.points[bt.points.length - 1].price, asset.currentPrice);
    assert.ok(bt.buyLowSignalsCount >= 1);
    assert.ok(bt.trades.length >= 1);
    if (sym === 'HYPE') {
      assert.notEqual(bt.points[bt.points.length - 1].marker, 'SELL_HIGH');
    }
  }
});

test('toGlobalMarketAsset adapts all small/mid/large gems cleanly for AssetDetailsModal & Security Audit', () => {
  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);
  const pendle = universe.find((a) => a.symbol === 'PENDLE')!;
  const cdsl = universe.find((a) => a.symbol === 'CDSL.NS')!;

  const pendleAdapted = toGlobalMarketAsset(pendle, GLOBAL_MARKET_WATCHLIST);
  assert.equal(pendleAdapted.symbol, 'PENDLE');
  assert.equal(pendleAdapted.assetClass, 'crypto');
  assert.equal(pendleAdapted.sparkline.length, 7);

  const cdslAdapted = toGlobalMarketAsset(cdsl, GLOBAL_MARKET_WATCHLIST);
  assert.equal(cdslAdapted.symbol, 'CDSL.NS');
  assert.equal(cdslAdapted.currency, 'INR');
  assert.equal(cdslAdapted.region, 'India');
});

test('buildRollingMacroSnapshot computes dynamic 30D, 90D, and 1Y windows with zero hardcoded Nov 2026 text', () => {
  const universe = buildCycleResearchUniverse(GLOBAL_MARKET_WATCHLIST);
  const fixedNow = new Date('2026-12-07T12:00:00Z');
  const m30 = buildRollingMacroSnapshot('30d', universe, fixedNow);
  const m90 = buildRollingMacroSnapshot('90d', universe, fixedNow);
  const m1y = buildRollingMacroSnapshot('1y', universe, fixedNow);

  assert.equal(m30.timeframe, '30d');
  assert.equal(m90.timeframe, '90d');
  assert.equal(m1y.timeframe, '1y');
  assert.notEqual(m30.windowRangeLabel, m90.windowRangeLabel);
  assert.notEqual(m90.windowRangeLabel, m1y.windowRangeLabel);
  assert.ok(m1y.fearGreedIndex > m30.fearGreedIndex);

  for (const snap of [m30, m90, m1y]) {
    for (const opt of CYCLE_LANGUAGE_OPTIONS) {
      const copy = getCycleLocalizedCopy(opt.code, snap);
      assert.doesNotMatch(copy.macroLabel, /Nov 2026|November 2026|नवंबर 2026|नोव्हेंबर 2026|2026年11月/i);
      assert.doesNotMatch(copy.macroBrief, /Nov 2026|November 2026|नवंबर 2026|नोव्हेंबर 2026|2026年11月/i);
    }
  }
});

