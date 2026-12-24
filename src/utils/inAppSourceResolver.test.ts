import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  extractSourceHost,
  isIframeRestrictedHost,
  matchAssetFromSourceTarget,
  resolveInAppSourceMetadata,
} from './inAppSourceResolver';

test('detects major financial exchanges and aggregators that block third-party iframes', () => {
  const blockedUrls = [
    'https://www.coingecko.com/en/coins/bitcoin',
    'https://coingecko.com',
    'https://finance.yahoo.com/quote/AAPL',
    'https://www.nseindia.com/get-quotes/equity?symbol=RELIANCE',
    'https://www.binance.com/en/trade/BTC_USDT',
    'https://www.tradingview.com/symbols/NASDAQ-NVDA/',
    'https://fred.stlouisfed.org',
    'https://www.sec.gov/edgar/searchedgar/companysearch',
    'https://www.sebi.gov.in/',
    'https://www.reuters.com/markets/',
  ];

  for (const url of blockedUrls) {
    assert.equal(
      isIframeRestrictedHost(url),
      true,
      `Expected ${url} to be detected as iframe-restricted`
    );
  }
});

test('does not flag generic non-restricted documentation domains as iframe-blocked', () => {
  assert.equal(isIframeRestrictedHost('https://example.org/research'), false);
  assert.equal(isIframeRestrictedHost('app://data-sources'), false);
  assert.equal(extractSourceHost('https://www.coingecko.com/en/coins/bitcoin'), 'coingecko.com');
});

test('matches CoinGecko, Yahoo Finance, NSE India, and Binance URLs to live tracked assets', () => {
  const btc = matchAssetFromSourceTarget(
    'https://www.coingecko.com/en/coins/bitcoin',
    'BTC · CoinGecko Spot & Binance Markets',
    GLOBAL_MARKET_WATCHLIST
  );
  assert.equal(btc?.symbol, 'BTC');

  const ethBySlugOnly = matchAssetFromSourceTarget(
    'https://www.coingecko.com/en/coins/ethereum',
    undefined,
    GLOBAL_MARKET_WATCHLIST
  );
  assert.equal(ethBySlugOnly?.symbol, 'ETH');

  const nvda = matchAssetFromSourceTarget(
    'https://finance.yahoo.com/quote/NVDA',
    undefined,
    GLOBAL_MARKET_WATCHLIST
  );
  assert.equal(nvda?.symbol, 'NVDA');

  const reliance = matchAssetFromSourceTarget(
    'https://www.nseindia.com/get-quotes/equity?symbol=RELIANCE',
    undefined,
    GLOBAL_MARKET_WATCHLIST
  );
  assert.equal(reliance?.symbol, 'RELIANCE.NS');

  const binanceSol = matchAssetFromSourceTarget(
    'https://www.binance.com/en/trade/SOL_USDT',
    undefined,
    GLOBAL_MARKET_WATCHLIST
  );
  assert.equal(binanceSol?.symbol, 'SOL');
});

test('resolveInAppSourceMetadata provides clear restriction reason and live matched asset', () => {
  const resolved = resolveInAppSourceMetadata(
    'https://www.coingecko.com/en/coins/bitcoin',
    'BTC · CoinGecko Spot & Binance Markets',
    GLOBAL_MARKET_WATCHLIST
  );

  assert.equal(resolved.host, 'coingecko.com');
  assert.equal(resolved.providerLabel, 'CoinGecko');
  assert.equal(resolved.iframeRestricted, true);
  assert.equal(resolved.matchedAsset?.symbol, 'BTC');
  assert.ok(resolved.restrictionReason && resolved.restrictionReason.includes('X-Frame-Options'));
});
