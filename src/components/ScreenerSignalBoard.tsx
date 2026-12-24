import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Gem,
  Globe2,
  HelpCircle,
  Layers,
  Scale,
  Search,
  Star,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type { AssetClass, CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';
import { prioritizeAssetsForCountry } from '../utils/country';
import { ASSET_CLASS_LABELS, formatMoney } from '../utils/finance';
import {
  ALL_ASSET_CATEGORIES,
  buildScreenerDataset,
  GEM_BADGE_DEFINITIONS,
  summarizeByAssetCategory,
  summarizeGemBadges,
  summarizeMarketBreadth,
  type ActionVerdict,
  type AssetScreenerRow,
  type GemBadgeId,
  type MarketBias,
  type ScreenerSignal,
} from '../utils/screener';
import { BRAND_VISUAL_ASSETS } from '../utils/brandAssets';
import { GemBadgeList, getGemBadgeMeta } from './GemBadgeList';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { slicePreviewItems } from '../utils/assetListPreview';

interface Props {
  marketAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  watchlistSymbols: string[];
  onToggleWatchlist: (symbol: string) => void;
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
  onOpenExternalInApp: (url: string, title?: string) => void;
  onOpenExportModal: (defaultSearch?: string) => void;
  onQuickCsvExport: (searchQuery: string) => void;
  onQuickPdfExport: (searchQuery: string) => void;
  compact?: boolean;
}

type SignalFilter = 'ALL' | 'BUY_ALL' | 'STRONG BUY' | 'DIP_DCA' | 'HOLD' | 'SELL_ALL';
type BiasFilter = 'ALL' | MarketBias | 'WATCHLIST';
type GemFilter = 'ALL' | 'ANY_GEM' | GemBadgeId;
type CategoryFilter = 'ALL' | AssetClass;
type SortKey =
  | 'bullish'
  | 'gems'
  | 'ema'
  | 'vp_corr'
  | 'conviction'
  | 'change24h'
  | 'volatility'
  | 'price';
type DisplayLayout = 'by_category' | 'flat_table';

function getSignalStyles(signal: ScreenerSignal): string {
  switch (signal) {
    case 'STRONG BUY':
      return 'text-emerald-700 dark:text-emerald-300 font-extrabold';
    case 'BUY':
      return 'text-[#0D6E4F] dark:text-emerald-400 font-bold';
    case 'HOLD':
      return 'text-amber-700 dark:text-amber-300 font-bold';
    case 'SELL':
      return 'text-rose-700 dark:text-rose-400 font-bold';
    case 'STRONG SELL':
      return 'text-red-700 dark:text-red-400 font-extrabold';
  }
}

function getVerdictStyles(verdict: ActionVerdict): string {
  switch (verdict) {
    case 'BUY NOW':
      return 'text-emerald-700 dark:text-emerald-300 font-bold';
    case 'ACCUMULATE':
      return 'text-teal-700 dark:text-teal-300 font-semibold';
    case 'WAIT / HOLD':
      return 'text-amber-700 dark:text-amber-300 font-semibold';
    case 'AVOID / SELL':
      return 'text-rose-700 dark:text-rose-400 font-semibold';
  }
}

export const ScreenerSignalBoard: React.FC<Props> = ({
  marketAssets,
  baseCurrency,
  preferredCountry,
  watchlistSymbols,
  onToggleWatchlist,
  onSelectAsset,
  onOpenExternalInApp,
  onOpenExportModal,
  onQuickCsvExport,
  onQuickPdfExport,
  compact = false,
}) => {
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>('ALL');
  const [signalFilter, setSignalFilter] = React.useState<SignalFilter>('ALL');
  const [biasFilter, setBiasFilter] = React.useState<BiasFilter>('ALL');
  const [gemFilter, setGemFilter] = React.useState<GemFilter>('ALL');
  const [sortBy, setSortBy] = React.useState<SortKey>('bullish');
  const { sort: colSort, onSort: onSortCol } = useTableSort<
    'instrument' | 'signal' | 'bullish' | 'price' | 'change24h' | 'rsi' | 'target'
  >();
  const [layoutMode, setLayoutMode] = React.useState<DisplayLayout>(
    compact ? 'by_category' : 'flat_table'
  );
  const [compareSymbols, setCompareSymbols] = React.useState<string[]>([]);
  const [showHowToGuide, setShowHowToGuide] = React.useState(true);
  const [showAllRows, setShowAllRows] = React.useState(false);
  React.useEffect(() => {
    setShowAllRows(false);
  }, [search, categoryFilter, signalFilter, biasFilter, gemFilter, layoutMode]);

  const watchlistSet = React.useMemo(() => new Set(watchlistSymbols), [watchlistSymbols]);

  const allRows = React.useMemo(() => {
    const ordered = prioritizeAssetsForCountry(marketAssets, preferredCountry);
    return buildScreenerDataset(ordered, baseCurrency);
  }, [marketAssets, preferredCountry, baseCurrency]);

  const breadth = React.useMemo(() => summarizeMarketBreadth(allRows), [allRows]);
  const gemSummary = React.useMemo(() => summarizeGemBadges(allRows), [allRows]);
  const categorySummaries = React.useMemo(
    () => summarizeByAssetCategory(allRows),
    [allRows]
  );

  const totalBuyReadyCount = breadth.strongBuyCount + breadth.buyCount;
  const totalDipDcaCount = React.useMemo(
    () => allRows.filter((r) => r.longTermDca.isContrarianDipOpportunity).length,
    [allRows]
  );

  const filteredRows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allRows.filter((row) => {
      if (categoryFilter !== 'ALL' && row.assetClass !== categoryFilter) return false;
      if (signalFilter === 'STRONG BUY' && row.signal !== 'STRONG BUY') return false;
      if (signalFilter === 'BUY_ALL' && !row.isBuyReady) return false;
      if (signalFilter === 'DIP_DCA' && !row.longTermDca.isContrarianDipOpportunity) return false;
      if (signalFilter === 'HOLD' && row.signal !== 'HOLD') return false;
      if (signalFilter === 'SELL_ALL' && row.signal !== 'SELL' && row.signal !== 'STRONG SELL')
        return false;

      if (biasFilter === 'WATCHLIST' && !watchlistSet.has(row.symbol)) return false;
      if (
        biasFilter !== 'ALL' &&
        biasFilter !== 'WATCHLIST' &&
        row.bias !== biasFilter
      ) {
        return false;
      }

      if (gemFilter === 'ANY_GEM' && !row.isGemAsset) return false;
      if (
        gemFilter !== 'ALL' &&
        gemFilter !== 'ANY_GEM' &&
        !row.gemBadges.some((b) => b.id === gemFilter)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        row.symbol.toLowerCase().includes(q) ||
        row.name.toLowerCase().includes(q) ||
        row.exchange.toLowerCase().includes(q) ||
        row.region.toLowerCase().includes(q) ||
        row.signal.toLowerCase().includes(q) ||
        row.actionVerdict.toLowerCase().includes(q) ||
        row.bias.toLowerCase().includes(q) ||
        ASSET_CLASS_LABELS[row.assetClass].toLowerCase().includes(q) ||
        (q === 'gem' && row.isGemAsset) ||
        row.gemBadges.some((b) => b.label.toLowerCase().includes(q))
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'gems') {
        if (b.gemBadges.length !== a.gemBadges.length) {
          return b.gemBadges.length - a.gemBadges.length;
        }
        return b.bullishPct - a.bullishPct;
      }
      if (sortBy === 'ema') {
        return b.emaConvergence.emaSpreadPct - a.emaConvergence.emaSpreadPct;
      }
      if (sortBy === 'vp_corr') {
        return b.emaConvergence.volumePriceCorr - a.emaConvergence.volumePriceCorr;
      }
      if (sortBy === 'bullish') return b.bullishPct - a.bullishPct;
      if (sortBy === 'conviction') return b.convictionScore - a.convictionScore;
      if (sortBy === 'change24h') return b.change24h - a.change24h;
      if (sortBy === 'volatility') return a.volatility - b.volatility;
      return b.priceInBase - a.priceInBase;
    });
    return sortTableRows(sorted, colSort, {
      instrument: (r) => `${r.symbol} ${r.name}`,
      signal: (r) => r.convictionScore,
      bullish: (r) => r.bullishPct,
      price: (r) => r.priceInBase,
      change24h: (r) => r.change24h,
      rsi: (r) => r.rsi14,
      target: (r) => r.resistanceLevel,
    });
  }, [allRows, search, categoryFilter, signalFilter, biasFilter, gemFilter, sortBy, colSort, watchlistSet]);

  const screenerPreview = React.useMemo(
    () => slicePreviewItems(filteredRows, showAllRows, 6),
    [filteredRows, showAllRows]
  );

  const groupedFilteredCategories = React.useMemo(() => {
    const sourceRows = screenerPreview.visibleItems;
    return ALL_ASSET_CATEGORIES.map((category) => {
      const rows = sourceRows.filter((r) => r.assetClass === category);
      const buyReadyCount = rows.filter((r) => r.isBuyReady).length;
      return {
        category,
        label: ASSET_CLASS_LABELS[category],
        rows,
        buyReadyCount,
      };
    }).filter((group) => group.rows.length > 0);
  }, [screenerPreview.visibleItems]);

  const toggleCompare = (symbol: string) => {
    setCompareSymbols((prev) => {
      if (prev.includes(symbol)) return prev.filter((s) => s !== symbol);
      if (prev.length >= 3) return [...prev.slice(1), symbol];
      return [...prev, symbol];
    });
  };

  const comparedRows = React.useMemo(
    () =>
      compareSymbols
        .map((sym) => allRows.find((r) => r.symbol === sym))
        .filter((r): r is AssetScreenerRow => Boolean(r)),
    [compareSymbols, allRows]
  );

  const renderAssetRow = (row: AssetScreenerRow) => {
    const isStarred = watchlistSet.has(row.symbol);
    const isCompared = compareSymbols.includes(row.symbol);
    return (
      <tr
        key={row.symbol}
        data-testid={`screener-row-${row.symbol}`}
        className="hover:bg-amber-500/5 dark:hover:bg-amber-400/5 transition-colors"
      >
        <td className="py-3 pr-3">
          <div className="flex items-start gap-2">
            <button
              type="button"
              onClick={() => onToggleWatchlist(row.symbol)}
              aria-label={
                isStarred
                  ? `Remove ${row.symbol} from watchlist`
                  : `Add ${row.symbol} to watchlist`
              }
              className="mt-0.5 text-slate-400 hover:text-amber-500 transition-colors shrink-0"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  isStarred
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onSelectAsset(row.asset, false)}
              className="text-left group min-w-0"
            >
              <p className="font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-[#F5D06F] transition-colors">
                {row.symbol}{' '}
                <span className="font-normal text-slate-600 dark:text-slate-300">
                  {row.name}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {ASSET_CLASS_LABELS[row.assetClass]} · {row.exchange} · {row.valuationMetric} · R:R{' '}
                {row.riskRewardRatio}x
              </p>
              <GemBadgeList
                badges={row.gemBadges}
                symbol={row.symbol}
                activeBadgeId={gemFilter}
              />
            </button>
          </div>
        </td>

        <td className="py-3 px-2.5 whitespace-nowrap">
          <p className={`text-xs tracking-wide ${getSignalStyles(row.signal)}`}>
            {row.signal}
          </p>
          <p className={`text-[11px] mt-0.5 ${getVerdictStyles(row.actionVerdict)}`}>
            ST: {row.actionVerdict} · {row.buyChecksPassed}/4
          </p>
          <p
            data-testid={`screener-dca-zone-${row.symbol}`}
            className={`text-[10px] font-semibold mt-0.5 ${
              row.longTermDca.zone === 'Deep Dip DCA Zone'
                ? 'text-sky-700 dark:text-sky-300'
                : row.longTermDca.zone === 'Pullback Value Zone'
                  ? 'text-indigo-700 dark:text-indigo-300'
                  : row.longTermDca.zone === 'Extended — Pace Entries'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300'
            }`}
          >
            LT: {row.longTermDca.zone}
            {row.longTermDca.drawdownFromPeakPct <= -5
              ? ` (${row.longTermDca.drawdownFromPeakPct.toFixed(0)}%)`
              : ''}
          </p>
        </td>

        <td className="py-3 px-2 w-32">
          <div className="flex items-center justify-between text-[10px] font-mono-num font-semibold mb-1 whitespace-nowrap">
            <span className="text-emerald-700 dark:text-emerald-400">
              {row.bullishPct}% Bull
            </span>
            <span className="text-rose-700 dark:text-rose-400">
              {row.bearishPct}% Bear
            </span>
          </div>
          <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
            <div
              style={{ width: `${row.bullishPct}%` }}
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-300"
            />
            <div
              style={{ width: `${row.bearishPct}%` }}
              className="h-full bg-gradient-to-r from-rose-500 to-red-600"
            />
          </div>
        </td>

        <td className="py-3 px-2 text-right font-mono-num whitespace-nowrap">
          <p className="font-bold text-slate-900 dark:text-white">
            {formatMoney(row.priceInBase, baseCurrency)}
          </p>
          {row.nativeCurrency !== baseCurrency && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {formatMoney(row.nativePrice, row.nativeCurrency)}
            </p>
          )}
        </td>

        <td className="py-3 px-2 text-right font-mono-num whitespace-nowrap">
          <span
            className={`inline-flex items-center gap-0.5 font-semibold ${
              row.change24h >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {row.change24h >= 0 ? (
              <ArrowUpRight className="w-3 h-3" />
            ) : (
              <ArrowDownRight className="w-3 h-3" />
            )}
            {row.change24h >= 0 ? '+' : ''}
            {row.change24h.toFixed(2)}%
          </span>
        </td>

        <td
          data-testid={`screener-metrics-${row.symbol}`}
          className="py-3 px-2 text-right whitespace-nowrap"
          title={`EMA Convergence: ${row.emaConvergence.emaConvergenceLabel} (${row.emaConvergence.emaSpreadPct >= 0 ? '+' : ''}${row.emaConvergence.emaSpreadPct}%) · Volume-Price Corr: r=${row.emaConvergence.volumePriceCorr >= 0 ? '+' : ''}${row.emaConvergence.volumePriceCorr.toFixed(2)} (${row.emaConvergence.volumePriceLabel})`}
        >
          <p className="font-mono-num text-[11px] font-semibold text-slate-900 dark:text-slate-100">
            RSI {row.rsi14}{' '}
            <span className="text-slate-400 dark:text-slate-500">·</span>{' '}
            <span
              className={
                row.emaConvergence.emaSpreadPct >= 0.35
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : row.emaConvergence.emaSpreadPct <= -0.35
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-300'
              }
            >
              EMA {row.emaConvergence.emaSpreadPct >= 0 ? '+' : ''}
              {row.emaConvergence.emaSpreadPct.toFixed(1)}%
            </span>
          </p>
          <p className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
            <span
              className={
                row.emaConvergence.volumePriceCorr >= 0.3
                  ? 'text-sky-700 dark:text-sky-300 font-semibold'
                  : row.emaConvergence.volumePriceCorr <= -0.2
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : ''
              }
            >
              VP r {row.emaConvergence.volumePriceCorr >= 0 ? '+' : ''}
              {row.emaConvergence.volumePriceCorr.toFixed(2)}
            </span>{' '}
            · {row.trend50vs200}
          </p>
        </td>

        <td className="py-3 px-2 text-right font-mono-num whitespace-nowrap">
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
            T: {formatMoney(row.resistanceLevel, baseCurrency)}
          </p>
          <p className="text-[10px] text-rose-600 dark:text-rose-400">
            S: {formatMoney(row.supportLevel, baseCurrency)}
          </p>
        </td>

        <td className="py-3 pl-2 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectAsset(row.asset, false)}
              className="h-7 px-2 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <BarChart3 className="w-3 h-3" />
              Chart
            </button>
            <button
              type="button"
              onClick={() => toggleCompare(row.symbol)}
              aria-pressed={isCompared}
              title="Compare side-by-side"
              className={`h-7 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
                isCompared
                  ? 'border-sky-400 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isCompared ? 'Added' : 'Compare'}
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenExternalInApp(row.dataSourceUrl, `${row.symbol} · ${row.dataSourceLabel}`)
              }
              title={`Open ${row.dataSourceLabel} in app`}
              className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Globe2 className="w-3 h-3" />
              Source
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <section
      data-testid="screener-signal-board"
      aria-label="All-Categories Buy and Sell Signal Screener"
      className="gem-gold-section rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header with Global Financial Skyline Editorial Backdrop */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-[#080E1E] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <img
          src={BRAND_VISUAL_ASSETS.globalMarketsBanner}
          alt="Global Financial Markets Twilight Panorama"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#070B16]/94 via-[#0A1328]/86 to-[#080E1E]/68 pointer-events-none"
        />

        <div className="relative z-10 min-w-0">
          <div className="flex items-center gap-2">
            <Gem className="w-4 h-4 text-[#F5D06F] shrink-0" />
            <h2 className="font-display text-lg font-extrabold text-[#FDE68A]">
              All-Categories Buy / Sell Screener &amp; Dip DCA Identifier
            </h2>
          </div>
          <p className="text-xs text-slate-200 mt-1">
            {allRows.length} assets across all 6 categories ·{' '}
            <strong className="text-[#FDE68A]">
              {gemSummary.totalGemAssets} Tagged Gems
            </strong>{' '}
            ·{' '}
            <strong className="text-emerald-300">
              {totalBuyReadyCount} Short-Term Buy-Ready
            </strong>{' '}
            ·{' '}
            <strong className="text-sky-300">
              {totalDipDcaCount} Long-Term Dip DCA Value
            </strong>
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="toggle-buy-ready-only"
            onClick={() =>
              setSignalFilter((prev) => (prev === 'BUY_ALL' ? 'ALL' : 'BUY_ALL'))
            }
            className={`h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              signalFilter === 'BUY_ALL'
                ? 'bg-[#0D6E4F] text-white'
                : 'border border-emerald-400/50 bg-[#0B1728]/85 hover:bg-emerald-500/20 text-emerald-300'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {signalFilter === 'BUY_ALL'
              ? `Buy-Ready Only (${totalBuyReadyCount})`
              : `Buy-Ready (${totalBuyReadyCount})`}
          </button>

          <button
            type="button"
            data-testid="toggle-dip-dca-only"
            onClick={() =>
              setSignalFilter((prev) => (prev === 'DIP_DCA' ? 'ALL' : 'DIP_DCA'))
            }
            className={`h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              signalFilter === 'DIP_DCA'
                ? 'bg-sky-600 text-white'
                : 'border border-sky-400/50 bg-[#0B1728]/85 hover:bg-sky-500/20 text-sky-300'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            {signalFilter === 'DIP_DCA'
              ? `Dip DCA Only (${totalDipDcaCount})`
              : `Dip DCA (${totalDipDcaCount})`}
          </button>

          <button
            type="button"
            data-testid="screener-export-csv-btn"
            onClick={() => onQuickCsvExport(search)}
            className="h-9 px-2.5 rounded-xl border border-amber-400/45 bg-[#0D1529]/85 hover:bg-amber-500/20 text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            data-testid="screener-export-pdf-btn"
            onClick={() => onQuickPdfExport(search)}
            className="h-9 px-2.5 rounded-xl gem-gold-cta text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => onOpenExportModal(search)}
            className="h-9 px-2.5 rounded-xl border border-slate-600 bg-[#0D1529]/85 hover:bg-[#1A2642] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Formats
          </button>
        </div>
      </div>

      {/* How to Identify Which Assets to Buy — Transparent 4-Point Rule Guide */}
      <div
        data-testid="how-to-identify-buy-guide"
        className="rounded-xl bg-white/80 dark:bg-[#0B1222]/90 border border-slate-200/90 dark:border-slate-800 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-amber-600 dark:text-[#F5D06F] shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              How to Identify Which Assets to Buy (4-Point Verification Rule)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowHowToGuide((v) => !v)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            {showHowToGuide ? 'Hide Guide' : 'Show Guide'}
          </button>
        </div>

        {showHowToGuide && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-800">
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                1. Check Signal &amp; Bullish %
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Look for <strong className="text-slate-900 dark:text-white">STRONG BUY (≥76% Bull)</strong> or{' '}
                <strong className="text-slate-900 dark:text-white">BUY (60–75% Bull)</strong>. Green bar dominates red.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                2. Confirm Healthy RSI (40–72)
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                RSI between <strong className="font-mono-num text-slate-900 dark:text-white">40 and 72</strong> shows steady buying demand without overbought exhaustion.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                3. Verify Uptrend &amp; R:R ≥ 1.5x
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Prefer <strong className="text-slate-900 dark:text-white">Golden Cross</strong> or{' '}
                <strong className="text-slate-900 dark:text-white">Above 50DMA</strong> with Target (T) upside ≥ 1.5x Support (S) risk.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-sky-700 dark:text-sky-300">
                4. Short-Term Trend vs. Long-Term Dip DCA
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="text-emerald-700 dark:text-emerald-400">BUY NOW</strong> = trend entry;{' '}
                <strong className="text-rose-700 dark:text-rose-400">AVOID</strong> +{' '}
                <strong className="text-sky-700 dark:text-sky-300">Deep Dip DCA</strong> = skip lump-sum, split long-term SIP across 4–5 small dips.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* All 6 Asset Categories Overview Strip */}
      <div data-testid="all-categories-strip" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5D06F]" />
            All 6 Asset Categories — Click Any Category to Filter
          </div>
          {categoryFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className="text-xs font-semibold text-amber-700 dark:text-[#F5D06F] hover:underline"
            >
              Show All 6 Categories ({allRows.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {categorySummaries.map((cat) => {
            const isSelected = categoryFilter === cat.category;
            return (
              <button
                key={cat.category}
                type="button"
                data-testid={`category-card-${cat.category}`}
                aria-pressed={isSelected}
                onClick={() =>
                  setCategoryFilter((prev) =>
                    prev === cat.category ? 'ALL' : cat.category
                  )
                }
                className={`text-left p-3 rounded-xl border transition-all ${
                  isSelected
                    ? 'bg-amber-500/15 dark:bg-amber-500/15 border-amber-500 dark:border-[#F5D06F] ring-1 ring-amber-400/50'
                    : 'bg-white/85 dark:bg-[#0B1222]/90 border-slate-200 dark:border-slate-800 hover:border-amber-400/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {cat.label}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                    {cat.totalCount}
                  </span>
                </div>
                <p className="text-xs font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1">
                  {cat.buyReadyCount} Buy Ready
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {cat.topBuyPick
                    ? `Top: ${cat.topBuyPick.symbol} (${cat.topBuyPick.bullishPct}% Bull)`
                    : `${cat.holdCount} Hold · ${cat.avoidCount} Avoid`}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bullish vs Bearish Market Breadth Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pb-5 border-b border-slate-200/70 dark:border-slate-800">
        <div className="lg:col-span-7 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
              <TrendingUp className="w-3.5 h-3.5" />
              Bullish: {breadth.bullishCount} ({breadth.bullishSharePct}%)
            </span>
            <span className="text-[11px] font-semibold text-amber-700 dark:text-[#F5D06F]">
              {breadth.regime}
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-400">
              Bearish: {breadth.bearishCount} ({breadth.bearishSharePct}%)
              <TrendingDown className="w-3.5 h-3.5" />
            </span>
          </div>
          <div
            className="h-3 w-full rounded-full overflow-hidden flex bg-slate-200/80 dark:bg-slate-800"
            role="img"
            aria-label={`Market breadth: ${breadth.bullishSharePct}% bullish, ${breadth.bearishSharePct}% bearish`}
          >
            <div
              style={{ width: `${breadth.bullishSharePct}%` }}
              className="h-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300 transition-all"
            />
            <div
              style={{
                width: `${Math.max(0, 100 - breadth.bullishSharePct - breadth.bearishSharePct)}%`,
              }}
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all"
            />
            <div
              style={{ width: `${breadth.bearishSharePct}%` }}
              className="h-full bg-gradient-to-r from-rose-500 to-red-600 transition-all"
            />
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-4 gap-2 text-center">
          <button
            type="button"
            onClick={() =>
              setSignalFilter((prev) => (prev === 'STRONG BUY' ? 'ALL' : 'STRONG BUY'))
            }
            className={`p-2.5 rounded-xl border transition-colors ${
              signalFilter === 'STRONG BUY'
                ? 'bg-emerald-500/25 border-emerald-400'
                : 'bg-emerald-500/10 border-emerald-500/25 hover:bg-emerald-500/15'
            }`}
          >
            <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              Strong Buy
            </p>
            <p className="text-base font-extrabold font-mono-num text-emerald-700 dark:text-emerald-300 mt-0.5">
              {breadth.strongBuyCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() =>
              setSignalFilter((prev) => (prev === 'BUY_ALL' ? 'ALL' : 'BUY_ALL'))
            }
            className={`p-2.5 rounded-xl border transition-colors ${
              signalFilter === 'BUY_ALL'
                ? 'bg-teal-500/25 border-teal-400'
                : 'bg-teal-500/10 border-teal-500/25 hover:bg-teal-500/15'
            }`}
          >
            <p className="text-[10px] font-semibold text-teal-700 dark:text-teal-300">
              All Buy
            </p>
            <p className="text-base font-extrabold font-mono-num text-teal-700 dark:text-teal-300 mt-0.5">
              {totalBuyReadyCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() =>
              setSignalFilter((prev) => (prev === 'HOLD' ? 'ALL' : 'HOLD'))
            }
            className={`p-2.5 rounded-xl border transition-colors ${
              signalFilter === 'HOLD'
                ? 'bg-amber-500/25 border-amber-400'
                : 'bg-amber-500/10 border-amber-500/25 hover:bg-amber-500/15'
            }`}
          >
            <p className="text-[10px] font-semibold text-amber-700 dark:text-[#F5D06F]">
              Hold
            </p>
            <p className="text-base font-extrabold font-mono-num text-amber-700 dark:text-[#F5D06F] mt-0.5">
              {breadth.holdCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() =>
              setSignalFilter((prev) => (prev === 'SELL_ALL' ? 'ALL' : 'SELL_ALL'))
            }
            className={`p-2.5 rounded-xl border transition-colors ${
              signalFilter === 'SELL_ALL'
                ? 'bg-rose-500/25 border-rose-400'
                : 'bg-rose-500/10 border-rose-500/25 hover:bg-rose-500/15'
            }`}
          >
            <p className="text-[10px] font-semibold text-rose-700 dark:text-rose-300">
              Sell / Avoid
            </p>
            <p className="text-base font-extrabold font-mono-num text-rose-700 dark:text-rose-300 mt-0.5">
              {breadth.sellCount}
            </p>
          </button>
        </div>
      </div>

      {/* Technical Gem Badge Filter Strip */}
      <div
        data-testid="screener-gem-filter-bar"
        className="flex flex-col gap-2 p-3 rounded-xl bg-slate-50/90 dark:bg-[#0A1123] border border-slate-200/80 dark:border-slate-800"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-[#FDE68A] mr-1 whitespace-nowrap">
            <Gem className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5D06F]" />
            Gem Badges:
          </span>

          <button
            type="button"
            data-testid="gem-filter-any"
            aria-pressed={gemFilter === 'ANY_GEM'}
            onClick={() =>
              setGemFilter((prev) => (prev === 'ANY_GEM' ? 'ALL' : 'ANY_GEM'))
            }
            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              gemFilter === 'ANY_GEM'
                ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                : 'bg-white dark:bg-[#0D162B] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-400/60'
            }`}
          >
            All Gems
            <span className="font-mono-num text-[11px] opacity-85">
              ({gemSummary.totalGemAssets})
            </span>
          </button>

          {(
            [
              ['undervalued', gemSummary.undervaluedCount],
              ['high_growth', gemSummary.highGrowthCount],
              ['momentum', gemSummary.momentumCount],
              ['breakout', gemSummary.breakoutCount],
            ] as const
          ).map(([id, count]) => {
            const def = GEM_BADGE_DEFINITIONS[id];
            const meta = getGemBadgeMeta(id);
            const Icon = meta.Icon;
            const isActive = gemFilter === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`gem-filter-${id}`}
                aria-pressed={isActive}
                title={def.criteriaRule}
                onClick={() => setGemFilter((prev) => (prev === id ? 'ALL' : id))}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? meta.activeButtonClasses : meta.idleButtonClasses
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{def.label}</span>
                <span className="font-mono-num text-[11px] opacity-85">({count})</span>
              </button>
            );
          })}

          {gemFilter !== 'ALL' && (
            <button
              type="button"
              data-testid="gem-filter-clear"
              onClick={() => setGemFilter('ALL')}
              className="h-8 px-2 text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white whitespace-nowrap"
            >
              Show All
            </button>
          )}
        </div>

        <p
          data-testid="gem-filter-criteria-note"
          className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug"
        >
          {gemFilter !== 'ALL' && gemFilter !== 'ANY_GEM'
            ? `${GEM_BADGE_DEFINITIONS[gemFilter].label}: ${GEM_BADGE_DEFINITIONS[gemFilter].criteriaRule}`
            : 'Dynamically assigned from live RSI(14), EMA convergence spread, and volume-price correlation (r) — hover any badge for exact readings.'}
        </p>
      </div>

      {/* Search, Layout Toggle, Signal Filters, Bias Filters & Sort */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[240px] max-w-xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="screener-search-input" className="sr-only">
              Search assets, gem badges, categories, signals, or exchanges
            </label>
            <input
              id="screener-search-input"
              data-testid="screener-search-input"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticker, Undervalued, High Momentum, High Growth, NSE..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            />
          </div>

          <select
            aria-label="Sort screener assets"
            data-testid="screener-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0"
          >
            <option value="bullish">Sort: Bullish %</option>
            <option value="gems">Sort: Most Gem Badges</option>
            <option value="ema">Sort: EMA Convergence</option>
            <option value="vp_corr">Sort: Vol-Price Corr (r)</option>
            <option value="conviction">Sort: Conviction</option>
            <option value="change24h">Sort: 24h Momentum</option>
            <option value="volatility">Sort: Lowest Vol</option>
            <option value="price">Sort: Price</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Grouped by Category vs Flat Ranked Table */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#131C31] rounded-xl">
            <button
              type="button"
              data-testid="layout-by-category-btn"
              onClick={() => setLayoutMode('by_category')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                layoutMode === 'by_category'
                  ? 'bg-white dark:bg-[#223050] text-slate-900 dark:text-[#FDE68A] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              By Category (6)
            </button>
            <button
              type="button"
              data-testid="layout-flat-table-btn"
              onClick={() => setLayoutMode('flat_table')}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                layoutMode === 'flat_table'
                  ? 'bg-white dark:bg-[#223050] text-slate-900 dark:text-[#FDE68A] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Ranked ({filteredRows.length})
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#131C31] rounded-xl overflow-x-auto">
            {(
              [
                ['ALL', 'All'],
                ['STRONG BUY', 'Strong Buy'],
                ['BUY_ALL', 'Buy'],
                ['HOLD', 'Hold'],
                ['SELL_ALL', 'Sell'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSignalFilter(key)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  signalFilter === key
                    ? 'bg-white dark:bg-[#223050] text-slate-900 dark:text-[#FDE68A] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#131C31] rounded-xl overflow-x-auto">
            {(
              [
                ['ALL', 'All Bias'],
                ['Bullish', 'Bullish'],
                ['Bearish', 'Bearish'],
                ['WATCHLIST', `Watchlist (${watchlistSymbols.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBiasFilter(key)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  biasFilter === key
                    ? 'bg-white dark:bg-[#223050] text-slate-900 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Optional Side-by-Side Comparison Tray (Up to 3 Assets) */}
      {comparedRows.length > 0 && (
        <div
          data-testid="screener-compare-tray"
          className="p-4 rounded-xl gem-sapphire-section"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-sky-200">
              <Scale className="w-3.5 h-3.5 text-sky-500" />
              Side-by-Side Asset Comparison ({comparedRows.length}/3)
            </div>
            <button
              type="button"
              onClick={() => setCompareSymbols([])}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-300 inline-flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              Clear
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {comparedRows.map((r) => (
              <div
                key={r.symbol}
                className="p-3 rounded-xl bg-white/85 dark:bg-[#0B1222]/90 border border-slate-200/80 dark:border-slate-700/80 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                    {r.symbol} · {ASSET_CLASS_LABELS[r.assetClass]}
                  </span>
                  <span className={getSignalStyles(r.signal)}>{r.signal}</span>
                </div>
                <GemBadgeList badges={r.gemBadges} symbol={`compare-${r.symbol}`} compact />
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Buy Checklist</span>
                  <span className={getVerdictStyles(r.actionVerdict)}>
                    {r.actionVerdict} ({r.buyChecksPassed}/4)
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Price ({baseCurrency})</span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                    {formatMoney(r.priceInBase, baseCurrency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Bull / Bear Split</span>
                  <span className="font-mono-num font-semibold">
                    <span className="text-emerald-600 dark:text-emerald-400">{r.bullishPct}%</span>
                    {' / '}
                    <span className="text-rose-600 dark:text-rose-400">{r.bearishPct}%</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>RSI(14) · R:R · Vol</span>
                  <span className="font-mono-num">
                    {r.rsi14} · {r.riskRewardRatio}x · {r.volatility}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>EMA Conv · Vol-Price r</span>
                  <span className="font-mono-num">
                    {r.emaConvergence.emaSpreadPct >= 0 ? '+' : ''}
                    {r.emaConvergence.emaSpreadPct.toFixed(1)}% ·{' '}
                    {r.emaConvergence.volumePriceCorr >= 0 ? '+' : ''}
                    {r.emaConvergence.volumePriceCorr.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Screener Data Table — Grouped by All 6 Categories OR Flat Ranked Table */}
      <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
        <table className="w-full text-left border-collapse min-w-[880px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <SortableTh label="Instrument & Category" sortKey="instrument" sort={colSort} onSort={onSortCol} defaultDir="asc" className="py-2.5 pr-2 min-w-[235px]" testId="screener-sort-instrument" />
              <SortableTh label="Buy Signal & 4-Point Check" sortKey="signal" sort={colSort} onSort={onSortCol} className="py-2.5 px-2" />
              <SortableTh label="Bull vs. Bear" sortKey="bullish" sort={colSort} onSort={onSortCol} className="py-2.5 px-2 w-32" />
              <SortableTh label={`Price (${baseCurrency})`} sortKey="price" sort={colSort} onSort={onSortCol} align="right" className="py-2.5 px-2 text-right" testId="screener-sort-price" />
              <SortableTh label="24h" sortKey="change24h" sort={colSort} onSort={onSortCol} align="right" className="py-2.5 px-2 text-right" />
              <SortableTh label="RSI / EMA / Vol-Price" sortKey="rsi" sort={colSort} onSort={onSortCol} defaultDir="asc" align="right" className="py-2.5 px-2 text-right" />
              <SortableTh label="Target / Support" sortKey="target" sort={colSort} onSort={onSortCol} align="right" className="py-2.5 px-2 text-right" />
              <th className="py-2.5 pl-2 text-right">Explore</th>
            </tr>
          </thead>

          {filteredRows.length === 0 ? (
            <tbody>
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                  No assets matched your filters. Try selecting All Categories or clearing the search box.
                </td>
              </tr>
            </tbody>
          ) : layoutMode === 'by_category' ? (
            groupedFilteredCategories.map((group) => (
              <tbody
                key={group.category}
                data-testid={`screener-category-group-${group.category}`}
                className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs"
              >
                <tr className="bg-slate-100/80 dark:bg-[#111A30] border-y border-slate-200/80 dark:border-slate-800">
                  <td colSpan={8} className="py-2 px-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-[#FDE68A]">
                        {group.label} · {group.rows.length} assets
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 font-mono-num">
                        {group.buyReadyCount} Buy-Ready ·{' '}
                        {group.rows.length - group.buyReadyCount} Hold / Avoid
                      </span>
                    </div>
                  </td>
                </tr>
                {group.rows.map((row) => renderAssetRow(row))}
              </tbody>
            ))
          ) : (
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {screenerPreview.visibleItems.map((row) => renderAssetRow(row))}
            </tbody>
          )}
        </table>
      </div>

      <ShowMoreAssetsButton
        totalCount={filteredRows.length}
        visibleCount={screenerPreview.visibleCount}
        defaultLimit={6}
        expanded={screenerPreview.isExpanded}
        onToggle={() => setShowAllRows((prev) => !prev)}
        nounPlural="assets"
        testId="screener-show-more-btn"
        accent="amber"
      />

      {/* Footer Summary */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">
          Showing {screenerPreview.visibleCount} of {filteredRows.length} matched assets ({allRows.length} total) across{' '}
          {categoryFilter === 'ALL' ? 'all 6 categories' : ASSET_CLASS_LABELS[categoryFilter]}
        </span>
        {(categoryFilter !== 'ALL' ||
          signalFilter !== 'ALL' ||
          biasFilter !== 'ALL' ||
          gemFilter !== 'ALL' ||
          search) && (
          <button
            type="button"
            data-testid="screener-reset-filters-btn"
            onClick={() => {
              setCategoryFilter('ALL');
              setSignalFilter('ALL');
              setBiasFilter('ALL');
              setGemFilter('ALL');
              setSearch('');
            }}
            className="font-semibold text-amber-700 dark:text-[#F5D06F] hover:underline"
          >
            Reset All Filters
          </button>
        )}
      </div>
    </section>
  );
};
