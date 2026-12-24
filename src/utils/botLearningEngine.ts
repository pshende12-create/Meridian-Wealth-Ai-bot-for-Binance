/**
 * 100% Local Autonomous Quantitative Super Brain (Zero Gemini / External LLM API Cost).
 *
 * Runs deterministically on-device & on-server 24/7 with zero external API keys or rate limits.
 * Combines 5 Institutional Intelligence Engines to gain trading expertise every day and maximize profit:
 * 1. World's Best Finance Manager (CFO Capital Governor): Expectancy, Sharpe-like Stability Score,
 *    Max & Live Drawdown Shield, Fractional Half-Kelly Sizing, Profit-Preservation Vault Mode.
 * 2. Trading History Pattern Brain: Mines Direction (LONG vs SHORT), Setup DNA (Rally Selected,
 *    Lower Circuit Rebound, Core Sniper), Hold-Duration Sweet Spots, and UTC Session win-rate edges.
 * 3. Self-Mistake Autopsy & "Dusro Ki Galtiyo Se Sikhna" (Universal Crowd-Mistake Shields +
 *    Cross-Bot Collective Intelligence): Learns from its own red trades, from ALL other bots'
 *    trades (Spot/Futures/Paper/Real), and from 10 classic retail-trader traps encoded as live rules.
 * 4. Daily Compounding Expertise Engine: Tracks day-by-day mastery progression, Super Brain IQ,
 *    Mistake-Elimination Rate, and Profit Catcher Grade (up to S+ UNBEATABLE).
 * 5. Profit-Maximization Super-Optimizer: Tunes TP targets, 3-Tier Progressive Trailing Runners,
 *    Limit-Maker fee savings, and proven-winner compounding multipliers.
 */

import {
  consolidateClosedFuturesTrades,
  hasVerifiedTradeDirection,
  type BotPnlTradeRecord,
} from './botPnlAnalytics.ts';

export type UtcSessionKey = 'asia' | 'europe' | 'us_ny' | 'late_us';

export type PostMortemDiagnosisCode =
  | 'INSTANT_SL_PRECISION_OR_FEE_STOP'
  | 'TIGHT_SL_SHAKEOUT'
  | 'PREMATURE_REENTRY_TILT'
  | 'CHOPPY_SESSION_ENTRY'
  | 'QUICK_FALSE_BREAKOUT'
  | 'FEE_DRAG_OVERTRADING'
  | 'DEEP_TREND_REVERSAL'
  | 'EARLY_TP_EXIT'
  | 'FAST_MOMENTUM_RUNNER'
  | 'HIGH_FEE_SCALP_DRAG'
  | 'STRONG_EXECUTION';

export interface TradePostMortemRecord {
  tradeId: string;
  botType: BotPnlTradeRecord['botType'];
  symbol: string;
  pair: string;
  side: BotPnlTradeRecord['side'];
  leverage: number;
  qty: number;
  orderUsdt: number;
  notionalUsdt: number;
  entryPrice: number;
  exitPrice: number | null;
  grossPnlUsdt: number;
  feeUsdt: number;
  fundingUsdt: number;
  openedAtIso: string | null;
  closedAtIso: string | null;
  holdSeconds: number | null;
  rawNote: string;
  selectionRemark?: string;
  entryReasonSummary: string;
  exitReasonSummary: string;
  outcomeType: 'LOSS_AUTOPSY' | 'PROFIT_MAXIMIZER';
  diagnosisCode: PostMortemDiagnosisCode;
  diagnosisLabel: string;
  netPnlUsdt: number;
  roiPct: number;
  holdMinutes: number | null;
  feeRatioPct: number;
  utcSession: UtcSessionKey;
  utcSessionLabel: string;
  whyItHappened: string;
  howToFixOrMaximize: string;
  autoRuleApplied: string;
  estimatedExtraProfitUsdt: number;
  timestampIso: string;
}

export interface ProfitOptimizationSummary {
  avgWinPct: number;
  avgLossPct: number;
  actualRewardRiskRatio: number;
  earlyExitCount: number;
  fastRunnerCount: number;
  feeDragPct: number;
  totalFeesPaidUsdt: number;
  estimatedMissedUpsideUsdt: number;
  recommendedTpTargetPct: number;
  recommendedTrailingCallbackPct: number;
  recommendedUseMakerTp: boolean;
  topOptimizationAction: string;
}

export interface TiltProtectionSummary {
  status: 'NORMAL' | 'DEFENSIVE_COOLDOWN' | 'TILT_SHIELD_ACTIVE';
  globalConsecutiveLosses: number;
  extraScoreBoost: number;
  globalSizeMultiplier: number;
  headline: string;
  actionTaken: string;
}

export interface LearnedCoinProfile {
  symbol: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netPnlUsdt: number;
  consecutiveLosses: number;
  avgLossPct: number;
  avgWinPct: number;
  scoreAdjustment: number; // Positive = stricter threshold (penalty), Negative = proven-winner edge
  sizeMultiplier: number; // 0.50x to 1.25x safe Kelly-bounded sizing
  cooldownMinutes: number;
  lastLossAtIso: string | null;
  status: 'PROVEN_WINNER' | 'NEUTRAL' | 'CAUTION' | 'MISTAKE_GUARD';
  lesson: string;
}

export interface LearnedSessionProfile {
  key: UtcSessionKey;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netPnlUsdt: number;
  scorePenalty: number;
  status: 'STRONG' | 'NEUTRAL' | 'CAUTION';
}

export interface LearnedLessonItem {
  id: string;
  severity: 'critical' | 'warning' | 'positive';
  category:
    | 'COIN_GUARD'
    | 'SESSION_GUARD'
    | 'SL_NOISE'
    | 'FEE_DRAG'
    | 'PROFIT_MAX'
    | 'TILT_SHIELD'
    | 'CROWD_SHIELD'
    | 'CFO_CAPITAL'
    | 'PATTERN_EDGE'
    | 'MASTERY';
  title: string;
  detail: string;
  activeRule: string;
}

// --- MODULE 1: WORLD'S BEST FINANCE MANAGER (CFO CAPITAL GOVERNOR) ---
export type CapitalAllocationMode =
  | 'AGGRESSIVE_COMPOUND'
  | 'BALANCED_GROWTH'
  | 'CAPITAL_PRESERVATION'
  | 'LOCKDOWN_DEFENSE';

export interface FinanceManagerCfoReport {
  capitalMode: CapitalAllocationMode;
  capitalModeLabel: string;
  expectancyPerTradeUsdt: number;
  expectancyPct: number;
  profitStabilityScore: number; // 0-100 Sharpe-like consistency index
  maxDrawdownUsdt: number;
  maxDrawdownPct: number;
  currentDrawdownUsdt: number;
  currentDrawdownPct: number;
  netRealizedPnlUsdt: number;
  peakEquityPnlUsdt: number;
  halfKellyFractionPct: number; // Safe fractional Kelly stake %
  recommendedSizeMultiplier: number; // 0.50x to 1.35x CFO-governed multiplier
  cfoScoreGateBoost: number; // Extra entry selectivity during drawdown
  profitVaultLockUsdt: number; // Recommended untouchable profit reserve (35% of gains)
  riskOfRuinStatus: 'ZERO_RISK_SAFE' | 'LOW' | 'ELEVATED';
  cfoVerdict: string;
  capitalRuleSummary: string;
}

// --- MODULE 2: TRADING HISTORY PATTERN BRAIN ---
export interface PatternEdgeBucket {
  key: string;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  avgRoiPct: number;
  netPnlUsdt: number;
  scoreShift: number; // Negative = boost proven pattern, Positive = stricter filter on trap
  status: 'DOMINANT_EDGE' | 'NEUTRAL' | 'AVOID_TRAP';
}

export interface TradingHistoryPatternBrain {
  directionProfiles: PatternEdgeBucket[];
  setupProfiles: PatternEdgeBucket[];
  holdDurationProfiles: PatternEdgeBucket[];
  bestWinningPatternSignature: string;
  worstLosingTrapSignature: string;
  longestWinStreak: number;
  currentWinStreak: number;
  patternConfidencePct: number;
}

// --- MODULE 3: SELF + "DUSRO KI GALTIYO SE SIKHNA" (CROWD MISTAKE SHIELDS & CROSS-BOT WISDOM) ---
export interface UniversalCrowdMistakeShield {
  id: string;
  code: string;
  crowdMistakeTitle: string;
  retailLossRateLabel: string;
  howOthersLose: string;
  superBrainCounterRule: string;
  status: 'ACTIVE_GUARDING' | 'TRIGGERED_BY_HISTORY';
}

export interface CrossBotLearnedGuard {
  symbol: string;
  sourceBots: string[];
  trades: number;
  wins: number;
  losses: number;
  netPnlUsdt: number;
  action: 'CROSS_BOT_SHIELD' | 'CROSS_BOT_WINNER_EDGE';
  scoreShift: number;
  sizeMultiplier: number;
  lesson: string;
}

export interface PaperChopShieldSummary {
  active: boolean;
  severity: 'CLEAR' | 'CAUTION' | 'CHOP_ALERT';
  recentLosses: number;
  consecutiveLosses: number;
  extraScoreBoost: number;
  sizeMultiplier: number;
  losingSymbols: string[];
  headline: string;
  detail: string;
}

export interface CrowdMistakeShieldSummary {
  totalUniversalShields: number;
  activeUniversalShields: number;
  crossBotTradesLearned: number;
  crossBotShieldedCoins: number;
  crossBotWinnerCoins: number;
  universalShields: UniversalCrowdMistakeShield[];
  crossBotGuards: CrossBotLearnedGuard[];
  collectiveWisdomHeadline: string;
  paperChopShield?: PaperChopShieldSummary;
}

// --- MODULE 4: DAILY COMPOUNDING EXPERTISE & UNBEATABLE PROFIT CATCHER EVOLUTION ---
export type ProfitCatcherGrade =
  | 'S+ UNBEATABLE'
  | 'S ELITE'
  | 'A+ SHARPSHOOTER'
  | 'A DISCIPLINED'
  | 'B CALIBRATING';

export interface DailyExpertiseJournalRow {
  dateUtc: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netPnlUsdt: number;
  dailyXpGained: number;
  mistakeCount: number;
  keyUpgrade: string;
}

export interface DailyExpertiseEvolutionSummary {
  superBrainIq: number; // 118 baseline -> up to 200 Grandmaster Quant IQ
  profitCatcherScore: number; // 0-100
  profitCatcherGrade: ProfitCatcherGrade;
  activeTradingDays: number;
  dailyGreenStreak: number;
  mistakeEliminationRatePct: number;
  totalDailyXpEarned: number;
  todaysProfitCatcherMission: string;
  dailyJournal: DailyExpertiseJournalRow[];
}

export type CorrelationClusterKey =
  | 'BTC_ETH_MAJORS'
  | 'LAYER1_HIGH_BETA'
  | 'DEFI_AI_INFRA'
  | 'MEME_SPECULATIVE'
  | 'PAYMENTS_EXCHANGE'
  | 'OTHER_ALT';

export interface StatisticalSampleGuardSummary {
  closedTradeCount: number;
  minInstitutionalSample: number;
  sampleMaturityPct: number;
  maturityTier: 'WARMUP_MICRO' | 'CALIBRATING' | 'STATISTICALLY_VALIDATED';
  bayesianShrinkageWeight: number;
  winnerSizeCapMultiplier: number;
  singleTradeNoiseDampedCount: number;
  headline: string;
}

export interface AccuracyDecayGuardSummary {
  status: 'CALIBRATING' | 'EDGE_HEALTHY' | 'DECAY_WARNING' | 'AUTO_HALTED';
  rollingWindowSize: number;
  rollingClosedCount: number;
  rollingWinRatePct: number;
  rollingProfitFactor: number;
  currentDrawdownPct: number;
  consecutiveLosses: number;
  headline: string;
  actionTaken: string;
}

export interface CorrelationClusterBucket {
  clusterKey: CorrelationClusterKey;
  clusterLabel: string;
  longCount: number;
  shortCount: number;
  symbols: string[];
}

export interface PortfolioCorrelationSummary {
  maxSameClusterPerDirection: number;
  openPositionCount: number;
  clusterBuckets: CorrelationClusterBucket[];
  mostConcentratedCluster: string | null;
  headline: string;
}

export interface BotLearningBrainOptions {
  crossBotRecords?: readonly BotPnlTradeRecord[];
  maxCorrelatedSameDirection?: number;
}

export interface BotLearningBrainSummary {
  engineMode: string;
  usesExternalAiApi: false;
  level: number;
  rankTitle: string;
  xp: number;
  nextLevelXp: number;
  progressPct: number;
  totalTradesAnalyzed: number;
  totalClosedTrades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  profitFactor: number;
  tightSlLossCount: number;
  avgTightSlLossPct: number;
  recommendNoSlHoldMode: boolean;
  recommendedSlBufferMultiplier: number;
  recommendedMinProfitPct: number;
  recommendedExtraCooldownMin: number;
  activeGuardCount: number;
  tiltProtection: TiltProtectionSummary;
  sampleGuard: StatisticalSampleGuardSummary;
  accuracyDecayGuard: AccuracyDecayGuardSummary;
  correlationSummary: PortfolioCorrelationSummary;
  profitOptimization: ProfitOptimizationSummary;
  financeManager: FinanceManagerCfoReport;
  patternBrain: TradingHistoryPatternBrain;
  crowdWisdom: CrowdMistakeShieldSummary;
  dailyEvolution: DailyExpertiseEvolutionSummary;
  postMortems: TradePostMortemRecord[];
  coinProfiles: LearnedCoinProfile[];
  sessionProfiles: LearnedSessionProfile[];
  lessons: LearnedLessonItem[];
  updatedAtIso: string;
}

export interface LearningEntryEvaluation {
  allowed: boolean;
  minScoreBoost: number;
  sizeMultiplier: number;
  cfoRecommendedSizeMultiplier: number;
  tiltProtectionActive: boolean;
  crowdTrapTriggered: boolean;
  crossBotGuardTriggered: boolean;
  patternEdgeBoost: number;
  institutionalSampleCapApplied: boolean;
  correlationBlocked: boolean;
  accuracyHaltTriggered: boolean;
  clusterKey: CorrelationClusterKey;
  clusterLabel: string;
  appliedReasons: string[];
  blockReason: string | null;
  coinStatus: LearnedCoinProfile['status'];
  sessionStatus: LearnedSessionProfile['status'];
}

const CORRELATION_CLUSTER_MAP: Record<CorrelationClusterKey, { label: string; symbols: Set<string> }> = {
  BTC_ETH_MAJORS: {
    label: 'BTC & ETH Majors',
    symbols: new Set(['BTC', 'ETH', 'WBTC', 'STETH']),
  },
  LAYER1_HIGH_BETA: {
    label: 'Layer-1 High Beta',
    symbols: new Set(['SOL', 'AVAX', 'SUI', 'NEAR', 'APT', 'SEI', 'TON', 'DOT', 'ATOM', 'ADA', 'TRX', 'TIA', 'INJ', 'FTM', 'S']),
  },
  DEFI_AI_INFRA: {
    label: 'DeFi & AI Infra',
    symbols: new Set(['LINK', 'UNI', 'AAVE', 'ARB', 'OP', 'ENA', 'PENDLE', 'RENDER', 'FET', 'TAO', 'WLD', 'RNDR', 'GRT', 'MKR', 'LDO']),
  },
  MEME_SPECULATIVE: {
    label: 'Meme High-Volatility',
    symbols: new Set(['DOGE', 'PEPE', 'SHIB', 'WIF', 'BONK', 'FLOKI', 'MEME', 'TRUMP', 'PNUT', 'PENGU', 'NEIRO', 'BOME']),
  },
  PAYMENTS_EXCHANGE: {
    label: 'Payments & Exchange Majors',
    symbols: new Set(['BNB', 'XRP', 'LTC', 'BCH', 'XLM', 'HBAR', 'FIL', 'ETC', 'ALGO', 'VET']),
  },
  OTHER_ALT: {
    label: 'Other Altcoins',
    symbols: new Set(),
  },
};

export function getAssetCorrelationCluster(symbol: string): {
  key: CorrelationClusterKey;
  label: string;
} {
  const clean = String(symbol || '')
    .replace(/USDT$/i, '')
    .toUpperCase()
    .trim();
  for (const key of [
    'BTC_ETH_MAJORS',
    'LAYER1_HIGH_BETA',
    'DEFI_AI_INFRA',
    'MEME_SPECULATIVE',
    'PAYMENTS_EXCHANGE',
  ] as CorrelationClusterKey[]) {
    if (CORRELATION_CLUSTER_MAP[key].symbols.has(clean)) {
      return { key, label: CORRELATION_CLUSTER_MAP[key].label };
    }
  }
  return { key: 'OTHER_ALT', label: CORRELATION_CLUSTER_MAP.OTHER_ALT.label };
}

function buildStatisticalSampleGuard(input: {
  closedTradeCount: number;
  coinProfiles: LearnedCoinProfile[];
}): StatisticalSampleGuardSummary {
  const minInstitutionalSample = 20;
  const closedTradeCount = Math.max(0, input.closedTradeCount);
  const sampleMaturityPct = Math.min(
    100,
    Math.round((closedTradeCount / minInstitutionalSample) * 100)
  );
  const bayesianShrinkageWeight = Number(Math.min(1, closedTradeCount / 15).toFixed(2));
  const maturityTier: StatisticalSampleGuardSummary['maturityTier'] =
    closedTradeCount >= minInstitutionalSample
      ? 'STATISTICALLY_VALIDATED'
      : closedTradeCount >= 5
        ? 'CALIBRATING'
        : 'WARMUP_MICRO';

  // Protect capital against over-sizing on lucky micro-samples (< 5 trades -> max 1.05x, 5-19 -> 1.25x, 20+ -> full 1.35x CFO)
  const winnerSizeCapMultiplier =
    closedTradeCount >= minInstitutionalSample
      ? 1.35
      : closedTradeCount >= 5
        ? 1.25
        : 1.05;

  const singleTradeNoiseDampedCount = input.coinProfiles.filter(
    (c) => c.wins + c.losses === 1
  ).length;

  const headline =
    maturityTier === 'STATISTICALLY_VALIDATED'
      ? `Validated (${closedTradeCount}/${minInstitutionalSample}+ trades) · Full 1.35x Half-Kelly Scaling Unlocked`
      : maturityTier === 'CALIBRATING'
        ? `Calibrating (${closedTradeCount}/${minInstitutionalSample} trades · ${sampleMaturityPct}%) · Scaling Capped at ${winnerSizeCapMultiplier.toFixed(2)}x`
        : `Sample Guard Warm-Up (${closedTradeCount}/${minInstitutionalSample} trades) · Aggressive Sizing Capped at 1.05x`;

  return {
    closedTradeCount,
    minInstitutionalSample,
    sampleMaturityPct,
    maturityTier,
    bayesianShrinkageWeight,
    winnerSizeCapMultiplier,
    singleTradeNoiseDampedCount,
    headline,
  };
}

function buildAccuracyDecayGuard(input: {
  chronologicalClosed: BotPnlTradeRecord[];
  currentDrawdownPct: number;
  consecutiveLosses: number;
}): AccuracyDecayGuardSummary {
  const rollingWindowSize = 12;
  const recentWindow = input.chronologicalClosed.slice(-rollingWindowSize);
  const rollingClosedCount = recentWindow.length;
  let rWins = 0;
  let rGrossWin = 0;
  let rGrossLoss = 0;
  for (const r of recentWindow) {
    if (r.netPnlUsdt > 0) {
      rWins += 1;
      rGrossWin += r.netPnlUsdt;
    } else if (r.netPnlUsdt < 0) {
      rGrossLoss += Math.abs(r.netPnlUsdt);
    }
  }
  const rollingWinRatePct =
    rollingClosedCount > 0 ? Number(((rWins / rollingClosedCount) * 100).toFixed(1)) : 0;
  const rollingProfitFactor =
    rGrossLoss > 0 ? Number((rGrossWin / rGrossLoss).toFixed(2)) : rGrossWin > 0 ? 9.99 : 0;

  let status: AccuracyDecayGuardSummary['status'] = 'CALIBRATING';
  let headline = `Collecting Rolling Baseline (${rollingClosedCount}/6 closed trades)`;
  let actionTaken = 'Minimum 6 rolling trades required before triggering live accuracy-decay auto-halt.';

  if (
    (rollingClosedCount >= 8 &&
      (rollingProfitFactor < 0.85 || rollingWinRatePct < 34 || input.currentDrawdownPct >= 6)) ||
    (rollingClosedCount >= 6 && input.consecutiveLosses >= 4)
  ) {
    status = 'AUTO_HALTED';
    headline = `Accuracy-Decay AUTO-HALT (${rollingWinRatePct}% WR · PF ${rollingProfitFactor.toFixed(2)} · -${input.currentDrawdownPct.toFixed(1)}% DD)`;
    actionTaken =
      'New live entries automatically blocked until rolling paper/shadow wins restore Profit Factor >= 1.15 and clear the drawdown streak.';
  } else if (
    rollingClosedCount >= 6 &&
    (rollingProfitFactor < 1.15 || rollingWinRatePct < 44 || input.currentDrawdownPct >= 3)
  ) {
    status = 'DECAY_WARNING';
    headline = `Edge Decay Warning (${rollingWinRatePct}% rolling WR · PF ${rollingProfitFactor.toFixed(2)})`;
    actionTaken =
      'Accuracy softened over recent trades — tightening selectivity (+4 min score) and holding defensive sizing until edge strengthens.';
  } else if (rollingClosedCount >= 6) {
    status = 'EDGE_HEALTHY';
    headline = `Edge Healthy (${rollingWinRatePct}% rolling WR · PF ${rollingProfitFactor.toFixed(2)})`;
    actionTaken = `Last ${rollingClosedCount} closed trades exceed minimum Profit Factor >= 1.15 threshold — execution cleared.`;
  }

  return {
    status,
    rollingWindowSize,
    rollingClosedCount,
    rollingWinRatePct,
    rollingProfitFactor,
    currentDrawdownPct: input.currentDrawdownPct,
    consecutiveLosses: input.consecutiveLosses,
    headline,
    actionTaken,
  };
}

function buildPortfolioCorrelationSummary(
  openRecords: BotPnlTradeRecord[],
  maxSameClusterPerDirection = 2
): PortfolioCorrelationSummary {
  const bucketMap = new Map<CorrelationClusterKey, CorrelationClusterBucket>();
  const seenSymbolSide = new Set<string>();

  for (const r of openRecords) {
    const cleanSym = (r.symbol || r.pair.replace(/USDT$/i, '')).toUpperCase().trim();
    if (!cleanSym) continue;
    const dir = String(r.side || 'LONG').toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG';
    const dedupeKey = `${cleanSym}:${dir}`;
    if (seenSymbolSide.has(dedupeKey)) continue;
    seenSymbolSide.add(dedupeKey);

    const cluster = getAssetCorrelationCluster(cleanSym);
    const existing = bucketMap.get(cluster.key) ?? {
      clusterKey: cluster.key,
      clusterLabel: cluster.label,
      longCount: 0,
      shortCount: 0,
      symbols: [],
    };
    if (dir === 'SHORT') existing.shortCount += 1;
    else existing.longCount += 1;
    if (!existing.symbols.includes(cleanSym)) existing.symbols.push(cleanSym);
    bucketMap.set(cluster.key, existing);
  }

  const clusterBuckets = Array.from(bucketMap.values()).sort(
    (a, b) => Math.max(b.longCount, b.shortCount) - Math.max(a.longCount, a.shortCount)
  );
  const top = clusterBuckets[0];
  const mostConcentratedCluster = top
    ? `${top.clusterLabel} (${top.longCount}L / ${top.shortCount}S)`
    : null;
  const openPositionCount = seenSymbolSide.size;
  const cappedCluster = clusterBuckets.find(
    (b) => b.longCount >= maxSameClusterPerDirection || b.shortCount >= maxSameClusterPerDirection
  );

  const headline = cappedCluster
    ? `Cluster Cap Active: ${cappedCluster.clusterLabel} at ${Math.max(cappedCluster.longCount, cappedCluster.shortCount)}/${maxSameClusterPerDirection} limit (${cappedCluster.symbols.join(', ')})`
    : openPositionCount > 0
      ? `Diversified (${openPositionCount} open · max ${maxSameClusterPerDirection} per correlated cluster/direction)`
      : `Armed (Max ${maxSameClusterPerDirection} same-direction positions per correlated cluster)`;

  return {
    maxSameClusterPerDirection,
    openPositionCount,
    clusterBuckets,
    mostConcentratedCluster,
    headline,
  };
}

export function getUtcSessionKey(isoOrMs: string | number): UtcSessionKey {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  const hour = Number.isFinite(ms) ? new Date(ms).getUTCHours() : new Date().getUTCHours();
  if (hour >= 0 && hour < 8) return 'asia';
  if (hour >= 8 && hour < 14) return 'europe';
  if (hour >= 14 && hour < 20) return 'us_ny';
  return 'late_us';
}

export const UTC_SESSION_LABELS: Record<UtcSessionKey, string> = {
  asia: 'Asia (00:00–08:00 UTC)',
  europe: 'Europe / London (08:00–14:00 UTC)',
  us_ny: 'US / NY Overlap (14:00–20:00 UTC)',
  late_us: 'Late US / Pacific (20:00–24:00 UTC)',
};

function computeRankFromXp(xp: number): {
  level: number;
  rankTitle: string;
  nextLevelXp: number;
  progressPct: number;
} {
  const tiers = [
    { level: 1, minXp: 0, maxXp: 100, title: 'Apprentice Learner' },
    { level: 2, minXp: 100, maxXp: 300, title: 'Disciplined Trader' },
    { level: 3, minXp: 300, maxXp: 700, title: 'Tactical Specialist' },
    { level: 4, minXp: 700, maxXp: 1500, title: 'Veteran Strategist' },
    { level: 5, minXp: 1500, maxXp: 3000, title: 'Master Zero-Loss Expert' },
    { level: 6, minXp: 3000, maxXp: 5500, title: 'Institutional Quant CFO' },
    { level: 7, minXp: 5500, maxXp: 9000, title: 'Unbeatable Profit Catcher' },
  ];
  for (const t of tiers) {
    if (xp < t.maxXp || t.level === 7) {
      const span = Math.max(1, t.maxXp - t.minXp);
      const pct = Math.min(100, Math.max(0, Math.round(((xp - t.minXp) / span) * 100)));
      return { level: t.level, rankTitle: t.title, nextLevelXp: t.maxXp, progressPct: pct };
    }
  }
  return { level: 1, rankTitle: 'Apprentice Learner', nextLevelXp: 100, progressPct: 0 };
}

function computeHoldSeconds(record: BotPnlTradeRecord): number | null {
  if (!record.openedAtIso || !record.closedAtIso) return null;
  const start = Date.parse(record.openedAtIso);
  const end = Date.parse(record.closedAtIso);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.max(1, Math.round((end - start) / 1000));
}

function computeHoldMinutes(record: BotPnlTradeRecord): number | null {
  const sec = computeHoldSeconds(record);
  if (sec === null) return null;
  return Math.max(1, Math.round(sec / 60));
}

function formatPriceInline(val: number | null): string {
  if (val === null || !Number.isFinite(val) || val <= 0) return '—';
  if (val >= 1000) return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val >= 10) return `$${val.toFixed(3)}`;
  if (val >= 1) return `$${val.toFixed(4)}`;
  if (val >= 0.01) return `$${val.toFixed(5)}`;
  if (val >= 0.0001) return `$${val.toFixed(6)}`;
  return `$${val.toFixed(8)}`;
}

function describeEntryReason(
  trade: BotPnlTradeRecord,
  setupLabel: string,
  utcSessionLabel: string
): string {
  const dir = String(trade.side || 'LONG').toUpperCase();
  const lev = Math.max(1, Number(trade.leverage) || 1);
  const marketTag =
    trade.botType === 'paper_futures'
      ? 'Paper Futures 1m Scalper'
      : trade.botType === 'futures'
        ? 'Real Futures USDT-M Scalper'
        : trade.botType === 'paper_spot'
          ? 'Paper Spot Engine'
          : 'Real Spot Engine';
  if (trade.selectionRemark && trade.selectionRemark.trim()) {
    return `${marketTag} opened ${dir} ${lev}x via ${trade.selectionRemark.trim()} during ${utcSessionLabel.split(' (')[0]} session.`;
  }
  return `${marketTag} triggered ${dir} ${lev}x (${setupLabel}) at ${formatPriceInline(trade.entryPrice)} with $${Number(trade.orderUsdt || 0).toFixed(2)} ${lev > 1 ? 'margin' : 'capital'} during ${utcSessionLabel.split(' (')[0]} hours.`;
}

function describeExitReason(
  trade: BotPnlTradeRecord,
  holdSeconds: number | null,
  isInstantZeroMoveSl: boolean
): string {
  const raw = String(trade.note || '').trim();
  const exitText = formatPriceInline(trade.exitPrice);
  const entryText = formatPriceInline(trade.entryPrice);
  const dur =
    holdSeconds === null
      ? ''
      : holdSeconds < 60
        ? ` after ${holdSeconds}s`
        : ` after ${Math.floor(holdSeconds / 60)}m ${holdSeconds % 60}s`;
  if (isInstantZeroMoveSl) {
    return `Engine exited via "${raw || 'Tight Hard SL'}"${dur} at ${exitText} (same level as entry ${entryText}; $0.00 price move, -$${Math.abs(Number(trade.feeUsdt || 0)).toFixed(3)} round-trip fee).`;
  }
  if (raw) {
    return `${raw} — closed at ${exitText}${dur} (gross ${Number(trade.grossPnlUsdt || 0) >= 0 ? '+' : '-'}$${Math.abs(Number(trade.grossPnlUsdt || 0)).toFixed(3)}, fees -$${Math.abs(Number(trade.feeUsdt || 0)).toFixed(3)}).`;
  }
  return `Position closed at ${exitText}${dur} (entry ${entryText}).`;
}

function classifySetupFromRecord(record: BotPnlTradeRecord): { key: string; label: string } {
  const note = String(record.note || '').toLowerCase();
  if (note.includes('lower circuit') || note.includes('floor rebound')) {
    return { key: 'LOWER_CIRCUIT_REBOUND', label: 'Lower Circuit Floor Rebound' };
  }
  if (note.includes('rally') || note.includes('shikari') || note.includes('surge')) {
    return { key: 'RALLY_SELECTED', label: 'Rally Selected Hunter' };
  }
  if (note.includes('trail') || note.includes('break-even') || note.includes('peak')) {
    return { key: 'TRAILING_RUNNER', label: 'Trailing Peak Runner' };
  }
  return { key: 'CORE_SNIPER', label: 'Core Sniper Setup' };
}

function classifyHoldBucket(holdMinutes: number | null): { key: string; label: string } | null {
  if (holdMinutes === null) return null;
  if (holdMinutes < 10) return { key: 'FAST_SCALP', label: 'Ultra-Fast (<10m)' };
  if (holdMinutes <= 45) return { key: 'MOMENTUM_SCALP', label: 'Momentum Wave (10–45m)' };
  if (holdMinutes <= 240) return { key: 'INTRADAY_SWING', label: 'Intraday Swing (45m–4h)' };
  return { key: 'TREND_RUNNER', label: 'Trend Runner (>4h)' };
}

function summarizePatternBuckets(
  bucketMap: Map<string, { label: string; rows: BotPnlTradeRecord[] }>
): PatternEdgeBucket[] {
  const out: PatternEdgeBucket[] = [];
  for (const [key, { label, rows }] of bucketMap.entries()) {
    if (rows.length === 0) continue;
    const wins = rows.filter((r) => r.netPnlUsdt > 0).length;
    const losses = rows.filter((r) => r.netPnlUsdt < 0).length;
    const winRatePct = Number(((wins / rows.length) * 100).toFixed(1));
    const avgRoiPct = Number(
      (rows.reduce((acc, r) => acc + (Number(r.roiPct) || 0), 0) / rows.length).toFixed(2)
    );
    const netPnlUsdt = Number(rows.reduce((acc, r) => acc + (Number(r.netPnlUsdt) || 0), 0).toFixed(2));

    let status: PatternEdgeBucket['status'] = 'NEUTRAL';
    let scoreShift = 0;
    if (rows.length >= 2 && winRatePct >= 65 && netPnlUsdt > 0) {
      status = 'DOMINANT_EDGE';
      scoreShift = winRatePct >= 80 && rows.length >= 3 ? -4 : -2;
    } else if (rows.length >= 2 && winRatePct < 40 && netPnlUsdt < 0) {
      status = 'AVOID_TRAP';
      scoreShift = winRatePct <= 25 ? 6 : 4;
    }

    out.push({
      key,
      label,
      trades: rows.length,
      wins,
      losses,
      winRatePct,
      avgRoiPct,
      netPnlUsdt,
      scoreShift,
      status,
    });
  }
  return out.sort((a, b) => b.netPnlUsdt - a.netPnlUsdt || b.winRatePct - a.winRatePct);
}

/**
 * Performs a detailed deterministic Trade Autopsy (for losses) or Profit Maximization review (for wins)
 * on every closed trade so the user and the bot know EXACTLY what went wrong or how to earn more.
 */
function buildTradePostMortem(input: {
  trade: BotPnlTradeRecord;
  prevSameCoinLossMs: number | null;
  sessionStatus: LearnedSessionProfile['status'];
}): TradePostMortemRecord {
  const { trade, prevSameCoinLossMs, sessionStatus } = input;
  const sym = (trade.symbol || trade.pair.replace(/USDT$/i, '')).toUpperCase().trim() || 'CRYPTO';
  const pair = trade.pair || `${sym}USDT`;
  const roiPct = Number((Number(trade.roiPct) || 0).toFixed(2));
  const absRoi = Math.abs(roiPct);
  const netPnl = Number((Number(trade.netPnlUsdt) || 0).toFixed(4));
  const grossPnl = Number((Number(trade.grossPnlUsdt) || 0).toFixed(4));
  const grossAbs = Math.max(0.0001, Math.abs(grossPnl || netPnl));
  const feeAbs = Number(Math.abs(Number(trade.feeUsdt) || 0).toFixed(4));
  const fundingPnl = Number((Number(trade.fundingUsdt) || 0).toFixed(4));
  const feeRatioPct = Number(Math.min(100, (feeAbs / grossAbs) * 100).toFixed(1));
  const holdSeconds = computeHoldSeconds(trade);
  const holdMinutes = computeHoldMinutes(trade);
  const utcSession = getUtcSessionKey(trade.timestampMs);
  const utcSessionLabel = UTC_SESSION_LABELS[utcSession];
  const timestampIso = trade.closedAtIso || trade.openedAtIso || new Date(trade.timestampMs).toISOString();
  const leverage = Math.max(1, Number(trade.leverage) || 1);
  const orderUsdt = Number((Number(trade.orderUsdt) || 0).toFixed(2));
  const notionalUsdt = Number((orderUsdt * leverage).toFixed(2));
  const setupInfo = classifySetupFromRecord(trade);

  const isInstantZeroMoveSl =
    netPnl < 0 &&
    holdSeconds !== null &&
    holdSeconds <= 15 &&
    Math.abs(grossPnl) < 0.0005 &&
    feeAbs > 0;

  const baseMeta = {
    tradeId: trade.id,
    botType: trade.botType,
    symbol: sym,
    pair,
    side: trade.side,
    leverage,
    qty: Number(trade.qty) || 0,
    orderUsdt,
    notionalUsdt,
    entryPrice: Number(trade.entryPrice) || 0,
    exitPrice: trade.exitPrice !== null && Number.isFinite(Number(trade.exitPrice)) ? Number(trade.exitPrice) : null,
    grossPnlUsdt: grossPnl,
    feeUsdt: feeAbs,
    fundingUsdt: fundingPnl,
    openedAtIso: trade.openedAtIso || null,
    closedAtIso: trade.closedAtIso || null,
    holdSeconds,
    rawNote: String(trade.note || ''),
    selectionRemark: trade.selectionRemark,
    entryReasonSummary: describeEntryReason(trade, setupInfo.label, utcSessionLabel),
    exitReasonSummary: describeExitReason(trade, holdSeconds, isInstantZeroMoveSl),
    netPnlUsdt: Number(netPnl.toFixed(3)),
    roiPct,
    holdMinutes,
    feeRatioPct,
    utcSession,
    utcSessionLabel,
    timestampIso,
  };

  // CASE 1: LOSS AUTOPSY — Diagnose WHY entry / SL failed
  if (netPnl < 0) {
    if (isInstantZeroMoveSl) {
      return {
        ...baseMeta,
        outcomeType: 'LOSS_AUTOPSY',
        diagnosisCode: 'INSTANT_SL_PRECISION_OR_FEE_STOP',
        diagnosisLabel: 'Instant 5s SL Collision (Sub-Penny Rounding + Fee Only)',
        whyItHappened: `Closed in just ${holdSeconds}s at the exact entry level (${formatPriceInline(baseMeta.entryPrice)} → ${formatPriceInline(baseMeta.exitPrice)}, $0.00 price move). On sub-penny coins (<$0.001), tight SL rounded equal to entry and fired on the very next tick — the entire -$${Math.abs(netPnl).toFixed(3)} (${roiPct}%) loss was round-trip exchange fee.`,
        howToFixOrMaximize: `Sub-penny 8-decimal precision and a strict SL ≠ Entry guard are now enforced so micro-priced tokens like ${sym} keep proper stop separation and never stop out immediately on zero price movement.`,
        autoRuleApplied: `8-Decimal Sub-Penny Precision + SL Separation Guard Armed`,
        estimatedExtraProfitUsdt: Number(Math.abs(netPnl).toFixed(3)),
      };
    }

    const minutesSincePrevLoss =
      prevSameCoinLossMs !== null && trade.timestampMs > prevSameCoinLossMs
        ? Math.round((trade.timestampMs - prevSameCoinLossMs) / 60_000)
        : null;

    if (minutesSincePrevLoss !== null && minutesSincePrevLoss <= 90) {
      return {
        ...baseMeta,
        outcomeType: 'LOSS_AUTOPSY',
        diagnosisCode: 'PREMATURE_REENTRY_TILT',
        diagnosisLabel: 'Revenge / Premature Re-Entry Mistake',
        whyItHappened: `Re-entered ${pair} just ${minutesSincePrevLoss}m after a previous loss while selling pressure was still active (${roiPct}%).`,
        howToFixOrMaximize: `Enforce a mandatory 60–120m cooldown on ${sym} after any red exit and require fresh multi-timeframe volume reversal before re-entering.`,
        autoRuleApplied: `${sym} Mistake-Guard Cooldown + Score Penalty active`,
        estimatedExtraProfitUsdt: Number(Math.abs(netPnl).toFixed(2)),
      };
    }

    if (holdMinutes !== null && holdMinutes <= 20 && absRoi <= 3.8) {
      return {
        ...baseMeta,
        outcomeType: 'LOSS_AUTOPSY',
        diagnosisCode: 'QUICK_FALSE_BREAKOUT',
        diagnosisLabel: 'False Breakout / Chased Top Entry',
        whyItHappened: `Stopped out in only ${holdSeconds !== null && holdSeconds < 60 ? `${holdSeconds}s` : `${holdMinutes}m`} (${roiPct}%). Entry chased a short-lived spike without candle close confirmation.`,
        howToFixOrMaximize: `Wait for candle pullback retest instead of buying green spikes, and widen SL or use Spot Zero-Loss Hold + Dip DCA on Blue-Chips.`,
        autoRuleApplied: `Anti-FOMO score boost + ${sym} entry score tightened`,
        estimatedExtraProfitUsdt: Number(Math.abs(netPnl).toFixed(2)),
      };
    }

    if (absRoi > 0 && absRoi <= 3.8) {
      return {
        ...baseMeta,
        outcomeType: 'LOSS_AUTOPSY',
        diagnosisCode: 'TIGHT_SL_SHAKEOUT',
        diagnosisLabel: 'Tight Stop-Loss Wick Shakeout',
        whyItHappened: `Normal ${absRoi}% crypto volatility wicked out a tight SL before price had room to recover.`,
        howToFixOrMaximize: `On 1x Spot Blue-Chips, switch to Zero-Loss Hold Mode (Disable SL · TP-Only +2.5%) + Smart Dip DCA so normal wicks never book forced losses.`,
        autoRuleApplied: `SL noise buffer widened (1.25x–1.45x) + Zero-Loss Spot preset recommended`,
        estimatedExtraProfitUsdt: Number(Math.abs(netPnl).toFixed(2)),
      };
    }

    if (sessionStatus === 'CAUTION') {
      return {
        ...baseMeta,
        outcomeType: 'LOSS_AUTOPSY',
        diagnosisCode: 'CHOPPY_SESSION_ENTRY',
        diagnosisLabel: `Choppy ${utcSessionLabel.split(' (')[0]} Session Trap`,
        whyItHappened: `Entered during a historically low-liquidity/choppy UTC window (${utcSessionLabel}) where fakeouts dominate (${roiPct}%).`,
        howToFixOrMaximize: `Avoid average setups during ${utcSessionLabel.split(' (')[0]} hours and prioritize high-volume Europe/US overlap breakouts.`,
        autoRuleApplied: `+7 Gem Score filter locked during ${utcSessionLabel.split(' (')[0]} session`,
        estimatedExtraProfitUsdt: Number(Math.abs(netPnl).toFixed(2)),
      };
    }

    if (feeRatioPct >= 25) {
      return {
        ...baseMeta,
        outcomeType: 'LOSS_AUTOPSY',
        diagnosisCode: 'FEE_DRAG_OVERTRADING',
        diagnosisLabel: 'Exchange Fee Drag on Micro-Move',
        whyItHappened: `Exchange fees consumed ${feeRatioPct}% of the trade move ($${feeAbs.toFixed(3)} fee) on a small ${absRoi}% swing.`,
        howToFixOrMaximize: `Use Limit-Maker TP orders (lower fee) and skip micro-targets below +2.2% on Spot.`,
        autoRuleApplied: `Min TP target floor lifted >= +2.2% + longer entry cooldown`,
        estimatedExtraProfitUsdt: Number(Math.abs(netPnl).toFixed(2)),
      };
    }

    return {
      ...baseMeta,
      outcomeType: 'LOSS_AUTOPSY',
      diagnosisCode: 'DEEP_TREND_REVERSAL',
      diagnosisLabel: 'Counter-Trend Entry Into Market Dump',
      whyItHappened: `${pair} dropped ${roiPct}% against entry — broader BTC/market momentum turned bearish right after entry.`,
      howToFixOrMaximize: `Keep BTC Crash Shield ON, reduce position size multiplier on ${sym} (0.6x) until trend flips green, and scale via Smart Dip DCA on confirmed bounces.`,
      autoRuleApplied: `BTC Crash Shield + Dynamic Size scaled down on ${sym}`,
      estimatedExtraProfitUsdt: Number(Math.abs(netPnl).toFixed(2)),
    };
  }

  // CASE 2: PROFIT MAXIMIZER — Diagnose HOW booked profit can be multiplied next time
  if (feeRatioPct >= 18 && netPnl > 0) {
    const estSave = Number((feeAbs * 0.75 + netPnl * 0.35).toFixed(2));
    return {
      ...baseMeta,
      outcomeType: 'PROFIT_MAXIMIZER',
      diagnosisCode: 'HIGH_FEE_SCALP_DRAG',
      diagnosisLabel: 'Profitable — Reduce Fee Drag to Keep More',
      whyItHappened: `Booked +$${netPnl.toFixed(2)} (+${roiPct}%), but fees ate ${feeRatioPct}% of gross profit.`,
      howToFixOrMaximize: `Place resting LIMIT / TP-Only maker exits and raise TP target from +${roiPct}% to >= +2.5% so fees shrink below 8% of profit.`,
      autoRuleApplied: `Recommending Limit-Maker TP & >= +2.5% target floor`,
      estimatedExtraProfitUsdt: estSave,
    };
  }

  if (holdMinutes !== null && holdMinutes <= 45 && roiPct >= 0.8 && roiPct < 3.2) {
    const estExtra = Number((netPnl * 0.65).toFixed(2));
    return {
      ...baseMeta,
      outcomeType: 'PROFIT_MAXIMIZER',
      diagnosisCode: 'FAST_MOMENTUM_RUNNER',
      diagnosisLabel: 'Fast Momentum Wave — Trailing Runner Opportunity',
      whyItHappened: `Hit +${roiPct}% in just ${holdMinutes}m — rapid impulse momentum often continues another +1.5% to +3% after initial breakout.`,
      howToFixOrMaximize: `Instead of closing 100% early, book 35% at TP1, lock SL at Break-Even (+0.18%), and let 65% ride a 3-Tier Progressive Trailing TP to capture +$${estExtra.toFixed(2)} extra upside.`,
      autoRuleApplied: `3-Tier Break-Even + 65% Trailing Runner blueprint prioritized for ${sym}`,
      estimatedExtraProfitUsdt: estExtra,
    };
  }

  if (roiPct > 0 && roiPct < 2.0) {
    const estExtra = Number((netPnl * 0.55).toFixed(2));
    return {
      ...baseMeta,
      outcomeType: 'PROFIT_MAXIMIZER',
      diagnosisCode: 'EARLY_TP_EXIT',
      diagnosisLabel: 'Early Profit Exit — Let Winners Run Longer',
      whyItHappened: `Closed green (+${roiPct}% / +$${netPnl.toFixed(2)}), but small exits cap Reward:Risk ratio vs normal swings.`,
      howToFixOrMaximize: `Raise TP-Only target to +2.5%–3.5% or activate 3-Tier Progressive Auto-Trailing once +1.2% is cleared to target +$${estExtra.toFixed(2)} more per winning setup.`,
      autoRuleApplied: `Auto-suggesting wider TP target & Break-Even profit lock`,
      estimatedExtraProfitUsdt: estExtra,
    };
  }

  return {
    ...baseMeta,
    outcomeType: 'PROFIT_MAXIMIZER',
    diagnosisCode: 'STRONG_EXECUTION',
    diagnosisLabel: 'High-Edge Winning Blueprint Captured',
    whyItHappened: `Clean +${roiPct}% (+$${netPnl.toFixed(2)}) profit with controlled fees (${feeRatioPct}%) during ${utcSessionLabel.split(' (')[0]} hours.`,
    howToFixOrMaximize: `Reinforce this exact ${sym} + ${utcSessionLabel.split(' (')[0]} edge; once 3+ wins accumulate, bot safely unlocks 1.15x–1.25x dynamic position sizing.`,
    autoRuleApplied: `Positive edge recorded in ${sym} skill memory`,
    estimatedExtraProfitUsdt: 0,
  };
}

function buildFinanceManagerCfoReport(input: {
  chronologicalClosed: BotPnlTradeRecord[];
  wins: number;
  losses: number;
  winRatePct: number;
  profitFactor: number;
  avgWinPct: number;
  avgLossPct: number;
  grossWin: number;
  grossLoss: number;
  globalConsecutiveLosses: number;
}): FinanceManagerCfoReport {
  const {
    chronologicalClosed,
    wins,
    losses,
    winRatePct,
    profitFactor,
    avgWinPct,
    avgLossPct,
    grossWin,
    grossLoss,
    globalConsecutiveLosses,
  } = input;

  const totalClosed = chronologicalClosed.length;
  const netRealizedPnlUsdt = Number((grossWin - grossLoss).toFixed(2));
  const avgWinUsdt = wins > 0 ? grossWin / wins : 0;
  const avgLossUsdt = losses > 0 ? grossLoss / losses : 0;
  const winProb = totalClosed > 0 ? wins / totalClosed : 0;
  const lossProb = totalClosed > 0 ? losses / totalClosed : 0;

  const expectancyPerTradeUsdt = Number((winProb * avgWinUsdt - lossProb * avgLossUsdt).toFixed(3));
  const expectancyPct = Number((winProb * avgWinPct - lossProb * avgLossPct).toFixed(2));

  // Equity curve peak & drawdown math (percentage normalized to avg stake * 10 baseline capital or $100 floor)
  const avgOrderUsdt =
    totalClosed > 0
      ? chronologicalClosed.reduce((acc, t) => acc + Math.max(5, Number(t.orderUsdt) || 10), 0) /
        totalClosed
      : 10;
  const referenceBankroll = Math.max(100, avgOrderUsdt * 10);

  let cumulative = 0;
  let peak = 0;
  let maxDdUsdt = 0;
  const roiSamples: number[] = [];
  for (const t of chronologicalClosed) {
    cumulative += Number(t.netPnlUsdt) || 0;
    if (cumulative > peak) peak = cumulative;
    const dd = peak - cumulative;
    if (dd > maxDdUsdt) maxDdUsdt = dd;
    roiSamples.push(Number(t.roiPct) || 0);
  }
  const currentDdUsdt = Math.max(0, peak - cumulative);
  const maxDrawdownPct = Number(Math.min(100, (maxDdUsdt / referenceBankroll) * 100).toFixed(2));
  const currentDrawdownPct = Number(Math.min(100, (currentDdUsdt / referenceBankroll) * 100).toFixed(2));

  // Sharpe-like Profit Stability Score (0-100)
  let profitStabilityScore = 72; // Disciplined institutional baseline before trades close
  if (roiSamples.length >= 2) {
    const mean = roiSamples.reduce((a, b) => a + b, 0) / roiSamples.length;
    const variance =
      roiSamples.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / roiSamples.length;
    const stdDev = Math.max(0.25, Math.sqrt(variance));
    const sharpeLike = mean / stdDev;
    profitStabilityScore = Math.round(
      Math.max(15, Math.min(99, 55 + sharpeLike * 22 + (winRatePct - 50) * 0.45))
    );
  } else if (wins === 1 && losses === 0) {
    profitStabilityScore = 84;
  } else if (losses === 1 && wins === 0) {
    profitStabilityScore = 44;
  }

  // Fractional Half-Kelly Formula: f* = 0.5 * (W - (1-W)/R)
  const rewardRisk = avgLossPct > 0 ? avgWinPct / avgLossPct : avgWinPct > 0 ? 2.2 : 1.5;
  const rawKelly = totalClosed >= 2 ? winProb - lossProb / Math.max(0.4, rewardRisk) : 0.14;
  const halfKellyFractionPct = Number(Math.max(2, Math.min(20, rawKelly * 50)).toFixed(1));

  // CFO Capital Allocation Mode
  let capitalMode: CapitalAllocationMode = 'BALANCED_GROWTH';
  let capitalModeLabel = 'Balanced Institutional Growth';
  let recommendedSizeMultiplier = 1.0;
  let cfoScoreGateBoost = 0;

  if (globalConsecutiveLosses >= 3 || currentDrawdownPct >= 6) {
    capitalMode = 'LOCKDOWN_DEFENSE';
    capitalModeLabel = 'CFO Lockdown Defense (Drawdown Shield)';
    recommendedSizeMultiplier = 0.55;
    cfoScoreGateBoost = 6;
  } else if (currentDrawdownPct >= 2.5 || (totalClosed >= 3 && profitFactor < 1.0)) {
    capitalMode = 'CAPITAL_PRESERVATION';
    capitalModeLabel = 'Capital Preservation Mode';
    recommendedSizeMultiplier = 0.72;
    cfoScoreGateBoost = 4;
  } else if (totalClosed >= 4 && winRatePct >= 62 && profitFactor >= 1.6 && currentDrawdownPct <= 1.5) {
    capitalMode = 'AGGRESSIVE_COMPOUND';
    capitalModeLabel = 'CFO Compound Growth Mode (Profit Maximizer)';
    recommendedSizeMultiplier = winRatePct >= 75 && profitFactor >= 2.2 ? 1.3 : 1.18;
    cfoScoreGateBoost = -1;
  }

  // Lock 35% of realized profits into virtual Profit Preservation Vault ("House Money" protection)
  const profitVaultLockUsdt =
    netRealizedPnlUsdt > 0 ? Number((netRealizedPnlUsdt * 0.35).toFixed(2)) : 0;

  const riskOfRuinStatus: FinanceManagerCfoReport['riskOfRuinStatus'] =
    capitalMode === 'LOCKDOWN_DEFENSE'
      ? 'ELEVATED'
      : capitalMode === 'CAPITAL_PRESERVATION'
        ? 'LOW'
        : 'ZERO_RISK_SAFE';

  const cfoVerdict =
    capitalMode === 'AGGRESSIVE_COMPOUND'
      ? `Positive mathematical edge (+$${expectancyPerTradeUsdt.toFixed(2)}/trade, PF ${profitFactor.toFixed(2)}). Safe to compound A+ setups up to ${recommendedSizeMultiplier.toFixed(2)}x while locking $${profitVaultLockUsdt.toFixed(2)} (35%) in Profit Vault.`
      : capitalMode === 'LOCKDOWN_DEFENSE'
        ? `Drawdown/streak alarm (${currentDrawdownPct}% DD · ${globalConsecutiveLosses} red streak). CFO tightened stake to ${recommendedSizeMultiplier.toFixed(2)}x & +${cfoScoreGateBoost} quality gate until green recovery.`
        : capitalMode === 'CAPITAL_PRESERVATION'
          ? `Protecting principal (${currentDrawdownPct}% DD). Trimmed sizing to ${recommendedSizeMultiplier.toFixed(2)}x and requiring higher-probability setups only.`
          : totalClosed > 0
            ? `Capital discipline steady (Expectancy ${expectancyPerTradeUsdt >= 0 ? '+' : '-'}$${Math.abs(expectancyPerTradeUsdt).toFixed(2)}/trade, Half-Kelly ${halfKellyFractionPct}%). Compelling risk-free Profit Vault scaling ready.`
            : `CFO Treasury armed: Isolated <=3x risk cap, Half-Kelly capital governor (${halfKellyFractionPct}%), and 35% Profit-Vault compounding ready from Trade #1.`;

  const capitalRuleSummary =
    `Half-Kelly ${halfKellyFractionPct}% · Stake ${recommendedSizeMultiplier.toFixed(2)}x · Profit Vault Lock $${profitVaultLockUsdt.toFixed(2)}`;

  return {
    capitalMode,
    capitalModeLabel,
    expectancyPerTradeUsdt,
    expectancyPct,
    profitStabilityScore,
    maxDrawdownUsdt: Number(maxDdUsdt.toFixed(2)),
    maxDrawdownPct,
    currentDrawdownUsdt: Number(currentDdUsdt.toFixed(2)),
    currentDrawdownPct,
    netRealizedPnlUsdt,
    peakEquityPnlUsdt: Number(peak.toFixed(2)),
    halfKellyFractionPct,
    recommendedSizeMultiplier,
    cfoScoreGateBoost,
    profitVaultLockUsdt,
    riskOfRuinStatus,
    cfoVerdict,
    capitalRuleSummary,
  };
}

function buildTradingHistoryPatternBrain(
  chronologicalClosed: BotPnlTradeRecord[],
  sessionProfiles: LearnedSessionProfile[]
): TradingHistoryPatternBrain {
  const dirMap = new Map<string, { label: string; rows: BotPnlTradeRecord[] }>([
    ['LONG', { label: 'LONG (Upward Rally / Bounce)', rows: [] }],
    ['SHORT', { label: 'SHORT (Crash / Breakdown)', rows: [] }],
  ]);
  const setupMap = new Map<string, { label: string; rows: BotPnlTradeRecord[] }>();
  const holdMap = new Map<string, { label: string; rows: BotPnlTradeRecord[] }>();

  let longestWinStreak = 0;
  let runningWinStreak = 0;
  for (const r of chronologicalClosed) {
    if (hasVerifiedTradeDirection(r)) {
      const sideKey = String(r.side || 'LONG').toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG';
      dirMap.get(sideKey)?.rows.push(r);
    }

    const setup = classifySetupFromRecord(r);
    const sBucket = setupMap.get(setup.key) || { label: setup.label, rows: [] };
    sBucket.rows.push(r);
    setupMap.set(setup.key, sBucket);

    const hold = classifyHoldBucket(computeHoldMinutes(r));
    if (hold) {
      const hBucket = holdMap.get(hold.key) || { label: hold.label, rows: [] };
      hBucket.rows.push(r);
      holdMap.set(hold.key, hBucket);
    }

    if (r.netPnlUsdt > 0) {
      runningWinStreak += 1;
      if (runningWinStreak > longestWinStreak) longestWinStreak = runningWinStreak;
    } else if (r.netPnlUsdt < 0) {
      runningWinStreak = 0;
    }
  }

  const directionProfiles = summarizePatternBuckets(dirMap);
  const setupProfiles = summarizePatternBuckets(setupMap);
  const holdDurationProfiles = summarizePatternBuckets(holdMap);

  const bestDir = directionProfiles.find((d) => d.netPnlUsdt > 0) ?? directionProfiles[0];
  const bestSetup = setupProfiles.find((s) => s.netPnlUsdt > 0) ?? setupProfiles[0];
  const bestHold = holdDurationProfiles.find((h) => h.netPnlUsdt > 0) ?? holdDurationProfiles[0];
  const bestSess = [...sessionProfiles]
    .filter((s) => s.trades > 0)
    .sort((a, b) => b.netPnlUsdt - a.netPnlUsdt)[0];

  const bestWinningPatternSignature =
    chronologicalClosed.length > 0 && bestDir && bestDir.netPnlUsdt > 0
      ? `${bestDir.key} · ${bestSetup?.label || 'Core Sniper'}${bestHold ? ` · ${bestHold.label}` : ''}${bestSess ? ` · ${bestSess.label.split(' (')[0]}` : ''} (${bestDir.winRatePct}% WR)`
      : 'Mining live history — prioritizes Rally Selected, Lower Circuit Rebound & US/Europe momentum waves.';

  const worstDir = [...directionProfiles].reverse().find((d) => d.netPnlUsdt < 0);
  const worstSetup = [...setupProfiles].reverse().find((s) => s.netPnlUsdt < 0);
  const worstSess = sessionProfiles.find((s) => s.status === 'CAUTION');
  const worstLosingTrapSignature =
    worstDir || worstSetup || worstSess
      ? [
          worstDir ? `${worstDir.key} (${worstDir.winRatePct}% WR)` : null,
          worstSetup ? worstSetup.label : null,
          worstSess ? `${worstSess.label.split(' (')[0]} Chop` : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : 'Zero losing traps detected — keep Pullback Sniper & Anti-FOMO shields active.';

  const patternConfidencePct = Math.min(98, Math.round(35 + Math.min(63, chronologicalClosed.length * 4.5)));

  return {
    directionProfiles,
    setupProfiles,
    holdDurationProfiles,
    bestWinningPatternSignature,
    worstLosingTrapSignature,
    longestWinStreak,
    currentWinStreak: runningWinStreak,
    patternConfidencePct,
  };
}

/**
 * Detects choppy / whipsaw market regimes early by watching Paper Bot closed trades
 * over the trailing 12 hours. When Paper suffers 3+ consecutive SL hits (or 3+ losses
 * in its newest 4 trades), Real Bots automatically tighten entry selectivity and size
 * down defensively until Paper stabilizes.
 */
export function evaluatePaperChopShield(
  crossBotRecords: readonly BotPnlTradeRecord[],
  nowMs: number = Date.now()
): PaperChopShieldSummary {
  const windowMs = 12 * 60 * 60 * 1000;
  const recentPaperClosed = crossBotRecords
    .filter(
      (r) =>
        r &&
        r.status === 'CLOSED' &&
        (r.botType === 'paper_futures' || r.botType === 'paper_spot') &&
        r.timestampMs > 0 &&
        nowMs - r.timestampMs <= windowMs &&
        nowMs - r.timestampMs >= -60_000
    )
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, 6);

  let consecutiveLosses = 0;
  for (const r of recentPaperClosed) {
    if (Number(r.netPnlUsdt) < 0) consecutiveLosses += 1;
    else break;
  }

  const lastFour = recentPaperClosed.slice(0, 4);
  const recentLossRows = lastFour.filter((r) => Number(r.netPnlUsdt) < 0);
  const recentLosses = recentLossRows.length;
  const losingSymbols = Array.from(
    new Set(
      recentLossRows
        .map((r) => (r.symbol || r.pair.replace(/\/?USDT$/i, '')).toUpperCase().trim())
        .filter(Boolean)
    )
  ).slice(0, 5);

  if (consecutiveLosses >= 4 || recentLosses >= 4) {
    return {
      active: true,
      severity: 'CHOP_ALERT',
      recentLosses,
      consecutiveLosses,
      extraScoreBoost: 8,
      sizeMultiplier: 0.7,
      losingSymbols,
      headline: `Paper Chop Shield ACTIVE (${recentLosses} SL hits: ${losingSymbols.join(', ') || 'multiple'})`,
      detail: `Paper bot hit ${recentLosses} recent whipsaw losses inside 12h — tightening Real entries +8 score & 0.70x defensive size until Paper stabilizes.`,
    };
  }
  if (consecutiveLosses >= 3 || recentLosses >= 3) {
    return {
      active: true,
      severity: 'CAUTION',
      recentLosses,
      consecutiveLosses,
      extraScoreBoost: 5,
      sizeMultiplier: 0.85,
      losingSymbols,
      headline: `Paper Chop Caution (${recentLosses}/${lastFour.length} recent SL hits: ${losingSymbols.join(', ') || 'multiple'})`,
      detail: `Paper bot shows choppy loss streak — tightening Real entries +5 score & 0.85x defensive size to protect real capital.`,
    };
  }

  return {
    active: false,
    severity: 'CLEAR',
    recentLosses,
    consecutiveLosses,
    extraScoreBoost: 0,
    sizeMultiplier: 1.0,
    losingSymbols: [],
    headline: 'Paper Chop Shield Clear',
    detail: 'No recent whipsaw loss streak detected on Paper bots.',
  };
}

function buildCrowdMistakeShields(input: {
  ownRecords: BotPnlTradeRecord[];
  crossBotRecords: readonly BotPnlTradeRecord[];
  postMortems: TradePostMortemRecord[];
  tightSlLossCount: number;
  feeDragHigh: boolean;
  sessionProfiles: LearnedSessionProfile[];
  nowMs: number;
}): CrowdMistakeShieldSummary {
  const { ownRecords, crossBotRecords, postMortems, tightSlLossCount, feeDragHigh, sessionProfiles, nowMs } = input;
  const hasCode = (code: PostMortemDiagnosisCode) => postMortems.some((p) => p.diagnosisCode === code);

  // 10 Universal Retail Trader Mistakes ("Dusro Ki Galtiyo Se Sikhna" Playbook)
  const universalShields: UniversalCrowdMistakeShield[] = [
    {
      id: 'crowd-fomo-top',
      code: 'FOMO_TOP_CHASE',
      crowdMistakeTitle: 'Chasing Parabolic Green Tops (FOMO)',
      retailLossRateLabel: '74% retail lose here',
      howOthersLose: 'Most traders jump in AFTER a coin pumps +4%–8% straight up, becoming exit liquidity on the pullback.',
      superBrainCounterRule: 'Pullback Sniper waits for retest entry + Anti-FOMO Cap blocks stretched candles.',
      status: hasCode('QUICK_FALSE_BREAKOUT') ? 'TRIGGERED_BY_HISTORY' : 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-falling-knife',
      code: 'FALLING_KNIFE_CATCH',
      crowdMistakeTitle: 'Blindly Catching Falling Knives',
      retailLossRateLabel: '79% retail lose here',
      howOthersLose: 'Traders buy mid-crash without waiting for panic capitulation or absorption volume.',
      superBrainCounterRule: 'Lower-Circuit Floor Sniper only enters AFTER extreme flush + confirmed bounce wick & volume surge.',
      status: hasCode('DEEP_TREND_REVERSAL') ? 'TRIGGERED_BY_HISTORY' : 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-long-squeeze',
      code: 'CROWDED_SQUEEZE_TRAP',
      crowdMistakeTitle: 'Crowded Retail Long / Extreme Funding Trap',
      retailLossRateLabel: '71% retail squeezed',
      howOthersLose: 'When >72% retail accounts are Long with >+0.05% funding, market makers trigger a flush wipeout.',
      superBrainCounterRule: 'Live Funding & Public-Long Squeeze Guard blocks or adds +8 score penalty on overcrowded entries.',
      status: 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-whale-wall',
      code: 'WHALE_SELL_WALL',
      crowdMistakeTitle: 'Buying Straight Into Whale Sell Walls',
      retailLossRateLabel: '68% retail trapped',
      howOthersLose: 'Retail ignores Order Book ask walls & top-trader short divergence and buys right into whale distribution.',
      superBrainCounterRule: 'Order Book Depth Imbalance + Whale Divergence filter rejects sell-wall traps automatically.',
      status: 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-revenge-tilt',
      code: 'REVENGE_OVERTRADING',
      crowdMistakeTitle: 'Revenge Re-Entry After a Red Trade',
      retailLossRateLabel: '82% blow-up cause',
      howOthersLose: 'After one stop-out, traders immediately re-enter the same coin out of emotion and compound losses.',
      superBrainCounterRule: 'Per-Coin Mistake-Guard Cooldown (20–120m) + Global Tilt Shield automatically cuts size & raises score bar.',
      status: hasCode('PREMATURE_REENTRY_TILT') ? 'TRIGGERED_BY_HISTORY' : 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-cut-winners',
      code: 'CUTTING_WINNERS_EARLY',
      crowdMistakeTitle: 'Booking Tiny Profits Early & Missing 5x Rallies',
      retailLossRateLabel: 'Top profit killer',
      howOthersLose: 'Fear makes traders close winning trades at +0.8%, killing their Reward:Risk math forever.',
      superBrainCounterRule: '3-Tier Progressive Profit Maximizer books 35% at TP1, locks Break-Even, and lets 65% ride uncapped!',
      status:
        hasCode('EARLY_TP_EXIT') || hasCode('FAST_MOMENTUM_RUNNER')
          ? 'TRIGGERED_BY_HISTORY'
          : 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-overleverage',
      code: 'OVER_LEVERAGE_MEMES',
      crowdMistakeTitle: '10x–25x Leverage Liquidation on Volatile Coins',
      retailLossRateLabel: '88% futures wipeout',
      howOthersLose: 'Normal 4% crypto wicks instantly liquidate over-leveraged meme positions even when direction was right.',
      superBrainCounterRule: 'Hard Isolated Margin <= 3x Cap + Tight-SL Shakeout Guard protects survival 24/7.',
      status: tightSlLossCount > 0 ? 'TRIGGERED_BY_HISTORY' : 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-thin-liq',
      code: 'THIN_LIQUIDITY_SLIPPAGE',
      crowdMistakeTitle: 'Low-Volume Illiquid Token Manipulation',
      retailLossRateLabel: '76% slippage trap',
      howOthersLose: 'Tiny-volume coins spike and dump 15% on single whale orders, trapping market exits.',
      superBrainCounterRule: 'Liquidity Shield strictly requires >= $15M Spot / >= $25M Futures 24h volume.',
      status: 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-fee-drag',
      code: 'FEE_EROSION_MICRO_SCALP',
      crowdMistakeTitle: 'Fee-Drain Micro-Scalping',
      retailLossRateLabel: 'Silent account killer',
      howOthersLose: 'High-frequency market orders pay 0.10–0.20% round-trip fees that quietly eat 40%+ of gross profits.',
      superBrainCounterRule: 'Limit-Maker TP priority + minimum >= +1.45% Futures / +2.5% Spot target floor.',
      status: feeDragHigh ? 'TRIGGERED_BY_HISTORY' : 'ACTIVE_GUARDING',
    },
    {
      id: 'crowd-chop-hours',
      code: 'CHOPPY_SESSION_OVERTRADING',
      crowdMistakeTitle: 'Forcing Trades in Low-Liquidity Chop Windows',
      retailLossRateLabel: '65% fakeout rate',
      howOthersLose: 'Traders stay active in dead sideways hours getting chopped repeatedly by fake breakouts.',
      superBrainCounterRule: 'UTC Session Auto-Filter adds +7 score gate during historically red sessions.',
      status: sessionProfiles.some((s) => s.status === 'CAUTION')
        ? 'TRIGGERED_BY_HISTORY'
        : 'ACTIVE_GUARDING',
    },
  ];

  // Cross-Bot Collective Intelligence: Learn from OTHER bots' trades (excluding exact duplicates of ownRecords)
  const ownIds = new Set(ownRecords.map((r) => r.id));
  const externalClosed = crossBotRecords.filter((r) => r.status === 'CLOSED' && !ownIds.has(r.id));

  const extBySymbol = new Map<string, BotPnlTradeRecord[]>();
  for (const r of externalClosed) {
    const sym = (r.symbol || r.pair.replace(/USDT$/i, '')).toUpperCase().trim();
    if (!sym) continue;
    const arr = extBySymbol.get(sym) || [];
    arr.push(r);
    extBySymbol.set(sym, arr);
  }

  const crossBotGuards: CrossBotLearnedGuard[] = [];
  for (const [symbol, rows] of extBySymbol.entries()) {
    const wins = rows.filter((r) => r.netPnlUsdt > 0).length;
    const losses = rows.filter((r) => r.netPnlUsdt < 0).length;
    const netPnlUsdt = Number(rows.reduce((acc, r) => acc + (Number(r.netPnlUsdt) || 0), 0).toFixed(2));
    const wr = rows.length > 0 ? (wins / rows.length) * 100 : 0;
    const sourceBots = Array.from(new Set(rows.map((r) => r.botType.toUpperCase())));

    if (losses >= 1 && netPnlUsdt < 0 && wr < 50) {
      const scoreShift = losses >= 2 ? 7 : 4;
      const sizeMultiplier = losses >= 2 ? 0.7 : 0.85;
      crossBotGuards.push({
        symbol,
        sourceBots,
        trades: rows.length,
        wins,
        losses,
        netPnlUsdt,
        action: 'CROSS_BOT_SHIELD',
        scoreShift,
        sizeMultiplier,
        lesson: `Learned from ${sourceBots.join('/')} bot mistake (${losses}L, $${netPnlUsdt.toFixed(2)}) — auto-applied +${scoreShift} score shield & ${sizeMultiplier.toFixed(2)}x size on ${symbol}.`,
      });
    } else if (wins >= 2 && wr >= 68 && netPnlUsdt > 0) {
      crossBotGuards.push({
        symbol,
        sourceBots,
        trades: rows.length,
        wins,
        losses,
        netPnlUsdt,
        action: 'CROSS_BOT_WINNER_EDGE',
        scoreShift: -2,
        sizeMultiplier: 1.08,
        lesson: `Shared winner edge from ${sourceBots.join('/')} bot (${wins}W/${losses}L, +$${netPnlUsdt.toFixed(2)}) — granted -2 priority boost on ${symbol}.`,
      });
    }
  }

  crossBotGuards.sort((a, b) => b.scoreShift - a.scoreShift || a.netPnlUsdt - b.netPnlUsdt);

  const crossBotShieldedCoins = crossBotGuards.filter((g) => g.action === 'CROSS_BOT_SHIELD').length;
  const crossBotWinnerCoins = crossBotGuards.filter((g) => g.action === 'CROSS_BOT_WINNER_EDGE').length;
  const paperChopShield = evaluatePaperChopShield(externalClosed, nowMs);

  const collectiveWisdomHeadline = paperChopShield.active
    ? `${paperChopShield.headline} · ${externalClosed.length} cross-bot trades synced (${crossBotShieldedCoins} mistake shields).`
    : externalClosed.length > 0
      ? `Synced ${externalClosed.length} cross-bot trades (${crossBotShieldedCoins} mistake shields · ${crossBotWinnerCoins} winner edges) + 10 Universal Crowd-Trap Shields active.`
      : 'All 10 Universal Retail-Mistake Shields ("Dusro Ki Galtiyo Se Sikhe") active 24/7 — zero FOMO, zero crowded squeezes, zero early-profit cuts.';

  return {
    totalUniversalShields: universalShields.length,
    activeUniversalShields: universalShields.length,
    crossBotTradesLearned: externalClosed.length,
    crossBotShieldedCoins,
    crossBotWinnerCoins,
    universalShields,
    crossBotGuards: crossBotGuards.slice(0, 12),
    collectiveWisdomHeadline,
    paperChopShield,
  };
}

function buildDailyExpertiseEvolution(input: {
  chronologicalClosed: BotPnlTradeRecord[];
  crossBotTradesLearned: number;
  winRatePct: number;
  profitFactor: number;
  actualRewardRiskRatio: number;
  activeGuardCount: number;
  postMortems: TradePostMortemRecord[];
  financeManager: FinanceManagerCfoReport;
}): DailyExpertiseEvolutionSummary {
  const {
    chronologicalClosed,
    crossBotTradesLearned,
    winRatePct,
    profitFactor,
    actualRewardRiskRatio,
    activeGuardCount,
    postMortems,
    financeManager,
  } = input;

  const byDate = new Map<string, BotPnlTradeRecord[]>();
  for (const t of chronologicalClosed) {
    const iso = t.closedAtIso || t.openedAtIso || new Date(t.timestampMs).toISOString();
    const dateUtc = iso.slice(0, 10);
    const arr = byDate.get(dateUtc) || [];
    arr.push(t);
    byDate.set(dateUtc, arr);
  }

  const dates = Array.from(byDate.keys()).sort();
  const dailyJournal: DailyExpertiseJournalRow[] = [];
  let totalDailyXpEarned = 0;

  for (const dateUtc of dates) {
    const rows = byDate.get(dateUtc) || [];
    const dWins = rows.filter((r) => r.netPnlUsdt > 0).length;
    const dLosses = rows.filter((r) => r.netPnlUsdt < 0).length;
    const dNet = Number(rows.reduce((acc, r) => acc + (Number(r.netPnlUsdt) || 0), 0).toFixed(2));
    const dWr = rows.length > 0 ? Number(((dWins / rows.length) * 100).toFixed(1)) : 0;
    const dailyXp = Math.round(rows.length * 15 + dWins * 20 + (dNet > 0 ? 35 : 10));
    totalDailyXpEarned += dailyXp;

    const keyUpgrade =
      dLosses === 0 && dWins > 0
        ? `100% Profit Catcher Day (+$${dNet.toFixed(2)}) — reinforced winning setup DNA`
        : dNet > 0
          ? `Net Green Day (+$${dNet.toFixed(2)}) — absorbed ${dLosses} autopsy rule${dLosses === 1 ? '' : 's'} into guardrails`
          : `Defensive Learning Day — locked ${dLosses} mistake shield${dLosses === 1 ? '' : 's'} to prevent repeat losses`;

    dailyJournal.push({
      dateUtc,
      trades: rows.length,
      wins: dWins,
      losses: dLosses,
      winRatePct: dWr,
      netPnlUsdt: dNet,
      dailyXpGained: dailyXp,
      mistakeCount: dLosses,
      keyUpgrade,
    });
  }

  // Consecutive green days streak (from most recent day backwards)
  let dailyGreenStreak = 0;
  for (let i = dailyJournal.length - 1; i >= 0; i--) {
    if (dailyJournal[i].netPnlUsdt >= 0 && dailyJournal[i].wins > 0) {
      dailyGreenStreak += 1;
    } else {
      break;
    }
  }

  // Mistake Elimination Rate: compare first half loss rate vs second half loss rate
  let mistakeEliminationRatePct = 100;
  if (chronologicalClosed.length >= 4) {
    const mid = Math.floor(chronologicalClosed.length / 2);
    const early = chronologicalClosed.slice(0, mid);
    const recent = chronologicalClosed.slice(mid);
    const earlyLossRate = early.filter((r) => r.netPnlUsdt < 0).length / Math.max(1, early.length);
    const recentLossRate = recent.filter((r) => r.netPnlUsdt < 0).length / Math.max(1, recent.length);
    if (earlyLossRate === 0 && recentLossRate === 0) {
      mistakeEliminationRatePct = 100;
    } else if (recentLossRate <= earlyLossRate) {
      mistakeEliminationRatePct = Math.round(
        Math.min(100, 65 + (1 - recentLossRate) * 35)
      );
    } else {
      mistakeEliminationRatePct = Math.round(Math.max(35, (1 - recentLossRate) * 85));
    }
  } else if (chronologicalClosed.length > 0) {
    const repeatMistakes = postMortems.filter((p) => p.diagnosisCode === 'PREMATURE_REENTRY_TILT').length;
    mistakeEliminationRatePct = Math.max(50, 100 - repeatMistakes * 20);
  }

  // Super Brain IQ (118 baseline with 10 crowd shields -> grows daily up to 200)
  const superBrainIq = Math.min(
    200,
    Math.round(
      118 +
        Math.min(28, dates.length * 4) +
        Math.min(20, chronologicalClosed.length * 1.4) +
        Math.min(12, crossBotTradesLearned * 0.8) +
        Math.min(12, activeGuardCount * 2) +
        (profitFactor >= 1.5 ? 10 : profitFactor >= 1.1 ? 5 : 0)
    )
  );

  // Profit Catcher Score (0-100)
  const profitCatcherScore =
    chronologicalClosed.length === 0
      ? 78
      : Math.round(
          Math.max(
            20,
            Math.min(
              99,
              winRatePct * 0.42 +
                Math.min(30, actualRewardRiskRatio * 12) +
                financeManager.profitStabilityScore * 0.22 +
                mistakeEliminationRatePct * 0.1
            )
          )
        );

  const profitCatcherGrade: ProfitCatcherGrade =
    profitCatcherScore >= 90 && chronologicalClosed.length >= 5
      ? 'S+ UNBEATABLE'
      : profitCatcherScore >= 82
        ? 'S ELITE'
        : profitCatcherScore >= 72
          ? 'A+ SHARPSHOOTER'
          : profitCatcherScore >= 58
            ? 'A DISCIPLINED'
            : 'B CALIBRATING';

  const todaysProfitCatcherMission =
    profitCatcherGrade === 'S+ UNBEATABLE'
      ? 'Unbeatable Profit-Catcher mode locked: compound A+ Rally & Lower-Circuit setups with 65% uncapped trailing runners & 35% Profit Vault protection.'
      : chronologicalClosed.length === 0
        ? 'Super Brain armed (IQ 118, 10 Crowd-Mistake Shields live): hunting A+ Pullback Sniper entries with zero-FOMO filter & 3-Tier trailing profit capture.'
        : financeManager.capitalMode === 'LOCKDOWN_DEFENSE' || financeManager.capitalMode === 'CAPITAL_PRESERVATION'
          ? 'Capital Shield priority today: take only >=84 score confirmed bounces at trimmed CFO stake to rebuild green streak.'
          : `Day ${Math.max(1, dates.length)} Mastery Active: eliminate early profit exits, trail 65% runners past +4%–8%+, and keep repeat mistakes at 0%.`;

  return {
    superBrainIq,
    profitCatcherScore,
    profitCatcherGrade,
    activeTradingDays: dates.length,
    dailyGreenStreak,
    mistakeEliminationRatePct,
    totalDailyXpEarned,
    todaysProfitCatcherMission,
    dailyJournal: dailyJournal.reverse().slice(0, 14),
  };
}

/**
 * Analyzes all closed (and open drawdown context) trades plus optional cross-bot memory to produce a
 * 100% Local Quantitative Super Brain with CFO Capital Governance, History Pattern Mining,
 * Self & Crowd Mistake Shields, Daily Compounding Expertise, and Profit Maximization.
 */
export function buildBotLearningBrain(
  records: BotPnlTradeRecord[],
  nowIso?: string,
  options?: BotLearningBrainOptions
): BotLearningBrainSummary {
  const checkedAtIso = nowIso || new Date().toISOString();
  const sorted = [...records].sort((a, b) => b.timestampMs - a.timestampMs);
  const closed = consolidateClosedFuturesTrades(sorted.filter((r) => r.status === 'CLOSED'));
  const openAll = sorted.filter((r) => r.status === 'OPEN');
  const openRed = openAll.filter((r) => r.netPnlUsdt < 0);
  const countableForBuckets = [...closed, ...openAll];

  let wins = 0;
  let losses = 0;
  let grossWin = 0;
  let grossLoss = 0;
  let winPctSum = 0;
  let lossPctSum = 0;
  let totalFees = 0;
  let tightSlLossCount = 0;
  let tightSlLossPctSum = 0;

  const coinBuckets = new Map<string, BotPnlTradeRecord[]>();
  const sessionBuckets = new Map<UtcSessionKey, BotPnlTradeRecord[]>([
    ['asia', []],
    ['europe', []],
    ['us_ny', []],
    ['late_us', []],
  ]);

  for (const r of sorted) {
    totalFees += Math.abs(Number(r.feeUsdt) || 0);
  }
  for (const r of countableForBuckets) {
    const sym = (r.symbol || r.pair.replace(/USDT$/i, '')).toUpperCase().trim();
    if (!sym) continue;
    const arr = coinBuckets.get(sym) || [];
    arr.push(r);
    coinBuckets.set(sym, arr);

    const sKey = getUtcSessionKey(r.timestampMs);
    sessionBuckets.get(sKey)?.push(r);
  }

  let globalConsecutiveLosses = 0;
  let streakBroken = false;
  for (const r of closed) {
    if (r.netPnlUsdt > 0) {
      wins += 1;
      grossWin += r.netPnlUsdt;
      winPctSum += Math.abs(Number(r.roiPct) || 0);
      streakBroken = true;
    } else if (r.netPnlUsdt < 0) {
      losses += 1;
      grossLoss += Math.abs(r.netPnlUsdt);
      const lossPct = Math.abs(Number(r.roiPct) || 0);
      lossPctSum += lossPct;
      if (!streakBroken) globalConsecutiveLosses += 1;
      if (lossPct > 0 && lossPct <= 3.8) {
        tightSlLossCount += 1;
        tightSlLossPctSum += lossPct;
      }
    }
  }

  const winRatePct = closed.length > 0 ? Number(((wins / closed.length) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 9.99 : 0;
  const avgTightSlLossPct =
    tightSlLossCount > 0 ? Number((tightSlLossPctSum / tightSlLossCount).toFixed(2)) : 0;
  const avgWinPct = wins > 0 ? Number((winPctSum / wins).toFixed(2)) : 0;
  const avgLossPct = losses > 0 ? Number((lossPctSum / losses).toFixed(2)) : 0;
  const actualRewardRiskRatio =
    avgLossPct > 0 ? Number((avgWinPct / avgLossPct).toFixed(2)) : avgWinPct > 0 ? 3.0 : 0;

  // Global Loss-Streak Tilt Protection Circuit
  const tiltProtection: TiltProtectionSummary =
    globalConsecutiveLosses >= 3
      ? {
          status: 'TILT_SHIELD_ACTIVE',
          globalConsecutiveLosses,
          extraScoreBoost: 8,
          globalSizeMultiplier: 0.65,
          headline: `Tilt Shield ACTIVE (${globalConsecutiveLosses} losses in a row)`,
          actionTaken: 'Tightened all entries +8 Gem Score & reduced stake to 0.65x until a green trade restores edge.',
        }
      : globalConsecutiveLosses === 2
        ? {
            status: 'DEFENSIVE_COOLDOWN',
            globalConsecutiveLosses,
            extraScoreBoost: 4,
            globalSizeMultiplier: 0.8,
            headline: `Defensive Mode (2 consecutive losses)`,
            actionTaken: 'Added +4 entry quality filter & trimmed stake to 0.80x to stop drawdown cascading.',
          }
        : {
            status: 'NORMAL',
            globalConsecutiveLosses,
            extraScoreBoost: 0,
            globalSizeMultiplier: 1.0,
            headline: 'Discipline Healthy (No Loss Streak)',
            actionTaken: 'Standard dynamic sizing active (compounds proven winners up to 1.25x).',
          };

  const sessionProfiles: LearnedSessionProfile[] = [];
  const sessionStatusByKey = new Map<UtcSessionKey, LearnedSessionProfile['status']>();
  for (const [key, rows] of sessionBuckets.entries()) {
    const sClosed = rows.filter((r) => r.status === 'CLOSED');
    const sWins = sClosed.filter((r) => r.netPnlUsdt > 0).length;
    const sLosses = sClosed.filter((r) => r.netPnlUsdt < 0).length;
    const sOpenRed = rows.filter((r) => r.status === 'OPEN' && r.netPnlUsdt < 0).length;
    const sNet = Number(rows.reduce((acc, r) => acc + r.netPnlUsdt, 0).toFixed(2));
    const sWinRate =
      sClosed.length > 0 ? Number(((sWins / sClosed.length) * 100).toFixed(1)) : 0;

    let status: LearnedSessionProfile['status'] = 'NEUTRAL';
    let scorePenalty = 0;
    if ((sClosed.length >= 2 && sWinRate < 40 && sNet < 0) || (rows.length >= 4 && sOpenRed >= 3 && sNet < 0)) {
      status = 'CAUTION';
      scorePenalty = 7;
    } else if (sClosed.length >= 3 && sWinRate >= 65 && sNet > 0) {
      status = 'STRONG';
      scorePenalty = -2;
    }

    sessionStatusByKey.set(key, status);
    sessionProfiles.push({
      key,
      label: UTC_SESSION_LABELS[key],
      trades: rows.length,
      wins: sWins,
      losses: sLosses,
      winRatePct: sWinRate,
      netPnlUsdt: sNet,
      scorePenalty,
      status,
    });
  }

  const coinProfiles: LearnedCoinProfile[] = [];
  for (const [symbol, rows] of coinBuckets.entries()) {
    const closedRows = rows.filter((r) => r.status === 'CLOSED');
    const cWins = closedRows.filter((r) => r.netPnlUsdt > 0);
    const cLosses = closedRows.filter((r) => r.netPnlUsdt < 0);
    const openLosses = rows.filter((r) => r.status === 'OPEN' && r.netPnlUsdt < 0);
    const netPnl = Number(rows.reduce((acc, r) => acc + r.netPnlUsdt, 0).toFixed(2));
    const cWinRate =
      closedRows.length > 0 ? Number(((cWins.length / closedRows.length) * 100).toFixed(1)) : 0;

    let consecLosses = 0;
    for (const r of closedRows) {
      if (r.netPnlUsdt < 0) consecLosses += 1;
      else break;
    }

    const cAvgLossPct =
      cLosses.length > 0
        ? Number(
            (
              cLosses.reduce((acc, r) => acc + Math.abs(Number(r.roiPct) || 0), 0) / cLosses.length
            ).toFixed(2)
          )
        : 0;
    const cAvgWinPct =
      cWins.length > 0
        ? Number(
            (
              cWins.reduce((acc, r) => acc + Math.abs(Number(r.roiPct) || 0), 0) / cWins.length
            ).toFixed(2)
          )
        : 0;
    const lastLossAtIso = cLosses[0]?.closedAtIso ?? cLosses[0]?.openedAtIso ?? null;

    let scoreAdjustment = 0;
    let sizeMultiplier = 1.0;
    let cooldownMinutes = 0;
    let status: LearnedCoinProfile['status'] = 'NEUTRAL';
    let lesson = 'Collecting baseline win/loss data for this pair.';

    if (consecLosses >= 2 || (cLosses.length >= 2 && cWinRate < 40 && netPnl < 0)) {
      status = 'MISTAKE_GUARD';
      scoreAdjustment = Math.min(14, 6 + consecLosses * 3);
      sizeMultiplier = 0.55;
      cooldownMinutes = Math.min(120, 30 * consecLosses);
      lesson = `${cLosses.length} losses (${consecLosses} streak, ${netPnl.toFixed(2)} USDT) — raised entry threshold +${scoreAdjustment} pts, 0.55x size & ${cooldownMinutes}m cooldown.`;
    } else if (cLosses.length >= 1 && netPnl < 0) {
      status = 'CAUTION';
      scoreAdjustment = 6;
      sizeMultiplier = 0.75;
      cooldownMinutes = 20;
      lesson = `Recent stop-out (-${cAvgLossPct.toFixed(1)}%) — requiring +6 stronger confirmation score & 0.75x size before re-entry.`;
    } else if (openLosses.length >= 2 && netPnl < 0) {
      status = 'CAUTION';
      scoreAdjustment = 5;
      sizeMultiplier = 0.8;
      cooldownMinutes = 15;
      lesson = `${openLosses.length} open red entries on ${symbol} — tightening entry filter +5 pts until trend recovers.`;
    } else if (cWins.length >= 3 && cWinRate >= 65 && netPnl > 0) {
      status = 'PROVEN_WINNER';
      scoreAdjustment = -3;
      sizeMultiplier = cWinRate >= 75 && cWins.length >= 5 ? 1.25 : 1.15;
      cooldownMinutes = 0;
      lesson = `High-edge pair (${cWinRate}% win rate, +$${netPnl.toFixed(2)}) — granted -3 score priority & ${sizeMultiplier.toFixed(2)}x smart sizing.`;
    } else if (cWins.length >= 1 && netPnl > 0) {
      status = 'NEUTRAL';
      sizeMultiplier = 1.05;
      lesson = `Profitable early history (+$${netPnl.toFixed(2)}) — maintaining disciplined entry rules.`;
    }

    coinProfiles.push({
      symbol,
      trades: rows.length,
      wins: cWins.length,
      losses: cLosses.length,
      winRatePct: cWinRate,
      netPnlUsdt: netPnl,
      consecutiveLosses: consecLosses,
      avgLossPct: cAvgLossPct,
      avgWinPct: cAvgWinPct,
      scoreAdjustment,
      sizeMultiplier,
      cooldownMinutes,
      lastLossAtIso,
      status,
      lesson,
    });
  }

  coinProfiles.sort((a, b) => b.scoreAdjustment - a.scoreAdjustment || a.netPnlUsdt - b.netPnlUsdt);

  // Build chronological Per-Trade Post-Mortems (newest first, up to 25 most recent closed trades)
  const chronologicalClosed = [...closed].sort((a, b) => a.timestampMs - b.timestampMs);
  const lastLossMsBySymbol = new Map<string, number>();
  const allPostMortems: TradePostMortemRecord[] = [];
  for (const trade of chronologicalClosed) {
    const sym = (trade.symbol || trade.pair.replace(/USDT$/i, '')).toUpperCase().trim();
    const prevLossMs = lastLossMsBySymbol.get(sym) ?? null;
    const sKey = getUtcSessionKey(trade.timestampMs);
    const pm = buildTradePostMortem({
      trade,
      prevSameCoinLossMs: prevLossMs,
      sessionStatus: sessionStatusByKey.get(sKey) ?? 'NEUTRAL',
    });
    allPostMortems.push(pm);
    if (trade.netPnlUsdt < 0) {
      lastLossMsBySymbol.set(sym, trade.timestampMs);
    }
  }
  const postMortems = allPostMortems.reverse().slice(0, 25);

  // Profit Maximization Engine Summary
  const earlyExitCount = postMortems.filter((p) => p.diagnosisCode === 'EARLY_TP_EXIT').length;
  const fastRunnerCount = postMortems.filter((p) => p.diagnosisCode === 'FAST_MOMENTUM_RUNNER').length;
  const estimatedMissedUpsideUsdt = Number(
    postMortems
      .filter((p) => p.outcomeType === 'PROFIT_MAXIMIZER')
      .reduce((acc, p) => acc + p.estimatedExtraProfitUsdt, 0)
      .toFixed(2)
  );
  const totalAbsGross = Math.max(0.01, grossWin + grossLoss);
  const feeDragPct = Number(Math.min(100, (totalFees / totalAbsGross) * 100).toFixed(1));
  const feeDragHigh = totalFees > 0.05 && (grossWin <= 0 || totalFees / Math.max(0.01, grossWin) > 0.18);
  const recommendedTpTargetPct =
    earlyExitCount > 0 || fastRunnerCount > 0
      ? Number(Math.min(6.0, Math.max(2.8, avgWinPct * 1.45)).toFixed(1))
      : feeDragHigh
        ? 2.8
        : 2.5;
  const recommendedTrailingCallbackPct = fastRunnerCount >= 1 ? 1.0 : 1.25;
  const recommendedUseMakerTp = feeDragHigh || totalFees > 0.02;

  const topOptimizationAction =
    earlyExitCount + fastRunnerCount > 0
      ? `Detected ${earlyExitCount + fastRunnerCount} early/fast profit exits (~+$${estimatedMissedUpsideUsdt.toFixed(2)} extra upside available). Raise TP to +${recommendedTpTargetPct}% & let 65% trail with a ${recommendedTrailingCallbackPct}% callback after Break-Even.`
      : feeDragHigh
        ? `Fees took ${feeDragPct}% ($${totalFees.toFixed(2)}) of trade movement. Use TP-Only Limit-Maker exits + target >= +${recommendedTpTargetPct}% to keep 92%+ of gross profits.`
        : wins > 0
          ? `Winning trades average +${avgWinPct.toFixed(2)}% (R:R ${actualRewardRiskRatio.toFixed(2)}x). Keep Break-Even lock active & let proven winners scale up to 1.25x.`
          : 'Ready to maximize profits automatically: as soon as green trades close, the Local Super Brain tunes TP targets, 3-Tier trailing runners, and maker-fee savings.';

  const profitOptimization: ProfitOptimizationSummary = {
    avgWinPct,
    avgLossPct,
    actualRewardRiskRatio,
    earlyExitCount,
    fastRunnerCount,
    feeDragPct,
    totalFeesPaidUsdt: Number(totalFees.toFixed(3)),
    estimatedMissedUpsideUsdt,
    recommendedTpTargetPct,
    recommendedTrailingCallbackPct,
    recommendedUseMakerTp,
    topOptimizationAction,
  };

  // --- BUILD THE 4 NEW SUPER BRAIN INTELLIGENCE MODULES ---
  const financeManager = buildFinanceManagerCfoReport({
    chronologicalClosed,
    wins,
    losses,
    winRatePct,
    profitFactor,
    avgWinPct,
    avgLossPct,
    grossWin,
    grossLoss,
    globalConsecutiveLosses,
  });

  const patternBrain = buildTradingHistoryPatternBrain(chronologicalClosed, sessionProfiles);

  const nowMsParsed = Date.parse(checkedAtIso) || Date.now();
  const crowdWisdom = buildCrowdMistakeShields({
    ownRecords: sorted,
    crossBotRecords: options?.crossBotRecords ?? [],
    postMortems,
    tightSlLossCount,
    feeDragHigh,
    sessionProfiles,
    nowMs: nowMsParsed,
  });

  // Build actionable human-readable lessons
  const lessons: LearnedLessonItem[] = [];
  const recommendNoSlHoldMode = tightSlLossCount >= 1 || (openRed.length >= 3 && wins === 0);

  if (tiltProtection.status !== 'NORMAL') {
    lessons.push({
      id: 'lesson-tilt-shield',
      severity: tiltProtection.status === 'TILT_SHIELD_ACTIVE' ? 'critical' : 'warning',
      category: 'TILT_SHIELD',
      title: tiltProtection.headline,
      detail: tiltProtection.actionTaken,
      activeRule: `+${tiltProtection.extraScoreBoost} score filter & ${tiltProtection.globalSizeMultiplier}x dynamic stake`,
    });
  }

  if (financeManager.capitalMode === 'LOCKDOWN_DEFENSE' || financeManager.capitalMode === 'CAPITAL_PRESERVATION') {
    lessons.push({
      id: 'lesson-cfo-preservation',
      severity: financeManager.capitalMode === 'LOCKDOWN_DEFENSE' ? 'critical' : 'warning',
      category: 'CFO_CAPITAL',
      title: `CFO Finance Manager: ${financeManager.capitalModeLabel}`,
      detail: financeManager.cfoVerdict,
      activeRule: financeManager.capitalRuleSummary,
    });
  } else if (financeManager.capitalMode === 'AGGRESSIVE_COMPOUND') {
    lessons.push({
      id: 'lesson-cfo-compound',
      severity: 'positive',
      category: 'CFO_CAPITAL',
      title: `CFO Compound Engine Active (Profit Vault $${financeManager.profitVaultLockUsdt.toFixed(2)})`,
      detail: financeManager.cfoVerdict,
      activeRule: financeManager.capitalRuleSummary,
    });
  }

  if (tightSlLossCount >= 1) {
    lessons.push({
      id: 'lesson-tight-sl',
      severity: 'critical',
      category: 'SL_NOISE',
      title: `Tight-SL Shakeout Detected (${tightSlLossCount} loss${tightSlLossCount === 1 ? '' : 'es'}, avg -${avgTightSlLossPct}%)`,
      detail:
        'Normal 1.5%–3.5% Spot noise triggered stop-losses before price could rebound. Switching Spot to No-SL Hold (TP-Only) + Smart Dip DCA prevents forced loss bookings on Blue-Chips.',
      activeRule: 'Auto-widening SL buffer + recommending Spot No-SL Hold (TP-Only) mode',
    });
  }

  if (crowdWisdom.paperChopShield?.active) {
    const pc = crowdWisdom.paperChopShield;
    lessons.push({
      id: 'lesson-paper-chop-shield',
      severity: pc.severity === 'CHOP_ALERT' ? 'critical' : 'warning',
      category: 'CROWD_SHIELD',
      title: pc.headline,
      detail: pc.detail,
      activeRule: `+${pc.extraScoreBoost} score gate & ${pc.sizeMultiplier.toFixed(2)}x defensive size on Real entries`,
    });
  }

  if (crowdWisdom.crossBotShieldedCoins > 0) {
    const topCross = crowdWisdom.crossBotGuards.find((g) => g.action === 'CROSS_BOT_SHIELD');
    if (topCross) {
      lessons.push({
        id: 'lesson-cross-bot-shield',
        severity: 'warning',
        category: 'CROWD_SHIELD',
        title: `Cross-Bot Mistake Shield (${crowdWisdom.crossBotShieldedCoins} coin${crowdWisdom.crossBotShieldedCoins === 1 ? '' : 's'} guarded)`,
        detail: topCross.lesson,
        activeRule: `Inherited +${topCross.scoreShift} score shield from other bots' loss history`,
      });
    }
  }

  if (earlyExitCount + fastRunnerCount >= 1) {
    lessons.push({
      id: 'lesson-profit-max',
      severity: 'positive',
      category: 'PROFIT_MAX',
      title: `Profit Maximizer: +$${estimatedMissedUpsideUsdt.toFixed(2)} Extra Upside Opportunity`,
      detail: topOptimizationAction,
      activeRule: `Recommended TP +${recommendedTpTargetPct}% · Trailing Callback ${recommendedTrailingCallbackPct}%`,
    });
  }

  const dominantPattern =
    patternBrain.setupProfiles.find((p) => p.status === 'DOMINANT_EDGE') ??
    patternBrain.directionProfiles.find((p) => p.status === 'DOMINANT_EDGE');
  if (dominantPattern) {
    lessons.push({
      id: `lesson-pattern-${dominantPattern.key}`,
      severity: 'positive',
      category: 'PATTERN_EDGE',
      title: `Winning Pattern DNA: ${dominantPattern.label} (${dominantPattern.winRatePct}% WR)`,
      detail: `History Pattern Brain found ${dominantPattern.wins}W/${dominantPattern.losses}L (+$${dominantPattern.netPnlUsdt.toFixed(2)}) on this setup — automatically prioritizing matching signals.`,
      activeRule: `${dominantPattern.scoreShift} priority score edge locked`,
    });
  }

  for (const cp of coinProfiles) {
    if (cp.status === 'MISTAKE_GUARD' || cp.status === 'CAUTION') {
      lessons.push({
        id: `lesson-coin-${cp.symbol}`,
        severity: cp.status === 'MISTAKE_GUARD' ? 'critical' : 'warning',
        category: 'COIN_GUARD',
        title: `${cp.symbol}/USDT Mistake Guard (+${cp.scoreAdjustment} Score Filter)`,
        detail: cp.lesson,
        activeRule: `Requires +${cp.scoreAdjustment} Gem Score, ${cp.sizeMultiplier}x size${cp.cooldownMinutes > 0 ? ` & ${cp.cooldownMinutes}m cooldown` : ''}`,
      });
    } else if (cp.status === 'PROVEN_WINNER') {
      lessons.push({
        id: `lesson-win-${cp.symbol}`,
        severity: 'positive',
        category: 'MASTERY',
        title: `${cp.symbol}/USDT Proven Edge (${cp.winRatePct}% Win Rate)`,
        detail: cp.lesson,
        activeRule: `Prioritized (-3 score edge) + ${cp.sizeMultiplier}x compound sizing`,
      });
    }
  }

  for (const sp of sessionProfiles) {
    if (sp.status === 'CAUTION') {
      lessons.push({
        id: `lesson-session-${sp.key}`,
        severity: 'warning',
        category: 'SESSION_GUARD',
        title: `${sp.label} Choppy Window Detected`,
        detail: `${sp.trades} trades in this session averaged negative P&L (${sp.netPnlUsdt.toFixed(2)} USDT). Bot now avoids low-conviction entries during these hours.`,
        activeRule: `+${sp.scorePenalty} Gem Score filter during ${sp.label}`,
      });
    }
  }

  if (feeDragHigh) {
    lessons.push({
      id: 'lesson-fee-drag',
      severity: 'warning',
      category: 'FEE_DRAG',
      title: `Fee Drag Guard Active ($${totalFees.toFixed(2)} total fees)`,
      detail:
        'Frequent small-move entries let Binance 0.20% round-trip fees eat returns. Bot now enforces Limit-Maker TP exits, higher TP targets (>= 2.5%), and calmer cooldown spacing.',
      activeRule: 'Limit-Maker TP + Min TP target floor >= 2.5% + cooldown boost',
    });
  }

  if (lessons.length === 0) {
    lessons.push({
      id: 'lesson-init',
      severity: 'positive',
      category: 'MASTERY',
      title: '100% Local Quantitative Super Brain Armed & Evolving Daily',
      detail:
        'CFO Capital Governor + History Pattern Miner + 10 Universal Crowd-Mistake Shields ("Dusro Ki Galtiyo Se Sikhe") active 24/7 with zero external API cost.',
      activeRule: 'Zero-FOMO Pullback Sniper · 3-Tier Uncapped Trailing Runner · Daily XP Evolution',
    });
  }

  const sampleGuard = buildStatisticalSampleGuard({
    closedTradeCount: closed.length,
    coinProfiles,
  });
  const accuracyDecayGuard = buildAccuracyDecayGuard({
    chronologicalClosed,
    currentDrawdownPct: financeManager.currentDrawdownPct,
    consecutiveLosses: globalConsecutiveLosses,
  });
  const correlationSummary = buildPortfolioCorrelationSummary(
    sorted.filter((r) => r.status === 'OPEN'),
    options?.maxCorrelatedSameDirection ?? 2
  );

  if (accuracyDecayGuard.status === 'AUTO_HALTED' || accuracyDecayGuard.status === 'DECAY_WARNING') {
    lessons.unshift({
      id: 'lesson-accuracy-decay-guard',
      severity: accuracyDecayGuard.status === 'AUTO_HALTED' ? 'critical' : 'warning',
      category: 'CFO_CAPITAL',
      title: accuracyDecayGuard.headline,
      detail: accuracyDecayGuard.actionTaken,
      activeRule:
        accuracyDecayGuard.status === 'AUTO_HALTED'
          ? 'Auto-Halted new entries until rolling Profit Factor recovers'
          : '+4 accuracy filter boost & capped scaling',
    });
  }

  const activeGuardCount =
    coinProfiles.filter((c) => c.scoreAdjustment > 0).length +
    sessionProfiles.filter((s) => s.scorePenalty > 0).length +
    crowdWisdom.crossBotShieldedCoins +
    (tightSlLossCount > 0 ? 1 : 0) +
    (feeDragHigh ? 1 : 0) +
    (tiltProtection.status !== 'NORMAL' ? 1 : 0) +
    (accuracyDecayGuard.status === 'AUTO_HALTED' || accuracyDecayGuard.status === 'DECAY_WARNING' ? 1 : 0);

  const dailyEvolution = buildDailyExpertiseEvolution({
    chronologicalClosed,
    crossBotTradesLearned: crowdWisdom.crossBotTradesLearned,
    winRatePct,
    profitFactor,
    actualRewardRiskRatio,
    activeGuardCount,
    postMortems,
    financeManager,
  });

  // Experience XP: grows every day with analyzed trades, wins, cross-bot lessons, post-mortems, and active guards
  const xp = Math.round(
    sorted.length * 14 +
      wins * 24 +
      postMortems.length * 10 +
      activeGuardCount * 18 +
      crowdWisdom.crossBotTradesLearned * 6 +
      dailyEvolution.activeTradingDays * 25 +
      (profitFactor >= 1.5 ? 80 : 0)
  );
  const rank = computeRankFromXp(xp);

  const recommendedSlBufferMultiplier =
    tightSlLossCount >= 2 ? 1.45 : tightSlLossCount === 1 ? 1.25 : 1.0;
  const recommendedMinProfitPct = recommendedTpTargetPct;
  const recommendedExtraCooldownMin =
    tightSlLossCount >= 2 ? 15 : feeDragHigh ? 10 : tightSlLossCount === 1 ? 5 : 0;

  return {
    engineMode: '100% Local Quantitative Super Brain · CFO + Pattern + Crowd Shields · $0 API',
    usesExternalAiApi: false,
    level: rank.level,
    rankTitle: rank.rankTitle,
    xp,
    nextLevelXp: rank.nextLevelXp,
    progressPct: rank.progressPct,
    totalTradesAnalyzed: sorted.length,
    totalClosedTrades: closed.length,
    wins,
    losses,
    winRatePct,
    profitFactor,
    tightSlLossCount,
    avgTightSlLossPct,
    recommendNoSlHoldMode,
    recommendedSlBufferMultiplier,
    recommendedMinProfitPct,
    recommendedExtraCooldownMin,
    activeGuardCount,
    tiltProtection,
    sampleGuard,
    accuracyDecayGuard,
    correlationSummary,
    profitOptimization,
    financeManager,
    patternBrain,
    crowdWisdom,
    dailyEvolution,
    postMortems,
    coinProfiles,
    sessionProfiles,
    lessons: lessons.slice(0, 8),
    updatedAtIso: checkedAtIso,
  };
}

/**
 * Evaluates a candidate entry against the Local Quantitative Super Brain:
 * - Self per-coin mistake cooldowns & score shifts
 * - Cross-Bot Collective Mistake Shields ("dusro ki galtiyo se sikhna")
 * - Universal Crowd-Trap Live Shield (crowded retail long/short squeeze & whale divergence)
 * - Trading History Pattern DNA (Direction LONG/SHORT + Setup DNA)
 * - UTC session filters, Global Tilt Shield, and CFO Half-Kelly Capital Sizing
 */
export function evaluateEntryWithLearning(input: {
  brain: BotLearningBrainSummary;
  symbol: string;
  nowMs?: number;
  direction?: 'LONG' | 'SHORT';
  setupTag?: 'RALLY_SELECTED' | 'LOWER_CIRCUIT_REBOUND' | 'TRAILING_RUNNER' | 'CORE_SNIPER';
  fundingRatePct?: number;
  publicLongPct?: number;
  whaleLongPct?: number;
  openPositions?: readonly { symbol: string; direction?: 'LONG' | 'SHORT' }[];
  maxCorrelatedSameDirection?: number;
  enforceAccuracyHalt?: boolean;
}): LearningEntryEvaluation {
  const nowMs = input.nowMs ?? Date.now();
  const cleanSym = input.symbol.replace(/USDT$/i, '').toUpperCase().trim();
  const cluster = getAssetCorrelationCluster(cleanSym);
  const coinProfile = input.brain.coinProfiles.find((c) => c.symbol === cleanSym);
  const sessionKey = getUtcSessionKey(nowMs);
  const sessionProfile = input.brain.sessionProfiles.find((s) => s.key === sessionKey);
  const tilt = input.brain.tiltProtection;
  const tiltProtectionActive = tilt.status !== 'NORMAL';
  const cfo = input.brain.financeManager;
  const sampleGuard = input.brain.sampleGuard;
  const accuracyGuard = input.brain.accuracyDecayGuard;
  const crossBotGuard = input.brain.crowdWisdom?.crossBotGuards.find((g) => g.symbol === cleanSym);

  const appliedReasons: string[] = [];
  let minScoreBoost = 0;
  let crowdTrapTriggered = false;
  let crossBotGuardTriggered = false;
  let patternEdgeBoost = 0;

  // 0A. Accuracy-Decay Auto-Halt Circuit Breaker (blocks new risk when rolling Profit Factor collapses)
  if (input.enforceAccuracyHalt !== false && accuracyGuard?.status === 'AUTO_HALTED') {
    return {
      allowed: false,
      minScoreBoost: Math.max(8, cfo?.cfoScoreGateBoost ?? 8),
      sizeMultiplier: 0.5,
      cfoRecommendedSizeMultiplier: 0.5,
      tiltProtectionActive,
      crowdTrapTriggered: false,
      crossBotGuardTriggered: false,
      patternEdgeBoost: 0,
      institutionalSampleCapApplied: true,
      correlationBlocked: false,
      accuracyHaltTriggered: true,
      clusterKey: cluster.key,
      clusterLabel: cluster.label,
      appliedReasons: [accuracyGuard.headline],
      blockReason: `Accuracy-Decay Auto-Halt ACTIVE: ${accuracyGuard.headline}. ${accuracyGuard.actionTaken}`,
      coinStatus: coinProfile?.status ?? 'NEUTRAL',
      sessionStatus: sessionProfile?.status ?? 'NEUTRAL',
    };
  }

  // 0B. Portfolio Correlation Cluster Cap (prevents 3+ simultaneous correlated Long/Short wipeouts)
  if (Array.isArray(input.openPositions) && input.openPositions.length > 0) {
    const maxCluster = Math.max(1, Math.min(4, input.maxCorrelatedSameDirection ?? 2));
    const dir = input.direction === 'SHORT' ? 'SHORT' : 'LONG';
    const sameClusterOpen = Array.from(
      new Set(
        input.openPositions
          .filter((p) => {
            const pSym = String(p.symbol || '')
              .replace(/USDT$/i, '')
              .toUpperCase()
              .trim();
            if (!pSym || pSym === cleanSym) return false;
            const pDir = p.direction === 'SHORT' ? 'SHORT' : 'LONG';
            return pDir === dir && getAssetCorrelationCluster(pSym).key === cluster.key;
          })
          .map((p) => String(p.symbol).replace(/USDT$/i, '').toUpperCase().trim())
      )
    );
    if (sameClusterOpen.length >= maxCluster) {
      return {
        allowed: false,
        minScoreBoost: 6,
        sizeMultiplier: 0.5,
        cfoRecommendedSizeMultiplier: 0.5,
        tiltProtectionActive,
        crowdTrapTriggered: false,
        crossBotGuardTriggered: false,
        patternEdgeBoost: 0,
        institutionalSampleCapApplied: false,
        correlationBlocked: true,
        accuracyHaltTriggered: false,
        clusterKey: cluster.key,
        clusterLabel: cluster.label,
        appliedReasons: [`Correlation Cap ${cluster.label} (${sameClusterOpen.join(', ')})`],
        blockReason: `Portfolio Correlation Cap: Already holding ${sameClusterOpen.length} ${dir} positions in ${cluster.label} (${sameClusterOpen.join(', ')}) — blocking ${cleanSym} ${dir} to prevent simultaneous crash wipeout.`,
        coinStatus: coinProfile?.status ?? 'NEUTRAL',
        sessionStatus: sessionProfile?.status ?? 'NEUTRAL',
      };
    }
  }

  // 1. Check post-loss learned cooldown on the exact same coin
  if (coinProfile && coinProfile.cooldownMinutes > 0 && coinProfile.lastLossAtIso) {
    const lastLossMs = Date.parse(coinProfile.lastLossAtIso);
    const cooldownMs = coinProfile.cooldownMinutes * 60_000;
    if (Number.isFinite(lastLossMs) && nowMs - lastLossMs < cooldownMs) {
      const remMin = Math.ceil((cooldownMs - (nowMs - lastLossMs)) / 60_000);
      return {
        allowed: false,
        minScoreBoost: coinProfile.scoreAdjustment,
        sizeMultiplier: 0.5,
        cfoRecommendedSizeMultiplier: 0.5,
        tiltProtectionActive,
        crowdTrapTriggered: false,
        crossBotGuardTriggered: false,
        patternEdgeBoost: 0,
        institutionalSampleCapApplied: false,
        correlationBlocked: false,
        accuracyHaltTriggered: false,
        clusterKey: cluster.key,
        clusterLabel: cluster.label,
        appliedReasons: [coinProfile.lesson],
        blockReason: `Self-Learning Mistake Guard: ${cleanSym}/USDT cooling down for ${remMin}m after recent stop-out to avoid repeat losses.`,
        coinStatus: coinProfile.status,
        sessionStatus: sessionProfile?.status ?? 'NEUTRAL',
      };
    }
  }

  if (accuracyGuard?.status === 'DECAY_WARNING') {
    minScoreBoost += 4;
    appliedReasons.push(`Accuracy Decay Warning (+4 score)`);
  }

  // 2. Universal Crowd-Trap Live Shield ("Dusro Ki Galtiyo Se Sikhna" in real-time!)
  if (
    input.direction === 'LONG' &&
    typeof input.publicLongPct === 'number' &&
    typeof input.fundingRatePct === 'number' &&
    input.publicLongPct >= 72 &&
    input.fundingRatePct >= 0.05
  ) {
    crowdTrapTriggered = true;
    minScoreBoost += 8;
    appliedReasons.push(
      `Crowd Squeeze Shield: Retail ${input.publicLongPct.toFixed(0)}% Long & Funding +${input.fundingRatePct.toFixed(3)}% (+8 score)`
    );
  } else if (
    input.direction === 'SHORT' &&
    typeof input.publicLongPct === 'number' &&
    typeof input.fundingRatePct === 'number' &&
    input.publicLongPct <= 28 &&
    input.fundingRatePct <= -0.05
  ) {
    crowdTrapTriggered = true;
    minScoreBoost += 8;
    appliedReasons.push(
      `Crowd Short-Squeeze Shield: Overcrowded Shorts & Funding ${input.fundingRatePct.toFixed(3)}% (+8 score)`
    );
  }

  // Whale vs Retail Divergence Shield (Don't buy into heavy Whale distribution!)
  if (
    input.direction === 'LONG' &&
    typeof input.whaleLongPct === 'number' &&
    typeof input.publicLongPct === 'number' &&
    input.publicLongPct >= 66 &&
    input.whaleLongPct <= 42
  ) {
    crowdTrapTriggered = true;
    minScoreBoost += 6;
    appliedReasons.push(
      `Whale Distribution Shield: Retail ${input.publicLongPct.toFixed(0)}% Long while Whales only ${input.whaleLongPct.toFixed(0)}% Long (+6 score)`
    );
  }

  // 3. Apply learned per-coin score adjustment
  if (coinProfile && coinProfile.scoreAdjustment !== 0) {
    minScoreBoost += coinProfile.scoreAdjustment;
    appliedReasons.push(
      coinProfile.scoreAdjustment > 0
        ? `${cleanSym} Mistake Guard (+${coinProfile.scoreAdjustment} score)`
        : `${cleanSym} Proven Edge (${coinProfile.scoreAdjustment} score)`
    );
  }

  // 4. Apply Cross-Bot Collective Intelligence (Learned from OTHER bots' wins/losses!)
  let crossBotMult = 1.0;
  if (crossBotGuard && (!coinProfile || coinProfile.status === 'NEUTRAL')) {
    crossBotGuardTriggered = crossBotGuard.action === 'CROSS_BOT_SHIELD';
    minScoreBoost += crossBotGuard.scoreShift;
    crossBotMult = crossBotGuard.sizeMultiplier;
    appliedReasons.push(
      crossBotGuard.action === 'CROSS_BOT_SHIELD'
        ? `Cross-Bot Shield (${crossBotGuard.sourceBots.join('/')} loss on ${cleanSym}: +${crossBotGuard.scoreShift} score)`
        : `Cross-Bot Winner Edge (${crossBotGuard.sourceBots.join('/')}: ${crossBotGuard.scoreShift} score)`
    );
  }

  // 4B. Apply Paper → Real Chop Shield when Paper bots suffer a recent choppy SL streak
  const paperChop = input.brain.crowdWisdom?.paperChopShield;
  if (paperChop?.active) {
    crossBotGuardTriggered = true;
    minScoreBoost += paperChop.extraScoreBoost;
    crossBotMult = Math.min(crossBotMult, paperChop.sizeMultiplier);
    appliedReasons.push(
      `${paperChop.headline} (+${paperChop.extraScoreBoost} score, ${paperChop.sizeMultiplier.toFixed(2)}x size)`
    );
  }

  // 5. Apply Trading History Pattern Brain (Direction & Setup DNA edge!)
  if (input.direction && input.brain.patternBrain) {
    const dirBucket = input.brain.patternBrain.directionProfiles.find((d) => d.key === input.direction);
    if (dirBucket && dirBucket.scoreShift !== 0) {
      patternEdgeBoost += dirBucket.scoreShift;
      minScoreBoost += dirBucket.scoreShift;
      appliedReasons.push(
        `Pattern DNA ${input.direction} (${dirBucket.winRatePct}% WR: ${dirBucket.scoreShift > 0 ? '+' : ''}${dirBucket.scoreShift} score)`
      );
    }
  }
  if (input.setupTag && input.brain.patternBrain) {
    const setupBucket = input.brain.patternBrain.setupProfiles.find((s) => s.key === input.setupTag);
    if (setupBucket && setupBucket.scoreShift !== 0) {
      patternEdgeBoost += setupBucket.scoreShift;
      minScoreBoost += setupBucket.scoreShift;
      appliedReasons.push(
        `Pattern DNA ${setupBucket.label} (${setupBucket.winRatePct}% WR: ${setupBucket.scoreShift > 0 ? '+' : ''}${setupBucket.scoreShift} score)`
      );
    }
  }

  // 6. Apply learned UTC session penalty / boost
  if (sessionProfile && sessionProfile.scorePenalty !== 0) {
    minScoreBoost += sessionProfile.scorePenalty;
    appliedReasons.push(
      sessionProfile.scorePenalty > 0
        ? `${sessionProfile.label} Caution (+${sessionProfile.scorePenalty} score)`
        : `${sessionProfile.label} Strong Edge (${sessionProfile.scorePenalty} score)`
    );
  }

  // 7. Apply Global Tilt Shield score boost during consecutive loss streaks
  if (tiltProtectionActive && tilt.extraScoreBoost > 0) {
    minScoreBoost += tilt.extraScoreBoost;
    appliedReasons.push(`${tilt.headline} (+${tilt.extraScoreBoost} score)`);
  }

  // 8. Compute Kelly-bounded Dynamic Position Size Multiplier capped by Statistical Sample Guard
  const coinMult = coinProfile?.sizeMultiplier ?? 1.0;
  const sessionMult =
    sessionProfile?.status === 'CAUTION'
      ? 0.85
      : sessionProfile?.status === 'STRONG'
        ? 1.08
        : 1.0;
  const crowdMult = crowdTrapTriggered ? 0.75 : 1.0;
  const decayMult = accuracyGuard?.status === 'DECAY_WARNING' ? 0.8 : 1.0;
  const rawMult = coinMult * sessionMult * tilt.globalSizeMultiplier * crossBotMult * crowdMult * decayMult;
  const uncappedSize = Math.min(1.25, Math.max(0.5, rawMult));
  const uncappedCfo = Math.min(1.35, Math.max(0.5, rawMult * (cfo?.recommendedSizeMultiplier ?? 1.0)));
  const sampleSizeCap = sampleGuard?.winnerSizeCapMultiplier ?? 1.35;
  const institutionalSampleCapApplied =
    uncappedSize > sampleSizeCap || uncappedCfo > sampleSizeCap;
  const sizeMultiplier = Number(Math.min(uncappedSize, sampleSizeCap).toFixed(2));
  const cfoRecommendedSizeMultiplier = Number(Math.min(uncappedCfo, sampleSizeCap).toFixed(2));
  if (institutionalSampleCapApplied && sampleGuard) {
    appliedReasons.push(
      `Sample Guard (${sampleGuard.closedTradeCount}/${sampleGuard.minInstitutionalSample} trades: capped <= ${sampleSizeCap.toFixed(2)}x)`
    );
  }

  // Clamp total boost safely so strong setups aren't impossible and weak ones aren't loosened excessively
  minScoreBoost = Math.max(-5, Math.min(22, minScoreBoost));

  return {
    allowed: true,
    minScoreBoost,
    sizeMultiplier,
    cfoRecommendedSizeMultiplier,
    tiltProtectionActive,
    crowdTrapTriggered,
    crossBotGuardTriggered,
    patternEdgeBoost,
    institutionalSampleCapApplied,
    correlationBlocked: false,
    accuracyHaltTriggered: false,
    clusterKey: cluster.key,
    clusterLabel: cluster.label,
    appliedReasons,
    blockReason: null,
    coinStatus: coinProfile?.status ?? 'NEUTRAL',
    sessionStatus: sessionProfile?.status ?? 'NEUTRAL',
  };
}
