import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BellPlus,
  BellRing,
  Lock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CountryCode,
  CurrencyCode,
  GlobalMarketAsset,
  HistoricalDataPoint,
  HistoricalMilestone,
  MarketAlert,
} from '../types';
import { prioritizeAssetsForCountry } from '../utils/country';
import {
  ASSET_CLASS_LABELS,
  computeCagr,
  convertCurrency,
  formatMoney,
} from '../utils/finance';
import type { VolatilityBreach } from '../utils/opportunities';
import { FinanceAdSlot } from './FinanceAdSlot';
import { GemBadgeList } from './GemBadgeList';
import { GlobalCryptoStats3D } from './GlobalCryptoStats3D';
import { OpportunitiesView } from './OpportunitiesView';
import { ScreenerSignalBoard } from './ScreenerSignalBoard';
import { SentimentCorrelationChart } from './SentimentCorrelationChart';
import { VolatilityCycleResearchBot } from './VolatilityCycleResearchBot';
import { VolatilityOpportunityRadar } from './VolatilityOpportunityRadar';
import { BinanceAirdropsHubCard } from './BinanceAirdropsHubCard';
import { BINANCE_REFERRAL_LINK } from '../utils/referral';
import { buildScreenerDataset, type GemBadge } from '../utils/screener';
import { isBinanceTradeableAsset } from '../utils/tradingVenue';
import type { OwnerPaidBannerConfig } from '../utils/ads';
import type {
  MarketsRegionFilter,
  OpportunityScopeFilter,
} from '../utils/userSettings';
import { parseCompactMetric, sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { InfoGuideButton } from './InfoGuideButton';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { slicePreviewItems } from '../utils/assetListPreview';

interface Props {
  preferredCountry: CountryCode;
  baseCurrency: CurrencyCode;
  opportunityScope: OpportunityScopeFilter;
  onChangeOpportunityScope: (scope: OpportunityScopeFilter) => void;
  regionFilter: MarketsRegionFilter;
  onChangeRegionFilter: (region: MarketsRegionFilter) => void;
  marketAssets: GlobalMarketAsset[];
  historySeries: HistoricalDataPoint[];
  milestones: HistoricalMilestone[];
  marketSource: 'live' | 'baseline';
  lastUpdated: string;
  isSyncing: boolean;
  onSyncLiveMarkets: () => void;
  alerts: MarketAlert[];
  watchlistSymbols: string[];
  onToggleWatchlist: (symbol: string) => void;
  volatilityThresholdPct: number;
  volatilityBreaches: VolatilityBreach[];
  isPro: boolean;
  ownerPaidBanner: OwnerPaidBannerConfig | null;
  onOpenProModal: () => void;
  onChangeVolatilityThreshold: (thresholdPct: number) => void;
  onCreateAlert: (alert: Omit<MarketAlert, 'id' | 'triggered'>) => void;
  onToggleAlert: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
  onOpenExternalInApp: (url: string, title?: string) => void;
  onOpenExportModal: (defaultSearch?: string) => void;
  onQuickCsvExport: (searchQuery: string) => void;
  onQuickPdfExport: (searchQuery: string) => void;
}

export const MarketsView: React.FC<Props> = ({
  preferredCountry,
  baseCurrency,
  opportunityScope,
  onChangeOpportunityScope,
  regionFilter,
  onChangeRegionFilter,
  marketAssets,
  historySeries,
  milestones,
  marketSource,
  lastUpdated,
  isSyncing,
  onSyncLiveMarkets,
  alerts,
  watchlistSymbols,
  onToggleWatchlist,
  volatilityThresholdPct,
  volatilityBreaches,
  isPro,
  ownerPaidBanner,
  onOpenProModal,
  onChangeVolatilityThreshold,
  onCreateAlert,
  onToggleAlert,
  onDeleteAlert,
  onSelectAsset,
  onOpenExternalInApp,
  onOpenExportModal,
  onQuickCsvExport,
  onQuickPdfExport,
}) => {
  const [historyMarket, setHistoryMarket] = React.useState<'stocks' | 'crypto' | 'compare'>('stocks');
  const [eraFilter, setEraFilter] = React.useState<'day1' | 'modern' | 'crypto_era'>('day1');
  const [scaleMode, setScaleMode] = React.useState<'log' | 'linear'>('log');
  const [sentimentSymbol, setSentimentSymbol] = React.useState<string>('BTC');
  const [showAllBreaches, setShowAllBreaches] = React.useState<boolean>(false);
  const [showAllMarketsAssets, setShowAllMarketsAssets] = React.useState<boolean>(false);
  const sentimentSectionRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    setShowAllMarketsAssets(false);
  }, [regionFilter, preferredCountry]);

  const handleInspectSentiment = React.useCallback((symbol: string) => {
    setSentimentSymbol(symbol);
    sentimentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Alert creation form state
  const [alertSymbol, setAlertSymbol] = React.useState<string>('BTC');
  const [alertCondition, setAlertCondition] = React.useState<'above' | 'below' | 'pct_move'>('above');
  const [alertTarget, setAlertTarget] = React.useState<string>('');
  const [alertError, setAlertError] = React.useState<string>('');

  // User-defined 24h volatility alert threshold input state
  const [thresholdInput, setThresholdInput] = React.useState<string>(
    String(volatilityThresholdPct)
  );
  const [thresholdError, setThresholdError] = React.useState<string>('');

  React.useEffect(() => {
    setThresholdInput(String(volatilityThresholdPct));
  }, [volatilityThresholdPct]);

  const handleApplyThreshold = (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdError('');
    const parsed = Number(thresholdInput);
    if (!Number.isFinite(parsed) || parsed < 0.25 || parsed > 50) {
      setThresholdError('Enter a threshold between 0.25% and 50%.');
      return;
    }
    onChangeVolatilityThreshold(Number(parsed.toFixed(2)));
  };

  const breachSymbolSet = React.useMemo(
    () => new Set(volatilityBreaches.map((b) => b.symbol)),
    [volatilityBreaches]
  );

  const gemBadgesBySymbol = React.useMemo(() => {
    const rows = buildScreenerDataset(marketAssets, baseCurrency);
    const map = new Map<string, GemBadge[]>();
    for (const row of rows) {
      map.set(row.symbol, row.gemBadges);
    }
    return map;
  }, [marketAssets, baseCurrency]);

  const chartSeries = React.useMemo(() => {
    const filtered = historySeries.filter((pt) => {
      if (historyMarket === 'crypto' || eraFilter === 'crypto_era') {
        return pt.year >= 2009;
      }
      if (eraFilter === 'modern') {
        return pt.year >= 1957;
      }
      return true;
    });

    return filtered.map((pt) => ({
      ...pt,
      // Ensure strictly positive numbers for Recharts log scale
      btcPlot: pt.btcUsd && pt.btcUsd > 0 ? pt.btcUsd : null,
      sp500Plot: pt.sp500 && pt.sp500 > 0 ? pt.sp500 : null,
      equityIndexPlot: Math.max(1, pt.globalEquityIndex),
      cryptoIndexPlot: pt.cryptoIndex && pt.cryptoIndex > 0 ? pt.cryptoIndex : null,
    }));
  }, [historySeries, historyMarket, eraFilter]);

  const latestPt = historySeries[historySeries.length - 1];
  const sp500Cagr = latestPt?.sp500 ? computeCagr(44.06, latestPt.sp500, 2026 - 1957) : 7.52;
  const djiaCagr = latestPt?.djia ? computeCagr(40.94, latestPt.djia, 2026 - 1896) : 5.57;
  const btcCagrSince2011 = latestPt?.btcUsd ? computeCagr(1.0, latestPt.btcUsd, 2026 - 2011) : 116.4;

  const { sort: marketsSort, onSort: onSortMarkets } = useTableSort<
    'instrument' | 'price' | 'change24h' | 'marketCap' | 'volatility'
  >();

  const filteredAssets = React.useMemo(() => {
    const matches = marketAssets.filter((a) => {
      if (regionFilter === 'ALL') return true;
      if (regionFilter === 'crypto') return a.assetClass === 'crypto';
      return a.region === regionFilter;
    });
    const prioritized = prioritizeAssetsForCountry(matches, preferredCountry);
    return sortTableRows(prioritized, marketsSort, {
      instrument: (a) => `${a.symbol} ${a.name}`,
      price: (a) => convertCurrency(a.price, a.currency, baseCurrency),
      change24h: (a) => a.change24h,
      marketCap: (a) => parseCompactMetric(a.marketCapLabel),
      volatility: (a) => a.volatility,
    });
  }, [marketAssets, regionFilter, preferredCountry, marketsSort, baseCurrency]);

  const breachesPreview = React.useMemo(
    () => slicePreviewItems(volatilityBreaches, showAllBreaches, 3),
    [volatilityBreaches, showAllBreaches]
  );

  const marketsAssetsPreview = React.useMemo(
    () => slicePreviewItems(filteredAssets, showAllMarketsAssets, 6),
    [filteredAssets, showAllMarketsAssets]
  );

  const filteredMilestones = React.useMemo(() => {
    if (historyMarket === 'compare') return milestones;
    return milestones.filter((m) => m.market === historyMarket);
  }, [milestones, historyMarket]);

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPro) {
      onOpenProModal();
      return;
    }
    setAlertError('');
    const num = Number(alertTarget);
    if (!Number.isFinite(num) || num <= 0) {
      setAlertError('Enter a valid positive target price or % threshold.');
      return;
    }
    const asset = marketAssets.find((a) => a.symbol === alertSymbol);
    if (!asset) {
      setAlertError('Select a valid asset.');
      return;
    }

    onCreateAlert({
      symbol: asset.symbol,
      assetName: asset.name,
      condition: alertCondition,
      targetPrice: num,
      currentPrice: asset.price,
      active: true,
    });
    setAlertTarget('');
  };

  return (
    <div className="space-y-6">
      {/* Realistic 3D Global Crypto Stats: Market Cap, 24H Volume, Fear & Greed, Trajectory & Dominance */}
      <GlobalCryptoStats3D />

      {/* Full Institutional Screener: Buy/Sell Signals & Bullish vs. Bearish Breakdown */}
      <ScreenerSignalBoard
        marketAssets={marketAssets}
        baseCurrency={baseCurrency}
        preferredCountry={preferredCountry}
        watchlistSymbols={watchlistSymbols}
        onToggleWatchlist={onToggleWatchlist}
        onSelectAsset={(asset) => onSelectAsset(asset, false)}
        onOpenExternalInApp={onOpenExternalInApp}
        onQuickCsvExport={onQuickCsvExport}
        onQuickPdfExport={onQuickPdfExport}
        onOpenExportModal={onOpenExportModal}
        compact={false}
      />

      {/* Automatic 24h Volatility Alert Monitor & Visual Warning */}
      <section
        aria-label="Automatic 24-Hour Volatility Monitor"
        className="gem-ruby-section rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert
                className={`w-4 h-4 ${
                  volatilityBreaches.length > 0 ? 'text-[#B91C1C]' : 'text-[#0D6E4F]'
                }`}
              />
              <h2 className="font-display text-base font-bold text-slate-900">
                24-Hour Volatility Auto-Alert Guardrail
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Automatically triggers alerts and visual warnings whenever any asset&apos;s 24h move exceeds your threshold
            </p>
          </div>

          <form
            onSubmit={handleApplyThreshold}
            noValidate
            className="flex flex-wrap items-center gap-2"
          >
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {[1.5, 2.5, 4.0, 5.0].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeVolatilityThreshold(preset)}
                  className={`px-2.5 py-1 text-xs font-mono-num font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    Math.abs(volatilityThresholdPct - preset) < 0.01
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ±{preset}%
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="vol-threshold-input" className="sr-only">
                24-hour volatility alert threshold percentage
              </label>
              <input
                id="vol-threshold-input"
                type="number"
                step="0.25"
                min="0.25"
                max="50"
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="w-20 h-9 px-2.5 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900 bg-white"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
              >
                Set % Limit
              </button>
            </div>
          </form>
        </div>

        {thresholdError && (
          <p role="alert" className="text-xs font-medium text-[#B91C1C] mt-2">
            {thresholdError}
          </p>
        )}

        {volatilityBreaches.length > 0 ? (
          <div
            role="alert"
            data-testid="volatility-warning-banner"
            className="mt-4 p-4 rounded-xl bg-red-50/80 border border-red-200 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-[#991B1B]">
                    Volatility Warning: {volatilityBreaches.length}{' '}
                    {volatilityBreaches.length === 1 ? 'asset exceeded' : 'assets exceeded'} your ±
                    {volatilityThresholdPct}% 24-hour threshold
                  </p>
                  <p className="text-xs text-[#7F1D1D] mt-0.5">
                    {isPro
                      ? 'Automatic Pro alerts have been dispatched to your Notification Drawer, Gmail, and Mobile Push channels.'
                      : 'Buy Pro Version ($10/month) to receive instant Google Email (Gmail) and Mobile Push notifications whenever assets exceed your threshold.'}
                  </p>
                </div>
              </div>
              {!isPro && (
                <button
                  type="button"
                  onClick={onOpenProModal}
                  className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Buy Pro ($10/mo)
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {breachesPreview.visibleItems.map((b) => (
                <div
                  key={b.symbol}
                  data-testid={`vol-breach-${b.symbol}`}
                  className="p-3 rounded-xl bg-white border border-red-200/90 flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const found = marketAssets.find((m) => m.symbol === b.symbol);
                      if (found) onSelectAsset(found, false);
                    }}
                    className="min-w-0 text-left group"
                  >
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-mono-num font-bold text-slate-900 group-hover:text-[#0D6E4F] transition-colors">
                        {b.symbol}
                      </span>
                      <span
                        className={`font-mono-num font-bold ${
                          b.direction === 'surge' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {b.change24h >= 0 ? '+' : ''}
                        {b.change24h.toFixed(2)}%
                      </span>
                      <span className="text-[10px] font-semibold text-[#B91C1C]">
                        · {b.severity}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">
                      {b.name} · {formatMoney(b.price, b.currency)}
                    </p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInspectSentiment(b.symbol)}
                      className="h-7 px-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700"
                    >
                      D3
                    </button>
                    {(() => {
                      const matched = marketAssets.find((m) => m.symbol === b.symbol);
                      if (matched && isBinanceTradeableAsset(matched)) {
                        return (
                          <a
                            href={BINANCE_REFERRAL_LINK}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-external-browser="true"
                            className="h-7 px-2 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-[11px] font-semibold inline-flex items-center"
                          >
                            Binance
                          </a>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            if (matched) onSelectAsset(matched, false);
                          }}
                          className="h-7 px-2 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-[11px] font-semibold inline-flex items-center"
                        >
                          Chart
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
            <ShowMoreAssetsButton
              totalCount={volatilityBreaches.length}
              visibleCount={breachesPreview.visibleCount}
              defaultLimit={3}
              expanded={breachesPreview.isExpanded}
              onToggle={() => setShowAllBreaches((prev) => !prev)}
              nounPlural="alerts"
              testId="markets-breaches-show-more-btn"
              accent="amber"
            />
          </div>
        ) : (
          <div
            data-testid="volatility-calm-banner"
            className="mt-4 p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80 text-xs text-slate-700 flex items-center justify-between gap-2"
          >
            <span>
              All {marketAssets.length} tracked assets are currently within your ±
              <strong className="font-mono-num text-slate-900">
                {volatilityThresholdPct}%
              </strong>{' '}
              24-hour volatility guardrail.
            </span>
            <span className="text-[11px] font-semibold text-[#0D6E4F] shrink-0">
              Monitoring Active
            </span>
          </div>
        )}
      </section>

      {/* Upcoming & Ongoing Binance Airdrops + Referral Signup Strip */}
      <BinanceAirdropsHubCard
        variant="compact"
        preferredCountry={preferredCountry}
      />

      {/* Strong Buys Top-of-Markets Scanner (Low Volatility + High Relative Strength) */}
      <OpportunitiesView
        marketAssets={marketAssets}
        baseCurrency={baseCurrency}
        preferredCountry={preferredCountry}
        scope={opportunityScope}
        onChangeScope={onChangeOpportunityScope}
        volatilityThresholdPct={volatilityThresholdPct}
        variant="markets"
        isPro={isPro}
        onOpenProModal={onOpenProModal}
        alerts={alerts}
        onSelectAsset={onSelectAsset}
        onInspectSentiment={handleInspectSentiment}
        onCreateAlert={onCreateAlert}
      />

      {/* Free Users: Google AdSense | Paid Pro Users: Owner Paid Banner or Default Motivational Community Share Ad */}
      <FinanceAdSlot
        isPro={isPro}
        placement="markets"
        ownerPaidBanner={ownerPaidBanner}
        onOpenProModal={onOpenProModal}
      />

      {/* Global Day 1 to Present Market History Explorer */}
      <section className="gem-sapphire-section rounded-2xl p-4 sm:p-6 min-w-0 max-w-full overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                Global Market History
              </h2>
              <InfoGuideButton
                title="Long-Horizon Market History"
                summary="Compare multi-century equity returns against Bitcoin and global crypto capitalization on log or linear scales."
                bullets={[
                  'Equities archive spans 1602 (Amsterdam VOC), 1896 (DJIA), and 1957 (S&P 500) to today.',
                  'Crypto series starts from the Jan 3, 2009 Bitcoin Genesis Block.',
                  'Use Log Scale to compare percentage compounding across decades cleanly.',
                ]}
              />
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Equities (1602–Present) &amp; Crypto (2009–Present)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSyncLiveMarkets}
              disabled={isSyncing}
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing...' : 'Sync Quotes'}
            </button>
            <span className="text-[11px] text-slate-500">
              {marketSource === 'live' ? 'Live Feed' : 'Verified Archive'} · {lastUpdated}
            </span>
          </div>
        </div>

        {/* Historical Controls — strictly contained for zero mobile horizontal bleed */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 mt-4 min-w-0 max-w-full">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar">
            {(
              [
                ['stocks', 'Equities', 'Equities (1602–26)'],
                ['crypto', 'Crypto', 'Crypto (2009–26)'],
                ['compare', 'Crypto vs Equities', 'Crypto vs Equities'],
              ] as const
            ).map(([key, mobileLabel, desktopLabel]) => (
              <button
                key={key}
                type="button"
                data-testid={`markets-history-tab-${key}`}
                onClick={() => {
                  setHistoryMarket(key);
                  if (key === 'crypto') setEraFilter('crypto_era');
                }}
                className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 text-center ${
                  historyMarket === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="sm:hidden">{mobileLabel}</span>
                <span className="hidden sm:inline">{desktopLabel}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            {historyMarket !== 'crypto' && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl max-w-full overflow-x-auto no-scrollbar">
                {(
                  [
                    ['day1', 'Since 1602'],
                    ['modern', '1957–2026'],
                    ['crypto_era', '2009–2026'],
                  ] as const
                ).map(([era, label]) => (
                  <button
                    key={era}
                    type="button"
                    onClick={() => setEraFilter(era)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      eraFilter === era
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setScaleMode('log')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
                  scaleMode === 'log'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Log Scale
              </button>
              <button
                type="button"
                onClick={() => setScaleMode('linear')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
                  scaleMode === 'linear'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Linear
              </button>
            </div>
          </div>
        </div>

        {/* Day 1 Benchmark KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pb-5 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Share Market Day 1</p>
            <p className="text-sm font-semibold text-slate-900 mt-1">
              Aug 1602 · Amsterdam VOC
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
              DJIA 1896 CAGR: {djiaCagr}% / yr
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">S&amp;P 500 (Since Mar 1957)</p>
            <p className="text-sm font-semibold font-mono-num text-slate-900 mt-1">
              44.06 → {latestPt?.sp500?.toLocaleString('en-US') ?? '6,540'}
            </p>
            <p className="text-xs text-[#15803D] mt-0.5 font-mono-num">
              +{sp500Cagr}% annualized price CAGR
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Crypto Market Day 1</p>
            <p className="text-sm font-semibold text-slate-900 mt-1">
              Jan 3, 2009 · BTC Genesis
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
              First quote: $0.00099 / BTC
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Bitcoin (Since $1 Parity 2011)</p>
            <p className="text-sm font-semibold font-mono-num text-slate-900 mt-1">
              $1.00 → {formatMoney(latestPt?.btcUsd ?? 108450, 'USD')}
            </p>
            <p className="text-xs text-[#0D6E4F] mt-0.5 font-mono-num">
              +{btcCagrSince2011}% CAGR · $3.89T Total Cap
            </p>
          </div>
        </div>

        {/* Historical Chart */}
        <div className="mt-5 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {historyMarket === 'stocks' ? (
              <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="equityHistoryFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E293B" stopOpacity={0.16} />
                    <stop offset="95%" stopColor="#1E293B" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={36}
                  tickMargin={6}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  scale={scaleMode}
                  domain={scaleMode === 'log' ? ['auto', 'auto'] : [0, 'auto']}
                  width={72}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => Number(v).toLocaleString('en-US')}
                />
                <Tooltip
                  formatter={(value) => [
                    Number(value).toLocaleString('en-US'),
                    eraFilter === 'day1' ? 'Global Equity Index (1602=100)' : 'S&P 500',
                  ]}
                  labelFormatter={(label, payload) => {
                    const ev = payload?.[0]?.payload?.event;
                    return ev ? `${label} — ${ev}` : String(label);
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={eraFilter === 'day1' ? 'equityIndexPlot' : 'sp500Plot'}
                  stroke="#1E293B"
                  strokeWidth={2}
                  fill="url(#equityHistoryFill)"
                  connectNulls
                  isAnimationActive={false}
                />
              </AreaChart>
            ) : historyMarket === 'crypto' ? (
              <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="cryptoHistoryFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D6E4F" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0D6E4F" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={36}
                  tickMargin={6}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  scale={scaleMode}
                  domain={scaleMode === 'log' ? [0.0005, 'auto'] : [0, 'auto']}
                  width={76}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) =>
                    Number(v) < 1 ? `$${Number(v).toFixed(4)}` : `$${Number(v).toLocaleString('en-US')}`
                  }
                />
                <Tooltip
                  formatter={(value) => [
                    Number(value) < 1
                      ? `$${Number(value).toFixed(5)}`
                      : `$${Number(value).toLocaleString('en-US')}`,
                    'Bitcoin (USD)',
                  ]}
                  labelFormatter={(label, payload) => {
                    const ev = payload?.[0]?.payload?.event;
                    return ev ? `${label} — ${ev}` : String(label);
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="btcPlot"
                  stroke="#0D6E4F"
                  strokeWidth={2}
                  fill="url(#cryptoHistoryFill)"
                  connectNulls
                  isAnimationActive={false}
                />
              </AreaChart>
            ) : (
              <LineChart
                data={historySeries.filter((p) => p.year >= 2009)}
                margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={36}
                  tickMargin={6}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  scale={scaleMode}
                  domain={scaleMode === 'log' ? ['auto', 'auto'] : [0, 'auto']}
                  width={76}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) =>
                    Number(v) >= 1_000_000
                      ? `${(Number(v) / 1_000_000).toFixed(0)}M`
                      : Number(v).toLocaleString('en-US')
                  }
                />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="globalEquityIndex"
                  name="Global Equity Index"
                  stroke="#1E293B"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="cryptoIndex"
                  name="Crypto Index (2009=100)"
                  stroke="#0D6E4F"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Historical Milestones Timeline */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <h3 className="text-xs font-semibold text-slate-500 mb-3">
            Historical Market Milestones
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredMilestones.slice(0, 4).map((m) => (
              <div
                key={`${m.year}-${m.title}`}
                className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono-num font-semibold text-slate-900">
                    {m.year}
                  </span>
                  <span className="font-mono-num text-[#0D6E4F] font-medium">
                    {m.metric}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-900 mt-1.5">
                  {m.title}
                </p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {m.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* D3 News-Driven Sentiment vs Price Fluctuations Visualization */}
      <div ref={sentimentSectionRef}>
        <SentimentCorrelationChart
          assets={marketAssets}
          selectedSymbol={sentimentSymbol}
          onSelectSymbol={setSentimentSymbol}
          baseCurrency={baseCurrency}
          preferredCountry={preferredCountry}
          onSelectAsset={(asset) => onSelectAsset(asset, false)}
        />
      </div>

      {/* Price Prediction & Volatility Cycle Research Bot — All-Cap Volatile Cryptos + Stocks */}
      <VolatilityCycleResearchBot
        marketAssets={marketAssets}
        baseCurrency={baseCurrency}
        preferredCountry={preferredCountry}
        onSelectAsset={onSelectAsset}
        defaultSymbol="BTC"
      />

      {/* Zero-Miss Volatility Radar (Down & Up Moments) + New/Emerging Asset Classes */}
      <VolatilityOpportunityRadar
        baseCurrency={baseCurrency}
        marketAssets={marketAssets}
        alerts={alerts}
        isPro={isPro}
        onOpenProModal={onOpenProModal}
        onCreateAlert={onCreateAlert}
        onInspectSentiment={handleInspectSentiment}
        onSelectAsset={(asset) => onSelectAsset(asset, false)}
      />

      {/* Worldwide Markets Table + Customizable Investment Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Global &amp; Regional Markets
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live prices in {baseCurrency}, multi-timeframe charts, and sentiment analytics
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
              {(
                [
                  ['ALL', 'All Global'],
                  ['India', 'India NSE'],
                  ['crypto', 'Crypto & RWA'],
                  ['US', 'US'],
                  ['Europe', 'Europe'],
                  ['Asia', 'Asia'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeRegionFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    regionFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <SortableTh label="Instrument" sortKey="instrument" sort={marketsSort} onSort={onSortMarkets} defaultDir="asc" className="py-2.5 pr-4" />
                  <SortableTh label={`Price (${baseCurrency})`} sortKey="price" sort={marketsSort} onSort={onSortMarkets} align="right" className="py-2.5 px-3 text-right" />
                  <SortableTh label="24h" sortKey="change24h" sort={marketsSort} onSort={onSortMarkets} align="right" className="py-2.5 px-3 text-right" />
                  <SortableTh label="Market Cap" sortKey="marketCap" sort={marketsSort} onSort={onSortMarkets} align="right" className="py-2.5 px-3 text-right" />
                  <SortableTh label="Vol" sortKey="volatility" sort={marketsSort} onSort={onSortMarkets} align="right" className="py-2.5 px-3 text-right" />
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {marketsAssetsPreview.visibleItems.map((a) => (
                  <tr key={a.symbol} className="hover:bg-[#F7F8FA] transition-colors">
                    <td className="py-3.5 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectAsset(a, false)}
                        className="text-left group"
                      >
                        <p className="font-semibold text-slate-900 group-hover:text-[#0D6E4F] transition-colors">
                          {a.symbol}{' '}
                          <span className="font-normal text-slate-600">{a.name}</span>
                          {breachSymbolSet.has(a.symbol) && (
                            <span className="ml-2 text-[11px] font-semibold text-[#B91C1C]">
                              · Vol Alert
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {ASSET_CLASS_LABELS[a.assetClass]} · {a.exchange}
                        </p>
                        <GemBadgeList
                          badges={gemBadgesBySymbol.get(a.symbol) ?? []}
                          symbol={`markets-${a.symbol}`}
                          compact
                        />
                      </button>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num">
                      <p className="font-semibold text-slate-900">
                        {formatMoney(
                          convertCurrency(a.price, a.currency, baseCurrency),
                          baseCurrency
                        )}
                      </p>
                      {a.currency !== baseCurrency && (
                        <p className="text-[11px] text-slate-500">
                          {formatMoney(a.price, a.currency)}
                        </p>
                      )}
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right font-mono-num text-xs font-semibold ${
                        a.change24h >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {a.change24h >= 0 ? '+' : ''}
                      {a.change24h.toFixed(2)}%
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num text-xs text-slate-700">
                      {a.marketCapLabel}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-num text-xs text-slate-600">
                      {a.volatility}%
                    </td>
                    <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectAsset(a, false)}
                          aria-label={`Open ${a.symbol} chart and details`}
                          className="px-3 py-1.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold transition-colors inline-flex items-center"
                        >
                          Chart
                        </button>
                        {isBinanceTradeableAsset(a) ? (
                          <a
                            href={BINANCE_REFERRAL_LINK}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-external-browser="true"
                            aria-label={`Trade ${a.symbol} on Binance`}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors inline-flex items-center"
                          >
                            Binance
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleInspectSentiment(a.symbol)}
                            aria-label={`Inspect ${a.symbol} sentiment trend`}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                          >
                            Sentiment
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ShowMoreAssetsButton
            totalCount={filteredAssets.length}
            visibleCount={marketsAssetsPreview.visibleCount}
            defaultLimit={6}
            expanded={marketsAssetsPreview.isExpanded}
            onToggle={() => setShowAllMarketsAssets((prev) => !prev)}
            nounPlural="assets"
            testId="markets-assets-show-more-btn"
            accent="emerald"
          />
        </section>

        {/* Customizable Investment Alerts */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Customizable Investment Alerts
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set price breakouts, dip entries, or volatility triggers delivered via Gmail &amp; Mobile Push
            </p>
          </div>

          {!isPro ? (
            <div
              data-testid="markets-alert-pro-gate"
              className="flex-1 flex flex-col items-center justify-center text-center p-5 rounded-xl bg-[#FAFBFD] border border-slate-200 space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#0D6E4F]/10 text-[#0D6E4F] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Buy Pro Version ($10/month)
                </p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Investment opportunity notifications via Google Email (Gmail) and Mobile Push are exclusively available to subscribed Pro users.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenProModal}
                className="w-full h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Buy Pro Version — $10/month
              </button>
            </div>
          ) : (
            <>
              <form onSubmit={handleCreateAlert} className="space-y-3 pb-5 border-b border-slate-100">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="alert-symbol"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Asset
                    </label>
                    <select
                      id="alert-symbol"
                      value={alertSymbol}
                      onChange={(e) => setAlertSymbol(e.target.value)}
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 bg-white"
                    >
                      {marketAssets.map((a) => (
                        <option key={a.symbol} value={a.symbol}>
                          {a.symbol} ({formatMoney(a.price, a.currency)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="alert-condition"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Trigger Rule
                    </label>
                    <select
                      id="alert-condition"
                      value={alertCondition}
                      onChange={(e) =>
                        setAlertCondition(
                          e.target.value as 'above' | 'below' | 'pct_move'
                        )
                      }
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 bg-white"
                    >
                      <option value="above">Price Above</option>
                      <option value="below">Price Below</option>
                      <option value="pct_move">24h Move % &ge;</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label
                      htmlFor="alert-target"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {alertCondition === 'pct_move' ? 'Move Threshold (%)' : 'Target Price'}
                    </label>
                    <input
                      id="alert-target"
                      type="number"
                      step="any"
                      value={alertTarget}
                      onChange={(e) => setAlertTarget(e.target.value)}
                      placeholder={alertCondition === 'pct_move' ? '5.0' : '115000'}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <BellPlus className="w-3.5 h-3.5" />
                    Add Alert
                  </button>
                </div>

                {alertError && (
                  <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                    {alertError}
                  </p>
                )}
              </form>

              <div className="mt-4 space-y-2.5 flex-1">
                {alerts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No alerts configured yet.
                  </p>
                ) : (
                  alerts.map((al) => (
                    <div
                      key={al.id}
                      className="p-3 rounded-xl border border-slate-200/90 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-mono-num font-bold text-slate-900">
                            {al.symbol}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600">
                            {al.condition === 'above'
                              ? `Above ${al.targetPrice.toLocaleString('en-US')}`
                              : al.condition === 'below'
                                ? `Below ${al.targetPrice.toLocaleString('en-US')}`
                                : `24h Move ≥ ${al.targetPrice}%`}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {al.triggered
                            ? 'Triggered · Notification sent'
                            : al.active
                              ? 'Active monitoring'
                              : 'Paused'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleAlert(al.id)}
                          aria-label={
                            al.active
                              ? `Pause ${al.symbol} alert`
                              : `Resume ${al.symbol} alert`
                          }
                          className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center transition-colors ${
                            al.active
                              ? 'text-[#0D6E4F] bg-[#0D6E4F]/10'
                              : 'text-slate-400 bg-slate-100'
                          }`}
                        >
                          <BellRing className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAlert(al.id)}
                          aria-label={`Delete ${al.symbol} alert`}
                          className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-[#B91C1C] hover:bg-red-50 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
