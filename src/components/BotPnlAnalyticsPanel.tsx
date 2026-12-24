import React from 'react';
import {
  BarChart3,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  analyzeBotPnlForTimeframe,
  buildAllTimeframeGrid,
  buildBotPnlCsv,
  exportBotPnlPdf,
  getBotPnlFileSlug,
  isPaperBotKind,
  mergePnlTradeRecords,
  triggerTextFileDownload,
  type BotPnlKind,
  type BotPnlTradeRecord,
  type PnlTimeframeId,
} from '../utils/botPnlAnalytics';
import { formatTradeDateTime } from '../utils/binanceLiveMonitor';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { detectRallySelectedTradeRemark } from '../utils/rallyHunterEngine';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import {
  archiveClosedProfitRecordsLocally,
  fetchProfitArchiveFromServer,
  loadArchivedProfitRecords,
  PNL_ARCHIVE_UPDATED_EVENT,
  pushProfitArchiveToServer,
} from '../utils/profitHistoryArchive';
import { selectTopWinningTrades } from '../utils/tradeShareCard';
import { TradeProfitShareModal } from './TradeProfitShareModal';

interface Props {
  botType: BotPnlKind;
  botName: string;
  localRecords: BotPnlTradeRecord[];
}

interface PnlHistoryApiResponse {
  botType: BotPnlKind;
  connected: boolean;
  records: BotPnlTradeRecord[];
  note?: string;
  syncedAtIso?: string;
}

function fmtSignedUsdt(v: number): string {
  if (!Number.isFinite(v)) return '$0.00';
  const sign = v > 0 ? '+' : v < 0 ? '-' : '';
  return `${sign}$${Math.abs(v).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtUsdt(v: number): string {
  if (!Number.isFinite(v)) return '$0.00';
  return `$${Math.abs(v).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtPrice(v: number | null): string {
  if (v === null || !Number.isFinite(v) || v <= 0) return '—';
  if (v < 1) return `$${v.toFixed(4)}`;
  if (v < 100) return `$${v.toFixed(2)}`;
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtHoldDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  if (minutes < 1) return `${Math.max(1, Math.round(minutes * 60))}s`;
  if (minutes < 60) return `${minutes.toFixed(0)}m`;
  if (minutes < 1440) return `${(minutes / 60).toFixed(1)}h`;
  return `${(minutes / 1440).toFixed(1)}d`;
}

export const BotPnlAnalyticsPanel: React.FC<Props> = ({ botType, botName, localRecords }) => {
  const isPaper = isPaperBotKind(botType);
  const [timeframe, setTimeframe] = React.useState<PnlTimeframeId>('24h');
  const [outcomeFilter, setOutcomeFilter] = React.useState<'all' | 'profit' | 'rally' | 'loss' | 'open'>('all');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [archivedRecords, setArchivedRecords] = React.useState<BotPnlTradeRecord[]>(() =>
    typeof window !== 'undefined' ? loadArchivedProfitRecords(botType) : []
  );
  const [exchangeRecords, setExchangeRecords] = React.useState<BotPnlTradeRecord[]>([]);
  const [syncing, setSyncing] = React.useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = React.useState<boolean>(false);
  const [syncConnected, setSyncConnected] = React.useState<boolean | null>(null);
  const [syncNote, setSyncNote] = React.useState<string>('');
  const [exportNotice, setExportNotice] = React.useState<string>('');
  const [showAllRows, setShowAllRows] = React.useState<boolean>(false);
  const [showAllCoins, setShowAllCoins] = React.useState<boolean>(false);
  const [shareModalState, setShareModalState] = React.useState<
    | null
    | { mode: 'consolidated_24h' }
    | { mode: 'individual'; trade: BotPnlTradeRecord }
  >(null);
  const lastServerArchivePushSigRef = React.useRef<string>('');

  React.useEffect(() => {
    setShowAllRows(false);
    setShowAllCoins(false);
  }, [timeframe, outcomeFilter, searchQuery]);

  const fetchPnlHistory = React.useCallback(
    async (forceRefresh = false) => {
      setSyncing(true);
      try {
        const serverArchive = await fetchProfitArchiveFromServer(botType);
        if (serverArchive.length > 0) {
          setArchivedRecords(serverArchive);
        }
        if (!isPaper) {
          const res = await fetch(
            `/api/binance-bot/pnl-history?bot=${botType}${forceRefresh ? '&refresh=1' : ''}`
          );
          if (res.ok) {
            const data = (await res.json()) as PnlHistoryApiResponse;
            setSyncConnected(Boolean(data.connected));
            if (data.note) setSyncNote(data.note);
            if (Array.isArray(data.records)) {
              setExchangeRecords(data.records);
            }
          }
        }
      } catch {
        setSyncNote('Unable to reach server P&L history right now — showing archived & live ledger.');
      } finally {
        setSyncing(false);
      }
    },
    [botType, isPaper]
  );

  React.useEffect(() => {
    void fetchPnlHistory(false);
    const onArchiveUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ botType?: string }>).detail;
      if (detail?.botType === botType) {
        setArchivedRecords(loadArchivedProfitRecords(botType));
      }
    };
    window.addEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    return () => window.removeEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
  }, [botType, fetchPnlHistory]);

  const mergedRecords = React.useMemo(
    () => mergePnlTradeRecords(isPaper ? [] : exchangeRecords, localRecords, archivedRecords),
    [isPaper, exchangeRecords, localRecords, archivedRecords]
  );

  // Persist newly seen closed trades permanently (never overwrites or drops prior history)
  React.useEffect(() => {
    const closedMerged = mergedRecords.filter((r) => r.status === 'CLOSED');
    if (closedMerged.length === 0) return;
    if (closedMerged.length > archivedRecords.length) {
      const nextArchive = archiveClosedProfitRecordsLocally(botType, closedMerged);
      setArchivedRecords(nextArchive);
    }
    const pushSig = `${botType}:${closedMerged.length}:${closedMerged[0]?.id ?? ''}`;
    if (lastServerArchivePushSigRef.current !== pushSig) {
      lastServerArchivePushSigRef.current = pushSig;
      void pushProfitArchiveToServer(botType, closedMerged);
    }
  }, [botType, mergedRecords, archivedRecords.length]);

  const snapshotNowMs = React.useMemo(() => Date.now(), [mergedRecords, timeframe, outcomeFilter, searchQuery]);

  const timeframeGrid = React.useMemo(
    () => buildAllTimeframeGrid(mergedRecords, snapshotNowMs),
    [mergedRecords, snapshotNowMs]
  );

  const timeframeDeltas = React.useMemo(() => {
    return timeframeGrid.map((tf, idx) => {
      if (idx === 0) {
        return { prevLabel: null as string | null, deltaTrades: 0, deltaPnlUsdt: 0 };
      }
      const prev = timeframeGrid[idx - 1];
      return {
        prevLabel: prev.label,
        deltaTrades: Math.max(0, tf.trades - prev.trades),
        deltaPnlUsdt: Number((tf.netPnlUsdt - prev.netPnlUsdt).toFixed(2)),
      };
    });
  }, [timeframeGrid]);

  const activeReconciliation = React.useMemo(() => {
    const idx = timeframeGrid.findIndex((t) => t.timeframe === timeframe);
    if (idx < 0) return null;
    const current = timeframeGrid[idx];
    const nextDifferent = timeframeGrid.slice(idx + 1).find((t) => t.trades > current.trades);
    if (!nextDifferent) return null;
    return {
      current,
      next: nextDifferent,
      olderTrades: nextDifferent.trades - current.trades,
      olderPnlUsdt: Number((nextDifferent.netPnlUsdt - current.netPnlUsdt).toFixed(2)),
    };
  }, [timeframeGrid, timeframe]);

  const analysis = React.useMemo(
    () =>
      analyzeBotPnlForTimeframe({
        records: mergedRecords,
        timeframe,
        nowMs: snapshotNowMs,
        outcomeFilter,
        searchQuery,
      }),
    [mergedRecords, timeframe, snapshotNowMs, outcomeFilter, searchQuery]
  );

  const {
    summary,
    filteredRecords,
    filteredTotals,
    assetBreakdown,
    directionBreakdown,
    sessionBreakdown,
    equityCurve,
    insights,
  } = analysis;

  // Always compute exact 24h slice for Consolidated 24h Top Trades share card
  const consolidated24hData = React.useMemo(() => {
    const day24 = analyzeBotPnlForTimeframe({
      records: mergedRecords,
      timeframe: '24h',
      nowMs: snapshotNowMs,
    });
    return {
      netPnl24hUsdt: day24.summary.netPnlUsdt,
      wins24h: day24.summary.wins,
      totalClosed24h: day24.summary.closedTrades,
      winRatePct: day24.summary.winRatePct,
      topTrades: selectTopWinningTrades(day24.filteredRecords, 5),
    };
  }, [mergedRecords, snapshotNowMs]);

  // Sortable Trade List table
  const { sort: pnlTableSort, onSort: onSortPnlTable } = useTableSort<
    'date' | 'pair' | 'status' | 'entry' | 'gross' | 'net'
  >('date', 'desc');
  const sortedFilteredRecords = React.useMemo(
    () =>
      sortTableRows(filteredRecords, pnlTableSort, {
        date: (r) => r.timestampMs,
        pair: (r) => `${r.pair} ${r.side}`,
        status: (r) => `${r.status} ${r.source}`,
        entry: (r) => r.entryPrice || r.orderUsdt,
        gross: (r) => r.grossPnlUsdt,
        net: (r) => r.netPnlUsdt,
      }),
    [filteredRecords, pnlTableSort]
  );
  const rowsPreview = React.useMemo(
    () => slicePreviewItems(sortedFilteredRecords, showAllRows, 5),
    [sortedFilteredRecords, showAllRows]
  );
  const visibleRows = rowsPreview.visibleItems;

  // Sortable Coin-by-Coin breakdown table
  const { sort: coinSort, onSort: onSortCoin } = useTableSort<
    'pair' | 'trades' | 'winRate' | 'volume' | 'fees' | 'avg' | 'net'
  >('net', 'desc');
  const sortedAssetBreakdown = React.useMemo(
    () =>
      sortTableRows(assetBreakdown, coinSort, {
        pair: (a) => a.pair,
        trades: (a) => a.trades,
        winRate: (a) => a.winRatePct,
        volume: (a) => a.volumeUsdt,
        fees: (a) => a.feesUsdt,
        avg: (a) => a.avgPnlUsdt,
        net: (a) => a.netPnlUsdt,
      }),
    [assetBreakdown, coinSort]
  );
  const coinsPreview = React.useMemo(
    () => slicePreviewItems(sortedAssetBreakdown, showAllCoins, 5),
    [sortedAssetBreakdown, showAllCoins]
  );

  // Coin-by-Coin totals
  const coinTotals = React.useMemo(() => {
    const trades = assetBreakdown.reduce((s, a) => s + a.trades, 0);
    const wins = assetBreakdown.reduce((s, a) => s + a.wins, 0);
    const losses = assetBreakdown.reduce((s, a) => s + a.losses, 0);
    const volume = assetBreakdown.reduce((s, a) => s + a.volumeUsdt, 0);
    const fees = assetBreakdown.reduce((s, a) => s + a.feesUsdt, 0);
    const net = assetBreakdown.reduce((s, a) => s + a.netPnlUsdt, 0);
    const winRatePct = wins + losses > 0 ? (wins / (wins + losses)) * 100 : 0;
    const avgPnl = trades > 0 ? net / trades : 0;
    return { trades, wins, losses, volume, fees, net, winRatePct, avgPnl };
  }, [assetBreakdown]);

  // Direction totals
  const directionTotals = React.useMemo(() => {
    const trades = directionBreakdown.reduce((s, d) => s + d.trades, 0);
    const wins = directionBreakdown.reduce((s, d) => s + d.wins, 0);
    const losses = directionBreakdown.reduce((s, d) => s + d.losses, 0);
    const volume = directionBreakdown.reduce((s, d) => s + d.volumeUsdt, 0);
    const fees = directionBreakdown.reduce((s, d) => s + d.feesUsdt, 0);
    const net = directionBreakdown.reduce((s, d) => s + d.netPnlUsdt, 0);
    const winRatePct = wins + losses > 0 ? (wins / (wins + losses)) * 100 : 0;
    return { trades, wins, losses, volume, fees, net, winRatePct };
  }, [directionBreakdown]);

  // Session totals
  const sessionTotals = React.useMemo(() => {
    const trades = sessionBreakdown.reduce((s, x) => s + x.trades, 0);
    const wins = sessionBreakdown.reduce((s, x) => s + x.wins, 0);
    const losses = sessionBreakdown.reduce((s, x) => s + x.losses, 0);
    const volume = sessionBreakdown.reduce((s, x) => s + x.volumeUsdt, 0);
    const net = sessionBreakdown.reduce((s, x) => s + x.netPnlUsdt, 0);
    const winRatePct = wins + losses > 0 ? (wins / (wins + losses)) * 100 : 0;
    return { trades, wins, losses, volume, net, winRatePct };
  }, [sessionBreakdown]);

  const handleExportCsv = () => {
    const nowIso = new Date().toISOString();
    const csv = buildBotPnlCsv(filteredRecords, summary, timeframeGrid, {
      botName,
      botType,
      generatedAtIso: nowIso,
    });
    const slug = getBotPnlFileSlug(botType);
    triggerTextFileDownload(
      `${slug}-pnl-${timeframe}-${nowIso.slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8;'
    );
    setExportNotice(`Exported CSV (${summary.timeframeLabel} · ${filteredRecords.length} trades + totals).`);
    window.setTimeout(() => setExportNotice(''), 3500);
  };

  const handleExportJson = () => {
    const nowIso = new Date().toISOString();
    const payload = JSON.stringify(
      {
        botName,
        botType,
        generatedAtIso: nowIso,
        selectedTimeframe: summary.timeframeLabel,
        summary,
        allTimeframes: timeframeGrid,
        filteredTotals,
        directionBreakdown,
        sessionBreakdown,
        assetBreakdown,
        trades: filteredRecords,
      },
      null,
      2
    );
    const slug = getBotPnlFileSlug(botType);
    triggerTextFileDownload(
      `${slug}-pnl-${timeframe}-${nowIso.slice(0, 10)}.json`,
      payload,
      'application/json;charset=utf-8;'
    );
    setExportNotice(`Exported JSON (${summary.timeframeLabel} · ${filteredRecords.length} trades).`);
    window.setTimeout(() => setExportNotice(''), 3500);
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const nowIso = new Date().toISOString();
      await exportBotPnlPdf({
        records: filteredRecords,
        summary,
        timeframeGrid,
        assetBreakdown,
        meta: { botName, botType, generatedAtIso: nowIso },
      });
      setExportNotice(`Exported PDF report (${summary.timeframeLabel}).`);
      window.setTimeout(() => setExportNotice(''), 3500);
    } catch {
      setExportNotice('PDF export failed — try CSV export instead.');
    } finally {
      setExportingPdf(false);
    }
  };

  const accentBorder =
    botType === 'futures'
      ? 'border-amber-500/30'
      : botType === 'paper_spot'
        ? 'border-sky-500/30'
        : botType === 'paper_futures'
          ? 'border-indigo-500/35'
          : 'border-emerald-500/30';

  const accentText =
    botType === 'futures'
      ? 'text-amber-700 dark:text-amber-400'
      : botType === 'paper_spot'
        ? 'text-sky-700 dark:text-sky-400'
        : botType === 'paper_futures'
          ? 'text-indigo-700 dark:text-indigo-300'
          : 'text-emerald-700 dark:text-emerald-400';

  const selectedTabStyle =
    botType === 'futures'
      ? 'border-amber-500 bg-amber-500/15 ring-1 ring-amber-500/40'
      : botType === 'paper_spot'
        ? 'border-sky-500 bg-sky-500/15 ring-1 ring-sky-500/40'
        : botType === 'paper_futures'
          ? 'border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40'
          : 'border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40';

  return (
    <section
      data-testid={`bot-pnl-analytics-panel-${botType}`}
      aria-label={`${botName} Profit and Loss Full Details and Timeframe Analysis`}
      className={`p-4 sm:p-5 rounded-2xl border ${accentBorder} bg-white dark:bg-[#0D1627] space-y-5`}
    >
      {/* Header + Sync & Export Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 font-extrabold ${accentText}`}>
              {isPaper ? <FlaskConical className="w-4 h-4" /> : <BarChart3 className="w-4 h-4" />}
              <span>
                {isPaper
                  ? 'VIRTUAL PAPER P&L LEDGER · 10-TIMEFRAME ANALYTICS ($0 RISK)'
                  : 'PROFIT & LOSS FULL LEDGER · 10-TIMEFRAME ANALYTICS'}
              </span>
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="font-mono-num text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {isPaper
                ? 'Live Paper Sim + Multi-Year Local Archive (Isolated from Real USDT)'
                : syncConnected
                  ? 'Binance Live Synced + Multi-Year Archive'
                  : 'Archive + Ledger Active (Connect Binance to Pull Exchange Fills)'}
            </span>
          </div>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            {botName} — Profit &amp; Loss Details, Totals, Analysis &amp; Export
          </h3>
          <p
            data-testid={`pnl-permanent-archive-note-${botType}`}
            className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
          >
            Permanent Profit Archive: {archivedRecords.length} closed trade
            {archivedRecords.length === 1 ? '' : 's'} preserved across app updates &amp; wallet resets.
          </p>
          {syncNote && !isPaper && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{syncNote}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isPaper && (
            <button
              type="button"
              disabled={syncing}
              data-testid={`pnl-sync-btn-${botType}`}
              onClick={() => void fetchPnlHistory(true)}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:border-emerald-500/50 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Sync Binance P&amp;L</span>
            </button>
          )}

          <button
            type="button"
            data-testid={`pnl-export-csv-btn-${botType}`}
            onClick={handleExportCsv}
            className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            data-testid={`pnl-export-pdf-btn-${botType}`}
            onClick={() => void handleExportPdf()}
            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{exportingPdf ? 'Building PDF...' : 'Export PDF'}</span>
          </button>

          <button
            type="button"
            data-testid={`pnl-share-24h-btn-${botType}`}
            onClick={() => setShareModalState({ mode: 'consolidated_24h' })}
            className="h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share 24h Top Trades</span>
          </button>

          <button
            type="button"
            data-testid={`pnl-export-json-btn-${botType}`}
            onClick={handleExportJson}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:border-slate-400 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          data-testid={`pnl-export-notice-${botType}`}
          className="px-3 py-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
        >
          {exportNotice}
        </div>
      )}

      {/* 10-Timeframe Interactive Profit Matrix (1 Hr -> 5 Years -> All Time) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span>Select Timeframe Window (All 10 Horizons Live)</span>
          <span className="font-mono-num">
            Active: <strong className="text-slate-900 dark:text-white">{summary.timeframeLabel}</strong>
          </span>
        </div>
        <div
          role="tablist"
          aria-label="Profit and loss timeframe selector"
          className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2"
        >
          {timeframeGrid.map((tf, idx) => {
            const selected = tf.timeframe === timeframe;
            const positive = tf.netPnlUsdt > 0;
            const negative = tf.netPnlUsdt < 0;
            const delta = timeframeDeltas[idx];
            return (
              <button
                key={tf.timeframe}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`pnl-tf-btn-${botType}-${tf.timeframe}`}
                onClick={() => setTimeframe(tf.timeframe)}
                className={`p-2 rounded-xl border text-left transition-all ${
                  selected
                    ? selectedTabStyle
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020] hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-extrabold text-slate-900 dark:text-white">
                    {tf.label}
                  </span>
                  <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                    {tf.trades}t
                  </span>
                </div>
                <p
                  className={`font-mono-num text-xs font-extrabold mt-0.5 ${
                    positive
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : negative
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {fmtSignedUsdt(tf.netPnlUsdt)}
                </p>
                {delta && delta.deltaTrades > 0 ? (
                  <p
                    className={`text-[9px] font-mono-num mt-0.5 truncate ${
                      delta.deltaPnlUsdt < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : delta.deltaPnlUsdt > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Older {delta.deltaTrades}t: {fmtSignedUsdt(delta.deltaPnlUsdt)}
                  </p>
                ) : idx > 0 && tf.trades > 0 ? (
                  <p className="text-[9px] font-mono-num mt-0.5 text-slate-500 dark:text-slate-400 truncate">
                    Same {tf.trades}t
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Exact Horizon Reconciliation Line (explains clearly when older trades pull cumulative P&L down or up) */}
        <div
          data-testid={`pnl-reconciliation-${botType}`}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020] text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2"
        >
          {activeReconciliation ? (
            <span className="font-mono-num">
              <strong className="text-slate-900 dark:text-white">
                {activeReconciliation.current.label} ({activeReconciliation.current.trades}t):{' '}
                {fmtSignedUsdt(activeReconciliation.current.netPnlUsdt)}
              </strong>{' '}
              + Older{' '}
              <strong>{activeReconciliation.olderTrades}t</strong> (
              {activeReconciliation.current.label}→{activeReconciliation.next.label}):{' '}
              <strong
                className={
                  activeReconciliation.olderPnlUsdt < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }
              >
                {fmtSignedUsdt(activeReconciliation.olderPnlUsdt)}
              </strong>{' '}
              ={' '}
              <strong className="text-slate-900 dark:text-white">
                {activeReconciliation.next.label} ({activeReconciliation.next.trades}t):{' '}
                {fmtSignedUsdt(activeReconciliation.next.netPnlUsdt)}
              </strong>
            </span>
          ) : (
            <span>
              Showing all <strong>{summary.totalTrades}</strong> recorded trades across{' '}
              <strong>{summary.timeframeLabel}</strong> — no older trades exist outside this window yet.
            </span>
          )}
          {summary.openTrades > 0 && (
            <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
              Incl. {summary.openTrades} open floating trade{summary.openTrades === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>

      {/* Grand Total Summary Strip (Realized + Open + Gross + Fees + Volume + Net Total) */}
      <div
        data-testid={`pnl-grand-total-strip-${botType}`}
        className="p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100/80 dark:bg-[#091020] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[11px] font-mono-num"
      >
        <div>
          <p className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
            Total Trades ({summary.timeframeLabel})
          </p>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
            {summary.totalTrades} total
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {summary.closedTrades} closed · {summary.openTrades} open
          </p>
        </div>

        <div>
          <p className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
            Total Realized P&amp;L
          </p>
          <p
            className={`text-xs font-extrabold mt-0.5 ${
              summary.realizedPnlUsdt > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : summary.realizedPnlUsdt < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {fmtSignedUsdt(summary.realizedPnlUsdt)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Booked cash</p>
        </div>

        <div>
          <p className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
            Total Open Floating
          </p>
          <p
            className={`text-xs font-extrabold mt-0.5 ${
              summary.unrealizedPnlUsdt > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : summary.unrealizedPnlUsdt < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {fmtSignedUsdt(summary.unrealizedPnlUsdt)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {summary.openInProfitCount} green · {summary.openInLossCount} red
          </p>
        </div>

        <div>
          <p className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
            Total Gross / Fees
          </p>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
            {fmtSignedUsdt(summary.grossPnlUsdt)}
          </p>
          <p className="text-[10px] text-amber-700 dark:text-amber-300">
            Fees -${summary.totalFeesUsdt.toFixed(2)} ({summary.feeDragPct.toFixed(1)}% drag)
          </p>
        </div>

        <div>
          <p className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
            Total Capital Traded
          </p>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
            {fmtUsdt(summary.totalVolumeUsdt)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Avg {fmtUsdt(summary.avgTradeSizeUsdt)} / trade
          </p>
        </div>

        <div className="sm:border-l sm:border-slate-200 sm:dark:border-slate-800 sm:pl-2.5">
          <p className="text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400">
            Grand Total Net P&amp;L
          </p>
          <p
            className={`text-sm font-extrabold mt-0.5 ${
              summary.netPnlUsdt > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : summary.netPnlUsdt < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
            }`}
          >
            {fmtSignedUsdt(summary.netPnlUsdt)}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            ROI {summary.roiOnVolumePct >= 0 ? '+' : ''}
            {summary.roiOnVolumePct.toFixed(2)}% on vol
          </p>
        </div>
      </div>

      {/* 8 Expanded Institutional KPI Cards for Selected Timeframe */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Net P&amp;L ({summary.timeframeLabel})
          </p>
          <p
            data-testid={`pnl-net-total-${botType}`}
            className={`font-mono-num text-base font-extrabold mt-0.5 ${
              summary.netPnlUsdt > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : summary.netPnlUsdt < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
            }`}
          >
            {fmtSignedUsdt(summary.netPnlUsdt)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Real {fmtSignedUsdt(summary.realizedPnlUsdt)} · Open {fmtSignedUsdt(summary.unrealizedPnlUsdt)}
          </p>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Win Rate &amp; W/L</p>
          <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
            {summary.closedTrades > 0
              ? `${summary.winRatePct.toFixed(1)}%`
              : summary.openTrades > 0
                ? `${Math.round((summary.openInProfitCount / summary.openTrades) * 100)}% Open`
                : '0.0%'}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.wins}W / {summary.losses}L · {summary.openTrades} open
          </p>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Profit Factor &amp; Exp.</p>
          <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
            {summary.profitFactor.toFixed(2)}x
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Exp {fmtSignedUsdt(summary.expectancyUsdt)} / closed
          </p>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Avg Win / Loss &amp; R:R</p>
          <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
            R:R {summary.riskRewardRatio.toFixed(2)}x
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="text-emerald-600 dark:text-emerald-400">+{fmtUsdt(summary.avgWinUsdt)}</span>
            {' / '}
            <span className="text-rose-600 dark:text-rose-400">-{fmtUsdt(summary.avgLossUsdt)}</span>
          </p>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Best / Worst {summary.bestWorstIncludesOpen ? '(Open)' : 'Trade'}
          </p>
          <p className="font-mono-num text-sm font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">
            {fmtSignedUsdt(summary.bestTradeUsdt)}{' '}
            {summary.bestTradePair && (
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {summary.bestTradePair.replace('/USDT', '')}
              </span>
            )}
          </p>
          <p className="text-[10px] font-mono-num text-rose-600 dark:text-rose-400 mt-0.5">
            Worst {fmtSignedUsdt(summary.worstTradeUsdt)}
            {summary.worstTradePair ? ` (${summary.worstTradePair.replace('/USDT', '')})` : ''}
          </p>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Fees, Funding &amp; Drag</p>
          <p className="font-mono-num text-base font-extrabold text-amber-700 dark:text-amber-300 mt-0.5">
            -${summary.totalFeesUsdt.toFixed(2)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Fund {fmtSignedUsdt(summary.totalFundingUsdt)} · Drag {summary.feeDragPct.toFixed(1)}%
          </p>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Max DD &amp; Recovery</p>
          <p className="font-mono-num text-base font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">
            -${summary.maxDrawdownUsdt.toFixed(2)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Rec {summary.recoveryFactor.toFixed(2)}x · Vol ${summary.totalVolumeUsdt.toFixed(0)}
          </p>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>Streaks &amp; Avg Hold</span>
          </p>
          <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
            {summary.currentStreakType === 'WIN'
              ? `${summary.currentStreakCount}W Streak`
              : summary.currentStreakType === 'LOSS'
                ? `${summary.currentStreakCount}L Streak`
                : 'No Streak'}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Max {summary.maxWinStreak}W / {summary.maxLossStreak}L · Hold {fmtHoldDuration(summary.avgHoldMinutes)}
          </p>
        </div>
      </div>

      {/* Cumulative P&L Chart + Smart Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-900 dark:text-white">
              Cumulative Profit &amp; Loss Curve ({summary.timeframeLabel})
            </span>
            <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
              {equityCurve.length} data point{equityCurve.length === 1 ? '' : 's'}
            </span>
          </div>
          {equityCurve.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 text-center px-4">
              No trades recorded inside {summary.timeframeLabel} yet — run the bot or pick a wider window (1 Month / All Time).
            </div>
          ) : (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={equityCurve} margin={{ top: 6, right: 10, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`pnlGrad-${botType}`} x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor={summary.netPnlUsdt >= 0 ? '#10b981' : '#f43f5e'}
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="95%"
                        stopColor={summary.netPnlUsdt >= 0 ? '#10b981' : '#f43f5e'}
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis
                    dataKey="label"
                    interval="preserveStartEnd"
                    minTickGap={36}
                    tickMargin={6}
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      fontSize: '11px',
                    }}
                    formatter={(val: unknown) => [fmtSignedUsdt(Number(val ?? 0)), 'Cumulative Net P&L']}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativePnlUsdt"
                    stroke={summary.netPnlUsdt >= 0 ? '#10b981' : '#f43f5e'}
                    strokeWidth={2}
                    fill={`url(#pnlGrad-${botType})`}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3">
          {/* Actionable Analysis Insights */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Performance Analysis ({summary.timeframeLabel})</span>
            </div>
            <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {insights.map((line, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-emerald-500 font-bold">•</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Direction Breakdown (LONG / BUY vs SHORT / SELL) with TOTAL Row */}
          {directionBreakdown.length > 0 && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] space-y-2">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Direction Breakdown (Long vs Short)
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px] font-mono-num">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
                      <th className="py-1 pr-2">Side</th>
                      <th className="py-1 px-1.5 text-right">Trades</th>
                      <th className="py-1 px-1.5 text-right">Win %</th>
                      <th className="py-1 px-1.5 text-right">Vol</th>
                      <th className="py-1 pl-1.5 text-right">Net P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {directionBreakdown.map((d) => (
                      <tr key={d.direction}>
                        <td className="py-1.5 pr-2 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {d.direction}
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          {d.trades}
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          {d.winRatePct.toFixed(0)}%
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          ${d.volumeUsdt.toFixed(0)}
                        </td>
                        <td
                          className={`py-1.5 pl-1.5 text-right font-extrabold ${
                            d.netPnlUsdt >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {fmtSignedUsdt(d.netPnlUsdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 dark:border-slate-700 font-extrabold text-slate-900 dark:text-white">
                      <td className="pt-1.5 pr-2">TOTAL</td>
                      <td className="pt-1.5 px-1.5 text-right">{directionTotals.trades}</td>
                      <td className="pt-1.5 px-1.5 text-right">{directionTotals.winRatePct.toFixed(0)}%</td>
                      <td className="pt-1.5 px-1.5 text-right">${directionTotals.volume.toFixed(0)}</td>
                      <td
                        className={`pt-1.5 pl-1.5 text-right ${
                          directionTotals.net >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmtSignedUsdt(directionTotals.net)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Coin-by-Coin Sortable P&L Breakdown Table + Global Session Breakdown (Both with TOTAL rows!) */}
      {(assetBreakdown.length > 0 || sessionTotals.trades > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {assetBreakdown.length > 0 && (
            <div className="lg:col-span-7 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Coin-by-Coin P&amp;L Breakdown ({assetBreakdown.length} coins)
                </p>
                <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                  Sortable · Includes Total
                </span>
              </div>
              <div className="overflow-x-auto">
                <table
                  data-testid={`pnl-coin-breakdown-table-${botType}`}
                  className="w-full text-left border-collapse text-[11px] font-mono-num"
                >
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
                      <SortableTh label="Coin" sortKey="pair" sort={coinSort} onSort={onSortCoin} defaultDir="asc" className="py-1.5 pr-2" />
                      <SortableTh label="Trades" sortKey="trades" sort={coinSort} onSort={onSortCoin} align="right" className="py-1.5 px-1.5 text-right" />
                      <SortableTh label="Win %" sortKey="winRate" sort={coinSort} onSort={onSortCoin} align="right" className="py-1.5 px-1.5 text-right" />
                      <SortableTh label="Volume" sortKey="volume" sort={coinSort} onSort={onSortCoin} align="right" className="py-1.5 px-1.5 text-right" />
                      <SortableTh label="Fees" sortKey="fees" sort={coinSort} onSort={onSortCoin} align="right" className="py-1.5 px-1.5 text-right" />
                      <SortableTh label="Avg P&L" sortKey="avg" sort={coinSort} onSort={onSortCoin} align="right" className="py-1.5 px-1.5 text-right" />
                      <SortableTh label="Net P&L" sortKey="net" sort={coinSort} onSort={onSortCoin} align="right" className="py-1.5 pl-1.5 text-right" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {coinsPreview.visibleItems.map((row) => (
                      <tr key={row.pair} className="hover:bg-slate-100/60 dark:hover:bg-[#0D1627]">
                        <td className="py-1.5 pr-2 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.pair}
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.trades} ({row.wins}W/{row.losses}L)
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          {row.winRatePct.toFixed(0)}%
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          ${row.volumeUsdt.toFixed(0)}
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-amber-700 dark:text-amber-300">
                          -${row.feesUsdt.toFixed(2)}
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          {fmtSignedUsdt(row.avgPnlUsdt)}
                        </td>
                        <td
                          className={`py-1.5 pl-1.5 text-right font-extrabold whitespace-nowrap ${
                            row.netPnlUsdt >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {fmtSignedUsdt(row.netPnlUsdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr
                      data-testid={`pnl-coin-total-row-${botType}`}
                      className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0D1627] font-extrabold text-slate-900 dark:text-white"
                    >
                      <td className="py-2 pr-2 whitespace-nowrap">
                        TOTAL ({assetBreakdown.length})
                      </td>
                      <td className="py-2 px-1.5 text-right whitespace-nowrap">
                        {coinTotals.trades} ({coinTotals.wins}W/{coinTotals.losses}L)
                      </td>
                      <td className="py-2 px-1.5 text-right">{coinTotals.winRatePct.toFixed(0)}%</td>
                      <td className="py-2 px-1.5 text-right">${coinTotals.volume.toFixed(0)}</td>
                      <td className="py-2 px-1.5 text-right text-amber-700 dark:text-amber-300">
                        -${coinTotals.fees.toFixed(2)}
                      </td>
                      <td className="py-2 px-1.5 text-right">{fmtSignedUsdt(coinTotals.avgPnl)}</td>
                      <td
                        className={`py-2 pl-1.5 text-right whitespace-nowrap ${
                          coinTotals.net >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmtSignedUsdt(coinTotals.net)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <ShowMoreAssetsButton
                totalCount={coinsPreview.totalCount}
                visibleCount={coinsPreview.visibleCount}
                defaultLimit={5}
                expanded={coinsPreview.isExpanded}
                onToggle={() => setShowAllCoins((v) => !v)}
                nounPlural="coins"
                testId={`pnl-coin-show-more-${botType}`}
                accent="emerald"
              />
            </div>
          )}

          {sessionTotals.trades > 0 && (
            <div className="lg:col-span-5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Session Performance (UTC Time-of-Day)
                </p>
                <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                  Best Trading Hours
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px] font-mono-num">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400">
                      <th className="py-1.5 pr-2">Session</th>
                      <th className="py-1.5 px-1.5 text-right">Trades</th>
                      <th className="py-1.5 px-1.5 text-right">Win %</th>
                      <th className="py-1.5 pl-1.5 text-right">Net P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    {sessionBreakdown.map((s) => (
                      <tr key={s.sessionId}>
                        <td className="py-1.5 pr-2">
                          <div className="font-sans font-bold text-slate-900 dark:text-white">
                            {s.label}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {s.hoursUtc}
                          </div>
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          {s.trades}
                        </td>
                        <td className="py-1.5 px-1.5 text-right text-slate-600 dark:text-slate-300">
                          {s.trades > 0 ? `${s.winRatePct.toFixed(0)}%` : '—'}
                        </td>
                        <td
                          className={`py-1.5 pl-1.5 text-right font-extrabold whitespace-nowrap ${
                            s.netPnlUsdt > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : s.netPnlUsdt < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {fmtSignedUsdt(s.netPnlUsdt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0D1627] font-extrabold text-slate-900 dark:text-white">
                      <td className="py-2 pr-2">TOTAL (All Sessions)</td>
                      <td className="py-2 px-1.5 text-right">{sessionTotals.trades}</td>
                      <td className="py-2 px-1.5 text-right">{sessionTotals.winRatePct.toFixed(0)}%</td>
                      <td
                        className={`py-2 pl-1.5 text-right whitespace-nowrap ${
                          sessionTotals.net >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmtSignedUsdt(sessionTotals.net)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Details Profit & Loss Trade List (with Sortable Headers + TOTAL Footer Row) */}
      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
              Full Profit &amp; Loss Trade List ({filteredRecords.length} record{filteredRecords.length === 1 ? '' : 's'})
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Every realized &amp; open trade inside {summary.timeframeLabel} — sortable, filterable, with live totals &amp; CSV/PDF exports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Filter P&L trade list by coin or note"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search coin / order..."
                className="h-8 pl-8 pr-2.5 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] p-0.5 text-[11px]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'profit', label: 'Profit' },
                  { id: 'rally', label: 'Rally' },
                  { id: 'loss', label: 'Loss' },
                  { id: 'open', label: 'Open' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOutcomeFilter(f.id)}
                  className={`px-2 py-1 rounded-md font-bold transition-colors ${
                    outcomeFilter === f.id
                      ? 'bg-slate-900 text-white dark:bg-emerald-600'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091020] text-xs text-slate-500 dark:text-slate-400 text-center">
            No matching P&amp;L trades in <strong>{summary.timeframeLabel}</strong>.{' '}
            {isPaper
              ? 'Start the Paper Bot or run a practice trade to see live P&L analytics and totals here.'
              : 'Click Sync Binance P&L after connecting your Trusted IP, or switch to All Time.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <SortableTh label="Date & Time" sortKey="date" sort={pnlTableSort} onSort={onSortPnlTable} className="py-2 pr-2" testId={`pnl-sort-date-${botType}`} />
                  <SortableTh label="Pair / Side" sortKey="pair" sort={pnlTableSort} onSort={onSortPnlTable} defaultDir="asc" className="py-2 px-2" testId={`pnl-sort-pair-${botType}`} />
                  <SortableTh label="Status & Source" sortKey="status" sort={pnlTableSort} onSort={onSortPnlTable} defaultDir="asc" className="py-2 px-2" />
                  <SortableTh label="Entry → Exit" sortKey="entry" sort={pnlTableSort} onSort={onSortPnlTable} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="Gross / Fees" sortKey="gross" sort={pnlTableSort} onSort={onSortPnlTable} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="Net P&L & ROI" sortKey="net" sort={pnlTableSort} onSort={onSortPnlTable} align="right" className="py-2 pl-2 text-right" testId={`pnl-sort-net-${botType}`} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono-num">
                {visibleRows.map((row) => {
                  const isPos = row.netPnlUsdt >= 0;
                  const rallyRemark = detectRallySelectedTradeRemark({
                    rallySelected: row.rallySelected,
                    selectionRemark: row.selectionRemark,
                    note: row.note,
                    market: row.botType.includes('spot') ? 'spot' : 'futures',
                    direction: row.side,
                  });
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-[#091020]/70">
                      <td className="py-2 pr-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        <div>{formatTradeDateTime(row.closedAtIso || row.openedAtIso)}</div>
                        {row.orderId && (
                          <div className="text-[10px] text-slate-400">#{row.orderId}</div>
                        )}
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">
                        <div className="font-bold text-slate-900 dark:text-white">{row.pair}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {row.side}
                          {row.leverage > 1 ? ` · ${row.leverage}x` : ' · 1x Spot'}
                          {row.qty > 0 ? ` · Qty ${row.qty}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              row.status === 'OPEN'
                                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {row.status}
                          </span>
                          {rallyRemark.isRallySelected && (
                            <span
                              data-testid="rally-trade-badge"
                              className="inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                            >
                              {rallyRemark.badgeText}
                            </span>
                          )}
                        </div>
                        {rallyRemark.isRallySelected && (
                          <div
                            data-testid="rally-trade-remark"
                            className="text-[10px] font-sans font-semibold text-amber-800 dark:text-amber-300 mt-1 max-w-[260px] leading-snug"
                          >
                            {rallyRemark.remarkLine}
                          </div>
                        )}
                        <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400 mt-0.5 max-w-[260px] truncate">
                          {row.note}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right whitespace-nowrap text-slate-700 dark:text-slate-200">
                        <div>
                          {fmtPrice(row.entryPrice)} → {fmtPrice(row.exitPrice)}
                        </div>
                        {row.orderUsdt > 0 && (
                          <div className="text-[10px] text-slate-400">
                            Size ${row.orderUsdt.toFixed(2)}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 text-right whitespace-nowrap">
                        <div className="text-slate-700 dark:text-slate-200">
                          {fmtSignedUsdt(row.grossPnlUsdt)}
                        </div>
                        <div className="text-[10px] text-amber-700 dark:text-amber-300">
                          Fee -${row.feeUsdt.toFixed(3)}
                          {row.fundingUsdt !== 0 ? ` · F ${fmtSignedUsdt(row.fundingUsdt)}` : ''}
                        </div>
                      </td>
                      <td className="py-2 pl-2 text-right whitespace-nowrap">
                        <div
                          className={`inline-flex items-center justify-end gap-1 font-extrabold ${
                            isPos
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPos ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          <span>{fmtSignedUsdt(row.netPnlUsdt)}</span>
                        </div>
                        {row.roiPct !== 0 && (
                          <div
                            className={`text-[10px] ${
                              isPos
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {row.roiPct >= 0 ? '+' : ''}
                            {row.roiPct.toFixed(2)}%
                          </div>
                        )}
                        {row.status === 'CLOSED' && row.netPnlUsdt > 0 && (
                          <div className="mt-1 flex justify-end">
                            <button
                              type="button"
                              data-testid={`pnl-share-trade-btn-${row.id}`}
                              onClick={() => setShareModalState({ mode: 'individual', trade: row })}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                            >
                              <Share2 className="w-2.5 h-2.5" />
                              <span>Share</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr
                  data-testid={`pnl-trade-total-row-${botType}`}
                  className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-100/90 dark:bg-[#091020] font-mono-num font-extrabold text-slate-900 dark:text-white"
                >
                  <td className="py-2.5 pr-2 whitespace-nowrap">
                    TOTAL ({filteredTotals.count})
                  </td>
                  <td className="py-2.5 px-2 whitespace-nowrap text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {filteredTotals.closedCount} Closed · {filteredTotals.openCount} Open
                  </td>
                  <td className="py-2.5 px-2 text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-400">
                    {summary.timeframeLabel} Window Total
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap">
                    <div>Vol {fmtUsdt(filteredTotals.totalVolumeUsdt)}</div>
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Total Size
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap">
                    <div>{fmtSignedUsdt(filteredTotals.totalGrossPnlUsdt)}</div>
                    <div className="text-[10px] text-amber-700 dark:text-amber-300">
                      Fees -${filteredTotals.totalFeesUsdt.toFixed(3)}
                      {filteredTotals.totalFundingUsdt !== 0
                        ? ` · F ${fmtSignedUsdt(filteredTotals.totalFundingUsdt)}`
                        : ''}
                    </div>
                  </td>
                  <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                    <div
                      className={`text-sm font-extrabold ${
                        filteredTotals.totalNetPnlUsdt >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {fmtSignedUsdt(filteredTotals.totalNetPnlUsdt)}
                    </div>
                    <div
                      className={`text-[10px] ${
                        filteredTotals.weightedRoiPct >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {filteredTotals.weightedRoiPct >= 0 ? '+' : ''}
                      {filteredTotals.weightedRoiPct.toFixed(2)}% Total ROI
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <ShowMoreAssetsButton
          totalCount={rowsPreview.totalCount}
          visibleCount={rowsPreview.visibleCount}
          defaultLimit={5}
          expanded={rowsPreview.isExpanded}
          onToggle={() => setShowAllRows((v) => !v)}
          nounPlural="trades"
          testId={`pnl-trades-show-more-${botType}`}
          accent="emerald"
        />
      </div>

      <TradeProfitShareModal
        open={shareModalState !== null}
        initialMode={shareModalState?.mode ?? 'consolidated_24h'}
        botName={botName}
        isPaper={isPaper}
        trade={shareModalState?.mode === 'individual' ? shareModalState.trade : null}
        consolidated={consolidated24hData}
        onClose={() => setShareModalState(null)}
      />
    </section>
  );
};
