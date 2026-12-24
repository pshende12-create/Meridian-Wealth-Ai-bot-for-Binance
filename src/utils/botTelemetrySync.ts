import {
  consolidateClosedFuturesTrades,
  type BotPnlKind,
  type BotPnlTradeRecord,
} from './botPnlAnalytics.ts';
import { buildBotLearningBrain, type BotLearningBrainSummary } from './botLearningEngine.ts';

export type SyncedPaperBotType = 'paper_futures' | 'paper_spot';

export interface SyncedOpenPositionSummary {
  pair: string;
  symbol: string;
  direction: 'LONG' | 'SHORT' | 'BUY';
  entryPrice: number;
  markPrice: number;
  unrealizedPnlUsdt: number;
  roePct: number;
  leverage: number;
}

export interface BotPaperSnapshotPayload {
  botType: SyncedPaperBotType;
  updatedAtIso: string;
  isRunning: boolean;
  startingEquityUsdt: number;
  walletBalanceUsdt: number;
  totalEquityUsdt: number;
  unrealizedPnlUsdt: number;
  realizedPnlUsdt: number;
  openPositionsCount: number;
  openPositions: SyncedOpenPositionSummary[];
  closedTradesCount: number;
  pendingSnipersCount: number;
  highAccuracySwingMode?: boolean;
  makerLimitEntryEnabled?: boolean;
  pullbackOffsetPct?: number;
  records: BotPnlTradeRecord[];
}

export interface BotDailyHighlightTrade {
  pair: string;
  symbol: string;
  side: string;
  netPnlUsdt: number;
  roiPct: number;
  closedAtIso: string;
  note: string;
}

export interface SingleBotAutoReport {
  botType: BotPnlKind;
  label: string;
  synced: boolean;
  syncedAtIso: string | null;
  isRunning: boolean;
  equityUsdt: number;
  unrealizedPnlUsdt: number;
  openPositionsCount: number;
  pendingSnipersCount: number;
  todayTradesCount: number;
  todayWins: number;
  todayLosses: number;
  todayNetPnlUsdt: number;
  todayWinRatePct: number;
  allTimeTradesCount: number;
  allTimeWins: number;
  allTimeLosses: number;
  allTimeNetPnlUsdt: number;
  allTimeWinRatePct: number;
  bestTodayTrade: BotDailyHighlightTrade | null;
  worstTodayTrade: BotDailyHighlightTrade | null;
  brain: {
    level: number;
    rankTitle: string;
    totalTradesAnalyzed: number;
    winRatePct: number;
    profitFactor: number;
    activeGuardCount: number;
    tiltStatus: BotLearningBrainSummary['tiltProtection']['status'];
    topLessonTitle: string;
    topLessonDetail: string;
    topOptimizationAction: string;
  };
}

export interface UnifiedBotAutoReport {
  generatedAtIso: string;
  todayDateKey: string;
  totalTodayProfitableTrades: number;
  totalTodayClosedTrades: number;
  totalTodayNetPnlUsdt: number;
  headlineVerdict: string;
  bots: Record<BotPnlKind, SingleBotAutoReport>;
}

const MAX_RECORDS = 200;
const MAX_OPEN_POSITIONS = 20;
const FORBIDDEN_SECRET_KEYS = ['apikey', 'apisecret', 'secret', 'password', 'token'];

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

function round4(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 10000) / 10000;
}

function roundPricePrecision(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= 1000) return Number(n.toFixed(2));
  if (n >= 10) return Number(n.toFixed(3));
  if (n >= 1) return Number(n.toFixed(4));
  if (n >= 0.1) return Number(n.toFixed(5));
  if (n >= 0.01) return Number(n.toFixed(6));
  if (n >= 0.001) return Number(n.toFixed(7));
  if (n >= 0.0001) return Number(n.toFixed(8));
  return Number(n.toFixed(10));
}

function safeStr(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function safeNum(val: unknown, fallback = 0, min = -1e9, max = 1e9): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function containsForbiddenSecretKey(obj: unknown, depth = 0): boolean {
  if (!obj || typeof obj !== 'object' || depth > 4) return false;
  if (Array.isArray(obj)) {
    return obj.some((item) => containsForbiddenSecretKey(item, depth + 1));
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const lower = k.toLowerCase();
    if (FORBIDDEN_SECRET_KEYS.some((bad) => lower === bad || lower.endsWith('secret') || lower.endsWith('apikey'))) {
      return true;
    }
    if (v && typeof v === 'object' && containsForbiddenSecretKey(v, depth + 1)) {
      return true;
    }
  }
  return false;
}

export function hasSecretFieldsInTelemetryPayload(raw: unknown): boolean {
  return containsForbiddenSecretKey(raw, 0);
}

function sanitizeTradeRecord(raw: unknown, botType: SyncedPaperBotType): BotPnlTradeRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = safeStr(r.id, 96);
  const symbol = safeStr(r.symbol, 24).toUpperCase();
  const pair = safeStr(r.pair, 32).toUpperCase();
  if (!id || !symbol || !pair) return null;

  const rawSide = safeStr(r.side, 12).toUpperCase();
  const side: BotPnlTradeRecord['side'] =
    rawSide === 'LONG' || rawSide === 'SHORT' || rawSide === 'BUY' || rawSide === 'SELL'
      ? rawSide
      : botType === 'paper_futures'
        ? 'LONG'
        : 'SELL';

  const status: BotPnlTradeRecord['status'] =
    safeStr(r.status, 12).toUpperCase() === 'OPEN' ? 'OPEN' : 'CLOSED';

  const openedAtIso = safeStr(r.openedAtIso, 40) || new Date().toISOString();
  const closedAtIso = safeStr(r.closedAtIso, 40) || openedAtIso;
  const parsedTs = Date.parse(closedAtIso);
  const timestampMs = safeNum(
    r.timestampMs,
    Number.isFinite(parsedTs) ? parsedTs : Date.now(),
    0,
    9e15
  );

  return {
    id,
    botType,
    source: 'paper_sim',
    symbol,
    pair,
    side,
    status,
    orderId: safeStr(r.orderId, 64) || null,
    leverage: safeNum(r.leverage, 1, 1, 50),
    qty: safeNum(r.qty, 0, 0, 1e9),
    entryPrice: roundPricePrecision(safeNum(r.entryPrice, 0, 0, 1e8)),
    exitPrice: roundPricePrecision(safeNum(r.exitPrice, 0, 0, 1e8)),
    orderUsdt: round2(safeNum(r.orderUsdt, 0, 0, 1e9)),
    grossPnlUsdt: round4(safeNum(r.grossPnlUsdt, 0)),
    feeUsdt: round4(safeNum(r.feeUsdt, 0, 0, 1e7)),
    fundingUsdt: round4(safeNum(r.fundingUsdt, 0)),
    netPnlUsdt: round4(safeNum(r.netPnlUsdt, 0)),
    roiPct: round2(safeNum(r.roiPct, 0, -1000, 100000)),
    openedAtIso,
    closedAtIso,
    timestampMs,
    note: safeStr(r.note, 180),
    rallySelected: Boolean(r.rallySelected),
    selectionRemark: safeStr(r.selectionRemark, 220) || undefined,
  };
}

export function sanitizePaperSnapshotPayload(raw: unknown): BotPaperSnapshotPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  if (containsForbiddenSecretKey(raw)) return null;

  const obj = raw as Record<string, unknown>;
  const rawType = safeStr(obj.botType, 24).toLowerCase();
  if (rawType !== 'paper_futures' && rawType !== 'paper_spot') return null;
  const botType: SyncedPaperBotType = rawType;

  const rawRecords = Array.isArray(obj.records) ? obj.records.slice(0, MAX_RECORDS) : [];
  const records: BotPnlTradeRecord[] = [];
  for (const item of rawRecords) {
    const clean = sanitizeTradeRecord(item, botType);
    if (clean) records.push(clean);
  }
  records.sort((a, b) => b.timestampMs - a.timestampMs);

  const rawPositions = Array.isArray(obj.openPositions)
    ? obj.openPositions.slice(0, MAX_OPEN_POSITIONS)
    : [];
  const openPositions: SyncedOpenPositionSummary[] = [];
  for (const pos of rawPositions) {
    if (!pos || typeof pos !== 'object') continue;
    const p = pos as Record<string, unknown>;
    const pair = safeStr(p.pair, 32).toUpperCase();
    const symbol = safeStr(p.symbol, 24).toUpperCase() || pair.replace(/\/?USDT$/, '');
    if (!pair) continue;
    const rawDir = safeStr(p.direction, 10).toUpperCase();
    const direction: SyncedOpenPositionSummary['direction'] =
      rawDir === 'SHORT' ? 'SHORT' : rawDir === 'BUY' ? 'BUY' : 'LONG';
    openPositions.push({
      pair,
      symbol,
      direction,
      entryPrice: roundPricePrecision(safeNum(p.entryPrice, 0, 0, 1e8)),
      markPrice: roundPricePrecision(safeNum(p.markPrice, 0, 0, 1e8)),
      unrealizedPnlUsdt: round4(safeNum(p.unrealizedPnlUsdt, 0)),
      roePct: round2(safeNum(p.roePct, 0, -1000, 100000)),
      leverage: safeNum(p.leverage, 1, 1, 50),
    });
  }

  const updatedAtIso = safeStr(obj.updatedAtIso, 40) || new Date().toISOString();

  return {
    botType,
    updatedAtIso,
    isRunning: Boolean(obj.isRunning),
    startingEquityUsdt: round2(safeNum(obj.startingEquityUsdt, 10000, 0, 1e9)),
    walletBalanceUsdt: round2(safeNum(obj.walletBalanceUsdt, 10000, 0, 1e9)),
    totalEquityUsdt: round2(safeNum(obj.totalEquityUsdt, 10000, 0, 1e9)),
    unrealizedPnlUsdt: round4(safeNum(obj.unrealizedPnlUsdt, 0)),
    realizedPnlUsdt: round4(safeNum(obj.realizedPnlUsdt, 0)),
    openPositionsCount: Math.max(
      openPositions.length,
      Math.round(safeNum(obj.openPositionsCount, openPositions.length, 0, 500))
    ),
    openPositions,
    closedTradesCount: Math.max(
      records.filter((r) => r.status === 'CLOSED').length,
      Math.round(safeNum(obj.closedTradesCount, 0, 0, 100000))
    ),
    pendingSnipersCount: Math.round(safeNum(obj.pendingSnipersCount, 0, 0, 100)),
    highAccuracySwingMode:
      typeof obj.highAccuracySwingMode === 'boolean' ? obj.highAccuracySwingMode : undefined,
    makerLimitEntryEnabled:
      typeof obj.makerLimitEntryEnabled === 'boolean' ? obj.makerLimitEntryEnabled : undefined,
    pullbackOffsetPct:
      typeof obj.pullbackOffsetPct === 'number' && Number.isFinite(obj.pullbackOffsetPct)
        ? round2(safeNum(obj.pullbackOffsetPct, 0.5, 0, 10))
        : undefined,
    records,
  };
}

export function computePaperSnapshotFingerprint(payload: BotPaperSnapshotPayload): string {
  const closed = payload.records.filter((r) => r.status === 'CLOSED');
  const latestId = closed[0]?.id ?? 'none';
  return [
    payload.botType,
    payload.isRunning ? '1' : '0',
    closed.length,
    latestId,
    payload.openPositionsCount,
    payload.pendingSnipersCount,
    Math.round(payload.realizedPnlUsdt * 100),
    Math.round(payload.totalEquityUsdt * 10),
    payload.highAccuracySwingMode ? 'H1' : 'H0',
    payload.makerLimitEntryEnabled ? 'M1' : 'M0',
    payload.pullbackOffsetPct ?? 0,
  ].join('|');
}

export function buildSingleBotAutoReport(input: {
  botType: BotPnlKind;
  label: string;
  synced: boolean;
  syncedAtIso: string | null;
  isRunning: boolean;
  equityUsdt: number;
  unrealizedPnlUsdt: number;
  openPositionsCount: number;
  pendingSnipersCount?: number;
  records: BotPnlTradeRecord[];
  todayDateKey: string;
  nowMs?: number;
}): SingleBotAutoReport {
  const nowMs = input.nowMs ?? Date.now();
  const rawClosed = input.records.filter((r) => r.status === 'CLOSED');
  const closed = consolidateClosedFuturesTrades(rawClosed);

  const isTodayRecord = (r: BotPnlTradeRecord) => {
    const iso = (r.closedAtIso || r.openedAtIso || '').slice(0, 10);
    if (iso === input.todayDateKey) return true;
    return r.timestampMs > 0 && nowMs - r.timestampMs <= 24 * 60 * 60 * 1000 && nowMs - r.timestampMs >= -60_000;
  };

  // Wallet-exact Net P&L includes entry commission fees & funding settlements
  const todayRawClosed = rawClosed.filter(isTodayRecord);
  const todayNetPnlUsdt = round2(todayRawClosed.reduce((acc, r) => acc + (Number(r.netPnlUsdt) || 0), 0));
  const allTimeNetPnlUsdt = round2(rawClosed.reduce((acc, r) => acc + (Number(r.netPnlUsdt) || 0), 0));

  // Win/Loss counts, win rate & highlights reflect real consolidated closed trades only
  const todayClosed = closed.filter(isTodayRecord);
  const todayWins = todayClosed.filter((r) => r.netPnlUsdt > 0).length;
  const todayLosses = todayClosed.filter((r) => r.netPnlUsdt <= 0).length;
  const todayWinRatePct =
    todayClosed.length > 0 ? round2((todayWins / todayClosed.length) * 100) : 0;

  const allTimeWins = closed.filter((r) => r.netPnlUsdt > 0).length;
  const allTimeLosses = closed.filter((r) => r.netPnlUsdt <= 0).length;
  const allTimeWinRatePct =
    closed.length > 0 ? round2((allTimeWins / closed.length) * 100) : 0;

  const sortedByPnlDesc = [...todayClosed].sort((a, b) => b.netPnlUsdt - a.netPnlUsdt);
  const bestRaw = sortedByPnlDesc[0] && sortedByPnlDesc[0].netPnlUsdt > 0 ? sortedByPnlDesc[0] : null;
  const worstRaw =
    sortedByPnlDesc.length > 0 && sortedByPnlDesc[sortedByPnlDesc.length - 1].netPnlUsdt < 0
      ? sortedByPnlDesc[sortedByPnlDesc.length - 1]
      : null;

  const toHighlight = (r: BotPnlTradeRecord | null): BotDailyHighlightTrade | null =>
    r
      ? {
          pair: r.pair,
          symbol: r.symbol,
          side: r.side,
          netPnlUsdt: round4(r.netPnlUsdt),
          roiPct: round2(r.roiPct),
          closedAtIso: r.closedAtIso || r.openedAtIso,
          note: r.note,
        }
      : null;

  const brainState = buildBotLearningBrain(input.records, new Date(nowMs).toISOString());
  const topLesson = brainState.lessons[0];

  return {
    botType: input.botType,
    label: input.label,
    synced: input.synced,
    syncedAtIso: input.syncedAtIso,
    isRunning: input.isRunning,
    equityUsdt: round2(input.equityUsdt),
    unrealizedPnlUsdt: round2(input.unrealizedPnlUsdt),
    openPositionsCount: input.openPositionsCount,
    pendingSnipersCount: input.pendingSnipersCount ?? 0,
    todayTradesCount: todayClosed.length,
    todayWins,
    todayLosses,
    todayNetPnlUsdt,
    todayWinRatePct,
    allTimeTradesCount: closed.length,
    allTimeWins,
    allTimeLosses,
    allTimeNetPnlUsdt,
    allTimeWinRatePct,
    bestTodayTrade: toHighlight(bestRaw),
    worstTodayTrade: toHighlight(worstRaw),
    brain: {
      level: brainState.level,
      rankTitle: brainState.rankTitle,
      totalTradesAnalyzed: brainState.totalTradesAnalyzed,
      winRatePct: brainState.winRatePct,
      profitFactor: brainState.profitFactor,
      activeGuardCount: brainState.activeGuardCount,
      tiltStatus: brainState.tiltProtection.status,
      topLessonTitle: topLesson?.title ?? 'AI Brain Armed & Watching',
      topLessonDetail:
        topLesson?.detail ??
        'Waiting for closed trades to calibrate coin cooldowns, stop-loss buffers, and trailing targets.',
      topOptimizationAction: brainState.profitOptimization.topOptimizationAction,
    },
  };
}

export function buildUnifiedBotAutoReport(input: {
  nowIso?: string;
  paperFutures?: BotPaperSnapshotPayload | null;
  paperSpot?: BotPaperSnapshotPayload | null;
  realFutures: {
    connected: boolean;
    syncedAtIso: string | null;
    isRunning: boolean;
    equityUsdt: number;
    unrealizedPnlUsdt: number;
    openPositionsCount: number;
    pendingSnipersCount: number;
    records: BotPnlTradeRecord[];
  };
  realSpot: {
    connected: boolean;
    syncedAtIso: string | null;
    isRunning: boolean;
    equityUsdt: number;
    unrealizedPnlUsdt: number;
    openPositionsCount: number;
    records: BotPnlTradeRecord[];
  };
}): UnifiedBotAutoReport {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const nowMs = Date.parse(nowIso) || Date.now();
  const todayDateKey = nowIso.slice(0, 10);

  const pf = input.paperFutures;
  const ps = input.paperSpot;

  const bots: Record<BotPnlKind, SingleBotAutoReport> = {
    paper_futures: buildSingleBotAutoReport({
      botType: 'paper_futures',
      label: 'Paper Futures ($10k)',
      synced: Boolean(pf),
      syncedAtIso: pf?.updatedAtIso ?? null,
      isRunning: Boolean(pf?.isRunning),
      equityUsdt: pf?.totalEquityUsdt ?? 10000,
      unrealizedPnlUsdt: pf?.unrealizedPnlUsdt ?? 0,
      openPositionsCount: pf?.openPositionsCount ?? 0,
      pendingSnipersCount: pf?.pendingSnipersCount ?? 0,
      records: pf?.records ?? [],
      todayDateKey,
      nowMs,
    }),
    futures: buildSingleBotAutoReport({
      botType: 'futures',
      label: 'Real Futures (USDT-M)',
      synced: input.realFutures.connected,
      syncedAtIso: input.realFutures.syncedAtIso,
      isRunning: input.realFutures.isRunning,
      equityUsdt: input.realFutures.equityUsdt,
      unrealizedPnlUsdt: input.realFutures.unrealizedPnlUsdt,
      openPositionsCount: input.realFutures.openPositionsCount,
      pendingSnipersCount: input.realFutures.pendingSnipersCount,
      records: input.realFutures.records,
      todayDateKey,
      nowMs,
    }),
    paper_spot: buildSingleBotAutoReport({
      botType: 'paper_spot',
      label: 'Paper Spot ($10k)',
      synced: Boolean(ps),
      syncedAtIso: ps?.updatedAtIso ?? null,
      isRunning: Boolean(ps?.isRunning),
      equityUsdt: ps?.totalEquityUsdt ?? 10000,
      unrealizedPnlUsdt: ps?.unrealizedPnlUsdt ?? 0,
      openPositionsCount: ps?.openPositionsCount ?? 0,
      pendingSnipersCount: ps?.pendingSnipersCount ?? 0,
      records: ps?.records ?? [],
      todayDateKey,
      nowMs,
    }),
    spot: buildSingleBotAutoReport({
      botType: 'spot',
      label: 'Real Spot (1x USDT)',
      synced: input.realSpot.connected,
      syncedAtIso: input.realSpot.syncedAtIso,
      isRunning: input.realSpot.isRunning,
      equityUsdt: input.realSpot.equityUsdt,
      unrealizedPnlUsdt: input.realSpot.unrealizedPnlUsdt,
      openPositionsCount: input.realSpot.openPositionsCount,
      pendingSnipersCount: 0,
      records: input.realSpot.records,
      todayDateKey,
      nowMs,
    }),
  };

  const allBots = Object.values(bots);
  const totalTodayProfitableTrades = allBots.reduce((s, b) => s + b.todayWins, 0);
  const totalTodayClosedTrades = allBots.reduce((s, b) => s + b.todayTradesCount, 0);
  const totalTodayNetPnlUsdt = round2(allBots.reduce((s, b) => s + b.todayNetPnlUsdt, 0));

  let headlineVerdict = 'Auto-Sync Active · Waiting for today’s first closed trade across Real & Paper bots.';
  if (totalTodayClosedTrades > 0) {
    const sign = totalTodayNetPnlUsdt >= 0 ? '+' : '';
    headlineVerdict = `Today: ${totalTodayProfitableTrades}/${totalTodayClosedTrades} profitable trades (${sign}$${totalTodayNetPnlUsdt.toFixed(2)} net across Real & Paper).`;
  }

  return {
    generatedAtIso: nowIso,
    todayDateKey,
    totalTodayProfitableTrades,
    totalTodayClosedTrades,
    totalTodayNetPnlUsdt,
    headlineVerdict,
    bots,
  };
}
