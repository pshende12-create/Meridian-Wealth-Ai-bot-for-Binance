import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Flame,
  FlaskConical,
  Globe,
  Loader2,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  SlidersHorizontal,
  Square,
  Zap,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import {
  BINANCE_STRATEGY_CATALOG,
  closeBinanceBotPositionManual,
  computeBinanceBotMetrics,
  createInitialBinanceBotState,
  DEFAULT_BINANCE_BOT_CONFIG,
  emergencyExitAllToUsdt,
  openBinanceBotPosition,
  resolvePaperSpotEffectiveMaxPositions,
  runBinanceBotCycle,
  scanBinanceUniverse,
  simulateBinanceScenarioShock,
  sortSpotPlansFixedOrder,
  SPOT_BOT_WARMUP_CYCLES,
  startBinanceSpotAutopilot,
  type BinanceBotConfig,
  type BinanceBotScenarioId,
  type BinanceBotState,
  type BinanceBotTradePlan,
} from '../utils/binanceAiBot';
import {
  cancelBinanceBotAutoDeduct,
  DEFAULT_ADMIN_BOT_PRICING,
  DEFAULT_BINANCE_BOT_SUBSCRIPTION,
  evaluateBinanceBotAccess,
  formatAdminPricingSummary,
  processWeeklyAutoDeductIfDue,
  resolveAdminPricing,
  settleProfitFuelHighWaterMark,
  startBinanceBotTrial,
  syncSubscriptionWithAdminPricing,
  topUpBinanceBotFuel,
  type AdminBotPricingConfig,
  type BinanceBotBillingConfigResponse,
  type BinanceBotBillingCurrency,
  type BinanceBotSubscriptionState,
} from '../utils/binanceBotBilling';
import { BinanceLiveSetupWizard } from './BinanceLiveSetupWizard';
import { BinanceLiveMonitorPanel } from './BinanceLiveMonitorPanel';
import { BinanceFuturesScalpPanel } from './BinanceFuturesScalpPanel';
import { BinanceFuturesPaperPanel } from './BinanceFuturesPaperPanel';
import { SpotProfitMaxSuiteCard } from './SpotProfitMaxSuiteCard';
import type {
  BinanceExecutionMode,
  ServerOutboundIpStatus,
} from '../utils/binanceLiveSetup';
import {
  extractBinanceErrorRequestIp,
  formatBinanceTrustedIpList,
  mergeRecentTrustedIps,
} from '../utils/binanceStaticProxy';
import {
  formatTradeDateTime,
  INITIAL_BOT_LIFECYCLE_STATE,
  recordBotLifecycleEvent,
  type BotLifecycleState,
  type LiveSpotTradeRecord,
} from '../utils/binanceLiveMonitor';
import {
  coerceDeskForMode,
  coerceSubTabForDesk,
  getBotDeskRunStatusBadge,
  resolveDefaultSubTabForDesk,
  resolveDeskForSubTab,
  resolveMirroredDesk,
  resolveModeForDesk,
  sanitizeWorkspaceDesk,
  type BotEnvironmentMode,
  type BotSubTab,
  type BotWorkspaceDesk,
  type FuturesDeskSubTab,
  type FuturesPaperSubTab,
} from '../utils/botWorkspace';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { BotPnlAnalyticsPanel } from './BotPnlAnalyticsPanel';
import { FullProfitAnalysisReport } from './FullProfitAnalysisReport';
import { PaperAccountSizeSelector } from './PaperAccountSizeSelector';
import { auth } from '../firebase';
import type { RealBotFuelLedgerAccount } from '../utils/serverFuelLedger';
import {
  PAPER_ACCOUNT_PRESETS,
  computePaperAccountAdjustment,
  formatCompactPaperAccount,
  formatFullPaperAccount,
  sanitizePaperAccountSize,
} from '../utils/paperAccountSize';
import { detectRallySelectedTradeRemark } from '../utils/rallyHunterEngine';
import { BotLearningBrainPanel } from './BotLearningBrainPanel';
import { buildBotLearningBrain } from '../utils/botLearningEngine';
import {
  normalizePaperSpotToPnlRecords,
  normalizeSpotLedgerToPnlRecords,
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
  BOT_DISPLAY_NAMES,
  BOT_RUNTIME_CHANGED_EVENT,
  BOT_STOP_ALL_EVENT,
  countRecentConsecutiveLosses,
  evaluateBotAutoStop,
  formatRemainingDuration,
  loadSavedBotRuntime,
  saveBotRuntime,
  startBotRunSession,
  stopBotRunSession,
  updateBotRunScheduleState,
  type BotRunRuntimeState,
  type BotRunScheduleConfig,
  type ManagedBotId,
} from '../utils/botRunSchedule';
import { BotRunScheduleControl } from './BotRunScheduleControl';
import { SpotStartSlConfirmModal } from './SpotStartSlConfirmModal';
import { BotAutoDailyReportCard } from './BotAutoDailyReportCard';
import { RealOpenTradesSection } from './RealOpenTradesSection';
import { PaperOpenTradesSection } from './PaperOpenTradesSection';
import { ClosedTradesHistoryCard } from './ClosedTradesHistoryCard';
import { RallyHunterRadarCard } from './RallyHunterRadarCard';
import { BotTradeHunterBanner } from './BotTradeHunterBanner';
import { BinanceAssetUniverseBar } from './BinanceAssetUniverseBar';
import { InfoGuideButton } from './InfoGuideButton';
import { BinanceDecemberPromoCard } from './BinanceDecemberPromoCard';
import {
  BINANCE_UNIVERSE_CHANGED_EVENT,
  loadSavedAssetUniverse,
  normalizeBinanceUsdtPair,
  sanitizeCustomPairList,
  saveAssetUniverse,
} from '../utils/binanceAssetUniverse';
import {
  buildPaperSpotSnapshotPayload,
  pushPaperBotSnapshotIfChanged,
  syncStoredPaperBotsFromLocalStorage,
} from '../utils/botAutoReportClient';
import { persistPaperSpotToRealAccountSettings } from '../utils/paperToRealSettings';
import {
  lockPaperSpotBreakEven,
  updatePaperSpotTargets,
} from '../utils/paperOpenTradeManage';
import {
  PAPER_SPOT_EXTERNAL_SYNC_EVENT,
  setPaperSpotUiMounted,
} from '../utils/globalBackgroundBotRunner';
import { syncAccountBotSettings } from '../services/firestoreSync';
import { CryptoAutoApprovePanel } from './CryptoAutoApprovePanel';
import {
  shouldGateLiveSignalsAndGems,
  type RealBotSelfAccessState,
} from '../utils/realBotAccess';
import { PostTrialSignalLockOverlay } from './PostTrialSignalLockOverlay';

const BOT_STORAGE_KEY = 'smart_ai_binance_bot_state_v2';
const BOT_BILLING_STORAGE_KEY = 'smart_ai_binance_bot_billing_v1';
const BOT_LIFECYCLE_STORAGE_KEY = 'smart_ai_binance_bot_lifecycle_v1';
const BOT_LIVE_TRADES_STORAGE_KEY = 'smart_ai_binance_live_trades_v1';
const FUTURES_LIFECYCLE_STORAGE_KEY = 'smart_ai_futures_scalp_lifecycle_v1';
const RECENT_TRUSTED_IPS_STORAGE_KEY = 'smart_ai_binance_recent_trusted_ips_v1';

interface Props {
  marketAssets: GlobalMarketAsset[];
  marketSource?: 'live' | 'baseline';
  baseCurrency: CurrencyCode;
  userId?: string | null;
  defaultEmail?: string;
  adminBotPricing?: AdminBotPricingConfig;
  isAppAdmin?: boolean;
  activeDesk?: BotWorkspaceDesk;
  workspaceMode?: BotEnvironmentMode;
  onChangeDesk?: (desk: BotWorkspaceDesk) => void;
  onOpenAdminPricing?: () => void;
  onSelectAsset?: (asset: GlobalMarketAsset) => void;
  onOpenExternalInApp?: (url: string, title?: string) => void;
  realBotAccess?: RealBotSelfAccessState | null;
  onOpenEnrollVideo?: () => void;
}

function loadSavedBotLifecycle(): BotLifecycleState {
  try {
    const raw = window.localStorage.getItem(BOT_LIFECYCLE_STORAGE_KEY);
    if (!raw) return INITIAL_BOT_LIFECYCLE_STATE;
    const parsed = JSON.parse(raw) as Partial<BotLifecycleState>;
    const realEvents = Array.isArray(parsed.events)
      ? parsed.events.filter((ev) => ev && ev.mode !== 'paper')
      : [];
    if (realEvents.length === 0) {
      return INITIAL_BOT_LIFECYCLE_STATE;
    }
    const latest = realEvents[0];
    const lastStarted = realEvents.find((ev) => ev.action === 'STARTED')?.timestampIso ?? null;
    const lastStopped = realEvents.find((ev) => ev.action === 'STOPPED')?.timestampIso ?? null;
    return {
      isActive: latest.action === 'STARTED',
      lastStartedAtIso: lastStarted,
      lastStoppedAtIso: lastStopped,
      events: realEvents,
    };
  } catch {
    return INITIAL_BOT_LIFECYCLE_STATE;
  }
}

function loadSavedLiveTrades(): LiveSpotTradeRecord[] {
  try {
    const raw = window.localStorage.getItem(BOT_LIVE_TRADES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LiveSpotTradeRecord[]) : [];
  } catch {
    return [];
  }
}

function loadSavedBotState(): BinanceBotState {
  try {
    const raw = window.localStorage.getItem(BOT_STORAGE_KEY);
    if (!raw) return createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
    const parsed = JSON.parse(raw) as Partial<BinanceBotState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.config) {
      return createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
    }
    return {
      ...createInitialBinanceBotState({
        ...DEFAULT_BINANCE_BOT_CONFIG,
        ...parsed.config,
      }),
      ...parsed,
      config: {
        ...DEFAULT_BINANCE_BOT_CONFIG,
        ...parsed.config,
      },
      isRunning: loadSavedBotRuntime('paper_spot').isRunning,
      positions: Array.isArray(parsed.positions) ? parsed.positions : [],
      closedTrades: Array.isArray(parsed.closedTrades) ? parsed.closedTrades : [],
      switchLog: Array.isArray(parsed.switchLog) ? parsed.switchLog : [],
    };
  } catch {
    return createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  }
}

function saveBotState(state: BinanceBotState): void {
  try {
    window.localStorage.setItem(BOT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

function loadSavedBotBilling(): BinanceBotSubscriptionState {
  try {
    const raw = window.localStorage.getItem(BOT_BILLING_STORAGE_KEY);
    if (!raw) return DEFAULT_BINANCE_BOT_SUBSCRIPTION;
    const parsed = JSON.parse(raw) as Partial<BinanceBotSubscriptionState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.status) {
      return DEFAULT_BINANCE_BOT_SUBSCRIPTION;
    }
    const isHybrid = parsed.billingModel === 'hybrid_base_plus_hwm_fuel';
    return {
      ...DEFAULT_BINANCE_BOT_SUBSCRIPTION,
      ...parsed,
      billingModel: 'hybrid_base_plus_hwm_fuel',
      weeklyRateAmount: isHybrid
        ? parsed.weeklyRateAmount ?? DEFAULT_ADMIN_BOT_PRICING.weeklyBaseUsdt
        : DEFAULT_ADMIN_BOT_PRICING.weeklyBaseUsdt,
      profitFuelRatePct:
        parsed.profitFuelRatePct ?? DEFAULT_ADMIN_BOT_PRICING.profitFuelRatePct,
      fuelBalance: Number.isFinite(parsed.fuelBalance) ? Number(parsed.fuelBalance) : 0,
      highWaterMarkEquity:
        Number.isFinite(parsed.highWaterMarkEquity) && (parsed.highWaterMarkEquity ?? 0) > 0
          ? Number(parsed.highWaterMarkEquity)
          : 10000,
      totalBaseFeesBilled: Number.isFinite(parsed.totalBaseFeesBilled)
        ? Number(parsed.totalBaseFeesBilled)
        : 0,
      totalProfitFuelDeducted: Number.isFinite(parsed.totalProfitFuelDeducted)
        ? Number(parsed.totalProfitFuelDeducted)
        : 0,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
    };
  } catch {
    return DEFAULT_BINANCE_BOT_SUBSCRIPTION;
  }
}

function saveBotBilling(sub: BinanceBotSubscriptionState): void {
  try {
    window.localStorage.setItem(BOT_BILLING_STORAGE_KEY, JSON.stringify(sub));
  } catch {
    // Ignore storage quota issues
  }
}

function formatUsdtPrice(price: number): string {
  if (!Number.isFinite(price)) return '$0.00';
  if (Math.abs(price) < 1) return `$${price.toFixed(4)}`;
  if (Math.abs(price) < 100) return `$${price.toFixed(2)}`;
  return `$${price.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return 'Now';
  }
}

export const BinanceSmartAiBot: React.FC<Props> = ({
  marketAssets,
  marketSource = 'live',
  baseCurrency,
  userId = null,
  defaultEmail = '',
  adminBotPricing,
  isAppAdmin = false,
  activeDesk: controlledDesk,
  workspaceMode,
  onChangeDesk,
  onOpenAdminPricing,
  onSelectAsset,
  onOpenExternalInApp,
  realBotAccess = null,
  onOpenEnrollVideo,
}) => {
  const activePricing = React.useMemo(
    () =>
      realBotAccess?.allowlisted
        ? resolveAdminPricing(realBotAccess.effectivePricing)
        : resolveAdminPricing(adminBotPricing),
    [adminBotPricing, realBotAccess]
  );
  const [internalDesk, setInternalDesk] = React.useState<BotWorkspaceDesk>(() =>
    sanitizeWorkspaceDesk(controlledDesk)
  );
  const rawDesk: BotWorkspaceDesk = controlledDesk ?? internalDesk;
  const effectiveMode: BotEnvironmentMode = workspaceMode ?? resolveModeForDesk(rawDesk);
  const currentDesk: BotWorkspaceDesk = coerceDeskForMode(effectiveMode, rawDesk);
  const setCurrentDesk = React.useCallback(
    (nextDesk: BotWorkspaceDesk) => {
      setInternalDesk(nextDesk);
      onChangeDesk?.(nextDesk);
      setActiveSubTab((prevTab) => coerceSubTabForDesk(nextDesk, prevTab));
    },
    [onChangeDesk]
  );

  const [botState, setBotState] = React.useState<BinanceBotState>(() =>
    typeof window !== 'undefined'
      ? loadSavedBotState()
      : createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG)
  );
  const [billing, setBilling] = React.useState<BinanceBotSubscriptionState>(() => {
    if (typeof window === 'undefined') return DEFAULT_BINANCE_BOT_SUBSCRIPTION;
    const loaded = loadSavedBotBilling();
    return processWeeklyAutoDeductIfDue(loaded).next;
  });
  const [billingConfig, setBillingConfig] =
    React.useState<BinanceBotBillingConfigResponse | null>(null);
  const [activeSubTab, setActiveSubTab] = React.useState<BotSubTab>(() =>
    resolveDefaultSubTabForDesk(currentDesk)
  );
  const [statusNotice, setStatusNotice] = React.useState<string>('');
  const [lifecycle, setLifecycle] = React.useState<BotLifecycleState>(() =>
    typeof window !== 'undefined' ? loadSavedBotLifecycle() : INITIAL_BOT_LIFECYCLE_STATE
  );
  const [liveTrades, setLiveTrades] = React.useState<LiveSpotTradeRecord[]>(() =>
    typeof window !== 'undefined' ? loadSavedLiveTrades() : []
  );
  const [spotLiveConnected, setSpotLiveConnected] = React.useState<boolean | null>(null);
  const [showPaperStartSlModal, setShowPaperStartSlModal] = React.useState<boolean>(false);
  const [appliedPaperSpotToRealDone, setAppliedPaperSpotToRealDone] =
    React.useState<boolean>(false);
  const [showAllSpotScanner, setShowAllSpotScanner] = React.useState(false);
  const [showAllSpotPositions, setShowAllSpotPositions] = React.useState(false);
  const [showAllSpotSwitches, setShowAllSpotSwitches] = React.useState(false);
  const [showAllSpotClosed, setShowAllSpotClosed] = React.useState(false);
  const [showPaperSpotResetArchive, setShowPaperSpotResetArchive] = React.useState(false);
  const [archivedPaperSpotHistory, setArchivedPaperSpotHistory] = React.useState<
    BotPnlTradeRecord[]
  >(() => (typeof window !== 'undefined' ? loadArchivedProfitRecords('paper_spot') : []));

  React.useEffect(() => {
    let cancelled = false;
    void fetchProfitArchiveFromServer('paper_spot').then((records) => {
      if (!cancelled && records.length > 0) {
        setArchivedPaperSpotHistory(records);
      }
    });
    const onArchiveUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ botType?: string }>).detail;
      if (detail?.botType === 'paper_spot') {
        setArchivedPaperSpotHistory(loadArchivedProfitRecords('paper_spot'));
      }
    };
    window.addEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    };
  }, []);

  React.useEffect(() => {
    if (botState.closedTrades.length > 0) {
      const closedRecords = normalizePaperSpotToPnlRecords(botState.closedTrades, []);
      const updated = archiveClosedProfitRecordsLocally('paper_spot', closedRecords);
      setArchivedPaperSpotHistory(updated);
    }
  }, [botState.closedTrades]);

  // Sync sub-tab cleanly whenever parent switches between Real Bot and Paper Bot or desks
  React.useEffect(() => {
    setInternalDesk(currentDesk);
    setActiveSubTab((prev) => coerceSubTabForDesk(currentDesk, prev));
  }, [currentDesk]);

  const navigateSubTab = React.useCallback(
    (nextTab: BotSubTab) => {
      const targetDesk = resolveDeskForSubTab(nextTab);
      if (targetDesk !== currentDesk) {
        setInternalDesk(targetDesk);
        onChangeDesk?.(targetDesk);
      }
      setActiveSubTab(nextTab);
    },
    [currentDesk, onChangeDesk]
  );

  const [pendingFuturesJump, setPendingFuturesJump] = React.useState<
    'filter' | 'quiz' | 'arena' | null
  >(null);
  const [forceOpenQuizSignal, setForceOpenQuizSignal] = React.useState(0);

  const jumpToFuturesTool = React.useCallback(
    (tool: 'filter' | 'quiz' | 'arena') => {
      const targetDesk: BotWorkspaceDesk =
        tool === 'arena'
          ? 'futures_paper'
          : effectiveMode === 'real'
            ? 'futures_scalp'
            : 'futures_paper';
      const targetSubTab: BotSubTab =
        targetDesk === 'futures_paper' ? 'fp_scanner' : 'futures_monitor';

      if (targetDesk !== currentDesk) {
        setInternalDesk(targetDesk);
        onChangeDesk?.(targetDesk);
      }
      setActiveSubTab(targetSubTab);
      if (tool === 'quiz') {
        setForceOpenQuizSignal((n) => n + 1);
      }
      setPendingFuturesJump(tool);
    },
    [currentDesk, effectiveMode, onChangeDesk]
  );

  React.useEffect(() => {
    if (!pendingFuturesJump) return;
    const isPaperFutures = currentDesk === 'futures_paper';
    const isRealFutures = currentDesk === 'futures_scalp';
    if (!isPaperFutures && !isRealFutures) return;

    const targetId =
      pendingFuturesJump === 'arena'
        ? 'paper-futures-arena-section'
        : pendingFuturesJump === 'quiz'
          ? isPaperFutures
            ? 'paper-futures-quiz-section'
            : 'real-futures-quiz-section'
          : isPaperFutures
            ? 'paper-futures-filter-section'
            : 'real-futures-filter-section';

    const scrollNow = () => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
      return false;
    };

    const t1 = window.setTimeout(scrollNow, 90);
    const t2 = window.setTimeout(() => {
      scrollNow();
      setPendingFuturesJump(null);
    }, 320);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pendingFuturesJump, currentDesk, activeSubTab]);

  // Quick IP & Bot Activation Bar directly underneath Desk Buttons (avoids deep scrolling)
  const [quickOutboundIp, setQuickOutboundIp] = React.useState<ServerOutboundIpStatus | null>(null);
  const [quickRecentIps, setQuickRecentIps] = React.useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(RECENT_TRUSTED_IPS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? mergeRecentTrustedIps(parsed, null) : [];
    } catch {
      return [];
    }
  });
  const [loadingQuickIp, setLoadingQuickIp] = React.useState(false);
  const [verifyingQuickApi, setVerifyingQuickApi] = React.useState(false);
  const [quickApiCheckNote, setQuickApiCheckNote] = React.useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [copiedQuickToken, setCopiedQuickToken] = React.useState<string>('');
  const [togglingQuickBot, setTogglingQuickBot] = React.useState<
    'real_spot' | 'real_futures' | null
  >(null);
  const [pendingSetupScroll, setPendingSetupScroll] = React.useState<'live_setup' | 'futures_setup' | null>(null);

  const mergeQuickTrustedIps = React.useCallback(
    (primaryIp: string | null | undefined, serverRecent?: string[] | null) => {
      const base = Array.isArray(serverRecent) ? [...serverRecent] : [];
      setQuickRecentIps((prev) => {
        const next = mergeRecentTrustedIps([...base, ...prev], primaryIp ?? null);
        try {
          window.localStorage.setItem(RECENT_TRUSTED_IPS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    []
  );

  const fetchQuickOutboundIp = React.useCallback(
    async (forceRefresh = false) => {
      setLoadingQuickIp(true);
      try {
        const url = forceRefresh
          ? '/api/binance-bot/live/outbound-ip?refresh=1'
          : '/api/binance-bot/live/outbound-ip';
        const res = await fetch(url).catch(() => null);
        if (res && res.ok) {
          const data = (await res.json()) as ServerOutboundIpStatus;
          setQuickOutboundIp(data);
          mergeQuickTrustedIps(data.ip, data.recentTrustedIps);
        }
      } catch {
        // Non-blocking fallback
      } finally {
        setLoadingQuickIp(false);
      }
    },
    [mergeQuickTrustedIps]
  );

  React.useEffect(() => {
    if (effectiveMode !== 'real') return;
    void fetchQuickOutboundIp(false);
  }, [effectiveMode, fetchQuickOutboundIp]);

  React.useEffect(() => {
    if (!pendingSetupScroll) return;
    const targetId =
      pendingSetupScroll === 'futures_setup' ? 'futures-setup-section' : 'live-setup-section';
    const tryScroll = () => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
      return false;
    };
    const t1 = window.setTimeout(tryScroll, 90);
    const t2 = window.setTimeout(() => {
      tryScroll();
      setPendingSetupScroll(null);
    }, 320);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pendingSetupScroll, currentDesk, activeSubTab]);

  const handleQuickCopyText = async (text: string, token: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be blocked in sandboxed frames
    }
    setCopiedQuickToken(token);
    window.setTimeout(() => {
      setCopiedQuickToken((cur) => (cur === token ? '' : cur));
    }, 1800);
  };

  const handleQuickJumpToIpSetup = (target?: 'live_setup' | 'futures_setup') => {
    const resolved: 'live_setup' | 'futures_setup' =
      target ?? (currentDesk === 'futures_scalp' || currentDesk === 'futures_paper' ? 'futures_setup' : 'live_setup');
    navigateSubTab(resolved);
    setPendingSetupScroll(resolved);
  };

  const handleQuickVerifyBinanceApi = async () => {
    setVerifyingQuickApi(true);
    setQuickApiCheckNote(null);
    try {
      const isFuturesFocus = currentDesk === 'futures_scalp';
      const [spotRes, futRes] = await Promise.all([
        fetch('/api/binance-bot/live/test-connection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preferredEnv: 'auto' }),
        }).catch(() => null),
        fetch('/api/binance-futures/test-connection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preferredEnv: 'auto' }),
        }).catch(() => null),
      ]);
      const spotJson =
        spotRes && spotRes.ok
          ? ((await spotRes.json().catch(() => null)) as {
              connected?: boolean;
              message?: string;
              outboundIp?: string | null;
            } | null)
          : null;
      const futJson =
        futRes && futRes.ok
          ? ((await futRes.json().catch(() => null)) as {
              connected?: boolean;
              message?: string;
              outboundIp?: string | null;
            } | null)
          : null;

      if (spotJson) setSpotLiveConnected(Boolean(spotJson.connected));
      const detectedIp =
        extractBinanceErrorRequestIp(futJson?.message) ??
        extractBinanceErrorRequestIp(spotJson?.message) ??
        futJson?.outboundIp ??
        spotJson?.outboundIp ??
        null;
      if (detectedIp) {
        mergeQuickTrustedIps(detectedIp, null);
        setQuickOutboundIp((prev) =>
          prev
            ? { ...prev, ip: detectedIp }
            : {
                ok: true,
                ip: detectedIp,
                checkedAtIso: new Date().toISOString(),
                note: 'Detected from Binance API probe',
              }
        );
      } else {
        void fetchQuickOutboundIp(true);
      }

      const spotOk = Boolean(spotJson?.connected);
      const futOk = Boolean(futJson?.connected);
      if (spotOk && futOk) {
        setQuickApiCheckNote({
          ok: true,
          text: 'Spot & Futures Connected cleanly — Ready to run!',
        });
      } else if (isFuturesFocus) {
        setQuickApiCheckNote({
          ok: futOk,
          text: futJson?.message || (futOk ? 'Futures API Connected.' : 'Futures API needs IP whitelist or Futures permission.'),
        });
      } else if (spotOk || futOk) {
        setQuickApiCheckNote({
          ok: true,
          text: `${spotOk ? 'Spot Connected' : 'Spot Pending'} · ${futOk ? 'Futures Connected' : 'Futures Pending'}`,
        });
      } else {
        setQuickApiCheckNote({
          ok: false,
          text:
            futJson?.message ||
            spotJson?.message ||
            'Check API keys & whitelist the Server IP above on Binance.',
        });
      }
    } finally {
      setVerifyingQuickApi(false);
    }
  };

  // Trial / Hybrid Fuel Wallet enrollment form state
  const [billingCurrency, setBillingCurrency] =
    React.useState<BinanceBotBillingCurrency>('USDT');
  const [billingEmail, setBillingEmail] = React.useState<string>(defaultEmail);
  const [payerRef, setPayerRef] = React.useState<string>('');
  const [initialFuelDeposit, setInitialFuelDeposit] = React.useState<number>(25);
  const [mandateChecked, setMandateChecked] = React.useState<boolean>(true);
  const [billingError, setBillingError] = React.useState<string>('');
  const [submittingTrial, setSubmittingTrial] = React.useState<boolean>(false);
  const [creatingUsdCheckout, setCreatingUsdCheckout] = React.useState<boolean>(false);
  const [creatingBinancePay, setCreatingBinancePay] = React.useState<boolean>(false);
  const [usdCheckoutReadyUrl, setUsdCheckoutReadyUrl] = React.useState<string | null>(null);
  const [binancePayReadyUrl, setBinancePayReadyUrl] = React.useState<string | null>(null);
  const [copiedBinancePayId, setCopiedBinancePayId] = React.useState<boolean>(false);
  const [railNotice, setRailNotice] = React.useState<string>('');
  const [serverFuelLedger, setServerFuelLedger] = React.useState<RealBotFuelLedgerAccount | null>(null);
  const [serverDeployBlockedReason, setServerDeployBlockedReason] = React.useState<string | null>(null);

  const refreshServerFuelLedger = React.useCallback(async () => {
    try {
      const idToken = await auth.currentUser?.getIdToken().catch(() => null);
      if (!idToken) {
        setServerFuelLedger(null);
        setServerDeployBlockedReason(null);
        return;
      }
      const res = await fetch('/api/real-bot/fuel/me', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        ledger?: RealBotFuelLedgerAccount;
        canDeployNewRealTrades?: boolean;
        deployBlockReason?: string | null;
      } | null;
      if (res.ok && json?.ok && json.ledger) {
        setServerFuelLedger(json.ledger);
        setServerDeployBlockedReason(
          json.canDeployNewRealTrades === false ? json.deployBlockReason || 'Server Fuel low.' : null
        );
      }
    } catch {
      // Non-fatal while offline
    }
  }, []);

  React.useEffect(() => {
    void refreshServerFuelLedger();
  }, [refreshServerFuelLedger, defaultEmail]);

  React.useEffect(() => {
    saveBotState(botState);
  }, [botState]);

  React.useEffect(() => {
    saveBotBilling(billing);
  }, [billing]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(BOT_LIFECYCLE_STORAGE_KEY, JSON.stringify(lifecycle));
    } catch {
      // Ignore storage quota errors
    }
  }, [lifecycle]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(BOT_LIVE_TRADES_STORAGE_KEY, JSON.stringify(liveTrades));
    } catch {
      // Ignore storage quota errors
    }
  }, [liveTrades]);

  const handleRecordLiveTrade = React.useCallback((trade: LiveSpotTradeRecord) => {
    setLiveTrades((prev) => {
      if (prev.some((t) => t.id === trade.id)) return prev;
      return [trade, ...prev].slice(0, 100);
    });
  }, []);

  const handleMergeServerTrades = React.useCallback((serverOrders: LiveSpotTradeRecord[]) => {
    if (!Array.isArray(serverOrders) || serverOrders.length === 0) return;
    setLiveTrades((prev) => {
      const byId = new Map<string, LiveSpotTradeRecord>();
      for (const item of serverOrders) {
        byId.set(item.id, item);
      }
      for (const item of prev) {
        if (!byId.has(item.id)) byId.set(item.id, item);
      }
      return Array.from(byId.values())
        .sort((a, b) => Date.parse(b.executedAtIso) - Date.parse(a.executedAtIso))
        .slice(0, 100);
    });
  }, []);

  const handleLifecycleStart = React.useCallback((mode: BinanceExecutionMode, reason: string) => {
    setLifecycle((prev) => recordBotLifecycleEvent(prev, 'STARTED', mode, reason));
  }, []);

  const handleLifecycleStop = React.useCallback((mode: BinanceExecutionMode, reason: string) => {
    setLifecycle((prev) => recordBotLifecycleEvent(prev, 'STOPPED', mode, reason));
  }, []);

  React.useEffect(() => {
    if (defaultEmail && !billingEmail) {
      setBillingEmail(defaultEmail);
    }
  }, [defaultEmail, billingEmail]);

  React.useEffect(() => {
    fetch('/api/binance-bot/billing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: BinanceBotBillingConfigResponse | null) => {
        if (json) setBillingConfig(json);
      })
      .catch(() => {});
  }, []);

  const { sort: scannerSort, onSort: onSortScanner } = useTableSort<
    'pair' | 'strategy' | 'entry' | 'tp' | 'rr'
  >();
  const { sort: positionsSort, onSort: onSortPositions } = useTableSort<
    'pair' | 'entry' | 'stop' | 'capital' | 'pnl'
  >();

  // Keep active/trial subscription rates synchronized when Admin changes $ base or Profit %
  React.useEffect(() => {
    setBilling((prev) => syncSubscriptionWithAdminPricing(prev, activePricing));
  }, [activePricing]);

  const access = React.useMemo(() => {
    // Admin & Admin-allowlisted Free accounts always have unlocked access ($0 · 0% profit share)
    if (isAppAdmin || realBotAccess?.freeForever) {
      return {
        hasAccess: true,
        canDeployNewTrades: true,
        fuelLowWarning: false,
        status: 'active_weekly' as const,
        daysRemainingInTrial: 0,
        daysUntilNextCharge: 0,
        headline: isAppAdmin
          ? 'Admin Free Access ($0/wk · 0% Profit Share)'
          : realBotAccess?.grantLabel || 'VIP Free Access (Allowed by Admin)',
        subline: 'Real Bot unlocked with zero base fee and zero profit share by App Owner.',
      };
    }
    return evaluateBinanceBotAccess(billing, Date.now(), activePricing);
  }, [billing, activePricing, isAppAdmin, realBotAccess]);

  const postTrialSignalsLocked = React.useMemo(
    () => shouldGateLiveSignalsAndGems(realBotAccess, isAppAdmin),
    [realBotAccess, isAppAdmin]
  );

  const [spotActivePairs, setSpotActivePairs] = React.useState<string[]>(() =>
    loadSavedAssetUniverse('spot')
  );
  const [customSpotQuotes, setCustomSpotQuotes] = React.useState<GlobalMarketAsset[]>([]);

  // Keep Spot active pairs synced across Paper Spot & Real Spot desks
  React.useEffect(() => {
    const onUniverseChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ market?: string; pairs?: string[] }>).detail;
      if (detail?.market === 'spot' && Array.isArray(detail.pairs)) {
        setSpotActivePairs(sanitizeCustomPairList(detail.pairs, 'spot'));
      }
    };
    window.addEventListener(BINANCE_UNIVERSE_CHANGED_EVENT, onUniverseChanged);
    return () => window.removeEventListener(BINANCE_UNIVERSE_CHANGED_EVENT, onUniverseChanged);
  }, []);

  const handleChangeSpotPairs = React.useCallback((nextPairs: string[]) => {
    const saved = saveAssetUniverse('spot', nextPairs);
    setSpotActivePairs(saved);
  }, []);

  // Fetch live Binance Spot quotes for any user-added Binance asset not already in marketAssets
  React.useEffect(() => {
    const existingPairs = new Set(
      marketAssets
        .filter((a) => a.assetClass === 'crypto')
        .map((a) => normalizeBinanceUsdtPair(a.symbol))
    );
    const missingPairs = spotActivePairs.filter((p) => !existingPairs.has(p));
    if (missingPairs.length === 0) {
      setCustomSpotQuotes([]);
      return;
    }
    let cancelled = false;
    const loadQuotes = async () => {
      try {
        const res = await fetch(
          `/api/binance/spot-custom-quotes?pairs=${encodeURIComponent(missingPairs.join(','))}`
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          ok?: boolean;
          quotes?: Array<{
            pair: string;
            baseAsset: string;
            lastPrice: number;
            change24hPct: number;
            highPrice: number;
            lowPrice: number;
            quoteVolumeUsdt: number;
          }>;
        };
        if (!cancelled && json.ok && Array.isArray(json.quotes)) {
          const mapped: GlobalMarketAsset[] = json.quotes.map((q) => {
            const chg = Number(q.change24hPct || 0);
            const baseP = q.lastPrice;
            const startP = baseP / (1 + chg / 100 || 1);
            const rangePct =
              q.lowPrice > 0 ? Math.abs((q.highPrice - q.lowPrice) / q.lowPrice) * 100 : 3.2;
            const sparkline = Array.from({ length: 14 }, (_, i) => {
              const t = i / 13;
              const wave = Math.sin(i * 1.1) * (baseP * 0.004);
              const val = startP + (baseP - startP) * t + (i === 13 ? 0 : wave);
              return Number(Math.max(0.0000001, val).toFixed(baseP >= 1 ? 4 : 6));
            });
            const volLabel =
              q.quoteVolumeUsdt >= 1_000_000_000
                ? `$${(q.quoteVolumeUsdt / 1_000_000_000).toFixed(2)}B`
                : `$${Math.max(1, Math.round(q.quoteVolumeUsdt / 1_000_000))}M`;
            return {
              symbol: q.baseAsset,
              name:
                q.baseAsset === 'PAXG'
                  ? 'PAX Gold (Binance)'
                  : `${q.baseAsset} / USDT (Binance)`,
              assetClass: 'crypto',
              region: 'Global',
              exchange: 'Binance Spot',
              currency: 'USD',
              price: baseP,
              change24h: chg,
              volumeLabel: volLabel,
              marketCapLabel: `${volLabel} 24h Vol`,
              volatility: Math.max(18, Math.min(95, Math.round(rangePct * 12))),
              inceptionYear: 2020,
              sparkline,
              listingStatus: 'listed',
              hasVerifiedPrice: true,
            };
          });
          setCustomSpotQuotes(mapped);
        }
      } catch {
        // Non-fatal fallback
      }
    };
    void loadQuotes();
    const timer = window.setInterval(() => void loadQuotes(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [spotActivePairs, marketAssets]);

  const effectiveSpotMarketAssets = React.useMemo(() => {
    const activeSet = new Set(spotActivePairs);
    const mergedByPair = new Map<string, GlobalMarketAsset>();
    for (const asset of marketAssets) {
      if (asset.assetClass !== 'crypto') continue;
      const pair = normalizeBinanceUsdtPair(asset.symbol);
      if (activeSet.has(pair)) {
        mergedByPair.set(pair, asset);
      }
    }
    for (const custom of customSpotQuotes) {
      const pair = normalizeBinanceUsdtPair(custom.symbol);
      if (activeSet.has(pair) && !mergedByPair.has(pair)) {
        mergedByPair.set(pair, custom);
      }
    }
    const ordered: GlobalMarketAsset[] = [];
    for (const pair of spotActivePairs) {
      const found = mergedByPair.get(pair);
      if (found) ordered.push(found);
    }
    return ordered.length > 0 ? ordered : marketAssets;
  }, [marketAssets, customSpotQuotes, spotActivePairs]);

  const metrics = React.useMemo(
    () => computeBinanceBotMetrics(botState, effectiveSpotMarketAssets),
    [botState, effectiveSpotMarketAssets]
  );

  const rankedTradePlans = React.useMemo(
    () =>
      scanBinanceUniverse(
        effectiveSpotMarketAssets,
        botState.config,
        metrics.totalEquityUsdt,
        baseCurrency
      ),
    [effectiveSpotMarketAssets, botState.config, metrics.totalEquityUsdt, baseCurrency]
  );

  // Keep Paper Spot Scanner rows in a fixed, readable asset order so rows NEVER jump while scanning
  const tradePlans = React.useMemo(
    () =>
      sortSpotPlansFixedOrder(
        rankedTradePlans,
        effectiveSpotMarketAssets.map((a) => a.symbol)
      ),
    [rankedTradePlans, effectiveSpotMarketAssets]
  );

  const topApprovedSpotSymbol = rankedTradePlans.find((p) => p.gateApproved)?.symbol ?? null;

  const marketAssetsRef = React.useRef(effectiveSpotMarketAssets);
  marketAssetsRef.current = effectiveSpotMarketAssets;
  const isLiveMarketFeed = marketSource === 'live';
  const isLiveMarketFeedRef = React.useRef(isLiveMarketFeed);
  isLiveMarketFeedRef.current = isLiveMarketFeed;

  // Paper Spot equity snapshot (used ONLY for paper/analytics views — NEVER deducts Real Bot fuel!)
  const realizedEquityUsdt = Number(
    (botState.config.startingCapitalUsdt + metrics.totalRealizedPnlUsdt).toFixed(2)
  );

  const [paperSpotRuntime, setPaperSpotRuntime] = React.useState<BotRunRuntimeState>(() =>
    loadSavedBotRuntime('paper_spot')
  );
  const [globalRuntimes, setGlobalRuntimes] = React.useState<
    Record<ManagedBotId, BotRunRuntimeState>
  >(() => ({
    real_spot: loadSavedBotRuntime('real_spot'),
    real_futures: loadSavedBotRuntime('real_futures'),
    paper_spot: loadSavedBotRuntime('paper_spot'),
    paper_futures: loadSavedBotRuntime('paper_futures'),
  }));
  const [stoppingAllBots, setStoppingAllBots] = React.useState(false);

  const paperSpotRuntimeRef = React.useRef(paperSpotRuntime);
  paperSpotRuntimeRef.current = paperSpotRuntime;

  const refreshGlobalRuntimes = React.useCallback(() => {
    setGlobalRuntimes({
      real_spot: loadSavedBotRuntime('real_spot'),
      real_futures: loadSavedBotRuntime('real_futures'),
      paper_spot: loadSavedBotRuntime('paper_spot'),
      paper_futures: loadSavedBotRuntime('paper_futures'),
    });
  }, []);

  React.useEffect(() => {
    const onChanged = () => refreshGlobalRuntimes();
    window.addEventListener(BOT_RUNTIME_CHANGED_EVENT, onChanged);
    // Reconcile server-authoritative Real Spot & Real Futures runtime on mount
    void fetch('/api/binance-bot/runtime-state')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          json: {
            ok?: boolean;
            real_spot?: BotRunRuntimeState;
            real_futures?: BotRunRuntimeState;
          } | null
        ) => {
          if (json?.ok) {
            if (json.real_spot) saveBotRuntime(json.real_spot, false);
            if (json.real_futures) saveBotRuntime(json.real_futures, false);
            refreshGlobalRuntimes();
          }
        }
      )
      .catch(() => null);
    return () => window.removeEventListener(BOT_RUNTIME_CHANGED_EVENT, onChanged);
  }, [refreshGlobalRuntimes]);

  const paperSpotSessionEval = React.useMemo(() => {
    const realizedPnl = botState.closedTrades.reduce(
      (acc, t) => acc + (Number(t.realizedPnlUsdt) || 0),
      0
    );
    const consecSl = countRecentConsecutiveLosses(
      botState.closedTrades.map((t) => Number(t.realizedPnlUsdt) || 0)
    );
    return evaluateBotAutoStop({
      isRunning: botState.isRunning,
      schedule: paperSpotRuntime.schedule,
      session: paperSpotRuntime.session,
      currentRealizedPnlUsdt: realizedPnl,
      currentClosedTradeCount: botState.closedTrades.length,
      currentConsecutiveSl: consecSl,
    });
  }, [
    botState.isRunning,
    botState.closedTrades,
    paperSpotRuntime.schedule,
    paperSpotRuntime.session,
  ]);

  // Enforce Paper Spot timer & profit/loss/SL/trade auto-stop rules
  React.useEffect(() => {
    if (!botState.isRunning) return;
    const checkAutoStop = () => {
      const rt = paperSpotRuntimeRef.current;
      const realizedPnl = botState.closedTrades.reduce(
        (acc, t) => acc + (Number(t.realizedPnlUsdt) || 0),
        0
      );
      const consecSl = countRecentConsecutiveLosses(
        botState.closedTrades.map((t) => Number(t.realizedPnlUsdt) || 0)
      );
      const evalRes = evaluateBotAutoStop({
        isRunning: true,
        schedule: rt.schedule,
        session: rt.session,
        currentRealizedPnlUsdt: realizedPnl,
        currentClosedTradeCount: botState.closedTrades.length,
        currentConsecutiveSl: consecSl,
      });
      if (evalRes.shouldStop && evalRes.reason) {
        const stoppedRt = stopBotRunSession({
          prev: rt,
          reason: evalRes.reason,
          triggerCode: evalRes.triggerCode,
        });
        setPaperSpotRuntime(stoppedRt);
        saveBotRuntime(stoppedRt);
        setBotState((prev) => ({ ...prev, isRunning: false, warmupCyclesRemaining: 0 }));
        setStatusNotice(evalRes.reason);
      }
    };
    checkAutoStop();
    const timer = window.setInterval(checkAutoStop, 1000);
    return () => window.clearInterval(timer);
  }, [botState.isRunning, botState.closedTrades]);

  // Sync Paper Spot updates produced by the root background runner while user was on another tab
  React.useEffect(() => {
    const onExternalPaperSpotSync = (e: Event) => {
      const detail = (e as CustomEvent<{ nextState?: BinanceBotState }>).detail;
      if (detail?.nextState && typeof detail.nextState === 'object') {
        setBotState(detail.nextState);
        return;
      }
      setBotState(loadSavedBotState());
    };
    window.addEventListener(PAPER_SPOT_EXTERNAL_SYNC_EVENT, onExternalPaperSpotSync);
    return () => window.removeEventListener(PAPER_SPOT_EXTERNAL_SYNC_EVENT, onExternalPaperSpotSync);
  }, []);

  // Live Autopilot interval when user has active trial/weekly access and starts the bot
  React.useEffect(() => {
    if (!botState.isRunning || !access.hasAccess) {
      setPaperSpotUiMounted(false);
      return;
    }
    setPaperSpotUiMounted(true);
    const timer = window.setInterval(() => {
      setBotState((prev) => {
        if (!prev.isRunning) return prev;
        const { nextState, summaryNote } = runBinanceBotCycle(
          prev,
          marketAssetsRef.current,
          baseCurrency,
          {
            autoDeployNew: access.canDeployNewTrades,
            requireLiveFeed: true,
            isLiveMarketFeed: isLiveMarketFeedRef.current,
          }
        );
        setStatusNotice(summaryNote);
        return nextState;
      });
    }, 8000);
    return () => {
      setPaperSpotUiMounted(false);
      window.clearInterval(timer);
    };
  }, [botState.isRunning, access.hasAccess, access.canDeployNewTrades, baseCurrency]);

  const requirePaidOrTrialAccess = (actionLabel: string): boolean => {
    if (!access.hasAccess) {
      navigateSubTab('billing');
      setStatusNotice(
        `Activate your ${activePricing.trialDays}-day free trial (${formatAdminPricingSummary(activePricing, 'USD')} after) to use ${actionLabel}.`
      );
      return false;
    }
    if (!access.canDeployNewTrades) {
      navigateSubTab('billing');
      setStatusNotice(
        `Prepaid Fuel Wallet is below ${activePricing.minFuelBalance} ${billing.billingCurrency}. Top up Fuel to deploy new trades (existing stop-losses & break-even locks remain active).`
      );
      return false;
    }
    return true;
  };

  const handleActivateTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingError('');
    setSubmittingTrial(true);
    try {
      const res = await fetch('/api/binance-bot/billing/start-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: billingEmail,
          billingCurrency,
          payerAccountRef: payerRef,
          autoDeductAuthorized: mandateChecked,
          initialFuelDeposit,
          startingEquity: realizedEquityUsdt,
          pricing: activePricing,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBillingError(json.error || 'Could not activate trial.');
        return;
      }
      const nextSub = json as BinanceBotSubscriptionState;
      setBilling(nextSub);
      setStatusNotice(
        `${activePricing.trialDays}-day trial activated ($0 base, 0% profit fuel during trial). ${formatAdminPricingSummary(activePricing, nextSub.billingCurrency)} starts ${nextSub.trialEndsAtIso?.slice(0, 10)}.`
      );
      setActiveSubTab('scanner');
    } catch {
      const localRes = startBinanceBotTrial({
        email: billingEmail,
        billingCurrency,
        payerAccountRef: payerRef,
        autoDeductAuthorized: mandateChecked,
        initialFuelDeposit,
        startingEquity: realizedEquityUsdt,
        pricing: activePricing,
      });
      if (!localRes.ok || !localRes.subscription) {
        setBillingError(localRes.error || 'Enter valid billing details.');
        return;
      }
      setBilling(localRes.subscription);
      setStatusNotice(
        `${activePricing.trialDays}-day trial activated ($0 base, 0% profit fuel during trial). ${formatAdminPricingSummary(activePricing, localRes.subscription.billingCurrency)} starts ${localRes.subscription.trialEndsAtIso?.slice(0, 10)}.`
      );
      setActiveSubTab('scanner');
    } finally {
      setSubmittingTrial(false);
    }
  };

  const handleTopUpFuel = (
    amount: number,
    verifiedTx?: { txHash: string; network: 'TRC20' | 'BEP20' }
  ) => {
    const res = topUpBinanceBotFuel(billing, amount, Date.now(), verifiedTx);
    if (!res.ok) {
      setBillingError(res.error || 'Could not top up Fuel Wallet.');
      return;
    }
    setBillingError('');
    setBilling(res.next);
    if (res.notice) setStatusNotice(res.notice);
  };

  const handlePrepareUsdCheckout = async (mode: 'weekly_base' | 'fuel_topup', amountUsd: number) => {
    setRailNotice('');
    setBillingError('');
    setUsdCheckoutReadyUrl(null);
    const email = (billing.email || billingEmail || defaultEmail || '').trim();
    if (!billingConfig?.stripeCheckoutApiReady && billingConfig?.usdWeeklyCheckoutUrl) {
      setUsdCheckoutReadyUrl(billingConfig.usdWeeklyCheckoutUrl);
      setRailNotice('USD Card / Google Pay checkout link ready — click Open USD Checkout below.');
      return;
    }
    if (!email) {
      setBillingError('Enter your Billing Email first to generate a USD checkout session.');
      return;
    }
    setCreatingUsdCheckout(true);
    try {
      const resp = await fetch('/api/binance-bot/billing/create-usd-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          mode,
          amountUsd,
          trialDays: mode === 'weekly_base' ? activePricing.trialDays : 0,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        checkoutUrl?: string;
        error?: string;
      };
      if (!resp.ok || !json.ok || !json.checkoutUrl) {
        setBillingError(
          json.error || 'USD Card Checkout is not connected yet. Admin can connect it in Security.'
        );
        return;
      }
      setUsdCheckoutReadyUrl(json.checkoutUrl);
      setRailNotice('USD Card / Google Pay checkout ready — click Open USD Checkout below.');
    } catch {
      setBillingError('Could not reach billing server to start USD Card Checkout.');
    } finally {
      setCreatingUsdCheckout(false);
    }
  };

  const handlePrepareBinancePay = async (mode: 'weekly_base' | 'fuel_topup', amountUsdt: number) => {
    setRailNotice('');
    setBillingError('');
    setBinancePayReadyUrl(null);
    const email = (billing.email || billingEmail || defaultEmail || '').trim();
    if (!billingConfig?.binancePayApiReady && billingConfig?.usdtAutopayUrl) {
      setBinancePayReadyUrl(billingConfig.usdtAutopayUrl);
      setRailNotice('Binance Pay link ready — click Open Binance Pay below.');
      return;
    }
    if (
      !billingConfig?.binancePayApiReady &&
      !billingConfig?.usdtAutopayUrl &&
      billingConfig?.binancePayMerchantId
    ) {
      setRailNotice(
        `Send ${amountUsdt} USDT directly to Binance Pay ID ${billingConfig.binancePayMerchantId} (0 gas fee).`
      );
      return;
    }
    if (!email) {
      setBillingError('Enter your Billing Email first to create a Binance Pay order.');
      return;
    }
    setCreatingBinancePay(true);
    try {
      const resp = await fetch('/api/binance-bot/billing/create-binance-pay-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, mode, amountUsdt }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        checkoutUrl?: string;
        binancePayMerchantId?: string;
        error?: string;
      };
      if (!resp.ok || !json.ok) {
        setBillingError(
          json.error || 'Binance Pay Auto-Pay is not connected yet. Admin can connect it in Security.'
        );
        return;
      }
      if (json.checkoutUrl) {
        setBinancePayReadyUrl(json.checkoutUrl);
        setRailNotice('Binance Pay order ready — click Open Binance Pay below.');
      } else if (json.binancePayMerchantId) {
        setRailNotice(
          `Send ${amountUsdt} USDT directly to Binance Pay ID ${json.binancePayMerchantId} (0 gas fee).`
        );
      }
    } catch {
      setBillingError('Could not reach billing server to start Binance Pay.');
    } finally {
      setCreatingBinancePay(false);
    }
  };

  const handleCopyBinancePayId = async () => {
    const payId = billingConfig?.binancePayMerchantId;
    if (!payId) return;
    try {
      await navigator.clipboard.writeText(payId);
      setCopiedBinancePayId(true);
      setTimeout(() => setCopiedBinancePayId(false), 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleCancelAutoDeduct = () => {
    const next = cancelBinanceBotAutoDeduct(billing);
    setBilling(next);
    setStatusNotice(
      `Weekly ${billing.billingCurrency} base auto-deduct cancelled. You will not be billed again and keep access through ${billing.nextAutoDeductAtIso?.slice(0, 10) ?? 'end of cycle'}.`
    );
  };

  const handleUpdatePaperSpotRunSchedule = (patch: Partial<BotRunScheduleConfig>) => {
    const next = updateBotRunScheduleState({ prev: paperSpotRuntime, patch });
    setPaperSpotRuntime(next);
    saveBotRuntime(next);
  };

  const handleStopAllRunningBots = async () => {
    setStoppingAllBots(true);
    const reason = 'Emergency Stop All triggered by user';
    const nowIso = new Date().toISOString();
    try {
      // Stop Real Spot lifecycle state
      if (lifecycle.isActive) {
        setLifecycle((prev) =>
          recordBotLifecycleEvent(prev, 'STOPPED', 'binance_live_spot', reason)
        );
      }
      // Stop Paper Spot locally
      if (botState.isRunning) {
        setBotState((prev) => ({ ...prev, isRunning: false, warmupCyclesRemaining: 0 }));
      }
      // Persist stopped runtime across all 4 bots
      const botIds: ManagedBotId[] = ['real_spot', 'real_futures', 'paper_spot', 'paper_futures'];
      for (const id of botIds) {
        const current = loadSavedBotRuntime(id);
        if (current.isRunning) {
          const stopped = stopBotRunSession({ prev: current, reason, nowIso });
          saveBotRuntime(stopped, false);
          if (id === 'paper_spot') setPaperSpotRuntime(stopped);
        }
      }
      // Notify server to stop background loops immediately
      await fetch('/api/binance-bot/runtime-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'STOP_ALL', reason }),
      }).catch(() => null);
      // Broadcast to any mounted child desks (Real Spot, Real Futures, Paper Futures)
      window.dispatchEvent(new CustomEvent(BOT_STOP_ALL_EVENT));
      refreshGlobalRuntimes();
      setStatusNotice('All running bots stopped cleanly. Active exchange SL/TP orders remain intact.');
    } finally {
      setStoppingAllBots(false);
    }
  };

  const handleQuickToggleRealSpot = async () => {
    setTogglingQuickBot('real_spot');
    try {
      const currentlyRunning = lifecycle.isActive || globalRuntimes.real_spot.isRunning;
      if (currentlyRunning) {
        const reason = 'Real Spot Bot stopped from Quick Controls Bar';
        setLifecycle((prev) => recordBotLifecycleEvent(prev, 'STOPPED', 'binance_live_spot', reason));
        const stoppedRt = stopBotRunSession({
          prev: loadSavedBotRuntime('real_spot'),
          reason,
        });
        saveBotRuntime(stoppedRt);
        await fetch('/api/binance-bot/runtime-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'STOP', botId: 'real_spot', reason }),
        }).catch(() => null);
        refreshGlobalRuntimes();
        setStatusNotice('Real Spot Bot stopped cleanly.');
      } else {
        const reason = 'Started Real Spot Bot from Quick Controls Bar';
        setLifecycle((prev) => recordBotLifecycleEvent(prev, 'STARTED', 'binance_live_spot', reason));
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
        const prevRt = loadSavedBotRuntime('real_spot');
        const nextRt = startBotRunSession({
          prev: prevRt,
          currentRealizedPnlUsdt: currentPnl,
          currentClosedTradeCount: closedSpot.length,
        });
        saveBotRuntime(nextRt);
        const res = await fetch('/api/binance-bot/runtime-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'START',
            botId: 'real_spot',
            schedule: prevRt.schedule,
          }),
        }).catch(() => null);
        if (res && res.ok) {
          const json = (await res.json().catch(() => null)) as {
            ok?: boolean;
            real_spot?: BotRunRuntimeState;
          } | null;
          if (json?.ok && json.real_spot) {
            saveBotRuntime(json.real_spot);
          }
        }
        refreshGlobalRuntimes();
        setStatusNotice('Real Spot Bot activated — scanning Binance Spot pairs & Paper-Dip discounts.');
      }
    } finally {
      setTogglingQuickBot(null);
    }
  };

  const handleQuickToggleRealFutures = async () => {
    setTogglingQuickBot('real_futures');
    try {
      const currentlyRunning = globalRuntimes.real_futures.isRunning;
      const loadFutLifecycle = (): BotLifecycleState => {
        try {
          const raw = window.localStorage.getItem(FUTURES_LIFECYCLE_STORAGE_KEY);
          if (!raw) return INITIAL_BOT_LIFECYCLE_STATE;
          return JSON.parse(raw) as BotLifecycleState;
        } catch {
          return INITIAL_BOT_LIFECYCLE_STATE;
        }
      };
      if (currentlyRunning) {
        const reason = 'Real Futures Scalper stopped from Quick Controls Bar';
        const nextLc = recordBotLifecycleEvent(loadFutLifecycle(), 'STOPPED', 'binance_live_spot', reason);
        try {
          window.localStorage.setItem(FUTURES_LIFECYCLE_STORAGE_KEY, JSON.stringify(nextLc));
        } catch {
          // Ignore storage error
        }
        const stoppedRt = stopBotRunSession({
          prev: loadSavedBotRuntime('real_futures'),
          reason,
        });
        saveBotRuntime(stoppedRt);
        await fetch('/api/binance-bot/runtime-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'STOP', botId: 'real_futures', reason }),
        }).catch(() => null);
        refreshGlobalRuntimes();
        setStatusNotice('Real Futures Scalper stopped. Exchange SL/TP orders remain active.');
      } else {
        const reason = 'Started Real Futures Scalper from Quick Controls Bar';
        const nextLc = recordBotLifecycleEvent(loadFutLifecycle(), 'STARTED', 'binance_live_spot', reason);
        try {
          window.localStorage.setItem(FUTURES_LIFECYCLE_STORAGE_KEY, JSON.stringify(nextLc));
        } catch {
          // Ignore storage error
        }
        const prevRt = loadSavedBotRuntime('real_futures');
        const startedRt = startBotRunSession({
          prev: prevRt,
          currentRealizedPnlUsdt: 0,
          currentClosedTradeCount: 0,
        });
        saveBotRuntime(startedRt);
        const res = await fetch('/api/binance-bot/runtime-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'START',
            botId: 'real_futures',
            schedule: prevRt.schedule,
          }),
        }).catch(() => null);
        if (res && res.ok) {
          const json = (await res.json().catch(() => null)) as {
            ok?: boolean;
            real_futures?: BotRunRuntimeState;
          } | null;
          if (json?.ok && json.real_futures) {
            saveBotRuntime(json.real_futures);
          }
        }
        refreshGlobalRuntimes();
        setStatusNotice('Real Futures Scalper activated — monitoring 1m setups, Break-Even & Paper-Dip Scout.');
      }
    } finally {
      setTogglingQuickBot(null);
    }
  };

  const handleQuickTogglePaperSpot = () => {
    if (!requirePaidOrTrialAccess('Paper Spot Autopilot')) return;
    if (botState.isRunning) {
      handleToggleAutopilot();
      return;
    }
    executeStartPaperSpotBot(Boolean(botState.config.disableStopLossHoldMode));
    refreshGlobalRuntimes();
  };

  const handleQuickTogglePaperFutures = () => {
    const prevRt = loadSavedBotRuntime('paper_futures');
    if (prevRt.isRunning) {
      const stoppedRt = stopBotRunSession({
        prev: prevRt,
        reason: 'Paper Futures Autopilot paused from Quick Controls Bar',
      });
      saveBotRuntime(stoppedRt);
      refreshGlobalRuntimes();
      setStatusNotice('Paper Futures Autopilot paused.');
    } else {
      const startedRt = startBotRunSession({
        prev: prevRt,
        currentRealizedPnlUsdt: 0,
        currentClosedTradeCount: 0,
      });
      saveBotRuntime(startedRt);
      refreshGlobalRuntimes();
      setStatusNotice('Paper Futures Autopilot started ($10k virtual USDT · 0 real risk).');
    }
  };

  const executeStartPaperSpotBot = (disableSlMode: boolean) => {
    setShowPaperStartSlModal(false);
    const updatedConfig: BinanceBotConfig = {
      ...botState.config,
      disableStopLossHoldMode: disableSlMode,
      ...(disableSlMode ? { dcaEnabled: true, blueChipOnlyNoSl: true } : {}),
    };
    const configuredState: BinanceBotState = {
      ...botState,
      config: updatedConfig,
    };

    const realizedPnl = configuredState.closedTrades.reduce(
      (acc, t) => acc + (Number(t.realizedPnlUsdt) || 0),
      0
    );
    const startedRt = startBotRunSession({
      prev: paperSpotRuntime,
      currentRealizedPnlUsdt: realizedPnl,
      currentClosedTradeCount: configuredState.closedTrades.length,
      currentConsecutiveSl: countRecentConsecutiveLosses(
        configuredState.closedTrades.map((t) => Number(t.realizedPnlUsdt) || 0)
      ),
    });
    setPaperSpotRuntime(startedRt);
    saveBotRuntime(startedRt);

    // Start in 3-cycle Market Trend Analysis Warmup — NEVER blind-fire instant correlated trades on click!
    const startedState = startBinanceSpotAutopilot(configuredState, SPOT_BOT_WARMUP_CYCLES);
    const { nextState, summaryNote } = runBinanceBotCycle(
      startedState,
      marketAssets,
      baseCurrency,
      {
        autoDeployNew: true,
        requireLiveFeed: true,
        isLiveMarketFeed,
      }
    );
    setBotState(nextState);
    const modeLabel = disableSlMode
      ? 'Long-Term Zero-Loss Hold (SL Disabled · TP-Only + Dip DCA)'
      : 'Short-Term Mode (Stop-Loss ON)';
    setStatusNotice(`Paper Autopilot started [${modeLabel}] — ${summaryNote}`);
  };

  const handleToggleAutopilot = () => {
    if (!requirePaidOrTrialAccess('Binance AI Autopilot')) return;

    if (botState.isRunning) {
      const stoppedRt = stopBotRunSession({
        prev: paperSpotRuntime,
        reason: 'Paper Spot Autopilot paused manually',
      });
      setPaperSpotRuntime(stoppedRt);
      saveBotRuntime(stoppedRt);
      setBotState((prev) => ({ ...prev, isRunning: false, warmupCyclesRemaining: 0 }));
      setStatusNotice(
        'Paper Simulator paused. All paper stop-loss and break-even rules remain intact.'
      );
      return;
    }

    setShowPaperStartSlModal(true);
  };

  const handleRunManualCycle = () => {
    if (!requirePaidOrTrialAccess('AI Scan Cycle')) return;
    const { nextState, summaryNote } = runBinanceBotCycle(
      botState,
      marketAssets,
      baseCurrency,
      {
        autoDeployNew: true,
        requireLiveFeed: true,
        isLiveMarketFeed,
      }
    );
    setBotState(nextState);
    setStatusNotice(summaryNote);
  };

  const handleDeploySinglePlan = (plan: BinanceBotTradePlan) => {
    if (!requirePaidOrTrialAccess(`${plan.pair} Bot Deployment`)) return;
    if (!isLiveMarketFeed) {
      setStatusNotice(
        'Waiting for live market prices to finish syncing before opening Paper Spot trades (prevents baseline price-gap artifacts).'
      );
      return;
    }
    const { nextState, opened, message } = openBinanceBotPosition(botState, plan);
    setBotState(nextState);
    setStatusNotice(message);
    if (opened) {
      setActiveSubTab('positions');
    }
  };

  const handleClosePosition = (positionId: string) => {
    const target = botState.positions.find((p) => p.id === positionId);
    const liveAsset = target
      ? marketAssets.find((a) => a.symbol.toUpperCase() === target.symbol.toUpperCase())
      : undefined;
    const nextState = closeBinanceBotPositionManual(
      botState,
      positionId,
      liveAsset?.price
    );
    setBotState(nextState);
    if (target) {
      setStatusNotice(`Closed ${target.pair} paper position and returned proceeds to virtual USDT vault.`);
    }
  };

  const handleLockPaperSpotBreakEven = (positionId: string): { ok: boolean; message: string } => {
    const check = lockPaperSpotBreakEven(botState, positionId);
    if (check.updated) {
      setBotState((prev) => lockPaperSpotBreakEven(prev, positionId).nextState);
    }
    setStatusNotice(check.message);
    return { ok: check.updated, message: check.message };
  };

  const handleUpdatePaperSpotTargets = (
    positionId: string,
    patch: { stopLossPrice?: number; takeProfitPrice?: number }
  ): { ok: boolean; message: string } => {
    const check = updatePaperSpotTargets(botState, positionId, patch);
    if (check.updated) {
      setBotState((prev) => updatePaperSpotTargets(prev, positionId, patch).nextState);
    }
    setStatusNotice(check.message);
    return { ok: check.updated, message: check.message };
  };

  const handleJumpToManageDesk = React.useCallback(
    (desk: BotWorkspaceDesk) => {
      const targetSubTab: BotSubTab =
        desk === 'futures_paper'
          ? 'fp_positions'
          : desk === 'live'
            ? 'live_monitor'
            : desk === 'futures_scalp'
              ? 'futures_monitor'
              : 'positions';
      const targetTestId =
        desk === 'futures_paper'
          ? 'futures-paper-positions-tab'
          : desk === 'live'
            ? 'binance-live-monitor-panel'
            : desk === 'futures_scalp'
              ? 'binance-futures-scalp-panel'
              : 'binance-bot-positions-panel';

      if (desk !== currentDesk) {
        setInternalDesk(desk);
        onChangeDesk?.(desk);
      }
      setActiveSubTab(targetSubTab);

      window.setTimeout(() => {
        const el = document.querySelector(`[data-testid="${targetTestId}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 110);
    },
    [currentDesk, onChangeDesk]
  );

  const handleEmergencyShield = () => {
    const { nextState, message } = emergencyExitAllToUsdt(botState, marketAssets);
    setBotState(nextState);
    setStatusNotice(message);
    setActiveSubTab('log');
  };

  const handleRunStressScenario = (scenario: BinanceBotScenarioId) => {
    if (!requirePaidOrTrialAccess('All-Weather Stress Test')) return;
    const { nextState, report } = simulateBinanceScenarioShock(
      botState,
      marketAssets,
      scenario,
      baseCurrency
    );
    setBotState(nextState);
    setStatusNotice(report);
    setActiveSubTab('positions');
  };

  const handleChangePaperSpotAccountSize = (nextAmountUsdt: number) => {
    const safeTarget = sanitizePaperAccountSize(nextAmountUsdt, botState.config.startingCapitalUsdt);
    const result = computePaperAccountAdjustment({
      currentStartingUsdt: botState.config.startingCapitalUsdt,
      currentFreeBalanceUsdt: botState.availableUsdt,
      targetStartingUsdt: safeTarget,
      openPositionsCount: botState.positions.length,
      closedTradesCount: botState.closedTrades.length,
    });
    if (!result.ok) {
      setStatusNotice(result.message);
      return;
    }
    setBotState((prev) => {
      const inner = computePaperAccountAdjustment({
        currentStartingUsdt: prev.config.startingCapitalUsdt,
        currentFreeBalanceUsdt: prev.availableUsdt,
        targetStartingUsdt: safeTarget,
        openPositionsCount: prev.positions.length,
        closedTradesCount: prev.closedTrades.length,
      });
      if (!inner.ok) return prev;
      if (prev.positions.length === 0 && prev.closedTrades.length === 0) {
        return createInitialBinanceBotState({
          ...prev.config,
          startingCapitalUsdt: inner.nextStartingUsdt,
        });
      }
      return {
        ...prev,
        availableUsdt: inner.nextFreeBalanceUsdt,
        config: {
          ...prev.config,
          startingCapitalUsdt: inner.nextStartingUsdt,
        },
      };
    });
    setStatusNotice(result.message);
  };

  const handleUpdateConfig = (patch: Partial<BinanceBotConfig>) => {
    if (patch.startingCapitalUsdt !== undefined) {
      const rest = { ...patch };
      delete rest.startingCapitalUsdt;
      if (Object.keys(rest).length > 0) {
        setBotState((prev) => ({ ...prev, config: { ...prev.config, ...rest } }));
      }
      handleChangePaperSpotAccountSize(patch.startingCapitalUsdt);
      return;
    }
    setBotState((prev) => ({
      ...prev,
      config: { ...prev.config, ...patch },
    }));
    setStatusNotice('Capital protection guardrails updated.');
  };

  const handleApplyPaperSpotToReal = async () => {
    const result = persistPaperSpotToRealAccountSettings(botState.config, userId);
    setAppliedPaperSpotToRealDone(true);
    window.setTimeout(() => setAppliedPaperSpotToRealDone(false), 3500);
    setStatusNotice(result.summaryText);
    if (userId) {
      void syncAccountBotSettings(userId, result.savedRecord);
    }
    await fetch('/api/binance-bot/live/automation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result.nextConfig),
    }).catch(() => null);
  };

  const handleResetBot = () => {
    if (botState.closedTrades.length > 0) {
      const resetAtIso = new Date().toISOString();
      const closedRecords = normalizePaperSpotToPnlRecords(botState.closedTrades, []);
      const updatedArchive = archiveClosedProfitRecordsLocally('paper_spot', closedRecords, {
        markArchivedOnReset: true,
        resetAtIso,
      });
      setArchivedPaperSpotHistory(updatedArchive);
      void pushProfitArchiveToServer('paper_spot', closedRecords, resetAtIso);
    }
    const fresh = createInitialBinanceBotState(botState.config);
    setBotState(fresh);
    setStatusNotice(
      `Paper Bot reset to $${fresh.config.startingCapitalUsdt.toLocaleString()} USDT with ${fresh.config.usdtSafetyVaultPct}% protected safety vault. Past closed trades & profit history stay safely preserved in Lifetime / Reset Archive.`
    );
  };

  const handleOpenBinancePair = (plan: BinanceBotTradePlan) => {
    if (onOpenExternalInApp) {
      onOpenExternalInApp(plan.binanceTradeUrl, `Binance Spot · ${plan.pair}`);
    } else {
      window.open(plan.binanceTradeUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const fmtDisplayCurrency = (usdAmount: number) =>
    formatMoney(convertCurrency(usdAmount, 'USD', baseCurrency), baseCurrency);

  const approvedCount = tradePlans.filter((p) => p.gateApproved).length;
  const blockedCount = tradePlans.length - approvedCount;
  const realLiveTrades = React.useMemo(
    () =>
      liveTrades.filter(
        (t) =>
          t.executionMode === 'binance_live_spot' || t.executionMode === 'binance_test_order'
      ),
    [liveTrades]
  );
  const realSpotPnlRecords = React.useMemo(
    () => normalizeSpotLedgerToPnlRecords(realLiveTrades),
    [realLiveTrades]
  );
  const paperSpotPnlRecords = React.useMemo(
    () => normalizePaperSpotToPnlRecords(botState.closedTrades, botState.positions),
    [botState.closedTrades, botState.positions]
  );

  const paperSpotLearningBrain = React.useMemo(
    () => buildBotLearningBrain(paperSpotPnlRecords),
    [paperSpotPnlRecords]
  );

  // Automatic zero-click sync for Paper Spot + any existing Paper Futures local state to server
  React.useEffect(() => {
    void syncStoredPaperBotsFromLocalStorage();
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void pushPaperBotSnapshotIfChanged(buildPaperSpotSnapshotPayload(botState));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [botState]);

  const isRealWorkspace = effectiveMode === 'real';

  return (
    <section
      id="binance-smart-ai-bot"
      data-testid="binance-smart-ai-bot"
      data-bot-workspace-mode={effectiveMode}
      aria-label={
        isRealWorkspace
          ? 'Real Bot — Live Binance Pro Trading Workspace'
          : `Paper Bot — ${formatFullPaperAccount(botState.config.startingCapitalUsdt)} Practice Trading Workspace`
      }
      className={`relative overflow-hidden rounded-2xl border p-4 sm:p-6 space-y-5 transition-colors ${
        isRealWorkspace
          ? 'border-amber-500/45 bg-gradient-to-b from-[#FFFDF7] via-white to-[#FBF8EE] dark:from-[#0E1426] dark:via-[#0A101E] dark:to-[#070B16] shadow-[0_10px_36px_rgba(212,175,55,0.10)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.50)]'
          : 'border-sky-500/35 bg-gradient-to-b from-[#F7FBFF] via-white to-[#F3F8FF] dark:from-[#09152A] dark:via-[#081122] dark:to-[#060D1A] shadow-[0_10px_32px_rgba(14,165,233,0.08)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)]'
      }`}
    >
      {/* Top Signature Accent Hairline */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2.5px] ${
          isRealWorkspace
            ? 'bg-gradient-to-r from-[#B8860B] via-[#F5D06F] to-emerald-500'
            : 'bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500'
        }`}
      />

      {/* BAND 1: DEDICATED MODE HEADER & MIRRORED 2-DESK SWITCHER (SPOT | FUTURES) */}
      <div
        data-testid="bot-workspace-desk-switcher"
        className={`pb-4 border-b space-y-3.5 ${
          isRealWorkspace
            ? 'border-amber-500/25 dark:border-amber-500/20'
            : 'border-sky-500/25 dark:border-sky-500/20'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isRealWorkspace
                  ? 'border-amber-500/50 bg-gradient-to-br from-amber-400/25 via-amber-500/15 to-emerald-500/15 text-amber-700 dark:text-[#F5D06F] shadow-[0_0_20px_rgba(212,175,55,0.18)]'
                  : 'border-sky-500/45 bg-gradient-to-br from-sky-400/20 via-blue-500/15 to-indigo-500/15 text-sky-700 dark:text-sky-300 shadow-[0_0_18px_rgba(14,165,233,0.15)]'
              }`}
            >
              {isRealWorkspace ? (
                <Crown className="w-5 h-5" />
              ) : (
                <FlaskConical className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2
                  data-testid="bot-workspace-hero-title"
                  className={`text-base sm:text-lg font-display font-extrabold tracking-tight ${
                    isRealWorkspace
                      ? 'text-slate-900 dark:text-[#FDF6E3]'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {isRealWorkspace
                    ? 'Real Bot · Live Binance Desk'
                    : `Paper Bot · ${formatFullPaperAccount(botState.config.startingCapitalUsdt)} Practice Desk`}
                </h2>
                <InfoGuideButton
                  title={isRealWorkspace ? 'Real Live Binance Bot' : 'Paper Practice Simulator'}
                  summary={
                    isRealWorkspace
                      ? 'Trades real USDT on your own Binance account via Spot/Futures API with Withdrawals OFF and a 30% Safety Vault.'
                      : `Simulates trades on live Binance prices using ${formatFullPaperAccount(botState.config.startingCapitalUsdt)} virtual USDT (adjustable up to $10M) with identical strategy controls.`
                  }
                  points={[
                    'Every setting you change auto-saves permanently to your account.',
                    'Multi-user smart staggered entry avoids identical crowd fills.',
                  ]}
                />
                <span
                  className={`text-[11px] font-mono-num font-bold ${
                    isRealWorkspace
                      ? 'text-amber-700 dark:text-[#F5D06F]'
                      : 'text-sky-700 dark:text-sky-300'
                  }`}
                >
                  {isRealWorkspace
                    ? 'LIVE USDT · PRO'
                    : '$0 RISK · 1:1 MIRROR'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                {isRealWorkspace
                  ? 'API Guarded · Withdrawals OFF · 30% Safety Vault'
                  : 'Live Binance prices · Exact Real Bot controls · $0 real risk'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="bot-switch-mirror-mode-btn"
            onClick={() => setCurrentDesk(resolveMirroredDesk(currentDesk))}
            className={`h-9 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all shrink-0 ${
              isRealWorkspace
                ? 'border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300'
                : 'border-amber-500/50 bg-gradient-to-r from-amber-500/15 to-emerald-500/15 hover:from-amber-500/25 hover:to-emerald-500/25 text-amber-800 dark:text-[#F5D06F]'
            }`}
          >
            {isRealWorkspace ? (
              <>
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Practice in Paper Bot</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <Crown className="w-3.5 h-3.5" />
                <span>Trade in Real Bot</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        {/* 1:1 IDENTICAL 2-CARD MARKET SWITCHER (SPOT DESK | FUTURES DESK) */}
        {(() => {
          const isRealSpotRunning = lifecycle.isActive || globalRuntimes.real_spot.isRunning;
          const isRealFuturesRunning = globalRuntimes.real_futures.isRunning;
          const isPaperSpotRunning = botState.isRunning || globalRuntimes.paper_spot.isRunning;
          const isPaperFuturesRunning = globalRuntimes.paper_futures.isRunning;

          const realSpotStatus = getBotDeskRunStatusBadge(
            isRealSpotRunning,
            currentDesk === 'live'
          );
          const realFuturesStatus = getBotDeskRunStatusBadge(
            isRealFuturesRunning,
            currentDesk === 'futures_scalp'
          );
          const paperSpotStatus = getBotDeskRunStatusBadge(
            isPaperSpotRunning,
            currentDesk === 'paper'
          );
          const paperFuturesStatus = getBotDeskRunStatusBadge(
            isPaperFuturesRunning,
            currentDesk === 'futures_paper'
          );

          const renderRunStateChip = (running: boolean, testId: string) => (
            <span
              data-testid={testId}
              className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded border whitespace-nowrap shrink-0 ${
                running
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'
              }`}
            >
              {running ? 'Running' : 'Stopped'}
            </span>
          );

          return isRealWorkspace ? (
            <div
              data-testid="bot-desk-group-real"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <button
                type="button"
                data-testid="bot-desk-live-btn"
                aria-pressed={currentDesk === 'live'}
                onClick={() => setCurrentDesk('live')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2.5 ${
                  currentDesk === 'live'
                    ? 'border-amber-500/70 bg-gradient-to-br from-emerald-500/14 via-amber-500/8 to-transparent dark:from-emerald-500/18 dark:via-[#D4AF37]/12 dark:to-[#0A1120] ring-1 ring-amber-400/35 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#091020] hover:border-amber-500/45'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">REAL LIVE SPOT</span>
                  </div>
                  <p className="text-sm font-display font-extrabold text-slate-900 dark:text-white">
                    Spot USDT Desk
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    1x Spot · 30% Safety Vault · Withdrawals OFF · Auto-Take-Profit.
                  </p>
                </div>
                <div
                  className="flex items-center gap-1.5 shrink-0"
                  aria-label={realSpotStatus.ariaStatusLabel}
                >
                  {renderRunStateChip(realSpotStatus.isRunning, 'bot-desk-live-run-status')}
                  {realSpotStatus.showActiveBadge && (
                    <span className="text-[10px] font-mono-num font-extrabold px-2 py-0.5 rounded bg-gradient-to-r from-[#D4AF37] to-emerald-500 text-slate-950 whitespace-nowrap shrink-0">
                      ACTIVE
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                data-testid="bot-desk-futures-btn"
                aria-pressed={currentDesk === 'futures_scalp'}
                onClick={() => setCurrentDesk('futures_scalp')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2.5 ${
                  currentDesk === 'futures_scalp'
                    ? 'border-amber-500 bg-gradient-to-br from-amber-500/18 via-amber-500/8 to-transparent dark:from-[#D4AF37]/20 dark:via-amber-500/10 dark:to-[#0A1120] ring-1 ring-amber-400/45 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#091020] hover:border-amber-500/45'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-700 dark:text-[#F5D06F]">
                    <Flame className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">REAL FUTURES SCALP</span>
                  </div>
                  <p className="text-sm font-display font-extrabold text-slate-900 dark:text-white">
                    USDT-M 1m Scalper
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    3x Isolated · Fee-Cleared BE · 0.24% Peak Trail · Live Margin.
                  </p>
                </div>
                <div
                  className="flex items-center gap-1.5 shrink-0"
                  aria-label={realFuturesStatus.ariaStatusLabel}
                >
                  {renderRunStateChip(realFuturesStatus.isRunning, 'bot-desk-futures-run-status')}
                  {realFuturesStatus.showActiveBadge && (
                    <span className="text-[10px] font-mono-num font-extrabold px-2 py-0.5 rounded bg-gradient-to-r from-[#D4AF37] to-amber-400 text-slate-950 whitespace-nowrap shrink-0">
                      ACTIVE
                    </span>
                  )}
                </div>
              </button>
            </div>
          ) : (
            <div
              data-testid="bot-desk-group-paper"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <button
                type="button"
                data-testid="bot-desk-paper-btn"
                aria-pressed={currentDesk === 'paper'}
                onClick={() => setCurrentDesk('paper')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2.5 ${
                  currentDesk === 'paper'
                    ? 'border-sky-500 bg-gradient-to-br from-sky-500/16 via-blue-500/8 to-transparent dark:from-sky-500/20 dark:via-blue-500/10 dark:to-[#081224] ring-1 ring-sky-400/40 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#091020] hover:border-sky-500/45'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-sky-700 dark:text-sky-400">
                    <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">PAPER SPOT SIM</span>
                  </div>
                  <p className="text-sm font-display font-extrabold text-slate-900 dark:text-white">
                    Spot {formatCompactPaperAccount(botState.config.startingCapitalUsdt)} Practice
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    1x Spot · Crash Stress Tests · Same 7-layer rules ($0 risk).
                  </p>
                </div>
                <div
                  className="flex items-center gap-1.5 shrink-0"
                  aria-label={paperSpotStatus.ariaStatusLabel}
                >
                  {renderRunStateChip(paperSpotStatus.isRunning, 'bot-desk-paper-run-status')}
                  {paperSpotStatus.showActiveBadge && (
                    <span className="text-[10px] font-mono-num font-extrabold px-2 py-0.5 rounded bg-sky-600 text-white whitespace-nowrap shrink-0">
                      ACTIVE
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                data-testid="bot-desk-futures-paper-btn"
                aria-pressed={currentDesk === 'futures_paper'}
                onClick={() => setCurrentDesk('futures_paper')}
                className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2.5 ${
                  currentDesk === 'futures_paper'
                    ? 'border-indigo-500 bg-gradient-to-br from-indigo-500/18 via-sky-500/8 to-transparent dark:from-indigo-500/22 dark:via-sky-500/10 dark:to-[#081224] ring-1 ring-indigo-400/40 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#091020] hover:border-indigo-500/45'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                    <Flame className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">PAPER FUTURES SCALP</span>
                  </div>
                  <p className="text-sm font-display font-extrabold text-slate-900 dark:text-white">
                    Futures Practice Desk
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    3x Isolated · Live 1m prices · Fee-Cleared BE &amp; Peak Trail sim.
                  </p>
                </div>
                <div
                  className="flex items-center gap-1.5 shrink-0"
                  aria-label={paperFuturesStatus.ariaStatusLabel}
                >
                  {renderRunStateChip(
                    paperFuturesStatus.isRunning,
                    'bot-desk-futures-paper-run-status'
                  )}
                  {paperFuturesStatus.showActiveBadge && (
                    <span className="text-[10px] font-mono-num font-extrabold px-2 py-0.5 rounded bg-indigo-600 text-white whitespace-nowrap shrink-0">
                      ACTIVE
                    </span>
                  )}
                </div>
              </button>
            </div>
          );
        })()}

        {/* QUICK BOT ACTIVATION & BINANCE IP WHITELIST BAR (RIGHT BELOW DESK BUTTONS — ZERO SCROLLING NEEDED) */}
        {isRealWorkspace ? (
          <div
            data-testid="quick-bot-activation-ip-bar"
            className="p-3 sm:p-3.5 rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-500/8 via-white/95 to-emerald-500/8 dark:from-[#0C1528] dark:via-[#091224] dark:to-[#091826] grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch"
          >
            {/* Left: 1-Click Real Spot & Real Futures Activate / Stop */}
            <div className="xl:col-span-5 flex flex-col justify-between gap-2 pb-2.5 xl:pb-0 xl:pr-3 border-b xl:border-b-0 xl:border-r border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-white">
                  <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Activate Real Bots (1-Click)</span>
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {Number(lifecycle.isActive || globalRuntimes.real_spot.isRunning) +
                    Number(globalRuntimes.real_futures.isRunning)}
                  /2 Active
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(() => {
                  const isSpotOn = lifecycle.isActive || globalRuntimes.real_spot.isRunning;
                  const isFutOn = globalRuntimes.real_futures.isRunning;
                  return (
                    <>
                      <button
                        type="button"
                        data-testid="quick-toggle-real-spot-btn"
                        disabled={togglingQuickBot === 'real_spot'}
                        onClick={() => void handleQuickToggleRealSpot()}
                        className={`h-10 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-60 ${
                          isSpotOn
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {togglingQuickBot === 'real_spot' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : isSpotOn ? (
                          <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        )}
                        <span className="truncate">
                          {isSpotOn ? 'Running · Stop Spot' : 'Start Real Spot Bot'}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="quick-toggle-real-futures-btn"
                        disabled={togglingQuickBot === 'real_futures'}
                        onClick={() => void handleQuickToggleRealFutures()}
                        className={`h-10 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-60 ${
                          isFutOn
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-amber-600 hover:bg-amber-700 text-white'
                        }`}
                      >
                        {togglingQuickBot === 'real_futures' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : isFutOn ? (
                          <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        )}
                        <span className="truncate">
                          {isFutOn ? 'Running · Stop Futures' : 'Start Futures Bot'}
                        </span>
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Right: Instant Server Outbound IP, Copy Binance List, Static Proxy & API Check */}
            <div className="xl:col-span-7 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-bold text-slate-900 dark:text-white">
                    Binance Server IP:
                  </span>
                  <span
                    data-testid="quick-server-ip-value"
                    className="font-mono-num text-xs sm:text-sm font-extrabold text-emerald-700 dark:text-emerald-400"
                  >
                    {loadingQuickIp
                      ? 'Detecting...'
                      : quickOutboundIp?.ip || 'Tap Refresh IP'}
                  </span>
                  <span
                    data-testid="quick-ip-mode-label"
                    className={`text-[11px] font-mono-num font-bold ${
                      quickOutboundIp?.staticProxyEnabled
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    ·{' '}
                    {quickOutboundIp?.staticProxyEnabled
                      ? `Static Proxy Active${quickOutboundIp.staticProxyHost ? ` (${quickOutboundIp.staticProxyHost})` : ''}`
                      : 'Dynamic Cloud IP'}
                  </span>
                </div>

                {quickApiCheckNote && (
                  <span
                    data-testid="quick-api-check-note"
                    className={`text-[11px] font-semibold truncate max-w-full ${
                      quickApiCheckNote.ok
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {quickApiCheckNote.text}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {quickOutboundIp?.ip && (
                  <button
                    type="button"
                    data-testid="quick-copy-ip-btn"
                    onClick={() => void handleQuickCopyText(quickOutboundIp.ip!, 'ip')}
                    className="h-9 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                  >
                    {copiedQuickToken === 'ip' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedQuickToken === 'ip' ? 'IP Copied' : `Copy ${quickOutboundIp.ip}`}
                    </span>
                  </button>
                )}

                {quickRecentIps.length > 0 && (
                  <button
                    type="button"
                    data-testid="quick-copy-ip-list-btn"
                    onClick={() =>
                      void handleQuickCopyText(
                        formatBinanceTrustedIpList(quickRecentIps),
                        'ip_list'
                      )
                    }
                    className="h-9 px-2.5 rounded-lg border border-emerald-500/45 bg-white dark:bg-[#0B1222] hover:border-emerald-500 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 transition-colors"
                  >
                    {copiedQuickToken === 'ip_list' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedQuickToken === 'ip_list'
                        ? `Copied ${quickRecentIps.length} IPs`
                        : `Copy Binance List (${quickRecentIps.length}/20)`}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="quick-refresh-ip-btn"
                  disabled={loadingQuickIp}
                  onClick={() => void fetchQuickOutboundIp(true)}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:border-emerald-500/50 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingQuickIp ? 'animate-spin' : ''}`} />
                  <span>Refresh IP</span>
                </button>

                <button
                  type="button"
                  data-testid="quick-verify-api-btn"
                  disabled={verifyingQuickApi}
                  onClick={() => void handleQuickVerifyBinanceApi()}
                  className="h-9 px-2.5 rounded-lg border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] font-bold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1 disabled:opacity-50"
                >
                  {verifyingQuickApi ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span>Verify API</span>
                </button>

                <button
                  type="button"
                  data-testid="quick-open-ip-setup-btn"
                  onClick={() => handleQuickJumpToIpSetup()}
                  className="h-9 px-2.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-[11px] font-bold text-sky-800 dark:text-sky-300 inline-flex items-center gap-1 transition-colors"
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>Static Proxy &amp; Keys</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            data-testid="quick-paper-bot-activation-bar"
            className="p-3 rounded-xl border border-sky-500/35 bg-sky-500/8 flex flex-col md:flex-row md:items-center justify-between gap-2.5"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Zap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="font-extrabold text-slate-900 dark:text-white">
                Activate Paper Bots ($0 Risk):
              </span>
              <span className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                Paper trades automatically scout dips for your Real Bot too.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="quick-toggle-paper-spot-btn"
                onClick={handleQuickTogglePaperSpot}
                className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  botState.isRunning || globalRuntimes.paper_spot.isRunning
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                    : 'bg-sky-600 hover:bg-sky-700 text-white'
                }`}
              >
                {botState.isRunning || globalRuntimes.paper_spot.isRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause Paper Spot</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Paper Spot</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="quick-toggle-paper-futures-btn"
                onClick={handleQuickTogglePaperFutures}
                className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  globalRuntimes.paper_futures.isRunning
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                }`}
              >
                {globalRuntimes.paper_futures.isRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause Paper Futures</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Paper Futures</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="quick-switch-real-ip-btn"
                onClick={() => {
                  const target =
                    currentDesk === 'futures_paper' ? 'futures_setup' : 'live_setup';
                  handleQuickJumpToIpSetup(target);
                }}
                className="h-9 px-3 rounded-lg border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-bold text-amber-800 dark:text-[#F5D06F] inline-flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Real IP &amp; Keys</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Prominent 1-Click Futures Function Menu (Filter Modes · 6-Question Quiz · 3-Mode Arena) */}
        <div
          data-testid="futures-tools-quick-menu"
          className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>Futures Function Menu:</span>
            <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 hidden sm:inline">
              (Opens Futures Desk &amp; jumps straight to control)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="quick-menu-futures-filter-btn"
              onClick={() => jumpToFuturesTool('filter')}
              className="h-8 px-3 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-800 dark:text-sky-200 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>3-Level Filter &amp; Risk Warning</span>
            </button>
            <button
              type="button"
              data-testid="quick-menu-futures-quiz-btn"
              onClick={() => jumpToFuturesTool('quiz')}
              className="h-8 px-3 rounded-lg border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-800 dark:text-teal-200 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>6-Question Mode Fit Quiz</span>
            </button>
            <button
              type="button"
              data-testid="quick-menu-futures-arena-btn"
              onClick={() => jumpToFuturesTool('arena')}
              className="h-8 px-3 rounded-lg border border-indigo-500/45 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200 text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>3-Mode Parallel Arena ($10k × 3)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Time-Gated Binance December Tournament Promo for Paper Bot Users (Auto-hides after 31 Dec 2026) */}
      {!isRealWorkspace && <BinanceDecemberPromoCard variant="compact" isAppAdmin={isAppAdmin} />}

      {/* BAND 2: AUTOMATIC DAILY PROFIT & AI BRAIN REPORT (SCOPED TO ACTIVE MODE & DESK) */}
      <BotAutoDailyReportCard
        mode={effectiveMode}
        activeDesk={currentDesk}
        onSelectDesk={setCurrentDesk}
      />

      {/* BAND 3: DEDICATED REAL-TIME OPEN TRADES HUB (MIRRORED 1:1 BETWEEN REAL & PAPER) */}
      {isRealWorkspace ? (
        <RealOpenTradesSection
          activeDesk={currentDesk}
          onSelectDesk={setCurrentDesk}
          onJumpToDeskControls={handleJumpToManageDesk}
        />
      ) : (
        <PaperOpenTradesSection
          activeDesk={currentDesk}
          onSelectDesk={setCurrentDesk}
          paperSpotPositions={botState.positions}
          onClosePaperSpotPosition={handleClosePosition}
          onLockPaperSpotBreakEven={handleLockPaperSpotBreakEven}
          onUpdatePaperSpotTargets={handleUpdatePaperSpotTargets}
          onJumpToDeskControls={handleJumpToManageDesk}
        />
      )}

      {/* BAND 3A: CLOSED TRADES HISTORY & DETAILED ANALYSIS (LAST 24 HRS DEFAULT + DURATION SELECTOR) */}
      <ClosedTradesHistoryCard
        mode={effectiveMode}
        activeDesk={currentDesk}
        onSelectDesk={setCurrentDesk}
      />

      {/* BAND 3B: SHIKARI 24/7 ALL-BINANCE RALLY & CRASH HUNTER RADAR (MIRRORED 1:1 BETWEEN REAL & PAPER) */}
      <RallyHunterRadarCard key={effectiveMode} mode={effectiveMode} onSelectDesk={setCurrentDesk} />

      {/* BAND 4: ACTIVE BOTS MONITOR & 1-CLICK EMERGENCY STOP STRIP (SCOPED BY MODE) */}
      {(() => {
        const deskMap: Record<ManagedBotId, BotWorkspaceDesk> = {
          real_spot: 'live',
          real_futures: 'futures_scalp',
          paper_spot: 'paper',
          paper_futures: 'futures_paper',
        };
        const liveRunningFlags: Record<ManagedBotId, boolean> = {
          real_spot: lifecycle.isActive || globalRuntimes.real_spot.isRunning,
          real_futures: globalRuntimes.real_futures.isRunning,
          paper_spot: botState.isRunning || globalRuntimes.paper_spot.isRunning,
          paper_futures: globalRuntimes.paper_futures.isRunning,
        };
        const candidateIds: ManagedBotId[] = isRealWorkspace
          ? ['real_spot', 'real_futures']
          : ['paper_spot', 'paper_futures'];
        const activeBotIds = candidateIds.filter((id) => liveRunningFlags[id]);

        if (activeBotIds.length === 0) return null;

        return (
          <div
            data-testid="global-active-bots-bar"
            className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
              isRealWorkspace
                ? 'border-amber-500/40 bg-gradient-to-r from-amber-500/10 to-emerald-500/10'
                : 'border-sky-500/35 bg-sky-500/10'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 font-extrabold ${
                  isRealWorkspace
                    ? 'text-amber-800 dark:text-[#F5D06F]'
                    : 'text-sky-800 dark:text-sky-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full animate-pulse ${
                    isRealWorkspace ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                />
                <span>
                  {activeBotIds.length} {isRealWorkspace ? 'Real' : 'Paper'} Bot
                  {activeBotIds.length === 1 ? '' : 's'} Running:
                </span>
              </span>
              {activeBotIds.map((id) => {
                const rt = id === 'paper_spot' ? paperSpotRuntime : globalRuntimes[id];
                const remMs =
                  rt.schedule.runMode === 'timed' && rt.session?.expiresAtIso
                    ? Math.max(0, Date.parse(rt.session.expiresAtIso) - Date.now())
                    : null;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`global-running-badge-${id}`}
                    onClick={() => setCurrentDesk(deskMap[id])}
                    className={`px-2.5 py-1 rounded-lg border bg-white/90 dark:bg-[#091020] text-[11px] font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors ${
                      isRealWorkspace
                        ? 'border-amber-500/40 hover:border-amber-500'
                        : 'border-sky-500/40 hover:border-sky-500'
                    }`}
                  >
                    <span>{BOT_DISPLAY_NAMES[id]}</span>
                    <span
                      className={`font-mono-num text-[10px] ${
                        isRealWorkspace
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      · {remMs !== null ? formatRemainingDuration(remMs) : 'Until Stopped'}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="global-stop-all-bots-btn"
              disabled={stoppingAllBots}
              onClick={() => void handleStopAllRunningBots()}
              className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60 transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{stoppingAllBots ? 'Stopping...' : 'Stop All Bots'}</span>
            </button>
          </div>
        );
      })()}

      {/* DESK-SPECIFIC HEADER, CONTROLS & KPIS (STRICT ISOLATION ACROSS ALL 4 DESKS) */}
      {currentDesk === 'live' ? (
        <div className="space-y-3">
          {/* Compact Real-Bot Lifecycle & Billing Strip */}
          <div
            data-testid="binance-bot-global-lifecycle-strip"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/8 via-emerald-500/6 to-transparent border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-num">
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                Bot Started:{' '}
                <strong className="font-bold">
                  {lifecycle.lastStartedAtIso
                    ? formatTradeDateTime(lifecycle.lastStartedAtIso)
                    : 'Not started yet'}
                </strong>
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
              <span
                className={
                  lifecycle.isActive && spotLiveConnected === false
                    ? 'text-amber-700 dark:text-amber-300 font-semibold'
                    : 'text-rose-700 dark:text-rose-400 font-semibold'
                }
              >
                {lifecycle.isActive && spotLiveConnected === false ? 'Live Status: ' : 'Bot Stopped: '}
                <strong data-testid="binance-bot-global-lifecycle-status" className="font-bold">
                  {lifecycle.lastStoppedAtIso
                    ? formatTradeDateTime(lifecycle.lastStoppedAtIso)
                    : lifecycle.isActive
                      ? spotLiveConnected === false
                        ? 'Paused (Binance Sync Needed)'
                        : 'Running Live'
                      : 'Not stopped yet'}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-600 dark:text-slate-300 hidden sm:inline">
                {access.headline}
              </span>
              <button
                type="button"
                data-testid="binance-bot-manage-billing-btn"
                onClick={() => navigateSubTab('billing')}
                className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap"
              >
                {access.hasAccess ? 'Billing & Fuel' : 'Activate Trial →'}
              </button>
            </div>
          </div>

          {/* Real Live Bot Sub-Tabs (Only 3 Clean, Focused Tabs) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Real Live Binance Spot Bot sections"
              className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#091020] border border-slate-200 dark:border-slate-800"
            >
              {(
                [
                  {
                    id: 'live_monitor',
                    label: `Live Monitor${realLiveTrades.length > 0 ? ` (${realLiveTrades.length})` : ''}`,
                  },
                  { id: 'live_setup', label: 'Setup & Keys' },
                  {
                    id: 'billing',
                    label: access.hasAccess
                      ? `Fuel (${billing.fuelBalance.toFixed(0)})`
                      : `${activePricing.trialDays}d Trial & Fuel`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeSubTab === tab.id}
                  data-testid={`binance-bot-tab-${tab.id}`}
                  onClick={() => navigateSubTab(tab.id)}
                  className={`h-9 px-2 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap truncate transition-colors ${
                    activeSubTab === tab.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCurrentDesk('paper')}
              className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline"
            >
              Want $0 risk practice? Switch to Paper Simulator →
            </button>
          </div>
        </div>
      ) : currentDesk === 'futures_scalp' ? (
        <BinanceFuturesScalpPanel
          userId={userId}
          activeTab={
            (activeSubTab === 'futures_setup' ? 'futures_setup' : 'futures_monitor') as FuturesDeskSubTab
          }
          onChangeTab={(tab) => navigateSubTab(tab)}
          onSwitchToPaperFutures={() => setCurrentDesk('futures_paper')}
          forceOpenQuizSignal={forceOpenQuizSignal}
        />
      ) : currentDesk === 'futures_paper' ? (
        <BinanceFuturesPaperPanel
          userId={userId}
          activeTab={
            (activeSubTab === 'fp_positions' ||
            activeSubTab === 'fp_log' ||
            activeSubTab === 'fp_rules'
              ? activeSubTab
              : 'fp_scanner') as FuturesPaperSubTab
          }
          onChangeTab={(tab) => navigateSubTab(tab)}
          onSwitchToRealFutures={() => setCurrentDesk('futures_scalp')}
          isAppAdmin={isAppAdmin}
          onOpenAdminReport={onOpenAdminPricing}
          forceOpenQuizSignal={forceOpenQuizSignal}
        />
      ) : (
        <div className="space-y-4">
          {/* Paper Simulator Header Row & Demo-Only Controls */}
          <div className="p-4 rounded-xl bg-sky-500/8 border border-sky-500/30 flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                  VIRTUAL DEMO ENVIRONMENT · $0 REAL FUNDS USED
                </p>
                <span
                  data-testid="paper-spot-live-feed-status"
                  className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded border ${
                    isLiveMarketFeed
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {isLiveMarketFeed
                    ? 'Live Prices Synced · Entry Guard Armed'
                    : 'Syncing Live Prices · Entries Paused'}
                </span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Paper Strategy Simulator &amp; Crash Stress Tester
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Practice the 7-layer strategy engine with virtual {formatFullPaperAccount(botState.config.startingCapitalUsdt)} paper USDT (customizable from $100 to $10M), simulate flash crashes, and inspect risk rules before trading real money. Paper trades only open after live prices sync.
              </p>
            </div>

            {/* Paper-Only Controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <PaperAccountSizeSelector
                value={botState.config.startingCapitalUsdt}
                onChangeAmount={handleChangePaperSpotAccountSize}
                testIdPrefix="paper-spot"
                accent="sky"
              />
              {!access.hasAccess ? (
                <button
                  type="button"
                  data-testid="binance-bot-unlock-trial-cta"
                  onClick={() => navigateSubTab('billing')}
                  className="h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {activePricing.trialDays > 0
                      ? `Start ${activePricing.trialDays}d Free Trial`
                      : `Unlock Bot (${formatAdminPricingSummary(activePricing, 'USD')})`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="binance-bot-toggle-autopilot"
                  onClick={handleToggleAutopilot}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    botState.isRunning
                      ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                      : 'bg-sky-600 hover:bg-sky-700 text-white'
                  }`}
                >
                  {botState.isRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause Paper Bot</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Paper Autopilot</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                data-testid="binance-bot-run-cycle"
                onClick={handleRunManualCycle}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Run Paper Scan</span>
              </button>

              <button
                type="button"
                data-testid="binance-bot-emergency-shield"
                onClick={handleEmergencyShield}
                className="h-9 px-3 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Park Paper USDT</span>
              </button>

              <button
                type="button"
                aria-label="Reset paper bot"
                title={`Reset Virtual ${formatFullPaperAccount(botState.config.startingCapitalUsdt)} Paper Bot`}
                data-testid="binance-bot-reset"
                onClick={handleResetBot}
                className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white inline-flex items-center justify-center transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Paper Spot Persistent Run Mode, Duration Timer & Auto-Stop Rules */}
          <BotRunScheduleControl
            botId="paper_spot"
            runtime={{ ...paperSpotRuntime, isRunning: botState.isRunning }}
            onUpdateSchedule={handleUpdatePaperSpotRunSchedule}
            sessionPnlUsdt={paperSpotSessionEval.sessionPnlUsdt}
            sessionTrades={paperSpotSessionEval.sessionTrades}
          />

          {/* Non-Blocking Flashing Trade-Hunting Notice (Hides automatically once a Paper Spot trade opens) */}
          <BotTradeHunterBanner
            botName="Paper Spot Bot"
            isRunning={botState.isRunning}
            openPositionsCount={botState.positions.length}
            warmupTicksRemaining={botState.warmupCyclesRemaining ?? 0}
            scannedPairsCount={tradePlans.length || 6}
            accent="indigo"
            testIdPrefix="paper-spot-hunter"
          />

          {/* All-Binance Paper Spot Asset Manager (Safe Default 10 Coins + Add/Remove Any Binance Asset) */}
          <BinanceAssetUniverseBar
            market="spot"
            activePairs={spotActivePairs}
            onChangePairs={handleChangeSpotPairs}
            title="Paper Spot Assets"
            accent="indigo"
            testIdPrefix="paper-spot-assets"
            compactNote="Safe default 10 liquid coins active · Add Gold (PAXG) or any Binance Spot coin"
          />

          {/* Paper Status Notice */}
          {statusNotice && (
            <div
              role="status"
              data-testid="binance-bot-notice"
              className="px-4 py-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs font-medium text-slate-800 dark:text-slate-100 flex items-center justify-between gap-3"
            >
              <span>{statusNotice}</span>
              <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                Paper Cycle #{botState.cycleCount}
              </span>
            </div>
          )}

          {/* 4 Virtual Paper KPI Metrics (Shown ONLY inside Paper Simulator Desk) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-1 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Virtual Paper Equity (Demo)
              </p>
              <p
                data-testid="binance-bot-equity"
                className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-white mt-0.5"
              >
                {formatUsdtPrice(metrics.totalEquityUsdt)}
              </p>
              <p
                className={`text-xs font-mono-num font-semibold mt-0.5 ${
                  metrics.netPnlUsdt >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {metrics.netPnlUsdt >= 0 ? '+' : '-'}
                {formatUsdtPrice(Math.abs(metrics.netPnlUsdt))} ({metrics.netReturnPct >= 0 ? '+' : ''}
                {metrics.netReturnPct.toFixed(2)}%)
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paper Safety Vault &amp; Cash
              </p>
              <p className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                {formatUsdtPrice(metrics.availableUsdt)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
                Locked floor {formatUsdtPrice(metrics.safetyVaultFloorUsdt)} ({botState.config.usdtSafetyVaultPct}%)
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paper Capital at Risk
              </p>
              <p
                data-testid="binance-bot-risk-at-stake"
                className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-white mt-0.5"
              >
                {formatUsdtPrice(metrics.maxRiskAtStakeUsdt)}
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-0.5">
                {metrics.maxRiskAtStakePct.toFixed(2)}% of demo · {metrics.protectedBreakevenCount} break-even locked
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dominant Regime &amp; Shield
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1 leading-snug">
                {metrics.dominantStrategy.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {metrics.dominantStrategy.regimeLabel} · Saved {fmtDisplayCurrency(metrics.capitalSavedUsdt)}
              </p>
            </div>
          </div>

          {/* Paper Simulator Sub-Tabs (4 Focused Tabs) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Paper Simulator sections"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#091020] border border-slate-200 dark:border-slate-800"
            >
              {(
                [
                  { id: 'scanner', label: `Paper Scanner (${tradePlans.length})` },
                  {
                    id: 'positions',
                    label: `Active & Stress Test (${botState.positions.length})`,
                  },
                  {
                    id: 'log',
                    label: `Switch & Trade Log (${botState.switchLog.length + botState.closedTrades.length})`,
                  },
                  { id: 'guardrails', label: '7-Layer Shield' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeSubTab === tab.id}
                  data-testid={`binance-bot-tab-${tab.id}`}
                  onClick={() => navigateSubTab(tab.id)}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    activeSubTab === tab.id
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(() => {
                const spotSlotPlan = resolvePaperSpotEffectiveMaxPositions(botState);
                return (
                  <div className="inline-flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">Max Open:</span>
                      <select
                        aria-label="Paper Spot maximum concurrent trades"
                        data-testid="paper-spot-maxpos-select"
                        value={
                          botState.config.maxPositionsMode === 'auto'
                            ? 'auto'
                            : String(botState.config.maxOpenPositions)
                        }
                        onChange={(e) => {
                          if (e.target.value === 'auto') {
                            handleUpdateConfig({ maxPositionsMode: 'auto' });
                          } else {
                            handleUpdateConfig({
                              maxPositionsMode: 'manual',
                              maxOpenPositions: Number(e.target.value),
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
                    {botState.config.maxPositionsMode === 'auto' && (
                      <span
                        data-testid="paper-spot-auto-slots-caption"
                        className="text-[10px] font-mono-num font-semibold text-sky-700 dark:text-sky-300"
                      >
                        Auto → {spotSlotPlan.effectiveMaxPositions} slot
                        {spotSlotPlan.effectiveMaxPositions === 1 ? '' : 's'} ({spotSlotPlan.optimum.reason})
                      </span>
                    )}
                  </div>
                );
              })()}
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                {approvedCount} gate-approved · {blockedCount} blocked ·{' '}
                {botState.circuitBreakerTripped ? 'Breaker Tripped' : 'Breaker Ready'}
              </p>
              <button
                type="button"
                data-testid="push-paper-spot-to-real-btn"
                onClick={() => void handleApplyPaperSpotToReal()}
                className={`h-8 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  appliedPaperSpotToRealDone
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                }`}
              >
                {appliedPaperSpotToRealDone ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Applied to Real Spot!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>Copy Paper Settings → Apply to Real Spot</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 5-Engine Spot Profit Maximizer & Loss Minimizer Pro Suite (Paper Spot Parity) */}
          <SpotProfitMaxSuiteCard
            modeLabel="Paper Spot Bot"
            values={{
              zeroLossTrailingTpEnabled: botState.config.zeroLossTrailingTpEnabled !== false,
              zeroLossTrailingCallbackPct: botState.config.zeroLossTrailingCallbackPct ?? 0.8,
              useHistoricalAutoTpDca: botState.config.useHistoricalAutoTpDca !== false,
              mtfVolumeSpreadGateEnabled: botState.config.mtfVolumeSpreadGateEnabled !== false,
              smartLimitEntryEnabled: botState.config.smartLimitEntryEnabled !== false,
              smartLimitPullbackPct: botState.config.smartLimitPullbackPct ?? 0.2,
              correlationGuardEnabled: botState.config.correlationGuardEnabled !== false,
              fearGreedSizingEnabled: botState.config.fearGreedSizingEnabled !== false,
            }}
            onChange={(patch) => handleUpdateConfig(patch)}
          />
        </div>
      )}

      {/* TAB 1: BINANCE LIVE SCANNER & PRE-EMPTIVE STRATEGY MATRIX */}
      {activeSubTab === 'scanner' && (
        <div data-testid="binance-bot-scanner-panel" className="space-y-3">
          <PostTrialSignalLockOverlay
            locked={postTrialSignalsLocked && currentDesk === 'paper'}
            title="Live Scanner Signals Locked After 15 Days"
            description="Closed trade results, Win Rate, and ROI% remain visible. Enroll Real Bot to unlock real-time entry prices, SL/TP, coin names, and ad-free trading."
            onEnroll={() => setCurrentDesk('live')}
            onWatchVideo={onOpenEnrollVideo}
          >
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table
              data-testid="binance-bot-scanner-table"
              className="w-full text-left border-collapse"
            >
              <thead>
                <tr className="bg-slate-50 dark:bg-[#091020] border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <SortableTh label="Binance Pair" sortKey="pair" sort={scannerSort} onSort={onSortScanner} defaultDir="asc" className="py-2.5 px-2" />
                  <SortableTh label="Auto-Selected Strategy" sortKey="strategy" sort={scannerSort} onSort={onSortScanner} className="py-2.5 px-2" />
                  <SortableTh label="Entry / SL" sortKey="entry" sort={scannerSort} onSort={onSortScanner} align="right" className="py-2.5 px-2 text-right" />
                  <SortableTh label="TP1 / TP2" sortKey="tp" sort={scannerSort} onSort={onSortScanner} align="right" className="py-2.5 px-2 text-right" />
                  <SortableTh label="R:R & Size" sortKey="rr" sort={scannerSort} onSort={onSortScanner} align="right" className="py-2.5 px-2 text-right" />
                  <th className="py-2.5 px-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {slicePreviewItems(
                  sortTableRows(tradePlans, scannerSort, {
                    pair: (p) => p.pair,
                    strategy: (p) => p.confidenceScore,
                    entry: (p) => p.entryPrice,
                    tp: (p) => p.tp1Price,
                    rr: (p) => p.rewardToRiskRatio,
                  }),
                  showAllSpotScanner,
                  5
                ).visibleItems.map((plan) => {
                  const isOpen = botState.positions.some((p) => p.symbol === plan.symbol);
                  const matchingAsset = marketAssets.find(
                    (a) => a.symbol.toUpperCase() === plan.symbol
                  );

                  return (
                    <tr
                      key={plan.symbol}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => matchingAsset && onSelectAsset?.(matchingAsset)}
                            className="font-bold text-slate-900 dark:text-white hover:underline text-left"
                          >
                            {plan.pair}
                          </button>
                          {topApprovedSpotSymbol === plan.symbol && (
                            <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-300">
                              ★ TOP
                            </span>
                          )}
                          <span className="text-slate-400">·</span>
                          <span
                            className={`font-mono-num font-semibold ${
                              plan.change24h >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {plan.change24h >= 0 ? '+' : ''}
                            {plan.change24h.toFixed(1)}%
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                          RSI {plan.diagnostics.rsi14.toFixed(0)} · EMA{' '}
                          {plan.diagnostics.emaSpreadPct >= 0 ? '+' : ''}
                          {plan.diagnostics.emaSpreadPct.toFixed(1)}% · VC{' '}
                          {plan.diagnostics.volumePriceCorr.toFixed(2)}
                        </p>
                      </td>

                      <td className="py-2.5 px-2 min-w-[155px] max-w-[205px]">
                        <div className="font-semibold text-slate-900 dark:text-white leading-snug">
                          {plan.strategyName}{' '}
                          <span
                            className={`font-mono-num text-[11px] ${
                              plan.side === 'SHORT_HEDGE'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            ({plan.side === 'SHORT_HEDGE' ? 'Hedge' : 'Spot'})
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-snug">
                          {plan.diagnostics.preemptiveWarning ||
                            BINANCE_STRATEGY_CATALOG[plan.strategyId].protectionRule}
                        </p>
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {formatUsdtPrice(plan.entryPrice)}
                        </div>
                        <div className="text-[11px] text-rose-600 dark:text-rose-400">
                          SL {formatUsdtPrice(plan.stopLossPrice)} ({plan.stopDistancePct}%)
                        </div>
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                        <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          TP1 {formatUsdtPrice(plan.tp1Price)}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">
                          TP2 {formatUsdtPrice(plan.tp2Price)}
                        </div>
                      </td>

                      <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          1:{plan.rewardToRiskRatio.toFixed(1)} R:R
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          ${Math.round(plan.recommendedSizeUsdt).toLocaleString()} · Risk ≤$
                          {plan.maxRiskUsdt.toFixed(0)}
                        </div>
                      </td>

                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {plan.gateApproved ? (
                            <button
                              type="button"
                              disabled={isOpen}
                              data-testid={`deploy-bot-${plan.symbol}`}
                              onClick={() => handleDeploySinglePlan(plan)}
                              className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                                isOpen
                                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                  : access.hasAccess
                                    ? 'bg-[#0D6E4F] hover:bg-[#0A5A40] text-white'
                                    : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                              }`}
                            >
                              {isOpen
                                ? 'Active'
                                : access.hasAccess
                                  ? 'Deploy'
                                  : 'Unlock'}
                            </button>
                          ) : (
                            <span
                              title={plan.gateReason}
                              className="text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                            >
                              Shielded
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenBinancePair(plan)}
                            title={`Open ${plan.pair} on Binance Spot`}
                            aria-label={`Open ${plan.pair} on Binance Spot`}
                            className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-amber-500/50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-colors"
                          >
                            <span className="hidden 2xl:inline">Binance</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </PostTrialSignalLockOverlay>
          <ShowMoreAssetsButton
            totalCount={tradePlans.length}
            visibleCount={slicePreviewItems(tradePlans, showAllSpotScanner, 5).visibleCount}
            defaultLimit={5}
            expanded={showAllSpotScanner}
            onToggle={() => setShowAllSpotScanner((v) => !v)}
            nounPlural="pairs"
            accent="emerald"
            testId="spot-bot-scanner-show-more-btn"
          />
        </div>
      )}

      {/* TAB 2: ACTIVE PROTECTED POSITIONS & ALL-WEATHER STRESS TEST */}
      {activeSubTab === 'positions' && (
        <div data-testid="binance-bot-positions-panel" className="space-y-5">
          {/* All-Weather Stress Test Bar */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  All-Weather Market Stress Test (Live Paper Simulation)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Simulate sudden market shocks right now to verify how the bot switches strategies early, locks break-even stops, and shields your capital.
                </p>
              </div>
              <Zap className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="bot-stress-flash-crash"
                onClick={() => handleRunStressScenario('FLASH_CRASH')}
                className="h-9 px-3.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-700 dark:text-rose-300 transition-colors"
              >
                Test Flash Crash (-8% Dump)
              </button>
              <button
                type="button"
                data-testid="bot-stress-bull"
                onClick={() => handleRunStressScenario('BULL_BREAKOUT')}
                className="h-9 px-3.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-bold text-emerald-700 dark:text-emerald-300 transition-colors"
              >
                Test Bull Breakout (+9% Rally)
              </button>
              <button
                type="button"
                data-testid="bot-stress-sideways"
                onClick={() => handleRunStressScenario('SIDEWAYS_CHOP')}
                className="h-9 px-3.5 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-bold text-sky-700 dark:text-sky-300 transition-colors"
              >
                Test Sideways Range (±4.5%)
              </button>
              <button
                type="button"
                data-testid="bot-stress-bounce"
                onClick={() => handleRunStressScenario('BEAR_V_BOUNCE')}
                className="h-9 px-3.5 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-bold text-amber-800 dark:text-amber-300 transition-colors"
              >
                Test Bear V-Recovery (+7.5%)
              </button>
            </div>
          </div>

          {botState.positions.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No active Binance bot positions — 100% capital safe in USDT
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Click <strong>Start AI Autopilot</strong>, <strong>Run Scan Cycle</strong>, or deploy any pair from the Binance Scanner to activate automated protection.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <PostTrialSignalLockOverlay
                locked={postTrialSignalsLocked && currentDesk === 'paper'}
                title="Live Open Paper Positions Locked After 15 Days"
                description="Your overall Win Rate & closed P&L proof stay visible. Enroll Real Bot to view live open entries, targets, and go 100% ad-free."
                onEnroll={() => setCurrentDesk('live')}
                onWatchVideo={onOpenEnrollVideo}
              >
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#091020] border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <SortableTh label="Pair & Strategy" sortKey="pair" sort={positionsSort} onSort={onSortPositions} defaultDir="asc" className="py-2.5 px-3" />
                      <SortableTh label="Entry / Live" sortKey="entry" sort={positionsSort} onSort={onSortPositions} align="right" className="py-2.5 px-3 text-right" />
                      <SortableTh label="Active Stop / TP2" sortKey="stop" sort={positionsSort} onSort={onSortPositions} align="right" className="py-2.5 px-3 text-right" />
                      <SortableTh label="Capital & Risk" sortKey="capital" sort={positionsSort} onSort={onSortPositions} align="right" className="py-2.5 px-3 text-right" />
                      <SortableTh label="Live P&L" sortKey="pnl" sort={positionsSort} onSort={onSortPositions} align="right" className="py-2.5 px-3 text-right" />
                      <th className="py-2.5 px-3 text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {slicePreviewItems(
                      sortTableRows(botState.positions, positionsSort, {
                        pair: (p) => `${p.pair} ${p.strategyName}`,
                        entry: (p) => p.currentPrice,
                        stop: (p) => p.stopLossPrice,
                        capital: (p) => p.remainingUsdt,
                        pnl: (p) => p.unrealizedPnlUsdt + p.realizedPnlUsdt,
                      }),
                      showAllSpotPositions,
                      4
                    ).visibleItems.map((pos) => {
                      const totalPosPnl = pos.unrealizedPnlUsdt + pos.realizedPnlUsdt;
                      return (
                        <tr key={pos.id}>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {pos.pair}{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                · {pos.strategyName}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {pos.lastActionNote}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            <div className="text-slate-900 dark:text-white font-semibold">
                              {formatUsdtPrice(pos.entryPrice)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Now {formatUsdtPrice(pos.currentPrice)}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            <div
                              className={
                                pos.breakevenArmed
                                  ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                                  : 'text-rose-600 dark:text-rose-400 font-semibold'
                              }
                            >
                              {pos.breakevenArmed ? 'BE SL ' : 'SL '}
                              {formatUsdtPrice(pos.stopLossPrice)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              TP2 {formatUsdtPrice(pos.tp2Price)}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {formatUsdtPrice(pos.remainingUsdt)}
                            </div>
                            <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                              {pos.breakevenArmed
                                ? 'Risk $0 (Protected)'
                                : `Max risk $${pos.riskUsdt.toFixed(0)}`}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            <div
                              className={`font-bold ${
                                totalPosPnl >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {totalPosPnl >= 0 ? '+' : ''}
                              {formatUsdtPrice(totalPosPnl)}
                            </div>
                            {pos.tp1Hit && (
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-400">
                                TP1 Booked (+${pos.realizedPnlUsdt.toFixed(2)})
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleClosePosition(pos.id)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-rose-400 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                            >
                              Close
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </PostTrialSignalLockOverlay>
              <ShowMoreAssetsButton
                totalCount={botState.positions.length}
                visibleCount={slicePreviewItems(botState.positions, showAllSpotPositions, 4).visibleCount}
                defaultLimit={4}
                expanded={showAllSpotPositions}
                onToggle={() => setShowAllSpotPositions((v) => !v)}
                nounPlural="positions"
                accent="emerald"
                testId="spot-bot-positions-show-more-btn"
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRE-EMPTIVE STRATEGY SWITCH AUDIT & CLOSED TRADES */}
      {activeSubTab === 'log' && (
        <div data-testid="binance-bot-log-panel" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pre-Emptive Strategy Switches ({botState.switchLog.length})
            </h3>
            {botState.switchLog.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 border-t border-slate-200 dark:border-slate-800">
                No regime switches recorded yet. Run the Flash Crash or Bull Breakout stress test to observe real-time strategy switching.
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                  {slicePreviewItems(botState.switchLog, showAllSpotSwitches, 4).visibleItems.map((ev) => (
                    <div key={ev.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {ev.symbol}
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                          {formatShortTime(ev.timestampIso)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 flex-wrap">
                        <span>{ev.fromStrategy}</span>
                        <ArrowRight className="w-3 h-3 shrink-0" />
                        <span>{ev.toStrategy}</span>
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {ev.triggerReason} {ev.protectionAction}
                      </p>
                    </div>
                  ))}
                </div>
                <ShowMoreAssetsButton
                  totalCount={botState.switchLog.length}
                  visibleCount={slicePreviewItems(botState.switchLog, showAllSpotSwitches, 4).visibleCount}
                  defaultLimit={4}
                  expanded={showAllSpotSwitches}
                  onToggle={() => setShowAllSpotSwitches((v) => !v)}
                  nounPlural="switches"
                  accent="emerald"
                  testId="spot-bot-switches-show-more-btn"
                />
              </>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {showPaperSpotResetArchive
                  ? `Lifetime & Reset Archive (${archivedPaperSpotHistory.length})`
                  : `Closed Trades (${botState.closedTrades.length})`}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {!showPaperSpotResetArchive && botState.closedTrades.length > 0 && (
                  <span className="text-xs font-mono-num text-emerald-700 dark:text-emerald-400 font-semibold">
                    Win Rate {metrics.winRatePct.toFixed(1)}% · PF {metrics.profitFactor.toFixed(2)}x
                  </span>
                )}
                {archivedPaperSpotHistory.length > 0 && (
                  <button
                    type="button"
                    data-testid="paper-spot-toggle-reset-archive-btn"
                    onClick={() => setShowPaperSpotResetArchive((v) => !v)}
                    className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition-colors ${
                      showPaperSpotResetArchive
                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-200'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500/50'
                    }`}
                  >
                    {showPaperSpotResetArchive
                      ? `Current Session (${botState.closedTrades.length})`
                      : `View Reset / Lifetime Archive (${archivedPaperSpotHistory.length})`}
                  </button>
                )}
              </div>
            </div>

            {showPaperSpotResetArchive ? (
              archivedPaperSpotHistory.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 border-t border-slate-200 dark:border-slate-800">
                  No archived Paper Spot trades yet.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                    {slicePreviewItems(archivedPaperSpotHistory, showAllSpotClosed, 4).visibleItems.map((r) => (
                      <div key={r.id} data-testid="paper-spot-archived-row" className="py-3 flex items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                            <span>{r.pair}</span>
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              · {r.side} · {formatTradeDateTime(r.closedAtIso || r.openedAtIso)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            {r.note}
                          </p>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div
                            className={`text-xs font-bold ${
                              r.netPnlUsdt >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {r.netPnlUsdt >= 0 ? '+' : ''}
                            {formatUsdtPrice(r.netPnlUsdt)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {r.roiPct >= 0 ? '+' : ''}
                            {r.roiPct.toFixed(2)}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <ShowMoreAssetsButton
                    totalCount={archivedPaperSpotHistory.length}
                    visibleCount={slicePreviewItems(archivedPaperSpotHistory, showAllSpotClosed, 4).visibleCount}
                    defaultLimit={4}
                    expanded={showAllSpotClosed}
                    onToggle={() => setShowAllSpotClosed((v) => !v)}
                    nounPlural="archived trades"
                    accent="emerald"
                    testId="spot-bot-archived-show-more-btn"
                  />
                </>
              )
            ) : botState.closedTrades.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 border-t border-slate-200 dark:border-slate-800">
                Completed bot trades will appear here with realized P&amp;L and protection outcomes.
                {archivedPaperSpotHistory.length > 0
                  ? ` (${archivedPaperSpotHistory.length} past closed trades preserved in Reset / Lifetime Archive above.)`
                  : ''}
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                  {slicePreviewItems(botState.closedTrades, showAllSpotClosed, 4).visibleItems.map((tr) => {
                    const rallyRemark = detectRallySelectedTradeRemark({
                      strategyName: tr.strategyName,
                      note: tr.note,
                      market: 'spot',
                      direction: tr.side === 'SHORT_HEDGE' ? 'SHORT' : 'LONG',
                    });
                    return (
                      <div key={tr.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                            <span>
                              {tr.pair}{' '}
                              <span className="font-normal text-slate-500 dark:text-slate-400">
                                · {tr.outcome.replace(/_/g, ' ')}
                              </span>
                            </span>
                            {rallyRemark.isRallySelected && (
                              <span className="inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                                {rallyRemark.badgeText}
                              </span>
                            )}
                          </div>
                          {rallyRemark.isRallySelected && (
                            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                              {rallyRemark.remarkLine}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            {tr.note}
                          </p>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div
                            className={`text-xs font-bold ${
                              tr.realizedPnlUsdt >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {tr.realizedPnlUsdt >= 0 ? '+' : ''}
                            {formatUsdtPrice(tr.realizedPnlUsdt)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tr.returnPct >= 0 ? '+' : ''}
                            {tr.returnPct.toFixed(2)}%
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <ShowMoreAssetsButton
                  totalCount={botState.closedTrades.length}
                  visibleCount={slicePreviewItems(botState.closedTrades, showAllSpotClosed, 4).visibleCount}
                  defaultLimit={4}
                  expanded={showAllSpotClosed}
                  onToggle={() => setShowAllSpotClosed((v) => !v)}
                  nounPlural="trades"
                  accent="emerald"
                  testId="spot-bot-closed-show-more-btn"
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: 7-LAYER CAPITAL SHIELD GUARDRAILS */}
      {activeSubTab === 'guardrails' && (
        <div data-testid="binance-bot-guardrails-panel" className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600 dark:text-amber-300" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                7-Layer Capital Protection Guardrails
              </h3>
            </div>
            <span className="text-xs font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
              Capital Safety Rating: {metrics.capitalSafetyScore}/100
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                Starting Paper Capital (USDT)
              </span>
              <select
                value={botState.config.startingCapitalUsdt}
                onChange={(e) =>
                  handleChangePaperSpotAccountSize(Number(e.target.value))
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-semibold text-slate-900 dark:text-white"
              >
                {PAPER_ACCOUNT_PRESETS.map((amt) => (
                  <option key={amt} value={amt}>
                    {formatFullPaperAccount(amt)} USDT
                  </option>
                ))}
                {!PAPER_ACCOUNT_PRESETS.includes(botState.config.startingCapitalUsdt) && (
                  <option value={botState.config.startingCapitalUsdt}>
                    {formatFullPaperAccount(botState.config.startingCapitalUsdt)} USDT (Custom)
                  </option>
                )}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                Max Risk Per Trade (% Equity)
              </span>
              <select
                value={botState.config.riskPerTradePct}
                onChange={(e) =>
                  handleUpdateConfig({ riskPerTradePct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-semibold text-slate-900 dark:text-white"
              >
                <option value={0.5}>0.5% (Ultra-Conservative)</option>
                <option value={1.0}>1.0% (Institutional Standard)</option>
                <option value={1.5}>1.5% (Balanced Growth)</option>
                <option value={2.0}>2.0% (Max Capped)</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                Minimum Risk-Reward Gate
              </span>
              <select
                value={botState.config.minRiskRewardRatio}
                onChange={(e) =>
                  handleUpdateConfig({ minRiskRewardRatio: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-semibold text-slate-900 dark:text-white"
              >
                <option value={2.5}>1:2.5 Minimum</option>
                <option value={3.0}>1:3.0 Institutional (Recommended)</option>
                <option value={4.0}>1:4.0 Asymmetric Sniper</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                Untouched USDT Safety Vault (%)
              </span>
              <select
                value={botState.config.usdtSafetyVaultPct}
                onChange={(e) =>
                  handleUpdateConfig({ usdtSafetyVaultPct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-semibold text-slate-900 dark:text-white"
              >
                <option value={20}>20% Permanent Reserve</option>
                <option value={30}>30% Permanent Reserve (Recommended)</option>
                <option value={40}>40% Defensive Reserve</option>
                <option value={50}>50% Fortress Reserve</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                Daily Drawdown Circuit Breaker
              </span>
              <select
                value={botState.config.dailyMaxDrawdownPct}
                onChange={(e) =>
                  handleUpdateConfig({ dailyMaxDrawdownPct: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-semibold text-slate-900 dark:text-white"
              >
                <option value={1.5}>1.5% Daily Hard Pause</option>
                <option value={2.5}>2.5% Daily Hard Pause (Recommended)</option>
                <option value={4.0}>4.0% Daily Hard Pause</option>
              </select>
            </label>

            <div className="space-y-2 pt-1 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={botState.config.preemptiveShieldEnabled}
                  onChange={(e) =>
                    handleUpdateConfig({ preemptiveShieldEnabled: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#0D6E4F] focus:ring-[#0D6E4F]"
                />
                <span>Pre-Emptive Strategy Switch before breakdowns</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={botState.config.autoBreakevenEnabled}
                  onChange={(e) =>
                    handleUpdateConfig({ autoBreakevenEnabled: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#0D6E4F] focus:ring-[#0D6E4F]"
                />
                <span>Auto Break-Even Stop-Loss lock after TP1</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={botState.config.antiFomoFilterEnabled}
                  onChange={(e) =>
                    handleUpdateConfig({ antiFomoFilterEnabled: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#0D6E4F] focus:ring-[#0D6E4F]"
                />
                <span>Anti-FOMO Blocker (rejects parabolic spike tops)</span>
              </label>

              <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Spot 1x Zero-Loss Hold &amp; Smart Dip DCA
                </p>
                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    data-testid="paper-spot-disable-sl-checkbox"
                    checked={Boolean(botState.config.disableStopLossHoldMode)}
                    onChange={(e) =>
                      handleUpdateConfig({ disableStopLossHoldMode: e.target.checked })
                    }
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    <strong>Zero-Loss Hold Mode (Disable SL · TP-Only)</strong> — never auto-sell red Spot longs
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    data-testid="paper-spot-dca-checkbox"
                    checked={Boolean(botState.config.dcaEnabled)}
                    onChange={(e) =>
                      handleUpdateConfig({ dcaEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>Smart Dip DCA Average Buying on deep dips</span>
                </label>

                {(botState.config.disableStopLossHoldMode || botState.config.dcaEnabled) && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <label className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                      <span>TP-Only %</span>
                      <select
                        value={botState.config.tpOnlyTargetPct ?? 2.5}
                        onChange={(e) =>
                          handleUpdateConfig({ tpOnlyTargetPct: Number(e.target.value) })
                        }
                        className="w-full h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                      >
                        {[1.5, 2.0, 2.5, 3.5, 5.0, 8.0].map((v) => (
                          <option key={v} value={v}>+{v}%</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                      <span>DCA Step</span>
                      <select
                        value={botState.config.dcaDipStepPct ?? 4.5}
                        onChange={(e) =>
                          handleUpdateConfig({ dcaDipStepPct: Number(e.target.value) })
                        }
                        className="w-full h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                      >
                        {[3.0, 4.5, 6.0, 8.0].map((v) => (
                          <option key={v} value={v}>-{v}%</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                      <span>Max DCA</span>
                      <select
                        value={botState.config.dcaMaxReentries ?? 2}
                        onChange={(e) =>
                          handleUpdateConfig({ dcaMaxReentries: Number(e.target.value) })
                        }
                        className="w-full h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] font-mono-num font-bold text-slate-900 dark:text-white"
                      >
                        {[1, 2, 3, 4, 5].map((v) => (
                          <option key={v} value={v}>{v}x</option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DYNAMIC ADMIN-CONFIGURED HYBRID FUEL BILLING */}
      {activeSubTab === 'billing' && (
        <div
          data-testid="binance-bot-billing-panel"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {activePricing.trialDays > 0
                    ? `${activePricing.trialDays} Days Free ($0 Base, 0% Fuel) → `
                    : ''}
                  {formatAdminPricingSummary(activePricing, 'USD')}
                </p>
                <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  {access.hasAccess
                    ? 'Active Plan & Prepaid Profit Fuel Wallet'
                    : `Activate ${activePricing.trialDays > 0 ? `${activePricing.trialDays}-Day Free Trial` : 'Bot Pass'} (${formatAdminPricingSummary(activePricing, 'USD')})`}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activePricing.trialDays > 0
                    ? `Zero software fee and 0% profit fuel for ${activePricing.trialDays} days. After Day ${activePricing.trialDays}, pay `
                    : 'Pay '}
                  <strong>
                    ${activePricing.weeklyBaseUsd} USD or {activePricing.weeklyBaseUsdt} USDT/week
                  </strong>{' '}
                  base fee plus{' '}
                  <strong>{activePricing.profitFuelRatePct}% Profit Fuel</strong> deducted from your prepaid Fuel Wallet strictly when closed gains beat your previous{' '}
                  <strong>High-Water Mark</strong> (never charged on losses or recovery).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onOpenEnrollVideo && (
                  <button
                    type="button"
                    data-testid="bot-watch-enroll-video-btn"
                    onClick={onOpenEnrollVideo}
                    className="h-8 px-3 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-[11px] font-bold text-sky-800 dark:text-sky-200 transition-colors"
                  >
                    Watch Setup Video
                  </button>
                )}
                {isAppAdmin && onOpenAdminPricing && (
                  <button
                    type="button"
                    data-testid="bot-open-admin-pricing-btn"
                    onClick={onOpenAdminPricing}
                    className="h-8 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] font-bold text-amber-800 dark:text-amber-300 transition-colors"
                  >
                    Admin: Edit $ &amp; Profit % →
                  </button>
                )}
              </div>
            </div>

            {!access.hasAccess ? (
              <form
                onSubmit={handleActivateTrial}
                data-testid="binance-bot-trial-form"
                className="space-y-4 pt-1"
              >
                {/* Payment Currency Rail Switcher: USDT vs USD */}
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                    Select Billing &amp; Fuel Currency
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="billing-rail-usdt"
                      onClick={() => setBillingCurrency('USDT')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        billingCurrency === 'USDT'
                          ? 'border-[#0D6E4F] bg-emerald-500/10 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        USDT ({formatAdminPricingSummary(activePricing, 'USDT')})
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Binance Pay Pre-Auth / {billingConfig?.usdtNetwork ?? 'TRC20'} USDT Fuel Wallet
                      </p>
                    </button>

                    <button
                      type="button"
                      data-testid="billing-rail-usd"
                      onClick={() => setBillingCurrency('USD')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        billingCurrency === 'USD'
                          ? 'border-[#0D6E4F] bg-emerald-500/10 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">
                        USD ({formatAdminPricingSummary(activePricing, 'USD')})
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Card / Google Pay Base Auto-Deduct + Prepaid USD Fuel
                      </p>
                    </button>
                  </div>
                </div>

                {/* Live Gateway Checkout Link if Owner Configured Stripe / Binance Pay */}
                {billingCurrency === 'USD' && billingConfig?.usdWeeklyCheckoutUrl && (
                  <a
                    href={billingConfig.usdWeeklyCheckoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline"
                  >
                    <span>
                      Open Official USD ${activePricing.weeklyBaseUsd}/week Checkout
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {billingCurrency === 'USDT' && billingConfig?.usdtAutopayUrl && (
                  <a
                    href={billingConfig.usdtAutopayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline"
                  >
                    <span>
                      Open Official Binance Pay {activePricing.weeklyBaseUsdt} USDT/week Pre-Auth
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                      Billing Email
                    </span>
                    <input
                      type="email"
                      required
                      data-testid="billing-email-input"
                      value={billingEmail}
                      onChange={(e) => setBillingEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
                    />
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                      {billingCurrency === 'USDT'
                        ? 'Binance Pay ID / UID'
                        : 'USD Card Reference'}
                    </span>
                    <input
                      type="text"
                      required
                      data-testid="billing-payer-ref-input"
                      value={payerRef}
                      onChange={(e) => setPayerRef(e.target.value)}
                      placeholder={
                        billingCurrency === 'USDT' ? 'BPAY_884210' : 'Visa-4242'
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
                    />
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                      Prepaid Profit Fuel ({billingCurrency})
                    </span>
                    <select
                      data-testid="billing-initial-fuel-select"
                      value={initialFuelDeposit}
                      onChange={(e) => setInitialFuelDeposit(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
                    >
                      <option value={0}>0 {billingCurrency} (Top up later)</option>
                      <option value={25}>25 {billingCurrency} Fuel (Recommended)</option>
                      <option value={50}>50 {billingCurrency} Fuel</option>
                      <option value={100}>100 {billingCurrency} Fuel</option>
                    </select>
                  </label>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="billing-mandate-checkbox"
                    checked={mandateChecked}
                    onChange={(e) => setMandateChecked(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#0D6E4F] focus:ring-[#0D6E4F]"
                  />
                  <span>
                    I authorize{' '}
                    {activePricing.trialDays > 0 ? (
                      <>
                        a{' '}
                        <strong>
                          {activePricing.trialDays}-day free trial ($0 base, 0% profit fuel)
                        </strong>{' '}
                        followed by{' '}
                      </>
                    ) : null}
                    <strong>
                      {billingCurrency === 'USDT'
                        ? `${activePricing.weeklyBaseUsdt} USDT`
                        : `$${activePricing.weeklyBaseUsd} USD`}
                      /week base auto-deduct + {activePricing.profitFuelRatePct}% High-Water Mark Profit Fuel
                    </strong>{' '}
                    from my prepaid Fuel Wallet. Cancel anytime with $0 lock-in.
                  </span>
                </label>

                {billingError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400"
                  >
                    {billingError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingTrial}
                  data-testid="billing-start-trial-submit"
                  className="h-10 px-5 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {submittingTrial
                      ? 'Activating Plan...'
                      : activePricing.trialDays > 0
                        ? `Start ${activePricing.trialDays}-Day Free Trial (${formatAdminPricingSummary(activePricing, billingCurrency)} after)`
                        : `Activate Plan (${formatAdminPricingSummary(activePricing, billingCurrency)})`}
                  </span>
                </button>
              </form>
            ) : (
              <div className="space-y-4 pt-1">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">
                      {serverFuelLedger ? 'Server Fuel Wallet' : 'Fuel Wallet'}
                    </p>
                    <p
                      data-testid="billing-fuel-balance"
                      className={`font-mono-num font-extrabold text-sm mt-0.5 ${
                        serverDeployBlockedReason || (!serverFuelLedger && access.fuelLowWarning)
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {(serverFuelLedger ? serverFuelLedger.fuelBalanceUsdt : billing.fuelBalance).toFixed(2)}{' '}
                      {serverFuelLedger ? 'USDT' : billing.billingCurrency}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Real HWM Profit</p>
                    <p
                      data-testid="billing-hwm-equity"
                      className="font-mono-num font-bold text-slate-900 dark:text-white mt-0.5"
                    >
                      $
                      {(serverFuelLedger
                        ? serverFuelLedger.highWaterMarkProfitUsdt
                        : Math.max(0, billing.highWaterMarkEquity - botState.config.startingCapitalUsdt)
                      ).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">Weekly Base Paid</p>
                    <p className="font-mono-num font-bold text-slate-900 dark:text-white mt-0.5">
                      {(serverFuelLedger
                        ? serverFuelLedger.totalBaseFeesDeductedUsdt
                        : billing.totalBaseFeesBilled
                      ).toFixed(2)}{' '}
                      {serverFuelLedger ? 'USDT' : billing.billingCurrency}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">
                      {activePricing.profitFuelRatePct}% HWM Fuel Paid
                    </p>
                    <p
                      data-testid="billing-profit-fuel-paid"
                      className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400 mt-0.5"
                    >
                      {(serverFuelLedger
                        ? serverFuelLedger.totalProfitFuelDeductedUsdt
                        : billing.totalProfitFuelDeducted
                      ).toFixed(2)}{' '}
                      {serverFuelLedger ? 'USDT' : billing.billingCurrency}
                    </p>
                  </div>
                </div>

                {serverDeployBlockedReason && (
                  <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {serverDeployBlockedReason}
                  </p>
                )}

                {serverFuelLedger && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Server-verified ledger active — Real Spot PnL:{' '}
                    <strong className="font-mono-num text-slate-700 dark:text-slate-200">
                      {serverFuelLedger.realizedSpotProfitUsdt >= 0 ? '+' : ''}$
                      {serverFuelLedger.realizedSpotProfitUsdt.toFixed(2)}
                    </strong>{' '}
                    · Real Futures PnL:{' '}
                    <strong className="font-mono-num text-slate-700 dark:text-slate-200">
                      {serverFuelLedger.realizedFuturesProfitUsdt >= 0 ? '+' : ''}$
                      {serverFuelLedger.realizedFuturesProfitUsdt.toFixed(2)}
                    </strong>{' '}
                    (Paper trades never charge real fuel).
                  </p>
                )}

                {/* Real On-Chain Auto-Approve USDT Top-Up (QR + TxID instant verification) */}
                <CryptoAutoApprovePanel
                  merchantWallet={billingConfig?.usdtMerchantWallet ?? null}
                  network={billingConfig?.usdtNetwork ?? 'BEP20'}
                  walletSource={billingConfig?.usdtWalletSource}
                  isAppAdmin={isAppAdmin}
                  payerEmail={billing.email || ''}
                  onAutoApproved={({ amountUsdt, txHash, network }) => {
                    handleTopUpFuel(amountUsdt, { txHash, network });
                    void refreshServerFuelLedger();
                  }}
                  onWalletUpdated={({ usdtMerchantWallet, usdtNetwork, usdtWalletSource }) => {
                    setBillingConfig((prev) =>
                      prev
                        ? { ...prev, usdtMerchantWallet, usdtNetwork, usdtWalletSource }
                        : prev
                    );
                  }}
                />

                {/* Live USD Card Checkout & Binance Pay Auto-Pay Rails (Virtual Test Buttons Removed) */}
                <div
                  data-testid="live-payment-rails-panel"
                  className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      USD Card Checkout &amp; Binance Pay Auto-Pay
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                      Mandate {billing.mandateId} · {billing.payerAccountRef}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={creatingUsdCheckout}
                      data-testid="billing-pay-usd-card-btn"
                      onClick={() =>
                        handlePrepareUsdCheckout('fuel_topup', Math.max(5, activePricing.weeklyBaseUsd || 25))
                      }
                      className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:border-[#0D6E4F] text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
                    >
                      {creatingUsdCheckout ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CreditCard className="w-3.5 h-3.5 text-[#0D6E4F]" />
                      )}
                      <span>
                        {billingConfig?.stripeCheckoutApiReady || billingConfig?.usdWeeklyCheckoutUrl
                          ? `Pay USD Card / GPay ($${activePricing.weeklyBaseUsd}/wk)`
                          : 'USD Card Checkout (Connect in Admin)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={creatingBinancePay}
                      data-testid="billing-pay-binance-pay-btn"
                      onClick={() =>
                        handlePrepareBinancePay('fuel_topup', Math.max(5, activePricing.weeklyBaseUsdt || 25))
                      }
                      className="h-9 px-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
                    >
                      {creatingBinancePay ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Zap className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {billingConfig?.binancePayApiReady ||
                        billingConfig?.usdtAutopayUrl ||
                        billingConfig?.binancePayMerchantId
                          ? `Binance Pay (${activePricing.weeklyBaseUsdt} USDT/wk)`
                          : 'Binance Pay Auto-Pay (Connect in Admin)'}
                      </span>
                    </button>

                    {billingConfig?.binancePayMerchantId && (
                      <button
                        type="button"
                        onClick={handleCopyBinancePayId}
                        className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] text-[11px] font-mono-num font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                      >
                        {copiedBinancePayId ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Pay ID: {billingConfig.binancePayMerchantId}</span>
                      </button>
                    )}
                  </div>

                  {(usdCheckoutReadyUrl || binancePayReadyUrl) && (
                    <div className="flex flex-wrap items-center gap-3">
                      {usdCheckoutReadyUrl && (
                        <a
                          href={usdCheckoutReadyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 px-3.5 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <span>Open USD Checkout</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {binancePayReadyUrl && (
                        <a
                          href={binancePayReadyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <span>Open Binance Pay</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  {railNotice && (
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {railNotice}
                    </p>
                  )}
                  {billingError && (
                    <p role="alert" className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      {billingError}
                    </p>
                  )}

                  {!billingConfig?.stripeCheckoutApiReady &&
                    !billingConfig?.usdWeeklyCheckoutUrl &&
                    !billingConfig?.binancePayApiReady &&
                    !billingConfig?.usdtAutopayUrl &&
                    !billingConfig?.binancePayMerchantId &&
                    isAppAdmin && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Admin tip: Connect your Stripe Checkout Link and Binance Pay Link / Pay ID in{' '}
                        <button
                          type="button"
                          onClick={onOpenAdminPricing}
                          className="underline font-semibold text-[#0D6E4F] dark:text-emerald-400"
                        >
                          Security → Payment Rails
                        </button>
                        . Direct BEP20/TRC20 USDT verification above is already live.
                      </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {billing.status !== 'cancelled_pending_expiry' && (
                    <button
                      type="button"
                      data-testid="billing-cancel-autodeduct-btn"
                      onClick={handleCancelAutoDeduct}
                      className="h-9 px-3.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-bold text-rose-700 dark:text-rose-300 transition-colors"
                    >
                      Cancel Weekly Auto-Deduct
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Dynamic Billing Rules & Invoice Ledger */}
          <div className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-5">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Live Rate Rules &amp; Transparent Ledger
            </h4>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <p>
                <strong className="text-slate-900 dark:text-white">
                  Free Trial ({activePricing.trialDays}d):
                </strong>{' '}
                $0.00 base fee and 0% profit fuel. Trial profits raise your High-Water Mark free.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">
                  Weekly Base (${activePricing.weeklyBaseUsd} / {activePricing.weeklyBaseUsdt} USDT):
                </strong>{' '}
                Auto-deducted weekly after trial (admin-adjustable anytime).
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">
                  {activePricing.profitFuelRatePct}% HWM Profit Fuel:
                </strong>{' '}
                Deducted from Prepaid Fuel Wallet ONLY on net new equity peaks. 0% charged during drawdowns.
              </p>
            </div>

            {billing.invoices.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Billing &amp; Fuel Ledger ({billing.invoices.length})
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-52 overflow-y-auto">
                  {billing.invoices.map((inv) => {
                    const title =
                      inv.type === 'TRIAL_START'
                        ? 'Free Trial Started'
                        : inv.type === 'FUEL_TOPUP'
                          ? 'Prepaid Fuel Wallet Credited'
                          : inv.type === 'PROFIT_FUEL_HWM'
                            ? 'HWM Profit Fuel Settled'
                            : 'Weekly Base Auto-Deduct Paid';
                    return (
                      <div
                        key={inv.id}
                        data-testid="billing-invoice-row"
                        className="py-2 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {title}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {inv.billedAtIso.slice(0, 10)} · {inv.note}
                          </p>
                        </div>
                        <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                          {inv.type === 'FUEL_TOPUP' ? '+' : ''}
                          {inv.amount.toFixed(2)} {inv.currency}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5A: LIVE TRADE MONITOR, GEM PICKER & START/STOP ACTIVITY COCKPIT */}
      {activeSubTab === 'live_monitor' && (
        <BinanceLiveMonitorPanel
          userId={userId}
          tradePlans={tradePlans}
          lifecycle={lifecycle}
          liveTrades={realLiveTrades}
          spotActivePairs={spotActivePairs}
          onChangeSpotPairs={handleChangeSpotPairs}
          onStartBot={handleLifecycleStart}
          onStopBot={handleLifecycleStop}
          onRecordLiveTrade={handleRecordLiveTrade}
          onMergeServerTrades={handleMergeServerTrades}
          onOpenLiveSetupTab={() => navigateSubTab('live_setup')}
          onLiveConnectionChange={setSpotLiveConnected}
          onOpenExternalInApp={onOpenExternalInApp}
        />
      )}

      {/* TAB 5B: LIVE BINANCE SPOT SETUP WIZARD (ZERO BROWSER KEYS) */}
      {activeSubTab === 'live_setup' && (
        <div id="live-setup-section" className="scroll-mt-24">
          <BinanceLiveSetupWizard
            userId={userId}
            tradePlans={tradePlans}
            hasPaidOrTrialAccess={access.hasAccess}
            onOpenBillingTab={() => navigateSubTab('billing')}
            onOpenLiveMonitorTab={() => navigateSubTab('live_monitor')}
            onRecordLiveTrade={handleRecordLiveTrade}
            onOpenExternalInApp={onOpenExternalInApp}
          />
        </div>
      )}

      {/* PAPER SPOT SELF-LEARNING AI TRADER BRAIN */}
      {currentDesk === 'paper' && activeSubTab !== 'billing' && (
        <BotLearningBrainPanel
          deskLabel="Paper Spot Bot"
          brain={paperSpotLearningBrain}
          adaptiveLearningEnabled={true}
          disableStopLossHoldMode={Boolean(botState.config.disableStopLossHoldMode)}
          onApplyZeroLossPreset={() =>
            handleUpdateConfig({
              disableStopLossHoldMode: true,
              tpOnlyTargetPct: 2.5,
              dcaEnabled: true,
              dcaDipStepPct: 4.5,
              dcaMaxReentries: 2,
              blueChipOnlyNoSl: true,
            })
          }
        />
      )}

      {/* PAPER SPOT FULL 10-TIMEFRAME P&L DETAILS, TOTALS, ANALYSIS & EXPORT ($0 REAL RISK) */}
      {currentDesk === 'paper' && activeSubTab !== 'billing' && (
        <BotPnlAnalyticsPanel
          botType="paper_spot"
          botName={`Paper Spot Simulator (${formatCompactPaperAccount(botState.config.startingCapitalUsdt)} Virtual)`}
          localRecords={paperSpotPnlRecords}
        />
      )}

      {/* UNIFIED FULL PROFIT ANALYSIS REPORT (START/END TIMING, DURATION, PIVOT, CA TAX, EXPORT & SHARE) — BOTH REAL & PAPER PAGES */}
      {activeSubTab !== 'billing' && (
        <FullProfitAnalysisReport
          mode={isRealWorkspace ? 'real' : 'paper'}
          spotLocalRecords={isRealWorkspace ? realSpotPnlRecords : paperSpotPnlRecords}
        />
      )}

      {/* Honest Capital-Protection & Custody Notice (Spot & Paper only; Futures has its own disclosure) */}
      {currentDesk !== 'futures_scalp' && currentDesk !== 'futures_paper' && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          {metrics.capitalSafetyScore >= 85 ? (
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
          )}
          <p>
            <strong className="text-slate-800 dark:text-slate-200">
              Capital Protection &amp; Honesty Notice:
            </strong>{' '}
            No trading algorithm can guarantee 0% loss or profit on every trade in live crypto markets. To prevent capital wipeout, this bot enforces 1x non-leveraged sizing (no liquidation risk), a permanent {botState.config.usdtSafetyVaultPct}% USDT Safety Vault, minimum 1:{botState.config.minRiskRewardRatio.toFixed(1)} R:R gating, Anti-FOMO rejection, automatic break-even stop locking, pre-emptive regime exit, and a {botState.config.dailyMaxDrawdownPct}% daily drawdown circuit breaker. Simulation runs locally without asking for Binance API secret keys — execute real orders directly on Binance Spot.
          </p>
        </div>
      )}
      <SpotStartSlConfirmModal
        open={showPaperStartSlModal}
        botLabel={`Paper Spot Simulator (${formatCompactPaperAccount(botState.config.startingCapitalUsdt)} Virtual)`}
        currentDisableSl={Boolean(botState.config.disableStopLossHoldMode)}
        tpOnlyTargetPct={botState.config.tpOnlyTargetPct ?? 2.5}
        dcaDipStepPct={botState.config.dcaDipStepPct ?? 4.5}
        dcaMaxReentries={botState.config.dcaMaxReentries ?? 2}
        blueChipOnlyNoSl={botState.config.blueChipOnlyNoSl !== false}
        onConfirmLongTermNoSl={() => executeStartPaperSpotBot(true)}
        onConfirmShortTermWithSl={() => executeStartPaperSpotBot(false)}
        onCancel={() => setShowPaperStartSlModal(false)}
      />
    </section>
  );
};
