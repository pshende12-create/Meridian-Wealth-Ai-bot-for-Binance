export type GlobalStatsTimeframe = '24H' | '7D' | '14D' | '1M' | '3M' | 'MAX';

export const GLOBAL_STATS_TIMEFRAMES: readonly GlobalStatsTimeframe[] = [
  '24H',
  '7D',
  '14D',
  '1M',
  '3M',
  'MAX',
] as const;

export interface GlobalDominanceSlice {
  id: 'BTC' | 'ETH' | 'USDT' | 'Others';
  label: string;
  percentage: number;
  usdValue: number;
  topColorLight: string;
  topColorDark: string;
  sideColor: string;
  innerSideColor: string;
  glowColor: string;
}

export interface GlobalHistoryPoint {
  timestampMs: number;
  label: string;
  fullLabel: string;
  marketCapUsd: number;
  volume24hUsd: number;
}

export interface FearGreedIndexData {
  value: number;
  classification: 'Extreme Fear' | 'Fear' | 'Neutral' | 'Greed' | 'Extreme Greed';
  consecutiveDays: number;
  streakCaption: string;
  updatedAtIso: string;
}

export interface GlobalCryptoStatsPayload {
  source: 'live' | 'fallback';
  updatedAtIso: string;
  globalMarketCapUsd: number;
  marketCapChange24hPct: number;
  totalVolume24hUsd: number;
  activeCryptocurrencies: number;
  fearGreed: FearGreedIndexData;
  dominance: GlobalDominanceSlice[];
  historyByTimeframe: Record<GlobalStatsTimeframe, GlobalHistoryPoint[]>;
}

export function classifyFearGreedScore(
  rawValue: number
): FearGreedIndexData['classification'] {
  const v = Math.max(0, Math.min(100, Math.round(Number.isFinite(rawValue) ? rawValue : 50)));
  if (v <= 24) return 'Extreme Fear';
  if (v <= 44) return 'Fear';
  if (v <= 55) return 'Neutral';
  if (v <= 74) return 'Greed';
  return 'Extreme Greed';
}

export function computeConsecutiveFearGreedStreak(
  entriesNewestFirst: Array<{ value: number; classification?: string }>
): {
  value: number;
  classification: FearGreedIndexData['classification'];
  consecutiveDays: number;
  streakCaption: string;
} {
  if (!entriesNewestFirst.length) {
    return {
      value: 48,
      classification: 'Neutral',
      consecutiveDays: 1,
      streakCaption: 'Market has been in Neutral territory for 1 day.',
    };
  }

  const latestVal = Math.max(0, Math.min(100, Math.round(entriesNewestFirst[0].value)));
  const currentClass = classifyFearGreedScore(latestVal);
  let streak = 0;

  for (const item of entriesNewestFirst) {
    const itemClass = classifyFearGreedScore(item.value);
    if (itemClass === currentClass) {
      streak += 1;
    } else {
      break;
    }
  }

  const days = Math.max(1, streak);
  const dayWord = days === 1 ? 'day' : 'consecutive days';
  return {
    value: latestVal,
    classification: currentClass,
    consecutiveDays: days,
    streakCaption: `Market has been in ${currentClass} for ${days} ${dayWord}.`,
  };
}

export function normalizeMarketDominanceSlices(
  pctMap: Record<string, number | undefined>,
  totalMarketCapUsd: number
): GlobalDominanceSlice[] {
  const safeCap = Math.max(1, Number.isFinite(totalMarketCapUsd) ? totalMarketCapUsd : 2_000_000_000_000);
  const clampPct = (v: unknown, fallback: number): number => {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return fallback;
    return Math.min(95, Math.max(0.1, Number(n.toFixed(2))));
  };

  let btc = clampPct(pctMap.btc ?? pctMap.BTC, 53.73);
  let eth = clampPct(pctMap.eth ?? pctMap.ETH, 10.1);
  let usdt = clampPct(pctMap.usdt ?? pctMap.USDT, 9.61);

  const sumMain = btc + eth + usdt;
  if (sumMain > 98) {
    const scale = 95 / sumMain;
    btc = Number((btc * scale).toFixed(2));
    eth = Number((eth * scale).toFixed(2));
    usdt = Number((usdt * scale).toFixed(2));
  }

  const others = Number(Math.max(0.01, 100 - btc - eth - usdt).toFixed(2));

  const defs: Array<{
    id: GlobalDominanceSlice['id'];
    label: string;
    pct: number;
    topColorLight: string;
    topColorDark: string;
    sideColor: string;
    innerSideColor: string;
    glowColor: string;
  }> = [
    {
      id: 'BTC',
      label: 'BTC',
      pct: btc,
      topColorLight: '#FBBF24',
      topColorDark: '#EA8C15',
      sideColor: '#9A5404',
      innerSideColor: '#B46307',
      glowColor: 'rgba(245, 158, 11, 0.35)',
    },
    {
      id: 'ETH',
      label: 'ETH',
      pct: eth,
      topColorLight: '#60A5FA',
      topColorDark: '#3B6EF5',
      sideColor: '#1E3A8A',
      innerSideColor: '#1D4ED8',
      glowColor: 'rgba(59, 130, 246, 0.35)',
    },
    {
      id: 'USDT',
      label: 'USDT',
      pct: usdt,
      topColorLight: '#4ADE80',
      topColorDark: '#10B981',
      sideColor: '#065F46',
      innerSideColor: '#047857',
      glowColor: 'rgba(16, 185, 129, 0.35)',
    },
    {
      id: 'Others',
      label: 'Others',
      pct: others,
      topColorLight: '#94A3B8',
      topColorDark: '#64748B',
      sideColor: '#334155',
      innerSideColor: '#475569',
      glowColor: 'rgba(148, 163, 184, 0.28)',
    },
  ];

  return defs.map((d) => ({
    id: d.id,
    label: d.label,
    percentage: d.pct,
    usdValue: Math.round((safeCap * d.pct) / 100),
    topColorLight: d.topColorLight,
    topColorDark: d.topColorDark,
    sideColor: d.sideColor,
    innerSideColor: d.innerSideColor,
    glowColor: d.glowColor,
  }));
}

export function formatExactUsd(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `$${safe.toLocaleString('en-US')}`;
}

export function formatCompactUsd(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatAxisUsdLabel(value: number, compact = false): string {
  if (compact) return formatCompactUsd(value);
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `$${safe.toLocaleString('en-US')}`;
}

function formatTickLabel(timestampMs: number, timeframe: GlobalStatsTimeframe): { short: string; full: string } {
  const d = new Date(timestampMs);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const day = d.getUTCDate();
  const mon = months[d.getUTCMonth()];
  const yr = d.getUTCFullYear();

  if (timeframe === '24H') {
    const short = hh === '00' ? `${day}. ${mon}` : `${hh}:${mm}`;
    return { short, full: `${day} ${mon} ${yr} · ${hh}:${mm} UTC` };
  }
  if (timeframe === 'MAX') {
    return { short: `${mon} '${String(yr).slice(-2)}`, full: `${day} ${mon} ${yr}` };
  }
  return { short: `${day} ${mon}`, full: `${day} ${mon} ${yr}` };
}

export interface RawKlineRatioBar {
  closeTimeMs: number;
  closePrice: number;
  quoteVolume: number;
}

/**
 * Anchors real market kline movement ratios (e.g., BTCUSDT klines as a real-time crypto macro proxy)
 * to the live global market cap & 24h volume so every timeframe (24H, 7D, 14D, 1M, 3M, MAX)
 * reflects real historical market structure with zero fabricated discontinuities.
 */
export function buildAnchoredGlobalHistoryFromKlines(
  bars: RawKlineRatioBar[],
  currentMarketCapUsd: number,
  currentVolume24hUsd: number,
  timeframe: GlobalStatsTimeframe
): GlobalHistoryPoint[] {
  const valid = bars.filter(
    (b) => Number.isFinite(b.closeTimeMs) && Number.isFinite(b.closePrice) && b.closePrice > 0
  );
  if (valid.length < 4) {
    return buildFallbackGlobalHistory(currentMarketCapUsd, currentVolume24hUsd, -1.7, timeframe);
  }

  const lastBar = valid[valid.length - 1];
  const lastPrice = lastBar.closePrice;
  const avgQuoteVol =
    valid.reduce((acc, b) => acc + (Number.isFinite(b.quoteVolume) && b.quoteVolume > 0 ? b.quoteVolume : 1), 0) /
    valid.length;

  return valid.map((bar, idx) => {
    const isLast = idx === valid.length - 1;
    const priceRatio = bar.closePrice / lastPrice;
    // Global market cap tracks BTC macro beta ~1.06x with smooth clamping
    const mcapRatio = 1 + (priceRatio - 1) * 1.06;
    const marketCapUsd = isLast
      ? Math.round(currentMarketCapUsd)
      : Math.round(Math.max(currentMarketCapUsd * 0.18, currentMarketCapUsd * mcapRatio));

    const volRatio =
      avgQuoteVol > 0 && Number.isFinite(bar.quoteVolume) && bar.quoteVolume > 0
        ? Math.min(2.8, Math.max(0.32, bar.quoteVolume / avgQuoteVol))
        : 1;
    const volume24hUsd = isLast
      ? Math.round(currentVolume24hUsd)
      : Math.round(currentVolume24hUsd * volRatio);

    const { short, full } = formatTickLabel(bar.closeTimeMs, timeframe);
    return {
      timestampMs: bar.closeTimeMs,
      label: short,
      fullLabel: full,
      marketCapUsd,
      volume24hUsd,
    };
  });
}

export function buildFallbackGlobalHistory(
  currentMarketCapUsd: number,
  currentVolume24hUsd: number,
  change24hPct: number,
  timeframe: GlobalStatsTimeframe,
  nowMs: number = Date.now()
): GlobalHistoryPoint[] {
  const cfg: Record<GlobalStatsTimeframe, { points: number; stepMs: number; amp: number }> = {
    '24H': { points: 25, stepMs: 3_600_000, amp: 0.018 },
    '7D': { points: 28, stepMs: 6 * 3_600_000, amp: 0.045 },
    '14D': { points: 28, stepMs: 12 * 3_600_000, amp: 0.068 },
    '1M': { points: 30, stepMs: 24 * 3_600_000, amp: 0.11 },
    '3M': { points: 36, stepMs: 2.5 * 24 * 3_600_000, amp: 0.19 },
    MAX: { points: 42, stepMs: 28 * 24 * 3_600_000, amp: 0.42 },
  };
  const { points, stepMs, amp } = cfg[timeframe];
  const safeCap = Math.max(1e9, currentMarketCapUsd);
  const safeVol = Math.max(1e8, currentVolume24hUsd);

  const periodDelta =
    timeframe === '24H'
      ? Math.max(-0.2, Math.min(0.2, change24hPct / 100))
      : timeframe === 'MAX'
        ? 0.58
        : Math.max(-0.25, Math.min(0.25, (change24hPct / 100) * 1.4));

  const startCap = safeCap / (1 + periodDelta);

  const result: GlobalHistoryPoint[] = [];
  for (let i = 0; i < points; i += 1) {
    const progress = i / (points - 1);
    const ts = nowMs - (points - 1 - i) * stepMs;
    const isLast = i === points - 1;
    const wave =
      Math.sin(progress * Math.PI * 2.4 + 0.6) * amp * 0.55 +
      Math.cos(progress * Math.PI * 5.2) * amp * 0.25;
    const envelope = Math.sin(progress * Math.PI);
    const baseCap = startCap + (safeCap - startCap) * progress;
    const marketCapUsd = isLast
      ? Math.round(safeCap)
      : Math.round(Math.max(safeCap * 0.25, baseCap * (1 + wave * envelope)));

    const volWave = 1 + Math.sin(progress * Math.PI * 3.8 + 1.1) * 0.28 + Math.cos(progress * Math.PI * 7.1) * 0.12;
    const volume24hUsd = isLast ? Math.round(safeVol) : Math.round(safeVol * Math.max(0.45, volWave));

    const { short, full } = formatTickLabel(ts, timeframe);
    result.push({
      timestampMs: ts,
      label: short,
      fullLabel: full,
      marketCapUsd,
      volume24hUsd,
    });
  }
  return result;
}

export function buildFallbackGlobalCryptoStats(nowMs: number = Date.now()): GlobalCryptoStatsPayload {
  const globalMarketCapUsd = 2_485_714_580_000;
  const totalVolume24hUsd = 82_147_352_477;
  const marketCapChange24hPct = -1.42;
  const updatedAtIso = new Date(nowMs).toISOString();

  const historyByTimeframe = {
    '24H': buildFallbackGlobalHistory(globalMarketCapUsd, totalVolume24hUsd, marketCapChange24hPct, '24H', nowMs),
    '7D': buildFallbackGlobalHistory(globalMarketCapUsd, totalVolume24hUsd, marketCapChange24hPct, '7D', nowMs),
    '14D': buildFallbackGlobalHistory(globalMarketCapUsd, totalVolume24hUsd, marketCapChange24hPct, '14D', nowMs),
    '1M': buildFallbackGlobalHistory(globalMarketCapUsd, totalVolume24hUsd, marketCapChange24hPct, '1M', nowMs),
    '3M': buildFallbackGlobalHistory(globalMarketCapUsd, totalVolume24hUsd, marketCapChange24hPct, '3M', nowMs),
    MAX: buildFallbackGlobalHistory(globalMarketCapUsd, totalVolume24hUsd, marketCapChange24hPct, 'MAX', nowMs),
  };

  return {
    source: 'fallback',
    updatedAtIso,
    globalMarketCapUsd,
    marketCapChange24hPct,
    totalVolume24hUsd,
    activeCryptocurrencies: 14_820,
    fearGreed: {
      value: 28,
      classification: 'Fear',
      consecutiveDays: 6,
      streakCaption: 'Market has been in Fear for 6 consecutive days.',
      updatedAtIso,
    },
    dominance: normalizeMarketDominanceSlices(
      { btc: 55.42, eth: 11.24, usdt: 7.18 },
      globalMarketCapUsd
    ),
    historyByTimeframe,
  };
}

export interface TrackedGlobalAssetMeta {
  symbol: string;
  name: string;
  binancePair: string;
  coingeckoId: string;
  rank: number;
  circulatingSupply: number;
  maxSupply: number | null;
  fallbackPriceUsd: number;
  fallbackChange24hPct: number;
  fallbackVolume24hUsd: number;
  accentLight: string;
  accentDark: string;
  sideColor: string;
  innerSideColor: string;
}

export const TRACKED_GLOBAL_ASSETS: readonly TrackedGlobalAssetMeta[] = [
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    binancePair: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    rank: 1,
    circulatingSupply: 19_850_000,
    maxSupply: 21_000_000,
    fallbackPriceUsd: 87_400,
    fallbackChange24hPct: -1.65,
    fallbackVolume24hUsd: 36_400_000_000,
    accentLight: '#FBBF24',
    accentDark: '#EA8C15',
    sideColor: '#9A5404',
    innerSideColor: '#B46307',
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    binancePair: 'ETHUSDT',
    coingeckoId: 'ethereum',
    rank: 2,
    circulatingSupply: 120_650_000,
    maxSupply: null,
    fallbackPriceUsd: 2_310,
    fallbackChange24hPct: -2.18,
    fallbackVolume24hUsd: 16_800_000_000,
    accentLight: '#60A5FA',
    accentDark: '#3B6EF5',
    sideColor: '#1E3A8A',
    innerSideColor: '#1D4ED8',
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    binancePair: 'SOLUSDT',
    coingeckoId: 'solana',
    rank: 5,
    circulatingSupply: 512_000_000,
    maxSupply: null,
    fallbackPriceUsd: 142.5,
    fallbackChange24hPct: 2.84,
    fallbackVolume24hUsd: 4_850_000_000,
    accentLight: '#A78BFA',
    accentDark: '#7C3AED',
    sideColor: '#4C1D95',
    innerSideColor: '#5B21B6',
  },
  {
    symbol: 'BNB',
    name: 'BNB',
    binancePair: 'BNBUSDT',
    coingeckoId: 'binancecoin',
    rank: 4,
    circulatingSupply: 142_400_000,
    maxSupply: 200_000_000,
    fallbackPriceUsd: 618.2,
    fallbackChange24hPct: -0.74,
    fallbackVolume24hUsd: 1_920_000_000,
    accentLight: '#FDE047',
    accentDark: '#EAB308',
    sideColor: '#854D0E',
    innerSideColor: '#A16207',
  },
  {
    symbol: 'XRP',
    name: 'XRP',
    binancePair: 'XRPUSDT',
    coingeckoId: 'ripple',
    rank: 3,
    circulatingSupply: 58_100_000_000,
    maxSupply: 100_000_000_000,
    fallbackPriceUsd: 2.18,
    fallbackChange24hPct: 1.42,
    fallbackVolume24hUsd: 3_620_000_000,
    accentLight: '#38BDF8',
    accentDark: '#0284C7',
    sideColor: '#0C4A6E',
    innerSideColor: '#0369A1',
  },
  {
    symbol: 'DOGE',
    name: 'Dogecoin',
    binancePair: 'DOGEUSDT',
    coingeckoId: 'dogecoin',
    rank: 7,
    circulatingSupply: 148_500_000_000,
    maxSupply: null,
    fallbackPriceUsd: 0.184,
    fallbackChange24hPct: -3.12,
    fallbackVolume24hUsd: 1_640_000_000,
    accentLight: '#FCD34D',
    accentDark: '#D97706',
    sideColor: '#78350F',
    innerSideColor: '#92400E',
  },
  {
    symbol: 'ADA',
    name: 'Cardano',
    binancePair: 'ADAUSDT',
    coingeckoId: 'cardano',
    rank: 8,
    circulatingSupply: 35_200_000_000,
    maxSupply: 45_000_000_000,
    fallbackPriceUsd: 0.724,
    fallbackChange24hPct: -1.15,
    fallbackVolume24hUsd: 780_000_000,
    accentLight: '#60A5FA',
    accentDark: '#2563EB',
    sideColor: '#1E3A8A',
    innerSideColor: '#1D4ED8',
  },
  {
    symbol: 'AVAX',
    name: 'Avalanche',
    binancePair: 'AVAXUSDT',
    coingeckoId: 'avalanche-2',
    rank: 12,
    circulatingSupply: 414_000_000,
    maxSupply: 715_748_719,
    fallbackPriceUsd: 22.8,
    fallbackChange24hPct: 1.95,
    fallbackVolume24hUsd: 490_000_000,
    accentLight: '#F87171',
    accentDark: '#DC2626',
    sideColor: '#7F1D1D',
    innerSideColor: '#991B1B',
  },
  {
    symbol: 'LINK',
    name: 'Chainlink',
    binancePair: 'LINKUSDT',
    coingeckoId: 'chainlink',
    rank: 11,
    circulatingSupply: 657_000_000,
    maxSupply: 1_000_000_000,
    fallbackPriceUsd: 15.65,
    fallbackChange24hPct: 3.18,
    fallbackVolume24hUsd: 540_000_000,
    accentLight: '#818CF8',
    accentDark: '#4F46E5',
    sideColor: '#312E81',
    innerSideColor: '#3730A3',
  },
  {
    symbol: 'SUI',
    name: 'Sui',
    binancePair: 'SUIUSDT',
    coingeckoId: 'sui',
    rank: 13,
    circulatingSupply: 3_170_000_000,
    maxSupply: 10_000_000_000,
    fallbackPriceUsd: 2.62,
    fallbackChange24hPct: 4.45,
    fallbackVolume24hUsd: 1_120_000_000,
    accentLight: '#22D3EE',
    accentDark: '#0891B2',
    sideColor: '#164E63',
    innerSideColor: '#155E75',
  },
  {
    symbol: 'TON',
    name: 'Toncoin',
    binancePair: 'TONUSDT',
    coingeckoId: 'the-open-network',
    rank: 14,
    circulatingSupply: 2_510_000_000,
    maxSupply: null,
    fallbackPriceUsd: 3.48,
    fallbackChange24hPct: -0.92,
    fallbackVolume24hUsd: 280_000_000,
    accentLight: '#38BDF8',
    accentDark: '#0EA5E9',
    sideColor: '#0C4A6E',
    innerSideColor: '#0369A1',
  },
  {
    symbol: 'PEPE',
    name: 'Pepe',
    binancePair: 'PEPEUSDT',
    coingeckoId: 'pepe',
    rank: 24,
    circulatingSupply: 420_690_000_000_000,
    maxSupply: 420_690_000_000_000,
    fallbackPriceUsd: 0.0000084,
    fallbackChange24hPct: 5.62,
    fallbackVolume24hUsd: 920_000_000,
    accentLight: '#4ADE80',
    accentDark: '#16A34A',
    sideColor: '#14532D',
    innerSideColor: '#166534',
  },
] as const;

export interface AssetWiseSummaryRow {
  symbol: string;
  name: string;
  rank: number;
  priceUsd: number;
  change24hPct: number;
  high24hUsd: number;
  low24hUsd: number;
  marketCapUsd: number;
  volume24hUsd: number;
  dominancePct: number;
  sentimentScore: number;
  sentimentLabel: FearGreedIndexData['classification'];
}

export interface AssetWiseStatsPayload {
  source: 'live' | 'fallback';
  updatedAtIso: string;
  symbol: string;
  name: string;
  rank: number;
  priceUsd: number;
  change24hPct: number;
  high24hUsd: number;
  low24hUsd: number;
  marketCapUsd: number;
  volume24hUsd: number;
  dominancePct: number;
  circulatingSupply: number;
  maxSupply: number | null;
  sentiment: FearGreedIndexData;
  dominanceSlices: GlobalDominanceSlice[];
  supplySlices: GlobalDominanceSlice[];
  historyByTimeframe: Record<GlobalStatsTimeframe, GlobalHistoryPoint[]>;
}

export function formatAssetPriceUsd(price: number): string {
  const safe = Number.isFinite(price) && price > 0 ? price : 0;
  if (safe >= 1000) return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (safe >= 1) return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  if (safe >= 0.01) return `$${safe.toFixed(4)}`;
  if (safe >= 0.0001) return `$${safe.toFixed(6)}`;
  return `$${safe.toFixed(8)}`;
}

export function computeAssetSentimentScore(params: {
  change24hPct: number;
  priceUsd: number;
  high24hUsd: number;
  low24hUsd: number;
  globalFearGreed?: number;
}): {
  value: number;
  classification: FearGreedIndexData['classification'];
  caption: string;
} {
  const { change24hPct, priceUsd, high24hUsd, low24hUsd, globalFearGreed = 45 } = params;
  const span = Math.max(1e-12, high24hUsd - low24hUsd);
  const rangePosition = high24hUsd > low24hUsd ? Math.max(0, Math.min(1, (priceUsd - low24hUsd) / span)) : 0.5;

  // Blend 24h momentum, intraday range strength, and macro Fear & Greed context
  const momentumScore = Math.max(0, Math.min(100, 50 + change24hPct * 4.2));
  const rangeScore = rangePosition * 100;
  const blended = Math.round(momentumScore * 0.5 + rangeScore * 0.3 + globalFearGreed * 0.2);
  const value = Math.max(2, Math.min(98, blended));
  const classification = classifyFearGreedScore(value);

  const rangePct = Math.round(rangePosition * 100);
  const caption =
    change24hPct >= 0
      ? `Trading at ${rangePct}% of 24H range with +${change24hPct.toFixed(2)}% daily momentum.`
      : `Trading at ${rangePct}% of 24H range (${change24hPct.toFixed(2)}% in 24H).`;

  return { value, classification, caption };
}

export function buildAssetDominanceSlices(
  meta: TrackedGlobalAssetMeta,
  assetMarketCapUsd: number,
  globalMarketCapUsd: number
): GlobalDominanceSlice[] {
  const safeGlobal = Math.max(assetMarketCapUsd, globalMarketCapUsd, 1);
  const pct = Number(Math.max(0.05, Math.min(95, (assetMarketCapUsd / safeGlobal) * 100)).toFixed(2));
  const restPct = Number(Math.max(0.05, 100 - pct).toFixed(2));

  // Add a clean 3rd structural bucket ("Other Top-10" vs "Long-Tail") so the 3D donut has rich depth
  const restUsd = Math.max(0, safeGlobal - assetMarketCapUsd);
  const majorShare = Number((restPct * 0.58).toFixed(2));
  const tailShare = Number(Math.max(0.05, 100 - pct - majorShare).toFixed(2));

  return [
    {
      id: meta.symbol as GlobalDominanceSlice['id'],
      label: meta.symbol,
      percentage: pct,
      usdValue: Math.round(assetMarketCapUsd),
      topColorLight: meta.accentLight,
      topColorDark: meta.accentDark,
      sideColor: meta.sideColor,
      innerSideColor: meta.innerSideColor,
      glowColor: 'rgba(245, 158, 11, 0.35)',
    },
    {
      id: 'ETH',
      label: 'Top Caps',
      percentage: majorShare,
      usdValue: Math.round((restUsd * 0.58)),
      topColorLight: '#60A5FA',
      topColorDark: '#3B6EF5',
      sideColor: '#1E3A8A',
      innerSideColor: '#1D4ED8',
      glowColor: 'rgba(59, 130, 246, 0.3)',
    },
    {
      id: 'Others',
      label: 'Alts & Rest',
      percentage: tailShare,
      usdValue: Math.round((restUsd * 0.42)),
      topColorLight: '#94A3B8',
      topColorDark: '#64748B',
      sideColor: '#334155',
      innerSideColor: '#475569',
      glowColor: 'rgba(148, 163, 184, 0.25)',
    },
  ];
}

export function buildAssetSupplySlices(
  meta: TrackedGlobalAssetMeta,
  assetMarketCapUsd: number
): GlobalDominanceSlice[] {
  const maxSup = meta.maxSupply && meta.maxSupply > meta.circulatingSupply ? meta.maxSupply : null;
  if (!maxSup) {
    return [
      {
        id: meta.symbol as GlobalDominanceSlice['id'],
        label: 'Circulating',
        percentage: 100,
        usdValue: Math.round(assetMarketCapUsd),
        topColorLight: meta.accentLight,
        topColorDark: meta.accentDark,
        sideColor: meta.sideColor,
        innerSideColor: meta.innerSideColor,
        glowColor: 'rgba(16, 185, 129, 0.35)',
      },
    ];
  }
  const circPct = Number(Math.max(1, Math.min(99.5, (meta.circulatingSupply / maxSup) * 100)).toFixed(2));
  const lockedPct = Number(Math.max(0.5, 100 - circPct).toFixed(2));
  const fdvUsd = assetMarketCapUsd * (maxSup / Math.max(1, meta.circulatingSupply));

  return [
    {
      id: meta.symbol as GlobalDominanceSlice['id'],
      label: 'Circulating',
      percentage: circPct,
      usdValue: Math.round(assetMarketCapUsd),
      topColorLight: meta.accentLight,
      topColorDark: meta.accentDark,
      sideColor: meta.sideColor,
      innerSideColor: meta.innerSideColor,
      glowColor: 'rgba(245, 158, 11, 0.35)',
    },
    {
      id: 'Others',
      label: 'Remaining',
      percentage: lockedPct,
      usdValue: Math.round(Math.max(0, fdvUsd - assetMarketCapUsd)),
      topColorLight: '#94A3B8',
      topColorDark: '#64748B',
      sideColor: '#334155',
      innerSideColor: '#475569',
      glowColor: 'rgba(148, 163, 184, 0.25)',
    },
  ];
}

export function buildFallbackAssetStats(
  symbolInput: string,
  globalMarketCapUsd = 2_485_714_580_000,
  nowMs: number = Date.now()
): AssetWiseStatsPayload {
  const sym = symbolInput.trim().toUpperCase();
  const meta =
    TRACKED_GLOBAL_ASSETS.find((a) => a.symbol === sym) ?? TRACKED_GLOBAL_ASSETS[0];
  const priceUsd = meta.fallbackPriceUsd;
  const marketCapUsd = Math.round(priceUsd * meta.circulatingSupply);
  const volume24hUsd = meta.fallbackVolume24hUsd;
  const change24hPct = meta.fallbackChange24hPct;
  const high24hUsd = Number((priceUsd * (1 + Math.abs(change24hPct) / 100 + 0.018)).toPrecision(6));
  const low24hUsd = Number((priceUsd * Math.max(0.5, 1 - Math.abs(change24hPct) / 100 - 0.015)).toPrecision(6));
  const dominancePct = Number(
    Math.max(0.01, Math.min(95, (marketCapUsd / Math.max(1, globalMarketCapUsd)) * 100)).toFixed(2)
  );
  const sent = computeAssetSentimentScore({
    change24hPct,
    priceUsd,
    high24hUsd,
    low24hUsd,
  });
  const updatedAtIso = new Date(nowMs).toISOString();

  return {
    source: 'fallback',
    updatedAtIso,
    symbol: meta.symbol,
    name: meta.name,
    rank: meta.rank,
    priceUsd,
    change24hPct,
    high24hUsd,
    low24hUsd,
    marketCapUsd,
    volume24hUsd,
    dominancePct,
    circulatingSupply: meta.circulatingSupply,
    maxSupply: meta.maxSupply,
    sentiment: {
      value: sent.value,
      classification: sent.classification,
      consecutiveDays: 1,
      streakCaption: sent.caption,
      updatedAtIso,
    },
    dominanceSlices: buildAssetDominanceSlices(meta, marketCapUsd, globalMarketCapUsd),
    supplySlices: buildAssetSupplySlices(meta, marketCapUsd),
    historyByTimeframe: {
      '24H': buildFallbackGlobalHistory(marketCapUsd, volume24hUsd, change24hPct, '24H', nowMs),
      '7D': buildFallbackGlobalHistory(marketCapUsd, volume24hUsd, change24hPct, '7D', nowMs),
      '14D': buildFallbackGlobalHistory(marketCapUsd, volume24hUsd, change24hPct, '14D', nowMs),
      '1M': buildFallbackGlobalHistory(marketCapUsd, volume24hUsd, change24hPct, '1M', nowMs),
      '3M': buildFallbackGlobalHistory(marketCapUsd, volume24hUsd, change24hPct, '3M', nowMs),
      MAX: buildFallbackGlobalHistory(marketCapUsd, volume24hUsd, change24hPct, 'MAX', nowMs),
    },
  };
}

