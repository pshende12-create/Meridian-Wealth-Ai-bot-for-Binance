/**
 * Pure Quant Engine & Safety Guardrails for Dedicated Binance USDT-M Futures Scalping Bot.
 * Designed strictly for high-speed short-duration scalping (1m/5m LONG & SHORT)
 * with fee-cleared Break-Even stop locking, tight peak-trailing profit capture,
 * strict ISOLATED margin enforcement, and daily loss circuit breakers.
 * Zero UI or DOM dependencies — 100% deterministic and unit-testable.
 */

import { DEFAULT_FUTURES_UNIVERSE_PAIRS, sanitizeCustomPairList } from './binanceAssetUniverse.ts';
import { resolveRealFeeClearedBeFrac } from './realBotParityGuards.ts';
import {
  computeOptimumFuturesMaxPositions,
  resolveEffectiveMaxPositions,
  type MaxPositionsMode,
  type OptimumSlotsResult,
} from './balanceOptimumSlots.ts';

export type FuturesDirection = 'LONG' | 'SHORT';
export type FuturesEnvironment = 'live_futures' | 'testnet_futures';
export type FuturesExecutionMode = 'futures_test_order' | 'futures_live';
export type FuturesStrategyMode =
  | 'rally_hunter'
  | 'top_trader_swing'
  | 'trend_sniper'
  | 'volatility_hunter'
  | 'pair_hedge';

export interface FuturesEndpointCandidate {
  environment: FuturesEnvironment;
  origin: string;
  host: string;
}

export const FUTURES_CANONICAL_PAIR_ORDER = [
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'DOGEUSDT',
] as const;

export const BINANCE_ALLOWED_FUTURES_PAIRS = new Set<string>(FUTURES_CANONICAL_PAIR_ORDER);

export const PUMP_RADAR_MIN_QUOTE_VOL_USDT = 50_000_000;

export function isValidUsdtPerpetualPair(pair: string): boolean {
  return /^[A-Z0-9]{2,14}USDT$/.test(pair.trim().toUpperCase());
}

const ALLOWED_FUTURES_HOSTS = new Map<string, FuturesEnvironment>([
  ['fapi.binance.com', 'live_futures'],
  ['testnet.binancefuture.com', 'testnet_futures'],
]);

export function resolveBinanceFuturesEndpoint(
  envInput?: string,
  customBaseUrl?: string
): FuturesEndpointCandidate {
  const custom = (customBaseUrl || '').trim();
  if (custom) {
    try {
      const parsed = new URL(custom);
      if (parsed.protocol === 'https:') {
        const matchedEnv = ALLOWED_FUTURES_HOSTS.get(parsed.hostname.toLowerCase());
        if (matchedEnv) {
          return {
            environment: matchedEnv,
            origin: `https://${parsed.hostname.toLowerCase()}`,
            host: parsed.hostname.toLowerCase(),
          };
        }
      }
    } catch {
      // Ignore malformed custom URL
    }
  }

  const normalized = String(envInput || '').trim().toLowerCase();
  if (normalized === 'testnet' || normalized === 'testnet_futures') {
    return {
      environment: 'testnet_futures',
      origin: 'https://testnet.binancefuture.com',
      host: 'testnet.binancefuture.com',
    };
  }
  return {
    environment: 'live_futures',
    origin: 'https://fapi.binance.com',
    host: 'fapi.binance.com',
  };
}

export function getBinanceFuturesAutoDetectCandidates(
  envInput?: string,
  customBaseUrl?: string,
  preferredEnv?: string
): FuturesEndpointCandidate[] {
  const ordered: FuturesEndpointCandidate[] = [];
  const pushUnique = (c: FuturesEndpointCandidate) => {
    if (!ordered.some((item) => item.origin === c.origin)) {
      ordered.push(c);
    }
  };

  if (preferredEnv && preferredEnv !== 'auto') {
    pushUnique(resolveBinanceFuturesEndpoint(preferredEnv, undefined));
  }
  pushUnique(resolveBinanceFuturesEndpoint(envInput, customBaseUrl));
  pushUnique({
    environment: 'live_futures',
    origin: 'https://fapi.binance.com',
    host: 'fapi.binance.com',
  });
  pushUnique({
    environment: 'testnet_futures',
    origin: 'https://testnet.binancefuture.com',
    host: 'testnet.binancefuture.com',
  });
  return ordered;
}

export type FuturesEntryFilterMode = 'strict_sniper' | 'balanced_active' | 'fast_active';

export type FuturesFilterRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface FuturesEntryFilterPresetMeta {
  mode: FuturesEntryFilterMode;
  label: string;
  shortLabel: string;
  frequencyLabel: string;
  riskLevel: FuturesFilterRiskLevel;
  riskScoreOutOf10: number;
  riskBadge: string;
  warningHeadline: string;
  warningBullets: string[];
  psychologyFit: string;
  recommendedCapitalRule: string;
  summary: string;
  realMoneyAdvice: string;
  recommendedPullbackEnabled: boolean;
  recommendedPullbackOffsetPct: number;
  recommendedCooldownSec: number;
}

export const FUTURES_ENTRY_FILTER_PRESETS: Record<
  FuturesEntryFilterMode,
  FuturesEntryFilterPresetMeta
> = {
  strict_sniper: {
    mode: 'strict_sniper',
    label: 'Ultra-Strict Sniper',
    shortLabel: 'Strict Sniper',
    frequencyLabel: 'Very Few Trades (Highest Filter)',
    riskLevel: 'LOW',
    riskScoreOutOf10: 3,
    riskBadge: 'LOW RISK (3/10) · Conservative',
    warningHeadline: 'Lowest Risk & Drawdown — But Expect Long Idle Waiting Periods',
    warningBullets: [
      'Takes very few trades (sometimes 0-2 trades/day) because all 11 strict gates + 0.50% dip pullback must align.',
      'Lowest fee burn and lowest whipsaw stop-loss rate among all 3 modes.',
      'Futures leverage still carries liquidation/SL risk — never exceed 2x-3x Isolated margin.',
    ],
    psychologyFit:
      'Best for patient, capital-preservation traders who hate stop-losses and prefer waiting for rare A+ trends.',
    recommendedCapitalRule: 'Start with $10-$25 margin at 2x-3x Isolated (<= 1-2% of portfolio per trade).',
    summary:
      'Requires 1m live candle match, strict 5m+15m+1h alignment, Chop >= 28%, EMA stretch <= 0.25%, Score >= 82, and 0.50% Pullback Sniper. Best for maximum selectivity, but may stay idle for hours/days in choppy markets.',
    realMoneyAdvice:
      'Safest default for Real Money Futures when you prefer waiting for rare A+ setups.',
    recommendedPullbackEnabled: true,
    recommendedPullbackOffsetPct: 0.5,
    recommendedCooldownSec: 180,
  },
  balanced_active: {
    mode: 'balanced_active',
    label: 'Balanced Active',
    shortLabel: 'Balanced Active',
    frequencyLabel: '3x-5x More Trades (Recommended)',
    riskLevel: 'MEDIUM',
    riskScoreOutOf10: 6,
    riskBadge: 'MEDIUM RISK (6/10) · Balanced',
    warningHeadline: 'Moderate Risk — 3x-5x More Trades Means More Stop-Losses & Fees Too',
    warningBullets: [
      'Relaxes score (70+), chop (18%+), EMA stretch (0.55%) & 0.18% dip pullback so bots enter much more frequently.',
      'Higher trade count increases occasional sideways stop-losses and cumulative Binance trading fees compared to Strict Sniper.',
      'Hard Stop-Loss, Isolated Margin, Break-Even Lock, Order Book Walls & Crowd Squeeze shields remain ON.',
    ],
    psychologyFit:
      'Best for balanced traders who want regular daily action without extreme chop or constant stress.',
    recommendedCapitalRule: 'Test 15-20 trades in Paper Arena first; live start at $10 margin, 2x-3x Isolated.',
    summary:
      'Relaxes over-strict blocks (Score >= 70, Chop >= 18%, EMA stretch <= 0.55%, ignores 1s live 1m flicker on strong 76+ trends, tighter 0.18% Pullback Sniper). Keeps Isolated Margin, Hard SL, Break-Even Lock, Order Book Walls & Crowd Squeeze shields ON.',
    realMoneyAdvice:
      'Recommended to test in Paper Futures first (15-20 trades) before using small $10 margin / 2x-3x Isolated on Real Futures.',
    recommendedPullbackEnabled: true,
    recommendedPullbackOffsetPct: 0.18,
    recommendedCooldownSec: 90,
  },
  fast_active: {
    mode: 'fast_active',
    label: 'Fast Active',
    shortLabel: 'Fast Active',
    frequencyLabel: 'High Frequency (Most Trades)',
    riskLevel: 'HIGH',
    riskScoreOutOf10: 9,
    riskBadge: 'HIGH RISK (9/10) · Aggressive',
    warningHeadline: 'HIGH RISK WARNING: High-Frequency Entries Can Trigger Rapid Stop-Losses & Fee Drain',
    warningBullets: [
      'Turns OFF Pullback Sniper wait (instant entry), drops min score to 60+ & chop to 10%+, and disables hard Order Book wall blocks.',
      'In choppy/sideways markets, rapid back-to-back stop-losses and 0.06%-0.10% round-trip fees can erode capital quickly.',
      'Strongly recommended ONLY for Paper Trading stress tests or experienced traders using tiny $10 margin at max 2x-3x Isolated.',
    ],
    psychologyFit:
      'Only for active high-risk-tolerance traders who stay calm during quick losing streaks and monitor drawdown closely.',
    recommendedCapitalRule: 'Paper test first! If live, strictly cap at $10 margin, 2x-3x Isolated & -1.5% Daily Loss Halt.',
    summary:
      'Active scalping filter (Score >= 60, Chop >= 10%, EMA stretch <= 0.95%, instant entry without pullback wait, 45s cooldown). Keeps Hard SL, Isolated Margin, Break-Even Lock, Daily Loss Halt & Extreme Squeeze Shield active.',
    realMoneyAdvice:
      'Best for Paper Futures testing & fast feedback. Higher whipsaw/fee risk on Real Money — use small $10 margin & 2x-3x max if enabled live.',
    recommendedPullbackEnabled: false,
    recommendedPullbackOffsetPct: 0.12,
    recommendedCooldownSec: 45,
  },
};

export function sanitizeFuturesEntryFilterMode(raw: unknown): FuturesEntryFilterMode {
  if (raw === 'balanced_active' || raw === 'fast_active' || raw === 'strict_sniper') {
    return raw;
  }
  return 'strict_sniper';
}

export interface FuturesEntryFilterThresholds {
  mode: FuturesEntryFilterMode;
  minScore: number;
  candidateMinScoreFloor: number;
  requireLive1mCandleMatch: boolean;
  live1mOverrideMinScore: number;
  macro15mBlockPct: number;
  trend5mBlockPct: number;
  trend1hBlockPct: number;
  minChopEfficiency: number;
  maxEmaStretchPct: number;
  rsiOverbought: number;
  rsiOversold: number;
  minCandleRangePct: number;
  enforceOrderBookWalls: boolean;
  enforceCrowdSqueeze: boolean;
  topTraderMinScore: number;
  topTraderMinChopPct: number;
  sameDirSecondMinScore: number;
}

export function resolveFuturesEntryFilterThresholds(
  config: Pick<FuturesScalpConfig, 'entryFilterMode' | 'highAccuracySwingMode' | 'strategyMode'>
): FuturesEntryFilterThresholds {
  const mode = sanitizeFuturesEntryFilterMode(config.entryFilterMode);
  const highAccuracy = config.highAccuracySwingMode !== false;
  const isTopTraderSwing = config.strategyMode === 'top_trader_swing';

  if (mode === 'fast_active') {
    return {
      mode,
      minScore: isTopTraderSwing ? 64 : 60,
      candidateMinScoreFloor: 60,
      requireLive1mCandleMatch: false,
      live1mOverrideMinScore: 0,
      macro15mBlockPct: 0.65,
      trend5mBlockPct: 0.55,
      trend1hBlockPct: 1.4,
      minChopEfficiency: 0.1,
      maxEmaStretchPct: 0.95,
      rsiOverbought: 82,
      rsiOversold: 18,
      minCandleRangePct: 0.03,
      enforceOrderBookWalls: false,
      enforceCrowdSqueeze: true,
      topTraderMinScore: 64,
      topTraderMinChopPct: 14,
      sameDirSecondMinScore: 72,
    };
  }

  if (mode === 'balanced_active') {
    return {
      mode,
      minScore: isTopTraderSwing ? 72 : highAccuracy ? 70 : 66,
      candidateMinScoreFloor: 66,
      requireLive1mCandleMatch: true,
      live1mOverrideMinScore: 76,
      macro15mBlockPct: 0.35,
      trend5mBlockPct: 0.28,
      trend1hBlockPct: 0.85,
      minChopEfficiency: 0.18,
      maxEmaStretchPct: 0.55,
      rsiOverbought: 78,
      rsiOversold: 22,
      minCandleRangePct: 0.045,
      enforceOrderBookWalls: true,
      enforceCrowdSqueeze: true,
      topTraderMinScore: 72,
      topTraderMinChopPct: 22,
      sameDirSecondMinScore: 80,
    };
  }

  // Default: 'strict_sniper' (preserves original ultra-selective gates)
  return {
    mode: 'strict_sniper',
    minScore: isTopTraderSwing ? 80 : highAccuracy ? 82 : 74,
    candidateMinScoreFloor: 74,
    requireLive1mCandleMatch: true,
    live1mOverrideMinScore: 101,
    macro15mBlockPct: 0.15,
    trend5mBlockPct: 0.1,
    trend1hBlockPct: 0.35,
    minChopEfficiency: 0.28,
    maxEmaStretchPct: 0.25,
    rsiOverbought: 74,
    rsiOversold: 26,
    minCandleRangePct: 0.06,
    enforceOrderBookWalls: true,
    enforceCrowdSqueeze: true,
    topTraderMinScore: 80,
    topTraderMinChopPct: 34,
    sameDirSecondMinScore: 88,
  };
}

export function applyFuturesEntryFilterPreset(
  config: FuturesScalpConfig,
  mode: FuturesEntryFilterMode
): FuturesScalpConfig {
  const safeMode = sanitizeFuturesEntryFilterMode(mode);
  const preset = FUTURES_ENTRY_FILTER_PRESETS[safeMode];
  return sanitizeFuturesScalpConfig({
    ...config,
    entryFilterMode: safeMode,
    pullbackSniperEnabled: preset.recommendedPullbackEnabled,
    pullbackOffsetPct: preset.recommendedPullbackOffsetPct,
    cooldownSec: preset.recommendedCooldownSec,
  });
}

export interface FuturesScalpConfig {
  leverage: number; // Clamped 1..10 (default 3x Safe Isolated)
  marginPerTradeUsdt: number; // Clamped 5..2500 (default $10)
  maxConcurrentPositions: number; // 1..4 Real (default 2), 1..8 Paper
  maxPositionsMode?: MaxPositionsMode;
  cooldownSec: number; // 20..600 (default 180s to prevent revenge over-trading)
  autoEntryEnabled: boolean;
  autoBreakEvenZeroLoss: boolean; // Locks fee-cleared BE (+0.18% at +0.85% in High-Accuracy, +0.14% at +0.45% in Fast 1m)
  autoPeakTrailingExit: boolean; // Ratchets peak trail (0.42% at +1.75% in High-Accuracy, 0.24% at +0.68% in Fast 1m)
  btcCrashShieldEnabled: boolean;
  isolatedMarginOnly: boolean; // Always true on guardrails
  dailyMaxLossPct: number; // Clamped 0.5..3.0 (default 1.5%)
  maxConsecutiveSlHalt: number; // Default 3
  allowShortScalps: boolean;
  allowLongScalps: boolean;
  loopIntervalSec: 5 | 10 | 15;
  strategyMode: FuturesStrategyMode;
  entryFilterMode?: FuturesEntryFilterMode; // User-selectable strictness: strict_sniper | balanced_active | fast_active
  whaleOrderBookFilterEnabled: boolean; // Checks Order Book Buy/Sell walls, Whale vs Public ratio & Funding squeeze
  pullbackSniperEnabled: boolean; // Waits for better pullback price (LONG -X%, SHORT +X%) + bounce confirmation before entering
  pullbackOffsetPct: number; // User-configurable sniper offset % (clamped 0.05..3.0, default 0.50%)
  adaptiveLearningEnabled: boolean; // Self-Learning Brain: Mistake Guard cooldown, Tilt Shield & Loss-Autopsy sizing
  highAccuracySwingMode: boolean; // 5m+15m+1h MTF alignment + Anti-Chop Shield + Score >= 82 + Noise-Safe SL (0.85-1.15%) & 1:2 R:R
  makerLimitEntryEnabled: boolean; // Uses Post-Only Maker LIMIT entry (0.02% fee vs 0.04-0.05% Taker)
  pumpCrashRadarEnabled: boolean; // Scans all $50M+ liquid USDT-M pairs for instant pump/crash events
  pumpCrashAutoTradeEnabled: boolean; // Opt-in toggle: auto-execute verified Pump & Crash Radar alerts
  paperDipScoutEnabled?: boolean; // Adaptive Paper-Dip Scout: enters Real when red Paper trade holds valid trend at better price
  activePairs?: string[]; // Active Binance USDT-M Futures pairs scanned (defaults to 20 safe $50M+ blue-chip pairs)
}

export const DEFAULT_FUTURES_SCALP_CONFIG: FuturesScalpConfig = {
  leverage: 3,
  marginPerTradeUsdt: 10,
  maxConcurrentPositions: 2,
  maxPositionsMode: 'manual',
  cooldownSec: 180,
  autoEntryEnabled: true,
  autoBreakEvenZeroLoss: true,
  autoPeakTrailingExit: true,
  btcCrashShieldEnabled: true,
  isolatedMarginOnly: true,
  dailyMaxLossPct: 1.5,
  maxConsecutiveSlHalt: 3,
  allowShortScalps: true,
  allowLongScalps: true,
  loopIntervalSec: 5,
  strategyMode: 'rally_hunter',
  entryFilterMode: 'strict_sniper',
  whaleOrderBookFilterEnabled: true,
  pullbackSniperEnabled: true,
  pullbackOffsetPct: 0.5,
  adaptiveLearningEnabled: true,
  highAccuracySwingMode: true,
  makerLimitEntryEnabled: true,
  pumpCrashRadarEnabled: true,
  pumpCrashAutoTradeEnabled: true,
  paperDipScoutEnabled: true,
  activePairs: [...DEFAULT_FUTURES_UNIVERSE_PAIRS],
};

export function sanitizeFuturesScalpConfig(
  raw: Partial<FuturesScalpConfig> | null | undefined,
  options?: { maxPositionsCap?: number }
): FuturesScalpConfig {
  const maxPositionsCap = Math.max(1, Math.min(8, Math.round(options?.maxPositionsCap ?? 4)));
  const levRaw = Number(raw?.leverage);
  const leverage = Number.isFinite(levRaw)
    ? Math.min(10, Math.max(1, Math.round(levRaw)))
    : DEFAULT_FUTURES_SCALP_CONFIG.leverage;

  const marginRaw = Number(raw?.marginPerTradeUsdt);
  const marginPerTradeUsdt = Number.isFinite(marginRaw)
    ? Math.min(250000, Math.max(5, Math.round(marginRaw)))
    : DEFAULT_FUTURES_SCALP_CONFIG.marginPerTradeUsdt;

  const maxPosRaw = Number(raw?.maxConcurrentPositions);
  const maxConcurrentPositions = Number.isFinite(maxPosRaw)
    ? Math.min(maxPositionsCap, Math.max(1, Math.round(maxPosRaw)))
    : DEFAULT_FUTURES_SCALP_CONFIG.maxConcurrentPositions;

  const cdRaw = Number(raw?.cooldownSec);
  const cooldownSec = Number.isFinite(cdRaw)
    ? Math.min(600, Math.max(20, Math.round(cdRaw)))
    : DEFAULT_FUTURES_SCALP_CONFIG.cooldownSec;

  const dlRaw = Number(raw?.dailyMaxLossPct);
  const dailyMaxLossPct = Number.isFinite(dlRaw)
    ? Number(Math.min(3.0, Math.max(0.5, dlRaw)).toFixed(2))
    : DEFAULT_FUTURES_SCALP_CONFIG.dailyMaxLossPct;

  const consecRaw = Number(raw?.maxConsecutiveSlHalt);
  const maxConsecutiveSlHalt = Number.isFinite(consecRaw)
    ? Math.min(5, Math.max(1, Math.round(consecRaw)))
    : DEFAULT_FUTURES_SCALP_CONFIG.maxConsecutiveSlHalt;

  const loopIntervalSec: 5 | 10 | 15 =
    raw?.loopIntervalSec === 10 || raw?.loopIntervalSec === 15 ? raw.loopIntervalSec : 5;

  const strategyMode: FuturesStrategyMode =
    raw?.strategyMode === 'top_trader_swing' ||
    raw?.strategyMode === 'trend_sniper' ||
    raw?.strategyMode === 'volatility_hunter' ||
    raw?.strategyMode === 'pair_hedge' ||
    raw?.strategyMode === 'rally_hunter'
      ? raw.strategyMode
      : 'rally_hunter';

  const pullbackOffsetRaw = Number(raw?.pullbackOffsetPct);
  const pullbackOffsetPct = Number.isFinite(pullbackOffsetRaw)
    ? Number(Math.min(3.0, Math.max(0.05, pullbackOffsetRaw)).toFixed(2))
    : DEFAULT_FUTURES_SCALP_CONFIG.pullbackOffsetPct;

  return {
    leverage,
    marginPerTradeUsdt,
    maxConcurrentPositions,
    maxPositionsMode: raw?.maxPositionsMode === 'auto' ? 'auto' : 'manual',
    cooldownSec,
    autoEntryEnabled: raw?.autoEntryEnabled !== false,
    autoBreakEvenZeroLoss: raw?.autoBreakEvenZeroLoss !== false,
    autoPeakTrailingExit: raw?.autoPeakTrailingExit !== false,
    btcCrashShieldEnabled: raw?.btcCrashShieldEnabled !== false,
    isolatedMarginOnly: true,
    dailyMaxLossPct,
    maxConsecutiveSlHalt,
    allowShortScalps: raw?.allowShortScalps !== false,
    allowLongScalps: raw?.allowLongScalps !== false,
    loopIntervalSec,
    strategyMode,
    entryFilterMode: sanitizeFuturesEntryFilterMode(raw?.entryFilterMode),
    whaleOrderBookFilterEnabled: raw?.whaleOrderBookFilterEnabled !== false,
    pullbackSniperEnabled: raw?.pullbackSniperEnabled !== false,
    pullbackOffsetPct,
    adaptiveLearningEnabled: raw?.adaptiveLearningEnabled !== false,
    highAccuracySwingMode: raw?.highAccuracySwingMode !== false,
    makerLimitEntryEnabled: raw?.makerLimitEntryEnabled !== false,
    pumpCrashRadarEnabled: raw?.pumpCrashRadarEnabled !== false,
    pumpCrashAutoTradeEnabled: raw?.pumpCrashAutoTradeEnabled !== false,
    paperDipScoutEnabled: raw?.paperDipScoutEnabled !== false,
    activePairs: sanitizeCustomPairList(raw?.activePairs, 'futures'),
  };
}

export function resolveFuturesEffectiveMaxPositions(params: {
  config: FuturesScalpConfig;
  walletBalanceUsdt: number;
  freeMarginUsdt?: number;
  isPaper?: boolean;
}): {
  mode: MaxPositionsMode;
  effectiveMaxPositions: number;
  optimum: OptimumSlotsResult;
} {
  const mode: MaxPositionsMode = params.config.maxPositionsMode === 'auto' ? 'auto' : 'manual';
  const optimum = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: params.walletBalanceUsdt,
    freeMarginUsdt: params.freeMarginUsdt,
    marginPerTradeUsdt: params.config.marginPerTradeUsdt,
    leverage: params.config.leverage,
    isPaper: params.isPaper,
  });
  const effectiveMaxPositions = resolveEffectiveMaxPositions({
    mode,
    manualMax: params.config.maxConcurrentPositions,
    optimumResult: optimum,
  });
  return { mode, effectiveMaxPositions, optimum };
}

export interface FuturesKlineBar {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  takerBuyBaseVolume?: number;
}

export interface FuturesScalpSetup {
  symbol: string; // e.g. 'BNB'
  pair: string; // e.g. 'BNBUSDT'
  direction: FuturesDirection;
  markPrice: number;
  change24hPct: number;
  emaFast: number;
  emaSlow: number;
  emaSpreadPct: number;
  rsi1m: number;
  volumeSurgeRatio: number; // current vs avg 20 bars
  takerBuyRatio: number; // 0..1
  candleRangePct?: number; // 1m volatility range %
  volatilityScore?: number; // 0..100 clean scalping volatility suitability
  scalpScore: number; // 0..100
  qualified: boolean;
  disqualifyReason?: string;
  setupLabel: string;
  entryPrice: number;
  feeClearedBreakEvenPrice: number;
  breakEvenTriggerPrice: number;
  stopLossPrice: number;
  stopLossDistancePct: number;
  takeProfit1Price: number;
  takeProfit2Price: number;
  trailingTriggerPrice: number;
  trailingCallbackPct: number;
  rewardToRiskRatio: number;
  notionalUsdt: number;
  marginUsdt: number;
  leverage: number;
  estQty: number;
  estRoundTripFeeUsdt: number;
  maxSlLossUsdt: number; // Loss if SL hits before BE
  projectedNetProfitTp1Usdt: number;
  projectedNetProfitTp2Usdt: number;
  projectedRoeTp1Pct: number;
  projectedRoeTp2Pct: number;
  reasonSummary: string;
  recommendedPullbackEntryPrice?: number;
  marketIntel?: FuturesMarketIntelligence;
  sourceTag?: 'CORE_SCANNER' | 'PUMP_CRASH_RADAR';
  accuracyProfile?: 'high_accuracy_5m_15m' | 'fast_1m_scalp';
  chopEfficiencyPct?: number; // Directional Efficiency Ratio 0..100 (< 28% = choppy sideways trap)
  trend5mPct?: number; // 5m multi-timeframe drift %
  trend1hPct?: number; // 1h macro trend drift %
}

export interface FuturesMarketIntelligenceInput {
  bidDepthUsdt?: number;
  askDepthUsdt?: number;
  whaleLongPct?: number; // 0..100 (Binance Top Trader Long/Short Position Ratio)
  publicLongPct?: number; // 0..100 (Binance Global Retail Account Long/Short Ratio)
  fundingRatePct?: number; // e.g. 0.01 = +0.01% per 8h
  dataSource?: 'live_binance' | 'derived_flow';
}

export interface FuturesMarketIntelligence {
  orderBookImbalancePct: number; // -100..+100 (+ = Buy pressure, - = Sell pressure)
  bidDepthUsdt: number;
  askDepthUsdt: number;
  wallAlert:
    | 'NONE'
    | 'SELL_WALL_OVERHEAD'
    | 'BUY_WALL_BELOW'
    | 'STRONG_BID_SUPPORT'
    | 'STRONG_ASK_PRESSURE';
  whaleLongPct: number; // 0..100
  publicLongPct: number; // 0..100
  whaleBias: 'WHALE_LONG' | 'WHALE_SHORT' | 'NEUTRAL';
  crowdTrap: 'NONE' | 'CROWDED_LONG_SQUEEZE_RISK' | 'CROWDED_SHORT_SQUEEZE_RISK';
  fundingRatePct: number; // per 8h in %
  intelScoreDelta: number; // points added/subtracted to scalpScore
  summary: string;
  dataSource: 'live_binance' | 'derived_flow';
}

export interface PendingPullbackSniperOrder {
  pair: string;
  symbol: string;
  direction: FuturesDirection;
  signalPrice: number;
  targetEntryPrice: number; // 0.09% better price than signalPrice
  invalidationPrice: number; // 0.24% opposite move -> trend failed, auto-cancel
  chaseCancelPrice: number; // 0.22% runaway move -> missed dip, auto-cancel
  touchedTargetZone: boolean;
  bestSeenPrice: number;
  ticksWaited: number;
  maxWaitTicks: number;
  armedAtIso: string;
  setup: FuturesScalpSetup;
  sourceTag?: 'CORE_SCANNER' | 'PUMP_CRASH_RADAR';
}

export type PumpCrashEventType =
  | 'EARLY_PUMP_IGNITION'
  | 'EARLY_FLASH_CRASH'
  | 'PUMP_EXHAUSTION_SHORT'
  | 'CRASH_SNAPBACK_LONG';

export interface PumpCrashAlert {
  pair: string;
  symbol: string;
  eventType: PumpCrashEventType;
  recommendedDirection: FuturesDirection;
  move1mPct: number;
  move3mPct: number;
  change24hPct: number;
  quoteVolume24hUsdt: number;
  volumeSurgeRatio: number;
  rsi1m: number;
  rejectionWickPct: number;
  markPrice: number;
  radarScore: number; // 0..100
  summary: string;
  detectedAtIso: string;
  setup: FuturesScalpSetup;
}

/**
 * Keeps scanner table rows in a fixed, stable canonical order so assets never jump
 * up and down while the user is reading live prices or scores.
 */
export function sortFuturesSetupsFixedOrder(setups: FuturesScalpSetup[]): FuturesScalpSetup[] {
  const orderMap = new Map<string, number>(
    DEFAULT_FUTURES_UNIVERSE_PAIRS.map((pair, idx) => [pair, idx])
  );
  return [...setups].sort((a, b) => {
    const idxA = orderMap.get(a.pair) ?? 999;
    const idxB = orderMap.get(b.pair) ?? 999;
    if (idxA !== idxB) return idxA - idxB;
    return a.pair.localeCompare(b.pair);
  });
}

/**
 * Strategy-aware multi-asset candidate selector:
 * - trend_sniper: Highest win-rate single leader per tick; avoids opening two correlated positions in the same direction simultaneously.
 * - volatility_hunter: Targets the highest clean-volatility mover across the multi-asset universe (skipping flat chop).
 * - pair_hedge: Market-Neutral Cross-Asset Hedge — pairs #1 strongest LONG with #1 weakest SHORT on DIFFERENT assets (captures volatility dispersion without paying double fees on same-asset Long+Short).
 */
export function selectFuturesEntryCandidates(params: {
  setups: FuturesScalpSetup[];
  openPositions: Pick<OpenFuturesPosition, 'pair' | 'direction'>[];
  config: FuturesScalpConfig;
}): FuturesScalpSetup[] {
  const { setups, openPositions, config } = params;
  const thresholds = resolveFuturesEntryFilterThresholds(config);
  const openPairs = new Set(openPositions.map((p) => p.pair));
  const remainingSlots = Math.max(0, config.maxConcurrentPositions - openPositions.length);
  if (remainingSlots <= 0) return [];

  const eligible = setups.filter((s) => {
    if (!s.qualified || s.scalpScore < thresholds.candidateMinScoreFloor) return false;
    if (s.direction === 'LONG' && !config.allowLongScalps) return false;
    if (s.direction === 'SHORT' && !config.allowShortScalps) return false;
    if (openPairs.has(s.pair)) return false;
    return true;
  });

  if (eligible.length === 0) return [];

  if (config.strategyMode === 'pair_hedge') {
    const longs = eligible
      .filter((s) => s.direction === 'LONG')
      .sort((a, b) => b.scalpScore - a.scalpScore);
    const shorts = eligible
      .filter((s) => s.direction === 'SHORT')
      .sort((a, b) => b.scalpScore - a.scalpScore);

    const hasOpenLong = openPositions.some((p) => p.direction === 'LONG');
    const hasOpenShort = openPositions.some((p) => p.direction === 'SHORT');
    const picked: FuturesScalpSetup[] = [];

    // Prefer a balanced cross-asset pair (1 strongest LONG + 1 weakest SHORT)
    if (!hasOpenLong && longs[0] && picked.length < remainingSlots) {
      picked.push(longs[0]);
    }
    if (!hasOpenShort && shorts[0] && picked.length < remainingSlots) {
      if (!picked.some((p) => p.pair === shorts[0].pair)) {
        picked.push(shorts[0]);
      }
    }
    // If only one direction is currently qualified and no position open, allow top conviction leg
    if (picked.length === 0 && openPositions.length === 0) {
      const top = [...eligible].sort((a, b) => b.scalpScore - a.scalpScore)[0];
      if (top) picked.push(top);
    }
    return picked.slice(0, remainingSlots);
  }

  if (config.strategyMode === 'rally_hunter') {
    const ranked = [...eligible].sort((a, b) => {
      const bonusA =
        (a.sourceTag === 'PUMP_CRASH_RADAR' ? 14 : 0) +
        Math.min(18, Math.abs(a.change24hPct) * 0.75) +
        (a.volatilityScore ?? 60) * 0.35 +
        a.scalpScore * 0.65;
      const bonusB =
        (b.sourceTag === 'PUMP_CRASH_RADAR' ? 14 : 0) +
        Math.min(18, Math.abs(b.change24hPct) * 0.75) +
        (b.volatilityScore ?? 60) * 0.35 +
        b.scalpScore * 0.65;
      return bonusB - bonusA;
    });
    const best = ranked[0];
    return best ? [best] : [];
  }

  if (config.strategyMode === 'top_trader_swing') {
    const ranked = [...eligible]
      .filter(
        (s) =>
          s.scalpScore >= thresholds.topTraderMinScore &&
          (s.chopEfficiencyPct ?? 50) >= thresholds.topTraderMinChopPct
      )
      .sort((a, b) => {
        const fundA = a.marketIntel?.fundingRatePct ?? 0;
        const fundB = b.marketIntel?.fundingRatePct ?? 0;
        const carryA =
          (a.direction === 'LONG' && fundA <= -0.02) ||
          (a.direction === 'SHORT' && fundA >= 0.03)
            ? 12
            : 0;
        const carryB =
          (b.direction === 'LONG' && fundB <= -0.02) ||
          (b.direction === 'SHORT' && fundB >= 0.03)
            ? 12
            : 0;
        const scoreA = a.scalpScore + carryA + (a.chopEfficiencyPct ?? 40) * 0.2;
        const scoreB = b.scalpScore + carryB + (b.chopEfficiencyPct ?? 40) * 0.2;
        return scoreB - scoreA;
      });
    const best = ranked[0];
    return best ? [best] : [];
  }

  if (config.strategyMode === 'volatility_hunter') {
    const ranked = [...eligible]
      .filter((s) => (s.candleRangePct ?? 0.2) >= 0.1 && s.volumeSurgeRatio >= 1.1)
      .sort((a, b) => {
        const volA = (a.volatilityScore ?? 60) * 0.55 + a.scalpScore * 0.45;
        const volB = (b.volatilityScore ?? 60) * 0.55 + b.scalpScore * 0.45;
        return volB - volA;
      });
    const best = ranked[0] || [...eligible].sort((a, b) => b.scalpScore - a.scalpScore)[0];
    return best ? [best] : [];
  }

  // Default: 'trend_sniper' — highest conviction, max 1 entry per tick, avoid correlated same-direction pile-in
  const openDirs = new Set(openPositions.map((p) => p.direction));
  const sorted = [...eligible].sort((a, b) => b.scalpScore - a.scalpScore);
  const uncorrelatedBest = sorted.find((s) => !openDirs.has(s.direction));
  if (uncorrelatedBest) return [uncorrelatedBest];
  // Only allow a 2nd same-direction trade if score clears the active filter mode bar
  const ultraHigh = sorted.find((s) => s.scalpScore >= thresholds.sameDirSecondMinScore);
  return ultraHigh ? [ultraHigh] : [];
}

export function roundPrice(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (val >= 1000) return Number(val.toFixed(2));
  if (val >= 10) return Number(val.toFixed(3));
  if (val >= 1) return Number(val.toFixed(4));
  if (val >= 0.1) return Number(val.toFixed(5));
  if (val >= 0.01) return Number(val.toFixed(6));
  if (val >= 0.001) return Number(val.toFixed(7));
  if (val >= 0.0001) return Number(val.toFixed(8));
  return Number(val.toFixed(10));
}

function computeEmaSeries(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out: number[] = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function computeRsi(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss += Math.abs(diff);
  }
  avgGain /= period;
  avgLoss /= period;

  for (let i = period + 1; i < closes.length; i += 1) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 90;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

export function buildFuturesMarketIntelligence(params: {
  direction: FuturesDirection;
  takerBuyRatio: number;
  emaSpreadPct: number;
  change24hPct: number;
  input?: FuturesMarketIntelligenceInput;
}): FuturesMarketIntelligence {
  const { direction, takerBuyRatio, emaSpreadPct, change24hPct, input } = params;
  const hasLiveDepth =
    typeof input?.bidDepthUsdt === 'number' &&
    typeof input?.askDepthUsdt === 'number' &&
    input.bidDepthUsdt + input.askDepthUsdt > 0;

  const bidDepthUsdt = hasLiveDepth
    ? Number(input!.bidDepthUsdt!.toFixed(0))
    : Math.round(180_000 * (0.65 + takerBuyRatio * 0.7));
  const askDepthUsdt = hasLiveDepth
    ? Number(input!.askDepthUsdt!.toFixed(0))
    : Math.round(180_000 * (0.65 + (1 - takerBuyRatio) * 0.7));

  const totalDepth = Math.max(1, bidDepthUsdt + askDepthUsdt);
  const orderBookImbalancePct = Number(
    (((bidDepthUsdt - askDepthUsdt) / totalDepth) * 100).toFixed(1)
  );

  const whaleLongPct =
    typeof input?.whaleLongPct === 'number' && Number.isFinite(input.whaleLongPct)
      ? Number(Math.min(95, Math.max(5, input.whaleLongPct)).toFixed(1))
      : Number(
          Math.min(
            78,
            Math.max(22, 50 + (takerBuyRatio - 0.5) * 45 + emaSpreadPct * 40)
          ).toFixed(1)
        );

  const publicLongPct =
    typeof input?.publicLongPct === 'number' && Number.isFinite(input.publicLongPct)
      ? Number(Math.min(95, Math.max(5, input.publicLongPct)).toFixed(1))
      : Number(Math.min(80, Math.max(20, 50 + change24hPct * 1.4)).toFixed(1));

  const fundingRatePct =
    typeof input?.fundingRatePct === 'number' && Number.isFinite(input.fundingRatePct)
      ? Number(input.fundingRatePct.toFixed(4))
      : 0.01;

  let wallAlert: FuturesMarketIntelligence['wallAlert'] = 'NONE';
  if (direction === 'LONG' && orderBookImbalancePct <= -35) {
    wallAlert = 'SELL_WALL_OVERHEAD';
  } else if (direction === 'SHORT' && orderBookImbalancePct >= 35) {
    wallAlert = 'BUY_WALL_BELOW';
  } else if (orderBookImbalancePct >= 18) {
    wallAlert = 'STRONG_BID_SUPPORT';
  } else if (orderBookImbalancePct <= -18) {
    wallAlert = 'STRONG_ASK_PRESSURE';
  }

  const whaleBias: FuturesMarketIntelligence['whaleBias'] =
    whaleLongPct >= 53 ? 'WHALE_LONG' : whaleLongPct <= 47 ? 'WHALE_SHORT' : 'NEUTRAL';

  let crowdTrap: FuturesMarketIntelligence['crowdTrap'] = 'NONE';
  if (fundingRatePct >= 0.045 && publicLongPct >= 66) {
    crowdTrap = 'CROWDED_LONG_SQUEEZE_RISK';
  } else if (fundingRatePct <= -0.045 && publicLongPct <= 34) {
    crowdTrap = 'CROWDED_SHORT_SQUEEZE_RISK';
  }

  let intelScoreDelta = 0;
  if (direction === 'LONG') {
    if (orderBookImbalancePct >= 14) intelScoreDelta += 6;
    else if (orderBookImbalancePct <= -35) intelScoreDelta -= 14;
    else if (orderBookImbalancePct <= -18) intelScoreDelta -= 6;

    if (whaleBias === 'WHALE_LONG') intelScoreDelta += 5;
    else if (whaleBias === 'WHALE_SHORT') intelScoreDelta -= 6;

    if (crowdTrap === 'CROWDED_LONG_SQUEEZE_RISK') intelScoreDelta -= 14;
    else if (crowdTrap === 'CROWDED_SHORT_SQUEEZE_RISK') intelScoreDelta += 5;
  } else {
    if (orderBookImbalancePct <= -14) intelScoreDelta += 6;
    else if (orderBookImbalancePct >= 35) intelScoreDelta -= 14;
    else if (orderBookImbalancePct >= 18) intelScoreDelta -= 6;

    if (whaleBias === 'WHALE_SHORT') intelScoreDelta += 5;
    else if (whaleBias === 'WHALE_LONG') intelScoreDelta -= 6;

    if (crowdTrap === 'CROWDED_SHORT_SQUEEZE_RISK') intelScoreDelta -= 14;
    else if (crowdTrap === 'CROWDED_LONG_SQUEEZE_RISK') intelScoreDelta += 5;
  }

  const obSign = orderBookImbalancePct >= 0 ? '+' : '';
  const frSign = fundingRatePct >= 0 ? '+' : '';
  const summary = `OB ${obSign}${orderBookImbalancePct}% · Whales ${whaleLongPct}%L / Public ${publicLongPct}%L · Funding ${frSign}${fundingRatePct.toFixed(3)}%`;

  return {
    orderBookImbalancePct,
    bidDepthUsdt,
    askDepthUsdt,
    wallAlert,
    whaleLongPct,
    publicLongPct,
    whaleBias,
    crowdTrap,
    fundingRatePct,
    intelScoreDelta,
    summary,
    dataSource: input?.dataSource || (hasLiveDepth ? 'live_binance' : 'derived_flow'),
  };
}

/**
 * Analyzes 1m Futures candlesticks + 24h change + Order Book / Whale / Funding intel
 * to produce an institutional-grade high-probability, tight-stop LONG or SHORT scalping setup.
 */
export function evaluateFuturesScalpFromKlines(params: {
  symbol: string;
  klines1m: FuturesKlineBar[];
  klines5m?: FuturesKlineBar[];
  klines1h?: FuturesKlineBar[];
  markPrice: number;
  change24hPct: number;
  config: FuturesScalpConfig;
  marketIntelInput?: FuturesMarketIntelligenceInput;
  sourceTag?: 'CORE_SCANNER' | 'PUMP_CRASH_RADAR';
}): FuturesScalpSetup {
  const cleanSym = params.symbol.replace(/USDT$/i, '').toUpperCase();
  const pair = `${cleanSym}USDT`;
  const config = sanitizeFuturesScalpConfig(params.config);
  const highAccuracy = config.highAccuracySwingMode;
  const bars = params.klines1m;
  const bars5m = Array.isArray(params.klines5m) && params.klines5m.length >= 6 ? params.klines5m : undefined;
  const bars1h = Array.isArray(params.klines1h) && params.klines1h.length >= 6 ? params.klines1h : undefined;

  const closes = bars.map((b) => b.close);
  const lastPrice =
    params.markPrice > 0 ? params.markPrice : closes[closes.length - 1] || 0;

  const emaFastArr = computeEmaSeries(closes, 9);
  const emaSlowArr = computeEmaSeries(closes, 21);
  const emaFast = emaFastArr[emaFastArr.length - 1] || lastPrice;
  const emaSlow = emaSlowArr[emaSlowArr.length - 1] || lastPrice;
  const emaSpreadPct =
    emaSlow > 0 ? Number((((emaFast - emaSlow) / emaSlow) * 100).toFixed(3)) : 0;
  const rsi1m = computeRsi(closes, 14);

  const lastBar = bars[bars.length - 1];
  const prevBar = bars[bars.length - 2];
  // Use completed baseline bars before the active pair so a newly opened 1m bar doesn't show 0.04x volume
  const baselineVols = bars.slice(-22, -2).map((b) => b.volume).filter((v) => v > 0);
  const avgVol =
    baselineVols.length > 0
      ? baselineVols.reduce((s, v) => s + v, 0) / baselineVols.length
      : prevBar?.volume || lastBar?.volume || 1;
  const activeImpulseBar =
    prevBar && lastBar && lastBar.volume < prevBar.volume * 0.65 ? prevBar : lastBar || prevBar;
  const activeVol = Math.max(0, activeImpulseBar?.volume ?? avgVol);
  const volumeSurgeRatio =
    avgVol > 0 ? Number(Math.min(6, activeVol / avgVol).toFixed(2)) : 1;

  const takerBuyRatio =
    activeImpulseBar &&
    activeImpulseBar.volume > 0 &&
    typeof activeImpulseBar.takerBuyBaseVolume === 'number'
      ? Number(
          Math.min(
            1,
            Math.max(0, activeImpulseBar.takerBuyBaseVolume / activeImpulseBar.volume)
          ).toFixed(2)
        )
      : emaSpreadPct >= 0
        ? 0.56
        : 0.44;

  // Short-term 3-bar momentum & extension from EMA-9 (prevents buying tops / shorting bottoms)
  const threeBarAgo = bars[Math.max(0, bars.length - 4)]?.close || lastPrice;
  const microMomentumPct =
    threeBarAgo > 0 ? ((lastPrice - threeBarAgo) / threeBarAgo) * 100 : 0;
  const distFromEmaFastPct =
    emaFast > 0 ? ((lastPrice - emaFast) / emaFast) * 100 : 0;
  const liveCandleUp = lastBar ? lastPrice >= lastBar.open : true;
  const liveCandleDown = lastBar ? lastPrice <= lastBar.open : true;

  // Determine highest-conviction Scalp Direction (LONG vs SHORT)
  const bullBias =
    emaSpreadPct >= 0.01 &&
    lastPrice >= emaFast * 0.999 &&
    takerBuyRatio >= 0.5 &&
    microMomentumPct >= -0.05;
  const bearBias =
    emaSpreadPct <= -0.01 &&
    lastPrice <= emaFast * 1.001 &&
    takerBuyRatio <= 0.5 &&
    microMomentumPct <= 0.05;

  let direction: FuturesDirection = 'LONG';
  if (bearBias && (!bullBias || Math.abs(emaSpreadPct) > 0.02)) {
    direction = 'SHORT';
  } else if (!bullBias && (microMomentumPct < 0 || params.change24hPct < -1.2)) {
    direction = 'SHORT';
  }

  // 15m trend (from 1m anchor) + optional 5m and 1h MTF trends
  const macroAnchor = closes[Math.max(0, closes.length - 15)] || lastPrice;
  const macroTrendPct =
    macroAnchor > 0 ? ((lastPrice - macroAnchor) / macroAnchor) * 100 : 0;
  const emaSlowSlopePct =
    emaSlowArr.length >= 6 && emaSlowArr[emaSlowArr.length - 6] > 0
      ? ((emaSlow - emaSlowArr[emaSlowArr.length - 6]) / emaSlowArr[emaSlowArr.length - 6]) * 100
      : 0;

  let trend5mPct: number | undefined;
  let ema5mBull = true;
  let ema5mBear = true;
  if (bars5m) {
    const c5 = bars5m.map((b) => b.close);
    const anchor5m = c5[Math.max(0, c5.length - 6)] || lastPrice;
    trend5mPct = anchor5m > 0 ? Number((((lastPrice - anchor5m) / anchor5m) * 100).toFixed(2)) : 0;
    const e5FastArr = computeEmaSeries(c5, 9);
    const e5SlowArr = computeEmaSeries(c5, 21);
    const e5Fast = e5FastArr[e5FastArr.length - 1] || lastPrice;
    const e5Slow = e5SlowArr[e5SlowArr.length - 1] || lastPrice;
    ema5mBull = e5Fast >= e5Slow * 0.9995;
    ema5mBear = e5Fast <= e5Slow * 1.0005;
  }

  let trend1hPct: number | undefined;
  if (bars1h) {
    const c1h = bars1h.map((b) => b.close);
    const anchor1h = c1h[Math.max(0, c1h.length - 6)] || lastPrice;
    trend1hPct = anchor1h > 0 ? Number((((lastPrice - anchor1h) / anchor1h) * 100).toFixed(2)) : 0;
  }

  // Anti-Chop Directional Efficiency Ratio (Kaufman ER over last 10 bars: 5m if available, else 1m)
  const chopSource = bars5m && bars5m.length >= 11 ? bars5m.slice(-11) : bars.slice(-11);
  let chopEfficiencyRatio = 1;
  if (chopSource.length >= 5) {
    const netDisplacement = Math.abs(
      chopSource[chopSource.length - 1].close - chopSource[0].close
    );
    let pathLength = 0;
    for (let i = 1; i < chopSource.length; i += 1) {
      pathLength += Math.abs(chopSource[i].close - chopSource[i - 1].close);
    }
    chopEfficiencyRatio = pathLength > 0 ? netDisplacement / pathLength : 0;
  }
  const chopEfficiencyPct = Number((chopEfficiencyRatio * 100).toFixed(1));

  // Compute Scalp Score (0..100)
  let score = 50;
  if (direction === 'LONG') {
    if (emaFast > emaSlow) score += 13;
    if (lastPrice > emaFast) score += 7;
    if (liveCandleUp) score += 6;
    else score -= 18; // Opposite candle moving down -> do not buy into drop!
    if (rsi1m >= 48 && rsi1m <= 68) score += 11;
    else if (rsi1m > 74) score -= 22; // Exhaustion top — block FOMO entry
    if (takerBuyRatio >= 0.54) score += 8;
    if (microMomentumPct > 0.02 && microMomentumPct < 0.65) score += 6;
    if (distFromEmaFastPct <= 0.25 && distFromEmaFastPct >= -0.08) score += 4;
    else if (distFromEmaFastPct > 0.25) score -= 16; // Chasing stretched top
    if (emaSlowSlopePct > 0.015 && macroTrendPct > 0) score += 5;
    else if (macroTrendPct < -0.15) score -= 18; // Counter-trend LONG trap filter
    if (highAccuracy && trend5mPct !== undefined) {
      if (trend5mPct > 0.08 && ema5mBull) score += 6;
      else if (trend5mPct < -0.1) score -= 20;
    }
    if (highAccuracy && trend1hPct !== undefined) {
      if (trend1hPct > 0.1) score += 4;
      else if (trend1hPct < -0.35) score -= 18;
    }
  } else {
    if (emaFast < emaSlow) score += 13;
    if (lastPrice < emaFast) score += 7;
    if (liveCandleDown) score += 6;
    else score -= 18; // Opposite candle bouncing up -> do not short into bounce!
    if (rsi1m >= 32 && rsi1m <= 52) score += 11;
    else if (rsi1m < 26) score -= 22; // Exhaustion bottom — block panic short
    if (takerBuyRatio <= 0.46) score += 8;
    if (microMomentumPct < -0.02 && microMomentumPct > -0.65) score += 6;
    if (distFromEmaFastPct >= -0.25 && distFromEmaFastPct <= 0.08) score += 4;
    else if (distFromEmaFastPct < -0.25) score -= 16; // Chasing stretched bottom
    if (emaSlowSlopePct < -0.015 && macroTrendPct < 0) score += 5;
    else if (macroTrendPct > 0.15) score -= 18; // Counter-trend SHORT trap filter
    if (highAccuracy && trend5mPct !== undefined) {
      if (trend5mPct < -0.08 && ema5mBear) score += 6;
      else if (trend5mPct > 0.1) score -= 20;
    }
    if (highAccuracy && trend1hPct !== undefined) {
      if (trend1hPct < -0.1) score += 4;
      else if (trend1hPct > 0.35) score -= 18;
    }
  }
  if (volumeSurgeRatio >= 1.35) score += 8;
  else if (volumeSurgeRatio < 0.85) score -= 12;

  if (highAccuracy) {
    if (chopEfficiencyRatio >= 0.4) score += 5;
    else if (chopEfficiencyRatio < 0.28) score -= 20;
  }

  // Anti-chop spread gate
  const candleRangePct =
    prevBar && prevBar.low > 0
      ? ((prevBar.high - prevBar.low) / prevBar.low) * 100
      : 0.25;
  if (candleRangePct < 0.06) {
    score -= 14; // Dead flat chop won't clear fees cleanly
  }

  // Whale, Order Book Walls & Funding Squeeze Intelligence
  const marketIntel = buildFuturesMarketIntelligence({
    direction,
    takerBuyRatio,
    emaSpreadPct,
    change24hPct: params.change24hPct,
    input: params.marketIntelInput,
  });

  const isTopTraderSwing = config.strategyMode === 'top_trader_swing';
  if (config.whaleOrderBookFilterEnabled) {
    score += marketIntel.intelScoreDelta;
  }
  // Top-Trader Leaderboard Funding-Carry Edge (ANTUSDT pattern):
  // Boosts setups where overcrowded opposite traders PAY us funding every 8h!
  if (isTopTraderSwing) {
    if (direction === 'LONG' && marketIntel.fundingRatePct <= -0.025) {
      score += 10;
    } else if (direction === 'SHORT' && marketIntel.fundingRatePct >= 0.03) {
      score += 10;
    }
    if (chopEfficiencyRatio < 0.34) {
      score -= 12; // Skip sideways chop; hold only clean directional swings
    }
  }

  const scalpScore = Math.max(15, Math.min(98, Math.round(score)));
  const filterThresholds = resolveFuturesEntryFilterThresholds(config);
  const minRequiredScore = filterThresholds.minScore;
  const checkLive1mCandle =
    filterThresholds.requireLive1mCandleMatch &&
    scalpScore < filterThresholds.live1mOverrideMinScore;
  const minChopPctLabel = Math.round(filterThresholds.minChopEfficiency * 100);

  let disqualifyReason: string | undefined;
  if (direction === 'LONG' && !config.allowLongScalps) {
    disqualifyReason = 'LONG scalps paused in settings';
  } else if (direction === 'SHORT' && !config.allowShortScalps) {
    disqualifyReason = 'SHORT scalps paused in settings';
  } else if (checkLive1mCandle && direction === 'LONG' && !liveCandleUp) {
    disqualifyReason = 'Live 1m candle moving opposite (red) — waiting for bounce confirmation before LONG';
  } else if (checkLive1mCandle && direction === 'SHORT' && !liveCandleDown) {
    disqualifyReason = 'Live 1m candle moving opposite (green) — waiting for rejection confirmation before SHORT';
  } else if (direction === 'LONG' && macroTrendPct < -filterThresholds.macro15mBlockPct) {
    disqualifyReason = `15m trend down (${macroTrendPct.toFixed(2)}%) — blocking counter-trend LONG`;
  } else if (direction === 'SHORT' && macroTrendPct > filterThresholds.macro15mBlockPct) {
    disqualifyReason = `15m trend up (+${macroTrendPct.toFixed(2)}%) — blocking counter-trend SHORT`;
  } else if (
    highAccuracy &&
    trend5mPct !== undefined &&
    direction === 'LONG' &&
    trend5mPct < -filterThresholds.trend5mBlockPct
  ) {
    disqualifyReason = `5m trend bearish (${trend5mPct.toFixed(2)}%) — blocking counter-trend LONG`;
  } else if (
    highAccuracy &&
    trend5mPct !== undefined &&
    direction === 'SHORT' &&
    trend5mPct > filterThresholds.trend5mBlockPct
  ) {
    disqualifyReason = `5m trend bullish (+${trend5mPct.toFixed(2)}%) — blocking counter-trend SHORT`;
  } else if (
    highAccuracy &&
    trend1hPct !== undefined &&
    direction === 'LONG' &&
    trend1hPct < -filterThresholds.trend1hBlockPct
  ) {
    disqualifyReason = `1h macro trend down (${trend1hPct.toFixed(2)}%) — blocking counter-trend LONG`;
  } else if (
    highAccuracy &&
    trend1hPct !== undefined &&
    direction === 'SHORT' &&
    trend1hPct > filterThresholds.trend1hBlockPct
  ) {
    disqualifyReason = `1h macro trend up (+${trend1hPct.toFixed(2)}%) — blocking counter-trend SHORT`;
  } else if (highAccuracy && chopEfficiencyRatio < filterThresholds.minChopEfficiency) {
    disqualifyReason = `Sideways Chop Shield: directional efficiency ${chopEfficiencyPct}% (< ${minChopPctLabel}%) — skipping whipsaw range`;
  } else if (
    config.whaleOrderBookFilterEnabled &&
    filterThresholds.enforceOrderBookWalls &&
    direction === 'LONG' &&
    marketIntel.wallAlert === 'SELL_WALL_OVERHEAD'
  ) {
    disqualifyReason = `Heavy Sell Wall overhead (Order Book ${marketIntel.orderBookImbalancePct}%) — blocking LONG trap`;
  } else if (
    config.whaleOrderBookFilterEnabled &&
    filterThresholds.enforceOrderBookWalls &&
    direction === 'SHORT' &&
    marketIntel.wallAlert === 'BUY_WALL_BELOW'
  ) {
    disqualifyReason = `Heavy Buy Wall below (Order Book +${marketIntel.orderBookImbalancePct}%) — blocking SHORT trap`;
  } else if (
    config.whaleOrderBookFilterEnabled &&
    filterThresholds.enforceCrowdSqueeze &&
    direction === 'LONG' &&
    marketIntel.crowdTrap === 'CROWDED_LONG_SQUEEZE_RISK'
  ) {
    disqualifyReason = `Crowded Retail LONG (${marketIntel.publicLongPct}%L) + High Funding (+${marketIntel.fundingRatePct.toFixed(3)}%) — squeeze shield active`;
  } else if (
    config.whaleOrderBookFilterEnabled &&
    filterThresholds.enforceCrowdSqueeze &&
    direction === 'SHORT' &&
    marketIntel.crowdTrap === 'CROWDED_SHORT_SQUEEZE_RISK'
  ) {
    disqualifyReason = `Crowded Retail SHORT + Negative Funding (${marketIntel.fundingRatePct.toFixed(3)}%) — short-squeeze shield active`;
  } else if (direction === 'LONG' && distFromEmaFastPct > filterThresholds.maxEmaStretchPct) {
    disqualifyReason = `Price stretched +${distFromEmaFastPct.toFixed(2)}% above EMA-9 — waiting for pullback dip`;
  } else if (direction === 'SHORT' && distFromEmaFastPct < -filterThresholds.maxEmaStretchPct) {
    disqualifyReason = `Price stretched ${distFromEmaFastPct.toFixed(2)}% below EMA-9 — waiting for relief bounce`;
  } else if (direction === 'LONG' && rsi1m > filterThresholds.rsiOverbought) {
    disqualifyReason = `1m RSI ${rsi1m} overbought (Anti-FOMO shield)`;
  } else if (direction === 'SHORT' && rsi1m < filterThresholds.rsiOversold) {
    disqualifyReason = `1m RSI ${rsi1m} oversold (Bounce risk shield)`;
  } else if (candleRangePct < filterThresholds.minCandleRangePct) {
    disqualifyReason = 'Volatility too flat to clear Futures fees cleanly';
  } else if (scalpScore < minRequiredScore) {
    disqualifyReason = `Score ${scalpScore}/100 below ${FUTURES_ENTRY_FILTER_PRESETS[filterThresholds.mode].shortLabel} threshold (${minRequiredScore})`;
  }

  const qualified = !disqualifyReason;

  // Multi-Profile Risk-Reward Geometry:
  // Top-Trader Swing Mode (3x-5x): Wide Noise-Proof SL (2.2%-2.8%), 35% TP1 (+2.8%), TP2 (+6.2%-7.5%), BE +0.22% at +1.20%, 1.15% Wave Trail at +2.80%
  // High-Accuracy 5m/15m Mode: Noise-Safe SL (0.85%-1.15%), 1:1.8 TP1 / 1:2.6 TP2, BE +0.18% at +0.85%, 0.42% Peak Trail at +1.75%
  // Fast 1m Scalp Mode: Tight SL (0.48%-0.65%), 1:1.65 TP1 / 1:2.55 TP2, BE +0.14% at +0.45%, 0.24% Peak Trail at +0.68%
  const slDistPct = isTopTraderSwing
    ? Number(Math.min(2.8, Math.max(2.2, candleRangePct * 2.4)).toFixed(3))
    : highAccuracy
      ? Number(Math.min(1.15, Math.max(0.85, candleRangePct * 1.4)).toFixed(3))
      : Number(Math.min(0.65, Math.max(0.48, candleRangePct * 1.15)).toFixed(3));
  const tp1DistPct = isTopTraderSwing
    ? Number(Math.max(2.6, slDistPct * 1.15).toFixed(3))
    : Number((slDistPct * (highAccuracy ? 1.8 : 1.65)).toFixed(3));
  const tp2DistPct = isTopTraderSwing
    ? Number((slDistPct * 2.75).toFixed(3))
    : Number((slDistPct * (highAccuracy ? 2.6 : 2.55)).toFixed(3));
  const beTriggerPct = isTopTraderSwing ? 1.2 : highAccuracy ? 0.85 : 0.45;
  const beLockOffsetPct = isTopTraderSwing ? 0.22 : highAccuracy ? 0.18 : 0.14;
  const trailArmPct = isTopTraderSwing ? 3.2 : highAccuracy ? 1.75 : 0.68;
  const trailingCallbackPct = isTopTraderSwing ? 1.15 : highAccuracy ? 0.42 : 0.24;

  const entryPrice = roundPrice(lastPrice);
  const stopLossPrice = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 - slDistPct / 100)
      : entryPrice * (1 + slDistPct / 100)
  );
  const feeClearedBreakEvenPrice = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 + beLockOffsetPct / 100)
      : entryPrice * (1 - beLockOffsetPct / 100)
  );
  const breakEvenTriggerPrice = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 + beTriggerPct / 100)
      : entryPrice * (1 - beTriggerPct / 100)
  );
  const takeProfit1Price = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 + tp1DistPct / 100)
      : entryPrice * (1 - tp1DistPct / 100)
  );
  const takeProfit2Price = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 + tp2DistPct / 100)
      : entryPrice * (1 - tp2DistPct / 100)
  );
  const trailingTriggerPrice = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 + trailArmPct / 100)
      : entryPrice * (1 - trailArmPct / 100)
  );

  const marginUsdt = config.marginPerTradeUsdt;
  const leverage = config.leverage;
  const notionalUsdt = Number((marginUsdt * leverage).toFixed(2));
  const estQty = entryPrice > 0 ? Number((notionalUsdt / entryPrice).toFixed(4)) : 0;
  // Maker LIMIT entry (0.02%) + exit (0.04%) = 0.06% round-trip vs Taker round-trip ~0.10%
  const roundTripFeeRate = config.makerLimitEntryEnabled ? 0.0006 : 0.001;
  const estRoundTripFeeUsdt = Number((notionalUsdt * roundTripFeeRate).toFixed(3));
  const maxSlLossUsdt = Number(
    (notionalUsdt * (slDistPct / 100) + estRoundTripFeeUsdt).toFixed(2)
  );
  const projectedNetProfitTp1Usdt = Number(
    (notionalUsdt * (tp1DistPct / 100) - estRoundTripFeeUsdt).toFixed(2)
  );
  const projectedNetProfitTp2Usdt = Number(
    (notionalUsdt * (tp2DistPct / 100) - estRoundTripFeeUsdt).toFixed(2)
  );
  const projectedRoeTp1Pct = Number(
    ((projectedNetProfitTp1Usdt / marginUsdt) * 100).toFixed(1)
  );
  const projectedRoeTp2Pct = Number(
    ((projectedNetProfitTp2Usdt / marginUsdt) * 100).toFixed(1)
  );

  const setupLabel = isTopTraderSwing
    ? direction === 'LONG'
      ? 'Top-Trader 4x Macro Bull Swing'
      : 'Top-Trader 4x Macro Short Swing'
    : highAccuracy
      ? direction === 'LONG'
        ? '5m/15m/1h High-Accuracy Bull Swing'
        : '5m/15m/1h High-Accuracy Short Swing'
      : direction === 'LONG'
        ? 'EMA-9/21 + 15m Trend Bull Scalp'
        : 'EMA-9/21 + 15m Trend Short Scalp';

  const sniperOffsetFrac =
    Math.min(3.0, Math.max(0.05, Number(config.pullbackOffsetPct ?? 0.5))) / 100;
  const recommendedPullbackEntryPrice = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 - sniperOffsetFrac)
      : entryPrice * (1 + sniperOffsetFrac)
  );

  const mtfSummary =
    trend5mPct !== undefined || trend1hPct !== undefined
      ? ` · 5m ${trend5mPct !== undefined ? `${trend5mPct >= 0 ? '+' : ''}${trend5mPct}%` : 'n/a'} · 1h ${trend1hPct !== undefined ? `${trend1hPct >= 0 ? '+' : ''}${trend1hPct}%` : 'n/a'} · Eff ${chopEfficiencyPct}%`
      : ` · Eff ${chopEfficiencyPct}%`;

  const reasonSummary = qualified
    ? `${direction} Signal: EMA ${emaSpreadPct >= 0 ? '+' : ''}${emaSpreadPct}%, 15m ${macroTrendPct >= 0 ? '+' : ''}${macroTrendPct.toFixed(2)}%${mtfSummary}, RSI ${rsi1m}, Vol ${volumeSurgeRatio}x. ${marketIntel.summary}.`
    : disqualifyReason || 'Waiting for clean high-accuracy impulse';

  // Clean volatility suitability score (0..100): rewards optimal 0.15%-0.65% 1m range + volume surge
  const rangeSweetSpot =
    candleRangePct >= 0.15 && candleRangePct <= 0.65
      ? 45
      : candleRangePct >= 0.08 && candleRangePct < 0.15
        ? 25
        : candleRangePct > 0.65 && candleRangePct <= 1.2
          ? 32
          : 8;
  const volBoost = Math.min(40, Math.round(volumeSurgeRatio * 18));
  const momentumBoost = Math.min(15, Math.round(Math.abs(microMomentumPct) * 30));
  const volatilityScore = Math.max(10, Math.min(99, rangeSweetSpot + volBoost + momentumBoost));

  return {
    symbol: cleanSym,
    pair,
    direction,
    markPrice: entryPrice,
    change24hPct: Number(params.change24hPct.toFixed(2)),
    emaFast: roundPrice(emaFast),
    emaSlow: roundPrice(emaSlow),
    emaSpreadPct,
    rsi1m,
    volumeSurgeRatio,
    takerBuyRatio,
    candleRangePct: Number(candleRangePct.toFixed(3)),
    volatilityScore,
    scalpScore,
    qualified,
    disqualifyReason,
    setupLabel,
    entryPrice,
    feeClearedBreakEvenPrice,
    breakEvenTriggerPrice,
    stopLossPrice,
    stopLossDistancePct: slDistPct,
    takeProfit1Price,
    takeProfit2Price,
    trailingTriggerPrice,
    trailingCallbackPct,
    rewardToRiskRatio: Number((tp1DistPct / slDistPct).toFixed(2)),
    notionalUsdt,
    marginUsdt,
    leverage,
    estQty,
    estRoundTripFeeUsdt,
    maxSlLossUsdt,
    projectedNetProfitTp1Usdt,
    projectedNetProfitTp2Usdt,
    projectedRoeTp1Pct,
    projectedRoeTp2Pct,
    reasonSummary,
    recommendedPullbackEntryPrice,
    marketIntel,
    sourceTag: params.sourceTag || 'CORE_SCANNER',
    accuracyProfile: highAccuracy ? 'high_accuracy_5m_15m' : 'fast_1m_scalp',
    chopEfficiencyPct,
    trend5mPct,
    trend1hPct,
  };
}

/**
 * Smart Micro-Pullback Sniper Entry State Machine:
 * Instead of buying tops or shorting bottoms at market, waits up to 6 ticks (~30-60s)
 * for a 0.09% better entry price, confirms the trend holds without breaking >0.24% opposite,
 * and auto-cancels if price runs away >0.22% (anti-chase) or breaks trend (falling knife shield).
 */
export function createPullbackSniperOrder(
  setup: FuturesScalpSetup,
  nowIso: string = new Date().toISOString(),
  options?: { pullbackOffsetPct?: number; maxWaitTicks?: number }
): PendingPullbackSniperOrder {
  const signalPrice = setup.markPrice > 0 ? setup.markPrice : setup.entryPrice;
  const rawOffsetPct = Number(options?.pullbackOffsetPct ?? 0.09);
  const offsetPct = Number.isFinite(rawOffsetPct)
    ? Math.min(3.0, Math.max(0.05, rawOffsetPct))
    : 0.09;
  const offsetFrac = offsetPct / 100;
  // Scale invalidation & anti-chase safely beyond the user's chosen pullback offset so deeper sniper entries can actually fill
  const invalidFrac = Math.max(0.0024, offsetFrac * 2.2);
  const chaseFrac = Math.max(0.0022, offsetFrac * 1.5);
  const defaultWaitTicks = offsetPct >= 0.25 ? 12 : 6;

  const targetEntryPrice = roundPrice(
    setup.direction === 'LONG' ? signalPrice * (1 - offsetFrac) : signalPrice * (1 + offsetFrac)
  );
  const invalidationPrice = roundPrice(
    setup.direction === 'LONG' ? signalPrice * (1 - invalidFrac) : signalPrice * (1 + invalidFrac)
  );
  const chaseCancelPrice = roundPrice(
    setup.direction === 'LONG' ? signalPrice * (1 + chaseFrac) : signalPrice * (1 - chaseFrac)
  );

  return {
    pair: setup.pair,
    symbol: setup.symbol,
    direction: setup.direction,
    signalPrice: roundPrice(signalPrice),
    targetEntryPrice,
    invalidationPrice,
    chaseCancelPrice,
    touchedTargetZone: false,
    bestSeenPrice: roundPrice(signalPrice),
    ticksWaited: 0,
    maxWaitTicks: options?.maxWaitTicks ?? defaultWaitTicks,
    armedAtIso: nowIso,
    setup,
    sourceTag: setup.sourceTag || 'CORE_SCANNER',
  };
}

export function evaluatePullbackSniperOrder(params: {
  order: PendingPullbackSniperOrder;
  currentMarkPrice: number;
  latestSetup?: FuturesScalpSetup;
}): {
  action: 'WAIT' | 'EXECUTE' | 'CANCEL';
  updatedOrder?: PendingPullbackSniperOrder;
  fillPrice?: number;
  reason: string;
} {
  const { order, currentMarkPrice, latestSetup } = params;
  if (!Number.isFinite(currentMarkPrice) || currentMarkPrice <= 0) {
    return { action: 'WAIT', updatedOrder: order, reason: 'Waiting for valid mark price' };
  }

  const isLong = order.direction === 'LONG';
  const nextTicks = order.ticksWaited + 1;

  // 1. Trend invalidation shield (falling knife / reversal protection)
  const invalidated = isLong
    ? currentMarkPrice <= order.invalidationPrice
    : currentMarkPrice >= order.invalidationPrice;
  if (invalidated) {
    return {
      action: 'CANCEL',
      reason: `Pullback broke invalidation (${order.invalidationPrice}) on ${order.pair} — trend failed, avoided instant loss.`,
    };
  }

  // 2. If latest setup completely flipped direction against sniper, cancel cleanly
  if (latestSetup && latestSetup.direction !== order.direction && latestSetup.scalpScore >= 72) {
    return {
      action: 'CANCEL',
      reason: `${order.pair} flipped ${latestSetup.direction} while waiting for pullback — cancelled safely.`,
    };
  }

  // 3. Check if price reached the better sniper zone
  const inBetterZone = isLong
    ? currentMarkPrice <= order.targetEntryPrice
    : currentMarkPrice >= order.targetEntryPrice;

  const updatedBest = isLong
    ? Math.min(order.bestSeenPrice, currentMarkPrice)
    : Math.max(order.bestSeenPrice, currentMarkPrice);

  if (inBetterZone) {
    // Already touched better zone on prior tick or holding cleanly inside zone without breaking invalidation -> execute!
    const bouncedFromBest = isLong
      ? currentMarkPrice > order.bestSeenPrice
      : currentMarkPrice < order.bestSeenPrice;

    if (order.touchedTargetZone || bouncedFromBest) {
      return {
        action: 'EXECUTE',
        fillPrice: roundPrice(currentMarkPrice),
        reason: `Smart Pullback Sniper FILLED ${order.pair} ${order.direction} at better price $${roundPrice(currentMarkPrice)} (vs signal $${order.signalPrice}).`,
      };
    }

    // First touch of better zone: record best price and confirm hold/bounce on next tick
    // (or immediate fill if price dipped well past the target offset)
    const orderOffsetFrac =
      Math.abs(order.signalPrice - order.targetEntryPrice) / Math.max(1e-8, order.signalPrice);
    const deepOffsetFrac = Math.max(0.0013, orderOffsetFrac * 1.45);
    const deepPullbackReached = isLong
      ? currentMarkPrice <= order.signalPrice * (1 - deepOffsetFrac)
      : currentMarkPrice >= order.signalPrice * (1 + deepOffsetFrac);
    if (deepPullbackReached) {
      return {
        action: 'EXECUTE',
        fillPrice: roundPrice(currentMarkPrice),
        reason: `Deep Pullback Sniper FILLED ${order.pair} ${order.direction} at $${roundPrice(currentMarkPrice)} (saved ${(Math.abs(order.signalPrice - currentMarkPrice) / order.signalPrice * 100).toFixed(2)}%).`,
      };
    }

    return {
      action: 'WAIT',
      updatedOrder: {
        ...order,
        touchedTargetZone: true,
        bestSeenPrice: roundPrice(updatedBest),
        ticksWaited: nextTicks,
        setup: latestSetup || order.setup,
      },
      reason: `${order.pair} touched better zone ($${roundPrice(currentMarkPrice)}) — confirming bounce before entry.`,
    };
  }

  // 4. Previously touched target zone and now bounced back above target -> confirmed bounce! Execute immediately!
  if (order.touchedTargetZone) {
    const bouncedSafe = isLong
      ? currentMarkPrice > order.targetEntryPrice && currentMarkPrice <= order.signalPrice * 1.0006
      : currentMarkPrice < order.targetEntryPrice && currentMarkPrice >= order.signalPrice * 0.9994;
    if (bouncedSafe) {
      return {
        action: 'EXECUTE',
        fillPrice: roundPrice(currentMarkPrice),
        reason: `Pullback bounce confirmed on ${order.pair} ${order.direction} @ $${roundPrice(currentMarkPrice)} after retesting $${order.bestSeenPrice}.`,
      };
    }
  }

  // 5. Anti-chase runaway shield
  const ranAway = isLong
    ? currentMarkPrice >= order.chaseCancelPrice
    : currentMarkPrice <= order.chaseCancelPrice;
  if (ranAway) {
    return {
      action: 'CANCEL',
      reason: `${order.pair} ran past $${order.chaseCancelPrice} without pullback — anti-chase shield cancelled entry.`,
    };
  }

  // 6. Expiry timer
  if (nextTicks >= order.maxWaitTicks) {
    return {
      action: 'CANCEL',
      reason: `Pullback Sniper window expired on ${order.pair} after ${nextTicks} ticks without reaching $${order.targetEntryPrice}.`,
    };
  }

  return {
    action: 'WAIT',
    updatedOrder: {
      ...order,
      bestSeenPrice: roundPrice(updatedBest),
      ticksWaited: nextTicks,
      setup: latestSetup || order.setup,
    },
    reason: `Waiting for ${order.pair} pullback to $${order.targetEntryPrice} (${nextTicks}/${order.maxWaitTicks} ticks).`,
  };
}

/**
 * Live Pump & Crash Radar Detector:
 * Screens high-liquidity ($50M+ 24h volume) USDT-M Futures pairs for:
 * 1. Early Pump Ignition / Early Flash Crash (momentum catch before exhaustion)
 * 2. Pump Exhaustion Reversal / Crash Snapback Bounce (high-R:R mean reversion on rejection wick)
 */
export function evaluatePumpCrashCandidate(params: {
  pair: string;
  klines1m: FuturesKlineBar[];
  markPrice: number;
  change24hPct: number;
  quoteVolume24hUsdt: number;
  config: FuturesScalpConfig;
  marketIntelInput?: FuturesMarketIntelligenceInput;
  nowIso?: string;
}): PumpCrashAlert | null {
  const pair = params.pair.trim().toUpperCase();
  if (!isValidUsdtPerpetualPair(pair)) return null;
  if (!Number.isFinite(params.quoteVolume24hUsdt) || params.quoteVolume24hUsdt < PUMP_RADAR_MIN_QUOTE_VOL_USDT) {
    return null; // Liquidity shield: block illiquid scam pumps
  }

  const bars = params.klines1m;
  if (!Array.isArray(bars) || bars.length < 15) return null;

  const closes = bars.map((b) => b.close);
  const lastBar = bars[bars.length - 1];
  const prevBar = bars[bars.length - 2];
  const threeAgoBar = bars[Math.max(0, bars.length - 4)];
  const markPrice = params.markPrice > 0 ? params.markPrice : lastBar.close;
  if (markPrice <= 0 || threeAgoBar.close <= 0 || prevBar.open <= 0) return null;

  const move1mPct = Number((((markPrice - lastBar.open) / Math.max(1e-9, lastBar.open)) * 100).toFixed(2));
  const move3mPct = Number((((markPrice - threeAgoBar.close) / threeAgoBar.close) * 100).toFixed(2));

  const baselineVols = bars.slice(-20, -3).map((b) => b.volume).filter((v) => v > 0);
  const avgVol =
    baselineVols.length > 0
      ? baselineVols.reduce((s, v) => s + v, 0) / baselineVols.length
      : prevBar.volume || 1;
  const peakRecentVol = Math.max(lastBar.volume, prevBar.volume);
  const volumeSurgeRatio = Number(Math.min(12, peakRecentVol / Math.max(1e-9, avgVol)).toFixed(2));

  const takerBuyRatio =
    lastBar.volume > 0 && typeof lastBar.takerBuyBaseVolume === 'number'
      ? lastBar.takerBuyBaseVolume / lastBar.volume
      : move1mPct >= 0
        ? 0.62
        : 0.38;

  const rsi1m = computeRsi(closes, 14);
  const fullRange = Math.max(1e-9, lastBar.high - lastBar.low);
  const upperWickPct = Number((((lastBar.high - Math.max(lastBar.open, markPrice)) / fullRange) * 100).toFixed(1));
  const lowerWickPct = Number((((Math.min(lastBar.open, markPrice) - lastBar.low) / fullRange) * 100).toFixed(1));

  let eventType: PumpCrashEventType | null = null;
  let recommendedDirection: FuturesDirection = 'LONG';
  let rejectionWickPct = 0;
  let radarScore = 0;
  let summary = '';

  // Case 1: Pump Exhaustion Reversal SHORT (over-extended spike + upper rejection wick + RSI elevated)
  if (move3mPct >= 2.2 && rsi1m >= 70 && (upperWickPct >= 28 || move1mPct < -0.15) && volumeSurgeRatio >= 2.2) {
    eventType = 'PUMP_EXHAUSTION_SHORT';
    recommendedDirection = 'SHORT';
    rejectionWickPct = upperWickPct;
    radarScore = Math.min(97, Math.round(76 + Math.min(10, move3mPct * 2) + Math.min(11, upperWickPct * 0.25)));
    summary = `Over-extended +${move3mPct}% 3m pump exhausting (RSI ${rsi1m}, ${upperWickPct}% upper rejection wick, ${volumeSurgeRatio}x Vol) — snapback SHORT setup.`;
  }
  // Case 2: Flash Crash Snapback LONG (panic flush + lower bounce wick + oversold RSI)
  else if (move3mPct <= -2.2 && rsi1m <= 30 && (lowerWickPct >= 28 || move1mPct > 0.15) && volumeSurgeRatio >= 2.2) {
    eventType = 'CRASH_SNAPBACK_LONG';
    recommendedDirection = 'LONG';
    rejectionWickPct = lowerWickPct;
    radarScore = Math.min(97, Math.round(76 + Math.min(10, Math.abs(move3mPct) * 2) + Math.min(11, lowerWickPct * 0.25)));
    summary = `Sharp ${move3mPct}% flash crash absorbing (RSI ${rsi1m}, ${lowerWickPct}% lower bounce wick, ${volumeSurgeRatio}x Vol) — snapback LONG setup.`;
  }
  // Case 3: Early Pump Ignition LONG (fresh volume breakout before exhaustion)
  else if (move3mPct >= 0.85 && move3mPct <= 2.4 && volumeSurgeRatio >= 2.4 && takerBuyRatio >= 0.56 && rsi1m <= 80 && upperWickPct < 35) {
    eventType = 'EARLY_PUMP_IGNITION';
    recommendedDirection = 'LONG';
    rejectionWickPct = upperWickPct;
    radarScore = Math.min(96, Math.round(74 + Math.min(12, volumeSurgeRatio * 2.5) + Math.min(10, move3mPct * 4)));
    summary = `Early Pump Ignition +${move3mPct}% in 3m with ${volumeSurgeRatio}x volume surge & ${Math.round(takerBuyRatio * 100)}% aggressive buyers.`;
  }
  // Case 4: Early Flash Crash SHORT (fresh breakdown before capitulation)
  else if (move3mPct <= -0.85 && move3mPct >= -2.4 && volumeSurgeRatio >= 2.4 && takerBuyRatio <= 0.44 && rsi1m >= 20 && lowerWickPct < 35) {
    eventType = 'EARLY_FLASH_CRASH';
    recommendedDirection = 'SHORT';
    rejectionWickPct = lowerWickPct;
    radarScore = Math.min(96, Math.round(74 + Math.min(12, volumeSurgeRatio * 2.5) + Math.min(10, Math.abs(move3mPct) * 4)));
    summary = `Early Flash Crash ${move3mPct}% in 3m with ${volumeSurgeRatio}x volume surge & ${Math.round((1 - takerBuyRatio) * 100)}% aggressive sellers.`;
  }

  if (!eventType) return null;

  // Cap radar leverage conservatively (max 3x recommended for spike/crash safety)
  const safeRadarConfig: FuturesScalpConfig = {
    ...sanitizeFuturesScalpConfig(params.config),
    leverage: Math.min(3, sanitizeFuturesScalpConfig(params.config).leverage),
  };

  const cleanSym = pair.replace(/USDT$/, '');
  const baseSetup = evaluateFuturesScalpFromKlines({
    symbol: cleanSym,
    klines1m: bars,
    markPrice,
    change24hPct: params.change24hPct,
    config: safeRadarConfig,
    marketIntelInput: params.marketIntelInput,
    sourceTag: 'PUMP_CRASH_RADAR',
  });

  // Override direction/levels cleanly to match the radar trigger geometry
  const slDistPct = 0.55;
  const tp1DistPct = 0.95;
  const tp2DistPct = 1.65;
  const entryPrice = roundPrice(markPrice);
  const stopLossPrice = roundPrice(
    recommendedDirection === 'LONG' ? entryPrice * (1 - slDistPct / 100) : entryPrice * (1 + slDistPct / 100)
  );
  const feeClearedBreakEvenPrice = roundPrice(
    recommendedDirection === 'LONG' ? entryPrice * 1.0014 : entryPrice * 0.9986
  );
  const breakEvenTriggerPrice = roundPrice(
    recommendedDirection === 'LONG' ? entryPrice * 1.0045 : entryPrice * 0.9955
  );
  const takeProfit1Price = roundPrice(
    recommendedDirection === 'LONG' ? entryPrice * (1 + tp1DistPct / 100) : entryPrice * (1 - tp1DistPct / 100)
  );
  const takeProfit2Price = roundPrice(
    recommendedDirection === 'LONG' ? entryPrice * (1 + tp2DistPct / 100) : entryPrice * (1 - tp2DistPct / 100)
  );
  const notionalUsdt = Number((safeRadarConfig.marginPerTradeUsdt * safeRadarConfig.leverage).toFixed(2));
  const estRoundTripFeeUsdt = Number((notionalUsdt * 0.001).toFixed(3));
  const projectedNetProfitTp1Usdt = Number((notionalUsdt * (tp1DistPct / 100) - estRoundTripFeeUsdt).toFixed(2));
  const projectedNetProfitTp2Usdt = Number((notionalUsdt * (tp2DistPct / 100) - estRoundTripFeeUsdt).toFixed(2));

  const setup: FuturesScalpSetup = {
    ...baseSetup,
    direction: recommendedDirection,
    scalpScore: radarScore,
    qualified: true,
    disqualifyReason: undefined,
    setupLabel:
      eventType === 'EARLY_PUMP_IGNITION'
        ? 'Radar: Early Pump Ignition'
        : eventType === 'EARLY_FLASH_CRASH'
          ? 'Radar: Early Flash Crash'
          : eventType === 'PUMP_EXHAUSTION_SHORT'
            ? 'Radar: Pump Exhaustion Reversal'
            : 'Radar: Crash Snapback Bounce',
    entryPrice,
    stopLossPrice,
    stopLossDistancePct: slDistPct,
    feeClearedBreakEvenPrice,
    breakEvenTriggerPrice,
    takeProfit1Price,
    takeProfit2Price,
    rewardToRiskRatio: Number((tp1DistPct / slDistPct).toFixed(2)),
    notionalUsdt,
    marginUsdt: safeRadarConfig.marginPerTradeUsdt,
    leverage: safeRadarConfig.leverage,
    estQty: entryPrice > 0 ? Number((notionalUsdt / entryPrice).toFixed(4)) : 0,
    estRoundTripFeeUsdt,
    projectedNetProfitTp1Usdt,
    projectedNetProfitTp2Usdt,
    projectedRoeTp1Pct: Number(((projectedNetProfitTp1Usdt / safeRadarConfig.marginPerTradeUsdt) * 100).toFixed(1)),
    projectedRoeTp2Pct: Number(((projectedNetProfitTp2Usdt / safeRadarConfig.marginPerTradeUsdt) * 100).toFixed(1)),
    recommendedPullbackEntryPrice: roundPrice(
      recommendedDirection === 'LONG'
        ? entryPrice * (1 - safeRadarConfig.pullbackOffsetPct / 100)
        : entryPrice * (1 + safeRadarConfig.pullbackOffsetPct / 100)
    ),
    reasonSummary: summary,
    sourceTag: 'PUMP_CRASH_RADAR',
  };

  return {
    pair,
    symbol: cleanSym,
    eventType,
    recommendedDirection,
    move1mPct,
    move3mPct,
    change24hPct: Number(params.change24hPct.toFixed(2)),
    quoteVolume24hUsdt: Math.round(params.quoteVolume24hUsdt),
    volumeSurgeRatio,
    rsi1m,
    rejectionWickPct,
    markPrice: entryPrice,
    radarScore,
    summary,
    detectedAtIso: params.nowIso || new Date().toISOString(),
    setup,
  };
}

export interface FuturesOrderGuardrailInput {
  symbol: string;
  direction: FuturesDirection;
  executionMode: FuturesExecutionMode;
  marginUsdt: number;
  leverage: number;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  availableMarginUsdt: number;
  dailyRealizedPnlUsdt: number;
  dailyStartingEquityUsdt: number;
  dailyMaxLossPct: number;
  consecutiveLosses: number;
  maxConsecutiveSlHalt: number;
  isolatedMarginOnly: boolean;
  withdrawalsDisabled: boolean;
  permissionsVerified: boolean;
  serverLiveTradingEnabled: boolean;
  extraAllowedPairs?: Set<string>;
}

export interface FuturesOrderGuardrailResult {
  allowed: boolean;
  normalizedPair: string;
  notionalUsdt: number;
  rewardToRiskRatio: number;
  checks: { id: string; label: string; passed: boolean; detail: string }[];
  blockingReason?: string;
}

export function validateFuturesScalpGuardrails(
  input: FuturesOrderGuardrailInput
): FuturesOrderGuardrailResult {
  const normalizedPair = input.symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pairWithUsdt = normalizedPair.endsWith('USDT')
    ? normalizedPair
    : `${normalizedPair}USDT`;

  const pairAllowed =
    BINANCE_ALLOWED_FUTURES_PAIRS.has(pairWithUsdt) ||
    (isValidUsdtPerpetualPair(pairWithUsdt) && Boolean(input.extraAllowedPairs?.has(pairWithUsdt)));

  const notionalUsdt = Number((input.marginUsdt * input.leverage).toFixed(2));
  const riskDist =
    input.direction === 'LONG'
      ? Math.max(0, input.entryPrice - input.stopLossPrice)
      : Math.max(0, input.stopLossPrice - input.entryPrice);
  const rewardDist =
    input.direction === 'LONG'
      ? Math.max(0, input.takeProfitPrice - input.entryPrice)
      : Math.max(0, input.entryPrice - input.takeProfitPrice);

  const rewardToRiskRatio =
    riskDist > 0 ? Number((rewardDist / riskDist).toFixed(2)) : 0;

  const dailyLossLimitUsdt =
    Math.max(10, input.dailyStartingEquityUsdt) * (input.dailyMaxLossPct / 100);
  const dailyDrawdownSafe =
    input.dailyRealizedPnlUsdt > -dailyLossLimitUsdt &&
    input.consecutiveLosses < input.maxConsecutiveSlHalt;

  const checks: FuturesOrderGuardrailResult['checks'] = [
    {
      id: 'withdrawals',
      label: 'Zero-Withdrawal Key',
      passed: input.withdrawalsDisabled === true,
      detail: input.withdrawalsDisabled
        ? 'API Withdrawals strictly OFF'
        : 'Blocked: Disable API Withdrawals on Binance first',
    },
    {
      id: 'pair',
      label: 'High-Liquidity Perpetual',
      passed: pairAllowed,
      detail: pairAllowed
        ? `${pairWithUsdt} verified high-liquidity USDT-M perpetual`
        : `${pairWithUsdt} not in verified high-liquidity Futures allowlist`,
    },
    {
      id: 'isolated_leverage',
      label: 'Isolated Margin & Leverage Cap',
      passed:
        input.isolatedMarginOnly &&
        input.leverage >= 1 &&
        input.leverage <= 10 &&
        input.marginUsdt >= 5 &&
        notionalUsdt >= 5.5,
      detail: `${input.leverage}x Isolated · $${input.marginUsdt} margin ($${notionalUsdt} notional)`,
    },
    {
      id: 'rr_tight_sl',
      label: 'Tight SL + Positive R:R (≥ 1.5)',
      passed: rewardToRiskRatio >= 1.5 && riskDist > 0,
      detail: `1:${rewardToRiskRatio.toFixed(2)} R:R (${((riskDist / Math.max(1e-8, input.entryPrice)) * 100).toFixed(2)}% SL)`,
    },
    {
      id: 'circuit_breaker',
      label: 'Daily Loss & Streak Shield',
      passed: dailyDrawdownSafe,
      detail: dailyDrawdownSafe
        ? `Within -${input.dailyMaxLossPct}% daily loss cap (${input.consecutiveLosses}/${input.maxConsecutiveSlHalt} losses)`
        : 'Circuit breaker halted new Futures entries for today',
    },
  ];

  if (input.executionMode === 'futures_live') {
    checks.push({
      id: 'live_armed',
      label: 'Futures Live Keys & Free Margin',
      passed:
        input.serverLiveTradingEnabled &&
        input.permissionsVerified &&
        input.availableMarginUsdt >= input.marginUsdt,
      detail:
        !input.permissionsVerified
          ? 'Verify Binance Futures permission first'
          : input.availableMarginUsdt < input.marginUsdt
            ? `Insufficient Futures USDT ($${input.availableMarginUsdt.toFixed(2)} < $${input.marginUsdt})`
            : `Verified ($${input.availableMarginUsdt.toFixed(2)} free Futures USDT)`,
    });
  }

  const failed = checks.find((c) => !c.passed);
  return {
    allowed: !failed,
    normalizedPair: pairWithUsdt,
    notionalUsdt,
    rewardToRiskRatio,
    checks,
    blockingReason: failed?.detail,
  };
}

export interface OpenFuturesPosition {
  symbol: string; // e.g. 'BNB'
  pair: string; // e.g. 'BNBUSDT'
  direction: FuturesDirection;
  positionAmt: number; // Always positive magnitude
  entryPrice: number;
  markPrice: number;
  unrealizedPnlUsdt: number;
  roePct: number;
  isolatedMarginUsdt: number;
  leverage: number;
  liquidationPrice: number;
  breakEvenLocked: boolean;
  breakEvenStopPrice: number;
  activeStopLossPrice: number | null;
  activeTakeProfitPrice: number | null;
  peakFavorablePrice: number;
  trailingArmed: boolean;
  partialTp1Taken?: boolean;
  openOrderCount?: number;
  openedAtIso?: string | null;
  entrySourceLabel?: string | null;
  plannedStopLossPrice?: number | null;
  plannedTakeProfitPrice?: number | null;
  slDiagnosticNote?: string | null;
}

export interface FuturesTrailingDecision {
  action:
    | 'NONE'
    | 'LOCK_BREAK_EVEN'
    | 'PARTIAL_TP1_BOOK'
    | 'RATCHET_TRAILING_SL'
    | 'TAKE_PROFIT_CLOSE';
  newStopPrice?: number;
  newPeakPrice?: number;
  partialCloseFraction?: number;
  reason: string;
}

/**
 * Upgraded Profit-Maximizing & Near-Zero-Loss Futures Scalp Management:
 * 1. At +0.45% favorable move -> Lock SL at Entry +0.14% (leaves 0.31% breathing room so pullbacks don't prematurely stop winners!).
 * 2. At +0.55% favorable move -> Book 50% Fast TP1 Profit immediately (if not taken yet) & secure remaining 50% at BE +0.14%.
 * 3. Once +0.68% is crossed -> Arm tight 0.24% Peak Trail on remaining quantity and close on peak pullback or TP2!
 */
export function evaluateOpenFuturesScalpManagement(params: {
  position: OpenFuturesPosition;
  config: FuturesScalpConfig;
  targetTpPrice?: number;
}): FuturesTrailingDecision {
  const { position, config } = params;
  const {
    direction,
    entryPrice,
    markPrice,
    breakEvenLocked,
    activeStopLossPrice,
    peakFavorablePrice,
    trailingArmed,
    partialTp1Taken,
  } = position;

  if (entryPrice <= 0 || markPrice <= 0) {
    return { action: 'NONE', reason: 'Invalid mark or entry price' };
  }

  const isRallyHunter = config.strategyMode === 'rally_hunter';
  const isTopTraderSwing = config.strategyMode === 'top_trader_swing';
  const highAccuracy = config.highAccuracySwingMode !== false || isTopTraderSwing;
  const beLockOffsetFrac = resolveRealFeeClearedBeFrac({
    strategyMode: config.strategyMode,
    highAccuracy,
  });
  const beTriggerPct = isTopTraderSwing ? 1.2 : highAccuracy ? 0.85 : 0.45;
  const partialTp1TriggerPct = isTopTraderSwing ? 2.6 : highAccuracy ? 1.45 : 0.55;
  const trailArmPct = isTopTraderSwing ? 3.2 : highAccuracy ? 1.75 : 0.68;

  const favorableMovePct =
    direction === 'LONG'
      ? ((markPrice - entryPrice) / entryPrice) * 100
      : ((entryPrice - markPrice) / entryPrice) * 100;

  const updatedPeak =
    direction === 'LONG'
      ? Math.max(peakFavorablePrice || entryPrice, markPrice)
      : Math.min(peakFavorablePrice > 0 ? peakFavorablePrice : entryPrice, markPrice);

  const peakMovePct =
    direction === 'LONG'
      ? ((updatedPeak - entryPrice) / entryPrice) * 100
      : ((entryPrice - updatedPeak) / entryPrice) * 100;

  // 3-Tier Progressive Profit-Maximizer Trail:
  // Gives volatile winners healthy breathing room while progressively locking higher guaranteed profit floors!
  let trailPullbackFraction = isTopTraderSwing ? 0.0115 : highAccuracy ? 0.0055 : 0.0024;
  let progressiveMinFloorFrac = beLockOffsetFrac;
  if (isTopTraderSwing) {
    if (peakMovePct >= 12.0) {
      trailPullbackFraction = 0.0185; // 1.85% wave trail on mega +12%+ multi-day trends (ANT/EDEN/BTC)
      progressiveMinFloorFrac = 0.08;
    } else if (peakMovePct >= 6.0) {
      trailPullbackFraction = 0.0145; // 1.45% wave trail on +6%..+12% swings
      progressiveMinFloorFrac = 0.036;
    } else if (peakMovePct >= 2.8) {
      trailPullbackFraction = 0.0115; // 1.15% trail on +2.8%..+6% swings
      progressiveMinFloorFrac = 0.012;
    }
  } else if (highAccuracy) {
    if (peakMovePct >= 8.0) {
      trailPullbackFraction = 0.011; // 1.10% trail on mega +8%+ rallies
      progressiveMinFloorFrac = 0.055; // Lock at least +5.5% price (+16.5% ROE at 3x)
    } else if (peakMovePct >= 4.0) {
      trailPullbackFraction = 0.0085; // 0.85% trail on strong +4%..+8% waves
      progressiveMinFloorFrac = 0.022; // Lock at least +2.2% price (+6.6% ROE at 3x)
    } else if (peakMovePct >= 1.75) {
      trailPullbackFraction = 0.0055; // 0.55% trail on +1.75%..+4% runners
      progressiveMinFloorFrac = 0.0042; // Lock at least +0.42% net green floor
    }
  } else if (peakMovePct >= 2.5) {
    trailPullbackFraction = 0.0045;
    progressiveMinFloorFrac = 0.012;
  }
  const trailPctLabel = `${(trailPullbackFraction * 100).toFixed(2)}%`;

  const feeClearedBeStop = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 + beLockOffsetFrac)
      : entryPrice * (1 - beLockOffsetFrac)
  );
  const progressiveFloorStop = roundPrice(
    direction === 'LONG'
      ? entryPrice * (1 + progressiveMinFloorFrac)
      : entryPrice * (1 - progressiveMinFloorFrac)
  );

  // 1. Hard TP reached -> Close immediately ONLY when Peak Trailing Runner is NOT active.
  // When Peak Trailing is enabled & TP1 is already booked, NEVER cap a surging winner artificially!
  if (!(config.autoPeakTrailingExit && partialTp1Taken) && params.targetTpPrice && params.targetTpPrice > 0) {
    const hitTarget =
      direction === 'LONG'
        ? markPrice >= params.targetTpPrice
        : markPrice <= params.targetTpPrice;
    if (hitTarget) {
      return {
        action: 'TAKE_PROFIT_CLOSE',
        newPeakPrice: updatedPeak,
        reason: `Target hit at $${markPrice.toFixed(2)} — booking full profit immediately.`,
      };
    }
  }

  // 2. If Peak Trailing is armed (+1.75% High-Accuracy / +0.68% Fast 1m), progressively lock profits & ride big waves!
  const isTrailingNow = trailingArmed || favorableMovePct >= trailArmPct;

  if (config.autoPeakTrailingExit && isTrailingNow && updatedPeak > 0) {
    const rawTrailedStop = roundPrice(
      direction === 'LONG'
        ? updatedPeak * (1 - trailPullbackFraction)
        : updatedPeak * (1 + trailPullbackFraction)
    );
    const trailedStop = roundPrice(
      direction === 'LONG'
        ? Math.max(rawTrailedStop, progressiveFloorStop, feeClearedBeStop)
        : Math.min(rawTrailedStop, progressiveFloorStop, feeClearedBeStop)
    );
    const pullbackFromPeakHit =
      direction === 'LONG'
        ? markPrice <= trailedStop && markPrice > feeClearedBeStop
        : markPrice >= trailedStop && markPrice < feeClearedBeStop;

    if (pullbackFromPeakHit) {
      return {
        action: 'TAKE_PROFIT_CLOSE',
        newPeakPrice: updatedPeak,
        reason: `${trailPctLabel} Progressive Peak Trail triggered at $${markPrice.toFixed(2)} (Peak $${updatedPeak.toFixed(2)}, +${peakMovePct.toFixed(2)}%) — maximized profit locked.`,
      };
    }

    const shouldRatchet =
      direction === 'LONG'
        ? trailedStop > (activeStopLossPrice ?? 0) * 1.0005 && trailedStop >= feeClearedBeStop
        : (activeStopLossPrice == null || trailedStop < activeStopLossPrice * 0.9995) &&
          trailedStop <= feeClearedBeStop;

    if (shouldRatchet) {
      return {
        action: 'RATCHET_TRAILING_SL',
        newStopPrice: trailedStop,
        newPeakPrice: updatedPeak,
        reason: `Progressive Profit Trail ratcheted Futures SL to $${trailedStop} (locks green floor below Peak $${updatedPeak}).`,
      };
    }
  }

  // 3. Partial Profit Booking at TP1 (+1.45% High-Accuracy / +0.55% Fast 1m)
  // In High-Accuracy Rally Hunter mode, book 35% at TP1 and let 65% ride risk-free to maximize winning trades!
  if (!partialTp1Taken && favorableMovePct >= partialTp1TriggerPct) {
    const tp1Fraction = highAccuracy && (isRallyHunter || isTopTraderSwing) ? 0.35 : 0.5;
    const tp1PctText = Math.round(tp1Fraction * 100);
    return {
      action: 'PARTIAL_TP1_BOOK',
      partialCloseFraction: tp1Fraction,
      newStopPrice: feeClearedBeStop,
      newPeakPrice: updatedPeak,
      reason: `+${favorableMovePct.toFixed(2)}% hit — booked ${tp1PctText}% TP1 profit & secured ${100 - tp1PctText}% runner risk-free at BE ($${feeClearedBeStop}).`,
    };
  }

  // 4. Smart Fee-Cleared Break-Even Lock (+0.85% -> +0.18% High-Accuracy / +0.45% -> +0.14% Fast 1m)
  if (config.autoBreakEvenZeroLoss && !breakEvenLocked && favorableMovePct >= beTriggerPct) {
    const needsLift =
      direction === 'LONG'
        ? (activeStopLossPrice ?? 0) < feeClearedBeStop
        : activeStopLossPrice == null || activeStopLossPrice > feeClearedBeStop;

    if (needsLift) {
      return {
        action: 'LOCK_BREAK_EVEN',
        newStopPrice: feeClearedBeStop,
        newPeakPrice: updatedPeak,
        reason: `+${favorableMovePct.toFixed(2)}% move reached — locked exchange SL at fee-cleared Break-Even ($${feeClearedBeStop}).`,
      };
    }
  }

  return {
    action: 'NONE',
    newPeakPrice: updatedPeak,
    reason: 'Monitoring Futures position tick-by-tick',
  };
}

function parseOptionalBoolQuery(raw: unknown): boolean | undefined {
  const clean = String(raw ?? '').trim().toLowerCase();
  if (clean === '1' || clean === 'true') return true;
  if (clean === '0' || clean === 'false') return false;
  return undefined;
}

function parseOptionalStrategyMode(raw: unknown): FuturesStrategyMode | undefined {
  const clean = String(raw ?? '').trim();
  if (
    clean === 'top_trader_swing' ||
    clean === 'trend_sniper' ||
    clean === 'volatility_hunter' ||
    clean === 'pair_hedge' ||
    clean === 'rally_hunter'
  ) {
    return clean;
  }
  return undefined;
}

function parseOptionalNumQuery(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Serializes all scanner-affecting Futures settings into URLSearchParams so Paper Futures
 * sends its own complete profile instead of inheriting Real Futures settings from the server.
 */
export function buildFuturesActivityQueryParams(
  config: FuturesScalpConfig,
  opts?: {
    scope?: 'paper' | 'real';
    includeArena?: boolean;
    pairs?: string[];
  }
): URLSearchParams {
  const clean = sanitizeFuturesScalpConfig(config, {
    maxPositionsCap: opts?.scope === 'paper' ? 8 : 4,
  });
  const params = new URLSearchParams();
  if (opts?.scope === 'paper') {
    params.set('scope', 'paper');
  } else if (opts?.scope === 'real') {
    params.set('scope', 'real');
  }
  if (opts?.pairs && opts.pairs.length > 0) {
    params.set('pairs', opts.pairs.join(','));
  }
  params.set('entryFilterMode', sanitizeFuturesEntryFilterMode(clean.entryFilterMode));
  params.set('strategyMode', clean.strategyMode);
  params.set('highAccuracySwingMode', clean.highAccuracySwingMode ? '1' : '0');
  params.set('whaleOrderBookFilterEnabled', clean.whaleOrderBookFilterEnabled ? '1' : '0');
  params.set('leverage', String(clean.leverage));
  params.set('marginPerTradeUsdt', String(clean.marginPerTradeUsdt));
  params.set('allowLongScalps', clean.allowLongScalps ? '1' : '0');
  params.set('allowShortScalps', clean.allowShortScalps ? '1' : '0');
  params.set('btcCrashShieldEnabled', clean.btcCrashShieldEnabled ? '1' : '0');
  params.set('pullbackSniperEnabled', clean.pullbackSniperEnabled ? '1' : '0');
  params.set('pullbackOffsetPct', String(clean.pullbackOffsetPct));
  params.set('makerLimitEntryEnabled', clean.makerLimitEntryEnabled ? '1' : '0');
  params.set('pumpCrashRadarEnabled', clean.pumpCrashRadarEnabled ? '1' : '0');
  if (opts?.includeArena) {
    params.set('arena', '1');
  }
  return params;
}

/**
 * Resolves the effective Futures scan config for `/api/binance-futures/activity`.
 * When `scope=paper`, strictly starts from DEFAULT_FUTURES_SCALP_CONFIG so zero Real Bot
 * settings ever leak into Paper Futures signals, projections, or radar alerts.
 */
export function resolveFuturesActivityScanConfig(
  query: Record<string, unknown>,
  realBaseConfig: FuturesScalpConfig
): { scope: 'paper' | 'real'; scanConfig: FuturesScalpConfig } {
  const scope: 'paper' | 'real' =
    String(query.scope ?? '').trim().toLowerCase() === 'paper' ? 'paper' : 'real';

  const rawFilterMode = String(query.entryFilterMode ?? '').trim();
  const hasFilterOverride =
    rawFilterMode === 'strict_sniper' ||
    rawFilterMode === 'balanced_active' ||
    rawFilterMode === 'fast_active';
  const strategyMode = parseOptionalStrategyMode(query.strategyMode);
  const highAccuracySwingMode = parseOptionalBoolQuery(query.highAccuracySwingMode);
  const whaleOrderBookFilterEnabled = parseOptionalBoolQuery(query.whaleOrderBookFilterEnabled);
  const leverage = parseOptionalNumQuery(query.leverage);
  const marginPerTradeUsdt = parseOptionalNumQuery(query.marginPerTradeUsdt);
  const allowLongScalps = parseOptionalBoolQuery(query.allowLongScalps);
  const allowShortScalps = parseOptionalBoolQuery(query.allowShortScalps);
  const btcCrashShieldEnabled = parseOptionalBoolQuery(query.btcCrashShieldEnabled);
  const pullbackSniperEnabled = parseOptionalBoolQuery(query.pullbackSniperEnabled);
  const pullbackOffsetPct = parseOptionalNumQuery(query.pullbackOffsetPct);
  const makerLimitEntryEnabled = parseOptionalBoolQuery(query.makerLimitEntryEnabled);
  const pumpCrashRadarEnabled = parseOptionalBoolQuery(query.pumpCrashRadarEnabled);

  const overrides: Partial<FuturesScalpConfig> = {
    ...(hasFilterOverride
      ? { entryFilterMode: sanitizeFuturesEntryFilterMode(rawFilterMode) }
      : {}),
    ...(strategyMode !== undefined ? { strategyMode } : {}),
    ...(highAccuracySwingMode !== undefined ? { highAccuracySwingMode } : {}),
    ...(whaleOrderBookFilterEnabled !== undefined ? { whaleOrderBookFilterEnabled } : {}),
    ...(leverage !== undefined ? { leverage } : {}),
    ...(marginPerTradeUsdt !== undefined ? { marginPerTradeUsdt } : {}),
    ...(allowLongScalps !== undefined ? { allowLongScalps } : {}),
    ...(allowShortScalps !== undefined ? { allowShortScalps } : {}),
    ...(btcCrashShieldEnabled !== undefined ? { btcCrashShieldEnabled } : {}),
    ...(pullbackSniperEnabled !== undefined ? { pullbackSniperEnabled } : {}),
    ...(pullbackOffsetPct !== undefined ? { pullbackOffsetPct } : {}),
    ...(makerLimitEntryEnabled !== undefined ? { makerLimitEntryEnabled } : {}),
    ...(pumpCrashRadarEnabled !== undefined ? { pumpCrashRadarEnabled } : {}),
  };

  if (scope === 'paper') {
    return {
      scope: 'paper',
      scanConfig: sanitizeFuturesScalpConfig(
        { ...DEFAULT_FUTURES_SCALP_CONFIG, ...overrides },
        { maxPositionsCap: 8 }
      ),
    };
  }

  const hasAnyOverride = Object.keys(overrides).length > 0;
  return {
    scope: 'real',
    scanConfig: hasAnyOverride
      ? sanitizeFuturesScalpConfig({ ...realBaseConfig, ...overrides })
      : sanitizeFuturesScalpConfig(realBaseConfig),
  };
}

/**
 * Generates a collision-free cache key covering every Futures setting that affects
 * scanner scoring, direction bias, notional/ROE projections, or radar alerts.
 */
export function buildFuturesBundleCacheKey(
  config: FuturesScalpConfig,
  targetPairs: string[]
): string {
  return [
    sanitizeFuturesEntryFilterMode(config.entryFilterMode),
    config.strategyMode,
    config.highAccuracySwingMode ? 1 : 0,
    config.whaleOrderBookFilterEnabled ? 1 : 0,
    config.leverage,
    config.marginPerTradeUsdt,
    config.allowLongScalps ? 1 : 0,
    config.allowShortScalps ? 1 : 0,
    config.btcCrashShieldEnabled ? 1 : 0,
    config.pullbackSniperEnabled ? 1 : 0,
    Number(config.pullbackOffsetPct || 0).toFixed(2),
    config.makerLimitEntryEnabled ? 1 : 0,
    config.pumpCrashRadarEnabled ? 1 : 0,
    targetPairs.join(','),
  ].join('|');
}
