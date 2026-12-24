export type ManagedBotId =
  | 'real_spot'
  | 'real_futures'
  | 'paper_spot'
  | 'paper_futures';

export type BotRunDurationMode = 'until_stopped' | 'timed';

export type BotAutoStopTriggerCode =
  | 'DURATION_EXPIRED'
  | 'PROFIT_TARGET'
  | 'MAX_LOSS'
  | 'MAX_TRADES'
  | 'CONSECUTIVE_SL';

export interface BotRunScheduleConfig {
  runMode: BotRunDurationMode;
  durationHours: number;
  persistAcrossReload: boolean;
  manualStopOnly: boolean;
  stopOnProfitTargetEnabled: boolean;
  profitTargetUsdt: number;
  stopOnMaxLossEnabled: boolean;
  maxLossUsdt: number;
  stopOnMaxTradesEnabled: boolean;
  maxTradesPerSession: number;
  stopOnConsecutiveSlEnabled: boolean;
  maxConsecutiveSl: number;
}

export interface BotSessionBaseline {
  startedAtIso: string;
  expiresAtIso: string | null;
  baselineRealizedPnlUsdt: number;
  baselineClosedTradeCount: number;
  baselineConsecutiveSl: number;
}

export interface BotRunRuntimeState {
  botId: ManagedBotId;
  isRunning: boolean;
  schedule: BotRunScheduleConfig;
  session: BotSessionBaseline | null;
  lastStartedAtIso: string | null;
  lastStoppedAtIso: string | null;
  lastStopReason: string | null;
  lastStopTriggerCode: BotAutoStopTriggerCode | null;
  updatedAtIso: string;
}

export interface BotAutoStopEvaluation {
  shouldStop: boolean;
  triggerCode: BotAutoStopTriggerCode | null;
  reason: string | null;
  remainingMs: number | null;
  sessionPnlUsdt: number;
  sessionTrades: number;
  sessionConsecutiveSl: number;
}

export const BOT_DURATION_PRESETS: { label: string; hours: number }[] = [
  { label: '1 Hr', hours: 1 },
  { label: '4 Hrs', hours: 4 },
  { label: '8 Hrs', hours: 8 },
  { label: '12 Hrs', hours: 12 },
  { label: '24 Hrs', hours: 24 },
  { label: '3 Days', hours: 72 },
  { label: '7 Days', hours: 168 },
];

export const BOT_DISPLAY_NAMES: Record<ManagedBotId, string> = {
  real_spot: 'Real Spot Bot',
  real_futures: 'Real Futures Scalper',
  paper_spot: 'Paper Spot Bot',
  paper_futures: 'Paper Futures Bot',
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function createDefaultBotRunSchedule(botId: ManagedBotId): BotRunScheduleConfig {
  const isPaper = botId === 'paper_spot' || botId === 'paper_futures';
  const isFutures = botId === 'real_futures' || botId === 'paper_futures';

  return {
    runMode: 'until_stopped',
    durationHours: 4,
    persistAcrossReload: true,
    manualStopOnly: true,
    stopOnProfitTargetEnabled: false,
    profitTargetUsdt: isPaper ? 250 : 25,
    stopOnMaxLossEnabled: false,
    maxLossUsdt: isPaper ? 300 : isFutures ? 15 : 20,
    stopOnMaxTradesEnabled: false,
    maxTradesPerSession: 10,
    stopOnConsecutiveSlEnabled: false,
    maxConsecutiveSl: 3,
  };
}

export function sanitizeBotRunSchedule(
  raw: Partial<BotRunScheduleConfig> | null | undefined,
  botId: ManagedBotId
): BotRunScheduleConfig {
  const defaults = createDefaultBotRunSchedule(botId);
  if (!raw || typeof raw !== 'object') return defaults;

  const runMode: BotRunDurationMode =
    raw.runMode === 'timed' ? 'timed' : 'until_stopped';
  const stopOnProfitTargetEnabled =
    typeof raw.stopOnProfitTargetEnabled === 'boolean'
      ? raw.stopOnProfitTargetEnabled
      : defaults.stopOnProfitTargetEnabled;
  const stopOnMaxLossEnabled =
    typeof raw.stopOnMaxLossEnabled === 'boolean'
      ? raw.stopOnMaxLossEnabled
      : defaults.stopOnMaxLossEnabled;
  const stopOnMaxTradesEnabled =
    typeof raw.stopOnMaxTradesEnabled === 'boolean'
      ? raw.stopOnMaxTradesEnabled
      : defaults.stopOnMaxTradesEnabled;
  const stopOnConsecutiveSlEnabled =
    typeof raw.stopOnConsecutiveSlEnabled === 'boolean'
      ? raw.stopOnConsecutiveSlEnabled
      : defaults.stopOnConsecutiveSlEnabled;

  const manualStopOnly =
    typeof raw.manualStopOnly === 'boolean'
      ? raw.manualStopOnly && runMode === 'until_stopped'
      : runMode === 'until_stopped';

  return {
    runMode,
    durationHours: Number(clampNumber(raw.durationHours, defaults.durationHours, 0.25, 720).toFixed(2)),
    persistAcrossReload:
      manualStopOnly
        ? true
        : typeof raw.persistAcrossReload === 'boolean'
          ? raw.persistAcrossReload
          : defaults.persistAcrossReload,
    manualStopOnly,
    stopOnProfitTargetEnabled: manualStopOnly ? false : stopOnProfitTargetEnabled,
    profitTargetUsdt: Number(
      clampNumber(raw.profitTargetUsdt, defaults.profitTargetUsdt, 1, 100000).toFixed(2)
    ),
    stopOnMaxLossEnabled: manualStopOnly ? false : stopOnMaxLossEnabled,
    maxLossUsdt: Number(
      clampNumber(raw.maxLossUsdt, defaults.maxLossUsdt, 1, 100000).toFixed(2)
    ),
    stopOnMaxTradesEnabled: manualStopOnly ? false : stopOnMaxTradesEnabled,
    maxTradesPerSession: Math.round(
      clampNumber(raw.maxTradesPerSession, defaults.maxTradesPerSession, 1, 500)
    ),
    stopOnConsecutiveSlEnabled: manualStopOnly ? false : stopOnConsecutiveSlEnabled,
    maxConsecutiveSl: Math.round(
      clampNumber(raw.maxConsecutiveSl, defaults.maxConsecutiveSl, 1, 20)
    ),
  };
}

export function createInitialBotRunRuntime(botId: ManagedBotId): BotRunRuntimeState {
  return {
    botId,
    isRunning: false,
    schedule: createDefaultBotRunSchedule(botId),
    session: null,
    lastStartedAtIso: null,
    lastStoppedAtIso: null,
    lastStopReason: null,
    lastStopTriggerCode: null,
    updatedAtIso: new Date().toISOString(),
  };
}

export function startBotRunSession(params: {
  prev: BotRunRuntimeState;
  schedule?: Partial<BotRunScheduleConfig>;
  nowIso?: string;
  currentRealizedPnlUsdt: number;
  currentClosedTradeCount: number;
  currentConsecutiveSl?: number;
}): BotRunRuntimeState {
  const nowIso = params.nowIso || new Date().toISOString();
  const nowMs = Date.parse(nowIso) || Date.now();
  const schedule = params.schedule
    ? sanitizeBotRunSchedule({ ...params.prev.schedule, ...params.schedule }, params.prev.botId)
    : sanitizeBotRunSchedule(params.prev.schedule, params.prev.botId);

  const expiresAtIso =
    schedule.runMode === 'timed'
      ? new Date(nowMs + Math.round(schedule.durationHours * 3600 * 1000)).toISOString()
      : null;

  return {
    ...params.prev,
    isRunning: true,
    schedule,
    session: {
      startedAtIso: nowIso,
      expiresAtIso,
      baselineRealizedPnlUsdt: Number((params.currentRealizedPnlUsdt || 0).toFixed(4)),
      baselineClosedTradeCount: Math.max(0, Math.floor(params.currentClosedTradeCount || 0)),
      baselineConsecutiveSl: Math.max(0, Math.floor(params.currentConsecutiveSl || 0)),
    },
    lastStartedAtIso: nowIso,
    lastStopReason: null,
    lastStopTriggerCode: null,
    updatedAtIso: nowIso,
  };
}

export function stopBotRunSession(params: {
  prev: BotRunRuntimeState;
  reason: string;
  triggerCode?: BotAutoStopTriggerCode | null;
  nowIso?: string;
}): BotRunRuntimeState {
  const nowIso = params.nowIso || new Date().toISOString();
  return {
    ...params.prev,
    isRunning: false,
    session: null,
    lastStoppedAtIso: nowIso,
    lastStopReason: params.reason,
    lastStopTriggerCode: params.triggerCode ?? null,
    updatedAtIso: nowIso,
  };
}

export function updateBotRunScheduleState(params: {
  prev: BotRunRuntimeState;
  patch: Partial<BotRunScheduleConfig>;
  nowIso?: string;
}): BotRunRuntimeState {
  const nowIso = params.nowIso || new Date().toISOString();
  const patch = params.patch;
  const mergedRaw: Partial<BotRunScheduleConfig> = { ...params.prev.schedule, ...patch };

  if (patch.manualStopOnly === true) {
    mergedRaw.manualStopOnly = true;
    mergedRaw.runMode = 'until_stopped';
    mergedRaw.persistAcrossReload = true;
    mergedRaw.stopOnProfitTargetEnabled = false;
    mergedRaw.stopOnMaxLossEnabled = false;
    mergedRaw.stopOnConsecutiveSlEnabled = false;
    mergedRaw.stopOnMaxTradesEnabled = false;
  } else if (
    patch.runMode === 'timed' ||
    patch.stopOnProfitTargetEnabled === true ||
    patch.stopOnMaxLossEnabled === true ||
    patch.stopOnConsecutiveSlEnabled === true ||
    patch.stopOnMaxTradesEnabled === true
  ) {
    mergedRaw.manualStopOnly = false;
  }

  const schedule = sanitizeBotRunSchedule(mergedRaw, params.prev.botId);

  // If currently running and user switches duration/runMode live, recalculate expiresAtIso cleanly from session start
  let nextSession = params.prev.session;
  if (params.prev.isRunning && nextSession) {
    const startMs = Date.parse(nextSession.startedAtIso) || Date.now();
    nextSession = {
      ...nextSession,
      expiresAtIso:
        schedule.runMode === 'timed'
          ? new Date(startMs + Math.round(schedule.durationHours * 3600 * 1000)).toISOString()
          : null,
    };
  }

  return {
    ...params.prev,
    schedule,
    session: nextSession,
    updatedAtIso: nowIso,
  };
}

export function evaluateBotAutoStop(params: {
  isRunning: boolean;
  schedule: BotRunScheduleConfig;
  session: BotSessionBaseline | null;
  nowMs?: number;
  currentRealizedPnlUsdt: number;
  currentClosedTradeCount: number;
  currentConsecutiveSl: number;
}): BotAutoStopEvaluation {
  const nowMs = params.nowMs ?? Date.now();
  const basePnl = params.session?.baselineRealizedPnlUsdt ?? 0;
  const baseTrades = params.session?.baselineClosedTradeCount ?? 0;
  const sessionPnlUsdt = Number(((params.currentRealizedPnlUsdt || 0) - basePnl).toFixed(4));
  const sessionTrades = Math.max(0, Math.floor(params.currentClosedTradeCount || 0) - baseTrades);
  const sessionConsecutiveSl = Math.max(0, Math.floor(params.currentConsecutiveSl || 0));

  let remainingMs: number | null = null;
  if (params.schedule.runMode === 'timed' && params.session?.expiresAtIso) {
    const expMs = Date.parse(params.session.expiresAtIso);
    if (Number.isFinite(expMs)) {
      remainingMs = Math.max(0, expMs - nowMs);
    }
  }

  if (!params.isRunning || (params.schedule.manualStopOnly && params.schedule.runMode === 'until_stopped')) {
    return {
      shouldStop: false,
      triggerCode: null,
      reason: null,
      remainingMs: params.schedule.manualStopOnly ? null : remainingMs,
      sessionPnlUsdt,
      sessionTrades,
      sessionConsecutiveSl,
    };
  }

  // 1. Timed Duration Check
  if (params.schedule.runMode === 'timed' && remainingMs !== null && remainingMs <= 0) {
    return {
      shouldStop: true,
      triggerCode: 'DURATION_EXPIRED',
      reason: `Auto-Stopped: ${formatDurationHoursLabel(params.schedule.durationHours)} timer completed (open trades keep SL/TP protection).`,
      remainingMs: 0,
      sessionPnlUsdt,
      sessionTrades,
      sessionConsecutiveSl,
    };
  }

  // 2. Session Max Loss Kill-Switch (checked before profit/trades for capital safety)
  if (
    params.schedule.stopOnMaxLossEnabled &&
    params.schedule.maxLossUsdt > 0 &&
    sessionPnlUsdt <= -params.schedule.maxLossUsdt
  ) {
    return {
      shouldStop: true,
      triggerCode: 'MAX_LOSS',
      reason: `Auto-Stopped: Session Max Loss limit (-$${params.schedule.maxLossUsdt.toFixed(2)}) reached (Session P&L: -$${Math.abs(sessionPnlUsdt).toFixed(2)}).`,
      remainingMs,
      sessionPnlUsdt,
      sessionTrades,
      sessionConsecutiveSl,
    };
  }

  // 3. Session Profit Target Lock
  if (
    params.schedule.stopOnProfitTargetEnabled &&
    params.schedule.profitTargetUsdt > 0 &&
    sessionPnlUsdt >= params.schedule.profitTargetUsdt
  ) {
    return {
      shouldStop: true,
      triggerCode: 'PROFIT_TARGET',
      reason: `Auto-Stopped: Session Profit Target (+$${params.schedule.profitTargetUsdt.toFixed(2)}) reached (Locked +$${sessionPnlUsdt.toFixed(2)}).`,
      remainingMs,
      sessionPnlUsdt,
      sessionTrades,
      sessionConsecutiveSl,
    };
  }

  // 4. Consecutive Stop-Loss Guard
  if (
    params.schedule.stopOnConsecutiveSlEnabled &&
    params.schedule.maxConsecutiveSl > 0 &&
    sessionTrades > 0 &&
    sessionConsecutiveSl >= params.schedule.maxConsecutiveSl
  ) {
    return {
      shouldStop: true,
      triggerCode: 'CONSECUTIVE_SL',
      reason: `Auto-Stopped: ${sessionConsecutiveSl} consecutive stop-losses hit (limit: ${params.schedule.maxConsecutiveSl}).`,
      remainingMs,
      sessionPnlUsdt,
      sessionTrades,
      sessionConsecutiveSl,
    };
  }

  // 5. Max Trades per Session Cap
  if (
    params.schedule.stopOnMaxTradesEnabled &&
    params.schedule.maxTradesPerSession > 0 &&
    sessionTrades >= params.schedule.maxTradesPerSession
  ) {
    return {
      shouldStop: true,
      triggerCode: 'MAX_TRADES',
      reason: `Auto-Stopped: Session trade cap (${sessionTrades}/${params.schedule.maxTradesPerSession} trades) completed.`,
      remainingMs,
      sessionPnlUsdt,
      sessionTrades,
      sessionConsecutiveSl,
    };
  }

  return {
    shouldStop: false,
    triggerCode: null,
    reason: null,
    remainingMs,
    sessionPnlUsdt,
    sessionTrades,
    sessionConsecutiveSl,
  };
}

export function formatDurationHoursLabel(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '1 Hr';
  if (hours >= 24 && hours % 24 === 0) {
    const days = hours / 24;
    return `${days} Day${days === 1 ? '' : 's'}`;
  }
  if (hours < 1) {
    return `${Math.round(hours * 60)}m`;
  }
  return `${Number(hours.toFixed(2))} Hr${hours === 1 ? '' : 's'}`;
}

export function formatRemainingDuration(remainingMs: number | null): string {
  if (remainingMs === null) return 'Until Stopped';
  if (remainingMs <= 0) return '0m left';
  const totalSec = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  if (mins > 0) return `${mins}m ${secs}s left`;
  return `${secs}s left`;
}

export function summarizeActiveAutoStopRules(schedule: BotRunScheduleConfig): string[] {
  if (schedule.manualStopOnly && schedule.runMode === 'until_stopped') {
    return ['Background 24/7 · Manual Stop Only'];
  }
  const tags: string[] = [];
  if (schedule.runMode === 'until_stopped') {
    tags.push('Until Stopped');
  } else {
    tags.push(`Timer: ${formatDurationHoursLabel(schedule.durationHours)}`);
  }
  if (schedule.stopOnProfitTargetEnabled) {
    tags.push(`Profit +$${schedule.profitTargetUsdt}`);
  }
  if (schedule.stopOnMaxLossEnabled) {
    tags.push(`Max Loss -$${schedule.maxLossUsdt}`);
  }
  if (schedule.stopOnConsecutiveSlEnabled) {
    tags.push(`${schedule.maxConsecutiveSl}× SL Guard`);
  }
  if (schedule.stopOnMaxTradesEnabled) {
    tags.push(`Max ${schedule.maxTradesPerSession} Trades`);
  }
  return tags;
}

export function countRecentConsecutiveLosses(
  pnlsMostRecentFirst: number[],
  maxWindow?: number
): number {
  const limit = maxWindow !== undefined ? Math.min(pnlsMostRecentFirst.length, maxWindow) : pnlsMostRecentFirst.length;
  let streak = 0;
  for (let i = 0; i < limit; i += 1) {
    const pnl = pnlsMostRecentFirst[i];
    if (typeof pnl === 'number' && pnl < 0) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export const BOT_RUNTIME_STORAGE_PREFIX = 'smart_ai_bot_run_runtime_v1_';
export const BOT_RUNTIME_CHANGED_EVENT = 'smart-ai-bot-runtime-changed';
export const BOT_STOP_ALL_EVENT = 'smart-ai-bot-stop-all';

export function loadSavedBotRuntime(botId: ManagedBotId): BotRunRuntimeState {
  const fallback = createInitialBotRunRuntime(botId);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${BOT_RUNTIME_STORAGE_PREFIX}${botId}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BotRunRuntimeState>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const schedule = sanitizeBotRunSchedule(parsed.schedule, botId);
    let isRunning = Boolean(parsed.isRunning && schedule.persistAcrossReload);
    let session = isRunning && parsed.session && typeof parsed.session === 'object' ? parsed.session : null;
    let lastStoppedAtIso = typeof parsed.lastStoppedAtIso === 'string' ? parsed.lastStoppedAtIso : null;
    let lastStopReason = typeof parsed.lastStopReason === 'string' ? parsed.lastStopReason : null;
    let lastStopTriggerCode = parsed.lastStopTriggerCode ?? null;

    // If timed session already expired while browser was closed, auto-stop cleanly on load
    if (isRunning && schedule.runMode === 'timed' && session?.expiresAtIso) {
      const expMs = Date.parse(session.expiresAtIso);
      if (Number.isFinite(expMs) && Date.now() >= expMs) {
        isRunning = false;
        session = null;
        lastStoppedAtIso = new Date().toISOString();
        lastStopReason = `Auto-Stopped: ${formatDurationHoursLabel(schedule.durationHours)} timer completed while app was closed.`;
        lastStopTriggerCode = 'DURATION_EXPIRED';
      }
    }

    return {
      botId,
      isRunning,
      schedule,
      session,
      lastStartedAtIso: typeof parsed.lastStartedAtIso === 'string' ? parsed.lastStartedAtIso : null,
      lastStoppedAtIso,
      lastStopReason,
      lastStopTriggerCode,
      updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveBotRuntime(runtime: BotRunRuntimeState, dispatchEvent = true): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${BOT_RUNTIME_STORAGE_PREFIX}${runtime.botId}`,
      JSON.stringify(runtime)
    );
    if (dispatchEvent) {
      const fire = () => {
        window.dispatchEvent(
          new CustomEvent(BOT_RUNTIME_CHANGED_EVENT, { detail: { botId: runtime.botId, runtime } })
        );
      };
      if (typeof queueMicrotask === 'function') {
        queueMicrotask(fire);
      } else {
        window.setTimeout(fire, 0);
      }
    }
  } catch {
    // Ignore storage quota errors
  }
}

