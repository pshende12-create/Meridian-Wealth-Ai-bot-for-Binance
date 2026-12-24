import React from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  addPairToUniverse,
  buildFallbackBinanceCatalog,
  filterCatalogAssets,
  formatCompactUsdtVolume,
  getDefaultUniversePairs,
  getSafeLiquidityThreshold,
  isDefaultUniverse,
  MAX_ACTIVE_BOT_PAIRS,
  removePairFromUniverse,
  SAFE_MIN_FUTURES_LIQUIDITY_USDT,
  SAFE_MIN_SPOT_LIQUIDITY_USDT,
  sanitizeCustomPairList,
  ULTRA_SAFE_FUTURES_LIQUIDITY_USDT,
  type BinanceAssetCategory,
  type BinanceAssetMarket,
  type BinanceCatalogAsset,
} from '../utils/binanceAssetUniverse';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface Props {
  market: BinanceAssetMarket;
  activePairs: string[];
  onChangePairs: (nextPairs: string[]) => void;
  title?: string;
  accent?: 'indigo' | 'emerald' | 'amber';
  testIdPrefix?: string;
  compactNote?: string;
}

const CATEGORY_TABS: Array<{ id: 'all' | BinanceAssetCategory | 'active'; label: string }> = [
  { id: 'all', label: 'All Binance' },
  { id: 'core', label: 'Core Safe' },
  { id: 'gold_rwa', label: 'Gold & RWA' },
  { id: 'ai_defi', label: 'AI & DeFi' },
  { id: 'layer1_layer2', label: 'L1 / L2' },
  { id: 'meme', label: 'Meme' },
  { id: 'active', label: 'Selected' },
];

function formatAssetPrice(p: number): string {
  if (!Number.isFinite(p) || p <= 0) return '—';
  if (p >= 1000) return `$${p.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (p >= 1) return `$${p.toFixed(3)}`;
  if (p >= 0.01) return `$${p.toFixed(4)}`;
  return `$${p.toFixed(6)}`;
}

export const BinanceAssetUniverseBar: React.FC<Props> = ({
  market,
  activePairs,
  onChangePairs,
  title,
  accent = 'indigo',
  testIdPrefix = 'binance-assets',
  compactNote,
}) => {
  const safePairs = React.useMemo(
    () => sanitizeCustomPairList(activePairs, market),
    [activePairs, market]
  );
  const usingDefault = React.useMemo(
    () => isDefaultUniverse(safePairs, market),
    [safePairs, market]
  );

  const [expanded, setExpanded] = React.useState(false);
  const [catalog, setCatalog] = React.useState<BinanceCatalogAsset[]>(() =>
    buildFallbackBinanceCatalog(market)
  );
  const [catalogSource, setCatalogSource] = React.useState<'binance_live' | 'fallback'>('fallback');
  const [loadingCatalog, setLoadingCatalog] = React.useState(false);
  const [hasFetchedLive, setHasFetchedLive] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [categoryTab, setCategoryTab] = React.useState<'all' | BinanceAssetCategory | 'active'>('all');
  // Futures uses stricter $50M+ default (with optional $100M+ Ultra-Safe tier) vs Spot $20M+
  const [minLiquidityTier, setMinLiquidityTier] = React.useState<number>(() =>
    getSafeLiquidityThreshold(market)
  );
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [showAllCatalog, setShowAllCatalog] = React.useState(false);
  const safeLiquidityOnly = minLiquidityTier > 0;

  const cycleLiquidityShield = () => {
    if (market === 'futures') {
      setMinLiquidityTier((prev) => {
        if (prev === SAFE_MIN_FUTURES_LIQUIDITY_USDT) return ULTRA_SAFE_FUTURES_LIQUIDITY_USDT;
        if (prev === ULTRA_SAFE_FUTURES_LIQUIDITY_USDT) return 0;
        return SAFE_MIN_FUTURES_LIQUIDITY_USDT;
      });
    } else {
      setMinLiquidityTier((prev) => (prev > 0 ? 0 : SAFE_MIN_SPOT_LIQUIDITY_USDT));
    }
  };

  const fetchCatalog = React.useCallback(
    async (forceRefresh = false) => {
      setLoadingCatalog(true);
      try {
        const res = await fetch(
          `/api/binance/assets-catalog?market=${encodeURIComponent(market)}${forceRefresh ? '&refresh=1' : ''}`
        );
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            source?: 'binance_live' | 'fallback';
            assets?: BinanceCatalogAsset[];
          };
          if (json.ok && Array.isArray(json.assets) && json.assets.length > 0) {
            setCatalog(json.assets);
            setCatalogSource(json.source === 'binance_live' ? 'binance_live' : 'fallback');
            setHasFetchedLive(true);
          }
        }
      } catch {
        // Keep fallback catalog silently
      } finally {
        setLoadingCatalog(false);
      }
    },
    [market]
  );

  React.useEffect(() => {
    if (expanded && !hasFetchedLive && !loadingCatalog) {
      void fetchCatalog(false);
    }
  }, [expanded, hasFetchedLive, loadingCatalog, fetchCatalog]);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleAdd = (pair: string) => {
    const res = addPairToUniverse(safePairs, pair, market);
    if (res.changed) {
      onChangePairs(res.pairs);
      showTempFeedback(`Added ${pair.replace(/USDT$/, '')}/USDT to active scan list.`);
    } else if (res.reason) {
      showTempFeedback(res.reason);
    }
  };

  const handleRemove = (pair: string) => {
    const res = removePairFromUniverse(safePairs, pair, market);
    if (res.changed) {
      onChangePairs(res.pairs);
      showTempFeedback(`Removed ${pair.replace(/USDT$/, '')}/USDT from active scan list.`);
    } else if (res.reason) {
      showTempFeedback(res.reason);
    }
  };

  const handleResetDefault = () => {
    const defaults = getDefaultUniversePairs(market);
    onChangePairs(defaults);
    showTempFeedback(
      `Restored safe default ${defaults.length} ${market === 'futures' ? 'Futures ($50M+)' : 'Spot'} pairs.`
    );
  };

  const handleAddTop12Liquid = () => {
    const threshold = minLiquidityTier > 0 ? minLiquidityTier : getSafeLiquidityThreshold(market);
    const targetCount =
      market === 'futures' ? MAX_ACTIVE_BOT_PAIRS : Math.max(safePairs.length, 15);
    const topLiquid = catalog
      .filter((a) => a.quoteVolumeUsdt >= threshold)
      .slice(0, targetCount)
      .map((a) => a.pair);
    const merged = sanitizeCustomPairList([...safePairs, ...topLiquid], market, targetCount);
    onChangePairs(merged);
    showTempFeedback(`Updated active list to ${merged.length} top high-liquidity Binance assets.`);
  };

  const filteredCatalog = React.useMemo(() => {
    return filterCatalogAssets(catalog, {
      query,
      category: categoryTab === 'active' ? 'all' : categoryTab,
      safeLiquidityOnly,
      minLiquidityUsdt: safeLiquidityOnly ? minLiquidityTier : undefined,
      activePairs: safePairs,
      activeOnly: categoryTab === 'active',
    });
  }, [catalog, query, categoryTab, safeLiquidityOnly, minLiquidityTier, safePairs]);

  const activeSet = React.useMemo(() => new Set(safePairs), [safePairs]);
  const hasGoldInCatalog = React.useMemo(
    () => catalog.some((a) => a.pair === 'PAXGUSDT'),
    [catalog]
  );

  const accentBorder =
    accent === 'emerald'
      ? 'border-emerald-500/25'
      : accent === 'amber'
        ? 'border-amber-500/25'
        : 'border-indigo-500/25';

  const accentBtn =
    accent === 'emerald'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
      : accent === 'amber'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
        : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35 hover:bg-indigo-500/25';

  return (
    <div
      data-testid={`${testIdPrefix}-container`}
      className={`rounded-xl border ${accentBorder} bg-slate-50/70 dark:bg-[#091020]/70 px-3 py-2.5 space-y-2.5`}
    >
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="text-xs font-display font-bold text-slate-800 dark:text-slate-100">
              {title || (market === 'futures' ? 'Binance Futures Assets' : 'Binance Spot Assets')}
            </span>
          </div>

          <span
            data-testid={`${testIdPrefix}-status-badge`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono-num font-bold border ${
              usingDefault
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35'
            }`}
          >
            <ShieldCheck className="w-3 h-3 shrink-0" />
            {usingDefault
              ? `Safe Default (${safePairs.length})`
              : `Custom (${safePairs.length}/${MAX_ACTIVE_BOT_PAIRS})`}
          </span>

          {compactNote && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
              {compactNote}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!usingDefault && (
            <button
              type="button"
              data-testid={`${testIdPrefix}-reset-btn`}
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1224] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Safe Default
            </button>
          )}

          <button
            type="button"
            data-testid={`${testIdPrefix}-manage-btn`}
            onClick={() => setExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${accentBtn}`}
          >
            <Plus className="w-3 h-3" />
            <span>{expanded ? 'Close Asset Picker' : 'Add / Remove Assets'}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Active Pairs Quick-Remove Strip */}
      <div className="flex flex-wrap items-center gap-1.5" data-testid={`${testIdPrefix}-active-list`}>
        {safePairs.map((pair) => {
          const base = pair.replace(/USDT$/, '');
          const isGold = base === 'PAXG' || base === 'XAUT' || base === 'XAU';
          return (
            <span
              key={pair}
              data-testid={`${testIdPrefix}-chip-${pair}`}
              className={`inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md text-[11px] font-mono-num font-bold border ${
                isGold
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                  : 'bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700/80'
              }`}
            >
              <span>{base}</span>
              <button
                type="button"
                aria-label={`Remove ${base}`}
                data-testid={`${testIdPrefix}-remove-${pair}`}
                onClick={() => handleRemove(pair)}
                disabled={safePairs.length <= 1}
                className="p-0.5 rounded hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-30 transition-colors cursor-pointer"
                title={safePairs.length <= 1 ? 'Minimum 1 active asset required' : `Remove ${pair}`}
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          );
        })}
      </div>

      {feedback && (
        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          {feedback}
        </p>
      )}

      {/* Expandable All-Binance Asset Explorer */}
      {expanded && (
        <div
          data-testid={`${testIdPrefix}-explorer`}
          className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
        >
          {/* Search + Liquidity Shield + Refresh */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                data-testid={`${testIdPrefix}-search-input`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any Binance USDT asset (BTC, PAXG Gold, TAO, AVAX, PEPE...)"
                className="w-full pl-8 pr-3 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1224] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              data-testid={`${testIdPrefix}-liquidity-shield-btn`}
              onClick={cycleLiquidityShield}
              className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                minLiquidityTier >= ULTRA_SAFE_FUTURES_LIQUIDITY_USDT
                  ? 'bg-sky-500/15 border-sky-500/45 text-sky-700 dark:text-sky-300'
                  : safeLiquidityOnly
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/35 text-amber-700 dark:text-amber-300'
              }`}
              title={
                market === 'futures'
                  ? 'Click to switch Futures Liquidity Shield: $50M+ (Default Safe) → $100M+ (Ultra-Safe) → Off (All Coins)'
                  : 'Filters out low-volume (<$20M 24h) Binance Spot coins to protect main capital from slippage'
              }
            >
              {safeLiquidityOnly ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>
                {market === 'futures'
                  ? minLiquidityTier >= ULTRA_SAFE_FUTURES_LIQUIDITY_USDT
                    ? 'Futures Ultra-Safe ($100M+): ON'
                    : minLiquidityTier > 0
                      ? 'Futures Shield ($50M+): ON'
                      : 'All Futures (Low Vol Risk)'
                  : safeLiquidityOnly
                    ? 'Spot Shield ($20M+): ON'
                    : 'All Spot (Low Vol Included)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void fetchCatalog(true)}
              disabled={loadingCatalog}
              className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1224] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loadingCatalog ? 'animate-spin' : ''}`} />
              <span>{catalogSource === 'binance_live' ? `${catalog.length} Live` : 'Refresh'}</span>
            </button>
          </div>

          {/* Categories + Quick Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {CATEGORY_TABS.map((tab) => {
                const active = categoryTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`${testIdPrefix}-cat-${tab.id}`}
                    onClick={() => setCategoryTab(tab.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/40'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {hasGoldInCatalog && !activeSet.has('PAXGUSDT') && (
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-quick-gold-btn`}
                  onClick={() => handleAdd('PAXGUSDT')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-500/20 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  + Gold (PAXG)
                </button>
              )}
              <button
                type="button"
                data-testid={`${testIdPrefix}-quick-top12-btn`}
                onClick={handleAddTop12Liquid}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1224] text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {market === 'futures' ? `+ Max Safe (${MAX_ACTIVE_BOT_PAIRS})` : '+ Top 15 Liquid'}
              </button>
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-500/20 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Default
              </button>
            </div>
          </div>

          {/* Asset Catalog Grid */}
          <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {slicePreviewItems(filteredCatalog, showAllCatalog, 6).visibleItems.map((item) => {
              const isAdded = activeSet.has(item.pair);
              const positive = item.change24hPct >= 0;
              return (
                <div
                  key={item.pair}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors ${
                    isAdded
                      ? 'border-indigo-500/45 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1224]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-display font-bold text-slate-900 dark:text-white truncate">
                        {item.baseAsset}
                      </span>
                      <span className="text-[10px] font-mono-num text-slate-400">/USDT</span>
                      {item.isDefault && (
                        <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          SAFE
                        </span>
                      )}
                      {item.category === 'gold_rwa' && (
                        <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          GOLD/RWA
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] font-mono-num">
                      <span className="text-slate-700 dark:text-slate-200">
                        {formatAssetPrice(item.lastPrice)}
                      </span>
                      <span className={positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        {positive ? '+' : ''}
                        {item.change24hPct.toFixed(1)}%
                      </span>
                      <span
                        className={
                          item.quoteVolumeUsdt >= getSafeLiquidityThreshold(market)
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-amber-600 dark:text-amber-400 font-semibold'
                        }
                      >
                        Vol {formatCompactUsdtVolume(item.quoteVolumeUsdt)}
                        {item.quoteVolumeUsdt < getSafeLiquidityThreshold(market)
                          ? market === 'futures'
                            ? ' (Thin <$50M)'
                            : ' (Thin <$20M)'
                          : ''}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`${testIdPrefix}-toggle-${item.pair}`}
                    onClick={() => (isAdded ? handleRemove(item.pair) : handleAdd(item.pair))}
                    disabled={isAdded && safePairs.length <= 1}
                    className={`inline-flex items-center gap-1 px-2 h-7 rounded-md text-[11px] font-bold shrink-0 transition-colors cursor-pointer disabled:opacity-40 ${
                      isAdded
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300 hover:border-rose-500/35'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
                        <span>Add</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}

            {filteredCatalog.length === 0 && (
              <div className="col-span-full py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No Binance USDT assets matched. Try turning off Safe Liquidity Shield or clearing search.
              </div>
            )}
          </div>

          <ShowMoreAssetsButton
            totalCount={filteredCatalog.length}
            visibleCount={slicePreviewItems(filteredCatalog, showAllCatalog, 6).visibleCount}
            defaultLimit={6}
            expanded={showAllCatalog}
            onToggle={() => setShowAllCatalog((v) => !v)}
            nounPlural="pairs"
            accent={accent}
            testId={`${testIdPrefix}-show-more-btn`}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
            <span>
              {catalog.length} total Binance {market === 'futures' ? 'USDT-M Futures' : 'Spot USDT'} pairs scanned
            </span>
            <span>
              Max {MAX_ACTIVE_BOT_PAIRS} active pairs · All SL, Break-Even & Vault safety guards stay active
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
