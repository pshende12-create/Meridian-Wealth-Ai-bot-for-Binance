import React from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  History,
  Lock,
  Plus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset } from '../types';
import { formatMoney } from '../utils/finance';
import { triggerBrowserDownload } from '../utils/exportData';
import {
  DURATION_META,
  DURATION_ORDER,
  type ValidatedSignalTrade,
  type ValidationDurationBucket,
} from '../utils/tradeValidation';
import {
  buildAutomatedVerificationCsv,
  runAutomatedSignalVerification,
  type AutomatedVerificationVerdict,
} from '../utils/signalVerification';
import {
  buildLiveSignalLedgerCsv,
  type EvaluatedLiveSignal,
  type LiveSignalLedgerSummary,
} from '../utils/liveSignalLedger';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface AutomatedSignalCheckTableProps {
  trades: ValidatedSignalTrade[];
  baseCurrency: CurrencyCode;
  compact?: boolean;
  stakeUsd?: number;
  marketAssets?: GlobalMarketAsset[];
  liveSummary?: LiveSignalLedgerSummary;
  isCloudSynced?: boolean;
  liveNotice?: string;
  onLogTopLiveSignals?: (duration: ValidationDurationBucket) => void;
  onLogSingleAssetSignal?: (symbol: string, duration: ValidationDurationBucket) => void;
  onLockLiveSignal?: (signalId: string) => void;
  onDeleteLiveSignal?: (signalId: string) => void;
}

type ResultFilter = 'ALL' | 'PROFIT' | 'SL_SAVED' | 'AVOIDED';
type ProofMode = 'live' | 'backtest';

function formatPriceCell(price: number, currency: CurrencyCode): string {
  if (Math.abs(price) < 1) {
    return `${currency} ${price.toFixed(4)}`;
  }
  return formatMoney(price, currency);
}

function getResultBadgeStyle(result: AutomatedVerificationVerdict): string {
  switch (result) {
    case 'Verified Profit (Outperformed)':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';
    case 'Verified Profit (Aligned)':
      return 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35';
    case 'Stop-Loss Saved Capital':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35';
    case 'Crash Avoided':
      return 'bg-amber-500/15 text-amber-800 dark:text-[#FDE68A] border-amber-500/35';
    default:
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';
  }
}

function getLiveVerdictBadgeStyle(row: EvaluatedLiveSignal): string {
  if (
    row.status === 'TARGET_2_HIT' ||
    row.autoDetectedStatus === 'TARGET_2_HIT' ||
    row.status === 'TARGET_1_HIT' ||
    row.autoDetectedStatus === 'TARGET_1_HIT'
  ) {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';
  }
  if (row.status === 'AVOID_VALIDATED' || row.autoDetectedStatus === 'AVOID_VALIDATED') {
    return 'bg-amber-500/15 text-amber-800 dark:text-[#FDE68A] border-amber-500/35';
  }
  if (row.status === 'STOP_LOSS_HIT' || row.autoDetectedStatus === 'STOP_LOSS_HIT') {
    return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35';
  }
  if (row.strategyPnlPct > 0.05) {
    return 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35';
  }
  if (row.strategyPnlPct < -0.05) {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';
  }
  return 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/30';
}

export const AutomatedSignalCheckTable: React.FC<AutomatedSignalCheckTableProps> = ({
  trades,
  baseCurrency,
  compact = false,
  stakeUsd = 100,
  marketAssets = [],
  liveSummary,
  isCloudSynced = false,
  liveNotice,
  onLogTopLiveSignals,
  onLogSingleAssetSignal,
  onLockLiveSignal,
  onDeleteLiveSignal,
}) => {
  const hasLiveLedger = Boolean(liveSummary && onLogTopLiveSignals);
  const [proofMode, setProofMode] = React.useState<ProofMode>(
    hasLiveLedger ? 'live' : 'backtest'
  );
  const [filter, setFilter] = React.useState<ResultFilter>('ALL');
  const [showAllRows, setShowAllRows] = React.useState<boolean>(false);
  const [showAllLiveRows, setShowAllLiveRows] = React.useState<boolean>(false);
  const [liveDuration, setLiveDuration] =
    React.useState<ValidationDurationBucket>('swing');
  const [singleSymbol, setSingleSymbol] = React.useState<string>(
    () => marketAssets[0]?.symbol ?? 'BTC'
  );

  React.useEffect(() => {
    setShowAllRows(false);
  }, [filter]);

  React.useEffect(() => {
    if (marketAssets.length > 0 && !marketAssets.some((a) => a.symbol === singleSymbol)) {
      setSingleSymbol(marketAssets[0].symbol);
    }
  }, [marketAssets, singleSymbol]);

  const summary = React.useMemo(
    () => runAutomatedSignalVerification(trades, baseCurrency),
    [trades, baseCurrency]
  );

  const filteredRows = React.useMemo(() => {
    return summary.rows.filter((row) => {
      if (filter === 'PROFIT') {
        return (
          row.result === 'Verified Profit (Outperformed)' ||
          row.result === 'Verified Profit (Aligned)'
        );
      }
      if (filter === 'SL_SAVED') {
        return row.result === 'Stop-Loss Saved Capital';
      }
      if (filter === 'AVOIDED') {
        return row.result === 'Crash Avoided';
      }
      return true;
    });
  }, [summary.rows, filter]);

  const { sort: liveSort, onSort: onSortLive } = useTableSort<
    'timestamp' | 'asset' | 'entry' | 'live' | 'duration' | 'target' | 'result'
  >();
  const { sort: backtestSort, onSort: onSortBacktest } = useTableSort<
    'timestamp' | 'asset' | 'entry' | 'exit' | 'duration' | 'delta' | 'result'
  >();

  const sortedLiveRecords = React.useMemo(
    () =>
      sortTableRows(liveSummary?.records ?? [], liveSort, {
        timestamp: (r) => r.loggedAtIso,
        asset: (r) => `${r.symbol} ${r.signalType}`,
        entry: (r) => r.entryPrice,
        live: (r) => r.effectivePrice,
        duration: (r) => r.elapsedLabel,
        target: (r) => r.target1Price,
        result: (r) => r.strategyPnlPct,
      }),
    [liveSummary?.records, liveSort]
  );

  const sortedFilteredRows = React.useMemo(
    () =>
      sortTableRows(filteredRows, backtestSort, {
        timestamp: (r) => r.signalTimestamp,
        asset: (r) => `${r.symbol} ${r.signalType}`,
        entry: (r) => r.entryPrice,
        exit: (r) => r.exitPrice,
        duration: (r) => r.duration,
        delta: (r) => r.hypotheticalExitReturnPct,
        result: (r) => r.result,
      }),
    [filteredRows, backtestSort]
  );

  const defaultVisibleLimit = compact ? 4 : 5;
  const livePreview = React.useMemo(
    () => slicePreviewItems(sortedLiveRecords, showAllLiveRows, 5),
    [sortedLiveRecords, showAllLiveRows]
  );
  const backtestPreview = React.useMemo(
    () => slicePreviewItems(sortedFilteredRows, showAllRows, defaultVisibleLimit),
    [sortedFilteredRows, showAllRows, defaultVisibleLimit]
  );
  const visibleRows = backtestPreview.visibleItems;

  const handleExportBacktestCsv = () => {
    const csv = buildAutomatedVerificationCsv(summary);
    triggerBrowserDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `ai-signal-simulated-backtest-${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const handleExportLiveCsv = () => {
    if (!liveSummary) return;
    const csv = buildLiveSignalLedgerCsv(liveSummary, baseCurrency);
    triggerBrowserDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `ai-live-signal-proof-${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  return (
    <section
      aria-label="Live AI Signal Verification and Simulated Historical Backtest Proof"
      data-testid="automated-signal-verification-section"
      className="rounded-2xl bg-white dark:bg-[#0D1528] border border-emerald-500/30 p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Mode Switcher: Live Logged Signals (Post-Launch) vs Simulated Historical Backtest */}
      {hasLiveLedger && (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div
            role="tablist"
            aria-label="Signal proof mode"
            className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#091020] border border-slate-200 dark:border-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={proofMode === 'live'}
              data-testid="proof-mode-live"
              onClick={() => setProofMode('live')}
              className={`h-9 px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                proofMode === 'live'
                  ? 'bg-[#0D6E4F] text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Live Logged Signals ({liveSummary?.totalLogged ?? 0})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={proofMode === 'backtest'}
              data-testid="proof-mode-backtest"
              onClick={() => setProofMode('backtest')}
              className={`h-9 px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                proofMode === 'backtest'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Simulated Backtest ({summary.totalChecked})</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <Cloud className={`w-3.5 h-3.5 ${isCloudSynced ? 'text-emerald-500' : 'text-slate-400'}`} />
            <span>
              {isCloudSynced
                ? 'Cloud Verified (Firestore Sync)'
                : 'Local Browser Proof Ledger'}
            </span>
          </div>
        </div>
      )}

      {/* TAB 1: REAL-TIME POST-LAUNCH LIVE LOGGED SIGNALS (TODAY ONWARD) */}
      {proofMode === 'live' && liveSummary && onLogTopLiveSignals ? (
        <div data-testid="live-signal-ledger-panel" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                <Radio className="w-3.5 h-3.5" />
                <span>LIVE POST-LAUNCH PROOF · REAL UTC TIMESTAMPS ONLY</span>
              </div>
              <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Real-Time AI Signal Ledger (Today Onward)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Logs today&apos;s real AI signals at live market prices with tamper-proof UTC timestamps (never back-dated). Every live price refresh automatically checks Target 1, Target 2, Stop-Loss, and Crash-Avoided outcomes.
              </p>
            </div>

            {liveSummary.totalLogged > 0 && (
              <button
                type="button"
                onClick={handleExportLiveCsv}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A1122] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export Live CSV
              </button>
            )}
          </div>

          {/* Live Signal Logger Controls */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Live signal horizon"
                data-testid="live-signal-duration-select"
                value={liveDuration}
                onChange={(e) =>
                  setLiveDuration(e.target.value as ValidationDurationBucket)
                }
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-white"
              >
                {DURATION_ORDER.map((bucket) => (
                  <option key={bucket} value={bucket}>
                    {DURATION_META[bucket].label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                data-testid="log-live-signals-btn"
                onClick={() => onLogTopLiveSignals(liveDuration)}
                className="h-9 px-3.5 rounded-lg bg-[#0D6E4F] hover:bg-[#0B5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Log Today&apos;s Top Live Signals</span>
              </button>
            </div>

            {marketAssets.length > 0 && onLogSingleAssetSignal && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select asset to log live signal"
                  data-testid="live-signal-asset-select"
                  value={singleSymbol}
                  onChange={(e) => setSingleSymbol(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs font-medium text-slate-900 dark:text-white max-w-[200px]"
                >
                  {marketAssets.map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} · {formatPriceCell(a.price, a.currency)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="log-single-signal-btn"
                  onClick={() => onLogSingleAssetSignal(singleSymbol, liveDuration)}
                  className="h-9 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Asset</span>
                </button>
              </div>
            )}
          </div>

          {liveNotice && (
            <div
              role="status"
              data-testid="live-signal-notice"
              className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-800 dark:text-emerald-200"
            >
              {liveNotice}
            </div>
          )}

          {/* 4 Live Ledger KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Live Logged Signals
              </p>
              <p
                data-testid="live-ledger-total-count"
                className="font-mono-num text-lg font-extrabold text-slate-900 dark:text-white mt-0.5"
              >
                {liveSummary.totalLogged}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                {liveSummary.openCount} tracking · {liveSummary.closedCount} locked
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Live Verified / Positive
              </p>
              <p className="font-mono-num text-lg font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {liveSummary.totalLogged > 0
                  ? `${liveSummary.livePositiveRatePct.toFixed(1)}%`
                  : '—'}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                {liveSummary.closedCount > 0
                  ? `Locked win rate: ${liveSummary.closedWinRatePct.toFixed(1)}%`
                  : 'Auto-updates on live prices'}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Avg Live Strategy Move
              </p>
              <p
                className={`font-mono-num text-lg font-extrabold mt-0.5 ${
                  liveSummary.avgReturnPct >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {liveSummary.totalLogged > 0
                  ? `${liveSummary.avgReturnPct >= 0 ? '+' : ''}${liveSummary.avgReturnPct.toFixed(2)}%`
                  : '—'}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                Entry vs live / locked exit
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Live Hypothetical P&amp;L (${stakeUsd.toLocaleString()}/call)
              </p>
              <p
                className={`font-mono-num text-lg font-extrabold mt-0.5 ${
                  liveSummary.netPnlInBase >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {liveSummary.netPnlInBase >= 0 ? '+' : ''}
                {formatMoney(liveSummary.netPnlInBase, baseCurrency)}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                Post-launch live verification
              </p>
            </div>
          </div>

          {/* Live Ledger Table */}
          {liveSummary.records.length === 0 ? (
            <div
              data-testid="live-ledger-empty-state"
              className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#091020]/60 text-center space-y-2.5"
            >
              <p className="text-sm font-bold text-slate-800 dark:text-white">
                No post-launch live signals logged yet
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-lg mx-auto leading-relaxed">
                Click <strong>&ldquo;Log Today&apos;s Top Live Signals&rdquo;</strong> above to record real-time AI signals starting from today&apos;s exact UTC date and live market price. Future price refreshes will verify every call automatically.
              </p>
            </div>
          ) : (
            <>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table
                data-testid="live-signal-proof-table"
                className="w-full text-left border-collapse"
              >
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#091020] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <SortableTh label="Signal Timestamp" sortKey="timestamp" sort={liveSort} onSort={onSortLive} className="py-2.5 px-2.5" />
                    <SortableTh label="Asset & Signal" sortKey="asset" sort={liveSort} onSort={onSortLive} defaultDir="asc" className="py-2.5 px-2.5" />
                    <SortableTh label="Entry Price" sortKey="entry" sort={liveSort} onSort={onSortLive} align="right" className="py-2.5 px-2.5 text-right" />
                    <SortableTh label="Live / Exit Price" sortKey="live" sort={liveSort} onSort={onSortLive} align="right" className="py-2.5 px-2.5 text-right" />
                    <SortableTh label="Duration" sortKey="duration" sort={liveSort} onSort={onSortLive} defaultDir="asc" className="py-2.5 px-2.5" />
                    <SortableTh label="Target / SL" sortKey="target" sort={liveSort} onSort={onSortLive} className="py-2.5 px-2.5" />
                    <SortableTh label="Result & Action" sortKey="result" sort={liveSort} onSort={onSortLive} align="right" className="py-2.5 px-2.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {livePreview.visibleItems.map((row) => {
                    const [datePart, timePart] = row.loggedAtLabel.split(' · ');
                    return (
                      <tr
                        key={row.id}
                        data-testid={`live-signal-row-${row.symbol}`}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <td className="py-2.5 px-2.5 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <div className="font-semibold">{datePart || row.loggedAtLabel}</div>
                          {timePart && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {timePart}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {row.symbol}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                              {row.signalType}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {DURATION_META[row.durationBucket].label} · RSI {row.entryRsi}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono-num font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {formatPriceCell(row.entryPrice, row.currency)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono-num whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {formatPriceCell(row.effectivePrice, row.currency)}
                          </div>
                          <div
                            className={`text-[10px] font-bold ${
                              row.strategyPnlPct >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {row.strategyPnlPct >= 0 ? '+' : ''}
                            {row.strategyPnlPct.toFixed(2)}%
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <div>{row.elapsedLabel}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {row.isClosed ? 'Locked' : 'Tracking live'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 font-mono-num text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>T1: {formatPriceCell(row.target1Price, row.currency)}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            SL: {formatPriceCell(row.stopLossPrice, row.currency)}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${getLiveVerdictBadgeStyle(
                                row
                              )}`}
                            >
                              {row.isClosed ? (
                                <Lock className="w-3 h-3 shrink-0" />
                              ) : (
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                              )}
                              {row.verdictLabel}
                            </span>

                            <div className="inline-flex items-center gap-1.5">
                              {!row.isClosed && onLockLiveSignal && (
                                <button
                                  type="button"
                                  data-testid={`lock-live-signal-${row.symbol}`}
                                  onClick={() => onLockLiveSignal(row.id)}
                                  className="h-6 px-2 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-[10px] font-bold text-emerald-800 dark:text-emerald-300"
                                >
                                  Lock Outcome
                                </button>
                              )}
                              {onDeleteLiveSignal && (
                                <button
                                  type="button"
                                  aria-label={`Delete live signal ${row.symbol}`}
                                  onClick={() => onDeleteLiveSignal(row.id)}
                                  className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 hover:border-rose-400 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 inline-flex items-center justify-center"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ShowMoreAssetsButton
              totalCount={livePreview.totalCount}
              visibleCount={livePreview.visibleCount}
              defaultLimit={5}
              expanded={livePreview.isExpanded}
              onToggle={() => setShowAllLiveRows((prev) => !prev)}
              nounPlural="signals"
              testId="live-signal-proof-show-more-btn"
              accent="emerald"
            />
          </>
          )}
        </div>
      ) : (
        /* TAB 2: SIMULATED HISTORICAL BACKTEST (EXPLICITLY LABELED) */
        <div data-testid="simulated-backtest-panel" className="space-y-4">
          {/* Transparent Simulated Backtest Disclosure */}
          <div
            data-testid="simulated-backtest-banner"
            className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-100"
          >
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold uppercase tracking-wider text-[11px] text-amber-800 dark:text-amber-300">
                Simulated Backtest (Pre-Launch Historical Reference)
              </span>
              <p className="text-[11px] text-amber-900/90 dark:text-amber-100/90 mt-0.5 leading-relaxed">
                Dates prior to launch (e.g., Jan–Nov 2026) are reconstructed backtest scenarios over past holding horizons (up to 290 days for Long-Term), not real-time live calls. Switch to <strong>Live Logged Signals</strong> above for real post-launch proof starting today.
              </p>
            </div>
          </div>

          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>SIMULATED BACKTEST · AUTOMATED HISTORICAL MOVEMENT CHECK</span>
              </div>
              <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Simulated Backtest: AI Signal Exit vs. Historical Movement
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Automatically cross-checks each simulated backtest signal&apos;s hypothetical exit P&amp;L against the asset&apos;s historical price movement over the exact same duration window.
              </p>
            </div>

            <button
              type="button"
              onClick={handleExportBacktestCsv}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A1122] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Backtest CSV
            </button>
          </div>

          {/* 4 Automated Proof Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Simulated Verification Rate
              </p>
              <p
                data-testid="auto-verify-accuracy-rate"
                className="font-mono-num text-lg font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5"
              >
                {summary.accuracyRatePct.toFixed(1)}%
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                {summary.verifiedAccurateCount} / {summary.totalChecked} backtest signals
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Avg Simulated Exit vs Move
              </p>
              <p className="font-mono-num text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                {summary.avgHypotheticalReturnPct >= 0 ? '+' : ''}
                {summary.avgHypotheticalReturnPct.toFixed(1)}%{' '}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  vs {summary.avgActualMovePct >= 0 ? '+' : ''}
                  {summary.avgActualMovePct.toFixed(1)}%
                </span>
              </p>
              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                Backtest Edge: {summary.avgAlphaAdvantagePct >= 0 ? '+' : ''}
                {summary.avgAlphaAdvantagePct.toFixed(2)}% per trade
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Outperformed &amp; Protected
              </p>
              <p className="font-mono-num text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                {summary.outperformedCount} Beat · {summary.stopLossProtectedCount} SL
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                {summary.avoidedCrashCount} crash warnings avoided
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Simulated Net Signal P&amp;L
              </p>
              <p
                className={`font-mono-num text-lg font-extrabold mt-0.5 ${
                  summary.totalHypotheticalPnlInBase >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {summary.totalHypotheticalPnlInBase >= 0 ? '+' : ''}
                {formatMoney(summary.totalHypotheticalPnlInBase, baseCurrency)}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                Raw movement: {summary.totalActualMovePnlInBase >= 0 ? '+' : ''}
                {formatMoney(summary.totalActualMovePnlInBase, baseCurrency)}
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filter simulated backtest verification results"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { key: 'ALL', label: `All (${summary.totalChecked})` },
                  {
                    key: 'PROFIT',
                    label: `Verified Profit (${
                      summary.rows.filter(
                        (r) =>
                          r.result === 'Verified Profit (Outperformed)' ||
                          r.result === 'Verified Profit (Aligned)'
                      ).length
                    })`,
                  },
                  {
                    key: 'SL_SAVED',
                    label: `SL Saved Capital (${summary.stopLossProtectedCount})`,
                  },
                  {
                    key: 'AVOIDED',
                    label: `Crash Avoided (${summary.avoidedCrashCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    filter === tab.key
                      ? 'bg-[#0D6E4F] text-white'
                      : 'bg-slate-100 dark:bg-[#091020] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              Showing {visibleRows.length} of {filteredRows.length} simulated backtest records
            </span>
          </div>

          {/* Simple Proof Table: Signal Timestamp | Entry Price | Exit Price | Duration | Result */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table
              data-testid="automated-signal-proof-table"
              className="w-full text-left border-collapse"
            >
              <thead>
                <tr className="bg-slate-50 dark:bg-[#091020] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <SortableTh label="Simulated Timestamp" sortKey="timestamp" sort={backtestSort} onSort={onSortBacktest} className="py-2.5 px-2.5" />
                  <SortableTh label="Asset & Signal" sortKey="asset" sort={backtestSort} onSort={onSortBacktest} defaultDir="asc" className="py-2.5 px-2.5" />
                  <SortableTh label="Entry Price" sortKey="entry" sort={backtestSort} onSort={onSortBacktest} align="right" className="py-2.5 px-2.5 text-right" />
                  <SortableTh label="Exit Price" sortKey="exit" sort={backtestSort} onSort={onSortBacktest} align="right" className="py-2.5 px-2.5 text-right" />
                  <SortableTh label="Duration" sortKey="duration" sort={backtestSort} onSort={onSortBacktest} defaultDir="asc" className="py-2.5 px-2.5" />
                  <SortableTh label="AI vs. Actual" sortKey="delta" sort={backtestSort} onSort={onSortBacktest} className="py-2.5 px-2.5" />
                  <SortableTh label="Result" sortKey="result" sort={backtestSort} onSort={onSortBacktest} defaultDir="asc" align="right" className="py-2.5 px-2.5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {visibleRows.map((row) => {
                  const [datePart, timePart] = row.signalTimestamp.split(' · ');
                  const compactResultLabel =
                    row.result === 'Verified Profit (Outperformed)'
                      ? 'Profit · Outperformed'
                      : row.result === 'Verified Profit (Aligned)'
                        ? 'Verified Profit'
                        : row.result === 'Stop-Loss Saved Capital'
                          ? 'SL Saved Capital'
                          : row.result;

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-2.5 px-2.5 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <div className="font-semibold">{datePart || row.signalTimestamp}</div>
                        {timePart && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {timePart} · Backtest
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {row.symbol}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {row.signalType}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatPriceCell(row.entryPrice, row.currency)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatPriceCell(row.exitPrice, row.currency)}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {row.duration}
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <div className="font-mono-num flex items-center gap-1.5">
                          <span
                            className={`font-bold ${
                              row.hypotheticalExitReturnPct >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            AI {row.hypotheticalExitReturnPct >= 0 ? '+' : ''}
                            {row.hypotheticalExitReturnPct.toFixed(1)}%
                          </span>
                          <span className="text-slate-400">vs</span>
                          <span
                            className={
                              row.actualHistoricalMovePct < 0
                                ? 'text-rose-500 dark:text-rose-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-300'
                            }
                          >
                            Hist {row.actualHistoricalMovePct >= 0 ? '+' : ''}
                            {row.actualHistoricalMovePct.toFixed(1)}%
                          </span>
                        </div>
                        <p
                          className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[190px] truncate"
                          title={row.proofSummary}
                        >
                          {row.proofSummary}
                        </p>
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex flex-col items-end gap-0.5">
                          <span
                            title={row.result}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${getResultBadgeStyle(
                              row.result
                            )}`}
                          >
                            {row.passedAutomatedCheck ? (
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                            ) : (
                              <TrendingUp className="w-3 h-3 shrink-0" />
                            )}
                            {compactResultLabel}
                          </span>
                          {row.result !== 'Crash Avoided' && (
                            <span
                              className={`font-mono-num text-[11px] font-bold ${
                                row.hypotheticalPnlInBase >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {row.hypotheticalPnlInBase >= 0 ? '+' : ''}
                              {formatMoney(row.hypotheticalPnlInBase, baseCurrency)}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ShowMoreAssetsButton
            totalCount={backtestPreview.totalCount}
            visibleCount={backtestPreview.visibleCount}
            defaultLimit={defaultVisibleLimit}
            expanded={backtestPreview.isExpanded}
            onToggle={() => setShowAllRows((prev) => !prev)}
            nounPlural="signals"
            testId="signal-proof-show-more-btn"
            accent="emerald"
          />
        </div>
      )}
    </section>
  );
};
