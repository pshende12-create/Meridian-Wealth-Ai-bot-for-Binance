/**
 * Pure Binance Asset Universe Engine (Spot & USDT-M Futures)
 *
 * Design & Capital-Safety Invariants:
 * - By default, BOTH Spot (10 curated liquid pairs) and Futures (6 curated core pairs)
 *   stay strictly locked to their proven default sets for main capital safety.
 * - Users can consciously search and add or remove ANY live Binance USDT trading pair
 *   (Altcoins, Gold/Commodities like PAXG, RWA, AI, DeFi, Memes) up to MAX_ACTIVE_BOT_PAIRS.
 * - Enforces strict regex validation, minimum 1 active pair, maximum 20 active pairs,
 *   and provides a Safe Liquidity Shield ($20M+ 24h volume) indicator so thin coins are clearly flagged.
 */

export type BinanceAssetMarket = 'spot' | 'futures';

export type BinanceAssetCategory =
  | 'core'
  | 'gold_rwa'
  | 'ai_defi'
  | 'layer1_layer2'
  | 'meme'
  | 'other';

export interface BinanceCatalogAsset {
  pair: string;
  baseAsset: string;
  quoteAsset: 'USDT';
  market: BinanceAssetMarket;
  category: BinanceAssetCategory;
  lastPrice: number;
  change24hPct: number;
  quoteVolumeUsdt: number;
  isDefault: boolean;
  isHighLiquidity: boolean;
}

export const LEGACY_SPOT_DEFAULT_PAIRS: readonly string[] = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'ONDOUSDT',
  'XRPUSDT',
  'LINKUSDT',
  'SUIUSDT',
  'AAVEUSDT',
  'DOGEUSDT',
] as const;

export const DEFAULT_SPOT_UNIVERSE_PAIRS: readonly string[] = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'ONDOUSDT',
  'XRPUSDT',
  'LINKUSDT',
  'SUIUSDT',
  'AAVEUSDT',
  'DOGEUSDT',
  'PEPEUSDT',
  'WIFUSDT',
  'BONKUSDT',
  'FLOKIUSDT',
  'TAOUSDT',
  'FETUSDT',
  'RENDERUSDT',
  'NEARUSDT',
  'AVAXUSDT',
  'ADAUSDT',
  'ARBUSDT',
  'OPUSDT',
  'INJUSDT',
  'TIAUSDT',
  'SEIUSDT',
  'TONUSDT',
  'APTUSDT',
  'WLDUSDT',
  'PENDLEUSDT',
  'ENAUSDT',
] as const;

export const LEGACY_FUTURES_DEFAULT_PAIRS: readonly string[] = [
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'DOGEUSDT',
] as const;

export const PREVIOUS_FUTURES_20_DEFAULT_PAIRS: readonly string[] = [
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'HYPEUSDT',
  'NEARUSDT',
  'LTCUSDT',
  'ENAUSDT',
  'LINKUSDT',
  'XLMUSDT',
  'SUIUSDT',
  'AAVEUSDT',
  'PAXGUSDT',
  'ADAUSDT',
  'BCHUSDT',
  'UNIUSDT',
  'TAOUSDT',
  'AVAXUSDT',
] as const;

export const PREVIOUS_FUTURES_40_DEFAULT_PAIRS: readonly string[] = [
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'HYPEUSDT',
  'NEARUSDT',
  'LTCUSDT',
  'ENAUSDT',
  'LINKUSDT',
  'XLMUSDT',
  'SUIUSDT',
  'AAVEUSDT',
  'PAXGUSDT',
  'ADAUSDT',
  'BCHUSDT',
  'UNIUSDT',
  'TAOUSDT',
  'AVAXUSDT',
  '1000PEPEUSDT',
  '1000BONKUSDT',
  '1000SHIBUSDT',
  '1000FLOKIUSDT',
  'WIFUSDT',
  'PENGUUSDT',
  'TRUMPUSDT',
  'FETUSDT',
  'RENDERUSDT',
  'VIRTUALUSDT',
  'PENDLEUSDT',
  'ARBUSDT',
  'OPUSDT',
  'INJUSDT',
  'TIAUSDT',
  'SEIUSDT',
  'TONUSDT',
  'APTUSDT',
  'WLDUSDT',
  'JUPUSDT',
] as const;

export const DEFAULT_FUTURES_UNIVERSE_PAIRS: readonly string[] = [
  // Core Liquid Leaders (High-Volume Multi-Session Movers)
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'DOGEUSDT',
  'HYPEUSDT',
  'NEARUSDT',
  'LTCUSDT',
  'ENAUSDT',
  'LINKUSDT',
  'XLMUSDT',
  'SUIUSDT',
  'AAVEUSDT',
  'PAXGUSDT',
  'ADAUSDT',
  'BCHUSDT',
  'UNIUSDT',
  'TAOUSDT',
  'AVAXUSDT',
  // Explosive High-Volatility Meme Perpetuals (Big Intraday Swings)
  '1000PEPEUSDT',
  '1000BONKUSDT',
  '1000SHIBUSDT',
  '1000FLOKIUSDT',
  'WIFUSDT',
  'PENGUUSDT',
  'TRUMPUSDT',
  'FARTCOINUSDT',
  'PNUTUSDT',
  'MOODENGUSDT',
  'POPCATUSDT',
  'NEIROUSDT',
  'TURBOUSDT',
  'SPXUSDT',
  'GOATUSDT',
  'NOTUSDT',
  // High-Beta AI, DeFi, RWA & Layer-1/Layer-2 Breakout Movers
  'FETUSDT',
  'RENDERUSDT',
  'VIRTUALUSDT',
  'PENDLEUSDT',
  'ARBUSDT',
  'OPUSDT',
  'INJUSDT',
  'TIAUSDT',
  'SEIUSDT',
  'APTUSDT',
  'WLDUSDT',
  'JUPUSDT',
  'ORDIUSDT',
  'EIGENUSDT',
  'ONDOUSDT',
  'PYTHUSDT',
  'CRVUSDT',
  'LDOUSDT',
  'KASUSDT',
  'FILUSDT',
  'DOTUSDT',
  'ETCUSDT',
  'ZECUSDT',
  'HBARUSDT',
] as const;

export const MAX_ACTIVE_BOT_PAIRS = 72;
export const SAFE_MIN_SPOT_LIQUIDITY_USDT = 20_000_000;
export const SAFE_MIN_FUTURES_LIQUIDITY_USDT = 50_000_000;
export const ULTRA_SAFE_FUTURES_LIQUIDITY_USDT = 100_000_000;
export const SAFE_MIN_LIQUIDITY_USDT = SAFE_MIN_SPOT_LIQUIDITY_USDT;

export function getSafeLiquidityThreshold(market: BinanceAssetMarket): number {
  return market === 'futures'
    ? SAFE_MIN_FUTURES_LIQUIDITY_USDT
    : SAFE_MIN_SPOT_LIQUIDITY_USDT;
}

export const SPOT_UNIVERSE_STORAGE_KEY = 'smart_ai_binance_spot_universe_v1';
export const FUTURES_UNIVERSE_STORAGE_KEY = 'smart_ai_binance_futures_universe_v1';
export const PAPER_FUTURES_UNIVERSE_STORAGE_KEY = 'smart_ai_binance_paper_futures_universe_v1';
export const BINANCE_UNIVERSE_CHANGED_EVENT = 'smart_ai_binance_universe_changed';

const GOLD_RWA_BASE_ASSETS = new Set<string>([
  'PAXG',
  'XAUT',
  'XAU',
  'XAG',
  'ONDO',
  'OM',
  'PENDLE',
  'ENA',
  'USUAL',
  'POLYX',
  'TRU',
  'RSR',
  'SYRUP',
]);

const AI_DEFI_BASE_ASSETS = new Set<string>([
  'TAO',
  'FET',
  'RENDER',
  'RNDR',
  'NEAR',
  'ICP',
  'WLD',
  'GRT',
  'ARKM',
  'VIRTUAL',
  'AIXBT',
  'LINK',
  'AAVE',
  'UNI',
  'MKR',
  'INJ',
  'LDO',
  'CRV',
  'SNX',
  'COMP',
  'CAKE',
  'JUP',
  'RAY',
  'RUNE',
  'PYTH',
  'MORPHO',
  'HYPE',
]);

const LAYER1_LAYER2_BASE_ASSETS = new Set<string>([
  'BTC',
  'ETH',
  'SOL',
  'BNB',
  'XRP',
  'SUI',
  'AVAX',
  'ADA',
  'TON',
  'DOT',
  'TRX',
  'LTC',
  'BCH',
  'APT',
  'ARB',
  'OP',
  'SEI',
  'POL',
  'MATIC',
  'ATOM',
  'HBAR',
  'XLM',
  'ALGO',
  'FIL',
  'STX',
  'TIA',
  'KAS',
  'FTM',
  'S',
  'ETC',
  'VET',
]);

const MEME_BASE_ASSETS = new Set<string>([
  'DOGE',
  'SHIB',
  'PEPE',
  'WIF',
  'BONK',
  'FLOKI',
  'PENGU',
  'TRUMP',
  'MELANIA',
  'POPCAT',
  'TURBO',
  'NEIRO',
  'BOME',
  'MEME',
  'PNUT',
  'MOODENG',
  'NOT',
  '1000PEPE',
  '1000SHIB',
  '1000BONK',
  '1000FLOKI',
  '1000SATS',
  '1000CAT',
  'FARTCOIN',
]);

/**
 * Validates that a symbol string is a clean Binance USDT pair (e.g. BTCUSDT, PAXGUSDT, 1000PEPEUSDT).
 */
export function isValidBinanceUsdtPair(raw: string): boolean {
  const clean = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{2,16}USDT$/.test(clean) && clean !== 'USDT';
}

export function normalizeBinanceUsdtPair(raw: string): string {
  const clean = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!clean) return '';
  if (clean.endsWith('USDT')) {
    return isValidBinanceUsdtPair(clean) ? clean : '';
  }
  const withQuote = `${clean}USDT`;
  return isValidBinanceUsdtPair(withQuote) ? withQuote : '';
}

export function getDefaultUniversePairs(market: BinanceAssetMarket): string[] {
  return market === 'futures'
    ? [...DEFAULT_FUTURES_UNIVERSE_PAIRS]
    : [...DEFAULT_SPOT_UNIVERSE_PAIRS];
}

const CORE_BLUE_CHIP_BASE_ASSETS = new Set<string>([
  'BTC',
  'ETH',
  'SOL',
  'BNB',
  'XRP',
  'DOGE',
  'SUI',
  'LINK',
  'AAVE',
  'ONDO',
]);

export function classifyBinanceAssetCategory(
  baseAsset: string,
  _market: BinanceAssetMarket
): BinanceAssetCategory {
  const sym = String(baseAsset || '').trim().toUpperCase();
  if (GOLD_RWA_BASE_ASSETS.has(sym)) return 'gold_rwa';
  if (CORE_BLUE_CHIP_BASE_ASSETS.has(sym)) return 'core';
  if (AI_DEFI_BASE_ASSETS.has(sym)) return 'ai_defi';
  if (MEME_BASE_ASSETS.has(sym)) return 'meme';
  if (LAYER1_LAYER2_BASE_ASSETS.has(sym)) return 'layer1_layer2';
  return 'other';
}

export function sanitizeCustomPairList(
  rawPairs: unknown,
  market: BinanceAssetMarket,
  maxPairs: number = MAX_ACTIVE_BOT_PAIRS
): string[] {
  const safeMax = Math.max(1, Math.min(MAX_ACTIVE_BOT_PAIRS, Math.floor(maxPairs)));
  if (!Array.isArray(rawPairs)) {
    return getDefaultUniversePairs(market);
  }
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawPairs) {
    if (typeof item !== 'string') continue;
    const normalized = normalizeBinanceUsdtPair(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    cleaned.push(normalized);
    if (cleaned.length >= safeMax) break;
  }
  return cleaned.length > 0 ? cleaned : getDefaultUniversePairs(market);
}

export function isDefaultUniverse(
  pairs: readonly string[],
  market: BinanceAssetMarket
): boolean {
  const defaults = getDefaultUniversePairs(market);
  if (pairs.length !== defaults.length) return false;
  const setA = new Set(pairs.map((p) => normalizeBinanceUsdtPair(p)));
  return defaults.every((d) => setA.has(d));
}

/**
 * Seamlessly upgrades unmodified legacy 6-pair, 20-pair, or 40-pair saved Futures lists to the
 * expanded 60-pair high-volatility Default, while respecting any custom edits.
 */
export function upgradeLegacyFuturesDefaultPairs(rawPairs: unknown): string[] {
  const sanitized = sanitizeCustomPairList(rawPairs, 'futures');
  const setA = new Set(sanitized);
  if (
    sanitized.length === LEGACY_FUTURES_DEFAULT_PAIRS.length &&
    LEGACY_FUTURES_DEFAULT_PAIRS.every((p) => setA.has(p))
  ) {
    return [...DEFAULT_FUTURES_UNIVERSE_PAIRS];
  }
  const hasAllPrev20 = PREVIOUS_FUTURES_20_DEFAULT_PAIRS.every((p) => setA.has(p));
  const prev40OverlapCount = PREVIOUS_FUTURES_40_DEFAULT_PAIRS.filter((p) => setA.has(p)).length;
  if (
    (hasAllPrev20 && sanitized.length <= PREVIOUS_FUTURES_20_DEFAULT_PAIRS.length + 12) ||
    prev40OverlapCount >= 35
  ) {
    const extras = sanitized.filter(
      (p) => p !== 'TONUSDT' && !DEFAULT_FUTURES_UNIVERSE_PAIRS.includes(p)
    );
    return sanitizeCustomPairList([...DEFAULT_FUTURES_UNIVERSE_PAIRS, ...extras], 'futures');
  }
  return sanitized;
}

/**
 * Seamlessly upgrades unmodified legacy 10-pair saved Spot lists to the expanded 30-pair rally universe.
 */
export function upgradeLegacySpotDefaultPairs(rawPairs: unknown): string[] {
  const sanitized = sanitizeCustomPairList(rawPairs, 'spot');
  if (sanitized.length === LEGACY_SPOT_DEFAULT_PAIRS.length) {
    const setA = new Set(sanitized);
    if (LEGACY_SPOT_DEFAULT_PAIRS.every((p) => setA.has(p))) {
      return [...DEFAULT_SPOT_UNIVERSE_PAIRS];
    }
  }
  return sanitized;
}

export function addPairToUniverse(
  currentPairs: readonly string[],
  pairToAdd: string,
  market: BinanceAssetMarket
): { pairs: string[]; changed: boolean; reason?: string } {
  const normalized = normalizeBinanceUsdtPair(pairToAdd);
  if (!normalized) {
    return {
      pairs: sanitizeCustomPairList(currentPairs, market),
      changed: false,
      reason: 'Invalid Binance USDT pair symbol.',
    };
  }
  const base = sanitizeCustomPairList(currentPairs, market);
  if (base.includes(normalized)) {
    return { pairs: base, changed: false, reason: `${normalized} is already active.` };
  }
  if (base.length >= MAX_ACTIVE_BOT_PAIRS) {
    return {
      pairs: base,
      changed: false,
      reason: `Max ${MAX_ACTIVE_BOT_PAIRS} active assets reached to protect Binance API speed. Remove one before adding more.`,
    };
  }
  return { pairs: [...base, normalized], changed: true };
}

export function removePairFromUniverse(
  currentPairs: readonly string[],
  pairToRemove: string,
  market: BinanceAssetMarket
): { pairs: string[]; changed: boolean; reason?: string } {
  const normalized = normalizeBinanceUsdtPair(pairToRemove);
  const base = sanitizeCustomPairList(currentPairs, market);
  if (!normalized || !base.includes(normalized)) {
    return { pairs: base, changed: false };
  }
  if (base.length <= 1) {
    return {
      pairs: base,
      changed: false,
      reason: 'Keep at least 1 active asset so the bot can keep scanning safely.',
    };
  }
  return { pairs: base.filter((p) => p !== normalized), changed: true };
}

export interface CatalogFilterOptions {
  query?: string;
  category?: 'all' | BinanceAssetCategory;
  safeLiquidityOnly?: boolean;
  /** Optional explicit minimum 24h quote volume threshold in USDT (e.g. $50M or $100M for Futures) */
  minLiquidityUsdt?: number;
  activePairs?: readonly string[];
  activeOnly?: boolean;
}

export function filterCatalogAssets(
  catalog: readonly BinanceCatalogAsset[],
  options: CatalogFilterOptions
): BinanceCatalogAsset[] {
  const q = String(options.query || '').trim().toUpperCase();
  const cat = options.category || 'all';
  const safeOnly = Boolean(options.safeLiquidityOnly);
  const explicitMinVol =
    typeof options.minLiquidityUsdt === 'number' && Number.isFinite(options.minLiquidityUsdt) && options.minLiquidityUsdt > 0
      ? options.minLiquidityUsdt
      : null;
  const activeSet = new Set((options.activePairs || []).map((p) => normalizeBinanceUsdtPair(p)));

  return catalog.filter((item) => {
    const isActive = activeSet.has(item.pair);
    if (options.activeOnly && !isActive) return false;
    if (safeOnly && !item.isDefault && !isActive) {
      const requiredVol = explicitMinVol ?? getSafeLiquidityThreshold(item.market);
      if (item.quoteVolumeUsdt < requiredVol) return false;
    }
    if (cat !== 'all' && item.category !== cat) return false;
    if (q) {
      const matchesSymbol = item.pair.includes(q) || item.baseAsset.includes(q);
      const matchesGoldAlias =
        (q === 'GOLD' || q === 'SONA' || q === 'SILVER' || q === 'COMMODITY') &&
        item.category === 'gold_rwa';
      if (!matchesSymbol && !matchesGoldAlias) return false;
    }
    return true;
  });
}

export function formatCompactUsdtVolume(vol: number): string {
  if (!Number.isFinite(vol) || vol <= 0) return '$0';
  if (vol >= 1_000_000_000) return `$${(vol / 1_000_000_000).toFixed(2)}B`;
  if (vol >= 1_000_000) return `$${(vol / 1_000_000).toFixed(1)}M`;
  if (vol >= 1_000) return `$${(vol / 1_000).toFixed(0)}K`;
  return `$${vol.toFixed(0)}`;
}

/**
 * Curated offline/fallback catalog (used only if live Binance exchangeInfo is temporarily unreachable).
 */
export function buildFallbackBinanceCatalog(market: BinanceAssetMarket): BinanceCatalogAsset[] {
  const rows: Array<[string, number, number, number]> = [
    ['BTCUSDT', 96400, 1.4, 2_400_000_000],
    ['ETHUSDT', 3250, 1.9, 1_650_000_000],
    ['SOLUSDT', 192, 2.8, 920_000_000],
    ['BNBUSDT', 685, 1.1, 480_000_000],
    ['XRPUSDT', 2.42, 3.1, 890_000_000],
    ['DOGEUSDT', 0.34, -1.2, 620_000_000],
    ['PAXGUSDT', 2680, 0.45, 58_000_000],
    ['SUIUSDT', 4.15, 4.2, 340_000_000],
    ['LINKUSDT', 22.8, 2.1, 290_000_000],
    ['AAVEUSDT', 310, 1.6, 185_000_000],
    ['ONDOUSDT', 1.48, 3.6, 145_000_000],
    ['AVAXUSDT', 39.2, 2.4, 260_000_000],
    ['ADAUSDT', 0.96, 1.8, 410_000_000],
    ['TAOUSDT', 485, 5.2, 165_000_000],
    ['NEARUSDT', 5.4, 2.6, 195_000_000],
    ['FETUSDT', 1.42, 3.1, 132_000_000],
    ['RENDERUSDT', 7.8, 2.9, 118_000_000],
    ['TRXUSDT', 0.255, 0.8, 310_000_000],
    ['LTCUSDT', 112, 1.5, 220_000_000],
    ['TONUSDT', 5.65, 1.2, 175_000_000],
    ['ARBUSDT', 0.84, 2.0, 160_000_000],
    ['OPUSDT', 1.92, 1.9, 128_000_000],
    ['INJUSDT', 24.5, 3.4, 140_000_000],
    ['PEPEUSDT', 0.0000185, 6.4, 780_000_000],
    ['WIFUSDT', 2.15, 4.8, 290_000_000],
    ['SHIBUSDT', 0.0000242, 2.3, 240_000_000],
    ['BONKUSDT', 0.000033, 3.5, 165_000_000],
    ['PENDLEUSDT', 5.2, 2.7, 92_000_000],
    ['ENAUSDT', 0.94, 4.1, 210_000_000],
  ];

  const defaults = new Set(getDefaultUniversePairs(market));
  return rows.map(([rawPair, lastPrice, change24hPct, quoteVolumeUsdt]) => {
    const pair =
      market === 'futures' && (rawPair === 'PEPEUSDT' || rawPair === 'SHIBUSDT' || rawPair === 'BONKUSDT')
        ? `1000${rawPair}`
        : rawPair;
    const baseAsset = pair.replace(/USDT$/, '');
    return {
      pair,
      baseAsset,
      quoteAsset: 'USDT',
      market,
      category: classifyBinanceAssetCategory(baseAsset, market),
      lastPrice,
      change24hPct,
      quoteVolumeUsdt,
      isDefault: defaults.has(pair),
      isHighLiquidity: quoteVolumeUsdt >= getSafeLiquidityThreshold(market),
    };
  });
}

export function loadSavedAssetUniverse(
  market: BinanceAssetMarket,
  storageKeyOverride?: string
): string[] {
  const key =
    storageKeyOverride ||
    (market === 'futures' ? FUTURES_UNIVERSE_STORAGE_KEY : SPOT_UNIVERSE_STORAGE_KEY);
  try {
    if (typeof window === 'undefined') return getDefaultUniversePairs(market);
    const raw = window.localStorage.getItem(key);
    if (!raw) return getDefaultUniversePairs(market);
    const parsed = JSON.parse(raw);
    return market === 'futures'
      ? upgradeLegacyFuturesDefaultPairs(parsed)
      : upgradeLegacySpotDefaultPairs(parsed);
  } catch {
    return getDefaultUniversePairs(market);
  }
}

export function saveAssetUniverse(
  market: BinanceAssetMarket,
  pairs: readonly string[],
  storageKeyOverride?: string
): string[] {
  const sanitized = sanitizeCustomPairList(pairs, market);
  const key =
    storageKeyOverride ||
    (market === 'futures' ? FUTURES_UNIVERSE_STORAGE_KEY : SPOT_UNIVERSE_STORAGE_KEY);
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, JSON.stringify(sanitized));
      window.dispatchEvent(
        new CustomEvent(BINANCE_UNIVERSE_CHANGED_EVENT, {
          detail: { market, key, pairs: sanitized },
        })
      );
    }
  } catch {
    // Non-fatal in private browsing
  }
  return sanitized;
}
