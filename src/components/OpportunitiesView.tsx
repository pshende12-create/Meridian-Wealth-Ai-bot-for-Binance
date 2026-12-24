import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellPlus,
  ExternalLink,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { CountryCode, CurrencyCode, GlobalMarketAsset, MarketAlert } from '../types';
import { getCountryConfig, prioritizeAssetsForCountry } from '../utils/country';
import {
  ASSET_CLASS_LABELS,
  convertCurrency,
  formatMoney,
} from '../utils/finance';
import {
  buildPriceProjectionSeries,
  scanStrongBuyOpportunities,
  type StrongBuyCandidate,
} from '../utils/opportunities';
import { BINANCE_REFERRAL_LINK } from '../utils/referral';
import { PRO_PLAN_PRICE_USD } from '../utils/subscription';
import {
  isBinanceTradeableAsset,
  resolvePrivateOrSubsidiaryEntity,
} from '../utils/tradingVenue';

import type { OpportunityScopeFilter } from '../utils/userSettings';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { slicePreviewItems } from '../utils/assetListPreview';

interface Props {
  marketAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  scope: OpportunityScopeFilter;
  onChangeScope: (scope: OpportunityScopeFilter) => void;
  volatilityThresholdPct?: number;
  variant?: 'markets' | 'overview';
  alerts?: MarketAlert[];
  isPro: boolean;
  onOpenProModal: () => void;
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
  onInspectSentiment?: (symbol: string) => void;
  onCreateAlert?: (alert: Omit<MarketAlert, 'id' | 'triggered'>) => void;
  onExploreAllMarkets?: () => void;
}

export const OpportunitiesView: React.FC<Props> = ({
  marketAssets,
  baseCurrency,
  preferredCountry,
  scope,
  onChangeScope,
  volatilityThresholdPct = 2.5,
  variant = 'markets',
  alerts = [],
  isPro,
  onOpenProModal,
  onSelectAsset,
  onInspectSentiment,
  onCreateAlert,
  onExploreAllMarkets,
}) => {
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [searchingExternal, setSearchingExternal] = React.useState<boolean>(false);
  const [alertedMap, setAlertedMap] = React.useState<Record<string, boolean>>({});
  const [showAllOpportunities, setShowAllOpportunities] = React.useState<boolean>(false);
  const countryConfig = getCountryConfig(preferredCountry);
  React.useEffect(() => {
    setShowAllOpportunities(false);
  }, [scope, searchQuery]);

  const candidates = React.useMemo(
    () => prioritizeAssetsForCountry(scanStrongBuyOpportunities(marketAssets), preferredCountry),
    [marketAssets, preferredCountry]
  );

  const assetBySymbol = React.useMemo(() => {
    const map = new Map<string, GlobalMarketAsset>();
    for (const a of marketAssets) map.set(a.symbol, a);
    return map;
  }, [marketAssets]);

  const strongBuys = React.useMemo(
    () => candidates.filter((c) => c.rating === 'Strong Buy'),
    [candidates]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const defaultPreviewLimit = variant === 'overview' ? 3 : 6;

  const filteredCandidates = React.useMemo(() => {
    return candidates.filter((c) => {
      if (normalizedQuery) {
        return (
          c.symbol.toLowerCase().includes(normalizedQuery) ||
          c.name.toLowerCase().includes(normalizedQuery) ||
          c.exchange.toLowerCase().includes(normalizedQuery) ||
          c.region.toLowerCase().includes(normalizedQuery) ||
          ASSET_CLASS_LABELS[c.assetClass].toLowerCase().includes(normalizedQuery)
        );
      }
      if (scope === 'strong_buy') return c.rating === 'Strong Buy';
      if (scope === 'India') return c.region === 'India';
      if (scope === 'stocks_etf') return c.assetClass === 'stocks' || c.assetClass === 'etf';
      if (scope === 'commodities') return c.assetClass === 'commodities';
      if (scope === 'crypto') return c.assetClass === 'crypto';
      return true;
    });
  }, [candidates, scope, normalizedQuery]);

  const candidatesPreview = React.useMemo(
    () => slicePreviewItems(filteredCandidates, showAllOpportunities, defaultPreviewLimit),
    [filteredCandidates, showAllOpportunities, defaultPreviewLimit]
  );

  const avgStrongBuyVol =
    strongBuys.length > 0
      ? (
          strongBuys.reduce((sum, item) => sum + item.volatility, 0) / strongBuys.length
        ).toFixed(1)
      : '0.0';

  const topLeader = strongBuys[0] ?? candidates[0];

  const handleLockVolatilityAlert = (item: StrongBuyCandidate) => {
    if (!isPro) {
      onOpenProModal();
      return;
    }
    if (!onCreateAlert) return;
    onCreateAlert({
      symbol: item.symbol,
      assetName: item.name,
      condition: 'pct_move',
      targetPrice: volatilityThresholdPct,
      currentPrice: item.price,
      active: true,
    });
    setAlertedMap((prev) => ({ ...prev, [item.symbol]: true }));
  };

  const handleResearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw || searchingExternal) return;

    // 1. Check private / unlisted subsidiary queries first (e.g., "Reliance Jio" -> NOT independently listed)
    const privateEntity = resolvePrivateOrSubsidiaryEntity(raw);
    if (!privateEntity) {
      const qLower = raw.toLowerCase();
      const exact = marketAssets.find(
        (a) =>
          a.symbol.toLowerCase() === qLower ||
          a.symbol.replace(/\.(NS|BO)$/i, '').toLowerCase() === qLower ||
          a.name.toLowerCase() === qLower
      );
      if (exact) {
        onSelectAsset(exact, false);
        return;
      }
    }

    // 2. Live multi-platform exchange lookup (NSE/BSE, NASDAQ/NYSE via Yahoo Finance + CoinGecko + Private/Subsidiary verification)
    setSearchingExternal(true);
    try {
      const res = await fetch(`/api/markets/lookup?q=${encodeURIComponent(raw)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          found?: boolean;
          asset?: GlobalMarketAsset;
        };
        if (data.asset) {
          onSelectAsset(data.asset, data.asset.listingStatus !== 'listed');
          return;
        }
      }
    } catch {
      // Fall through to honest offline/unverified resolver below
    } finally {
      setSearchingExternal(false);
    }

    if (privateEntity) {
      onSelectAsset(
        {
          symbol: privateEntity.displaySymbol,
          name: privateEntity.officialName,
          assetClass: privateEntity.assetClass,
          region: privateEntity.region,
          exchange: privateEntity.exchange,
          currency: privateEntity.currency,
          price: 0,
          change24h: 0,
          volumeLabel: 'Not Listed',
          marketCapLabel: 'Private Subsidiary',
          volatility: 24,
          inceptionYear: 2016,
          sparkline: [],
          listingStatus: 'private_subsidiary',
          hasVerifiedPrice: false,
          availabilityNote: privateEntity.statusSummary,
          parentSymbol: privateEntity.parentSymbol,
          parentName: privateEntity.parentName,
          relatedSymbols: privateEntity.relatedSymbols,
          verifiedInfoUrl: privateEntity.verifiedInfoUrl,
        },
        true
      );
      return;
    }

    // Check partial watchlist match only after live lookup couldn't resolve a specific external entity
    const partial = marketAssets.find(
      (a) =>
        a.symbol.toLowerCase().includes(raw.toLowerCase()) ||
        a.name.toLowerCase().includes(raw.toLowerCase())
    );
    if (partial) {
      onSelectAsset(partial, false);
      return;
    }

    // Honest unverified fallback — NEVER fabricate a $100 price or Strong Buy rating
    const upper = raw.toUpperCase().slice(0, 18);
    const isIndiaTicker = upper.endsWith('.NS') || upper.endsWith('.BO');
    const unverifiedAsset: GlobalMarketAsset = {
      symbol: upper,
      name: raw,
      assetClass: 'stocks',
      region: isIndiaTicker ? 'India' : 'Global',
      exchange: 'Listing Unverified',
      currency: isIndiaTicker ? 'INR' : 'USD',
      price: 0,
      change24h: 0,
      volumeLabel: 'Unavailable',
      marketCapLabel: 'Unverified Ticker',
      volatility: 0,
      inceptionYear: 2020,
      sparkline: [],
      listingStatus: 'unverified',
      hasVerifiedPrice: false,
      availabilityNote: `Could not verify a live exchange quote for "${raw}". Confirm the official ticker symbol (e.g., add .NS for India NSE stocks) or check whether this company is privately held.`,
      verifiedInfoUrl: `https://www.google.com/finance/search?q=${encodeURIComponent(raw)}`,
    };
    onSelectAsset(unverifiedAsset, true);
  };

  return (
    <section
      aria-label="Strong Buy Investment Opportunities"
      data-testid="opportunities-view"
      className="gem-emerald-section rounded-2xl p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0D6E4F]" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              {variant === 'overview'
                ? 'Top Investment Opportunities'
                : 'Strong Buys — Momentum & Low Volatility'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Tap any asset for 1m–ALL charts, target levels, AI rationale, and broker guide
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {variant === 'overview' && onExploreAllMarkets && (
            <button
              type="button"
              onClick={onExploreAllMarkets}
              className="h-9 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Full Markets &amp; Volatility Radar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Pro Opportunity Notifications Banner ($10/month) */}
      <div
        data-testid="opportunities-pro-banner"
        className={`mt-4 p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isPro
            ? 'bg-emerald-50/70 border-emerald-200/80'
            : 'bg-[#FAFBFD] border-slate-200'
        }`}
      >
        <div className="flex items-start gap-2.5 text-xs">
          {isPro ? (
            <ShieldCheck className="w-4 h-4 text-[#0D6E4F] shrink-0 mt-0.5" />
          ) : (
            <Lock className="w-4 h-4 text-[#0D6E4F] shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-bold text-slate-900">
              {isPro
                ? 'Pro Opportunity Notifications Active (Google Email & Mobile Push)'
                : `Buy Pro Version ($${PRO_PLAN_PRICE_USD}/month) to Get Investment Opportunities on Notification`}
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {isPro
                ? 'Strong Buy discoveries, 24h volatility alerts, and Target Price signals are synced to your Gmail & mobile push notifications.'
                : 'Only Pro subscribers receive automated Strong Buy & volatility opportunity alerts on Google Email (Gmail) and Mobile Push Notifications.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenProModal}
          data-testid="opportunities-buy-pro-btn"
          className={`h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto shrink-0 transition-colors ${
            isPro
              ? 'border border-[#0D6E4F]/30 bg-white text-[#0D6E4F] hover:bg-emerald-50'
              : 'bg-[#0D6E4F] hover:bg-[#09553C] text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {isPro ? 'Manage Pro Alerts' : `Buy Pro Version ($${PRO_PLAN_PRICE_USD}/mo)`}
        </button>
      </div>

      {/* Universal Asset Research Search Box */}
      <form
        onSubmit={handleResearchSubmit}
        className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor={`asset-research-input-${variant}`} className="sr-only">
            Search and research any asset worldwide
          </label>
          <input
            id={`asset-research-input-${variant}`}
            data-testid="asset-research-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search & research any asset (e.g. BTC, NVDA, RELIANCE.NS, TCS.NS, GLD, URA, ONDO, or any ticker)..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 bg-[#FAFBFD] focus:bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
          />
        </div>
        <button
          type="submit"
          disabled={searchingExternal}
          className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {searchingExternal ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          {searchingExternal ? 'Searching...' : 'Research Asset'}
        </button>
      </form>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-b border-slate-100">
        <div>
          <p className="text-xs text-slate-500">Strong Buys Detected</p>
          <p
            data-testid="strong-buy-count"
            className="text-xl font-bold font-display font-mono-num text-[#0D6E4F] mt-0.5"
          >
            {strongBuys.length}{' '}
            <span className="text-xs font-normal text-slate-500">
              / {marketAssets.length} assets
            </span>
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Avg. Strong-Buy Volatility</p>
          <p className="text-xl font-bold font-display font-mono-num text-slate-900 mt-0.5">
            {avgStrongBuyVol}%
          </p>
          <p className="text-[11px] text-slate-500">Low historical volatility band</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Top Risk-Adjusted Leader</p>
          <p className="text-sm font-bold text-slate-900 mt-1 font-mono-num">
            {topLeader ? `${topLeader.symbol} · ${topLeader.growthScore}/100` : '—'}
          </p>
          <p className="text-[11px] text-[#0D6E4F] font-mono-num">
            {topLeader
              ? `RS ${topLeader.relativeStrengthScore} · Vol ${topLeader.volatility}%`
              : ''}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Regional Focus</p>
          <p className="text-sm font-bold text-slate-900 mt-1">
            {countryConfig.name} · {baseCurrency}
          </p>
          <p className="text-[11px] text-slate-500">
            {countryConfig.localExchangeLabel} prioritized
          </p>
        </div>
      </div>

      {/* All-Asset Scope Filter Bar */}
      {!normalizedQuery && (
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto mt-4">
          {(
            [
              ['strong_buy', `Strong Buys (${strongBuys.length})`],
              ['all', `All Assets (${candidates.length})`],
              ['India', 'India NSE'],
              ['stocks_etf', 'Global Stocks & ETFs'],
              ['commodities', 'Gold & Energy'],
              ['crypto', 'Crypto & RWA'],
            ] as const
          ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeScope(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  scope === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
          ))}
        </div>
      )}

      {/* Strong Buy & All-Asset Opportunity Cards */}
      {filteredCandidates.length === 0 ? (
        <div className="py-8 text-center space-y-2.5">
          <p className="text-xs text-slate-600">
            No watchlist asset matched &ldquo;{searchQuery}&rdquo;. Click{' '}
            <strong>Research Asset</strong> above to open live AI technical &amp; fundamental analysis for this ticker.
          </p>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-5">
          {candidatesPreview.visibleItems.map((item) => {
            const fullAsset = assetBySymbol.get(item.symbol);
            const proj12 = fullAsset
              ? buildPriceProjectionSeries(fullAsset, 12, item)
              : [];
            const endProj = proj12[proj12.length - 1];
            const baseUpsidePct =
              endProj && item.price > 0
                ? (((endProj.base - item.price) / item.price) * 100).toFixed(1)
                : '0.0';
            const bullUpsidePct =
              endProj && item.price > 0
                ? (((endProj.bull - item.price) / item.price) * 100).toFixed(1)
                : '0.0';

            const isVolBreach = Math.abs(item.change24h) >= volatilityThresholdPct;
            const hasAlert =
              alertedMap[item.symbol] ||
              alerts.some(
                (a) =>
                  a.symbol === item.symbol &&
                  a.condition === 'pct_move' &&
                  Math.abs(a.targetPrice - volatilityThresholdPct) < 0.01
              );

            return (
              <article
                key={item.symbol}
                data-testid={`opportunity-card-${item.symbol}`}
                className="p-4 rounded-xl border border-slate-200 hover:border-[#0D6E4F]/50 bg-[#FAFBFD] transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  {/* Clickable Asset Header Button */}
                  <button
                    type="button"
                    onClick={() => fullAsset && onSelectAsset(fullAsset, false)}
                    aria-label={`Open full analysis and price projection for ${item.symbol}`}
                    className="w-full text-left flex items-start justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span
                          className={`font-bold ${
                            item.rating === 'Strong Buy'
                              ? 'text-[#0D6E4F]'
                              : item.rating === 'Accumulate'
                                ? 'text-slate-800'
                                : 'text-slate-500'
                          }`}
                        >
                          {item.rating}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500 truncate">
                          {ASSET_CLASS_LABELS[item.assetClass]} · {item.region}
                        </span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-slate-900 group-hover:text-[#0D6E4F] transition-colors mt-1 truncate">
                        {item.symbol}{' '}
                        <span className="font-normal text-slate-600">{item.name}</span>
                      </h3>
                    </div>

                    <div className="text-right font-mono-num shrink-0">
                      <p className="text-sm font-bold text-slate-900">
                        {item.currency === baseCurrency
                          ? formatMoney(item.price, item.currency)
                          : formatMoney(
                              convertCurrency(item.price, item.currency, baseCurrency),
                              baseCurrency
                            )}
                      </p>
                      <p
                        className={`text-xs font-semibold ${
                          item.change24h >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {item.change24h >= 0 ? '+' : ''}
                        {item.change24h.toFixed(2)}% 24h
                      </p>
                      {item.currency !== baseCurrency && (
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {formatMoney(item.price, item.currency)} {item.currency}
                        </p>
                      )}
                    </div>
                  </button>

                  {/* Relative Strength vs Low-Volatility + 12M Projection Preview */}
                  <div className="mt-3 p-3 rounded-lg bg-white border border-slate-200/80 space-y-2">
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-600 font-medium">
                          Relative Strength (RS)
                        </span>
                        <span className="font-mono-num font-bold text-[#0D6E4F]">
                          {item.relativeStrengthScore} / 100
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0D6E4F] rounded-full"
                          style={{ width: `${item.relativeStrengthScore}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-600 font-medium">
                          Low-Volatility Stability
                        </span>
                        <span className="font-mono-num font-semibold text-slate-900">
                          {item.volatility}% ann. vol
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-700 rounded-full"
                          style={{ width: `${item.volatilityStabilityScore}%` }}
                        />
                      </div>
                    </div>

                    {endProj && (
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-500">12M Base / Bull Proj.</span>
                        <span className="font-mono-num font-bold text-[#0D6E4F]">
                          +{baseUpsidePct}% / +{bullUpsidePct}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Signal Summary */}
                  <p className="text-xs text-slate-700 mt-2.5 leading-relaxed">
                    {item.signalHeadline}
                  </p>

                  {isVolBreach && (
                    <div className="mt-2 p-2 rounded-lg bg-red-50/80 border border-red-200 text-[11px] text-[#991B1B] flex items-center gap-1.5 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        24h volatility alert: {item.change24h >= 0 ? '+' : ''}
                        {item.change24h.toFixed(2)}% exceeds ±{volatilityThresholdPct}% threshold
                      </span>
                    </div>
                  )}

                  <p className="text-[11px] text-slate-500 mt-2 leading-snug">
                    Market risk applies · Research only
                  </p>
                </div>

                {/* Action Controls — Honest Research & Verified Exchange Routing (NO fake in-app buy for stocks) */}
                <div className="flex items-center gap-1.5 pt-2.5 border-t border-slate-200/70">
                  {isBinanceTradeableAsset(item) ? (
                    <>
                      <button
                        type="button"
                        onClick={() => fullAsset && onSelectAsset(fullAsset, false)}
                        className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap"
                      >
                        Analysis &amp; Chart
                      </button>
                      <a
                        href={BINANCE_REFERRAL_LINK}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-external-browser="true"
                        aria-label={`Trade ${item.symbol} on Binance`}
                        className="h-9 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
                      >
                        Binance
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fullAsset && onSelectAsset(fullAsset, false)}
                      className="flex-1 h-9 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      Analysis, Chart &amp; Brokers
                    </button>
                  )}

                  {onInspectSentiment && (
                    <button
                      type="button"
                      onClick={() => onInspectSentiment(item.symbol)}
                      className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap"
                    >
                      D3
                    </button>
                  )}

                  {onCreateAlert && (
                    <button
                      type="button"
                      onClick={() => handleLockVolatilityAlert(item)}
                      disabled={hasAlert}
                      aria-label={`Set ${volatilityThresholdPct}% volatility alert for ${item.symbol}`}
                      className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                        hasAlert
                          ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-default'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <BellPlus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{hasAlert ? 'Alerted' : 'Alert'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <ShowMoreAssetsButton
          totalCount={filteredCandidates.length}
          visibleCount={candidatesPreview.visibleCount}
          defaultLimit={defaultPreviewLimit}
          expanded={candidatesPreview.isExpanded}
          onToggle={() => setShowAllOpportunities((prev) => !prev)}
          nounPlural="opportunities"
          testId={`opportunities-${variant}-show-more-btn`}
          accent="emerald"
        />
        </>
      )}
    </section>
  );
};
