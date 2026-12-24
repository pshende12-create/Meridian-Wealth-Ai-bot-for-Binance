import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPairToUniverse,
  buildFallbackBinanceCatalog,
  classifyBinanceAssetCategory,
  DEFAULT_FUTURES_UNIVERSE_PAIRS,
  DEFAULT_SPOT_UNIVERSE_PAIRS,
  filterCatalogAssets,
  isDefaultUniverse,
  isValidBinanceUsdtPair,
  LEGACY_FUTURES_DEFAULT_PAIRS,
  MAX_ACTIVE_BOT_PAIRS,
  normalizeBinanceUsdtPair,
  PREVIOUS_FUTURES_40_DEFAULT_PAIRS,
  removePairFromUniverse,
  sanitizeCustomPairList,
  upgradeLegacyFuturesDefaultPairs,
} from './binanceAssetUniverse';

test('defaults provide expanded Spot (30) and High-Volatility Futures (60) liquid universes up to 72 max pairs', () => {
  assert.equal(DEFAULT_SPOT_UNIVERSE_PAIRS.length, 30);
  assert.equal(DEFAULT_FUTURES_UNIVERSE_PAIRS.length, 60);
  assert.equal(MAX_ACTIVE_BOT_PAIRS, 72);
  assert.equal(isDefaultUniverse(DEFAULT_SPOT_UNIVERSE_PAIRS, 'spot'), true);
  assert.equal(isDefaultUniverse(DEFAULT_FUTURES_UNIVERSE_PAIRS, 'futures'), true);
  assert.deepEqual(sanitizeCustomPairList(null, 'spot'), [...DEFAULT_SPOT_UNIVERSE_PAIRS]);
  assert.deepEqual(sanitizeCustomPairList([], 'futures'), [...DEFAULT_FUTURES_UNIVERSE_PAIRS]);

  // Unmodified legacy 6-pair or previous 40-pair (+ auto-picked rally) saved lists auto-upgrade to all 60 high-volatility Futures defaults
  assert.deepEqual(
    upgradeLegacyFuturesDefaultPairs([...LEGACY_FUTURES_DEFAULT_PAIRS]),
    [...DEFAULT_FUTURES_UNIVERSE_PAIRS]
  );
  const upgraded40 = upgradeLegacyFuturesDefaultPairs([
    ...PREVIOUS_FUTURES_40_DEFAULT_PAIRS,
    'EDENUSDT',
  ]);
  assert.equal(upgraded40.length, 61);
  assert.ok(upgraded40.includes('FARTCOINUSDT'));
  assert.ok(upgraded40.includes('EDENUSDT'));
  assert.ok(!upgraded40.includes('TONUSDT'));

  // Custom user selections are preserved untouched
  assert.deepEqual(upgradeLegacyFuturesDefaultPairs(['BTCUSDT', 'PAXGUSDT']), [
    'BTCUSDT',
    'PAXGUSDT',
  ]);
});

test('addPairToUniverse and removePairFromUniverse allow customizing any Binance USDT asset with min-1 and max-72 guards', () => {
  const added = addPairToUniverse(DEFAULT_FUTURES_UNIVERSE_PAIRS, 'EDENUSDT', 'futures');
  assert.equal(added.changed, true);
  assert.ok(added.pairs.includes('EDENUSDT'));
  assert.equal(isDefaultUniverse(added.pairs, 'futures'), false);

  // Removing a pair works cleanly
  const removed = removePairFromUniverse(added.pairs, 'DOGEUSDT', 'futures');
  assert.equal(removed.changed, true);
  assert.equal(removed.pairs.includes('DOGEUSDT'), false);

  // Cannot remove the last remaining asset
  const singleBlocked = removePairFromUniverse(['BTCUSDT'], 'BTCUSDT', 'futures');
  assert.equal(singleBlocked.changed, false);
  assert.deepEqual(singleBlocked.pairs, ['BTCUSDT']);

  // Enforces MAX_ACTIVE_BOT_PAIRS cap
  const fullList = Array.from({ length: MAX_ACTIVE_BOT_PAIRS }, (_, i) => `COIN${i}USDT`);
  const overCap = addPairToUniverse(fullList, 'AVAXUSDT', 'spot');
  assert.equal(overCap.changed, false);
  assert.equal(overCap.pairs.length, MAX_ACTIVE_BOT_PAIRS);
});

test('validation rejects malformed symbols and classifies Gold/RWA, AI/DeFi, and Meme assets accurately', () => {
  assert.equal(isValidBinanceUsdtPair('PAXGUSDT'), true);
  assert.equal(isValidBinanceUsdtPair('1000PEPEUSDT'), true);
  assert.equal(isValidBinanceUsdtPair('USDT'), false);
  assert.equal(isValidBinanceUsdtPair('BTC/EUR'), false);
  assert.equal(normalizeBinanceUsdtPair('paxg'), 'PAXGUSDT');

  assert.equal(classifyBinanceAssetCategory('PAXG', 'spot'), 'gold_rwa');
  assert.equal(classifyBinanceAssetCategory('TAO', 'spot'), 'ai_defi');
  assert.equal(classifyBinanceAssetCategory('1000PEPE', 'futures'), 'meme');
  assert.equal(classifyBinanceAssetCategory('BTC', 'futures'), 'core');
});

test('filterCatalogAssets supports Gold search alias and Safe Liquidity Shield toggle', () => {
  const catalog = [
    ...buildFallbackBinanceCatalog('spot'),
    {
      pair: 'THINCOINUSDT',
      baseAsset: 'THINCOIN',
      quoteAsset: 'USDT' as const,
      market: 'spot' as const,
      category: 'other' as const,
      lastPrice: 0.12,
      change24hPct: 14,
      quoteVolumeUsdt: 1_200_000,
      isDefault: false,
      isHighLiquidity: false,
    },
  ];

  const goldResults = filterCatalogAssets(catalog, { query: 'gold', safeLiquidityOnly: true });
  assert.ok(goldResults.some((a) => a.pair === 'PAXGUSDT'));

  const safeFiltered = filterCatalogAssets(catalog, { query: 'THINCOIN', safeLiquidityOnly: true });
  assert.equal(safeFiltered.length, 0);

  const unfiltered = filterCatalogAssets(catalog, { query: 'THINCOIN', safeLiquidityOnly: false });
  assert.equal(unfiltered.length, 1);
});

test('Futures enforces stricter $50M+ default and $100M+ ultra-safe liquidity shield than Spot $20M+', async () => {
  const mod = await import('./binanceAssetUniverse');
  assert.equal(mod.getSafeLiquidityThreshold('spot'), 20_000_000);
  assert.equal(mod.getSafeLiquidityThreshold('futures'), 50_000_000);

  const midVolSpot = {
    pair: 'MIDVOLUSDT',
    baseAsset: 'MIDVOL',
    quoteAsset: 'USDT' as const,
    market: 'spot' as const,
    category: 'other' as const,
    lastPrice: 1.5,
    change24hPct: 2.1,
    quoteVolumeUsdt: 35_000_000,
    isDefault: false,
    isHighLiquidity: true,
  };
  const midVolFutures = {
    ...midVolSpot,
    market: 'futures' as const,
    isHighLiquidity: false,
  };
  const highVolFutures = {
    ...midVolFutures,
    pair: 'HIGHVOLUSDT',
    baseAsset: 'HIGHVOL',
    quoteVolumeUsdt: 75_000_000,
    isHighLiquidity: true,
  };

  // $35M passes Spot ($20M+) but is blocked by Futures default ($50M+)
  assert.equal(filterCatalogAssets([midVolSpot], { safeLiquidityOnly: true }).length, 1);
  assert.equal(filterCatalogAssets([midVolFutures], { safeLiquidityOnly: true }).length, 0);

  // $75M passes Futures default ($50M+) but is blocked by Futures Ultra-Safe ($100M+)
  assert.equal(filterCatalogAssets([highVolFutures], { safeLiquidityOnly: true }).length, 1);
  assert.equal(
    filterCatalogAssets([highVolFutures], {
      safeLiquidityOnly: true,
      minLiquidityUsdt: mod.ULTRA_SAFE_FUTURES_LIQUIDITY_USDT,
    }).length,
    0
  );
});
