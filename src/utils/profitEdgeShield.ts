import {
  consolidateClosedFuturesTrades,
  type BotPnlTradeRecord,
} from './botPnlAnalytics.ts';

export interface ShieldKlineBar {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface TrendSnapshot {
  barsCount: number;
  pctChange: number;
  emaFast: number;
  emaSlow: number;
  bias: 'BULL' | 'BEAR' | 'NEUTRAL';
  atrPct: number;
}

export interface ProfitEdgeShieldInput {
  symbol: string;
  pair: string;
  direction: 'LONG' | 'SHORT';
  entryPrice: number;
  stopLossPrice: number;
  takeProfit1Price: number;
  takeProfit2Price: number;
  /** True when order uses Post-Only/Maker Limit entry (~0.06% roundtrip vs 0.10% taker). */
  usesMakerLimitEntry: boolean;
  /** True for forced market entries (overrides maker fee estimate with stricter 0.10% taker rate). */
  forceMarketEntry?: boolean;
  /** Open Futures positions + pending snipers to prevent correlated altcoin pile-ups. */
  openPositions: Array<{ symbol?: string; pair?: string; direction: 'LONG' | 'SHORT' }>;
  /** Real closed archive records (consolidated internally; settlements excluded from loss counts). */
  closedArchiveRecords: BotPnlTradeRecord[];
  /** Live cached 5m and 1h bars for the candidate pair (optional if unavailable). */
  pairBars5m?: ShieldKlineBar[];
  pairBars1h?: ShieldKlineBar[];
  /** Live cached 5m and 1h bars for BTCUSDT macro regime veto. */
  btcBars5m?: ShieldKlineBar[];
  btcBars1h?: ShieldKlineBar[];
  /** Max allowed open positions in same direction during normal regime (default 2). */
  maxSameDirectionNormal?: number;
  nowMs?: number;
}

export interface ProfitEdgeShieldResult {
  allowed: boolean;
  ruleCode:
    | 'ALLOWED'
    | 'CLUSTER_SL_PAUSE'
    | 'COIN_QUARANTINE'
    | 'BTC_MACRO_VETO'
    | 'MTF_TREND_CONFLICT'
    | 'CORRELATION_CAP'
    | 'FEE_TO_TP1_LOW'
    | 'NET_RR_TOO_LOW'
    | 'VOLATILITY_SPIKE_BLOCK';
  reason: string | null;
  isHighWhipSession: boolean;
  metrics: {
    roundTripFeePct: number;
    slDistPct: number;
    tp1DistPct: number;
    tp2DistPct: number;
    netRrTp2: number;
    feeMultipleTp1: number;
    pairTrend5m: TrendSnapshot['bias'] | 'UNAVAILABLE';
    pairTrend1h: TrendSnapshot['bias'] | 'UNAVAILABLE';
    btcTrend5m: TrendSnapshot['bias'] | 'UNAVAILABLE';
    btcTrend1h: TrendSnapshot['bias'] | 'UNAVAILABLE';
    sameDirectionOpenCount: number;
    recentLosses1h: number;
    recentLosses6h: number;
    coinLosses48h: number;
    atrPct5m: number;
  };
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const LOSS_EPSILON = 0.005;

function computeEma(values: number[], period: number): number {
  if (values.length === 0) return 0;
  const k = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

export function analyzeKlineTrend(bars: ShieldKlineBar[] | undefined): TrendSnapshot | null {
  if (!Array.isArray(bars) || bars.length < 8) return null;
  const closes = bars.map((b) => Number(b.close)).filter((v) => Number.isFinite(v) && v > 0);
  if (closes.length < 8) return null;

  const first = closes[Math.max(0, closes.length - Math.min(closes.length, 12))];
  const last = closes[closes.length - 1];
  const pctChange = first > 0 ? ((last - first) / first) * 100 : 0;

  const emaFast = computeEma(closes, Math.min(7, closes.length));
  const emaSlow = computeEma(closes, Math.min(18, closes.length));
  const emaSpreadPct = emaSlow > 0 ? ((emaFast - emaSlow) / emaSlow) * 100 : 0;

  // True-range ATR%
  let trSum = 0;
  let trCount = 0;
  for (let i = Math.max(1, bars.length - 14); i < bars.length; i++) {
    const prevClose = Number(bars[i - 1]?.close || 0);
    const high = Number(bars[i]?.high || 0);
    const low = Number(bars[i]?.low || 0);
    if (prevClose > 0 && high >= low) {
      const tr = Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
      trSum += tr / prevClose;
      trCount += 1;
    }
  }
  const atrPct = trCount > 0 ? (trSum / trCount) * 100 : 0;

  let bias: TrendSnapshot['bias'] = 'NEUTRAL';
  if (emaSpreadPct >= 0.08 && pctChange >= 0.15) bias = 'BULL';
  else if (emaSpreadPct <= -0.08 && pctChange <= -0.15) bias = 'BEAR';

  return {
    barsCount: bars.length,
    pctChange: Number(pctChange.toFixed(3)),
    emaFast,
    emaSlow,
    bias,
    atrPct: Number(atrPct.toFixed(3)),
  };
}

/**
 * Matches empirically high-whip UTC windows observed in live Real Futures losses:
 * - 11:00–11:59 UTC (mid-session liquidity sweep)
 * - 14:30–15:59 UTC (US market open volatility whipsaw)
 */
export function isHighWhipUtcWindow(nowMs: number): boolean {
  const d = new Date(nowMs);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  if (h === 11) return true;
  if (h === 14 && m >= 30) return true;
  if (h === 15) return true;
  return false;
}

function getClosedMs(rec: BotPnlTradeRecord): number {
  const parsed = rec.closedAtIso ? Date.parse(rec.closedAtIso) : NaN;
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  if (Number.isFinite(rec.timestampMs) && rec.timestampMs > 0) return rec.timestampMs;
  return 0;
}

function normalizeSymbol(sym: string): string {
  return String(sym || '')
    .trim()
    .toUpperCase()
    .replace(/USDT$/i, '');
}

/**
 * Single conflict-free Profit Edge & Anti-Loss Shield for Real Futures entries.
 * Never alters existing open trades or Spot Zero-Loss Hold behavior.
 * Evaluates TP2 net R:R (so Top-Trader & High-Accuracy TP1 partials never get false-blocked).
 */
export function evaluateProfitEdgeShield(input: ProfitEdgeShieldInput): ProfitEdgeShieldResult {
  const nowMs = input.nowMs ?? Date.now();
  const cleanSym = normalizeSymbol(input.symbol || input.pair);
  const highWhip = isHighWhipUtcWindow(nowMs);

  const entry = Number(input.entryPrice) || 0;
  const sl = Number(input.stopLossPrice) || 0;
  const tp1 = Number(input.takeProfit1Price) || 0;
  const tp2 = Number(input.takeProfit2Price) || 0;

  const slDistPct = entry > 0 && sl > 0 ? (Math.abs(entry - sl) / entry) * 100 : 0;
  const tp1DistPct = entry > 0 && tp1 > 0 ? (Math.abs(tp1 - entry) / entry) * 100 : 0;
  const tp2DistPct = entry > 0 && tp2 > 0 ? (Math.abs(tp2 - entry) / entry) * 100 : 0;

  // Accurate roundtrip fee % (notional): maker limit = 0.06%, market/taker = 0.10%, plus 0.01% funding buffer
  const effectiveMaker = input.usesMakerLimitEntry && !input.forceMarketEntry;
  const roundTripFeePct = Number((effectiveMaker ? 0.07 : 0.11).toFixed(4));

  const netTp2Pct = Math.max(0, tp2DistPct - roundTripFeePct);
  const netSlPct = slDistPct + roundTripFeePct;
  const netRrTp2 = netSlPct > 0 ? Number((netTp2Pct / netSlPct).toFixed(2)) : 0;
  const feeMultipleTp1 = roundTripFeePct > 0 ? Number((tp1DistPct / roundTripFeePct).toFixed(2)) : 0;

  const pairTrend5m = analyzeKlineTrend(input.pairBars5m);
  const pairTrend1h = analyzeKlineTrend(input.pairBars1h);
  const btcTrend5m = analyzeKlineTrend(input.btcBars5m);
  const btcTrend1h = analyzeKlineTrend(input.btcBars1h);
  const atrPct5m = pairTrend5m?.atrPct ?? 0;

  const sameDirectionOpenCount = (input.openPositions || []).filter(
    (p) => p.direction === input.direction && normalizeSymbol(p.symbol || p.pair || '') !== cleanSym
  ).length;

  // Consolidate real closed trades & exclude standalone entry-fee/funding settlements
  const consolidatedClosed = consolidateClosedFuturesTrades(
    (input.closedArchiveRecords || []).filter((r) => r && r.status === 'CLOSED')
  );

  const recentLosses1hArr = consolidatedClosed.filter((r) => {
    const ms = getClosedMs(r);
    return ms > 0 && nowMs - ms <= HOUR_MS && (Number(r.netPnlUsdt) || 0) < -LOSS_EPSILON;
  });
  const recentLosses6hArr = consolidatedClosed.filter((r) => {
    const ms = getClosedMs(r);
    return ms > 0 && nowMs - ms <= 6 * HOUR_MS && (Number(r.netPnlUsdt) || 0) < -LOSS_EPSILON;
  });

  const coin48hTrades = consolidatedClosed.filter((r) => {
    const ms = getClosedMs(r);
    return (
      ms > 0 &&
      nowMs - ms <= 2 * DAY_MS &&
      normalizeSymbol(r.symbol || r.pair || '') === cleanSym
    );
  });
  const coin48hLosses = coin48hTrades.filter((r) => (Number(r.netPnlUsdt) || 0) < -LOSS_EPSILON);
  const coin48hNet = coin48hTrades.reduce((s, r) => s + (Number(r.netPnlUsdt) || 0), 0);
  const latestCoinLossMs = coin48hLosses.reduce((max, r) => Math.max(max, getClosedMs(r)), 0);

  const baseMetrics: ProfitEdgeShieldResult['metrics'] = {
    roundTripFeePct,
    slDistPct: Number(slDistPct.toFixed(3)),
    tp1DistPct: Number(tp1DistPct.toFixed(3)),
    tp2DistPct: Number(tp2DistPct.toFixed(3)),
    netRrTp2,
    feeMultipleTp1,
    pairTrend5m: pairTrend5m?.bias ?? 'UNAVAILABLE',
    pairTrend1h: pairTrend1h?.bias ?? 'UNAVAILABLE',
    btcTrend5m: btcTrend5m?.bias ?? 'UNAVAILABLE',
    btcTrend1h: btcTrend1h?.bias ?? 'UNAVAILABLE',
    sameDirectionOpenCount,
    recentLosses1h: recentLosses1hArr.length,
    recentLosses6h: recentLosses6hArr.length,
    coinLosses48h: coin48hLosses.length,
    atrPct5m,
  };

  const block = (
    ruleCode: ProfitEdgeShieldResult['ruleCode'],
    reason: string
  ): ProfitEdgeShieldResult => ({
    allowed: false,
    ruleCode,
    reason,
    isHighWhipSession: highWhip,
    metrics: baseMetrics,
  });

  // Rule 1: Cluster SL Auto-Pause (prevents 23 Dec style rapid back-to-back wipeouts)
  if (recentLosses1hArr.length >= 2) {
    const latestMs = recentLosses1hArr.reduce((max, r) => Math.max(max, getClosedMs(r)), 0);
    const pauseUntilMs = latestMs + 2 * HOUR_MS;
    if (nowMs < pauseUntilMs) {
      const minsLeft = Math.max(1, Math.ceil((pauseUntilMs - nowMs) / MINUTE_MS));
      return block(
        'CLUSTER_SL_PAUSE',
        `Cluster SL Pause: ${recentLosses1hArr.length} losses within 1h — new Real entries paused for ${minsLeft}m to stop whip streaks.`
      );
    }
  }
  if (recentLosses6hArr.length >= 3) {
    const latestMs = recentLosses6hArr.reduce((max, r) => Math.max(max, getClosedMs(r)), 0);
    const pauseUntilMs = latestMs + 4 * HOUR_MS;
    if (nowMs < pauseUntilMs) {
      const minsLeft = Math.max(1, Math.ceil((pauseUntilMs - nowMs) / MINUTE_MS));
      return block(
        'CLUSTER_SL_PAUSE',
        `Cluster SL Pause: ${recentLosses6hArr.length} losses within 6h — cooling off for ${minsLeft}m before next Real entry.`
      );
    }
  }

  // Rule 2: Per-Coin Rolling Loss Quarantine (2+ losses in 48h & net negative -> 24h block)
  if (coin48hLosses.length >= 2 && coin48hNet < 0 && latestCoinLossMs > 0) {
    const qUntilMs = latestCoinLossMs + DAY_MS;
    if (nowMs < qUntilMs) {
      const hrsLeft = Math.max(1, Math.ceil((qUntilMs - nowMs) / HOUR_MS));
      return block(
        'COIN_QUARANTINE',
        `Coin Quarantine: ${cleanSym}/USDT lost ${coin48hLosses.length}x in 48h (net ${coin48hNet.toFixed(2)} USDT) — blocked for ${hrsLeft}h.`
      );
    }
  }

  // Rule 3: Correlated Same-Direction Position Cap (tightens to 1 during high-whip UTC window)
  const maxSameDir = highWhip ? 1 : Math.max(1, input.maxSameDirectionNormal ?? 2);
  if (sameDirectionOpenCount >= maxSameDir) {
    return block(
      'CORRELATION_CAP',
      `Correlation Shield: ${sameDirectionOpenCount} ${input.direction} position(s) already open (max ${maxSameDir}${highWhip ? ' during high-whip UTC session' : ''}).`
    );
  }

  // Rule 4: BTC Macro Intraday Trend Veto (only for non-BTC altcoins)
  if (cleanSym !== 'BTC') {
    const btcDumping =
      (btcTrend5m !== null && btcTrend5m.pctChange <= -0.4) ||
      (btcTrend1h !== null && (btcTrend1h.pctChange <= -0.85 || btcTrend1h.bias === 'BEAR'));
    const btcSqueezing =
      (btcTrend5m !== null && btcTrend5m.pctChange >= 0.4) ||
      (btcTrend1h !== null && (btcTrend1h.pctChange >= 0.85 || btcTrend1h.bias === 'BULL'));

    if (input.direction === 'LONG' && btcDumping) {
      return block(
        'BTC_MACRO_VETO',
        `BTC Macro Veto: BTC weak (5m ${btcTrend5m?.pctChange ?? 0}%, 1h ${btcTrend1h?.pctChange ?? 0}%) — blocking altcoin ${cleanSym} LONG.`
      );
    }
    if (input.direction === 'SHORT' && btcSqueezing) {
      return block(
        'BTC_MACRO_VETO',
        `BTC Macro Veto: BTC surging (5m ${btcTrend5m?.pctChange ?? 0}%, 1h ${btcTrend1h?.pctChange ?? 0}%) — blocking altcoin ${cleanSym} SHORT.`
      );
    }
  }

  // Rule 5: Multi-Timeframe Alignment (5m + 1h) — blocks fighting higher-timeframe trend
  if (input.direction === 'LONG') {
    if (pairTrend1h?.bias === 'BEAR') {
      return block(
        'MTF_TREND_CONFLICT',
        `MTF Filter: ${cleanSym} 1h trend is BEARISH (${pairTrend1h.pctChange}%) — blocking counter-trend LONG.`
      );
    }
    if (highWhip && pairTrend1h && pairTrend1h.bias !== 'BULL') {
      return block(
        'MTF_TREND_CONFLICT',
        `High-Whip UTC Filter: ${cleanSym} 1h trend is ${pairTrend1h.bias} — requiring firm BULL 1h alignment for LONG.`
      );
    }
  } else {
    if (pairTrend1h?.bias === 'BULL') {
      return block(
        'MTF_TREND_CONFLICT',
        `MTF Filter: ${cleanSym} 1h trend is BULLISH (+${pairTrend1h.pctChange}%) — blocking counter-trend SHORT.`
      );
    }
    if (highWhip && pairTrend1h && pairTrend1h.bias !== 'BEAR') {
      return block(
        'MTF_TREND_CONFLICT',
        `High-Whip UTC Filter: ${cleanSym} 1h trend is ${pairTrend1h.bias} — requiring firm BEAR 1h alignment for SHORT.`
      );
    }
  }

  // Rule 6: Extreme Volatility / Whip Spike Filter (5m ATR% > 2.2% risks instant SL hunt)
  if (atrPct5m > 2.2) {
    return block(
      'VOLATILITY_SPIKE_BLOCK',
      `Volatility Shield: ${cleanSym} 5m ATR is ${atrPct5m.toFixed(2)}% (>2.2% whip zone) — skipping SL-hunt candle spike.`
    );
  }

  // Rule 7: Fee-to-TP1 Ratio Gate (TP1 gross move must be >= 4.0x roundtrip fee+funding drag)
  if (entry > 0 && tp1 > 0 && feeMultipleTp1 < 4.0) {
    return block(
      'FEE_TO_TP1_LOW',
      `Fee Drag Shield: TP1 move ${tp1DistPct.toFixed(2)}% is only ${feeMultipleTp1.toFixed(1)}× fee+funding (${roundTripFeePct.toFixed(2)}%) — minimum 4.0× required.`
    );
  }

  // Rule 8: Net After-Fee Risk:Reward Gate evaluated on TP2 (conflict-free with TP1 partials)
  const minNetRr = highWhip ? 2.0 : 1.8;
  if (entry > 0 && sl > 0 && tp2 > 0 && netRrTp2 < minNetRr) {
    return block(
      'NET_RR_TOO_LOW',
      `R:R Shield: Net TP2 R:R is ${netRrTp2.toFixed(2)}:1 after fees — minimum ${minNetRr.toFixed(1)}:1 required${highWhip ? ' (high-whip UTC window)' : ''}.`
    );
  }

  return {
    allowed: true,
    ruleCode: 'ALLOWED',
    reason: null,
    isHighWhipSession: highWhip,
    metrics: baseMetrics,
  };
}
