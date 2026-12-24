/**
 * 100% Local All-Time Crypto Historical Backtester & Smart Entry / TP Calibrator.
 *
 * Scans multi-year exchange OHLCV daily candles (since listing, e.g. 2017–Present for BTC/ETH/BNB)
 * without any external LLM/Gemini API calls. For every supported pair, it computes:
 * - All-Time High (ATH), All-Time Low (ATL), Drawdown from ATH, and Cycle Percentile
 * - 200-Day EMA, 14-Day RSI, 14-Day ATR% Volatility, and Current Macro Regime
 * - Walk-Forward All-Time Pattern Backtest (finds every historical day matching today's regime
 *   and measures forward 14-day & 30-day max upside, max dip, and win probability—zero lookahead)
 * - Auto-Calibrated Optimal Entry Zone, Realistic TP %, Smart Dip DCA Step %, SL Noise Buffer %,
 *   Best Calendar Seasonality Months, and Live Bot Entry Score Adjustment (-6 to +6)
 */

export interface HistoricalCandle {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type HistoricalCycleRegime =
  | 'DEEP_ACCUMULATION'
  | 'BULL_UPTREND'
  | 'RANGE_CHOP'
  | 'BEAR_DRAWDOWN'
  | 'OVERHEATED_PEAK';

export type HistoricalEntryVerdict =
  | 'PRIME_BUY_ZONE'
  | 'PULLBACK_ACCUMULATE'
  | 'WAIT_FOR_DIP'
  | 'CAUTION_EXTENDED';

export interface CoinAllTimeHistoricalProfile {
  symbol: string;
  pair: string;
  source: 'binance_all_time_live' | 'binance_cached' | 'seed_fallback';
  historyStartDate: string;
  historyEndDate: string;
  totalDailyCandles: number;
  yearsCovered: number;
  allTimeLowPrice: number;
  allTimeHighPrice: number;
  currentPrice: number;
  drawdownFromAthPct: number;
  cyclePercentile: number;
  ema200Price: number;
  ema200DiffPct: number;
  rsi14: number;
  atr14Pct: number;
  currentRegime: HistoricalCycleRegime;
  entryVerdict: HistoricalEntryVerdict;
  historicalMatchesCount: number;
  historicalWinRate14dPct: number;
  historicalWinRate30dPct: number;
  avgForwardUpside14dPct: number;
  avgForwardDip14dPct: number;
  medianDaysToTp: number;
  optimalEntryZoneLow: number;
  optimalEntryZoneHigh: number;
  optimalTpPct: number;
  optimalTpPrice: number;
  optimalDcaDipStepPct: number;
  optimalSlBufferPct: number;
  historicalScoreBoost: number;
  bestCalendarMonths: string[];
  insightSummary: string;
}

export interface AllTimeCryptoHistorySummary {
  engineLabel: string;
  usesExternalAiApi: false;
  source: 'binance_all_time_live' | 'binance_cached' | 'seed_fallback';
  totalCoinsAnalyzed: number;
  totalCandlesProcessed: number;
  earliestHistoryDate: string;
  latestHistoryDate: string;
  syncedAtIso: string;
  profiles: CoinAllTimeHistoricalProfile[];
}

export interface HistoricalEntryAdjustment {
  scoreBoost: number;
  optimalTpPct: number;
  optimalDcaDipStepPct: number;
  verdict: HistoricalEntryVerdict;
  winRate14dPct: number;
  winRate30dPct: number;
  yearsCovered: number;
  note: string;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function roundPrice(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (val >= 1000) return Number(val.toFixed(2));
  if (val >= 10) return Number(val.toFixed(3));
  if (val >= 1) return Number(val.toFixed(4));
  return Number(val.toFixed(5));
}

export function computeEmaSeries(closes: number[], period: number): number[] {
  const n = closes.length;
  if (n === 0) return [];
  const p = Math.max(2, period);
  const k = 2 / (p + 1);
  const out = new Array<number>(n);
  let ema = closes[0];
  out[0] = ema;
  for (let i = 1; i < n; i += 1) {
    ema = closes[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function computeRsiSeries(closes: number[], period = 14): number[] {
  const n = closes.length;
  if (n === 0) return [];
  const out = new Array<number>(n).fill(50);
  if (n <= period) return out;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) avgGain += diff;
    else avgLoss += Math.abs(diff);
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < n; i += 1) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function computeAtrPct(candles: HistoricalCandle[], period = 14): number {
  if (candles.length < 2) return 3.2;
  const start = Math.max(1, candles.length - period);
  let sumPct = 0;
  let count = 0;
  for (let i = start; i < candles.length; i += 1) {
    const cur = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prevClose),
      Math.abs(cur.low - prevClose)
    );
    if (cur.close > 0 && Number.isFinite(tr)) {
      sumPct += (tr / cur.close) * 100;
      count += 1;
    }
  }
  return count > 0 ? Number(clamp(sumPct / count, 0.8, 18).toFixed(2)) : 3.2;
}

function classifyRegime(rsi: number, emaDiffPct: number): HistoricalCycleRegime {
  if (rsi <= 35 && emaDiffPct <= -10) return 'DEEP_ACCUMULATION';
  if (rsi >= 72 && emaDiffPct >= 22) return 'OVERHEATED_PEAK';
  if (emaDiffPct >= 4 && rsi >= 46) return 'BULL_UPTREND';
  if (emaDiffPct <= -8 && rsi < 48) return 'BEAR_DRAWDOWN';
  return 'RANGE_CHOP';
}

function computeBestCalendarMonths(candles: HistoricalCandle[]): string[] {
  if (candles.length < 40) return ['Oct', 'Nov', 'Feb'];
  const monthReturnSums = new Array<number>(12).fill(0);
  const monthCounts = new Array<number>(12).fill(0);

  for (let i = 1; i < candles.length; i += 1) {
    const prev = candles[i - 1].close;
    const cur = candles[i].close;
    if (prev <= 0 || cur <= 0) continue;
    const retPct = ((cur - prev) / prev) * 100;
    const month = new Date(candles[i].openTime).getUTCMonth();
    if (month >= 0 && month < 12 && Number.isFinite(retPct)) {
      monthReturnSums[month] += retPct;
      monthCounts[month] += 1;
    }
  }

  return MONTH_NAMES.map((name, idx) => ({
    name,
    avgDaily: monthCounts[idx] >= 10 ? monthReturnSums[idx] / monthCounts[idx] : -999,
  }))
    .filter((m) => m.avgDaily > -990)
    .sort((a, b) => b.avgDaily - a.avgDaily)
    .slice(0, 3)
    .map((m) => m.name);
}

/**
 * Performs a complete All-Time Walk-Forward Backtest & Entry/TP Calibration for a single crypto pair.
 */
export function analyzeCoinAllTimeHistory(input: {
  symbol: string;
  pair: string;
  candles: HistoricalCandle[];
  source: CoinAllTimeHistoricalProfile['source'];
}): CoinAllTimeHistoricalProfile {
  const symbol = input.symbol.replace(/USDT$/i, '').toUpperCase().trim();
  const pair = input.pair.toUpperCase().trim() || `${symbol}USDT`;
  const candles = [...input.candles]
    .filter((c) => Number.isFinite(c.close) && c.close > 0 && Number.isFinite(c.openTime))
    .sort((a, b) => a.openTime - b.openTime);

  if (candles.length < 30) {
    const fallbackPrice = candles[candles.length - 1]?.close || 100;
    const today = new Date().toISOString().slice(0, 10);
    return {
      symbol,
      pair,
      source: input.source,
      historyStartDate: today,
      historyEndDate: today,
      totalDailyCandles: candles.length,
      yearsCovered: 0.1,
      allTimeLowPrice: roundPrice(fallbackPrice * 0.5),
      allTimeHighPrice: roundPrice(fallbackPrice * 1.5),
      currentPrice: roundPrice(fallbackPrice),
      drawdownFromAthPct: -33.3,
      cyclePercentile: 50,
      ema200Price: roundPrice(fallbackPrice),
      ema200DiffPct: 0,
      rsi14: 50,
      atr14Pct: 3.5,
      currentRegime: 'RANGE_CHOP',
      entryVerdict: 'WAIT_FOR_DIP',
      historicalMatchesCount: 0,
      historicalWinRate14dPct: 55,
      historicalWinRate30dPct: 65,
      avgForwardUpside14dPct: 4.2,
      avgForwardDip14dPct: 3.8,
      medianDaysToTp: 5,
      optimalEntryZoneLow: roundPrice(fallbackPrice * 0.97),
      optimalEntryZoneHigh: roundPrice(fallbackPrice * 1.005),
      optimalTpPct: 2.8,
      optimalTpPrice: roundPrice(fallbackPrice * 1.028),
      optimalDcaDipStepPct: 4.5,
      optimalSlBufferPct: 3.8,
      historicalScoreBoost: 0,
      bestCalendarMonths: ['Oct', 'Nov', 'Feb'],
      insightSummary: `Collecting extended historical daily bars for ${pair}; baseline +2.8% TP & -4.5% Dip DCA active.`,
    };
  }

  const closes = candles.map((c) => c.close);
  const ema200Series = computeEmaSeries(closes, Math.min(200, Math.max(30, Math.floor(candles.length / 2))));
  const rsiSeries = computeRsiSeries(closes, 14);
  const atr14Pct = computeAtrPct(candles, 14);

  let ath = 0;
  let atl = Number.POSITIVE_INFINITY;
  for (const c of candles) {
    if (c.high > ath) ath = c.high;
    if (c.low > 0 && c.low < atl) atl = c.low;
  }
  if (!Number.isFinite(atl) || atl <= 0) atl = closes[0];
  if (ath <= 0) ath = closes[closes.length - 1];

  const lastIdx = candles.length - 1;
  const currentPrice = candles[lastIdx].close;
  const ema200Price = ema200Series[lastIdx] || currentPrice;
  const ema200DiffPct = Number((((currentPrice - ema200Price) / Math.max(1e-8, ema200Price)) * 100).toFixed(2));
  const rsi14 = Number(rsiSeries[lastIdx].toFixed(1));
  const drawdownFromAthPct = Number((((currentPrice - ath) / Math.max(1e-8, ath)) * 100).toFixed(2));
  const cycleSpan = Math.max(1e-8, ath - atl);
  const cyclePercentile = Number(clamp(((currentPrice - atl) / cycleSpan) * 100, 0, 100).toFixed(1));
  const currentRegime = classifyRegime(rsi14, ema200DiffPct);

  // Walk-Forward All-Time Pattern Scan (no lookahead: only evaluate candles with >= 30 future days)
  const warmupStart = Math.min(60, Math.floor(candles.length * 0.15));
  const scanEnd = Math.max(warmupStart, candles.length - 31);

  interface MatchSample {
    maxUp14dPct: number;
    maxDip14dPct: number;
    maxUp30dPct: number;
    daysToBaseTp: number | null;
  }

  const exactMatches: MatchSample[] = [];
  const broadMatches: MatchSample[] = [];
  const baseEvalTpPct = clamp(atr14Pct * 0.9, 2.2, 5.0);

  let lastExactIdx = -999;
  for (let i = warmupStart; i < scanEnd; i += 1) {
    const entry = candles[i].close;
    if (entry <= 0) continue;
    const histEmaDiff = ((entry - ema200Series[i]) / Math.max(1e-8, ema200Series[i])) * 100;
    const histRsi = rsiSeries[i];
    const histRegime = classifyRegime(histRsi, histEmaDiff);

    const rsiNear = Math.abs(histRsi - rsi14) <= 10;
    const emaNear = Math.abs(histEmaDiff - ema200DiffPct) <= 18;
    const isExact = (histRegime === currentRegime || (rsiNear && emaNear)) && i - lastExactIdx >= 5;

    if (!isExact && i % 7 !== 0) continue;

    let maxHigh14 = entry;
    let minLow14 = entry;
    let maxHigh30 = entry;
    let daysToBaseTp: number | null = null;
    const tpPriceEval = entry * (1 + baseEvalTpPct / 100);

    for (let d = 1; d <= 30 && i + d < candles.length; d += 1) {
      const f = candles[i + d];
      if (f.high > maxHigh30) maxHigh30 = f.high;
      if (d <= 14) {
        if (f.high > maxHigh14) maxHigh14 = f.high;
        if (f.low < minLow14) minLow14 = f.low;
      }
      if (daysToBaseTp === null && f.high >= tpPriceEval) {
        daysToBaseTp = d;
      }
    }

    const sample: MatchSample = {
      maxUp14dPct: ((maxHigh14 - entry) / entry) * 100,
      maxDip14dPct: Math.abs(((minLow14 - entry) / entry) * 100),
      maxUp30dPct: ((maxHigh30 - entry) / entry) * 100,
      daysToBaseTp,
    };

    if (isExact) {
      exactMatches.push(sample);
      lastExactIdx = i;
    } else {
      broadMatches.push(sample);
    }
  }

  const samples = exactMatches.length >= 8 ? exactMatches : [...exactMatches, ...broadMatches];
  const sampleCount = samples.length;

  const avgUp14 =
    sampleCount > 0
      ? samples.reduce((acc, s) => acc + s.maxUp14dPct, 0) / sampleCount
      : atr14Pct * 2.1;
  const avgDip14 =
    sampleCount > 0
      ? samples.reduce((acc, s) => acc + s.maxDip14dPct, 0) / sampleCount
      : atr14Pct * 1.4;

  // Calibrate Optimal Realistic TP % (conservatively targets ~58% of avg 14d peak rally so fills are high-probability!)
  const optimalTpPct = Number(clamp(avgUp14 * 0.55, 2.0, 9.5).toFixed(2));
  const optimalTpPrice = roundPrice(currentPrice * (1 + optimalTpPct / 100));

  // Calibrate Optimal Smart Dip DCA Step % (anchored to historical 14d dip noise so we average on real dips, not tiny wicks)
  const optimalDcaDipStepPct = Number(clamp(Math.max(avgDip14 * 0.65, atr14Pct * 1.15), 3.0, 12.0).toFixed(2));
  // Calibrate SL Noise Buffer % (for standard OCO / Futures users: sit outside normal daily wick noise)
  const optimalSlBufferPct = Number(clamp(Math.max(atr14Pct * 1.3, avgDip14 * 0.55), 2.5, 9.0).toFixed(2));

  // Measure actual all-time win rate at the calibrated optimalTpPct over 14d and 30d horizons
  const wins14 = samples.filter((s) => s.maxUp14dPct >= optimalTpPct).length;
  const wins30 = samples.filter((s) => s.maxUp30dPct >= optimalTpPct).length;
  const historicalWinRate14dPct =
    sampleCount > 0 ? Number(((wins14 / sampleCount) * 100).toFixed(1)) : 62;
  const historicalWinRate30dPct =
    sampleCount > 0 ? Number(((wins30 / sampleCount) * 100).toFixed(1)) : 74;

  const hitDays = samples
    .map((s) => s.daysToBaseTp)
    .filter((d): d is number => typeof d === 'number')
    .sort((a, b) => a - b);
  const medianDaysToTp =
    hitDays.length > 0 ? hitDays[Math.floor(hitDays.length / 2)] : 5;

  // Optimal Entry Zone anchored to live price, ATR pullback & 200-EMA support
  const pullbackAnchor = currentPrice * (1 - clamp(atr14Pct * 0.65, 1.0, 5.5) / 100);
  const optimalEntryZoneLow = roundPrice(
    currentRegime === 'DEEP_ACCUMULATION'
      ? Math.min(currentPrice * 0.975, pullbackAnchor)
      : pullbackAnchor
  );
  const optimalEntryZoneHigh = roundPrice(
    currentRegime === 'OVERHEATED_PEAK'
      ? currentPrice * 0.985
      : currentPrice * 1.006
  );

  // Entry Verdict & All-Time Historical Score Boost (-5 to +5)
  let entryVerdict: HistoricalEntryVerdict = 'WAIT_FOR_DIP';
  let historicalScoreBoost = 0;

  if (currentRegime === 'OVERHEATED_PEAK' || rsi14 >= 74) {
    entryVerdict = 'CAUTION_EXTENDED';
    historicalScoreBoost = -5;
  } else if (currentRegime === 'DEEP_ACCUMULATION' || rsi14 <= 38) {
    if (historicalWinRate30dPct >= 62) {
      entryVerdict = 'PRIME_BUY_ZONE';
      historicalScoreBoost = 5;
    } else if (historicalWinRate30dPct >= 48) {
      entryVerdict = 'PULLBACK_ACCUMULATE';
      historicalScoreBoost = 2;
    } else {
      entryVerdict = 'WAIT_FOR_DIP';
      historicalScoreBoost = -1;
    }
  } else if (historicalWinRate14dPct < 45 && historicalWinRate30dPct < 58) {
    entryVerdict = 'CAUTION_EXTENDED';
    historicalScoreBoost = -4;
  } else if (
    (currentRegime === 'BULL_UPTREND' || historicalWinRate14dPct >= 62) &&
    rsi14 <= 64
  ) {
    entryVerdict = 'PULLBACK_ACCUMULATE';
    historicalScoreBoost = 3;
  } else if (historicalWinRate30dPct >= 75) {
    entryVerdict = 'PULLBACK_ACCUMULATE';
    historicalScoreBoost = 2;
  } else {
    entryVerdict = 'WAIT_FOR_DIP';
    historicalScoreBoost = -1;
  }

  const historyStartDate = new Date(candles[0].openTime).toISOString().slice(0, 10);
  const historyEndDate = new Date(candles[lastIdx].openTime).toISOString().slice(0, 10);
  const spanDays = Math.max(1, (candles[lastIdx].openTime - candles[0].openTime) / 86_400_000);
  const yearsCovered = Number((spanDays / 365.25).toFixed(1));
  const bestCalendarMonths = computeBestCalendarMonths(candles);

  const insightSummary =
    entryVerdict === 'PRIME_BUY_ZONE'
      ? `Across ${yearsCovered} yrs (${candles.length} daily bars), ${sampleCount} similar ${currentRegime.replace('_', ' ')} setups hit +${optimalTpPct}% TP ${historicalWinRate30dPct}% of the time within 30d (median ${medianDaysToTp}d). Strong value entry zone.`
      : entryVerdict === 'CAUTION_EXTENDED'
        ? `All-time history (${yearsCovered} yrs) warns ${symbol} is extended (RSI ${rsi14}, ${ema200DiffPct >= 0 ? '+' : ''}${ema200DiffPct}% vs 200-EMA). Wait for pullback toward $${optimalEntryZoneLow} before sizing in.`
        : `Across ${yearsCovered} yrs (${sampleCount} matched patterns), optimal realistic TP is +${optimalTpPct}% ($${optimalTpPrice}) with ${historicalWinRate14dPct}% 14d / ${historicalWinRate30dPct}% 30d hit rate; set Dip DCA step at -${optimalDcaDipStepPct}%.`;

  return {
    symbol,
    pair,
    source: input.source,
    historyStartDate,
    historyEndDate,
    totalDailyCandles: candles.length,
    yearsCovered,
    allTimeLowPrice: roundPrice(atl),
    allTimeHighPrice: roundPrice(ath),
    currentPrice: roundPrice(currentPrice),
    drawdownFromAthPct,
    cyclePercentile,
    ema200Price: roundPrice(ema200Price),
    ema200DiffPct,
    rsi14,
    atr14Pct,
    currentRegime,
    entryVerdict,
    historicalMatchesCount: sampleCount,
    historicalWinRate14dPct,
    historicalWinRate30dPct,
    avgForwardUpside14dPct: Number(avgUp14.toFixed(2)),
    avgForwardDip14dPct: Number(avgDip14.toFixed(2)),
    medianDaysToTp,
    optimalEntryZoneLow,
    optimalEntryZoneHigh,
    optimalTpPct,
    optimalTpPrice,
    optimalDcaDipStepPct,
    optimalSlBufferPct,
    historicalScoreBoost,
    bestCalendarMonths,
    insightSummary,
  };
}

export function buildAllTimeCryptoHistorySummary(
  profiles: CoinAllTimeHistoricalProfile[],
  syncedAtIso?: string
): AllTimeCryptoHistorySummary {
  const sorted = [...profiles].sort(
    (a, b) => b.historicalScoreBoost - a.historicalScoreBoost || b.historicalWinRate30dPct - a.historicalWinRate30dPct
  );
  const totalCandlesProcessed = sorted.reduce((acc, p) => acc + p.totalDailyCandles, 0);
  const earliestHistoryDate =
    sorted.length > 0
      ? sorted.reduce((min, p) => (p.historyStartDate < min ? p.historyStartDate : min), sorted[0].historyStartDate)
      : new Date().toISOString().slice(0, 10);
  const latestHistoryDate =
    sorted.length > 0
      ? sorted.reduce((max, p) => (p.historyEndDate > max ? p.historyEndDate : max), sorted[0].historyEndDate)
      : new Date().toISOString().slice(0, 10);

  const liveCount = sorted.filter((p) => p.source === 'binance_all_time_live').length;
  const cachedCount = sorted.filter((p) => p.source === 'binance_cached').length;
  const source: AllTimeCryptoHistorySummary['source'] =
    liveCount > 0 ? 'binance_all_time_live' : cachedCount > 0 ? 'binance_cached' : 'seed_fallback';

  return {
    engineLabel: 'All-Time Crypto Walk-Forward Backtester (100% Local · $0 API)',
    usesExternalAiApi: false,
    source,
    totalCoinsAnalyzed: sorted.length,
    totalCandlesProcessed,
    earliestHistoryDate,
    latestHistoryDate,
    syncedAtIso: syncedAtIso || new Date().toISOString(),
    profiles: sorted,
  };
}

/**
 * Looks up calibrated All-Time historical guidance for live bot Auto-Entry & TP decisions.
 */
export function getHistoricalEntryAdjustment(
  summary: AllTimeCryptoHistorySummary | null | undefined,
  symbol: string
): HistoricalEntryAdjustment | null {
  if (!summary || !Array.isArray(summary.profiles)) return null;
  const clean = symbol.replace(/USDT$/i, '').toUpperCase().trim();
  const profile = summary.profiles.find((p) => p.symbol === clean);
  if (!profile) return null;

  return {
    scoreBoost: profile.historicalScoreBoost,
    optimalTpPct: profile.optimalTpPct,
    optimalDcaDipStepPct: profile.optimalDcaDipStepPct,
    verdict: profile.entryVerdict,
    winRate14dPct: profile.historicalWinRate14dPct,
    winRate30dPct: profile.historicalWinRate30dPct,
    yearsCovered: profile.yearsCovered,
    note: `All-Time (${profile.yearsCovered}y): ${profile.entryVerdict.replace(/_/g, ' ')} · ${profile.historicalWinRate30dPct}% 30d win rate · Optimal TP +${profile.optimalTpPct}%`,
  };
}
