import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { BinanceBotTradePlan } from '../utils/binanceAiBot';
import {
  DEFAULT_BINANCE_LIVE_RISK_PREFS,
  sanitizeLiveRiskPrefs,
  type BinanceExecutionMode,
  type BinanceLiveConnectionStatus,
  type BinanceLiveRiskPrefs,
} from '../utils/binanceLiveSetup';
import {
  buildBotThoughtStream,
  computeLiveTradePnl,
  evaluateSpotBalanceReadiness,
  formatTradeDateTime,
  isLiveSnapshotExpired,
  rankBinanceSpotGems,
  repriceCachedSpotHoldings,
  resolveSpotBotRuntimeStatus,
  summarizeOpenPositionsPnl,
  type BotLifecycleState,
  type EnrichedLiveSpotHolding,
  type LiveSpotTradeRecord,
  type OpenPositionsPnlSummary,
} from '../utils/binanceLiveMonitor';
import {
  DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
  resolveSpotAutoEffectiveMaxPositions,
  type BinanceAutoEngineConfig,
  type BinanceAutoEventLog,
  type BtcMarketShieldStatus,
} from '../utils/binanceAutoEngine';
import {
  formatBinanceTrustedIpList,
  mergeRecentTrustedIps,
} from '../utils/binanceStaticProxy';
import { normalizeSpotLedgerToPnlRecords } from '../utils/botPnlAnalytics';
import { BotPnlAnalyticsPanel } from './BotPnlAnalyticsPanel';
import { BotLearningBrainPanel } from './BotLearningBrainPanel';
import { SpotProfitMaxSuiteCard } from './SpotProfitMaxSuiteCard';
import {
  buildBotLearningBrain,
  type BotLearningBrainSummary,
} from '../utils/botLearningEngine';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import {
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
import { SpotStartSlConfirmModal } from './SpotStartSlConfirmModal';
import { BotTradeHunterBanner } from './BotTradeHunterBanner';
import { BinanceAssetUniverseBar } from './BinanceAssetUniverseBar';
import { sanitizeCustomPairList } from '../utils/binanceAssetUniverse';
import {
  buildBotSettingsFingerprint,
  loadLocalAccountBotSettings,
  mergeAndSaveRealSpotSettings,
  resolveAccountSettingsKey,
  saveLocalAccountBotSettings,
} from '../utils/accountBotSettings';
import { getAccountCohortSummary } from '../utils/antiCrowdingEngine';
import {
  loadAccountBotSettings,
  syncAccountBotSettings,
} from '../services/firestoreSync';
import {
  loadPaperSpotConfigFromStorage,
  mapPaperSpotToRealSpot,
} from '../utils/paperToRealSettings';
import type { PaperDipScoutSummary } from '../utils/paperDipScoutEngine';

const LIVE_PREFS_STORAGE_KEY = 'smart_ai_binance_live_prefs_v2';
const LIVE_SNAPSHOT_STORAGE_KEY = 'smart_ai_binance_last_live_snapshot_v1';
const RECENT_TRUSTED_IPS_STORAGE_KEY = 'smart_ai_binance_recent_trusted_ips_v1';
const QUICK_TRADE_SIZES = [10, 25, 50, 100] as const;

interface StoredLiveSnapshot {
  capturedAtIso: string;
  freeUsdtBalance: number;
  totalSpotUsdtEstimate: number;
  spotHoldings: EnrichedLiveSpotHolding[];
  exchangeOpenOrders: ExchangeOpenOrder[];
}

function loadSavedLiveSnapshot(): StoredLiveSnapshot | null {
  try {
    const raw = window.localStorage.getItem(LIVE_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLiveSnapshot;
    if (!parsed || !Array.isArray(parsed.spotHoldings)) return null;
    if (isLiveSnapshotExpired(parsed.capturedAtIso)) {
      window.localStorage.removeItem(LIVE_SNAPSHOT_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveLiveSnapshotToStorage(snap: StoredLiveSnapshot): void {
  try {
    window.localStorage.setItem(LIVE_SNAPSHOT_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors
  }
}

function clearSavedLiveSnapshot(): void {
  try {
    window.localStorage.removeItem(LIVE_SNAPSHOT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface ExchangeOpenOrder {
  orderId: number;
  symbol: string;
  side: string;
  type: string;
  status: string;
  price: number;
  stopPrice: number;
  origQty: number;
  executedQty: number;
  timeIso: string;
}

type SpotHoldingItem = EnrichedLiveSpotHolding;

interface LiveActivityResponse {
  status: BinanceLiveConnectionStatus | null;
  endpointHost?: string;
  orders: LiveSpotTradeRecord[];
  livePrices: Record<string, number>;
  exchangeOpenOrders: ExchangeOpenOrder[];
  spotHoldings?: SpotHoldingItem[];
  openPositionsSummary?: OpenPositionsPnlSummary;
  isCachedSnapshot?: boolean;
  autoClearedStaleSnapshot?: boolean;
  snapshotCapturedAtIso?: string | null;
  cachedFreeUsdtBalance?: number | null;
  cachedTotalSpotUsdtEstimate?: number | null;
  automation?: {
    config: BinanceAutoEngineConfig;
    events: BinanceAutoEventLog[];
    lastAutoEntryAtIso: string | null;
    btcShield?: BtcMarketShieldStatus;
    paperDipScoutSummary?: PaperDipScoutSummary;
  };
  syncedAtIso: string;
}

interface Props {
  userId?: string | null;
  tradePlans: BinanceBotTradePlan[];
  lifecycle: BotLifecycleState;
  liveTrades: LiveSpotTradeRecord[];
  spotActivePairs?: string[];
  onChangeSpotPairs?: (pairs: string[]) => void;
  onStartBot: (mode: BinanceExecutionMode, reason: string) => void;
  onStopBot: (mode: BinanceExecutionMode, reason: string) => void;
  onRecordLiveTrade: (trade: LiveSpotTradeRecord) => void;
  onMergeServerTrades: (trades: LiveSpotTradeRecord[]) => void;
  onOpenLiveSetupTab: () => void;
  onLiveConnectionChange?: (connected: boolean) => void;
  onOpenExternalInApp?: (url: string, title?: string) => void;
}

function loadSavedLivePrefs(): BinanceLiveRiskPrefs {
  try {
    const raw = window.localStorage.getItem(LIVE_PREFS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_BINANCE_LIVE_RISK_PREFS, executionMode: 'binance_test_order' };
    }
    const sanitized = sanitizeLiveRiskPrefs(JSON.parse(raw) as Partial<BinanceLiveRiskPrefs>);
    return sanitized.executionMode === 'paper'
      ? { ...sanitized, executionMode: 'binance_test_order' }
      : sanitized;
  } catch {
    return { ...DEFAULT_BINANCE_LIVE_RISK_PREFS, executionMode: 'binance_test_order' };
  }
}

function fmtPrice(val: number): string {
  if (!Number.isFinite(val)) return '$0.00';
  if (Math.abs(val) < 1) return `$${val.toFixed(4)}`;
  if (Math.abs(val) < 100) return `$${val.toFixed(2)}`;
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtUsdt(val: number): string {
  if (!Number.isFinite(val)) return '$0.00';
  const sign = val < 0 ? '-' : '';
  return `${sign}$${Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Safely parses JSON from a fetch Response without throwing SyntaxError when a dev server
 * restart or upstream proxy transiently returns an HTML page ("<!doctype html>").
 */
async function safeParseJson<T>(res: Response | null): Promise<T | null> {
  if (!res) return null;
  try {
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const text = await res.text();
    const trimmed = text.trim();
    if (!trimmed || trimmed.startsWith('<')) {
      return null;
    }
    if (!contentType.includes('json') && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return null;
    }
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export const BinanceLiveMonitorPanel: React.FC<Props> = ({
  userId = null,
  tradePlans,
  lifecycle,
  liveTrades,
  spotActivePairs,
  onChangeSpotPairs,
  onStartBot,
  onStopBot,
  onRecordLiveTrade,
  onMergeServerTrades,
  onOpenLiveSetupTab,
  onLiveConnectionChange,
  onOpenExternalInApp,
}) => {
  const [liveStatus, setLiveStatus] = React.useState<BinanceLiveConnectionStatus | null>(null);
  const [prefs, setPrefs] = React.useState<BinanceLiveRiskPrefs>(() => loadSavedLivePrefs());
  const [plannedOrderUsdt, setPlannedOrderUsdt] = React.useState<number>(() => {
    const saved = loadLocalAccountBotSettings(userId);
    if (saved.hasCustomSavedRealSpot && saved.realSpot.orderUsdt >= 10) {
      return saved.realSpot.orderUsdt;
    }
    return Math.max(10, loadSavedLivePrefs().maxOrderUsdt || 10);
  });
  const [selectedSymbol, setSelectedSymbol] = React.useState<string>('');
  const [livePrices, setLivePrices] = React.useState<Record<string, number>>({});
  const [exchangeOpenOrders, setExchangeOpenOrders] = React.useState<ExchangeOpenOrder[]>([]);
  const [spotHoldings, setSpotHoldings] = React.useState<SpotHoldingItem[]>([]);
  const [openPositionsSummary, setOpenPositionsSummary] =
    React.useState<OpenPositionsPnlSummary | null>(null);
  const [autoConfig, setAutoConfig] = React.useState<BinanceAutoEngineConfig>(() => {
    const saved = loadLocalAccountBotSettings(userId);
    return saved.hasCustomSavedRealSpot ? saved.realSpot : DEFAULT_BINANCE_AUTO_ENGINE_CONFIG;
  });
  const autoConfigRef = React.useRef<BinanceAutoEngineConfig>(autoConfig);
  autoConfigRef.current = autoConfig;
  const [settingsSavedLabel, setSettingsSavedLabel] = React.useState<string>(
    userId ? 'Account Defaults Synced' : 'Saved by Default'
  );
  const hasCustomSpotSettingsRef = React.useRef<boolean>(
    loadLocalAccountBotSettings(userId).hasCustomSavedRealSpot
  );
  const cloudSyncTimerRef = React.useRef<number | null>(null);
  const lastCloudFingerprintRef = React.useRef<string>('');
  const [autoEvents, setAutoEvents] = React.useState<BinanceAutoEventLog[]>([]);
  const [btcShield, setBtcShield] = React.useState<BtcMarketShieldStatus | null>(null);
  const [paperDipScoutSummary, setPaperDipScoutSummary] =
    React.useState<PaperDipScoutSummary | null>(null);
  const [autoTickStatus, setAutoTickStatus] = React.useState<string>('');
  const [savingAutoConfig, setSavingAutoConfig] = React.useState<boolean>(false);
  const [busyPositionKey, setBusyPositionKey] = React.useState<string | null>(null);
  const [confirmSellKey, setConfirmSellKey] = React.useState<string | null>(null);
  const [editingOcoSymbol, setEditingOcoSymbol] = React.useState<string | null>(null);
  const [manualSlInput, setManualSlInput] = React.useState<string>('');
  const [manualTpInput, setManualTpInput] = React.useState<string>('');
  const [syncedAtIso, setSyncedAtIso] = React.useState<string>(() => new Date().toISOString());
  const [syncing, setSyncing] = React.useState<boolean>(false);
  const [autoRefresh, setAutoRefresh] = React.useState<boolean>(true);
  const [tradeFilter, setTradeFilter] = React.useState<'all' | 'live' | 'test'>('all');
  const [showAllHoldings, setShowAllHoldings] = React.useState<boolean>(false);
  const [showAllBalanceHoldings, setShowAllBalanceHoldings] = React.useState<boolean>(false);
  const [showAllPendingOrders, setShowAllPendingOrders] = React.useState<boolean>(false);
  const [showAllRankedGems, setShowAllRankedGems] = React.useState<boolean>(false);
  const [showAllLiveTrades, setShowAllLiveTrades] = React.useState<boolean>(false);
  const [showAllOpenOrders, setShowAllOpenOrders] = React.useState<boolean>(false);
  const [showLiveOrderConfirmModal, setShowLiveOrderConfirmModal] = React.useState<boolean>(false);
  const [submittingOrder, setSubmittingOrder] = React.useState<boolean>(false);
  const [orderNotice, setOrderNotice] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [showLifecycleLog, setShowLifecycleLog] = React.useState<boolean>(false);
  const [showStartSlConfirmModal, setShowStartSlConfirmModal] = React.useState<boolean>(false);
  const [runRuntime, setRunRuntime] = React.useState<BotRunRuntimeState>(() =>
    loadSavedBotRuntime('real_spot')
  );
  const [sessionStats, setSessionStats] = React.useState<{
    sessionPnlUsdt: number;
    sessionTrades: number;
  }>({ sessionPnlUsdt: 0, sessionTrades: 0 });
  const [savingRunSchedule, setSavingRunSchedule] = React.useState<boolean>(false);
  const [serverLoopAvailable, setServerLoopAvailable] = React.useState<boolean>(true);
  const [cachedSnapshot, setCachedSnapshot] = React.useState<StoredLiveSnapshot | null>(() =>
    loadSavedLiveSnapshot()
  );
  const [serverUsingCachedSnapshot, setServerUsingCachedSnapshot] = React.useState<boolean>(false);
  const [clearingSnapshot, setClearingSnapshot] = React.useState<boolean>(false);
  const [copiedIp, setCopiedIp] = React.useState<boolean>(false);
  const [copiedAllIps, setCopiedAllIps] = React.useState<boolean>(false);
  const [copiedPaperSpotDone, setCopiedPaperSpotDone] = React.useState<boolean>(false);
  const [copiedPaperSpotBanner, setCopiedPaperSpotBanner] = React.useState<string | null>(null);
  const [recentTrustedIps, setRecentTrustedIps] = React.useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_TRUSTED_IPS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? mergeRecentTrustedIps(parsed, null) : [];
    } catch {
      return [];
    }
  });

  React.useEffect(() => {
    if (liveStatus) {
      onLiveConnectionChange?.(Boolean(liveStatus.connected));
      if (liveStatus.outboundIp) {
        setRecentTrustedIps((prev) => {
          const next = mergeRecentTrustedIps(prev, liveStatus.outboundIp);
          try {
            window.localStorage.setItem(RECENT_TRUSTED_IPS_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage errors
          }
          return next;
        });
      }
    }
  }, [liveStatus, onLiveConnectionChange]);

  const mergeServerTradesRef = React.useRef(onMergeServerTrades);
  mergeServerTradesRef.current = onMergeServerTrades;

  const syncActivity = React.useCallback(async () => {
    setSyncing(true);
    try {
      const [statusRes, activityRes] = await Promise.all([
        fetch('/api/binance-bot/live/status').catch(() => null),
        fetch('/api/binance-bot/live/activity').catch(() => null),
      ]);

      if (statusRes && statusRes.ok) {
        const sJson = await safeParseJson<BinanceLiveConnectionStatus>(statusRes);
        if (sJson) {
          setLiveStatus(sJson);
        }
      }
      const aJson =
        activityRes && activityRes.ok
          ? await safeParseJson<LiveActivityResponse>(activityRes)
          : null;
      if (aJson) {
        if (aJson.status) {
          setLiveStatus(aJson.status);
        }
        if (aJson.livePrices && typeof aJson.livePrices === 'object') {
          setLivePrices(aJson.livePrices);
        }
        if (Array.isArray(aJson.exchangeOpenOrders)) {
          setExchangeOpenOrders(aJson.exchangeOpenOrders);
        }
        if (Array.isArray(aJson.spotHoldings)) {
          setSpotHoldings(aJson.spotHoldings);
        }
        if (aJson.openPositionsSummary) {
          setOpenPositionsSummary(aJson.openPositionsSummary);
        }
        setServerUsingCachedSnapshot(Boolean(aJson.isCachedSnapshot));

        if (aJson.status?.connected && Array.isArray(aJson.spotHoldings)) {
          const snap: StoredLiveSnapshot = {
            capturedAtIso: aJson.syncedAtIso || new Date().toISOString(),
            freeUsdtBalance: aJson.status.freeUsdtBalance,
            totalSpotUsdtEstimate: aJson.status.totalSpotUsdtEstimate,
            spotHoldings: aJson.spotHoldings,
            exchangeOpenOrders: Array.isArray(aJson.exchangeOpenOrders)
              ? aJson.exchangeOpenOrders
              : [],
          };
          setCachedSnapshot(snap);
          saveLiveSnapshotToStorage(snap);
        } else if (
          aJson.isCachedSnapshot &&
          typeof aJson.cachedFreeUsdtBalance === 'number' &&
          Array.isArray(aJson.spotHoldings) &&
          !isLiveSnapshotExpired(aJson.snapshotCapturedAtIso)
        ) {
          setCachedSnapshot({
            capturedAtIso: aJson.snapshotCapturedAtIso || aJson.syncedAtIso || new Date().toISOString(),
            freeUsdtBalance: aJson.cachedFreeUsdtBalance,
            totalSpotUsdtEstimate:
              typeof aJson.cachedTotalSpotUsdtEstimate === 'number'
                ? aJson.cachedTotalSpotUsdtEstimate
                : aJson.cachedFreeUsdtBalance,
            spotHoldings: aJson.spotHoldings,
            exchangeOpenOrders: Array.isArray(aJson.exchangeOpenOrders)
              ? aJson.exchangeOpenOrders
              : [],
          });
        } else if (!aJson.status?.connected && (aJson.autoClearedStaleSnapshot || !aJson.isCachedSnapshot)) {
          // Automatically purge stale browser cache once snapshot ages out (>5m) while disconnected
          clearSavedLiveSnapshot();
          setCachedSnapshot((prev) =>
            prev && !isLiveSnapshotExpired(prev.capturedAtIso) ? prev : null
          );
        }

        if (aJson.automation?.config && !hasCustomSpotSettingsRef.current) {
          setAutoConfig(aJson.automation.config);
        }
        if (Array.isArray(aJson.automation?.events)) {
          setAutoEvents(aJson.automation.events);
        }
        if (aJson.automation?.btcShield) {
          setBtcShield(aJson.automation.btcShield);
        }
        if (aJson.automation?.paperDipScoutSummary) {
          setPaperDipScoutSummary(aJson.automation.paperDipScoutSummary);
        }
        if (Array.isArray(aJson.orders) && aJson.orders.length > 0) {
          mergeServerTradesRef.current(aJson.orders);
        }
        setSyncedAtIso(aJson.syncedAtIso || new Date().toISOString());
      } else {
        setSyncedAtIso(new Date().toISOString());
      }
    } catch {
      // Transient server restart / network hiccup; next poll will resync automatically
      setSyncedAtIso(new Date().toISOString());
    } finally {
      setSyncing(false);
    }
  }, []);

  const syncServerRunRuntime = React.useCallback(async () => {
    try {
      const res = await fetch('/api/binance-bot/runtime-state');
      if (!res.ok) return;
      const json = await safeParseJson<{
        ok?: boolean;
        serverBackgroundLoopEnabled?: boolean;
        real_spot?: BotRunRuntimeState;
        sessionStats?: { real_spot?: { sessionPnlUsdt: number; sessionTrades: number } };
      }>(res);
      if (json?.ok && json.real_spot) {
        setServerLoopAvailable(Boolean(json.serverBackgroundLoopEnabled));
        setRunRuntime(json.real_spot);
        saveBotRuntime(json.real_spot);
        if (json.sessionStats?.real_spot) {
          setSessionStats(json.sessionStats.real_spot);
        }
        if (json.real_spot.isRunning && !lifecycle.isActive) {
          onStartBot(
            prefs.executionMode,
            'Resumed persistent Live Spot Bot session from server'
          );
        } else if (!json.real_spot.isRunning && lifecycle.isActive && json.real_spot.lastStopTriggerCode) {
          onStopBot(
            prefs.executionMode,
            json.real_spot.lastStopReason || 'Auto-stopped by schedule rule'
          );
        }
      }
    } catch {
      // Non-blocking
    }
  }, [lifecycle.isActive, onStartBot, onStopBot, prefs.executionMode]);

  React.useEffect(() => {
    setPrefs(loadSavedLivePrefs());
    void syncActivity();
    void syncServerRunRuntime();
  }, [syncActivity, syncServerRunRuntime]);

  React.useEffect(() => {
    const onStopAll = () => {
      const nextRuntime = stopBotRunSession({
        prev: loadSavedBotRuntime('real_spot'),
        reason: 'Emergency Stop All triggered by user',
      });
      setRunRuntime(nextRuntime);
      saveBotRuntime(nextRuntime, false);
    };
    window.addEventListener(BOT_STOP_ALL_EVENT, onStopAll);
    return () => window.removeEventListener(BOT_STOP_ALL_EVENT, onStopAll);
  }, []);

  React.useEffect(() => {
    if (!autoRefresh && !lifecycle.isActive) return;
    const timer = window.setInterval(() => {
      void syncActivity();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, lifecycle.isActive, syncActivity]);

  // Rebase trade plans to real-time Binance Spot ticker prices when available so
  // Gem Table Live Price === Blueprint Entry === Executed Order Entry === Ledger Live Price
  const effectiveTradePlans = React.useMemo(() => {
    return tradePlans.map((plan) => {
      const liveTicker = livePrices[plan.symbol];
      if (!liveTicker || !Number.isFinite(liveTicker) || liveTicker <= 0 || plan.entryPrice <= 0) {
        return plan;
      }
      const ratio = liveTicker / plan.entryPrice;
      return {
        ...plan,
        currentPrice: liveTicker,
        entryPrice: liveTicker,
        stopLossPrice: plan.stopLossPrice * ratio,
        tp1Price: plan.tp1Price * ratio,
        tp2Price: plan.tp2Price * ratio,
        tp3Price: plan.tp3Price * ratio,
      };
    });
  }, [tradePlans, livePrices]);

  const effectiveSpotActivePairs = React.useMemo(
    () => sanitizeCustomPairList(spotActivePairs ?? autoConfig.activePairs, 'spot'),
    [spotActivePairs, autoConfig.activePairs]
  );

  // Rank genuine Spot Gems from live scanner plans (supports default 10 + any user-added Binance Spot assets)
  const rankedGems = React.useMemo(
    () =>
      rankBinanceSpotGems(
        effectiveTradePlans,
        Math.max(10, plannedOrderUsdt || 10),
        new Set(effectiveSpotActivePairs)
      ),
    [effectiveTradePlans, plannedOrderUsdt, effectiveSpotActivePairs]
  );

  // Default to #1 Top Gem automatically if nothing is selected
  const selectedGem = React.useMemo(() => {
    if (selectedSymbol) {
      const found = rankedGems.find((g) => g.plan.symbol === selectedSymbol);
      if (found) return found;
    }
    return rankedGems[0] || null;
  }, [rankedGems, selectedSymbol]);

  // Strictly isolate Real Bot trades (Live 1x Spot + Binance Test Orders) from Paper Simulator records
  const realLiveTrades = React.useMemo(
    () =>
      liveTrades.filter(
        (t) =>
          t.executionMode === 'binance_live_spot' || t.executionMode === 'binance_test_order'
      ),
    [liveTrades]
  );

  // Auto-expire cached snapshot in the browser after 5 minutes while Binance is disconnected
  React.useEffect(() => {
    if (!cachedSnapshot || liveStatus?.connected) return;
    const checkExpiry = () => {
      if (isLiveSnapshotExpired(cachedSnapshot.capturedAtIso)) {
        clearSavedLiveSnapshot();
        setCachedSnapshot(null);
        setSpotHoldings([]);
        setExchangeOpenOrders([]);
        setOpenPositionsSummary(null);
        setServerUsingCachedSnapshot(false);
        void fetch('/api/binance-bot/live/clear-snapshot', { method: 'POST' }).catch(() => null);
      }
    };
    checkExpiry();
    const timer = window.setInterval(checkExpiry, 30_000);
    return () => window.clearInterval(timer);
  }, [cachedSnapshot, liveStatus?.connected]);

  const effectiveSpotHoldings = React.useMemo<SpotHoldingItem[]>(() => {
    if (spotHoldings.length > 0) {
      return spotHoldings;
    }
    if (
      liveStatus?.configured &&
      !liveStatus?.connected &&
      cachedSnapshot &&
      !isLiveSnapshotExpired(cachedSnapshot.capturedAtIso) &&
      cachedSnapshot.spotHoldings.length > 0
    ) {
      return repriceCachedSpotHoldings(cachedSnapshot.spotHoldings, livePrices);
    }
    return [];
  }, [spotHoldings, liveStatus, cachedSnapshot, livePrices]);

  const effectiveExchangeOpenOrders = React.useMemo<ExchangeOpenOrder[]>(() => {
    if (exchangeOpenOrders.length > 0) return exchangeOpenOrders;
    if (
      liveStatus?.configured &&
      !liveStatus?.connected &&
      cachedSnapshot &&
      !isLiveSnapshotExpired(cachedSnapshot.capturedAtIso) &&
      cachedSnapshot.exchangeOpenOrders
    ) {
      return cachedSnapshot.exchangeOpenOrders;
    }
    return [];
  }, [exchangeOpenOrders, liveStatus, cachedSnapshot]);

  const isDisplayingCachedSnapshot = Boolean(
    liveStatus?.configured &&
      !liveStatus?.connected &&
      (serverUsingCachedSnapshot ||
        (spotHoldings.length === 0 && effectiveSpotHoldings.length > 0))
  );

  const balance = React.useMemo(
    () =>
      evaluateSpotBalanceReadiness({
        liveStatus,
        paperFreeUsdt: 0,
        paperTotalEquityUsdt: 0,
        plannedOrderUsdt,
        maxCapUsdt: Math.max(prefs.maxOrderUsdt, plannedOrderUsdt),
        reserveVaultPct: prefs.reserveVaultPct,
        allowPaperFallback: false,
        cachedLiveBalances:
          liveStatus?.configured && !liveStatus?.connected && cachedSnapshot
            ? {
                freeUsdtBalance: cachedSnapshot.freeUsdtBalance,
                totalSpotUsdtEstimate: cachedSnapshot.totalSpotUsdtEstimate,
              }
            : null,
      }),
    [
      liveStatus,
      plannedOrderUsdt,
      prefs.maxOrderUsdt,
      prefs.reserveVaultPct,
      cachedSnapshot,
    ]
  );

  const handleCopyServerIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(true);
      window.setTimeout(() => setCopiedIp(false), 2000);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  const handleClearCachedSnapshot = async () => {
    setClearingSnapshot(true);
    try {
      clearSavedLiveSnapshot();
      setCachedSnapshot(null);
      setSpotHoldings([]);
      setExchangeOpenOrders([]);
      setOpenPositionsSummary(null);
      setServerUsingCachedSnapshot(false);
      await fetch('/api/binance-bot/live/clear-snapshot', { method: 'POST' }).catch(() => null);
      setOrderNotice({
        ok: true,
        message: 'Cleared stale cached Spot snapshot. Re-connect Binance Trusted IP to load fresh live balances.',
      });
    } finally {
      setClearingSnapshot(false);
    }
  };

  const liveSpotArmed = Boolean(
    liveStatus?.connected &&
      liveStatus?.permissionsVerified &&
      liveStatus?.withdrawalsDisabled &&
      liveStatus?.serverLiveTradingEnabled
  );

  const runtimeStatus = React.useMemo(
    () =>
      resolveSpotBotRuntimeStatus({
        isActive: lifecycle.isActive,
        lastStoppedAtIso: lifecycle.lastStoppedAtIso,
        liveStatus,
        snapshotCapturedAtIso: cachedSnapshot?.capturedAtIso ?? null,
      }),
    [lifecycle.isActive, lifecycle.lastStoppedAtIso, liveStatus, cachedSnapshot?.capturedAtIso]
  );

  const thoughts = React.useMemo(
    () =>
      buildBotThoughtStream({
        rankedGems,
        selectedGem,
        balance,
        executionMode: prefs.executionMode,
        liveStatus,
        openTradesCount: realLiveTrades.filter(
          (t) => t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING'
        ).length,
        nowIso: syncedAtIso,
        realOnly: true,
      }),
    [rankedGems, selectedGem, balance, prefs.executionMode, liveStatus, realLiveTrades, syncedAtIso]
  );

  // Compute live P&L snapshots strictly for Real / Binance Test trades (never Paper Simulator)
  const enrichedTrades = React.useMemo(() => {
    return realLiveTrades.map((trade) => {
      const planMatch = tradePlans.find((p) => p.symbol === trade.symbol);
      const currentPrice =
        livePrices[trade.symbol] || planMatch?.currentPrice || trade.entryPrice;
      const pnl = computeLiveTradePnl(trade, currentPrice);
      return { trade, pnl };
    });
  }, [realLiveTrades, livePrices, tradePlans]);

  const filteredTrades = React.useMemo(() => {
    return enrichedTrades.filter(({ trade }) => {
      if (tradeFilter === 'live') return trade.executionMode === 'binance_live_spot';
      if (tradeFilter === 'test') return trade.executionMode === 'binance_test_order';
      return true;
    });
  }, [enrichedTrades, tradeFilter]);

  const spotPnlLocalRecords = React.useMemo(
    () => normalizeSpotLedgerToPnlRecords(realLiveTrades, livePrices),
    [realLiveTrades, livePrices]
  );

  const { sort: gemSort, onSort: onSortGems } = useTableSort<
    'rank' | 'tier' | 'price' | 'profit'
  >();
  const sortedRankedGems = React.useMemo(
    () =>
      sortTableRows(rankedGems, gemSort, {
        rank: (g) => g.rank,
        tier: (g) => g.gemScore,
        price: (g) => livePrices[g.plan.symbol] || g.plan.currentPrice,
        profit: (g) => g.blueprint.blendedNetProfitPct,
      }),
    [rankedGems, gemSort, livePrices]
  );

  const { sort: tradesSort, onSort: onSortTrades } = useTableSort<
    'date' | 'pair' | 'size' | 'entry' | 'pnl' | 'sltp' | 'status'
  >();
  const sortedFilteredTrades = React.useMemo(
    () =>
      sortTableRows(filteredTrades, tradesSort, {
        date: ({ trade }) => trade.executedAtIso,
        pair: ({ trade }) => trade.pair,
        size: ({ trade }) => trade.orderUsdt,
        entry: ({ pnl }) => pnl.livePrice,
        pnl: ({ pnl }) => pnl.pnlUsdt,
        sltp: ({ trade }) => trade.tp1Price,
        status: ({ trade }) => trade.status,
      }),
    [filteredTrades, tradesSort]
  );

  const { sort: openOrdersSort, onSort: onSortOpenOrders } = useTableSort<
    'time' | 'pair' | 'price' | 'qty'
  >();
  const sortedExchangeOpenOrders = React.useMemo(
    () =>
      sortTableRows(exchangeOpenOrders, openOrdersSort, {
        time: (o) => o.timeIso,
        pair: (o) => `${o.symbol} ${o.side} ${o.type}`,
        price: (o) => o.price || o.stopPrice,
        qty: (o) => o.origQty,
      }),
    [exchangeOpenOrders, openOrdersSort]
  );

  const aggregateOpenPnl = React.useMemo(() => {
    const active = enrichedTrades.filter(
      ({ trade }) =>
        trade.status === 'OPEN' ||
        trade.status === 'TP1_TRAILING' ||
        trade.status === 'TP2_TRAILING' ||
        trade.status === 'TEST_VALIDATED'
    );
    const totalPnl = active.reduce((sum, item) => sum + item.pnl.pnlUsdt, 0);
    const totalCost = active.reduce((sum, item) => sum + item.trade.orderUsdt, 0);
    const pct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
    return { count: active.length, totalPnl, pct };
  }, [enrichedTrades]);

  const handleConnectBinanceNow = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/binance-bot/live/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredEnv: 'auto' }),
      });
      if (res.ok) {
        const json = await safeParseJson<BinanceLiveConnectionStatus>(res);
        if (json) {
          setLiveStatus(json);
        }
      }
      await syncActivity();
    } catch {
      // Non-blocking fallback when server is restarting
    } finally {
      setSyncing(false);
    }
  };

  const handleSwitchToLiveSpotMode = () => {
    const next = sanitizeLiveRiskPrefs({
      ...prefs,
      executionMode: 'binance_live_spot',
    });
    setPrefs(next);
    try {
      window.localStorage.setItem(LIVE_PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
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
          botId: 'real_spot',
          schedule: patch,
        }),
      });
      const json = await safeParseJson<{
        ok?: boolean;
        real_spot?: BotRunRuntimeState;
      }>(res);
      if (json?.ok && json.real_spot) {
        setRunRuntime(json.real_spot);
        saveBotRuntime(json.real_spot);
      }
    } catch {
      // Optimistic local state already persisted
    } finally {
      setSavingRunSchedule(false);
    }
  };

  const executeStartRealSpotBot = async (disableSlMode: boolean) => {
    await handleUpdateAutoConfig(
      disableSlMode
        ? {
            disableStopLossHoldMode: true,
            safeReentryEnabled: true,
            blueChipOnlyNoSl: true,
          }
        : {
            disableStopLossHoldMode: false,
          }
    );
    setShowStartSlConfirmModal(false);
    const slTag = disableSlMode
      ? 'Zero-Loss Long-Term Hold (SL Disabled · TP-Only + Dip DCA)'
      : 'Short-Term OCO (Stop-Loss ON)';
    onStartBot(
      prefs.executionMode,
      selectedGem
        ? `Started ${selectedGem.plan.pair} (${slTag}, $${plannedOrderUsdt} plan)`
        : `Started Live Spot Bot (${slTag})`
    );
    const closedSpot = realLiveTrades.filter(
      (t) => t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL'
    );
    const currentPnl = closedSpot.reduce(
      (acc, t) =>
        acc +
        (typeof t.exitPrice === 'number' && t.entryPrice > 0 && t.executedQty > 0
          ? (t.exitPrice - t.entryPrice) * t.executedQty
          : 0),
      0
    );
    const nextRuntime = startBotRunSession({
      prev: runRuntime,
      currentRealizedPnlUsdt: currentPnl,
      currentClosedTradeCount: closedSpot.length,
    });
    setRunRuntime(nextRuntime);
    saveBotRuntime(nextRuntime);
    setAutoRefresh(true);
    void fetch('/api/binance-bot/runtime-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'START',
        botId: 'real_spot',
        schedule: runRuntime.schedule,
      }),
    })
      .then((r) => safeParseJson<{ ok?: boolean; real_spot?: BotRunRuntimeState }>(r))
      .then((json) => {
        if (json?.ok && json.real_spot) {
          setRunRuntime(json.real_spot);
          saveBotRuntime(json.real_spot);
        }
      })
      .catch(() => null);
    void syncActivity();
  };

  const handleToggleBotLifecycle = () => {
    if (lifecycle.isActive) {
      const reason = `Stopped manually from Live Trade Monitor (${prefs.executionMode.replace(/_/g, ' ')})`;
      onStopBot(prefs.executionMode, reason);
      const nextRuntime = stopBotRunSession({ prev: runRuntime, reason });
      setRunRuntime(nextRuntime);
      saveBotRuntime(nextRuntime);
      setAutoRefresh(false);
      void fetch('/api/binance-bot/runtime-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'STOP', botId: 'real_spot', reason }),
      }).catch(() => null);
    } else {
      setShowStartSlConfirmModal(true);
    }
  };

  React.useEffect(() => {
    if (!showLiveOrderConfirmModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingOrder) {
        setShowLiveOrderConfirmModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showLiveOrderConfirmModal, submittingOrder]);

  const handleExecuteGemOrder = async (
    modeToRun: BinanceExecutionMode,
    confirmedFromPopup = false
  ) => {
    if (!selectedGem) return;
    if (modeToRun === 'binance_live_spot' && !confirmedFromPopup) {
      setOrderNotice(null);
      setShowLiveOrderConfirmModal(true);
      return;
    }

    setShowLiveOrderConfirmModal(false);
    setSubmittingOrder(true);
    setOrderNotice(null);
    const bp = selectedGem.blueprint;
    const effectiveCap = Math.max(prefs.maxOrderUsdt, bp.orderUsdt);

    try {
      const res = await fetch('/api/binance-bot/live/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: selectedGem.plan.symbol,
          side: 'BUY',
          executionMode: modeToRun,
          quoteOrderUsdt: bp.orderUsdt,
          entryPrice: bp.entryPrice,
          stopLossPrice: bp.stopLossPrice,
          tp1Price: bp.tp1Price,
          takeProfitPrice: bp.tp2Price,
          tp3Price: bp.tp3Price,
          trailingCallbackPct: bp.trailingCallbackPct,
          strategyName: selectedGem.plan.strategyName,
          gemScore: selectedGem.gemScore,
          gemReason: selectedGem.whyGem,
          maxOrderUsdt: effectiveCap,
          reserveVaultPct: prefs.reserveVaultPct,
          availableUsdt: balance.currentFreeUsdt,
          totalUsdtEquity: balance.totalEquityUsdt,
          confirmLiveOrder: modeToRun === 'binance_live_spot' ? confirmedFromPopup : false,
        }),
      });
      const json = await safeParseJson<{
        ok?: boolean;
        message?: string;
        error?: string;
        recordedTrade?: LiveSpotTradeRecord;
      }>(res);
      if (json?.ok) {
        if (json.recordedTrade) {
          onRecordLiveTrade(json.recordedTrade);
        }
        setOrderNotice({
          ok: true,
          message:
            json.message ||
            `${selectedGem.plan.pair} order check completed and recorded in your Live Trade Ledger.`,
        });
        void syncActivity();
      } else {
        setOrderNotice({
          ok: false,
          message:
            json?.error ||
            'Server returned an unexpected response while checking order. Please retry in a moment.',
        });
      }
    } catch {
      setOrderNotice({
        ok: false,
        message: 'Unable to reach server order endpoint. Please retry.',
      });
    } finally {
      setSubmittingOrder(false);
    }
  };

  // Persist Auto-Entry / Auto-OCO / Auto-Trailing / Zero-Loss Hold / Dip DCA toggles & caps to server
  const [serverLearningBrain, setServerLearningBrain] = React.useState<BotLearningBrainSummary | null>(null);
  const [convertingTpOnlySymbol, setConvertingTpOnlySymbol] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const fetchLearning = () => {
      fetch('/api/binance-bot/learning')
        .then((r) => (r.ok ? r.json() : null))
        .then((json: { brain?: BotLearningBrainSummary } | null) => {
          if (active && json?.brain) {
            setServerLearningBrain(json.brain);
          }
        })
        .catch(() => {});
    };
    fetchLearning();
    // Re-check after initial Binance Spot P&L history sync warms pnlHistoryCache
    const warmTimer = window.setTimeout(fetchLearning, 4500);
    return () => {
      active = false;
      window.clearTimeout(warmTimer);
    };
  }, []);

  const effectiveSpotLearningBrain = React.useMemo(() => {
    const localBrain = buildBotLearningBrain(spotPnlLocalRecords);
    if (
      serverLearningBrain &&
      serverLearningBrain.totalTradesAnalyzed > localBrain.totalTradesAnalyzed
    ) {
      return serverLearningBrain;
    }
    return localBrain;
  }, [serverLearningBrain, spotPnlLocalRecords]);

  // Hydrate permanently saved account Real Spot settings (Firestore -> Account LocalStorage -> Live Server)
  React.useEffect(() => {
    let cancelled = false;
    const hydrateSavedDefaults = async () => {
      const localRecord = loadLocalAccountBotSettings(userId);
      let effectiveSpot = localRecord.realSpot;
      let hasCustom = localRecord.hasCustomSavedRealSpot;

      if (userId) {
        const cloudRecord = await loadAccountBotSettings(userId).catch(() => null);
        if (!cancelled && cloudRecord?.hasCustomSavedRealSpot) {
          effectiveSpot = cloudRecord.realSpot;
          hasCustom = true;
          saveLocalAccountBotSettings(userId, {
            ...localRecord,
            realSpot: effectiveSpot,
            hasCustomSavedRealSpot: true,
          });
          lastCloudFingerprintRef.current = buildBotSettingsFingerprint(userId, cloudRecord);
        }
      }

      if (!cancelled && hasCustom) {
        hasCustomSpotSettingsRef.current = true;
        autoConfigRef.current = effectiveSpot;
        setAutoConfig(effectiveSpot);
        if (effectiveSpot.orderUsdt >= 10) {
          setPlannedOrderUsdt(effectiveSpot.orderUsdt);
        }
        setSettingsSavedLabel(userId ? 'Saved to Account Cloud' : 'Saved as Default');
        void fetch('/api/binance-bot/live/automation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(effectiveSpot),
        }).catch(() => null);
      }
    };
    void hydrateSavedDefaults();
    return () => {
      cancelled = true;
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [userId]);

  const accountCohort = React.useMemo(
    () => getAccountCohortSummary(resolveAccountSettingsKey(userId)),
    [userId]
  );

  const handleUpdateAutoConfig = async (patch: Partial<BinanceAutoEngineConfig>) => {
    setSavingAutoConfig(true);
    hasCustomSpotSettingsRef.current = true;
    const mergedInput = { ...autoConfigRef.current, ...patch };
    const savedRecord = mergeAndSaveRealSpotSettings(userId, mergedInput);
    const nextConfig = savedRecord.realSpot;
    autoConfigRef.current = nextConfig;
    setAutoConfig(nextConfig);
    setSettingsSavedLabel(userId ? 'Auto-Saved to Account' : 'Auto-Saved by Default');
    if (nextConfig.orderUsdt >= 10) {
      setPlannedOrderUsdt(nextConfig.orderUsdt);
    }

    // Debounced cloud sync to user's Firestore account (skips no-op writes)
    if (userId) {
      const fp = buildBotSettingsFingerprint(userId, savedRecord);
      if (fp !== lastCloudFingerprintRef.current) {
        if (cloudSyncTimerRef.current !== null) {
          window.clearTimeout(cloudSyncTimerRef.current);
        }
        cloudSyncTimerRef.current = window.setTimeout(() => {
          lastCloudFingerprintRef.current = fp;
          void syncAccountBotSettings(userId, savedRecord).then((ok) => {
            if (ok) setSettingsSavedLabel('Synced to Account Cloud');
          });
        }, 1200);
      }
    }

    try {
      const res = await fetch('/api/binance-bot/live/automation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextConfig),
      });
      if (res.ok) {
        const json = await safeParseJson<{
          config?: BinanceAutoEngineConfig;
          events?: BinanceAutoEventLog[];
        }>(res);
        if (Array.isArray(json?.events)) setAutoEvents(json.events);
      }
    } catch {
      // Optimistic account-saved settings already persisted locally & queued for cloud sync
    } finally {
      setSavingAutoConfig(false);
    }
  };

  const handleApplyZeroLossSpotPreset = () => {
    void handleUpdateAutoConfig({
      disableStopLossHoldMode: true,
      tpOnlyTargetPct: 2.5,
      safeReentryEnabled: true,
      dcaDipStepPct: 4.5,
      dcaMaxReentries: 2,
      blueChipOnlyNoSl: true,
      adaptiveLearningEnabled: true,
    });
    setOrderNotice({
      ok: true,
      message:
        'Zero-Loss Spot Hold Preset applied: Stop-Loss disabled (TP-Only +2.5%), Smart Dip DCA ON (-4.5% step, max 2 equal buys), Blue-Chip Only ON, and Self-Learning AI Guard ON.',
    });
  };

  const handleCopyPaperSpotToReal = async () => {
    const paperRead = loadPaperSpotConfigFromStorage();
    const mapped = mapPaperSpotToRealSpot(paperRead.config, autoConfigRef.current);
    await handleUpdateAutoConfig(mapped.nextConfig);
    setCopiedPaperSpotDone(true);
    window.setTimeout(() => setCopiedPaperSpotDone(false), 3500);
    const msg = paperRead.found
      ? mapped.summaryText
      : `No custom Paper Spot settings found — applied Paper default settings (${mapped.summaryLines.join(' · ')}).`;
    setCopiedPaperSpotBanner(msg);
    setAutoTickStatus(msg);
  };

  const handleConvertHoldingToTpOnly = async (
    symbol: string,
    entryPrice?: number | null,
    quantity?: number | null,
    tradeId?: string
  ) => {
    setConvertingTpOnlySymbol(symbol);
    try {
      const res = await fetch('/api/binance-bot/live/convert-tp-only', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol,
          entryPrice: entryPrice ?? undefined,
          quantity: quantity ?? undefined,
          tradeId: tradeId ?? undefined,
          tpOnlyTargetPct: autoConfig.tpOnlyTargetPct,
        }),
      });
      const json = await safeParseJson<{
        ok?: boolean;
        message?: string;
        error?: string;
        orders?: LiveSpotTradeRecord[];
      }>(res);
      if (res.ok && json?.ok) {
        setOrderNotice({
          ok: true,
          message: json.message || `${symbol}/USDT converted to TP-Only LIMIT SELL (SL removed).`,
        });
        if (Array.isArray(json.orders) && json.orders.length > 0) {
          mergeServerTradesRef.current(json.orders);
        }
        void syncActivity();
      } else {
        setOrderNotice({
          ok: false,
          message: json?.error || `Could not convert ${symbol}/USDT to TP-Only right now.`,
        });
      }
    } catch {
      setOrderNotice({
        ok: false,
        message: 'Unable to reach TP-Only conversion endpoint. Please retry.',
      });
    } finally {
      setConvertingTpOnlySymbol(null);
    }
  };

  // Run 15-second automated watcher tick (manages open OCO, Break-Even, TP1/TP2/TP3, Trailing TP + Auto-Entry when Bot Started)
  const topEligibleGem = React.useMemo(
    () => rankedGems.find((g) => g.spotBuyEligible) || null,
    [rankedGems]
  );

  const runServerAutoTick = React.useCallback(async () => {
    if (!liveSpotArmed) return;
    const candidate = topEligibleGem
      ? {
          symbol: topEligibleGem.plan.symbol,
          pair: topEligibleGem.plan.pair,
          spotBuyEligible: topEligibleGem.spotBuyEligible,
          gemScore: topEligibleGem.gemScore,
          entryPrice: topEligibleGem.blueprint.entryPrice,
          stopLossPrice: topEligibleGem.blueprint.stopLossPrice,
          tp1Price: topEligibleGem.blueprint.tp1Price,
          tp2Price: topEligibleGem.blueprint.tp2Price,
          tp3Price: topEligibleGem.blueprint.tp3Price,
          trailingCallbackPct: topEligibleGem.blueprint.trailingCallbackPct,
          strategyName: topEligibleGem.plan.strategyName,
          gemReason: topEligibleGem.whyGem,
        }
      : null;

    try {
      const res = await fetch('/api/binance-bot/live/auto-tick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botActive: lifecycle.isActive,
          livePrices,
          candidate,
        }),
      });
      if (res.ok) {
        const json = await safeParseJson<{
          actionsTaken?: string[];
          autoEntryDecision?: { shouldEnter: boolean; reason: string };
          btcShield?: BtcMarketShieldStatus;
          paperDipScoutSummary?: PaperDipScoutSummary;
          learningBrain?: BotLearningBrainSummary;
          config?: BinanceAutoEngineConfig;
          runtime?: BotRunRuntimeState;
          sessionStats?: { sessionPnlUsdt: number; sessionTrades: number };
          events?: BinanceAutoEventLog[];
          orders?: LiveSpotTradeRecord[];
        }>(res);
        if (json) {
          if (json.config && !hasCustomSpotSettingsRef.current) {
            autoConfigRef.current = json.config;
            setAutoConfig(json.config);
          }
          if (json.btcShield) setBtcShield(json.btcShield);
          if (json.paperDipScoutSummary) setPaperDipScoutSummary(json.paperDipScoutSummary);
          if (json.learningBrain) setServerLearningBrain(json.learningBrain);
          if (json.runtime) {
            setRunRuntime(json.runtime);
            saveBotRuntime(json.runtime);
            if (!json.runtime.isRunning && lifecycle.isActive && json.runtime.lastStopTriggerCode) {
              onStopBot(
                prefs.executionMode,
                json.runtime.lastStopReason || 'Auto-stopped by schedule rule'
              );
            }
          }
          if (json.sessionStats) {
            setSessionStats(json.sessionStats);
          }
          if (Array.isArray(json.events)) setAutoEvents(json.events);
          if (Array.isArray(json.orders) && json.orders.length > 0) {
            mergeServerTradesRef.current(json.orders);
          }
          if (json.actionsTaken && json.actionsTaken.length > 0) {
            setAutoTickStatus(`Auto Action: ${json.actionsTaken.join(' · ')}`);
            void syncActivity();
          } else if (json.autoEntryDecision?.reason) {
            setAutoTickStatus(json.autoEntryDecision.reason);
          }
        }
      }
    } catch {
      // Non-blocking background watcher
    }
  }, [liveSpotArmed, lifecycle.isActive, livePrices, topEligibleGem, syncActivity]);

  const hasOpenLiveTrades = React.useMemo(
    () =>
      realLiveTrades.some(
        (t) =>
          t.executionMode === 'binance_live_spot' &&
          (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
      ),
    [realLiveTrades]
  );

  React.useEffect(() => {
    if (!liveSpotArmed) return;
    if (!lifecycle.isActive && !hasOpenLiveTrades) return;
    const immediate = window.setTimeout(() => {
      void runServerAutoTick();
    }, 1500);
    const interval = window.setInterval(() => {
      void runServerAutoTick();
    }, 15_000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, [liveSpotArmed, lifecycle.isActive, hasOpenLiveTrades, runServerAutoTick]);

  // 1-Click or Custom Manual Attach/Update Real Binance OCO (SL + TP)
  const handleProtectWithOco = async (params: {
    keyId: string;
    tradeId?: string;
    symbol: string;
    quantity?: number;
    entryPrice?: number;
    stopLossPrice?: number;
    takeProfitPrice?: number;
  }) => {
    setBusyPositionKey(params.keyId);
    setOrderNotice(null);
    try {
      const res = await fetch('/api/binance-bot/live/protect-position', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tradeId: params.tradeId,
          symbol: params.symbol,
          quantity: params.quantity,
          entryPrice: params.entryPrice,
          stopLossPrice: params.stopLossPrice,
          takeProfitPrice: params.takeProfitPrice,
        }),
      });
      const json = await safeParseJson<{
        ok?: boolean;
        message?: string;
        error?: string;
        orders?: LiveSpotTradeRecord[];
      }>(res);
      if (json?.ok) {
        if (Array.isArray(json.orders)) {
          mergeServerTradesRef.current(json.orders);
        }
        setOrderNotice({
          ok: true,
          message: json.message || `Binance OCO protection attached for ${params.symbol}/USDT.`,
        });
        setEditingOcoSymbol(null);
        void syncActivity();
      } else {
        setOrderNotice({
          ok: false,
          message:
            json?.error || `Could not attach Binance OCO on ${params.symbol}/USDT. Please retry.`,
        });
      }
    } catch {
      setOrderNotice({ ok: false, message: 'Server error while attaching Binance OCO.' });
    } finally {
      setBusyPositionKey(null);
    }
  };

  // Manual Immediate Market SELL Override
  const handleManualSellPosition = async (params: {
    keyId: string;
    tradeId?: string;
    symbol: string;
    quantity?: number;
  }) => {
    setBusyPositionKey(params.keyId);
    setConfirmSellKey(null);
    setOrderNotice(null);
    try {
      const res = await fetch('/api/binance-bot/live/close-position', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tradeId: params.tradeId,
          symbol: params.symbol,
          quantity: params.quantity,
        }),
      });
      const json = await safeParseJson<{
        ok?: boolean;
        message?: string;
        error?: string;
        orders?: LiveSpotTradeRecord[];
      }>(res);
      if (json?.ok) {
        if (Array.isArray(json.orders)) {
          mergeServerTradesRef.current(json.orders);
        }
        setOrderNotice({
          ok: true,
          message: json.message || `Sold ${params.symbol}/USDT to USDT.`,
        });
        void syncActivity();
      } else {
        setOrderNotice({
          ok: false,
          message: json?.error || `Failed to sell ${params.symbol}/USDT. Please retry.`,
        });
      }
    } catch {
      setOrderNotice({ ok: false, message: 'Server error while executing Manual Sell.' });
    } finally {
      setBusyPositionKey(null);
    }
  };

  return (
    <div data-testid="binance-live-monitor-panel" className="space-y-6">
      {/* 1. BOT STARTED (GREEN) / STOPPED (RED) LIFECYCLE & LIVE SYNC BAR */}
      <div
        id="start-bot-screen-live"
        data-testid="bot-lifecycle-banner"
        className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-4 scroll-mt-24"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                data-testid="bot-lifecycle-state-label"
                className={`font-bold ${
                  runtimeStatus.state === 'running_live'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : runtimeStatus.state === 'paused_disconnected'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {runtimeStatus.bannerLabel}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="font-mono-num text-slate-600 dark:text-slate-300">
                Mode:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {prefs.executionMode === 'binance_live_spot'
                    ? 'Live Spot 1x (Real USDT)'
                    : liveStatus?.connected
                      ? 'Real Binance Connected ($0 Test Ready)'
                      : prefs.executionMode === 'binance_test_order'
                        ? 'Binance Test Order ($0)'
                        : 'Awaiting Binance Connect'}
                </strong>
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="font-mono-num text-slate-500 dark:text-slate-400">
                Synced {formatTradeDateTime(syncedAtIso)}
              </span>
            </div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Live Spot Bot Activity, Gem Picker &amp; Trade Tracker
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="live-monitor-start-stop-btn"
              onClick={handleToggleBotLifecycle}
              className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                lifecycle.isActive
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {lifecycle.isActive ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop Spot Bot</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Spot Bot</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="live-monitor-refresh-btn"
              disabled={syncing}
              onClick={() => void syncActivity()}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:border-[#0D6E4F] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Sync Live</span>
            </button>

            <button
              type="button"
              aria-pressed={autoRefresh}
              onClick={() => setAutoRefresh((v) => !v)}
              className={`h-9 px-3 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
                autoRefresh
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-600 dark:text-slate-300'
              }`}
            >
              Auto 15s: {autoRefresh ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={onOpenLiveSetupTab}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:border-amber-500/50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Setup &amp; Keys</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {liveStatus?.configured && !liveStatus?.connected && (
              <button
                type="button"
                disabled={syncing}
                data-testid="live-monitor-autoconnect-btn"
                onClick={() => void handleConnectBinanceNow()}
                className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Auto-Connect Binance</span>
              </button>
            )}

            {liveSpotArmed && prefs.executionMode !== 'binance_live_spot' && (
              <button
                type="button"
                data-testid="live-monitor-arm-live-btn"
                onClick={handleSwitchToLiveSpotMode}
                className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Switch to Live Spot 1x</span>
              </button>
            )}
          </div>
        </div>

        {/* Non-Blocking Flashing Trade-Hunting Notice (Hides automatically once a live Spot holding opens) */}
        <BotTradeHunterBanner
          botName="Real Spot Bot"
          isRunning={lifecycle.isActive}
          openPositionsCount={effectiveSpotHoldings.length}
          pendingSnipersCount={effectiveExchangeOpenOrders.filter((o) => o.side === 'BUY').length}
          leadSniperPair={effectiveExchangeOpenOrders.find((o) => o.side === 'BUY')?.symbol}
          scannedPairsCount={tradePlans.length || 10}
          accent="emerald"
          testIdPrefix="real-spot-hunter"
        />

        {/* All-Binance Real Spot Asset Manager (Safe Default 10 Coins + Add/Remove Any Binance Spot Asset) */}
        <BinanceAssetUniverseBar
          market="spot"
          activePairs={effectiveSpotActivePairs}
          onChangePairs={(nextPairs) => {
            onChangeSpotPairs?.(nextPairs);
            void handleUpdateAutoConfig({ activePairs: nextPairs });
          }}
          title="Real Spot Assets"
          accent="emerald"
          testIdPrefix="real-spot-assets"
          compactNote="Safe default 10 liquid coins protect main USDT"
        />

        {/* Dedicated Bot Started (Green) & Bot Stopped (Red) Exact Date & Time Strip */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div
            data-testid="bot-started-timestamp-card"
            className="px-3.5 py-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between gap-2"
          >
            <div>
              <p className="font-bold text-emerald-700 dark:text-emerald-400">
                Bot Started (Date &amp; Time)
              </p>
              <p
                data-testid="bot-started-datetime"
                className="font-mono-num text-sm font-extrabold text-emerald-800 dark:text-emerald-300 mt-0.5"
              >
                {lifecycle.lastStartedAtIso
                  ? formatTradeDateTime(lifecycle.lastStartedAtIso)
                  : 'Not started yet'}
              </p>
            </div>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>

          <div
            data-testid="bot-stopped-timestamp-card"
            className="px-3.5 py-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 flex items-center justify-between gap-2"
          >
            <div>
              <p className="font-bold text-rose-700 dark:text-rose-400">
                Bot Stopped (Date &amp; Time)
              </p>
              <p
                data-testid="bot-stopped-datetime"
                className={`font-mono-num text-sm font-extrabold mt-0.5 ${
                  runtimeStatus.state === 'paused_disconnected'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-rose-800 dark:text-rose-300'
                }`}
              >
                {runtimeStatus.stoppedCardLabel}
              </p>
            </div>
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          </div>

          <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-600 dark:text-slate-400">
                Start / Stop Session History
              </p>
              <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {lifecycle.events.length} logged event{lifecycle.events.length === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowLifecycleLog((v) => !v)}
              className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0D6E4F] whitespace-nowrap"
            >
              {showLifecycleLog ? 'Hide Log' : 'View Log'}
            </button>
          </div>
        </div>

        {/* Persistent Run Mode, Duration Timer & Smart Auto-Stop Rules */}
        <BotRunScheduleControl
          botId="real_spot"
          runtime={{ ...runRuntime, isRunning: lifecycle.isActive }}
          onUpdateSchedule={(patch) => void handleUpdateRunSchedule(patch)}
          isRealBot
          serverLoopActive={serverLoopAvailable}
          sessionPnlUsdt={sessionStats.sessionPnlUsdt}
          sessionTrades={sessionStats.sessionTrades}
          saving={savingRunSchedule}
        />

        {showLifecycleLog && (
          <div
            data-testid="bot-lifecycle-history-log"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto text-xs"
          >
            {lifecycle.events.length === 0 ? (
              <p className="p-3 text-slate-500 dark:text-slate-400">
                Click <strong>Start Spot Bot</strong> to record your first Bot Started timestamp.
              </p>
            ) : (
              lifecycle.events.map((ev) => (
                <div
                  key={ev.id}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-bold ${
                        ev.action === 'STARTED'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {ev.action === 'STARTED' ? 'Bot Started' : 'Bot Stopped'}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-600 dark:text-slate-300">{ev.reason}</span>
                  </div>
                  <span
                    className={`font-mono-num font-semibold ${
                      ev.action === 'STARTED'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {formatTradeDateTime(ev.timestampIso)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 1B. AUTO-PILOT & MANUAL OVERRIDE CONTROL CENTER (ALL AUTO FEATURES ON BY DEFAULT) */}
      <div
        data-testid="live-auto-control-center"
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0B1222] border border-emerald-500/30 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                AUTO-EXECUTION &amp; 24/7 BINANCE OCO ENGINE
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="font-mono-num text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Default ON · Manual Override Anytime
              </span>
            </div>
            <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Automatic Entry, Real Binance SL/TP OCO &amp; Trailing TP Controls
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              disabled={savingAutoConfig}
              data-testid="copy-paper-spot-to-real-btn"
              onClick={() => void handleCopyPaperSpotToReal()}
              className={`h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                copiedPaperSpotDone
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300'
              }`}
            >
              {copiedPaperSpotDone ? (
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
            {liveSpotArmed && (
              <button
                type="button"
                data-testid="live-run-autotick-btn"
                onClick={() => void runServerAutoTick()}
                className="h-8 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
              >
                Run Watcher Check Now
              </button>
            )}
          </div>
        </div>

        {copiedPaperSpotBanner && (
          <div
            data-testid="copy-paper-spot-confirmation"
            role="status"
            className="px-3 py-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center justify-between gap-2"
          >
            <span>{copiedPaperSpotBanner}</span>
            <button
              type="button"
              onClick={() => setCopiedPaperSpotBanner(null)}
              className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 3 Core Automation Switches (Default ON — click any to switch to Manual) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={savingAutoConfig}
            data-testid="toggle-auto-entry-btn"
            aria-pressed={autoConfig.autoEntryEnabled}
            onClick={() =>
              void handleUpdateAutoConfig({ autoEntryEnabled: !autoConfig.autoEntryEnabled })
            }
            className={`p-3 rounded-xl border text-left transition-all space-y-1 ${
              autoConfig.autoEntryEnabled
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                1. Auto-Entry (Gem BUY)
              </span>
              <span
                className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                  autoConfig.autoEntryEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {autoConfig.autoEntryEnabled ? 'AUTO ON' : 'MANUAL'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              When Bot is Started, auto-buys qualified Gems (Score ≥ {autoConfig.minGemScoreForAutoEntry}) up to {autoConfig.maxPositionsMode === 'auto' ? `${resolveSpotAutoEffectiveMaxPositions(autoConfig, Number(liveStatus?.totalSpotUsdtEstimate ?? cachedSnapshot?.totalSpotUsdtEstimate ?? liveStatus?.freeUsdtBalance ?? 0), Number(liveStatus?.freeUsdtBalance ?? cachedSnapshot?.freeUsdtBalance ?? 0)).effectiveMaxPositions} (Auto)` : autoConfig.maxConcurrentPositions} open trades. Never duplicates held coins.
            </p>
          </button>

          <button
            type="button"
            disabled={savingAutoConfig}
            data-testid="toggle-auto-oco-btn"
            aria-pressed={autoConfig.autoAttachOco}
            onClick={() =>
              void handleUpdateAutoConfig({ autoAttachOco: !autoConfig.autoAttachOco })
            }
            className={`p-3 rounded-xl border text-left transition-all space-y-1 ${
              autoConfig.autoAttachOco
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                2. Auto-OCO (SL + TP)
              </span>
              <span
                className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                  autoConfig.autoAttachOco
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {autoConfig.autoAttachOco ? 'AUTO ON' : 'MANUAL'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              Places real SL + TP OCO directly on api.binance.com right after BUY fills — stays active 24/7 even if you close the app.
            </p>
          </button>

          <button
            type="button"
            disabled={savingAutoConfig}
            data-testid="toggle-auto-trailing-btn"
            aria-pressed={autoConfig.autoTrailingManager}
            onClick={() =>
              void handleUpdateAutoConfig({
                autoTrailingManager: !autoConfig.autoTrailingManager,
              })
            }
            className={`p-3 rounded-xl border text-left transition-all space-y-1 ${
              autoConfig.autoTrailingManager
                ? 'border-emerald-500/50 bg-emerald-500/10'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                3. Auto Trailing &amp; TP1/2/3
              </span>
              <span
                className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                  autoConfig.autoTrailingManager
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {autoConfig.autoTrailingManager ? 'AUTO ON' : 'MANUAL'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              Lifts Binance OCO SL to Fee-Cleared Break-Even (+0.30%), books TP1/TP2 on $30+ trades, and ratchets Trailing TP automatically.
            </p>
          </button>
        </div>

        {/* 2 Institutional Loss-Prevention & Re-Entry Filters (BTC Shield Default ON · Safe Re-Entry Default OFF) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={savingAutoConfig}
            data-testid="toggle-btc-shield-btn"
            aria-pressed={autoConfig.btcTrendShieldEnabled}
            onClick={() =>
              void handleUpdateAutoConfig({
                btcTrendShieldEnabled: !autoConfig.btcTrendShieldEnabled,
              })
            }
            className={`p-3 rounded-xl border text-left transition-all space-y-1.5 ${
              !autoConfig.btcTrendShieldEnabled
                ? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
                : btcShield?.regime === 'CRASH_BLOCK'
                  ? 'border-rose-500/60 bg-rose-500/10'
                  : btcShield?.regime === 'CAUTION'
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : 'border-emerald-500/50 bg-emerald-500/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                4. BTC Crash &amp; Trend Shield
              </span>
              <span
                className={`shrink-0 whitespace-nowrap text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                  !autoConfig.btcTrendShieldEnabled
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    : btcShield?.regime === 'CRASH_BLOCK'
                      ? 'bg-rose-600 text-white'
                      : btcShield?.regime === 'CAUTION'
                        ? 'bg-amber-600 text-white'
                        : 'bg-emerald-600 text-white'
                }`}
              >
                {!autoConfig.btcTrendShieldEnabled
                  ? 'OFF'
                  : btcShield?.regime === 'CRASH_BLOCK'
                    ? 'CRASH BLOCK'
                    : btcShield?.regime === 'CAUTION'
                      ? 'CAUTION +5'
                      : 'SHIELD ON'}
              </span>
            </div>
            <p className="text-[11px] font-mono-num font-semibold text-slate-800 dark:text-slate-200">
              {btcShield
                ? btcShield.headline
                : 'Checking live BTC/USDT 24h & 1h regime...'}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              Automatically pauses new BUY entries whenever BTC dumps so altcoins don&apos;t trigger cascade Stop-Losses.
            </p>
          </button>

          <button
            type="button"
            disabled={savingAutoConfig}
            data-testid="toggle-safe-reentry-btn"
            aria-pressed={autoConfig.safeReentryEnabled}
            onClick={() =>
              void handleUpdateAutoConfig({
                safeReentryEnabled: !autoConfig.safeReentryEnabled,
              })
            }
            className={`p-3 rounded-xl border text-left transition-all space-y-1.5 ${
              autoConfig.safeReentryEnabled
                ? 'border-sky-500/50 bg-sky-500/10'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                5. Smart Dip DCA (Average Buying)
              </span>
              <span
                className={`shrink-0 whitespace-nowrap text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                  autoConfig.safeReentryEnabled
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {autoConfig.safeReentryEnabled ? 'DIP DCA ON' : 'OFF · 1-TRADE'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              Equal-size (${autoConfig.orderUsdt}) average buying on confirmed green bounces (every -{autoConfig.dcaDipStepPct}% dip, max {autoConfig.disableStopLossHoldMode ? autoConfig.dcaMaxReentries : 1} buys) to lower Avg Entry &amp; TP faster.
            </p>
          </button>

          <button
            type="button"
            disabled={savingAutoConfig}
            data-testid="toggle-zero-loss-hold-btn"
            aria-pressed={autoConfig.disableStopLossHoldMode}
            onClick={() =>
              void handleUpdateAutoConfig({
                disableStopLossHoldMode: !autoConfig.disableStopLossHoldMode,
              })
            }
            className={`p-3 rounded-xl border text-left transition-all space-y-1.5 ${
              autoConfig.disableStopLossHoldMode
                ? 'border-emerald-500/60 bg-emerald-500/10'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                6. Zero-Loss Hold (Disable SL · TP-Only)
              </span>
              <span
                className={`shrink-0 whitespace-nowrap text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                  autoConfig.disableStopLossHoldMode
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {autoConfig.disableStopLossHoldMode
                  ? `NO-SL · TP +${autoConfig.tpOnlyTargetPct}%`
                  : 'STANDARD SL'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              Spot 1x ONLY: Disables Stop-Loss so trades never auto-sell in red. Places TP-Only LIMIT SELL at Avg Entry +{autoConfig.tpOnlyTargetPct}% &amp; holds until profitable.
            </p>
          </button>
        </div>

        {/* Zero-Loss Hold & Smart Dip DCA Fine-Tuning Strip */}
        {(autoConfig.disableStopLossHoldMode || autoConfig.safeReentryEnabled) && (
          <div
            data-testid="zero-loss-dca-settings-bar"
            className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex flex-wrap items-center gap-3 text-[11px]"
          >
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              Spot Zero-Loss / DCA Rules:
            </span>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <span>TP-Only Target:</span>
              <select
                aria-label="TP-Only target profit percentage"
                value={autoConfig.tpOnlyTargetPct}
                onChange={(e) =>
                  void handleUpdateAutoConfig({ tpOnlyTargetPct: Number(e.target.value) })
                }
                className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
              >
                {[1.0, 1.5, 2.0, 2.5, 3.5, 5.0, 8.0, 10.0].map((pct) => (
                  <option key={pct} value={pct}>
                    +{pct}%
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <span>Dip DCA Step:</span>
              <select
                aria-label="Smart Dip DCA drop step percentage"
                value={autoConfig.dcaDipStepPct}
                onChange={(e) =>
                  void handleUpdateAutoConfig({ dcaDipStepPct: Number(e.target.value) })
                }
                className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
              >
                {[3.0, 4.5, 6.0, 8.0, 10.0].map((pct) => (
                  <option key={pct} value={pct}>
                    -{pct}%
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <span>Max DCA Buys:</span>
              <select
                aria-label="Maximum DCA average buys per coin"
                value={autoConfig.dcaMaxReentries}
                onChange={(e) =>
                  void handleUpdateAutoConfig({ dcaMaxReentries: Number(e.target.value) })
                }
                className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    Max {n}x
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoConfig.blueChipOnlyNoSl}
                onChange={(e) =>
                  void handleUpdateAutoConfig({ blueChipOnlyNoSl: e.target.checked })
                }
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              <span>Blue-Chip Only (BTC/ETH/BNB/SOL)</span>
            </label>
          </div>
        )}

        {/* Adaptive Paper-Dip Scout Strip (Spot: buys live red Paper Spot dips at better Real price) */}
        <div className="p-3 rounded-xl border border-cyan-500/35 bg-cyan-500/5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0 flex-1">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
              Paper-Dip Scout (Discounted Spot Entry from Red Paper Trades)
            </p>
            <p
              data-testid="spot-paper-dip-scout-status"
              className="text-[11px] text-cyan-700 dark:text-cyan-300 leading-snug"
            >
              {autoConfig.paperDipScoutEnabled !== false
                ? paperDipScoutSummary?.headline ??
                  'Watching live Paper Spot dips (+0.12% to -6.5%) while BTC Shield stays safe.'
                : 'Paused — turn ON to catch cheaper Real Spot entries when a valid Paper buy dips temporarily.'}
            </p>
          </div>
          <button
            type="button"
            disabled={savingAutoConfig}
            data-testid="toggle-paper-dip-scout-btn"
            aria-pressed={autoConfig.paperDipScoutEnabled !== false}
            onClick={() =>
              void handleUpdateAutoConfig({
                paperDipScoutEnabled: autoConfig.paperDipScoutEnabled === false,
              })
            }
            className={`shrink-0 h-9 px-3 rounded-lg border text-xs font-bold transition-colors ${
              autoConfig.paperDipScoutEnabled !== false
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 hover:bg-cyan-500/25'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] text-slate-600 dark:text-slate-300'
            }`}
          >
            Paper-Dip Scout: {autoConfig.paperDipScoutEnabled !== false ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* 5-Engine Spot Profit Maximizer & Loss Minimizer Pro Suite */}
        <SpotProfitMaxSuiteCard
          modeLabel="Real Spot Bot"
          disabled={savingAutoConfig}
          values={{
            zeroLossTrailingTpEnabled: autoConfig.zeroLossTrailingTpEnabled,
            zeroLossTrailingCallbackPct: autoConfig.zeroLossTrailingCallbackPct,
            useHistoricalAutoTpDca: autoConfig.useHistoricalAutoTpDca,
            mtfVolumeSpreadGateEnabled: autoConfig.mtfVolumeSpreadGateEnabled,
            maxSpreadPct: autoConfig.maxSpreadPct,
            smartLimitEntryEnabled: autoConfig.smartLimitEntryEnabled,
            smartLimitPullbackPct: autoConfig.smartLimitPullbackPct,
            correlationGuardEnabled: autoConfig.correlationGuardEnabled,
            fearGreedSizingEnabled: autoConfig.fearGreedSizingEnabled,
          }}
          onChange={(patch) => void handleUpdateAutoConfig(patch)}
        />

        {/* Compact Safety Guardrails Bar for Auto-Bot */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Auto Size:</span>
              <select
                aria-label="Auto order size in USDT"
                value={autoConfig.orderUsdt}
                onChange={(e) => void handleUpdateAutoConfig({ orderUsdt: Number(e.target.value) })}
                className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
              >
                {[10, 25, 35, 50, 100].map((v) => (
                  <option key={v} value={v}>
                    ${v} USDT
                  </option>
                ))}
              </select>
            </label>

            {(() => {
              const liveSpotEq = Number(
                liveStatus?.totalSpotUsdtEstimate ??
                  cachedSnapshot?.totalSpotUsdtEstimate ??
                  liveStatus?.freeUsdtBalance ??
                  0
              );
              const liveSpotFree = Number(
                liveStatus?.freeUsdtBalance ?? cachedSnapshot?.freeUsdtBalance ?? 0
              );
              const slotPlan = resolveSpotAutoEffectiveMaxPositions(
                autoConfig,
                liveSpotEq,
                liveSpotFree
              );
              return (
                <div className="inline-flex flex-wrap items-center gap-1.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span>Max Open:</span>
                    <select
                      aria-label="Maximum concurrent live positions"
                      data-testid="real-spot-maxpos-select"
                      value={
                        autoConfig.maxPositionsMode === 'auto'
                          ? 'auto'
                          : String(autoConfig.maxConcurrentPositions)
                      }
                      onChange={(e) => {
                        if (e.target.value === 'auto') {
                          void handleUpdateAutoConfig({ maxPositionsMode: 'auto' });
                        } else {
                          void handleUpdateAutoConfig({
                            maxPositionsMode: 'manual',
                            maxConcurrentPositions: Number(e.target.value),
                          });
                        }
                      }}
                      className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                    >
                      <option value="auto">Auto (Optimum by Balance)</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={String(n)}>
                          {n} trade{n === 1 ? '' : 's'}
                        </option>
                      ))}
                    </select>
                  </label>
                  {autoConfig.maxPositionsMode === 'auto' && (
                    <span
                      data-testid="real-spot-auto-slots-caption"
                      className="text-[10px] font-mono-num font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      Auto → {slotPlan.effectiveMaxPositions} slot
                      {slotPlan.effectiveMaxPositions === 1 ? '' : 's'} ({slotPlan.optimum.reason})
                    </span>
                  )}
                </div>
              );
            })()}

            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>Cooldown:</span>
              <select
                aria-label="Entry cooldown minutes"
                value={autoConfig.entryCooldownMinutes}
                onChange={(e) =>
                  void handleUpdateAutoConfig({ entryCooldownMinutes: Number(e.target.value) })
                }
                className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
              >
                {[5, 10, 15, 30, 60].map((m) => (
                  <option key={m} value={m}>
                    {m}m
                  </option>
                ))}
              </select>
            </label>
            <span
              data-testid="real-spot-settings-saved-badge"
              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>{settingsSavedLabel}</span>
            </span>
          </div>

          <span
            data-testid="live-watcher-status-hint"
            className={`text-[11px] ${
              runtimeStatus.state === 'paused_disconnected'
                ? 'font-semibold text-amber-700 dark:text-amber-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {autoTickStatus || runtimeStatus.watcherHint}
          </span>
        </div>

        {/* Global Multi-User Anti-Crowding Execution Shield (Play Store Worldwide Scale Strategy) */}
        <div
          data-testid="global-anti-crowding-card"
          className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Global Multi-User Anti-Crowding Shield
                </span>
                <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                  {accountCohort.cohortTag} · 1/{accountCohort.cohortCount} Shards
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                Prevents lakhs of global users from piling into the exact same coin, millisecond, and TP/SL price — protects your fill quality &amp; blocks exchange stop-hunting.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoConfig.antiCrowdingEnabled !== false}
              aria-label="Global Multi-User Anti-Crowding Shield"
              data-testid="toggle-anti-crowding-btn"
              disabled={savingAutoConfig}
              onClick={() =>
                void handleUpdateAutoConfig({
                  antiCrowdingEnabled: !(autoConfig.antiCrowdingEnabled !== false),
                })
              }
              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                autoConfig.antiCrowdingEnabled !== false
                  ? 'bg-sky-600 text-white border-sky-500'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
              }`}
            >
              {autoConfig.antiCrowdingEnabled !== false ? 'Anti-Crowding ON' : 'OFF'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[10.5px]">
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#091020] px-2.5 py-1.5">
              <p className="text-slate-500 dark:text-slate-400 font-semibold">1. Entry Time Jitter</p>
              <p className="font-mono-num font-bold text-slate-900 dark:text-sky-300">
                {accountCohort.jitterWindowRangeLabel}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#091020] px-2.5 py-1.5">
              <p className="text-slate-500 dark:text-slate-400 font-semibold">2. Maker Tick Ladder</p>
              <p className="font-mono-num font-bold text-slate-900 dark:text-amber-300">
                {accountCohort.entryLadderSpreadLabel}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#091020] px-2.5 py-1.5">
              <p className="text-slate-500 dark:text-slate-400 font-semibold">3. Anti-Stop-Hunt Exits</p>
              <p className="font-mono-num font-bold text-slate-900 dark:text-emerald-300">
                {accountCohort.exitDispersionLabel}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#091020] px-2.5 py-1.5">
              <p className="text-slate-500 dark:text-slate-400 font-semibold">4. Pair Rotation &amp; Liquidity</p>
              <p className="font-mono-num font-bold text-slate-900 dark:text-violet-300">
                {accountCohort.liquidityFloorLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Detected Live Binance Spot Holdings (e.g., 0.022 BNB) with 1-Click Auto-OCO & Manual Sell */}
        {spotHoldings.length > 0 && (
          <div
            data-testid="live-spot-holdings-panel"
            className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                Your Live Binance Spot Coin Holdings ({spotHoldings.length}) — 1-Click Auto-OCO or Manual Override
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Attach real SL + TP OCO on Binance or Sell manually anytime
              </span>
            </div>

            <div className="space-y-2">
              {slicePreviewItems(spotHoldings, showAllHoldings, 4).visibleItems.map((h) => {
                const matchingPlan = rankedGems.find((g) => g.plan.symbol === h.symbol);
                const suggestedSl = matchingPlan
                  ? matchingPlan.blueprint.stopLossPrice
                  : Number((h.livePrice * 0.97).toFixed(h.livePrice >= 100 ? 2 : 4));
                const suggestedTp = matchingPlan
                  ? matchingPlan.blueprint.tp2Price
                  : Number((h.livePrice * 1.08).toFixed(h.livePrice >= 100 ? 2 : 4));
                const keyId = `holding-${h.symbol}`;
                const isBusy = busyPositionKey === keyId;
                const isEditing = editingOcoSymbol === h.symbol;

                return (
                  <div
                    key={h.symbol}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {h.pair}
                          </span>
                          <span className="font-mono-num text-slate-600 dark:text-slate-300">
                            {h.totalQty} {h.symbol} (~{fmtUsdt(h.estimatedValueUsdt)})
                          </span>
                          <span
                            className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                              h.hasOpenSellOrder
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {h.hasOpenSellOrder
                              ? `OCO / SELL LIVE (${h.openSellOrderIds.length})`
                              : 'UNPROTECTED — NO SL/TP ON BINANCE YET'}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                          Live {fmtPrice(h.livePrice)}
                          {h.avgEntryPrice !== null && ` · Entry ${fmtPrice(h.avgEntryPrice)}`}
                          {h.unrealizedPnlUsdt !== null && h.unrealizedPnlPct !== null && (
                            <span
                              className={`ml-1.5 font-bold ${
                                h.unrealizedPnlUsdt >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              ({h.unrealizedPnlUsdt >= 0 ? '+' : ''}
                              {fmtUsdt(h.unrealizedPnlUsdt)} / {h.unrealizedPnlPct >= 0 ? '+' : ''}
                              {h.unrealizedPnlPct.toFixed(2)}%)
                            </span>
                          )}
                          {h.stopLossPrice !== null && h.takeProfitPrice !== null
                            ? ` · SL ${fmtPrice(h.stopLossPrice)} / TP ${fmtPrice(h.takeProfitPrice)}`
                            : ` · Smart SL ${fmtPrice(suggestedSl)} / TP ${fmtPrice(suggestedTp)}`}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!h.hasOpenSellOrder && h.freeQty > 0 && (
                          <button
                            type="button"
                            disabled={isBusy}
                            data-testid={`protect-holding-btn-${h.symbol}`}
                            onClick={() =>
                              void handleProtectWithOco({
                                keyId,
                                symbol: h.symbol,
                                quantity: h.freeQty,
                                entryPrice: h.livePrice,
                                stopLossPrice: suggestedSl,
                                takeProfitPrice: suggestedTp,
                              })
                            }
                            className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            <span>Attach Auto SL/TP OCO</span>
                          </button>
                        )}

                        {h.freeQty > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingOcoSymbol(null);
                              } else {
                                setEditingOcoSymbol(h.symbol);
                                setManualSlInput(String(Number(suggestedSl.toFixed(h.livePrice >= 100 ? 2 : 4))));
                                setManualTpInput(String(Number(suggestedTp.toFixed(h.livePrice >= 100 ? 2 : 4))));
                              }
                            }}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500"
                          >
                            {isEditing ? 'Cancel Edit' : 'Manual SL/TP'}
                          </button>
                        )}

                        {h.freeQty > 0 &&
                          (confirmSellKey === keyId ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleManualSellPosition({
                                    keyId,
                                    symbol: h.symbol,
                                    quantity: h.freeQty,
                                  })
                                }
                                className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                              >
                                Confirm Sell {h.symbol}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmSellKey(null)}
                                className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmSellKey(keyId)}
                              className="h-8 px-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-bold text-rose-700 dark:text-rose-300"
                            >
                              Manual Sell
                            </button>
                          ))}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="block text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                            Custom Stop-Loss ($)
                          </span>
                          <input
                            type="number"
                            step="any"
                            value={manualSlInput}
                            onChange={(e) => setManualSlInput(e.target.value)}
                            className="h-8 w-28 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] font-mono-num text-xs text-slate-900 dark:text-white"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="block text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Custom Take-Profit ($)
                          </span>
                          <input
                            type="number"
                            step="any"
                            value={manualTpInput}
                            onChange={(e) => setManualTpInput(e.target.value)}
                            className="h-8 w-28 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] font-mono-num text-xs text-slate-900 dark:text-white"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleProtectWithOco({
                              keyId,
                              symbol: h.symbol,
                              quantity: h.freeQty,
                              entryPrice: h.livePrice,
                              stopLossPrice: Number(manualSlInput) || suggestedSl,
                              takeProfitPrice: Number(manualTpInput) || suggestedTp,
                            })
                          }
                          className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                        >
                          Place Custom OCO on Binance
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <ShowMoreAssetsButton
              totalCount={spotHoldings.length}
              visibleCount={slicePreviewItems(spotHoldings, showAllHoldings, 4).visibleCount}
              defaultLimit={4}
              expanded={showAllHoldings}
              onToggle={() => setShowAllHoldings((v) => !v)}
              nounPlural="holdings"
              accent="emerald"
              testId="live-monitor-holdings-show-more-btn"
            />
          </div>
        )}

        {/* Recent Server Auto-Engine Event Feed */}
        {autoEvents.length > 0 && (
          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Recent Auto-Engine &amp; OCO Actions ({autoEvents.length})
            </p>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {autoEvents.slice(0, 5).map((ev) => (
                <div
                  key={ev.id}
                  className="text-[11px] flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200/70 dark:border-slate-800"
                >
                  <span className="text-slate-800 dark:text-slate-200">
                    <strong className="font-bold">{ev.title}:</strong> {ev.detail}
                  </span>
                  <span className="font-mono-num text-[10px] text-slate-500 shrink-0">
                    {formatTradeDateTime(ev.timestampIso)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. BALANCE & SAFETY VAULT SUFFICIENCY AUDIT */}
      <div
        data-testid="live-balance-readiness-panel"
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Wallet className="w-3.5 h-3.5 text-[#0D6E4F] dark:text-emerald-400" />
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {liveStatus?.configured && !liveStatus?.connected && !balance.isLiveBalance
                  ? 'Live Binance Spot Wallet (Re-Sync Needed)'
                  : balance.sourceLabel}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span
                data-testid="balance-sufficiency-verdict"
                className={`font-bold ${
                  liveStatus?.configured && !liveStatus?.connected && !balance.isLiveBalance
                    ? 'text-amber-700 dark:text-amber-400'
                    : balance.sufficient
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {liveStatus?.configured && !liveStatus?.connected && !balance.isLiveBalance
                  ? 'TRUSTED IP SYNC REQUIRED'
                  : balance.verdictLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {liveStatus?.configured && !liveStatus?.connected && !balance.isLiveBalance
                ? 'Live Binance API keys are saved on the server, but Binance rejected the current cloud server IP (-2015). Copy the Server IP below into Binance API Management and tap Re-Connect to restore your live USDT balance and open trades.'
                : balance.guidance}
            </p>
          </div>

          {/* Planned Order Size Selector */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <label
              htmlFor="monitor-trade-size"
              className="text-[11px] font-semibold text-slate-500 dark:text-slate-400"
            >
              Trade Size ($):
            </label>
            <input
              id="monitor-trade-size"
              data-testid="monitor-order-size-input"
              type="number"
              min={10}
              max={25000}
              step={5}
              value={plannedOrderUsdt}
              onChange={(e) => setPlannedOrderUsdt(Math.max(0, Number(e.target.value) || 0))}
              className="w-20 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-xs font-mono-num font-bold text-slate-900 dark:text-white"
            />
            {QUICK_TRADE_SIZES.map((amt) => (
              <button
                key={amt}
                type="button"
                data-testid={`monitor-size-preset-${amt}`}
                onClick={() => setPlannedOrderUsdt(amt)}
                className={`h-8 px-2 rounded-lg text-[11px] font-mono-num font-bold border transition-colors ${
                  plannedOrderUsdt === amt
                    ? 'border-[#0D6E4F] bg-[#0D6E4F] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] text-slate-700 dark:text-slate-300 hover:border-[#0D6E4F]'
                }`}
              >
                ${amt}
              </button>
            ))}
          </div>
        </div>

        {/* Binance Sync Paused / IP Rotation Banner inside Live Wallet Card */}
        {liveStatus?.configured && !liveStatus?.connected && (
          <div
            data-testid="live-sync-ip-warning"
            className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  {isDisplayingCachedSnapshot
                    ? 'Binance Sync Paused · Showing Last Verified Snapshot (Live Prices Active)'
                    : 'Binance Account Sync Paused · Update Trusted IP to Restore Live Holdings'}
                </span>
              </div>
              <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                {liveStatus.message}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {liveStatus.outboundIp && (
                <button
                  type="button"
                  data-testid="balance-copy-outbound-ip-btn"
                  onClick={() => void handleCopyServerIp(liveStatus.outboundIp!)}
                  className="h-8 px-2.5 rounded-lg border border-amber-500/50 bg-white dark:bg-[#091020] text-[11px] font-mono-num font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5 hover:border-amber-400"
                >
                  {copiedIp ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied {liveStatus.outboundIp}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Copy IP: {liveStatus.outboundIp}</span>
                    </>
                  )}
                </button>
              )}
              {recentTrustedIps.length > 1 && (
                <button
                  type="button"
                  data-testid="balance-copy-all-ips-btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        formatBinanceTrustedIpList(recentTrustedIps)
                      );
                      setCopiedAllIps(true);
                      window.setTimeout(() => setCopiedAllIps(false), 2000);
                    } catch {
                      // Ignore clipboard errors
                    }
                  }}
                  className="h-8 px-2.5 rounded-lg border border-amber-500/40 bg-white dark:bg-[#091020] text-[11px] font-mono-num font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5 hover:border-amber-400"
                >
                  {copiedAllIps ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied {recentTrustedIps.length} IPs</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy All {recentTrustedIps.length} IPs</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleConnectBinanceNow()}
                className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span>Re-Connect</span>
              </button>
            </div>
          </div>
        )}

        {/* Exact Balance Breakdown Row + Live Open Trades P&L */}
        {(() => {
          const openSummary =
            !isDisplayingCachedSnapshot && openPositionsSummary && effectiveSpotHoldings === spotHoldings
              ? openPositionsSummary
              : summarizeOpenPositionsPnl(effectiveSpotHoldings);
          const pendingBuyOrders = effectiveExchangeOpenOrders.filter((o) => o.side === 'BUY');
          const pendingBuyLockedUsdt = pendingBuyOrders.reduce(
            (sum, o) => sum + o.price * Math.max(0, o.origQty - o.executedQty),
            0
          );
          const hasPnl =
            openSummary.totalUnrealizedPnlUsdt !== null &&
            openSummary.totalUnrealizedPnlPct !== null;
          const totalPnlPositive = (openSummary.totalUnrealizedPnlUsdt ?? 0) >= 0;

          return (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Current Free Balance
                  </p>
                  <p
                    data-testid="monitor-current-free-usdt"
                    className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white mt-0.5"
                  >
                    {fmtUsdt(balance.currentFreeUsdt)}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    Total Equity {fmtUsdt(balance.totalEquityUsdt)}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Minimum Required
                  </p>
                  <p
                    data-testid="monitor-min-required-usdt"
                    className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white mt-0.5"
                  >
                    {fmtUsdt(balance.minRequiredFreeUsdt)}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    {balance.reserveVaultPct}% Vault + {fmtUsdt(balance.plannedOrderUsdt)} trade
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Planned Trade Amount
                  </p>
                  <p className="font-mono-num text-base font-extrabold text-amber-700 dark:text-amber-300 mt-0.5">
                    {fmtUsdt(balance.plannedOrderUsdt)} USDT
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    Can take up to {balance.maxAffordableTrades} trade{balance.maxAffordableTrades === 1 ? '' : 's'}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Safety Vault / Deployable
                  </p>
                  <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {fmtUsdt(balance.deployableUsdt)}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    Locked floor {fmtUsdt(balance.vaultFloorUsdt)} ({balance.reserveVaultPct}%)
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {!balance.isLiveBalance
                      ? 'Sync Status'
                      : balance.sufficient
                        ? 'Remaining After Trade'
                        : 'Shortfall to Add'}
                  </p>
                  <p
                    data-testid="monitor-balance-delta"
                    className={`font-mono-num text-base font-extrabold mt-0.5 ${
                      !balance.isLiveBalance
                        ? 'text-amber-700 dark:text-amber-400'
                        : balance.sufficient
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {!balance.isLiveBalance
                      ? 'Sync Needed'
                      : balance.sufficient
                        ? fmtUsdt(balance.remainingFreeAfterTradeUsdt)
                        : `+${fmtUsdt(balance.shortfallUsdt)} needed`}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    {!balance.isLiveBalance
                      ? 'Real Binance wallet only'
                      : balance.sufficient
                        ? `+${fmtUsdt(balance.surplusUsdt)} deployable buffer`
                        : 'Deposit USDT to Binance Spot'}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isDisplayingCachedSnapshot ? 'Cached Snapshot P&L' : 'Open Trades Live P&L'}
                  </p>
                  <p
                    data-testid="balance-card-total-pnl"
                    className={`font-mono-num text-base font-extrabold mt-0.5 ${
                      isDisplayingCachedSnapshot
                        ? 'text-amber-700 dark:text-amber-300'
                        : !hasPnl
                          ? 'text-slate-900 dark:text-white'
                          : totalPnlPositive
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {hasPnl
                      ? `${totalPnlPositive ? '+' : ''}${fmtUsdt(openSummary.totalUnrealizedPnlUsdt ?? 0)}`
                      : openSummary.openCount > 0
                        ? fmtUsdt(openSummary.totalCurrentValueUsdt)
                        : '$0.00'}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    {isDisplayingCachedSnapshot
                      ? `Unverified · Binance disconnected`
                      : hasPnl
                        ? `${totalPnlPositive ? '+' : ''}${(openSummary.totalUnrealizedPnlPct ?? 0).toFixed(2)}% · ${openSummary.openCount} open`
                        : openSummary.openCount > 0
                          ? `${openSummary.openCount} open · ${fmtUsdt(openSummary.totalCurrentValueUsdt)}`
                          : pendingBuyOrders.length > 0
                            ? `${pendingBuyOrders.length} pending BUY`
                            : 'No open Spot trades'}
                  </p>
                </div>
              </div>

              {/* Live Open Spot Positions · Real Profit/Loss, Avg Entry, SL/TP & Pending Orders */}
              <div
                data-testid="balance-card-open-trades-pnl"
                className="pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {isDisplayingCachedSnapshot
                        ? 'Last Synced Spot Snapshot (Unverified · Disconnected)'
                        : 'Open Live Spot Trades & Real-Time Profit / Loss'}
                    </p>
                    {isDisplayingCachedSnapshot && (
                      <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        Cached Snapshot{runtimeStatus.snapshotAgeLabel ? ` · ${runtimeStatus.snapshotAgeLabel}` : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isDisplayingCachedSnapshot && (
                      <button
                        type="button"
                        data-testid="clear-cached-snapshot-btn"
                        disabled={clearingSnapshot}
                        onClick={() => void handleClearCachedSnapshot()}
                        className="h-7 px-2.5 rounded-lg border border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear Cached Snapshot</span>
                      </button>
                    )}
                    <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                      {openSummary.openCount > 0 ? (
                        <>
                          {openSummary.openCount} {isDisplayingCachedSnapshot ? 'cached' : 'active'} ·{' '}
                          {openSummary.protectedCount} OCO protected
                          {openSummary.totalRiskAtSlUsdt !== null &&
                            ` · SL Risk ${fmtUsdt(openSummary.totalRiskAtSlUsdt)}`}
                          {openSummary.totalRewardAtTpUsdt !== null &&
                            ` · TP Target +${fmtUsdt(Math.abs(openSummary.totalRewardAtTpUsdt))}`}
                        </>
                      ) : liveStatus?.configured && !liveStatus?.connected ? (
                        'Waiting for Binance Trusted IP sync'
                      ) : (
                        'Auto-synced from Binance Spot wallet'
                      )}
                    </p>
                  </div>
                </div>

                {isDisplayingCachedSnapshot && (
                  <div
                    data-testid="stale-snapshot-warning-strip"
                    className="px-3 py-2 rounded-lg border border-amber-500/35 bg-amber-500/10 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed"
                  >
                    <strong>Unverified Cached Snapshot:</strong> Binance API is currently disconnected
                    {cachedSnapshot?.capturedAtIso
                      ? ` (last synced ${formatTradeDateTime(cachedSnapshot.capturedAtIso)})`
                      : ''}
                    . This trade may already be closed on Binance — stale cache auto-clears after 5 minutes while disconnected, or click <strong>Clear Cached Snapshot</strong> now.
                  </div>
                )}

                {effectiveSpotHoldings.length === 0 ? (
                  liveStatus?.configured && !liveStatus?.connected ? (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        Your live Binance holdings (e.g. BNB/USDT, Stop-Loss, Take-Profit &amp; real-time P&amp;L) will load here right after IP verification.
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {liveStatus.outboundIp
                          ? `Server IP rotated to ${liveStatus.outboundIp}. Add it under Binance API Management → Edit restrictions → Restrict access to trusted IPs only, then tap Re-Connect above.`
                          : 'Tap Setup & Keys or Auto-Connect Binance above to sync your live Spot positions.'}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No open Spot coin trades right now — live P&amp;L, entry price, Stop-Loss, and Take-Profit progress will show here automatically once a trade is open.
                    </p>
                  )
                ) : (
                  <>
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {slicePreviewItems(effectiveSpotHoldings, showAllBalanceHoldings, 4).visibleItems.map((h) => {
                      const pnlKnown = h.unrealizedPnlUsdt !== null && h.unrealizedPnlPct !== null;
                      const isProfit = (h.unrealizedPnlUsdt ?? 0) >= 0;

                      return (
                        <div
                          key={`balance-pnl-${h.symbol}`}
                          data-testid={`balance-open-trade-${h.symbol}`}
                          className="py-3 first:pt-1 last:pb-0 space-y-2.5"
                        >
                          {/* Row 1: Pair + Qty + Protection Status + Big Live P&L */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                <span className="font-extrabold text-slate-900 dark:text-white">
                                  {h.pair}
                                </span>
                                <span className="text-slate-400" aria-hidden="true">·</span>
                                <span className="font-mono-num text-slate-600 dark:text-slate-300">
                                  {h.totalQty} {h.symbol}
                                </span>
                                <span className="text-slate-400" aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold ${
                                    h.hasOpenSellOrder
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {h.hasOpenSellOrder ? 'OCO Protected' : 'No SL/TP Yet'}
                                </span>
                              </div>
                              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                                Live {fmtPrice(h.livePrice)}
                                {h.entryTimeIso ? ` · Opened ${formatTradeDateTime(h.entryTimeIso)}` : ''}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              {pnlKnown ? (
                                <>
                                  <p
                                    className={`font-mono-num text-sm font-extrabold ${
                                      isProfit
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-rose-700 dark:text-rose-400'
                                    }`}
                                  >
                                    {isProfit ? '+' : ''}
                                    {fmtUsdt(h.unrealizedPnlUsdt ?? 0)}
                                  </p>
                                  <p
                                    className={`font-mono-num text-[11px] font-semibold ${
                                      isProfit
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-rose-700 dark:text-rose-400'
                                    }`}
                                  >
                                    {isProfit ? '+' : ''}
                                    {(h.unrealizedPnlPct ?? 0).toFixed(2)}% · {isProfit ? 'PROFIT' : 'LOSS'}
                                  </p>
                                </>
                              ) : (
                                <>
                                  <p className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white">
                                    {fmtUsdt(h.estimatedValueUsdt)}
                                  </p>
                                  <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                                    Current Value
                                  </p>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Row 2: Compact 4-Metric Telemetry Strip (Entry · Value · SL · TP) */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                            <div>
                              <p className="text-slate-500 dark:text-slate-400">Avg Entry</p>
                              <p className="font-mono-num font-bold text-slate-900 dark:text-white">
                                {h.avgEntryPrice !== null ? fmtPrice(h.avgEntryPrice) : 'Syncing'}
                              </p>
                              <p className="font-mono-num text-slate-500 dark:text-slate-400">
                                {h.costBasisUsdt !== null ? `Cost ${fmtUsdt(h.costBasisUsdt)}` : 'From Binance fills'}
                              </p>
                            </div>

                            <div>
                              <p className="text-slate-500 dark:text-slate-400">Current Value</p>
                              <p className="font-mono-num font-bold text-slate-900 dark:text-white">
                                {fmtUsdt(h.estimatedValueUsdt)}
                              </p>
                              <p className="font-mono-num text-slate-500 dark:text-slate-400">
                                Locked {h.lockedQty} · Free {h.freeQty}
                              </p>
                            </div>

                            <div>
                              <p className="text-slate-500 dark:text-slate-400">Live Stop-Loss</p>
                              <p
                                className={`font-mono-num font-bold ${
                                  h.stopLossPrice !== null
                                    ? 'text-rose-700 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {h.stopLossPrice !== null ? fmtPrice(h.stopLossPrice) : 'Not Set'}
                              </p>
                              <p className="font-mono-num text-slate-500 dark:text-slate-400">
                                {h.distanceToSlPct !== null
                                  ? `${h.distanceToSlPct.toFixed(1)}% away${
                                      h.riskAtSlUsdt !== null ? ` · ${fmtUsdt(h.riskAtSlUsdt)}` : ''
                                    }`
                                  : 'Tap Attach OCO above'}
                              </p>
                            </div>

                            <div>
                              <p className="text-slate-500 dark:text-slate-400">Live Take-Profit</p>
                              <p
                                className={`font-mono-num font-bold ${
                                  h.takeProfitPrice !== null
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {h.takeProfitPrice !== null ? fmtPrice(h.takeProfitPrice) : 'Not Set'}
                              </p>
                              <p className="font-mono-num text-slate-500 dark:text-slate-400">
                                {h.distanceToTpPct !== null
                                  ? `+${h.distanceToTpPct.toFixed(1)}% away${
                                      h.rewardAtTpUsdt !== null
                                        ? ` · +${fmtUsdt(Math.abs(h.rewardAtTpUsdt))}`
                                        : ''
                                    }`
                                  : 'Target pending OCO'}
                              </p>
                            </div>
                          </div>

                          {/* Row 3: Visual SL → Entry → Live → TP Range Progress Bar */}
                          {h.slToTpProgressPct !== null &&
                            h.stopLossPrice !== null &&
                            h.takeProfitPrice !== null && (
                              <div className="space-y-1">
                                <div className="relative h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      isProfit ? 'bg-emerald-500' : 'bg-rose-500'
                                    }`}
                                    style={{ width: `${Math.max(4, h.slToTpProgressPct)}%` }}
                                  />
                                  {h.entryMarkerPct !== null && (
                                    <div
                                      title={`Entry ${h.avgEntryPrice !== null ? fmtPrice(h.avgEntryPrice) : ''}`}
                                      className="absolute top-0 bottom-0 w-0.5 bg-slate-900 dark:bg-white"
                                      style={{ left: `${h.entryMarkerPct}%` }}
                                    />
                                  )}
                                </div>
                                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                                  <span>SL {fmtPrice(h.stopLossPrice)}</span>
                                  <span>
                                    Now {fmtPrice(h.livePrice)} ({h.slToTpProgressPct.toFixed(0)}% to TP)
                                  </span>
                                  <span>TP {fmtPrice(h.takeProfitPrice)}</span>
                                </div>
                              </div>
                            )}

                          {autoConfig.disableStopLossHoldMode && h.stopLossPrice !== null && (
                            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] text-amber-700 dark:text-amber-300">
                                Below-entry SL is still resting on Binance for {h.pair}.
                              </span>
                              <button
                                type="button"
                                data-testid={`convert-tp-only-${h.symbol}`}
                                disabled={convertingTpOnlySymbol === h.symbol}
                                onClick={() =>
                                  void handleConvertHoldingToTpOnly(
                                    h.symbol,
                                    h.avgEntryPrice,
                                    h.totalQty
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-60"
                              >
                                {convertingTpOnlySymbol === h.symbol
                                  ? 'Switching...'
                                  : `Remove SL → TP-Only (+${autoConfig.tpOnlyTargetPct}%)`}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    </div>
                    <ShowMoreAssetsButton
                      totalCount={effectiveSpotHoldings.length}
                      visibleCount={slicePreviewItems(effectiveSpotHoldings, showAllBalanceHoldings, 4).visibleCount}
                      defaultLimit={4}
                      expanded={showAllBalanceHoldings}
                      onToggle={() => setShowAllBalanceHoldings((v) => !v)}
                      nounPlural="positions"
                      accent="emerald"
                      testId="live-monitor-balance-holdings-show-more-btn"
                    />
                  </>
                )}

                {/* Pending Binance Limit BUY Orders (explains locked USDT in Total Equity) */}
                {pendingBuyOrders.length > 0 && (
                  <div
                    data-testid="balance-card-pending-orders"
                    className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Pending Binance Limit BUY Orders ({pendingBuyOrders.length})
                      </p>
                      <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                        {fmtUsdt(pendingBuyLockedUsdt)} USDT reserved on order book
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      {slicePreviewItems(pendingBuyOrders, showAllPendingOrders, 4).visibleItems.map((o) => {
                        const sym = o.symbol.replace(/USDT$/, '');
                        const curPrice = livePrices[sym] || 0;
                        const remainingQty = Math.max(0, o.origQty - o.executedQty);
                        const lockedVal = o.price * remainingQty;
                        const distPct =
                          curPrice > 0 && o.price > 0
                            ? ((o.price - curPrice) / curPrice) * 100
                            : null;
                        return (
                          <div
                            key={o.orderId}
                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num py-1.5 border-t border-slate-100 dark:border-slate-800/70 first:border-t-0"
                          >
                            <div className="text-slate-700 dark:text-slate-200">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {sym}/USDT
                              </span>
                              <span className="text-slate-400 mx-1.5">·</span>
                              <span className="text-sky-700 dark:text-sky-400 font-semibold">
                                BUY LIMIT
                              </span>
                              <span className="text-slate-400 mx-1.5">·</span>
                              <span>
                                {remainingQty} {sym} @ {fmtPrice(o.price)}
                              </span>
                            </div>
                            <div className="text-right text-slate-500 dark:text-slate-400">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {fmtUsdt(lockedVal)}
                              </span>
                              {distPct !== null && (
                                <span className="ml-1.5">
                                  (Live {fmtPrice(curPrice)} · {distPct >= 0 ? '+' : ''}
                                  {distPct.toFixed(1)}% to fill)
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <ShowMoreAssetsButton
                      totalCount={pendingBuyOrders.length}
                      visibleCount={slicePreviewItems(pendingBuyOrders, showAllPendingOrders, 4).visibleCount}
                      defaultLimit={4}
                      expanded={showAllPendingOrders}
                      onToggle={() => setShowAllPendingOrders((v) => !v)}
                      nounPlural="orders"
                      accent="slate"
                      testId="live-monitor-pending-orders-show-more-btn"
                    />
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>

      {/* 3. AI SPOT GEM SELECTOR + SELECTED GEM COMPLETE TRADE BLUEPRINT (SL · TP1 · TP2 · TP3 · TRAILING TP) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Ranked Spot Gem Selector */}
        <div className="xl:col-span-6 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Spot Gem Selector · 5-Pillar Institutional Rank</span>
              </div>
              <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                Highest-Conviction Binance Spot Gems Right Now
              </h4>
            </div>
            {rankedGems[0] && (
              <button
                type="button"
                data-testid="monitor-pick-top-gem-btn"
                onClick={() => setSelectedSymbol(rankedGems[0].plan.symbol)}
                className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-[11px] font-bold whitespace-nowrap"
              >
                Auto-Pick #1 Gem ({rankedGems[0].plan.symbol})
              </button>
            )}
          </div>

          <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
            <table
              data-testid="monitor-gem-table"
              className="w-full text-left border-collapse min-w-[480px]"
            >
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <SortableTh label="Rank / Pair" sortKey="rank" sort={gemSort} onSort={onSortGems} defaultDir="asc" className="py-2 pr-2" />
                  <SortableTh label="Gem Tier" sortKey="tier" sort={gemSort} onSort={onSortGems} className="py-2 px-2" />
                  <SortableTh label="Live Price" sortKey="price" sort={gemSort} onSort={onSortGems} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="Est. Profit" sortKey="profit" sort={gemSort} onSort={onSortGems} align="right" className="py-2 px-2 text-right" />
                  <th className="py-2 pl-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {slicePreviewItems(sortedRankedGems, showAllRankedGems, 5).visibleItems.map((gem) => {
                  const isSelected = selectedGem?.plan.symbol === gem.plan.symbol;
                  const liveP = livePrices[gem.plan.symbol] || gem.plan.currentPrice;
                  return (
                    <tr
                      key={gem.plan.symbol}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-emerald-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-2.5 pr-2">
                        <div className="font-bold text-slate-900 dark:text-white font-mono-num">
                          #{gem.rank} {gem.plan.pair}
                        </div>
                        <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                          RSI {gem.plan.diagnostics.rsi14.toFixed(0)} · EMA{' '}
                          {gem.plan.diagnostics.emaSpreadPct >= 0 ? '+' : ''}
                          {gem.plan.diagnostics.emaSpreadPct.toFixed(1)}% · 1:
                          {gem.plan.rewardToRiskRatio.toFixed(1)}
                        </p>
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`font-bold ${
                            gem.gemTier === 'Top Gem'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : gem.gemTier === 'Strong Setup'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {gem.gemTier}
                        </span>
                        <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                          Score {gem.gemScore}/100
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {fmtPrice(liveP)}
                        </div>
                        <span
                          className={`text-[11px] ${
                            gem.plan.change24h >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {gem.plan.change24h >= 0 ? '+' : ''}
                          {gem.plan.change24h.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num">
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          +${gem.blueprint.blendedNetProfitUsdt.toFixed(2)}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          +{gem.blueprint.blendedNetProfitPct}% net
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          data-testid={`monitor-select-gem-${gem.plan.symbol}`}
                          onClick={() => setSelectedSymbol(gem.plan.symbol)}
                          className={`h-7 px-2.5 rounded-md text-[11px] font-bold transition-colors ${
                            isSelected
                              ? 'bg-[#0D6E4F] text-white'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0D6E4F]'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Inspect'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ShowMoreAssetsButton
            totalCount={sortedRankedGems.length}
            visibleCount={slicePreviewItems(sortedRankedGems, showAllRankedGems, 5).visibleCount}
            defaultLimit={5}
            expanded={showAllRankedGems}
            onToggle={() => setShowAllRankedGems((v) => !v)}
            nounPlural="gems"
            accent="emerald"
            testId="monitor-gem-table-show-more-btn"
          />

          {selectedGem && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-900 dark:text-white">
                Why #{selectedGem.rank} {selectedGem.plan.pair}:
              </strong>{' '}
              {selectedGem.whyGem}
            </div>
          )}
        </div>

        {/* Right: Complete SL / Break-Even / TP1 / TP2 / TP3 / Trailing TP Profit Blueprint */}
        {selectedGem && (
          <div
            data-testid="monitor-selected-blueprint"
            className="xl:col-span-6 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Exact Profit, SL, TP &amp; Trailing TP Blueprint · {selectedGem.plan.strategyName}
                </p>
                <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {selectedGem.plan.pair} — ${selectedGem.blueprint.orderUsdt.toFixed(2)} Trade (~
                  {selectedGem.blueprint.estimatedQty} {selectedGem.plan.symbol})
                </h4>
              </div>
              <span className="font-mono-num text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                1:{selectedGem.blueprint.rewardToRiskRatio.toFixed(1)} R:R
              </span>
            </div>

            {/* Structured Price Ladder Table */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono-num">
              <div className="px-3 py-2 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#091020]">
                <span className="font-sans font-semibold text-slate-700 dark:text-slate-200">
                  Entry Price (1x Spot BUY)
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {fmtPrice(selectedGem.blueprint.entryPrice)} · Qty {selectedGem.blueprint.estimatedQty}
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2 bg-rose-500/5">
                <span className="font-sans font-semibold text-rose-700 dark:text-rose-300">
                  Hard Stop-Loss (SL)
                </span>
                <span className="font-bold text-rose-700 dark:text-rose-400">
                  {fmtPrice(selectedGem.blueprint.stopLossPrice)} (-{selectedGem.blueprint.stopLossPct}% · Max Risk -$
                  {selectedGem.blueprint.maxLossUsdt.toFixed(2)})
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-sans font-semibold text-slate-700 dark:text-slate-200">
                  Fee-Cleared Break-Even Lock (+0.30%)
                </span>
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  Triggers at {fmtPrice(selectedGem.blueprint.breakevenTriggerPrice)} → Locks{' '}
                  {fmtPrice(selectedGem.blueprint.breakevenLockPrice)}
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                  TP1 · Book {selectedGem.blueprint.tp1AllocationPct}% Profit
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {fmtPrice(selectedGem.blueprint.tp1Price)} (+{selectedGem.blueprint.tp1GainPct}% · +$
                  {selectedGem.blueprint.tp1ProfitUsdt.toFixed(2)})
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                  TP2 · Book {selectedGem.blueprint.tp2AllocationPct}% Profit
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {fmtPrice(selectedGem.blueprint.tp2Price)} (+{selectedGem.blueprint.tp2GainPct}% · +$
                  {selectedGem.blueprint.tp2ProfitUsdt.toFixed(2)})
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                  TP3 · {selectedGem.blueprint.tp3AllocationPct}% Runner Target
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {fmtPrice(selectedGem.blueprint.tp3Price)} (+{selectedGem.blueprint.tp3GainPct}% · +$
                  {selectedGem.blueprint.tp3ProfitUsdt.toFixed(2)})
                </span>
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2 bg-emerald-500/5">
                <span className="font-sans font-semibold text-slate-800 dark:text-slate-100">
                  Trailing Take-Profit (Trailing TP)
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 text-right">
                  Arms at TP1 ({selectedGem.blueprint.trailingCallbackPct}% trail →{' '}
                  {selectedGem.blueprint.trailingTightCallbackPct}% after TP2)
                </span>
              </div>

              <div className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-[#091020]">
                <span className="font-sans font-bold text-slate-900 dark:text-white">
                  Projected Net Profit (after ~${selectedGem.blueprint.estimatedRoundTripFeeUsdt.toFixed(2)} fee)
                </span>
                <span
                  data-testid="monitor-blueprint-net-profit"
                  className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400"
                >
                  +${selectedGem.blueprint.blendedNetProfitUsdt.toFixed(2)} (+
                  {selectedGem.blueprint.blendedNetProfitPct}%)
                </span>
              </div>
            </div>

            {/* Direct Execution Actions (Popup confirmation opens on Execute Live Spot click) */}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submittingOrder || !selectedGem.spotBuyEligible || !liveStatus?.connected}
                data-testid="monitor-quick-test-order-btn"
                onClick={() => void handleExecuteGemOrder('binance_test_order')}
                className="h-9 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {submittingOrder ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>
                  {liveStatus?.connected
                    ? `Run $0 Binance Test Order (${selectedGem.plan.symbol})`
                    : `Connect Binance for $0 Test Order (${selectedGem.plan.symbol})`}
                </span>
              </button>

              {liveSpotArmed && (
                <button
                  type="button"
                  disabled={submittingOrder || !selectedGem.spotBuyEligible || !balance.sufficient}
                  data-testid="monitor-execute-live-btn"
                  onClick={() => void handleExecuteGemOrder('binance_live_spot')}
                  className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span>Execute Live Spot (${selectedGem.blueprint.orderUsdt})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onOpenExternalInApp
                    ? onOpenExternalInApp(
                        selectedGem.plan.binanceTradeUrl,
                        `${selectedGem.plan.pair} on Binance Spot`
                      )
                    : window.location.assign(selectedGem.plan.binanceTradeUrl)
                }
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0D6E4F] inline-flex items-center gap-1"
              >
                <span>Chart on Binance</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {orderNotice && (
              <div
                data-testid="monitor-order-notice"
                className={`p-3 rounded-lg border text-xs leading-relaxed ${
                  orderNotice.ok
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                }`}
              >
                {orderNotice.message}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. REAL-TIME BOT THOUGHT STREAM ("WHAT THE BOT IS THINKING & DOING NEXT") */}
      <div
        data-testid="monitor-bot-thought-stream"
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              Live Bot Decision Engine · Real-Time Transparency
            </p>
            <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              What the Bot Is Doing &amp; Planning Next
            </h4>
          </div>
          <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            Updated {formatTradeDateTime(syncedAtIso)}
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {thoughts.map((th) => (
            <div
              key={th.id}
              className="py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono-num text-[11px] font-bold ${
                      th.severity === 'positive'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : th.severity === 'blocked'
                          ? 'text-rose-700 dark:text-rose-400'
                          : th.severity === 'warning'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {th.stage}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-bold text-slate-900 dark:text-white">{th.title}</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {th.detail}
                </p>
              </div>
              <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                {formatTradeDateTime(th.timestampIso)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 5. FULL LIVE & HISTORICAL TRADES LEDGER (DATE/TIME · STATUS · LIVE P&L · SL/TP/TRAILING) */}
      <div
        data-testid="monitor-trades-ledger"
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs">
              <Clock className="w-3.5 h-3.5 text-[#0D6E4F] dark:text-emerald-400" />
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Every Trade Timestamp, Status &amp; Live P&amp;L
              </span>
              {aggregateOpenPnl.count > 0 && (
                <>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span
                    className={`font-mono-num font-bold ${
                      aggregateOpenPnl.totalPnl >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    Tracked P&amp;L: {aggregateOpenPnl.totalPnl >= 0 ? '+' : '-'}$
                    {Math.abs(aggregateOpenPnl.totalPnl).toFixed(2)} (
                    {aggregateOpenPnl.pct >= 0 ? '+' : ''}
                    {aggregateOpenPnl.pct.toFixed(2)}%)
                  </span>
                </>
              )}
            </div>
            <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Live Spot &amp; Test Order Ledger ({filteredTrades.length})
            </h4>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: `All (${enrichedTrades.length})` },
                { id: 'live', label: 'Live Spot' },
                { id: 'test', label: 'Test Orders' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTradeFilter(f.id)}
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  tradeFilter === f.id
                    ? 'bg-white dark:bg-[#17233C] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTrades.length === 0 ? (
          <div className="p-6 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No live Spot or Binance test trades recorded yet.
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
              Every Live 1x Spot order or $0 Binance Test Order executed on your connected Binance Spot account appears here automatically with execution date &amp; time, SL, TP1/TP2/TP3, Trailing TP stop, and real-time profit/loss.
            </p>
          </div>
        ) : (
          <>
          <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
            <table
              data-testid="monitor-trades-table"
              className="w-full text-left border-collapse min-w-[760px]"
            >
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <SortableTh label="Trade Date & Time" sortKey="date" sort={tradesSort} onSort={onSortTrades} className="py-2 pr-2" />
                  <SortableTh label="Pair & Mode" sortKey="pair" sort={tradesSort} onSort={onSortTrades} defaultDir="asc" className="py-2 px-2" />
                  <SortableTh label="Size / Qty" sortKey="size" sort={tradesSort} onSort={onSortTrades} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="Entry → Live" sortKey="entry" sort={tradesSort} onSort={onSortTrades} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="Current P&L" sortKey="pnl" sort={tradesSort} onSort={onSortTrades} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="SL / TP / Trailing TP" sortKey="sltp" sort={tradesSort} onSort={onSortTrades} className="py-2 px-2" />
                  <SortableTh label="Current Status" sortKey="status" sort={tradesSort} onSort={onSortTrades} defaultDir="asc" className="py-2 pl-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {slicePreviewItems(sortedFilteredTrades, showAllLiveTrades, 5).visibleItems.map(({ trade, pnl }) => (
                  <tr
                    key={trade.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 pr-2 font-mono-num whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {formatTradeDateTime(trade.executedAtIso)}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {trade.orderId ? `Order #${trade.orderId}` : trade.endpointHost}
                      </span>
                    </td>

                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {trade.pair}{' '}
                        <span className="font-mono-num text-[11px] text-emerald-700 dark:text-emerald-400">
                          {trade.side}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {trade.executionMode === 'binance_live_spot'
                          ? 'Live 1x Spot'
                          : 'Binance Test ($0)'}{' '}
                        · Gem {trade.gemScore}/100
                      </span>
                    </td>

                    <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white">
                        ${trade.orderUsdt.toFixed(2)}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {trade.executedQty} {trade.symbol}
                      </span>
                    </td>

                    <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                      <div className="text-slate-600 dark:text-slate-300">
                        {fmtPrice(trade.entryPrice)}
                      </div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        → {fmtPrice(pnl.livePrice)}
                      </div>
                    </td>

                    <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                      <div
                        className={`font-bold inline-flex items-center gap-1 ${
                          pnl.pnlUsdt >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {pnl.pnlUsdt >= 0 ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : (
                          <TrendingDown className="w-3 h-3" />
                        )}
                        <span>
                          {pnl.pnlUsdt >= 0 ? '+' : '-'}${Math.abs(pnl.pnlUsdt).toFixed(2)}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] ${
                          pnl.pnlPct >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {pnl.pnlPct >= 0 ? '+' : ''}
                        {pnl.pnlPct.toFixed(2)}%
                      </div>
                    </td>

                    <td className="py-2.5 px-2 font-mono-num text-[11px] whitespace-nowrap">
                      <div className="text-rose-600 dark:text-rose-400">
                        SL {fmtPrice(pnl.activeStopPrice)}{' '}
                        {pnl.breakevenActive ? '(BE Locked)' : ''}
                      </div>
                      <div className="text-emerald-700 dark:text-emerald-400">
                        TP1 {fmtPrice(trade.tp1Price)} · TP2 {fmtPrice(trade.tp2Price)}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        Trail {trade.trailingCallbackPct}%
                        {pnl.activeTrailingStopPrice !== null
                          ? ` · Active @ ${fmtPrice(pnl.activeTrailingStopPrice)}`
                          : ' (arms at TP1)'}
                      </div>
                    </td>

                    <td className="py-2.5 pl-2 text-[11px] max-w-[230px] space-y-1.5">
                      <div className="font-semibold text-slate-900 dark:text-white leading-snug">
                        {pnl.statusText}
                      </div>
                      {trade.executionMode === 'binance_live_spot' && (
                        <div className="font-mono-num text-[10px]">
                          {trade.ocoOrderListId && trade.ocoStatus === 'PROTECTED' ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                              Binance OCO #{trade.ocoOrderListId} LIVE (SL{' '}
                              {fmtPrice(trade.activeOcoStopPrice || trade.stopLossPrice)} / TP{' '}
                              {fmtPrice(trade.activeOcoTpPrice || trade.tp2Price)})
                            </span>
                          ) : trade.status === 'OPEN' ||
                            trade.status === 'TP1_TRAILING' ||
                            trade.status === 'TP2_TRAILING' ? (
                            <span className="text-amber-700 dark:text-amber-300 font-bold">
                              OCO pending — tap Attach OCO
                            </span>
                          ) : null}
                        </div>
                      )}
                      <p className="text-slate-500 dark:text-slate-400 leading-snug">
                        To TP1: {pnl.distanceToTp1Pct >= 0 ? '+' : ''}
                        {pnl.distanceToTp1Pct.toFixed(1)}% · SL cushion {pnl.distanceToSlPct.toFixed(1)}%
                      </p>
                      {trade.executionMode === 'binance_live_spot' &&
                        (trade.status === 'OPEN' ||
                          trade.status === 'TP1_TRAILING' ||
                          trade.status === 'TP2_TRAILING') && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              disabled={busyPositionKey === trade.id}
                              onClick={() =>
                                void handleProtectWithOco({
                                  keyId: trade.id,
                                  tradeId: trade.id,
                                  symbol: trade.symbol,
                                  quantity: trade.remainingQty || trade.executedQty,
                                  entryPrice: trade.entryPrice,
                                  stopLossPrice: pnl.activeStopPrice,
                                  takeProfitPrice: trade.tp2Price,
                                })
                              }
                              className="h-6 px-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold disabled:opacity-50"
                            >
                              {trade.ocoOrderListId ? 'Refresh OCO' : 'Attach OCO'}
                            </button>
                            {confirmSellKey === trade.id ? (
                              <button
                                type="button"
                                disabled={busyPositionKey === trade.id}
                                onClick={() =>
                                  void handleManualSellPosition({
                                    keyId: trade.id,
                                    tradeId: trade.id,
                                    symbol: trade.symbol,
                                    quantity: trade.remainingQty || trade.executedQty,
                                  })
                                }
                                className="h-6 px-2 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold"
                              >
                                Confirm Sell
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyPositionKey === trade.id}
                                onClick={() => setConfirmSellKey(trade.id)}
                                className="h-6 px-2 rounded border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[10px] font-bold"
                              >
                                Manual Sell
                              </button>
                            )}
                          </div>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ShowMoreAssetsButton
            totalCount={sortedFilteredTrades.length}
            visibleCount={slicePreviewItems(sortedFilteredTrades, showAllLiveTrades, 5).visibleCount}
            defaultLimit={5}
            expanded={showAllLiveTrades}
            onToggle={() => setShowAllLiveTrades((v) => !v)}
            nounPlural="trades"
            accent="emerald"
            testId="monitor-trades-show-more-btn"
          />
          </>
        )}

        {/* Real Exchange Open Orders (populated automatically when connected to Binance with active OCO/Limit orders) */}
        {exchangeOpenOrders.length > 0 && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Active Binance Exchange Open Orders ({exchangeOpenOrders.length})</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono-num">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                    <SortableTh label="Placed At" sortKey="time" sort={openOrdersSort} onSort={onSortOpenOrders} className="py-1.5 pr-2" />
                    <SortableTh label="Pair / Side / Type" sortKey="pair" sort={openOrdersSort} onSort={onSortOpenOrders} defaultDir="asc" className="py-1.5 px-2" />
                    <SortableTh label="Limit / Stop" sortKey="price" sort={openOrdersSort} onSort={onSortOpenOrders} align="right" className="py-1.5 px-2 text-right" />
                    <SortableTh label="Filled / Qty" sortKey="qty" sort={openOrdersSort} onSort={onSortOpenOrders} align="right" className="py-1.5 pl-2 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {slicePreviewItems(sortedExchangeOpenOrders, showAllOpenOrders, 5).visibleItems.map((o) => (
                    <tr key={o.orderId}>
                      <td className="py-1.5 pr-2 text-slate-600 dark:text-slate-300">
                        {formatTradeDateTime(o.timeIso)}
                      </td>
                      <td className="py-1.5 px-2 font-bold text-slate-900 dark:text-white">
                        {o.symbol} · {o.side} · {o.type} ({o.status})
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        {fmtPrice(o.price)} {o.stopPrice > 0 ? `/ Stop ${fmtPrice(o.stopPrice)}` : ''}
                      </td>
                      <td className="py-1.5 pl-2 text-right">
                        {o.executedQty} / {o.origQty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ShowMoreAssetsButton
              totalCount={sortedExchangeOpenOrders.length}
              visibleCount={slicePreviewItems(sortedExchangeOpenOrders, showAllOpenOrders, 5).visibleCount}
              defaultLimit={5}
              expanded={showAllOpenOrders}
              onToggle={() => setShowAllOpenOrders((v) => !v)}
              nounPlural="orders"
              accent="amber"
              testId="monitor-open-orders-show-more-btn"
            />
          </div>
        )}
      </div>

      {/* 7B. SELF-LEARNING AI TRADER BRAIN (MISTAKE MEMORY & ZERO-LOSS PRESET) */}
      <BotLearningBrainPanel
        deskLabel="Real Spot Bot"
        brain={effectiveSpotLearningBrain}
        adaptiveLearningEnabled={autoConfig.adaptiveLearningEnabled}
        onToggleAdaptiveLearning={(next) =>
          void handleUpdateAutoConfig({ adaptiveLearningEnabled: next })
        }
        disableStopLossHoldMode={autoConfig.disableStopLossHoldMode}
        onApplyZeroLossPreset={handleApplyZeroLossSpotPreset}
        savingPreset={savingAutoConfig}
      />

      {/* 8. REAL SPOT BOT FULL P&L DETAILS, 10-TIMEFRAME ANALYSIS & EXPORT (CSV / PDF / JSON) */}
      <BotPnlAnalyticsPanel
        botType="spot"
        botName="Real Spot Bot"
        localRecords={spotPnlLocalRecords}
      />

      <SpotStartSlConfirmModal
        open={showStartSlConfirmModal}
        botLabel="Real Binance Spot Bot"
        currentDisableSl={autoConfig.disableStopLossHoldMode}
        tpOnlyTargetPct={autoConfig.tpOnlyTargetPct}
        dcaDipStepPct={autoConfig.dcaDipStepPct}
        dcaMaxReentries={autoConfig.dcaMaxReentries}
        blueChipOnlyNoSl={autoConfig.blueChipOnlyNoSl}
        submitting={savingAutoConfig}
        onConfirmLongTermNoSl={() => void executeStartRealSpotBot(true)}
        onConfirmShortTermWithSl={() => void executeStartRealSpotBot(false)}
        onCancel={() => setShowStartSlConfirmModal(false)}
      />

      {/* Live Spot BUY Order Confirmation Popup Modal */}
      {showLiveOrderConfirmModal && selectedGem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="live-spot-order-confirm-title"
          data-testid="live-spot-order-confirm-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          onClick={() => {
            if (!submittingOrder) setShowLiveOrderConfirmModal(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-white dark:bg-[#0D1526] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 bg-amber-500/10 border-b border-amber-500/25 flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="live-spot-order-confirm-title"
                  className="font-display text-base font-bold text-slate-900 dark:text-white"
                >
                  Confirm Real Binance Spot BUY
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Accidental-click guard — verify order details before deploying real USDT.
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3.5 space-y-2 text-xs font-mono-num">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Pair &amp; Exchange</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {selectedGem.plan.pair} · {liveStatus?.endpointHost || 'api.binance.com'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Order Amount (1x Spot)</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    ${selectedGem.blueprint.orderUsdt.toFixed(2)} USDT
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Est. Entry → TP1</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    ${selectedGem.blueprint.entryPrice.toLocaleString()} → $
                    {selectedGem.blueprint.tp1Price.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Protection Mode</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {autoConfig.disableStopLossHoldMode
                      ? 'Zero-Loss Hold (TP-Only)'
                      : `SL $${selectedGem.blueprint.stopLossPrice.toLocaleString()}`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Projected Net Profit</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    +${selectedGem.blueprint.blendedNetProfitUsdt.toFixed(2)} (+
                    {selectedGem.blueprint.blendedNetProfitPct}%)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="live-order-modal-cancel-btn"
                  disabled={submittingOrder}
                  onClick={() => setShowLiveOrderConfirmModal(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="live-order-modal-confirm-btn"
                  disabled={submittingOrder}
                  onClick={() => void handleExecuteGemOrder('binance_live_spot', true)}
                  className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {submittingOrder ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span>Confirm &amp; Buy Live (${selectedGem.blueprint.orderUsdt})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
