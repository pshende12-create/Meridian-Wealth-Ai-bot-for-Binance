import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Activity,
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  Filter,
  Languages,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import type { CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';
import {
  ASSET_CLASS_LABELS,
  convertCurrency,
  formatMoney,
} from '../utils/finance';
import { triggerBrowserDownload } from '../utils/exportData';
import { evaluateAssetScreenerRow } from '../utils/screener';
import { BRAND_VISUAL_ASSETS } from '../utils/brandAssets';
import {
  buildFollowTillDateReport,
  buildMotherTongueScenarioGuide,
  buildPerformanceAuditCsv,
  buildPerformanceAuditReport,
  buildTradeValidationCsv,
  buildTradeValidationReport,
  DURATION_META,
  DURATION_ORDER,
  evaluateLivePaperTrade,
  formatUtcDateTime,
  MOTHER_TONGUE_OPTIONS,
  PRESET_VALIDATION_STAKES_USD,
  resolveDefaultMotherTongue,
  SIGNAL_REPORT_CATEGORIES,
  SIGNAL_REPORT_CATEGORY_META,
  STRONG_BUY_AUDIT_HORIZONS,
  type MotherTongueLanguage,
  type SignalReportCategory,
  type StrongBuyAuditHorizon,
  type SuccessRatePeriodKey,
  type UserPaperTrade,
  type ValidatedSignalTrade,
  type ValidationDurationBucket,
  type ValidationSignalType,
} from '../utils/tradeValidation';
import {
  closeVirtualPaperOrder,
  createVirtualPaperOrder,
  DEFAULT_PAPER_STARTING_BALANCE_USD,
  summarizePaperPortfolio,
  type PaperTradeSide,
} from '../utils/paperTrading';
import { PaperTradingDesk } from './PaperTradingDesk';
import { AutomatedSignalCheckTable } from './AutomatedSignalCheckTable';
import { RealBinanceValidationSection } from './RealBinanceValidationSection';
import type { BinanceRealValidationReport } from '../utils/binanceRealValidation';
import {
  buildDailyLiveSignalBatch,
  createLiveSignalFromAsset,
  lockLiveSignalOutcome,
  summarizeLiveSignalLedger,
  type LiveSignalRecord,
} from '../utils/liveSignalLedger';
import {
  loadLiveSignals,
  syncCreateLiveSignal,
  syncDeleteLiveSignal,
  syncLockLiveSignal,
} from '../services/firestoreSync';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import type { BotPnlTradeRecord } from '../utils/botPnlAnalytics';
import {
  archiveClosedProfitRecordsLocally,
  fetchProfitArchiveFromServer,
  loadArchivedProfitRecords,
  PNL_ARCHIVE_UPDATED_EVENT,
  pushProfitArchiveToServer,
} from '../utils/profitHistoryArchive';

const PAPER_TRADES_STORAGE_KEY = 'smart_ai_live_paper_trades_v1';
const PAPER_CASH_STORAGE_KEY = 'smart_ai_paper_cash_usd_v1';
const PAPER_MODE_STORAGE_KEY = 'smart_ai_paper_mode_v1';
const LIVE_SIGNALS_STORAGE_KEY = 'smart_ai_live_signal_ledger_v1';

interface TradeValidationViewProps {
  marketAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  firebaseUserUid?: string | null;
  onSelectAsset?: (asset: GlobalMarketAsset) => void;
  compact?: boolean;
  assetFilterSymbol?: string;
  onOpenFullValidation?: () => void;
}

type OutcomeFilter = 'ALL' | 'WINS' | 'SL_PROTECTED' | 'AVOIDED';

function loadSavedPaperTrades(): UserPaperTrade[] {
  try {
    const raw = window.localStorage.getItem(PAPER_TRADES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePaperTrades(trades: UserPaperTrade[]): void {
  try {
    window.localStorage.setItem(PAPER_TRADES_STORAGE_KEY, JSON.stringify(trades));
  } catch {
    // Ignore storage quota errors in private contexts
  }
}

function loadSavedPaperCash(): number {
  try {
    const raw = window.localStorage.getItem(PAPER_CASH_STORAGE_KEY);
    if (!raw) return DEFAULT_PAPER_STARTING_BALANCE_USD;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_PAPER_STARTING_BALANCE_USD;
  } catch {
    return DEFAULT_PAPER_STARTING_BALANCE_USD;
  }
}

function savePaperCash(cashUsd: number): void {
  try {
    window.localStorage.setItem(PAPER_CASH_STORAGE_KEY, String(cashUsd));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedPaperMode(): boolean {
  try {
    return window.localStorage.getItem(PAPER_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function savePaperMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(PAPER_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedLiveSignals(): LiveSignalRecord[] {
  try {
    const raw = window.localStorage.getItem(LIVE_SIGNALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLiveSignalsLocal(records: LiveSignalRecord[]): void {
  try {
    window.localStorage.setItem(LIVE_SIGNALS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

function formatNativePrice(price: number, currency: CurrencyCode): string {
  if (Math.abs(price) < 1) {
    return `${currency} ${price.toFixed(4)}`;
  }
  return formatMoney(price, currency);
}

function getSignalBadgeClasses(signalType: ValidationSignalType): string {
  switch (signalType) {
    case 'STRONG BUY':
      return 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/30';
    case 'BUY':
      return 'text-teal-700 dark:text-teal-300 bg-teal-500/12 border-teal-500/30';
    case 'DEEP DIP DCA':
      return 'text-sky-700 dark:text-sky-300 bg-sky-500/12 border-sky-500/30';
    case 'AVOID / SELL':
      return 'text-amber-800 dark:text-amber-300 bg-amber-500/14 border-amber-500/35';
  }
}

function getOutcomeBadgeClasses(trade: ValidatedSignalTrade): string {
  if (trade.outcome === 'Target 2 Hit') {
    return 'text-emerald-700 dark:text-emerald-300 font-bold';
  }
  if (trade.outcome === 'Target 1 Hit' || trade.outcome === 'Trailing Win') {
    return 'text-teal-700 dark:text-teal-300 font-semibold';
  }
  if (trade.outcome === 'Drawdown Avoided') {
    return 'text-amber-800 dark:text-[#FDE68A] font-semibold';
  }
  return 'text-rose-700 dark:text-rose-300 font-semibold';
}

export const TradeValidationView: React.FC<TradeValidationViewProps> = ({
  marketAssets,
  baseCurrency,
  preferredCountry,
  firebaseUserUid = null,
  onSelectAsset,
  compact = false,
  assetFilterSymbol,
  onOpenFullValidation,
}) => {
  const [stakeUsd, setStakeUsd] = useState<number>(100);
  const [customStakeInput, setCustomStakeInput] = useState<string>('100');
  const [durationFilter, setDurationFilter] = useState<ValidationDurationBucket | 'all'>('all');
  const [signalFilter, setSignalFilter] = useState<ValidationSignalType | 'ALL'>('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('ALL');
  const [selectedSymbol, setSelectedSymbol] = useState<string>(assetFilterSymbol ?? 'ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedTradeId, setExpandedTradeId] = useState<string | null>(null);
  const [selectedReportCategory, setSelectedReportCategory] =
    useState<SignalReportCategory>('all_modes');
  const [selectedSuccessPeriod, setSelectedSuccessPeriod] =
    useState<SuccessRatePeriodKey>('month');
  const [auditHorizonFocus, setAuditHorizonFocus] = useState<
    StrongBuyAuditHorizon | 'all'
  >('all');
  const [motherTongue, setMotherTongue] = useState<MotherTongueLanguage>(() =>
    resolveDefaultMotherTongue(preferredCountry)
  );
  const { sort: ftdSort, onSort: onSortFtd } = useTableSort<
    'asset' | 'signal' | 'shortTerm' | 'longTerm'
  >();
  const { sort: auditSort, onSort: onSortAudit } = useTableSort<
    'asset' | 'entry' | 'h1' | 'h24' | 'd7'
  >();
  const { sort: ledgerSort, onSort: onSortLedger } = useTableSort<
    'asset' | 'timestamp' | 'duration' | 'entry' | 'outcome' | 'pnl'
  >();

  // Real Binance Account Proof (Default in full Validate tab) vs Paper / Backtest Simulator
  const [validationSourceMode, setValidationSourceMode] = useState<'real_binance' | 'paper_backtest'>(
    compact ? 'paper_backtest' : 'real_binance'
  );
  const [realValidationReport, setRealValidationReport] = useState<BinanceRealValidationReport | null>(
    null
  );
  const [realValidationLoading, setRealValidationLoading] = useState<boolean>(!compact);
  const [realValidationError, setRealValidationError] = useState<string | null>(null);

  const fetchRealValidation = useCallback(async (forceRefresh = false) => {
    setRealValidationLoading(true);
    setRealValidationError(null);
    try {
      const url = forceRefresh
        ? '/api/binance/real-validation?refresh=1'
        : '/api/binance/real-validation';
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as BinanceRealValidationReport;
      setRealValidationReport(json);
    } catch (err) {
      setRealValidationError(
        err instanceof Error
          ? `Could not load real Binance trade proof (${err.message}).`
          : 'Could not load real Binance trade proof right now.'
      );
    } finally {
      setRealValidationLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!compact && validationSourceMode === 'real_binance') {
      void fetchRealValidation(false);
    }
  }, [compact, validationSourceMode, fetchRealValidation]);

  // Live Paper Trade Simulator & Virtual Wallet state
  const [paperTradingMode, setPaperTradingMode] = useState<boolean>(() =>
    typeof window !== 'undefined' ? loadSavedPaperMode() : false
  );
  const [paperCashUsd, setPaperCashUsd] = useState<number>(() =>
    typeof window !== 'undefined' ? loadSavedPaperCash() : DEFAULT_PAPER_STARTING_BALANCE_USD
  );
  const [paperTrades, setPaperTrades] = useState<UserPaperTrade[]>(() =>
    typeof window !== 'undefined' ? loadSavedPaperTrades() : []
  );
  const [paperSymbol, setPaperSymbol] = useState<string>(
    () => marketAssets[0]?.symbol ?? 'BTC'
  );
  const [paperDuration, setPaperDuration] = useState<ValidationDurationBucket>('swing');
  const [paperNotice, setPaperNotice] = useState<string>('');
  const [archivedManualPaperRecords, setArchivedManualPaperRecords] = useState<
    BotPnlTradeRecord[]
  >(() => (typeof window !== 'undefined' ? loadArchivedProfitRecords('manual_paper') : []));

  useEffect(() => {
    let cancelled = false;
    void fetchProfitArchiveFromServer('manual_paper').then((records) => {
      if (!cancelled && records.length > 0) {
        setArchivedManualPaperRecords(records);
      }
    });
    const onArchiveUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ botType?: string }>).detail;
      if (detail?.botType === 'manual_paper') {
        setArchivedManualPaperRecords(loadArchivedProfitRecords('manual_paper'));
      }
    };
    window.addEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(PNL_ARCHIVE_UPDATED_EVENT, onArchiveUpdated);
    };
  }, []);

  // Post-Launch Real-Time Live AI Signal Ledger state (Firestore + localStorage fallback)
  const [liveSignals, setLiveSignals] = useState<LiveSignalRecord[]>(() =>
    typeof window !== 'undefined' ? loadSavedLiveSignals() : []
  );
  const [liveSignalNotice, setLiveSignalNotice] = useState<string>('');

  useEffect(() => {
    if (!firebaseUserUid) return;
    let cancelled = false;
    loadLiveSignals(firebaseUserUid)
      .then((cloudRecords) => {
        if (cancelled) return;
        if (cloudRecords.length > 0) {
          setLiveSignals(cloudRecords);
          saveLiveSignalsLocal(cloudRecords);
        }
      })
      .catch(() => {
        // Keep local cache seamlessly if offline or rules pending
      });
    return () => {
      cancelled = true;
    };
  }, [firebaseUserUid]);

  useEffect(() => {
    setMotherTongue(resolveDefaultMotherTongue(preferredCountry));
  }, [preferredCountry]);

  useEffect(() => {
    if (assetFilterSymbol) {
      setSelectedSymbol(assetFilterSymbol);
    }
  }, [assetFilterSymbol]);

  useEffect(() => {
    if (!marketAssets.some((a) => a.symbol === paperSymbol) && marketAssets[0]) {
      setPaperSymbol(marketAssets[0].symbol);
    }
  }, [marketAssets, paperSymbol]);

  const effectiveAssetSymbol = assetFilterSymbol
    ? assetFilterSymbol
    : selectedSymbol === 'ALL'
      ? undefined
      : selectedSymbol;

  const report = useMemo(
    () =>
      buildTradeValidationReport(marketAssets, stakeUsd, baseCurrency, {
        assetSymbol: effectiveAssetSymbol,
        durationFilter,
        signalFilter,
      }),
    [marketAssets, stakeUsd, baseCurrency, effectiveAssetSymbol, durationFilter, signalFilter]
  );

  const performanceAudit = useMemo(
    () =>
      buildPerformanceAuditReport(marketAssets, stakeUsd, baseCurrency, {
        assetSymbol: effectiveAssetSymbol,
      }),
    [marketAssets, stakeUsd, baseCurrency, effectiveAssetSymbol]
  );

  const followTillDate = useMemo(
    () =>
      buildFollowTillDateReport(marketAssets, stakeUsd, baseCurrency, {
        assetSymbol: effectiveAssetSymbol,
      }),
    [marketAssets, stakeUsd, baseCurrency, effectiveAssetSymbol]
  );

  const motherTongueGuide = useMemo(
    () => buildMotherTongueScenarioGuide(motherTongue, followTillDate),
    [motherTongue, followTillDate]
  );

  const activeCategorySummaries = useMemo(
    () => performanceAudit.successRateByCategory[selectedReportCategory],
    [performanceAudit.successRateByCategory, selectedReportCategory]
  );

  const activeSuccessPeriod = useMemo(
    () =>
      activeCategorySummaries.find((p) => p.period === selectedSuccessPeriod) ??
      activeCategorySummaries[activeCategorySummaries.length - 1],
    [activeCategorySummaries, selectedSuccessPeriod]
  );

  const filteredTrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return report.trades.filter((t) => {
      if (outcomeFilter === 'WINS' && (!t.isWin || t.isAvoidSignal)) return false;
      if (outcomeFilter === 'SL_PROTECTED' && t.outcome !== 'Stop-Loss Protected') return false;
      if (outcomeFilter === 'AVOIDED' && !t.isAvoidSignal) return false;
      if (q) {
        const hay = `${t.symbol} ${t.name} ${t.signalType} ${t.durationLabel} ${t.outcome} ${t.signalDateTimeLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report.trades, outcomeFilter, searchQuery]);

  const paperPortfolioSummary = useMemo(
    () =>
      summarizePaperPortfolio(
        paperTrades,
        marketAssets,
        paperCashUsd,
        baseCurrency,
        DEFAULT_PAPER_STARTING_BALANCE_USD
      ),
    [paperTrades, marketAssets, paperCashUsd, baseCurrency]
  );

  const evaluatedPaperTrades = paperPortfolioSummary.openPositions;

  const handleTogglePaperTrading = () => {
    setPaperTradingMode((prev) => {
      const next = !prev;
      savePaperMode(next);
      return next;
    });
  };

  const handleSelectPresetStake = (val: number) => {
    setStakeUsd(val);
    setCustomStakeInput(String(val));
  };

  const handleCustomStakeChange = (raw: string) => {
    setCustomStakeInput(raw);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 1_000_000) {
      setStakeUsd(parsed);
    }
  };

  const handleExecuteVirtualOrder = (params: {
    asset: GlobalMarketAsset;
    side: PaperTradeSide;
    stakeUsd: number;
    durationBucket: ValidationDurationBucket;
    signalType: ValidationSignalType;
  }): { ok: boolean; message: string } => {
    const result = createVirtualPaperOrder({
      ...params,
      availableCashUsd: paperCashUsd,
    });
    if (!result.ok) {
      return { ok: false, message: result.error };
    }

    const updated = [result.trade, ...paperTrades].slice(0, 30);
    setPaperTrades(updated);
    savePaperTrades(updated);
    setPaperCashUsd(result.nextCashUsd);
    savePaperCash(result.nextCashUsd);

    const msg = `Virtual ${params.side} executed: ${params.asset.symbol} (${params.signalType}) for $${params.stakeUsd.toLocaleString()} at $${result.trade.entryPriceUsd} (${DURATION_META[params.durationBucket].label}).`;
    setPaperNotice(msg);
    return { ok: true, message: msg };
  };

  const handleClosePaperPosition = (tradeId: string) => {
    const target = paperTrades.find((p) => p.id === tradeId);
    if (!target || target.state === 'CLOSED') return;

    const liveAsset = marketAssets.find((a) => a.symbol === target.symbol);
    const closed = closeVirtualPaperOrder(target, liveAsset, baseCurrency);
    const updated = paperTrades.map((p) => (p.id === tradeId ? closed.closedTrade : p));
    const nextCash = Number((paperCashUsd + closed.returnedCashUsd).toFixed(2));

    setPaperTrades(updated);
    savePaperTrades(updated);
    setPaperCashUsd(nextCash);
    savePaperCash(nextCash);
    setPaperNotice(
      `Closed ${target.symbol} at $${closed.exitPriceUsd}: realized ${closed.realizedPnlUsd >= 0 ? '+' : ''}$${closed.realizedPnlUsd.toFixed(2)} credited to virtual cash.`
    );
  };

  const normalizeManualPaperClosedToArchive = useCallback(
    (tradesToArchive: UserPaperTrade[]): BotPnlTradeRecord[] => {
      const out: BotPnlTradeRecord[] = [];
      for (const tr of tradesToArchive) {
        if (tr.state !== 'CLOSED') continue;
        const tsIso = tr.closedAtIso || tr.createdAtIso;
        const net = Number(tr.realizedPnlUsd ?? 0);
        const roi = tr.stakeUsd > 0 ? (net / tr.stakeUsd) * 100 : 0;
        out.push({
          id: `manual-paper-${tr.id}`,
          botType: 'paper_spot',
          source: 'paper_sim',
          symbol: tr.symbol,
          pair: `${tr.symbol}/USDT`,
          side: tr.side === 'SHORT' ? 'SHORT' : 'LONG',
          status: 'CLOSED',
          orderId: tr.id.slice(0, 12),
          leverage: 1,
          qty: Number(tr.quantity ?? (tr.entryPriceUsd > 0 ? tr.stakeUsd / tr.entryPriceUsd : 0)),
          entryPrice: tr.entryPriceUsd,
          exitPrice: tr.exitPriceUsd ?? tr.entryPriceUsd,
          orderUsdt: tr.stakeUsd,
          grossPnlUsdt: net,
          feeUsdt: 0,
          fundingUsdt: 0,
          netPnlUsdt: net,
          roiPct: Number(roi.toFixed(2)),
          openedAtIso: tr.createdAtIso,
          closedAtIso: tr.closedAtIso || tsIso,
          timestampMs: Date.parse(tsIso) || Date.now(),
          note: `${tr.signalType} · ${tr.durationBucket}`,
        });
      }
      return out;
    },
    []
  );

  const handleResetPaperWallet = () => {
    const closedItems = normalizeManualPaperClosedToArchive(paperTrades);
    if (closedItems.length > 0) {
      const resetAtIso = new Date().toISOString();
      const updatedArchive = archiveClosedProfitRecordsLocally('manual_paper', closedItems, {
        markArchivedOnReset: true,
        resetAtIso,
      });
      setArchivedManualPaperRecords(updatedArchive);
      void pushProfitArchiveToServer('manual_paper', closedItems, resetAtIso);
    }
    setPaperTrades([]);
    savePaperTrades([]);
    setPaperCashUsd(DEFAULT_PAPER_STARTING_BALANCE_USD);
    savePaperCash(DEFAULT_PAPER_STARTING_BALANCE_USD);
    setPaperNotice(
      'Virtual paper trading wallet reset to $10,000. Past closed trades stay preserved in Reset Archive.'
    );
  };

  const handleStartPaperTrade = () => {
    const asset = marketAssets.find((a) => a.symbol === paperSymbol) ?? marketAssets[0];
    if (!asset) return;

    const screener = evaluateAssetScreenerRow(asset, baseCurrency);
    const signalType: ValidationSignalType =
      screener.signal === 'STRONG BUY'
        ? 'STRONG BUY'
        : screener.signal === 'BUY'
          ? 'BUY'
          : screener.longTermDca.isContrarianDipOpportunity
            ? 'DEEP DIP DCA'
            : screener.signal === 'SELL' || screener.signal === 'STRONG SELL'
              ? 'AVOID / SELL'
              : 'BUY';
    const side: PaperTradeSide = signalType === 'AVOID / SELL' ? 'SHORT' : 'LONG';

    const res = handleExecuteVirtualOrder({
      asset,
      side,
      stakeUsd,
      durationBucket: paperDuration,
      signalType,
    });
    if (!res.ok) {
      setPaperNotice(res.message);
    }
  };

  const handleDeletePaperTrade = (id: string) => {
    const target = paperTrades.find((p) => p.id === id);
    const updated = paperTrades.filter((p) => p.id !== id);
    setPaperTrades(updated);
    savePaperTrades(updated);
    // Refund original virtual stake if an open position is discarded
    if (target && target.state !== 'CLOSED') {
      const refunded = Number((paperCashUsd + target.stakeUsd).toFixed(2));
      setPaperCashUsd(refunded);
      savePaperCash(refunded);
    }
  };

  const handleExportCsv = () => {
    const csv = buildTradeValidationCsv(report);
    const scope = effectiveAssetSymbol ? effectiveAssetSymbol.toLowerCase() : 'all-assets';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBrowserDownload(blob, `trade-validation-proof-${scope}-${stakeUsd}usd.csv`);
  };

  const handleExportAuditCsv = () => {
    const csv = buildPerformanceAuditCsv(performanceAudit);
    const scope = effectiveAssetSymbol ? effectiveAssetSymbol.toLowerCase() : 'all-assets';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBrowserDownload(blob, `strong-buy-performance-audit-${scope}-${stakeUsd}usd.csv`);
  };

  const availableAssetOptions = useMemo(() => marketAssets.slice(0, 14), [marketAssets]);

  const scopedLiveSignals = useMemo(() => {
    if (!effectiveAssetSymbol) return liveSignals;
    return liveSignals.filter(
      (r) => r.symbol.toUpperCase() === effectiveAssetSymbol.toUpperCase()
    );
  }, [liveSignals, effectiveAssetSymbol]);

  const liveSummary = useMemo(
    () =>
      summarizeLiveSignalLedger(
        scopedLiveSignals,
        marketAssets,
        stakeUsd,
        baseCurrency
      ),
    [scopedLiveSignals, marketAssets, stakeUsd, baseCurrency]
  );

  const handleLogTopLiveSignals = (duration: ValidationDurationBucket) => {
    const uid = firebaseUserUid ?? 'local';
    const candidateAssets = effectiveAssetSymbol
      ? marketAssets.filter(
          (a) => a.symbol.toUpperCase() === effectiveAssetSymbol.toUpperCase()
        )
      : marketAssets;
    const newRecords = buildDailyLiveSignalBatch(
      candidateAssets,
      liveSignals,
      baseCurrency,
      {
        userId: uid,
        durationBucket: duration,
        limit: effectiveAssetSymbol ? 1 : 6,
      }
    );

    if (newRecords.length === 0) {
      setLiveSignalNotice(
        `Today's top ${DURATION_META[duration].label} live signals are already logged in your proof ledger. Try another horizon or pick a single asset.`
      );
      return;
    }

    const updated = [...newRecords, ...liveSignals].slice(0, 100);
    setLiveSignals(updated);
    saveLiveSignalsLocal(updated);

    if (firebaseUserUid) {
      newRecords.forEach((rec) => {
        void syncCreateLiveSignal(firebaseUserUid, rec).catch(() => {
          // Local copy already persisted
        });
      });
    }

    setLiveSignalNotice(
      `Logged ${newRecords.length} real-time ${DURATION_META[duration].label} AI signal${newRecords.length > 1 ? 's' : ''} at today's live UTC timestamp (${newRecords
        .map((r) => r.symbol)
        .join(', ')}).`
    );
  };

  const handleLogSingleAssetSignal = (
    symbol: string,
    duration: ValidationDurationBucket
  ) => {
    const asset = marketAssets.find(
      (a) => a.symbol.toUpperCase() === symbol.toUpperCase()
    );
    if (!asset) return;

    const uid = firebaseUserUid ?? 'local';
    const record = createLiveSignalFromAsset(asset, baseCurrency, {
      userId: uid,
      durationBucket: duration,
    });
    const updated = [record, ...liveSignals].slice(0, 100);
    setLiveSignals(updated);
    saveLiveSignalsLocal(updated);

    if (firebaseUserUid) {
      void syncCreateLiveSignal(firebaseUserUid, record).catch(() => {
        // Local copy already persisted
      });
    }

    setLiveSignalNotice(
      `Logged live ${record.signalType} signal for ${record.symbol} at ${formatNativePrice(
        record.entryPrice,
        record.currency
      )} (${DURATION_META[duration].label}).`
    );
  };

  const handleLockLiveSignal = (signalId: string) => {
    const target = liveSignals.find((r) => r.id === signalId);
    if (!target || target.status !== 'OPEN') return;

    const liveAsset = marketAssets.find(
      (a) => a.symbol.toUpperCase() === target.symbol.toUpperCase()
    );
    const livePrice = liveAsset?.price ?? target.entryPrice;
    const locked = lockLiveSignalOutcome(target, livePrice);

    const updated = liveSignals.map((r) => (r.id === signalId ? locked : r));
    setLiveSignals(updated);
    saveLiveSignalsLocal(updated);

    if (firebaseUserUid) {
      void syncLockLiveSignal(firebaseUserUid, locked).catch(() => {
        // Local copy already persisted
      });
    }

    setLiveSignalNotice(
      `Locked verified outcome for ${locked.symbol} at ${formatNativePrice(
        locked.exitPrice,
        locked.currency
      )} (${locked.status.replace(/_/g, ' ')}).`
    );
  };

  const handleDeleteLiveSignal = (signalId: string) => {
    const updated = liveSignals.filter((r) => r.id !== signalId);
    setLiveSignals(updated);
    saveLiveSignalsLocal(updated);
    if (firebaseUserUid) {
      void syncDeleteLiveSignal(firebaseUserUid, signalId).catch(() => {
        // Ignore network errors
      });
    }
  };

  return (
    <section
      data-testid="trade-validation-view"
      aria-label="Trade Validation and Signal Proof"
      className={compact ? 'space-y-4' : 'space-y-6'}
    >
      {/* Header Banner (Full Mode) or Section Heading (Compact Modal Mode) */}
      {!compact ? (
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/25 bg-[#090E1C] text-white shadow-sm">
          <img
            src={BRAND_VISUAL_ASSETS.globalMarketsBanner}
            alt="Global Markets Validation Backdrop"
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090E1C]/95 via-[#090E1C]/88 to-[#0B1730]/80 pointer-events-none" />
          <div className="relative z-10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider mb-1.5">
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>
                  {validationSourceMode === 'real_binance'
                    ? 'Real Binance Account Proof · Live Balances & Executed Trades'
                    : 'Live Signal Proof Desk & Simulated Historical Backtest'}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {validationSourceMode === 'real_binance'
                  ? 'Real Binance Trade Validation & Duration-Wise P&L'
                  : 'Trade Validation & Duration-Wise Signal Proof'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                {validationSourceMode === 'real_binance' ? (
                  <>
                    100% real data synced directly from your connected Binance account — live wallet equity, active open positions, exchange orders, and FIFO-verified closed fills across Intraday, Swing, Positional &amp; Long-Term horizons.
                  </>
                ) : (
                  <>
                    Track <span className="font-semibold text-emerald-300">real-time post-launch AI signals</span> from today onward and compare against{' '}
                    <span className="font-semibold text-amber-200">simulated historical backtests</span> for an assumed{' '}
                    <span className="font-semibold text-amber-200">$10, $100, or $1,000</span> trade across Intraday, Swing, Positional, and Long-Term horizons.
                  </>
                )}
              </p>

              {/* Primary Data Source Mode Switcher: Real Binance Account vs Paper / Backtest Simulator */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                <div
                  role="group"
                  aria-label="Validation data source"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-slate-700/80"
                >
                  <button
                    type="button"
                    data-testid="validation-mode-real-btn"
                    aria-pressed={validationSourceMode === 'real_binance'}
                    onClick={() => setValidationSourceMode('real_binance')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                      validationSourceMode === 'real_binance'
                        ? 'bg-emerald-500 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Real Binance Account</span>
                  </button>
                  <button
                    type="button"
                    data-testid="validation-mode-paper-btn"
                    aria-pressed={validationSourceMode === 'paper_backtest'}
                    onClick={() => setValidationSourceMode('paper_backtest')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                      validationSourceMode === 'paper_backtest'
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Paper / Backtest Simulator</span>
                  </button>
                </div>

                {/* Paper Trading Toggle Switch (Only shown in Paper / Backtest Simulator mode) */}
                {validationSourceMode === 'paper_backtest' && (
                  <>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={paperTradingMode}
                      data-testid="paper-trading-toggle"
                      onClick={handleTogglePaperTrading}
                      className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                        paperTradingMode
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 shadow-sm'
                          : 'bg-slate-900/85 border-slate-700 text-slate-200 hover:border-emerald-400/60'
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Paper Trading</span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          paperTradingMode ? 'bg-emerald-500' : 'bg-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                            paperTradingMode ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </span>
                      <span className="font-mono-num text-[11px]">
                        {paperTradingMode ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    <span className="text-[11px] font-mono-num text-slate-300">
                      Virtual Wallet:{' '}
                      <strong className="text-emerald-300">
                        {formatMoney(paperPortfolioSummary.availableCashInBase, baseCurrency)}
                      </strong>
                      {paperPortfolioSummary.openCount > 0 && (
                        <> · {paperPortfolioSummary.openCount} active</>
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Instant Stake Selector (Only relevant in Paper / Backtest Simulator mode) */}
            {validationSourceMode === 'paper_backtest' && (
              <div className="bg-slate-950/75 border border-amber-500/30 rounded-xl p-3.5 shrink-0 w-full lg:w-auto">
                <p className="text-[11px] font-semibold text-amber-200 uppercase tracking-wider mb-2">
                  Assumed Trade Stake (USD)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {PRESET_VALIDATION_STAKES_USD.map((preset) => {
                    const active = stakeUsd === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        data-testid={`stake-btn-${preset}`}
                        onClick={() => handleSelectPresetStake(preset)}
                        className={`h-9 px-3.5 rounded-lg text-xs font-bold font-mono-num transition-all ${
                          active
                            ? 'bg-amber-400 text-slate-950 shadow-sm'
                            : 'bg-slate-900 text-slate-200 border border-slate-700 hover:border-amber-400/50'
                        }`}
                      >
                        ${preset.toLocaleString()}
                      </button>
                    );
                  })}
                  <div className="relative flex items-center">
                    <span className="absolute left-2.5 text-xs font-mono-num text-slate-400">$</span>
                    <input
                      type="number"
                      min={1}
                      max={1000000}
                      step={10}
                      aria-label="Custom USD trade stake"
                      data-testid="stake-custom-input"
                      value={customStakeInput}
                      onChange={(e) => handleCustomStakeChange(e.target.value)}
                      className="w-24 h-9 pl-6 pr-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono-num font-bold text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-300 mt-2 font-mono-num">
                  Per-trade stake:{' '}
                  <span className="font-bold text-white">
                    {formatMoney(report.stakeInBase, baseCurrency)}
                  </span>{' '}
                  ({baseCurrency})
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/25 bg-white dark:bg-[#0B1222]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Trade Validation &amp; Signal Date/Time Proof ({assetFilterSymbol})
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Duration-wise assumed trade P&amp;L across Intraday, Swing, Positional &amp; Long-Term signals
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={paperTradingMode}
                data-testid="compact-paper-trading-toggle"
                onClick={handleTogglePaperTrading}
                className={`h-8 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                  paperTradingMode
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
                }`}
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Paper Trading: {paperTradingMode ? 'ON' : 'OFF'}</span>
              </button>
              {PRESET_VALIDATION_STAKES_USD.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`compact-stake-btn-${preset}`}
                  onClick={() => handleSelectPresetStake(preset)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-bold font-mono-num border transition-colors ${
                    stakeUsd === preset
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-slate-50 dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                  }`}
                >
                  ${preset.toLocaleString()}
                </button>
              ))}
              {onOpenFullValidation && (
                <button
                  type="button"
                  onClick={onOpenFullValidation}
                  className="h-8 px-2.5 rounded-lg text-xs font-semibold text-amber-800 dark:text-[#FDE68A] border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 inline-flex items-center gap-1 transition-colors"
                >
                  <span>Full Proof Desk</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {!compact && validationSourceMode === 'real_binance' ? (
        <RealBinanceValidationSection
          report={realValidationReport}
          loading={realValidationLoading}
          errorMsg={realValidationError}
          baseCurrency={baseCurrency}
          compact={compact}
          onRefresh={() => void fetchRealValidation(true)}
          onSwitchToPaperSimulator={() => setValidationSourceMode('paper_backtest')}
        />
      ) : (
        <>
          {/* Virtual Paper Trading Simulator Desk (Shown when Paper Trading toggle is ON) */}
          {paperTradingMode && (
        <PaperTradingDesk
          marketAssets={marketAssets}
          baseCurrency={baseCurrency}
          stakeUsd={stakeUsd}
          onChangeStakeUsd={handleSelectPresetStake}
          summary={paperPortfolioSummary}
          compact={compact}
          assetFilterSymbol={assetFilterSymbol}
          archivedClosedRecords={archivedManualPaperRecords}
          onExecuteOrder={handleExecuteVirtualOrder}
          onClosePosition={handleClosePaperPosition}
          onDeleteTrade={handleDeletePaperTrade}
          onResetWallet={handleResetPaperWallet}
        />
      )}

      {/* 4 Primary Proof KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Simulated Backtest Win Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p
            data-testid="validation-win-rate"
            className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1.5"
          >
            {report.winRatePct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
            {report.wins} wins · {report.losses} SL-capped · {report.avoidedDrawdowns} crashes avoided
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Simulated Net P&amp;L (${stakeUsd.toLocaleString()}/trade)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p
            data-testid="validation-net-pnl"
            className={`text-2xl font-extrabold font-mono-num mt-1.5 ${
              report.totalNetPnlInBase >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {report.totalNetPnlInBase >= 0 ? '+' : ''}
            {formatMoney(report.totalNetPnlInBase, baseCurrency)}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
            {report.totalReturnOnStakePct >= 0 ? '+' : ''}
            {report.totalReturnOnStakePct.toFixed(1)}% cumulative across {report.directionalTrades} setups
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Profit Factor &amp; Expectancy</span>
            <Award className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
          </div>
          <p className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1.5">
            {report.profitFactor.toFixed(2)}x
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
            Avg win +{report.avgWinPct.toFixed(1)}% vs Avg SL {report.avgLossPct.toFixed(1)}%
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Capital Saved (SL &amp; AVOID)</span>
            <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <p
            data-testid="validation-capital-saved"
            className="text-2xl font-extrabold font-mono-num text-sky-700 dark:text-sky-300 mt-1.5"
          >
            {formatMoney(report.totalCapitalSavedInBase, baseCurrency)}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
            Drawdown prevented by strict stop-loss &amp; AVOID alerts
          </p>
        </div>
      </div>

      {/* Live Post-Launch Signal Ledger + Simulated Historical Backtest Check */}
      <AutomatedSignalCheckTable
        trades={report.trades}
        baseCurrency={baseCurrency}
        compact={compact}
        stakeUsd={stakeUsd}
        marketAssets={marketAssets}
        liveSummary={liveSummary}
        isCloudSynced={Boolean(firebaseUserUid)}
        liveNotice={liveSignalNotice}
        onLogTopLiveSignals={handleLogTopLiveSignals}
        onLogSingleAssetSignal={handleLogSingleAssetSignal}
        onLockLiveSignal={handleLockLiveSignal}
        onDeleteLiveSignal={handleDeleteLiveSignal}
      />

      {/* Simple Signal Success Rate Summary Report — Spot, Futures (Intraday), Short-Term & Long-Term */}
      <div
        data-testid="signal-success-summary"
        className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-4"
      >
        {/* Header + Simple Trade Style Tabs */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Simulated Backtest Success Rate Summary
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                  Simulated Backtest
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {SIGNAL_REPORT_CATEGORY_META[selectedReportCategory].subtitle} · Based on ${stakeUsd.toLocaleString()}/trade (pre-launch historical simulation)
              </p>
            </div>
            {activeSuccessPeriod && (
              <span className="text-xs font-mono-num font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-lg self-start sm:self-auto whitespace-nowrap">
                {SIGNAL_REPORT_CATEGORY_META[selectedReportCategory].label} · {activeSuccessPeriod.shortLabel}:{' '}
                {activeSuccessPeriod.successRatePct.toFixed(1)}% Won
              </span>
            )}
          </div>

          {/* Clean Trade-Style Switcher: All Trades | Spot | Futures (Intraday) | Short-Term | Long-Term */}
          <div
            role="tablist"
            aria-label="Trade style filter for Signal Success Rate Summary"
            className="flex flex-wrap items-center gap-1.5"
          >
            {SIGNAL_REPORT_CATEGORIES.map((cat) => {
              const isSelected = selectedReportCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`success-cat-${cat}`}
                  onClick={() => setSelectedReportCategory(cat)}
                  className={`h-8 px-3 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                      : 'bg-slate-50 dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                  }`}
                >
                  {SIGNAL_REPORT_CATEGORY_META[cat].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Simple 5-Timeframe Cards: Day · Week · Month · Year · All */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {activeCategorySummaries.map((period) => {
            const active = selectedSuccessPeriod === period.period;
            return (
              <button
                key={period.period}
                type="button"
                data-testid={`success-rate-period-${period.period}`}
                onClick={() => setSelectedSuccessPeriod(period.period)}
                className={`text-left p-3 rounded-xl border transition-all ${
                  period.period === 'all' ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  active
                    ? 'bg-emerald-500/12 border-emerald-500/60 ring-1 ring-emerald-500/35'
                    : 'bg-slate-50/75 dark:bg-[#10192D] border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {period.shortLabel}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {period.wins}/{period.totalSignals} won
                  </span>
                </div>

                <p
                  data-testid={`success-rate-pct-${period.period}`}
                  className="text-2xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1"
                >
                  {period.successRatePct.toFixed(1)}%
                </p>

                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${Math.min(100, Math.max(8, period.successRatePct))}%` }}
                  />
                </div>

                <p className="mt-2 text-[11px] font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                  Profit +{formatMoney(period.netPnlInBase, baseCurrency, true)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Simple 4-Way Side-by-Side Comparison for the Selected Timeframe */}
        {activeSuccessPeriod && (
          <div
            data-testid="success-rate-active-detail"
            className="pt-3 border-t border-slate-200/80 dark:border-slate-800"
          >
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Quick Compare ({activeSuccessPeriod.label}) — Spot vs. Futures (Intraday) vs. Short-Term vs. Long-Term:
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(['spot', 'futures_intraday', 'short_term', 'long_term'] as SignalReportCategory[]).map(
                (catKey) => {
                  const row =
                    performanceAudit.successRateByCategory[catKey].find(
                      (p) => p.period === selectedSuccessPeriod
                    ) ?? performanceAudit.successRateByCategory[catKey][0];
                  const isActiveCat = selectedReportCategory === catKey;
                  return (
                    <button
                      key={catKey}
                      type="button"
                      data-testid={`compare-style-${catKey}`}
                      onClick={() => setSelectedReportCategory(catKey)}
                      className={`text-left p-2.5 rounded-xl border transition-colors ${
                        isActiveCat
                          ? 'bg-amber-500/10 border-amber-500/50'
                          : 'bg-slate-50/90 dark:bg-[#0F172A] border-slate-200/80 dark:border-slate-800 hover:border-amber-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                          {SIGNAL_REPORT_CATEGORY_META[catKey].shortLabel}
                        </span>
                        <span className="text-xs font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400 shrink-0">
                          {row.successRatePct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                        <span>
                          {row.wins}/{row.totalSignals} won
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          +{formatMoney(row.netPnlInBase, baseCurrency, true)}
                        </span>
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </div>
        )}
      </div>

      {/* Follow-Till-Date Profit / Loss, Separate Follow-Till-Date Success Rate & Country Mother-Tongue Scenarios */}
      <div
        data-testid="follow-till-date-section"
        className="rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        {/* Part A — Separate Follow-Till-Date Signal Success Rate Strip */}
        <div
          data-testid="follow-till-date-success-strip"
          className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  If You Followed Our Buy / Sell Signal Till Date (Short-Term &amp; Long-Term)
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Separate live-price success rate measuring actual Profit/Loss (or Loss Saved on SELL/AVOID) from signal date to today on a{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200 font-mono-num">
                  {formatMoney(followTillDate.stakeInBase, baseCurrency)}
                </span>{' '}
                stake
              </p>
            </div>
            <span
              data-testid="ftd-overall-rate"
              className="text-xs font-mono-num font-bold text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/25 px-3 py-1 rounded-lg self-start sm:self-auto whitespace-nowrap"
            >
              Follow-Till-Date Success: {followTillDate.overallFollowSuccessRatePct.toFixed(1)}% · {followTillDate.asOfLabel}
            </span>
          </div>

          {/* 3 Separate Follow-Till-Date Success Rate KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Short-Term Follow (Till Date)
                </span>
                <span
                  data-testid="ftd-st-rate"
                  className="text-xs font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400"
                >
                  {followTillDate.shortTerm.successRatePct.toFixed(1)}% won
                </span>
              </div>
              <p
                data-testid="ftd-st-pnl"
                className={`text-xl font-extrabold font-mono-num mt-1.5 ${
                  followTillDate.shortTerm.totalPnlInBase >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {followTillDate.shortTerm.totalPnlInBase >= 0 ? '+' : ''}
                {formatMoney(followTillDate.shortTerm.totalPnlInBase, baseCurrency)}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-1">
                {followTillDate.shortTerm.successfulSignals}/{followTillDate.shortTerm.totalSignals} signals profitable · Avg{' '}
                {followTillDate.shortTerm.avgReturnPct >= 0 ? '+' : ''}
                {followTillDate.shortTerm.avgReturnPct.toFixed(1)}%
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Long-Term Follow (Till Date)
                </span>
                <span
                  data-testid="ftd-lt-rate"
                  className="text-xs font-extrabold font-mono-num text-sky-700 dark:text-sky-400"
                >
                  {followTillDate.longTerm.successRatePct.toFixed(1)}% won
                </span>
              </div>
              <p
                data-testid="ftd-lt-pnl"
                className={`text-xl font-extrabold font-mono-num mt-1.5 ${
                  followTillDate.longTerm.totalPnlInBase >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {followTillDate.longTerm.totalPnlInBase >= 0 ? '+' : ''}
                {formatMoney(followTillDate.longTerm.totalPnlInBase, baseCurrency)}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-1">
                {followTillDate.longTerm.successfulSignals}/{followTillDate.longTerm.totalSignals} signals profitable · Avg{' '}
                {followTillDate.longTerm.avgReturnPct >= 0 ? '+' : ''}
                {followTillDate.longTerm.avgReturnPct.toFixed(1)}%
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  SELL / AVOID Saved (Till Date)
                </span>
                <span
                  data-testid="ftd-sell-rate"
                  className="text-xs font-extrabold font-mono-num text-amber-700 dark:text-[#FDE68A]"
                >
                  {followTillDate.sellAvoidProtection.successRatePct.toFixed(1)}% right
                </span>
              </div>
              <p
                data-testid="ftd-sell-saved"
                className="text-xl font-extrabold font-mono-num text-amber-700 dark:text-[#FDE68A] mt-1.5"
              >
                {formatMoney(followTillDate.sellAvoidProtection.totalLossSavedInBase, baseCurrency)}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-1">
                {followTillDate.sellAvoidProtection.totalSellCalls > 0
                  ? `${followTillDate.sellAvoidProtection.successfulAvoids}/${followTillDate.sellAvoidProtection.totalSellCalls} drops avoided till date`
                  : 'Capital protected by bearish warnings'}
              </p>
            </div>
          </div>
        </div>

        {/* Part B — Country-Specific Mother-Tongue Scenario Explainer */}
        <div
          data-testid="mother-tongue-scenarios"
          className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0D1528] space-y-3.5"
        >
          <div
            className={
              compact
                ? 'flex flex-col gap-2.5'
                : 'flex flex-col lg:flex-row lg:items-center justify-between gap-3'
            }
          >
            <div>
              <div className="flex items-center gap-2">
                <Languages className="w-4 h-4 text-amber-600 dark:text-[#F5D06F] shrink-0" />
                <h4
                  data-testid="mother-tongue-heading"
                  className="font-display text-sm font-bold text-slate-900 dark:text-white"
                >
                  {motherTongueGuide.heading}
                </h4>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {motherTongueGuide.subheading}
              </p>
            </div>

            <div
              role="group"
              aria-label="Select mother tongue explanation language"
              className="flex flex-wrap items-center gap-1.5 shrink-0"
            >
              {MOTHER_TONGUE_OPTIONS.map((opt) => {
                const active = motherTongue === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    aria-pressed={active}
                    data-testid={`lang-btn-${opt.code}`}
                    onClick={() => setMotherTongue(opt.code)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                        : 'bg-white dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={
              compact
                ? 'grid grid-cols-1 gap-3'
                : 'grid grid-cols-1 lg:grid-cols-3 gap-3'
            }
          >
            {motherTongueGuide.scenarios.map((sc) => {
              const accentBorder =
                sc.id === 'short_term_buy'
                  ? 'border-emerald-500/30 bg-white dark:bg-[#0B1222]'
                  : sc.id === 'long_term_buy'
                    ? 'border-sky-500/30 bg-white dark:bg-[#0B1222]'
                    : 'border-amber-500/35 bg-white dark:bg-[#0B1222]';
              const badgeColor =
                sc.id === 'short_term_buy'
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/25'
                  : sc.id === 'long_term_buy'
                    ? 'text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/25'
                    : 'text-amber-800 dark:text-[#FDE68A] bg-amber-500/12 border-amber-500/30';
              const highlightBg =
                sc.id === 'short_term_buy'
                  ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  : sc.id === 'long_term_buy'
                    ? 'bg-sky-500/10 text-sky-800 dark:text-sky-300'
                    : 'bg-amber-500/12 text-amber-900 dark:text-[#FDE68A]';

              return (
                <article
                  key={sc.id}
                  data-testid={`scenario-card-${sc.id}`}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${accentBorder}`}
                >
                  <div className="space-y-2">
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${badgeColor}`}
                    >
                      {sc.badge}
                    </span>
                    <h5 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                      {sc.title}
                    </h5>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {sc.story}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <p
                      className={`text-[11px] font-mono-num font-bold px-2.5 py-1.5 rounded-lg ${highlightBg}`}
                    >
                      {sc.resultHighlight}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {sc.takeaway}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Part C — Per-Asset Follow-Till-Date Short-Term & Long-Term Profit/Loss Ledger */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0F172A] text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <SortableTh
                  label={compact ? 'Current Price (Till Date)' : 'Asset & Live Price'}
                  sortKey="asset"
                  sort={ftdSort}
                  onSort={onSortFtd}
                  defaultDir="asc"
                  className={compact ? 'py-2.5 px-2.5' : 'py-3 px-4'}
                />
                <SortableTh
                  label="Short-Term Signal"
                  sortKey="signal"
                  sort={ftdSort}
                  onSort={onSortFtd}
                  defaultDir="asc"
                  className={compact ? 'py-2.5 px-2' : 'py-3 px-3'}
                />
                <SortableTh
                  label="Short-Term Till Date"
                  sortKey="shortTerm"
                  sort={ftdSort}
                  onSort={onSortFtd}
                  align="right"
                  className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} text-right whitespace-nowrap`}
                />
                <SortableTh
                  label="Long-Term Till Date"
                  sortKey="longTerm"
                  sort={ftdSort}
                  onSort={onSortFtd}
                  align="right"
                  className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} text-right whitespace-nowrap`}
                />
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-slate-200/80 dark:divide-slate-800/80 ${
                compact ? 'text-[11px]' : 'text-xs'
              }`}
            >
              {sortTableRows(followTillDate.rows, ftdSort, {
                asset: (r) => `${r.symbol} ${r.name}`,
                signal: (r) => r.shortTermSignal,
                shortTerm: (r) => r.shortTermPnlInBase,
                longTerm: (r) => r.longTermPnlInBase,
              }).map((row) => {
                const matchingAsset = marketAssets.find((a) => a.symbol === row.symbol);
                const stIsSell = row.shortTermSignal === 'SELL / AVOID';
                const ltIsSell = row.longTermSignal === 'SELL / AVOID';

                return (
                  <tr
                    key={row.id}
                    data-testid={`ftd-row-${row.symbol}`}
                    className="hover:bg-slate-50/90 dark:hover:bg-[#111B31] transition-colors"
                  >
                    <td className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} align-top`}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!compact && (
                          <button
                            type="button"
                            onClick={() => matchingAsset && onSelectAsset?.(matchingAsset)}
                            className="font-bold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-[#FDE68A] transition-colors"
                          >
                            {row.symbol}
                          </button>
                        )}
                        <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-100">
                          {formatNativePrice(row.currentPrice, row.currency)}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {compact ? `${row.symbol} · Live Till Date` : row.name}
                      </p>
                    </td>

                    <td className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} align-top`}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                            stIsSell
                              ? 'text-amber-800 dark:text-amber-300 bg-amber-500/14 border-amber-500/35'
                              : row.shortTermSignal === 'STRONG BUY'
                                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/30'
                                : 'text-teal-700 dark:text-teal-300 bg-teal-500/12 border-teal-500/30'
                          }`}
                        >
                          {row.shortTermSignal}
                        </span>
                        <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {row.shortTermDateLabel}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap">
                        Entry {formatNativePrice(row.shortTermEntryPrice, row.currency)} · {row.shortTermDaysHeld}d held
                      </p>
                    </td>

                    <td className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} align-top text-right font-mono-num whitespace-nowrap`}>
                      <p
                        className={`font-bold ${
                          stIsSell
                            ? row.shortTermIsSuccess
                              ? 'text-amber-700 dark:text-[#FDE68A]'
                              : 'text-rose-700 dark:text-rose-400'
                            : row.shortTermPnlInBase >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {stIsSell
                          ? `${row.shortTermIsSuccess ? 'Saved ' : ''}${row.shortTermPnlInBase >= 0 ? '+' : ''}${formatMoney(row.shortTermPnlInBase, baseCurrency)}`
                          : `${row.shortTermPnlInBase >= 0 ? '+' : ''}${formatMoney(row.shortTermPnlInBase, baseCurrency)}`}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {row.shortTermReturnPct >= 0 ? '+' : ''}
                        {row.shortTermReturnPct.toFixed(1)}% · Val {formatMoney(row.shortTermFinalValueInBase, baseCurrency, true)}
                      </p>
                    </td>

                    <td className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} align-top text-right font-mono-num whitespace-nowrap`}>
                      <div className="flex items-center justify-end gap-1.5">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                            ltIsSell
                              ? 'text-amber-800 dark:text-amber-300 bg-amber-500/14 border-amber-500/35'
                              : row.longTermSignal === 'DEEP DIP DCA'
                                ? 'text-sky-700 dark:text-sky-300 bg-sky-500/12 border-sky-500/30'
                                : 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/30'
                          }`}
                        >
                          {row.longTermSignal}
                        </span>
                        <span
                          className={`font-bold ${
                            ltIsSell
                              ? row.longTermIsSuccess
                                ? 'text-amber-700 dark:text-[#FDE68A]'
                                : 'text-rose-700 dark:text-rose-400'
                              : row.longTermPnlInBase >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {ltIsSell
                            ? `${row.longTermIsSuccess ? 'Saved ' : ''}${row.longTermPnlInBase >= 0 ? '+' : ''}${formatMoney(row.longTermPnlInBase, baseCurrency)}`
                            : `${row.longTermPnlInBase >= 0 ? '+' : ''}${formatMoney(row.longTermPnlInBase, baseCurrency)}`}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {row.longTermReturnPct >= 0 ? '+' : ''}
                        {row.longTermReturnPct.toFixed(1)}% · {row.longTermDateLabel} ({row.longTermDaysHeld}d)
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Performance Audit — Previous 'STRONG BUY' Signals over 1h, 24h, 7d */}
      <div
        data-testid="performance-audit-section"
        className="rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Performance Audit — Previous &lsquo;Strong Buy&rsquo; Signals (1h · 24h · 7d)
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hypothetical profit &amp; loss of past high-conviction STRONG BUY alerts tracked at 1 hour, 24 hours, and 7 days on a {formatMoney(performanceAudit.stakeInBase, baseCurrency)} stake
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
              <button
                type="button"
                data-testid="audit-horizon-all"
                onClick={() => setAuditHorizonFocus('all')}
                className={`h-8 px-2.5 rounded-lg text-xs font-bold border transition-colors ${
                  auditHorizonFocus === 'all'
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'bg-slate-50 dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                }`}
              >
                All
              </button>
              {STRONG_BUY_AUDIT_HORIZONS.map((h) => (
                <button
                  key={h}
                  type="button"
                  data-testid={`audit-horizon-${h}`}
                  onClick={() =>
                    setAuditHorizonFocus((prev) => (prev === h ? 'all' : h))
                  }
                  className={`h-8 px-2.5 rounded-lg text-xs font-bold font-mono-num border transition-colors ${
                    auditHorizonFocus === h
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-slate-50 dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                  }`}
                >
                  {h}
                </button>
              ))}
              <button
                type="button"
                data-testid="export-audit-csv-btn"
                onClick={handleExportAuditCsv}
                className="h-8 px-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-[#FDE68A] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Audit CSV</span>
              </button>
            </div>
          </div>

          {/* 3 Horizon Summary Cards (1h, 24h, 7d) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {STRONG_BUY_AUDIT_HORIZONS.map((h) => {
              const summary = performanceAudit.horizonSummaries[h];
              const focused = auditHorizonFocus === h;
              return (
                <button
                  key={h}
                  type="button"
                  data-testid={`audit-card-${h}`}
                  onClick={() =>
                    setAuditHorizonFocus((prev) => (prev === h ? 'all' : h))
                  }
                  className={`text-left p-3.5 rounded-xl border transition-all ${
                    focused
                      ? 'bg-amber-500/12 border-amber-500/60 ring-1 ring-amber-500/35'
                      : 'bg-slate-50/75 dark:bg-[#10192D] border-slate-200 dark:border-slate-800 hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      {summary.label}
                    </span>
                    <span className="text-[11px] font-mono-num font-semibold text-emerald-700 dark:text-emerald-300">
                      {summary.winRatePct.toFixed(1)}% win
                    </span>
                  </div>

                  <p
                    data-testid={`audit-pnl-${h}`}
                    className={`text-xl font-extrabold font-mono-num mt-1.5 ${
                      summary.totalPnlInBase >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {summary.totalPnlInBase >= 0 ? '+' : ''}
                    {formatMoney(summary.totalPnlInBase, baseCurrency)}
                  </p>

                  <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                    <span>
                      {summary.profitableSignals}/{summary.totalSignals} green
                    </span>
                    <span>
                      Avg {summary.avgReturnPct >= 0 ? '+' : ''}
                      {summary.avgReturnPct.toFixed(2)}%
                    </span>
                    <span className="text-amber-700 dark:text-[#FDE68A]">
                      Top: {summary.bestSymbol} +{summary.bestReturnPct.toFixed(1)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Strong Buy Signals 1h / 24h / 7d Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0F172A] text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <SortableTh
                  label={compact ? 'Strong Buy Signal (UTC)' : 'Asset & Strong Buy Signal (UTC)'}
                  sortKey="asset"
                  sort={auditSort}
                  onSort={onSortAudit}
                  defaultDir="asc"
                  className={compact ? 'py-2.5 px-2.5' : 'py-3 px-4'}
                />
                <SortableTh
                  label="Entry"
                  sortKey="entry"
                  sort={auditSort}
                  onSort={onSortAudit}
                  className={compact ? 'py-2.5 px-2' : 'py-3 px-3'}
                />
                <SortableTh
                  label="1h P&L"
                  sortKey="h1"
                  sort={auditSort}
                  onSort={onSortAudit}
                  align="right"
                  className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} text-right whitespace-nowrap ${
                    auditHorizonFocus === '1h' ? 'bg-amber-500/12 text-amber-800 dark:text-[#FDE68A]' : ''
                  }`}
                />
                <SortableTh
                  label="24h P&L"
                  sortKey="h24"
                  sort={auditSort}
                  onSort={onSortAudit}
                  align="right"
                  className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} text-right whitespace-nowrap ${
                    auditHorizonFocus === '24h' ? 'bg-amber-500/12 text-amber-800 dark:text-[#FDE68A]' : ''
                  }`}
                />
                <SortableTh
                  label="7d P&L"
                  sortKey="d7"
                  sort={auditSort}
                  onSort={onSortAudit}
                  align="right"
                  className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} text-right whitespace-nowrap ${
                    auditHorizonFocus === '7d' ? 'bg-amber-500/12 text-amber-800 dark:text-[#FDE68A]' : ''
                  }`}
                />
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-slate-200/80 dark:divide-slate-800/80 ${
                compact ? 'text-[11px]' : 'text-xs'
              }`}
            >
              {sortTableRows(performanceAudit.strongBuySignals, auditSort, {
                asset: (s) => `${s.symbol} ${s.name}`,
                entry: (s) => s.entryPrice,
                h1: (s) => s.horizons['1h'].pnlInBase,
                h24: (s) => s.horizons['24h'].pnlInBase,
                d7: (s) => s.horizons['7d'].pnlInBase,
              }).map((sig) => {
                const matchingAsset = marketAssets.find((a) => a.symbol === sig.symbol);
                return (
                  <tr
                    key={sig.id}
                    data-testid={`audit-row-${sig.id}`}
                    className="hover:bg-slate-50/90 dark:hover:bg-[#111B31] transition-colors"
                  >
                    <td className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} align-top`}>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!compact && (
                          <button
                            type="button"
                            onClick={() => matchingAsset && onSelectAsset?.(matchingAsset)}
                            className="font-bold text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-[#FDE68A] transition-colors"
                          >
                            {sig.symbol}
                          </button>
                        )}
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/30">
                          STRONG BUY
                        </span>
                        <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {sig.signalDateTimeLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {compact
                          ? `Conf ${sig.confidenceScore}% · RSI ${sig.entryRsi}`
                          : `${sig.name} · ${sig.triggerReason}`}
                      </p>
                    </td>

                    <td className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} align-top font-mono-num whitespace-nowrap`}>
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        {formatNativePrice(sig.entryPrice, sig.currency)}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        RSI {sig.entryRsi} · {sig.confidenceScore}%
                      </p>
                    </td>

                    {STRONG_BUY_AUDIT_HORIZONS.map((h) => {
                      const out = sig.horizons[h];
                      const isRightEdge = h === '7d';
                      const focusedCol = auditHorizonFocus === h;
                      return (
                        <td
                          key={h}
                          className={`${
                            compact
                              ? isRightEdge
                                ? 'py-2.5 px-2.5'
                                : 'py-2.5 px-2'
                              : isRightEdge
                                ? 'py-3 px-4'
                                : 'py-3 px-3'
                          } align-top text-right font-mono-num whitespace-nowrap ${
                            focusedCol ? 'bg-amber-500/8 dark:bg-amber-500/10' : ''
                          }`}
                        >
                          <p
                            className={`font-bold ${
                              out.isPositive
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {out.pnlInBase >= 0 ? '+' : ''}
                            {formatMoney(out.pnlInBase, baseCurrency)}
                          </p>
                          <p
                            className={`text-[10px] mt-0.5 ${
                              out.isPositive
                                ? 'text-emerald-700/80 dark:text-emerald-400/80'
                                : 'text-rose-700/80 dark:text-rose-400/80'
                            }`}
                          >
                            {out.returnPct >= 0 ? '+' : ''}
                            {out.returnPct.toFixed(2)}%
                          </p>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Duration-Wise P&L Matrix */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Duration-Wise Profit / Loss Breakdown
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any holding horizon below to filter the signal-wise ledger
            </p>
          </div>
          {durationFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setDurationFilter('all')}
              className="text-xs font-semibold text-amber-700 dark:text-[#FDE68A] hover:underline self-start sm:self-auto"
            >
              Show All 4 Durations
            </button>
          )}
        </div>

        <div
          className={
            compact
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'
          }
        >
          {report.byDuration.map((d) => {
            const selected = durationFilter === d.bucket;
            return (
              <button
                key={d.bucket}
                type="button"
                data-testid={`duration-card-${d.bucket}`}
                onClick={() =>
                  setDurationFilter((prev) => (prev === d.bucket ? 'all' : d.bucket))
                }
                className={`text-left p-3.5 rounded-xl border transition-all ${
                  selected
                    ? 'bg-amber-500/12 border-amber-500/60 ring-1 ring-amber-500/35'
                    : 'bg-slate-50/70 dark:bg-[#10192D] border-slate-200 dark:border-slate-800 hover:border-amber-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {d.label}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    {d.avgHoldLabel}
                  </span>
                </div>

                <p
                  className={`text-lg font-extrabold font-mono-num mt-2 ${
                    d.totalPnlInBase >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {d.totalPnlInBase >= 0 ? '+' : ''}
                  {formatMoney(d.totalPnlInBase, baseCurrency)}
                </p>

                <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                  <span>Win {d.winRatePct.toFixed(0)}%</span>
                  <span>Avg {d.avgReturnPct >= 0 ? '+' : ''}{d.avgReturnPct.toFixed(1)}%</span>
                  <span>PF {d.profitFactor.toFixed(1)}x</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full Mode: Simulated Equity Curve vs Buy & Hold + Live Paper Trade Simulator */}
      {!compact && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Equity Curve Chart */}
          <div className="xl:col-span-7 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  System Signal Equity vs. Passive Buy &amp; Hold
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Cumulative growth starting with {formatMoney(report.stakeInBase, baseCurrency)} per trade
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                  System Signals
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" />
                  Passive Hold
                </span>
              </div>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={report.equityCurve}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="tvSignalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                  <XAxis
                    dataKey="dateLabel"
                    interval="preserveStartEnd"
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    minTickGap={40}
                    tickMargin={6}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    width={72}
                    tickFormatter={(v: number) => formatMoney(v, baseCurrency, true)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(val: unknown, name: unknown) => [
                      formatMoney(Number(val ?? 0), baseCurrency),
                      name === 'signalEquityBase' ? 'System Signals' : 'Passive Buy & Hold',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="buyAndHoldEquityBase"
                    stroke="#64748B"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    fill="transparent"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="signalEquityBase"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#tvSignalGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Live Forward Paper Trade Validator */}
          <div className="xl:col-span-5 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Play className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Live Paper Trade Verifier
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Log a ${stakeUsd.toLocaleString()} live paper trade right now &amp; track T1/T2/SL in real time
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
              <div>
                <label
                  htmlFor="paper-asset-select"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                >
                  Select Asset
                </label>
                <select
                  id="paper-asset-select"
                  data-testid="paper-asset-select"
                  value={paperSymbol}
                  onChange={(e) => setPaperSymbol(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-white"
                >
                  {marketAssets.slice(0, 24).map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} · {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="paper-duration-select"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                >
                  Target Horizon
                </label>
                <select
                  id="paper-duration-select"
                  data-testid="paper-duration-select"
                  value={paperDuration}
                  onChange={(e) => setPaperDuration(e.target.value as ValidationDurationBucket)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-white"
                >
                  {DURATION_ORDER.map((b) => (
                    <option key={b} value={b}>
                      {DURATION_META[b].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              data-testid="start-paper-trade-btn"
              onClick={handleStartPaperTrade}
              className="w-full h-10 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5940] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Track Live ${stakeUsd.toLocaleString()} Paper Trade</span>
            </button>

            {paperNotice && (
              <p className="mt-2.5 text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2.5 py-1.5">
                {paperNotice}
              </p>
            )}

            <div className="mt-3 flex-1 overflow-y-auto max-h-48 space-y-2 pr-0.5">
              {evaluatedPaperTrades.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    No live paper trades tracked yet
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Start one above to timestamp the exact entry price and validate future moves yourself.
                  </p>
                </div>
              ) : (
                evaluatedPaperTrades.map((ep) => (
                  <div
                    key={ep.trade.id}
                    data-testid={`paper-trade-row-${ep.trade.symbol}`}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {ep.trade.symbol}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                          {ep.trade.signalType}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num whitespace-nowrap">
                          ${ep.trade.stakeUsd} · {ep.elapsedLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num mt-1 break-words">
                        Entry ${ep.trade.entryPriceUsd} → Now ${ep.currentPriceUsd.toFixed(2)} · T1 ${ep.trade.target1PriceUsd} · SL ${ep.trade.stopLossPriceUsd}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      <div className="text-right">
                        <p
                          className={`text-xs font-bold font-mono-num ${
                            ep.pnlPct >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {ep.pnlInBase >= 0 ? '+' : ''}
                          {formatMoney(ep.pnlInBase, baseCurrency)}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num whitespace-nowrap">
                          {ep.status}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove paper trade for ${ep.trade.symbol}`}
                        onClick={() => handleDeletePaperTrade(ep.trade.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Signal-Wise Date & Time Proof Ledger */}
      <div className="rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Simulated Backtest Date &amp; Time Proof Ledger ({filteredTrades.length})
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                  Simulated Backtest
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pre-launch historical backtest scenarios (Jan–Nov 2026) — click any row to inspect simulated entry RSI/MACD/DMA snapshot, MFE/MAE, and stop-loss audit
              </p>
            </div>

            <button
              type="button"
              data-testid="export-validation-csv-btn"
              onClick={handleExportCsv}
              className="h-9 px-3 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-[#FDE68A] inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV Proof</span>
            </button>
          </div>

          {/* Filters Row */}
          {!compact && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ticker, date, outcome..."
                  aria-label="Search validated trades"
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                />
              </div>

              <select
                aria-label="Filter by asset"
                value={selectedSymbol}
                onChange={(e) => setSelectedSymbol(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs font-medium text-slate-900 dark:text-white"
              >
                <option value="ALL">All Validated Assets ({availableAssetOptions.length})</option>
                {availableAssetOptions.map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol} · {a.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by signal type"
                value={signalFilter}
                onChange={(e) => setSignalFilter(e.target.value as ValidationSignalType | 'ALL')}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs font-medium text-slate-900 dark:text-white"
              >
                <option value="ALL">All Signal Types</option>
                <option value="STRONG BUY">STRONG BUY</option>
                <option value="BUY">BUY</option>
                <option value="DEEP DIP DCA">DEEP DIP DCA</option>
                <option value="AVOID / SELL">AVOID / SELL</option>
              </select>

              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  aria-label="Filter by outcome"
                  value={outcomeFilter}
                  onChange={(e) => setOutcomeFilter(e.target.value as OutcomeFilter)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs font-medium text-slate-900 dark:text-white"
                >
                  <option value="ALL">All Outcomes</option>
                  <option value="WINS">Winning Trades Only</option>
                  <option value="SL_PROTECTED">Stop-Loss Protected</option>
                  <option value="AVOIDED">Drawdowns Avoided</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0F172A] text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <SortableTh
                  label={compact ? 'Signal & Horizon' : 'Asset & Signal'}
                  sortKey="asset"
                  sort={ledgerSort}
                  onSort={onSortLedger}
                  defaultDir="asc"
                  className={compact ? 'py-2.5 px-2.5' : 'py-3 px-4'}
                />
                <SortableTh
                  label="Signal Date & Time (UTC)"
                  sortKey="timestamp"
                  sort={ledgerSort}
                  onSort={onSortLedger}
                  className={compact ? 'py-2.5 px-2' : 'py-3 px-3'}
                />
                {!compact && (
                  <SortableTh
                    label="Duration"
                    sortKey="duration"
                    sort={ledgerSort}
                    onSort={onSortLedger}
                    className="py-3 px-3"
                  />
                )}
                <SortableTh
                  label="Entry → Exit"
                  sortKey="entry"
                  sort={ledgerSort}
                  onSort={onSortLedger}
                  className={compact ? 'py-2.5 px-2' : 'py-3 px-3'}
                />
                <SortableTh
                  label="Outcome"
                  sortKey="outcome"
                  sort={ledgerSort}
                  onSort={onSortLedger}
                  defaultDir="asc"
                  className={compact ? 'py-2.5 px-2' : 'py-3 px-3'}
                />
                <SortableTh
                  label={`P&L ($${stakeUsd.toLocaleString()})`}
                  sortKey="pnl"
                  sort={ledgerSort}
                  onSort={onSortLedger}
                  align="right"
                  className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} text-right whitespace-nowrap`}
                />
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-slate-200/80 dark:divide-slate-800/80 ${
                compact ? 'text-[11px]' : 'text-xs'
              }`}
            >
              {filteredTrades.length === 0 ? (
                <tr>
                  <td colSpan={compact ? 5 : 6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No validated signal records match the current filters.
                  </td>
                </tr>
              ) : (
                sortTableRows(filteredTrades, ledgerSort, {
                  asset: (t) => `${t.symbol} ${t.signalType}`,
                  timestamp: (t) => t.signalTimestampIso,
                  duration: (t) => t.holdDays,
                  entry: (t) => t.entryPrice,
                  outcome: (t) => t.outcome,
                  pnl: (t) => t.pnlInBase,
                }).map((t) => {
                  const isExpanded = expandedTradeId === t.id;
                  const matchingAsset = marketAssets.find((a) => a.symbol === t.symbol);
                  return (
                    <React.Fragment key={t.id}>
                      <tr
                        data-testid={`validation-row-${t.id}`}
                        onClick={() =>
                          setExpandedTradeId((prev) => (prev === t.id ? null : t.id))
                        }
                        className="cursor-pointer hover:bg-slate-50/90 dark:hover:bg-[#111B31] transition-colors"
                      >
                        <td className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} align-top`}>
                          <div className="flex items-start gap-1.5">
                            <span className="mt-0.5 text-slate-400 shrink-0">
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {!compact && (
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {t.symbol}
                                  </span>
                                )}
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${getSignalBadgeClasses(
                                    t.signalType
                                  )}`}
                                >
                                  {t.signalType}
                                </span>
                              </div>
                              {compact ? (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num whitespace-nowrap mt-0.5">
                                  {DURATION_META[t.durationBucket].shortLabel} · {t.holdDurationText}
                                </p>
                              ) : (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {t.name} · {ASSET_CLASS_LABELS[t.assetClass]}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} align-top font-mono-num`}>
                          <p className="font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {t.signalDateTimeLabel}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap mt-0.5">
                            Exit: {t.exitDateTimeLabel}
                          </p>
                        </td>

                        {!compact && (
                          <td className="py-3 px-3 align-top">
                            <p className="font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {DURATION_META[t.durationBucket].shortLabel}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num whitespace-nowrap mt-0.5">
                              Held {t.holdDurationText}
                            </p>
                          </td>
                        )}

                        <td className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} align-top font-mono-num`}>
                          <p className="text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {formatNativePrice(t.entryPrice, t.currency)} →{' '}
                            <span className="font-bold">
                              {formatNativePrice(t.exitPrice, t.currency)}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap mt-0.5">
                            T1 {formatNativePrice(t.target1Price, t.currency)} · SL{' '}
                            {formatNativePrice(t.stopLossPrice, t.currency)}
                          </p>
                        </td>

                        <td className={`${compact ? 'py-2.5 px-2' : 'py-3 px-3'} align-top`}>
                          <p className={`whitespace-nowrap ${getOutcomeBadgeClasses(t)}`}>
                            {t.outcome}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num whitespace-nowrap mt-0.5">
                            Conf {t.confidenceScore}% · RSI {t.entryRsi}
                          </p>
                        </td>

                        <td className={`${compact ? 'py-2.5 px-2.5' : 'py-3 px-4'} align-top text-right font-mono-num`}>
                          {t.isAvoidSignal ? (
                            <>
                              <p className="font-bold text-amber-700 dark:text-[#FDE68A] whitespace-nowrap">
                                Saved {formatMoney(t.capitalSavedInBase, baseCurrency)}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap mt-0.5">
                                Avoided -{t.mfePct.toFixed(1)}% drop
                              </p>
                            </>
                          ) : (
                            <>
                              <p
                                className={`font-bold whitespace-nowrap ${
                                  t.pnlInBase >= 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-rose-700 dark:text-rose-400'
                                }`}
                              >
                                {t.pnlInBase >= 0 ? '+' : ''}
                                {formatMoney(t.pnlInBase, baseCurrency)}
                              </p>
                              <p
                                className={`text-[11px] whitespace-nowrap mt-0.5 ${
                                  t.returnPct >= 0
                                    ? 'text-emerald-700/80 dark:text-emerald-400/80'
                                    : 'text-rose-700/80 dark:text-rose-400/80'
                                }`}
                              >
                                {t.returnPct >= 0 ? '+' : ''}
                                {t.returnPct.toFixed(2)}%
                                {!compact && ` (${formatMoney(t.finalValueInBase, baseCurrency)})`}
                              </p>
                            </>
                          )}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr
                          data-testid={`proof-drawer-${t.id}`}
                          className="bg-slate-50/90 dark:bg-[#0D1629]"
                        >
                          <td colSpan={compact ? 5 : 6} className="px-4 py-4">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                              <div className="p-3 rounded-xl bg-white dark:bg-[#111C34] border border-slate-200 dark:border-slate-700/80">
                                <p className="text-[11px] font-bold text-amber-700 dark:text-[#FDE68A] uppercase tracking-wider mb-1.5">
                                  Signal Entry Snapshot
                                </p>
                                <div className="space-y-1 text-xs text-slate-700 dark:text-slate-200 font-mono-num">
                                  <p>Entry UTC: {t.signalDateTimeLabel}</p>
                                  <p>Exit UTC: {t.exitDateTimeLabel}</p>
                                  <p>RSI(14): {t.entryRsi} · MACD: {t.entryMacd}</p>
                                  <p>Structure: {t.entryTrend} · Score: {t.confidenceScore}/100</p>
                                </div>
                              </div>

                              <div className="p-3 rounded-xl bg-white dark:bg-[#111C34] border border-slate-200 dark:border-slate-700/80">
                                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider mb-1.5">
                                  Price Ladder &amp; Excursion Proof
                                </p>
                                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-mono-num text-slate-700 dark:text-slate-200">
                                  <p>Entry: {formatNativePrice(t.entryPrice, t.currency)}</p>
                                  <p>Peak: {formatNativePrice(t.peakPrice, t.currency)}</p>
                                  <p>T1: {formatNativePrice(t.target1Price, t.currency)}</p>
                                  <p>T2: {formatNativePrice(t.target2Price, t.currency)}</p>
                                  <p>Stop-Loss: {formatNativePrice(t.stopLossPrice, t.currency)}</p>
                                  <p>MFE / MAE: +{t.mfePct.toFixed(1)}% / {t.maePct.toFixed(1)}%</p>
                                </div>
                              </div>

                              <div className="p-3 rounded-xl bg-white dark:bg-[#111C34] border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between gap-2">
                                <div>
                                  <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wider mb-1.5">
                                    Audit Conclusion
                                  </p>
                                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                                    {t.proofNote}
                                  </p>
                                </div>
                                {!compact && onSelectAsset && matchingAsset && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onSelectAsset(matchingAsset);
                                    }}
                                    className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-[#FDE68A] hover:underline"
                                  >
                                    <span>Verify on {t.symbol} Live Chart</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transparent Simulation Disclaimer */}
      <div className="px-4 py-3 rounded-xl bg-slate-100/80 dark:bg-[#0E172A] border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-300">
        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-[#F5D06F] shrink-0 mt-0.5" />
        <p>
          <span className="font-semibold text-slate-800 dark:text-white">
            Transparent Validation Notice:
          </span>{' '}
          Historical signal records show deterministic rule-based backtest simulations anchored to each asset&apos;s volatility and price levels (excluding brokerage fees, taxes, and slippage), audited through {formatUtcDateTime(new Date(Date.UTC(2026, 10, 26, 16, 0, 0)))}. Use the Live Paper Trade Verifier above to independently track future signals in real time. Past performance does not guarantee future returns.
        </p>
      </div>
        </>
      )}
    </section>
  );
};
