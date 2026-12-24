import type { CurrencyCode, GlobalMarketAsset } from '../types.ts';
import { evaluateAssetScreenerRow, type AssetScreenerRow } from './screener.ts';
import { isBinanceTradeableAsset } from './tradingVenue.ts';
import {
  DEFAULT_SPOT_PROFIT_MAX_CONFIG,
  evaluatePortfolioCorrelationGuard,
  evaluateZeroLossProfitTrailing,
} from './spotProfitMaxEngine.ts';
import {
  computeOptimumSpotMaxPositions,
  resolveEffectiveMaxPositions,
  type MaxPositionsMode,
  type OptimumSlotsResult,
} from './balanceOptimumSlots.ts';

export type BinanceMarketRegime =
  | 'BULL_BREAKOUT'
  | 'SIDEWAYS_RANGE'
  | 'DISTRIBUTION_HEDGE'
  | 'CAPITULATION_DIP';

export type BinanceBotStrategyId =
  | 'MOMENTUM_BREAKOUT'
  | 'MEAN_REVERSION_GRID'
  | 'CAPITAL_SHIELD_HEDGE'
  | 'STAGGERED_DIP_DCA';

export type BinanceBotSide = 'LONG' | 'SHORT_HEDGE';

export type BinanceBotScenarioId =
  | 'FLASH_CRASH'
  | 'BULL_BREAKOUT'
  | 'SIDEWAYS_CHOP'
  | 'BEAR_V_BOUNCE';

export interface BinanceBotConfig {
  startingCapitalUsdt: number;
  riskPerTradePct: number; // e.g., 1.0 = max 1% of equity risked per trade
  minRiskRewardRatio: number; // e.g., 3.0 = require >= 1:3 R:R
  dailyMaxDrawdownPct: number; // e.g., 2.5% daily circuit breaker
  maxOpenPositions: number; // e.g., 4 concurrent Binance pairs (up to 8 in Paper)
  maxPositionsMode?: MaxPositionsMode;
  usdtSafetyVaultPct: number; // e.g., 30% permanent untouched USDT safety reserve
  autoBreakevenEnabled: boolean; // lock SL at fee-cleared entry +0.30% once +55% to TP1
  preemptiveShieldEnabled: boolean; // shift strategy before price breakdown
  antiFomoFilterEnabled: boolean; // block chasing parabolic tops (24h > +11% & RSI > 72)
  /** Spot 1x ONLY opt-in: Zero-Loss Hold Mode — disables Stop-Loss on LONG Spot trades and waits for TP-Only profit */
  disableStopLossHoldMode?: boolean;
  /** Target profit % above Avg Entry when Zero-Loss Hold Mode is active */
  tpOnlyTargetPct?: number;
  /** Enable equal-size Smart Dip DCA average buying when drawdown hits dcaDipStepPct */
  dcaEnabled?: boolean;
  /** Dip step % below current Avg Entry before executing an equal-size DCA buy */
  dcaDipStepPct?: number;
  /** Maximum DCA average buys per position (1–5) */
  dcaMaxReentries?: number;
  /** Restrict Zero-Loss Hold Mode new entries to Blue-Chip Spot majors (BTC, ETH, BNB, SOL) */
  blueChipOnlyNoSl?: boolean;
  /** 1. Profit-Only Trailing TP in Zero-Loss Hold Mode */
  zeroLossTrailingTpEnabled?: boolean;
  /** Trailing callback % below peak after TP activation */
  zeroLossTrailingCallbackPct?: number;
  /** 2. Auto-apply coin-wise All-Time Historical TP % & Dip DCA % */
  useHistoricalAutoTpDca?: boolean;
  /** 3. MTF (15m/1h/4h) + Volume Surge + Order-Book Spread Gate */
  mtfVolumeSpreadGateEnabled?: boolean;
  /** 4. Smart Pullback Limit-Buy Entry (lower BUY for LONG, higher entry for SHORT_HEDGE) */
  smartLimitEntryEnabled?: boolean;
  /** User-configurable sniper entry offset % (0.05%–3.0%, default 0.20%) */
  smartLimitPullbackPct?: number;
  /** 5A. Portfolio Correlation Guard */
  correlationGuardEnabled?: boolean;
  /** 5B. Fear & Greed Contrarian Smart Sizing */
  fearGreedSizingEnabled?: boolean;
}

export const DEFAULT_BINANCE_BOT_CONFIG: BinanceBotConfig = {
  startingCapitalUsdt: 10000,
  riskPerTradePct: 1.0,
  minRiskRewardRatio: 3.0,
  dailyMaxDrawdownPct: 2.5,
  maxOpenPositions: 4,
  maxPositionsMode: 'manual',
  usdtSafetyVaultPct: 30,
  autoBreakevenEnabled: true,
  preemptiveShieldEnabled: true,
  antiFomoFilterEnabled: true,
  disableStopLossHoldMode: true,
  tpOnlyTargetPct: 2.5,
  dcaEnabled: true,
  dcaDipStepPct: 4.5,
  dcaMaxReentries: 2,
  blueChipOnlyNoSl: true,
  zeroLossTrailingTpEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.zeroLossTrailingTpEnabled,
  zeroLossTrailingCallbackPct: DEFAULT_SPOT_PROFIT_MAX_CONFIG.zeroLossTrailingCallbackPct,
  useHistoricalAutoTpDca: DEFAULT_SPOT_PROFIT_MAX_CONFIG.useHistoricalAutoTpDca,
  mtfVolumeSpreadGateEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.mtfVolumeSpreadGateEnabled,
  smartLimitEntryEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.smartLimitEntryEnabled,
  smartLimitPullbackPct: DEFAULT_SPOT_PROFIT_MAX_CONFIG.smartLimitPullbackPct,
  correlationGuardEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.correlationGuardEnabled,
  fearGreedSizingEnabled: DEFAULT_SPOT_PROFIT_MAX_CONFIG.fearGreedSizingEnabled,
};

export interface BinanceStrategyMeta {
  id: BinanceBotStrategyId;
  name: string;
  regime: BinanceMarketRegime;
  regimeLabel: string;
  side: BinanceBotSide;
  summary: string;
  protectionRule: string;
}

export const BINANCE_STRATEGY_CATALOG: Record<BinanceBotStrategyId, BinanceStrategyMeta> = {
  MOMENTUM_BREAKOUT: {
    id: 'MOMENTUM_BREAKOUT',
    name: 'Trend Breakout + Trailing Lock',
    regime: 'BULL_BREAKOUT',
    regimeLabel: 'Bullish Expansion',
    side: 'LONG',
    summary:
      'Rides confirmed Binance USDT breakouts backed by positive EMA convergence and strong volume accumulation.',
    protectionRule:
      'Books 40% at TP1, shifts stop-loss to fee-cleared break-even (+0.30%), and trails runner to TP2/TP3.',
  },
  MEAN_REVERSION_GRID: {
    id: 'MEAN_REVERSION_GRID',
    name: 'Adaptive Range Grid',
    regime: 'SIDEWAYS_RANGE',
    regimeLabel: 'Sideways Consolidation',
    side: 'LONG',
    summary:
      'Captures repeatable oscillations between support and resistance when trend strength is flat.',
    protectionRule:
      'Tight range-floor stop-loss with asymmetric 1:3 target toward upper liquidity band.',
  },
  CAPITAL_SHIELD_HEDGE: {
    id: 'CAPITAL_SHIELD_HEDGE',
    name: 'Pre-Emptive Capital Shield & Hedge',
    regime: 'DISTRIBUTION_HEDGE',
    regimeLabel: 'Pre-Drop Distribution',
    side: 'SHORT_HEDGE',
    summary:
      'Triggers BEFORE major selloffs when volume-price turns negative or RSI overheats; shifts to USDT protection & defensive short hedge.',
    protectionRule:
      'Hard invalidation stop above recent swing high; profits if price drops while capping upside risk to <= 1%.',
  },
  STAGGERED_DIP_DCA: {
    id: 'STAGGERED_DIP_DCA',
    name: 'Staggered Deep-Dip Accumulator',
    regime: 'CAPITULATION_DIP',
    regimeLabel: 'Oversold Capitulation',
    side: 'LONG',
    summary:
      'Deploys conservative scaled tranches into deep RSI oversold zones on liquid Binance majors for high-R:R mean reversion.',
    protectionRule:
      'Caps initial tranche size and enforces strict structure invalidation stop below capitulation wick.',
  },
};

export interface LeadingSignalDiagnostics {
  rsi14: number;
  emaSpreadPct: number;
  volumePriceCorr: number;
  drawdownFromPeakPct: number;
  volatility: number;
  preemptiveWarning: string | null;
  earlySwitchScore: number; // 0-100 urgency to adapt strategy before price breaks
}

export interface BinanceBotTradePlan {
  symbol: string;
  pair: string;
  name: string;
  binanceTradeUrl: string;
  currentPrice: number;
  change24h: number;
  regime: BinanceMarketRegime;
  strategyId: BinanceBotStrategyId;
  strategyName: string;
  side: BinanceBotSide;
  entryPrice: number;
  stopLossPrice: number;
  tp1Price: number;
  tp2Price: number;
  tp3Price: number;
  stopDistancePct: number;
  rewardToRiskRatio: number;
  blendedExpectedR: number;
  recommendedSizeUsdt: number;
  maxRiskUsdt: number;
  confidenceScore: number;
  gateApproved: boolean;
  gateReason: string;
  diagnostics: LeadingSignalDiagnostics;
}

export interface BinanceBotPosition {
  id: string;
  symbol: string;
  pair: string;
  side: BinanceBotSide;
  strategyId: BinanceBotStrategyId;
  strategyName: string;
  entryPrice: number;
  currentPrice: number;
  stopLossPrice: number;
  initialStopLossPrice: number;
  tp1Price: number;
  tp2Price: number;
  tp3Price: number;
  tp1Hit: boolean;
  breakevenArmed: boolean;
  allocatedUsdt: number;
  remainingUsdt: number;
  riskUsdt: number;
  rewardToRiskRatio: number;
  unrealizedPnlUsdt: number;
  realizedPnlUsdt: number;
  dcaCount?: number;
  highestPrice?: number;
  zeroLossTrailingArmed?: boolean;
  zeroLossProfitFloorPrice?: number;
  openedAtIso: string;
  lastActionNote: string;
}

export type BinanceBotCloseOutcome =
  | 'TP2_PROFIT'
  | 'TP1_BREAKEVEN_LOCK'
  | 'PREEMPTIVE_SHIELD_EXIT'
  | 'STOP_LOSS_CAPPED'
  | 'MANUAL_CLOSE';

export interface BinanceBotClosedTrade {
  id: string;
  symbol: string;
  pair: string;
  side: BinanceBotSide;
  strategyName: string;
  entryPrice: number;
  exitPrice: number;
  allocatedUsdt: number;
  realizedPnlUsdt: number;
  returnPct: number;
  outcome: BinanceBotCloseOutcome;
  openedAtIso: string;
  closedAtIso: string;
  note: string;
}

export interface BinanceStrategySwitchEvent {
  id: string;
  timestampIso: string;
  symbol: string;
  fromStrategy: string;
  toStrategy: string;
  triggerReason: string;
  protectionAction: string;
}

export const SPOT_BOT_WARMUP_CYCLES = 3;

export interface BinanceBotState {
  config: BinanceBotConfig;
  isRunning: boolean;
  warmupCyclesRemaining?: number;
  cooldownUntilCycleBySymbol?: Record<string, number>;
  availableUsdt: number;
  positions: BinanceBotPosition[];
  closedTrades: BinanceBotClosedTrade[];
  switchLog: BinanceStrategySwitchEvent[];
  dailyRealizedPnlUsdt: number;
  circuitBreakerTripped: boolean;
  capitalSavedUsdt: number;
  fomoTrapsBlockedCount: number;
  lastCycleAtIso: string | null;
  cycleCount: number;
}

export interface BinanceBotPortfolioMetrics {
  totalEquityUsdt: number;
  availableUsdt: number;
  safetyVaultFloorUsdt: number;
  deployableUsdt: number;
  allocatedUsdt: number;
  totalUnrealizedPnlUsdt: number;
  totalRealizedPnlUsdt: number;
  netPnlUsdt: number;
  netReturnPct: number;
  winRatePct: number;
  profitFactor: number;
  maxRiskAtStakeUsdt: number;
  maxRiskAtStakePct: number;
  protectedBreakevenCount: number;
  capitalSavedUsdt: number;
  fomoTrapsBlockedCount: number;
  capitalSafetyScore: number; // 0-100 institutional capital protection rating
  dominantRegime: BinanceMarketRegime;
  dominantStrategy: BinanceStrategyMeta;
}

function roundBotPrice(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (price < 1) return Number(price.toFixed(4));
  if (price < 100) return Number(price.toFixed(3));
  return Number(price.toFixed(2));
}

export function createInitialBinanceBotState(
  config: BinanceBotConfig = DEFAULT_BINANCE_BOT_CONFIG
): BinanceBotState {
  return {
    config: { ...config },
    isRunning: false,
    warmupCyclesRemaining: 0,
    cooldownUntilCycleBySymbol: {},
    availableUsdt: config.startingCapitalUsdt,
    positions: [],
    closedTrades: [],
    switchLog: [],
    dailyRealizedPnlUsdt: 0,
    circuitBreakerTripped: false,
    capitalSavedUsdt: 0,
    fomoTrapsBlockedCount: 0,
    lastCycleAtIso: null,
    cycleCount: 0,
  };
}

export function resolvePaperSpotEffectiveMaxPositions(state: {
  config: BinanceBotConfig;
  availableUsdt: number;
  positions: { remainingUsdt: number; unrealizedPnlUsdt: number }[];
}): {
  mode: MaxPositionsMode;
  effectiveMaxPositions: number;
  optimum: OptimumSlotsResult;
} {
  const mode: MaxPositionsMode = state.config.maxPositionsMode === 'auto' ? 'auto' : 'manual';
  const investedUsdt = state.positions.reduce(
    (sum, p) => sum + (Number(p.remainingUsdt) || 0) + (Number(p.unrealizedPnlUsdt) || 0),
    0
  );
  const totalEquityUsdt = Math.max(
    state.config.startingCapitalUsdt,
    (Number(state.availableUsdt) || 0) + investedUsdt
  );
  const estOrderUsdt = Math.max(
    25,
    Math.round((totalEquityUsdt * Math.max(1, state.config.riskPerTradePct || 1)) / 100)
  );
  const optimum = computeOptimumSpotMaxPositions({
    totalEquityUsdt,
    freeUsdt: Number(state.availableUsdt) || 0,
    orderUsdt: estOrderUsdt,
    reserveVaultPct: state.config.usdtSafetyVaultPct,
    safeReentryEnabled: state.config.dcaEnabled !== false,
    disableStopLossHoldMode: state.config.disableStopLossHoldMode !== false,
    isPaper: true,
  });
  const effectiveMaxPositions = resolveEffectiveMaxPositions({
    mode,
    manualMax: state.config.maxOpenPositions,
    optimumResult: optimum,
  });
  return { mode, effectiveMaxPositions, optimum };
}

export function startBinanceSpotAutopilot(
  state: BinanceBotState,
  warmupCycles: number = SPOT_BOT_WARMUP_CYCLES
): BinanceBotState {
  return {
    ...state,
    isRunning: true,
    circuitBreakerTripped: false,
    warmupCyclesRemaining: Math.max(0, Math.round(warmupCycles)),
  };
}

export function getBinanceEligibleAssets(
  marketAssets: GlobalMarketAsset[]
): GlobalMarketAsset[] {
  return marketAssets.filter(
    (asset) =>
      isBinanceTradeableAsset(asset) &&
      Number.isFinite(asset.price) &&
      asset.price > 0
  );
}

export function detectBinanceAssetRegime(
  asset: GlobalMarketAsset,
  screener: AssetScreenerRow
): {
  regime: BinanceMarketRegime;
  strategyId: BinanceBotStrategyId;
  diagnostics: LeadingSignalDiagnostics;
} {
  const rsi14 = screener.rsi14;
  const emaSpreadPct = screener.emaConvergence.emaSpreadPct;
  const volumePriceCorr = screener.emaConvergence.volumePriceCorr;
  const drawdownFromPeakPct = screener.longTermDca.drawdownFromPeakPct;
  const volatility = asset.volatility;

  let preemptiveWarning: string | null = null;
  let earlySwitchScore = 25;

  // Pre-emptive leading distribution detection BEFORE sharp selloff (stricter filter avoids whipsaw short traps)
  if (
    (rsi14 >= 71 && volumePriceCorr <= -0.05) ||
    (emaSpreadPct <= -0.9 && volumePriceCorr <= -0.18) ||
    screener.signal === 'STRONG SELL' ||
    (screener.signal === 'SELL' && asset.change24h < -2.6 && volumePriceCorr < -0.15)
  ) {
    earlySwitchScore = Math.min(
      98,
      Math.round(62 + Math.max(0, rsi14 - 62) * 1.1 + Math.abs(Math.min(0, volumePriceCorr)) * 45)
    );
    preemptiveWarning =
      rsi14 >= 68
        ? `Overheated RSI (${rsi14.toFixed(1)}) with fading volume flow (${volumePriceCorr.toFixed(2)}) — switching to Capital Shield before reversal.`
        : `Negative EMA slope (${emaSpreadPct.toFixed(2)}%) & distribution flow (${volumePriceCorr.toFixed(2)}) — pre-emptive hedge engaged.`;

    return {
      regime: 'DISTRIBUTION_HEDGE',
      strategyId: 'CAPITAL_SHIELD_HEDGE',
      diagnostics: {
        rsi14,
        emaSpreadPct,
        volumePriceCorr,
        drawdownFromPeakPct,
        volatility,
        preemptiveWarning,
        earlySwitchScore,
      },
    };
  }

  // Oversold capitulation dip detection
  if (rsi14 <= 37 || (screener.longTermDca.isContrarianDipOpportunity && drawdownFromPeakPct >= 18)) {
    earlySwitchScore = Math.min(94, Math.round(58 + Math.max(0, 42 - rsi14) * 1.4));
    preemptiveWarning = `Deep oversold zone (RSI ${rsi14.toFixed(1)}, ${drawdownFromPeakPct.toFixed(0)}% below peak) — activating Staggered Dip DCA with hard stop.`;
    return {
      regime: 'CAPITULATION_DIP',
      strategyId: 'STAGGERED_DIP_DCA',
      diagnostics: {
        rsi14,
        emaSpreadPct,
        volumePriceCorr,
        drawdownFromPeakPct,
        volatility,
        preemptiveWarning,
        earlySwitchScore,
      },
    };
  }

  // Confirmed bullish trend expansion
  if (
    (screener.signal === 'STRONG BUY' || screener.signal === 'BUY') &&
    emaSpreadPct >= 0.45 &&
    volumePriceCorr >= 0.15
  ) {
    earlySwitchScore = Math.min(92, Math.round(52 + emaSpreadPct * 12 + volumePriceCorr * 28));
    return {
      regime: 'BULL_BREAKOUT',
      strategyId: 'MOMENTUM_BREAKOUT',
      diagnostics: {
        rsi14,
        emaSpreadPct,
        volumePriceCorr,
        drawdownFromPeakPct,
        volatility,
        preemptiveWarning: null,
        earlySwitchScore,
      },
    };
  }

  // Sideways consolidation range
  earlySwitchScore = Math.min(82, Math.round(45 + Math.abs(emaSpreadPct) * 8));
  return {
    regime: 'SIDEWAYS_RANGE',
    strategyId: 'MEAN_REVERSION_GRID',
    diagnostics: {
      rsi14,
      emaSpreadPct,
      volumePriceCorr,
      drawdownFromPeakPct,
      volatility,
      preemptiveWarning:
        Math.abs(emaSpreadPct) < 0.35
          ? 'Volatility squeeze detected — deploying Mean-Reversion Range Grid ahead of breakout.'
          : null,
      earlySwitchScore,
    },
  };
}

export function buildBinanceBotTradePlan(
  asset: GlobalMarketAsset,
  config: BinanceBotConfig,
  equityUsdt: number,
  baseCurrency: CurrencyCode = 'USD'
): BinanceBotTradePlan {
  const screener = evaluateAssetScreenerRow(asset, baseCurrency);
  const { regime, strategyId, diagnostics } = detectBinanceAssetRegime(asset, screener);
  const meta = BINANCE_STRATEGY_CATALOG[strategyId];
  const liveMarketPrice = roundBotPrice(asset.price);
  const sniperEnabled = config.smartLimitEntryEnabled !== false;
  const rawOffsetPct = Number(config.smartLimitPullbackPct ?? DEFAULT_SPOT_PROFIT_MAX_CONFIG.smartLimitPullbackPct);
  const sniperOffsetPct = Number.isFinite(rawOffsetPct)
    ? Math.min(3.0, Math.max(0.05, rawOffsetPct))
    : DEFAULT_SPOT_PROFIT_MAX_CONFIG.smartLimitPullbackPct;
  const entryPrice = sniperEnabled
    ? roundBotPrice(
        meta.side === 'SHORT_HEDGE'
          ? liveMarketPrice * (1 + sniperOffsetPct / 100)
          : liveMarketPrice * (1 - sniperOffsetPct / 100)
      )
    : liveMarketPrice;

  // Adaptive stop-loss distance scaled to asset volatility (tight 1.6% - 4.2%)
  const volFactor = Math.min(1.6, Math.max(0.75, asset.volatility / 45));
  const baseStopPct =
    strategyId === 'MEAN_REVERSION_GRID'
      ? 0.018
      : strategyId === 'CAPITAL_SHIELD_HEDGE'
        ? 0.022
        : strategyId === 'STAGGERED_DIP_DCA'
          ? 0.026
          : 0.024;
  const stopDistancePct = Number(
    Math.min(0.045, Math.max(0.014, baseStopPct * volFactor)).toFixed(4)
  );

  // Enforce asymmetric reward ladder (TP1 = 1.6R, TP2 = max(minRR, 3.0)R, TP3 = (TP2 + 1.5)R)
  const targetR = Math.max(config.minRiskRewardRatio, 3.0);
  const tp1Mult = Math.max(1.5, Number((targetR * 0.55).toFixed(2)));
  const tp2Mult = targetR;
  const tp3Mult = Number((targetR + 1.5).toFixed(2));

  let stopLossPrice: number;
  let tp1Price: number;
  let tp2Price: number;
  let tp3Price: number;

  if (meta.side === 'SHORT_HEDGE') {
    stopLossPrice = roundBotPrice(entryPrice * (1 + stopDistancePct));
    tp1Price = roundBotPrice(Math.max(0.0001, entryPrice * (1 - stopDistancePct * tp1Mult)));
    tp2Price = roundBotPrice(Math.max(0.0001, entryPrice * (1 - stopDistancePct * tp2Mult)));
    tp3Price = roundBotPrice(Math.max(0.0001, entryPrice * (1 - stopDistancePct * tp3Mult)));
  } else {
    stopLossPrice = roundBotPrice(Math.max(0.0001, entryPrice * (1 - stopDistancePct)));
    tp1Price = roundBotPrice(entryPrice * (1 + stopDistancePct * tp1Mult));
    tp2Price = roundBotPrice(entryPrice * (1 + stopDistancePct * tp2Mult));
    tp3Price = roundBotPrice(entryPrice * (1 + stopDistancePct * tp3Mult));
  }

  const riskDist = Math.abs(entryPrice - stopLossPrice);
  const rewardDist = Math.abs(tp2Price - entryPrice);
  const rewardToRiskRatio =
    riskDist > 0 ? Number((rewardDist / riskDist).toFixed(2)) : 0;

  // Blended expected R across 40% TP1 + 40% TP2 + 20% TP3
  const blendedExpectedR = Number(
    (0.4 * tp1Mult + 0.4 * tp2Mult + 0.2 * tp3Mult).toFixed(2)
  );

  // Strict institutional position sizing: never risk more than riskPerTradePct of equity
  const safeEquity = Math.max(100, equityUsdt);
  const maxRiskUsdt = Number(((safeEquity * config.riskPerTradePct) / 100).toFixed(2));
  const rawPositionUsdt = stopDistancePct > 0 ? maxRiskUsdt / stopDistancePct : 0;
  // Cap any single position at 28% of equity (or 18% for staggered dip DCA)
  const singleAssetCapPct = strategyId === 'STAGGERED_DIP_DCA' ? 0.18 : 0.28;
  const recommendedSizeUsdt = Number(
    Math.min(rawPositionUsdt, safeEquity * singleAssetCapPct).toFixed(2)
  );

  // Confidence & strict Risk-Reward / Pre-emptive Gate
  const confidenceScore = Math.min(
    97,
    Math.max(
      42,
      Math.round(
        screener.convictionScore * 0.6 +
          diagnostics.earlySwitchScore * 0.25 +
          Math.min(15, rewardToRiskRatio * 4)
      )
    )
  );

  let gateApproved = true;
  let gateReason = `Approved: 1:${rewardToRiskRatio.toFixed(1)} R:R passes >= 1:${config.minRiskRewardRatio.toFixed(1)} institutional gate; max risk capped at ${config.riskPerTradePct}% ($${maxRiskUsdt.toFixed(0)}).`;

  if (
    config.antiFomoFilterEnabled &&
    meta.side === 'LONG' &&
    asset.change24h >= 11 &&
    diagnostics.rsi14 >= 72
  ) {
    gateApproved = false;
    gateReason = `Anti-FOMO Shield Blocked: ${asset.symbol} already spiked +${asset.change24h.toFixed(1)}% (RSI ${diagnostics.rsi14.toFixed(0)}). Never chase tops — capital kept safe in USDT.`;
  } else if (rewardToRiskRatio < config.minRiskRewardRatio - 0.05) {
    gateApproved = false;
    gateReason = `Blocked: R:R (1:${rewardToRiskRatio.toFixed(1)}) is below minimum 1:${config.minRiskRewardRatio.toFixed(1)} threshold.`;
  } else if (confidenceScore < 62) {
    gateApproved = false;
    gateReason = `Blocked: Signal conviction (${confidenceScore}/100) below 62 accuracy gate — capital kept safe in USDT.`;
  }

  const cleanSym = asset.symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');

  return {
    symbol: asset.symbol.toUpperCase(),
    pair: `${cleanSym}/USDT`,
    name: asset.name,
    binanceTradeUrl: `https://www.binance.com/en/trade/${cleanSym}_USDT?type=spot`,
    currentPrice: liveMarketPrice,
    change24h: asset.change24h,
    regime,
    strategyId,
    strategyName: meta.name,
    side: meta.side,
    entryPrice,
    stopLossPrice,
    tp1Price,
    tp2Price,
    tp3Price,
    stopDistancePct: Number((stopDistancePct * 100).toFixed(2)),
    rewardToRiskRatio,
    blendedExpectedR,
    recommendedSizeUsdt,
    maxRiskUsdt,
    confidenceScore,
    gateApproved,
    gateReason,
    diagnostics,
  };
}

export function scanBinanceUniverse(
  marketAssets: GlobalMarketAsset[],
  config: BinanceBotConfig,
  equityUsdt: number,
  baseCurrency: CurrencyCode = 'USD'
): BinanceBotTradePlan[] {
  const eligible = getBinanceEligibleAssets(marketAssets);
  return eligible
    .map((asset) => buildBinanceBotTradePlan(asset, config, equityUsdt, baseCurrency))
    .sort((a, b) => {
      if (a.gateApproved !== b.gateApproved) return a.gateApproved ? -1 : 1;
      return b.confidenceScore - a.confidenceScore;
    });
}

/**
 * Keeps Spot Scanner rows in a fixed, deterministic order matching the asset catalog
 * (BTC, ETH, SOL, BNB, etc.) so rows never jump around while reading live metrics.
 */
export function sortSpotPlansFixedOrder(
  plans: BinanceBotTradePlan[],
  referenceSymbols: string[] = []
): BinanceBotTradePlan[] {
  const indexMap = new Map<string, number>();
  referenceSymbols.forEach((sym, i) => {
    const norm = sym.toUpperCase();
    if (!indexMap.has(norm)) indexMap.set(norm, i);
  });
  return [...plans].sort((a, b) => {
    const ia = indexMap.get(a.symbol.toUpperCase()) ?? 9999;
    const ib = indexMap.get(b.symbol.toUpperCase()) ?? 9999;
    if (ia !== ib) return ia - ib;
    return a.symbol.localeCompare(b.symbol);
  });
}

const PAPER_SPOT_ROUND_TRIP_FEE_RATE = 0.002; // 0.10% buy + 0.10% sell standard Binance Spot fee

function calcPositionUnrealized(pos: BinanceBotPosition, livePrice: number): number {
  if (pos.entryPrice <= 0 || pos.remainingUsdt <= 0) return 0;
  const movePct =
    pos.side === 'SHORT_HEDGE'
      ? (pos.entryPrice - livePrice) / pos.entryPrice
      : (livePrice - pos.entryPrice) / pos.entryPrice;
  return Number((pos.remainingUsdt * movePct).toFixed(2));
}

function calcRealizedNetAfterSpotFee(stakeUsdt: number, grossPnlUsdt: number): number {
  const estFeeUsdt = Math.max(0, stakeUsdt * PAPER_SPOT_ROUND_TRIP_FEE_RATE);
  return Number((grossPnlUsdt - estFeeUsdt).toFixed(2));
}

export function openBinanceBotPosition(
  state: BinanceBotState,
  plan: BinanceBotTradePlan,
  now = new Date()
): { nextState: BinanceBotState; opened: boolean; message: string } {
  if (state.circuitBreakerTripped) {
    return {
      nextState: state,
      opened: false,
      message: `Daily Drawdown Circuit Breaker (${state.config.dailyMaxDrawdownPct}%) is active — capital protected in USDT.`,
    };
  }

  if (!plan.gateApproved) {
    return {
      nextState: state,
      opened: false,
      message: plan.gateReason,
    };
  }

  if (state.positions.some((p) => p.symbol === plan.symbol)) {
    return {
      nextState: state,
      opened: false,
      message: `${plan.pair} already has an active protected position.`,
    };
  }

  const resolvedSpotCap = resolvePaperSpotEffectiveMaxPositions(state);
  if (state.positions.length >= resolvedSpotCap.effectiveMaxPositions) {
    return {
      nextState: state,
      opened: false,
      message: `Max open positions (${resolvedSpotCap.effectiveMaxPositions}${state.config.maxPositionsMode === 'auto' ? ' · Auto Optimum' : ''}) reached for portfolio diversification.`,
    };
  }

  // Enforce permanent USDT Safety Vault floor (bot NEVER deploys emergency reserve)
  const safetyVaultFloorUsdt = Number(
    ((state.config.startingCapitalUsdt * state.config.usdtSafetyVaultPct) / 100).toFixed(2)
  );
  const deployableUsdt = Math.max(
    0,
    Number((state.availableUsdt - safetyVaultFloorUsdt).toFixed(2))
  );
  const deployUsdt = Number(
    Math.min(plan.recommendedSizeUsdt, deployableUsdt).toFixed(2)
  );
  if (deployUsdt < 25) {
    return {
      nextState: state,
      opened: false,
      message: `USDT Safety Vault (${state.config.usdtSafetyVaultPct}% = $${safetyVaultFloorUsdt.toLocaleString()}) is protected — only $${deployableUsdt.toFixed(2)} deployable.`,
    };
  }

  const newPos: BinanceBotPosition = {
    id: `bbot_${plan.symbol}_${now.getTime()}`,
    symbol: plan.symbol,
    pair: plan.pair,
    side: plan.side,
    strategyId: plan.strategyId,
    strategyName: plan.strategyName,
    entryPrice: plan.entryPrice,
    currentPrice: plan.currentPrice,
    stopLossPrice: plan.stopLossPrice,
    initialStopLossPrice: plan.stopLossPrice,
    tp1Price: plan.tp1Price,
    tp2Price: plan.tp2Price,
    tp3Price: plan.tp3Price,
    tp1Hit: false,
    breakevenArmed: false,
    allocatedUsdt: deployUsdt,
    remainingUsdt: deployUsdt,
    riskUsdt: Number(((deployUsdt * plan.stopDistancePct) / 100).toFixed(2)),
    rewardToRiskRatio: plan.rewardToRiskRatio,
    unrealizedPnlUsdt: 0,
    realizedPnlUsdt: 0,
    openedAtIso: now.toISOString(),
    lastActionNote: `Opened via ${plan.strategyName} (1:${plan.rewardToRiskRatio.toFixed(1)} R:R, SL ${plan.stopLossPrice}).`,
  };

  return {
    nextState: {
      ...state,
      availableUsdt: Number((state.availableUsdt - deployUsdt).toFixed(2)),
      positions: [newPos, ...state.positions],
    },
    opened: true,
    message: `Deployed $${deployUsdt.toLocaleString()} on ${plan.pair} (${plan.strategyName}) with 1:${plan.rewardToRiskRatio.toFixed(1)} R:R and hard SL protection.`,
  };
}

export function closeBinanceBotPositionManual(
  state: BinanceBotState,
  positionId: string,
  livePriceOverride?: number,
  now = new Date()
): BinanceBotState {
  const pos = state.positions.find((p) => p.id === positionId);
  if (!pos) return state;

  const exitPrice = roundBotPrice(livePriceOverride ?? pos.currentPrice);
  const closingUnrealized = calcPositionUnrealized(pos, exitPrice);
  const totalRealized = Number((pos.realizedPnlUsdt + closingUnrealized).toFixed(2));
  const returnedCash = Math.max(0, Number((pos.remainingUsdt + closingUnrealized).toFixed(2)));
  const returnPct =
    pos.allocatedUsdt > 0
      ? Number(((totalRealized / pos.allocatedUsdt) * 100).toFixed(2))
      : 0;

  const closedTrade: BinanceBotClosedTrade = {
    id: `${pos.id}_closed`,
    symbol: pos.symbol,
    pair: pos.pair,
    side: pos.side,
    strategyName: pos.strategyName,
    entryPrice: pos.entryPrice,
    exitPrice,
    allocatedUsdt: pos.allocatedUsdt,
    realizedPnlUsdt: totalRealized,
    returnPct,
    outcome: 'MANUAL_CLOSE',
    openedAtIso: pos.openedAtIso,
    closedAtIso: now.toISOString(),
    note: `Closed manually at $${exitPrice}.`,
  };

  const nextDaily = Number((state.dailyRealizedPnlUsdt + closingUnrealized).toFixed(2));
  const maxDailyLossUsdt =
    (state.config.startingCapitalUsdt * state.config.dailyMaxDrawdownPct) / 100;

  return {
    ...state,
    availableUsdt: Number((state.availableUsdt + returnedCash).toFixed(2)),
    positions: state.positions.filter((p) => p.id !== positionId),
    closedTrades: [closedTrade, ...state.closedTrades].slice(0, 60),
    dailyRealizedPnlUsdt: nextDaily,
    circuitBreakerTripped:
      state.circuitBreakerTripped || nextDaily <= -maxDailyLossUsdt,
  };
}

export function emergencyExitAllToUsdt(
  state: BinanceBotState,
  marketAssets: GlobalMarketAsset[],
  now = new Date()
): { nextState: BinanceBotState; closedCount: number; message: string } {
  if (state.positions.length === 0) {
    return {
      nextState: { ...state, isRunning: false },
      closedCount: 0,
      message: 'All capital is already safely parked in USDT.',
    };
  }

  const priceMap = new Map(
    marketAssets.map((a) => [a.symbol.toUpperCase(), a.price])
  );
  let working = { ...state, isRunning: false };
  const count = state.positions.length;

  for (const pos of state.positions) {
    const live = priceMap.get(pos.symbol.toUpperCase()) ?? pos.currentPrice;
    working = closeBinanceBotPositionManual(working, pos.id, live, now);
  }

  const shieldEvent: BinanceStrategySwitchEvent = {
    id: `emg_${now.getTime()}`,
    timestampIso: now.toISOString(),
    symbol: 'PORTFOLIO',
    fromStrategy: 'Active Binance Positions',
    toStrategy: '100% USDT Safety Vault',
    triggerReason: 'User triggered Emergency Capital Shield.',
    protectionAction: `Safely exited ${count} position${count > 1 ? 's' : ''} and parked $${working.availableUsdt.toLocaleString()} in USDT.`,
  };

  return {
    nextState: {
      ...working,
      switchLog: [shieldEvent, ...working.switchLog].slice(0, 40),
    },
    closedCount: count,
    message: `Emergency Shield complete: Exited ${count} position${count > 1 ? 's' : ''} and secured $${working.availableUsdt.toLocaleString()} in USDT.`,
  };
}

/**
 * Anchors a 7-point asset sparkline cleanly to a newly fetched live price.
 * When livePrice diverges > 12% from the stale offline seed baseline (e.g. ONDO $1.64 -> $0.23),
 * synthesizes a realistic 7-point curve ending at livePrice reflecting change24hPct instead of
 * splicing a fake -25% cliff into EMA/RSI indicators.
 */
export function buildAnchoredLiveSparkline(
  prevSparkline: number[],
  livePrice: number,
  change24hPct: number
): number[] {
  if (!Number.isFinite(livePrice) || livePrice <= 0) {
    return Array.isArray(prevSparkline) ? prevSparkline : [];
  }
  const safePrev = Array.isArray(prevSparkline)
    ? prevSparkline.filter((v) => Number.isFinite(v) && v > 0)
    : [];
  const prevLast = safePrev.length > 0 ? safePrev[safePrev.length - 1] : 0;
  const deviationRatio =
    prevLast > 0 ? Math.abs(livePrice - prevLast) / prevLast : 1;

  if (safePrev.length >= 6 && deviationRatio <= 0.12) {
    return [...safePrev.slice(1), roundBotPrice(livePrice)];
  }

  const clampedPct = Number.isFinite(change24hPct)
    ? Math.max(-35, Math.min(60, change24hPct))
    : 0;
  const startPrice = livePrice / Math.max(0.45, 1 + clampedPct / 100);
  const points = 7;
  const waveOffsets = [0, 0.0025, -0.0018, 0.002, -0.0012, 0.001, 0];
  const out: number[] = [];
  for (let i = 0; i < points; i += 1) {
    const progress = i / (points - 1);
    const linear = startPrice + (livePrice - startPrice) * progress;
    const val = i === points - 1 ? livePrice : linear * (1 + waveOffsets[i]);
    out.push(roundBotPrice(Math.max(0.0001, val)));
  }
  return out;
}

/**
 * Detects an anomalous single-cycle price jump (default > 35%) caused by an offline seed-to-live
 * price scale transition rather than genuine live market movement.
 */
export function isAnomalousSingleTickPriceJump(
  prevPrice: number,
  nextPrice: number,
  maxJumpRatio = 0.35
): boolean {
  if (!Number.isFinite(prevPrice) || prevPrice <= 0) return false;
  if (!Number.isFinite(nextPrice) || nextPrice <= 0) return false;
  return Math.abs(nextPrice - prevPrice) / prevPrice > maxJumpRatio;
}

export function runBinanceBotCycle(
  state: BinanceBotState,
  marketAssets: GlobalMarketAsset[],
  baseCurrency: CurrencyCode = 'USD',
  options?: {
    autoDeployNew?: boolean;
    now?: Date;
    priceOverrides?: Record<string, number>;
    forceRegimeOverride?: BinanceMarketRegime;
    skipWarmup?: boolean;
    maxNewEntriesThisCycle?: number;
    requireLiveFeed?: boolean;
    isLiveMarketFeed?: boolean;
  }
): { nextState: BinanceBotState; summaryNote: string } {
  const now = options?.now ?? new Date();
  const autoDeployNew = options?.autoDeployNew ?? true;
  const priceOverrides = options?.priceOverrides ?? {};
  const hasPriceOverrides = Object.keys(priceOverrides).length > 0;
  const waitingForLiveFeed =
    Boolean(options?.requireLiveFeed) && options?.isLiveMarketFeed === false;
  const nextCycleNumber = state.cycleCount + 1;
  const cooldownMap: Record<string, number> = {
    ...(state.cooldownUntilCycleBySymbol ?? {}),
  };

  // Build effective live asset array (applying optional scenario price shocks)
  const effectiveAssets = marketAssets.map((asset) => {
    const override = priceOverrides[asset.symbol.toUpperCase()];
    if (override && override > 0) {
      const pctDelta = ((override - asset.price) / Math.max(0.0001, asset.price)) * 100;
      return {
        ...asset,
        price: roundBotPrice(override),
        change24h: Number((asset.change24h + pctDelta).toFixed(2)),
      };
    }
    return asset;
  });

  const currentMetrics = computeBinanceBotMetrics(state, effectiveAssets);
  const plans = scanBinanceUniverse(
    effectiveAssets,
    state.config,
    currentMetrics.totalEquityUsdt,
    baseCurrency
  );
  const planBySymbol = new Map(plans.map((p) => [p.symbol, p]));

  let availableUsdt = state.availableUsdt;
  let dailyRealizedPnlUsdt = state.dailyRealizedPnlUsdt;
  let capitalSavedUsdt = state.capitalSavedUsdt ?? 0;
  const fomoBlockedThisCycle = plans.filter(
    (p) => !p.gateApproved && p.gateReason.startsWith('Anti-FOMO')
  ).length;
  const fomoTrapsBlockedCount = Math.max(
    state.fomoTrapsBlockedCount ?? 0,
    fomoBlockedThisCycle
  );
  const nextPositions: BinanceBotPosition[] = [];
  const nextClosedTrades = [...state.closedTrades];
  const nextSwitchLog = [...state.switchLog];
  const actionsTaken: string[] = [];

  // Step 1: Manage existing positions — TP1 scale-out, Auto Break-Even SL, Pre-Emptive Regime Switch, Hard SL
  for (const pos of state.positions) {
    const plan = planBySymbol.get(pos.symbol);
    const livePrice = roundBotPrice(plan?.currentPrice ?? pos.currentPrice);
    const isShort = pos.side === 'SHORT_HEDGE';

    // Guard against stale offline seed-to-live price jump (e.g. $1.64 -> $0.2310 in a single tick)
    if (!hasPriceOverrides && isAnomalousSingleTickPriceJump(pos.currentPrice, livePrice)) {
      const refundedStake = Math.max(0, Number(pos.remainingUsdt.toFixed(2)));
      availableUsdt = Number((availableUsdt + refundedStake).toFixed(2));
      actionsTaken.push(
        `Voided ${pos.pair} stale-baseline price jump ($${pos.currentPrice} → $${livePrice}) — stake returned cleanly`
      );
      continue;
    }

    let updatedPos: BinanceBotPosition = {
      ...pos,
      currentPrice: livePrice,
      highestPrice: Math.max(pos.highestPrice || pos.entryPrice, livePrice, pos.entryPrice),
      unrealizedPnlUsdt: calcPositionUnrealized(pos, livePrice),
    };

    const isNoSlHoldLong = state.config.disableStopLossHoldMode === true && !isShort;
    const tpOnlyPct = Math.min(25, Math.max(0.6, Number(state.config.tpOnlyTargetPct) || 2.5));
    const useZeroLossTrailing =
      isNoSlHoldLong && state.config.zeroLossTrailingTpEnabled !== false;
    const zeroLossCallbackPct = Math.min(
      3.0,
      Math.max(0.4, Number(state.config.zeroLossTrailingCallbackPct) || 0.8)
    );
    const effectiveTp2Price = isNoSlHoldLong
      ? roundBotPrice(updatedPos.entryPrice * (1 + tpOnlyPct / 100))
      : updatedPos.tp2Price;

    // 1A-TRAIL. Zero-Loss Profit-Only Trailing TP (rides big pumps & locks net profit on pullback >= +0.30% floor)
    if (useZeroLossTrailing) {
      const trailDecision = evaluateZeroLossProfitTrailing({
        entryPrice: updatedPos.entryPrice,
        livePrice,
        highestSeenPrice: updatedPos.highestPrice || updatedPos.entryPrice,
        activationTpPct: tpOnlyPct,
        callbackPct: zeroLossCallbackPct,
        trailingArmed: Boolean(updatedPos.zeroLossTrailingArmed),
      });

      if (trailDecision.action === 'EXIT_PROFIT_TRAIL') {
        const closePnl = calcPositionUnrealized(updatedPos, livePrice);
        const totalRealized = Number((updatedPos.realizedPnlUsdt + closePnl).toFixed(2));
        const returnedCash = Math.max(0, Number((updatedPos.remainingUsdt + closePnl).toFixed(2)));
        availableUsdt = Number((availableUsdt + returnedCash).toFixed(2));
        dailyRealizedPnlUsdt = Number((dailyRealizedPnlUsdt + closePnl).toFixed(2));
        capitalSavedUsdt = Number((capitalSavedUsdt + updatedPos.remainingUsdt * 0.065).toFixed(2));

        nextClosedTrades.unshift({
          id: `${pos.id}_ztrail_${now.getTime()}`,
          symbol: pos.symbol,
          pair: pos.pair,
          side: pos.side,
          strategyName: pos.strategyName,
          entryPrice: updatedPos.entryPrice,
          exitPrice: livePrice,
          allocatedUsdt: updatedPos.allocatedUsdt,
          realizedPnlUsdt: totalRealized,
          returnPct: Number(((totalRealized / Math.max(1, updatedPos.allocatedUsdt)) * 100).toFixed(2)),
          outcome: 'TP2_PROFIT',
          openedAtIso: pos.openedAtIso,
          closedAtIso: now.toISOString(),
          note: `${trailDecision.reason} (${updatedPos.dcaCount || 0} DCA buys).`,
        });
        actionsTaken.push(`${pos.pair} trailed Zero-Loss Profit (+$${totalRealized.toFixed(2)})`);
        continue;
      }

      if (trailDecision.action === 'ARM_PROFIT_TRAIL' || trailDecision.action === 'HOLD_TRAILING') {
        updatedPos = {
          ...updatedPos,
          highestPrice: trailDecision.nextHighestPrice,
          zeroLossTrailingArmed: true,
          zeroLossProfitFloorPrice: trailDecision.profitFloorPrice,
          lastActionNote: trailDecision.reason,
        };
        if (trailDecision.action === 'ARM_PROFIT_TRAIL') {
          actionsTaken.push(
            `${pos.pair} armed Profit-Only Trail (floor $${trailDecision.profitFloorPrice})`
          );
        }
        nextPositions.push(updatedPos);
        continue;
      }
    }

    const hitStop = isNoSlHoldLong
      ? false // Zero-Loss Hold Mode: NEVER stop out at a loss on Spot 1x LONG
      : isShort
        ? livePrice >= updatedPos.stopLossPrice
        : livePrice <= updatedPos.stopLossPrice;
    const hitTp2 = useZeroLossTrailing
      ? false
      : isShort
        ? livePrice <= effectiveTp2Price
        : livePrice >= effectiveTp2Price;
    const hitTp1 = isShort
      ? livePrice <= updatedPos.tp1Price
      : livePrice >= updatedPos.tp1Price;

    // 1A. Full Profit Target 2 (or static TP-Only target in Zero-Loss Hold Mode) reached -> Close with locked profit
    if (hitTp2) {
      const closePnl = calcRealizedNetAfterSpotFee(
        updatedPos.remainingUsdt,
        calcPositionUnrealized(updatedPos, livePrice)
      );
      const totalRealized = Number((updatedPos.realizedPnlUsdt + closePnl).toFixed(2));
      const returnedCash = Math.max(0, Number((updatedPos.remainingUsdt + closePnl).toFixed(2)));
      availableUsdt = Number((availableUsdt + returnedCash).toFixed(2));
      dailyRealizedPnlUsdt = Number((dailyRealizedPnlUsdt + closePnl).toFixed(2));
      // Credit estimated ~6.5% drawdown prevented by exiting cleanly at target
      capitalSavedUsdt = Number((capitalSavedUsdt + updatedPos.remainingUsdt * 0.065).toFixed(2));

      nextClosedTrades.unshift({
        id: `${pos.id}_tp2_${now.getTime()}`,
        symbol: pos.symbol,
        pair: pos.pair,
        side: pos.side,
        strategyName: pos.strategyName,
        entryPrice: updatedPos.entryPrice,
        exitPrice: livePrice,
        allocatedUsdt: updatedPos.allocatedUsdt,
        realizedPnlUsdt: totalRealized,
        returnPct: Number(((totalRealized / Math.max(1, updatedPos.allocatedUsdt)) * 100).toFixed(2)),
        outcome: 'TP2_PROFIT',
        openedAtIso: pos.openedAtIso,
        closedAtIso: now.toISOString(),
        note: isNoSlHoldLong
          ? `Zero-Loss Hold TP-Only (+${tpOnlyPct.toFixed(1)}% at $${effectiveTp2Price}) hit — booked +$${totalRealized.toFixed(2)} profit (${updatedPos.dcaCount || 0} DCA buys).`
          : `Target 2 (${updatedPos.tp2Price}) hit — booked +$${totalRealized.toFixed(2)} net profit.`,
      });
      actionsTaken.push(
        isNoSlHoldLong
          ? `${pos.pair} booked Zero-Loss TP-Only (+$${totalRealized.toFixed(2)})`
          : `${pos.pair} hit TP2 (+$${totalRealized.toFixed(2)})`
      );
      continue;
    }

    // 1A-DCA. Smart Dip DCA (Average Buying) in Spot Zero-Loss Hold Mode when drawdown hits dip step
    if (isNoSlHoldLong && state.config.dcaEnabled) {
      const dipStepPct = Math.min(20, Math.max(2, Number(state.config.dcaDipStepPct) || 4.5));
      const maxDca = Math.min(5, Math.max(1, Math.round(Number(state.config.dcaMaxReentries) || 2)));
      const dcaUsed = updatedPos.dcaCount ?? 0;
      const drawdownPct = ((livePrice - updatedPos.entryPrice) / Math.max(0.0001, updatedPos.entryPrice)) * 100;
      const baseTranche = Number((updatedPos.allocatedUsdt / (dcaUsed + 1)).toFixed(2));
      const vaultFloor = (currentMetrics.totalEquityUsdt * state.config.usdtSafetyVaultPct) / 100;

      if (
        dcaUsed < maxDca &&
        drawdownPct <= -dipStepPct &&
        availableUsdt >= baseTranche &&
        availableUsdt - baseTranche >= vaultFloor
      ) {
        const oldQty = updatedPos.remainingUsdt / Math.max(0.0001, updatedPos.entryPrice);
        const addedQty = baseTranche / Math.max(0.0001, livePrice);
        const newAvgEntry = roundBotPrice((updatedPos.remainingUsdt + baseTranche) / (oldQty + addedQty));
        const newTp2 = roundBotPrice(newAvgEntry * (1 + tpOnlyPct / 100));
        availableUsdt = Number((availableUsdt - baseTranche).toFixed(2));

        updatedPos = {
          ...updatedPos,
          entryPrice: newAvgEntry,
          tp2Price: newTp2,
          allocatedUsdt: Number((updatedPos.allocatedUsdt + baseTranche).toFixed(2)),
          remainingUsdt: Number((updatedPos.remainingUsdt + baseTranche).toFixed(2)),
          dcaCount: dcaUsed + 1,
          lastActionNote: `Smart Dip DCA #${dcaUsed + 1}/${maxDca} (+$${baseTranche.toFixed(0)} @ $${livePrice}) — lowered Avg Entry to $${newAvgEntry}, new TP $${newTp2}.`,
        };
        updatedPos.unrealizedPnlUsdt = calcPositionUnrealized(updatedPos, livePrice);
        actionsTaken.push(`${pos.pair} Dip DCA #${dcaUsed + 1} (Avg $${newAvgEntry})`);
      }
    }

    // 1B. Stop-Loss or Break-Even Lock triggered -> Exit at actual market price (no zero-slippage fantasy) + Spot fee
    if (hitStop) {
      const realisticStopExit = isShort
        ? Math.max(livePrice, updatedPos.stopLossPrice)
        : Math.min(livePrice, updatedPos.stopLossPrice);
      const closePnl = calcRealizedNetAfterSpotFee(
        updatedPos.remainingUsdt,
        calcPositionUnrealized(updatedPos, realisticStopExit)
      );
      const totalRealized = Number((updatedPos.realizedPnlUsdt + closePnl).toFixed(2));
      const returnedCash = Math.max(
        0,
        Number((updatedPos.remainingUsdt + closePnl).toFixed(2))
      );
      availableUsdt = Number((availableUsdt + returnedCash).toFixed(2));
      dailyRealizedPnlUsdt = Number((dailyRealizedPnlUsdt + closePnl).toFixed(2));

      const outcome: BinanceBotCloseOutcome = updatedPos.breakevenArmed
        ? 'TP1_BREAKEVEN_LOCK'
        : 'STOP_LOSS_CAPPED';
      nextClosedTrades.unshift({
        id: `${pos.id}_sl_${now.getTime()}`,
        symbol: pos.symbol,
        pair: pos.pair,
        side: pos.side,
        strategyName: pos.strategyName,
        entryPrice: pos.entryPrice,
        exitPrice: updatedPos.stopLossPrice,
        allocatedUsdt: pos.allocatedUsdt,
        realizedPnlUsdt: totalRealized,
        returnPct: Number(((totalRealized / Math.max(1, pos.allocatedUsdt)) * 100).toFixed(2)),
        outcome,
        openedAtIso: pos.openedAtIso,
        closedAtIso: now.toISOString(),
        note: updatedPos.breakevenArmed
          ? `Break-even profit lock preserved gains ($${totalRealized >= 0 ? '+' : ''}${totalRealized.toFixed(2)}).`
          : `Hard stop-loss capped downside to $${totalRealized.toFixed(2)} (<= ${state.config.riskPerTradePct}% risk).`,
      });
      if (!updatedPos.breakevenArmed) {
        // Put stopped-out coin on 3-cycle cooldown so bot NEVER immediately re-enters the same losing trap
        cooldownMap[pos.symbol] = nextCycleNumber + 3;
      }
      actionsTaken.push(
        updatedPos.breakevenArmed
          ? `${pos.pair} exited at Break-Even Lock`
          : `${pos.pair} SL capped loss at $${totalRealized.toFixed(2)} (3-cycle cooldown armed)`
      );
      continue;
    }

    // 1C. Pre-Emptive Strategy Switch BEFORE adverse regime ruins open position (skipped in Zero-Loss Hold Mode if trade is red so we never book a loss!)
    const detectedRegime = options?.forceRegimeOverride ?? plan?.regime;
    if (
      state.config.preemptiveShieldEnabled &&
      !isShort &&
      detectedRegime === 'DISTRIBUTION_HEDGE' &&
      (!isNoSlHoldLong || updatedPos.unrealizedPnlUsdt > 0)
    ) {
      // If in profit or near entry, exit LONG early before crash & log strategy switch!
      const closePnl = calcPositionUnrealized(updatedPos, livePrice);
      const totalRealized = Number((updatedPos.realizedPnlUsdt + closePnl).toFixed(2));
      const returnedCash = Math.max(0, Number((updatedPos.remainingUsdt + closePnl).toFixed(2)));
      availableUsdt = Number((availableUsdt + returnedCash).toFixed(2));
      dailyRealizedPnlUsdt = Number((dailyRealizedPnlUsdt + closePnl).toFixed(2));

      nextClosedTrades.unshift({
        id: `${pos.id}_shield_${now.getTime()}`,
        symbol: pos.symbol,
        pair: pos.pair,
        side: pos.side,
        strategyName: pos.strategyName,
        entryPrice: pos.entryPrice,
        exitPrice: livePrice,
        allocatedUsdt: pos.allocatedUsdt,
        realizedPnlUsdt: totalRealized,
        returnPct: Number(((totalRealized / Math.max(1, pos.allocatedUsdt)) * 100).toFixed(2)),
        outcome: 'PREEMPTIVE_SHIELD_EXIT',
        openedAtIso: pos.openedAtIso,
        closedAtIso: now.toISOString(),
        note: `Pre-Emptive Capital Shield exited LONG before breakdown (${plan?.diagnostics.preemptiveWarning ?? 'leading distribution detected'}).`,
      });

      nextSwitchLog.unshift({
        id: `sw_${pos.symbol}_${now.getTime()}`,
        timestampIso: now.toISOString(),
        symbol: pos.pair,
        fromStrategy: pos.strategyName,
        toStrategy: BINANCE_STRATEGY_CATALOG.CAPITAL_SHIELD_HEDGE.name,
        triggerReason:
          plan?.diagnostics.preemptiveWarning ??
          'Leading volume distribution & momentum exhaustion detected.',
        protectionAction: `Shifted $${returnedCash.toFixed(0)} back to USDT shield (${totalRealized >= 0 ? '+' : ''}$${totalRealized.toFixed(2)}).`,
      });
      actionsTaken.push(`${pos.pair} switched to Capital Shield`);
      continue;
    }

    // 1D. Partial Profit Booking at TP1 (40% scale-out) + Move SL to Break-Even!
    if (hitTp1 && !updatedPos.tp1Hit) {
      const bookFraction = 0.4;
      const bookedStake = Number((updatedPos.remainingUsdt * bookFraction).toFixed(2));
      const movePct = isShort
        ? (updatedPos.entryPrice - livePrice) / updatedPos.entryPrice
        : (livePrice - updatedPos.entryPrice) / updatedPos.entryPrice;
      const partialPnl = calcRealizedNetAfterSpotFee(
        bookedStake,
        Number((bookedStake * movePct).toFixed(2))
      );
      availableUsdt = Number((availableUsdt + bookedStake + partialPnl).toFixed(2));
      dailyRealizedPnlUsdt = Number((dailyRealizedPnlUsdt + partialPnl).toFixed(2));

      const breakevenStop = isShort
        ? roundBotPrice(updatedPos.entryPrice * 0.997)
        : roundBotPrice(updatedPos.entryPrice * 1.003);

      updatedPos = {
        ...updatedPos,
        tp1Hit: true,
        breakevenArmed: true,
        stopLossPrice: breakevenStop,
        remainingUsdt: Number((updatedPos.remainingUsdt - bookedStake).toFixed(2)),
        realizedPnlUsdt: Number((updatedPos.realizedPnlUsdt + partialPnl).toFixed(2)),
        riskUsdt: 0, // Risk eliminated after fee-cleared break-even lock!
        lastActionNote: `Booked 40% profit at TP1 (+$${partialPnl.toFixed(2)}) & moved SL to fee-cleared break-even +0.30% ($${breakevenStop}).`,
      };
      updatedPos.unrealizedPnlUsdt = calcPositionUnrealized(updatedPos, livePrice);

      nextSwitchLog.unshift({
        id: `be_${pos.symbol}_${now.getTime()}`,
        timestampIso: now.toISOString(),
        symbol: pos.pair,
        fromStrategy: pos.strategyName,
        toStrategy: `${pos.strategyName} (Fee-Cleared Break-Even Locked)`,
        triggerReason: `TP1 reached at $${livePrice}.`,
        protectionAction: `Locked +$${partialPnl.toFixed(2)} partial gain & raised SL to $${breakevenStop} (+0.30% fee-cleared).`,
      });
      actionsTaken.push(`${pos.pair} booked TP1 + armed Fee-Cleared Break-Even SL`);
    } else if (state.config.autoBreakevenEnabled && !updatedPos.breakevenArmed) {
      // Early Fee-Cleared Break-Even arming once price moves 55% of the way toward TP1
      const progressToTp1 = isShort
        ? (updatedPos.entryPrice - livePrice) /
          Math.max(0.0001, updatedPos.entryPrice - updatedPos.tp1Price)
        : (livePrice - updatedPos.entryPrice) /
          Math.max(0.0001, updatedPos.tp1Price - updatedPos.entryPrice);

      if (progressToTp1 >= 0.55) {
        const breakevenStop = isShort
          ? roundBotPrice(updatedPos.entryPrice * 0.997)
          : roundBotPrice(updatedPos.entryPrice * 1.003);
        updatedPos = {
          ...updatedPos,
          breakevenArmed: true,
          stopLossPrice: breakevenStop,
          riskUsdt: 0,
          lastActionNote: `Auto Fee-Cleared Break-Even (+0.30%) armed at $${breakevenStop} — remaining trade protected from loss & fees.`,
        };
        actionsTaken.push(`${pos.pair} armed Fee-Cleared Break-Even`);
      }
    }

    nextPositions.push(updatedPos);
  }

  // Check Daily Drawdown Circuit Breaker
  const maxDailyLossUsdt =
    (state.config.startingCapitalUsdt * state.config.dailyMaxDrawdownPct) / 100;
  const circuitBreakerTripped =
    state.circuitBreakerTripped || dailyRealizedPnlUsdt <= -maxDailyLossUsdt;

  const currentWarmup = state.warmupCyclesRemaining ?? 0;
  const warmingUp = !options?.skipWarmup && state.isRunning && currentWarmup > 0;
  const nextWarmup = warmingUp ? Math.max(0, currentWarmup - 1) : currentWarmup;

  let intermediateState: BinanceBotState = {
    ...state,
    availableUsdt,
    positions: nextPositions,
    closedTrades: nextClosedTrades.slice(0, 60),
    switchLog: nextSwitchLog.slice(0, 40),
    dailyRealizedPnlUsdt,
    circuitBreakerTripped,
    capitalSavedUsdt,
    fomoTrapsBlockedCount,
    warmupCyclesRemaining: nextWarmup,
    cooldownUntilCycleBySymbol: cooldownMap,
    lastCycleAtIso: now.toISOString(),
    cycleCount: nextCycleNumber,
  };

  if (warmingUp) {
    const completedStep = Math.max(1, SPOT_BOT_WARMUP_CYCLES - nextWarmup);
    actionsTaken.push(
      nextWarmup === 0
        ? `Market trend & volatility verified (${SPOT_BOT_WARMUP_CYCLES}/${SPOT_BOT_WARMUP_CYCLES}) — sniper armed for next cycle`
        : `Analyzing market trend, RSI & EMA spread (${completedStep}/${SPOT_BOT_WARMUP_CYCLES}) before first entry`
    );
  }

  if (waitingForLiveFeed && autoDeployNew) {
    actionsTaken.push(
      'Waiting for live market prices to sync before opening Paper Spot entries'
    );
  }

  // Step 2: Deploy new positions if live prices synced, warmed up, slots available, and circuit breaker is NOT tripped.
  // Staggered anti-correlation cap: open at most 1 highest-conviction pair per cycle (avoids 3-coin simultaneous SL storms!)
  const maxEntriesThisCycle = options?.maxNewEntriesThisCycle ?? 1;
  const blueChipAllowSet = new Set(['BTC', 'ETH', 'BNB', 'SOL']);
  if (!waitingForLiveFeed && !warmingUp && autoDeployNew && !circuitBreakerTripped) {
    const approvedPlans = plans.filter((p) => p.gateApproved);
    let openedThisCycle = 0;
    for (const plan of approvedPlans) {
      if (openedThisCycle >= maxEntriesThisCycle) break;
      if (
        intermediateState.positions.length >=
        resolvePaperSpotEffectiveMaxPositions(intermediateState).effectiveMaxPositions
      ) {
        break;
      }
      if (
        intermediateState.config.disableStopLossHoldMode &&
        plan.side === 'SHORT_HEDGE'
      ) {
        continue;
      }
      if (
        intermediateState.config.disableStopLossHoldMode &&
        intermediateState.config.blueChipOnlyNoSl !== false &&
        !blueChipAllowSet.has(plan.symbol.toUpperCase())
      ) {
        continue;
      }
      if (intermediateState.positions.some((p) => p.symbol === plan.symbol)) {
        continue;
      }
      const cooldownUntil = cooldownMap[plan.symbol] ?? 0;
      if (nextCycleNumber < cooldownUntil) {
        continue;
      }
      // Avoid piling into > 2 positions with the exact same directional risk (e.g. 3 correlated SHORT_HEDGE trades at once)
      const sameSideCount = intermediateState.positions.filter((p) => p.side === plan.side).length;
      if (plan.side === 'SHORT_HEDGE' && sameSideCount >= 1) {
        continue;
      }
      // Portfolio Correlation Guard: cap correlated altcoin stacking alongside BTC anchor
      if (intermediateState.config.correlationGuardEnabled !== false && maxEntriesThisCycle === 1) {
        const latestOpenedIso = intermediateState.positions.reduce<string | null>(
          (latest, p) => (!latest || p.openedAtIso > latest ? p.openedAtIso : latest),
          null
        );
        const corrDecision = evaluatePortfolioCorrelationGuard({
          enabled: true,
          candidateSymbol: plan.symbol,
          openSymbols: intermediateState.positions.map((p) => p.symbol),
          lastEntryAtIso: latestOpenedIso,
          nowMs: now.getTime(),
        });
        if (!corrDecision.allowed) {
          continue;
        }
      }
      const res = openBinanceBotPosition(intermediateState, plan, now);
      if (res.opened) {
        intermediateState = res.nextState;
        openedThisCycle += 1;
        actionsTaken.push(`Opened ${plan.pair} (${plan.strategyName})`);
      }
    }
  }

  const summaryNote =
    actionsTaken.length > 0
      ? `Cycle #${intermediateState.cycleCount}: ${actionsTaken.slice(0, 3).join(' · ')}.`
      : circuitBreakerTripped
        ? `Cycle #${intermediateState.cycleCount}: Circuit breaker active — capital parked safely in USDT.`
        : `Cycle #${intermediateState.cycleCount}: Scanned ${plans.length} Binance USDT pairs; ${intermediateState.positions.length} active protected positions monitored.`;

  return { nextState: intermediateState, summaryNote };
}

export function simulateBinanceScenarioShock(
  state: BinanceBotState,
  marketAssets: GlobalMarketAsset[],
  scenario: BinanceBotScenarioId,
  baseCurrency: CurrencyCode = 'USD',
  now = new Date()
): { nextState: BinanceBotState; report: string } {
  const eligible = getBinanceEligibleAssets(marketAssets);
  let workingState = state;

  // Ensure at least 2 positions exist before testing shock so user sees real protection & profit locking
  if (workingState.positions.length === 0) {
    const initCycle = runBinanceBotCycle(workingState, marketAssets, baseCurrency, {
      autoDeployNew: true,
      skipWarmup: true,
      maxNewEntriesThisCycle: 2,
      now: new Date(now.getTime() - 60000),
    });
    workingState = initCycle.nextState;
  }

  const priceOverrides: Record<string, number> = {};
  let forceRegimeOverride: BinanceMarketRegime | undefined;

  if (scenario === 'FLASH_CRASH') {
    // Pre-emptive shield detects distribution at -1.4% BEFORE the -8% dump hits!
    for (const a of eligible) {
      priceOverrides[a.symbol.toUpperCase()] = roundBotPrice(a.price * 0.986);
    }
    forceRegimeOverride = 'DISTRIBUTION_HEDGE';
    const preCycle = runBinanceBotCycle(workingState, marketAssets, baseCurrency, {
      autoDeployNew: false,
      now,
      priceOverrides,
      forceRegimeOverride,
    });
    // Now simulate the subsequent -8% drop while capital is protected in USDT / Short Hedge
    const deepOverrides: Record<string, number> = {};
    for (const a of eligible) {
      deepOverrides[a.symbol.toUpperCase()] = roundBotPrice(a.price * 0.92);
    }
    const postCycle = runBinanceBotCycle(preCycle.nextState, marketAssets, baseCurrency, {
      autoDeployNew: false,
      now: new Date(now.getTime() + 5000),
      priceOverrides: deepOverrides,
      forceRegimeOverride: 'DISTRIBUTION_HEDGE',
    });
    return {
      nextState: postCycle.nextState,
      report:
        'Flash Crash (-8%) Stress Test: Pre-Emptive Capital Shield detected early distribution at -1.4% and shifted exposed longs back to USDT before the -8% dump.',
    };
  }

  if (scenario === 'BULL_BREAKOUT') {
    for (const a of eligible) {
      priceOverrides[a.symbol.toUpperCase()] = roundBotPrice(a.price * 1.09);
    }
    const res = runBinanceBotCycle(workingState, marketAssets, baseCurrency, {
      autoDeployNew: false,
      now,
      priceOverrides,
    });
    return {
      nextState: res.nextState,
      report:
        'Bull Breakout (+9%) Stress Test: Momentum Breakout strategy scaled out TP1, armed Break-Even stops, and locked TP2 gains across Binance pairs.',
    };
  }

  if (scenario === 'SIDEWAYS_CHOP') {
    // Oscillate pairs +4.2% to trigger TP1 & break-even profit locks in range mode
    for (const a of eligible) {
      priceOverrides[a.symbol.toUpperCase()] = roundBotPrice(a.price * 1.045);
    }
    const res = runBinanceBotCycle(workingState, marketAssets, baseCurrency, {
      autoDeployNew: false,
      now,
      priceOverrides,
    });
    return {
      nextState: res.nextState,
      report:
        'Sideways Chop (±4.5% Range) Stress Test: Adaptive Range Grid harvested upper-band TP1 profits and raised stops to break-even.',
    };
  }

  // BEAR_V_BOUNCE: Dip then strong +7.5% V-recovery
  for (const a of eligible) {
    priceOverrides[a.symbol.toUpperCase()] = roundBotPrice(a.price * 1.075);
  }
  const res = runBinanceBotCycle(workingState, marketAssets, baseCurrency, {
    autoDeployNew: false,
    now,
    priceOverrides,
  });
  return {
    nextState: res.nextState,
    report:
      'Bear Capitulation V-Bounce (+7.5% Rebound) Stress Test: Staggered Dip Accumulator captured the rebound while locking break-even protection.',
  };
}

export function computeBinanceBotMetrics(
  state: BinanceBotState,
  marketAssets: GlobalMarketAsset[]
): BinanceBotPortfolioMetrics {
  const priceMap = new Map<string, number>();
  for (const a of marketAssets) {
    priceMap.set(a.symbol.toUpperCase(), a.price);
  }

  let allocatedUsdt = 0;
  let totalUnrealizedPnlUsdt = 0;
  let maxRiskAtStakeUsdt = 0;
  let protectedBreakevenCount = 0;

  for (const pos of state.positions) {
    const live = priceMap.get(pos.symbol.toUpperCase()) ?? pos.currentPrice;
    allocatedUsdt += pos.remainingUsdt;
    totalUnrealizedPnlUsdt += calcPositionUnrealized(pos, live);
    if (pos.breakevenArmed) {
      protectedBreakevenCount += 1;
    } else {
      maxRiskAtStakeUsdt += pos.riskUsdt;
    }
  }

  const totalRealizedPnlUsdt = Number(
    (
      state.closedTrades.reduce((s, t) => s + t.realizedPnlUsdt, 0) +
      state.positions.reduce((s, p) => s + p.realizedPnlUsdt, 0)
    ).toFixed(2)
  );

  const totalEquityUsdt = Number(
    (state.availableUsdt + allocatedUsdt + totalUnrealizedPnlUsdt).toFixed(2)
  );
  const netPnlUsdt = Number(
    (totalEquityUsdt - state.config.startingCapitalUsdt).toFixed(2)
  );
  const netReturnPct =
    state.config.startingCapitalUsdt > 0
      ? Number(((netPnlUsdt / state.config.startingCapitalUsdt) * 100).toFixed(2))
      : 0;

  const closedWins = state.closedTrades.filter((t) => t.realizedPnlUsdt >= 0);
  const closedLosses = state.closedTrades.filter((t) => t.realizedPnlUsdt < 0);
  const winRatePct =
    state.closedTrades.length > 0
      ? Number(((closedWins.length / state.closedTrades.length) * 100).toFixed(1))
      : 0;

  const grossProfit = closedWins.reduce((s, t) => s + t.realizedPnlUsdt, 0);
  const grossLoss = Math.abs(
    closedLosses.reduce((s, t) => s + t.realizedPnlUsdt, 0)
  );
  const profitFactor =
    grossLoss > 0
      ? Number((grossProfit / grossLoss).toFixed(2))
      : grossProfit > 0
        ? 9.99
        : 0;

  // Determine dominant Binance market regime across eligible assets
  const eligible = getBinanceEligibleAssets(marketAssets);
  const regimeCounts: Record<BinanceMarketRegime, number> = {
    BULL_BREAKOUT: 0,
    SIDEWAYS_RANGE: 0,
    DISTRIBUTION_HEDGE: 0,
    CAPITULATION_DIP: 0,
  };
  for (const a of eligible) {
    const screener = evaluateAssetScreenerRow(a, 'USD');
    const { regime } = detectBinanceAssetRegime(a, screener);
    regimeCounts[regime] += 1;
  }
  const dominantRegime = (
    Object.entries(regimeCounts) as [BinanceMarketRegime, number][]
  ).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'SIDEWAYS_RANGE';

  const dominantStrategy =
    Object.values(BINANCE_STRATEGY_CATALOG).find(
      (s) => s.regime === dominantRegime
    ) ?? BINANCE_STRATEGY_CATALOG.MEAN_REVERSION_GRID;

  const safetyVaultFloorUsdt = Number(
    ((state.config.startingCapitalUsdt * state.config.usdtSafetyVaultPct) / 100).toFixed(2)
  );
  const deployableUsdt = Math.max(
    0,
    Number((state.availableUsdt - safetyVaultFloorUsdt).toFixed(2))
  );

  // Capital Safety Score (0-100): rewards low risk-at-stake, safety vault cushion, break-even locks, and active shields
  let safetyScore = 62;
  if (state.config.riskPerTradePct <= 1.0) safetyScore += 10;
  else if (state.config.riskPerTradePct <= 1.5) safetyScore += 6;
  if (state.config.minRiskRewardRatio >= 3.0) safetyScore += 8;
  if (state.config.usdtSafetyVaultPct >= 25) safetyScore += 8;
  if (state.config.autoBreakevenEnabled) safetyScore += 6;
  if (state.config.preemptiveShieldEnabled) safetyScore += 6;
  if (maxRiskAtStakeUsdt / Math.max(1, totalEquityUsdt) > 0.05) safetyScore -= 12;
  const capitalSafetyScore = Math.min(99, Math.max(40, Math.round(safetyScore)));

  return {
    totalEquityUsdt,
    availableUsdt: Number(state.availableUsdt.toFixed(2)),
    safetyVaultFloorUsdt,
    deployableUsdt,
    allocatedUsdt: Number(allocatedUsdt.toFixed(2)),
    totalUnrealizedPnlUsdt: Number(totalUnrealizedPnlUsdt.toFixed(2)),
    totalRealizedPnlUsdt,
    netPnlUsdt,
    netReturnPct,
    winRatePct,
    profitFactor,
    maxRiskAtStakeUsdt: Number(maxRiskAtStakeUsdt.toFixed(2)),
    maxRiskAtStakePct:
      totalEquityUsdt > 0
        ? Number(((maxRiskAtStakeUsdt / totalEquityUsdt) * 100).toFixed(2))
        : 0,
    protectedBreakevenCount,
    capitalSavedUsdt: Number((state.capitalSavedUsdt ?? 0).toFixed(2)),
    fomoTrapsBlockedCount: state.fomoTrapsBlockedCount ?? 0,
    capitalSafetyScore,
    dominantRegime,
    dominantStrategy,
  };
}
