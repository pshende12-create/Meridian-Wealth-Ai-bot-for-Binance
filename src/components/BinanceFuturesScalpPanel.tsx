import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Globe,
  Loader2,
  Play,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Square,
  Zap,
} from 'lucide-react';
import {
  applyFuturesEntryFilterPreset,
  DEFAULT_FUTURES_SCALP_CONFIG,
  resolveFuturesEffectiveMaxPositions,
  sanitizeFuturesScalpConfig,
  sortFuturesSetupsFixedOrder,
  type FuturesEntryFilterMode,
  type FuturesExecutionMode,
  type FuturesScalpConfig,
  type FuturesScalpSetup,
  type FuturesStrategyMode,
  type OpenFuturesPosition,
  type PendingPullbackSniperOrder,
  type PumpCrashAlert,
} from '../utils/binanceFuturesScalper';
import { FuturesEntryFilterModeBar } from './FuturesEntryFilterModeBar';
import { FuturesModeFitQuizCard } from './FuturesModeFitQuizCard';
import {
  formatTradeDateTime,
  INITIAL_BOT_LIFECYCLE_STATE,
  recordBotLifecycleEvent,
  type BotLifecycleState,
} from '../utils/binanceLiveMonitor';
import type { FuturesDeskSubTab } from '../utils/botWorkspace';
import {
  ArmedSnipersStrip,
  MarketIntelSummaryBlock,
  PumpCrashRadarSection,
} from './FuturesRadarAndIntelCards';
import { normalizeFuturesLedgerToPnlRecords } from '../utils/botPnlAnalytics';
import {
  buildBotLearningBrain,
  type BotLearningBrainSummary,
} from '../utils/botLearningEngine';
import { BotLearningBrainPanel } from './BotLearningBrainPanel';
import { BotPnlAnalyticsPanel } from './BotPnlAnalyticsPanel';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import {
  BOT_RUNTIME_CHANGED_EVENT,
  BOT_STOP_ALL_EVENT,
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
import { sanitizeCustomPairList } from '../utils/binanceAssetUniverse';
import type { ServerOutboundIpStatus } from '../utils/binanceLiveSetup';
import {
  extractBinanceErrorRequestIp,
  formatBinanceTrustedIpList,
  mergeRecentTrustedIps,
} from '../utils/binanceStaticProxy';
import {
  buildCopiedPaperFuturesMeta,
  diagnoseRealVsPaperFuturesGap,
  loadCopiedPaperFuturesMeta,
  loadPaperFuturesConfigFromStorage,
  loadPaperFuturesRuntimeSnapshot,
  mapPaperFuturesToRealFutures,
  saveCopiedPaperFuturesMeta,
  type CopiedPaperFuturesMeta,
  type FuturesGapFixAction,
  type PaperFuturesRuntimeSnapshot,
  type RealFuturesScanDiagnostic,
} from '../utils/paperToRealSettings';
import type { PaperDipScoutSummary } from '../utils/paperDipScoutEngine';

const FUTURES_LIFECYCLE_KEY = 'smart_ai_futures_scalp_lifecycle_v1';
const RECENT_TRUSTED_IPS_STORAGE_KEY = 'smart_ai_binance_recent_trusted_ips_v1';
import {
  buildBotSettingsFingerprint,
  loadLocalAccountBotSettings,
  mergeAndSaveRealFuturesSettings,
  saveLocalAccountBotSettings,
} from '../utils/accountBotSettings';
import {
  loadAccountBotSettings,
  syncAccountBotSettings,
} from '../services/firestoreSync';

const FUTURES_CONFIG_KEY = 'smart_ai_futures_scalp_config_v1';

function loadFuturesTrustedIps(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_TRUSTED_IPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? mergeRecentTrustedIps(parsed, null) : [];
  } catch {
    return [];
  }
}

function saveFuturesTrustedIps(ips: string[]): void {
  try {
    window.localStorage.setItem(RECENT_TRUSTED_IPS_STORAGE_KEY, JSON.stringify(ips));
  } catch {
    // Ignore storage quota errors
  }
}

interface FuturesConnectionStatus {
  configured: boolean;
  connected: boolean;
  status: 'awaiting_secrets' | 'connected' | 'withdrawal_blocked' | 'error';
  environment: 'live_futures' | 'testnet_futures';
  endpointHost: string;
  serverLiveTradingEnabled: boolean;
  futuresTradingEnabled: boolean;
  withdrawalsDisabled: boolean;
  permissionsVerified: boolean;
  availableMarginUsdt: number;
  totalWalletBalanceUsdt: number;
  totalUnrealizedProfitUsdt: number;
  checkedAtIso: string;
  outboundIp?: string | null;
  staticProxyEnabled?: boolean;
  staticProxyHost?: string | null;
  message: string;
}

interface FuturesLedgerEntry {
  id: string;
  orderId: number | null;
  symbol: string;
  pair: string;
  direction: 'LONG' | 'SHORT';
  executionMode: FuturesExecutionMode;
  leverage: number;
  marginUsdt: number;
  notionalUsdt: number;
  qty: number;
  entryPrice: number;
  exitPrice: number | null;
  stopLossPrice: number;
  takeProfitPrice: number;
  feeClearedBePrice: number;
  status: string;
  realizedPnlUsdt: number;
  openedAtIso: string;
  closedAtIso: string | null;
  note: string;
}

interface FuturesScalpEvent {
  id: string;
  timestampIso: string;
  kind: string;
  symbol: string;
  title: string;
  detail: string;
}

interface FuturesActivityResponse {
  status: FuturesConnectionStatus;
  config: FuturesScalpConfig;
  setups: FuturesScalpSetup[];
  pumpAlerts?: PumpCrashAlert[];
  pendingSnipers?: PendingPullbackSniperOrder[];
  openPositions: OpenFuturesPosition[];
  ledger: FuturesLedgerEntry[];
  events: FuturesScalpEvent[];
  dailyStats: {
    dateKey: string;
    startingEquityUsdt: number;
    realizedPnlUsdt: number;
    consecutiveLosses: number;
  };
  paperDipScoutSummary?: PaperDipScoutSummary;
  scanDiagnostic?: RealFuturesScanDiagnostic;
  syncedAtIso: string;
}

interface Props {
  userId?: string | null;
  activeTab: FuturesDeskSubTab;
  onChangeTab: (tab: FuturesDeskSubTab) => void;
  onSwitchToPaperFutures?: () => void;
  forceOpenQuizSignal?: number;
}

function loadSavedLifecycle(): BotLifecycleState {
  try {
    const savedRuntime = loadSavedBotRuntime('real_futures');
    const raw = window.localStorage.getItem(FUTURES_LIFECYCLE_KEY);
    if (!raw) {
      return {
        ...INITIAL_BOT_LIFECYCLE_STATE,
        isActive: savedRuntime.isRunning,
        lastStartedAtIso: savedRuntime.lastStartedAtIso,
        lastStoppedAtIso: savedRuntime.lastStoppedAtIso,
      };
    }
    const parsed = JSON.parse(raw) as Partial<BotLifecycleState>;
    const events = Array.isArray(parsed.events) ? parsed.events : [];
    const shouldStayActive = Boolean(savedRuntime.isRunning);
    return {
      isActive: shouldStayActive,
      lastStartedAtIso: savedRuntime.lastStartedAtIso ?? parsed.lastStartedAtIso ?? null,
      lastStoppedAtIso: savedRuntime.lastStoppedAtIso ?? parsed.lastStoppedAtIso ?? null,
      events,
    };
  } catch {
    return INITIAL_BOT_LIFECYCLE_STATE;
  }
}

function loadSavedConfig(): FuturesScalpConfig {
  try {
    const raw = window.localStorage.getItem(FUTURES_CONFIG_KEY);
    if (!raw) return DEFAULT_FUTURES_SCALP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<FuturesScalpConfig>;
    return sanitizeFuturesScalpConfig({
      ...parsed,
      maxConsecutiveSlHalt:
        parsed.maxConsecutiveSlHalt === 2
          ? DEFAULT_FUTURES_SCALP_CONFIG.maxConsecutiveSlHalt
          : parsed.maxConsecutiveSlHalt,
    });
  } catch {
    return DEFAULT_FUTURES_SCALP_CONFIG;
  }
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

function fmtPrice(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '$0.00';
  if (val >= 1000) return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val >= 10) return `$${val.toFixed(3)}`;
  if (val >= 1) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(5)}`;
}

export const BinanceFuturesScalpPanel: React.FC<Props> = ({
  userId = null,
  activeTab,
  onChangeTab,
  onSwitchToPaperFutures,
  forceOpenQuizSignal,
}) => {
  const [lifecycle, setLifecycle] = React.useState<BotLifecycleState>(() => loadSavedLifecycle());
  const [config, setConfig] = React.useState<FuturesScalpConfig>(() => {
    const accountSaved = loadLocalAccountBotSettings(userId);
    return accountSaved.hasCustomSavedRealFutures ? accountSaved.realFutures : loadSavedConfig();
  });
  const cloudSyncTimerRef = React.useRef<number | null>(null);
  const lastCloudFingerprintRef = React.useRef<string>('');
  const [status, setStatus] = React.useState<FuturesConnectionStatus | null>(null);
  const [setups, setSetups] = React.useState<FuturesScalpSetup[]>([]);
  const [pumpAlerts, setPumpAlerts] = React.useState<PumpCrashAlert[]>([]);
  const [pendingSnipers, setPendingSnipers] = React.useState<PendingPullbackSniperOrder[]>([]);
  const [customRadarSetup, setCustomRadarSetup] = React.useState<FuturesScalpSetup | null>(null);
  const [openPositions, setOpenPositions] = React.useState<OpenFuturesPosition[]>([]);
  const [ledger, setLedger] = React.useState<FuturesLedgerEntry[]>([]);
  const [events, setEvents] = React.useState<FuturesScalpEvent[]>([]);
  const [dailyStats, setDailyStats] = React.useState({
    dateKey: new Date().toISOString().slice(0, 10),
    startingEquityUsdt: 0,
    realizedPnlUsdt: 0,
    consecutiveLosses: 0,
  });
  const [selectedPair, setSelectedPair] = React.useState<string>('BTCUSDT');
  const [syncing, setSyncing] = React.useState(false);
  const [connecting, setConnecting] = React.useState(false);
  const [submittingOrder, setSubmittingOrder] = React.useState(false);
  const [closingPair, setClosingPair] = React.useState<string | null>(null);
  const [confirmLiveFutures, setConfirmLiveFutures] = React.useState(false);
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [syncedAtIso, setSyncedAtIso] = React.useState(() => new Date().toISOString());
  const [showAllOpenPositions, setShowAllOpenPositions] = React.useState(false);
  const [showAllScanner, setShowAllScanner] = React.useState(false);
  const [outboundIp, setOutboundIp] = React.useState<string | null>(null);
  const [outboundStatus, setOutboundStatus] = React.useState<ServerOutboundIpStatus | null>(null);
  const [loadingOutboundIp, setLoadingOutboundIp] = React.useState(false);
  const [recentTrustedIps, setRecentTrustedIps] = React.useState<string[]>(() =>
    typeof window !== 'undefined' ? loadFuturesTrustedIps() : []
  );
  const [copiedIp, setCopiedIp] = React.useState(false);
  const [copiedToken, setCopiedToken] = React.useState('');
  const [copiedPaperSettings, setCopiedPaperSettings] = React.useState(false);
  const [runRuntime, setRunRuntime] = React.useState<BotRunRuntimeState>(() =>
    loadSavedBotRuntime('real_futures')
  );
  const [sessionStats, setSessionStats] = React.useState<{
    sessionPnlUsdt: number;
    sessionTrades: number;
  }>({ sessionPnlUsdt: 0, sessionTrades: 0 });
  const [savingRunSchedule, setSavingRunSchedule] = React.useState(false);
  const [serverLoopAvailable, setServerLoopAvailable] = React.useState(true);
  const [serverLearningBrain, setServerLearningBrain] =
    React.useState<BotLearningBrainSummary | null>(null);
  const [paperDipScoutSummary, setPaperDipScoutSummary] =
    React.useState<PaperDipScoutSummary | null>(null);
  const [scanDiagnostic, setScanDiagnostic] =
    React.useState<RealFuturesScanDiagnostic | null>(null);
  const [copiedMeta, setCopiedMeta] = React.useState<CopiedPaperFuturesMeta | null>(() =>
    typeof window !== 'undefined' ? loadCopiedPaperFuturesMeta() : null
  );
  const [paperSnapshot, setPaperSnapshot] = React.useState<PaperFuturesRuntimeSnapshot>(() =>
    loadPaperFuturesRuntimeSnapshot()
  );

  const lifecycleRef = React.useRef(lifecycle);
  lifecycleRef.current = lifecycle;

  const persistLifecycle = React.useCallback((next: BotLifecycleState) => {
    lifecycleRef.current = next;
    setLifecycle(next);
    try {
      window.localStorage.setItem(FUTURES_LIFECYCLE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota
    }
  }, []);

  const mergeTrustedIpList = React.useCallback(
    (primaryIp?: string | null, serverList?: string[] | null) => {
      if (!primaryIp && (!serverList || serverList.length === 0)) return;
      setRecentTrustedIps((prev) => {
        const next = mergeRecentTrustedIps([...(serverList ?? []), ...prev], primaryIp);
        saveFuturesTrustedIps(next);
        return next;
      });
    },
    []
  );

  const fetchFuturesOutboundIp = React.useCallback(
    async (forceRefresh = false) => {
      setLoadingOutboundIp(true);
      try {
        const url = forceRefresh
          ? '/api/binance-bot/live/outbound-ip?refresh=1'
          : '/api/binance-bot/live/outbound-ip';
        const res = await fetch(url).catch(() => null);
        const ipJson = res && res.ok ? await safeJson<ServerOutboundIpStatus>(res) : null;
        if (ipJson) {
          setOutboundStatus(ipJson);
          if (ipJson.ip) setOutboundIp(ipJson.ip);
          mergeTrustedIpList(ipJson.ip, ipJson.recentTrustedIps);
        }
      } finally {
        setLoadingOutboundIp(false);
      }
    },
    [mergeTrustedIpList]
  );

  const syncFuturesActivity = React.useCallback(async () => {
    setSyncing(true);
    try {
      const [actRes, ipRes, learnRes] = await Promise.all([
        fetch('/api/binance-futures/activity').catch(() => null),
        fetch('/api/binance-bot/live/outbound-ip').catch(() => null),
        fetch('/api/binance-futures/learning').catch(() => null),
      ]);
      const data = actRes && actRes.ok ? await safeJson<FuturesActivityResponse>(actRes) : null;
      if (data) {
        setStatus(data.status);
        const errIp = extractBinanceErrorRequestIp(data.status?.message);
        if (errIp || data.status?.outboundIp) {
          const bestIp = errIp ?? data.status?.outboundIp ?? null;
          if (bestIp) setOutboundIp((prev) => prev ?? bestIp);
          mergeTrustedIpList(bestIp, null);
        }
        setSetups(Array.isArray(data.setups) ? data.setups : []);
        if (Array.isArray(data.pumpAlerts)) setPumpAlerts(data.pumpAlerts);
        if (Array.isArray(data.pendingSnipers)) setPendingSnipers(data.pendingSnipers);
        setOpenPositions(Array.isArray(data.openPositions) ? data.openPositions : []);
        setLedger(Array.isArray(data.ledger) ? data.ledger : []);
        setEvents(Array.isArray(data.events) ? data.events : []);
        if (data.dailyStats) setDailyStats(data.dailyStats);
        if (data.paperDipScoutSummary) setPaperDipScoutSummary(data.paperDipScoutSummary);
        if (data.scanDiagnostic) setScanDiagnostic(data.scanDiagnostic);
        setSyncedAtIso(data.syncedAtIso || new Date().toISOString());
        setPaperSnapshot(loadPaperFuturesRuntimeSnapshot());
        setCopiedMeta(loadCopiedPaperFuturesMeta());
        setSelectedPair((prev) =>
          data.setups.some((s) => s.pair === prev) ? prev : data.setups[0]?.pair || 'BTCUSDT'
        );
      }
      const ipJson = ipRes && ipRes.ok ? await safeJson<ServerOutboundIpStatus>(ipRes) : null;
      if (ipJson) {
        setOutboundStatus(ipJson);
        if (ipJson.ip) setOutboundIp(ipJson.ip);
        mergeTrustedIpList(ipJson.ip, ipJson.recentTrustedIps);
      }
      const learnJson =
        learnRes && learnRes.ok
          ? await safeJson<{ ok?: boolean; brain?: BotLearningBrainSummary }>(learnRes)
          : null;
      if (learnJson?.ok && learnJson.brain) {
        setServerLearningBrain(learnJson.brain);
      }
    } finally {
      setSyncing(false);
    }
  }, [mergeTrustedIpList]);

  const syncServerFuturesRuntime = React.useCallback(async () => {
    try {
      const res = await fetch('/api/binance-bot/runtime-state');
      if (!res.ok) return;
      const json = await safeJson<{
        ok?: boolean;
        serverBackgroundLoopEnabled?: boolean;
        real_futures?: BotRunRuntimeState;
        sessionStats?: { real_futures?: { sessionPnlUsdt: number; sessionTrades: number } };
      }>(res);
      if (json?.ok && json.real_futures) {
        setServerLoopAvailable(Boolean(json.serverBackgroundLoopEnabled));
        setRunRuntime(json.real_futures);
        saveBotRuntime(json.real_futures);
        if (json.sessionStats?.real_futures) {
          setSessionStats(json.sessionStats.real_futures);
        }
        const currentLifecycle = lifecycleRef.current;
        if (json.real_futures.isRunning && !currentLifecycle.isActive) {
          const next = recordBotLifecycleEvent(
            currentLifecycle,
            'STARTED',
            'binance_live_spot',
            'Resumed persistent Real Futures Scalper from server'
          );
          persistLifecycle(next);
        } else if (!json.real_futures.isRunning && currentLifecycle.isActive) {
          const stopReason =
            json.real_futures.lastStopReason ||
            'Synced stopped state from server runtime';
          const next = recordBotLifecycleEvent(
            currentLifecycle,
            'STOPPED',
            'binance_live_spot',
            stopReason
          );
          persistLifecycle(next);
          if (json.real_futures.lastStopTriggerCode) {
            setNotice({
              ok: false,
              text: json.real_futures.lastStopReason || 'Real Futures Scalper auto-stopped.',
            });
          }
        }
      }
    } catch {
      // Non-blocking
    }
  }, [persistLifecycle]);

  React.useEffect(() => {
    void syncFuturesActivity();
    void syncServerFuturesRuntime();
  }, [syncFuturesActivity, syncServerFuturesRuntime]);

  React.useEffect(() => {
    const refreshLocalPaperBridge = () => {
      setPaperSnapshot(loadPaperFuturesRuntimeSnapshot());
      setCopiedMeta(loadCopiedPaperFuturesMeta());
    };
    refreshLocalPaperBridge();
    window.addEventListener('focus', refreshLocalPaperBridge);
    window.addEventListener('storage', refreshLocalPaperBridge);
    return () => {
      window.removeEventListener('focus', refreshLocalPaperBridge);
      window.removeEventListener('storage', refreshLocalPaperBridge);
    };
  }, [activeTab]);

  React.useEffect(() => {
    const onStopAll = () => {
      const nextRuntime = stopBotRunSession({
        prev: loadSavedBotRuntime('real_futures'),
        reason: 'Emergency Stop All triggered by user',
      });
      setRunRuntime(nextRuntime);
      saveBotRuntime(nextRuntime, false);
      setLifecycle((prev) => {
        if (!prev.isActive) return prev;
        const next = recordBotLifecycleEvent(
          prev,
          'STOPPED',
          'binance_live_spot',
          'Emergency Stop All triggered by user'
        );
        try {
          window.localStorage.setItem(FUTURES_LIFECYCLE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    };
    const onRuntimeChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ botId?: string; runtime?: BotRunRuntimeState }>).detail;
      if (detail?.botId !== 'real_futures' || !detail.runtime) return;
      setRunRuntime(detail.runtime);
      const shouldRun = Boolean(detail.runtime.isRunning);
      if (shouldRun !== lifecycleRef.current.isActive) {
        const next = recordBotLifecycleEvent(
          lifecycleRef.current,
          shouldRun ? 'STARTED' : 'STOPPED',
          'binance_live_spot',
          shouldRun
            ? 'Started Real Futures Scalper from Quick Bot Bar'
            : detail.runtime.lastStopReason || 'Stopped Real Futures Scalper from Quick Bot Bar'
        );
        persistLifecycle(next);
      }
    };
    window.addEventListener(BOT_STOP_ALL_EVENT, onStopAll);
    window.addEventListener(BOT_RUNTIME_CHANGED_EVENT, onRuntimeChanged);
    return () => {
      window.removeEventListener(BOT_STOP_ALL_EVENT, onStopAll);
      window.removeEventListener(BOT_RUNTIME_CHANGED_EVENT, onRuntimeChanged);
    };
  }, [persistLifecycle]);

  // High-speed 5s/10s Futures Scalping Loop (break-even + trailing + auto-entry when started)
  React.useEffect(() => {
    const intervalMs = (config.loopIntervalSec || 5) * 1000;
    const timer = window.setInterval(async () => {
      if (!lifecycle.isActive && openPositions.length === 0) {
        // Passive scanner refresh every interval when idle
        void syncFuturesActivity();
        return;
      }
      try {
        const res = await fetch('/api/binance-futures/auto-tick', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ botActive: lifecycle.isActive }),
        }).catch(() => null);
        const json =
          res && res.ok
            ? await safeJson<
                FuturesActivityResponse & {
                  skipped?: boolean;
                  runtime?: BotRunRuntimeState;
                  sessionStats?: { sessionPnlUsdt: number; sessionTrades: number };
                }
              >(res)
            : null;
        if (json && !json.skipped) {
          if (json.status) setStatus(json.status);
          if (Array.isArray(json.openPositions)) setOpenPositions(json.openPositions);
          if (Array.isArray(json.setups)) setSetups(json.setups);
          if (Array.isArray(json.pumpAlerts)) setPumpAlerts(json.pumpAlerts);
          if (Array.isArray(json.pendingSnipers)) setPendingSnipers(json.pendingSnipers);
          if (Array.isArray(json.ledger)) setLedger(json.ledger);
          if (Array.isArray(json.events)) setEvents(json.events);
          if (json.dailyStats) setDailyStats(json.dailyStats);
          if (json.paperDipScoutSummary) setPaperDipScoutSummary(json.paperDipScoutSummary);
          if (json.scanDiagnostic) setScanDiagnostic(json.scanDiagnostic);
          if (json.syncedAtIso) setSyncedAtIso(json.syncedAtIso);
          setPaperSnapshot(loadPaperFuturesRuntimeSnapshot());
          if (json.sessionStats) setSessionStats(json.sessionStats);
          if (json.runtime) {
            setRunRuntime(json.runtime);
            saveBotRuntime(json.runtime);
            if (!json.runtime.isRunning && lifecycle.isActive && json.runtime.lastStopTriggerCode) {
              const next = recordBotLifecycleEvent(
                lifecycle,
                'STOPPED',
                'binance_live_spot',
                json.runtime.lastStopReason || 'Auto-stopped by schedule rule'
              );
              persistLifecycle(next);
              setNotice({
                ok: false,
                text: json.runtime.lastStopReason || 'Futures Scalper auto-stopped.',
              });
            }
          }
        }
      } catch {
        // Ignore transient network errors
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    config.loopIntervalSec,
    lifecycle,
    openPositions.length,
    persistLifecycle,
    syncFuturesActivity,
  ]);

  // Hydrate permanently saved Real Futures settings for this user account (Firestore -> Local -> Server)
  React.useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      const localRecord = loadLocalAccountBotSettings(userId);
      let effectiveFutures = localRecord.realFutures;
      let hasCustom = localRecord.hasCustomSavedRealFutures;

      if (userId) {
        const cloudRecord = await loadAccountBotSettings(userId).catch(() => null);
        if (!cancelled && cloudRecord?.hasCustomSavedRealFutures) {
          effectiveFutures = cloudRecord.realFutures;
          hasCustom = true;
          saveLocalAccountBotSettings(userId, {
            ...localRecord,
            realFutures: effectiveFutures,
            hasCustomSavedRealFutures: true,
          });
          lastCloudFingerprintRef.current = buildBotSettingsFingerprint(userId, cloudRecord);
        }
      }

      if (!cancelled && hasCustom) {
        setConfig(effectiveFutures);
        void fetch('/api/binance-futures/automation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(effectiveFutures),
        }).catch(() => null);
      }
    };
    void hydrate();
    return () => {
      cancelled = true;
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [userId]);

  const updateConfig = async (patch: Partial<FuturesScalpConfig>) => {
    const next = sanitizeFuturesScalpConfig({ ...config, ...patch });
    setConfig(next);
    const savedRecord = mergeAndSaveRealFuturesSettings(userId, next);
    try {
      window.localStorage.setItem(FUTURES_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    if (userId) {
      const fp = buildBotSettingsFingerprint(userId, savedRecord);
      if (fp !== lastCloudFingerprintRef.current) {
        if (cloudSyncTimerRef.current !== null) {
          window.clearTimeout(cloudSyncTimerRef.current);
        }
        cloudSyncTimerRef.current = window.setTimeout(() => {
          lastCloudFingerprintRef.current = fp;
          void syncAccountBotSettings(userId, savedRecord);
        }, 1200);
      }
    }
    await fetch('/api/binance-futures/automation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    }).catch(() => null);
    if (
      patch.entryFilterMode !== undefined ||
      patch.highAccuracySwingMode !== undefined ||
      patch.whaleOrderBookFilterEnabled !== undefined
    ) {
      void syncFuturesActivity();
    }
  };

  const handleSelectEntryFilterMode = (mode: FuturesEntryFilterMode) => {
    const presetConfig = applyFuturesEntryFilterPreset(config, mode);
    void updateConfig({
      entryFilterMode: presetConfig.entryFilterMode,
      pullbackSniperEnabled: presetConfig.pullbackSniperEnabled,
      pullbackOffsetPct: presetConfig.pullbackOffsetPct,
      cooldownSec: presetConfig.cooldownSec,
    });
    setNotice({
      ok: true,
      text:
        mode === 'balanced_active'
          ? 'Real Futures filter set to Balanced Active (Score 70+, 0.18% Pullback Sniper). Isolated Margin, Hard SL, Break-Even & Daily Halt remain active.'
          : mode === 'fast_active'
            ? 'Real Futures filter set to Fast Active (Score 60+, instant entry). Keep small margin ($10) & low 2x-3x Isolated leverage.'
            : 'Real Futures filter set to Ultra-Strict Sniper (Score 82+, 0.50% Pullback Sniper) — safest default.',
    });
  };

  const handleApplyQuizRecommendation = (rec: {
    mode: FuturesEntryFilterMode;
    leverage: number;
    marginPerTradeUsdt: number;
    dailyMaxLossPct: number;
  }) => {
    const presetConfig = applyFuturesEntryFilterPreset(config, rec.mode);
    void updateConfig({
      entryFilterMode: presetConfig.entryFilterMode,
      pullbackSniperEnabled: presetConfig.pullbackSniperEnabled,
      pullbackOffsetPct: presetConfig.pullbackOffsetPct,
      cooldownSec: presetConfig.cooldownSec,
      leverage: rec.leverage,
      marginPerTradeUsdt: rec.marginPerTradeUsdt,
      dailyMaxLossPct: rec.dailyMaxLossPct,
    });
    setNotice({
      ok: true,
      text: `Quiz Recommendation Applied to Real Futures: ${rec.mode.replace('_', ' ')} (${rec.leverage}x Isolated · $${rec.marginPerTradeUsdt} margin · -${rec.dailyMaxLossPct}% daily halt).`,
    });
  };

  const handleCopyPaperFuturesToReal = () => {
    const paperRead = loadPaperFuturesConfigFromStorage();
    const mapped = mapPaperFuturesToRealFutures(paperRead.config, config);
    const meta = buildCopiedPaperFuturesMeta(mapped.nextConfig, {
      source: paperRead.found ? 'paper_main' : 'paper_default',
      summaryLines: mapped.summaryLines,
      summaryText: mapped.summaryText,
    });
    saveCopiedPaperFuturesMeta(meta);
    setCopiedMeta(meta);
    setPaperSnapshot(loadPaperFuturesRuntimeSnapshot());
    void updateConfig(mapped.nextConfig);
    setCopiedPaperSettings(true);
    window.setTimeout(() => setCopiedPaperSettings(false), 3500);
    setNotice({
      ok: true,
      text: paperRead.found
        ? mapped.summaryText
        : `No custom Paper Futures settings saved yet — applied safe Paper default settings (${mapped.summaryLines.join(' · ')}).`,
    });
  };

  const handleTestFuturesConnection = async (preferredEnv: 'auto' | 'live_futures' | 'testnet_futures' = 'auto') => {
    setConnecting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/binance-futures/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredEnv }),
      });
      const json = await safeJson<FuturesConnectionStatus>(res);
      if (json) {
        setStatus(json);
        const errIp = extractBinanceErrorRequestIp(json.message);
        const bestIp = errIp ?? json.outboundIp ?? null;
        if (bestIp) {
          setOutboundIp(bestIp);
          mergeTrustedIpList(bestIp, null);
        }
        setNotice({ ok: json.connected, text: json.message });
        if (json.connected) {
          void syncFuturesActivity();
        } else {
          void fetchFuturesOutboundIp(true);
        }
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleUpdateRunSchedule = async (patch: Partial<BotRunScheduleConfig>) => {
    setSavingRunSchedule(true);
    const optimistic = updateBotRunScheduleState({ prev: runRuntime, patch });
    setRunRuntime(optimistic);
    saveBotRuntime(optimistic);
    try {
      const res = await fetch('/api/binance-bot/runtime-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_SCHEDULE',
          botId: 'real_futures',
          schedule: patch,
        }),
      });
      const json = await safeJson<{ ok?: boolean; real_futures?: BotRunRuntimeState }>(res);
      if (json?.ok && json.real_futures) {
        setRunRuntime(json.real_futures);
        saveBotRuntime(json.real_futures);
      }
    } catch {
      // Optimistic local state already persisted
    } finally {
      setSavingRunSchedule(false);
    }
  };

  const handleStartScalper = () => {
    const next = recordBotLifecycleEvent(
      lifecycle,
      'STARTED',
      'binance_live_spot',
      `Futures Scalper started (${config.leverage}x Isolated · $${config.marginPerTradeUsdt}/scalp)`
    );
    persistLifecycle(next);
    const closedFut = ledger.filter(
      (t) => t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL'
    );
    const realizedPnl = closedFut.reduce((acc, t) => acc + (Number(t.realizedPnlUsdt) || 0), 0);
    const nextRuntime = startBotRunSession({
      prev: runRuntime,
      currentRealizedPnlUsdt: realizedPnl,
      currentClosedTradeCount: closedFut.length,
      currentConsecutiveSl: dailyStats.consecutiveLosses,
    });
    setRunRuntime(nextRuntime);
    saveBotRuntime(nextRuntime);
    void fetch('/api/binance-bot/runtime-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'START',
        botId: 'real_futures',
        schedule: runRuntime.schedule,
      }),
    })
      .then((r) => safeJson<{ ok?: boolean; real_futures?: BotRunRuntimeState }>(r))
      .then((json) => {
        if (json?.ok && json.real_futures) {
          setRunRuntime(json.real_futures);
          saveBotRuntime(json.real_futures);
        }
      })
      .catch(() => null);
    setNotice({
      ok: true,
      text: status?.connected
        ? `Futures Scalper STARTED — scanning 1m candles every ${config.loopIntervalSec}s with instant fee-cleared Break-Even lock and server background monitoring.`
        : 'Futures Scalper armed in persistent mode. Enable Futures on your Binance API key under Setup to auto-execute real USDT-M scalps.',
    });
  };

  const handleStopScalper = () => {
    const reason = 'Futures Scalper stopped manually (open positions retain exchange SL/TP)';
    const next = recordBotLifecycleEvent(lifecycle, 'STOPPED', 'binance_live_spot', reason);
    persistLifecycle(next);
    const nextRuntime = stopBotRunSession({ prev: runRuntime, reason });
    setRunRuntime(nextRuntime);
    saveBotRuntime(nextRuntime);
    void fetch('/api/binance-bot/runtime-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'STOP',
        botId: 'real_futures',
        reason,
      }),
    }).catch(() => null);
    setNotice({
      ok: true,
      text: 'Futures Scalper stopped. Any active Binance STOP_MARKET / TAKE_PROFIT orders remain active on exchange.',
    });
  };

  const selectedSetup =
    customRadarSetup ||
    setups.find((s) => s.pair === selectedPair) ||
    setups[0] ||
    null;

  const handleExecuteScalpOrder = async (mode: FuturesExecutionMode) => {
    if (!selectedSetup || submittingOrder) return;
    if (mode === 'futures_live' && !confirmLiveFutures) {
      setNotice({
        ok: false,
        text: 'Tick the Live Futures confirmation box before submitting a real leveraged order.',
      });
      return;
    }
    setSubmittingOrder(true);
    setNotice(null);
    try {
      const res = await fetch('/api/binance-futures/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setup: selectedSetup, executionMode: mode }),
      });
      const json = await safeJson<{
        ok?: boolean;
        message?: string;
        error?: string;
        ledger?: FuturesLedgerEntry[];
      }>(res);
      if (json?.ok) {
        if (Array.isArray(json.ledger)) setLedger(json.ledger);
        setConfirmLiveFutures(false);
        setNotice({ ok: true, text: json.message || 'Futures order submitted.' });
        void syncFuturesActivity();
      } else {
        setNotice({ ok: false, text: json?.error || json?.message || 'Futures order blocked.' });
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleCloseFuturesPosition = async (pair: string) => {
    setClosingPair(pair);
    try {
      const res = await fetch('/api/binance-futures/close-position', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pair }),
      });
      const json = await safeJson<{ ok?: boolean; message?: string; error?: string }>(res);
      setNotice({
        ok: Boolean(json?.ok),
        text: json?.message || json?.error || 'Close request finished.',
      });
      void syncFuturesActivity();
    } finally {
      setClosingPair(null);
    }
  };

  const handleCopyText = async (text: string, tokenId?: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be blocked in sandboxed frames
    }
    if (tokenId === 'ip' || text === outboundIp) {
      setCopiedIp(true);
      window.setTimeout(() => setCopiedIp(false), 1800);
    }
    const key = tokenId ?? text;
    setCopiedToken(key);
    window.setTimeout(() => setCopiedToken((cur) => (cur === key ? '' : cur)), 1800);
  };

  const handleCopyIp = async () => {
    if (!outboundIp) return;
    await handleCopyText(outboundIp, 'ip');
  };

  const isConnected = Boolean(status?.connected);
  const topScoredSetup = React.useMemo(() => {
    if (setups.length === 0) return null;
    return [...setups].sort((a, b) => (b.scalpScore || 0) - (a.scalpScore || 0))[0] ?? null;
  }, [setups]);

  const gapDiagnosis = React.useMemo(
    () =>
      diagnoseRealVsPaperFuturesGap({
        realConnected: isConnected,
        realIsRunning: lifecycle.isActive,
        realStatusMessage: status?.message,
        realConfig: config,
        realOpenPositionsCount: openPositions.length,
        realPendingSnipersCount: pendingSnipers.length,
        qualifiedCount: setups.filter((s) => s.qualified).length,
        totalScanned: setups.length,
        topSetupPair: topScoredSetup?.pair ?? scanDiagnostic?.topPair ?? null,
        topSetupScore: topScoredSetup?.scalpScore ?? scanDiagnostic?.topScore ?? 0,
        availableMarginUsdt: status?.availableMarginUsdt ?? 0,
        dailyRealizedPnlUsdt: dailyStats.realizedPnlUsdt,
        dailyStartingEquityUsdt: dailyStats.startingEquityUsdt,
        consecutiveLosses: dailyStats.consecutiveLosses,
        scanDiagnostic,
        paperSnapshot,
        copiedMeta,
      }),
    [
      isConnected,
      lifecycle.isActive,
      status?.message,
      status?.availableMarginUsdt,
      config,
      openPositions.length,
      pendingSnipers.length,
      setups,
      topScoredSetup,
      scanDiagnostic,
      dailyStats,
      paperSnapshot,
      copiedMeta,
    ]
  );

  const handleGapFixAction = (action: FuturesGapFixAction) => {
    if (action === 'connect_api') {
      onChangeTab('futures_setup');
      return;
    }
    if (action === 'start_real') {
      handleStartScalper();
      return;
    }
    if (action === 'sync_paper_mode') {
      handleCopyPaperFuturesToReal();
      return;
    }
    if (action === 'switch_balanced') {
      handleSelectEntryFilterMode('balanced_active');
      return;
    }
    if (action === 'check_brain') {
      const el = document.getElementById('real-futures-filter-section');
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setNotice({
        ok: true,
        text: 'Paper Futures skips Accuracy Auto-Halt (enforceAccuracyHalt=false), while Real Futures protects your USDT by enforcing Super Brain cooldowns & accuracy guards. You can switch Real to Balanced Active or adjust AI Brain Guard below.',
      });
    }
  };

  const directionToggleLabel =
    config.allowLongScalps && config.allowShortScalps
      ? 'LONG + SHORT'
      : config.allowLongScalps
        ? 'LONG Only'
        : 'SHORT Only';

  const futuresPnlLocalRecords = React.useMemo(
    () => normalizeFuturesLedgerToPnlRecords(ledger, openPositions),
    [ledger, openPositions]
  );

  const { sort: scannerSort, onSort: onSortScanner } = useTableSort<
    'pair' | 'signal' | 'price' | 'roe'
  >();

  return (
    <div data-testid="binance-futures-scalp-panel" className="space-y-5">
      {/* Futures Desk Lifecycle & Mode Strip */}
      <div
        id="start-bot-screen-futures_scalp"
        data-testid="futures-bot-lifecycle-banner"
        className="px-4 py-2.5 rounded-xl bg-amber-500/8 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs scroll-mt-24"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num">
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
            Scalper Started:{' '}
            <strong className="font-bold">
              {lifecycle.lastStartedAtIso
                ? formatTradeDateTime(lifecycle.lastStartedAtIso)
                : 'Not started yet'}
            </strong>
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
          <span className="text-rose-700 dark:text-rose-400 font-semibold">
            Scalper Stopped:{' '}
            <strong className="font-bold">
              {lifecycle.lastStoppedAtIso
                ? formatTradeDateTime(lifecycle.lastStoppedAtIso)
                : 'Not stopped yet'}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
          <span>REAL USDT-M · {config.leverage}x ISOLATED</span>
          <span aria-hidden="true">·</span>
          <span>{config.highAccuracySwingMode ? '5m/15m/1h (1:2 R:R)' : 'Fast 1m Scalp'}</span>
          <span aria-hidden="true">·</span>
          <span>50% TP1 @ {config.highAccuracySwingMode ? '+1.45%' : '+0.55%'}</span>
          <span aria-hidden="true">·</span>
          <span>
            BE {config.highAccuracySwingMode ? '+0.18% @ +0.85%' : '+0.14% @ +0.45%'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Peak Trail {config.highAccuracySwingMode ? '0.42%' : '0.24%'}</span>
          {config.makerLimitEntryEnabled && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">Maker 0.02%</span>
            </>
          )}
          {onSwitchToPaperFutures && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                data-testid="futures-switch-to-paper-btn"
                onClick={onSwitchToPaperFutures}
                className="font-sans font-bold text-indigo-700 dark:text-indigo-300 hover:underline"
              >
                Practice in Paper Futures ($0 Risk) →
              </button>
            </>
          )}
        </div>
      </div>

      {/* Persistent Run Mode, Duration Timer & Smart Auto-Stop Rules */}
      <BotRunScheduleControl
        botId="real_futures"
        runtime={{ ...runRuntime, isRunning: lifecycle.isActive }}
        onUpdateSchedule={(patch) => void handleUpdateRunSchedule(patch)}
        isRealBot
        serverLoopActive={serverLoopAvailable}
        sessionPnlUsdt={sessionStats.sessionPnlUsdt}
        sessionTrades={sessionStats.sessionTrades}
        saving={savingRunSchedule}
      />

      {/* Futures Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Real USDT-M Futures Scalper sections"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#091020] border border-slate-200 dark:border-slate-800"
        >
          {(
            [
              {
                id: 'futures_monitor',
                label: `Futures Scalper Live${openPositions.length > 0 ? ` (${openPositions.length} Open)` : ''}`,
              },
              { id: 'futures_setup', label: 'Futures API & Guardrails' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              data-testid={`binance-bot-tab-${t.id}`}
              onClick={() => onChangeTab(t.id)}
              className={`h-9 px-3.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void syncFuturesActivity()}
            disabled={syncing}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>Scan 1m Market</span>
          </button>

          {!lifecycle.isActive ? (
            <button
              type="button"
              data-testid="futures-start-bot-btn"
              onClick={handleStartScalper}
              className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Futures Scalper</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="futures-stop-bot-btn"
              onClick={handleStopScalper}
              className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop Scalper</span>
            </button>
          )}
        </div>
      </div>

      {/* Non-Blocking Flashing Trade-Hunting Notice (Only when Binance Futures API is connected & running) */}
      <BotTradeHunterBanner
        botName="Real Futures Bot"
        isRunning={lifecycle.isActive && isConnected}
        openPositionsCount={openPositions.length}
        pendingSnipersCount={pendingSnipers.length}
        leadSniperPair={pendingSnipers[0]?.pair}
        scannedPairsCount={setups.length || 6}
        accent="amber"
        testIdPrefix="real-futures-hunter"
      />

      {!isConnected && status && (
        <div
          data-testid="futures-api-blocker-banner"
          className="px-4 py-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <p className="font-bold text-amber-800 dark:text-amber-200">
              {lifecycle.isActive
                ? 'Real Futures Scalper Armed — Waiting for Binance Futures Connection'
                : 'Connect Binance Futures API to Run Real Futures Bot'}
            </p>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 break-words">
              {status.message}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {outboundIp && (
              <button
                type="button"
                onClick={() => void handleCopyIp()}
                className="h-8 px-3 rounded-lg border border-sky-500/40 bg-sky-500/10 text-[11px] font-mono-num font-bold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1.5"
              >
                {copiedIp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedIp ? 'IP Copied' : `Copy IP ${outboundIp}`}</span>
              </button>
            )}
            {activeTab !== 'futures_setup' && (
              <button
                type="button"
                onClick={() => onChangeTab('futures_setup')}
                className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
              >
                Fix Futures API
              </button>
            )}
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            notice.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] font-bold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'futures_setup' ? (
        <div
          id="futures-setup-section"
          className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-4 scroll-mt-24"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                Binance USDT-M Futures API · Zero-Withdrawal Security
              </p>
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Connect Real Futures Account (fapi.binance.com)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
                Uses your existing server API keys from Settings → Secrets. Just enable{' '}
                <strong className="text-slate-900 dark:text-white">Enable Futures</strong> (keep
                Withdrawals OFF) and whitelist the server IP below on Binance API Management.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleTestFuturesConnection('auto')}
                disabled={connecting}
                className="h-9 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {connecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                <span>Verify Futures Connection</span>
              </button>
              {isConnected && (
                <button
                  type="button"
                  onClick={() => {
                    if (!lifecycle.isActive) handleStartScalper();
                    onChangeTab('futures_monitor');
                  }}
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{lifecycle.isActive ? 'Open Live Futures Desk' : 'Start Futures Scalper'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-slate-900 dark:text-white">Connection Status</p>
                <span
                  data-testid="futures-proxy-status-badge"
                  className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                    outboundStatus?.staticProxyEnabled || status?.staticProxyEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {outboundStatus?.staticProxyEnabled || status?.staticProxyEnabled
                    ? `Static IP Active${(outboundStatus?.staticProxyHost || status?.staticProxyHost) ? ` · ${outboundStatus?.staticProxyHost || status?.staticProxyHost}` : ''}`
                    : 'Dynamic Cloud IP'}
                </span>
              </div>
              <p className={isConnected ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-600 dark:text-amber-300 font-semibold'}>
                {status?.message || 'Checking Binance USDT-M Futures status...'}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3 font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                <span>Host: {status?.endpointHost || 'fapi.binance.com'}</span>
                <span>·</span>
                <span>Withdrawals: {status?.withdrawalsDisabled ? 'OFF (Safe)' : 'BLOCKED'}</span>
              </div>
            </div>

            <div
              data-testid="futures-server-ip-card"
              className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-[#091020] space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <Globe className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Server Outbound IP</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {outboundIp && (
                    <button
                      type="button"
                      data-testid="futures-copy-server-ip-btn"
                      onClick={() => void handleCopyIp()}
                      className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      {copiedIp ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedIp ? 'Copied IP' : `Copy ${outboundIp}`}</span>
                    </button>
                  )}
                  {recentTrustedIps.length > 0 && (
                    <button
                      type="button"
                      data-testid="futures-copy-all-trusted-ips-btn"
                      onClick={() =>
                        void handleCopyText(formatBinanceTrustedIpList(recentTrustedIps), 'trusted_list')
                      }
                      className="h-7 px-2.5 rounded-md border border-emerald-500/40 bg-white dark:bg-[#0B1222] hover:border-emerald-500 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"
                    >
                      {copiedToken === 'trusted_list' ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied {recentTrustedIps.length} IPs</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Binance List ({recentTrustedIps.length}/20)</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loadingOutboundIp}
                    data-testid="futures-refresh-ip-btn"
                    onClick={() => void fetchFuturesOutboundIp(true)}
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:border-emerald-500 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingOutboundIp ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
                <p
                  data-testid="futures-server-ip-value"
                  className="font-mono-num text-sm font-extrabold text-emerald-700 dark:text-emerald-400"
                >
                  {loadingOutboundIp ? 'Detecting server IP...' : outboundIp || 'Detecting...'}
                </p>
                {outboundStatus?.provider && (
                  <span className="text-[10px] font-mono-num text-slate-400">
                    via {outboundStatus.provider}
                  </span>
                )}
              </div>
              {outboundStatus?.staticProxyError && (
                <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  Static Proxy Error: {outboundStatus.staticProxyError}
                </p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {outboundStatus?.staticProxyEnabled
                  ? 'Permanent Static-IP Proxy active — Spot & Futures signed orders stay locked to this single fixed IP forever.'
                  : 'Use "Copy Binance List" (space-separated, up to 20 IPs) so older server IPs stay whitelisted alongside the new one. Keep Spot-only & Futures isolated.'}
              </p>
            </div>
          </div>

          {/* Permanent Fix: Single Fixed Static Proxy IP across Cloud Container Restarts */}
          <div
            data-testid="futures-static-proxy-guide-card"
            className="p-3.5 rounded-xl border border-sky-500/30 bg-sky-500/5 dark:bg-[#091020] space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Server className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>
                  Permanent Solution: 1 Fixed Static Proxy IP (Zero Container IP Breaks)
                </span>
              </div>
              <span
                className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                  outboundStatus?.staticProxyEnabled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                }`}
              >
                {outboundStatus?.staticProxyEnabled ? 'CONFIGURED ON SERVER' : '1-TIME SECRET SETUP'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Cloud Run / AI Studio containers naturally rotate dynamic <code className="font-mono-num font-bold">34.34.x.x</code> NAT IPs after sleep or restart. Adding{' '}
              <strong className="font-mono-num text-slate-900 dark:text-white">BINANCE_STATIC_PROXY_URL</strong> once in{' '}
              <strong>AI Studio Settings → Secrets</strong> tunnels <strong>100% of Spot, SAPI, Holdings &amp; Futures</strong> API calls through a single permanent IP forever.
            </p>
            <div className="p-2.5 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                  BINANCE_STATIC_PROXY_URL
                </div>
                <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  http://user:pass@static-host:port (QuotaGuard Static / Fixie / Private VPS Squid)
                </p>
              </div>
              <button
                type="button"
                data-testid="futures-copy-static-proxy-env-btn"
                onClick={() => void handleCopyText('BINANCE_STATIC_PROXY_URL', 'env_static_proxy')}
                className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 hover:border-sky-500 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
              >
                {copiedToken === 'env_static_proxy' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-500" />
                    <span>Copied Var Name</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Secret Name</span>
                  </>
                )}
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <li>
                Create a fixed-IP HTTP CONNECT proxy (e.g. <strong>QuotaGuard Static / Fixie</strong> or a small <strong>DigitalOcean/Vultr/AWS</strong> VPS running Squid/TinyProxy) to get <strong>1 permanent Static IP</strong> + proxy URL.
              </li>
              <li>
                Open <strong>AI Studio Settings → Secrets</strong>, add{' '}
                <code className="font-mono-num font-bold text-slate-900 dark:text-white">
                  BINANCE_STATIC_PROXY_URL
                </code>
                , and save (proxy credentials never enter the browser).
              </li>
              <li>
                Save that <strong>single Static IP</strong> once in{' '}
                <strong>Binance API Management → Restrict access to trusted IPs only</strong>, then tap{' '}
                <strong>Refresh</strong> + <strong>Verify Futures Connection</strong> above.
              </li>
            </ol>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#091020]/70 space-y-1.5 text-xs">
            <p className="font-bold text-slate-900 dark:text-white">
              How to Run Real Futures Bot (3 Quick Steps):
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <li>
                Open Binance App/Web → <strong>API Management → Edit Restrictions</strong> on your API key.
              </li>
              <li>
                Enable <strong>Enable Futures</strong> (keep Withdrawals OFF) and paste either your current IP{' '}
                <strong className="font-mono-num text-slate-900 dark:text-white">
                  {outboundIp || 'shown above'}
                </strong>{' '}
                or your accumulated <strong>Binance List ({recentTrustedIps.length}/20)</strong> under Trusted IPs, then click Save.
              </li>
              <li>
                Tap <strong>Verify Futures Connection</strong> above, then switch to{' '}
                <strong>Futures Scalper Live</strong> and press the green{' '}
                <strong>Start Futures Scalper</strong> button (the card badge will turn{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">Running</strong>).
              </li>
            </ol>
          </div>
        </div>
      ) : (
        <>
          {/* Section 1: Near-Zero-Loss & Aggressive Fast-Profit Controls */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  USDT-M Isolated Futures Engine · Zero-Loss Priority &amp; Shortest-Time Exit
                </p>
                <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Fast 1m/5m Profit Scalping Controls ({config.leverage}x Isolated)
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="copy-paper-futures-to-real-btn"
                  onClick={handleCopyPaperFuturesToReal}
                  className={`h-8 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    copiedPaperSettings
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
                  }`}
                >
                  {copiedPaperSettings ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>Applied Paper Settings!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>Copy Paper Settings → Apply Real</span>
                    </>
                  )}
                </button>
                <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                  Synced {formatTradeDateTime(syncedAtIso)}
                </span>
              </div>
            </div>

            {/* Active Mode & Copied Paper Mode Visibility + Parity Strip */}
            <div
              data-testid="real-copied-paper-mode-banner"
              className={`p-3 rounded-xl border space-y-2 text-xs ${
                gapDiagnosis.modeComparison.isExactModeMatch
                  ? 'border-emerald-500/35 bg-emerald-500/8'
                  : 'border-indigo-500/35 bg-indigo-500/8'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      Active Mode &amp; Paper Copy Status
                    </span>
                    <span
                      data-testid="real-paper-mode-parity-status"
                      className={`font-mono-num text-[11px] font-bold ${
                        gapDiagnosis.modeComparison.isExactModeMatch
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {gapDiagnosis.modeComparison.isExactModeMatch
                        ? '1:1 Synced with Paper Bot ✓'
                        : `${gapDiagnosis.modeComparison.differences.length} Mode Difference vs Paper`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
                    <strong>Real Active Mode:</strong>{' '}
                    <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300">
                      {gapDiagnosis.modeComparison.realStrategyLabel}
                    </span>{' '}
                    · {gapDiagnosis.modeComparison.realFilterLabel} ·{' '}
                    {gapDiagnosis.modeComparison.realAccuracyLabel} · Sniper{' '}
                    {gapDiagnosis.modeComparison.realSniperLabel} ·{' '}
                    <span className="font-mono-num">
                      {gapDiagnosis.modeComparison.realSizingLabel} ({gapDiagnosis.modeComparison.realBiasLabel})
                    </span>
                  </p>
                  <p
                    data-testid="real-last-copied-meta-text"
                    className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed"
                  >
                    {copiedMeta ? (
                      <>
                        <strong>Last Copied ({copiedMeta.sourceLabel}):</strong>{' '}
                        <span className="font-mono-num font-bold text-indigo-700 dark:text-indigo-300">
                          {copiedMeta.strategyLabel} · {copiedMeta.entryFilterLabel} (Score {copiedMeta.minScoreTarget}+)
                        </span>{' '}
                        · {copiedMeta.highAccuracySwingMode ? '5m/15m High-Acc' : 'Fast 1m'} ·{' '}
                        Sniper {copiedMeta.pullbackSniperEnabled ? `${copiedMeta.pullbackOffsetPct.toFixed(2)}%` : 'OFF'} ·{' '}
                        <span className="font-mono-num">
                          ${copiedMeta.marginPerTradeUsdt} × {copiedMeta.leverage}x
                        </span>{' '}
                        at {formatTradeDateTime(copiedMeta.copiedAtIso)}
                      </>
                    ) : (
                      <>
                        <strong>Copy History:</strong> Abhi tak Paper se copy apply nahi hua — Real apni saved settings chalata hai. Upar{' '}
                        <strong>&ldquo;Copy Paper Settings → Apply Real&rdquo;</strong> dabane par yahan exact copied mode dikhega.
                      </>
                    )}
                  </p>
                </div>

                {!gapDiagnosis.modeComparison.isExactModeMatch && (
                  <button
                    type="button"
                    data-testid="sync-exact-paper-mode-btn"
                    onClick={handleCopyPaperFuturesToReal}
                    className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 self-start lg:self-center"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>Sync Paper Mode → Real Now</span>
                  </button>
                )}
              </div>

              {!gapDiagnosis.modeComparison.isExactModeMatch && (
                <div className="pt-1.5 border-t border-indigo-500/20 text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
                  <p className="font-semibold text-indigo-800 dark:text-indigo-200">
                    Paper vs Real Mode Mismatch Breakdown:
                  </p>
                  <p className="leading-relaxed">
                    {gapDiagnosis.modeComparison.differences
                      .map((d) => `${d.label}: Paper = ${d.paperValue} | Real = ${d.realValue}`)
                      .join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                aria-pressed={config.autoEntryEnabled}
                onClick={() => void updateConfig({ autoEntryEnabled: !config.autoEntryEnabled })}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  config.autoEntryEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/8'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <span>1. Auto Entry ({directionToggleLabel})</span>
                  <span className={config.autoEntryEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {config.autoEntryEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {config.highAccuracySwingMode
                    ? '5m/15m/1h MTF aligned + Anti-Chop Shield (Score ≥ 82, SL 0.85%–1.15%, 1:2 R:R, 3m cooldown).'
                    : 'Fast 1m EMA+RSI scalps with 15m trend filter (Score ≥ 74, tight SL 0.48%–0.65%).'}
                </p>
              </button>

              <button
                type="button"
                aria-pressed={config.autoBreakEvenZeroLoss}
                onClick={() => void updateConfig({ autoBreakEvenZeroLoss: !config.autoBreakEvenZeroLoss })}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  config.autoBreakEvenZeroLoss
                    ? 'border-emerald-500/40 bg-emerald-500/8'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <span>2. Smart Break-Even + 50% TP1</span>
                  <span className={config.autoBreakEvenZeroLoss ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {config.autoBreakEvenZeroLoss
                      ? config.highAccuracySwingMode
                        ? 'ON (+0.85%)'
                        : 'ON (+0.45%)'
                      : 'OFF'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {config.highAccuracySwingMode
                    ? 'At +0.85% locks SL at Entry +0.18% (0.67% breathing room). At +1.45% books 50% TP1 profit!'
                    : 'At +0.45% locks SL at Entry +0.14% (0.31% pullback room). At +0.55% books 50% fast TP1 profit!'}
                </p>
              </button>

              <button
                type="button"
                aria-pressed={config.autoPeakTrailingExit}
                onClick={() => void updateConfig({ autoPeakTrailingExit: !config.autoPeakTrailingExit })}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  config.autoPeakTrailingExit
                    ? 'border-amber-500/40 bg-amber-500/8'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <span>
                    3. {config.highAccuracySwingMode ? '0.42%' : 'Tight 0.24%'} Peak Trail Exit
                  </span>
                  <span className={config.autoPeakTrailingExit ? 'text-amber-600 dark:text-amber-300' : 'text-slate-400'}>
                    {config.autoPeakTrailingExit ? 'ON (5s Loop)' : 'OFF'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {config.highAccuracySwingMode
                    ? 'Once +1.75% hits, ratchets 0.42% Peak Trail on the remaining runner to capture full 1:2+ swings.'
                    : 'Once +0.68% hits, ratchets tight 0.24% trail on the remaining runner and closes cleanly on peak dip.'}
                </p>
              </button>
            </div>

            {/* Compact Control Strip: Margin, Leverage, Max Positions, Direction */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Margin:</span>
                  <select
                    aria-label="Futures scalp margin per trade"
                    value={config.marginPerTradeUsdt}
                    onChange={(e) => void updateConfig({ marginPerTradeUsdt: Number(e.target.value) })}
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                  >
                    <option value={5}>$5 USDT</option>
                    <option value={10}>$10 USDT</option>
                    <option value={25}>$25 USDT</option>
                    <option value={50}>$50 USDT</option>
                    <option value={100}>$100 USDT</option>
                    <option value={250}>$250 USDT</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Leverage:</span>
                  <select
                    aria-label="Futures isolated leverage"
                    value={config.leverage}
                    onChange={(e) => void updateConfig({ leverage: Number(e.target.value) })}
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                  >
                    <option value={2}>2x Isolated (Ultra Safe)</option>
                    <option value={3}>3x Isolated (Recommended)</option>
                    <option value={4}>4x Isolated (Top-Trader Swing)</option>
                    <option value={5}>5x Isolated (Aggressive)</option>
                    <option value={8}>8x Isolated (Pro High Risk)</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Speed:</span>
                  <select
                    aria-label="Futures scalp loop interval"
                    value={config.loopIntervalSec}
                    onChange={(e) => void updateConfig({ loopIntervalSec: Number(e.target.value) as 5 | 10 | 15 })}
                    className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                  >
                    <option value={5}>5s Fast Loop</option>
                    <option value={10}>10s Loop</option>
                    <option value={15}>15s Loop</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">Strategy:</span>
                  <select
                    aria-label="Real Futures strategy mode"
                    data-testid="futures-real-strategy-select"
                    value={config.strategyMode}
                    onChange={(e) =>
                      void updateConfig({ strategyMode: e.target.value as FuturesStrategyMode })
                    }
                    className="h-8 px-2 rounded-lg border border-amber-500/40 bg-amber-500/10 font-bold text-amber-800 dark:text-amber-200"
                  >
                    <option value="rally_hunter">Shikari Rally Hunter (Multi-Stage Zero-Loss)</option>
                    <option value="top_trader_swing">Top-Trader 4x Swing (Leaderboard Edge)</option>
                    <option value="trend_sniper">Trend Sniper (Highest Accuracy)</option>
                    <option value="volatility_hunter">Volatility Hunter (Multi-Asset)</option>
                    <option value="pair_hedge">Pair Hedge (LONG Strong + SHORT Weak)</option>
                  </select>
                </label>

                {(() => {
                  const totalWallet = Number(
                    status?.totalWalletBalanceUsdt ?? status?.availableMarginUsdt ?? 0
                  );
                  const availMargin = Number(status?.availableMarginUsdt ?? 0);
                  const slotPlan = resolveFuturesEffectiveMaxPositions({
                    config,
                    walletBalanceUsdt: totalWallet,
                    freeMarginUsdt: availMargin,
                    isPaper: false,
                  });
                  return (
                    <div className="inline-flex flex-wrap items-center gap-1.5">
                      <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="font-semibold">Max Pos:</span>
                        <select
                          aria-label="Real Futures max concurrent positions"
                          data-testid="futures-real-maxpos-select"
                          value={
                            config.maxPositionsMode === 'auto'
                              ? 'auto'
                              : String(config.maxConcurrentPositions)
                          }
                          onChange={(e) => {
                            if (e.target.value === 'auto') {
                              void updateConfig({ maxPositionsMode: 'auto' });
                            } else {
                              void updateConfig({
                                maxPositionsMode: 'manual',
                                maxConcurrentPositions: Number(e.target.value),
                              });
                            }
                          }}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                        >
                          <option value="auto">Auto (Optimum by Balance)</option>
                          <option value="1">1 Trade</option>
                          <option value="2">2 Trades</option>
                          <option value="3">3 Trades</option>
                          <option value="4">4 Trades</option>
                        </select>
                      </label>
                      {config.maxPositionsMode === 'auto' && (
                        <span
                          data-testid="futures-real-auto-slots-caption"
                          className="text-[10px] font-mono-num font-semibold text-amber-700 dark:text-amber-300"
                        >
                          Auto → {slotPlan.effectiveMaxPositions} slot
                          {slotPlan.effectiveMaxPositions === 1 ? '' : 's'} ({slotPlan.optimum.reason})
                        </span>
                      )}
                    </div>
                  );
                })()}

                <button
                  type="button"
                  data-testid="real-whale-ob-toggle-btn"
                  aria-pressed={config.whaleOrderBookFilterEnabled}
                  onClick={() =>
                    void updateConfig({
                      whaleOrderBookFilterEnabled: !config.whaleOrderBookFilterEnabled,
                    })
                  }
                  className={`h-8 px-2.5 rounded-lg border font-bold ${
                    config.whaleOrderBookFilterEnabled
                      ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  Whale &amp; OB Filter: {config.whaleOrderBookFilterEnabled ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  data-testid="real-pullback-sniper-toggle-btn"
                  aria-pressed={config.pullbackSniperEnabled}
                  onClick={() =>
                    void updateConfig({
                      pullbackSniperEnabled: !config.pullbackSniperEnabled,
                    })
                  }
                  className={`h-8 px-2.5 rounded-lg border font-bold ${
                    config.pullbackSniperEnabled
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  Pullback Sniper: {config.pullbackSniperEnabled ? `ON (${config.pullbackOffsetPct}%)` : 'OFF'}
                </button>

                <button
                  type="button"
                  data-testid="real-futures-brain-toggle-btn"
                  aria-pressed={config.adaptiveLearningEnabled}
                  onClick={() =>
                    void updateConfig({
                      adaptiveLearningEnabled: !config.adaptiveLearningEnabled,
                    })
                  }
                  className={`h-8 px-2.5 rounded-lg border font-bold ${
                    config.adaptiveLearningEnabled
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  AI Brain Guard: {config.adaptiveLearningEnabled ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  data-testid="real-high-accuracy-toggle-btn"
                  aria-pressed={config.highAccuracySwingMode}
                  onClick={() =>
                    void updateConfig({
                      highAccuracySwingMode: !config.highAccuracySwingMode,
                    })
                  }
                  className={`h-8 px-2.5 rounded-lg border font-bold ${
                    config.highAccuracySwingMode
                      ? 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  5m/15m High-Accuracy (1:2 R:R): {config.highAccuracySwingMode ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  data-testid="real-maker-limit-toggle-btn"
                  aria-pressed={config.makerLimitEntryEnabled}
                  onClick={() =>
                    void updateConfig({
                      makerLimitEntryEnabled: !config.makerLimitEntryEnabled,
                    })
                  }
                  className={`h-8 px-2.5 rounded-lg border font-bold ${
                    config.makerLimitEntryEnabled
                      ? 'border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  Maker Limit (0.02% Fee): {config.makerLimitEntryEnabled ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  data-testid="real-paper-dip-scout-toggle-btn"
                  aria-pressed={config.paperDipScoutEnabled !== false}
                  onClick={() =>
                    void updateConfig({
                      paperDipScoutEnabled: config.paperDipScoutEnabled === false,
                    })
                  }
                  className={`h-8 px-2.5 rounded-lg border font-bold ${
                    config.paperDipScoutEnabled !== false
                      ? 'border-cyan-500/45 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  Paper-Dip Scout: {config.paperDipScoutEnabled !== false ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (config.allowLongScalps && config.allowShortScalps) {
                      void updateConfig({ allowLongScalps: true, allowShortScalps: false });
                    } else if (config.allowLongScalps) {
                      void updateConfig({ allowLongScalps: false, allowShortScalps: true });
                    } else {
                      void updateConfig({ allowLongScalps: true, allowShortScalps: true });
                    }
                  }}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-800 dark:text-slate-200 hover:border-amber-500/50"
                >
                  Bias: {directionToggleLabel}
                </button>
              </div>

              <div className="font-mono-num text-[11px] text-slate-600 dark:text-slate-400">
                Notional: <strong className="text-slate-900 dark:text-white">${config.marginPerTradeUsdt * config.leverage}</strong> · Daily Halt: -{config.dailyMaxLossPct}% ({dailyStats.consecutiveLosses}/{config.maxConsecutiveSlHalt} SL)
              </div>
              {config.paperDipScoutEnabled !== false && (
                <p
                  data-testid="futures-paper-dip-scout-status"
                  className="text-[11px] text-cyan-700 dark:text-cyan-300 leading-snug"
                >
                  Paper-Dip Scout Active —{' '}
                  {paperDipScoutSummary?.headline ??
                    'Monitors open Paper Futures trades and catches valid discounted dips (+0.12% to -6.5%) automatically.'}
                </p>
              )}
            </div>

            {/* 3-Level Entry Filter Strictness Bar */}
            <div id="real-futures-filter-section" className="scroll-mt-20">
              <FuturesEntryFilterModeBar
                mode={config.entryFilterMode}
                qualifiedCount={setups.filter((s) => s.qualified).length}
                totalCount={setups.length}
                context="real"
                testIdPrefix="real-futures"
                onSelectMode={handleSelectEntryFilterMode}
              />
            </div>

            {/* Collapsible 6-Question Mode Fit Quiz for Real Futures */}
            <FuturesModeFitQuizCard
              context="real"
              testIdPrefix="real-futures"
              sectionId="real-futures-quiz-section"
              forceOpenSignal={forceOpenQuizSignal}
              defaultOpen={false}
              onApplyRecommendation={handleApplyQuizRecommendation}
            />

            {/* Dedicated Sniper Entry Offset Bar: LONG -X% Lower / SHORT +X% Higher */}
            <div
              data-testid="real-futures-sniper-offset-bar"
              className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Sniper Entry Offset (LONG Lower / SHORT Higher)
                  </span>
                  <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    {config.pullbackSniperEnabled
                      ? `LONG -${config.pullbackOffsetPct.toFixed(2)}% · SHORT +${config.pullbackOffsetPct.toFixed(2)}%`
                      : 'OFF (Instant Market)'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                  When the bot signals a{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">LONG</strong>, it waits{' '}
                  <strong className="font-mono-num">-{config.pullbackOffsetPct.toFixed(2)}%</strong> lower; for{' '}
                  <strong className="text-rose-600 dark:text-rose-400">SHORT</strong>, it waits{' '}
                  <strong className="font-mono-num">+{config.pullbackOffsetPct.toFixed(2)}%</strong> higher before entering.
                  {selectedSetup && (
                    <span className="ml-1 font-mono-num text-slate-800 dark:text-slate-200">
                      ({selectedSetup.symbol} {selectedSetup.direction} signal {fmtPrice(selectedSetup.markPrice)} → sniper{' '}
                      {fmtPrice(
                        selectedSetup.direction === 'LONG'
                          ? selectedSetup.markPrice * (1 - config.pullbackOffsetPct / 100)
                          : selectedSetup.markPrice * (1 + config.pullbackOffsetPct / 100)
                      )}
                      )
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {[0.2, 0.35, 0.5, 0.75, 1.0, 1.5].map((pct) => {
                  const active = Math.abs(config.pullbackOffsetPct - pct) < 0.01;
                  return (
                    <button
                      key={pct}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        void updateConfig({
                          pullbackSniperEnabled: true,
                          pullbackOffsetPct: pct,
                        })
                      }
                      className={`h-7 px-2 rounded-md text-[11px] font-mono-num font-bold border transition-colors ${
                        active
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-50 dark:bg-[#091020] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                      }`}
                    >
                      {pct.toFixed(2)}%
                    </button>
                  );
                })}

                <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 font-semibold ml-0.5">
                  <span className="sr-only">Custom Real Futures Sniper Entry Offset %</span>
                  <input
                    type="number"
                    min={0.05}
                    max={3.0}
                    step={0.05}
                    aria-label="Real Futures Sniper Entry Offset %"
                    value={config.pullbackOffsetPct}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (Number.isFinite(parsed) && parsed >= 0.05 && parsed <= 3.0) {
                        void updateConfig({
                          pullbackSniperEnabled: true,
                          pullbackOffsetPct: Number(parsed.toFixed(2)),
                        });
                      }
                    }}
                    className="w-16 h-7 px-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] text-amber-700 dark:text-amber-300 font-mono-num text-[11px] font-bold text-right"
                  />
                  <span className="text-[10px] text-slate-500">%</span>
                </label>
              </div>
            </div>

            {/* All-Binance Real Futures Asset Manager (Safe Default 6 Majors + Add/Remove Any Asset) */}
            <div className="pt-2">
              <BinanceAssetUniverseBar
                market="futures"
                activePairs={sanitizeCustomPairList(config.activePairs, 'futures')}
                onChangePairs={(nextPairs) => void updateConfig({ activePairs: nextPairs })}
                title="Real Futures Assets"
                accent="amber"
                testIdPrefix="real-futures-assets"
                compactNote="Safe default 20 high-liquidity ($50M+) pairs protect capital"
              />
            </div>
          </div>

          {/* Live Diagnostic: Why Paper Futures Took Trades While Real Futures Has Not */}
          <div
            data-testid="real-vs-paper-futures-diagnostic"
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-3"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  LIVE PAPER vs REAL TRADE DIAGNOSTIC · REAL-TIME ENTRY AUDIT
                </p>
                <h4 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                  Paper Futures me Trade Hai, Par Real Futures me Kyon Nahi? ({gapDiagnosis.blockers.length} Check{gapDiagnosis.blockers.length === 1 ? '' : 's'})
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  {gapDiagnosis.headline}
                </p>
              </div>
              {onSwitchToPaperFutures && (
                <button
                  type="button"
                  onClick={onSwitchToPaperFutures}
                  className="h-8 px-3 rounded-lg border border-indigo-500/35 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold shrink-0 self-start lg:self-center"
                >
                  Open Paper Futures Desk →
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Paper Open (Main + Arena)</p>
                <p className="font-mono-num text-sm font-extrabold text-indigo-600 dark:text-indigo-300">
                  {paperSnapshot.openPositionsCount} Main · {paperSnapshot.arenaOpenTradesTotal} Arena
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Real Open / Armed</p>
                <p className="font-mono-num text-sm font-extrabold text-amber-600 dark:text-amber-300">
                  {openPositions.length} Open · {pendingSnipers.length} Sniper
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Live Market Ready Now</p>
                <p className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white">
                  {setups.filter((s) => s.qualified).length}/{setups.length} Pairs
                  {topScoredSetup ? ` (Top ${topScoredSetup.symbol} ${topScoredSetup.scalpScore})` : ''}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Last Server Tick Result</p>
                <p className="font-mono-num text-xs font-bold text-slate-800 dark:text-slate-200 truncate" title={scanDiagnostic?.lastOutcomeText || ''}>
                  {scanDiagnostic?.lastOutcomeCode || (isConnected ? (lifecycle.isActive ? 'SCANNING' : 'BOT_STOPPED') : 'NOT_CONNECTED')}
                </p>
              </div>
            </div>

            {gapDiagnosis.blockers.length > 0 ? (
              <div className="space-y-2">
                {gapDiagnosis.blockers.map((blocker) => (
                  <div
                    key={blocker.id}
                    data-testid={`futures-gap-blocker-${blocker.id}`}
                    className={`p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                      blocker.severity === 'critical'
                        ? 'border-rose-500/35 bg-rose-500/8'
                        : blocker.severity === 'warning'
                          ? 'border-amber-500/35 bg-amber-500/8'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p
                        className={`font-bold ${
                          blocker.severity === 'critical'
                            ? 'text-rose-700 dark:text-rose-300'
                            : blocker.severity === 'warning'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {blocker.title}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {blocker.detail}
                      </p>
                    </div>
                    {blocker.fixAction !== 'none' && blocker.fixLabel && (
                      <button
                        type="button"
                        onClick={() => handleGapFixAction(blocker.fixAction)}
                        className="h-7 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1627] hover:border-amber-500 text-[11px] font-bold text-slate-800 dark:text-slate-100 shrink-0 self-start sm:self-center"
                      >
                        {blocker.fixLabel}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                Real Futures Bot fully connected, Running, and 1:1 synced with Paper Futures mode — next qualifying signal will execute automatically.
              </p>
            )}
          </div>

          <ArmedSnipersStrip snipers={pendingSnipers} accent="amber" />

          {/* Section 2: Futures Wallet & Live Open Scalps */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Binance USDT-M Futures Wallet &amp; Active Scalps
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {status?.message || 'Reads exclusively from fapi.binance.com — never mixes Spot or Paper balances.'}
                </p>
              </div>
              {!isConnected && (
                <button
                  type="button"
                  onClick={() => onChangeTab('futures_setup')}
                  className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                >
                  Enable Futures API →
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Free Futures Margin</p>
                <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white">
                  ${(status?.availableMarginUsdt ?? 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isConnected ? status?.endpointHost : 'Sync Needed'}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Futures Wallet Total</p>
                <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white">
                  ${(status?.totalWalletBalanceUsdt ?? 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">USDT-M Isolated</p>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Live Open P&amp;L</p>
                <p
                  className={`font-mono-num text-base font-extrabold ${
                    (status?.totalUnrealizedProfitUsdt ?? 0) >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {(status?.totalUnrealizedProfitUsdt ?? 0) >= 0 ? '+' : '-'}$
                  {Math.abs(status?.totalUnrealizedProfitUsdt ?? 0).toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {openPositions.length} active scalp{openPositions.length === 1 ? '' : 's'}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Today Realized Scalp</p>
                <p
                  className={`font-mono-num text-base font-extrabold ${
                    dailyStats.realizedPnlUsdt >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {dailyStats.realizedPnlUsdt >= 0 ? '+' : '-'}$
                  {Math.abs(dailyStats.realizedPnlUsdt).toFixed(2)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Loss Streak: {dailyStats.consecutiveLosses}/{config.maxConsecutiveSlHalt}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Scalp Capacity</p>
                <p className="font-mono-num text-base font-extrabold text-amber-600 dark:text-amber-300">
                  {Math.floor((status?.availableMarginUsdt ?? 0) / Math.max(5, config.marginPerTradeUsdt))} trades
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  @${config.marginPerTradeUsdt} × {config.leverage}x
                </p>
              </div>
            </div>

            {openPositions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                No open Futures scalps right now — when an aggressive LONG or SHORT scalp opens, real-time ROE%, Break-Even Lock status, Mark Price, and Instant Profit Book appear here.
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                  {slicePreviewItems(openPositions, showAllOpenPositions, 4).visibleItems.map((pos) => (
                    <div
                      key={`${pos.pair}-${pos.direction}`}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                          <span>{pos.pair}</span>
                          <span
                            className={
                              pos.direction === 'LONG'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }
                          >
                            {pos.direction} {pos.leverage}x Isolated
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-600 dark:text-sky-400">
                            {pos.partialTp1Taken
                              ? '50% TP1 Booked · BE +0.14%'
                              : pos.breakEvenLocked
                                ? 'BE Locked (+0.14%)'
                                : 'Monitoring BE (+0.45%)'}
                          </span>
                        </div>
                        <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                          Entry {fmtPrice(pos.entryPrice)} → Mark {fmtPrice(pos.markPrice)} · SL{' '}
                          {pos.activeStopLossPrice ? fmtPrice(pos.activeStopLossPrice) : 'Pending'} · TP{' '}
                          {pos.activeTakeProfitPrice ? fmtPrice(pos.activeTakeProfitPrice) : 'Trailing'} · Liq {fmtPrice(pos.liquidationPrice)}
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
                            {pos.unrealizedPnlUsdt >= 0 ? '+' : '-'}$
                            {Math.abs(pos.unrealizedPnlUsdt).toFixed(3)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {pos.roePct >= 0 ? '+' : ''}
                            {pos.roePct.toFixed(2)}% ROE
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={closingPair === pos.pair}
                          onClick={() => void handleCloseFuturesPosition(pos.pair)}
                          className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold whitespace-nowrap"
                        >
                          {closingPair === pos.pair ? 'Closing...' : 'Book & Close'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <ShowMoreAssetsButton
                  totalCount={openPositions.length}
                  visibleCount={slicePreviewItems(openPositions, showAllOpenPositions, 4).visibleCount}
                  defaultLimit={4}
                  expanded={showAllOpenPositions}
                  onToggle={() => setShowAllOpenPositions((v) => !v)}
                  nounPlural="positions"
                  accent="amber"
                  testId="futures-real-positions-show-more-btn"
                />
              </>
            )}
          </div>

          {/* Section 3: Live 1m/5m Scalp Scanner + Exact Profit/Zero-Loss Blueprint */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    Real-Time 1m Perpetual Impulse Scanner (fapi.binance.com)
                  </p>
                  <h4 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                    Fastest LONG &amp; SHORT Scalp Setups Right Now
                  </h4>
                </div>
                <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      <SortableTh label="Perpetual / 1m" sortKey="pair" sort={scannerSort} onSort={onSortScanner} defaultDir="asc" className="py-2 pr-2 font-semibold" />
                      <SortableTh label="Signal" sortKey="signal" sort={scannerSort} onSort={onSortScanner} className="py-2 px-2 font-semibold" />
                      <SortableTh label="Mark Price" sortKey="price" sort={scannerSort} onSort={onSortScanner} align="right" className="py-2 px-2 font-semibold text-right" />
                      <SortableTh label="Est. Quick ROE" sortKey="roe" sort={scannerSort} onSort={onSortScanner} align="right" className="py-2 px-2 font-semibold text-right" />
                      <th className="py-2 pl-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody data-testid="futures-real-scanner-tbody" className="divide-y divide-slate-200 dark:divide-slate-800">
                    {setups.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          {syncing ? 'Scanning live Binance 1m perpetual klines...' : 'Click Scan 1m Market to fetch Futures setups.'}
                        </td>
                      </tr>
                    ) : (
                      (() => {
                        const baseOrdered = sortFuturesSetupsFixedOrder(setups);
                        const orderedRealSetups = sortTableRows(baseOrdered, scannerSort, {
                          pair: (s) => s.pair,
                          signal: (s) => s.scalpScore,
                          price: (s) => s.markPrice,
                          roe: (s) => s.projectedRoeTp1Pct,
                        });
                        const bestRealPair =
                          [...baseOrdered]
                            .filter((x) => x.qualified)
                            .sort((a, b) => b.scalpScore - a.scalpScore)[0]?.pair ??
                          [...baseOrdered].sort((a, b) => b.scalpScore - a.scalpScore)[0]?.pair;
                        const visibleRealSetups = slicePreviewItems(
                          orderedRealSetups,
                          showAllScanner,
                          4
                        ).visibleItems;
                        return visibleRealSetups.map((s) => (
                        <tr
                          key={s.pair}
                          data-pair={s.pair}
                          className={
                            selectedSetup?.pair === s.pair
                              ? 'bg-amber-500/8'
                              : 'hover:bg-slate-50 dark:hover:bg-[#091020]'
                          }
                        >
                          <td className="py-2.5 pr-2">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                              <span>{s.pair}</span>
                              {bestRealPair === s.pair && (
                                <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-300">
                                  ★ TOP PICK
                                </span>
                              )}
                            </div>
                            <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                              RSI {s.rsi1m} · Vol {s.volumeSurgeRatio}x
                              {s.marketIntel
                                ? ` · OB ${s.marketIntel.orderBookImbalancePct >= 0 ? '+' : ''}${s.marketIntel.orderBookImbalancePct}% · W ${s.marketIntel.whaleLongPct.toFixed(0)}%L`
                                : ` · 1:${s.rewardToRiskRatio}`}
                            </p>
                          </td>
                          <td className="py-2.5 px-2">
                            <div
                              className={`inline-flex items-center gap-1 font-bold ${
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
                            <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                              Score {s.scalpScore}/100 {s.qualified ? '· Ready' : '· Wait'}
                            </p>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {fmtPrice(s.markPrice)}
                            </div>
                            <div
                              className={`text-[11px] ${
                                s.change24hPct >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {s.change24hPct >= 0 ? '+' : ''}
                              {s.change24hPct}%
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num">
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              +${s.projectedNetProfitTp1Usdt.toFixed(2)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              +{s.projectedRoeTp1Pct}% ROE
                            </div>
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setCustomRadarSetup(null);
                                setSelectedPair(s.pair);
                              }}
                              className={`h-7 px-2.5 rounded-md text-[11px] font-bold ${
                                selectedSetup?.pair === s.pair
                                  ? 'bg-amber-600 text-white'
                                  : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {selectedSetup?.pair === s.pair ? 'Selected' : 'Inspect'}
                            </button>
                          </td>
                        </tr>
                        ));
                      })()
                    )}
                  </tbody>
                </table>
              </div>

              <ShowMoreAssetsButton
                totalCount={setups.length}
                visibleCount={slicePreviewItems(setups, showAllScanner, 4).visibleCount}
                defaultLimit={4}
                expanded={showAllScanner}
                onToggle={() => setShowAllScanner((v) => !v)}
                nounPlural="setups"
                accent="amber"
                testId="futures-real-scanner-show-more-btn"
                className="border-t border-slate-200 dark:border-slate-800"
              />
            </div>

            {/* Right: Selected Scalp Blueprint + Safe Execute */}
            <div className="xl:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-3">
              {selectedSetup ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                        {selectedSetup.setupLabel}
                      </p>
                      <h4 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                        {selectedSetup.pair} · {selectedSetup.direction} {selectedSetup.leverage}x Isolated
                      </h4>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      1:{selectedSetup.rewardToRiskRatio} R:R
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs font-mono-num">
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Margin × Leverage</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        ${selectedSetup.marginUsdt} × {selectedSetup.leverage}x = ${selectedSetup.notionalUsdt}
                      </span>
                    </div>
                    {(selectedSetup.chopEfficiencyPct !== undefined ||
                      selectedSetup.trend5mPct !== undefined ||
                      selectedSetup.trend1hPct !== undefined) && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">5m / 1h &amp; Anti-Chop</span>
                        <span className="font-bold text-slate-900 dark:text-white text-right">
                          {selectedSetup.trend5mPct !== undefined
                            ? `5m ${selectedSetup.trend5mPct >= 0 ? '+' : ''}${selectedSetup.trend5mPct}%`
                            : '5m --'}
                          {' · '}
                          {selectedSetup.trend1hPct !== undefined
                            ? `1h ${selectedSetup.trend1hPct >= 0 ? '+' : ''}${selectedSetup.trend1hPct}%`
                            : '1h --'}
                          {selectedSetup.chopEfficiencyPct !== undefined
                            ? ` · Eff ${selectedSetup.chopEfficiencyPct}%`
                            : ''}
                        </span>
                      </div>
                    )}
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Tight Hard Stop-Loss</span>
                      <span className="font-bold text-rose-600 dark:text-rose-400">
                        {fmtPrice(selectedSetup.stopLossPrice)} (-{selectedSetup.stopLossDistancePct}% / -${selectedSetup.maxSlLossUsdt})
                      </span>
                    </div>
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Fee-Cleared Break-Even</span>
                      <span className="font-bold text-sky-600 dark:text-sky-400">
                        Arms @ {fmtPrice(selectedSetup.breakEvenTriggerPrice)} → Locks {fmtPrice(selectedSetup.feeClearedBreakEvenPrice)}
                      </span>
                    </div>
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Quick TP1 / Peak Trail</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {fmtPrice(selectedSetup.takeProfit1Price)} (+${selectedSetup.projectedNetProfitTp1Usdt} · +{selectedSetup.projectedRoeTp1Pct}% ROE)
                      </span>
                    </div>
                    <div className="py-1.5 flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Max Runner Target (TP2)</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {fmtPrice(selectedSetup.takeProfit2Price)} (+${selectedSetup.projectedNetProfitTp2Usdt} · +{selectedSetup.projectedRoeTp2Pct}% ROE)
                      </span>
                    </div>
                  </div>

                  <MarketIntelSummaryBlock
                    setup={selectedSetup}
                    pullbackSniperEnabled={config.pullbackSniperEnabled}
                    whaleOrderBookFilterEnabled={config.whaleOrderBookFilterEnabled}
                  />

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {selectedSetup.reasonSummary}
                  </p>

                  <div className="pt-2 space-y-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmLiveFutures}
                        onChange={(e) => setConfirmLiveFutures(e.target.checked)}
                        className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span>
                        Confirm real ${config.marginPerTradeUsdt} ({config.leverage}x Isolated) Binance Futures order with tight SL
                      </span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!isConnected || submittingOrder}
                        onClick={() => void handleExecuteScalpOrder('futures_test_order')}
                        className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:border-amber-500/50 text-xs font-bold text-slate-800 dark:text-slate-200 disabled:opacity-50"
                      >
                        $0 Test Futures Order
                      </button>
                      <button
                        type="button"
                        disabled={!isConnected || !confirmLiveFutures || submittingOrder}
                        onClick={() => void handleExecuteScalpOrder('futures_live')}
                        className="h-9 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50"
                      >
                        {submittingOrder ? 'Sending...' : `Execute ${selectedSetup.direction} Scalp`}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Loading Futures scalping blueprint...
                </p>
              )}
            </div>
          </div>

          <PumpCrashRadarSection
            mode="real"
            alerts={pumpAlerts}
            radarEnabled={config.pumpCrashRadarEnabled}
            autoTradeEnabled={config.pumpCrashAutoTradeEnabled}
            onToggleRadar={() =>
              void updateConfig({ pumpCrashRadarEnabled: !config.pumpCrashRadarEnabled })
            }
            onToggleAutoTrade={() =>
              void updateConfig({
                pumpCrashAutoTradeEnabled: !config.pumpCrashAutoTradeEnabled,
              })
            }
            onExecuteAlert={(alert) => {
              setCustomRadarSetup(alert.setup);
              setSelectedPair(alert.pair);
              setNotice({
                ok: true,
                text: `Loaded ${alert.pair} (${alert.recommendedDirection} · Radar Score ${alert.radarScore}/100) into Real Scalp Blueprint — verify $0 Test Order or Live confirm before executing.`,
              });
            }}
          />

          {/* Section 3B: Futures Self-Learning AI Brain (Mistake Guard, Tilt Shield & Loss Autopsy) */}
          <BotLearningBrainPanel
            deskLabel="Real Futures Scalper"
            brain={serverLearningBrain ?? buildBotLearningBrain(futuresPnlLocalRecords)}
            adaptiveLearningEnabled={config.adaptiveLearningEnabled}
            onToggleAdaptiveLearning={(next) => void updateConfig({ adaptiveLearningEnabled: next })}
            disableStopLossHoldMode={false}
          />

          {/* Section 4: Real Futures Scalping Full P&L Details, 10-Timeframe Analysis & Export */}
          <BotPnlAnalyticsPanel
            botType="futures"
            botName="Real Futures Scalping Bot"
            localRecords={futuresPnlLocalRecords}
          />

          {/* Section 5: Event Feed & Honest Futures Risk Notice */}
          {events.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <Activity className="w-4 h-4 text-amber-500" />
                <span>Futures Scalper Execution &amp; Break-Even Log ({events.length})</span>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-48 overflow-y-auto text-xs">
                {events.map((ev) => (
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
            </div>
          )}

          <div className="p-3.5 rounded-xl border border-amber-500/25 bg-amber-500/5 flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p>
              <strong className="text-slate-900 dark:text-white">Futures Scalping Honesty &amp; Loss Control:</strong>{' '}
              In live leveraged Futures, no bot can guarantee literally 0.00% loss on every candle. To keep losses{' '}
              <strong className="text-slate-900 dark:text-white">near zero</strong> while booking short-time profits aggressively, this dedicated bot enforces{' '}
              <strong className="text-slate-900 dark:text-white">ISOLATED margin only</strong>, caps leverage (2x–8x, default 3x), filters against 15m counter-trend traps, places a noise-safe MARK_PRICE tight Stop-Loss (0.48%–0.65%), locks BE (+0.14%) at +0.45% move, books 50% fast TP1 at +0.55%, trails runner peaks tightly (0.24% after +0.68%), and halts automatically after {config.maxConsecutiveSlHalt} consecutive stops or -{config.dailyMaxLossPct}% daily drawdown.
            </p>
          </div>
        </>
      )}
    </div>
  );
};
