/**
 * Pure business logic for Automated Binance 1x Spot Execution, Real Binance OCO (SL + TP)
 * Attachment, Partial TP1/TP2/TP3 Booking, and Dynamic Trailing Take-Profit Management.
 *
 * Security & Capital-Protection Invariants:
 * - Zero API keys/secrets are ever handled in this module.
 * - All Binance prices & quantities strictly obey exchange tickSize, stepSize, and minNotional.
 * - Auto-Entry enforces: bot must be Started, max concurrent cap, no duplicate symbol,
 *   cooldown window, 30%-80% USDT Safety Vault floor, and minimum Gem Score threshold.
 */

import type { LiveSpotTradeRecord } from './binanceLiveMonitor.ts';
import { BINANCE_ALLOWED_SPOT_PAIRS, normalizeBinanceSpotPair } from './binanceLiveSetup.ts';
import { DEFAULT_SPOT_UNIVERSE_PAIRS, sanitizeCustomPairList } from './binanceAssetUniverse.ts';
import type { LearningEntryEvaluation } from './botLearningEngine.ts';
import {
  DEFAULT_SPOT_PROFIT_MAX_CONFIG,
  evaluateZeroLossProfitTrailing,
  type CorrelationGuardDecision,
  type FearGreedSizingDecision,
  type MtfVolumeSpreadResult,
} from './spotProfitMaxEngine.ts';
import {
  computeOptimumSpotMaxPositions,
  resolveEffectiveMaxPositions,
  type MaxPositionsMode,
  type OptimumSlotsResult,
} from './balanceOptimumSlots.ts';

export interface BinanceAutoEngineConfig {
  /** Default ON: automatically executes qualified 1x Spot BUY when Real Bot is active */
  autoEntryEnabled: boolean;
  /** Default ON: automatically places real Binance OCO (SL + TP) right after BUY fills */
  autoAttachOco: boolean;
  /** Default ON: automatically lifts SL to Break-Even, takes TP1/TP2 when size allows, and manages Trailing TP */
  autoTrailingManager: boolean;
  /** Default ON: pauses new Spot BUY entries whenever BTC/USDT is dumping to prevent cascade Stop-Losses */
  btcTrendShieldEnabled: boolean;
  /** Default ON: optional equal-size Safe Re-Entry / Smart Dip DCA ONLY after reversal bounce confirms (never blind Martingale) */
  safeReentryEnabled: boolean;
  /** Default ON (Spot 1x ONLY): Zero-Loss Hold Mode — disables Stop-Loss and places TP-Only LIMIT SELL orders so trades never auto-sell at a loss */
  disableStopLossHoldMode: boolean;
  /** Take-Profit target % above Avg Entry when Zero-Loss Hold Mode (Disable SL · TP-Only) is enabled (0.6%–25%) */
  tpOnlyTargetPct: number;
  /** Default ON: restricts Zero-Loss Hold Mode & Dip DCA to Blue-Chip Spot majors (BTC, ETH, BNB, SOL) */
  blueChipOnlyNoSl: boolean;
  /** Maximum equal-size Dip DCA average buys per open position in Zero-Loss Hold Mode (1–5) */
  dcaMaxReentries: number;
  /** Dip drawdown step % below current Avg Entry before each Smart Dip DCA average buy (2%–20%) */
  dcaDipStepPct: number;
  /** Default ON: uses Self-Learning Mistake-Memory Engine to avoid losing coins/sessions and continuously improve win rate */
  adaptiveLearningEnabled: boolean;
  /** 1. Profit-Only Trailing TP in Zero-Loss Hold Mode (rides big rallies, never sells below fee-cleared profit floor) */
  zeroLossTrailingTpEnabled: boolean;
  /** Trailing callback % below peak after TP activation (0.4%–3.0%) */
  zeroLossTrailingCallbackPct: number;
  /** 2. Auto-apply coin-wise All-Time Historical TP % & Dip DCA % */
  useHistoricalAutoTpDca: boolean;
  /** 3. Multi-Timeframe (15m + 1h + 4h) + Volume Surge + Bid/Ask Spread Gate */
  mtfVolumeSpreadGateEnabled: boolean;
  /** Maximum allowed order-book spread % (0.03%–1.0%) */
  maxSpreadPct: number;
  /** 4. Smart Pullback Limit-Buy Entry (-0.20% Maker discount, fallback Market) */
  smartLimitEntryEnabled: boolean;
  /** Pullback limit discount % below best bid/ask (0.05%–0.75%) */
  smartLimitPullbackPct: number;
  /** 5A. Portfolio Correlation Guard (caps correlated altcoin stacking) */
  correlationGuardEnabled: boolean;
  /** 5B. Fear & Greed Contrarian Smart Sizing (1.15x Extreme Fear, 0.65x Extreme Greed) */
  fearGreedSizingEnabled: boolean;
  /** Per-trade size in USDT (min $10) */
  orderUsdt: number;
  /** Maximum simultaneous open live positions (1–5) */
  maxConcurrentPositions: number;
  /** 'auto' adjusts concurrent slots dynamically based on real USDT balance & DCA safety; 'manual' uses maxConcurrentPositions */
  maxPositionsMode?: MaxPositionsMode;
  /** Minimum minutes between automatic new entries (1–1440) */
  entryCooldownMinutes: number;
  /** Untouchable USDT Safety Vault percentage (30–80%) */
  reserveVaultPct: number;
  /** Minimum Spot Gem Score (0–100) required for automatic BUY entry */
  minGemScoreForAutoEntry: number;
  /** Active Binance Spot USDT pairs scanned by this bot (defaults to expanded 30 high-rally liquid pairs) */
  activePairs?: string[];
  /** Default ON: 24/7 All-Binance Shikari Rally Hunter auto-discovery & multi-stage profit runner */
  rallyHunterEnabled?: boolean;
  /** Default ON: Keep Shikari Rally Radar running continuously 24x7 */
  rallyHunter24x7?: boolean;
  /** Default ON: Global Multi-User Anti-Crowding Cohort Dispersion (prevents synchronized slippage at Play Store scale) */
  antiCrowdingEnabled?: boolean;
  /** Default ON: Adaptive Paper-Dip Scout (buys discounted red Paper Spot setups when BTC Shield & floor remain safe) */
  paperDipScoutEnabled?: boolean;
}

export const DEFAULT_BINANCE_AUTO_ENGINE_CONFIG: BinanceAutoEngineConfig = {
  autoEntryEnabled: true,
  autoAttachOco: true,
  autoTrailingManager: true,
  btcTrendShieldEnabled: true,
  safeReentryEnabled: true,
  disableStopLossHoldMode: true,
  tpOnlyTargetPct: 2.5,
  blueChipOnlyNoSl: true,
  dcaMaxReentries: 2,
  dcaDipStepPct: 4.5,
  adaptiveLearningEnabled: true,
  zeroLossTrailingTpEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.zeroLossTrailingTpEnabled,
  zeroLossTrailingCallbackPct: DEFAULT_SPOT_PROFIT_MAX_CONFIG.zeroLossTrailingCallbackPct,
  useHistoricalAutoTpDca: DEFAULT_SPOT_PROFIT_MAX_CONFIG.useHistoricalAutoTpDca,
  mtfVolumeSpreadGateEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.mtfVolumeSpreadGateEnabled,
  maxSpreadPct: DEFAULT_SPOT_PROFIT_MAX_CONFIG.maxSpreadPct,
  smartLimitEntryEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.smartLimitEntryEnabled,
  smartLimitPullbackPct: DEFAULT_SPOT_PROFIT_MAX_CONFIG.smartLimitPullbackPct,
  correlationGuardEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.correlationGuardEnabled,
  fearGreedSizingEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.fearGreedSizingEnabled,
  orderUsdt: 10,
  maxConcurrentPositions: 2,
  maxPositionsMode: 'manual',
  entryCooldownMinutes: 10,
  reserveVaultPct: 30,
  minGemScoreForAutoEntry: 78,
  activePairs: [...DEFAULT_SPOT_UNIVERSE_PAIRS],
  rallyHunterEnabled: true,
  rallyHunter24x7: true,
  antiCrowdingEnabled: true,
  paperDipScoutEnabled: true,
};

export const BLUE_CHIP_SAFE_DCA_SYMBOLS = new Set<string>(['BTC', 'ETH', 'BNB', 'SOL']);

export interface BtcMarketShieldStatus {
  regime: 'HEALTHY' | 'CAUTION' | 'CRASH_BLOCK';
  entriesAllowed: boolean;
  minScoreBoost: number;
  btcPrice: number;
  btcChange24hPct: number;
  btcChange1hPct: number;
  headline: string;
  detail: string;
  checkedAtIso: string;
}

export interface SafeReentryEvaluation {
  shouldReenter: boolean;
  reentryUsdt: number;
  reason: string;
}

export interface BinanceSymbolFilters {
  symbol: string;
  tickSize: string;
  stepSize: string;
  minQty: number;
  minNotional: number;
}

export const FALLBACK_SYMBOL_FILTERS: Record<string, BinanceSymbolFilters> = {
  BTCUSDT: { symbol: 'BTCUSDT', tickSize: '0.01', stepSize: '0.00001', minQty: 0.00001, minNotional: 5 },
  ETHUSDT: { symbol: 'ETHUSDT', tickSize: '0.01', stepSize: '0.0001', minQty: 0.0001, minNotional: 5 },
  BNBUSDT: { symbol: 'BNBUSDT', tickSize: '0.01', stepSize: '0.001', minQty: 0.001, minNotional: 5 },
  SOLUSDT: { symbol: 'SOLUSDT', tickSize: '0.01', stepSize: '0.001', minQty: 0.001, minNotional: 5 },
  ONDOUSDT: { symbol: 'ONDOUSDT', tickSize: '0.0001', stepSize: '0.1', minQty: 0.1, minNotional: 5 },
  XRPUSDT: { symbol: 'XRPUSDT', tickSize: '0.0001', stepSize: '0.1', minQty: 0.1, minNotional: 5 },
  LINKUSDT: { symbol: 'LINKUSDT', tickSize: '0.01', stepSize: '0.01', minQty: 0.01, minNotional: 5 },
  SUIUSDT: { symbol: 'SUIUSDT', tickSize: '0.0001', stepSize: '0.1', minQty: 0.1, minNotional: 5 },
  AAVEUSDT: { symbol: 'AAVEUSDT', tickSize: '0.01', stepSize: '0.001', minQty: 0.001, minNotional: 5 },
  DOGEUSDT: { symbol: 'DOGEUSDT', tickSize: '0.00001', stepSize: '1', minQty: 1, minNotional: 5 },
};

export interface BinanceAutoEventLog {
  id: string;
  timestampIso: string;
  type:
    | 'AUTO_BUY'
    | 'SAFE_REENTRY'
    | 'BTC_SHIELD_BLOCK'
    | 'OCO_ATTACHED'
    | 'OCO_UPDATED'
    | 'TP_ONLY_ATTACHED'
    | 'ZERO_LOSS_TRAIL_ARMED'
    | 'PROFIT_MAX_BLOCK'
    | 'PARTIAL_TP1'
    | 'PARTIAL_TP2'
    | 'TRAILING_EXIT'
    | 'MANUAL_PROTECT'
    | 'MANUAL_SELL'
    | 'CLOSED_EXCHANGE'
    | 'INFO'
    | 'WARNING';
  symbol: string;
  title: string;
  detail: string;
}

export interface BinanceOcoPlanResult {
  valid: boolean;
  reason?: string;
  quantityNum: number;
  quantityStr: string;
  abovePriceNum: number;
  abovePriceStr: string;
  belowStopPriceNum: number;
  belowStopPriceStr: string;
  belowPriceNum: number;
  belowPriceStr: string;
  estimatedNotionalUsdt: number;
}

export interface BinanceTpOnlyPlanResult {
  valid: boolean;
  reason?: string;
  quantityNum: number;
  quantityStr: string;
  limitPriceNum: number;
  limitPriceStr: string;
  estimatedNotionalUsdt: number;
}

export type ManagedPositionAction =
  | { action: 'HOLD'; highestSeenPrice: number; reason: string }
  | {
      action: 'PLACE_TP_ONLY_LIMIT';
      highestSeenPrice: number;
      targetTp: number;
      reason: string;
    }
  | {
      action: 'ARM_ZERO_LOSS_PROFIT_TRAIL';
      highestSeenPrice: number;
      profitFloorPrice: number;
      reason: string;
    }
  | {
      action: 'EXIT_ZERO_LOSS_PROFIT_TRAIL';
      highestSeenPrice: number;
      profitFloorPrice: number;
      reason: string;
    }
  | {
      action: 'PLACE_INITIAL_OCO';
      highestSeenPrice: number;
      targetSl: number;
      targetTp: number;
      reason: string;
    }
  | {
      action: 'UPDATE_OCO_BREAKEVEN';
      highestSeenPrice: number;
      targetSl: number;
      targetTp: number;
      reason: string;
    }
  | {
      action: 'TAKE_PARTIAL_TP1';
      highestSeenPrice: number;
      sellFraction: number;
      nextSl: number;
      nextTp: number;
      reason: string;
    }
  | {
      action: 'TAKE_PARTIAL_TP2';
      highestSeenPrice: number;
      sellFraction: number;
      nextSl: number;
      nextTp: number;
      reason: string;
    }
  | {
      action: 'RATCHET_OCO_TRAILING';
      highestSeenPrice: number;
      targetSl: number;
      targetTp: number;
      trailingCallbackPct: number;
      reason: string;
    }
  | {
      action: 'EXECUTE_TRAILING_EXIT';
      highestSeenPrice: number;
      triggerPrice: number;
      reason: string;
    };

export interface AutoEntryCandidate {
  symbol: string;
  pair: string;
  spotBuyEligible: boolean;
  gemScore: number;
  entryPrice: number;
  stopLossPrice: number;
  tp1Price: number;
  tp2Price: number;
  tp3Price: number;
  trailingCallbackPct: number;
  strategyName: string;
  gemReason: string;
}

export interface AutoEntryEvaluation {
  shouldEnter: boolean;
  reason: string;
}

/**
 * Sanitizes automation config payloads with strict bounds.
 */
export function sanitizeAutoEngineConfig(
  raw: Partial<BinanceAutoEngineConfig> | null | undefined
): BinanceAutoEngineConfig {
  const orderUsdtRaw = Number(raw?.orderUsdt);
  const maxPosRaw = Number(raw?.maxConcurrentPositions);
  const cooldownRaw = Number(raw?.entryCooldownMinutes);
  const vaultRaw = Number(raw?.reserveVaultPct);
  const minScoreRaw = Number(raw?.minGemScoreForAutoEntry);
  const tpOnlyPctRaw = Number(raw?.tpOnlyTargetPct);
  const dcaMaxRaw = Number(raw?.dcaMaxReentries);
  const dcaDipRaw = Number(raw?.dcaDipStepPct);
  const zeroLossCbRaw = Number(raw?.zeroLossTrailingCallbackPct);
  const maxSpreadRaw = Number(raw?.maxSpreadPct);
  const pullbackRaw = Number(raw?.smartLimitPullbackPct);

  return {
    autoEntryEnabled: raw?.autoEntryEnabled !== false,
    autoAttachOco: raw?.autoAttachOco !== false,
    autoTrailingManager: raw?.autoTrailingManager !== false,
    btcTrendShieldEnabled: raw?.btcTrendShieldEnabled !== false,
    safeReentryEnabled: raw?.safeReentryEnabled !== false,
    disableStopLossHoldMode: raw?.disableStopLossHoldMode !== false,
    tpOnlyTargetPct: Number.isFinite(tpOnlyPctRaw)
      ? Math.min(25, Math.max(0.6, Number(tpOnlyPctRaw.toFixed(2))))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.tpOnlyTargetPct,
    blueChipOnlyNoSl: raw?.blueChipOnlyNoSl !== false,
    dcaMaxReentries: Number.isFinite(dcaMaxRaw)
      ? Math.min(5, Math.max(1, Math.round(dcaMaxRaw)))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.dcaMaxReentries,
    dcaDipStepPct: Number.isFinite(dcaDipRaw)
      ? Math.min(20, Math.max(2, Number(dcaDipRaw.toFixed(2))))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.dcaDipStepPct,
    adaptiveLearningEnabled: raw?.adaptiveLearningEnabled !== false,
    zeroLossTrailingTpEnabled: raw?.zeroLossTrailingTpEnabled !== false,
    zeroLossTrailingCallbackPct: Number.isFinite(zeroLossCbRaw)
      ? Math.min(3.0, Math.max(0.4, Number(zeroLossCbRaw.toFixed(2))))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.zeroLossTrailingCallbackPct,
    useHistoricalAutoTpDca: raw?.useHistoricalAutoTpDca !== false,
    mtfVolumeSpreadGateEnabled: raw?.mtfVolumeSpreadGateEnabled !== false,
    maxSpreadPct: Number.isFinite(maxSpreadRaw)
      ? Math.min(1.0, Math.max(0.03, Number(maxSpreadRaw.toFixed(3))))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.maxSpreadPct,
    smartLimitEntryEnabled: raw?.smartLimitEntryEnabled !== false,
    smartLimitPullbackPct: Number.isFinite(pullbackRaw)
      ? Math.min(3.0, Math.max(0.05, Number(pullbackRaw.toFixed(2))))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.smartLimitPullbackPct,
    correlationGuardEnabled: raw?.correlationGuardEnabled !== false,
    fearGreedSizingEnabled: raw?.fearGreedSizingEnabled !== false,
    orderUsdt: Number.isFinite(orderUsdtRaw)
      ? Math.min(25_000, Math.max(10, Math.round(orderUsdtRaw)))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.orderUsdt,
    maxConcurrentPositions: Number.isFinite(maxPosRaw)
      ? Math.min(5, Math.max(1, Math.round(maxPosRaw)))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.maxConcurrentPositions,
    maxPositionsMode: raw?.maxPositionsMode === 'auto' ? 'auto' : 'manual',
    entryCooldownMinutes: Number.isFinite(cooldownRaw)
      ? Math.min(1440, Math.max(1, Math.round(cooldownRaw)))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.entryCooldownMinutes,
    reserveVaultPct: Number.isFinite(vaultRaw)
      ? Math.min(80, Math.max(30, Math.round(vaultRaw)))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.reserveVaultPct,
    minGemScoreForAutoEntry: Number.isFinite(minScoreRaw)
      ? Math.min(95, Math.max(60, Math.round(minScoreRaw)))
      : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.minGemScoreForAutoEntry,
    activePairs: sanitizeCustomPairList(raw?.activePairs, 'spot'),
    rallyHunterEnabled: raw?.rallyHunterEnabled !== false,
    rallyHunter24x7: raw?.rallyHunter24x7 !== false,
    antiCrowdingEnabled: raw?.antiCrowdingEnabled !== false,
    paperDipScoutEnabled: raw?.paperDipScoutEnabled !== false,
  };
}

export function resolveSpotAutoEffectiveMaxPositions(
  config: BinanceAutoEngineConfig,
  totalEquityUsdt: number,
  freeUsdt: number
): {
  mode: MaxPositionsMode;
  effectiveMaxPositions: number;
  optimum: OptimumSlotsResult;
} {
  const mode: MaxPositionsMode = config.maxPositionsMode === 'auto' ? 'auto' : 'manual';
  const optimum = computeOptimumSpotMaxPositions({
    totalEquityUsdt,
    freeUsdt,
    orderUsdt: config.orderUsdt,
    reserveVaultPct: config.reserveVaultPct,
    safeReentryEnabled: config.safeReentryEnabled,
    disableStopLossHoldMode: config.disableStopLossHoldMode,
    isPaper: false,
  });
  const effectiveMaxPositions = resolveEffectiveMaxPositions({
    mode,
    manualMax: config.maxConcurrentPositions,
    optimumResult: optimum,
  });
  return { mode, effectiveMaxPositions, optimum };
}

/**
 * Evaluates live BTC/USDT market regime to protect Spot trades from buying into a BTC dump.
 * - CRASH_BLOCK: blocks new BUY entries when BTC drops sharply (24h <= -3.5%, 1h <= -1.5%, or combined breakdown).
 * - CAUTION: permits entries only on higher-conviction Gems (+5 score boost) during mild BTC pullbacks.
 * - HEALTHY: normal Auto-Entry permitted.
 */
export function evaluateBtcMarketShield(input: {
  btcPrice: number;
  btcChange24hPct: number;
  btcChange1hPct?: number;
  nowIso?: string;
}): BtcMarketShieldStatus {
  const btcPrice = Math.max(0, Number(input.btcPrice) || 0);
  const change24h = Number.isFinite(Number(input.btcChange24hPct))
    ? Number(Number(input.btcChange24hPct).toFixed(2))
    : 0;
  const change1h = Number.isFinite(Number(input.btcChange1hPct))
    ? Number(Number(input.btcChange1hPct).toFixed(2))
    : 0;
  const checkedAtIso = input.nowIso || new Date().toISOString();

  if (change24h <= -3.5 || change1h <= -1.5 || (change24h <= -2.0 && change1h <= -0.8)) {
    return {
      regime: 'CRASH_BLOCK',
      entriesAllowed: false,
      minScoreBoost: 15,
      btcPrice,
      btcChange24hPct: change24h,
      btcChange1hPct: change1h,
      headline: `BTC Crash Shield ACTIVE (24h ${change24h >= 0 ? '+' : ''}${change24h}% · 1h ${change1h >= 0 ? '+' : ''}${change1h}%)`,
      detail:
        'New Auto-BUY entries are paused while BTC is dumping to protect capital from cascade altcoin Stop-Losses. Existing Binance OCO protections stay active 24/7.',
      checkedAtIso,
    };
  }

  if (change24h <= -1.5 || change1h <= -0.75) {
    return {
      regime: 'CAUTION',
      entriesAllowed: true,
      minScoreBoost: 5,
      btcPrice,
      btcChange24hPct: change24h,
      btcChange1hPct: change1h,
      headline: `BTC Caution Mode (24h ${change24h >= 0 ? '+' : ''}${change24h}% · 1h ${change1h >= 0 ? '+' : ''}${change1h}%)`,
      detail:
        'Mild BTC weakness detected — Auto-Entry tightened by +5 Gem Score points so only top-conviction setups qualify.',
      checkedAtIso,
    };
  }

  return {
    regime: 'HEALTHY',
    entriesAllowed: true,
    minScoreBoost: 0,
    btcPrice,
    btcChange24hPct: change24h,
    btcChange1hPct: change1h,
    headline: `BTC Trend Healthy (24h ${change24h >= 0 ? '+' : ''}${change24h}% · 1h ${change1h >= 0 ? '+' : ''}${change1h}%)`,
    detail: 'BTC market structure is stable/constructive — Auto-Entry & OCO engine cleared to operate normally.',
    checkedAtIso,
  };
}

/**
 * Evaluates whether an open Blue-Chip Spot position qualifies for a strictly bounded,
 * equal-size Safe Re-Entry (max 1 per trade, NEVER escalating Martingale, ONLY after reversal confirmation).
 */
export function evaluateSafeReentryOpportunity(input: {
  config: BinanceAutoEngineConfig;
  trade: LiveSpotTradeRecord;
  livePrice: number;
  coinChange1hPct: number;
  btcShield: BtcMarketShieldStatus | null;
  freeUsdt: number;
  totalEquityUsdt: number;
}): SafeReentryEvaluation {
  const { config, trade, livePrice, coinChange1hPct, btcShield } = input;
  const reentryUsdt = Math.max(10, Number(trade.orderUsdt) || config.orderUsdt);
  const isNoSlHold = config.disableStopLossHoldMode === true;
  const maxAllowedDca = isNoSlHold ? Math.min(5, Math.max(1, config.dcaMaxReentries || 2)) : 1;
  const currentDcaCount = trade.reentryCount || 0;

  if (!config.safeReentryEnabled) {
    return { shouldReenter: false, reentryUsdt, reason: 'Smart Dip DCA / Safe Re-Entry is OFF (Single-Entry discipline active).' };
  }
  if (trade.executionMode !== 'binance_live_spot' || trade.status !== 'OPEN') {
    return { shouldReenter: false, reentryUsdt, reason: 'Position is not eligible for Safe Re-Entry.' };
  }
  if (currentDcaCount >= maxAllowedDca) {
    return {
      shouldReenter: false,
      reentryUsdt,
      reason: `Max ${maxAllowedDca} equal-size DCA buy${maxAllowedDca > 1 ? 's' : ''} already used on ${trade.pair} — Martingale stacking strictly blocked.`,
    };
  }
  const enforceBlueChip = !isNoSlHold || config.blueChipOnlyNoSl !== false;
  if (enforceBlueChip && !BLUE_CHIP_SAFE_DCA_SYMBOLS.has(trade.symbol.toUpperCase())) {
    return {
      shouldReenter: false,
      reentryUsdt,
      reason: `${trade.symbol} is outside the Blue-Chip Safe DCA list (BTC, ETH, BNB, SOL only).`,
    };
  }
  if (config.btcTrendShieldEnabled && btcShield && !btcShield.entriesAllowed) {
    return {
      shouldReenter: false,
      reentryUsdt,
      reason: `BTC Crash Shield active (${btcShield.headline}) — Dip DCA paused during active BTC dump.`,
    };
  }
  if (!Number.isFinite(livePrice) || livePrice <= 0 || trade.entryPrice <= 0) {
    return { shouldReenter: false, reentryUsdt, reason: 'Invalid live price for Smart Dip DCA check.' };
  }

  const drawdownPct = ((livePrice - trade.entryPrice) / trade.entryPrice) * 100;

  if (isNoSlHold) {
    const dipTriggerPct = Math.min(
      20,
      Math.max(
        2,
        Number(trade.calibratedDcaDipStepPct) || Number(config.dcaDipStepPct) || 4.5
      )
    );
    if (drawdownPct > -dipTriggerPct) {
      return {
        shouldReenter: false,
        reentryUsdt,
        reason: `${trade.pair} is ${drawdownPct.toFixed(2)}% from Avg Entry (waiting for -${dipTriggerPct.toFixed(1)}% dip step for DCA #${currentDcaCount + 1}/${maxAllowedDca}).`,
      };
    }
    // Require mild stabilization/bounce (+0.25% 1h) so we lower Avg Entry after momentum slows
    if (!Number.isFinite(coinChange1hPct) || coinChange1hPct < 0.25) {
      return {
        shouldReenter: false,
        reentryUsdt,
        reason: `Waiting for green bounce confirmation on ${trade.pair} (1h ${coinChange1hPct.toFixed(2)}% < +0.25%) before DCA #${currentDcaCount + 1}.`,
      };
    }
  } else {
    // Standard OCO mode: Dip band between -2.0% and -4.5% below initial entry, strictly above Hard SL
    if (drawdownPct > -2.0) {
      return {
        shouldReenter: false,
        reentryUsdt,
        reason: `${trade.pair} is only ${drawdownPct.toFixed(2)}% from entry (needs -2.0% to -4.5% support dip).`,
      };
    }
    if (drawdownPct < -4.5 || livePrice <= trade.stopLossPrice * 1.004) {
      return {
        shouldReenter: false,
        reentryUsdt,
        reason: `${trade.pair} is too close to or below Hard SL — letting exchange OCO protect capital instead of catching a falling knife.`,
      };
    }
    if (!Number.isFinite(coinChange1hPct) || coinChange1hPct < 0.35) {
      return {
        shouldReenter: false,
        reentryUsdt,
        reason: `Waiting for green reversal bounce on ${trade.pair} (1h ${coinChange1hPct.toFixed(2)}% < +0.35% confirmation).`,
      };
    }
  }

  // Vault safety check for equal-size re-entry
  const vaultFloor = (Math.max(0, input.totalEquityUsdt) * config.reserveVaultPct) / 100;
  if (input.freeUsdt < reentryUsdt || input.freeUsdt - reentryUsdt < vaultFloor) {
    return {
      shouldReenter: false,
      reentryUsdt,
      reason: `Cannot Dip DCA $${reentryUsdt.toFixed(2)} without breaching ${config.reserveVaultPct}% Safety Vault ($${vaultFloor.toFixed(2)}).`,
    };
  }

  return {
    shouldReenter: true,
    reentryUsdt,
    reason: isNoSlHold
      ? `Smart Dip DCA #${currentDcaCount + 1}/${maxAllowedDca} triggered on ${trade.pair} (${drawdownPct.toFixed(2)}% dip, 1h +${coinChange1hPct.toFixed(2)}%) — averaging down $${reentryUsdt.toFixed(2)} & lowering TP-Only target.`
      : `Confirmed Blue-Chip reversal bounce on ${trade.pair} (${drawdownPct.toFixed(2)}% dip, 1h +${coinChange1hPct.toFixed(2)}%) — executing equal-size $${reentryUsdt.toFixed(2)} Safe Re-Entry + updated OCO.`,
  };
}

/**
 * Computes decimal precision from a Binance filter step string like "0.00100000" -> 3 or "1.00000000" -> 0.
 */
export function decimalsFromStep(stepRaw: string): number {
  const stepNum = Number(stepRaw);
  if (!Number.isFinite(stepNum) || stepNum <= 0 || stepNum >= 1) return 0;
  const normalized = stepNum.toFixed(10).replace(/0+$/, '');
  const dot = normalized.indexOf('.');
  return dot === -1 ? 0 : normalized.length - dot - 1;
}

/**
 * Floors a quantity down to the exact Binance LOT_SIZE stepSize so orders never fail with insufficient balance.
 */
export function formatToStepSize(value: number, stepSize: string): string {
  const step = Number(stepSize);
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(step) || step <= 0) {
    return '0';
  }
  const decimals = decimalsFromStep(stepSize);
  const scale = Math.pow(10, decimals);
  const stepInt = Math.max(1, Math.round(step * scale));
  const valInt = Math.floor(value * scale + 1e-9);
  const snappedInt = Math.floor(valInt / stepInt) * stepInt;
  return (snappedInt / scale).toFixed(decimals);
}

/**
 * Rounds a price to Binance PRICE_FILTER tickSize using floor, ceil, or nearest rounding.
 */
export function formatToTickSize(
  value: number,
  tickSize: string,
  mode: 'floor' | 'ceil' | 'round' = 'round'
): string {
  const tick = Number(tickSize);
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(tick) || tick <= 0) {
    return '0';
  }
  const decimals = decimalsFromStep(tickSize);
  const scale = Math.pow(10, decimals);
  const tickInt = Math.max(1, Math.round(tick * scale));
  const scaled = value * scale;
  const ticksCount =
    mode === 'floor'
      ? Math.floor(scaled / tickInt + 1e-9)
      : mode === 'ceil'
        ? Math.ceil(scaled / tickInt - 1e-9)
        : Math.round(scaled / tickInt);
  return ((Math.max(1, ticksCount) * tickInt) / scale).toFixed(decimals);
}

/**
 * Builds a strictly exchange-compliant Binance Spot OCO SELL order plan
 * (`aboveType: LIMIT_MAKER` Take-Profit + `belowType: STOP_LOSS_LIMIT` Stop-Loss).
 */
export function buildBinanceOcoOrderPlan(input: {
  availableQty: number;
  currentPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  filters: BinanceSymbolFilters;
}): BinanceOcoPlanResult {
  const { availableQty, currentPrice, stopLossPrice, takeProfitPrice, filters } = input;
  const empty: BinanceOcoPlanResult = {
    valid: false,
    quantityNum: 0,
    quantityStr: '0',
    abovePriceNum: 0,
    abovePriceStr: '0',
    belowStopPriceNum: 0,
    belowStopPriceStr: '0',
    belowPriceNum: 0,
    belowPriceStr: '0',
    estimatedNotionalUsdt: 0,
  };

  if (!Number.isFinite(currentPrice) || currentPrice <= 0) {
    return { ...empty, reason: 'Invalid live market price for OCO calculation.' };
  }

  const qtyStr = formatToStepSize(availableQty, filters.stepSize);
  const qtyNum = Number(qtyStr);
  if (qtyNum < filters.minQty || qtyNum <= 0) {
    return {
      ...empty,
      reason: `Available quantity (${availableQty}) is below Binance minQty (${filters.minQty}).`,
    };
  }

  // Ensure TP is strictly above live market price and SL is strictly below live market price
  const safeTpRaw = Math.max(takeProfitPrice, currentPrice * 1.008);
  const safeSlRaw = Math.min(stopLossPrice, currentPrice * 0.994);
  if (safeSlRaw <= 0) {
    return { ...empty, reason: 'Calculated Stop-Loss price is non-positive.' };
  }

  const abovePriceStr = formatToTickSize(safeTpRaw, filters.tickSize, 'ceil');
  const belowStopPriceStr = formatToTickSize(safeSlRaw, filters.tickSize, 'floor');
  // Limit fill price sits 0.35% below stop trigger so STOP_LOSS_LIMIT fills reliably during fast drops
  const rawLimitBelow = Number(belowStopPriceStr) * 0.9965;
  let belowPriceStr = formatToTickSize(rawLimitBelow, filters.tickSize, 'floor');
  if (Number(belowPriceStr) >= Number(belowStopPriceStr)) {
    const oneTick = Number(filters.tickSize) || 0.01;
    belowPriceStr = formatToTickSize(
      Math.max(oneTick, Number(belowStopPriceStr) - oneTick),
      filters.tickSize,
      'floor'
    );
  }

  const abovePriceNum = Number(abovePriceStr);
  const belowStopPriceNum = Number(belowStopPriceStr);
  const belowPriceNum = Number(belowPriceStr);

  if (!(abovePriceNum > currentPrice && currentPrice > belowStopPriceNum && belowStopPriceNum > belowPriceNum)) {
    return {
      ...empty,
      reason: `Price bracket invalid relative to live price $${currentPrice.toFixed(4)} (TP ${abovePriceStr}, SL ${belowStopPriceStr}).`,
    };
  }

  const minNotionalAtSl = qtyNum * belowPriceNum;
  const requiredMinNotional = Math.max(5, Number(filters.minNotional) || 5);
  if (minNotionalAtSl < requiredMinNotional) {
    return {
      ...empty,
      quantityNum: qtyNum,
      quantityStr: qtyStr,
      abovePriceNum,
      abovePriceStr,
      belowStopPriceNum,
      belowStopPriceStr,
      belowPriceNum,
      belowPriceStr,
      estimatedNotionalUsdt: Number((qtyNum * currentPrice).toFixed(2)),
      reason: `Order value at SL ($${minNotionalAtSl.toFixed(2)}) is below Binance minNotional ($${requiredMinNotional.toFixed(2)}).`,
    };
  }

  return {
    valid: true,
    quantityNum: qtyNum,
    quantityStr: qtyStr,
    abovePriceNum,
    abovePriceStr,
    belowStopPriceNum,
    belowStopPriceStr,
    belowPriceNum,
    belowPriceStr,
    estimatedNotionalUsdt: Number((qtyNum * currentPrice).toFixed(2)),
  };
}

/**
 * Builds a strictly exchange-compliant Binance Spot TP-Only LIMIT SELL order plan
 * (Zero-Loss Hold Mode: NO Stop-Loss leg — rests strictly above Average Entry + targetProfitPct).
 */
export function buildBinanceTpOnlyLimitOrderPlan(input: {
  availableQty: number;
  entryPrice: number;
  currentPrice: number;
  targetProfitPct: number;
  filters: BinanceSymbolFilters;
}): BinanceTpOnlyPlanResult {
  const { availableQty, entryPrice, currentPrice, targetProfitPct, filters } = input;
  const empty: BinanceTpOnlyPlanResult = {
    valid: false,
    quantityNum: 0,
    quantityStr: '0',
    limitPriceNum: 0,
    limitPriceStr: '0',
    estimatedNotionalUsdt: 0,
  };

  if (!Number.isFinite(currentPrice) || currentPrice <= 0 || !Number.isFinite(entryPrice) || entryPrice <= 0) {
    return { ...empty, reason: 'Invalid price inputs for TP-Only LIMIT SELL calculation.' };
  }

  const qtyStr = formatToStepSize(availableQty, filters.stepSize);
  const qtyNum = Number(qtyStr);
  if (qtyNum < filters.minQty || qtyNum <= 0) {
    return {
      ...empty,
      reason: `Available quantity (${availableQty}) is below Binance minQty (${filters.minQty}).`,
    };
  }

  const clampedPct = Math.min(25, Math.max(0.6, Number(targetProfitPct) || 2.5));
  // Strictly guarantee profitable limit price above BOTH avg entry + target% AND live market price
  const rawTp = Math.max(entryPrice * (1 + clampedPct / 100), currentPrice * 1.004);
  const limitPriceStr = formatToTickSize(rawTp, filters.tickSize, 'ceil');
  const limitPriceNum = Number(limitPriceStr);

  if (!(limitPriceNum > entryPrice && limitPriceNum > currentPrice)) {
    return {
      ...empty,
      reason: `Calculated TP-Only price ($${limitPriceStr}) is not strictly above entry ($${entryPrice.toFixed(4)}) and live price ($${currentPrice.toFixed(4)}).`,
    };
  }

  const notional = qtyNum * limitPriceNum;
  const requiredMinNotional = Math.max(5, Number(filters.minNotional) || 5);
  if (notional < requiredMinNotional) {
    return {
      ...empty,
      quantityNum: qtyNum,
      quantityStr: qtyStr,
      limitPriceNum,
      limitPriceStr,
      estimatedNotionalUsdt: Number(notional.toFixed(2)),
      reason: `TP-Only LIMIT value ($${notional.toFixed(2)}) is below Binance minNotional ($${requiredMinNotional.toFixed(2)}).`,
    };
  }

  return {
    valid: true,
    quantityNum: qtyNum,
    quantityStr: qtyStr,
    limitPriceNum,
    limitPriceStr,
    estimatedNotionalUsdt: Number(notional.toFixed(2)),
  };
}

/**
 * Checks whether a Spot position is large enough to split into TP1 (40%) / TP2 (35%) / TP3 (25%)
 * on Binance without breaching Binance's per-order MIN_NOTIONAL (~$5–$6).
 */
export function canSplitPartialTakeProfits(
  remainingQty: number,
  livePrice: number,
  filters: BinanceSymbolFilters
): boolean {
  const minChunkNotional = Math.max(5.5, (filters.minNotional || 5) * 1.15);
  // Smallest slice is TP3 (25% runner), so 25% of total must comfortably exceed minNotional
  const smallestSliceQty = Number(formatToStepSize(remainingQty * 0.25, filters.stepSize));
  return smallestSliceQty >= filters.minQty && smallestSliceQty * livePrice >= minChunkNotional;
}

/**
 * Evaluates what automated protection / TP / Trailing action should run next on an open live Spot position.
 */
export function evaluateManagedPositionAction(input: {
  trade: LiveSpotTradeRecord;
  livePrice: number;
  filters: BinanceSymbolFilters;
  autoAttachOco: boolean;
  autoTrailingManager: boolean;
  disableStopLossHoldMode?: boolean;
  tpOnlyTargetPct?: number;
  zeroLossTrailingTpEnabled?: boolean;
  zeroLossTrailingCallbackPct?: number;
}): ManagedPositionAction {
  const { trade, livePrice, filters, autoAttachOco, autoTrailingManager } = input;
  const disableStopLossHoldMode = input.disableStopLossHoldMode === true;
  const tpOnlyTargetPct = Math.min(
    25,
    Math.max(0.6, Number(input.tpOnlyTargetPct) || Number(trade.calibratedTpPct) || 2.5)
  );
  const zeroLossTrailingTpEnabled = input.zeroLossTrailingTpEnabled === true;
  const zeroLossTrailingCallbackPct = Math.min(
    3.0,
    Math.max(0.4, Number(input.zeroLossTrailingCallbackPct) || 0.8)
  );
  const entry = Math.max(0.000001, trade.entryPrice);
  const highestSeenPrice = Math.max(trade.highestSeenPrice || entry, livePrice, entry);

  if (
    trade.executionMode !== 'binance_live_spot' ||
    trade.status === 'CLOSED_PROFIT' ||
    trade.status === 'CLOSED_SL' ||
    trade.status === 'TEST_VALIDATED' ||
    trade.status === 'PAPER_CHECKED'
  ) {
    return { action: 'HOLD', highestSeenPrice, reason: 'Position is not an open live Spot trade.' };
  }

  if (!Number.isFinite(livePrice) || livePrice <= 0) {
    return { action: 'HOLD', highestSeenPrice, reason: 'Awaiting fresh Binance Spot price.' };
  }

  // Spot 1x Zero-Loss Hold Mode (Disable SL · TP-Only or Profit-Only Trailing TP): NEVER attach a below-entry Stop-Loss!
  if (disableStopLossHoldMode) {
    if (zeroLossTrailingTpEnabled) {
      const trailDecision = evaluateZeroLossProfitTrailing({
        entryPrice: entry,
        livePrice,
        highestSeenPrice,
        activationTpPct: tpOnlyTargetPct,
        callbackPct: zeroLossTrailingCallbackPct,
        trailingArmed: Boolean(trade.zeroLossTrailingArmed),
      });

      if (trailDecision.action === 'ARM_PROFIT_TRAIL') {
        return {
          action: 'ARM_ZERO_LOSS_PROFIT_TRAIL',
          highestSeenPrice: trailDecision.nextHighestPrice,
          profitFloorPrice: trailDecision.profitFloorPrice,
          reason: trailDecision.reason,
        };
      }

      if (trailDecision.action === 'EXIT_PROFIT_TRAIL') {
        return {
          action: 'EXIT_ZERO_LOSS_PROFIT_TRAIL',
          highestSeenPrice: trailDecision.nextHighestPrice,
          profitFloorPrice: trailDecision.profitFloorPrice,
          reason: trailDecision.reason,
        };
      }

      if (trailDecision.action === 'HOLD_TRAILING') {
        return {
          action: 'HOLD',
          highestSeenPrice: trailDecision.nextHighestPrice,
          reason: trailDecision.reason,
        };
      }
    }

    // When Profit-Only Trailing TP is ON, park the resting Binance TP-Only limit at a high moonshot ceiling
    // so sudden pump wicks still auto-book while normal rallies cross +tpOnlyTargetPct and arm trailing!
    const restingLimitPct = zeroLossTrailingTpEnabled
      ? Math.min(25, Math.max(tpOnlyTargetPct * 2.5, 10))
      : tpOnlyTargetPct;
    const desiredTp = Math.max(entry * (1 + restingLimitPct / 100), livePrice * 1.004);
    const hasBelowEntrySl =
      typeof trade.activeOcoStopPrice === 'number' &&
      trade.activeOcoStopPrice > 0 &&
      trade.activeOcoStopPrice < entry;
    const tpMissingOrStale =
      !trade.ocoOrderListId ||
      trade.ocoStatus !== 'PROTECTED' ||
      hasBelowEntrySl ||
      !trade.activeOcoTpPrice ||
      Math.abs(trade.activeOcoTpPrice - desiredTp) / desiredTp > 0.015;

    if (autoAttachOco && tpMissingOrStale) {
      return {
        action: 'PLACE_TP_ONLY_LIMIT',
        highestSeenPrice,
        targetTp: desiredTp,
        reason: hasBelowEntrySl
          ? `Zero-Loss Hold Mode active — removing below-entry SL and placing TP-Only LIMIT SELL at $${desiredTp.toFixed(4)} (+${restingLimitPct.toFixed(1)}% above Avg Entry).`
          : zeroLossTrailingTpEnabled
            ? `Zero-Loss Profit-Only Trailing TP ready (arms at +${tpOnlyTargetPct.toFixed(1)}%) — parking spike-catcher TP ceiling at $${desiredTp.toFixed(4)} (+${restingLimitPct.toFixed(1)}%).`
            : `Zero-Loss Hold Mode active — placing TP-Only LIMIT SELL at $${desiredTp.toFixed(4)} (+${tpOnlyTargetPct.toFixed(1)}% above Avg Entry, SL disabled).`,
      };
    }

    return {
      action: 'HOLD',
      highestSeenPrice,
      reason: zeroLossTrailingTpEnabled
        ? `Zero-Loss Hold Mode active — watching for +${tpOnlyTargetPct.toFixed(1)}% to arm Profit-Only Trailing TP (no auto-loss SL).`
        : `Zero-Loss Hold Mode active — holding patiently for TP-Only LIMIT SELL at $${(trade.activeOcoTpPrice || desiredTp).toFixed(4)} (no auto-loss SL).`,
    };
  }

  const remainingQty = trade.remainingQty && trade.remainingQty > 0 ? trade.remainingQty : trade.executedQty;
  const supportsPartialTp = canSplitPartialTakeProfits(remainingQty, livePrice, filters);
  const breakevenTrigger = entry + (trade.tp1Price - entry) * 0.55;
  const currentOcoSl = trade.activeOcoStopPrice || 0;

  // 1. Ensure real Binance exchange-level OCO (SL + TP) is attached immediately
  if (autoAttachOco && (!trade.ocoOrderListId || trade.ocoStatus !== 'PROTECTED')) {
    const initialTargetTp = supportsPartialTp ? trade.tp3Price : trade.tp2Price;
    const initialTargetSl = trade.breakevenLocked
      ? Math.max(trade.stopLossPrice, trade.breakevenLockPrice)
      : trade.stopLossPrice;
    return {
      action: 'PLACE_INITIAL_OCO',
      highestSeenPrice,
      targetSl: initialTargetSl,
      targetTp: initialTargetTp,
      reason: `Attaching exchange-level Binance OCO (SL $${initialTargetSl.toFixed(2)} / TP $${initialTargetTp.toFixed(2)}) for 24/7 protection.`,
    };
  }

  if (!autoTrailingManager) {
    return {
      action: 'HOLD',
      highestSeenPrice,
      reason: 'Protected by Binance OCO (Auto-Trailing Manager paused by user).',
    };
  }

  // 2. Partial TP1 (40%) when position size passes Binance MIN_NOTIONAL split check
  if (supportsPartialTp && !trade.tp1Filled && livePrice >= trade.tp1Price) {
    return {
      action: 'TAKE_PARTIAL_TP1',
      highestSeenPrice,
      sellFraction: 0.4,
      nextSl: Math.max(trade.stopLossPrice, trade.breakevenLockPrice),
      nextTp: trade.tp3Price,
      reason: `TP1 ($${trade.tp1Price.toFixed(2)}) reached — booking 40% profit and lifting remaining SL to Break-Even.`,
    };
  }

  // 3. Partial TP2 (35% of original = ~58.3% of remaining 60%)
  if (supportsPartialTp && trade.tp1Filled && !trade.tp2Filled && livePrice >= trade.tp2Price) {
    const tightTrailPct = Math.max(0.8, Number((trade.trailingCallbackPct * 0.6).toFixed(2)));
    const nextSl = Math.max(
      trade.breakevenLockPrice,
      highestSeenPrice * (1 - tightTrailPct / 100)
    );
    return {
      action: 'TAKE_PARTIAL_TP2',
      highestSeenPrice,
      sellFraction: 0.5833,
      nextSl,
      nextTp: trade.tp3Price,
      reason: `TP2 ($${trade.tp2Price.toFixed(2)}) reached — booking 35% profit and tightening Trailing TP to ${tightTrailPct}% for TP3 runner.`,
    };
  }

  // 4. Dynamic Trailing TP once TP1 has been reached (works on BOTH $10 single-OCO & $30+ split positions!)
  const tp1Reached = highestSeenPrice >= trade.tp1Price || Boolean(trade.tp1Filled);
  const tp2Reached = highestSeenPrice >= trade.tp2Price || Boolean(trade.tp2Filled);
  if (tp1Reached) {
    const effectiveTrailPct = tp2Reached
      ? Math.max(0.8, Number((trade.trailingCallbackPct * 0.6).toFixed(2)))
      : trade.trailingCallbackPct;
    const trailingStopPrice = Math.max(
      trade.breakevenLockPrice,
      highestSeenPrice * (1 - effectiveTrailPct / 100)
    );

    // 4a. Trailing stop crossed -> exit immediately at market to lock trailing gain
    if (livePrice <= trailingStopPrice) {
      return {
        action: 'EXECUTE_TRAILING_EXIT',
        highestSeenPrice,
        triggerPrice: trailingStopPrice,
        reason: `Trailing TP (${effectiveTrailPct}% from peak $${highestSeenPrice.toFixed(2)}) triggered at $${livePrice.toFixed(2)} — locking profit now.`,
      };
    }

    // 4b. Ratchet real Binance OCO stop upward whenever trailing floor rises ≥ 0.6% above current OCO SL
    if (
      autoAttachOco &&
      trailingStopPrice < livePrice * 0.995 &&
      trailingStopPrice >= Math.max(trade.stopLossPrice, currentOcoSl) * 1.006
    ) {
      return {
        action: 'RATCHET_OCO_TRAILING',
        highestSeenPrice,
        targetSl: trailingStopPrice,
        targetTp: trade.tp3Price,
        trailingCallbackPct: effectiveTrailPct,
        reason: `Peak reached $${highestSeenPrice.toFixed(2)} — ratcheting Binance OCO SL up to $${trailingStopPrice.toFixed(2)} (${effectiveTrailPct}% Trailing TP).`,
      };
    }

    return {
      action: 'HOLD',
      highestSeenPrice,
      reason: `Trailing TP active (${effectiveTrailPct}% trail · floor $${trailingStopPrice.toFixed(2)} · peak $${highestSeenPrice.toFixed(2)}).`,
    };
  }

  // 5. Break-Even SL Lock at 55% progress to TP1
  if (
    !trade.breakevenLocked &&
    highestSeenPrice >= breakevenTrigger &&
    livePrice > trade.breakevenLockPrice * 1.003
  ) {
    return {
      action: 'UPDATE_OCO_BREAKEVEN',
      highestSeenPrice,
      targetSl: trade.breakevenLockPrice,
      targetTp: supportsPartialTp ? trade.tp3Price : trade.tp2Price,
      reason: `Price passed 55% toward TP1 — moving real Binance OCO SL up to Break-Even ($${trade.breakevenLockPrice.toFixed(2)}).`,
    };
  }

  return {
    action: 'HOLD',
    highestSeenPrice,
    reason: `Protected by Binance OCO (SL $${(currentOcoSl || trade.stopLossPrice).toFixed(2)} · watching for Break-Even at $${breakevenTrigger.toFixed(2)}).`,
  };
}

/**
 * Determines whether the bot is legally & safely allowed to place an automatic 1x Spot BUY right now.
 */
export function evaluateAutoEntryEligibility(input: {
  config: BinanceAutoEngineConfig;
  botActive: boolean;
  liveSpotArmed: boolean;
  openLiveTrades: LiveSpotTradeRecord[];
  candidate: AutoEntryCandidate | null;
  btcShield?: BtcMarketShieldStatus | null;
  learningEval?: LearningEntryEvaluation | null;
  correlationCheck?: CorrelationGuardDecision | null;
  mtfGate?: MtfVolumeSpreadResult | null;
  fearGreedSizing?: FearGreedSizingDecision | null;
  freeUsdt: number;
  totalEquityUsdt: number;
  lastAutoEntryAtIso: string | null;
  nowMs?: number;
  extraAllowedPairs?: Set<string>;
}): AutoEntryEvaluation {
  const nowMs = input.nowMs ?? Date.now();
  const {
    config,
    botActive,
    liveSpotArmed,
    openLiveTrades,
    candidate,
    btcShield,
    learningEval,
    correlationCheck,
    mtfGate,
    fearGreedSizing,
  } = input;

  if (!config.autoEntryEnabled) {
    return { shouldEnter: false, reason: 'Auto-Entry is OFF (Manual execution mode active).' };
  }
  if (!botActive) {
    return {
      shouldEnter: false,
      reason: 'Bot is currently STOPPED — press Start Bot to arm automatic entries.',
    };
  }
  if (!liveSpotArmed) {
    return {
      shouldEnter: false,
      reason: 'Live Binance Spot connection / permissions not yet armed.',
    };
  }
  if (config.btcTrendShieldEnabled && btcShield && !btcShield.entriesAllowed) {
    return {
      shouldEnter: false,
      reason: `${btcShield.headline} — Auto-Entry paused until BTC stabilizes.`,
    };
  }
  const resolvedCap = resolveSpotAutoEffectiveMaxPositions(
    config,
    input.totalEquityUsdt,
    input.freeUsdt
  );
  if (openLiveTrades.length >= resolvedCap.effectiveMaxPositions) {
    return {
      shouldEnter: false,
      reason: `Max concurrent live positions reached (${openLiveTrades.length}/${resolvedCap.effectiveMaxPositions}${config.maxPositionsMode === 'auto' ? ' · Auto Optimum' : ''}). Monitoring active trades first.`,
    };
  }
  if (!candidate) {
    return { shouldEnter: false, reason: 'No Spot Gem candidate available right now.' };
  }

  const normalizedPair = normalizeBinanceSpotPair(candidate.symbol);
  const configuredActiveSet = new Set(sanitizeCustomPairList(config.activePairs, 'spot'));
  const pairAllowed =
    BINANCE_ALLOWED_SPOT_PAIRS.has(normalizedPair) ||
    configuredActiveSet.has(normalizedPair) ||
    Boolean(normalizedPair && input.extraAllowedPairs?.has(normalizedPair));
  if (!pairAllowed) {
    return { shouldEnter: false, reason: `${normalizedPair} is outside the approved Spot allowlist.` };
  }
  if (
    config.disableStopLossHoldMode &&
    config.blueChipOnlyNoSl !== false &&
    !BLUE_CHIP_SAFE_DCA_SYMBOLS.has(candidate.symbol.toUpperCase())
  ) {
    return {
      shouldEnter: false,
      reason: `Zero-Loss Hold Mode has Blue-Chip Only guard ON — ${candidate.pair} skipped (BTC, ETH, BNB, SOL only).`,
    };
  }
  if (!candidate.spotBuyEligible) {
    return {
      shouldEnter: false,
      reason: `${candidate.pair} is not eligible for 1x Spot BUY (defensive filter active).`,
    };
  }

  // Portfolio Correlation Guard (5A)
  if (config.correlationGuardEnabled !== false && correlationCheck && !correlationCheck.allowed) {
    return {
      shouldEnter: false,
      reason: correlationCheck.reason,
    };
  }

  // Multi-Timeframe (15m/1h/4h) + Volume Surge + Order-Book Spread Gate (3)
  if (config.mtfVolumeSpreadGateEnabled !== false && mtfGate && !mtfGate.approved) {
    return {
      shouldEnter: false,
      reason: mtfGate.reason,
    };
  }

  // Self-Learning Mistake-Memory Guard
  if (config.adaptiveLearningEnabled !== false && learningEval && !learningEval.allowed) {
    return {
      shouldEnter: false,
      reason:
        learningEval.blockReason ||
        `Self-Learning Mistake Guard paused entry on ${candidate.pair} after recent losses.`,
    };
  }

  const learningBoost =
    config.adaptiveLearningEnabled !== false && learningEval ? learningEval.minScoreBoost : 0;
  const btcBoost = config.btcTrendShieldEnabled && btcShield ? btcShield.minScoreBoost : 0;
  const fgBoost =
    config.fearGreedSizingEnabled !== false && fearGreedSizing ? fearGreedSizing.minScoreBoost : 0;
  const mtfScoreDelta =
    config.mtfVolumeSpreadGateEnabled !== false && mtfGate ? mtfGate.scoreDelta : 0;
  const effectiveCandidateScore = Math.min(100, Math.max(0, candidate.gemScore + mtfScoreDelta));
  const effectiveMinScore = Math.min(
    96,
    Math.max(60, config.minGemScoreForAutoEntry + btcBoost + learningBoost + fgBoost)
  );
  if (effectiveCandidateScore < effectiveMinScore) {
    const boostParts: string[] = [];
    if (btcBoost > 0) boostParts.push(`BTC Caution +${btcBoost}`);
    if (learningBoost > 0) boostParts.push(`AI Brain Guard +${learningBoost}`);
    if (learningBoost < 0) boostParts.push(`Proven Winner ${learningBoost}`);
    if (fgBoost !== 0) boostParts.push(`F&G ${fgBoost > 0 ? `+${fgBoost}` : fgBoost}`);
    return {
      shouldEnter: false,
      reason: `Top Gem ${candidate.pair} score (${effectiveCandidateScore}/100) is below active threshold (${effectiveMinScore}/100${boostParts.length ? ` · ${boostParts.join(', ')}` : ''}).`,
    };
  }

  const alreadyHoldingSymbol = openLiveTrades.some(
    (t) => normalizeBinanceSpotPair(t.symbol) === normalizedPair
  );
  if (alreadyHoldingSymbol) {
    return {
      shouldEnter: false,
      reason: `Already managing an open live position in ${candidate.pair} — skipping duplicate entry.`,
    };
  }

  if (input.lastAutoEntryAtIso) {
    const lastMs = Date.parse(input.lastAutoEntryAtIso);
    const cooldownMs = config.entryCooldownMinutes * 60_000;
    if (Number.isFinite(lastMs) && nowMs - lastMs < cooldownMs) {
      const remainMin = Math.ceil((cooldownMs - (nowMs - lastMs)) / 60_000);
      return {
        shouldEnter: false,
        reason: `Auto-Entry cooldown active (${remainMin}m remaining) to prevent rapid over-trading.`,
      };
    }
  }

  const vaultFloor = (Math.max(0, input.totalEquityUsdt) * config.reserveVaultPct) / 100;
  const remainingAfterOrder = input.freeUsdt - config.orderUsdt;
  if (input.freeUsdt < config.orderUsdt || remainingAfterOrder < vaultFloor) {
    return {
      shouldEnter: false,
      reason: `Protected ${config.reserveVaultPct}% Safety Vault ($${vaultFloor.toFixed(2)}) — need more deployable USDT for a $${config.orderUsdt} entry.`,
    };
  }

  const exitModeLabel = config.disableStopLossHoldMode
    ? config.zeroLossTrailingTpEnabled !== false
      ? `Profit-Only Trailing TP (arms +${config.tpOnlyTargetPct}%, -${config.zeroLossTrailingCallbackPct}% trail)`
      : `TP-Only (+${config.tpOnlyTargetPct}% Zero-Loss Hold)`
    : 'Auto-OCO (SL+TP)';
  const sizeNote =
    config.adaptiveLearningEnabled !== false && learningEval && learningEval.sizeMultiplier !== 1
      ? ` · AI Smart Size ${learningEval.sizeMultiplier.toFixed(2)}x`
      : '';

  return {
    shouldEnter: true,
    reason: `Qualified Top Gem ${candidate.pair} (Score ${effectiveCandidateScore}/100) passed all safety, MTF & Self-Learning layers${sizeNote} — ready for $${config.orderUsdt} Auto-BUY + ${exitModeLabel}.`,
  };
}
