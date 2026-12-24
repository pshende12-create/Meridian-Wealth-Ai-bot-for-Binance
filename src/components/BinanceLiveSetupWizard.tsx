import React from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { BinanceBotTradePlan } from '../utils/binanceAiBot';
import type { LiveSpotTradeRecord } from '../utils/binanceLiveMonitor';
import {
  BINANCE_REFERRAL_CODE,
  BINANCE_REFERRAL_LINK,
} from '../utils/referral';
import {
  buildBinanceSpotChecklistSteps,
  calcMinFreeUsdtForOrder,
  DEFAULT_BINANCE_LIVE_RISK_PREFS,
  sanitizeLiveRiskPrefs,
  type BinanceExecutionMode,
  type BinanceLiveConnectionStatus,
  type BinanceLiveRiskPrefs,
  type LiveOrderGuardrailResult,
  type ServerOutboundIpStatus,
} from '../utils/binanceLiveSetup';
import {
  formatBinanceTrustedIpList,
  mergeRecentTrustedIps,
} from '../utils/binanceStaticProxy';
import { MultiUserBinanceVaultCard } from './MultiUserBinanceVaultCard';
import { BinanceDecemberPromoCard } from './BinanceDecemberPromoCard';
import { isBinanceDecemberPromoActive } from '../utils/binanceDecemberPromo';

const LIVE_PREFS_STORAGE_KEY = 'smart_ai_binance_live_prefs_v2';
const RECENT_TRUSTED_IPS_STORAGE_KEY = 'smart_ai_binance_recent_trusted_ips_v1';
const QUICK_CAP_PRESETS = [10, 25, 50, 100, 500] as const;

function loadRecentTrustedIps(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_TRUSTED_IPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? mergeRecentTrustedIps(parsed, null) : [];
  } catch {
    return [];
  }
}

function saveRecentTrustedIps(ips: string[]): void {
  try {
    window.localStorage.setItem(RECENT_TRUSTED_IPS_STORAGE_KEY, JSON.stringify(ips));
  } catch {
    // Ignore storage quota errors
  }
}

const SERVER_SECRET_ITEMS: {
  name: string;
  example: string;
  purpose: string;
}[] = [
  {
    name: 'BINANCE_TRADE_API_KEY',
    example: 'Required · Spot-only public key',
    purpose: 'Required · Spot Trading ON, Withdrawals OFF',
  },
  {
    name: 'BINANCE_TRADE_API_SECRET',
    example: 'Required · HMAC signing secret',
    purpose: 'Required · Stays strictly on server (never browser)',
  },
  {
    name: 'BINANCE_TRADE_ENV',
    example: 'Optional (Auto-detected)',
    purpose: 'Optional · App auto-detects Real Binance vs Testnet',
  },
  {
    name: 'BINANCE_LIVE_TRADING_ENABLED',
    example: 'Optional (set false to lock)',
    purpose: 'Optional · Only set "false" if you want a server kill-switch',
  },
  {
    name: 'BINANCE_STATIC_PROXY_URL',
    example: 'Optional · http://user:pass@static-host:port',
    purpose: 'Optional (Permanent Fix) · Routes Spot & Futures API through 1 fixed Static IP so Binance IP never rotates',
  },
];

interface Props {
  userId?: string | null;
  tradePlans: BinanceBotTradePlan[];
  hasPaidOrTrialAccess: boolean;
  onOpenBillingTab: () => void;
  onOpenLiveMonitorTab?: () => void;
  onRecordLiveTrade?: (trade: LiveSpotTradeRecord) => void;
  onOpenExternalInApp?: (url: string, title?: string) => void;
}

interface OrderCheckResponse {
  ok: boolean;
  mode: BinanceExecutionMode;
  executedOnBinance?: boolean;
  awaitingSecrets?: boolean;
  endpointHost?: string;
  orderId?: number | null;
  binanceStatus?: string;
  message?: string;
  error?: string;
  guardrail?: LiveOrderGuardrailResult;
  recordedTrade?: LiveSpotTradeRecord;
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

export const BinanceLiveSetupWizard: React.FC<Props> = ({
  userId,
  tradePlans,
  hasPaidOrTrialAccess,
  onOpenBillingTab,
  onOpenLiveMonitorTab,
  onRecordLiveTrade,
  onOpenExternalInApp,
}) => {
  const [liveStatus, setLiveStatus] = React.useState<BinanceLiveConnectionStatus | null>(null);
  const [testingConnection, setTestingConnection] = React.useState(false);
  const [prefs, setPrefs] = React.useState<BinanceLiveRiskPrefs>(() => loadSavedLivePrefs());
  const [copiedKey, setCopiedKey] = React.useState<string>('');
  const [selectedSymbol, setSelectedSymbol] = React.useState<string>(
    () => tradePlans.find((p) => p.gateApproved)?.symbol || tradePlans[0]?.symbol || 'BTC'
  );
  const [orderUsdtInput, setOrderUsdtInput] = React.useState<number>(10);
  const [confirmLiveOrder, setConfirmLiveOrder] = React.useState<boolean>(false);
  const [checkingOrder, setCheckingOrder] = React.useState<boolean>(false);
  const [orderResult, setOrderResult] = React.useState<OrderCheckResponse | null>(null);
  const [outboundIp, setOutboundIp] = React.useState<ServerOutboundIpStatus | null>(null);
  const [recentTrustedIps, setRecentTrustedIps] = React.useState<string[]>(() =>
    typeof window !== 'undefined' ? loadRecentTrustedIps() : []
  );
  const [loadingOutboundIp, setLoadingOutboundIp] = React.useState<boolean>(false);

  const fetchOutboundIp = React.useCallback(async (forceRefresh = false) => {
    setLoadingOutboundIp(true);
    try {
      const url = forceRefresh
        ? '/api/binance-bot/live/outbound-ip?refresh=1'
        : '/api/binance-bot/live/outbound-ip';
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as ServerOutboundIpStatus;
        setOutboundIp(data);
        if (data.ip || (Array.isArray(data.recentTrustedIps) && data.recentTrustedIps.length > 0)) {
          setRecentTrustedIps((prev) => {
            const combined = [...(data.recentTrustedIps ?? []), ...prev];
            const next = mergeRecentTrustedIps(combined, data.ip);
            saveRecentTrustedIps(next);
            return next;
          });
        }
      }
    } catch {
      setOutboundIp({
        ok: false,
        ip: null,
        checkedAtIso: new Date().toISOString(),
        note: 'Unable to fetch server outbound IP right now. Click Refresh IP to try again.',
      });
    } finally {
      setLoadingOutboundIp(false);
    }
  }, []);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(LIVE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  React.useEffect(() => {
    let active = true;
    fetch('/api/binance-bot/live/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: BinanceLiveConnectionStatus | null) => {
        if (active && data) setLiveStatus(data);
      })
      .catch(() => {
        // Non-blocking fallback
      });
    fetchOutboundIp(false);
    return () => {
      active = false;
    };
  }, [fetchOutboundIp]);

  React.useEffect(() => {
    if (!tradePlans.some((p) => p.symbol === selectedSymbol) && tradePlans.length > 0) {
      const next = tradePlans.find((p) => p.gateApproved) ?? tradePlans[0];
      setSelectedSymbol(next.symbol);
    }
  }, [tradePlans, selectedSymbol]);

  const checklistSteps = React.useMemo(
    () => buildBinanceSpotChecklistSteps(liveStatus, prefs),
    [liveStatus, prefs]
  );

  const selectedPlan = React.useMemo(
    () => tradePlans.find((p) => p.symbol === selectedSymbol) ?? tradePlans[0] ?? null,
    [tradePlans, selectedSymbol]
  );

  const liveSpotUnlocked = Boolean(
    liveStatus?.connected &&
      liveStatus?.permissionsVerified &&
      liveStatus?.withdrawalsDisabled &&
      liveStatus?.serverLiveTradingEnabled
  );

  const handleCopyEnvName = async (envName: string) => {
    try {
      await navigator.clipboard.writeText(envName);
    } catch {
      // Clipboard may be blocked in sandboxed frames
    }
    setCopiedKey(envName);
    window.setTimeout(() => setCopiedKey((cur) => (cur === envName ? '' : cur)), 1800);
  };

  const handleOpenExternal = (url: string, title: string) => {
    if (onOpenExternalInApp) {
      onOpenExternalInApp(url, title);
    } else {
      window.location.assign(url);
    }
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    try {
      const res = await fetch('/api/binance-bot/live/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as BinanceLiveConnectionStatus;
      setLiveStatus(json);
    } catch {
      setLiveStatus({
        configured: false,
        connected: false,
        status: 'error',
        environment: 'testnet',
        endpointHost: 'testnet.binance.vision',
        serverLiveTradingEnabled: false,
        spotTradingEnabled: false,
        withdrawalsDisabled: true,
        permissionsVerified: false,
        freeUsdtBalance: 0,
        totalSpotUsdtEstimate: 0,
        safetyVaultFloorUsdt: 0,
        deployableUsdt: 0,
        requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
        checkedAtIso: new Date().toISOString(),
        message: 'Unable to reach local server endpoint. Please try again.',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSelectMode = (mode: BinanceExecutionMode) => {
    if (mode === 'binance_live_spot' && !liveSpotUnlocked) {
      return;
    }
    setPrefs((prev) => sanitizeLiveRiskPrefs({ ...prev, executionMode: mode }));
    setConfirmLiveOrder(false);
    setOrderResult(null);
  };

  const handleRunOrderCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;

    setCheckingOrder(true);
    setOrderResult(null);
    try {
      const res = await fetch('/api/binance-bot/live/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: selectedPlan.symbol,
          side: selectedPlan.side === 'SHORT_HEDGE' ? 'SELL' : 'BUY',
          executionMode: prefs.executionMode,
          quoteOrderUsdt: Number(orderUsdtInput) || 0,
          entryPrice: selectedPlan.entryPrice,
          stopLossPrice: selectedPlan.stopLossPrice,
          tp1Price: selectedPlan.tp1Price,
          takeProfitPrice: selectedPlan.tp2Price,
          tp3Price: selectedPlan.tp3Price,
          strategyName: selectedPlan.strategyName,
          maxOrderUsdt: prefs.maxOrderUsdt,
          reserveVaultPct: prefs.reserveVaultPct,
          availableUsdt: liveStatus?.connected ? liveStatus.freeUsdtBalance : 0,
          totalUsdtEquity: liveStatus?.connected
            ? liveStatus.totalSpotUsdtEstimate
            : 0,
          confirmLiveOrder: prefs.executionMode === 'binance_live_spot' ? confirmLiveOrder : false,
        }),
      });
      const json = (await res.json()) as OrderCheckResponse;
      setOrderResult(json);
      if (json.ok && json.recordedTrade) {
        onRecordLiveTrade?.(json.recordedTrade);
      }
    } catch {
      setOrderResult({
        ok: false,
        mode: prefs.executionMode,
        error: 'Unable to contact server order guardrail check.',
      });
    } finally {
      setCheckingOrder(false);
    }
  };

  return (
    <div data-testid="binance-live-setup-wizard" className="space-y-5">
      {/* PER-USER AES-256-GCM ENCRYPTED BINANCE API VAULT */}
      <MultiUserBinanceVaultCard userId={userId} />

      {/* EXPRESS 1-TAP QUICK CONNECT CARD (Always visible first on mobile & desktop) */}
      <div
        data-testid="live-express-connect-card"
        className={`p-4 sm:p-5 rounded-xl border space-y-3.5 ${
          liveStatus?.connected
            ? 'border-emerald-500/40 bg-emerald-500/10'
            : liveStatus?.status === 'withdrawal_blocked' || liveStatus?.status === 'error'
              ? 'border-rose-500/40 bg-rose-500/10'
              : 'border-[#0D6E4F]/40 bg-slate-50 dark:bg-[#091020]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`font-bold ${
                  liveStatus?.connected
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : liveStatus?.status === 'error' || liveStatus?.status === 'withdrawal_blocked'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {liveStatus?.connected
                  ? `Connected · ${liveStatus.endpointHost}`
                  : liveStatus?.configured
                    ? 'API Keys Ready · 1-Tap Auto-Connect'
                    : 'Quick 2-Key Setup · Real Binance Spot'}
              </span>
              {outboundIp?.ip && (
                <>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => outboundIp.ip && handleCopyEnvName(outboundIp.ip)}
                    className="font-mono-num text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1"
                  >
                    <span>IP: {outboundIp.ip}</span>
                    {copiedKey === outboundIp.ip ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3 text-slate-400" />
                    )}
                  </button>
                </>
              )}
            </div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {liveStatus?.connected
                ? `Real Spot Free Balance: $${liveStatus.freeUsdtBalance.toFixed(2)} USDT (Deployable $${liveStatus.deployableUsdt.toFixed(2)})`
                : 'Express Binance Spot Connect (Auto-Detects Real vs Testnet)'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {liveStatus?.message ||
                'Add just BINANCE_TRADE_API_KEY + BINANCE_TRADE_API_SECRET in Secrets, whitelist the Server IP on Binance, and tap Auto-Connect below.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={testingConnection}
              data-testid="live-express-connect-btn"
              onClick={handleTestConnection}
              className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {testingConnection ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>
                {liveStatus?.connected ? 'Re-Sync Live Balance' : 'Auto-Connect Binance Now'}
              </span>
            </button>

            {liveSpotUnlocked && prefs.executionMode !== 'binance_live_spot' && (
              <button
                type="button"
                data-testid="live-express-arm-spot-btn"
                onClick={() => handleSelectMode('binance_live_spot')}
                className="h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Arm Live Spot 1x (${prefs.maxOrderUsdt} Cap)</span>
              </button>
            )}

            {liveStatus?.connected && onOpenLiveMonitorTab && (
              <button
                type="button"
                onClick={onOpenLiveMonitorTab}
                className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:border-[#0D6E4F] text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap"
              >
                Open Live Trade Monitor →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* New Binance Account Referral Strip (Auto-switches to December Tournament while active, then reverts) */}
      {isBinanceDecemberPromoActive() ? (
        <BinanceDecemberPromoCard variant="compact" />
      ) : (
      <div
        data-testid="live-setup-binance-referral-banner"
        className="p-3.5 sm:p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 flex flex-col md:flex-row md:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5">
          <Gift className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-slate-900 dark:text-white">
              New to Binance? Create Account &amp; Claim Refer2Earn USDC Rewards
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
              Sign up via our official partner link with referral code{' '}
              <strong className="font-mono-num text-slate-900 dark:text-amber-300">
                {BINANCE_REFERRAL_CODE}
              </strong>{' '}
              before creating your Spot API keys.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyEnvName(BINANCE_REFERRAL_CODE)}
            aria-label="Copy Binance referral code"
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-mono-num font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copiedKey === BINANCE_REFERRAL_CODE ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                Copied {BINANCE_REFERRAL_CODE}
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                Code: {BINANCE_REFERRAL_CODE}
              </>
            )}
          </button>
          <a
            href={BINANCE_REFERRAL_LINK}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            data-testid="live-setup-binance-referral-cta"
            className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            Create Binance Account
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
      )}

      {/* 4-Step Guided Progress Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {checklistSteps.map((step) => {
          const isComplete = step.status === 'complete';
          const isBlocked = step.status === 'blocked';
          const isActive = step.status === 'active';
          return (
            <div
              key={step.id}
              data-testid={`live-step-${step.stepNumber}`}
              className={`p-3.5 rounded-xl border ${
                isBlocked
                  ? 'border-rose-500/40 bg-rose-500/5'
                  : isComplete
                    ? 'border-emerald-500/35 bg-emerald-500/5'
                    : isActive
                      ? 'border-amber-500/40 bg-amber-500/5'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-num font-bold text-slate-500 dark:text-slate-400">
                  STEP {step.stepNumber}
                </span>
                {isBlocked ? (
                  <ShieldAlert className="w-4 h-4 text-rose-500" />
                ) : isComplete ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                )}
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">
                {step.title}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {step.summary}
              </p>
            </div>
          );
        })}
      </div>

      {/* Main 2-Column Setup & Verification Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Left Column: Steps 1 & 2 (Binance Key Rules + Server Secrets) */}
        <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                Steps 1 &amp; 2 · Zero-Browser-Key Custody Architecture
              </p>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                How to Connect Your Binance Account Safely
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  handleOpenExternal(
                    'https://testnet.binance.vision/',
                    'Binance Spot Testnet'
                  )
                }
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0D6E4F] text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              >
                <span>Spot Testnet</span>
                <ExternalLink className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  handleOpenExternal(
                    'https://www.binance.com/en/my/settings/api-management',
                    'Binance API Management'
                  )
                }
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-amber-500/50 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
              >
                <span>Binance API</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Strict Binance Permission Matrix */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                1. Enable Reading
              </span>
              <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                REQUIRED · ON
              </span>
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                2. Enable Spot &amp; Margin Trading (1x Spot Only)
              </span>
              <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                ON FOR AUTO-ORDERS
              </span>
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-2 bg-rose-500/5">
              <span className="text-rose-700 dark:text-rose-300 font-semibold">
                3. Enable Withdrawals
              </span>
              <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                MUST BE OFF (HARD BLOCK)
              </span>
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-slate-700 dark:text-slate-200 font-medium">
                4. Restrict Access to Trusted IPs
              </span>
              <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300">
                REQUIRED FOR SPOT
              </span>
            </div>
          </div>

          {/* 1-Click Server Outbound IP & Permanent Static-IP Proxy Helper */}
          <div
            data-testid="live-server-ip-card"
            className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Globe className="w-3.5 h-3.5 text-[#0D6E4F] dark:text-emerald-400" />
                <span>Server Outbound IP (for Binance Whitelist)</span>
                <span
                  data-testid="static-ip-proxy-badge"
                  className={`text-[10px] font-mono-num font-bold px-2 py-0.5 rounded ${
                    outboundIp?.staticProxyEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {outboundIp?.staticProxyEnabled
                    ? `Static IP Active${outboundIp.staticProxyHost ? ` · ${outboundIp.staticProxyHost}` : ''}`
                    : 'Dynamic Cloud IP · Static Proxy Ready'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={loadingOutboundIp || !outboundIp?.ip}
                  data-testid="live-copy-server-ip-btn"
                  onClick={() => outboundIp?.ip && handleCopyEnvName(outboundIp.ip)}
                  className="h-7 px-2.5 rounded-md bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                >
                  {outboundIp?.ip && copiedKey === outboundIp.ip ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied IP</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Server IP</span>
                    </>
                  )}
                </button>
                {recentTrustedIps.length > 0 && (
                  <button
                    type="button"
                    data-testid="live-copy-all-trusted-ips-btn"
                    onClick={() => handleCopyEnvName(formatBinanceTrustedIpList(recentTrustedIps))}
                    className="h-7 px-2.5 rounded-md border border-emerald-500/40 bg-white dark:bg-[#0B1222] hover:border-[#0D6E4F] text-[11px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"
                  >
                    {copiedKey === formatBinanceTrustedIpList(recentTrustedIps) ? (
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
                  data-testid="live-refresh-server-ip-btn"
                  aria-label="Refresh server outbound IP"
                  onClick={() => fetchOutboundIp(true)}
                  className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:border-[#0D6E4F] text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingOutboundIp ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
              <span
                data-testid="live-server-ip-value"
                className="font-mono-num text-xs font-extrabold text-emerald-700 dark:text-emerald-400"
              >
                {loadingOutboundIp
                  ? 'Detecting server IP...'
                  : outboundIp?.ip || 'Unavailable — click Refresh'}
              </span>
              {outboundIp?.provider && (
                <span className="text-[10px] font-mono-num text-slate-400">
                  via {outboundIp.provider}
                </span>
              )}
            </div>
            {outboundIp?.staticProxyError && (
              <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                Static Proxy Config Error: {outboundIp.staticProxyError}
              </p>
            )}
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              {outboundIp?.staticProxyEnabled ? (
                <>
                  <strong className="text-emerald-700 dark:text-emerald-300">Permanent Static IP Active:</strong> All Binance Spot &amp; Futures signed orders exit via this single fixed IP — whitelist it once on Binance.
                </>
              ) : (
                <>
                  <strong>Quick Tip:</strong> Paste <em>Copy Binance List</em> (space-separated, up to 20 IPs) so old IPs stay saved. For <strong>zero IP changes forever</strong>, add <code className="font-mono-num font-bold text-slate-800 dark:text-slate-200">BINANCE_STATIC_PROXY_URL</code> (e.g. QuotaGuard Static / Fixie / fixed-IP VPS proxy) in AI Studio Settings → Secrets — both Spot &amp; Futures will automatically route through 1 permanent IP.
                </>
              )}
            </p>
          </div>

          {/* Server Secrets Checklist (Zero browser input fields) */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <Server className="w-3.5 h-3.5 text-[#0D6E4F] dark:text-emerald-400" />
              <span>Add These Variables in AI Studio Settings → Secrets</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              For your protection, this app <strong className="text-slate-800 dark:text-slate-200">never asks you to paste Binance API secrets into browser forms</strong>. All HMAC-SHA256 signing happens strictly on the server.
            </p>
            <div className="space-y-1.5">
              {SERVER_SECRET_ITEMS.map((item) => (
                <div
                  key={item.name}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono-num text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.name}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.purpose}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Copy ${item.name}`}
                    onClick={() => handleCopyEnvName(item.name)}
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#0D6E4F] text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedKey === item.name ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Steps 3 & 4 (Connection Tester, Mode Toggle, Risk Cap & Pre-Flight) */}
        <div className="space-y-4">
          {/* Step 3: Live Connection & Zero-Withdrawal Audit */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Step 3 · Server Permission &amp; Withdrawal Audit
                </p>
                <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  Verify Binance Spot Connection
                </h3>
              </div>
              <button
                type="button"
                disabled={testingConnection}
                data-testid="live-wizard-test-conn-btn"
                onClick={handleTestConnection}
                className="h-9 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
              >
                {testingConnection ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Test Binance Connection</span>
              </button>
            </div>

            <div
              data-testid="live-wizard-status-box"
              className={`p-3 rounded-lg border text-xs space-y-2 ${
                liveStatus?.status === 'withdrawal_blocked'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200'
                  : liveStatus?.connected
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[11px]">
                <span>
                  Host:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {liveStatus?.endpointHost ?? 'testnet.binance.vision'}
                  </strong>{' '}
                  ({liveStatus?.environment ?? 'testnet'})
                </span>
                <span>
                  Withdrawals:{' '}
                  <strong
                    className={
                      liveStatus?.withdrawalsDisabled !== false
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {liveStatus?.withdrawalsDisabled !== false ? 'OFF (SAFE)' : 'ON (BLOCKED)'}
                  </strong>
                </span>
              </div>
              <p className="leading-relaxed">
                {liveStatus?.message ||
                  'Click "Test Binance Connection" to verify server secrets, Spot trading permission, and Free USDT balance.'}
              </p>
              {liveStatus?.connected && (
                <div className="pt-2 border-t border-emerald-500/20 grid grid-cols-3 gap-2 font-mono-num text-[11px]">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Free USDT</span>
                    <strong className="text-slate-900 dark:text-white">
                      ${liveStatus.freeUsdtBalance.toFixed(2)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">30% Vault Lock</span>
                    <strong className="text-slate-900 dark:text-white">
                      ${liveStatus.safetyVaultFloorUsdt.toFixed(2)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Deployable</span>
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      ${liveStatus.deployableUsdt.toFixed(2)}
                    </strong>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step 4: Execution Mode Toggle & Pre-Flight Spot Order Guardrail Check */}
          <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Step 4 · Execution Mode &amp; Hard Risk Cap
                </p>
                <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  Choose Binance Test Order or Live 1x Spot
                </h3>
              </div>
              {!hasPaidOrTrialAccess && (
                <button
                  type="button"
                  onClick={onOpenBillingTab}
                  className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline"
                >
                  Activate Trial First →
                </button>
              )}
            </div>

            {/* 2 Real-Account Execution Mode Buttons (Paper Simulator lives separately) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: 'binance_test_order',
                    title: 'Binance Test Order ($0)',
                    sub: '/api/v3/order/test · Signed check on real Binance',
                    locked: false,
                  },
                  {
                    id: 'binance_live_spot',
                    title: 'Live Spot (1x Only)',
                    sub: liveSpotUnlocked
                      ? 'Armed · Vault & Cap locked'
                      : 'Locked until Step 3 + Live flag',
                    locked: !liveSpotUnlocked,
                  },
                ] as const
              ).map((mode) => {
                const selected = prefs.executionMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    disabled={mode.locked}
                    aria-pressed={selected}
                    data-testid={`live-mode-${mode.id}`}
                    onClick={() => handleSelectMode(mode.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-[#0D6E4F] bg-[#0D6E4F]/10 text-slate-900 dark:text-white'
                        : mode.locked
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#070D19] text-slate-400 cursor-not-allowed opacity-70'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between gap-1">
                      <span>{mode.title}</span>
                      {mode.locked && <Lock className="w-3 h-3 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {mode.sub}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Hard Risk Controls & Pre-Flight Order Simulator */}
            <form onSubmit={handleRunOrderCheck} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="live-wizard-pair"
                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1"
                  >
                    Spot Pair (Scanner)
                  </label>
                  <select
                    id="live-wizard-pair"
                    data-testid="live-wizard-pair-select"
                    value={selectedSymbol}
                    onChange={(e) => setSelectedSymbol(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-mono-num font-semibold text-slate-900 dark:text-white"
                  >
                    {tradePlans.map((p) => (
                      <option key={p.symbol} value={p.symbol}>
                        {p.pair} (1:{p.rewardToRiskRatio.toFixed(1)} R:R)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="live-wizard-order-usdt"
                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1"
                  >
                    Order Size (USDT)
                  </label>
                  <input
                    id="live-wizard-order-usdt"
                    data-testid="live-wizard-order-input"
                    type="number"
                    min={10}
                    max={25000}
                    step={5}
                    value={orderUsdtInput}
                    onChange={(e) => setOrderUsdtInput(Number(e.target.value) || 0)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-mono-num font-bold text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="live-wizard-max-cap"
                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1"
                  >
                    Max Cap ($) / Vault (%)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      id="live-wizard-max-cap"
                      data-testid="live-wizard-max-order-input"
                      type="number"
                      min={10}
                      max={25000}
                      step={10}
                      aria-label="Maximum USDT per Spot order"
                      value={prefs.maxOrderUsdt}
                      onChange={(e) =>
                        setPrefs((prev) =>
                          sanitizeLiveRiskPrefs({
                            ...prev,
                            maxOrderUsdt: Number(e.target.value) || 10,
                          })
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-mono-num font-bold text-center text-slate-900 dark:text-white"
                    />
                    <input
                      data-testid="live-wizard-vault-input"
                      type="number"
                      min={30}
                      max={80}
                      step={5}
                      aria-label="Minimum USDT Safety Vault percentage"
                      value={prefs.reserveVaultPct}
                      onChange={(e) =>
                        setPrefs((prev) =>
                          sanitizeLiveRiskPrefs({
                            ...prev,
                            reserveVaultPct: Number(e.target.value) || 30,
                          })
                        )
                      }
                      className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-mono-num font-bold text-center text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Quick Max Cap Presets + Real USDT Wallet Requirement */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Quick Limit:
                  </span>
                  {QUICK_CAP_PRESETS.map((preset) => {
                    const active = prefs.maxOrderUsdt === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        data-testid={`live-cap-preset-${preset}`}
                        onClick={() => {
                          setPrefs((prev) =>
                            sanitizeLiveRiskPrefs({
                              ...prev,
                              maxOrderUsdt: preset,
                            })
                          );
                          setOrderUsdtInput((cur) => (cur > preset ? preset : cur));
                        }}
                        className={`h-6 px-2 rounded-md text-[11px] font-mono-num font-bold border transition-colors ${
                          active
                            ? 'border-[#0D6E4F] bg-[#0D6E4F] text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-300 hover:border-[#0D6E4F]'
                        }`}
                      >
                        ${preset}
                      </button>
                    );
                  })}
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    (Default $10 · up to $25,000)
                  </span>
                </div>
                <span className="text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                  Min Spot Balance for ${Math.max(10, Number(orderUsdtInput) || 10)}:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    ${calcMinFreeUsdtForOrder(orderUsdtInput, prefs.reserveVaultPct).toFixed(2)} USDT
                  </strong>
                </span>
              </div>

              {prefs.executionMode === 'binance_live_spot' && (
                <label className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="live-wizard-confirm-real-checkbox"
                    checked={confirmLiveOrder}
                    onChange={(e) => setConfirmLiveOrder(e.target.checked)}
                    className="mt-0.5 rounded border-amber-400 text-[#0D6E4F]"
                  />
                  <span>
                    I confirm this will submit a real 1x Spot order on{' '}
                    <strong>{liveStatus?.endpointHost}</strong> using my server-configured Spot-only key (Withdrawals OFF).
                  </span>
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={checkingOrder || !selectedPlan}
                  data-testid="live-wizard-preflight-btn"
                  className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  {checkingOrder ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {prefs.executionMode === 'binance_live_spot'
                      ? 'Submit Live 1x Spot Order'
                      : 'Run Binance /order/test Check'}
                  </span>
                </button>

                {selectedPlan && (
                  <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    SL ${selectedPlan.stopLossPrice.toFixed(2)} · TP2 $
                    {selectedPlan.tp2Price.toFixed(2)}
                  </span>
                )}
              </div>
            </form>

            {/* Pre-Flight / Dispatch Result Matrix */}
            {orderResult && (
              <div
                data-testid="live-wizard-order-result"
                className={`p-3 rounded-lg border text-xs space-y-2 ${
                  orderResult.ok
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                }`}
              >
                <div className="flex items-start gap-2 font-semibold">
                  {orderResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <span>{orderResult.message || orderResult.error}</span>
                </div>

                {orderResult.guardrail && (
                  <div className="pt-2 border-t border-slate-200/50 dark:border-slate-700/60 space-y-1">
                    {orderResult.guardrail.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className="flex items-start justify-between gap-2 text-[11px]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {chk.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          )}
                          <strong className="text-slate-900 dark:text-white">{chk.label}:</strong>{' '}
                          <span className="text-slate-600 dark:text-slate-300">{chk.detail}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {orderResult.ok && onOpenLiveMonitorTab && (
                  <div className="pt-2 border-t border-emerald-500/20 flex justify-end">
                    <button
                      type="button"
                      onClick={onOpenLiveMonitorTab}
                      className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
                    >
                      Track Live Status, P&amp;L &amp; Trailing TP in Live Trade Monitor →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
