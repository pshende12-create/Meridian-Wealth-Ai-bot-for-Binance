import type { CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency } from './finance';

export type AssetChartTimeframe = '1m' | '1H' | '1D' | '1W' | '1M' | '1Y' | 'ALL';

export const ASSET_CHART_TIMEFRAMES: {
  id: AssetChartTimeframe;
  label: string;
  fullLabel: string;
}[] = [
  { id: '1m', label: '1m', fullLabel: 'Minute' },
  { id: '1H', label: '1H', fullLabel: 'Hourly' },
  { id: '1D', label: '1D', fullLabel: 'Daily' },
  { id: '1W', label: '1W', fullLabel: 'Weekly' },
  { id: '1M', label: '1M', fullLabel: 'Monthly' },
  { id: '1Y', label: '1Y', fullLabel: '1 Year' },
  { id: 'ALL', label: 'ALL', fullLabel: 'All-Time' },
];

export interface AssetChartPoint {
  label: string;
  price: number;
  open: number;
  high: number;
  low: number;
  close: number;
  sma: number;
  ema9: number;
  ema21: number;
  sma50: number;
  bbUpper: number;
  bbMid: number;
  bbLower: number;
  vwap: number;
  rsi14: number;
  macd: number;
  macdSignal: number;
  macdHist: number;
  volumeIndex: number;
  isUp: boolean;
  signalMarker: 'BUY' | 'SELL' | null;
}

export interface PivotLevels {
  r2: number;
  r1: number;
  pivot: number;
  s1: number;
  s2: number;
}

export interface FibonacciLevels {
  fib236: number;
  fib382: number;
  fib500: number;
  fib618: number;
}

export interface AssetChartSummary {
  timeframe: AssetChartTimeframe;
  currency: CurrencyCode;
  openPrice: number;
  currentPrice: number;
  highPrice: number;
  lowPrice: number;
  changeValue: number;
  changePct: number;
  supportPrice: number;
  resistancePrice: number;
  recommendedEntryLow: number;
  recommendedEntryHigh: number;
  recommendedStopLoss: number;
  recommendedTarget: number;
  recommendedTarget2: number;
  trendSignal: 'Strong Uptrend' | 'Steady Accumulation' | 'Consolidation' | 'Dip Opportunity';
  latestRsi14: number;
  latestMacd: number;
  latestMacdSignal: number;
  macdState: 'Bullish Momentum' | 'Bullish Crossover' | 'Neutral' | 'Bearish Pressure';
  bollingerPctB: number;
  atrPct: number;
  volumeTrend: 'Accumulation Surge' | 'Above Average' | 'Balanced' | 'Light';
  pivots: PivotLevels;
  fibonacci: FibonacciLevels;
  points: AssetChartPoint[];
}

function hashSymbol(symbol: string): number {
  let h = 2166136261;
  for (let i = 0; i < symbol.length; i++) {
    h ^= symbol.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function deterministicWave(seed: number, index: number): number {
  const a = Math.sin((seed % 97) * 0.31 + index * 0.63) * 0.55;
  const b = Math.cos((seed % 53) * 0.47 + index * 1.28) * 0.3;
  const c = Math.sin((seed % 29) * 0.83 + index * 2.09) * 0.15;
  return a + b + c;
}

function roundPrice(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (val < 1) return Number(val.toFixed(4));
  if (val < 5000) return Number(val.toFixed(2));
  return Math.round(val);
}

interface TimeframeConfig {
  pointCount: number;
  volScale: number;
  driftMultiplier: number;
  labels: (index: number, total: number, inceptionYear: number) => string;
}

const TIMEFRAME_CONFIGS: Record<AssetChartTimeframe, TimeframeConfig> = {
  '1m': {
    pointCount: 32,
    volScale: 0.0024,
    driftMultiplier: 0.08,
    labels: (i, n) => {
      const minsAgo = n - 1 - i;
      return minsAgo === 0 ? 'Now' : `-${minsAgo}m`;
    },
  },
  '1H': {
    pointCount: 32,
    volScale: 0.009,
    driftMultiplier: 0.35,
    labels: (i, n) => {
      const hrsAgo = n - 1 - i;
      return hrsAgo === 0 ? 'Now' : `-${hrsAgo}h`;
    },
  },
  '1D': {
    pointCount: 32,
    volScale: 0.017,
    driftMultiplier: 1.0,
    labels: (i, n) => {
      if (i === n - 1) return 'Now';
      const hour = Math.round((i / (n - 1)) * 23);
      return `${String(hour).padStart(2, '0')}:00`;
    },
  },
  '1W': {
    pointCount: 28,
    volScale: 0.036,
    driftMultiplier: 2.2,
    labels: (i, n) => {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      if (i === n - 1) return 'Today';
      const dayIdx = Math.floor(i / 4) % 7;
      const slot = i % 4;
      const tags = ['09h', '13h', '17h', '21h'];
      return `${days[dayIdx]} ${tags[slot]}`;
    },
  },
  '1M': {
    pointCount: 30,
    volScale: 0.075,
    driftMultiplier: 4.5,
    labels: (i, n) => {
      if (i === n - 1) return 'Today';
      const daysAgo = Math.round(((n - 1 - i) / (n - 1)) * 30);
      return `-${daysAgo}d`;
    },
  },
  '1Y': {
    pointCount: 26,
    volScale: 0.18,
    driftMultiplier: 12.0,
    labels: (i, n) => {
      const months = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
      if (i === n - 1) return 'Now';
      const mIdx = Math.floor((i / (n - 1)) * 12) % 12;
      return i % 2 === 0 ? months[mIdx] : `${months[mIdx]} 15`;
    },
  },
  ALL: {
    pointCount: 28,
    volScale: 0.34,
    driftMultiplier: 28.0,
    labels: (i, n, inceptionYear) => {
      if (i === n - 1) return '2026';
      const startYear = Math.max(1980, Math.min(2023, inceptionYear || 2015));
      const span = Math.max(2, 2026 - startYear);
      const yr = Math.round(startYear + (i / (n - 1)) * span);
      return String(yr);
    },
  },
};

function computeEmaSeries(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out: number[] = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function computeRsiSeries(values: number[], period = 14): number[] {
  if (values.length === 0) return [];
  const out: number[] = [50];
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i < values.length; i += 1) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    if (i <= period) {
      avgGain = (avgGain * (i - 1) + gain) / i;
      avgLoss = (avgLoss * (i - 1) + loss) / i;
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }

    if (avgLoss === 0 && avgGain === 0) {
      out.push(50);
    } else if (avgLoss === 0) {
      out.push(82);
    } else {
      const rs = avgGain / avgLoss;
      const rsi = 100 - 100 / (1 + rs);
      out.push(Number(Math.max(8, Math.min(92, rsi)).toFixed(1)));
    }
  }
  return out;
}

export function buildAssetTimeframeChart(
  asset: GlobalMarketAsset,
  timeframe: AssetChartTimeframe,
  displayCurrency: CurrencyCode
): AssetChartSummary {
  const currentPrice =
    asset.price > 0
      ? convertCurrency(asset.price, asset.currency, displayCurrency)
      : 0;

  if (currentPrice <= 0) {
    return {
      timeframe,
      currency: displayCurrency,
      openPrice: 0,
      currentPrice: 0,
      highPrice: 0,
      lowPrice: 0,
      changeValue: 0,
      changePct: 0,
      supportPrice: 0,
      resistancePrice: 0,
      recommendedEntryLow: 0,
      recommendedEntryHigh: 0,
      recommendedStopLoss: 0,
      recommendedTarget: 0,
      recommendedTarget2: 0,
      trendSignal: 'Consolidation',
      latestRsi14: 50,
      latestMacd: 0,
      latestMacdSignal: 0,
      macdState: 'Neutral',
      bollingerPctB: 50,
      atrPct: 0,
      volumeTrend: 'Balanced',
      pivots: { r2: 0, r1: 0, pivot: 0, s1: 0, s2: 0 },
      fibonacci: { fib236: 0, fib382: 0, fib500: 0, fib618: 0 },
      points: [],
    };
  }

  const cfg = TIMEFRAME_CONFIGS[timeframe];
  const seed = hashSymbol(`${asset.symbol}:${timeframe}`);
  const volFactor = Math.max(0.1, Math.min(0.95, (asset.volatility || 24) / 100));

  // Calibrate total period return realistically from 24h momentum + long-term growth bias
  const clamped24h = Math.max(-8, Math.min(8, asset.change24h || 0));
  let totalReturnRatio: number;
  if (timeframe === '1m') {
    totalReturnRatio = (clamped24h / 100) * 0.06;
  } else if (timeframe === '1H') {
    totalReturnRatio = (clamped24h / 100) * 0.25;
  } else if (timeframe === '1D') {
    totalReturnRatio = clamped24h / 100;
  } else if (timeframe === '1W') {
    totalReturnRatio = Math.max(-0.18, Math.min(0.24, (clamped24h / 100) * 2.1 + 0.012));
  } else if (timeframe === '1M') {
    totalReturnRatio = Math.max(-0.28, Math.min(0.42, (clamped24h / 100) * 3.8 + 0.035));
  } else if (timeframe === '1Y') {
    const baseAnnual =
      asset.assetClass === 'crypto'
        ? 0.42
        : asset.assetClass === 'stocks'
          ? 0.22
          : asset.assetClass === 'etf'
            ? 0.16
            : 0.11;
    totalReturnRatio = Math.max(-0.35, Math.min(1.6, baseAnnual + (clamped24h / 100) * 4.5));
  } else {
    const years = Math.max(2, 2026 - Math.max(1985, asset.inceptionYear || 2015));
    const annualCompound =
      asset.assetClass === 'crypto' ? 0.48 : asset.assetClass === 'stocks' ? 0.15 : 0.1;
    const rawMultiple = Math.min(18, Math.pow(1 + annualCompound, Math.min(years, 16)));
    totalReturnRatio = rawMultiple - 1;
  }

  const openPriceRaw = currentPrice / Math.max(0.15, 1 + totalReturnRatio);
  const rawCloses: number[] = [];
  const n = cfg.pointCount;

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    if (i === 0) {
      rawCloses.push(openPriceRaw);
      continue;
    }
    if (i === n - 1) {
      rawCloses.push(currentPrice);
      continue;
    }
    const baseline =
      timeframe === 'ALL' || timeframe === '1Y'
        ? openPriceRaw * Math.pow(currentPrice / openPriceRaw, t)
        : openPriceRaw + (currentPrice - openPriceRaw) * t;

    const envelope = Math.sin(t * Math.PI);
    const wave = deterministicWave(seed, i) * cfg.volScale * (0.55 + volFactor) * envelope;
    rawCloses.push(Math.max(currentPrice * 0.05, baseline * (1 + wave)));
  }

  // Technical indicator series
  const ema9Series = computeEmaSeries(rawCloses, 9);
  const ema12Series = computeEmaSeries(rawCloses, 12);
  const ema21Series = computeEmaSeries(rawCloses, 21);
  const ema26Series = computeEmaSeries(rawCloses, 26);
  const macdLine = rawCloses.map((_, idx) => ema12Series[idx] - ema26Series[idx]);
  const macdSignalSeries = computeEmaSeries(macdLine, 9);
  const rsiSeries = computeRsiSeries(rawCloses, 14);

  // Build OHLC + Bollinger + VWAP + Volume + Swing Buy/Sell markers
  let cumulativePv = 0;
  let cumulativeVol = 0;
  let minCloseIdx = 1;
  let maxCloseIdx = 1;
  for (let i = 2; i < n - 2; i += 1) {
    if (rawCloses[i] < rawCloses[minCloseIdx]) minCloseIdx = i;
    if (rawCloses[i] > rawCloses[maxCloseIdx]) maxCloseIdx = i;
  }

  const points: AssetChartPoint[] = rawCloses.map((closeRaw, idx) => {
    const openRaw = idx === 0 ? closeRaw * 0.998 : rawCloses[idx - 1];
    const wickAmp = Math.max(
      closeRaw * 0.0025,
      Math.abs(closeRaw - openRaw) * (0.45 + Math.abs(deterministicWave(seed + 19, idx)) * 0.65) +
        closeRaw * cfg.volScale * 0.16
    );
    const highRaw = Math.max(openRaw, closeRaw) + wickAmp * 0.6;
    const lowRaw = Math.max(closeRaw * 0.05, Math.min(openRaw, closeRaw) - wickAmp * 0.55);

    // Bollinger Bands (rolling window up to 12 points for crisp band dynamics)
    const bbWindowStart = Math.max(0, idx - 11);
    const bbSlice = rawCloses.slice(bbWindowStart, idx + 1);
    const bbMean = bbSlice.reduce((s, v) => s + v, 0) / bbSlice.length;
    const bbVariance =
      bbSlice.reduce((s, v) => s + (v - bbMean) ** 2, 0) / Math.max(1, bbSlice.length);
    const bbStd = Math.max(Math.sqrt(bbVariance), bbMean * cfg.volScale * 0.25);

    // SMA 50 proxy (wider rolling mean)
    const sma50Start = Math.max(0, idx - 18);
    const sma50Slice = rawCloses.slice(sma50Start, idx + 1);
    const sma50Raw = sma50Slice.reduce((s, v) => s + v, 0) / sma50Slice.length;

    // SMA short (5-bar)
    const smaStart = Math.max(0, idx - 4);
    const smaSlice = rawCloses.slice(smaStart, idx + 1);
    const smaRaw = smaSlice.reduce((s, v) => s + v, 0) / smaSlice.length;

    const momentumVolBoost = Math.min(45, (Math.abs(closeRaw - openRaw) / Math.max(0.0001, openRaw)) * 900);
    const volumeIndex = Math.round(
      38 + Math.abs(deterministicWave(seed + 11, idx)) * 46 + momentumVolBoost
    );

    const typicalPrice = (highRaw + lowRaw + closeRaw) / 3;
    cumulativePv += typicalPrice * volumeIndex;
    cumulativeVol += volumeIndex;
    const vwapRaw = cumulativeVol > 0 ? cumulativePv / cumulativeVol : closeRaw;

    const macdScale = currentPrice > 0 ? (100 / currentPrice) : 1;
    const macdNormalized = Number((macdLine[idx] * macdScale).toFixed(3));
    const macdSigNormalized = Number((macdSignalSeries[idx] * macdScale).toFixed(3));
    const macdHistNormalized = Number((macdNormalized - macdSigNormalized).toFixed(3));

    const openRounded = roundPrice(openRaw);
    const closeRounded = roundPrice(closeRaw);
    const highRounded = Math.max(openRounded, closeRounded, roundPrice(highRaw));
    const lowRounded = Math.min(openRounded, closeRounded, roundPrice(lowRaw));

    const signalMarker: 'BUY' | 'SELL' | null =
      idx === minCloseIdx ? 'BUY' : idx === maxCloseIdx && maxCloseIdx !== minCloseIdx ? 'SELL' : null;

    return {
      label: cfg.labels(idx, n, asset.inceptionYear),
      price: closeRounded,
      open: openRounded,
      high: highRounded,
      low: lowRounded,
      close: closeRounded,
      sma: roundPrice(smaRaw),
      ema9: roundPrice(ema9Series[idx]),
      ema21: roundPrice(ema21Series[idx]),
      sma50: roundPrice(sma50Raw),
      bbUpper: roundPrice(bbMean + 1.85 * bbStd),
      bbMid: roundPrice(bbMean),
      bbLower: roundPrice(Math.max(closeRaw * 0.05, bbMean - 1.85 * bbStd)),
      vwap: roundPrice(vwapRaw),
      rsi14: rsiSeries[idx] ?? 50,
      macd: macdNormalized,
      macdSignal: macdSigNormalized,
      macdHist: macdHistNormalized,
      volumeIndex,
      isUp: closeRounded >= openRounded,
      signalMarker,
    };
  });

  const openPrice = points[0].open;
  const highPrice = Math.max(...points.map((p) => p.high));
  const lowPrice = Math.min(...points.map((p) => p.low));
  const changeValue = roundPrice(Math.abs(currentPrice - openPrice)) * (currentPrice >= openPrice ? 1 : -1);
  const changePct =
    openPrice > 0 ? Number((((currentPrice - openPrice) / openPrice) * 100).toFixed(2)) : 0;

  const spread = Math.max(currentPrice * 0.015, highPrice - lowPrice);
  const supportPrice = roundPrice(Math.max(lowPrice * 0.995, currentPrice - spread * 0.35));
  const resistancePrice = roundPrice(Math.max(highPrice * 1.005, currentPrice + spread * 0.38));
  const recommendedEntryLow = roundPrice(currentPrice * (1 - Math.min(0.045, volFactor * 0.08)));
  const recommendedEntryHigh = roundPrice(currentPrice * 1.008);
  const recommendedStopLoss = roundPrice(
    currentPrice * (1 - Math.min(0.12, Math.max(0.035, volFactor * 0.21)))
  );
  const recommendedTarget = roundPrice(
    currentPrice * (1 + Math.min(0.28, Math.max(0.065, volFactor * 0.38)))
  );
  const recommendedTarget2 = roundPrice(
    currentPrice * (1 + Math.min(0.52, Math.max(0.12, volFactor * 0.68)))
  );

  const lastPt = points[points.length - 1];
  const prevPt = points[Math.max(0, points.length - 2)];
  const bbSpan = Math.max(0.0001, lastPt.bbUpper - lastPt.bbLower);
  const bollingerPctB = Number(
    Math.max(0, Math.min(100, ((lastPt.close - lastPt.bbLower) / bbSpan) * 100)).toFixed(1)
  );

  // Average True Range % across recent bars
  const recentBars = points.slice(-10);
  const avgRange =
    recentBars.reduce((sum, p) => sum + (p.high - p.low), 0) / Math.max(1, recentBars.length);
  const atrPct = Number(((avgRange / Math.max(0.0001, currentPrice)) * 100).toFixed(2));

  // Classic Floor Pivot Points
  const pivotRaw = (highPrice + lowPrice + currentPrice) / 3;
  const pivots: PivotLevels = {
    r2: roundPrice(pivotRaw + (highPrice - lowPrice)),
    r1: roundPrice(2 * pivotRaw - lowPrice),
    pivot: roundPrice(pivotRaw),
    s1: roundPrice(2 * pivotRaw - highPrice),
    s2: roundPrice(pivotRaw - (highPrice - lowPrice)),
  };

  // Fibonacci Retracement Levels
  const rangeSpan = Math.max(0.0001, highPrice - lowPrice);
  const fibonacci: FibonacciLevels = {
    fib236: roundPrice(highPrice - rangeSpan * 0.236),
    fib382: roundPrice(highPrice - rangeSpan * 0.382),
    fib500: roundPrice(highPrice - rangeSpan * 0.5),
    fib618: roundPrice(highPrice - rangeSpan * 0.618),
  };

  const avgVol = points.reduce((s, p) => s + p.volumeIndex, 0) / Math.max(1, points.length);
  const recentVol =
    points.slice(-4).reduce((s, p) => s + p.volumeIndex, 0) / Math.min(4, points.length);
  const volumeTrend: AssetChartSummary['volumeTrend'] =
    recentVol > avgVol * 1.18
      ? 'Accumulation Surge'
      : recentVol > avgVol * 1.04
        ? 'Above Average'
        : recentVol < avgVol * 0.88
          ? 'Light'
          : 'Balanced';

  const macdState: AssetChartSummary['macdState'] =
    lastPt.macdHist > 0 && prevPt.macdHist <= 0
      ? 'Bullish Crossover'
      : lastPt.macdHist > 0.02
        ? 'Bullish Momentum'
        : lastPt.macdHist < -0.02
          ? 'Bearish Pressure'
          : 'Neutral';

  let trendSignal: AssetChartSummary['trendSignal'] = 'Steady Accumulation';
  if (changePct >= 3.5 || (lastPt.ema9 > lastPt.ema21 && lastPt.macdHist > 0)) {
    trendSignal = 'Strong Uptrend';
  } else if (changePct <= -2) {
    trendSignal = 'Dip Opportunity';
  } else if (Math.abs(changePct) < 0.75) {
    trendSignal = 'Consolidation';
  }

  return {
    timeframe,
    currency: displayCurrency,
    openPrice: roundPrice(openPrice),
    currentPrice: roundPrice(currentPrice),
    highPrice: roundPrice(highPrice),
    lowPrice: roundPrice(lowPrice),
    changeValue,
    changePct,
    supportPrice,
    resistancePrice,
    recommendedEntryLow,
    recommendedEntryHigh,
    recommendedStopLoss,
    recommendedTarget,
    recommendedTarget2,
    trendSignal,
    latestRsi14: lastPt.rsi14,
    latestMacd: lastPt.macd,
    latestMacdSignal: lastPt.macdSignal,
    macdState,
    bollingerPctB,
    atrPct,
    volumeTrend,
    pivots,
    fibonacci,
    points,
  };
}
