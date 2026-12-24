import React from 'react';
import {
  AlertTriangle,
  BellPlus,
  Compass,
  Radar,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset, MarketAlert } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import {
  EMERGING_ASSET_CLASSES,
  scanVolatilityOpportunities,
  type VolatilityOpportunity,
} from '../utils/opportunities';
import { BINANCE_REFERRAL_LINK } from '../utils/referral';
import { isBinanceTradeableAsset } from '../utils/tradingVenue';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import { slicePreviewItems } from '../utils/assetListPreview';

interface Props {
  baseCurrency: CurrencyCode;
  marketAssets: GlobalMarketAsset[];
  alerts: MarketAlert[];
  isPro?: boolean;
  onOpenProModal?: () => void;
  onCreateAlert: (alert: Omit<MarketAlert, 'id' | 'triggered'>) => void;
  onInspectSentiment: (symbol: string) => void;
  onSelectAsset?: (asset: GlobalMarketAsset) => void;
}

type RadarFilter = 'all' | 'india' | 'global' | 'crypto' | 'dip' | 'breakout';

export const VolatilityOpportunityRadar: React.FC<Props> = ({
  baseCurrency,
  marketAssets,
  alerts,
  isPro = false,
  onOpenProModal,
  onCreateAlert,
  onInspectSentiment,
  onSelectAsset,
}) => {
  const [filter, setFilter] = React.useState<RadarFilter>('all');
  const [lockedSymbols, setLockedSymbols] = React.useState<Record<string, boolean>>({});
  const [showAllOps, setShowAllOps] = React.useState<boolean>(false);
  React.useEffect(() => {
    setShowAllOps(false);
  }, [filter]);

  const allOpportunities = React.useMemo(
    () => scanVolatilityOpportunities(marketAssets),
    [marketAssets]
  );

  const filtered = React.useMemo(() => {
    return allOpportunities.filter((op) => {
      if (filter === 'india') return op.region === 'India';
      if (filter === 'global') return op.region !== 'India' && op.assetClass !== 'crypto';
      if (filter === 'crypto') return op.assetClass === 'crypto';
      if (filter === 'dip') return op.signalType === 'Dip Buy Zone';
      if (filter === 'breakout')
        return op.signalType === 'Breakout Momentum' || op.signalType === 'Profit-Booking Watch';
      return true;
    });
  }, [allOpportunities, filter]);

  const opsPreview = React.useMemo(
    () => slicePreviewItems(filtered, showAllOps, 3),
    [filtered, showAllOps]
  );

  const dipCount = allOpportunities.filter((o) => o.signalType === 'Dip Buy Zone').length;
  const breakoutCount = allOpportunities.filter(
    (o) => o.signalType === 'Breakout Momentum' || o.signalType === 'Profit-Booking Watch'
  ).length;
  const indiaCount = allOpportunities.filter((o) => o.region === 'India').length;

  const handleLockAlert = (op: VolatilityOpportunity) => {
    if (!isPro) {
      onOpenProModal?.();
      return;
    }
    onCreateAlert({
      symbol: op.symbol,
      assetName: op.name,
      condition: op.suggestedAlert.condition,
      targetPrice: op.suggestedAlert.targetPrice,
      currentPrice: op.price,
      active: true,
    });
    setLockedSymbols((prev) => ({ ...prev, [op.symbol]: true }));
  };

  return (
    <div className="space-y-6">
      {/* Volatility Down & Up Moment Opportunity Radar */}
      <section
        aria-label="Volatility and Swing Opportunity Radar"
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <Radar className="w-4 h-4 text-[#0D6E4F]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Zero-Miss Volatility Radar — Catch Down &amp; Up Moments
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Tracks every asset&apos;s pullbacks (dip buys) and upside breakouts across India (NSE/BSE), Global Equities, Crypto &amp; Emerging Sectors
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                ['all', `All (${allOpportunities.length})`],
                ['india', `India NSE (${indiaCount})`],
                ['global', 'Global Equities'],
                ['crypto', 'Crypto & RWA'],
                ['dip', `Dip Buys (${dipCount})`],
                ['breakout', `Up Moments (${breakoutCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Opportunity Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-5">
          {opsPreview.visibleItems.map((op) => {
            const alreadyTracked =
              lockedSymbols[op.symbol] ||
              alerts.some(
                (a) =>
                  a.symbol === op.symbol &&
                  a.condition === op.suggestedAlert.condition &&
                  Math.abs(a.targetPrice - op.suggestedAlert.targetPrice) < 0.01
              );

            const isDip = op.signalType === 'Dip Buy Zone';
            const isUp =
              op.signalType === 'Breakout Momentum' ||
              op.signalType === 'Profit-Booking Watch';

            return (
              <article
                key={op.symbol}
                className="p-4 rounded-xl border border-slate-200 bg-[#FAFBFD] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const found = marketAssets.find((m) => m.symbol === op.symbol);
                        if (found && onSelectAsset) onSelectAsset(found);
                      }}
                      className="text-left group min-w-0"
                    >
                      <p className="text-sm font-bold text-slate-900 group-hover:text-[#0D6E4F] transition-colors">
                        {op.symbol}{' '}
                        <span className="font-normal text-xs text-slate-500">
                          · {op.exchange}
                        </span>
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">{op.name}</p>
                    </button>
                    <div className="text-right font-mono-num shrink-0">
                      <p className="text-sm font-bold text-slate-900">
                        {formatMoney(
                          convertCurrency(op.price, op.currency, baseCurrency),
                          baseCurrency
                        )}
                      </p>
                      <p
                        className={`text-xs font-semibold ${
                          op.change24h >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {op.change24h >= 0 ? '+' : ''}
                        {op.change24h.toFixed(2)}%
                      </p>
                    </div>
                  </div>

                  {/* Signal Header */}
                  <div className="mt-3 pt-3 border-t border-slate-200/70 flex items-center justify-between text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isDip
                          ? 'text-[#0D6E4F]'
                          : isUp
                            ? 'text-[#B45309]'
                            : 'text-slate-700'
                      }`}
                    >
                      {isDip ? (
                        <TrendingDown className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingUp className="w-3.5 h-3.5" />
                      )}
                      {op.signalType}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-500">
                      Vol {op.volatility}% · Score {op.opportunityScore}/100
                    </span>
                  </div>

                  {/* Down-Moment vs Up-Moment Target Zones */}
                  <div className="grid grid-cols-2 gap-2 mt-3 p-2.5 rounded-lg bg-white border border-slate-200/80 text-[11px]">
                    <div>
                      <p className="text-slate-500">Down-Moment Buy</p>
                      <p className="font-mono-num font-bold text-[#0D6E4F] mt-0.5">
                        {formatMoney(op.downMomentEntry, op.currency)}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono-num">
                        Off high: {op.drawdownFromHighPct.toFixed(1)}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-500">Up-Moment Target</p>
                      <p className="font-mono-num font-bold text-slate-900 mt-0.5">
                        {formatMoney(op.upMomentTarget, op.currency)}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono-num">
                        Off low: +{op.rallyFromLowPct.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 mt-2.5 leading-relaxed">
                    {op.actionNote}
                  </p>

                  {op.currency !== baseCurrency && (
                    <p className="text-[11px] text-slate-500 font-mono-num mt-1">
                      ≈ {formatMoney(convertCurrency(op.price, op.currency, baseCurrency), baseCurrency)} in {baseCurrency}
                    </p>
                  )}

                  <div className="mt-2.5 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/80 text-[11px] text-amber-950 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                    <span className="leading-snug">{op.riskWarning}</span>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => handleLockAlert(op)}
                    disabled={isPro && alreadyTracked}
                    className={`flex-1 h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                      isPro && alreadyTracked
                        ? 'bg-slate-100 text-slate-500 cursor-default'
                        : 'border border-[#0D6E4F]/30 bg-[#0D6E4F]/5 text-[#0D6E4F] hover:bg-[#0D6E4F]/10'
                    }`}
                  >
                    <BellPlus className="w-3.5 h-3.5" />
                    {!isPro
                      ? 'Buy Pro Alert'
                      : alreadyTracked
                        ? 'Alert Locked'
                        : 'Lock Alert'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectSentiment(op.symbol)}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap"
                  >
                    D3 Chart
                  </button>
                  {isBinanceTradeableAsset(op) ? (
                    <a
                      href={BINANCE_REFERRAL_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-external-browser="true"
                      className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
                    >
                      Binance
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const found = marketAssets.find((m) => m.symbol === op.symbol);
                        if (found && onSelectAsset) onSelectAsset(found);
                      }}
                      className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
                    >
                      Chart
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <ShowMoreAssetsButton
          totalCount={filtered.length}
          visibleCount={opsPreview.visibleCount}
          defaultLimit={3}
          expanded={opsPreview.isExpanded}
          onToggle={() => setShowAllOps((prev) => !prev)}
          nounPlural="opportunities"
          testId="vol-radar-show-more-btn"
          accent="emerald"
        />
      </section>

      {/* New & Emerging Asset Classes Opportunity Guide */}
      <section
        aria-label="New and Emerging Asset Classes"
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#0D6E4F]" />
              <h2 className="font-display text-base font-bold text-slate-900">
                New &amp; Emerging Asset Classes (India + Global Opportunities)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Expand beyond conventional stocks &amp; coins into next-generation yield, energy transition, RWA, and infrastructure assets
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            6 Vetted Frontier Themes
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-4">
          {EMERGING_ASSET_CLASSES.map((idea) => {
            const hasTrackedAsset = marketAssets.some(
              (m) => m.symbol === idea.representativeTicker
            );
            return (
              <div
                key={idea.id}
                className="p-4 rounded-xl border border-slate-200/90 bg-white flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-[#0D6E4F]">
                      {idea.category}
                    </span>
                    <span className="font-mono-num">
                      Cap {idea.suggestedAllocationPct}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-1 leading-snug">
                    {idea.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Access: {idea.marketAccess} · Est. {idea.expectedYieldOrGrowth}
                  </p>
                  <p className="text-xs text-slate-700 mt-2.5 leading-relaxed">
                    {idea.whyNow}
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    <strong className="text-slate-900">How to Catch:</strong>{' '}
                    {idea.opportunityMechanism}
                  </p>
                  <p className="text-[11px] text-[#B45309] mt-2 leading-snug">
                    <strong>Warning:</strong> {idea.mandatoryWarning}
                  </p>
                </div>

                {hasTrackedAsset && (
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                    <span className="text-xs font-mono-num font-bold text-slate-900">
                      Proxy: {idea.representativeTicker}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspectSentiment(idea.representativeTicker)}
                        className="h-7 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Sentiment
                      </button>
                      {(() => {
                        const proxyAsset = marketAssets.find(
                          (m) => m.symbol === idea.representativeTicker
                        );
                        if (proxyAsset && isBinanceTradeableAsset(proxyAsset)) {
                          return (
                            <a
                              href={BINANCE_REFERRAL_LINK}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-external-browser="true"
                              className="h-7 px-2.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center"
                            >
                              Binance
                            </a>
                          );
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (proxyAsset && onSelectAsset) onSelectAsset(proxyAsset);
                            }}
                            className="h-7 px-2.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center"
                          >
                            Chart
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
