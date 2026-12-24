import React from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  History,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  triggerTextFileDownload,
  type BotPnlTradeRecord,
} from '../utils/botPnlAnalytics';
import { formatTradeDateTime } from '../utils/binanceLiveMonitor';
import { BOT_AUTO_REPORT_SYNCED_EVENT } from '../utils/botAutoReportClient';
import type { BotEnvironmentMode, BotWorkspaceDesk } from '../utils/botWorkspace';
import { deskToMarketFilter } from '../utils/realOpenTrades';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import {
  buildClosedTradesCsv,
  CLOSED_TRADE_DURATION_OPTIONS,
  computeClosedTradesView,
  type ClosedTradeDuration,
  type ClosedTradeMarketFilter,
  type ClosedTradeOutcomeFilter,
  type ClosedTradeRow,
  type ClosedTradeSortBy,
} from '../utils/closedTradesHistory';

interface Props {
  mode: BotEnvironmentMode;
  activeDesk?: BotWorkspaceDesk;
  onSelectDesk?: (desk: BotWorkspaceDesk) => void;
}

const DEFAULT_VISIBLE_TRADES = 6;

function fmtSignedUsd(val: number, decimals = 2): string {
  if (!Number.isFinite(val)) return '$0.00';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  const d = abs > 0 && abs < 0.01 ? 4 : decimals;
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })}`;
}

function fmtUsd(val: number, decimals = 2): string {
  if (!Number.isFinite(val) || val <= 0) return '—';
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function fmtPrice(val: number | null): string {
  if (val === null || !Number.isFinite(val) || val <= 0) return '—';
  if (val >= 1000) {
    return `$${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (val >= 1) {
    return `$${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    })}`;
  }
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  })}`;
}

function fmtQty(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '—';
  if (val >= 100) return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (val >= 1) return val.toLocaleString('en-US', { maximumFractionDigits: 4 });
  return val.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function fmtHold(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return '—';
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))}s`;
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h < 24) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh > 0 ? `${d}d ${rh}h` : `${d}d`;
}

export const ClosedTradesHistoryCard: React.FC<Props> = ({
  mode,
  activeDesk,
  onSelectDesk,
}) => {
  const isReal = mode === 'real';

  const [rawSpot, setRawSpot] = React.useState<BotPnlTradeRecord[]>([]);
  const [rawFutures, setRawFutures] = React.useState<BotPnlTradeRecord[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [lastSyncedIso, setLastSyncedIso] = React.useState<string | null>(null);

  const [duration, setDuration] = React.useState<ClosedTradeDuration>('24h');
  const [customFrom, setCustomFrom] = React.useState('');
  const [customTo, setCustomTo] = React.useState('');
  const [marketFilter, setMarketFilter] = React.useState<ClosedTradeMarketFilter>(() =>
    activeDesk ? deskToMarketFilter(activeDesk) : 'all'
  );
  const [outcomeFilter, setOutcomeFilter] = React.useState<ClosedTradeOutcomeFilter>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [sortBy, setSortBy] = React.useState<ClosedTradeSortBy>('newest');

  const [collapsed, setCollapsed] = React.useState(false);
  const [showAnalysis, setShowAnalysis] = React.useState(false);
  const [showAllRows, setShowAllRows] = React.useState(false);
  const [expandedRowId, setExpandedRowId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (activeDesk) {
      setMarketFilter(deskToMarketFilter(activeDesk));
    }
  }, [activeDesk]);

  const fetchArchives = React.useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const spotSlug = isReal ? 'spot' : 'paper_spot';
    const futuresSlug = isReal ? 'futures' : 'paper_futures';
    try {
      const [spotRes, futRes] = await Promise.all([
        fetch(`/api/bot-auto-report/archive?bot=${spotSlug}`),
        fetch(`/api/bot-auto-report/archive?bot=${futuresSlug}`),
      ]);
      if (!spotRes.ok && !futRes.ok) {
        throw new Error('Unable to load closed trades archive.');
      }
      const spotJson = spotRes.ok
        ? ((await spotRes.json().catch(() => null)) as { records?: BotPnlTradeRecord[] } | null)
        : null;
      const futJson = futRes.ok
        ? ((await futRes.json().catch(() => null)) as { records?: BotPnlTradeRecord[] } | null)
        : null;

      setRawSpot(Array.isArray(spotJson?.records) ? spotJson.records : []);
      setRawFutures(Array.isArray(futJson?.records) ? futJson.records : []);
      setLastSyncedIso(new Date().toISOString());
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Closed trades archive refresh failed.'
      );
    } finally {
      setLoading(false);
    }
  }, [isReal]);

  React.useEffect(() => {
    void fetchArchives();
  }, [fetchArchives]);

  React.useEffect(() => {
    const onSynced = () => {
      void fetchArchives();
    };
    window.addEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
  }, [fetchArchives]);

  // Reset pagination when filters change
  React.useEffect(() => {
    setShowAllRows(false);
  }, [duration, customFrom, customTo, marketFilter, outcomeFilter, searchQuery, sortBy, mode]);

  const computed = React.useMemo(
    () =>
      computeClosedTradesView({
        rawSpotRecords: rawSpot,
        rawFuturesRecords: rawFutures,
        duration,
        customFrom,
        customTo,
        marketFilter,
        outcomeFilter,
        searchQuery,
        sortBy,
      }),
    [rawSpot, rawFutures, duration, customFrom, customTo, marketFilter, outcomeFilter, searchQuery, sortBy]
  );

  const previewSlice = React.useMemo(
    () => slicePreviewItems(computed.trades, showAllRows, DEFAULT_VISIBLE_TRADES),
    [computed.trades, showAllRows]
  );

  const { summary } = computed;
  const walletPnlTone =
    summary.walletNetPnlUsdt > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : summary.walletNetPnlUsdt < 0
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-800 dark:text-slate-100';

  const handleMarketSelect = (next: ClosedTradeMarketFilter) => {
    setMarketFilter(next);
    if (onSelectDesk) {
      if (next === 'spot') onSelectDesk(isReal ? 'live' : 'paper');
      if (next === 'futures') onSelectDesk(isReal ? 'futures_scalp' : 'futures_paper');
    }
  };

  const handleExportCsv = () => {
    const modeLabel = isReal ? 'REAL' : 'PAPER';
    const csv = buildClosedTradesCsv(modeLabel, computed);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerTextFileDownload(
      `closed-trades-${modeLabel.toLowerCase()}-${duration}-${stamp}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const titleLabel = isReal
    ? 'Closed Trades — Real Spot & Real Futures'
    : 'Closed Trades — Paper Spot & Paper Futures';

  return (
    <section
      data-testid={isReal ? 'real-closed-trades-card' : 'paper-closed-trades-card'}
      className={`rounded-2xl border overflow-hidden transition-colors ${
        isReal
          ? 'bg-white dark:bg-[#0B1222] border-amber-500/30 dark:border-amber-500/25'
          : 'bg-white dark:bg-[#0B1222] border-sky-500/30 dark:border-sky-500/25'
      }`}
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800/80 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
            <span
              className={
                isReal
                  ? 'text-amber-700 dark:text-[#F5D06F]'
                  : 'text-sky-700 dark:text-sky-300'
              }
            >
              {isReal ? 'Verified Exchange Archive' : 'Paper Simulator Archive'}
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {computed.rangeLabel}
            </span>
            {lastSyncedIso && (
              <>
                <span className="text-slate-400">·</span>
                <span className="font-mono-num text-slate-500 dark:text-slate-400">
                  Synced {new Date(lastSyncedIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History
                className={`w-4 h-4 shrink-0 ${
                  isReal
                    ? 'text-amber-600 dark:text-[#F5D06F]'
                    : 'text-sky-600 dark:text-sky-400'
                }`}
              />
              <span>{titleLabel}</span>
            </h3>
            <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
              ({summary.totalTrades} closed)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={computed.trades.length === 0}
            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            title="Export filtered closed trades to CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void fetchArchives()}
            disabled={loading}
            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand closed trades' : 'Collapse closed trades'}
            className="h-8 w-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer"
          >
            {collapsed ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Duration Tabs (Default: 24 Hrs) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {CLOSED_TRADE_DURATION_OPTIONS.map((opt) => {
                const active = duration === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`closed-duration-${opt.id}`}
                    onClick={() => setDuration(opt.id)}
                    className={`h-8 px-3 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? isReal
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-sky-500 text-slate-950'
                        : 'bg-slate-100 dark:bg-[#091020] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {duration === 'custom' && (
              <div className="flex flex-wrap items-end gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex flex-col gap-1">
                  <span>From Date</span>
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs font-mono-num"
                  />
                </label>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex flex-col gap-1">
                  <span>To Date</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs font-mono-num"
                  />
                </label>
                {(customFrom || customTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomFrom('');
                      setCustomTo('');
                    }}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Clear Dates
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Primary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1 pb-3 border-b border-slate-200 dark:border-slate-800/80">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Closed Trades
              </div>
              <div className="mt-0.5 text-xl font-bold font-mono-num text-slate-900 dark:text-white tabular-nums">
                {summary.totalTrades}
              </div>
              <div className="mt-0.5 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                {summary.wins}W · {summary.losses}L · {summary.breakeven}BE ·{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {summary.winRatePct.toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Net P&L Sum {isReal ? '(Wallet-Exact)' : '(Paper)'}
              </div>
              <div
                data-testid="closed-trades-net-sum"
                className={`mt-0.5 text-xl font-bold font-mono-num tabular-nums flex items-center gap-1 ${walletPnlTone}`}
              >
                {summary.walletNetPnlUsdt > 0 ? (
                  <TrendingUp className="w-4 h-4 shrink-0" />
                ) : summary.walletNetPnlUsdt < 0 ? (
                  <TrendingDown className="w-4 h-4 shrink-0" />
                ) : null}
                <span>{fmtSignedUsd(summary.walletNetPnlUsdt)}</span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                {summary.totalVolumeUsdt > 0
                  ? `Vol ${fmtUsd(summary.totalVolumeUsdt)}`
                  : 'Trades + fees exact'}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Gross P&L · Fees · Funding
              </div>
              <div className="mt-0.5 text-base font-bold font-mono-num text-slate-900 dark:text-white tabular-nums">
                {fmtSignedUsd(summary.grossPnlUsdt)}
              </div>
              <div className="mt-0.5 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                Fees -{fmtUsd(summary.totalFeesUsdt, 4) === '—' ? '$0.00' : fmtUsd(summary.totalFeesUsdt, 4)} · Fund{' '}
                {fmtSignedUsd(summary.totalFundingUsdt, 4)}
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Avg Win / Loss · PF
              </div>
              <div className="mt-0.5 text-base font-bold font-mono-num text-slate-900 dark:text-white tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {fmtSignedUsd(summary.avgWinUsdt)}
                </span>{' '}
                <span className="text-slate-400 font-normal">/</span>{' '}
                <span className="text-rose-600 dark:text-rose-400">
                  -{Math.abs(summary.avgLossUsdt).toFixed(2)}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                PF{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {summary.profitFactor === null ? '∞' : summary.profitFactor.toFixed(2)}
                </strong>{' '}
                · R:R{' '}
                {summary.riskRewardRatio === null ? '—' : summary.riskRewardRatio.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Filter, Search & Sort Controls */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'spot', 'futures'] as ClosedTradeMarketFilter[]).map((mk) => {
                  const active = marketFilter === mk;
                  const count = computed.marketCounts[mk];
                  const label =
                    mk === 'all'
                      ? `All (${count})`
                      : mk === 'spot'
                        ? `${isReal ? 'Real' : 'Paper'} Spot (${count})`
                        : `${isReal ? 'Real' : 'Paper'} Futures (${count})`;
                  return (
                    <button
                      key={mk}
                      type="button"
                      onClick={() => handleMarketSelect(mk)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                          : 'bg-slate-50 dark:bg-[#091020] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${computed.outcomeCounts.all})` },
                    { id: 'wins', label: `Wins (${computed.outcomeCounts.wins})` },
                    { id: 'losses', label: `Losses (${computed.outcomeCounts.losses})` },
                    { id: 'breakeven', label: `BE (${computed.outcomeCounts.breakeven})` },
                  ] as { id: ClosedTradeOutcomeFilter; label: string }[]
                ).map((o) => {
                  const active = outcomeFilter === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOutcomeFilter(o.id)}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? o.id === 'wins'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : o.id === 'losses'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
                          : 'bg-slate-50 dark:bg-[#091020] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pair, symbol, order ID, note..."
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
                />
              </div>

              <select
                aria-label="Sort closed trades"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ClosedTradeSortBy)}
                className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="highest_profit">Sort: Highest Profit</option>
                <option value="biggest_loss">Sort: Biggest Loss</option>
                <option value="largest_size">Sort: Largest Size</option>
                <option value="longest_hold">Sort: Longest Hold</option>
                <option value="pair_asc">Sort: Pair A–Z</option>
              </select>

              <button
                type="button"
                data-testid="toggle-closed-analysis-btn"
                onClick={() => setShowAnalysis((v) => !v)}
                className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showAnalysis
                    ? isReal
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-[#F5D06F]'
                      : 'border-sky-500/50 bg-sky-500/15 text-sky-800 dark:text-sky-300'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{showAnalysis ? 'Hide Analysis' : 'Detailed Analysis'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Detailed Analysis & Per-Symbol Breakdown */}
          {showAnalysis && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020] p-3.5 sm:p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Expectancy / Trade
                  </div>
                  <div
                    className={`mt-0.5 font-mono-num font-bold ${
                      summary.expectancyUsdt > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : summary.expectancyUsdt < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {fmtSignedUsd(summary.expectancyUsdt, 4)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Risk : Reward
                  </div>
                  <div className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">
                    {summary.riskRewardRatio === null
                      ? '—'
                      : `1 : ${summary.riskRewardRatio.toFixed(2)}`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Max Streaks
                  </div>
                  <div className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {summary.maxWinStreak}W
                    </span>{' '}
                    /{' '}
                    <span className="text-rose-600 dark:text-rose-400">
                      {summary.maxLossStreak}L
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Avg Hold Time
                  </div>
                  <div className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">
                    {fmtHold(summary.avgHoldMinutes)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Best Trade
                  </div>
                  <div className="mt-0.5 font-mono-num font-bold text-emerald-600 dark:text-emerald-400 truncate">
                    {summary.bestTrade
                      ? `${summary.bestTrade.symbol} ${fmtSignedUsd(summary.bestTrade.netPnlUsdt)}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Worst Trade
                  </div>
                  <div className="mt-0.5 font-mono-num font-bold text-rose-600 dark:text-rose-400 truncate">
                    {summary.worstTrade
                      ? `${summary.worstTrade.symbol} ${fmtSignedUsd(summary.worstTrade.netPnlUsdt)}`
                      : '—'}
                  </div>
                </div>
              </div>

              {summary.nonTradeSettlementCount > 0 && (
                <div className="text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-2.5">
                  Trades-only P&L sum:{' '}
                  <strong className="font-mono-num text-slate-900 dark:text-white">
                    {fmtSignedUsd(summary.tradesNetPnlUsdt)}
                  </strong>{' '}
                  · {summary.nonTradeSettlementCount} standalone entry-fee/funding settlement
                  {summary.nonTradeSettlementCount === 1 ? '' : 's'} (
                  <strong className="font-mono-num text-slate-900 dark:text-white">
                    {fmtSignedUsd(summary.nonTradeSettlementNetUsdt, 4)}
                  </strong>
                  ) excluded from W/L counts but included in Wallet-Exact Net P&L Sum.
                </div>
              )}

              {summary.symbolBreakdown.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-2">
                    Symbol Breakdown ({summary.symbolBreakdown.length} pairs)
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] font-mono-num">
                      <thead>
                        <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                          <th className="py-1.5 pr-3 text-left font-semibold">Pair</th>
                          <th className="py-1.5 px-2 text-left font-semibold">Market</th>
                          <th className="py-1.5 px-2 text-right font-semibold">Trades</th>
                          <th className="py-1.5 px-2 text-right font-semibold">W/L</th>
                          <th className="py-1.5 px-2 text-right font-semibold">Win %</th>
                          <th className="py-1.5 px-2 text-right font-semibold">Fees</th>
                          <th className="py-1.5 pl-2 text-right font-semibold">Net Sum</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                        {summary.symbolBreakdown.map((sym) => (
                          <tr key={sym.symbol}>
                            <td className="py-1.5 pr-3 font-bold text-slate-900 dark:text-white">
                              {sym.symbol}/USDT
                            </td>
                            <td className="py-1.5 px-2 text-slate-500 dark:text-slate-400 uppercase text-[10px]">
                              {sym.market}
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-700 dark:text-slate-200">
                              {sym.trades}
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-700 dark:text-slate-200">
                              {sym.wins}/{sym.losses}
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-700 dark:text-slate-200">
                              {sym.winRatePct.toFixed(0)}%
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-500 dark:text-slate-400">
                              -{sym.feesUsdt.toFixed(3)}
                            </td>
                            <td
                              className={`py-1.5 pl-2 text-right font-bold ${
                                sym.netPnlUsdt > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : sym.netPnlUsdt < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {fmtSignedUsd(sym.netPnlUsdt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Error state */}
          {errorMsg && (
            <div className="p-3 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Closed Trades List */}
          {computed.trades.length === 0 ? (
            <div className="py-8 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#091020]">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No closed trades found in {computed.rangeLabel}.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Select a wider duration (3D, 7D, 30D, All) or clear active filters to inspect older closed trades.
              </p>
              {duration !== 'all' && (
                <button
                  type="button"
                  onClick={() => setDuration('30d')}
                  className="mt-3 h-8 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold cursor-pointer"
                >
                  View Last 30 Days
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border-t border-slate-200 dark:border-slate-800/80">
              {previewSlice.visibleItems.map((t: ClosedTradeRow) => {
                const isExpanded = expandedRowId === t.id;
                const pnlTone =
                  t.outcome === 'win'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : t.outcome === 'loss'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-600 dark:text-slate-300';
                const marketText =
                  t.market === 'spot'
                    ? `${isReal ? 'Real' : 'Paper'} Spot · ${t.leverage}x`
                    : `${isReal ? 'Real' : 'Paper'} Futures · ${t.leverage}x`;

                return (
                  <div key={t.id} className="py-3">
                    <button
                      type="button"
                      onClick={() => setExpandedRowId(isExpanded ? null : t.id)}
                      className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                          <span
                            className={`font-semibold ${
                              t.market === 'futures'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-sky-700 dark:text-sky-400'
                            }`}
                          >
                            {marketText}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span
                            className={`font-bold ${
                              t.sideLabel === 'LONG'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : t.sideLabel === 'SHORT' || t.sideLabel === 'SELL'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                            title={
                              t.sideLabel === '—'
                                ? 'Direction unavailable from exchange income record'
                                : undefined
                            }
                          >
                            {t.sideLabel}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono-num text-slate-500 dark:text-slate-400">
                            Closed {formatTradeDateTime(t.closedAtIso)}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-sm sm:text-base font-bold font-mono-num text-slate-900 dark:text-white">
                            {t.pair}
                          </span>
                          {t.qty > 0 && (
                            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                              Qty {fmtQty(t.qty)} {t.symbol}
                            </span>
                          )}
                          {t.holdMinutes !== null && (
                            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                              Hold {fmtHold(t.holdMinutes)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right flex items-start gap-2">
                        <div>
                          <div className={`text-sm sm:text-base font-bold font-mono-num tabular-nums ${pnlTone}`}>
                            {fmtSignedUsd(t.netPnlUsdt)}
                          </div>
                          <div className={`text-[11px] font-mono-num tabular-nums ${pnlTone}`}>
                            {t.orderUsdt > 0
                              ? `${t.roiPct > 0 ? '+' : ''}${t.roiPct.toFixed(2)}%`
                              : t.outcome.toUpperCase()}
                          </div>
                        </div>
                        <span className="mt-1 text-slate-400">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/70 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px] font-mono-num">
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Entry / Exit</div>
                          <div className="text-slate-900 dark:text-white font-semibold mt-0.5">
                            {fmtPrice(t.entryPrice > 0 ? t.entryPrice : null)} → {fmtPrice(t.exitPrice)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Size (USDT)</div>
                          <div className="text-slate-900 dark:text-white font-semibold mt-0.5">
                            {fmtUsd(t.orderUsdt)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Gross / Fee / Fund</div>
                          <div className="text-slate-900 dark:text-white font-semibold mt-0.5">
                            {fmtSignedUsd(t.grossPnlUsdt)} · -{t.feeUsdt.toFixed(4)} · {fmtSignedUsd(t.fundingUsdt, 4)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Order ID</div>
                          <div className="text-slate-900 dark:text-white font-semibold mt-0.5 truncate">
                            {t.orderId || '—'}
                          </div>
                        </div>
                        {t.note && (
                          <div className="col-span-2 sm:col-span-4 text-slate-600 dark:text-slate-400 font-sans">
                            {t.note}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              <ShowMoreAssetsButton
                totalCount={previewSlice.totalCount}
                visibleCount={previewSlice.visibleCount}
                defaultLimit={DEFAULT_VISIBLE_TRADES}
                expanded={previewSlice.isExpanded}
                onToggle={() => setShowAllRows((v) => !v)}
                nounPlural="closed trades"
                testId="closed-trades-show-more-btn"
                accent={isReal ? 'amber' : 'indigo'}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
