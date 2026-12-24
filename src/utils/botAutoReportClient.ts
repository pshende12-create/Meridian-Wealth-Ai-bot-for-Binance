import {
  computePaperSnapshotFingerprint,
  type BotPaperSnapshotPayload,
  type SyncedPaperBotType,
} from './botTelemetrySync';
import {
  computePaperFuturesMetrics,
  createInitialFuturesPaperState,
  type PaperFuturesState,
} from './binanceFuturesPaperEngine';
import {
  normalizePaperFuturesToPnlRecords,
  normalizePaperSpotToPnlRecords,
} from './botPnlAnalytics';
import type { BinanceBotState } from './binanceAiBot';

export const BOT_AUTO_REPORT_SYNCED_EVENT = 'smart_ai_bot_auto_report_synced';
const FUTURES_PAPER_STORAGE_KEY = 'smart_ai_futures_paper_state_v1';
const SPOT_PAPER_STORAGE_KEY = 'smart_ai_binance_bot_state_v2';

const lastSyncedFingerprints: Partial<Record<SyncedPaperBotType, string>> = {};

export function buildPaperFuturesSnapshotPayload(
  state: PaperFuturesState
): BotPaperSnapshotPayload {
  const metrics = computePaperFuturesMetrics(state);
  const records = normalizePaperFuturesToPnlRecords(state.closedTrades, state.positions);
  const realizedPnlUsdt = state.closedTrades.reduce(
    (acc, t) => acc + (Number(t.netPnlUsdt) || 0),
    0
  );
  return {
    botType: 'paper_futures',
    updatedAtIso: new Date().toISOString(),
    isRunning: Boolean(state.isRunning),
    startingEquityUsdt: state.startingEquityUsdt,
    walletBalanceUsdt: state.walletBalanceUsdt,
    totalEquityUsdt: metrics.totalEquityUsdt,
    unrealizedPnlUsdt: metrics.openUnrealizedPnlUsdt,
    realizedPnlUsdt,
    openPositionsCount: state.positions.length,
    openPositions: state.positions.slice(0, 20).map((p) => ({
      pair: p.pair,
      symbol: p.symbol,
      direction: p.direction,
      entryPrice: p.entryPrice,
      markPrice: p.markPrice,
      unrealizedPnlUsdt: p.unrealizedPnlUsdt,
      roePct: p.roePct,
      leverage: p.leverage,
    })),
    closedTradesCount: state.closedTrades.length,
    pendingSnipersCount: Array.isArray(state.pendingSnipers) ? state.pendingSnipers.length : 0,
    highAccuracySwingMode: Boolean(state.config?.highAccuracySwingMode),
    makerLimitEntryEnabled: Boolean(state.config?.makerLimitEntryEnabled),
    pullbackOffsetPct: Number(state.config?.pullbackOffsetPct ?? 0.5),
    records: records.slice(0, 200),
  };
}

export function buildPaperSpotSnapshotPayload(
  state: BinanceBotState
): BotPaperSnapshotPayload {
  const records = normalizePaperSpotToPnlRecords(state.closedTrades, state.positions);
  const investedUsdt = state.positions.reduce(
    (acc, p) => acc + (Number(p.remainingUsdt) || 0),
    0
  );
  const unrealizedPnlUsdt = state.positions.reduce(
    (acc, p) => acc + (Number(p.unrealizedPnlUsdt) || 0),
    0
  );
  const realizedPnlUsdt = state.closedTrades.reduce(
    (acc, t) => acc + (Number(t.realizedPnlUsdt) || 0),
    0
  );
  const totalEquityUsdt = (Number(state.availableUsdt) || 0) + investedUsdt + unrealizedPnlUsdt;

  return {
    botType: 'paper_spot',
    updatedAtIso: new Date().toISOString(),
    isRunning: Boolean(state.isRunning),
    startingEquityUsdt: Number(state.config?.startingCapitalUsdt) || 10000,
    walletBalanceUsdt: Number(state.availableUsdt) || 0,
    totalEquityUsdt,
    unrealizedPnlUsdt,
    realizedPnlUsdt,
    openPositionsCount: state.positions.length,
    openPositions: state.positions.slice(0, 20).map((p) => {
      const mark = Number(p.currentPrice || p.entryPrice) || 0;
      const invested = Number(p.remainingUsdt || p.allocatedUsdt) || 0;
      const uPnl = Number(p.unrealizedPnlUsdt) || 0;
      const roe = invested > 0 ? (uPnl / invested) * 100 : 0;
      return {
        pair: p.pair || `${p.symbol}/USDT`,
        symbol: p.symbol,
        direction: p.side === 'SHORT_HEDGE' ? 'SHORT' : 'BUY',
        entryPrice: Number(p.entryPrice) || 0,
        markPrice: mark,
        unrealizedPnlUsdt: uPnl,
        roePct: roe,
        leverage: 1,
      };
    }),
    closedTradesCount: state.closedTrades.length,
    pendingSnipersCount: 0,
    records: records.slice(0, 200),
  };
}

export async function pushPaperBotSnapshotIfChanged(
  payload: BotPaperSnapshotPayload,
  force = false
): Promise<boolean> {
  const fp = computePaperSnapshotFingerprint(payload);
  if (!force && lastSyncedFingerprints[payload.botType] === fp) {
    return false;
  }
  try {
    const res = await fetch('/api/bot-auto-report/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      lastSyncedFingerprints[payload.botType] = fp;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(BOT_AUTO_REPORT_SYNCED_EVENT));
      }
      return true;
    }
  } catch {
    // Non-fatal: retry automatically on next state update
  }
  return false;
}

export async function syncStoredPaperBotsFromLocalStorage(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const rawPf = window.localStorage.getItem(FUTURES_PAPER_STORAGE_KEY);
    if (rawPf) {
      const parsed = JSON.parse(rawPf) as Partial<PaperFuturesState>;
      const base = createInitialFuturesPaperState(parsed.config);
      const merged: PaperFuturesState = {
        ...base,
        ...parsed,
        config: base.config,
        positions: Array.isArray(parsed.positions) ? parsed.positions : [],
        closedTrades: Array.isArray(parsed.closedTrades) ? parsed.closedTrades : [],
        pendingSnipers: Array.isArray(parsed.pendingSnipers) ? parsed.pendingSnipers : [],
      };
      await pushPaperBotSnapshotIfChanged(buildPaperFuturesSnapshotPayload(merged));
    }
  } catch {
    // Ignore malformed storage
  }

  try {
    const rawPs = window.localStorage.getItem(SPOT_PAPER_STORAGE_KEY);
    if (rawPs) {
      const parsed = JSON.parse(rawPs) as BinanceBotState;
      if (parsed && Array.isArray(parsed.closedTrades) && Array.isArray(parsed.positions)) {
        await pushPaperBotSnapshotIfChanged(buildPaperSpotSnapshotPayload(parsed));
      }
    }
  } catch {
    // Ignore malformed storage
  }
}
