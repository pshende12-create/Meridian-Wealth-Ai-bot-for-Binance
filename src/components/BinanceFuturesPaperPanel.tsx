import React from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Copy,
  FlaskConical,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  closePaperFuturesPositionManual,
  computePaperFuturesMetrics,
  createInitialFuturesPaperState,
  openPaperFuturesPosition,
  PAPER_FUTURES_WARMUP_TICKS,
  simulatePaperFuturesImpulse,
  startPaperFuturesAutopilot,
  stepPaperFuturesPositions,
  type PaperFuturesState,
} from '../utils/binanceFuturesPaperEngine';
import { PAPER_FUTURES_EXTERNAL_SYNC_EVENT } from '../utils/paperOpenTradeManage';
import {
  applyFuturesEntryFilterPreset,
  buildFuturesActivityQueryParams,
  evaluateFuturesScalpFromKlines,
  resolveFuturesEffectiveMaxPositions,
  sanitizeFuturesEntryFilterMode,
  sanitizeFuturesScalpConfig,
  sortFuturesSetupsFixedOrder,
  type FuturesEntryFilterMode,
  type FuturesKlineBar,
  type FuturesScalpConfig,
  type FuturesScalpSetup,
  type FuturesStrategyMode,
  type PumpCrashAlert,
} from '../utils/binanceFuturesScalper';
import { FuturesEntryFilterModeBar } from './FuturesEntryFilterModeBar';
import { FuturesPaperArenaCard } from './FuturesPaperArenaCard';
import { FuturesModeFitQuizCard } from './FuturesModeFitQuizCard';
import type { TraderPsychologyProfile } from '../utils/futuresPaperArenaEngine';
import { formatTradeDateTime } from '../utils/binanceLiveMonitor';
import type { FuturesPaperSubTab } from '../utils/botWorkspace';
import {
  ArmedSnipersStrip,
  MarketIntelSummaryBlock,
  PumpCrashRadarSection,
} from './FuturesRadarAndIntelCards';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { BotPnlAnalyticsPanel } from './BotPnlAnalyticsPanel';
import { detectRallySelectedTradeRemark } from '../utils/rallyHunterEngine';
import { BotLearningBrainPanel } from './BotLearningBrainPanel';
import { buildBotLearningBrain } from '../utils/botLearningEngine';
import {
  normalizePaperFuturesToPnlRecords,
  type BotPnlTradeRecord,
} from '../utils/botPnlAnalytics';
import {
  archiveClosedProfitRecordsLocally,
  fetchProfitArchiveFromServer,
  loadArchivedProfitRecords,
  PNL_ARCHIVE_UPDATED_EVENT,
  pushProfitArchiveToServer,
} from '../utils/profitHistoryArchive';
import {
  BOT_RUNTIME_CHANGED_EVENT,
  BOT_STOP_ALL_EVENT,
  countRecentConsecutiveLosses,
  evaluateBotAutoStop,
  loadSavedBotRuntime,
  saveBotRuntime,
  startBotRunSession,
  stopBotRunSession,
  updateBotRunScheduleState,
  type BotRunRuntimeState,
  type BotRunScheduleConfig,
} from '../utils/botRunSchedule';
import { BotRunScheduleControl } from './BotRunScheduleControl';
import { BotTradeHunterBanner } from './BotTradeHunterBanner';
import { BinanceAssetUniverseBar } from './BinanceAssetUniverseBar';
import {
  isDefaultUniverse,
  sanitizeCustomPairList,
  upgradeLegacyFuturesDefaultPairs,
} from '../utils/binanceAssetUniverse';
import {
  buildPaperFuturesSnapshotPayload,
  pushPaperBotSnapshotIfChanged,
} from '../utils/botAutoReportClient';
import { TopTraderPatternLabCard } from './TopTraderPatternLabCard';
import {
  buildCopiedPaperFuturesMeta,
  loadCopiedPaperFuturesMeta,
  persistPaperFuturesToRealAccountSettings,
  type CopiedPaperFuturesMeta,
} from '../utils/paperToRealSettings';
import { syncAccountBotSettings } from '../services/firestoreSync';
import { setPaperFuturesUiMounted } from '../utils/globalBackgroundBotRunner';
import { PaperAccountSizeSelector } from './PaperAccountSizeSelector';
import {
  computePaperAccountAdjustment,
  formatCompactPaperAccount,
  formatFullPaperAccount,
  sanitizePaperAccountSize,
} from '../utils/paperAccountSize';

const FUTURES_PAPER_STORAGE_KEY = 'smart_ai_futures_paper_state_v1';

interface Props {
  userId?: string | null;
  activeTab: FuturesPaperSubTab;
  onChangeTab: (tab: FuturesPaperSubTab) => void;
  onSwitchToRealFutures: () => void;
  isAppAdmin?: boolean;
  onOpenAdminReport?: () => void;
  forceOpenQuizSignal?: number;
}

function loadSavedPaperFuturesState(): PaperFuturesState {
  try {
    const raw = window.localStorage.getItem(FUTURES_PAPER_STORAGE_KEY);
    if (!raw) return createInitialFuturesPaperState();
    const parsed = JSON.parse(raw) as Partial<PaperFuturesState>;
    const migratedConfig = parsed.config
      ? {
          ...parsed.config,
          activePairs: upgradeLegacyFuturesDefaultPairs(parsed.config.activePairs),
          maxConsecutiveSlHalt:
            parsed.config.maxConsecutiveSlHalt === 2 && !parsed.circuitBreakerTripped
              ? 3
              : parsed.config.maxConsecutiveSlHalt,
        }
      : undefined;
    const base = createInitialFuturesPaperState(migratedConfig);
    const savedStarting = sanitizePaperAccountSize(
      parsed.startingEquityUsdt,
      base.startingEquityUsdt
    );
    return {
      ...base,
      walletBalanceUsdt:
        typeof parsed.walletBalanceUsdt === 'number' && Number.isFinite(parsed.walletBalanceUsdt)
          ? parsed.walletBalanceUsdt
          : savedStarting,
      startingEquityUsdt: savedStarting,
      config: sanitizeFuturesScalpConfig(migratedConfig, { maxPositionsCap: 8 }),
      isRunning: loadSavedBotRuntime('paper_futures').isRunning,
      cycleCount: Number(parsed.cycleCount || 0) || 0,
      consecutiveLosses: Number(parsed.consecutiveLosses || 0) || 0,
      circuitBreakerTripped: Boolean(parsed.circuitBreakerTripped),
      dailyRealizedPnlUsdt: Number(parsed.dailyRealizedPnlUsdt || 0) || 0,
      positions: Array.isArray(parsed.positions)
        ? parsed.positions.map((p) => ({
            ...p,
            partialTp1Taken: Boolean(p.partialTp1Taken),
          }))
        : [],
      closedTrades: Array.isArray(parsed.closedTrades) ? parsed.closedTrades : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      lastTradeClosedAtByPair:
        parsed.lastTradeClosedAtByPair && typeof parsed.lastTradeClosedAtByPair === 'object'
          ? parsed.lastTradeClosedAtByPair
          : {},
    };
  } catch {
    return createInitialFuturesPaperState();
  }
}

function fmtPrice(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '$0.00';
  if (val >= 1000) return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val >= 10) return `$${val.toFixed(3)}`;
  if (val >= 1) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(5)}`;
}

async function safeJson<T>(res: Response | null): Promise<T | null> {
  if (!res) return null;
  try {
    const text = (await res.text()).trim();
    if (!text || text.startsWith('<')) return null;
    if (!text.startsWith('{') && !text.startsWith('[')) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function buildOfflineFallbackSetups(config: FuturesScalpConfig): FuturesScalpSetup[] {
  const seeds = [
    { symbol: 'BTC', price: 47600, change: 1.4, dir: 1 },
    { symbol: 'ETH', price: 1455, change: 1.9, dir: 1 },
    { symbol: 'BNB', price: 451, change: 1.1, dir: 1 },
    { symbol: 'SOL', price: 60.2, change: -1.8, dir: -1 },
    { symbol: 'XRP', price: 0.798, change: 2.2, dir: 1 },
    { symbol: 'DOGE', price: 0.049, change: -1.4, dir: -1 },
  ];
  return seeds.map((s) => {
    const bars: FuturesKlineBar[] = [];
    let p = s.price * (1 - s.dir * 0.008);
    for (let i = 0; i < 36; i += 1) {
      const open = p;
      const wave = i % 3 === 1 ? -s.dir * 0.0005 : s.dir * 0.0008;
      p = p * (1 + wave);
      bars.push({
        openTime: Date.now() - (36 - i) * 60_000,
        open,
        high: Math.max(open, p) * 1.0006,
        low: Math.min(open, p) * 0.9994,
        close: p,
        volume: i >= 33 ? 190 : 100,
        takerBuyBaseVolume: i >= 33 ? (s.dir > 0 ? 125 : 65) : 50,
      });
    }
    return evaluateFuturesScalpFromKlines({
      symbol: s.symbol,
      klines1m: bars,
      markPrice: p,
      change24hPct: s.change,
      config,
    });
  });
}

export const BinanceFuturesPaperPanel: React.FC<Props> = ({
  userId = null,
  activeTab,
  onChangeTab,
  onSwitchToRealFutures,
  isAppAdmin = false,
  onOpenAdminReport,
  forceOpenQuizSignal,
}) => {
  const [paperState, setPaperState] = React.useState<PaperFuturesState>(() =>
    loadSavedPaperFuturesState()
  );
  const [setups, setSetups] = React.useState<FuturesScalpSetup[]>(() =>
    buildOfflineFallbackSetups(loadSavedPaperFuturesState().config)
  );
  const [arenaSetups, setArenaSetups] = React.useState<Record<
    FuturesEntryFilterMode,
    FuturesScalpSetup[]
  > | null>(null);
  const [syncedArenaProfile, setSyncedArenaProfile] = React.useState<
    TraderPsychologyProfile | undefined
  >(undefined);
  const [pumpAlerts, setPumpAlerts] = React.useState<PumpCrashAlert[]>([]);
  const [selectedPair, setSelectedPair] = React.useState<string>('BTCUSDT');
  const [syncing, setSyncing] = React.useState(false);
  const [appliedToRealDone, setAppliedToRealDone] = React.useState(false);
  const [lastCopiedMeta, setLastCopiedMeta] = React.useState<CopiedPaperFuturesMeta | null>(() =>
    typeof window !== 'undefined' ? loadCopiedPaperFuturesMeta() : null
  );
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [syncedAtIso, setSyncedAtIso] = React.useState(() => new Date().toISOString());
  const [showAllPaperScanner, setShowAllPaperScanner] = React.useState(false);
  const [showAllPaperPositions, setShowAllPaperPositions] = React.useState(false);
  const [showAllPaperClosed, setShowAllPaperClosed] = React.useState(false);
  const [showPaperFuturesResetArchive, setShowPaperFuturesResetArchive] = React.useState(false);
  const [archivedPaperFuturesHistory, setArchivedPaperFuturesHistory] = React.useState<
    BotPnlTradeRecord[]
  >(() => (typeof window !== 'undefined' ? loadArchivedProfitRecords('paper_futures') : []));

  React.useEffect(() => {
    let cancelled = false;
    void fetchProfitArchiveFromServer('paper_futures').then((records) => {
      if (!cancelled && records.length > 0) {
        setArchivedPaperFuturesHistory(records);
      }
    });
    const onArchiveUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ botType?: string }>).detail;
      if (detail?.botType === 'paper_futures') {
        setArchivedPaperFuturesHistory(loadArchivedProfitRecords('paper_futures'));
      }
    };
    window.addEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    };
  }, []);

  React.useEffect(() => {
    if (paperState.closedTrades.length > 0) {
      const closedRecords = normalizePaperFuturesToPnlRecords(paperState.closedTrades, []);
      const updated = archiveClosedProfitRecordsLocally('paper_futures', closedRecords);
      setArchivedPaperFuturesHistory(updated);
    }
  }, [paperState.closedTrades]);
  const [runRuntime, setRunRuntime] = React.useState<BotRunRuntimeState>(() =>
    loadSavedBotRuntime('paper_futures')
  );
  const [startedAtIso, setStartedAtIso] = React.useState<string | null>(
    () => loadSavedBotRuntime('paper_futures').lastStartedAtIso
  );
  const [stoppedAtIso, setStoppedAtIso] = React.useState<string | null>(
    () => loadSavedBotRuntime('paper_futures').lastStoppedAtIso
  );

  React.useEffect(() => {
    try {
      window.localStorage.setItem(FUTURES_PAPER_STORAGE_KEY, JSON.stringify(paperState));
    } catch {
      // Ignore quota
    }
    const timer = window.setTimeout(() => {
      void pushPaperBotSnapshotIfChanged(buildPaperFuturesSnapshotPayload(paperState));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [paperState]);

  const runRuntimeRef = React.useRef(runRuntime);
  runRuntimeRef.current = runRuntime;

  const paperSessionEval = React.useMemo(() => {
    const realizedPnl = paperState.closedTrades.reduce(
      (acc, t) => acc + (Number(t.netPnlUsdt) || 0),
      0
    );
    const recentConsecSl = countRecentConsecutiveLosses(
      paperState.closedTrades.map((t) => Number(t.netPnlUsdt) || 0)
    );
    return evaluateBotAutoStop({
      isRunning: paperState.isRunning,
      schedule: runRuntime.schedule,
      session: runRuntime.session,
      currentRealizedPnlUsdt: realizedPnl,
      currentClosedTradeCount: paperState.closedTrades.length,
      currentConsecutiveSl: recentConsecSl,
    });
  }, [paperState.isRunning, paperState.closedTrades, runRuntime.schedule, runRuntime.session]);

  // Enforce timer & profit/loss/SL/trade auto-stop rules automatically
  React.useEffect(() => {
    if (!paperState.isRunning) return;
    const checkAutoStop = () => {
      const rt = runRuntimeRef.current;
      const realizedPnl = paperState.closedTrades.reduce(
        (acc, t) => acc + (Number(t.netPnlUsdt) || 0),
        0
      );
      const recentConsecSl = countRecentConsecutiveLosses(
        paperState.closedTrades.map((t) => Number(t.netPnlUsdt) || 0)
      );
      const res = evaluateBotAutoStop({
        isRunning: true,
        schedule: rt.schedule,
        session: rt.session,
        currentRealizedPnlUsdt: realizedPnl,
        currentClosedTradeCount: paperState.closedTrades.length,
        currentConsecutiveSl: recentConsecSl,
      });
      if (res.shouldStop && res.reason) {
        const now = new Date().toISOString();
        const stoppedRt = stopBotRunSession({
          prev: rt,
          reason: res.reason,
          triggerCode: res.triggerCode,
          nowIso: now,
        });
        setRunRuntime(stoppedRt);
        saveBotRuntime(stoppedRt);
        setStoppedAtIso(now);
        setPaperState((prev) => ({ ...prev, isRunning: false, warmupTicksRemaining: 0 }));
        setNotice({ ok: false, text: res.reason });
      }
    };
    checkAutoStop();
    const timer = window.setInterval(checkAutoStop, 1000);
    return () => window.clearInterval(timer);
  }, [paperState.isRunning, paperState.closedTrades]);

  React.useEffect(() => {
    const onStopAll = () => {
      const now = new Date().toISOString();
      setStoppedAtIso(now);
      setPaperState((prev) => ({ ...prev, isRunning: false, warmupTicksRemaining: 0 }));
      const nextRt = stopBotRunSession({
        prev: runRuntimeRef.current,
        reason: 'Emergency Stop All triggered by user',
        nowIso: now,
      });
      setRunRuntime(nextRt);
      saveBotRuntime(nextRt);
    };
    const onRuntimeChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ botId?: string; runtime?: BotRunRuntimeState }>).detail;
      if (detail?.botId !== 'paper_futures' || !detail.runtime) return;
      setRunRuntime(detail.runtime);
      const shouldRun = Boolean(detail.runtime.isRunning);
      setPaperState((prev) => {
        if (prev.isRunning === shouldRun) return prev;
        if (shouldRun) {
          setStartedAtIso(detail.runtime?.lastStartedAtIso || new Date().toISOString());
          return startPaperFuturesAutopilot(prev, PAPER_FUTURES_WARMUP_TICKS);
        }
        setStoppedAtIso(detail.runtime?.lastStoppedAtIso || new Date().toISOString());
        return { ...prev, isRunning: false, warmupTicksRemaining: 0 };
      });
    };
    const onExternalPaperSync = (e: Event) => {
      const detail = (e as CustomEvent<{ nextState?: PaperFuturesState }>).detail;
      if (detail?.nextState && typeof detail.nextState === 'object') {
        setPaperState(detail.nextState);
        return;
      }
      setPaperState(loadSavedPaperFuturesState());
    };
    window.addEventListener(BOT_STOP_ALL_EVENT, onStopAll);
    window.addEventListener(BOT_RUNTIME_CHANGED_EVENT, onRuntimeChanged);
    window.addEventListener(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, onExternalPaperSync);
    return () => {
      window.removeEventListener(BOT_STOP_ALL_EVENT, onStopAll);
      window.removeEventListener(BOT_RUNTIME_CHANGED_EVENT, onRuntimeChanged);
      window.removeEventListener(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, onExternalPaperSync);
    };
  }, []);

  const metrics = React.useMemo(() => computePaperFuturesMetrics(paperState), [paperState]);
  const paperFuturesPnlRecords = React.useMemo(
    () => normalizePaperFuturesToPnlRecords(paperState.closedTrades, paperState.positions),
    [paperState.closedTrades, paperState.positions]
  );
  const paperFuturesBrain = React.useMemo(
    () => buildBotLearningBrain(paperFuturesPnlRecords),
    [paperFuturesPnlRecords]
  );

  const configRef = React.useRef(paperState.config);
  configRef.current = paperState.config;
  const inFlightRef = React.useRef(false);
  const pendingRefetchRef = React.useRef(false);

  const fetchLiveMarketSetupsAndStep = React.useCallback(async () => {
    if (inFlightRef.current) {
      pendingRefetchRef.current = true;
      return;
    }
    inFlightRef.current = true;
    pendingRefetchRef.current = false;
    setSyncing(true);
    try {
      const activePairs = sanitizeCustomPairList(configRef.current.activePairs, 'futures');
      const queryParams = buildFuturesActivityQueryParams(configRef.current, {
        scope: 'paper',
        includeArena: true,
        pairs: !isDefaultUniverse(activePairs, 'futures') ? activePairs : undefined,
      });
      const res = await fetch(`/api/binance-futures/activity?${queryParams.toString()}`).catch(
        () => null
      );
      const data =
        res && res.ok
          ? await safeJson<{
              setups?: FuturesScalpSetup[];
              arenaSetups?: Record<FuturesEntryFilterMode, FuturesScalpSetup[]>;
              pumpAlerts?: PumpCrashAlert[];
              syncedAtIso?: string;
            }>(res)
          : null;
      const rawSetups =
        data && Array.isArray(data.setups) && data.setups.length > 0
          ? data.setups
          : buildOfflineFallbackSetups(configRef.current);
      const freshSetups = sortFuturesSetupsFixedOrder(rawSetups);
      const freshAlerts = Array.isArray(data?.pumpAlerts) ? data.pumpAlerts : [];

      setSetups(freshSetups);
      if (data?.arenaSetups) {
        setArenaSetups({
          strict_sniper: sortFuturesSetupsFixedOrder(data.arenaSetups.strict_sniper || []),
          balanced_active: sortFuturesSetupsFixedOrder(data.arenaSetups.balanced_active || []),
          fast_active: sortFuturesSetupsFixedOrder(data.arenaSetups.fast_active || []),
        });
      }
      setPumpAlerts(freshAlerts);
      setSyncedAtIso(data?.syncedAtIso || new Date().toISOString());
      setSelectedPair((prev) =>
        freshSetups.some((s) => s.pair === prev) ? prev : freshSetups[0]?.pair || 'BTCUSDT'
      );
      setPaperState((prev) =>
        stepPaperFuturesPositions(prev, freshSetups, new Date().toISOString(), {
          pumpAlerts: freshAlerts,
        })
      );
    } finally {
      inFlightRef.current = false;
      setSyncing(false);
      if (pendingRefetchRef.current) {
        pendingRefetchRef.current = false;
        window.setTimeout(() => {
          void fetchLiveMarketSetupsAndStep();
        }, 40);
      }
    }
  }, []);

  // Fetch exactly once on mount (never re-trigger in an infinite loop on state updates!)
  React.useEffect(() => {
    void fetchLiveMarketSetupsAndStep();
  }, [fetchLiveMarketSetupsAndStep]);

  // Paper Futures controlled timer loop (polls strictly every 5s/10s/15s when running or positions open)
  React.useEffect(() => {
    setPaperFuturesUiMounted(true);
    const intervalMs = (paperState.config.loopIntervalSec || 5) * 1000;
    const timer = window.setInterval(() => {
      if (!paperState.isRunning && paperState.positions.length === 0) return;
      void fetchLiveMarketSetupsAndStep();
    }, intervalMs);
    return () => {
      setPaperFuturesUiMounted(false);
      window.clearInterval(timer);
    };
  }, [
    paperState.isRunning,
    paperState.positions.length,
    paperState.config.loopIntervalSec,
    fetchLiveMarketSetupsAndStep,
  ]);

  const updateConfig = (patch: Partial<FuturesScalpConfig>) => {
    const nextConfig = sanitizeFuturesScalpConfig(
      { ...configRef.current, ...patch },
      { maxPositionsCap: 8 }
    );
    configRef.current = nextConfig;
    setPaperState((prev) => ({
      ...prev,
      config: nextConfig,
    }));
    if (
      patch.activePairs ||
      patch.entryFilterMode !== undefined ||
      patch.strategyMode !== undefined ||
      patch.highAccuracySwingMode !== undefined ||
      patch.whaleOrderBookFilterEnabled !== undefined ||
      patch.leverage !== undefined ||
      patch.marginPerTradeUsdt !== undefined ||
      patch.allowLongScalps !== undefined ||
      patch.allowShortScalps !== undefined ||
      patch.btcCrashShieldEnabled !== undefined ||
      patch.pullbackSniperEnabled !== undefined ||
      patch.pullbackOffsetPct !== undefined ||
      patch.makerLimitEntryEnabled !== undefined ||
      patch.pumpCrashRadarEnabled !== undefined
    ) {
      window.setTimeout(() => {
        void fetchLiveMarketSetupsAndStep();
      }, 60);
    }
  };

  const handleSelectEntryFilterMode = (mode: FuturesEntryFilterMode) => {
    const presetConfig = applyFuturesEntryFilterPreset(configRef.current, mode);
    updateConfig({
      entryFilterMode: presetConfig.entryFilterMode,
      pullbackSniperEnabled: presetConfig.pullbackSniperEnabled,
      pullbackOffsetPct: presetConfig.pullbackOffsetPct,
      cooldownSec: presetConfig.cooldownSec,
    });
    setNotice({
      ok: true,
      text:
        mode === 'balanced_active'
          ? 'Paper Futures set to Balanced Active (Score 70+, 0.18% Pullback Sniper, 90s cooldown) — expect 3x-5x more trades with SL & Break-Even intact.'
          : mode === 'fast_active'
            ? 'Paper Futures set to Fast Active (Score 60+, instant entry, 45s cooldown) — high-frequency testing with Hard SL & Daily Halt intact.'
            : 'Paper Futures set to Ultra-Strict Sniper (Score 82+, 0.50% Pullback Sniper, 180s cooldown) — maximum selectivity.',
    });
  };

  const handleApplyPaperToRealFutures = async () => {
    const result = persistPaperFuturesToRealAccountSettings(paperState.config, userId);
    setLastCopiedMeta(result.copiedMeta);
    setAppliedToRealDone(true);
    window.setTimeout(() => setAppliedToRealDone(false), 3500);
    setNotice({
      ok: true,
      text: result.summaryText,
    });
    if (userId) {
      void syncAccountBotSettings(userId, result.savedRecord);
    }
    await fetch('/api/binance-futures/automation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result.nextConfig),
    }).catch(() => null);
  };

  const handleApplyQuizRecommendation = (rec: {
    mode: FuturesEntryFilterMode;
    leverage: number;
    marginPerTradeUsdt: number;
    dailyMaxLossPct: number;
    psychologyProfile: TraderPsychologyProfile;
  }) => {
    const presetConfig = applyFuturesEntryFilterPreset(configRef.current, rec.mode);
    updateConfig({
      entryFilterMode: presetConfig.entryFilterMode,
      pullbackSniperEnabled: presetConfig.pullbackSniperEnabled,
      pullbackOffsetPct: presetConfig.pullbackOffsetPct,
      cooldownSec: presetConfig.cooldownSec,
      leverage: rec.leverage,
      marginPerTradeUsdt: rec.marginPerTradeUsdt,
      dailyMaxLossPct: rec.dailyMaxLossPct,
    });
    setSyncedArenaProfile(rec.psychologyProfile);
    setNotice({
      ok: true,
      text: `Quiz Match Applied: ${rec.mode.replace('_', ' ')} (${rec.leverage}x Isolated · $${rec.marginPerTradeUsdt} margin · -${rec.dailyMaxLossPct}% daily halt). Also synced to 3-Mode Arena!`,
    });
  };

  const handleUpdateRunSchedule = (patch: Partial<BotRunScheduleConfig>) => {
    const next = updateBotRunScheduleState({ prev: runRuntimeRef.current, patch });
    setRunRuntime(next);
    saveBotRuntime(next);
  };

  const handleTogglePaperAutopilot = () => {
    const now = new Date().toISOString();
    if (paperState.isRunning) {
      const reason = 'Paper Futures Autopilot paused manually';
      setStoppedAtIso(now);
      setPaperState((prev) => ({ ...prev, isRunning: false, warmupTicksRemaining: 0 }));
      const nextRt = stopBotRunSession({ prev: runRuntime, reason, nowIso: now });
      setRunRuntime(nextRt);
      saveBotRuntime(nextRt);
      setNotice({
        ok: true,
        text: 'Paper Futures Autopilot paused. Open virtual scalps keep BE/Trailing monitoring active.',
      });
    } else {
      setStartedAtIso(now);
      const realizedPnl = paperState.closedTrades.reduce(
        (acc, t) => acc + (Number(t.netPnlUsdt) || 0),
        0
      );
      const nextRt = startBotRunSession({
        prev: runRuntime,
        nowIso: now,
        currentRealizedPnlUsdt: realizedPnl,
        currentClosedTradeCount: paperState.closedTrades.length,
        currentConsecutiveSl: countRecentConsecutiveLosses(
          paperState.closedTrades.map((t) => Number(t.netPnlUsdt) || 0)
        ),
      });
      setRunRuntime(nextRt);
      saveBotRuntime(nextRt);
      setPaperState((prev) => startPaperFuturesAutopilot(prev, PAPER_FUTURES_WARMUP_TICKS));
      setNotice({
        ok: true,
        text: `Paper Futures Autopilot STARTED ($0 real risk) — running ${PAPER_FUTURES_WARMUP_TICKS}-tick market trend & volatility analysis before taking the first entry.`,
      });
    }
  };

  const handleOpenPaperManual = (setup: FuturesScalpSetup) => {
    const res = openPaperFuturesPosition(paperState, setup, new Date().toISOString(), {
      bypassCooldown: true,
    });
    setPaperState(res.nextState);
    if (res.opened) {
      setNotice({
        ok: true,
        text: `Virtual ${setup.direction} ${paperState.config.leverage}x Isolated opened on ${setup.pair} ($${paperState.config.marginPerTradeUsdt} paper margin · $0 real risk).`,
      });
      onChangeTab('fp_positions');
    } else {
      setNotice({ ok: false, text: res.reason || 'Could not open virtual scalp.' });
    }
  };

  const handleClosePaperManual = (idOrPair: string) => {
    setPaperState((prev) => closePaperFuturesPositionManual(prev, idOrPair));
    setNotice({ ok: true, text: `Closed virtual ${idOrPair} position and booked P&L to ${formatFullPaperAccount(paperState.startingEquityUsdt)} Paper wallet.` });
  };

  const handleStressScenario = (scenario: 'pump_profit' | 'be_pullback_save' | 'flash_dump_sl') => {
    const highAcc = paperState.config.highAccuracySwingMode !== false;
    setPaperState((prev) => simulatePaperFuturesImpulse(prev, scenario, setups));
    const desc =
      scenario === 'pump_profit'
        ? highAcc
          ? 'Simulated +1.52% TP1 (50% booked) → +2.10% peak → 0.42% Peak Trail booked remaining runner in green!'
          : 'Simulated +0.58% TP1 (50% booked) → +0.95% peak → 0.24% Peak Trail booked remaining runner in green!'
        : scenario === 'be_pullback_save'
          ? highAcc
            ? 'Simulated +0.92% jump then pullback → Smart Break-Even Lock (+0.18%) closed in guaranteed net green!'
            : 'Simulated +0.49% jump then pullback → Smart Break-Even Lock (+0.14%) closed in guaranteed net green!'
          : highAcc
            ? 'Simulated -1.30% flash dump → Noise-Safe Hard SL capped loss cleanly without liquidation!'
            : 'Simulated -0.75% flash dump → Noise-Safe Tight Hard SL capped loss cleanly without liquidation!';
    setNotice({ ok: true, text: desc });
  };

  const handleChangePaperFuturesAccountSize = (nextAmountUsdt: number) => {
    const safeTarget = sanitizePaperAccountSize(nextAmountUsdt, paperState.startingEquityUsdt);
    const result = computePaperAccountAdjustment({
      currentStartingUsdt: paperState.startingEquityUsdt,
      currentFreeBalanceUsdt: paperState.walletBalanceUsdt,
      targetStartingUsdt: safeTarget,
      openPositionsCount: paperState.positions.length,
      closedTradesCount: paperState.closedTrades.length,
    });
    if (!result.ok) {
      setNotice({ ok: false, text: result.message });
      return;
    }
    setPaperState((prev) => {
      const inner = computePaperAccountAdjustment({
        currentStartingUsdt: prev.startingEquityUsdt,
        currentFreeBalanceUsdt: prev.walletBalanceUsdt,
        targetStartingUsdt: safeTarget,
        openPositionsCount: prev.positions.length,
        closedTradesCount: prev.closedTrades.length,
      });
      if (!inner.ok) return prev;
      if (prev.positions.length === 0 && prev.closedTrades.length === 0) {
        return createInitialFuturesPaperState(prev.config, inner.nextStartingUsdt);
      }
      return {
        ...prev,
        startingEquityUsdt: inner.nextStartingUsdt,
        walletBalanceUsdt: inner.nextFreeBalanceUsdt,
      };
    });
    setNotice({ ok: true, text: result.message });
  };

  const handleResetPaperWallet = () => {
    if (paperState.closedTrades.length > 0) {
      const resetAtIso = new Date().toISOString();
      const closedRecords = normalizePaperFuturesToPnlRecords(paperState.closedTrades, []);
      const updatedArchive = archiveClosedProfitRecordsLocally('paper_futures', closedRecords, {
        markArchivedOnReset: true,
        resetAtIso,
      });
      setArchivedPaperFuturesHistory(updatedArchive);
      void pushProfitArchiveToServer('paper_futures', closedRecords, resetAtIso);
    }
    const targetSize = sanitizePaperAccountSize(paperState.startingEquityUsdt);
    setPaperState(createInitialFuturesPaperState(paperState.config, targetSize));
    setStartedAtIso(null);
    setStoppedAtIso(null);
    setNotice({
      ok: true,
      text: `Paper Futures Simulator reset cleanly to fresh ${formatFullPaperAccount(targetSize)}.00 virtual USDT. Past closed trade & profit history stays preserved in Lifetime / Reset Archive.`,
    });
  };

  const fixedSetups = React.useMemo(() => sortFuturesSetupsFixedOrder(setups), [setups]);
  const { sort: paperScannerSort, onSort: onSortPaperScanner } = useTableSort<
    'pair' | 'signal' | 'mark' | 'tp1'
  >();
  const sortedPaperSetups = React.useMemo(
    () =>
      sortTableRows(fixedSetups, paperScannerSort, {
        pair: (s) => s.pair,
        signal: (s) => s.scalpScore,
        mark: (s) => s.markPrice,
        tp1: (s) => s.projectedNetProfitTp1Usdt,
      }),
    [fixedSetups, paperScannerSort]
  );
  const topLeaderPair = React.useMemo(() => {
    const qualified = fixedSetups.filter((s) => s.qualified);
    const pool = qualified.length > 0 ? qualified : fixedSetups;
    if (pool.length === 0) return null;
    if (paperState.config.strategyMode === 'rally_hunter') {
      return [...pool].sort((a, b) => {
        const sA = Math.min(18, Math.abs(a.change24hPct) * 0.75) + (a.volatilityScore ?? 60) * 0.35 + a.scalpScore * 0.65;
        const sB = Math.min(18, Math.abs(b.change24hPct) * 0.75) + (b.volatilityScore ?? 60) * 0.35 + b.scalpScore * 0.65;
        return sB - sA;
      })[0]?.pair;
    }
    if (paperState.config.strategyMode === 'volatility_hunter') {
      return [...pool].sort(
        (a, b) =>
          (b.volatilityScore ?? 50) * 0.55 +
          b.scalpScore * 0.45 -
          ((a.volatilityScore ?? 50) * 0.55 + a.scalpScore * 0.45)
      )[0]?.pair;
    }
    return [...pool].sort((a, b) => b.scalpScore - a.scalpScore)[0]?.pair;
  }, [fixedSetups, paperState.config.strategyMode]);

  const selectedSetup = fixedSetups.find((s) => s.pair === selectedPair) || fixedSetups[0] || null;
  const directionToggleLabel =
    paperState.config.allowLongScalps && paperState.config.allowShortScalps
      ? 'LONG + SHORT'
      : paperState.config.allowLongScalps
        ? 'LONG ONLY'
        : 'SHORT ONLY';
  const strategyModeSummary =
    paperState.config.strategyMode === 'top_trader_swing'
      ? 'Top-Trader 4x Macro Swing (Leaderboard Pattern Edge): Wide 2.4% noise-proof SL, funding-rate contrarian carry boost, Break-Even lock at +1.2%, 35% TP1 at +2.6%, and wide progressive trailing runner for multi-wave moves (0 liquidations).'
      : paperState.config.strategyMode === 'rally_hunter'
        ? 'Shikari Rally Hunter (24x7 Multi-Stage Zero-Loss): Hunts high-momentum upward rallies (LONG) & crash cascades (SHORT), locks Fee-Cleared Break-Even at TP1, and rides remaining runner via Profit-Only Peak Trail.'
        : paperState.config.strategyMode === 'pair_hedge'
          ? 'Market-Neutral Pair Hedge: Opens LONG on #1 strongest bullish coin + SHORT on #1 weakest bearish coin (avoids double fees of Long+Short on the exact same coin).'
          : paperState.config.strategyMode === 'volatility_hunter'
            ? 'Multi-Asset Volatility Hunter: Scans active pairs and targets the highest clean-volatility mover (0.15%-0.65% 1m range + volume surge) while skipping flat chop.'
            : 'Trend Sniper (Highest Win Rate): Requires 15m + 1m alignment, live candle confirmation & EMA-9 pullback; avoids piling into correlated trades in the same direction.';

  return (
    <div data-testid="binance-futures-paper-panel" className="space-y-4">
      {/* Unmistakable VIRTUAL PAPER PRACTICE Identity Strip */}
      <div
        data-testid="futures-paper-identity-banner"
        className="px-4 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/35 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-indigo-700 dark:text-indigo-300">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>PAPER FUTURES SIMULATOR · $0 REAL RISK</span>
          </span>
          <span className="hidden sm:inline text-slate-400" aria-hidden="true">|</span>
          <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
            Started: <strong>{startedAtIso ? formatTradeDateTime(startedAtIso) : 'Not started'}</strong>
          </span>
          <span className="hidden sm:inline text-slate-400" aria-hidden="true">|</span>
          <span className="font-mono-num text-slate-600 dark:text-slate-300">
            Stopped: <strong>{stoppedAtIso ? formatTradeDateTime(stoppedAtIso) : paperState.isRunning ? 'Running' : 'Idle'}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={onSwitchToRealFutures}
          className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap"
        >
          Ready for real USDT? Switch to Real Futures →
        </button>
      </div>

      {/* Virtual Paper Hero Controls + Sub-Tabs */}
      <div className="p-4 rounded-xl bg-indigo-500/8 border border-indigo-500/30 flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
            VIRTUAL {formatFullPaperAccount(paperState.startingEquityUsdt)} FUTURES PRACTICE · LIVE 1M MARKET CANDLES · ZERO REAL MONEY
          </p>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Paper USDT-M Futures Scalper &amp; Break-Even Stress Simulator
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Test {paperState.config.leverage}x Isolated LONG &amp; SHORT scalps, Fee-Cleared Break-Even locking, and 0.24% Peak Trailing profit exits on live Binance prices using virtual {formatFullPaperAccount(paperState.startingEquityUsdt)} USDT (adjustable up to $10M) before trading real money.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PaperAccountSizeSelector
            value={paperState.startingEquityUsdt}
            onChangeAmount={handleChangePaperFuturesAccountSize}
            testIdPrefix="paper-futures"
            accent="indigo"
          />
          <button
            type="button"
            data-testid="futures-paper-autopilot-btn"
            onClick={handleTogglePaperAutopilot}
            className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              paperState.isRunning
                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {paperState.isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause Paper Scalper</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Start Paper Autopilot</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="futures-paper-tick-btn"
            onClick={() => void fetchLiveMarketSetupsAndStep()}
            disabled={syncing}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>Run 1m Tick</span>
          </button>

          <button
            type="button"
            data-testid="futures-paper-reset-btn"
            onClick={handleResetPaperWallet}
            title={`Reset Virtual ${formatFullPaperAccount(paperState.startingEquityUsdt)} Paper Futures`}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:text-rose-500 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset {formatCompactPaperAccount(paperState.startingEquityUsdt)}</span>
          </button>
        </div>
      </div>

      {/* Persistent Run Mode, Duration Timer & Smart Auto-Stop Rules */}
      <BotRunScheduleControl
        botId="paper_futures"
        runtime={{ ...runRuntime, isRunning: paperState.isRunning }}
        onUpdateSchedule={handleUpdateRunSchedule}
        sessionPnlUsdt={paperSessionEval.sessionPnlUsdt}
        sessionTrades={paperSessionEval.sessionTrades}
      />

      {/* Non-Blocking Flashing Trade-Hunting Notice (Hides automatically once a trade opens) */}
      <BotTradeHunterBanner
        botName="Paper Futures Bot"
        isRunning={paperState.isRunning}
        openPositionsCount={paperState.positions.length}
        pendingSnipersCount={paperState.pendingSnipers.length}
        leadSniperPair={paperState.pendingSnipers[0]?.pair}
        warmupTicksRemaining={paperState.warmupTicksRemaining}
        scannedPairsCount={setups.length || 6}
        accent="indigo"
        testIdPrefix="paper-futures-hunter"
      />

      {paperState.isRunning && (paperState.warmupTicksRemaining ?? 0) > 0 && (
        <div
          data-testid="futures-paper-warmup-banner"
          role="status"
          className="px-4 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs font-semibold flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            Analyzing Market Trend &amp; Volatility ({PAPER_FUTURES_WARMUP_TICKS - (paperState.warmupTicksRemaining ?? 0)}/{PAPER_FUTURES_WARMUP_TICKS} confirmation ticks) — verifying 15m direction &amp; pullback before first trade...
          </span>
          <span className="font-mono-num text-[11px]">
            No Instant Blind Entry
          </span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            notice.ok
              ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-800 dark:text-indigo-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <span className="font-mono-num text-[11px] opacity-80 shrink-0">
            Paper Tick #{paperState.cycleCount}
          </span>
        </div>
      )}

      {/* 5 Virtual Futures Paper KPIs (100% Isolated from Real Futures Wallet) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Virtual Futures Equity</p>
          <p
            data-testid="futures-paper-equity"
            className="font-mono-num text-lg font-extrabold text-slate-900 dark:text-white"
          >
            ${metrics.totalEquityUsdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p
            className={`font-mono-num text-xs font-bold ${
              metrics.netPnlUsdt >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {metrics.netPnlUsdt >= 0 ? '+' : '-'}${Math.abs(metrics.netPnlUsdt).toFixed(2)} ({metrics.netReturnPct >= 0 ? '+' : ''}{metrics.netReturnPct.toFixed(2)}%)
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Free Paper Margin</p>
          <p className="font-mono-num text-lg font-extrabold text-slate-900 dark:text-white">
            ${metrics.freeMarginUsdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            In Trade: ${metrics.allocatedMarginUsdt.toFixed(2)}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Live Virtual Open P&amp;L</p>
          <p
            className={`font-mono-num text-lg font-extrabold ${
              metrics.openUnrealizedPnlUsdt >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {metrics.openUnrealizedPnlUsdt >= 0 ? '+' : '-'}${Math.abs(metrics.openUnrealizedPnlUsdt).toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {paperState.positions.length} active scalp{paperState.positions.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Win Rate &amp; Profit Factor</p>
          <p className="font-mono-num text-lg font-extrabold text-indigo-600 dark:text-indigo-300">
            {metrics.winRatePct.toFixed(0)}% ({metrics.winCount}W / {metrics.lossCount}L)
          </p>
          <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            PF {metrics.profitFactor.toFixed(2)} · Fees ${metrics.totalFeesPaidUsdt.toFixed(2)}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">BE Saves &amp; Breaker</p>
          <p className="font-mono-num text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
            {metrics.breakEvenProtectedCount} BE Protected
          </p>
          <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            Streak {paperState.consecutiveLosses}/{paperState.config.maxConsecutiveSlHalt} ·{' '}
            {paperState.circuitBreakerTripped ? 'Halted' : 'Armed'}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Paper Futures Scalper sections"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#091020] border border-slate-200 dark:border-slate-800"
        >
          {(
            [
              { id: 'fp_scanner', label: `1m Paper Scanner (${setups.length})` },
              { id: 'fp_positions', label: `Open & Stress Test (${paperState.positions.length})` },
              {
                id: 'fp_log',
                label: `Closed & Log (${paperState.closedTrades.length + paperState.events.length})`,
              },
              { id: 'fp_rules', label: 'Near-Zero-Loss Rules' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              data-testid={`futures-paper-tab-${tab.id}`}
              onClick={() => onChangeTab(tab.id)}
              className={`h-9 px-3 rounded-lg text-xs font-bold transition-colors ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
          Synced {formatTradeDateTime(syncedAtIso)} · Virtual Notional ${paperState.config.marginPerTradeUsdt * paperState.config.leverage}
        </span>
      </div>

      {/* Compact Strategy Config Strip (Same as Real Futures so user can practice different leverage/sizes/strategies) */}
      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="font-semibold">Strategy:</span>
              <select
                aria-label="Paper Futures strategy mode"
                data-testid="futures-paper-strategy-select"
                value={paperState.config.strategyMode}
                onChange={(e) =>
                  updateConfig({ strategyMode: e.target.value as FuturesStrategyMode })
                }
                className="h-8 px-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 font-bold text-indigo-800 dark:text-indigo-200"
              >
                <option value="rally_hunter">Shikari Rally Hunter (Multi-Stage Zero-Loss)</option>
                <option value="top_trader_swing">Top-Trader 4x Swing (Leaderboard Edge)</option>
                <option value="trend_sniper">Trend Sniper (Highest Accuracy)</option>
                <option value="volatility_hunter">Volatility Hunter (Multi-Asset)</option>
                <option value="pair_hedge">Pair Hedge (LONG Strong + SHORT Weak)</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="font-semibold">Paper Margin:</span>
              <select
                aria-label="Paper Futures margin per trade"
                value={paperState.config.marginPerTradeUsdt}
                onChange={(e) => updateConfig({ marginPerTradeUsdt: Number(e.target.value) })}
                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
              >
                <option value={10}>$10 USDT</option>
                <option value={25}>$25 USDT</option>
                <option value={50}>$50 USDT</option>
                <option value={100}>$100 USDT</option>
                <option value={250}>$250 USDT</option>
                <option value={500}>$500 USDT</option>
                <option value={1000}>$1,000 USDT</option>
                <option value={2500}>$2,500 USDT</option>
                <option value={5000}>$5,000 USDT</option>
                <option value={10000}>$10,000 USDT</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="font-semibold">Leverage:</span>
              <select
                aria-label="Paper Futures leverage"
                value={paperState.config.leverage}
                onChange={(e) => updateConfig({ leverage: Number(e.target.value) })}
                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
              >
                <option value={2}>2x Isolated</option>
                <option value={3}>3x Isolated (Recommended)</option>
                <option value={4}>4x Isolated (Top-Trader Swing)</option>
                <option value={5}>5x Isolated</option>
                <option value={8}>8x Isolated</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => {
                if (paperState.config.allowLongScalps && paperState.config.allowShortScalps) {
                  updateConfig({ allowLongScalps: true, allowShortScalps: false });
                } else if (paperState.config.allowLongScalps) {
                  updateConfig({ allowLongScalps: false, allowShortScalps: true });
                } else {
                  updateConfig({ allowLongScalps: true, allowShortScalps: true });
                }
              }}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-800 dark:text-slate-200"
            >
              Bias: {directionToggleLabel}
            </button>

            {(() => {
              const paperSlotPlan = resolveFuturesEffectiveMaxPositions({
                config: paperState.config,
                walletBalanceUsdt: metrics.totalEquityUsdt,
                freeMarginUsdt: metrics.freeMarginUsdt,
                isPaper: true,
              });
              return (
                <div className="inline-flex flex-wrap items-center gap-1.5">
                  <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">Max Pos:</span>
                    <select
                      aria-label="Paper Futures max concurrent positions"
                      data-testid="futures-paper-maxpos-select"
                      value={
                        paperState.config.maxPositionsMode === 'auto'
                          ? 'auto'
                          : String(paperState.config.maxConcurrentPositions)
                      }
                      onChange={(e) => {
                        if (e.target.value === 'auto') {
                          updateConfig({ maxPositionsMode: 'auto' });
                        } else {
                          updateConfig({
                            maxPositionsMode: 'manual',
                            maxConcurrentPositions: Number(e.target.value),
                          });
                        }
                      }}
                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                    >
                      <option value="auto">Auto (Optimum by Balance)</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <option key={n} value={String(n)}>
                          {n} Trade{n === 1 ? '' : 's'}
                        </option>
                      ))}
                    </select>
                  </label>
                  {paperState.config.maxPositionsMode === 'auto' && (
                    <span
                      data-testid="futures-paper-auto-slots-caption"
                      className="text-[10px] font-mono-num font-semibold text-indigo-700 dark:text-indigo-300"
                    >
                      Auto → {paperSlotPlan.effectiveMaxPositions} slot
                      {paperSlotPlan.effectiveMaxPositions === 1 ? '' : 's'} ({paperSlotPlan.optimum.reason})
                    </span>
                  )}
                </div>
              );
            })()}

            <button
              type="button"
              data-testid="paper-whale-ob-toggle-btn"
              aria-pressed={paperState.config.whaleOrderBookFilterEnabled}
              onClick={() =>
                updateConfig({
                  whaleOrderBookFilterEnabled: !paperState.config.whaleOrderBookFilterEnabled,
                })
              }
              className={`h-8 px-2.5 rounded-lg border font-bold ${
                paperState.config.whaleOrderBookFilterEnabled
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              Whale &amp; OB Filter: {paperState.config.whaleOrderBookFilterEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              data-testid="paper-pullback-sniper-toggle-btn"
              aria-pressed={paperState.config.pullbackSniperEnabled}
              onClick={() =>
                updateConfig({
                  pullbackSniperEnabled: !paperState.config.pullbackSniperEnabled,
                })
              }
              className={`h-8 px-2.5 rounded-lg border font-bold ${
                paperState.config.pullbackSniperEnabled
                  ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              Pullback Sniper:{' '}
              {paperState.config.pullbackSniperEnabled
                ? `ON (${paperState.config.pullbackOffsetPct}%)`
                : 'OFF'}
            </button>

            <button
              type="button"
              data-testid="paper-futures-brain-toggle-btn"
              aria-pressed={paperState.config.adaptiveLearningEnabled}
              onClick={() =>
                updateConfig({
                  adaptiveLearningEnabled: !paperState.config.adaptiveLearningEnabled,
                })
              }
              className={`h-8 px-2.5 rounded-lg border font-bold ${
                paperState.config.adaptiveLearningEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              AI Brain Guard: {paperState.config.adaptiveLearningEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              data-testid="paper-high-accuracy-toggle-btn"
              aria-pressed={paperState.config.highAccuracySwingMode}
              onClick={() =>
                updateConfig({
                  highAccuracySwingMode: !paperState.config.highAccuracySwingMode,
                })
              }
              className={`h-8 px-2.5 rounded-lg border font-bold ${
                paperState.config.highAccuracySwingMode
                  ? 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              5m/15m High-Accuracy (1:2 R:R): {paperState.config.highAccuracySwingMode ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              data-testid="paper-maker-limit-toggle-btn"
              aria-pressed={paperState.config.makerLimitEntryEnabled}
              onClick={() =>
                updateConfig({
                  makerLimitEntryEnabled: !paperState.config.makerLimitEntryEnabled,
                })
              }
              className={`h-8 px-2.5 rounded-lg border font-bold ${
                paperState.config.makerLimitEntryEnabled
                  ? 'border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              Maker Limit (0.02% Fee): {paperState.config.makerLimitEntryEnabled ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() =>
                updateConfig({ autoBreakEvenZeroLoss: !paperState.config.autoBreakEvenZeroLoss })
              }
              className={`h-8 px-2.5 rounded-lg border font-bold ${
                paperState.config.autoBreakEvenZeroLoss
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              BE Lock ({paperState.config.highAccuracySwingMode ? '+0.85%' : '+0.45%'}):{' '}
              {paperState.config.autoBreakEvenZeroLoss ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() =>
                updateConfig({ autoPeakTrailingExit: !paperState.config.autoPeakTrailingExit })
              }
              className={`h-8 px-2.5 rounded-lg border font-bold ${
                paperState.config.autoPeakTrailingExit
                  ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500'
              }`}
            >
              {paperState.config.highAccuracySwingMode ? '0.42%' : '0.24%'} Peak Trail:{' '}
              {paperState.config.autoPeakTrailingExit ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="push-paper-futures-to-real-btn"
              onClick={() => void handleApplyPaperToRealFutures()}
              className={`h-8 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                appliedToRealDone
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300'
              }`}
            >
              {appliedToRealDone ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Applied to Real Futures!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copy Settings → Apply to Real Futures</span>
                </>
              )}
            </button>

            {paperState.circuitBreakerTripped && (
              <button
                type="button"
                onClick={() =>
                  setPaperState((prev) => ({
                    ...prev,
                    circuitBreakerTripped: false,
                    consecutiveLosses: 0,
                  }))
                }
                className="h-8 px-3 rounded-lg bg-amber-500 text-slate-950 font-bold"
              >
                Clear Paper Breaker
              </button>
            )}
          </div>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {strategyModeSummary}
        </p>

        {(() => {
          const previewMeta = buildCopiedPaperFuturesMeta(paperState.config, {
            source: 'paper_main',
          });
          return (
            <div
              data-testid="paper-applied-mode-summary"
              className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px]"
            >
              <div className="text-slate-700 dark:text-slate-300">
                <span className="font-bold text-indigo-700 dark:text-indigo-300">
                  Mode to Copy → Real:
                </span>{' '}
                <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                  {previewMeta.strategyLabel} · {previewMeta.entryFilterLabel} (Score {previewMeta.minScoreTarget}+) ·{' '}
                  {previewMeta.highAccuracySwingMode ? '5m/15m High-Acc' : 'Fast 1m'} · Sniper{' '}
                  {previewMeta.pullbackSniperEnabled ? `${previewMeta.pullbackOffsetPct.toFixed(2)}%` : 'OFF'} ·{' '}
                  ${previewMeta.marginPerTradeUsdt} × {previewMeta.leverage}x
                </span>
              </div>
              <div className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                {lastCopiedMeta
                  ? `Last Copied: ${lastCopiedMeta.strategyLabel} (${lastCopiedMeta.entryFilterShortLabel} ${lastCopiedMeta.minScoreTarget}+) @ ${formatTradeDateTime(lastCopiedMeta.copiedAtIso)}`
                  : 'Note: Copy syncs Strategy & Filter Mode (Real still needs API + Start ON)'}
              </div>
            </div>
          );
        })()}

        {/* 3-Level Entry Filter Strictness Bar */}
        <div id="paper-futures-filter-section" className="scroll-mt-20">
          <FuturesEntryFilterModeBar
            mode={paperState.config.entryFilterMode}
            qualifiedCount={setups.filter((s) => s.qualified).length}
            totalCount={setups.length}
            context="paper"
            testIdPrefix="paper-futures"
            onSelectMode={handleSelectEntryFilterMode}
          />
        </div>

        {/* 6-Question Mode Fit Quiz (Portfolio, Horizon, Risk, Experience & Psychology) */}
        <FuturesModeFitQuizCard
          context="paper"
          testIdPrefix="paper-futures"
          sectionId="paper-futures-quiz-section"
          forceOpenSignal={forceOpenQuizSignal}
          defaultOpen={false}
          onApplyRecommendation={handleApplyQuizRecommendation}
        />

        {/* 3-Mode Parallel Paper Futures Testing Arena (A/B/C Live Psychology & Portfolio Fit Lab) */}
        <div id="paper-futures-arena-section" className="scroll-mt-20">
          <FuturesPaperArenaCard
            baseConfig={paperState.config}
            arenaSetups={arenaSetups}
            pumpAlerts={pumpAlerts}
            syncedPsychologyProfile={syncedArenaProfile}
            onTriggerLiveFetch={() => void fetchLiveMarketSetupsAndStep()}
            onApplyModeToPaperBot={handleSelectEntryFilterMode}
          />
        </div>

        {/* Dedicated Sniper Entry Offset Bar: LONG -X% Lower / SHORT +X% Higher */}
        <div
          data-testid="paper-futures-sniper-offset-bar"
          className="p-3 rounded-xl border border-indigo-500/30 bg-indigo-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Sniper Entry Offset (LONG Lower / SHORT Higher)
              </span>
              <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                {paperState.config.pullbackSniperEnabled
                  ? `LONG -${paperState.config.pullbackOffsetPct.toFixed(2)}% · SHORT +${paperState.config.pullbackOffsetPct.toFixed(2)}%`
                  : 'OFF (Instant Market)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              When the bot signals a{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">LONG</strong>, it waits{' '}
              <strong className="font-mono-num">
                -{paperState.config.pullbackOffsetPct.toFixed(2)}%
              </strong>{' '}
              lower; for{' '}
              <strong className="text-rose-600 dark:text-rose-400">SHORT</strong>, it waits{' '}
              <strong className="font-mono-num">
                +{paperState.config.pullbackOffsetPct.toFixed(2)}%
              </strong>{' '}
              higher before entering.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {[0.2, 0.35, 0.5, 0.75, 1.0, 1.5].map((pct) => {
              const active = Math.abs(paperState.config.pullbackOffsetPct - pct) < 0.01;
              return (
                <button
                  key={pct}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateConfig({
                      pullbackSniperEnabled: true,
                      pullbackOffsetPct: pct,
                    })
                  }
                  className={`h-7 px-2 rounded-md text-[11px] font-mono-num font-bold border transition-colors ${
                    active
                      ? 'bg-indigo-500 text-white border-indigo-400'
                      : 'bg-slate-50 dark:bg-[#091020] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-500/50'
                  }`}
                >
                  {pct.toFixed(2)}%
                </button>
              );
            })}

            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 font-semibold ml-0.5">
              <span className="sr-only">Custom Paper Futures Sniper Entry Offset %</span>
              <input
                type="number"
                min={0.05}
                max={3.0}
                step={0.05}
                aria-label="Paper Futures Sniper Entry Offset %"
                value={paperState.config.pullbackOffsetPct}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  if (Number.isFinite(parsed) && parsed >= 0.05 && parsed <= 3.0) {
                    updateConfig({
                      pullbackSniperEnabled: true,
                      pullbackOffsetPct: Number(parsed.toFixed(2)),
                    });
                  }
                }}
                className="w-16 h-7 px-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] text-indigo-700 dark:text-indigo-300 font-mono-num text-[11px] font-bold text-right"
              />
              <span className="text-[10px] text-slate-500">%</span>
            </label>
          </div>
        </div>

        {/* All-Binance Futures Asset Universe Manager (Safe Default 6 Majors + Add/Remove Any Asset) */}
        <div className="pt-2">
          <BinanceAssetUniverseBar
            market="futures"
            activePairs={sanitizeCustomPairList(paperState.config.activePairs, 'futures')}
            onChangePairs={(nextPairs) => updateConfig({ activePairs: nextPairs })}
            title="Paper Futures Assets"
            accent="indigo"
            testIdPrefix="paper-futures-assets"
            compactNote="Safe default 20 blue-chip ($50M+) pairs active · Add/remove any Binance Futures pair"
          />
        </div>
      </div>

      {/* Binance Top-Trader Leaderboard Pattern Lab & Measured Success-Rate Benchmark */}
      <TopTraderPatternLabCard
        config={paperState.config}
        isAppAdmin={isAppAdmin}
        onOpenAdminReport={onOpenAdminReport}
        onApplyTopTraderPreset={(patch) => {
          updateConfig(patch);
          setNotice({
            ok: true,
            text: 'Top-Trader 4x Swing Preset applied (4x Isolated, 2.4% noise-proof SL, BE +1.2%, 35% TP1 +2.6% & progressive trail).',
          });
        }}
      />

      <ArmedSnipersStrip snipers={paperState.pendingSnipers} accent="indigo" />

      {/* TAB 1: LIVE 1m SCANNER + VIRTUAL PAPER EXECUTION + PUMP & CRASH RADAR */}
      {activeTab === 'fp_scanner' && (
        <div className="space-y-5">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                  Live 1m Market Feed · Virtual {formatFullPaperAccount(paperState.startingEquityUsdt)} Paper Execution ($0 Risk)
                </p>
                <h4 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                  1m Perpetual Impulse Scanner (Paper Mode)
                </h4>
              </div>
              <FlaskConical className="w-4 h-4 text-indigo-500 shrink-0" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <SortableTh label="Perpetual / 1m" sortKey="pair" sort={paperScannerSort} onSort={onSortPaperScanner} defaultDir="asc" className="py-2 pr-1.5 sm:pr-2" />
                    <SortableTh label="Signal" sortKey="signal" sort={paperScannerSort} onSort={onSortPaperScanner} className="py-2 px-1.5 sm:px-2" />
                    <SortableTh label="Mark" sortKey="mark" sort={paperScannerSort} onSort={onSortPaperScanner} align="right" className="py-2 px-1.5 sm:px-2 text-right" />
                    <SortableTh label="Est. TP1" sortKey="tp1" sort={paperScannerSort} onSort={onSortPaperScanner} align="right" className="py-2 px-1.5 sm:px-2 text-right" />
                    <th className="py-2 pl-1.5 sm:pl-2 text-right">Paper</th>
                  </tr>
                </thead>
                <tbody data-testid="futures-paper-scanner-tbody" className="divide-y divide-slate-200 dark:divide-slate-800">
                  {slicePreviewItems(sortedPaperSetups, showAllPaperScanner, 4).visibleItems.map((s) => {
                    const isSelected = selectedSetup?.pair === s.pair;
                    const isTopLeader = topLeaderPair === s.pair;
                    const scale =
                      (paperState.config.marginPerTradeUsdt * paperState.config.leverage) /
                      Math.max(1, s.notionalUsdt);
                    const estProfit = Number((s.projectedNetProfitTp1Usdt * scale).toFixed(2));
                    return (
                      <tr
                        key={s.pair}
                        data-pair={s.pair}
                        onClick={() => setSelectedPair(s.pair)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-indigo-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'
                        }`}
                      >
                        <td className="py-2.5 pr-1.5 sm:pr-2">
                          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                            <span>{s.pair}</span>
                            {isTopLeader && (
                              <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-300">
                                {paperState.config.strategyMode === 'volatility_hunter'
                                  ? '⚡ TOP VOL'
                                  : '★ TOP PICK'}
                              </span>
                            )}
                          </div>
                          <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                            RSI {s.rsi1m} · Vol {s.volumeSurgeRatio}x
                            {s.marketIntel
                              ? ` · OB ${s.marketIntel.orderBookImbalancePct >= 0 ? '+' : ''}${s.marketIntel.orderBookImbalancePct}% · W ${s.marketIntel.whaleLongPct.toFixed(0)}%L`
                              : ` · 1:${s.rewardToRiskRatio}`}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 sm:px-2">
                          <div
                            className={`inline-flex items-center gap-0.5 font-bold ${
                              s.direction === 'LONG'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {s.direction === 'LONG' ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            )}
                            <span>{s.direction}</span>
                          </div>
                          <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                            {s.scalpScore}/100 · {s.qualified ? 'Ready' : 'Wait'}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 sm:px-2 text-right font-mono-num">
                          <div className="font-bold text-slate-900 dark:text-white">{fmtPrice(s.markPrice)}</div>
                          <div className={`text-[11px] ${s.change24hPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {s.change24hPct >= 0 ? '+' : ''}{s.change24hPct.toFixed(2)}%
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 sm:px-2 text-right font-mono-num">
                          <div className="font-bold text-emerald-600 dark:text-emerald-400">+${estProfit.toFixed(2)}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            +{s.projectedRoeTp1Pct.toFixed(1)}% ROE
                          </div>
                        </td>
                        <td className="py-2.5 pl-1.5 sm:pl-2 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPair(s.pair);
                              handleOpenPaperManual(s);
                            }}
                            className="h-7 px-2 sm:px-2.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white whitespace-nowrap"
                          >
                            Paper {s.direction}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ShowMoreAssetsButton
              totalCount={sortedPaperSetups.length}
              visibleCount={slicePreviewItems(sortedPaperSetups, showAllPaperScanner, 4).visibleCount}
              defaultLimit={4}
              expanded={showAllPaperScanner}
              onToggle={() => setShowAllPaperScanner((v) => !v)}
              nounPlural="setups"
              accent="indigo"
              testId="futures-paper-scanner-show-more-btn"
              className="border-t border-slate-200 dark:border-slate-800"
            />
          </div>

          <div className="xl:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-3">
            {selectedSetup ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                      {selectedSetup.setupLabel} · Virtual $0 Risk
                    </p>
                    <h4 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                      {selectedSetup.pair} · Paper {selectedSetup.direction} {paperState.config.leverage}x
                    </h4>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    1:{selectedSetup.rewardToRiskRatio} R:R
                  </span>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Virtual Margin × Leverage</span>
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      ${paperState.config.marginPerTradeUsdt} × {paperState.config.leverage}x = ${paperState.config.marginPerTradeUsdt * paperState.config.leverage}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Tight Hard Stop-Loss</span>
                    <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                      {fmtPrice(selectedSetup.stopLossPrice)} (-{selectedSetup.stopLossDistancePct}%)
                    </span>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Fee-Cleared Break-Even</span>
                    <span className="font-mono-num font-bold text-sky-600 dark:text-sky-400 text-right">
                      Arms @ {fmtPrice(selectedSetup.breakEvenTriggerPrice)} → Locks {fmtPrice(selectedSetup.feeClearedBreakEvenPrice)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">0.24% Peak Trail Target</span>
                    <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                      {fmtPrice(selectedSetup.takeProfit1Price)} → {fmtPrice(selectedSetup.takeProfit2Price)}
                    </span>
                  </div>
                </div>

                <MarketIntelSummaryBlock
                  setup={selectedSetup}
                  pullbackSniperEnabled={paperState.config.pullbackSniperEnabled}
                  whaleOrderBookFilterEnabled={paperState.config.whaleOrderBookFilterEnabled}
                />

                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedSetup.reasonSummary}
                </p>

                <button
                  type="button"
                  data-testid="futures-paper-open-selected-btn"
                  onClick={() => handleOpenPaperManual(selectedSetup)}
                  className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    Open Virtual {selectedSetup.direction} Scalp (${paperState.config.marginPerTradeUsdt} · {paperState.config.leverage}x Paper)
                  </span>
                </button>
              </>
            ) : null}
          </div>
        </div>

        <PumpCrashRadarSection
          mode="paper"
          alerts={pumpAlerts}
          radarEnabled={paperState.config.pumpCrashRadarEnabled}
          autoTradeEnabled={paperState.config.pumpCrashAutoTradeEnabled}
          onToggleRadar={() =>
            updateConfig({ pumpCrashRadarEnabled: !paperState.config.pumpCrashRadarEnabled })
          }
          onToggleAutoTrade={() =>
            updateConfig({
              pumpCrashAutoTradeEnabled: !paperState.config.pumpCrashAutoTradeEnabled,
            })
          }
          onExecuteAlert={(alert) => handleOpenPaperManual(alert.setup)}
        />
        </div>
      )}

      {/* TAB 2: OPEN VIRTUAL SCALPS & 1-CLICK CANDLE STRESS TESTER */}
      {activeTab === 'fp_positions' && (
        <div data-testid="futures-paper-positions-tab" className="space-y-4">
          {/* Interactive Strategy Verification Bar */}
          <div className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/8 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  1-Click Virtual Candle Stress Tester ($0 Risk Verification)
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Prove visually how Fee-Cleared Break-Even saves pullbacks in net green, how 0.24% Peak Trail books top profits, and how Tight Hard SL stops crashes.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="futures-paper-sim-pump-btn"
                onClick={() => handleStressScenario('pump_profit')}
                className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Simulate +0.95% Rally (50% TP1 + Trail)</span>
              </button>

              <button
                type="button"
                data-testid="futures-paper-sim-be-btn"
                onClick={() => handleStressScenario('be_pullback_save')}
                className="h-9 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Simulate +0.49% → Pullback (Test BE Save!)</span>
              </button>

              <button
                type="button"
                data-testid="futures-paper-sim-dump-btn"
                onClick={() => handleStressScenario('flash_dump_sl')}
                className="h-9 px-3 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-200 text-xs font-bold"
              >
                Simulate -0.75% Flash Dump (Test Tight SL)
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-3">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Active Virtual Futures Positions ({paperState.positions.length})
            </h4>

            {paperState.positions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No active paper Futures positions right now. Click “Paper LONG / SHORT” on the scanner tab or run a 1-Click Candle Stress Test above.
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {slicePreviewItems(paperState.positions, showAllPaperPositions, 4).visibleItems.map((pos) => (
                    <div
                      key={pos.id}
                      data-testid="futures-paper-open-row"
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900 dark:text-white">
                          <span>{pos.pair}</span>
                          <span
                            className={
                              pos.direction === 'LONG'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }
                          >
                            PAPER {pos.direction} {pos.leverage}x Isolated
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={pos.breakEvenLocked ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'}>
                            {pos.trailingArmed
                              ? '0.24% Peak Trail Armed'
                              : pos.partialTp1Taken
                                ? '50% TP1 Booked · BE +0.14%'
                                : pos.breakEvenLocked
                                  ? 'Fee-Cleared BE Locked (+0.14%)'
                                  : 'Monitoring BE (+0.45%)'}
                          </span>
                        </div>
                        <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                          Margin ${pos.marginUsdt} · Entry {fmtPrice(pos.entryPrice)} → Mark {fmtPrice(pos.markPrice)} · Active SL{' '}
                          {pos.activeStopLossPrice ? fmtPrice(pos.activeStopLossPrice) : 'Pending'} · TP {fmtPrice(pos.targetTpPrice)} · Liq {fmtPrice(pos.liquidationPrice)}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right font-mono-num">
                          <p
                            className={`text-sm font-extrabold ${
                              pos.unrealizedPnlUsdt >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {pos.unrealizedPnlUsdt >= 0 ? '+' : '-'}${Math.abs(pos.unrealizedPnlUsdt).toFixed(3)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {pos.roePct >= 0 ? '+' : ''}{pos.roePct.toFixed(2)}% ROE
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleClosePaperManual(pos.id)}
                          className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold"
                        >
                          Book &amp; Close
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <ShowMoreAssetsButton
                  totalCount={paperState.positions.length}
                  visibleCount={slicePreviewItems(paperState.positions, showAllPaperPositions, 4).visibleCount}
                  defaultLimit={4}
                  expanded={showAllPaperPositions}
                  onToggle={() => setShowAllPaperPositions((v) => !v)}
                  nounPlural="positions"
                  accent="indigo"
                  testId="futures-paper-positions-show-more-btn"
                  className="border-t border-slate-200 dark:border-slate-800"
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CLOSED PAPER TRADES & CHRONOLOGICAL EVENT LOG */}
      {activeTab === 'fp_log' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                {showPaperFuturesResetArchive
                  ? `Lifetime & Reset Archive (${archivedPaperFuturesHistory.length})`
                  : `Closed Virtual Futures Scalps (${paperState.closedTrades.length})`}
              </h4>
              {archivedPaperFuturesHistory.length > 0 && (
                <button
                  type="button"
                  data-testid="futures-paper-toggle-reset-archive-btn"
                  onClick={() => setShowPaperFuturesResetArchive((v) => !v)}
                  className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    showPaperFuturesResetArchive
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-500/50'
                  }`}
                >
                  {showPaperFuturesResetArchive
                    ? `Current Session (${paperState.closedTrades.length})`
                    : `View Reset / Lifetime Archive (${archivedPaperFuturesHistory.length})`}
                </button>
              )}
            </div>

            {showPaperFuturesResetArchive ? (
              archivedPaperFuturesHistory.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No archived virtual Futures trades yet.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-80 overflow-y-auto text-xs">
                    {slicePreviewItems(archivedPaperFuturesHistory, showAllPaperClosed, 5).visibleItems.map((r) => (
                      <div key={r.id} data-testid="futures-paper-archived-row" className="py-2.5 flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                            <span>
                              {r.pair} · {r.side} {r.leverage}x · {r.note}
                            </span>
                          </div>
                          <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                            Entry {fmtPrice(r.entryPrice)} → Exit {fmtPrice(r.exitPrice ?? r.entryPrice)} · Fees ${r.feeUsdt.toFixed(3)} · {formatTradeDateTime(r.closedAtIso || r.openedAtIso)}
                          </p>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <span className={`font-extrabold ${r.netPnlUsdt >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {r.netPnlUsdt >= 0 ? '+' : '-'}${Math.abs(r.netPnlUsdt).toFixed(3)}
                          </span>
                          <div className="text-[11px] text-slate-400">
                            {r.roiPct >= 0 ? '+' : ''}{r.roiPct.toFixed(2)}% ROE
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <ShowMoreAssetsButton
                    totalCount={archivedPaperFuturesHistory.length}
                    visibleCount={slicePreviewItems(archivedPaperFuturesHistory, showAllPaperClosed, 5).visibleCount}
                    defaultLimit={5}
                    expanded={showAllPaperClosed}
                    onToggle={() => setShowAllPaperClosed((v) => !v)}
                    nounPlural="archived trades"
                    accent="indigo"
                    testId="futures-paper-archived-show-more-btn"
                    className="border-t border-slate-200 dark:border-slate-800"
                  />
                </>
              )
            ) : paperState.closedTrades.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No closed paper Futures trades in current session yet.
                {archivedPaperFuturesHistory.length > 0
                  ? ` (${archivedPaperFuturesHistory.length} closed trades safely preserved in Reset / Lifetime Archive above.)`
                  : ''}
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-80 overflow-y-auto text-xs">
                  {slicePreviewItems(paperState.closedTrades, showAllPaperClosed, 5).visibleItems.map((t) => {
                    const rallyRemark = detectRallySelectedTradeRemark({
                      rallySelected: t.rallySelected,
                      selectionRemark: t.selectionRemark,
                      exitReason: t.exitReason,
                      market: 'futures',
                      direction: t.direction,
                    });
                    return (
                      <div key={t.id} data-testid="futures-paper-closed-row" className="py-2.5 flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                            <span>
                              {t.pair} · {t.direction} {t.leverage}x · {t.exitReason}
                            </span>
                            {rallyRemark.isRallySelected && (
                              <span
                                data-testid="futures-paper-rally-badge"
                                className="inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                              >
                                {rallyRemark.badgeText}
                              </span>
                            )}
                          </div>
                          {rallyRemark.isRallySelected && (
                            <p
                              data-testid="futures-paper-rally-remark"
                              className="text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                            >
                              {rallyRemark.remarkLine}
                            </p>
                          )}
                          <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                            Entry {fmtPrice(t.entryPrice)} → Exit {fmtPrice(t.exitPrice)} · Fees ${t.feesUsdt.toFixed(3)} · {formatTradeDateTime(t.closedAtIso)}
                          </p>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <span className={`font-extrabold ${t.netPnlUsdt >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {t.netPnlUsdt >= 0 ? '+' : '-'}${Math.abs(t.netPnlUsdt).toFixed(3)}
                          </span>
                          <div className="text-[11px] text-slate-400">
                            {t.roePct >= 0 ? '+' : ''}{t.roePct.toFixed(2)}% ROE
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <ShowMoreAssetsButton
                  totalCount={paperState.closedTrades.length}
                  visibleCount={slicePreviewItems(paperState.closedTrades, showAllPaperClosed, 5).visibleCount}
                  defaultLimit={5}
                  expanded={showAllPaperClosed}
                  onToggle={() => setShowAllPaperClosed((v) => !v)}
                  nounPlural="trades"
                  accent="indigo"
                  testId="futures-paper-closed-show-more-btn"
                  className="border-t border-slate-200 dark:border-slate-800"
                />
              </>
            )}
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <Activity className="w-4 h-4 text-indigo-500" />
              <span>Paper Break-Even &amp; Trailing Event Log ({paperState.events.length})</span>
            </div>
            {paperState.events.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No paper scalper events logged yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-80 overflow-y-auto text-xs">
                {paperState.events.map((ev) => (
                  <div key={ev.id} className="py-2 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{ev.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{ev.detail}</p>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                      {formatTradeDateTime(ev.timestampIso)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: NEAR-ZERO-LOSS RULES */}
      {activeTab === 'fp_rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2">
            <p className="font-bold text-slate-900 dark:text-white">1. Noise-Safe Tight SL (0.48%–0.65%) + 15m Filter</p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Every virtual &amp; real scalp allocates only your chosen per-trade margin (e.g. $10) in Isolated mode. A noise-safe 0.48%–0.65% Stop-Loss survives normal 1m wicks while the 15m trend filter blocks counter-trend traps and halts after {paperState.config.maxConsecutiveSlHalt} consecutive losses.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2">
            <p className="font-bold text-slate-900 dark:text-white">2. Smart BE Lock (+0.14% at +0.45%)</p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Waiting until +0.45% before locking Break-Even at +0.14% leaves 0.31% breathing room so normal pullbacks don&apos;t stop out winners prematurely, while still covering Binance round-trip fees in net green.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2">
            <p className="font-bold text-slate-900 dark:text-white">3. 50% Fast TP1 (+0.55%) + 0.24% Peak Trail</p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              At +0.55% move, the bot instantly books 50% realized profit in cash and leaves the remaining 50% risk-free to ride the 0.24% Peak Trail (arms at +0.68%) for maximum short-time profit.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2">
            <p className="font-bold text-slate-900 dark:text-white">4. Strict Real vs Paper Isolation</p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Paper Futures never touches Binance API order routes or real USDT balances. Once your win rate and settings perform consistently here, switch cleanly to Real Futures Scalp.
            </p>
          </div>
        </div>
      )}
      {/* Paper Futures Self-Learning AI Brain (Mistake Guard, Tilt Shield & Loss Autopsy) */}
      <BotLearningBrainPanel
        deskLabel="Paper Futures Scalper"
        brain={paperFuturesBrain}
        adaptiveLearningEnabled={paperState.config.adaptiveLearningEnabled}
        onToggleAdaptiveLearning={(next) => updateConfig({ adaptiveLearningEnabled: next })}
        disableStopLossHoldMode={false}
      />

      {/* Full 10-Timeframe P&L Details, Totals, Analysis & Export (Paper Futures · $0 Real Risk) */}
      <BotPnlAnalyticsPanel
        botType="paper_futures"
        botName={`Paper Futures Scalping Bot (${formatCompactPaperAccount(paperState.startingEquityUsdt)} Virtual)`}
        localRecords={paperFuturesPnlRecords}
      />
    </div>
  );
};
