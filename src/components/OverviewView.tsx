import React from 'react';
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Bot,
  Database,
  Download,
  ExternalLink,
  Film,
  FlaskConical,
  Globe2,
  Plus,
  Presentation,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {
  AssetClass,
  CountryCode,
  CurrencyAccount,
  CurrencyCode,
  GlobalMarketAsset,
  Holding,
  MarketAlert,
} from '../types';
import { PORTFOLIO_HISTORY_RANGES } from '../data/seedData';
import { COUNTRY_OPTIONS, getCountryConfig } from '../utils/country';
import {
  ASSET_CLASS_LABELS,
  convertCurrency,
  formatMoney,
  type PortfolioSummary,
  type RiskAssessment,
} from '../utils/finance';
import { BinanceReadOnlyCard } from './BinanceReadOnlyCard';
import { FinanceAdSlot } from './FinanceAdSlot';
import { CURRENCIES } from './Navigation';
import { OpportunitiesView } from './OpportunitiesView';
import { ScreenerSignalBoard } from './ScreenerSignalBoard';
import { SmartResearchBotPanel } from './SmartResearchBotPanel';
import { VolatilityCycleResearchBot } from './VolatilityCycleResearchBot';

const PresentationSlidesDeck = React.lazy(() =>
  import('./BotAndGemPresentationModal').then((m) => ({
    default: m.PresentationSlidesDeck,
  }))
);
const PresentationVideoStudio = React.lazy(() =>
  import('./PresentationVideoStudio').then((m) => ({
    default: m.PresentationVideoStudio,
  }))
);
import { BINANCE_REFERRAL_LINK } from '../utils/referral';
import { isBinanceTradeableAsset } from '../utils/tradingVenue';
import type { OwnerPaidBannerConfig } from '../utils/ads';
import type { AdminBotPricingConfig } from '../utils/binanceBotBilling';
import type { AssetChartTimeframe } from '../utils/assetChart';
import { evaluateAssetScreenerRow } from '../utils/screener';
import type { OpportunityScopeFilter, PortfolioRange } from '../utils/userSettings';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { InfoGuideButton } from './InfoGuideButton';
import { AdminHourlyLearningCard } from './AdminHourlyLearningCard';
import { BinanceDecemberPromoCard } from './BinanceDecemberPromoCard';
import { BinanceAirdropsHubCard } from './BinanceAirdropsHubCard';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { slicePreviewItems } from '../utils/assetListPreview';

const ALLOCATION_COLORS: Record<AssetClass, string> = {
  crypto: '#0D6E4F',
  stocks: '#1E293B',
  etf: '#334155',
  commodities: '#B45309',
  bonds: '#64748B',
  reit: '#94A3B8',
};

interface Props {
  preferredCountry: CountryCode;
  onChangePreferredCountry: (country: CountryCode) => void;
  baseCurrency: CurrencyCode;
  onChangeBaseCurrency: (currency: CurrencyCode) => void;
  portfolioRange: PortfolioRange;
  onChangePortfolioRange: (range: PortfolioRange) => void;
  chartTimeframe: AssetChartTimeframe;
  onChangeChartTimeframe: (tf: AssetChartTimeframe) => void;
  opportunityScope: OpportunityScopeFilter;
  onChangeOpportunityScope: (scope: OpportunityScopeFilter) => void;
  accounts: CurrencyAccount[];
  holdings: Holding[];
  marketAssets: GlobalMarketAsset[];
  alerts: MarketAlert[];
  watchlistSymbols: string[];
  onToggleWatchlist: (symbol: string) => void;
  volatilityThresholdPct: number;
  summary: PortfolioSummary;
  risk: RiskAssessment;
  isPro: boolean;
  ownerPaidBanner: OwnerPaidBannerConfig | null;
  adminBotPricing?: AdminBotPricingConfig;
  isAppAdmin?: boolean;
  adminUserId?: string | null;
  isCloudSignedIn?: boolean;
  onOpenAdminPricing?: () => void;
  onOpenProModal: () => void;
  onCreateAlert: (alert: Omit<MarketAlert, 'id' | 'triggered'>) => void;
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
  onOpenExternalInApp: (url: string, title?: string) => void;
  onOpenExplorer: () => void;
  onOpenExportModal: (defaultSearch?: string) => void;
  onQuickCsvExport: (searchQuery: string) => void;
  onQuickPdfExport: (searchQuery: string) => void;
  onOpenDataSources: () => void;
  onOpenFxConvert: () => void;
  onOpenDeposit: () => void;
  onExploreAllMarkets: () => void;
  onOpenRealBot: () => void;
  onOpenPaperBot: () => void;
  onOpenPaperFutures?: () => void;
  onOpenPresentation?: (mode?: 'slides' | 'video', slideIndex?: number) => void;
  suppressPresentationAutoplay?: boolean;
}

export const OverviewView: React.FC<Props> = ({
  preferredCountry,
  onChangePreferredCountry,
  baseCurrency,
  onChangeBaseCurrency,
  portfolioRange,
  onChangePortfolioRange,
  chartTimeframe,
  onChangeChartTimeframe,
  opportunityScope,
  onChangeOpportunityScope,
  accounts,
  holdings,
  marketAssets,
  alerts,
  watchlistSymbols,
  onToggleWatchlist,
  volatilityThresholdPct,
  summary,
  risk,
  isPro,
  ownerPaidBanner,
  adminBotPricing,
  isAppAdmin,
  adminUserId = null,
  isCloudSignedIn = false,
  onOpenAdminPricing,
  onOpenProModal,
  onCreateAlert,
  onSelectAsset,
  onOpenExternalInApp,
  onOpenExplorer,
  onOpenExportModal,
  onQuickCsvExport,
  onQuickPdfExport,
  onOpenDataSources,
  onOpenFxConvert,
  onOpenDeposit,
  onExploreAllMarkets,
  onOpenRealBot,
  onOpenPaperBot,
  onOpenPaperFutures,
  onOpenPresentation,
  suppressPresentationAutoplay = false,
}) => {
  const inlineVideoSectionRef = React.useRef<HTMLElement | null>(null);
  const inlineSlidesSectionRef = React.useRef<HTMLElement | null>(null);
  const [assetFilter, setAssetFilter] = React.useState<'all' | AssetClass>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [showAllAccounts, setShowAllAccounts] = React.useState(false);
  const [showAllHoldings, setShowAllHoldings] = React.useState(false);
  React.useEffect(() => {
    setShowAllHoldings(false);
  }, [assetFilter, searchQuery]);
  const { sort: holdingsSort, onSort: onSortHoldings } = useTableSort<
    'asset' | 'signal' | 'quantity' | 'price' | 'change24h' | 'value' | 'pnl'
  >('value', 'desc');
  const countryConfig = getCountryConfig(preferredCountry);

  const chartData = React.useMemo(
    () =>
      PORTFOLIO_HISTORY_RANGES[portfolioRange].map((pt) => ({
        label: pt.label,
        value: Math.round(summary.totalNetWorth * pt.factor),
      })),
    [portfolioRange, summary.totalNetWorth]
  );

  const filteredHoldings = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = holdings
      .filter((h) => (assetFilter === 'all' ? true : h.assetClass === assetFilter))
      .filter(
        (h) =>
          !q ||
          h.symbol.toLowerCase().includes(q) ||
          h.name.toLowerCase().includes(q) ||
          h.exchange.toLowerCase().includes(q)
      );

    return sortTableRows(base, holdingsSort, {
      asset: (h) => `${h.symbol} ${h.name}`,
      signal: (h) => {
        const matched = marketAssets.find((m) => m.symbol === h.symbol);
        return matched ? matched.change24h : h.change24h;
      },
      quantity: (h) => h.quantity,
      price: (h) => convertCurrency(h.currentPrice, h.currency, baseCurrency),
      change24h: (h) => h.change24h,
      value: (h) => convertCurrency(h.quantity * h.currentPrice, h.currency, baseCurrency),
      pnl: (h) =>
        convertCurrency(h.quantity * h.currentPrice, h.currency, baseCurrency) -
        convertCurrency(h.quantity * h.avgBuyPrice, h.currency, baseCurrency),
    });
  }, [holdings, assetFilter, searchQuery, baseCurrency, holdingsSort, marketAssets]);

  const accountsPreview = React.useMemo(
    () => slicePreviewItems(accounts, showAllAccounts, 4),
    [accounts, showAllAccounts]
  );
  const holdingsPreview = React.useMemo(
    () => slicePreviewItems(filteredHoldings, showAllHoldings, 5),
    [filteredHoldings, showAllHoldings]
  );

  const isPositive24h = summary.change24hValue >= 0;
  const isPositiveUnrealized = summary.unrealizedPnl >= 0;

  return (
    <div className="space-y-5">
      {/* Top-of-Home Country, Currency & Quick Tools Bar */}
      <section
        aria-label="Country and Currency Preferences"
        data-testid="home-country-currency-bar"
        className="gem-gold-section rounded-2xl px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
            <Globe2 className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-extrabold text-slate-900 dark:text-[#FDE68A] truncate">
                {countryConfig.name} · {baseCurrency}
              </p>
              <InfoGuideButton
                title="Global Region & Currency"
                summary="Default is Global (USD) worldwide. Switch anytime to localize markets and exchange display."
                points={[
                  'All settings auto-save permanently to your account.',
                  'Switch currency to view prices and P&L in USD, EUR, GBP, JPY, INR, or CHF.',
                ]}
              />
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
              {countryConfig.localExchangeLabel} · Auto-saved
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <select
              id="home-country-select"
              data-testid="home-country-select"
              aria-label="Preferred Country"
              value={preferredCountry}
              onChange={(e) => onChangePreferredCountry(e.target.value as CountryCode)}
              className="w-full sm:w-auto h-9 px-2.5 rounded-xl border border-amber-500/30 bg-white/90 dark:bg-[#0B1222] text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              id="home-currency-select"
              data-testid="home-currency-select"
              aria-label="Display Currency"
              value={baseCurrency}
              onChange={(e) => onChangeBaseCurrency(e.target.value as CurrencyCode)}
              className="w-full sm:w-auto h-9 px-2.5 rounded-xl border border-amber-500/30 bg-white/90 dark:bg-[#0B1222] text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onOpenExplorer}
              className="flex-1 sm:flex-initial h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-[#0B1222] hover:border-amber-400/50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-amber-500" />
              Explore
            </button>
            <button
              type="button"
              onClick={() => onOpenExportModal('')}
              className="flex-1 sm:flex-initial h-9 px-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-[#FDE68A] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              CSV / PDF
            </button>
            <button
              type="button"
              onClick={onOpenDataSources}
              className="flex-1 sm:flex-initial h-9 px-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              Sources
            </button>
          </div>
        </div>
      </section>

      {/* Admin Today's Report: 24h Full Trading Stats + Hourly Binance Learning Report */}
      {isAppAdmin && (
        <div id="admin-today-report" data-testid="home-admin-today-report">
          <AdminHourlyLearningCard
            adminUserId={adminUserId}
            isCloudSignedIn={isCloudSignedIn}
          />
        </div>
      )}

      {/* Time-Gated Binance December Referral Tournament Promo (Auto-hides after 31 Dec 2026) */}
      <BinanceDecemberPromoCard
        variant="full"
        preferredCountry={preferredCountry}
        isAppAdmin={isAppAdmin}
      />

      {/* Upcoming & Ongoing Binance Airdrops + Referral Funnel (India en-IN / Global en) */}
      <BinanceAirdropsHubCard
        variant="full"
        preferredCountry={preferredCountry}
        isAppAdmin={isAppAdmin}
        isCloudSignedIn={isCloudSignedIn}
      />

      {/* Direct On-Screen Video Presentation at Top of Home Tab */}
      <section
        ref={inlineVideoSectionRef}
        id="home-inline-video-section"
        data-testid="home-inline-video-section"
        aria-label="Complete Motivational Explainer Video Presentation"
        className="rounded-2xl bg-white dark:bg-[#090F1E] border border-slate-200 dark:border-amber-500/30 p-4 sm:p-5 shadow-sm"
      >
        <React.Suspense
          fallback={
            <div className="h-64 rounded-xl bg-slate-100/80 dark:bg-[#0B1222] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Loading studio video presenter…
            </div>
          }
        >
          <PresentationVideoStudio
            preferredCountry={preferredCountry}
            autoPlayOnVisible={!suppressPresentationAutoplay}
            suppressAutoplay={suppressPresentationAutoplay}
          />
        </React.Suspense>
      </section>

      {/* Interactive Auto-Advancing Visual Strategy Slides Directly Below Video */}
      <section
        ref={inlineSlidesSectionRef}
        id="home-inline-slides-section"
        data-testid="home-inline-slides-section"
        aria-label="Interactive Visual Strategy Slides"
      >
        <React.Suspense
          fallback={
            <div className="h-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Loading visual strategy slides…
            </div>
          }
        >
          <PresentationSlidesDeck
            variant="inline"
            autoPlaySlides={true}
            suppressAutoplay={suppressPresentationAutoplay}
            slideIntervalSec={8}
            onJumpToVideo={() => {
              inlineVideoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        </React.Suspense>
      </section>

      {/* Dedicated Binance Smart AI Bot Quick-Launchpad (Real Live Spot vs Paper Simulator separated) */}
      <section
        data-testid="overview-bot-launchpad"
        aria-label="Binance Smart AI Trading Bot Launchpad"
        className="rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <Bot className="w-4 h-4 shrink-0" />
              <span>AI Trading Workspace · Real &amp; Paper</span>
              <InfoGuideButton
                title="Binance Smart AI Bot"
                summary="Automated Spot & Futures execution with strict capital protection."
                points={[
                  'Real Bot: Uses your Binance API key with 30% Safety Vault & Withdrawals OFF.',
                  'Paper Bot: Practice risk-free with $10,000 virtual USDT and identical signals.',
                ]}
              />
            </div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Binance Smart AI Trading Bot
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Launch Real Live Spot/Futures or risk-free $10k Paper Simulator with identical controls.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="overview-open-real-bot-btn"
              onClick={onOpenRealBot}
              className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Open Real Live Bot (USDT)</span>
            </button>
            <button
              type="button"
              data-testid="overview-open-paper-bot-btn"
              onClick={onOpenPaperBot}
              className="h-10 px-4 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-800 dark:text-sky-300 text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <FlaskConical className="w-4 h-4" />
              <span>Open Paper Simulator ($0 Risk)</span>
            </button>
            {onOpenPaperFutures && (
              <button
                type="button"
                data-testid="overview-open-paper-futures-btn"
                onClick={onOpenPaperFutures}
                className="h-10 px-4 rounded-xl border border-indigo-500/45 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200 text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <FlaskConical className="w-4 h-4" />
                <span>Paper Futures · 3-Mode Arena &amp; Quiz</span>
              </button>
            )}
            {onOpenPresentation && (
              <>
                <button
                  type="button"
                  data-testid="overview-open-presentation-btn"
                  onClick={() => onOpenPresentation('slides', 0)}
                  className="h-10 px-4 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-[#FDE68A] text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Presentation className="w-4 h-4" />
                  <span>Visual Slides</span>
                </button>
                <button
                  type="button"
                  data-testid="overview-open-video-btn"
                  onClick={() => onOpenPresentation('video', 0)}
                  className="h-10 px-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Film className="w-4 h-4" />
                  <span>Motivational Video</span>
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Price Prediction & Volatility Cycle Research Bot — Buy Low & Sell High Engine (Crypto & Stocks) */}
      <VolatilityCycleResearchBot
        marketAssets={marketAssets}
        baseCurrency={baseCurrency}
        preferredCountry={preferredCountry}
        onSelectAsset={onSelectAsset}
        defaultSymbol="SOL"
      />

      {/* Flagship Autonomous Smart AI Research Bot — Zero-Effort Profitable Trade Opportunities & Detailed Technical Chart Studio */}
      <SmartResearchBotPanel
        marketAssets={marketAssets}
        preferredCountry={preferredCountry}
        baseCurrency={baseCurrency}
        chartTimeframe={chartTimeframe}
        onChangeChartTimeframe={onChangeChartTimeframe}
        onSelectAsset={onSelectAsset}
        onOpenExternalInApp={onOpenExternalInApp}
        onQuickCsvExport={onQuickCsvExport}
        onQuickPdfExport={onQuickPdfExport}
      />

      {/* Buy / Sell Signal Screener — Bullish vs Bearish Asset-Wise */}
      <ScreenerSignalBoard
        marketAssets={marketAssets}
        baseCurrency={baseCurrency}
        preferredCountry={preferredCountry}
        watchlistSymbols={watchlistSymbols}
        onToggleWatchlist={onToggleWatchlist}
        onSelectAsset={onSelectAsset}
        onOpenExternalInApp={onOpenExternalInApp}
        onOpenExportModal={onOpenExportModal}
        onQuickCsvExport={onQuickCsvExport}
        onQuickPdfExport={onQuickPdfExport}
        compact
      />

      {/* Top-of-Dashboard All-Asset Investment Opportunities */}
      <OpportunitiesView
        marketAssets={marketAssets}
        baseCurrency={baseCurrency}
        preferredCountry={preferredCountry}
        scope={opportunityScope}
        onChangeScope={onChangeOpportunityScope}
        volatilityThresholdPct={volatilityThresholdPct}
        variant="overview"
        alerts={alerts}
        isPro={isPro}
        onOpenProModal={onOpenProModal}
        onCreateAlert={onCreateAlert}
        onSelectAsset={onSelectAsset}
        onExploreAllMarkets={onExploreAllMarkets}
      />

      {/* Focal Net Worth & KPI Strip */}
      <section className="gem-sapphire-section rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-medium text-slate-500">
                Total Net Worth ({baseCurrency})
              </p>
              <InfoGuideButton
                title="Live Portfolio Net Worth"
                summary="Aggregates your real multi-currency cash and tracked holdings in real time."
                points={[
                  'New accounts start clean at $0.00 with zero synthetic balances.',
                  'Add a deposit or connect your Binance API vault to track live equity.',
                ]}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
              <p
                data-testid="total-net-worth"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 font-mono-num"
              >
                {formatMoney(summary.totalNetWorth, baseCurrency)}
              </p>
              {summary.totalNetWorth > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-sm font-semibold font-mono-num ${
                    isPositive24h ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {isPositive24h ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4" />
                  )}
                  {isPositive24h ? '+' : ''}
                  {formatMoney(summary.change24hValue, baseCurrency)} (
                  {isPositive24h ? '+' : ''}
                  {summary.change24hPct.toFixed(2)}% 24h)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start md:self-auto max-w-full overflow-x-auto no-scrollbar">
            {(['1W', '1M', '3M', '1Y', 'ALL'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChangePortfolioRange(r)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  portfolioRange === r
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-5">
          <div>
            <p className="text-xs text-slate-500">Invested Assets</p>
            <p className="text-lg font-semibold font-mono-num text-slate-900 mt-1">
              {formatMoney(summary.totalInvestments, baseCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {holdings.length} global positions
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Multi-Currency Cash</p>
            <p className="text-lg font-semibold font-mono-num text-slate-900 mt-1">
              {formatMoney(summary.totalCash, baseCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Across {accounts.length} currencies
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Unrealized Return</p>
            <p
              className={`text-lg font-semibold font-mono-num mt-1 ${
                isPositiveUnrealized ? 'text-[#15803D]' : 'text-[#B91C1C]'
              }`}
            >
              {isPositiveUnrealized ? '+' : ''}
              {formatMoney(summary.unrealizedPnl, baseCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
              {isPositiveUnrealized ? '+' : ''}
              {summary.unrealizedPnlPct.toFixed(1)}% vs cost basis
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">Diversification Index</p>
            <p className="text-lg font-semibold font-mono-num text-slate-900 mt-1">
              {risk.diversificationScore} / 100
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {risk.riskTier} · {risk.weightedVolatilityPct}% vol
            </p>
          </div>
        </div>

        {summary.totalNetWorth <= 0 ? (
          <div
            data-testid="net-worth-empty-state"
            className="mt-6 rounded-xl border border-amber-500/25 bg-slate-50/70 dark:bg-[#0B1222]/80 px-5 py-7 text-center"
          >
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Your private portfolio starts clean at {formatMoney(0, baseCurrency)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Add a cash deposit, connect your Binance API, or test the $10,000 Paper Bot.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onOpenDeposit}
                className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Cash Deposit
              </button>
              <button
                type="button"
                onClick={onOpenRealBot}
                className="h-9 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Connect Binance Bot
              </button>
              <button
                type="button"
                onClick={onOpenPaperBot}
                className="h-9 px-3.5 rounded-xl border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                Try $10k Paper Bot
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="wealthCurveFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D6E4F" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0D6E4F" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={36}
                  tickMargin={6}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  domain={['auto', 'auto']}
                  width={74}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => formatMoney(Number(v), baseCurrency, true)}
                />
                <Tooltip
                  formatter={(value) => [
                    formatMoney(Number(value), baseCurrency),
                    'Net Worth',
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: 'none',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#0D6E4F"
                  strokeWidth={2}
                  fill="url(#wealthCurveFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Free Users: Google AdSense | Paid Pro Users: Owner Paid Banner or Default Motivational Community Share Ad */}
      <FinanceAdSlot
        isPro={isPro}
        placement="overview"
        ownerPaidBanner={ownerPaidBanner}
        onOpenProModal={onOpenProModal}
      />

      {/* Multi-Currency Accounts + Asset Allocation 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Multi-Currency Accounts
              </h2>
              <InfoGuideButton
                title="Multi-Currency Accounts"
                summary={`Track cash balances across USD, EUR, GBP, JPY, INR & CHF with instant conversion to ${baseCurrency}.`}
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenFxConvert}
                className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Convert FX
              </button>
              <button
                type="button"
                onClick={onOpenDeposit}
                className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Deposit
              </button>
            </div>
          </div>

          {accounts.length === 0 ? (
            <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700/80 px-4">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No cash accounts added yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Tap Deposit to record your first currency balance.
              </p>
              <button
                type="button"
                onClick={onOpenDeposit}
                className="mt-3 h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add First Deposit
              </button>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {accountsPreview.visibleItems.map((acc) => {
                  const converted = convertCurrency(
                    acc.balance,
                    acc.currency,
                    baseCurrency
                  );
                  return (
                    <div
                      key={acc.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-xs font-semibold text-[#0D6E4F]">
                            {acc.currency}
                          </span>
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {acc.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {acc.institution} · {acc.apy.toFixed(2)}% APY
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold font-mono-num text-slate-900">
                          {formatMoney(acc.balance, acc.currency)}
                        </p>
                        {acc.currency !== baseCurrency && (
                          <p className="text-xs font-mono-num text-slate-500 mt-0.5">
                            ≈ {formatMoney(converted, baseCurrency)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <ShowMoreAssetsButton
                totalCount={accounts.length}
                visibleCount={accountsPreview.visibleCount}
                defaultLimit={4}
                expanded={accountsPreview.isExpanded}
                onToggle={() => setShowAllAccounts((prev) => !prev)}
                nounPlural="accounts"
                testId="overview-accounts-show-more-btn"
                accent="emerald"
              />
            </>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Asset Allocation
            </h2>
            <InfoGuideButton
              title="Asset Allocation"
              summary="Live weight distribution across crypto, stocks, ETFs, commodities, bonds, and REITs."
            />
          </div>

          {holdings.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No invested positions yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Allocation updates automatically once you add positions or trade.
              </p>
            </div>
          ) : (
            <>
              <div className="h-44 mt-3">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.byAssetClass.filter((x) => x.value > 0)}
                      dataKey="value"
                      nameKey="label"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {summary.byAssetClass
                        .filter((x) => x.value > 0)
                        .map((entry) => (
                          <Cell
                            key={entry.assetClass}
                            fill={ALLOCATION_COLORS[entry.assetClass]}
                          />
                        ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatMoney(Number(value), baseCurrency)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 space-y-2.5 flex-1">
                {summary.byAssetClass.map((item) => (
                  <div
                    key={item.assetClass}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: ALLOCATION_COLORS[item.assetClass] }}
                      />
                      <span className="font-medium text-slate-700 truncate">
                        {item.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono-num shrink-0">
                      <span className="text-slate-500">
                        {formatMoney(item.value, baseCurrency, true)}
                      </span>
                      <span className="font-semibold text-slate-900 w-12 text-right">
                        {item.weightPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Holdings Ledger */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Global Holdings Ledger
            </h2>
            <InfoGuideButton
              title="Global Holdings Ledger"
              summary="Live P&L, AI short-term signals, and long-term DCA zones for every position you hold."
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-full min-w-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <label htmlFor="holdings-search" className="sr-only">
                Search holdings
              </label>
              <input
                id="holdings-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticker or exchange..."
                className="h-10 pl-9 pr-3 w-full sm:w-56 rounded-xl border border-slate-200 bg-[#F7F8FA] text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl max-w-full overflow-x-auto no-scrollbar">
              {(
                [
                  ['all', 'All'],
                  ['stocks', 'Stocks'],
                  ['crypto', 'Crypto'],
                  ['etf', 'ETFs'],
                  ['commodities', 'Commodities'],
                  ['bonds', 'Bonds'],
                  ['reit', 'REITs'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAssetFilter(key)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    assetFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredHoldings.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {holdings.length === 0
                ? 'Your live holdings ledger is clean & ready'
                : 'No matching positions found'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {holdings.length === 0
                ? 'Explore global markets or launch the Binance AI Bot to build your real portfolio.'
                : 'Clear your search filter or switch asset class.'}
            </p>
            {holdings.length === 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onExploreAllMarkets}
                  className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  Explore Global Markets
                </button>
                <button
                  type="button"
                  onClick={onOpenRealBot}
                  className="h-9 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold"
                >
                  Open Real Bot
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
              <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <SortableTh label="Asset" sortKey="asset" sort={holdingsSort} onSort={onSortHoldings} defaultDir="asc" className="py-2.5 pr-4" testId="holdings-sort-asset" />
                  <SortableTh label="Signal & Action" sortKey="signal" sort={holdingsSort} onSort={onSortHoldings} className="py-2.5 px-3" />
                  <SortableTh label="Quantity" sortKey="quantity" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2.5 px-3 text-right" />
                  <SortableTh label="Price" sortKey="price" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2.5 px-3 text-right" />
                  <SortableTh label="24h" sortKey="change24h" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2.5 px-3 text-right" testId="holdings-sort-24h" />
                  <SortableTh label={`Value (${baseCurrency})`} sortKey="value" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2.5 px-3 text-right" testId="holdings-sort-value" />
                  <SortableTh label="Unrealized P&L" sortKey="pnl" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2.5 px-3 text-right" testId="holdings-sort-pnl" />
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {holdingsPreview.visibleItems.map((h) => {
                  const valBase = convertCurrency(
                    h.quantity * h.currentPrice,
                    h.currency,
                    baseCurrency
                  );
                  const costBase = convertCurrency(
                    h.quantity * h.avgBuyPrice,
                    h.currency,
                    baseCurrency
                  );
                  const pnl = valBase - costBase;
                  const pnlPct = costBase > 0 ? (pnl / costBase) * 100 : 0;
                  const matchedMarketAsset = marketAssets.find((m) => m.symbol === h.symbol);
                  const screenerRow = evaluateAssetScreenerRow(
                    matchedMarketAsset ?? {
                      symbol: h.symbol,
                      name: h.name,
                      assetClass: h.assetClass,
                      region: h.currency === 'INR' ? 'India' : 'Global',
                      exchange: h.exchange,
                      currency: h.currency,
                      price: h.currentPrice,
                      change24h: h.change24h,
                      volumeLabel: 'Portfolio Holding',
                      marketCapLabel: 'Tracked',
                      volatility: h.volatility,
                      inceptionYear: 2015,
                      sparkline: [
                        h.avgBuyPrice,
                        h.currentPrice * 0.98,
                        h.currentPrice * 0.99,
                        h.currentPrice,
                      ],
                    },
                    baseCurrency
                  );

                  return (
                    <tr
                      key={h.id}
                      className="hover:bg-[#F7F8FA] transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <button
                          type="button"
                          onClick={() => {
                            if (matchedMarketAsset) {
                              onSelectAsset(matchedMarketAsset, false);
                            } else {
                              onSelectAsset(screenerRow.asset, false);
                            }
                          }}
                          className="text-left group"
                        >
                          <p className="font-semibold text-slate-900 group-hover:text-[#0D6E4F] transition-colors">
                            {h.symbol}{' '}
                            <span className="font-normal text-slate-600">
                              {h.name}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {ASSET_CLASS_LABELS[h.assetClass]} · {h.exchange} ·{' '}
                            {h.currency}
                          </p>
                        </button>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <p
                          className={`text-xs font-bold ${
                            screenerRow.isBuyReady
                              ? 'text-[#0D6E4F] dark:text-emerald-400'
                              : screenerRow.signal === 'HOLD'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {screenerRow.signal}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                          Short-Term: {screenerRow.actionVerdict} · {screenerRow.buyChecksPassed}/4
                        </p>
                        <p
                          data-testid={`holding-dca-zone-${h.symbol}`}
                          className={`text-[11px] font-semibold mt-0.5 ${
                            screenerRow.longTermDca.zone === 'Deep Dip DCA Zone'
                              ? 'text-sky-700 dark:text-sky-300'
                              : screenerRow.longTermDca.zone === 'Pullback Value Zone'
                                ? 'text-indigo-700 dark:text-indigo-300'
                                : screenerRow.longTermDca.zone === 'Extended — Pace Entries'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          LT: {screenerRow.longTermDca.zone}
                          {screenerRow.longTermDca.drawdownFromPeakPct <= -5
                            ? ` (${screenerRow.longTermDca.drawdownFromPeakPct.toFixed(0)}%)`
                            : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num text-slate-900">
                        {h.quantity.toLocaleString('en-US', {
                          maximumFractionDigits: 4,
                        })}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num text-slate-700">
                        {formatMoney(h.currentPrice, h.currency)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono-num text-xs font-semibold ${
                          h.change24h >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {h.change24h >= 0 ? '+' : ''}
                        {h.change24h.toFixed(2)}%
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-num font-semibold text-slate-900">
                        {formatMoney(valBase, baseCurrency)}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono-num text-xs font-semibold ${
                          pnl >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {pnl >= 0 ? '+' : ''}
                        {formatMoney(pnl, baseCurrency)} ({pnlPct >= 0 ? '+' : ''}
                        {pnlPct.toFixed(1)}%)
                      </td>
                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const matched = marketAssets.find((m) => m.symbol === h.symbol);
                              if (matched) {
                                onSelectAsset(matched, false);
                              } else {
                                onSelectAsset(
                                  {
                                    symbol: h.symbol,
                                    name: h.name,
                                    assetClass: h.assetClass,
                                    region: h.currency === 'INR' ? 'India' : 'Global',
                                    exchange: h.exchange,
                                    currency: h.currency,
                                    price: h.currentPrice,
                                    change24h: h.change24h,
                                    volumeLabel: 'Portfolio',
                                    marketCapLabel: 'Tracked',
                                    volatility: h.volatility,
                                    inceptionYear: 2015,
                                    sparkline: [
                                      h.avgBuyPrice,
                                      h.currentPrice * 0.98,
                                      h.currentPrice * 0.99,
                                      h.currentPrice,
                                    ],
                                  },
                                  false
                                );
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors inline-flex items-center"
                          >
                            Chart
                          </button>
                          {isBinanceTradeableAsset({
                            symbol: h.symbol,
                            assetClass: h.assetClass,
                            exchange: h.exchange,
                          }) && (
                            <a
                              href={BINANCE_REFERRAL_LINK}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-external-browser="true"
                              aria-label={`Trade ${h.symbol} on Binance`}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1"
                            >
                              Binance
                              <ExternalLink className="w-3 h-3 opacity-80" />
                            </a>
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
            totalCount={filteredHoldings.length}
            visibleCount={holdingsPreview.visibleCount}
            defaultLimit={5}
            expanded={holdingsPreview.isExpanded}
            onToggle={() => setShowAllHoldings((prev) => !prev)}
            nounPlural="holdings"
            testId="overview-holdings-show-more-btn"
            accent="emerald"
          />
          </>
        )}
      </section>

      {/* Binance Account — Strictly Read-Only Invested Assets */}
      <BinanceReadOnlyCard baseCurrency={baseCurrency} />
    </div>
  );
};
