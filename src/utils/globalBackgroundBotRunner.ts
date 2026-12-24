import type { CurrencyCode, GlobalMarketAsset } from '../types';
import {
  DEFAULT_BINANCE_BOT_CONFIG,
  createInitialBinanceBotState,
  runBinanceBotCycle,
  type BinanceBotState,
} from './binanceAiBot';
import {
  createInitialFuturesPaperState,
  stepPaperFuturesPositions,
  type PaperFuturesState,
} from './binanceFuturesPaperEngine';
import {
  DEFAULT_FUTURES_UNIVERSE_PAIRS,
  sanitizeCustomPairList,
} from './binanceAssetUniverse';
import {
  buildFuturesActivityQueryParams,
  sanitizeFuturesScalpConfig,
  sortFuturesSetupsFixedOrder,
  type FuturesScalpSetup,
  type PumpCrashAlert,
} from './binanceFuturesScalper';
import {
  countRecentConsecutiveLosses,
  evaluateBotAutoStop,
  loadSavedBotRuntime,
  saveBotRuntime,
  stopBotRunSession,
  type ManagedBotId,
} from './botRunSchedule';
import {
  buildPaperFuturesSnapshotPayload,
  buildPaperSpotSnapshotPayload,
  pushPaperBotSnapshotIfChanged,
} from './botAutoReportClient';
import { PAPER_FUTURES_EXTERNAL_SYNC_EVENT } from './paperOpenTradeManage';
import { sanitizePaperAccountSize } from './paperAccountSize';

export const PAPER_SPOT_STORAGE_KEY = 'smart_ai_binance_bot_state_v2';
export const PAPER_FUTURES_STORAGE_KEY = 'smart_ai_futures_paper_state_v1';
export const PAPER_SPOT_EXTERNAL_SYNC_EVENT = 'smart-ai-paper-spot-external-sync';

let paperSpotUiMounted = false;
let paperFuturesUiMounted = false;
let paperFuturesBgInFlight = false;

export function setPaperSpotUiMounted(mounted: boolean): void {
  paperSpotUiMounted = mounted;
}

export function isPaperSpotUiMounted(): boolean {
  return paperSpotUiMounted;
}

export function setPaperFuturesUiMounted(mounted: boolean): void {
  paperFuturesUiMounted = mounted;
}

export function isPaperFuturesUiMounted(): boolean {
  return paperFuturesUiMounted;
}

export function hasAnyActiveBackgroundBot(): boolean {
  const ids: ManagedBotId[] = ['real_spot', 'real_futures', 'paper_spot', 'paper_futures'];
  return ids.some((id) => loadSavedBotRuntime(id).isRunning);
}

export function loadHydratedPaperSpotState(): BinanceBotState {
  const rt = loadSavedBotRuntime('paper_spot');
  if (typeof window === 'undefined') {
    return createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  }
  try {
    const raw = window.localStorage.getItem(PAPER_SPOT_STORAGE_KEY);
    if (!raw) {
      return {
        ...createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG),
        isRunning: rt.isRunning,
      };
    }
    const parsed = JSON.parse(raw) as Partial<BinanceBotState>;
    const config = {
      ...DEFAULT_BINANCE_BOT_CONFIG,
      ...(parsed?.config && typeof parsed.config === 'object' ? parsed.config : {}),
    };
    const base = createInitialBinanceBotState(config);
    return {
      ...base,
      ...parsed,
      config,
      isRunning: rt.isRunning,
      positions: Array.isArray(parsed?.positions) ? parsed.positions : [],
      closedTrades: Array.isArray(parsed?.closedTrades) ? parsed.closedTrades : [],
      switchLog: Array.isArray(parsed?.switchLog) ? parsed.switchLog : [],
    };
  } catch {
    return createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  }
}

export function loadHydratedPaperFuturesState(): PaperFuturesState {
  const rt = loadSavedBotRuntime('paper_futures');
  if (typeof window === 'undefined') {
    return createInitialFuturesPaperState();
  }
  try {
    const raw = window.localStorage.getItem(PAPER_FUTURES_STORAGE_KEY);
    if (!raw) {
      return {
        ...createInitialFuturesPaperState(),
        isRunning: rt.isRunning,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PaperFuturesState>;
    const sanitizedConfig = sanitizeFuturesScalpConfig(parsed?.config, { maxPositionsCap: 8 });
    const base = createInitialFuturesPaperState(sanitizedConfig);
    const savedStarting = sanitizePaperAccountSize(
      parsed?.startingEquityUsdt,
      base.startingEquityUsdt
    );
    return {
      ...base,
      walletBalanceUsdt:
        typeof parsed?.walletBalanceUsdt === 'number' && Number.isFinite(parsed.walletBalanceUsdt)
          ? parsed.walletBalanceUsdt
          : savedStarting,
      startingEquityUsdt: savedStarting,
      config: sanitizedConfig,
      isRunning: rt.isRunning,
      cycleCount: Number(parsed?.cycleCount || 0) || 0,
      consecutiveLosses: Number(parsed?.consecutiveLosses || 0) || 0,
      circuitBreakerTripped: Boolean(parsed?.circuitBreakerTripped),
      dailyRealizedPnlUsdt: Number(parsed?.dailyRealizedPnlUsdt || 0) || 0,
      positions: Array.isArray(parsed?.positions)
        ? parsed.positions.map((p) => ({
            ...p,
            partialTp1Taken: Boolean(p.partialTp1Taken),
          }))
        : [],
      closedTrades: Array.isArray(parsed?.closedTrades) ? parsed.closedTrades : [],
      events: Array.isArray(parsed?.events) ? parsed.events : [],
      lastTradeClosedAtByPair:
        parsed?.lastTradeClosedAtByPair && typeof parsed.lastTradeClosedAtByPair === 'object'
          ? parsed.lastTradeClosedAtByPair
          : {},
    };
  } catch {
    return createInitialFuturesPaperState();
  }
}

export function stepPaperSpotInBackground(params: {
  marketAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  isLiveMarketFeed: boolean;
  forceEvenIfMounted?: boolean;
}): boolean {
  if (typeof window === 'undefined') return false;
  if (paperSpotUiMounted && !params.forceEvenIfMounted) return false;

  const rt = loadSavedBotRuntime('paper_spot');
  if (!rt.isRunning) return false;

  const currentState = loadHydratedPaperSpotState();
  const realizedPnl = currentState.closedTrades.reduce(
    (acc, t) => acc + (Number(t.realizedPnlUsdt) || 0),
    0
  );
  const consecSl = countRecentConsecutiveLosses(
    currentState.closedTrades.map((t) => Number(t.realizedPnlUsdt) || 0)
  );
  const evalRes = evaluateBotAutoStop({
    isRunning: true,
    schedule: rt.schedule,
    session: rt.session,
    currentRealizedPnlUsdt: realizedPnl,
    currentClosedTradeCount: currentState.closedTrades.length,
    currentConsecutiveSl: consecSl,
  });

  if (evalRes.shouldStop && evalRes.reason) {
    const stoppedRt = stopBotRunSession({
      prev: rt,
      reason: evalRes.reason,
      triggerCode: evalRes.triggerCode,
    });
    saveBotRuntime(stoppedRt);
    const stoppedState: BinanceBotState = {
      ...currentState,
      isRunning: false,
      warmupCyclesRemaining: 0,
    };
    window.localStorage.setItem(PAPER_SPOT_STORAGE_KEY, JSON.stringify(stoppedState));
    window.dispatchEvent(
      new CustomEvent(PAPER_SPOT_EXTERNAL_SYNC_EVENT, { detail: { nextState: stoppedState } })
    );
    return false;
  }

  const { nextState } = runBinanceBotCycle(
    currentState,
    params.marketAssets,
    params.baseCurrency,
    {
      autoDeployNew: true,
      requireLiveFeed: true,
      isLiveMarketFeed: params.isLiveMarketFeed,
    }
  );

  try {
    window.localStorage.setItem(PAPER_SPOT_STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Ignore quota issues
  }
  void pushPaperBotSnapshotIfChanged(buildPaperSpotSnapshotPayload(nextState));
  window.dispatchEvent(
    new CustomEvent(PAPER_SPOT_EXTERNAL_SYNC_EVENT, { detail: { nextState } })
  );
  return true;
}

export async function stepPaperFuturesInBackground(
  forceEvenIfMounted = false
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (paperFuturesUiMounted && !forceEvenIfMounted) return false;
  if (paperFuturesBgInFlight) return false;

  const rt = loadSavedBotRuntime('paper_futures');
  const currentState = loadHydratedPaperFuturesState();
  if (!rt.isRunning && currentState.positions.length === 0) return false;

  if (rt.isRunning) {
    const realizedPnl = currentState.closedTrades.reduce(
      (acc, t) => acc + (Number(t.netPnlUsdt) || 0),
      0
    );
    const consecSl = countRecentConsecutiveLosses(
      currentState.closedTrades.map((t) => Number(t.netPnlUsdt) || 0)
    );
    const evalRes = evaluateBotAutoStop({
      isRunning: true,
      schedule: rt.schedule,
      session: rt.session,
      currentRealizedPnlUsdt: realizedPnl,
      currentClosedTradeCount: currentState.closedTrades.length,
      currentConsecutiveSl: consecSl,
    });
    if (evalRes.shouldStop && evalRes.reason) {
      const stoppedRt = stopBotRunSession({
        prev: rt,
        reason: evalRes.reason,
        triggerCode: evalRes.triggerCode,
      });
      saveBotRuntime(stoppedRt);
      const stoppedState: PaperFuturesState = {
        ...currentState,
        isRunning: false,
        warmupTicksRemaining: 0,
      };
      window.localStorage.setItem(PAPER_FUTURES_STORAGE_KEY, JSON.stringify(stoppedState));
      window.dispatchEvent(
        new CustomEvent(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, { detail: { nextState: stoppedState } })
      );
      return false;
    }
  }

  paperFuturesBgInFlight = true;
  try {
    const activePairs = sanitizeCustomPairList(currentState.config.activePairs, 'futures');
    const isDefault =
      activePairs.length === DEFAULT_FUTURES_UNIVERSE_PAIRS.length &&
      activePairs.every((p, idx) => p === DEFAULT_FUTURES_UNIVERSE_PAIRS[idx]);
    const queryParams = buildFuturesActivityQueryParams(currentState.config, {
      scope: 'paper',
      includeArena: true,
      pairs: !isDefault ? activePairs : undefined,
    });

    const res = await fetch(`/api/binance-futures/activity?${queryParams.toString()}`).catch(
      () => null
    );
    if (!res || !res.ok) return false;
    const data = (await res.json().catch(() => null)) as {
      setups?: FuturesScalpSetup[];
      pumpAlerts?: PumpCrashAlert[];
    } | null;
    if (!data || !Array.isArray(data.setups) || data.setups.length === 0) {
      return false;
    }

    const freshSetups = sortFuturesSetupsFixedOrder(data.setups);
    const freshAlerts = Array.isArray(data.pumpAlerts) ? data.pumpAlerts : [];
    const nextState = stepPaperFuturesPositions(
      loadHydratedPaperFuturesState(),
      freshSetups,
      new Date().toISOString(),
      { pumpAlerts: freshAlerts }
    );

    try {
      window.localStorage.setItem(PAPER_FUTURES_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore quota issues
    }
    void pushPaperBotSnapshotIfChanged(buildPaperFuturesSnapshotPayload(nextState));
    window.dispatchEvent(
      new CustomEvent(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, { detail: { nextState } })
    );
    return true;
  } finally {
    paperFuturesBgInFlight = false;
  }
}

export function triggerImmediateBackgroundCatchUp(params: {
  marketAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  isLiveMarketFeed: boolean;
}): void {
  if (typeof window === 'undefined') return;
  const realSpotRt = loadSavedBotRuntime('real_spot');
  const realFuturesRt = loadSavedBotRuntime('real_futures');

  if (realSpotRt.isRunning) {
    void fetch('/api/binance-bot/live/auto-tick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backgroundLoop: true, botActive: true }),
    }).catch(() => null);
  }
  if (realFuturesRt.isRunning) {
    void fetch('/api/binance-futures/auto-tick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backgroundLoop: true, botActive: true }),
    }).catch(() => null);
  }

  stepPaperSpotInBackground(params);
  void stepPaperFuturesInBackground(false);
}
