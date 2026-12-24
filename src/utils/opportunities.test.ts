import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssetInvestmentRationale,
  buildPriceProjectionSeries,
  EMERGING_ASSET_CLASSES,
  evaluateGlobalVolatilityBreaches,
  scanStrongBuyOpportunities,
  scanVolatilityOpportunities,
} from './opportunities';
import type { GlobalMarketAsset } from '../types';

const SAMPLE_ASSETS: GlobalMarketAsset[] = [
  {
    symbol: 'TCS.NS',
    name: 'Tata Consultancy Services',
    assetClass: 'stocks',
    region: 'India',
    exchange: 'NSE India',
    currency: 'INR',
    price: 3920,
    change24h: -2.4,
    volumeLabel: '₹14.2B',
    marketCapLabel: '₹14.2T',
    volatility: 24,
    inceptionYear: 2004,
    sparkline: [4210, 4190, 4140, 4090, 4040, 4015, 3920],
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    assetClass: 'crypto',
    region: 'Global',
    exchange: 'Global Spot',
    currency: 'USD',
    price: 248.5,
    change24h: 4.35,
    volumeLabel: '$8.4B',
    marketCapLabel: '$118B',
    volatility: 82,
    inceptionYear: 2020,
    sparkline: [210, 218, 224, 222, 234, 238, 248.5],
  },
  {
    symbol: 'NIFTYBEES.NS',
    name: 'Nippon India Nifty 50 ETF',
    assetClass: 'etf',
    region: 'India',
    exchange: 'NSE India',
    currency: 'INR',
    price: 278.4,
    change24h: 0.4,
    volumeLabel: '₹3.1B',
    marketCapLabel: '₹365B',
    volatility: 15,
    inceptionYear: 2001,
    sparkline: [274, 275, 276, 275.5, 276.8, 277.3, 278.4],
  },
  {
    symbol: 'RELIANCE.NS',
    name: 'Reliance Industries',
    assetClass: 'stocks',
    region: 'India',
    exchange: 'NSE India',
    currency: 'INR',
    price: 3145,
    change24h: 1.65,
    volumeLabel: '₹28.4B',
    marketCapLabel: '₹21.2T',
    volatility: 22,
    inceptionYear: 1977,
    sparkline: [2980, 3005, 3035, 3060, 3090, 3110, 3145],
  },
];

test('scanVolatilityOpportunities catches down-moment dip buy zone for pulling-back Indian equity', () => {
  const results = scanVolatilityOpportunities(SAMPLE_ASSETS);
  const tcs = results.find((r) => r.symbol === 'TCS.NS')!;
  assert.equal(tcs.signalType, 'Dip Buy Zone');
  assert.ok(tcs.drawdownFromHighPct < -4);
  assert.equal(tcs.urgency, 'High');
  assert.ok(tcs.downMomentEntry < tcs.price);
  assert.ok(tcs.upMomentTarget > tcs.price);
  assert.match(tcs.riskWarning, /Warning/i);
});

test('scanVolatilityOpportunities catches up-moment profit-booking watch for surging crypto', () => {
  const results = scanVolatilityOpportunities(SAMPLE_ASSETS);
  const sol = results.find((r) => r.symbol === 'SOL')!;
  assert.equal(sol.signalType, 'Profit-Booking Watch');
  assert.ok(sol.rallyFromLowPct > 15);
  assert.equal(sol.suggestedAlert.condition, 'above');
});

test('EMERGING_ASSET_CLASSES covers at least 6 emerging categories with mandatory warnings', () => {
  assert.ok(EMERGING_ASSET_CLASSES.length >= 6);
  for (const item of EMERGING_ASSET_CLASSES) {
    assert.ok(item.title.length > 5);
    assert.ok(item.mandatoryWarning.length > 15);
  }
});

test('scanStrongBuyOpportunities ranks low-volatility high-relative-strength assets as Strong Buy above high-vol swings', () => {
  const ranked = scanStrongBuyOpportunities(SAMPLE_ASSETS);
  const reliance = ranked.find((r) => r.symbol === 'RELIANCE.NS')!;
  const tcs = ranked.find((r) => r.symbol === 'TCS.NS')!;

  assert.equal(reliance.rating, 'Strong Buy');
  assert.ok(reliance.relativeStrengthScore >= 65);
  assert.ok(reliance.volatilityStabilityScore >= 75);
  assert.ok(reliance.growthScore > tcs.growthScore);
  assert.equal(ranked[0].rating, 'Strong Buy');
});

test('evaluateGlobalVolatilityBreaches detects assets exceeding user-defined 24h volatility threshold', () => {
  const breachesAt2 = evaluateGlobalVolatilityBreaches(SAMPLE_ASSETS, 2.0);
  assert.equal(breachesAt2.length, 2);
  assert.equal(breachesAt2[0].symbol, 'SOL');
  assert.equal(breachesAt2[0].direction, 'surge');
  assert.equal(breachesAt2[0].severity, 'Critical');
  assert.equal(breachesAt2[1].symbol, 'TCS.NS');
  assert.equal(breachesAt2[1].direction, 'drop');

  const breachesAt5 = evaluateGlobalVolatilityBreaches(SAMPLE_ASSETS, 5.0);
  assert.equal(breachesAt5.length, 0);
});

test('buildPriceProjectionSeries anchors at live price and preserves bull >= base >= bear ordering', () => {
  const reliance = SAMPLE_ASSETS.find((a) => a.symbol === 'RELIANCE.NS')!;
  const proj12 = buildPriceProjectionSeries(reliance, 12);

  assert.equal(proj12[0].label, 'Now');
  assert.equal(proj12[0].base, reliance.price);
  assert.equal(proj12[proj12.length - 1].month, 12);

  for (const pt of proj12) {
    assert.ok(pt.bull >= pt.base, `Expected bull (${pt.bull}) >= base (${pt.base})`);
    assert.ok(pt.base >= pt.bear, `Expected base (${pt.base}) >= bear (${pt.bear})`);
    assert.ok(pt.bear > 0);
  }
});

test('buildAssetInvestmentRationale provides explicit technical, fundamental reasons and volatility disclaimer', () => {
  const reliance = SAMPLE_ASSETS.find((a) => a.symbol === 'RELIANCE.NS')!;
  const rationale = buildAssetInvestmentRationale(reliance, SAMPLE_ASSETS);

  assert.equal(rationale.rating, 'Strong Buy');
  assert.ok(rationale.technicalReasons.length >= 3);
  assert.ok(rationale.fundamentalReasons.length >= 3);
  assert.match(rationale.volatilityDisclaimer, /Market Volatility Disclaimer/i);
  assert.ok(rationale.projected12mBullPct >= rationale.projected12mBasePct);
});


