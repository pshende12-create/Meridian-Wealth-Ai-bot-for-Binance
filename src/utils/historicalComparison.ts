import type { AssetClass, CurrencyCode, GlobalMarketAsset } from '../types';
import { ASSET_CLASS_LABELS, convertCurrency } from './finance';

export type ComparisonHorizon = '1Y' | '3Y' | '5Y' | 'MAX';

export interface SocialPulseChannel {
  channel: 'X / FinTwit' | 'Reddit Communities' | 'YouTube & Podcasts' | 'Telegram & Discord';
  hopePct: number; // 0..100 optimism on this platform
  mentionSharePct: number; // percentage of total social chatter (sums to 100)
  trendDeltaPct: number; // 7d mention momentum
}

export interface AssetSocialHopeMetrics {
  hopeIndex: number; // 0..100
  fearIndex: number; // 100 - hopeIndex
  hypeVelocity: number; // 0..100
  crowdMood:
    | 'Euphoria / High Hope'
    | 'Optimistic Hope'
    | 'Balanced / Watchful'
    | 'Cautious Doubt'
    | 'Fear / Capitulation';
  hypeRiskFlag:
    | 'Healthy Organic Interest'
    | 'Elevated Social Hype — Check Fundamentals'
    | 'Contrarian Fear Opportunity';
  socialVsTrendAlignment:
    | 'Confirmed by Price'
    | 'Hype Ahead of Trend'
    | 'Quiet Institutional Accumulation';
  trendingNarratives: string[];
  channels: SocialPulseChannel[];
}

export interface HistoricalComparisonPoint {
  index: number;
  dateIso: string;
  dateLabel: string;
  timestamp: number;
  normalizedPct: number; // 0 at start
  indexedValue: number; // 100 at start
  priceInBase: number;
  socialHopeScore: number; // 0..100
}

export interface AssetComparisonSeries {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  assetClassLabel: string;
  exchange: string;
  color: string;
  isPrimary: boolean;
  totalReturnPct: number;
  cagrPct: number;
  maxDrawdownPct: number; // negative or 0
  volatility: number;
  currentPriceInBase: number;
  social: AssetSocialHopeMetrics;
  points: HistoricalComparisonPoint[];
}

export interface HistoricalComparisonDataset {
  horizon: ComparisonHorizon;
  yearsSpan: number;
  baseCurrency: CurrencyCode;
  series: AssetComparisonSeries[];
  leaderSymbol: string;
  outperformanceVsBestPeerPct: number;
  avgSocialHope: number;
}

export const COMPARISON_SERIES_COLORS = [
  '#F5C34B', // Primary: Metallic Gold
  '#34D399', // Peer 1: Emerald
  '#60A5FA', // Peer 2: Sapphire
  '#C084FC', // Peer 3: Amethyst
] as const;

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function deterministicNoise(seed: number, step: number): number {
  const x = Math.sin(seed * 0.0013 + step * 1.917) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1; // -1..1
}

function getHorizonYears(horizon: ComparisonHorizon, primaryInceptionYear?: number): number {
  switch (horizon) {
    case '1Y':
      return 1;
    case '3Y':
      return 3;
    case '5Y':
      return 5;
    case 'MAX': {
      const currentYear = 2026;
      const age = primaryInceptionYear ? Math.max(2, currentYear - primaryInceptionYear) : 10;
      return clamp(age, 5, 10);
    }
  }
}

function getPointCount(horizon: ComparisonHorizon): number {
  switch (horizon) {
    case '1Y':
      return 25;
    case '3Y':
      return 37;
    case '5Y':
      return 41;
    case 'MAX':
      return 49;
  }
}

function buildNarrativesForAsset(asset: GlobalMarketAsset, hopeIndex: number): string[] {
  const sym = asset.symbol.toUpperCase();
  const list: string[] = [];

  if (asset.assetClass === 'crypto') {
    list.push(
      hopeIndex >= 60
        ? `ETF inflows & institutional custody bids fueling ${sym} optimism`
        : `Post-pullback accumulation watch on ${sym} exchange outflows`
    );
    list.push('Halving/cycle liquidity rotation & stablecoin supply growth');
    list.push('Retail social chatter vs. verified on-chain whale retention');
    return list;
  }

  if (asset.assetClass === 'commodities') {
    list.push('Central bank reserve accumulation & real-yield hedge demand');
    list.push(
      sym === 'SLV'
        ? 'Solar & industrial silver deficit driving retail momentum'
        : sym === 'URA'
          ? 'AI data-center nuclear baseload power thesis trending widely'
          : 'Safe-haven macro allocation & currency debasement protection'
    );
    list.push('Physical ETF holdings flows vs. futures positioning');
    return list;
  }

  if (asset.assetClass === 'bonds') {
    list.push('Policy rate path expectations & sovereign yield curve stability');
    list.push('Capital preservation & steady cash-flow yield appeal');
    list.push('Defensive rotation hedge during equity volatility spikes');
    return list;
  }

  if (asset.assetClass === 'reit') {
    list.push('Dividend yield spread vs. government treasury yields');
    list.push('Commercial occupancy recovery & inflation-linked lease resets');
    list.push('Income-focused investor community steadily compounding payouts');
    return list;
  }

  if (asset.assetClass === 'etf') {
    list.push('Passive SIP / dollar-cost averaging inflows across retail investors');
    list.push('Broad index diversification with low expense ratio advantage');
    list.push('Earnings breadth expansion across top index constituents');
    return list;
  }

  // Equities
  if (asset.region === 'India' || sym.endsWith('.NS')) {
    list.push('Domestic institutional (DII) & retail SIP liquidity support on NSE');
    list.push('Quarterly earnings growth visibility & India capex cycle momentum');
    list.push('FII flow tracker & sector leadership chatter across FinTwit India');
    return list;
  }

  list.push(
    hopeIndex >= 62
      ? `AI & margin-expansion earnings upgrades lifting ${sym} conviction`
      : `Valuation reset & upcoming quarterly guidance debate around ${sym}`
  );
  list.push('Institutional fund positioning & buyback support commentary');
  list.push('Analyst target revisions vs. retail options sentiment');
  return list;
}

export function buildAssetSocialHopeMetrics(asset: GlobalMarketAsset): AssetSocialHopeMetrics {
  const seed = hashSeed(`social:${asset.symbol}:${asset.exchange}`);
  const spark =
    asset.sparkline && asset.sparkline.length >= 2
      ? asset.sparkline
      : [asset.price * 0.96, asset.price];
  const first = spark[0] > 0 ? spark[0] : 1;
  const last = spark[spark.length - 1] > 0 ? spark[spark.length - 1] : first;
  const sparkPct = ((last - first) / first) * 100;

  const classSocialBoost =
    asset.assetClass === 'crypto'
      ? 9
      : asset.assetClass === 'stocks'
        ? 5
        : asset.assetClass === 'commodities'
          ? 3
          : asset.assetClass === 'etf'
            ? 2
            : 0;

  const hopeIndex = Math.round(
    clamp(
      53 +
        asset.change24h * 3.8 +
        sparkPct * 1.15 +
        classSocialBoost +
        ((seed % 13) - 6),
      16,
      93
    )
  );
  const fearIndex = 100 - hopeIndex;

  const hypeVelocity = Math.round(
    clamp(
      34 +
        Math.abs(asset.change24h) * 8.2 +
        asset.volatility * 0.42 +
        (asset.assetClass === 'crypto' ? 12 : 0) +
        (seed % 11),
      18,
      97
    )
  );

  const crowdMood: AssetSocialHopeMetrics['crowdMood'] =
    hopeIndex >= 78
      ? 'Euphoria / High Hope'
      : hopeIndex >= 62
        ? 'Optimistic Hope'
        : hopeIndex >= 46
          ? 'Balanced / Watchful'
          : hopeIndex >= 32
            ? 'Cautious Doubt'
            : 'Fear / Capitulation';

  const hypeRiskFlag: AssetSocialHopeMetrics['hypeRiskFlag'] =
    hypeVelocity >= 78 && hopeIndex >= 72
      ? 'Elevated Social Hype — Check Fundamentals'
      : hopeIndex <= 36
        ? 'Contrarian Fear Opportunity'
        : 'Healthy Organic Interest';

  const socialVsTrendAlignment: AssetSocialHopeMetrics['socialVsTrendAlignment'] =
    hopeIndex >= 66 && sparkPct < 1.5
      ? 'Hype Ahead of Trend'
      : sparkPct >= 3 && hypeVelocity < 58
        ? 'Quiet Institutional Accumulation'
        : 'Confirmed by Price';

  // Channel shares tailored to asset class (always sums to 100)
  const rawShares =
    asset.assetClass === 'crypto'
      ? [38, 22, 16, 24]
      : asset.assetClass === 'stocks'
        ? [36, 28, 24, 12]
        : asset.assetClass === 'etf' || asset.assetClass === 'bonds' || asset.assetClass === 'reit'
          ? [28, 30, 32, 10]
          : [34, 24, 28, 14];

  const channels: SocialPulseChannel[] = [
    {
      channel: 'X / FinTwit',
      hopePct: Math.round(clamp(hopeIndex + ((seed % 9) - 3), 12, 96)),
      mentionSharePct: rawShares[0],
      trendDeltaPct: Number(clamp(asset.change24h * 6.5 + 8, -35, 85).toFixed(1)),
    },
    {
      channel: 'Reddit Communities',
      hopePct: Math.round(clamp(hopeIndex - 2 + ((seed % 7) - 3), 12, 95)),
      mentionSharePct: rawShares[1],
      trendDeltaPct: Number(clamp(asset.change24h * 5.2 + 4, -30, 75).toFixed(1)),
    },
    {
      channel: 'YouTube & Podcasts',
      hopePct: Math.round(clamp(hopeIndex + 3 + ((seed % 5) - 2), 14, 95)),
      mentionSharePct: rawShares[2],
      trendDeltaPct: Number(clamp(sparkPct * 2.4 + 6, -22, 60).toFixed(1)),
    },
    {
      channel: 'Telegram & Discord',
      hopePct: Math.round(clamp(hopeIndex + (asset.assetClass === 'crypto' ? 6 : -3), 10, 97)),
      mentionSharePct: rawShares[3],
      trendDeltaPct: Number(clamp(asset.change24h * 7.8 + 5, -40, 95).toFixed(1)),
    },
  ];

  return {
    hopeIndex,
    fearIndex,
    hypeVelocity,
    crowdMood,
    hypeRiskFlag,
    socialVsTrendAlignment,
    trendingNarratives: buildNarrativesForAsset(asset, hopeIndex),
    channels,
  };
}

export function pickDefaultComparisonPeers(
  primary: GlobalMarketAsset,
  allAssets: GlobalMarketAsset[],
  count = 2
): GlobalMarketAsset[] {
  const candidates = allAssets.filter(
    (a) => a.symbol.toUpperCase() !== primary.symbol.toUpperCase() && a.price > 0
  );
  if (candidates.length === 0) return [];

  const picked: GlobalMarketAsset[] = [];

  // 1. Prefer a strong peer in the same asset class
  const sameClass = candidates.find((a) => a.assetClass === primary.assetClass);
  if (sameClass) picked.push(sameClass);

  // 2. Prefer a global benchmark anchor (VOO, GLD, or BTC) different from primary & peer 1
  const preferredBenchmarks =
    primary.region === 'India'
      ? ['NIFTYBEES.NS', 'VOO', 'GLD', 'BTC']
      : ['VOO', 'GLD', 'BTC', 'NVDA'];

  for (const sym of preferredBenchmarks) {
    if (picked.length >= count) break;
    const match = candidates.find(
      (a) =>
        a.symbol.toUpperCase() === sym.toUpperCase() &&
        !picked.some((p) => p.symbol === a.symbol)
    );
    if (match) picked.push(match);
  }

  // 3. Fallback fill with remaining candidates
  for (const a of candidates) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.symbol === a.symbol)) {
      picked.push(a);
    }
  }

  return picked.slice(0, count);
}

function estimateAnnualDriftPct(asset: GlobalMarketAsset, seed: number): number {
  const spark =
    asset.sparkline && asset.sparkline.length >= 2
      ? asset.sparkline
      : [asset.price * 0.96, asset.price];
  const first = spark[0] > 0 ? spark[0] : 1;
  const last = spark[spark.length - 1] > 0 ? spark[spark.length - 1] : first;
  const sparkPct = ((last - first) / first) * 100;

  const baseClassCagr: Record<AssetClass, number> = {
    crypto: 28,
    stocks: 15,
    etf: 11.5,
    commodities: 9.5,
    reit: 7.5,
    bonds: 4.5,
  };

  const momentumTilt = clamp(sparkPct * 0.75 + asset.change24h * 1.4, -14, 24);
  const seedTilt = ((seed % 11) - 5) * 0.8;
  return clamp(baseClassCagr[asset.assetClass] + momentumTilt + seedTilt, -12, 58);
}

function buildAssetSeries(
  asset: GlobalMarketAsset,
  horizon: ComparisonHorizon,
  yearsSpan: number,
  pointCount: number,
  baseCurrency: CurrencyCode,
  color: string,
  isPrimary: boolean
): AssetComparisonSeries {
  const seed = hashSeed(`hist:${asset.symbol}:${horizon}`);
  const currentPriceInBase = convertCurrency(asset.price, asset.currency, baseCurrency);
  const annualDriftPct = estimateAnnualDriftPct(asset, seed);
  const annualDriftDec = annualDriftPct / 100;
  const volScale = clamp(asset.volatility / 100, 0.03, 0.85);
  const social = buildAssetSocialHopeMetrics(asset);

  // Build backwards-anchored price curve so the final point equals exact currentPriceInBase
  const nowMs = Date.UTC(2026, 10, 26); // Deterministic anchor aligned with app date
  const totalMs = yearsSpan * 365.25 * 24 * 60 * 60 * 1000;
  const startMs = nowMs - totalMs;

  const totalGrowthFactor = clamp(Math.pow(1 + annualDriftDec, yearsSpan), 0.35, 9.5);
  const startPrice = currentPriceInBase / totalGrowthFactor;

  const rawPrices: number[] = [];
  for (let i = 0; i < pointCount; i += 1) {
    const t = i / (pointCount - 1);
    const trendPrice = startPrice * Math.pow(totalGrowthFactor, t);
    // Smooth cycle wave + deterministic noise that tapers to 0 at start & end
    const taper = Math.sin(Math.PI * t);
    const macroCycle =
      Math.sin(t * Math.PI * (yearsSpan >= 5 ? 3.2 : 2.1) + (seed % 7)) *
      volScale *
      0.24 *
      taper;
    const microRipple =
      deterministicNoise(seed, i) * volScale * 0.14 * taper;
    const p = Math.max(startPrice * 0.25, trendPrice * (1 + macroCycle + microRipple));
    rawPrices.push(i === pointCount - 1 ? currentPriceInBase : i === 0 ? startPrice : p);
  }

  let peakIndexed = 100;
  let maxDrawdownPct = 0;

  const points: HistoricalComparisonPoint[] = rawPrices.map((priceVal, i) => {
    const t = i / (pointCount - 1);
    const ts = Math.round(startMs + t * totalMs);
    const d = new Date(ts);
    const dateIso = d.toISOString().slice(0, 10);
    const dateLabel =
      yearsSpan <= 1
        ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
        : d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });

    const indexedValue = Number(((priceVal / startPrice) * 100).toFixed(2));
    const normalizedPct = Number((indexedValue - 100).toFixed(2));

    if (indexedValue > peakIndexed) peakIndexed = indexedValue;
    const dd = ((indexedValue - peakIndexed) / peakIndexed) * 100;
    if (dd < maxDrawdownPct) maxDrawdownPct = dd;

    // Historical social hope wave responds to local momentum + anchors cleanly to current hopeIndex at end
    const prevPrice = i > 0 ? rawPrices[i - 1] : priceVal;
    const localStepPct = prevPrice > 0 ? ((priceVal - prevPrice) / prevPrice) * 100 : 0;
    const endBlend = Math.pow(t, 3);
    const waveHope =
      50 +
      localStepPct * 3.2 +
      Math.sin(t * Math.PI * 3.5 + (seed % 5)) * 12 +
      deterministicNoise(seed + 91, i) * 7;
    const socialHopeScore = Math.round(
      clamp(waveHope * (1 - endBlend) + social.hopeIndex * endBlend, 12, 95)
    );

    return {
      index: i,
      dateIso,
      dateLabel,
      timestamp: ts,
      normalizedPct,
      indexedValue,
      priceInBase: Number(priceVal.toFixed(priceVal < 5 ? 4 : 2)),
      socialHopeScore,
    };
  });

  const finalPoint = points[points.length - 1];
  const totalReturnPct = finalPoint ? finalPoint.normalizedPct : 0;
  const cagrPct = Number(
    ((Math.pow(Math.max(0.1, 1 + totalReturnPct / 100), 1 / Math.max(0.5, yearsSpan)) - 1) * 100).toFixed(1)
  );

  return {
    symbol: asset.symbol,
    name: asset.name,
    assetClass: asset.assetClass,
    assetClassLabel: ASSET_CLASS_LABELS[asset.assetClass],
    exchange: asset.exchange,
    color,
    isPrimary,
    totalReturnPct,
    cagrPct,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(1)),
    volatility: asset.volatility,
    currentPriceInBase,
    social,
    points,
  };
}

export function buildHistoricalComparisonDataset(
  primary: GlobalMarketAsset,
  peers: GlobalMarketAsset[],
  horizon: ComparisonHorizon,
  baseCurrency: CurrencyCode
): HistoricalComparisonDataset {
  const uniquePeers = peers
    .filter((p) => p.symbol.toUpperCase() !== primary.symbol.toUpperCase() && p.price > 0)
    .slice(0, 3);

  const yearsSpan = getHorizonYears(horizon, primary.inceptionYear);
  const pointCount = getPointCount(horizon);

  const allSelected = [primary, ...uniquePeers];
  const series = allSelected.map((a, idx) =>
    buildAssetSeries(
      a,
      horizon,
      yearsSpan,
      pointCount,
      baseCurrency,
      COMPARISON_SERIES_COLORS[idx % COMPARISON_SERIES_COLORS.length],
      idx === 0
    )
  );

  const leader = [...series].sort((a, b) => b.totalReturnPct - a.totalReturnPct)[0];
  const primarySeries = series[0];
  const peerSeries = series.slice(1);
  const bestPeerReturn =
    peerSeries.length > 0
      ? Math.max(...peerSeries.map((p) => p.totalReturnPct))
      : primarySeries.totalReturnPct;

  const avgSocialHope = Math.round(
    series.reduce((sum, s) => sum + s.social.hopeIndex, 0) / Math.max(1, series.length)
  );

  return {
    horizon,
    yearsSpan,
    baseCurrency,
    series,
    leaderSymbol: leader?.symbol ?? primary.symbol,
    outperformanceVsBestPeerPct: Number(
      (primarySeries.totalReturnPct - bestPeerReturn).toFixed(1)
    ),
    avgSocialHope,
  };
}
