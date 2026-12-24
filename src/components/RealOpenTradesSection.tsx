import React from 'react';
import {
  Activity,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type { EnrichedLiveSpotHolding, LiveSpotTradeRecord } from '../utils/binanceLiveMonitor';
import { formatTradeDateTime } from '../utils/binanceLiveMonitor';
import type { OpenFuturesPosition } from '../utils/binanceFuturesScalper';
import type { BotWorkspaceDesk } from '../utils/botWorkspace';
import { BOT_AUTO_REPORT_SYNCED_EVENT } from '../utils/botAutoReportClient';
import {
  deskToMarketFilter,
  filterRealOpenTrades,
  normalizeRealOpenTrades,
  summarizeRealOpenTrades,
  type RealOpenTradeFilter,
  type UnifiedRealOpenTrade,
} from '../utils/realOpenTrades';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface Props {
  onSelectDesk: (desk: BotWorkspaceDesk) => void;
  activeDesk?: BotWorkspaceDesk;
  onJumpToDeskControls?: (desk: BotWorkspaceDesk) => void;
}

interface SpotActivityResponse {
  status?: {
    connected?: boolean;
    message?: string;
    endpointHost?: string;
  } | null;
  spotHoldings?: EnrichedLiveSpotHolding[];
  orders?: LiveSpotTradeRecord[];
  isCachedSnapshot?: boolean;
  snapshotCapturedAtIso?: string | null;
  syncedAtIso?: string;
}

interface FuturesActivityResponse {
  status?: {
    connected?: boolean;
    message?: string;
    endpointHost?: string;
    availableMarginUsdt?: number;
  } | null;
  openPositions?: OpenFuturesPosition[];
  syncedAtIso?: string;
}

function fmtPrice(val: number | null): string {
  if (val === null || !Number.isFinite(val) || val <= 0) return '—';
  if (val >= 1000) {
    return `$${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (val >= 1) return `$${val.toFixed(3)}`;
  if (val >= 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(6)}`;
}

function fmtSignedUsd(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  const digits = abs >= 10 ? 2 : 3;
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

function fmtSignedPct(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${Math.abs(val).toFixed(2)}%`;
}

function fmtQty(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  if (qty >= 1000) return qty.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (qty >= 1) return qty.toFixed(4).replace(/\.?0+$/, '');
  return qty.toFixed(6).replace(/\.?0+$/, '');
}

export const RealOpenTradesSection: React.FC<Props> = ({
  onSelectDesk,
  activeDesk,
  onJumpToDeskControls,
}) => {
  const [filter, setFilter] = React.useState<RealOpenTradeFilter>(() =>
    deskToMarketFilter(activeDesk)
  );
  React.useEffect(() => {
    if (activeDesk) {
      setFilter(deskToMarketFilter(activeDesk));
    }
  }, [activeDesk]);
  const [expanded, setExpanded] = React.useState(true);
  const [showAllTrades, setShowAllTrades] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    setShowAllTrades(false);
  }, [filter]);
  const [refreshing, setRefreshing] = React.useState(false);

  const [spotHoldings, setSpotHoldings] = React.useState<EnrichedLiveSpotHolding[]>([]);
  const [spotOrders, setSpotOrders] = React.useState<LiveSpotTradeRecord[]>([]);
  const [spotConnected, setSpotConnected] = React.useState<boolean | null>(null);
  const [spotIsCached, setSpotIsCached] = React.useState(false);
  const [spotNote, setSpotNote] = React.useState<string>('');

  const [futuresPositions, setFuturesPositions] = React.useState<OpenFuturesPosition[]>([]);
  const [futuresConnected, setFuturesConnected] = React.useState<boolean | null>(null);
  const [futuresNote, setFuturesNote] = React.useState<string>('');

  const [lastSyncedIso, setLastSyncedIso] = React.useState<string | null>(null);
  const [futuresSyncing, setFuturesSyncing] = React.useState(false);
  const [armingPair, setArmingPair] = React.useState<string | null>(null);
  const [managedTradeId, setManagedTradeId] = React.useState<string | null>(null);
  const [confirmExitTradeId, setConfirmExitTradeId] = React.useState<string | null>(null);
  const [closingTradeId, setClosingTradeId] = React.useState<string | null>(null);
  const [slActionNotice, setSlActionNotice] = React.useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchLiveRealOpenTrades = React.useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setFuturesSyncing(true);

    const fetchWithTimeout = (url: string) => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 7_000);
      return fetch(url, { signal: controller.signal })
        .catch(() => null)
        .finally(() => window.clearTimeout(timer));
    };

    const spotTask = fetchWithTimeout('/api/binance-bot/live/activity').then(async (spotRes) => {
      if (!mountedRef.current) return;
      if (spotRes && spotRes.ok) {
        const spotJson = (await spotRes.json().catch(() => null)) as SpotActivityResponse | null;
        if (spotJson && mountedRef.current) {
          const incomingSpot = Array.isArray(spotJson.spotHoldings) ? spotJson.spotHoldings : [];
          const nextSpotConnected = Boolean(spotJson.status?.connected);
          if (incomingSpot.length > 0 || nextSpotConnected) {
            setSpotHoldings(incomingSpot);
          }
          setSpotOrders(Array.isArray(spotJson.orders) ? spotJson.orders : []);
          setSpotConnected(nextSpotConnected);
          setSpotIsCached(Boolean(spotJson.isCachedSnapshot));
          setSpotNote(spotJson.status?.message ?? '');
        }
      }
      if (mountedRef.current) {
        setLastSyncedIso(new Date().toISOString());
        setLoading(false);
      }
    });

    const futuresTask = fetchWithTimeout('/api/binance-futures/activity')
      .then(async (futuresRes) => {
        if (!mountedRef.current) return;
        if (futuresRes && futuresRes.ok) {
          const futJson = (await futuresRes.json().catch(() => null)) as FuturesActivityResponse | null;
          if (futJson && mountedRef.current) {
            const incomingFut = Array.isArray(futJson.openPositions) ? futJson.openPositions : [];
            const nextFutConnected = Boolean(futJson.status?.connected);
            if (incomingFut.length > 0 || nextFutConnected) {
              setFuturesPositions(incomingFut);
            }
            setFuturesConnected(nextFutConnected);
            setFuturesNote(futJson.status?.message ?? '');
          }
        }
        if (mountedRef.current) {
          setLastSyncedIso(new Date().toISOString());
          setLoading(false);
        }
      })
      .finally(() => {
        if (mountedRef.current) setFuturesSyncing(false);
      });

    await Promise.allSettled([spotTask, futuresTask]);
    if (mountedRef.current) {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleArmFuturesSl = React.useCallback(
    async (trade: UnifiedRealOpenTrade) => {
      const apiPair = trade.pair.replace('/', '').toUpperCase();
      setArmingPair(apiPair);
      setSlActionNotice(null);
      try {
        const res = await fetch('/api/binance-futures/attach-sl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pair: apiPair,
            stopLossPrice: trade.plannedStopLossPrice ?? undefined,
          }),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          error?: string;
        } | null;
        if (json?.ok) {
          setSlActionNotice({
            ok: true,
            text: json.message || `Exchange SL armed on ${trade.pair}.`,
          });
          await fetchLiveRealOpenTrades(true);
        } else {
          setSlActionNotice({
            ok: false,
            text: json?.error || `Could not attach SL on ${trade.pair}.`,
          });
        }
      } catch {
        setSlActionNotice({
          ok: false,
          text: `Network error while arming SL on ${trade.pair}.`,
        });
      } finally {
        if (mountedRef.current) setArmingPair(null);
      }
    },
    [fetchLiveRealOpenTrades]
  );

  const handleConfirmRealClose = React.useCallback(
    async (trade: UnifiedRealOpenTrade) => {
      setClosingTradeId(trade.id);
      setSlActionNotice(null);
      try {
        const isFutures = trade.market === 'futures';
        const url = isFutures
          ? '/api/binance-futures/close-position'
          : '/api/binance-bot/live/close-position';
        const payload = isFutures
          ? { pair: trade.pair.replace('/', '').toUpperCase() }
          : {
              symbol: trade.symbol,
              quantity:
                trade.freeQty && trade.freeQty > 0 ? trade.freeQty : trade.quantity,
            };
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          error?: string;
        } | null;
        if (json?.ok) {
          setSlActionNotice({
            ok: true,
            text: json.message || `Closed real ${trade.pair} position at market.`,
          });
          setConfirmExitTradeId(null);
          setManagedTradeId(null);
          window.dispatchEvent(new Event(BOT_AUTO_REPORT_SYNCED_EVENT));
          await fetchLiveRealOpenTrades(true);
        } else {
          setSlActionNotice({
            ok: false,
            text:
              json?.error ||
              json?.message ||
              `Could not close ${trade.pair}. Check Binance connection in Setup.`,
          });
        }
      } catch {
        setSlActionNotice({
          ok: false,
          text: `Network error while closing real ${trade.pair} position.`,
        });
      } finally {
        if (mountedRef.current) setClosingTradeId(null);
      }
    },
    [fetchLiveRealOpenTrades]
  );

  React.useEffect(() => {
    void fetchLiveRealOpenTrades(false);
    const onSynced = () => void fetchLiveRealOpenTrades(false);
    window.addEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
    const interval = window.setInterval(() => {
      void fetchLiveRealOpenTrades(false);
    }, 6_000);
    return () => {
      window.removeEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
      window.clearInterval(interval);
    };
  }, [fetchLiveRealOpenTrades]);

  const allTrades = React.useMemo(
    () =>
      normalizeRealOpenTrades({
        spotHoldings,
        futuresPositions,
        spotOrders,
        spotIsCachedSnapshot: spotIsCached,
      }),
    [spotHoldings, futuresPositions, spotOrders, spotIsCached]
  );

  const allSummary = React.useMemo(() => summarizeRealOpenTrades(allTrades), [allTrades]);
  const visibleTrades = React.useMemo(
    () => filterRealOpenTrades(allTrades, filter),
    [allTrades, filter]
  );
  const summary = React.useMemo(
    () => summarizeRealOpenTrades(visibleTrades),
    [visibleTrades]
  );

  const pnlPositive = summary.combinedUnrealizedPnlUsdt > 0;
  const pnlNegative = summary.combinedUnrealizedPnlUsdt < 0;
  const scopeTitle =
    filter === 'futures'
      ? 'Open Trades — Real Futures (USDT-M)'
      : filter === 'spot'
        ? 'Open Trades — Real Spot (1x USDT)'
        : 'Open Trades — Real Spot & Real Futures';
  const scopeSubtitle =
    filter === 'futures'
      ? 'USDT-M Futures Only'
      : filter === 'spot'
        ? 'Spot 1x USDT Only'
        : 'Spot 1x + USDT-M Futures';

  return (
    <section
      id="real-open-trades-section"
      data-testid="real-open-trades-section"
      data-active-filter={filter}
      aria-label="Real Spot and Real Futures Open Trades"
      className="rounded-xl border border-amber-500/30 dark:border-amber-500/30 bg-white dark:bg-[#0A101E] p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-amber-700 dark:text-[#F5D06F]">
              Real Exchange Only
            </span>
            <span aria-hidden="true">·</span>
            <span>{scopeSubtitle}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num tabular-nums">
              {lastSyncedIso
                ? `Live Sync ${new Date(lastSyncedIso).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}${futuresSyncing && futuresConnected === null ? ' · Syncing Futures...' : ''}`
                : 'Connecting...'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
              {scopeTitle}
            </h2>
            <span
              data-testid="real-open-active-count-badge"
              className="font-mono-num tabular-nums text-xs font-bold text-slate-600 dark:text-slate-300"
            >
              ({summary.totalOpenCount} active)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Segmented Filter Controls */}
          <div
            role="group"
            aria-label="Filter real open trades by market"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070B16] border border-slate-200 dark:border-amber-500/20"
          >
            {(
              [
                { id: 'spot', label: `Real Spot (${allSummary.spotOpenCount})` },
                { id: 'futures', label: `Real Futures (${allSummary.futuresOpenCount})` },
                { id: 'all', label: `All (${allSummary.totalOpenCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`real-open-filter-${opt.id}`}
                onClick={() => setFilter(opt.id)}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  filter === opt.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="real-open-trades-refresh-btn"
            onClick={() => void fetchLiveRealOpenTrades(true)}
            disabled={refreshing}
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] hover:border-emerald-500/60 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse open trades section' : 'Expand open trades section'}
            onClick={() => setExpanded((prev) => !prev)}
            className="h-10 w-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] text-slate-600 dark:text-slate-300 inline-flex items-center justify-center shrink-0"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Real-Time Summary KPI Strip (Strictly Scoped to Selected Market Filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? 'Active Futures Positions'
              : filter === 'spot'
                ? 'Active Spot Positions'
                : 'Active Real Positions'}
          </p>
          <p
            data-testid="real-open-kpi-count"
            className="mt-0.5 font-mono-num tabular-nums text-lg font-extrabold text-slate-900 dark:text-white"
          >
            {summary.totalOpenCount}
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? `${summary.futuresOpenCount} Real Futures open`
              : filter === 'spot'
                ? `${summary.spotOpenCount} Real Spot open`
                : `${summary.spotOpenCount} Spot · ${summary.futuresOpenCount} Futures`}
          </p>
        </div>

        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? 'Futures Unrealized P&L'
              : filter === 'spot'
                ? 'Spot Unrealized P&L'
                : 'Live Unrealized P&L'}
          </p>
          <p
            data-testid="real-open-kpi-pnl"
            className={`mt-0.5 font-mono-num tabular-nums text-lg font-extrabold inline-flex items-center gap-1 ${
              pnlPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : pnlNegative
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
            }`}
          >
            {pnlPositive ? (
              <TrendingUp className="w-4 h-4 shrink-0" />
            ) : pnlNegative ? (
              <TrendingDown className="w-4 h-4 shrink-0" />
            ) : null}
            <span>{fmtSignedUsd(summary.combinedUnrealizedPnlUsdt)}</span>
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            Net ROE {fmtSignedPct(summary.combinedRoePct)}
          </p>
        </div>

        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? 'Futures Margin Deployed'
              : filter === 'spot'
                ? 'Spot Capital Deployed'
                : 'Capital & Margin Deployed'}
          </p>
          <p
            data-testid="real-open-kpi-capital"
            className="mt-0.5 font-mono-num tabular-nums text-lg font-extrabold text-slate-900 dark:text-white"
          >
            ${summary.combinedCapitalDeployedUsdt.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            Exposure ${summary.combinedNotionalUsdt.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>

        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? 'Futures Shield Status'
              : filter === 'spot'
                ? 'Spot Shield Status'
                : 'Exchange Shield Status'}
          </p>
          <p
            data-testid="real-open-kpi-shield"
            className="mt-0.5 font-mono-num tabular-nums text-lg font-extrabold text-slate-900 dark:text-white"
          >
            {summary.protectedCount} / {summary.totalOpenCount} Armed
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            {summary.breakEvenLockedCount} Break-Even Locked
          </p>
        </div>
      </div>

      {/* Connection Status Line (Scoped to active filter) */}
      {((filter !== 'futures' && spotConnected === false) ||
        (filter !== 'spot' && futuresConnected === false)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#080F1E] border border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 dark:text-slate-300">
            {filter !== 'futures' && (
              <span>
                Real Spot:{' '}
                <strong
                  className={
                    spotConnected
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-300'
                  }
                >
                  {spotConnected
                    ? 'Connected Live'
                    : spotIsCached
                      ? 'Cached Holdings (Re-Sync Needed)'
                      : 'Sync Paused'}
                </strong>
              </span>
            )}
            {filter === 'all' && <span aria-hidden="true">·</span>}
            {filter !== 'spot' && (
              <span>
                Real Futures:{' '}
                <strong
                  className={
                    futuresConnected
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-300'
                  }
                >
                  {futuresConnected ? 'Connected Live' : 'Sync Paused'}
                </strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {filter !== 'futures' && spotConnected === false && (
              <button
                type="button"
                onClick={() => onSelectDesk('live')}
                className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                Check Spot Sync →
              </button>
            )}
            {filter !== 'spot' && futuresConnected === false && (
              <button
                type="button"
                onClick={() => onSelectDesk('futures_scalp')}
                className="font-semibold text-amber-700 dark:text-amber-400 hover:underline whitespace-nowrap"
              >
                Check Futures Sync →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inline SL Action Feedback Banner */}
      {slActionNotice && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
            slActionNotice.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{slActionNotice.text}</span>
          <button
            type="button"
            onClick={() => setSlActionNotice(null)}
            className="text-[11px] font-bold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Body: Loading / Empty / Live Open Trades List */}
      {expanded && (
        <>
          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-24 rounded-lg bg-slate-100 dark:bg-slate-800/50 animate-pulse"
                />
              ))}
            </div>
          ) : visibleTrades.length === 0 ? (
            <div
              data-testid="real-open-trades-empty"
              className="py-6 px-4 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080F1E] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-sm font-display font-bold text-slate-900 dark:text-white">
                  {filter === 'all'
                    ? 'No Real Spot or Real Futures trades are currently open'
                    : filter === 'spot'
                      ? 'No Real Spot positions are currently open'
                      : 'No Real Futures positions are currently open'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                  {filter === 'futures'
                    ? 'Only live Binance USDT-M Futures positions appear here. As soon as a Futures order fills, Entry, Mark Price, ROE, Liquidation Buffer, SL/TP, and Trailing telemetry sync every 6 seconds.'
                    : filter === 'spot'
                      ? 'Only live Binance Real Spot holdings appear here. As soon as a Spot order fills, Entry, Live Price, P&L, SL/TP, and Break-Even telemetry sync every 6 seconds.'
                      : 'Live Binance Real Spot and Real USDT-M Futures positions appear here (Paper trades stay separate). Telemetry syncs automatically every 6 seconds.'}
                </p>
                {filter === 'futures' && futuresNote && futuresConnected === false && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 pt-0.5">
                    {futuresNote}
                  </p>
                )}
                {filter === 'spot' && spotNote && spotConnected === false && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 pt-0.5">
                    {spotNote}
                  </p>
                )}
                {filter === 'all' &&
                  (spotNote || futuresNote) &&
                  spotConnected === false &&
                  futuresConnected === false && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 pt-0.5">
                      {spotNote || futuresNote}
                    </p>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {filter !== 'futures' && (
                  <button
                    type="button"
                    onClick={() => onSelectDesk('live')}
                    className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>Open Real Spot</span>
                  </button>
                )}
                {filter !== 'spot' && (
                  <button
                    type="button"
                    onClick={() => onSelectDesk('futures_scalp')}
                    className={`h-10 px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      filter === 'futures'
                        ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                        : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1221] hover:border-amber-500/60 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <span>Open Real Futures</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {slicePreviewItems(visibleTrades, showAllTrades, 4).visibleItems.map((trade: UnifiedRealOpenTrade) => {
                const isUp = (trade.unrealizedPnlUsdt ?? 0) > 0;
                const isDown = (trade.unrealizedPnlUsdt ?? 0) < 0;
                return (
                  <article
                    key={trade.id}
                    data-testid={`real-open-trade-row-${trade.id}`}
                    className="py-4 space-y-3"
                  >
                    {/* Top Line: Asset Identity + Live P&L + Manage Action */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-bold ${
                              trade.market === 'futures'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {trade.market === 'futures'
                              ? `Real Futures · ${trade.leverage}x Isolated`
                              : 'Real Spot · 1x'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-bold ${
                              trade.side === 'SHORT'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {trade.side}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{trade.entrySourceLabel}</span>
                          {trade.openedAtIso && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num tabular-nums">
                                Opened {formatTradeDateTime(trade.openedAtIso)}
                              </span>
                            </>
                          )}
                          {trade.isCachedSnapshot && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                Cached Balance · Live Repriced
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-3">
                          <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                            {trade.pair}
                          </h3>
                          <span className="font-mono-num tabular-nums text-xs text-slate-600 dark:text-slate-300">
                            Qty {fmtQty(trade.quantity)} {trade.symbol}
                            {trade.market === 'spot' &&
                              trade.freeQty !== null &&
                              trade.lockedQty !== null &&
                              trade.lockedQty > 0 && (
                                <>
                                  {' '}
                                  (Free {fmtQty(trade.freeQty)} / Locked {fmtQty(trade.lockedQty)})
                                </>
                              )}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-left sm:text-right">
                          <p
                            className={`font-mono-num tabular-nums text-base font-extrabold ${
                              isUp
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isDown
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {fmtSignedUsd(trade.unrealizedPnlUsdt)}
                          </p>
                          <p
                            className={`font-mono-num tabular-nums text-xs font-semibold ${
                              isUp
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isDown
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {trade.market === 'futures' ? 'ROE ' : 'P&L '}
                            {fmtSignedPct(trade.unrealizedPnlPct)}
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-expanded={managedTradeId === trade.id}
                          aria-label={`Manage ${trade.pair} real position`}
                          data-testid={`real-manage-btn-${trade.id}`}
                          onClick={() => {
                            setConfirmExitTradeId(null);
                            setManagedTradeId((prev) => (prev === trade.id ? null : trade.id));
                          }}
                          className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            managedTradeId === trade.id
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                              : 'border-slate-200 dark:border-slate-700 hover:border-emerald-500/60 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>{managedTradeId === trade.id ? 'Hide Manage' : 'Manage'}</span>
                          {managedTradeId === trade.id ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Full Real-Time Telemetry Metrics Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2.5 text-xs">
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Entry Price</p>
                        <p className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                          {fmtPrice(trade.entryPrice)}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {trade.market === 'futures' ? 'Live Mark Price' : 'Live Spot Price'}
                        </p>
                        <p className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                          {fmtPrice(trade.livePrice)}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {trade.market === 'futures' ? 'Isolated Margin / Size' : 'Cost / Current Value'}
                        </p>
                        <p className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                          ${trade.capitalDeployedUsdt.toFixed(2)} / ${trade.notionalValueUsdt.toFixed(2)}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Stop-Loss</p>
                        <p className="font-mono-num tabular-nums font-bold text-rose-600 dark:text-rose-400">
                          {trade.stopLossPrice !== null
                            ? fmtPrice(trade.stopLossPrice)
                            : trade.plannedStopLossPrice
                              ? `${fmtPrice(trade.plannedStopLossPrice)} (Plan)`
                              : '—'}
                          {trade.distanceToSlPct !== null && (
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              {' '}
                              ({fmtSignedPct(trade.distanceToSlPct)})
                            </span>
                          )}
                        </p>
                        {trade.riskAtSlUsdt !== null && (
                          <p className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
                            At SL: {fmtSignedUsd(trade.riskAtSlUsdt)}
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Take-Profit</p>
                        <p className="font-mono-num tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {trade.takeProfitPrice !== null
                            ? fmtPrice(trade.takeProfitPrice)
                            : trade.plannedTakeProfitPrice
                              ? `${fmtPrice(trade.plannedTakeProfitPrice)} (Plan)`
                              : '—'}
                          {trade.distanceToTpPct !== null && (
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              {' '}
                              ({fmtSignedPct(trade.distanceToTpPct)})
                            </span>
                          )}
                        </p>
                        {trade.rewardAtTpUsdt !== null && (
                          <p className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
                            At TP: {fmtSignedUsd(trade.rewardAtTpUsdt)}
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {trade.market === 'futures' ? 'Liq Price / Peak' : 'Break-Even Target'}
                        </p>
                        {trade.market === 'futures' ? (
                          <>
                            <p className="font-mono-num tabular-nums font-bold text-amber-700 dark:text-amber-300">
                              {fmtPrice(trade.liquidationPrice)}
                              {trade.liquidationBufferPct !== null && (
                                <span className="font-normal text-slate-500 dark:text-slate-400">
                                  {' '}
                                  ({trade.liquidationBufferPct.toFixed(1)}% away)
                                </span>
                              )}
                            </p>
                            {trade.peakFavorablePrice && (
                              <p className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
                                Peak: {fmtPrice(trade.peakFavorablePrice)}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="font-mono-num tabular-nums font-bold text-slate-800 dark:text-slate-200">
                            {fmtPrice(trade.breakEvenStopPrice)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Visual SL -> Entry -> Live -> TP Progress Track + Shield Summary */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {trade.protectedOnExchange ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          )}
                          <span>
                            {trade.protectedOnExchange
                              ? `Exchange Protection Armed (${trade.openOrderCount} order${
                                  trade.openOrderCount === 1 ? '' : 's'
                                })`
                              : trade.market === 'futures' && trade.slDiagnosticNote
                                ? trade.slDiagnosticNote
                                : 'No Exchange SL Order Yet'}
                          </span>
                        </span>
                        {trade.market === 'futures' && !trade.protectedOnExchange && futuresConnected && (
                          <button
                            type="button"
                            data-testid={`arm-futures-sl-btn-${trade.symbol}`}
                            disabled={armingPair === trade.pair.replace('/', '').toUpperCase()}
                            onClick={() => void handleArmFuturesSl(trade)}
                            className="h-6 px-2.5 rounded-md border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-[10px] font-bold whitespace-nowrap transition-colors disabled:opacity-60"
                          >
                            {armingPair === trade.pair.replace('/', '').toUpperCase()
                              ? 'Arming SL...'
                              : 'Arm Exchange SL'}
                          </button>
                        )}
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            trade.breakEvenLocked
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : ''
                          }
                        >
                          {trade.breakEvenLocked ? 'Break-Even Locked' : 'Break-Even Pending'}
                        </span>
                        {trade.trailingArmed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                              Peak Trailing Active
                            </span>
                          </>
                        )}
                        {trade.partialTp1Taken && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              TP1 Partial Booked
                            </span>
                          </>
                        )}
                      </div>

                      {trade.slToTpProgressPct !== null && (
                        <div className="w-full sm:w-56 space-y-1">
                          <div className="flex justify-between text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
                            <span>SL</span>
                            <span>{trade.slToTpProgressPct.toFixed(0)}% to TP</span>
                            <span>TP</span>
                          </div>
                          <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isUp
                                  ? 'bg-emerald-500'
                                  : isDown
                                    ? 'bg-rose-500'
                                    : 'bg-sky-500'
                              }`}
                              style={{ width: `${trade.slToTpProgressPct}%` }}
                            />
                            {trade.entryMarkerPct !== null && (
                              <span
                                aria-hidden="true"
                                className="absolute top-0 bottom-0 w-0.5 bg-slate-900 dark:bg-white"
                                style={{ left: `${trade.entryMarkerPct}%` }}
                              />
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {managedTradeId === trade.id && (
                      <div
                        data-testid={`real-manage-panel-${trade.id}`}
                        className="mt-2 p-3.5 rounded-xl border border-emerald-500/35 bg-emerald-50/50 dark:bg-[#07141F] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                              Manage Real {trade.market === 'futures' ? 'Futures' : 'Spot'} · {trade.pair}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400">
                              Break-Even Target:{' '}
                              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                                {fmtPrice(trade.breakEvenStopPrice)}
                              </span>{' '}
                              · Protection:{' '}
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {trade.protectedOnExchange
                                  ? `${trade.openOrderCount} Binance Order(s)`
                                  : 'Pending Exchange Guard'}
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            data-testid={`real-manage-jump-desk-${trade.id}`}
                            onClick={() => {
                              const desk =
                                trade.market === 'futures' ? 'futures_scalp' : 'live';
                              if (onJumpToDeskControls) {
                                onJumpToDeskControls(desk);
                              } else {
                                onSelectDesk(desk);
                              }
                            }}
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B152A] hover:border-emerald-500/60 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                          >
                            <span>
                              {trade.market === 'futures'
                                ? 'Open Real Futures Desk'
                                : 'Open Real Spot Monitor'}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {trade.market === 'futures' && !trade.protectedOnExchange && futuresConnected && (
                            <button
                              type="button"
                              disabled={armingPair === trade.pair.replace('/', '').toUpperCase()}
                              onClick={() => void handleArmFuturesSl(trade)}
                              className="h-9 px-3 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-xs font-bold whitespace-nowrap disabled:opacity-60 transition-colors"
                            >
                              {armingPair === trade.pair.replace('/', '').toUpperCase()
                                ? 'Arming SL...'
                                : 'Arm Exchange SL Now'}
                            </button>
                          )}

                          {confirmExitTradeId === trade.id ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                data-testid={`real-manage-confirm-close-${trade.id}`}
                                disabled={closingTradeId === trade.id}
                                onClick={() => void handleConfirmRealClose(trade)}
                                className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60 transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>
                                  {closingTradeId === trade.id
                                    ? 'Closing on Binance...'
                                    : `Confirm Real Market Exit (${trade.pair})`}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmExitTradeId(null)}
                                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid={`real-manage-close-trigger-${trade.id}`}
                              disabled={
                                trade.market === 'futures'
                                  ? futuresConnected === false
                                  : spotConnected === false
                              }
                              onClick={() => setConfirmExitTradeId(trade.id)}
                              className="h-9 px-3.5 rounded-lg border border-rose-500/45 bg-rose-500/12 hover:bg-rose-500/22 text-rose-700 dark:text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Close Real Position at Market...</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            <ShowMoreAssetsButton
              totalCount={visibleTrades.length}
              visibleCount={slicePreviewItems(visibleTrades, showAllTrades, 4).visibleCount}
              defaultLimit={4}
              expanded={showAllTrades}
              onToggle={() => setShowAllTrades((v) => !v)}
              nounPlural="open trades"
              accent="amber"
              testId="real-open-trades-show-more-btn"
            />
          </>
          )}
        </>
      )}
    </section>
  );
};
