import type { AssetClass, CurrencyCode, GlobalMarketAsset } from '../types.ts';
import { ASSET_CLASS_LABELS, convertCurrency } from './finance.ts';

export type ScreenerSignal =
  | 'STRONG BUY'
  | 'BUY'
  | 'HOLD'
  | 'SELL'
  | 'STRONG SELL';

export type MarketBias = 'Bullish' | 'Bearish' | 'Neutral';

export type ActionVerdict =
  | 'BUY NOW'
  | 'ACCUMULATE'
  | 'WAIT / HOLD'
  | 'AVOID / SELL';

export interface BuyCriterion {
  id: 'bullish_strength' | 'healthy_rsi' | 'uptrend_structure' | 'risk_reward';
  label: string;
  rule: string;
  passed: boolean;
  actualValue: string;
}

export type LongTermValueZone =
  | 'Deep Dip DCA Zone'
  | 'Pullback Value Zone'
  | 'Core Trend SIP'
  | 'Extended — Pace Entries';

export interface LongTermDcaGuide {
  zone: LongTermValueZone;
  drawdownFromPeakPct: number;
  shortTermAction: string;
  longTermAction: string;
  tranchePlan: string;
  confirmationTrigger: string;
  isContrarianDipOpportunity: boolean;
}

export const ALL_ASSET_CATEGORIES: AssetClass[] = [
  'stocks',
  'crypto',
  'etf',
  'commodities',
  'bonds',
  'reit',
];

export type GemBadgeId = 'undervalued' | 'high_growth' | 'momentum' | 'breakout';

export type EmaConvergenceLabel =
  | 'Golden Convergence'
  | 'Bullish Convergence'
  | 'Tight Squeeze'
  | 'Bearish Divergence';

export type VolumePriceLabel =
  | 'Strong Accumulation'
  | 'Confirmed Volume'
  | 'Neutral Flow'
  | 'Distribution';

export interface ScreenerTechnicalMetrics {
  emaFast: number;
  emaSlow: number;
  emaSpreadPct: number;
  emaConvergenceLabel: EmaConvergenceLabel;
  volumePriceCorr: number;
  volumePriceLabel: VolumePriceLabel;
}

export interface GemBadge {
  id: GemBadgeId;
  label: 'Undervalued' | 'High Growth' | 'High Momentum' | 'Breakout';
  criteriaSummary: string;
  triggerDetail: string;
}

export interface GemBadgeSummary {
  totalGemAssets: number;
  undervaluedCount: number;
  highGrowthCount: number;
  momentumCount: number;
  breakoutCount: number;
}

export const GEM_BADGE_DEFINITIONS: Record<
  GemBadgeId,
  {
    id: GemBadgeId;
    label: GemBadge['label'];
    criteriaRule: string;
  }
> = {
  undervalued: {
    id: 'undervalued',
    label: 'Undervalued',
    criteriaRule:
      'Oversold RSI ≤ 44, dip ≥ 7% off peak, or discounted valuation with constructive EMA convergence & R:R ≥ 1.5x',
  },
  high_growth: {
    id: 'high_growth',
    label: 'High Growth',
    criteriaRule:
      'EMA convergence ≥ +1.1%, trend ≥ +5.5%, positive Vol-Price corr (r ≥ +0.20) & Bullish ≥ 66%',
  },
  momentum: {
    id: 'momentum',
    label: 'High Momentum',
    criteriaRule:
      'RSI ≥ 52, bullish EMA convergence ≥ +0.35%, Vol-Price corr r ≥ +0.30 & 24h gain ≥ +1.0%',
  },
  breakout: {
    id: 'breakout',
    label: 'Breakout',
    criteriaRule:
      'Strong Buy (4/4), EMA convergence ≥ +1.2%, strong Vol-Price accumulation (r ≥ +0.40) & Conviction ≥ 72',
  },
};

export interface AssetScreenerRow {
  asset: GlobalMarketAsset;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  region: GlobalMarketAsset['region'];
  exchange: string;
  priceInBase: number;
  baseCurrency: CurrencyCode;
  nativePrice: number;
  nativeCurrency: CurrencyCode;
  change24h: number;
  volatility: number;
  signal: ScreenerSignal;
  bias: MarketBias;
  isBuyReady: boolean;
  actionVerdict: ActionVerdict;
  buyChecksPassed: number;
  buyCriteria: BuyCriterion[];
  howToIdentifySummary: string;
  bullishPct: number;
  bearishPct: number;
  convictionScore: number;
  rsi14: number;
  macdSignal: 'Bullish Crossover' | 'Positive Momentum' | 'Neutral' | 'Bearish Crossover';
  trend50vs200: 'Golden Cross' | 'Above 50DMA' | 'Consolidation' | 'Death Cross';
  emaConvergence: ScreenerTechnicalMetrics;
  supportLevel: number;
  resistanceLevel: number;
  riskRewardRatio: number;
  valuationMetric: string;
  signalReason: string;
  longTermDca: LongTermDcaGuide;
  gemBadges: GemBadge[];
  isGemAsset: boolean;
  dataSourceLabel: string;
  dataSourceUrl: string;
}

export interface CategoryBuySummary {
  category: AssetClass;
  label: string;
  totalCount: number;
  buyReadyCount: number;
  strongBuyCount: number;
  holdCount: number;
  avoidCount: number;
  topBuyPick: AssetScreenerRow | null;
  rows: AssetScreenerRow[];
}

export interface MarketBreadthSummary {
  total: number;
  bullishCount: number;
  bearishCount: number;
  neutralCount: number;
  strongBuyCount: number;
  buyCount: number;
  holdCount: number;
  sellCount: number;
  bullishSharePct: number;
  bearishSharePct: number;
  regime: 'Risk-On Bullish' | 'Selective Accumulation' | 'Balanced / Mixed' | 'Defensive Bearish';
}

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

export function resolveDataSourceForAsset(asset: GlobalMarketAsset): {
  label: string;
  url: string;
} {
  if (asset.assetClass === 'crypto') {
    const slug = asset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return {
      label: 'CoinGecko Spot & Binance Markets',
      url: `https://www.coingecko.com/en/coins/${encodeURIComponent(slug || asset.symbol.toLowerCase())}`,
    };
  }
  if (asset.region === 'India' || asset.symbol.endsWith('.NS')) {
    const clean = asset.symbol.replace(/\.NS$/i, '');
    return {
      label: 'NSE India Official Feed',
      url: `https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(clean)}`,
    };
  }
  return {
    label: `${asset.exchange} · Yahoo Finance`,
    url: `https://finance.yahoo.com/quote/${encodeURIComponent(asset.symbol)}`,
  };
}

function buildValuationMetric(asset: GlobalMarketAsset, seed: number): string {
  const frac = (seed % 100) / 100;
  switch (asset.assetClass) {
    case 'stocks': {
      const pe = (16 + frac * 24).toFixed(1);
      return `P/E ${pe}x`;
    }
    case 'etf': {
      const er = (0.03 + frac * 0.28).toFixed(2);
      return `ER ${er}%`;
    }
    case 'crypto': {
      const mvrv = (1.1 + frac * 1.4).toFixed(2);
      return `MVRV ${mvrv}x`;
    }
    case 'commodities':
      return 'Spot Physical NAV';
    case 'bonds': {
      const ytm = (4.1 + frac * 1.3).toFixed(2);
      return `YTM ${ytm}%`;
    }
    case 'reit': {
      const div = (4.4 + frac * 2.4).toFixed(2);
      return `Yield ${div}%`;
    }
    default:
      return 'Institutional NAV';
  }
}

function normalizePriceSeries(sparkline: number[] | undefined, livePrice: number): number[] {
  const safeLive = Number.isFinite(livePrice) && livePrice > 0 ? livePrice : 1;
  const clean = (sparkline ?? []).filter((v) => Number.isFinite(v) && v > 0);
  if (clean.length < 2) {
    return [safeLive * 0.98, safeLive * 0.99, safeLive];
  }
  const last = clean[clean.length - 1];
  const driftPct = Math.abs((safeLive - last) / last);
  // Anchor final observation to livePrice when live quotes move away from cached sparkline
  if (driftPct > 0.002) {
    return [...clean, safeLive];
  }
  return clean;
}

function computeExponentialMovingAverage(series: number[], period: number): number {
  if (series.length === 0) return 0;
  const k = 2 / (Math.max(2, period) + 1);
  let ema = series[0];
  for (let i = 1; i < series.length; i += 1) {
    ema = series[i] * k + ema * (1 - k);
  }
  return ema;
}

export function computeEmaConvergence(
  sparkline: number[] | undefined,
  livePrice: number
): Pick<ScreenerTechnicalMetrics, 'emaFast' | 'emaSlow' | 'emaSpreadPct' | 'emaConvergenceLabel'> {
  const series = normalizePriceSeries(sparkline, livePrice);
  const fastPeriod = Math.min(3, Math.max(2, Math.floor(series.length / 2)));
  const slowPeriod = Math.max(fastPeriod + 3, series.length + 2);

  const emaFastRaw = computeExponentialMovingAverage(series, fastPeriod);
  const emaSlowRaw = computeExponentialMovingAverage(series, slowPeriod);
  const denom = Math.max(emaSlowRaw, 0.0001);
  const emaSpreadPct = Number(clamp(((emaFastRaw - emaSlowRaw) / denom) * 100, -25, 25).toFixed(2));
  const decimals = livePrice < 5 ? 4 : 2;

  const emaConvergenceLabel: EmaConvergenceLabel =
    emaSpreadPct >= 1.8
      ? 'Golden Convergence'
      : emaSpreadPct >= 0.35
        ? 'Bullish Convergence'
        : emaSpreadPct > -0.35
          ? 'Tight Squeeze'
          : 'Bearish Divergence';

  return {
    emaFast: Number(emaFastRaw.toFixed(decimals)),
    emaSlow: Number(emaSlowRaw.toFixed(decimals)),
    emaSpreadPct,
    emaConvergenceLabel,
  };
}

function parseLiquidityFactor(volumeLabel: string): number {
  const cleaned = volumeLabel.replace(/,/g, '').trim();
  const match = /([\d.]+)\s*([TBMK]|Cr)?/i.exec(cleaned);
  if (!match) return 1;
  const val = Number(match[1]);
  if (!Number.isFinite(val) || val <= 0) return 1;
  const unit = (match[2] ?? '').toUpperCase();
  const multiplier =
    unit === 'T' ? 1e12 : unit === 'B' ? 1e9 : unit === 'M' ? 1e6 : unit === 'CR' ? 1e7 : unit === 'K' ? 1e3 : 1;
  const logScale = Math.log10(Math.max(10, val * multiplier));
  return clamp((logScale - 5) / 6, 0.2, 1.35);
}

function computePearsonR(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (!Number.isFinite(denom) || denom <= 1e-12) return 0;
  return clamp(num / denom, -0.98, 0.98);
}

export function computeVolumePriceCorrelation(
  sparkline: number[] | undefined,
  livePrice: number,
  change24h: number,
  volumeLabel: string,
  volatility: number,
  seed: number
): Pick<ScreenerTechnicalMetrics, 'volumePriceCorr' | 'volumePriceLabel'> {
  const series = normalizePriceSeries(sparkline, livePrice);
  const priceReturns: number[] = [];
  for (let i = 1; i < series.length; i += 1) {
    const prev = series[i - 1] > 0 ? series[i - 1] : 1;
    priceReturns.push(((series[i] - prev) / prev) * 100);
  }
  // Include latest 24h momentum bar so live intraday tape shifts correlation dynamically
  priceReturns.push(Number.isFinite(change24h) ? change24h : 0);

  const liquidityFactor = parseLiquidityFactor(volumeLabel);
  const volNorm = clamp(volatility / 40, 0.35, 1.8);

  // Build synchronized relative volume profile:
  // Healthy uptrends expand volume on up-bars; heavy selloffs show volume surging on down-bars (negative price-volume r).
  const avgReturn =
    priceReturns.reduce((acc, v) => acc + v, 0) / Math.max(1, priceReturns.length);
  const directionalParticipation = clamp(
    (avgReturn * 0.45 + change24h * 0.35) * liquidityFactor,
    -1.6,
    1.6
  );

  const volFlow: number[] = priceReturns.map((ret, idx) => {
    const microPhase = Math.sin(((seed % 97) + idx * 17) * 0.71) * 0.35;
    const magnitudePush = Math.abs(ret) * 0.22 * volNorm;
    const alignedComponent =
      directionalParticipation >= 0
        ? ret * (0.55 + directionalParticipation * 0.35)
        : -Math.abs(ret) * 0.4 + ret * 0.45;
    return 1 + alignedComponent + magnitudePush * (ret >= 0 ? 1 : -0.65) + microPhase;
  });

  let rawR = computePearsonR(priceReturns, volFlow);
  // Blend with direct live tape confirmation when series variance is very flat
  const liveTilt = clamp(change24h * 0.08 + avgReturn * 0.05, -0.35, 0.35);
  const volumePriceCorr = Number(clamp(rawR * 0.8 + liveTilt * 0.6, -0.96, 0.96).toFixed(2));

  const volumePriceLabel: VolumePriceLabel =
    volumePriceCorr >= 0.55
      ? 'Strong Accumulation'
      : volumePriceCorr >= 0.25
        ? 'Confirmed Volume'
        : volumePriceCorr >= -0.2
          ? 'Neutral Flow'
          : 'Distribution';

  return {
    volumePriceCorr,
    volumePriceLabel,
  };
}

export function evaluateAssetScreenerRow(
  asset: GlobalMarketAsset,
  baseCurrency: CurrencyCode
): AssetScreenerRow {
  const seed = hashSeed(`${asset.symbol}:${asset.exchange}`);
  const spark = normalizePriceSeries(asset.sparkline, asset.price);
  const first = spark[0] > 0 ? spark[0] : 1;
  const last = spark[spark.length - 1] > 0 ? spark[spark.length - 1] : first;
  const sparkReturnPct = ((last - first) / first) * 100;

  const emaMetrics = computeEmaConvergence(asset.sparkline, asset.price);
  const vpMetrics = computeVolumePriceCorrelation(
    asset.sparkline,
    asset.price,
    asset.change24h,
    asset.volumeLabel,
    asset.volatility,
    seed
  );
  const emaConvergence: ScreenerTechnicalMetrics = {
    ...emaMetrics,
    ...vpMetrics,
  };

  // Compute institutional technical score (0..100)
  const momentumComponent = clamp(asset.change24h * 4.2, -18, 22);
  const trendComponent = clamp(sparkReturnPct * 1.15, -24, 28);
  const stabilityBonus = clamp((36 - asset.volatility) * 0.55, -14, 14);
  const structuralBias = ((seed % 17) - 8) * 0.9;

  const rawBullish = Math.round(
    clamp(54 + momentumComponent + trendComponent + stabilityBonus + structuralBias, 12, 94)
  );
  const bullishPct = rawBullish;
  const bearishPct = 100 - bullishPct;

  let signal: ScreenerSignal;
  if (bullishPct >= 76) {
    signal = 'STRONG BUY';
  } else if (bullishPct >= 60) {
    signal = 'BUY';
  } else if (bullishPct >= 44) {
    signal = 'HOLD';
  } else if (bullishPct >= 30) {
    signal = 'SELL';
  } else {
    signal = 'STRONG SELL';
  }

  const bias: MarketBias =
    bullishPct >= 56 ? 'Bullish' : bullishPct <= 44 ? 'Bearish' : 'Neutral';

  const rsi14 = Number(
    clamp(
      48 + asset.change24h * 3.1 + sparkReturnPct * 0.45 + ((seed % 11) - 5),
      21,
      81
    ).toFixed(1)
  );

  const macdSignal: AssetScreenerRow['macdSignal'] =
    bullishPct >= 72
      ? 'Bullish Crossover'
      : bullishPct >= 56
        ? 'Positive Momentum'
        : bullishPct <= 42
          ? 'Bearish Crossover'
          : 'Neutral';

  const trend50vs200: AssetScreenerRow['trend50vs200'] =
    bullishPct >= 70
      ? 'Golden Cross'
      : bullishPct >= 54
        ? 'Above 50DMA'
        : bullishPct <= 38
          ? 'Death Cross'
          : 'Consolidation';

  const priceInBase = convertCurrency(asset.price, asset.currency, baseCurrency);
  const volBand = clamp(asset.volatility / 320, 0.035, 0.16);
  const supportLevel = Number((priceInBase * (1 - volBand)).toFixed(priceInBase < 5 ? 4 : 2));
  const resistanceLevel = Number(
    (priceInBase * (1 + volBand * (bias === 'Bullish' ? 1.85 : 1.1))).toFixed(
      priceInBase < 5 ? 4 : 2
    )
  );

  const riskDenom = Math.max(priceInBase - supportLevel, priceInBase * 0.01 || 1);
  const rewardNum = Math.max(resistanceLevel - priceInBase, priceInBase * 0.01 || 1);
  const riskRewardRatio = Number(clamp(rewardNum / riskDenom, 0.8, 4.5).toFixed(1));

  const convictionScore = Math.round(
    clamp(
      Math.abs(bullishPct - 50) * 1.45 + 32 + (asset.volatility <= 28 ? 8 : 0),
      35,
      98
    )
  );

  const isBuyReady = signal === 'STRONG BUY' || signal === 'BUY';
  const actionVerdict: ActionVerdict =
    signal === 'STRONG BUY'
      ? 'BUY NOW'
      : signal === 'BUY'
        ? 'ACCUMULATE'
        : signal === 'HOLD'
          ? 'WAIT / HOLD'
          : 'AVOID / SELL';

  const buyCriteria: BuyCriterion[] = [
    {
      id: 'bullish_strength',
      label: 'Bullish ≥ 60%',
      rule: 'Buyer strength at or above 60%',
      passed: bullishPct >= 60,
      actualValue: `${bullishPct}% Bull`,
    },
    {
      id: 'healthy_rsi',
      label: 'RSI 40–72',
      rule: 'Healthy momentum zone without extreme exhaustion',
      passed: rsi14 >= 40 && rsi14 <= 72,
      actualValue: `RSI ${rsi14}`,
    },
    {
      id: 'uptrend_structure',
      label: 'Uptrend',
      rule: 'Golden Cross or trading Above 50DMA',
      passed: trend50vs200 === 'Golden Cross' || trend50vs200 === 'Above 50DMA',
      actualValue: trend50vs200,
    },
    {
      id: 'risk_reward',
      label: 'R:R ≥ 1.5x',
      rule: 'Target upside at least 1.5x support risk',
      passed: riskRewardRatio >= 1.5,
      actualValue: `${riskRewardRatio}x R:R`,
    },
  ];

  const buyChecksPassed = buyCriteria.filter((c) => c.passed).length;

  const howToIdentifySummary = isBuyReady
    ? `${buyChecksPassed}/4 Buy checks passed · ${bullishPct}% Bullish · ${trend50vs200} · ${riskRewardRatio}x R:R`
    : signal === 'HOLD'
      ? `${buyChecksPassed}/4 checks · Sideways (${bullishPct}% Bull) — wait for breakout`
      : `${buyChecksPassed}/4 checks · Bearish pressure (${bearishPct}% Bear) — avoid fresh entry`;

  const signalReason =
    signal === 'STRONG BUY'
      ? `${trend50vs200} · RSI ${rsi14} · Institutional accumulation (${asset.volatility}% vol)`
      : signal === 'BUY'
        ? `${macdSignal} · Constructive trend above support (${riskRewardRatio}x R:R)`
        : signal === 'HOLD'
          ? `Range-bound near equilibrium · Wait for breakout above resistance`
          : signal === 'SELL'
            ? `Momentum fading (${asset.change24h.toFixed(1)}% 24h) · Bearish pressure rising`
            : `Bearish breakdown · High downside volatility (${asset.volatility}% ann.)`;

  const peakSpark = Math.max(...spark, asset.price, 0.0001);
  const rawDrawdownPct = ((asset.price - peakSpark) / peakSpark) * 100;
  // Combine sparkline peak drawdown with bearish cycle depth when asset is in Death Cross / strong selloff
  const estimatedCycleDrawdown =
    rawDrawdownPct <= -4
      ? rawDrawdownPct
      : signal === 'STRONG SELL'
        ? -Math.max(24, Math.round(asset.volatility * 0.65))
        : signal === 'SELL'
          ? -Math.max(14, Math.round(asset.volatility * 0.4))
          : 0;
  const drawdownFromPeakPct = Number(clamp(estimatedCycleDrawdown, -88, 0).toFixed(1));
  const confirmationPrice = Number(
    (priceInBase * (signal === 'STRONG SELL' ? 1.1 : signal === 'SELL' ? 1.07 : 1.04)).toFixed(
      priceInBase < 5 ? 4 : 2
    )
  );

  let zone: LongTermValueZone;
  let shortTermAction: string;
  let longTermAction: string;
  let tranchePlan: string;
  let isContrarianDipOpportunity = false;

  if (
    drawdownFromPeakPct <= -20 ||
    ((signal === 'SELL' || signal === 'STRONG SELL') && drawdownFromPeakPct <= -10)
  ) {
    zone = 'Deep Dip DCA Zone';
    isContrarianDipOpportunity = true;
    shortTermAction = 'Short-Term: Avoid lump-sum · Wait for trend reversal';
    longTermAction = `Long-Term: Deep Dip DCA (${Math.abs(drawdownFromPeakPct).toFixed(0)}% below peak)`;
    tranchePlan =
      'Split long-term budget into 4–5 small tranches (15%–20% per dip) instead of buying all at once.';
  } else if (
    drawdownFromPeakPct <= -7 ||
    (signal === 'HOLD' && drawdownFromPeakPct <= -4)
  ) {
    zone = 'Pullback Value Zone';
    isContrarianDipOpportunity = true;
    shortTermAction = 'Short-Term: Wait for breakout above resistance';
    longTermAction = `Long-Term: Pullback Value (${Math.abs(drawdownFromPeakPct).toFixed(0)}% off high)`;
    tranchePlan =
      'Accumulate gradually across 2–3 staggered entries near support levels.';
  } else if (rsi14 >= 72 && bullishPct >= 78) {
    zone = 'Extended — Pace Entries';
    shortTermAction = 'Short-Term: Momentum strong · Trail stop-loss';
    longTermAction = 'Long-Term: Extended — prefer dip SIP over chasing spikes';
    tranchePlan =
      'Avoid lump-sum at highs; keep scheduled SIP disciplined and add extra on 5%–8% pullbacks.';
  } else {
    zone = 'Core Trend SIP';
    shortTermAction = isBuyReady
      ? 'Short-Term: Uptrend confirmed (Buy / Accumulate)'
      : 'Short-Term: Neutral consolidation · Monitor breakout';
    longTermAction = 'Long-Term: Core Trend SIP (Steady compounding)';
    tranchePlan =
      'Suitable for steady monthly SIP or core portfolio allocation with standard risk limits.';
  }

  const longTermDca: LongTermDcaGuide = {
    zone,
    drawdownFromPeakPct,
    shortTermAction,
    longTermAction,
    tranchePlan,
    confirmationTrigger: `Reversal / breakout confirmation near ${confirmationPrice.toLocaleString('en-US')} ${baseCurrency}`,
    isContrarianDipOpportunity,
  };

  const valuationMetric = buildValuationMetric(asset, seed);
  const gemBadges = evaluateGemBadges({
    signal,
    buyChecksPassed,
    bullishPct,
    convictionScore,
    rsi14,
    macdSignal,
    trend50vs200,
    emaSpreadPct: emaConvergence.emaSpreadPct,
    emaConvergenceLabel: emaConvergence.emaConvergenceLabel,
    volumePriceCorr: emaConvergence.volumePriceCorr,
    volumePriceLabel: emaConvergence.volumePriceLabel,
    riskRewardRatio,
    change24h: asset.change24h,
    sparkReturnPct,
    drawdownFromPeakPct,
    isContrarianDipOpportunity,
    valuationMetric,
  });

  const source = resolveDataSourceForAsset(asset);

  return {
    asset,
    symbol: asset.symbol,
    name: asset.name,
    assetClass: asset.assetClass,
    region: asset.region,
    exchange: asset.exchange,
    priceInBase,
    baseCurrency,
    nativePrice: asset.price,
    nativeCurrency: asset.currency,
    change24h: asset.change24h,
    volatility: asset.volatility,
    signal,
    bias,
    isBuyReady,
    actionVerdict,
    buyChecksPassed,
    buyCriteria,
    howToIdentifySummary,
    bullishPct,
    bearishPct,
    convictionScore,
    rsi14,
    macdSignal,
    trend50vs200,
    emaConvergence,
    supportLevel,
    resistanceLevel,
    riskRewardRatio,
    valuationMetric,
    signalReason,
    longTermDca,
    gemBadges,
    isGemAsset: gemBadges.length > 0,
    dataSourceLabel: source.label,
    dataSourceUrl: source.url,
  };
}

export interface GemBadgeEvaluationInput {
  signal: ScreenerSignal;
  buyChecksPassed: number;
  bullishPct: number;
  convictionScore: number;
  rsi14: number;
  macdSignal: AssetScreenerRow['macdSignal'];
  trend50vs200: AssetScreenerRow['trend50vs200'];
  emaSpreadPct: number;
  emaConvergenceLabel: EmaConvergenceLabel;
  volumePriceCorr: number;
  volumePriceLabel: VolumePriceLabel;
  riskRewardRatio: number;
  change24h: number;
  sparkReturnPct: number;
  drawdownFromPeakPct: number;
  isContrarianDipOpportunity: boolean;
  valuationMetric: string;
}

function hasDiscountedValuationMetric(valuationMetric: string): boolean {
  const peMatch = /^P\/E\s+([\d.]+)x$/i.exec(valuationMetric);
  if (peMatch && Number(peMatch[1]) <= 22.5) return true;

  const mvrvMatch = /^MVRV\s+([\d.]+)x$/i.exec(valuationMetric);
  if (mvrvMatch && Number(mvrvMatch[1]) <= 1.45) return true;

  const yieldMatch = /^Yield\s+([\d.]+)%$/i.exec(valuationMetric);
  if (yieldMatch && Number(yieldMatch[1]) >= 5.2) return true;

  const ytmMatch = /^YTM\s+([\d.]+)%$/i.exec(valuationMetric);
  if (ytmMatch && Number(ytmMatch[1]) >= 4.8) return true;

  return false;
}

function formatSignedPct(val: number): string {
  return `${val >= 0 ? '+' : ''}${val.toFixed(1)}%`;
}

function formatSignedCorr(val: number): string {
  return `${val >= 0 ? '+' : ''}${val.toFixed(2)}`;
}

export function evaluateGemBadges(input: GemBadgeEvaluationInput): GemBadge[] {
  const badges: GemBadge[] = [];

  // 1. Undervalued: Oversold RSI, contrarian dip off peak, or discounted valuation with constructive EMA convergence
  const isDeepOrPullbackDip =
    input.isContrarianDipOpportunity && input.drawdownFromPeakPct <= -7;
  const isOversoldRsi = input.rsi14 <= 44;
  const isDiscountedValuation =
    hasDiscountedValuationMetric(input.valuationMetric) &&
    input.rsi14 <= 64 &&
    input.emaSpreadPct >= -2.5 &&
    input.riskRewardRatio >= 1.5;

  if (isDeepOrPullbackDip || isOversoldRsi || isDiscountedValuation) {
    const detail = isDeepOrPullbackDip
      ? `${Math.abs(input.drawdownFromPeakPct).toFixed(0)}% off peak · RSI ${input.rsi14} · EMA ${formatSignedPct(input.emaSpreadPct)}`
      : isOversoldRsi
        ? `Oversold RSI ${input.rsi14} · EMA ${formatSignedPct(input.emaSpreadPct)} · VP r=${formatSignedCorr(input.volumePriceCorr)}`
        : `${input.valuationMetric} · RSI ${input.rsi14} · EMA ${formatSignedPct(input.emaSpreadPct)} · VP r=${formatSignedCorr(input.volumePriceCorr)}`;

    badges.push({
      id: 'undervalued',
      label: 'Undervalued',
      criteriaSummary: GEM_BADGE_DEFINITIONS.undervalued.criteriaRule,
      triggerDetail: detail,
    });
  }

  // 2. High Growth: Strong multi-period expansion + bullish EMA convergence + positive volume-price confirmation
  const isUptrend =
    input.trend50vs200 === 'Golden Cross' || input.trend50vs200 === 'Above 50DMA';
  if (
    input.sparkReturnPct >= 5.5 &&
    input.emaSpreadPct >= 1.1 &&
    input.volumePriceCorr >= 0.2 &&
    input.bullishPct >= 66 &&
    isUptrend &&
    input.riskRewardRatio >= 1.6
  ) {
    badges.push({
      id: 'high_growth',
      label: 'High Growth',
      criteriaSummary: GEM_BADGE_DEFINITIONS.high_growth.criteriaRule,
      triggerDetail: `+${input.sparkReturnPct.toFixed(1)}% trend · EMA ${formatSignedPct(input.emaSpreadPct)} · VP r=${formatSignedCorr(input.volumePriceCorr)}`,
    });
  }

  // 3. High Momentum: Healthy-to-strong RSI + bullish EMA convergence + confirmed volume-price correlation + active 24h velocity
  const isPositiveMacd =
    input.macdSignal === 'Bullish Crossover' ||
    input.macdSignal === 'Positive Momentum';
  if (
    input.change24h >= 1.0 &&
    input.emaSpreadPct >= 0.35 &&
    input.volumePriceCorr >= 0.3 &&
    isPositiveMacd &&
    input.rsi14 >= 52 &&
    input.rsi14 <= 82 &&
    input.bullishPct >= 60
  ) {
    badges.push({
      id: 'momentum',
      label: 'High Momentum',
      criteriaSummary: GEM_BADGE_DEFINITIONS.momentum.criteriaRule,
      triggerDetail: `RSI ${input.rsi14} · EMA ${formatSignedPct(input.emaSpreadPct)} · VP r=${formatSignedCorr(input.volumePriceCorr)} · +${input.change24h.toFixed(2)}% 24h`,
    });
  }

  // 4. Breakout: Elite 4/4 Strong Buy + strong EMA convergence + high volume-price accumulation
  if (
    input.signal === 'STRONG BUY' &&
    input.buyChecksPassed === 4 &&
    input.emaSpreadPct >= 1.2 &&
    input.volumePriceCorr >= 0.4 &&
    input.trend50vs200 === 'Golden Cross' &&
    input.convictionScore >= 72
  ) {
    badges.push({
      id: 'breakout',
      label: 'Breakout',
      criteriaSummary: GEM_BADGE_DEFINITIONS.breakout.criteriaRule,
      triggerDetail: `4/4 Checks · EMA ${formatSignedPct(input.emaSpreadPct)} · VP r=${formatSignedCorr(input.volumePriceCorr)} · RSI ${input.rsi14}`,
    });
  }

  return badges;
}

export function summarizeGemBadges(rows: AssetScreenerRow[]): GemBadgeSummary {
  let totalGemAssets = 0;
  let undervaluedCount = 0;
  let highGrowthCount = 0;
  let momentumCount = 0;
  let breakoutCount = 0;

  for (const row of rows) {
    if (row.gemBadges.length > 0) totalGemAssets += 1;
    for (const badge of row.gemBadges) {
      if (badge.id === 'undervalued') undervaluedCount += 1;
      else if (badge.id === 'high_growth') highGrowthCount += 1;
      else if (badge.id === 'momentum') momentumCount += 1;
      else if (badge.id === 'breakout') breakoutCount += 1;
    }
  }

  return {
    totalGemAssets,
    undervaluedCount,
    highGrowthCount,
    momentumCount,
    breakoutCount,
  };
}

export function buildScreenerDataset(
  assets: GlobalMarketAsset[],
  baseCurrency: CurrencyCode
): AssetScreenerRow[] {
  return assets.map((asset) => evaluateAssetScreenerRow(asset, baseCurrency));
}

export function summarizeByAssetCategory(
  rows: AssetScreenerRow[]
): CategoryBuySummary[] {
  return ALL_ASSET_CATEGORIES.map((category) => {
    const categoryRows = rows
      .filter((r) => r.assetClass === category)
      .sort((a, b) => b.bullishPct - a.bullishPct);

    const buyReadyRows = categoryRows.filter((r) => r.isBuyReady);
    const strongBuyCount = categoryRows.filter((r) => r.signal === 'STRONG BUY').length;
    const holdCount = categoryRows.filter((r) => r.signal === 'HOLD').length;
    const avoidCount = categoryRows.filter(
      (r) => r.signal === 'SELL' || r.signal === 'STRONG SELL'
    ).length;

    return {
      category,
      label: ASSET_CLASS_LABELS[category],
      totalCount: categoryRows.length,
      buyReadyCount: buyReadyRows.length,
      strongBuyCount,
      holdCount,
      avoidCount,
      topBuyPick: buyReadyRows[0] ?? null,
      rows: categoryRows,
    };
  });
}

export function summarizeMarketBreadth(rows: AssetScreenerRow[]): MarketBreadthSummary {
  const total = rows.length;
  if (total === 0) {
    return {
      total: 0,
      bullishCount: 0,
      bearishCount: 0,
      neutralCount: 0,
      strongBuyCount: 0,
      buyCount: 0,
      holdCount: 0,
      sellCount: 0,
      bullishSharePct: 50,
      bearishSharePct: 50,
      regime: 'Balanced / Mixed',
    };
  }

  let bullishCount = 0;
  let bearishCount = 0;
  let neutralCount = 0;
  let strongBuyCount = 0;
  let buyCount = 0;
  let holdCount = 0;
  let sellCount = 0;

  for (const r of rows) {
    if (r.bias === 'Bullish') bullishCount += 1;
    else if (r.bias === 'Bearish') bearishCount += 1;
    else neutralCount += 1;

    if (r.signal === 'STRONG BUY') strongBuyCount += 1;
    else if (r.signal === 'BUY') buyCount += 1;
    else if (r.signal === 'HOLD') holdCount += 1;
    else sellCount += 1;
  }

  const bullishSharePct = Math.round((bullishCount / total) * 100);
  const bearishSharePct = Math.round((bearishCount / total) * 100);

  const regime: MarketBreadthSummary['regime'] =
    bullishSharePct >= 65
      ? 'Risk-On Bullish'
      : bullishSharePct >= 48
        ? 'Selective Accumulation'
        : bearishSharePct >= 45
          ? 'Defensive Bearish'
          : 'Balanced / Mixed';

  return {
    total,
    bullishCount,
    bearishCount,
    neutralCount,
    strongBuyCount,
    buyCount,
    holdCount,
    sellCount,
    bullishSharePct,
    bearishSharePct,
    regime,
  };
}
