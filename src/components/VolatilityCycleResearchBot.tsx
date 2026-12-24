import React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  CalendarCheck2,
  ExternalLink,
  Flame,
  Gauge,
  Languages,
  Layers,
  LineChart as LineChartIcon,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import type { CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import {
  CYCLE_LANGUAGE_OPTIONS,
  NOV_2026_MACRO_SNAPSHOT,
  applyDailyLiveQuotes,
  buildCycleResearchUniverse,
  buildRollingMacroSnapshot,
  calculateWealthMultiplierProjection,
  getCycleLocalizedCopy,
  getLocalizedAssetVerdict,
  resolveDefaultCycleLanguage,
  runTwoYearCycleBacktest,
  toGlobalMarketAsset,
  type CapTier,
  type CycleBacktestPoint,
  type CycleLanguageMode,
  type CycleResearchAsset,
  type CycleZoneSignal,
  type DailyLiveQuoteItem,
  type MacroTimeframeWindow,
} from '../utils/cycleResearchBot';
import {
  APP_LANGUAGE_CHANGED_EVENT,
  loadSavedAppLanguage,
  saveAppLanguage,
} from '../utils/botHuntingStatus';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { slicePreviewItems } from '../utils/assetListPreview';

interface Props {
  marketAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  preferredCountry?: CountryCode;
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
  defaultSymbol?: string;
}

type CategoryFilter = 'crypto' | 'stocks' | 'all';
type CapTierFilter = 'all' | CapTier;

interface DailySyncState {
  refreshDate: string;
  refreshedAt: string;
  source: 'live' | 'verified_daily_baseline';
  quotesCount: number;
  quotes: Record<string, DailyLiveQuoteItem>;
}

const DAILY_SYNC_STORAGE_KEY = 'meridian_daily_cycle_gems_v1';

function formatCompactPrice(
  price: number,
  assetCurrency: CurrencyCode,
  baseCurrency: CurrencyCode
): string {
  const converted = convertCurrency(price, assetCurrency, baseCurrency);
  if (converted < 1) {
    const sym =
      baseCurrency === 'USD'
        ? '$'
        : baseCurrency === 'INR'
          ? '₹'
          : baseCurrency === 'EUR'
            ? '€'
            : baseCurrency === 'GBP'
              ? '£'
              : baseCurrency === 'JPY'
                ? '¥'
                : 'CHF ';
    return `${sym}${converted.toFixed(converted < 0.2 ? 3 : 2)}`;
  }
  return formatMoney(converted, baseCurrency, converted >= 10000);
}

function getSignalStyles(signal: CycleZoneSignal): {
  text: string;
  shortLabel: string;
} {
  switch (signal) {
    case 'DEEP BUY LOW':
      return {
        text: 'text-emerald-700 dark:text-emerald-400',
        shortLabel: 'Buy Low Zone',
      };
    case 'ACCUMULATE DIP':
      return {
        text: 'text-teal-700 dark:text-teal-300',
        shortLabel: 'Accumulate Dip',
      };
    case 'BULL LEADER (RIDE / BUY PULLBACK)':
      return {
        text: 'text-amber-800 dark:text-[#FDE68A]',
        shortLabel: 'Bull Leader',
      };
    case 'SELL HIGH ZONE':
      return {
        text: 'text-rose-700 dark:text-rose-400',
        shortLabel: 'Sell High Zone',
      };
    default:
      return {
        text: 'text-sky-700 dark:text-sky-300',
        shortLabel: 'Swing Watch',
      };
  }
}

function getCapTierLabel(tier: CapTier): string {
  if (tier === 'small') return 'Small-Cap Gem';
  if (tier === 'mid') return 'Mid-Cap';
  return 'Large-Cap';
}

function getCapTierTextClass(tier: CapTier): string {
  if (tier === 'small') return 'text-fuchsia-700 dark:text-fuchsia-300';
  if (tier === 'mid') return 'text-sky-700 dark:text-sky-300';
  return 'text-amber-800 dark:text-[#FDE68A]';
}

interface MarkerDotProps {
  cx?: number;
  cy?: number;
  payload?: CycleBacktestPoint;
}

const CyclePivotDot: React.FC<MarkerDotProps> = ({ cx, cy, payload }) => {
  if (
    typeof cx !== 'number' ||
    typeof cy !== 'number' ||
    !Number.isFinite(cx) ||
    !Number.isFinite(cy) ||
    !payload?.marker
  ) {
    return null;
  }

  const isBuy = payload.marker === 'BUY_LOW';
  const fill = isBuy ? '#10B981' : '#EF4444';
  const label = isBuy ? 'BUY' : 'SELL';
  const labelY = isBuy ? cy + 16 : cy - 10;

  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={5.5}
        fill={fill}
        stroke="#0B1224"
        strokeWidth={1.8}
      />
      <text
        x={cx}
        y={labelY}
        textAnchor="middle"
        fill={fill}
        fontSize={9}
        fontWeight={700}
        fontFamily="IBM Plex Mono, monospace"
      >
        {label}
      </text>
    </g>
  );
};

export const VolatilityCycleResearchBot: React.FC<Props> = ({
  marketAssets,
  baseCurrency,
  preferredCountry,
  onSelectAsset,
  defaultSymbol = 'SOL',
}) => {
  const [categoryFilter, setCategoryFilter] = React.useState<CategoryFilter>('all');
  const [capTierFilter, setCapTierFilter] = React.useState<CapTierFilter>('all');
  const [onlyOnceInLifetime, setOnlyOnceInLifetime] = React.useState<boolean>(false);
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [showAllSpotlight, setShowAllSpotlight] = React.useState<boolean>(false);
  const [showAllResearchRows, setShowAllResearchRows] = React.useState<boolean>(false);
  React.useEffect(() => {
    setShowAllResearchRows(false);
  }, [categoryFilter, capTierFilter, onlyOnceInLifetime, searchQuery]);
  const [language, setLanguage] = React.useState<CycleLanguageMode>(() =>
    loadSavedAppLanguage(preferredCountry)
  );
  React.useEffect(() => {
    const onLangChanged = (e: Event) => {
      const detail = (e as CustomEvent<CycleLanguageMode>).detail;
      if (detail) setLanguage(detail);
    };
    window.addEventListener(APP_LANGUAGE_CHANGED_EVENT, onLangChanged);
    return () => window.removeEventListener(APP_LANGUAGE_CHANGED_EVENT, onLangChanged);
  }, []);
  const [selectedSymbol, setSelectedSymbol] = React.useState<string>(defaultSymbol);
  const [stakeUsd, setStakeUsd] = React.useState<number>(1000);
  const [showEntryTargetLines, setShowEntryTargetLines] = React.useState<boolean>(true);
  const [isRefreshingDaily, setIsRefreshingDaily] = React.useState<boolean>(false);
  const [dailySync, setDailySync] = React.useState<DailySyncState>(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(DAILY_SYNC_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as DailySyncState;
          if (parsed && typeof parsed.refreshDate === 'string' && parsed.quotes) {
            return parsed;
          }
        }
      } catch {
        // Ignore storage read error
      }
    }
    return {
      refreshDate: today,
      refreshedAt: new Date().toISOString(),
      source: 'verified_daily_baseline',
      quotesCount: 0,
      quotes: {},
    };
  });

  const backtestRef = React.useRef<HTMLDivElement | null>(null);

  const fetchDailyGemRefresh = React.useCallback(async (force = false) => {
    setIsRefreshingDaily(true);
    try {
      const res = await fetch(
        force ? '/api/bot/daily-cycle-gems?forceRefresh=1' : '/api/bot/daily-cycle-gems'
      );
      if (res.ok) {
        const data = (await res.json()) as {
          refreshDate?: string;
          refreshedAt?: string;
          source?: 'live' | 'verified_daily_baseline';
          quotesCount?: number;
          quotes?: Record<string, DailyLiveQuoteItem>;
        };
        const nextState: DailySyncState = {
          refreshDate: data.refreshDate || new Date().toISOString().slice(0, 10),
          refreshedAt: data.refreshedAt || new Date().toISOString(),
          source: data.source === 'live' ? 'live' : 'verified_daily_baseline',
          quotesCount: Number(data.quotesCount || 0),
          quotes: data.quotes && typeof data.quotes === 'object' ? data.quotes : {},
        };
        setDailySync(nextState);
        try {
          window.localStorage.setItem(DAILY_SYNC_STORAGE_KEY, JSON.stringify(nextState));
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch {
      // Keep verified baseline smoothly without interrupting user flow
    } finally {
      setIsRefreshingDaily(false);
    }
  }, []);

  // Automatically trigger daily list refresh once per calendar day
  React.useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (dailySync.refreshDate !== today || dailySync.quotesCount === 0) {
      void fetchDailyGemRefresh(false);
    }
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const baseUniverse = React.useMemo(
    () => buildCycleResearchUniverse(marketAssets),
    [marketAssets]
  );

  const universe = React.useMemo(
    () => applyDailyLiveQuotes(baseUniverse, dailySync.quotes, NOV_2026_MACRO_SNAPSHOT),
    [baseUniverse, dailySync.quotes]
  );

  const cryptoAssets = React.useMemo(
    () => universe.filter((a) => a.category === 'crypto'),
    [universe]
  );

  const stockAssets = React.useMemo(
    () => universe.filter((a) => a.category === 'stocks'),
    [universe]
  );

  const onceInLifetimeGems = React.useMemo(() => {
    const scoped =
      categoryFilter === 'crypto'
        ? cryptoAssets
        : categoryFilter === 'stocks'
          ? stockAssets
          : universe;

    return [...scoped]
      .filter((a) => a.isOnceInLifetime)
      .sort((a, b) => {
        // Prioritize highest score, then Small/Mid multi-bagger convexity
        if (b.onceInLifetimeScore !== a.onceInLifetimeScore) {
          return b.onceInLifetimeScore - a.onceInLifetimeScore;
        }
        return b.potentialSwingUpsidePct - a.potentialSwingUpsidePct;
      });
  }, [categoryFilter, cryptoAssets, stockAssets, universe]);

  const spotlightGems = React.useMemo(() => {
    // Ensure a balanced showcase across Small-Cap, Mid-Cap, and Large-Cap gems
    const smalls = onceInLifetimeGems.filter((g) => g.capTier === 'small').slice(0, 2);
    const mids = onceInLifetimeGems.filter((g) => g.capTier === 'mid').slice(0, 2);
    const larges = onceInLifetimeGems.filter((g) => g.capTier === 'large').slice(0, 2);
    const merged = [...smalls, ...mids, ...larges];
    if (merged.length < 6) {
      for (const item of onceInLifetimeGems) {
        if (!merged.some((m) => m.symbol === item.symbol) && merged.length < 6) {
          merged.push(item);
        }
      }
    }
    return merged.slice(0, 6);
  }, [onceInLifetimeGems]);

  const visibleAssets = React.useMemo(() => {
    let list =
      categoryFilter === 'crypto'
        ? cryptoAssets
        : categoryFilter === 'stocks'
          ? stockAssets
          : universe;

    if (capTierFilter !== 'all') {
      list = list.filter((a) => a.capTier === capTierFilter);
    }
    if (onlyOnceInLifetime) {
      list = list.filter((a) => a.isOnceInLifetime);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.sectorTag.toLowerCase().includes(q) ||
          a.capTier.toLowerCase().includes(q)
      );
    }
    return list;
  }, [
    categoryFilter,
    capTierFilter,
    onlyOnceInLifetime,
    searchQuery,
    cryptoAssets,
    stockAssets,
    universe,
  ]);

  const { sort: researchSort, onSort: onSortResearch } = useTableSort<
    'gem' | 'price' | 'ytd' | 'rsi' | 'upside' | 'score'
  >();

  const sortedVisibleAssets = React.useMemo(
    () =>
      sortTableRows(visibleAssets, researchSort, {
        gem: (a) => `${a.symbol} ${a.name}`,
        price: (a) => convertCurrency(a.currentPrice, a.currency, baseCurrency),
        ytd: (a) => a.ytdPct,
        rsi: (a) => a.weeklyRsi,
        upside: (a) => a.potentialSwingUpsidePct,
        score: (a) => a.onceInLifetimeScore,
      }),
    [visibleAssets, researchSort, baseCurrency]
  );

  const spotlightPreview = React.useMemo(
    () => slicePreviewItems(spotlightGems, showAllSpotlight, 3),
    [spotlightGems, showAllSpotlight]
  );

  const researchRowsPreview = React.useMemo(
    () => slicePreviewItems(sortedVisibleAssets, showAllResearchRows, 5),
    [sortedVisibleAssets, showAllResearchRows]
  );

  const selectedAsset: CycleResearchAsset = React.useMemo(() => {
    return (
      universe.find((a) => a.symbol === selectedSymbol) ??
      universe[0]
    );
  }, [universe, selectedSymbol]);

  const backtest = React.useMemo(
    () => runTwoYearCycleBacktest(selectedAsset),
    [selectedAsset]
  );

  const stakeInBaseCurrency = React.useMemo(
    () => convertCurrency(stakeUsd, 'USD', baseCurrency),
    [stakeUsd, baseCurrency]
  );

  const wealthProjection = React.useMemo(
    () => calculateWealthMultiplierProjection(selectedAsset, stakeInBaseCurrency),
    [selectedAsset, stakeInBaseCurrency]
  );

  const chartEntryTargetLevels = React.useMemo(() => {
    const prices = backtest.points.flatMap((p) => [p.price, p.ema200]).filter(Number.isFinite);
    const dataMin = prices.length ? Math.min(...prices) : selectedAsset.currentPrice * 0.6;
    const dataMax = prices.length ? Math.max(...prices) : selectedAsset.currentPrice * 1.4;
    const entryLow = selectedAsset.buyLowZone.low;
    const entryHigh = selectedAsset.buyLowZone.high;
    const entryMid = (entryLow + entryHigh) / 2;
    const t1 = selectedAsset.target1Price;
    const t2 = selectedAsset.target2Price;
    const sl = selectedAsset.stopLossPrice;

    // Show T2 on-chart when within 1.45x of historical high so the price wave stays well-proportioned
    const includeT2OnChart = t2 > t1 && t2 <= Math.max(dataMax, t1) * 1.45;
    const minVal = Math.min(dataMin, entryLow, sl);
    const maxVal = Math.max(dataMax, entryHigh, t1, includeT2OnChart ? t2 : t1);
    const rawSpan = Math.max(maxVal - minVal, maxVal * 0.1 || 1);
    const domainMin = Math.max(0, minVal - rawSpan * 0.1);
    const domainMax = maxVal + rawSpan * 0.12;
    const totalSpan = Math.max(domainMax - domainMin, 1e-6);

    const showT2Label = includeT2OnChart && Math.abs(t2 - t1) / totalSpan >= 0.11;
    const showSlLabel = Math.abs(t1 - sl) / totalSpan >= 0.12;
    const showEntryLabel = Math.abs(t1 - entryMid) / totalSpan >= 0.1;

    const fmtLevel = (val: number) => {
      const sym = selectedAsset.currency === 'INR' ? '₹' : '$';
      if (val >= 10000) return `${sym}${(val / 1000).toFixed(1)}k`;
      if (val >= 1000) return `${sym}${Math.round(val).toLocaleString('en-US')}`;
      if (val < 1) return `${sym}${val.toFixed(3)}`;
      if (val < 20) return `${sym}${val.toFixed(2)}`;
      return `${sym}${Math.round(val)}`;
    };

    return {
      entryLow,
      entryHigh,
      entryMid,
      t1,
      t2,
      sl,
      includeT2OnChart,
      showT2Label,
      showSlLabel,
      showEntryLabel,
      domain: [domainMin, domainMax] as [number, number],
      entryLabel: `Entry ${fmtLevel(entryLow)}–${fmtLevel(entryHigh)}`,
      entryShort: `Entry ${fmtLevel(entryMid)}`,
      t1Label: `T1 ${fmtLevel(t1)}`,
      t2Label: `T2 ${fmtLevel(t2)}`,
      slLabel: `SL ${fmtLevel(sl)}`,
    };
  }, [backtest.points, selectedAsset]);

  const bullLeadersAboveEma = React.useMemo(
    () => universe.filter((a) => a.ema200Status === 'above_leader'),
    [universe]
  );

  const deepDiscountBottoms = React.useMemo(
    () => universe.filter((a) => a.ema200Status === 'deep_discount'),
    [universe]
  );

  const oversoldAssets = React.useMemo(
    () => universe.filter((a) => a.dailyRsi <= 28),
    [universe]
  );

  const overboughtAssets = React.useMemo(
    () => universe.filter((a) => a.weeklyRsi >= 78),
    [universe]
  );

  const quickCompareSymbols = [
    'SOL',
    'PENDLE',
    'SUI',
    'TAO',
    'BTC',
    'HYPE',
    'CDSL.NS',
    'KPITTECH.NS',
    'DIXON.NS',
    'NVDA',
  ];

  const handleSelectForBacktest = (symbol: string, shouldScroll = false) => {
    setSelectedSymbol(symbol);
    if (shouldScroll) {
      backtestRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const [macroTimeframe, setMacroTimeframe] = React.useState<MacroTimeframeWindow>('30d');
  const macro = React.useMemo(
    () => buildRollingMacroSnapshot(macroTimeframe, universe),
    [macroTimeframe, universe]
  );
  const copy = React.useMemo(() => getCycleLocalizedCopy(language, macro), [language, macro]);
  const localizedVerdict = React.useMemo(
    () => getLocalizedAssetVerdict(selectedAsset, language),
    [selectedAsset, language]
  );
  const useHinglishTheory = language === 'hinglish' || language === 'hi' || language === 'mr';

  const countByCap = React.useMemo(() => {
    const base =
      categoryFilter === 'crypto'
        ? cryptoAssets
        : categoryFilter === 'stocks'
          ? stockAssets
          : universe;
    return {
      all: base.length,
      large: base.filter((a) => a.capTier === 'large').length,
      mid: base.filter((a) => a.capTier === 'mid').length,
      small: base.filter((a) => a.capTier === 'small').length,
    };
  }, [categoryFilter, cryptoAssets, stockAssets, universe]);

  const refreshedTimeFormatted = React.useMemo(() => {
    try {
      return new Date(dailySync.refreshedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Today';
    }
  }, [dailySync.refreshedAt]);

  return (
    <section
      aria-label="Price Prediction and Volatility Cycle Research Bot"
      data-testid="volatility-cycle-research-bot"
      className="gem-gold-section rounded-2xl p-4 sm:p-6 space-y-6"
    >
      {/* Top Header, Daily Refresh Engine & 7-Language Selector */}
      <div className="space-y-4 pb-5 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-amber-800 dark:text-[#FDE68A]">
                {copy.kicker}
              </span>
              <span aria-hidden="true">·</span>
              <span>{macro.asOfLabel}</span>
              <span aria-hidden="true">·</span>
              <span>USDT/USDC Excluded</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              {copy.heading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.subtitle}
            </p>
          </div>

          {/* Daily Refresh Bar + 7-Language Dropdown */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0A1124] border border-slate-200 dark:border-slate-800 text-xs">
              <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="leading-tight">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {copy.dailyRefreshLabel} · {dailySync.refreshDate}
                </p>
                <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                  {dailySync.source === 'live'
                    ? `${dailySync.quotesCount} live quotes · ${refreshedTimeFormatted}`
                    : `Verified 36-gem baseline · ${refreshedTimeFormatted}`}
                </p>
              </div>
              <button
                type="button"
                data-testid="cycle-daily-refresh-btn"
                disabled={isRefreshingDaily}
                onClick={() => void fetchDailyGemRefresh(true)}
                className="ml-1 h-7 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3 h-3 ${isRefreshingDaily ? 'animate-spin' : ''}`}
                />
                {isRefreshingDaily ? copy.refreshingLabel : copy.refreshBtnLabel}
              </button>
            </div>

            {/* All 7 App Languages Selector */}
            <label className="inline-flex items-center gap-1.5 px-2.5 h-10 rounded-xl bg-white dark:bg-[#0A1124] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
              <Languages className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="sr-only">Select research language</span>
              <select
                aria-label="Research language"
                data-testid="cycle-language-select"
                value={language}
                onChange={(e) => {
                  const next = e.target.value as CycleLanguageMode;
                  setLanguage(next);
                  saveAppLanguage(next);
                }}
                className="bg-transparent text-xs font-semibold text-slate-900 dark:text-white focus:outline-none pr-1 cursor-pointer"
              >
                {CYCLE_LANGUAGE_OPTIONS.map((opt) => (
                  <option
                    key={opt.code}
                    value={opt.code}
                    className="bg-white dark:bg-[#0B1224] text-slate-900 dark:text-white"
                  >
                    {opt.nativeLabel} ({opt.englishName})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Category + Small/Mid/Large Cap Tier + Once-in-a-Lifetime Controls */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Asset Class Switcher */}
            <div
              role="group"
              aria-label="Asset class filter"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0A1124] border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
            >
              {(
                [
                  ['all', `${copy.categoryLabels.all} (${universe.length})`],
                  ['crypto', `${copy.categoryLabels.crypto} (${cryptoAssets.length})`],
                  ['stocks', `${copy.categoryLabels.stocks} (${stockAssets.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  data-testid={`cycle-filter-${key}`}
                  aria-pressed={categoryFilter === key}
                  onClick={() => setCategoryFilter(key)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === key
                      ? 'bg-white dark:bg-[#17223B] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Small, Mid, Large Cap Tier Filter */}
            <div
              role="group"
              aria-label="Market cap tier filter"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0A1124] border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
            >
              {(['all', 'large', 'mid', 'small'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  data-testid={`cycle-cap-${tier}`}
                  aria-pressed={capTierFilter === tier}
                  onClick={() => setCapTierFilter(tier)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    capTierFilter === tier
                      ? tier === 'small'
                        ? 'bg-fuchsia-600 text-white'
                        : 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {copy.capTierLabels[tier]} ({countByCap[tier]})
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="cycle-once-in-lifetime-toggle"
              aria-pressed={onlyOnceInLifetime}
              onClick={() => setOnlyOnceInLifetime((prev) => !prev)}
              className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                onlyOnceInLifetime
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-white dark:bg-[#0A1124] border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {copy.onlyGemsFilterLabel} ({onceInLifetimeGems.length})
            </button>

            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search gems"
                data-testid="cycle-gem-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-white dark:bg-[#0A1124] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Rolling Timeframe Window Selector (Last 30D / 90D / 1Y) + 4-Indicator Macro Regime KPI Strip */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            Rolling Window:{' '}
            <strong className="text-slate-800 dark:text-slate-200">{macro.windowRangeLabel}</strong>
          </div>
          <div
            role="group"
            aria-label="Macro rolling timeframe window"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0A1124] border border-slate-200 dark:border-slate-800"
          >
            {(
              [
                ['30d', 'Last 30D'],
                ['90d', 'Last 90D'],
                ['1y', 'Last 1Y'],
              ] as const
            ).map(([win, label]) => (
              <button
                key={win}
                type="button"
                data-testid={`cycle-macro-window-${win}`}
                aria-pressed={macroTimeframe === win}
                onClick={() => setMacroTimeframe(win)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  macroTimeframe === win
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">BTC Dominance (BTC.D)</span>
              <Layers className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <p className="font-mono-num text-base sm:text-xl font-bold text-slate-900 dark:text-white mt-1 whitespace-nowrap">
              {macro.btcDominancePct}%
            </p>
            <p className="text-[11px] text-amber-700 dark:text-[#FDE68A] font-medium mt-0.5 truncate">
              Stage {macro.activeRotationStage} · Large → Mid → Small
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">Fear &amp; Greed Index</span>
              <Gauge className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            </div>
            <p className="font-mono-num text-base sm:text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-1 whitespace-nowrap">
              {macro.fearGreedIndex} / 100
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
              {macro.fearGreedLabel} · Whale Buy Zone
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">Once-in-a-Lifetime Gems</span>
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-500 shrink-0" />
            </div>
            <p
              data-testid="once-in-lifetime-count"
              className="font-mono-num text-base sm:text-xl font-bold text-fuchsia-700 dark:text-fuchsia-300 mt-1 whitespace-nowrap"
            >
              {onceInLifetimeGems.length} Flagged
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium mt-0.5 truncate">
              Up to 6x–10x Asymmetry Active
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">200-Day EMA Split</span>
              <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <p className="font-mono-num text-xs sm:text-lg font-bold text-slate-900 dark:text-white mt-1 whitespace-nowrap">
              {bullLeadersAboveEma.length} Leader · {deepDiscountBottoms.length} Dip
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
              {macro.predictionMarketBearishPct}% Bearish Crowd Reversal
            </p>
          </div>
        </div>
      </div>

      {/* Localized Rolling Macro Brief */}
      <p
        data-testid="cycle-macro-brief"
        className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed px-4 py-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800"
      >
        <strong className="text-slate-900 dark:text-[#FDE68A]">{copy.macroLabel}</strong>{' '}
        {copy.macroBrief}
      </p>

      {/* Flagship "Once-in-a-Lifetime Opportunities & Multi-Bagger Gems" Spotlight Deck */}
      {spotlightGems.length > 0 && (
        <div
          data-testid="once-in-lifetime-spotlight"
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{copy.onceInLifetimeBadge} Engine · Score ≥ 84/100</span>
              </div>
              <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {copy.onceInLifetimeTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {copy.onceInLifetimeSubtitle}
              </p>
            </div>
            <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
              Balanced: Small · Mid · Large Caps
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {spotlightPreview.visibleItems.map((gem) => {
              const isSelected = selectedAsset.symbol === gem.symbol;
              return (
                <article
                  key={`spotlight-${gem.symbol}`}
                  data-testid={`spotlight-gem-${gem.symbol}`}
                  className={`p-4 rounded-xl bg-white dark:bg-[#0B1224] border transition-colors flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-amber-500/70'
                      : 'border-slate-200 dark:border-slate-800 hover:border-amber-500/40'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                          <span className={`whitespace-nowrap shrink-0 ${getCapTierTextClass(gem.capTier)}`}>
                            {getCapTierLabel(gem.capTier)}
                          </span>
                          <span aria-hidden="true" className="text-slate-400 shrink-0">
                            ·
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 truncate">
                            {gem.sectorTag}
                          </span>
                        </div>
                        <h4 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                          {gem.symbol}{' '}
                          <span className="font-normal text-xs text-slate-500 dark:text-slate-400">
                            {gem.name}
                          </span>
                        </h4>
                      </div>
                      <div className="text-right shrink-0 font-mono-num">
                        <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                          {gem.multiplierRangeLabel}
                        </p>
                        <p className="text-[10px] text-amber-700 dark:text-[#FDE68A] font-semibold">
                          Score {gem.onceInLifetimeScore}/100
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 dark:border-slate-800/80 text-[11px] font-mono-num">
                      <div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">Now</p>
                        <p className="font-bold text-slate-900 dark:text-white">
                          {formatCompactPrice(gem.currentPrice, gem.currency, baseCurrency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">RSI · EMA</p>
                        <p className="font-bold text-sky-700 dark:text-sky-300">
                          {gem.dailyRsi} · {gem.distanceFromEma200Pct.toFixed(0)}%
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">Cycle Peak</p>
                        <p className="font-bold text-emerald-700 dark:text-emerald-400">
                          {formatCompactPrice(gem.cyclePeakPrice, gem.currency, baseCurrency)}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug line-clamp-2">
                      {gem.edgeSummary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                      Size: {gem.suggestedAllocationPct}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectForBacktest(gem.symbol, true)}
                      className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 hover:opacity-90 text-[11px] font-semibold transition-opacity whitespace-nowrap shrink-0"
                    >
                      {isSelected ? 'Selected ✓' : 'Backtest & Multiply →'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <ShowMoreAssetsButton
            totalCount={spotlightGems.length}
            visibleCount={spotlightPreview.visibleCount}
            defaultLimit={3}
            expanded={spotlightPreview.isExpanded}
            onToggle={() => setShowAllSpotlight((prev) => !prev)}
            nounPlural="gems"
            testId="cycle-spotlight-show-more-btn"
            accent="amber"
          />
        </div>
      )}

      {/* All-Cap Researched Gems Master Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {copy.capTierLabels[capTierFilter]} · {copy.categoryLabels[categoryFilter]} Research Board
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.tableHelper}
            </p>
          </div>
          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
            Showing {researchRowsPreview.visibleCount} / {visibleAssets.length} matching ({universe.length} total) · {baseCurrency}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1224]">
          <table
            data-testid="cycle-top10-table"
            className="w-full text-left border-collapse"
          >
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#091020]">
                <SortableTh label="Gem & Cap Tier" sortKey="gem" sort={researchSort} onSort={onSortResearch} defaultDir="asc" className="py-2.5 pl-3 pr-2" testId="research-sort-gem" />
                <SortableTh label="Price & Cap" sortKey="price" sort={researchSort} onSort={onSortResearch} align="right" className="py-2.5 px-2.5 text-right" testId="research-sort-price" />
                <SortableTh label="YTD · Vol" sortKey="ytd" sort={researchSort} onSort={onSortResearch} align="right" className="py-2.5 px-2.5 text-right" />
                <SortableTh label="RSI · 200-EMA" sortKey="rsi" sort={researchSort} onSort={onSortResearch} defaultDir="asc" align="right" className="py-2.5 px-2.5 text-right" />
                <SortableTh label="Buy Low → Cycle Peak" sortKey="upside" sort={researchSort} onSort={onSortResearch} align="right" className="py-2.5 px-2.5 text-right" />
                <SortableTh label="Opportunity Score & Edge" sortKey="score" sort={researchSort} onSort={onSortResearch} className="py-2.5 px-2.5" testId="research-sort-score" />
                <th className="py-2.5 pl-2 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {sortedVisibleAssets.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No assets match your current filters. Clear search or switch Cap Tier to see all 36 researched gems.
                  </td>
                </tr>
              ) : (
                researchRowsPreview.visibleItems.map((asset) => {
                  const isSelected = selectedAsset.symbol === asset.symbol;
                  const sig = getSignalStyles(asset.cycleSignal);
                  const ytdPositive = asset.ytdPct >= 0;
                  const aboveEma = asset.distanceFromEma200Pct >= 0;

                  return (
                    <tr
                      key={`${asset.category}-${asset.symbol}`}
                      data-testid={`cycle-row-${asset.symbol}`}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-amber-50/70 dark:bg-amber-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-[#111B33]'
                      }`}
                    >
                      <td className="py-3 pl-3 pr-2 align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSelectForBacktest(asset.symbol, true)}
                          className="text-left group"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-display font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-[#FDE68A] transition-colors">
                              {asset.symbol}
                            </span>
                            <span
                              className={`text-[10px] font-semibold ${getCapTierTextClass(
                                asset.capTier
                              )}`}
                            >
                              · {getCapTierLabel(asset.capTier)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[165px] truncate">
                            {asset.name}
                          </p>
                        </button>
                      </td>

                      <td className="py-3 px-2.5 text-right align-top font-mono-num whitespace-nowrap">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {formatCompactPrice(asset.currentPrice, asset.currency, baseCurrency)}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Cap {asset.marketCapLabel}
                        </p>
                      </td>

                      <td className="py-3 px-2.5 text-right align-top font-mono-num whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-end gap-0.5 font-bold ${
                            ytdPositive
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {ytdPositive ? (
                            <ArrowUpRight className="w-3 h-3" />
                          ) : (
                            <ArrowDownRight className="w-3 h-3" />
                          )}
                          {ytdPositive ? '+' : ''}
                          {asset.ytdPct.toFixed(1)}%
                        </span>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Vol {asset.volatilityPct}%
                        </p>
                      </td>

                      <td className="py-3 px-2.5 text-right align-top font-mono-num whitespace-nowrap">
                        <p
                          className={`font-bold ${
                            asset.dailyRsi <= 28
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : asset.weeklyRsi >= 78
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          RSI {asset.dailyRsi}
                        </p>
                        <p
                          className={`text-[10px] mt-0.5 ${
                            aboveEma
                              ? 'text-amber-700 dark:text-[#FDE68A]'
                              : 'text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {aboveEma ? '+' : ''}
                          {asset.distanceFromEma200Pct.toFixed(1)}% EMA
                        </p>
                      </td>

                      <td className="py-3 px-2.5 text-right align-top font-mono-num whitespace-nowrap">
                        <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          {asset.multiplierRangeLabel}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {formatCompactPrice(asset.buyLowZone.low, asset.currency, baseCurrency)} →{' '}
                          {formatCompactPrice(asset.cyclePeakPrice, asset.currency, baseCurrency)}
                        </p>
                      </td>

                      <td className="py-3 px-2.5 align-top min-w-[230px] max-w-[340px]">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold mb-0.5">
                          <span className={sig.text}>{sig.shortLabel}</span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          {asset.isOnceInLifetime ? (
                            <span className="text-fuchsia-700 dark:text-fuchsia-300 font-mono-num">
                              ★ {asset.onceInLifetimeScore}/100 Gem
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400 font-mono-num">
                              Score {asset.onceInLifetimeScore}/100
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug line-clamp-2">
                          {useHinglishTheory ? asset.theoryHinglish : asset.theoryEnglish}
                        </p>
                      </td>

                      <td className="py-3 pl-2 pr-3 text-right align-top whitespace-nowrap">
                        <button
                          type="button"
                          data-testid={`cycle-backtest-btn-${asset.symbol}`}
                          onClick={() => handleSelectForBacktest(asset.symbol, true)}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-amber-500 text-slate-950'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#17223B]'
                          }`}
                        >
                          {isSelected ? 'Viewing ✓' : 'Analyze 2Y'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <ShowMoreAssetsButton
          totalCount={sortedVisibleAssets.length}
          visibleCount={researchRowsPreview.visibleCount}
          defaultLimit={5}
          expanded={researchRowsPreview.isExpanded}
          onToggle={() => setShowAllResearchRows((prev) => !prev)}
          nounPlural="gems"
          testId="cycle-board-show-more-btn"
          accent="amber"
        />
      </div>

      {/* Interactive 2-Year Backtest Studio + Wealth Multiplier Blueprint */}
      <div
        ref={backtestRef}
        data-testid="cycle-2y-backtest-studio"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1224] p-4 sm:p-5 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <LineChartIcon className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="font-semibold text-amber-800 dark:text-[#FDE68A]">
                {copy.backtestHeader}
              </span>
              <span aria-hidden="true">·</span>
              <span className={getCapTierTextClass(selectedAsset.capTier)}>
                {getCapTierLabel(selectedAsset.capTier)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{selectedAsset.sectorTag}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
              {selectedAsset.symbol} ({selectedAsset.name}) — {selectedAsset.multiplierRangeLabel} Wealth Plan
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="cycle-open-dossier-btn"
              onClick={() =>
                onSelectAsset(toGlobalMarketAsset(selectedAsset, marketAssets), false)
              }
              className="h-9 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Dossier &amp; Security Audit
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Quick Compare Gem Switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 mr-1">
            Quick Gems:
          </span>
          {quickCompareSymbols.map((sym) => {
            const exists = universe.some((u) => u.symbol === sym);
            if (!exists) return null;
            const active = selectedAsset.symbol === sym;
            return (
              <button
                key={sym}
                type="button"
                data-testid={`cycle-quick-${sym}`}
                onClick={() => handleSelectForBacktest(sym, false)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-[#131D35] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1C2A4B]'
                }`}
              >
                {sym}
              </button>
            );
          })}
        </div>

        {/* Localized Asset Verdict Banner */}
        <div
          data-testid="cycle-localized-verdict"
          className="px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
        >
          <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
            <strong className="text-slate-900 dark:text-[#FDE68A]">{copy.verdictLabel}</strong>{' '}
            {localizedVerdict}
          </p>
          <span className="font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
            Score {selectedAsset.onceInLifetimeScore}/100 · Bounce {selectedAsset.reliefBounceProbPct}%
          </span>
        </div>

        {/* Interactive Wealth Multiplier Simulator & 3-Tranche Plan */}
        <div
          data-testid="wealth-multiplier-simulator"
          className="rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-4 space-y-4"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Calculator className="w-4 h-4 text-amber-500" />
                <span>{copy.wealthSimulatorTitle}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {copy.wealthSimulatorSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[100, 500, 1000, 5000, 10000].map((amt) => {
                const active = stakeUsd === amt;
                const displayVal = convertCurrency(amt, 'USD', baseCurrency);
                return (
                  <button
                    key={amt}
                    type="button"
                    data-testid={`wealth-stake-${amt}`}
                    onClick={() => setStakeUsd(amt)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50'
                    }`}
                  >
                    {formatMoney(displayVal, baseCurrency, displayVal >= 10000)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target 1, Target 2, Cycle Peak & Stop-Loss Multiplier Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Target 1 · Sell 30%
              </p>
              <p
                data-testid="wealth-t1-value"
                className="font-mono-num text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5"
              >
                {formatMoney(wealthProjection.t1Value, baseCurrency, wealthProjection.t1Value >= 10000)}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                {wealthProjection.t1Multiple}x (+{wealthProjection.t1ProfitPct}%) @{' '}
                {formatCompactPrice(selectedAsset.target1Price, selectedAsset.currency, baseCurrency)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Target 2 · Sell 40%
              </p>
              <p
                data-testid="wealth-t2-value"
                className="font-mono-num text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5"
              >
                {formatMoney(wealthProjection.t2Value, baseCurrency, wealthProjection.t2Value >= 10000)}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                {wealthProjection.t2Multiple}x (+{wealthProjection.t2ProfitPct}%) @{' '}
                {formatCompactPrice(selectedAsset.target2Price, selectedAsset.currency, baseCurrency)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-[#0B1224] border border-emerald-500/40">
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Cycle Peak · Ride 30%
              </p>
              <p
                data-testid="wealth-peak-value"
                className="font-mono-num text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5"
              >
                {formatMoney(
                  wealthProjection.cyclePeakValue,
                  baseCurrency,
                  wealthProjection.cyclePeakValue >= 10000
                )}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                {wealthProjection.cyclePeakMultiple}x (+{wealthProjection.cyclePeakProfitPct}%) @{' '}
                {formatCompactPrice(selectedAsset.cyclePeakPrice, selectedAsset.currency, baseCurrency)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-[#0B1224] border border-rose-500/30">
              <p className="text-[11px] text-rose-700 dark:text-rose-400">
                Stop-Loss · Risk {wealthProjection.riskRewardRatio}x R:R
              </p>
              <p className="font-mono-num text-base font-bold text-rose-700 dark:text-rose-400 mt-0.5">
                {formatMoney(
                  wealthProjection.stopLossValue,
                  baseCurrency,
                  wealthProjection.stopLossValue >= 10000
                )}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                -{wealthProjection.maxDownsidePct}% max risk @{' '}
                {formatCompactPrice(selectedAsset.stopLossPrice, selectedAsset.currency, baseCurrency)}
              </p>
            </div>
          </div>

          {/* 3-Tranche Execution Plan + Deep Gem Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <span className="inline-flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-emerald-500" />
                  {copy.tranchePlanTitle}
                </span>
                <span className="font-mono-num text-[11px] text-amber-700 dark:text-[#FDE68A]">
                  {selectedAsset.suggestedAllocationPct}
                </span>
              </div>
              <div className="space-y-1.5 text-[11px] font-mono-num">
                <div className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
                  <span>{copy.tranche1Label}</span>
                  <span className="font-bold">
                    {formatMoney(wealthProjection.tranche1Amount, baseCurrency, wealthProjection.tranche1Amount >= 10000)}{' '}
                    @ {formatCompactPrice(selectedAsset.currentPrice, selectedAsset.currency, baseCurrency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
                  <span>{copy.tranche2Label}</span>
                  <span className="font-bold">
                    {formatMoney(wealthProjection.tranche2Amount, baseCurrency, wealthProjection.tranche2Amount >= 10000)}{' '}
                    @ {formatCompactPrice(selectedAsset.buyLowZone.low, selectedAsset.currency, baseCurrency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
                  <span>{copy.tranche3Label}</span>
                  <span className="font-bold">
                    {formatMoney(wealthProjection.tranche3Amount, baseCurrency, wealthProjection.tranche3Amount >= 10000)}{' '}
                    @ {formatCompactPrice(selectedAsset.buyLowZone.high, selectedAsset.currency, baseCurrency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">{copy.catalystsTitle}</p>
                <ul className="mt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 list-disc list-inside">
                  {selectedAsset.catalysts.map((cat, idx) => (
                    <li key={idx}>{cat}</li>
                  ))}
                </ul>
              </div>
              <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-start gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  <strong>{copy.riskWarningTitle}:</strong> {selectedAsset.riskNote}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Backtest Proof Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Buy-Low / Sell-High Strategy (2Y)
            </p>
            <p
              data-testid="backtest-strategy-return"
              className="font-mono-num text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-0.5"
            >
              {backtest.strategyCumulativeReturnPct >= 0 ? '+' : ''}
              {backtest.strategyCumulativeReturnPct}%
            </p>
            <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              vs Hold: {backtest.buyAndHoldReturnPct >= 0 ? '+' : ''}
              {backtest.buyAndHoldReturnPct}%
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Detected Swing Patterns
            </p>
            <p className="font-mono-num text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {backtest.buyLowSignalsCount} Buy · {backtest.sellHighSignalsCount} Sell
            </p>
            <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              Win Rate {backtest.winRatePct}% · Avg +{backtest.avgSwingGainPct}%
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              200-Day EMA &amp; Weekly RSI
            </p>
            <p
              className={`font-mono-num text-lg font-bold mt-0.5 ${
                backtest.currentDistanceFromEma200Pct >= 0
                  ? 'text-amber-700 dark:text-[#FDE68A]'
                  : 'text-sky-700 dark:text-sky-300'
              }`}
            >
              {backtest.currentDistanceFromEma200Pct >= 0 ? '+' : ''}
              {backtest.currentDistanceFromEma200Pct}% EMA
            </p>
            <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              Weekly RSI: {backtest.currentWeeklyRsi} · Daily: {selectedAsset.dailyRsi}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Why Once-in-a-Lifetime?
            </p>
            <p className="font-mono-num text-sm font-bold text-fuchsia-700 dark:text-fuchsia-300 mt-1">
              Score {selectedAsset.onceInLifetimeScore}/100 ({selectedAsset.riskProfile})
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {selectedAsset.onceInLifetimeReasons[0] || selectedAsset.edgeSummary}
            </p>
          </div>
        </div>

        {/* Synchronized Chart 1: 2-Year Price Journey + 200-Day EMA + Entry & Target Zones */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              2-Year Price Journey vs. 200-Day EMA ({selectedAsset.currency})
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num">
              <span className="whitespace-nowrap text-sky-600 dark:text-sky-400">— Price</span>
              <span className="whitespace-nowrap text-amber-600 dark:text-[#F5D06F]">-- 200-Day EMA</span>
              <span className="whitespace-nowrap text-emerald-600 dark:text-emerald-400">● BUY LOW</span>
              <span className="whitespace-nowrap text-rose-600 dark:text-rose-400">● SELL HIGH</span>
              <button
                type="button"
                data-testid="cycle-toggle-entry-targets"
                onClick={() => setShowEntryTargetLines((prev) => !prev)}
                className={`whitespace-nowrap px-2 py-0.5 rounded-md border text-[10px] font-semibold transition-colors ${
                  showEntryTargetLines
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                Entry &amp; Targets: {showEntryTargetLines ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Entry Zone, T1, T2 & Stop-Loss Quick-Read Strip */}
          {showEntryTargetLines && (
            <div
              data-testid="cycle-chart-entry-target-strip"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-num"
            >
              <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">
                  Buy Entry Zone
                </p>
                <p className="font-bold text-slate-900 dark:text-white truncate">
                  {chartEntryTargetLevels.entryLabel.replace('Entry ', '')}
                </p>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25">
                <p className="text-[10px] text-cyan-700 dark:text-cyan-300 font-semibold">
                  Target 1 (Sell 30%)
                </p>
                <p className="font-bold text-slate-900 dark:text-white truncate">
                  {chartEntryTargetLevels.t1Label.replace('T1 ', '')} (+{wealthProjection.t1ProfitPct}%)
                </p>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25">
                <p className="text-[10px] text-amber-700 dark:text-[#F5D06F] font-semibold">
                  Target 2 (Sell 40%)
                </p>
                <p className="font-bold text-slate-900 dark:text-white truncate">
                  {chartEntryTargetLevels.t2Label.replace('T2 ', '')} (+{wealthProjection.t2ProfitPct}%)
                </p>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25">
                <p className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold">
                  Stop-Loss Guard
                </p>
                <p className="font-bold text-slate-900 dark:text-white truncate">
                  {chartEntryTargetLevels.slLabel.replace('SL ', '')} (-{wealthProjection.maxDownsidePct}%)
                </p>
              </div>
            </div>
          )}

          <div className="h-72 w-full" data-testid="cycle-ema-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={backtest.points}
                margin={{ top: 24, right: 16, left: 0, bottom: 6 }}
              >
                <defs>
                  <linearGradient id="cyclePriceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" opacity={0.35} />
                <XAxis
                  dataKey="dateLabel"
                  interval="preserveStartEnd"
                  minTickGap={44}
                  tickMargin={6}
                  padding={{ left: 6, right: 6 }}
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                />
                <YAxis
                  width={48}
                  domain={showEntryTargetLines ? chartEntryTargetLevels.domain : ['auto', 'auto']}
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  tickFormatter={(v) => {
                    const num = Number(v);
                    if (num >= 1000) return `${(num / 1000).toFixed(num >= 10000 ? 0 : 1)}k`;
                    if (num < 1) return num.toFixed(2);
                    return String(Math.round(num));
                  }}
                />
                {showEntryTargetLines && (
                  <>
                    {/* Shaded Buy-Low Accumulation Entry Band */}
                    <ReferenceArea
                      y1={chartEntryTargetLevels.entryLow}
                      y2={chartEntryTargetLevels.entryHigh}
                      fill="#10B981"
                      fillOpacity={0.12}
                      strokeOpacity={0}
                    />
                    {/* Target 2 Line (shown when within balanced scale) */}
                    {chartEntryTargetLevels.includeT2OnChart && (
                      <ReferenceLine
                        y={chartEntryTargetLevels.t2}
                        stroke="#F5D06F"
                        strokeDasharray="4 4"
                        strokeWidth={1.25}
                        label={
                          chartEntryTargetLevels.showT2Label
                            ? {
                                value: chartEntryTargetLevels.t2Label,
                                position: 'insideTopLeft',
                                fill: '#F5D06F',
                                fontSize: 9.5,
                                fontWeight: 700,
                              }
                            : undefined
                        }
                      />
                    )}
                    {/* Target 1 Line */}
                    <ReferenceLine
                      y={chartEntryTargetLevels.t1}
                      stroke="#22D3EE"
                      strokeDasharray="4 4"
                      strokeWidth={1.3}
                      label={{
                        value: chartEntryTargetLevels.t1Label,
                        position: 'insideTopRight',
                        fill: '#22D3EE',
                        fontSize: 9.5,
                        fontWeight: 700,
                      }}
                    />
                    {/* Entry Midline */}
                    <ReferenceLine
                      y={chartEntryTargetLevels.entryMid}
                      stroke="#10B981"
                      strokeDasharray="3 3"
                      strokeWidth={1.2}
                      label={
                        chartEntryTargetLevels.showEntryLabel
                          ? {
                              value: chartEntryTargetLevels.entryShort,
                              position: 'insideBottomLeft',
                              fill: '#34D399',
                              fontSize: 9.5,
                              fontWeight: 700,
                            }
                          : undefined
                      }
                    />
                    {/* Stop-Loss Line */}
                    <ReferenceLine
                      y={chartEntryTargetLevels.sl}
                      stroke="#F43F5E"
                      strokeDasharray="3 3"
                      strokeWidth={1.15}
                      label={
                        chartEntryTargetLevels.showSlLabel
                          ? {
                              value: chartEntryTargetLevels.slLabel,
                              position: 'insideBottomRight',
                              fill: '#FB7185',
                              fontSize: 9.5,
                              fontWeight: 700,
                            }
                          : undefined
                      }
                    />
                  </>
                )}
                <Tooltip
                  formatter={(value, name) => [
                    formatMoney(Number(value), selectedAsset.currency, Number(value) >= 10000),
                    name === 'price' ? `${selectedAsset.symbol} Price` : '200-Day EMA',
                  ]}
                  labelFormatter={(label, payload) => {
                    const pt = payload?.[0]?.payload as CycleBacktestPoint | undefined;
                    if (pt?.markerReason) {
                      return `${label} · ${pt.marker === 'BUY_LOW' ? 'BUY LOW' : 'SELL HIGH'}: ${pt.markerReason}`;
                    }
                    return `${label} · Weekly RSI ${pt?.weeklyRsi ?? ''}`;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  fill="url(#cyclePriceGrad)"
                  dot={<CyclePivotDot />}
                  activeDot={{ r: 4, fill: '#38BDF8' }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="ema200"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Synchronized Chart 2: Weekly RSI (14) Oscillator */}
        <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Weekly RSI (14) Divergence &amp; Relief-Bounce Oscillator
            </span>
            <span className="font-mono-num">
              &lt;25 Oversold (70%+ Bounce) · &gt;80 Overbought Top Exit
            </span>
          </div>

          <div className="h-36 w-full" data-testid="cycle-rsi-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={backtest.points}
                margin={{ top: 6, right: 16, left: 0, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" opacity={0.25} />
                <XAxis
                  dataKey="dateLabel"
                  interval="preserveStartEnd"
                  minTickGap={44}
                  tickMargin={6}
                  padding={{ left: 6, right: 6 }}
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                />
                <YAxis
                  width={48}
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 80, 100]}
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                />
                <ReferenceArea y1={0} y2={25} fill="#10B981" fillOpacity={0.12} />
                <ReferenceArea y1={80} y2={100} fill="#EF4444" fillOpacity={0.12} />
                <ReferenceLine y={25} stroke="#10B981" strokeDasharray="3 3" />
                <ReferenceLine y={80} stroke="#EF4444" strokeDasharray="3 3" />
                <Tooltip
                  formatter={(value) => [`RSI ${Number(value).toFixed(1)}`, 'Weekly RSI (14)']}
                />
                <Line
                  type="monotone"
                  dataKey="weeklyRsi"
                  stroke="#A855F7"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Detected 2-Year Buy Low -> Sell High Swing Log */}
        {backtest.trades.length > 0 && (
          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Detected 2-Year Buy Low → Sell High Swing Cycles ({selectedAsset.symbol})
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {backtest.trades.map((tr) => (
                <div
                  key={tr.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-mono-num font-semibold text-slate-900 dark:text-white truncate">
                      {tr.buyDate} → {tr.sellDate}
                    </p>
                    <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Buy {formatCompactPrice(tr.buyPrice, selectedAsset.currency, baseCurrency)} (RSI {tr.buyRsi}) →{' '}
                      {tr.status === 'Active Bottom Entry' ? 'Target ' : 'Sell '}
                      {formatCompactPrice(tr.sellPrice, selectedAsset.currency, baseCurrency)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono-num">
                    <p className="font-bold text-emerald-700 dark:text-emerald-400">
                      +{tr.returnPct}%
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {tr.status === 'Active Bottom Entry' ? 'Active Setup' : 'Closed Swing'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4-Indicator Practical Theory Playbook (All 7 Languages) */}
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {copy.playbookTitle}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {copy.playbookSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <article className="p-4 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {copy.theory1Title}
              </h4>
              <span className="font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                70%+ Bounce Rule
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.theory1Body}
            </p>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span className="text-emerald-700 dark:text-emerald-400">
                Oversold (&le;28): {oversoldAssets.slice(0, 5).map((c) => `${c.symbol} (${c.dailyRsi})`).join(', ')}
              </span>
              <span className="text-rose-700 dark:text-rose-400">
                Top Watch (&gt;78): {overboughtAssets.map((c) => `${c.symbol} (${c.weeklyRsi})`).join(', ') || 'None'}
              </span>
            </div>
          </article>

          <article className="p-4 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {copy.theory2Title}
              </h4>
              <span className="font-mono-num text-[11px] font-semibold text-amber-700 dark:text-[#FDE68A]">
                BTC.D {macro.btcDominancePct}% · Stage 1
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/35">
                <p className="font-bold text-amber-800 dark:text-[#FDE68A]">Step 1 · Now</p>
                <p className="text-slate-700 dark:text-slate-200 mt-0.5 leading-snug">
                  {copy.theory2Step1}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="font-bold text-slate-900 dark:text-white">Step 2 · Next</p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {copy.theory2Step2}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
                <p className="font-bold text-rose-700 dark:text-rose-400">Step 3 · Top</p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {copy.theory2Step3}
                </p>
              </div>
            </div>
          </article>

          <article className="p-4 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {copy.theory3Title}
              </h4>
              <span className="font-mono-num text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                Trend vs. Discount
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.theory3Body}
            </p>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span className="text-amber-700 dark:text-[#FDE68A]">
                Leaders: {bullLeadersAboveEma.slice(0, 4).map((c) => c.symbol).join(', ')}
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">
                Deep Dip Gems: {deepDiscountBottoms.slice(0, 5).map((c) => c.symbol).join(', ')}
              </span>
            </div>
          </article>

          <article className="p-4 rounded-xl bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {copy.theory4Title}
              </h4>
              <span className="font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Contrarian Signal
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.theory4Body}
            </p>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <span className="text-slate-700 dark:text-slate-200">
                Fear &amp; Greed: {macro.fearGreedIndex} ({macro.fearGreedLabel})
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">
                Bearish Crowd: {macro.predictionMarketBearishPct}% → Whale Buy Alert
              </span>
            </div>
          </article>
        </div>

        {/* Next Step Portfolio Allocation Discipline */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <strong className="text-slate-900 dark:text-[#FDE68A]">{copy.nextStepTitle}</strong>{' '}
            {copy.nextStepBody}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(['PENDLE', 'SOL', 'CDSL.NS'] as const).map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => handleSelectForBacktest(sym, true)}
                className="h-8 px-2.5 rounded-lg bg-white dark:bg-[#131D35] border border-slate-200 dark:border-slate-700 hover:border-amber-500 text-xs font-mono-num font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
              >
                {sym} 2Y
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
