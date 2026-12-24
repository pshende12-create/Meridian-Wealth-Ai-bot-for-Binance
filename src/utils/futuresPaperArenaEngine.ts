import {
  applyFuturesEntryFilterPreset,
  DEFAULT_FUTURES_SCALP_CONFIG,
  FUTURES_ENTRY_FILTER_PRESETS,
  type FuturesEntryFilterMode,
  type FuturesScalpConfig,
  type FuturesScalpSetup,
  type PumpCrashAlert,
} from './binanceFuturesScalper.ts';
import {
  computePaperFuturesMetrics,
  createInitialFuturesPaperState,
  FUTURES_PAPER_STARTING_EQUITY,
  stepPaperFuturesPositions,
  type PaperFuturesState,
} from './binanceFuturesPaperEngine.ts';

export const FUTURES_PAPER_ARENA_STORAGE_KEY = 'smart_ai_futures_paper_arena_v1';

export const ARENA_FILTER_MODES: FuturesEntryFilterMode[] = [
  'strict_sniper',
  'balanced_active',
  'fast_active',
];

export type TraderPsychologyProfile =
  | 'calm_preserver'
  | 'balanced_growth'
  | 'active_scalper';

export interface PsychologyProfileMeta {
  id: TraderPsychologyProfile;
  label: string;
  shortDesc: string;
  defaultFitMode: FuturesEntryFilterMode;
}

export const TRADER_PSYCHOLOGY_PROFILES: Record<TraderPsychologyProfile, PsychologyProfileMeta> = {
  calm_preserver: {
    id: 'calm_preserver',
    label: 'Calm & Capital Preservation',
    shortDesc: 'Hates stop-losses, prefers slow & steady rare A+ entries.',
    defaultFitMode: 'strict_sniper',
  },
  balanced_growth: {
    id: 'balanced_growth',
    label: 'Balanced Swing & Growth',
    shortDesc: 'Wants regular daily trades with controlled drawdown & fees.',
    defaultFitMode: 'balanced_active',
  },
  active_scalper: {
    id: 'active_scalper',
    label: 'Active High-Frequency Trader',
    shortDesc: 'Comfortable with rapid entries, quick SLs & frequent action.',
    defaultFitMode: 'fast_active',
  },
};

export interface FuturesPaperArenaState {
  isRunning: boolean;
  startedAtIso: string | null;
  lastTickAtIso: string | null;
  ticksProcessed: number;
  psychologyProfile: TraderPsychologyProfile;
  lanes: Record<FuturesEntryFilterMode, PaperFuturesState>;
}

export interface ArenaLaneStats {
  mode: FuturesEntryFilterMode;
  label: string;
  riskBadge: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  riskScoreOutOf10: number;
  totalEquityUsdt: number;
  totalPnlUsdt: number;
  totalPnlPct: number;
  realizedPnlUsdt: number;
  unrealizedPnlUsdt: number;
  closedCount: number;
  wins: number;
  losses: number;
  openCount: number;
  armedSnipersCount: number;
  winRatePct: number;
  profitFactor: number;
  totalFeesUsdt: number;
  maxDrawdownPct: number;
  consecutiveLosses: number;
  qualifiedPairsNow: number;
  totalPairsScanned: number;
  stressRating: 'Low Stress' | 'Moderate Stress' | 'High Stress';
  fitScore: number;
}

export interface ArenaComparisonSummary {
  lanes: ArenaLaneStats[];
  recommendedMode: FuturesEntryFilterMode;
  leaderByPnlMode: FuturesEntryFilterMode;
  totalTradesAcrossArena: number;
  sampleReady: boolean;
  headlineVerdict: string;
  psychologyReason: string;
}

function buildLaneState(
  baseConfig: FuturesScalpConfig,
  mode: FuturesEntryFilterMode,
  isRunning = false
): PaperFuturesState {
  const preset = applyFuturesEntryFilterPreset(baseConfig, mode);
  const initial = createInitialFuturesPaperState({
    ...preset,
    leverage: Math.min(3, Math.max(1, baseConfig.leverage || 3)),
    marginPerTradeUsdt: Math.min(250, Math.max(10, baseConfig.marginPerTradeUsdt || 10)),
  });
  return {
    ...initial,
    isRunning,
    warmupTicksRemaining: isRunning ? 1 : 0,
  };
}

export function createInitialFuturesPaperArenaState(
  baseConfig: FuturesScalpConfig = DEFAULT_FUTURES_SCALP_CONFIG,
  psychologyProfile: TraderPsychologyProfile = 'balanced_growth'
): FuturesPaperArenaState {
  return {
    isRunning: false,
    startedAtIso: null,
    lastTickAtIso: null,
    ticksProcessed: 0,
    psychologyProfile,
    lanes: {
      strict_sniper: buildLaneState(baseConfig, 'strict_sniper', false),
      balanced_active: buildLaneState(baseConfig, 'balanced_active', false),
      fast_active: buildLaneState(baseConfig, 'fast_active', false),
    },
  };
}

export function startFuturesPaperArena(
  prev: FuturesPaperArenaState,
  nowIso: string = new Date().toISOString()
): FuturesPaperArenaState {
  const nextLanes = { ...prev.lanes };
  for (const mode of ARENA_FILTER_MODES) {
    const lane = prev.lanes[mode];
    nextLanes[mode] = {
      ...lane,
      isRunning: true,
      warmupTicksRemaining: lane.closedTrades.length === 0 && lane.positions.length === 0 ? 1 : 0,
      circuitBreakerTripped: false,
    };
  }
  return {
    ...prev,
    isRunning: true,
    startedAtIso: prev.startedAtIso || nowIso,
    lanes: nextLanes,
  };
}

export function pauseFuturesPaperArena(prev: FuturesPaperArenaState): FuturesPaperArenaState {
  const nextLanes = { ...prev.lanes };
  for (const mode of ARENA_FILTER_MODES) {
    nextLanes[mode] = {
      ...prev.lanes[mode],
      isRunning: false,
      warmupTicksRemaining: 0,
    };
  }
  return {
    ...prev,
    isRunning: false,
    lanes: nextLanes,
  };
}

export function stepFuturesPaperArena(
  prev: FuturesPaperArenaState,
  arenaSetups: Record<FuturesEntryFilterMode, FuturesScalpSetup[]>,
  nowIso: string = new Date().toISOString(),
  options?: { pumpAlerts?: PumpCrashAlert[] }
): FuturesPaperArenaState {
  const hasAnyOpen = ARENA_FILTER_MODES.some((m) => prev.lanes[m].positions.length > 0);
  if (!prev.isRunning && !hasAnyOpen) return prev;

  const nextLanes = { ...prev.lanes };
  for (const mode of ARENA_FILTER_MODES) {
    const setupsForMode = arenaSetups[mode] || [];
    nextLanes[mode] = stepPaperFuturesPositions(prev.lanes[mode], setupsForMode, nowIso, {
      pumpAlerts: options?.pumpAlerts,
    });
  }

  return {
    ...prev,
    lastTickAtIso: nowIso,
    ticksProcessed: prev.ticksProcessed + 1,
    lanes: nextLanes,
  };
}

function computeLaneMaxDrawdownPct(lane: PaperFuturesState): number {
  const start = lane.startingEquityUsdt || FUTURES_PAPER_STARTING_EQUITY;
  let equity = start;
  let peak = start;
  let maxDd = 0;

  // Replay chronologically (closedTrades are stored newest-first)
  const chronological = [...lane.closedTrades].reverse();
  for (const trade of chronological) {
    equity += Number(trade.netPnlUsdt) || 0;
    if (equity > peak) peak = equity;
    const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
    if (dd > maxDd) maxDd = dd;
  }

  const metrics = computePaperFuturesMetrics(lane);
  if (metrics.totalEquityUsdt > peak) peak = metrics.totalEquityUsdt;
  const liveDd = peak > 0 ? ((peak - metrics.totalEquityUsdt) / peak) * 100 : 0;
  if (liveDd > maxDd) maxDd = liveDd;

  return Number(maxDd.toFixed(2));
}

export function computeArenaLaneComparison(
  arena: FuturesPaperArenaState,
  arenaSetups?: Partial<Record<FuturesEntryFilterMode, FuturesScalpSetup[]>>
): ArenaComparisonSummary {
  const profile = arena.psychologyProfile || 'balanced_growth';

  const laneStats: ArenaLaneStats[] = ARENA_FILTER_MODES.map((mode) => {
    const lane = arena.lanes[mode];
    const preset = FUTURES_ENTRY_FILTER_PRESETS[mode];
    const m = computePaperFuturesMetrics(lane);
    const maxDrawdownPct = computeLaneMaxDrawdownPct(lane);
    const setups = arenaSetups?.[mode] || [];
    const qualifiedPairsNow = setups.filter((s) => s.qualified).length;
    const activityCount = lane.closedTrades.length + lane.positions.length;

    const stressRating: ArenaLaneStats['stressRating'] =
      mode === 'strict_sniper' && maxDrawdownPct < 1.0
        ? 'Low Stress'
        : mode === 'fast_active' || maxDrawdownPct >= 1.5 || lane.consecutiveLosses >= 2
          ? 'High Stress'
          : 'Moderate Stress';

    const closedCount = lane.closedTrades.length;
    const realizedPnlUsdt = Number(
      lane.closedTrades.reduce((acc, t) => acc + (Number(t.netPnlUsdt) || 0), 0).toFixed(2)
    );

    // Composite Psychology & Portfolio Fit Score (0..100)
    let fitScore = 50;
    if (profile === 'calm_preserver') {
      fitScore += mode === 'strict_sniper' ? 24 : mode === 'balanced_active' ? 12 : -14;
      fitScore += m.netReturnPct * 12;
      fitScore -= maxDrawdownPct * 18;
      fitScore -= lane.consecutiveLosses * 8;
    } else if (profile === 'balanced_growth') {
      fitScore += mode === 'balanced_active' ? 22 : mode === 'strict_sniper' ? 10 : -2;
      fitScore += m.netReturnPct * 14;
      fitScore += Math.min(12, activityCount * 1.8);
      fitScore -= maxDrawdownPct * 12;
    } else {
      // active_scalper
      fitScore += mode === 'fast_active' ? 18 : mode === 'balanced_active' ? 14 : -4;
      fitScore += m.netReturnPct * 16;
      fitScore += Math.min(18, activityCount * 2.4);
      fitScore -= maxDrawdownPct * 8;
    }

    if (closedCount >= 3) {
      fitScore += (m.winRatePct - 50) * 0.35;
      if (m.profitFactor >= 1.5) fitScore += 8;
      if (m.profitFactor > 0 && m.profitFactor < 0.85) fitScore -= 12;
    }

    return {
      mode,
      label: preset.label,
      riskBadge: preset.riskBadge,
      riskLevel: preset.riskLevel,
      riskScoreOutOf10: preset.riskScoreOutOf10,
      totalEquityUsdt: m.totalEquityUsdt,
      totalPnlUsdt: m.netPnlUsdt,
      totalPnlPct: m.netReturnPct,
      realizedPnlUsdt,
      unrealizedPnlUsdt: m.openUnrealizedPnlUsdt,
      closedCount,
      wins: m.winCount,
      losses: m.lossCount,
      openCount: lane.positions.length,
      armedSnipersCount: lane.pendingSnipers.length,
      winRatePct: m.winRatePct,
      profitFactor: m.profitFactor,
      totalFeesUsdt: m.totalFeesPaidUsdt,
      maxDrawdownPct,
      consecutiveLosses: lane.consecutiveLosses,
      qualifiedPairsNow,
      totalPairsScanned: setups.length,
      stressRating,
      fitScore: Math.max(5, Math.min(99, Math.round(fitScore))),
    };
  });

  const totalTradesAcrossArena = laneStats.reduce(
    (sum, s) => sum + s.closedCount + s.openCount,
    0
  );
  const totalClosedAcrossArena = laneStats.reduce((sum, s) => sum + s.closedCount, 0);
  const sampleReady = totalClosedAcrossArena >= 5;

  const byFit = [...laneStats].sort((a, b) => b.fitScore - a.fitScore);
  const byPnl = [...laneStats].sort((a, b) => b.totalPnlUsdt - a.totalPnlUsdt);
  const recommendedMode = byFit[0].mode;
  const leaderByPnlMode = byPnl[0].mode;
  const recLane = byFit[0];
  const profileMeta = TRADER_PSYCHOLOGY_PROFILES[profile];

  const headlineVerdict = sampleReady
    ? `Best Fit for "${profileMeta.label}": ${recLane.label} (${recLane.totalPnlUsdt >= 0 ? '+' : ''}$${recLane.totalPnlUsdt.toFixed(2)}, ${recLane.winRatePct}% win rate, ${recLane.maxDrawdownPct}% max DD)`
    : `Live Arena Ready (${totalTradesAcrossArena} active/closed trades) — Early Fit: ${recLane.label}. Let all 3 bots complete 5+ closed trades for full statistical proof.`;

  const psychologyReason =
    recommendedMode === 'strict_sniper'
      ? `Matches your "${profileMeta.label}" profile: lowest drawdown (${recLane.maxDrawdownPct}%), lowest fee burn ($${recLane.totalFeesUsdt.toFixed(2)}), and minimal emotional whipsaw.`
      : recommendedMode === 'balanced_active'
        ? `Matches your "${profileMeta.label}" profile: healthy trade flow (${recLane.closedCount + recLane.openCount} trades) while keeping drawdown (${recLane.maxDrawdownPct}%) and fees controlled.`
        : `Matches your "${profileMeta.label}" profile: highest trade velocity (${recLane.closedCount + recLane.openCount} trades). Keep strict $10 margin / 2x-3x Isolated if moving to Real Money.`;

  return {
    lanes: laneStats,
    recommendedMode,
    leaderByPnlMode,
    totalTradesAcrossArena,
    sampleReady,
    headlineVerdict,
    psychologyReason,
  };
}

export function sanitizeLoadedArenaState(
  raw: Partial<FuturesPaperArenaState> | null | undefined,
  fallbackConfig: FuturesScalpConfig = DEFAULT_FUTURES_SCALP_CONFIG
): FuturesPaperArenaState {
  const base = createInitialFuturesPaperArenaState(fallbackConfig);
  if (!raw || typeof raw !== 'object' || !raw.lanes) return base;

  const profile: TraderPsychologyProfile =
    raw.psychologyProfile === 'calm_preserver' ||
    raw.psychologyProfile === 'balanced_growth' ||
    raw.psychologyProfile === 'active_scalper'
      ? raw.psychologyProfile
      : 'balanced_growth';

  const lanes = { ...base.lanes };
  for (const mode of ARENA_FILTER_MODES) {
    const savedLane = raw.lanes[mode];
    if (savedLane && typeof savedLane === 'object') {
      lanes[mode] = {
        ...base.lanes[mode],
        ...savedLane,
        config: applyFuturesEntryFilterPreset(
          savedLane.config || fallbackConfig,
          mode
        ),
        positions: Array.isArray(savedLane.positions) ? savedLane.positions : [],
        pendingSnipers: Array.isArray(savedLane.pendingSnipers) ? savedLane.pendingSnipers : [],
        closedTrades: Array.isArray(savedLane.closedTrades) ? savedLane.closedTrades : [],
        events: Array.isArray(savedLane.events) ? savedLane.events : [],
      };
    }
  }

  return {
    isRunning: Boolean(raw.isRunning),
    startedAtIso: typeof raw.startedAtIso === 'string' ? raw.startedAtIso : null,
    lastTickAtIso: typeof raw.lastTickAtIso === 'string' ? raw.lastTickAtIso : null,
    ticksProcessed: Number.isFinite(Number(raw.ticksProcessed))
      ? Math.max(0, Math.round(Number(raw.ticksProcessed)))
      : 0,
    psychologyProfile: profile,
    lanes,
  };
}
