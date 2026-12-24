import type { AllTimeCryptoHistorySummary } from './cryptoHistoricalBrain.ts';
import { getHistoricalEntryAdjustment } from './cryptoHistoricalBrain.ts';

/** Minimum net break-even markup above Avg Entry to clear Binance Spot round-trip fees (0.10% + 0.10% + buffer). */
export const SPOT_FEE_CLEARED_MIN_MARKUP_PCT = 0.3;

export interface SpotProfitMaxConfig {
  /** 1. Profit-Only Trailing TP in Zero-Loss Hold Mode (never caps big pumps, never sells below entry + fees) */
  zeroLossTrailingTpEnabled: boolean;
  /** Callback % below peak after TP activation (default 0.8%, range 0.4%–2.5%) */
  zeroLossTrailingCallbackPct: number;
  /** 2. Auto-apply coin-wise Optimal TP % & Optimal Dip DCA Step % from All-Time History Brain */
  useHistoricalAutoTpDca: boolean;
  /** 3. Multi-Timeframe (15m + 1h + 4h) + Volume Surge + Bid/Ask Spread Entry Gate */
  mtfVolumeSpreadGateEnabled: boolean;
  /** Max allowed order-book bid-ask spread % (default 0.15%) */
  maxSpreadPct: number;
  /** 4. Smart Pullback Limit-Buy Entry (-0.20% below ask for Maker fee savings & zero spike slippage) */
  smartLimitEntryEnabled: boolean;
  /** Pullback discount % for resting Limit-Buy orders (default 0.20%, range 0.05%–0.60%) */
  smartLimitPullbackPct: number;
  /** 5. Portfolio Correlation Guard + Fear & Greed Smart Sizing */
  correlationGuardEnabled: boolean;
  fearGreedSizingEnabled: boolean;
}

export const DEFAULT_SPOT_PROFIT_MAX_CONFIG: SpotProfitMaxConfig = {
  zeroLossTrailingTpEnabled: true,
  zeroLossTrailingCallbackPct: 0.8,
  useHistoricalAutoTpDca: true,
  mtfVolumeSpreadGateEnabled: true,
  maxSpreadPct: 0.15,
  smartLimitEntryEnabled: true,
  smartLimitPullbackPct: 0.2,
  correlationGuardEnabled: true,
  fearGreedSizingEnabled: true,
};

export interface MiniCandle {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ZeroLossTrailingEvalInput {
  entryPrice: number;
  livePrice: number;
  highestSeenPrice: number;
  activationTpPct: number;
  callbackPct: number;
  trailingArmed: boolean;
}

export interface ZeroLossTrailingDecision {
  action: 'HOLD' | 'ARM_PROFIT_TRAIL' | 'HOLD_TRAILING' | 'EXIT_PROFIT_TRAIL';
  nextHighestPrice: number;
  profitFloorPrice: number;
  activationPrice: number;
  netProfitPctAtFloor: number;
  reason: string;
}

export interface CoinCalibratedTargets {
  tpPct: number;
  dcaDipStepPct: number;
  source: 'all_time_history' | 'manual_config';
  note: string;
}

export interface MtfVolumeSpreadInput {
  symbol: string;
  candles15m: MiniCandle[];
  candles1h: MiniCandle[];
  candles4h: MiniCandle[];
  bestBid: number;
  bestAsk: number;
  maxSpreadPct?: number;
}

export interface MtfVolumeSpreadResult {
  approved: boolean;
  spreadPct: number;
  volumeRatio1h: number;
  trend15m: 'BULL' | 'NEUTRAL' | 'BEAR';
  trend1h: 'BULL' | 'NEUTRAL' | 'BEAR';
  trend4h: 'BULL' | 'NEUTRAL' | 'BEAR';
  alignedCount: number;
  scoreDelta: number;
  reason: string;
}

export interface FearGreedSnapshot {
  value: number; // 0..100
  classification: 'Extreme Fear' | 'Fear' | 'Neutral' | 'Greed' | 'Extreme Greed';
  updatedAtIso: string;
  source: 'alternative_me_live' | 'fallback_neutral';
}

export interface FearGreedSizingDecision {
  sizeMultiplier: number; // 0.65x .. 1.15x
  minScoreBoost: number; // -2 .. +6
  regimeLabel: string;
  reason: string;
}

export interface CorrelationGuardDecision {
  allowed: boolean;
  correlatedOpenCount: number;
  reason: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function roundPx(p: number): number {
  if (!Number.isFinite(p) || p <= 0) return 0;
  if (p >= 1000) return Number(p.toFixed(2));
  if (p >= 10) return Number(p.toFixed(3));
  if (p >= 1) return Number(p.toFixed(4));
  return Number(p.toFixed(6));
}

/**
 * 4A. Fee-Cleared Minimum Break-Even / Profit Floor Price (always >= +0.30% above avg entry).
 */
export function computeFeeClearedFloorPrice(
  entryPrice: number,
  extraMarkupPct = SPOT_FEE_CLEARED_MIN_MARKUP_PCT
): number {
  if (!Number.isFinite(entryPrice) || entryPrice <= 0) return 0;
  const pct = Math.max(SPOT_FEE_CLEARED_MIN_MARKUP_PCT, extraMarkupPct);
  return roundPx(entryPrice * (1 + pct / 100));
}

/**
 * 1. Zero-Loss Profit-Only Trailing Take-Profit Engine:
 * - Below activation TP: holds patiently (never sells red on 1x Spot).
 * - Once price >= entry * (1 + activationTpPct/100): arms Profit-Only Trailing with a strict
 *   fee-cleared profit floor (`max(entry * 1.003, peak * (1 - callbackPct/100))`).
 * - As price pumps higher, peak & profit floor ratchet up so big rallies (+6%, +12%) are captured!
 * - When price pulls back by `callbackPct` from peak AND still above fee-cleared floor, exits with locked profit.
 */
export function evaluateZeroLossProfitTrailing(
  input: ZeroLossTrailingEvalInput
): ZeroLossTrailingDecision {
  const entry = input.entryPrice;
  const live = input.livePrice;
  const tpPct = clamp(Number(input.activationTpPct) || 2.5, 0.8, 25);
  const callbackPct = clamp(Number(input.callbackPct) || 0.8, 0.4, 3.0);

  const activationPrice = roundPx(entry * (1 + tpPct / 100));
  const minFeeClearedPrice = computeFeeClearedFloorPrice(entry, Math.max(SPOT_FEE_CLEARED_MIN_MARKUP_PCT, tpPct * 0.55));
  const nextHighest = Math.max(input.highestSeenPrice || entry, live, entry);

  const rawTrailFloor = roundPx(nextHighest * (1 - callbackPct / 100));
  const profitFloorPrice = roundPx(Math.max(minFeeClearedPrice, rawTrailFloor));
  const netProfitPctAtFloor = Number((((profitFloorPrice - entry) / Math.max(1e-8, entry)) * 100).toFixed(2));

  // Not yet armed & price hasn't reached TP activation
  if (!input.trailingArmed && live < activationPrice) {
    return {
      action: 'HOLD',
      nextHighestPrice: roundPx(nextHighest),
      profitFloorPrice,
      activationPrice,
      netProfitPctAtFloor,
      reason: `Zero-Loss Hold waiting for +${tpPct.toFixed(1)}% ($${activationPrice}) to arm Profit-Only Trailing TP.`,
    };
  }

  // Newly crossed TP activation threshold -> arm Profit-Only Trailing (cancel fixed TP cap so pump can run!)
  if (!input.trailingArmed && live >= activationPrice) {
    return {
      action: 'ARM_PROFIT_TRAIL',
      nextHighestPrice: roundPx(nextHighest),
      profitFloorPrice,
      activationPrice,
      netProfitPctAtFloor,
      reason: `Price crossed +${tpPct.toFixed(1)}% ($${live}) — Profit-Only Trailing ARMED (locked floor +${netProfitPctAtFloor}% at $${profitFloorPrice}, callback -${callbackPct}%).`,
    };
  }

  // Already armed: if price drops to or below profit floor (and is STILL strictly profit >= entry + 0.30%), lock profit!
  const strictMinExit = computeFeeClearedFloorPrice(entry, SPOT_FEE_CLEARED_MIN_MARKUP_PCT);
  if (live <= profitFloorPrice && live >= strictMinExit) {
    const liveGainPct = Number((((live - entry) / Math.max(1e-8, entry)) * 100).toFixed(2));
    return {
      action: 'EXIT_PROFIT_TRAIL',
      nextHighestPrice: roundPx(nextHighest),
      profitFloorPrice,
      activationPrice,
      netProfitPctAtFloor,
      reason: `Zero-Loss Profit Trail triggered at $${live} (+${liveGainPct}% net profit locked from peak $${roundPx(nextHighest)}).`,
    };
  }

  // Safety guard: if flash wick dropped live price below entry + fees before exit executed, NEVER sell red in Zero-Loss Hold Mode!
  if (live < strictMinExit) {
    return {
      action: 'HOLD',
      nextHighestPrice: roundPx(nextHighest),
      profitFloorPrice: strictMinExit,
      activationPrice,
      netProfitPctAtFloor: SPOT_FEE_CLEARED_MIN_MARKUP_PCT,
      reason: `Flash pullback below fee-cleared floor ($${strictMinExit}) — Zero-Loss Hold refuses red exit and waits for bounce.`,
    };
  }

  return {
    action: 'HOLD_TRAILING',
    nextHighestPrice: roundPx(nextHighest),
    profitFloorPrice,
    activationPrice,
    netProfitPctAtFloor,
    reason: `Riding rally! Peak $${roundPx(nextHighest)} · Profit-Only Trail floor locked at $${profitFloorPrice} (+${netProfitPctAtFloor}%).`,
  };
}

/**
 * 2. Coin-Wise All-Time Historical TP % & Smart Dip DCA Step % Resolver:
 * Uses each coin's calibrated walk-forward historical TP % and Dip DCA % when enabled.
 */
export function resolveCoinCalibratedTargets(input: {
  symbol: string;
  useHistoricalAutoTpDca: boolean;
  fallbackTpPct: number;
  fallbackDcaDipStepPct: number;
  historySummary: AllTimeCryptoHistorySummary | null | undefined;
}): CoinCalibratedTargets {
  const safeFallbackTp = clamp(Number(input.fallbackTpPct) || 2.5, 0.8, 25);
  const safeFallbackDca = clamp(Number(input.fallbackDcaDipStepPct) || 4.5, 2.0, 20);

  if (!input.useHistoricalAutoTpDca || !input.historySummary) {
    return {
      tpPct: Number(safeFallbackTp.toFixed(2)),
      dcaDipStepPct: Number(safeFallbackDca.toFixed(2)),
      source: 'manual_config',
      note: `Manual Spot targets (+${safeFallbackTp.toFixed(1)}% TP / -${safeFallbackDca.toFixed(1)}% DCA).`,
    };
  }

  const hist = getHistoricalEntryAdjustment(input.historySummary, input.symbol);
  if (!hist) {
    return {
      tpPct: Number(safeFallbackTp.toFixed(2)),
      dcaDipStepPct: Number(safeFallbackDca.toFixed(2)),
      source: 'manual_config',
      note: `No all-time profile for ${input.symbol}; using manual +${safeFallbackTp.toFixed(1)}% TP / -${safeFallbackDca.toFixed(1)}% DCA.`,
    };
  }

  const tpPct = Number(clamp(hist.optimalTpPct, 2.0, 8.5).toFixed(2));
  const dcaDipStepPct = Number(clamp(hist.optimalDcaDipStepPct, 3.5, 11.5).toFixed(2));
  return {
    tpPct,
    dcaDipStepPct,
    source: 'all_time_history',
    note: `All-Time History auto-calibrated ${input.symbol}: TP +${tpPct}% · Dip DCA -${dcaDipStepPct}%.`,
  };
}

function classifyTimeframeTrend(candles: MiniCandle[]): 'BULL' | 'NEUTRAL' | 'BEAR' {
  if (candles.length < 6) return 'NEUTRAL';
  const last = candles[candles.length - 1];
  const recent = candles.slice(-6);
  const avgClose = recent.reduce((acc, c) => acc + c.close, 0) / recent.length;
  const prev = candles[candles.length - 2];
  const momPct = ((last.close - candles[Math.max(0, candles.length - 5)].close) / Math.max(1e-8, candles[Math.max(0, candles.length - 5)].close)) * 100;

  // Bullish if price is above short moving average or printing a confirmed higher-close bounce
  if ((last.close >= avgClose * 0.998 && momPct >= -0.15) || (last.close > last.open && last.close > prev.close)) {
    return 'BULL';
  }
  if (last.close < avgClose * 0.992 && momPct <= -0.6) {
    return 'BEAR';
  }
  return 'NEUTRAL';
}

/**
 * 3. Multi-Timeframe (15m + 1h + 4h) + Volume Surge + Order-Book Bid/Ask Spread Gate:
 * Prevents buying fakeouts, illiquid wide spreads, or falling knives.
 */
export function evaluateMtfVolumeSpreadGate(input: MtfVolumeSpreadInput): MtfVolumeSpreadResult {
  const maxSpread = clamp(Number(input.maxSpreadPct) || 0.15, 0.03, 1.0);
  const mid = input.bestBid > 0 && input.bestAsk > 0 ? (input.bestBid + input.bestAsk) / 2 : 0;
  const spreadPct =
    mid > 0 && input.bestAsk >= input.bestBid
      ? Number((((input.bestAsk - input.bestBid) / mid) * 100).toFixed(4))
      : 0.04;

  // Volume ratio on 1h: compare latest completed 1h bar (or active bar if already surging higher)
  // against prior completed bars so newly opened candles right after :00 never read as 0.02x dead volume.
  let volumeRatio1h = 1.0;
  if (input.candles1h.length >= 6) {
    const recent = input.candles1h.slice(-14);
    const activeVol = recent[recent.length - 1].volume;
    const lastClosedVol = recent.length >= 2 ? recent[recent.length - 2].volume : activeVol;
    const referenceVol = Math.max(activeVol, lastClosedVol);
    const baselineBars = recent.length >= 8 ? recent.slice(0, -2) : recent.slice(0, -1);
    const avgVol =
      baselineBars.reduce((a, c) => a + c.volume, 0) / Math.max(1, baselineBars.length);
    if (avgVol > 0) {
      volumeRatio1h = Number((referenceVol / avgVol).toFixed(2));
    }
  }

  const trend15m = classifyTimeframeTrend(input.candles15m);
  const trend1h = classifyTimeframeTrend(input.candles1h);
  const trend4h = classifyTimeframeTrend(input.candles4h);

  const trends = [trend15m, trend1h, trend4h];
  const bullCount = trends.filter((t) => t === 'BULL').length;
  const bearCount = trends.filter((t) => t === 'BEAR').length;

  // Block 1: Wide illiquid order-book spread
  if (spreadPct > maxSpread) {
    return {
      approved: false,
      spreadPct,
      volumeRatio1h,
      trend15m,
      trend1h,
      trend4h,
      alignedCount: bullCount,
      scoreDelta: -6,
      reason: `Spread Guard blocked ${input.symbol}: bid-ask spread ${spreadPct.toFixed(3)}% exceeds ${maxSpread.toFixed(2)}% cap.`,
    };
  }

  // Block 2: Severe multi-timeframe bearish breakdown (falling knife)
  if (bearCount >= 2 && trend15m === 'BEAR') {
    return {
      approved: false,
      spreadPct,
      volumeRatio1h,
      trend15m,
      trend1h,
      trend4h,
      alignedCount: bullCount,
      scoreDelta: -5,
      reason: `MTF Gate blocked ${input.symbol}: falling knife across timeframes (15m ${trend15m} · 1h ${trend1h} · 4h ${trend4h}).`,
    };
  }

  // Block 3: Dead liquidity / fake breakout with ultra-thin volume
  if (input.candles1h.length >= 6 && volumeRatio1h < 0.35 && bullCount < 2) {
    return {
      approved: false,
      spreadPct,
      volumeRatio1h,
      trend15m,
      trend1h,
      trend4h,
      alignedCount: bullCount,
      scoreDelta: -4,
      reason: `Volume Gate blocked ${input.symbol}: weak 1h volume (${volumeRatio1h}x avg) without MTF alignment.`,
    };
  }

  const scoreDelta =
    bullCount === 3 && volumeRatio1h >= 1.15
      ? 4
      : bullCount >= 2
        ? 2
        : 0;

  return {
    approved: true,
    spreadPct,
    volumeRatio1h,
    trend15m,
    trend1h,
    trend4h,
    alignedCount: bullCount,
    scoreDelta,
    reason: `MTF & Liquidity PASS (${input.symbol}): 15m ${trend15m} · 1h ${trend1h} · 4h ${trend4h} · Vol ${volumeRatio1h}x · Spread ${spreadPct.toFixed(3)}%.`,
  };
}

/**
 * 4B. Smart Pullback Limit-Buy Price Calculator:
 * Places a resting Maker LIMIT BUY slightly below best ask to save Taker fees & avoid spike slippage.
 */
export function computeSmartPullbackLimitPrice(input: {
  bestBid: number;
  bestAsk: number;
  pullbackPct: number;
  tickSize?: number;
}): number {
  const refPrice = input.bestBid > 0 ? input.bestBid : input.bestAsk;
  if (!Number.isFinite(refPrice) || refPrice <= 0) return 0;
  const pct = clamp(Number(input.pullbackPct) || 0.2, 0.05, 3.0);
  let target = refPrice * (1 - pct / 100);
  if (input.bestAsk > 0 && target >= input.bestAsk) {
    target = input.bestAsk * 0.999;
  }
  const tick = Number(input.tickSize);
  if (Number.isFinite(tick) && tick > 0) {
    const snapped = Math.floor(target / tick) * tick;
    const decimals = tick < 1 ? Math.min(8, Math.ceil(-Math.log10(tick))) : 0;
    return Number(snapped.toFixed(decimals));
  }
  return roundPx(target);
}

/**
 * 5A. Portfolio Correlation Guard:
 * Prevents stacking multiple high-correlation altcoins simultaneously so one BTC dip
 * never turns the entire account red at once.
 */
const CORE_BTC_ANCHOR = new Set(['BTC', 'BTCUSDT']);
const HIGH_CORRELATION_ALT_BUCKET = new Set([
  'ETH',
  'SOL',
  'BNB',
  'AVAX',
  'LINK',
  'ARB',
  'XRP',
  'ADA',
  'DOGE',
  'ONDO',
  'SUI',
  'INJ',
  'RENDER',
]);

export function evaluatePortfolioCorrelationGuard(input: {
  enabled: boolean;
  candidateSymbol: string;
  openSymbols: string[];
  lastEntryAtIso: string | null;
  nowMs?: number;
  minAltStaggerMinutes?: number;
  maxCorrelatedAlts?: number;
}): CorrelationGuardDecision {
  const sym = input.candidateSymbol.toUpperCase().replace(/USDT$/, '');
  const openClean = input.openSymbols.map((s) => s.toUpperCase().replace(/USDT$/, ''));
  const correlatedAltsOpen = openClean.filter((s) => HIGH_CORRELATION_ALT_BUCKET.has(s));

  if (!input.enabled) {
    return {
      allowed: true,
      correlatedOpenCount: correlatedAltsOpen.length,
      reason: 'Correlation Guard disabled by user.',
    };
  }

  // BTC is the anchor — always allowed alongside 1 alt (subject to maxConcurrentPositions)
  if (CORE_BTC_ANCHOR.has(sym)) {
    return {
      allowed: true,
      correlatedOpenCount: correlatedAltsOpen.length,
      reason: 'BTC anchor allowed alongside altcoin exposure.',
    };
  }

  const maxAlts = Math.max(1, input.maxCorrelatedAlts ?? 1);
  if (HIGH_CORRELATION_ALT_BUCKET.has(sym) && correlatedAltsOpen.length >= maxAlts) {
    return {
      allowed: false,
      correlatedOpenCount: correlatedAltsOpen.length,
      reason: `Correlation Guard blocked ${sym}: already holding ${correlatedAltsOpen.join(', ')} (max ${maxAlts} correlated altcoin at once so BTC dips never pull all trades red together).`,
    };
  }

  // Also enforce staggered entry spacing (>= 20 min) after any prior open entry
  const minStagger = Math.max(5, input.minAltStaggerMinutes ?? 20);
  if (openClean.length > 0 && input.lastEntryAtIso) {
    const lastMs = Date.parse(input.lastEntryAtIso);
    const now = input.nowMs ?? Date.now();
    if (Number.isFinite(lastMs)) {
      const elapsedMin = (now - lastMs) / 60_000;
      if (elapsedMin < minStagger) {
        const waitMin = Math.ceil(minStagger - elapsedMin);
        return {
          allowed: false,
          correlatedOpenCount: correlatedAltsOpen.length,
          reason: `Correlation Stagger Guard: wait ${waitMin}m before adding another position to avoid correlated cluster entries.`,
        };
      }
    }
  }

  return {
    allowed: true,
    correlatedOpenCount: correlatedAltsOpen.length,
    reason: `Correlation Guard PASS (${correlatedAltsOpen.length}/${maxAlts} correlated alts active).`,
  };
}

/**
 * 5B. Fear & Greed Contrarian Smart Sizing:
 * - Extreme Fear (0–25): Best historical contrarian value zone -> +15% size (1.15x) on Blue-Chips, -2 score boost.
 * - Fear (26–44): Slight value edge -> 1.05x size.
 * - Neutral (45–64): Standard 1.00x size.
 * - Greed (65–77): Tighten entries (+3 score) & trim size to 0.85x.
 * - Extreme Greed (78–100): High top-chasing risk -> cut size to 0.65x & tighten score +6!
 */
export function evaluateFearGreedSmartSizing(
  snapshot: FearGreedSnapshot | null | undefined,
  enabled: boolean
): FearGreedSizingDecision {
  if (!enabled || !snapshot || !Number.isFinite(snapshot.value)) {
    return {
      sizeMultiplier: 1.0,
      minScoreBoost: 0,
      regimeLabel: 'Standard (1.0x)',
      reason: 'Fear & Greed smart sizing neutral (1.0x).',
    };
  }

  const val = clamp(Math.round(snapshot.value), 0, 100);
  if (val <= 25) {
    return {
      sizeMultiplier: 1.15,
      minScoreBoost: -2,
      regimeLabel: `Extreme Fear (${val}) · Value Boost 1.15x`,
      reason: `Extreme Fear (${val}/100) contrarian value zone — boosting Blue-Chip allocation to 1.15x.`,
    };
  }
  if (val <= 44) {
    return {
      sizeMultiplier: 1.05,
      minScoreBoost: -1,
      regimeLabel: `Fear (${val}) · Accumulate 1.05x`,
      reason: `Fear zone (${val}/100) — gentle 1.05x accumulation sizing.`,
    };
  }
  if (val <= 64) {
    return {
      sizeMultiplier: 1.0,
      minScoreBoost: 0,
      regimeLabel: `Neutral (${val}) · Standard 1.0x`,
      reason: `Neutral sentiment (${val}/100) — baseline 1.0x sizing.`,
    };
  }
  if (val <= 77) {
    return {
      sizeMultiplier: 0.85,
      minScoreBoost: 3,
      regimeLabel: `Greed (${val}) · Trim 0.85x`,
      reason: `Greed (${val}/100) — trimming stake to 0.85x and tightening Gem Score +3.`,
    };
  }
  return {
    sizeMultiplier: 0.65,
    minScoreBoost: 6,
    regimeLabel: `Extreme Greed (${val}) · Defensive 0.65x`,
    reason: `Extreme Greed (${val}/100) top-risk zone — cutting stake to 0.65x and tightening entry score +6.`,
  };
}
