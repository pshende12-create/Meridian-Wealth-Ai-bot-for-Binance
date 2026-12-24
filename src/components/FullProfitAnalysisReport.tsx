import React from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Filter,
  Landmark,
  Mail,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  TableProperties,
  Clock,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  mergePnlTradeRecords,
  normalizePaperFuturesToPnlRecords,
  triggerTextFileDownload,
  type BotPnlKind,
  type BotPnlTradeRecord,
} from '../utils/botPnlAnalytics';
import {
  createInitialFuturesPaperState,
  type PaperFuturesState,
} from '../utils/binanceFuturesPaperEngine';
import { PAPER_FUTURES_EXTERNAL_SYNC_EVENT } from '../utils/paperOpenTradeManage';
import { BOT_AUTO_REPORT_SYNCED_EVENT } from '../utils/botAutoReportClient';
import {
  archiveClosedProfitRecordsLocally,
  fetchProfitArchiveFromServer,
  loadArchivedProfitRecords,
  PNL_ARCHIVE_UPDATED_EVENT,
  type ArchiveBotScope,
} from '../utils/profitHistoryArchive';
import {
  buildCaAuditJson,
  buildCaTaxCsv,
  buildDurationBucketAnalysis,
  buildEquityDrawdownCurve,
  buildExecutiveShareText,
  buildPivotCsv,
  buildPivotTable,
  computeExecutiveSummary,
  computeTaxSummary,
  createDefaultFullReportFilters,
  createDefaultTaxConfig,
  enrichProfitTrades,
  exportFullProfitAnalysisPdf,
  filterEnrichedTrades,
  formatHoldDurationDetailed,
  formatIsoToCompactIst,
  HOLD_DURATION_BUCKETS,
  PIVOT_COL_DIMENSIONS,
  PIVOT_METRICS,
  PIVOT_ROW_DIMENSIONS,
  TAX_REGIME_PRESETS,
  type DisplayReportCurrency,
  type EnrichedProfitTrade,
  type FullReportFilterState,
  type HoldDurationBucketId,
  type PivotCellStats,
  type PivotColumnDimensionId,
  type PivotDimensionId,
  type PivotMetricId,
  type ReportScopeMode,
  type TaxConfig,
  type TaxRegimeId,
} from '../utils/fullProfitReportEngine';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface Props {
  mode: ReportScopeMode;
  spotLocalRecords?: BotPnlTradeRecord[];
  futuresLocalRecords?: BotPnlTradeRecord[];
}

type ReportSectionTab = 'overview' | 'ledger' | 'pivot' | 'tax' | 'export';

const TAX_CONFIG_STORAGE_KEY = 'smart_ai_full_profit_tax_config_v1';
const FUTURES_PAPER_STORAGE_KEY = 'smart_ai_futures_paper_state_v1';

function loadStoredTaxConfig(): TaxConfig {
  if (typeof window === 'undefined') return createDefaultTaxConfig();
  try {
    const raw = window.localStorage.getItem(TAX_CONFIG_STORAGE_KEY);
    if (!raw) return createDefaultTaxConfig();
    const parsed = JSON.parse(raw) as Partial<TaxConfig>;
    const def = createDefaultTaxConfig();
    const regime: TaxRegimeId =
      parsed.regime === 'india_vda' ||
      parsed.regime === 'india_business' ||
      parsed.regime === 'us_stcg' ||
      parsed.regime === 'custom'
        ? parsed.regime
        : def.regime;
    return {
      regime,
      taxRatePct: Number.isFinite(Number(parsed.taxRatePct))
        ? Math.max(0, Math.min(80, Number(parsed.taxRatePct)))
        : def.taxRatePct,
      cessPct: Number.isFinite(Number(parsed.cessPct))
        ? Math.max(0, Math.min(50, Number(parsed.cessPct)))
        : def.cessPct,
      tdsPct: Number.isFinite(Number(parsed.tdsPct))
        ? Math.max(0, Math.min(10, Number(parsed.tdsPct)))
        : def.tdsPct,
      allowLossOffset:
        typeof parsed.allowLossOffset === 'boolean' ? parsed.allowLossOffset : def.allowLossOffset,
      allowFeeDeduction:
        typeof parsed.allowFeeDeduction === 'boolean'
          ? parsed.allowFeeDeduction
          : def.allowFeeDeduction,
      usdToInr:
        Number.isFinite(Number(parsed.usdToInr)) && Number(parsed.usdToInr) > 0
          ? Number(parsed.usdToInr)
          : def.usdToInr,
    };
  } catch {
    return createDefaultTaxConfig();
  }
}

function readLocalPaperFuturesRecords(): BotPnlTradeRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FUTURES_PAPER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<PaperFuturesState>;
    const base = createInitialFuturesPaperState();
    const closed = Array.isArray(parsed.closedTrades) ? parsed.closedTrades : base.closedTrades;
    const open = Array.isArray(parsed.positions) ? parsed.positions : base.positions;
    return normalizePaperFuturesToPnlRecords(closed, open);
  } catch {
    return [];
  }
}

function fmtMoney(
  valUsd: number,
  currency: DisplayReportCurrency,
  usdToInr: number,
  signed = false
): string {
  if (!Number.isFinite(valUsd)) return currency === 'INR' ? '₹0.00' : '$0.00';
  const mult = currency === 'INR' ? (usdToInr > 0 ? usdToInr : 84.5) : 1;
  const sym = currency === 'INR' ? '₹' : '$';
  const converted = valUsd * mult;
  const sign = signed ? (converted > 0 ? '+' : converted < 0 ? '-' : '') : converted < 0 ? '-' : '';
  return `${sign}${sym}${Math.abs(converted).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtPrice(v: number | null): string {
  if (v === null || !Number.isFinite(v) || v <= 0) return '—';
  if (v < 0.01) return `$${v.toFixed(6)}`;
  if (v < 1) return `$${v.toFixed(4)}`;
  if (v < 100) return `$${v.toFixed(2)}`;
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatShortUtc(iso: string | null): string {
  if (!iso) return 'Open';
  return iso.replace('T', ' ').slice(2, 19);
}

export const FullProfitAnalysisReport: React.FC<Props> = ({
  mode,
  spotLocalRecords = [],
  futuresLocalRecords = [],
}) => {
  const isReal = mode === 'real';
  const scopeLabel = isReal
    ? 'Real Bot Desk (Spot + Futures)'
    : 'Paper Simulator Desk (Spot + Futures)';
  const fileSlug = isReal ? 'real-bot-combined' : 'paper-bot-combined';

  const archiveScopes: ArchiveBotScope[] = React.useMemo(
    () => (isReal ? ['spot', 'futures'] : ['paper_spot', 'paper_futures', 'manual_paper']),
    [isReal]
  );

  const [activeTab, setActiveTab] = React.useState<ReportSectionTab>('overview');
  const [filtersOpen, setFiltersOpen] = React.useState<boolean>(false);
  const [filters, setFilters] = React.useState<FullReportFilterState>(createDefaultFullReportFilters);
  const [currency, setCurrency] = React.useState<DisplayReportCurrency>('USDT');
  const [taxConfig, setTaxConfig] = React.useState<TaxConfig>(loadStoredTaxConfig);
  const [syncing, setSyncing] = React.useState<boolean>(false);
  const [lastSyncedLabel, setLastSyncedLabel] = React.useState<string>('');
  const [actionFeedback, setActionFeedback] = React.useState<string>('');
  const [exportingPdf, setExportingPdf] = React.useState<boolean>(false);
  const [showAllLedger, setShowAllLedger] = React.useState<boolean>(false);
  const [showAllPivot, setShowAllPivot] = React.useState<boolean>(false);

  // Pivot Builder State
  const [pivotRowDim, setPivotRowDim] = React.useState<PivotDimensionId>('pair');
  const [pivotColDim, setPivotColDim] = React.useState<PivotColumnDimensionId>('desk');
  const [pivotMetric, setPivotMetric] = React.useState<PivotMetricId>('netPnl');

  // External & Archive records
  const [serverRecords, setServerRecords] = React.useState<BotPnlTradeRecord[]>([]);
  const [paperFuturesLocal, setPaperFuturesLocal] = React.useState<BotPnlTradeRecord[]>(() =>
    isReal ? [] : readLocalPaperFuturesRecords()
  );
  const [archivedRecords, setArchivedRecords] = React.useState<BotPnlTradeRecord[]>(() => {
    if (typeof window === 'undefined') return [];
    const lists = (isReal ? ['spot', 'futures'] : ['paper_spot', 'paper_futures', 'manual_paper']).map(
      (s) => loadArchivedProfitRecords(s as ArchiveBotScope)
    );
    return mergePnlTradeRecords(...lists);
  });

  React.useEffect(() => {
    try {
      window.localStorage.setItem(TAX_CONFIG_STORAGE_KEY, JSON.stringify(taxConfig));
    } catch {
      // ignore storage errors
    }
  }, [taxConfig]);

  const loadAllSources = React.useCallback(
    async (forceRefresh = false) => {
      setSyncing(true);
      try {
        const archiveResults = await Promise.all(
          archiveScopes.map((s) => fetchProfitArchiveFromServer(s))
        );
        const mergedArch = mergePnlTradeRecords(...archiveResults);
        setArchivedRecords(mergedArch);

        if (isReal) {
          const botKinds: BotPnlKind[] = ['spot', 'futures'];
          const fetched = await Promise.all(
            botKinds.map(async (b) => {
              try {
                const res = await fetch(
                  `/api/binance-bot/pnl-history?bot=${b}${forceRefresh ? '&refresh=1' : ''}`
                );
                if (!res.ok) return [];
                const json = (await res.json()) as { records?: BotPnlTradeRecord[] };
                return Array.isArray(json.records) ? json.records : [];
              } catch {
                return [];
              }
            })
          );
          const mergedServer = mergePnlTradeRecords(...fetched);
          setServerRecords(mergedServer);
          // Permanently archive closed records locally so they survive resets
          const spotClosed = fetched[0].filter((r) => r.status === 'CLOSED');
          const futClosed = fetched[1].filter((r) => r.status === 'CLOSED');
          if (spotClosed.length > 0) archiveClosedProfitRecordsLocally('spot', spotClosed);
          if (futClosed.length > 0) archiveClosedProfitRecordsLocally('futures', futClosed);
        } else {
          setPaperFuturesLocal(readLocalPaperFuturesRecords());
        }
        setLastSyncedLabel(formatIsoToCompactIst(new Date().toISOString()));
      } finally {
        setSyncing(false);
      }
    },
    [archiveScopes, isReal]
  );

  React.useEffect(() => {
    void loadAllSources(false);
    const onArchiveUpdated = () => {
      const lists = archiveScopes.map((s) => loadArchivedProfitRecords(s));
      setArchivedRecords(mergePnlTradeRecords(...lists));
    };
    const onPaperFutSync = () => {
      if (!isReal) setPaperFuturesLocal(readLocalPaperFuturesRecords());
    };
    const onAutoReport = () => {
      if (!isReal) setPaperFuturesLocal(readLocalPaperFuturesRecords());
    };
    window.addEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    window.addEventListener(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, onPaperFutSync);
    window.addEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onAutoReport);
    return () => {
      window.removeEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
      window.removeEventListener(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, onPaperFutSync);
      window.removeEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onAutoReport);
    };
  }, [archiveScopes, isReal, loadAllSources]);

  const rawMergedRecords = React.useMemo(() => {
    if (isReal) {
      return mergePnlTradeRecords(serverRecords, spotLocalRecords, futuresLocalRecords, archivedRecords);
    }
    return mergePnlTradeRecords(
      spotLocalRecords,
      futuresLocalRecords,
      paperFuturesLocal,
      archivedRecords
    );
  }, [isReal, serverRecords, spotLocalRecords, futuresLocalRecords, paperFuturesLocal, archivedRecords]);

  const enrichedTrades = React.useMemo(
    () => enrichProfitTrades(rawMergedRecords, taxConfig),
    [rawMergedRecords, taxConfig]
  );

  const availableFinancialYears = React.useMemo(() => {
    const s = new Set<string>();
    for (const t of enrichedTrades) s.add(t.indiaFyKey);
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [enrichedTrades]);

  const filteredTrades = React.useMemo(
    () => filterEnrichedTrades(enrichedTrades, filters),
    [enrichedTrades, filters]
  );

  const summary = React.useMemo(() => computeExecutiveSummary(filteredTrades), [filteredTrades]);
  const taxSummary = React.useMemo(
    () => computeTaxSummary(filteredTrades, taxConfig),
    [filteredTrades, taxConfig]
  );
  const durationRows = React.useMemo(
    () => buildDurationBucketAnalysis(filteredTrades),
    [filteredTrades]
  );
  const equityCurve = React.useMemo(
    () => buildEquityDrawdownCurve(filteredTrades),
    [filteredTrades]
  );
  const pivot = React.useMemo(
    () => buildPivotTable(filteredTrades, pivotRowDim, pivotColDim, pivotMetric),
    [filteredTrades, pivotRowDim, pivotColDim, pivotMetric]
  );

  // Sorting for Full Trade Ledger
  const { sort: ledgerSort, onSort: onSortLedger } = useTableSort<
    | 'start'
    | 'end'
    | 'hold'
    | 'desk'
    | 'pair'
    | 'size'
    | 'gross'
    | 'fees'
    | 'net'
    | 'roi'
    | 'tax'
    | 'reason'
  >('end', 'desc');

  const sortedLedger = React.useMemo(
    () =>
      sortTableRows(filteredTrades, ledgerSort, {
        start: (t) => t.startMs,
        end: (t) => t.endMs ?? t.startMs,
        hold: (t) => t.holdMinutes ?? -1,
        desk: (t) => t.deskLabel,
        pair: (t) => `${t.pair} ${t.side}`,
        size: (t) => t.orderUsdt,
        gross: (t) => t.grossPnlUsdt,
        fees: (t) => t.totalFeeAndFundingDragUsdt,
        net: (t) => t.netPnlUsdt,
        roi: (t) => t.roiPct,
        tax: (t) => t.estimatedTaxUsdt,
        reason: (t) => t.exitReason,
      }),
    [filteredTrades, ledgerSort]
  );

  const ledgerPreview = React.useMemo(
    () => slicePreviewItems(sortedLedger, showAllLedger, 10),
    [sortedLedger, showAllLedger]
  );
  const pivotPreview = React.useMemo(
    () => slicePreviewItems(pivot.rows, showAllPivot, 10),
    [pivot.rows, showAllPivot]
  );

  const activeFilterCount = React.useMemo(() => {
    let c = 0;
    if (filters.desk !== 'all') c++;
    if (filters.side !== 'all') c++;
    if (filters.outcome !== 'all') c++;
    if (filters.status !== 'all') c++;
    if (filters.source !== 'all') c++;
    if (filters.holdBucket !== 'all') c++;
    if (filters.financialYear !== 'all') c++;
    if (filters.dateFrom) c++;
    if (filters.dateTo) c++;
    if (filters.minNetPnl.trim() !== '') c++;
    if (filters.maxNetPnl.trim() !== '') c++;
    if (filters.search.trim() !== '') c++;
    return c;
  }, [filters]);

  const showFeedback = (msg: string) => {
    setActionFeedback(msg);
    window.setTimeout(() => setActionFeedback(''), 3500);
  };

  const applyTaxRegime = (regime: TaxRegimeId) => {
    const preset = TAX_REGIME_PRESETS[regime];
    setTaxConfig((prev) => ({
      ...prev,
      regime: preset.regime,
      taxRatePct: preset.taxRatePct,
      cessPct: preset.cessPct,
      tdsPct: preset.tdsPct,
      allowLossOffset: preset.allowLossOffset,
      allowFeeDeduction: preset.allowFeeDeduction,
    }));
  };

  const applyPivotPreset = (
    row: PivotDimensionId,
    col: PivotColumnDimensionId,
    metric: PivotMetricId
  ) => {
    setPivotRowDim(row);
    setPivotColDim(col);
    setPivotMetric(metric);
    setShowAllPivot(false);
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  const rowDimLabel = PIVOT_ROW_DIMENSIONS.find((d) => d.id === pivotRowDim)?.label ?? pivotRowDim;
  const metricLabel = PIVOT_METRICS.find((m) => m.id === pivotMetric)?.label ?? pivotMetric;

  const handleDownloadCaCsv = () => {
    const csv = buildCaTaxCsv({
      trades: sortedLedger,
      summary,
      taxSummary,
      taxConfig,
      scopeLabel,
    });
    triggerTextFileDownload(`${fileSlug}-ca-tax-ledger-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8;');
    showFeedback(`Downloaded CA Tax CSV (${sortedLedger.length} trades).`);
  };

  const handleDownloadPivotCsv = () => {
    const csv = buildPivotCsv(pivot, scopeLabel, rowDimLabel, metricLabel);
    triggerTextFileDownload(`${fileSlug}-pivot-${pivotRowDim}-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8;');
    showFeedback(`Downloaded Pivot CSV (${pivot.rows.length} rows).`);
  };

  const handleDownloadJson = () => {
    const json = buildCaAuditJson({
      trades: sortedLedger,
      summary,
      taxSummary,
      taxConfig,
      scopeLabel,
    });
    triggerTextFileDownload(`${fileSlug}-ca-audit-pack-${dateStamp}.json`, json, 'application/json;charset=utf-8;');
    showFeedback('Downloaded CA Audit JSON pack.');
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await exportFullProfitAnalysisPdf({
        trades: sortedLedger,
        summary,
        taxSummary,
        taxConfig,
        pivot,
        pivotRowLabel: rowDimLabel,
        pivotMetricLabel: metricLabel,
        durationRows,
        scopeLabel,
        fileSlug,
        currency,
      });
      showFeedback('Downloaded multi-page CA & Financial Manager PDF.');
    } catch {
      showFeedback('PDF export failed — please retry or use CA Tax CSV.');
    } finally {
      setExportingPdf(false);
    }
  };

  const shareText = React.useMemo(
    () =>
      buildExecutiveShareText({
        summary,
        taxSummary,
        taxConfig,
        scopeLabel,
        currency,
      }),
    [summary, taxSummary, taxConfig, scopeLabel, currency]
  );

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      showFeedback('Executive & CA summary copied to clipboard.');
    } catch {
      showFeedback('Unable to copy automatically — please try downloading CSV/PDF.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${scopeLabel} — Profit & CA Tax Report`,
          text: shareText,
        });
        showFeedback('Report summary shared.');
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopySummary();
  };

  const renderPivotCell = (cell: PivotCellStats) => {
    if (cell.count === 0) {
      return <span className="text-slate-400 dark:text-slate-600">—</span>;
    }
    if (pivotMetric === 'count') {
      return <span className="font-semibold text-slate-900 dark:text-slate-100">{cell.count}</span>;
    }
    if (pivotMetric === 'winRate') {
      return (
        <span
          className={`font-semibold ${
            cell.winRatePct >= 55
              ? 'text-emerald-600 dark:text-emerald-400'
              : cell.winRatePct >= 40
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {cell.winRatePct.toFixed(1)}%
        </span>
      );
    }
    if (pivotMetric === 'avgHoldHours') {
      return (
        <span className="text-slate-800 dark:text-slate-200">
          {cell.avgHoldHours !== null ? formatHoldDurationDetailed(cell.avgHoldHours * 60) : '—'}
        </span>
      );
    }
    if (pivotMetric === 'fees' || pivotMetric === 'volume') {
      return (
        <span className="text-slate-800 dark:text-slate-200">
          {fmtMoney(cell.value, currency, taxConfig.usdToInr, false)}
        </span>
      );
    }
    return (
      <span
        className={`font-semibold ${
          cell.value > 0.005
            ? 'text-emerald-600 dark:text-emerald-400'
            : cell.value < -0.005
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {fmtMoney(cell.value, currency, taxConfig.usdToInr, true)}
      </span>
    );
  };

  return (
    <section
      id={`full-profit-analysis-${mode}`}
      data-testid={`full-profit-analysis-${mode}`}
      aria-label={`${scopeLabel} Full Profit Analysis Report`}
      className="mt-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] overflow-hidden"
    >
      {/* Top Executive Header */}
      <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <span>{isReal ? 'Live Trading Audit' : 'Virtual Simulator Audit'}</span>
              <span aria-hidden="true">·</span>
              <span>Spot + Futures Combined</span>
              <span aria-hidden="true">·</span>
              <span>{filteredTrades.length} of {enrichedTrades.length} trades</span>
              {lastSyncedLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Synced {lastSyncedLabel}</span>
                </>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Full Profit Analysis Report
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
              Complete trade start/end timing, hold duration (hours &amp; days), interactive Pivot Table, multi-dimensional filters, and Chartered Accountant (CA) taxation exports for {isReal ? 'real Binance' : 'paper simulator'} trading.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Currency toggle */}
            <div className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900">
              {(['USDT', 'INR'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    currency === c
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {c === 'USDT' ? 'USD ($)' : 'INR (₹)'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Filter className="w-3.5 h-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              {filtersOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => void loadAllSources(true)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleDownloadCaCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              CA Tax CSV
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Full Profit Analysis sections"
          className="mt-5 flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800"
        >
          {(
            [
              { id: 'overview', label: 'Overview & Charts', icon: BarChart3 },
              { id: 'ledger', label: `Trade Timing Ledger (${filteredTrades.length})`, icon: Clock },
              { id: 'pivot', label: 'Pivot Table', icon: TableProperties },
              { id: 'tax', label: 'CA & Taxation Desk', icon: Landmark },
              { id: 'export', label: 'Export & Share', icon: Share2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                data-testid={`report-tab-${mode}-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Feedback Toast */}
        {actionFeedback && (
          <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {actionFeedback}
          </p>
        )}

        {/* Collapsible Multi-Filter Panel */}
        {filtersOpen && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Search Pair / Order / Note</span>
                <div className="relative mt-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={filters.search}
                    onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                    placeholder="BTC, SOL, TP, Order ID..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Desk (Spot / Futures)</span>
                <select
                  value={filters.desk}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, desk: e.target.value as FullReportFilterState['desk'] }))
                  }
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Desks (Spot + Futures)</option>
                  <option value="spot">{isReal ? 'Real Spot Only' : 'Paper Spot Only'}</option>
                  <option value="futures">{isReal ? 'Real Futures Only' : 'Paper Futures Only'}</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Side &amp; Direction</span>
                <select
                  value={filters.side}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, side: e.target.value as FullReportFilterState['side'] }))
                  }
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Sides</option>
                  <option value="long">LONG / BUY Only</option>
                  <option value="short">SHORT / SELL Only</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Trade Outcome</span>
                <select
                  value={filters.outcome}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      outcome: e.target.value as FullReportFilterState['outcome'],
                    }))
                  }
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Outcomes</option>
                  <option value="WIN">Winning Trades Only</option>
                  <option value="LOSS">Losing Trades Only</option>
                  <option value="BREAKEVEN">Break-Even Only</option>
                  <option value="OPEN">Open / Running Only</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Hold Duration</span>
                <select
                  value={filters.holdBucket}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      holdBucket: e.target.value as 'all' | HoldDurationBucketId,
                    }))
                  }
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">Any Hold Duration</option>
                  {HOLD_DURATION_BUCKETS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Financial Year (India FY)</span>
                <select
                  value={filters.financialYear}
                  onChange={(e) => setFilters((f) => ({ ...f, financialYear: e.target.value }))}
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Financial Years</option>
                  {availableFinancialYears.map((fy) => (
                    <option key={fy} value={fy}>
                      {fy}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">From Date</span>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">To Date</span>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Source / Archive</span>
                <select
                  value={filters.source}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      source: e.target.value as FullReportFilterState['source'],
                    }))
                  }
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Sources</option>
                  <option value="binance_exchange">Binance Exchange Fills</option>
                  <option value="bot_ledger">Bot Ledger</option>
                  <option value="paper_sim">Paper Simulator</option>
                  <option value="rally">Rally Hunter Picks</option>
                  <option value="reset_archive">Reset Archive History</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Min Net P&amp;L (USDT)</span>
                <input
                  type="number"
                  step="any"
                  value={filters.minNetPnl}
                  onChange={(e) => setFilters((f) => ({ ...f, minNetPnl: e.target.value }))}
                  placeholder="-100"
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Max Net P&amp;L (USDT)</span>
                <input
                  type="number"
                  step="any"
                  value={filters.maxNetPnl}
                  onChange={(e) => setFilters((f) => ({ ...f, maxNetPnl: e.target.value }))}
                  placeholder="500"
                  className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </label>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setFilters(createDefaultFullReportFilters())}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Filters
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty State Guard */}
      {enrichedTrades.length === 0 ? (
        <div className="p-8 sm:p-12 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            No {isReal ? 'Real' : 'Paper'} trades recorded yet
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            As soon as trades open or close in either Spot or Futures, this report automatically tracks exact start/end times, duration held, Pivot breakdowns, and CA taxation exports.
          </p>
          <button
            type="button"
            onClick={() => void loadAllSources(true)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Check Trade History
          </button>
        </div>
      ) : (
        <div className="p-4 sm:p-6 space-y-6">
          {/* KPI Summary Strip (Always visible across tabs) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Net Realized P&amp;L</p>
              <p
                className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums ${
                  summary.netRealizedPnlUsdt > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : summary.netRealizedPnlUsdt < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {fmtMoney(summary.netRealizedPnlUsdt, currency, taxConfig.usdToInr, true)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Open: {fmtMoney(summary.unrealizedOpenPnlUsdt, currency, taxConfig.usdToInr, true)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Win Rate &amp; Profit Factor</p>
              <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {summary.winRatePct.toFixed(1)}%
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {summary.wins}W / {summary.losses}L · PF {summary.profitFactor.toFixed(2)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Avg Hold Time</p>
              <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatHoldDurationDetailed(summary.avgHoldMinutesAll)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Win: {formatHoldDurationDetailed(summary.avgHoldMinutesWinners)} · Loss: {formatHoldDurationDetailed(summary.avgHoldMinutesLosers)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Est. Post-Tax Net ({TAX_REGIME_PRESETS[taxConfig.regime].shortLabel})</p>
              <p
                className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums ${
                  taxSummary.estimatedPostTaxNetUsdt >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {fmtMoney(taxSummary.estimatedPostTaxNetUsdt, currency, taxConfig.usdToInr, true)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Tax: {fmtMoney(taxSummary.totalEstimatedTaxUsdt, currency, taxConfig.usdToInr)} · Fees: {fmtMoney(summary.totalFeesUsdt, currency, taxConfig.usdToInr)}
              </p>
            </div>
          </div>

          {/* TAB 1: OVERVIEW & CHARTS */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Cumulative Equity Curve &amp; Drawdown
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    Realized net profit progression across {summary.closedTrades} closed trades
                  </p>
                  <div className="h-64 w-full">
                    {equityCurve.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={equityCurve} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94A3B8' }} minTickGap={28} />
                          <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} width={52} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              border: '1px solid #334155',
                              borderRadius: '8px',
                              fontSize: '11px',
                              color: '#F8FAFC',
                            }}
                          />
                          <ReferenceLine y={0} stroke="#64748B" strokeDasharray="3 3" />
                          <Area
                            type="monotone"
                            dataKey="cumulativePnlUsdt"
                            name="Cumulative Net ($)"
                            stroke="#10B981"
                            fill="#10B981"
                            fillOpacity={0.14}
                            strokeWidth={2}
                          />
                          <Bar dataKey="drawdownUsdt" name="Drawdown ($)" fill="#F43F5E" fillOpacity={0.45} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
                        Close at least 1 trade matching current filters to draw equity curve.
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Net P&amp;L by Holding Duration
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                    Compare quick scalps vs hours-long swings vs multi-day holds
                  </p>
                  <div className="h-64 w-full">
                    {durationRows.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={durationRows} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} width={52} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              border: '1px solid #334155',
                              borderRadius: '8px',
                              fontSize: '11px',
                              color: '#F8FAFC',
                            }}
                          />
                          <ReferenceLine y={0} stroke="#64748B" />
                          <Bar dataKey="netPnlUsdt" name="Net P&L ($)" radius={[4, 4, 0, 0]}>
                            {durationRows.map((entry) => (
                              <Cell
                                key={entry.bucketId}
                                fill={entry.netPnlUsdt >= 0 ? '#10B981' : '#F43F5E'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
                        No holding-duration data available for current filter.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Financial Manager Risk & Efficiency Ratios */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Expectancy / Trade</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {fmtMoney(summary.expectancyUsdt, currency, taxConfig.usdToInr, true)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Payoff Ratio (W/L)</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {summary.payoffRatio.toFixed(2)}x
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Max Drawdown</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                    {fmtMoney(summary.maxDrawdownUsdt, currency, taxConfig.usdToInr)} ({summary.maxDrawdownPct.toFixed(1)}%)
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Fee Drag on Gains</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    {summary.feeDragPct.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Win / Loss Streaks</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {summary.longestWinStreak}W · {summary.longestLossStreak}L
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Active Days / Avg</p>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {summary.activeTradingDays}d · {summary.avgTradesPerActiveDay.toFixed(1)}/d
                  </p>
                </div>
              </div>

              {/* Best / Worst Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70">
                  <p className="text-slate-500 dark:text-slate-400">Best Single Trade</p>
                  {summary.bestTrade ? (
                    <>
                      <p className="mt-1 font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {summary.bestTrade.pair} · {fmtMoney(summary.bestTrade.netPnlUsdt, currency, taxConfig.usdToInr, true)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Held {summary.bestTrade.holdFormatted} · {summary.bestTrade.deskLabel}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-slate-400">—</p>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70">
                  <p className="text-slate-500 dark:text-slate-400">Worst Single Trade</p>
                  {summary.worstTrade ? (
                    <>
                      <p className="mt-1 font-bold font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                        {summary.worstTrade.pair} · {fmtMoney(summary.worstTrade.netPnlUsdt, currency, taxConfig.usdToInr, true)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Held {summary.worstTrade.holdFormatted} · {summary.worstTrade.exitReason}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-slate-400">—</p>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70">
                  <p className="text-slate-500 dark:text-slate-400">Best Trading Day</p>
                  {summary.bestDay ? (
                    <>
                      <p className="mt-1 font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {summary.bestDay.dateKey} · {fmtMoney(summary.bestDay.netPnlUsdt, currency, taxConfig.usdToInr, true)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {summary.bestDay.trades} closed trades
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-slate-400">—</p>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70">
                  <p className="text-slate-500 dark:text-slate-400">Hold Time Range</p>
                  <p className="mt-1 font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatHoldDurationDetailed(summary.shortestHoldMinutes)} → {formatHoldDurationDetailed(summary.longestHoldMinutes)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Median: {formatHoldDurationDetailed(summary.medianHoldMinutes)} · Daily avg: {fmtMoney(summary.dailyAvgNetPnlUsdt, currency, taxConfig.usdToInr, true)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FULL TRADE TIMING LEDGER */}
          {activeTab === 'ledger' && (
            <div className="space-y-3">
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[1060px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      <SortableTh label="Start Time (UTC)" sortKey="start" sort={ledgerSort} onSort={onSortLedger} className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="End Time (UTC)" sortKey="end" sort={ledgerSort} onSort={onSortLedger} className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Duration" sortKey="hold" sort={ledgerSort} onSort={onSortLedger} className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Desk" sortKey="desk" sort={ledgerSort} onSort={onSortLedger} className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Pair / Side" sortKey="pair" sort={ledgerSort} onSort={onSortLedger} className="py-2.5 px-2.5 whitespace-nowrap" />
                      <th className="py-2.5 px-2.5 text-right font-semibold whitespace-nowrap">Entry / Exit</th>
                      <SortableTh label="Size" sortKey="size" sort={ledgerSort} onSort={onSortLedger} align="right" className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Gross" sortKey="gross" sort={ledgerSort} onSort={onSortLedger} align="right" className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Fees+Fund" sortKey="fees" sort={ledgerSort} onSort={onSortLedger} align="right" className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Net P&L" sortKey="net" sort={ledgerSort} onSort={onSortLedger} align="right" className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="ROI %" sortKey="roi" sort={ledgerSort} onSort={onSortLedger} align="right" className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Tax Est." sortKey="tax" sort={ledgerSort} onSort={onSortLedger} align="right" className="py-2.5 px-2.5 whitespace-nowrap" />
                      <SortableTh label="Exit Reason" sortKey="reason" sort={ledgerSort} onSort={onSortLedger} className="py-2.5 px-2.5 whitespace-nowrap" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {ledgerPreview.visibleItems.map((t: EnrichedProfitTrade) => (
                      <tr
                        key={t.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-2.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>{formatShortUtc(t.startIso)}</div>
                          <div className="text-[10px] text-slate-400">{formatIsoToCompactIst(t.startIso).slice(11, 19)} IST</div>
                        </td>
                        <td className="py-2.5 px-2.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {t.endIso ? (
                            <>
                              <div>{formatShortUtc(t.endIso)}</div>
                              <div className="text-[10px] text-slate-400">{formatIsoToCompactIst(t.endIso).slice(11, 19)} IST</div>
                            </>
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">Running</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[11px] tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{t.holdFormatted}</div>
                          <div className="text-[10px] text-slate-400">
                            {t.holdHours !== null ? `${t.holdHours.toFixed(2)}h` : '—'}
                            {t.holdDays !== null && t.holdDays >= 0.5 ? ` (${t.holdDays.toFixed(1)}d)` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {t.deskLabel}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{t.pair}</div>
                          <div className="text-[10px] text-slate-500">
                            {t.side}{t.leverage > 1 ? ` · ${t.leverage}x` : ''} · {t.indiaFyKey}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-[11px] tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                          <div>{fmtPrice(t.entryPrice)}</div>
                          <div className="text-[10px] text-slate-400">{fmtPrice(t.exitPrice)}</div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {fmtMoney(t.orderUsdt, currency, taxConfig.usdToInr)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                            t.grossPnlUsdt > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : t.grossPnlUsdt < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {fmtMoney(t.grossPnlUsdt, currency, taxConfig.usdToInr, true)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-400">
                          {fmtMoney(t.totalFeeAndFundingDragUsdt, currency, taxConfig.usdToInr)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                            t.netPnlUsdt > 0.005
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : t.netPnlUsdt < -0.005
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {fmtMoney(t.netPnlUsdt, currency, taxConfig.usdToInr, true)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                            t.roiPct > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : t.roiPct < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {t.roiPct >= 0 ? '+' : ''}{t.roiPct.toFixed(2)}%
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-amber-700 dark:text-amber-300">
                          {fmtMoney(t.estimatedTaxUsdt, currency, taxConfig.usdToInr)}
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap max-w-[160px] truncate" title={t.note}>
                          {t.exitReason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold text-[11px]">
                      <td className="py-2.5 px-2" colSpan={2}>
                        TOTAL ({summary.closedTrades} closed / {summary.openTrades} open)
                      </td>
                      <td className="py-2.5 px-2 font-mono tabular-nums">
                        Avg {formatHoldDurationDetailed(summary.avgHoldMinutesAll)}
                      </td>
                      <td className="py-2.5 px-2" colSpan={3} />
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {fmtMoney(summary.totalVolumeUsdt, currency, taxConfig.usdToInr)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {fmtMoney(summary.totalGrossPnlUsdt, currency, taxConfig.usdToInr, true)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {fmtMoney(summary.totalFeesUsdt, currency, taxConfig.usdToInr)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                          summary.netRealizedPnlUsdt >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmtMoney(summary.netRealizedPnlUsdt, currency, taxConfig.usdToInr, true)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        WR {summary.winRatePct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                        {fmtMoney(taxSummary.totalEstimatedTaxUsdt, currency, taxConfig.usdToInr)}
                      </td>
                      <td className="py-2.5 px-2" />
                    </tr>
                  </tfoot>
                </table>
              </div>

              <ShowMoreAssetsButton
                expanded={showAllLedger}
                visibleCount={ledgerPreview.visibleCount}
                totalCount={ledgerPreview.totalCount}
                defaultLimit={ledgerPreview.limit}
                onToggle={() => setShowAllLedger((v) => !v)}
                nounPlural="trades"
              />
            </div>
          )}

          {/* TAB 3: INTERACTIVE PIVOT TABLE */}
          {activeTab === 'pivot' && (
            <div className="space-y-4">
              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">Presets:</span>
                {[
                  { label: 'Coin × Desk', r: 'pair' as const, c: 'desk' as const, m: 'netPnl' as const },
                  { label: 'Duration × Outcome', r: 'holdBucket' as const, c: 'outcome' as const, m: 'netPnl' as const },
                  { label: 'Month × Desk', r: 'monthKey' as const, c: 'desk' as const, m: 'netPnl' as const },
                  { label: 'Session × Side', r: 'sessionLabel' as const, c: 'side' as const, m: 'winRate' as const },
                  { label: 'Exit Reason', r: 'exitReason' as const, c: 'none' as const, m: 'netPnl' as const },
                  { label: 'Avg Hold by Coin', r: 'pair' as const, c: 'side' as const, m: 'avgHoldHours' as const },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPivotPreset(p.r, p.c, p.m)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      pivotRowDim === p.r && pivotColDim === p.c && pivotMetric === p.m
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Pivot Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Rows (Group By)</span>
                  <select
                    data-testid={`pivot-row-${mode}`}
                    value={pivotRowDim}
                    onChange={(e) => setPivotRowDim(e.target.value as PivotDimensionId)}
                    className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {PIVOT_ROW_DIMENSIONS.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Columns (Cross-Tab)</span>
                  <select
                    data-testid={`pivot-col-${mode}`}
                    value={pivotColDim}
                    onChange={(e) => setPivotColDim(e.target.value as PivotColumnDimensionId)}
                    className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {PIVOT_COL_DIMENSIONS.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Value Metric</span>
                  <select
                    data-testid={`pivot-metric-${mode}`}
                    value={pivotMetric}
                    onChange={(e) => setPivotMetric(e.target.value as PivotMetricId)}
                    className="mt-1 w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {PIVOT_METRICS.map((m) => (
                      <option key={m.id} value={m.id}>{m.label}</option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleDownloadPivotCsv}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export Pivot CSV
                </button>
              </div>

              {/* Pivot Table Matrix */}
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3 font-semibold">{rowDimLabel}</th>
                      {pivot.columns.map((c) => (
                        <th key={c} className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                          {c}
                        </th>
                      ))}
                      {pivot.colDim !== 'none' && (
                        <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Row Total</th>
                      )}
                      <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Trades</th>
                      <th className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">Win %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {pivotPreview.visibleItems.map((row) => (
                      <tr key={row.rowKey} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {row.rowKey}
                        </td>
                        {pivot.columns.map((c) => (
                          <td key={c} className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {renderPivotCell(row.cells[c])}
                          </td>
                        ))}
                        {pivot.colDim !== 'none' && (
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap bg-slate-50/70 dark:bg-slate-900/50">
                            {renderPivotCell(row.total)}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {row.total.count}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {row.total.winRatePct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold">
                      <td className="py-2.5 px-3">GRAND TOTAL</td>
                      {pivot.columns.map((c) => (
                        <td key={c} className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {renderPivotCell(pivot.colTotals[c])}
                        </td>
                      ))}
                      {pivot.colDim !== 'none' && (
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {renderPivotCell(pivot.grandTotal)}
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {pivot.grandTotal.count}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {pivot.grandTotal.winRatePct.toFixed(1)}%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <ShowMoreAssetsButton
                expanded={showAllPivot}
                visibleCount={pivotPreview.visibleCount}
                totalCount={pivotPreview.totalCount}
                defaultLimit={pivotPreview.limit}
                onToggle={() => setShowAllPivot((v) => !v)}
                nounPlural="rows"
              />
            </div>
          )}

          {/* TAB 4: CA & TAXATION DESK */}
          {activeTab === 'tax' && (
            <div className="space-y-6">
              {/* Regime Selector */}
              <div className="flex flex-wrap gap-2">
                {(['india_vda', 'india_business', 'us_stcg', 'custom'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    data-testid={`tax-regime-${mode}-${r}`}
                    onClick={() => applyTaxRegime(r)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      taxConfig.regime === r
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {TAX_REGIME_PRESETS[r].shortLabel}
                  </button>
                ))}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                {TAX_REGIME_PRESETS[taxConfig.regime].description}
              </p>

              {/* Editable Tax Parameters */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <label className="block">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Tax Rate %</span>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    step={0.5}
                    value={taxConfig.taxRatePct}
                    onChange={(e) =>
                      setTaxConfig((c) => ({ ...c, regime: 'custom', taxRatePct: Number(e.target.value) || 0 }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Cess / Surcharge %</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={taxConfig.cessPct}
                    onChange={(e) =>
                      setTaxConfig((c) => ({ ...c, regime: 'custom', cessPct: Number(e.target.value) || 0 }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Spot TDS %</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={taxConfig.tdsPct}
                    onChange={(e) =>
                      setTaxConfig((c) => ({ ...c, regime: 'custom', tdsPct: Number(e.target.value) || 0 }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">USD → INR Rate</span>
                  <input
                    type="number"
                    min={1}
                    max={250}
                    step={0.1}
                    value={taxConfig.usdToInr}
                    onChange={(e) =>
                      setTaxConfig((c) => ({ ...c, usdToInr: Math.max(1, Number(e.target.value) || 84.5) }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </label>

                <label className="flex items-center gap-2 pt-5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taxConfig.allowLossOffset}
                    onChange={(e) =>
                      setTaxConfig((c) => ({ ...c, regime: 'custom', allowLossOffset: e.target.checked }))
                    }
                  />
                  Offset Losses
                </label>

                <label className="flex items-center gap-2 pt-5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taxConfig.allowFeeDeduction}
                    onChange={(e) =>
                      setTaxConfig((c) => ({ ...c, regime: 'custom', allowFeeDeduction: e.target.checked }))
                    }
                  />
                  Deduct Fees
                </label>
              </div>

              {/* Tax KPI Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 py-4 border-y border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Realized Gains</p>
                  <p className="mt-0.5 font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {fmtMoney(taxSummary.realizedGainsUsdt, currency, taxConfig.usdToInr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Realized Losses</p>
                  <p className="mt-0.5 font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    {fmtMoney(taxSummary.realizedLossesUsdt, currency, taxConfig.usdToInr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Taxable Base</p>
                  <p className="mt-0.5 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {fmtMoney(taxSummary.taxableBaseUsdt, currency, taxConfig.usdToInr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Income Tax + Cess</p>
                  <p className="mt-0.5 font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {fmtMoney(taxSummary.totalEstimatedTaxUsdt, currency, taxConfig.usdToInr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Est. 1% TDS (Spot)</p>
                  <p className="mt-0.5 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {fmtMoney(taxSummary.estimatedTdsUsdt, currency, taxConfig.usdToInr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 dark:text-slate-400">Post-Tax Net</p>
                  <p className="mt-0.5 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {fmtMoney(taxSummary.estimatedPostTaxNetUsdt, currency, taxConfig.usdToInr, true)}
                  </p>
                </div>
              </div>

              {taxSummary.lossOffsetDisallowedUsdt > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 rounded-lg border border-amber-200 dark:border-amber-900">
                  <strong>Sec 115BBH Notice:</strong> Realized losses of{' '}
                  {fmtMoney(taxSummary.lossOffsetDisallowedUsdt, currency, taxConfig.usdToInr)} are shown for audit reconciliation but are NOT deducted from taxable gains when Loss Offset is disabled. Consult your CA to classify Futures/Derivatives separately.
                </p>
              )}

              {/* Monthly Tax Schedule Table */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                  Monthly CA Filing &amp; Turnover Schedule
                </h3>
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full min-w-[780px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                        <th className="py-2 px-2">Month</th>
                        <th className="py-2 px-2">FY</th>
                        <th className="py-2 px-2 text-right">Trades</th>
                        <th className="py-2 px-2 text-right">Turnover</th>
                        <th className="py-2 px-2 text-right">Gains</th>
                        <th className="py-2 px-2 text-right">Losses</th>
                        <th className="py-2 px-2 text-right">Fees</th>
                        <th className="py-2 px-2 text-right">Net P&amp;L</th>
                        <th className="py-2 px-2 text-right">Taxable Base</th>
                        <th className="py-2 px-2 text-right">Est. Tax</th>
                        <th className="py-2 px-2 text-right">Est. TDS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {taxSummary.monthlySchedule.map((m) => (
                        <tr key={m.monthKey} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-2 font-mono font-semibold">{m.monthKey}</td>
                          <td className="py-2 px-2 text-slate-500">{m.indiaFyKey}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">{m.trades}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            {fmtMoney(m.turnoverUsdt, currency, taxConfig.usdToInr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            {fmtMoney(m.grossGainsUsdt, currency, taxConfig.usdToInr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                            {fmtMoney(m.grossLossesUsdt, currency, taxConfig.usdToInr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500">
                            {fmtMoney(m.feesUsdt, currency, taxConfig.usdToInr)}
                          </td>
                          <td
                            className={`py-2 px-2 text-right font-mono font-semibold tabular-nums ${
                              m.netPnlUsdt >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {fmtMoney(m.netPnlUsdt, currency, taxConfig.usdToInr, true)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            {fmtMoney(m.taxableBaseUsdt, currency, taxConfig.usdToInr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                            {fmtMoney(m.estimatedTaxUsdt, currency, taxConfig.usdToInr)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            {fmtMoney(m.estimatedTdsUsdt, currency, taxConfig.usdToInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {TAX_REGIME_PRESETS[taxConfig.regime].disclaimer}
              </p>
            </div>
          )}

          {/* TAB 5: EXPORT & SHARE HUB */}
          {activeTab === 'export' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={handleDownloadCaCsv}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 text-left transition-colors"
                >
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">CA Tax Ledger CSV</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Excel/Tally-ready with UTC &amp; IST start/end times, hold hrs/days, INR conversion, tax &amp; TDS columns.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={exportingPdf}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 text-left transition-colors disabled:opacity-60"
                >
                  <FileText className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {exportingPdf ? 'Generating PDF...' : 'CA & Manager PDF'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Multi-page landscape report with Executive KPIs, Monthly Tax Schedule, Pivot snapshot &amp; full timing ledger.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPivotCsv}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 text-left transition-colors"
                >
                  <TableProperties className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Pivot Matrix CSV</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Exports your exact current Pivot Table ({rowDimLabel} × {metricLabel}) with row &amp; grand totals.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 text-left transition-colors"
                >
                  <FileJson className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">CA Audit JSON Pack</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Complete structured JSON containing tax settings, KPI ratios, monthly schedule &amp; all trades.
                  </p>
                </button>
              </div>

              {/* Share Options */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Share Directly with CA / Financial Manager
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Report Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySummary()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Text Summary
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                  <a
                    href={`mailto:?subject=${encodeURIComponent(`${scopeLabel} — Profit & CA Tax Report (${dateStamp})`)}&body=${encodeURIComponent(shareText)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Email to CA
                  </a>
                </div>

                <pre className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap overflow-x-auto">
                  {shareText}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
