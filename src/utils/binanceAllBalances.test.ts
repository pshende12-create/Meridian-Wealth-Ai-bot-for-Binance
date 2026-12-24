import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateBinanceAllBalances,
  resolveAssetUsdPrice,
  resolveBinancePricingSymbol,
} from './binanceAllBalances';

test('resolveBinancePricingSymbol & resolveAssetUsdPrice price stablecoins, LD* Earn tokens, direct pairs, and BTC bridge pairs', () => {
  const prices = {
    BTCUSDT: 70000,
    ETHUSDT: 2500,
    BNBUSDT: 600,
    SOLUSDT: 150,
    ALTCOINBTC: 0.0001,
    USDTINR: 84,
  };

  assert.equal(resolveBinancePricingSymbol('LDUSDT'), 'USDT');
  assert.equal(resolveBinancePricingSymbol('LDBNB'), 'BNB');
  assert.equal(resolveBinancePricingSymbol('WBETH'), 'ETH');

  assert.equal(resolveAssetUsdPrice('USDT', prices), 1);
  assert.equal(resolveAssetUsdPrice('LDUSDT', prices), 1);
  assert.equal(resolveAssetUsdPrice('FDUSD', prices), 1);
  assert.equal(resolveAssetUsdPrice('LDBNB', prices), 600);
  assert.equal(resolveAssetUsdPrice('WBETH', prices), 2500);
  assert.equal(resolveAssetUsdPrice('ALTCOIN', prices), 7);
  assert.ok(resolveAssetUsdPrice('INR', prices) > 0.011 && resolveAssetUsdPrice('INR', prices) < 0.013);
  assert.equal(resolveAssetUsdPrice('UNKNOWNXYZ', prices), 0);
});

test('aggregateBinanceAllBalances combines Spot, Futures, Funding, Simple Earn, and Margin wallets with accurate totals and allocations', () => {
  const summary = aggregateBinanceAllBalances({
    configured: true,
    connected: true,
    endpointHost: 'api.binance.com',
    priceMap: {
      BTCUSDT: 60000,
      BNBUSDT: 600,
      SOLUSDT: 150,
    },
    walletStatuses: {
      spot: { status: 'connected' },
      futures: { status: 'connected' },
      funding: { status: 'connected' },
      earn: { status: 'connected' },
      margin: { status: 'empty' },
    },
    rawAssets: [
      { wallet: 'spot', asset: 'USDT', free: 250, locked: 50 },
      { wallet: 'spot', asset: 'BNB', free: 0.5, locked: 0 }, // $300
      { wallet: 'futures', asset: 'USDT', free: 180, locked: 20, unrealizedPnlUsd: 15, subLabel: 'USDT-M Futures' }, // $215
      { wallet: 'funding', asset: 'USDT', free: 100, locked: 0, subLabel: 'Funding Wallet' }, // $100
      { wallet: 'earn', asset: 'SOL', free: 0, locked: 1, aprPct: 5.4, subLabel: 'Flexible Earn' }, // $150
      { wallet: 'spot', asset: 'ZERO', free: 0, locked: 0 }, // ignored
    ],
  });

  // Grand total: 300 (Spot USDT) + 300 (Spot BNB) + 215 (Futures USDT+PnL) + 100 (Funding) + 150 (Earn SOL) = $1065
  assert.equal(summary.grandTotalUsd, 1065);
  assert.equal(summary.totalUnrealizedPnlUsd, 15);
  assert.equal(summary.totalAssetRows, 5);
  assert.equal(summary.uniqueAssetsCount, 3); // USDT, BNB, SOL

  const spotBucket = summary.wallets.find((w) => w.wallet === 'spot');
  const futBucket = summary.wallets.find((w) => w.wallet === 'futures');
  const earnBucket = summary.wallets.find((w) => w.wallet === 'earn');
  const marginBucket = summary.wallets.find((w) => w.wallet === 'margin');

  assert.equal(spotBucket?.totalUsdValue, 600);
  assert.equal(futBucket?.totalUsdValue, 215);
  assert.equal(earnBucket?.totalUsdValue, 150);
  assert.equal(marginBucket?.status, 'empty');

  // Sorted descending by USD value
  assert.ok(summary.assets[0].usdValue >= summary.assets[1].usdValue);
  assert.ok(summary.assets[0].allocationPct > 25);
});

test('aggregateBinanceAllBalances deduplicates Spot LD* Simple Earn receipt tokens and keeps real LDO', () => {
  const summary = aggregateBinanceAllBalances({
    configured: true,
    connected: true,
    endpointHost: 'api.binance.com',
    priceMap: {
      BNBUSDT: 500,
      SOLUSDT: 100,
      LDOUSDT: 2,
    },
    walletStatuses: {
      spot: { status: 'connected' },
      earn: { status: 'connected' },
    },
    rawAssets: [
      { wallet: 'spot', asset: 'USDT', free: 100, locked: 0, subLabel: 'Spot' },
      { wallet: 'spot', asset: 'LDBNB', free: 0.1, locked: 0, subLabel: 'Spot' }, // mirror receipt -> must NOT double-count
      { wallet: 'spot', asset: 'LDSOL', free: 0.5, locked: 0, subLabel: 'Spot' }, // mirror receipt -> must NOT double-count
      { wallet: 'spot', asset: 'LDO', free: 10, locked: 0, subLabel: 'Spot' }, // real Lido DAO token -> $20
      { wallet: 'earn', asset: 'BNB', free: 0.1, locked: 0, aprPct: 0.5, subLabel: 'Flexible Earn' }, // $50
      { wallet: 'earn', asset: 'SOL', free: 0.5, locked: 0, aprPct: 1.6, subLabel: 'Flexible Earn' }, // $50
    ],
  });

  // Grand total must be $100 (USDT) + $20 (LDO) + $50 (Earn BNB) + $50 (Earn SOL) = $220 (NOT $320!)
  assert.equal(summary.grandTotalUsd, 220);
  assert.equal(summary.totalAssetRows, 4);
  assert.equal(summary.assets.some((a) => a.asset === 'LDBNB' || a.asset === 'LDSOL'), false);
  assert.equal(summary.assets.some((a) => a.asset === 'LDO' && a.wallet === 'spot'), true);
});

