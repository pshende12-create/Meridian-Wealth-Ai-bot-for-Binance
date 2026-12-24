import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUserFriendlyAiError,
  isBinanceTradeableAsset,
  resolveAssetTradingVenue,
  resolvePrivateOrSubsidiaryEntity,
} from './tradingVenue';

test('resolvePrivateOrSubsidiaryEntity identifies Reliance Jio as unlisted subsidiary of RELIANCE.NS', () => {
  const match = resolvePrivateOrSubsidiaryEntity('reliance jio');
  assert.ok(match, 'Reliance Jio should resolve as a private subsidiary');
  assert.equal(match.parentSymbol, 'RELIANCE.NS');
  assert.equal(match.region, 'India');
  assert.match(match.statusSummary, /NOT independently listed/i);
  assert.match(match.statusSummary, /Binance/i);
});

test('resolvePrivateOrSubsidiaryEntity does NOT falsely mark Jio Financial Services as unlisted', () => {
  assert.equal(resolvePrivateOrSubsidiaryEntity('jio financial'), null);
  assert.equal(resolvePrivateOrSubsidiaryEntity('JIOFIN.NS'), null);
});

test('isBinanceTradeableAsset allows listed crypto and rejects stocks, ETFs, and unlisted entities', () => {
  assert.equal(
    isBinanceTradeableAsset({
      symbol: 'BTC',
      assetClass: 'crypto',
      exchange: 'Global Spot',
    }),
    true
  );
  assert.equal(
    isBinanceTradeableAsset({
      symbol: 'ONDO',
      assetClass: 'crypto',
      exchange: 'Global Crypto / RWA',
    }),
    true
  );
  assert.equal(
    isBinanceTradeableAsset({
      symbol: 'RELIANCE.NS',
      assetClass: 'stocks',
      exchange: 'NSE India',
    }),
    false
  );
  assert.equal(
    isBinanceTradeableAsset({
      symbol: 'NVDA',
      assetClass: 'stocks',
      exchange: 'NASDAQ',
    }),
    false
  );
  assert.equal(
    isBinanceTradeableAsset({
      symbol: 'RELIANCE JIO',
      assetClass: 'stocks',
      exchange: 'Unlisted Subsidiary',
      listingStatus: 'private_subsidiary',
    }),
    false
  );
});

test('resolveAssetTradingVenue never routes Reliance Jio or NSE/US stocks to Binance', () => {
  const jioVenue = resolveAssetTradingVenue({
    symbol: 'RELIANCE JIO',
    name: 'Reliance Jio (Jio Platforms Ltd.)',
    assetClass: 'stocks',
    region: 'India',
    exchange: 'Unlisted Subsidiary',
    currency: 'INR',
    listingStatus: 'private_subsidiary',
    parentSymbol: 'RELIANCE.NS',
    parentName: 'Reliance Industries Ltd.',
  });
  assert.equal(jioVenue.availableOnBinance, false);
  assert.equal(jioVenue.venueType, 'private_unlisted');
  assert.ok(!jioVenue.ctaLabel.toLowerCase().includes('binance'));
  assert.ok(!(jioVenue.ctaUrl || '').includes('binance.com'));

  const nseVenue = resolveAssetTradingVenue({
    symbol: 'RELIANCE.NS',
    name: 'Reliance Industries Ltd.',
    assetClass: 'stocks',
    region: 'India',
    exchange: 'NSE India',
    currency: 'INR',
  });
  assert.equal(nseVenue.availableOnBinance, false);
  assert.equal(nseVenue.venueType, 'india_nse_bse');
  assert.match(nseVenue.brokerGuidance, /SEBI-registered/i);

  const usVenue = resolveAssetTradingVenue({
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    assetClass: 'stocks',
    region: 'US',
    exchange: 'NASDAQ',
    currency: 'USD',
  });
  assert.equal(usVenue.availableOnBinance, false);
  assert.equal(usVenue.venueType, 'us_global_equities');

  const btcVenue = resolveAssetTradingVenue({
    symbol: 'BTC',
    name: 'Bitcoin',
    assetClass: 'crypto',
    region: 'Global',
    exchange: 'Global Spot',
    currency: 'USD',
  });
  assert.equal(btcVenue.availableOnBinance, true);
  assert.equal(btcVenue.venueType, 'binance_crypto');
  assert.match(btcVenue.ctaUrl || '', /binance\.com/);
});

test('formatUserFriendlyAiError sanitizes raw Gemini 429 JSON quota dumps cleanly', () => {
  const raw429 =
    '{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://aistudio.google.com/docs/rate-limits.","status":"RESOURCE_EXHAUSTED"}}';
  const friendly = formatUserFriendlyAiError(raw429);
  assert.equal(friendly.code, 'QUOTA_LIMIT');
  assert.equal(friendly.canRetry, true);
  assert.ok(!friendly.message.includes('{'));
  assert.ok(!friendly.message.includes('RESOURCE_EXHAUSTED'));
  assert.ok(!friendly.message.includes('aistudio.google.com'));
});

test('resolveAssetTradingVenue tailors US stock broker guidance for Indian residents', () => {
  const usFromIndia = resolveAssetTradingVenue(
    {
      symbol: 'AAPL',
      name: 'Apple Inc.',
      assetClass: 'stocks',
      region: 'US',
      exchange: 'NASDAQ',
      currency: 'USD',
    },
    'IN'
  );
  assert.equal(usFromIndia.availableOnBinance, false);
  assert.match(usFromIndia.brokerGuidance, /LRS|INDmoney|Vested|IBKR/i);
});
