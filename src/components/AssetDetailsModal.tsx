import React from 'react';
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
  AlertTriangle,
  ArrowRight,
  Bell,
  BellPlus,
  Building2,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  Gift,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { CountryCode, CurrencyCode, GlobalMarketAsset, MarketAlert } from '../types';
import type { AssetChartTimeframe } from '../utils/assetChart';
import { DetailedTechnicalChart } from './DetailedTechnicalChart';
import { HistoricalComparisonD3Chart } from './HistoricalComparisonD3Chart';
import { TradeValidationView } from './TradeValidationView';
import {
  ASSET_CLASS_LABELS,
  convertCurrency,
  formatMoney,
} from '../utils/finance';
import {
  buildAssetInvestmentRationale,
  buildPriceProjectionSeries,
} from '../utils/opportunities';
import { evaluateAssetScreenerRow } from '../utils/screener';
import {
  buildSingleAssetSnapshotCsv,
  triggerBrowserDownload,
} from '../utils/exportData';
import type { ProjectionHorizon } from '../utils/userSettings';

import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from '../utils/referral';
import { PRO_PLAN_PRICE_USD } from '../utils/subscription';
import {
  formatUserFriendlyAiError,
  resolveAssetTradingVenue,
  type FriendlyAiError,
} from '../utils/tradingVenue';
import {
  buildAssetSecurityAudit,
  evaluateSafetyGatedSignal,
  type AssetSecurityAuditReport,
} from '../utils/assetSecurityAudit';
import { AssetSecurityAuditPanel } from './AssetSecurityAuditPanel';

interface Props {
  asset: GlobalMarketAsset | null;
  allAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  chartTimeframe: AssetChartTimeframe;
  onChangeChartTimeframe: (tf: AssetChartTimeframe) => void;
  projectionHorizon: ProjectionHorizon;
  onChangeProjectionHorizon: (h: ProjectionHorizon) => void;
  alerts: MarketAlert[];
  isCustomResearch?: boolean;
  isPro: boolean;
  isWatchlisted?: boolean;
  onToggleWatchlist?: (symbol: string) => void;
  onOpenExternalInApp?: (url: string, title?: string) => void;
  onOpenProModal: () => void;
  onClose: () => void;
  onSwitchAsset?: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
  onCreateAlert: (alert: Omit<MarketAlert, 'id' | 'triggered'>) => void;
  onToggleAlert: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  onInspectSentiment?: (symbol: string) => void;
  onOpenFullValidation?: () => void;
}

export const AssetDetailsModal: React.FC<Props> = ({
  asset,
  allAssets,
  baseCurrency,
  preferredCountry,
  chartTimeframe,
  onChangeChartTimeframe,
  projectionHorizon,
  onChangeProjectionHorizon,
  alerts,
  isCustomResearch = false,
  isPro,
  isWatchlisted = false,
  onToggleWatchlist,
  onOpenExternalInApp,
  onOpenProModal,
  onOpenFullValidation,
  onClose,
  onSwitchAsset,
  onCreateAlert,
  onToggleAlert,
  onDeleteAlert,
  onInspectSentiment,
}) => {
  const [targetPriceInput, setTargetPriceInput] = React.useState<string>('');
  const [targetCondition, setTargetCondition] = React.useState<'above' | 'below'>('above');
  const [alertFeedback, setAlertFeedback] = React.useState<string>('');
  const [alertError, setAlertError] = React.useState<string>('');

  const [liveLoading, setLiveLoading] = React.useState(false);
  const [liveError, setLiveError] = React.useState<FriendlyAiError | null>(null);
  const [switchingTicker, setSwitchingTicker] = React.useState<string | null>(null);
  const [liveResearch, setLiveResearch] = React.useState<{
    analysis: string;
    sources: { title: string; uri: string }[];
    verifiedAt: string;
  } | null>(null);
  const [dossierTab, setDossierTab] = React.useState<'overview' | 'audit'>('overview');
  const [liveSecurityAudit, setLiveSecurityAudit] =
    React.useState<AssetSecurityAuditReport | null>(null);

  React.useEffect(() => {
    if (!asset) return;
    if (asset.price > 0) {
      const defaultTarget =
        asset.price < 10
          ? (asset.price * 1.1).toFixed(4)
          : asset.price < 500
            ? (asset.price * 1.1).toFixed(2)
            : String(Math.round(asset.price * 1.1));
      setTargetPriceInput(defaultTarget);
    } else {
      setTargetPriceInput('');
    }
    setTargetCondition('above');
    setAlertFeedback('');
    setAlertError('');
    setLiveResearch(null);
    setLiveError(null);
    setDossierTab('overview');
    setLiveSecurityAudit(null);
  }, [asset?.symbol]);

  React.useEffect(() => {
    if (!asset) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [asset, onClose]);

  const rationale = React.useMemo(
    () => (asset ? buildAssetInvestmentRationale(asset, allAssets) : null),
    [asset, allAssets]
  );

  const hasVerifiedPrice = Boolean(
    asset &&
      asset.hasVerifiedPrice !== false &&
      asset.price > 0 &&
      asset.listingStatus !== 'private_subsidiary' &&
      asset.listingStatus !== 'unverified'
  );

  const projectionSeries = React.useMemo(
    () => (asset && hasVerifiedPrice ? buildPriceProjectionSeries(asset, projectionHorizon) : []),
    [asset, projectionHorizon, hasVerifiedPrice]
  );

  const venue = React.useMemo(
    () => (asset ? resolveAssetTradingVenue(asset, preferredCountry) : null),
    [asset, preferredCountry]
  );

  const screenerRow = React.useMemo(
    () => (asset && hasVerifiedPrice ? evaluateAssetScreenerRow(asset, baseCurrency) : null),
    [asset, hasVerifiedPrice, baseCurrency]
  );

  const baselineAudit = React.useMemo(
    () => (asset ? buildAssetSecurityAudit(asset, screenerRow) : null),
    [asset, screenerRow]
  );

  if (!asset || !rationale || !venue || !baselineAudit) return null;

  const activeSecurityAudit = liveSecurityAudit || baselineAudit;
  const safetyGate = screenerRow
    ? evaluateSafetyGatedSignal(screenerRow.signal, activeSecurityAudit)
    : null;

  const isPrivateSubsidiary = asset.listingStatus === 'private_subsidiary';
  const isUnverified = asset.listingStatus === 'unverified';
  const displayRating = isPrivateSubsidiary
    ? 'Unlisted Subsidiary'
    : isUnverified
      ? 'Research Only'
      : rationale.rating;

  const assetAlerts = alerts.filter((a) => a.symbol === asset.symbol);
  const endProj = projectionSeries[projectionSeries.length - 1];
  const priceInBase = hasVerifiedPrice
    ? convertCurrency(asset.price, asset.currency, baseCurrency)
    : 0;

  const handleInspectRelatedTicker = async (symbol: string) => {
    if (!onSwitchAsset) return;
    const existing = allAssets.find((a) => a.symbol.toLowerCase() === symbol.toLowerCase());
    if (existing) {
      onSwitchAsset(existing, false);
      return;
    }
    setSwitchingTicker(symbol);
    try {
      const res = await fetch(`/api/markets/lookup?q=${encodeURIComponent(symbol)}`);
      if (res.ok) {
        const data = (await res.json()) as { asset?: GlobalMarketAsset };
        if (data.asset) {
          onSwitchAsset(data.asset, data.asset.listingStatus !== 'listed');
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setSwitchingTicker(null);
    }
  };

  const handleSaveTargetAlert = (e: React.FormEvent) => {
    e.preventDefault();
    setAlertError('');
    setAlertFeedback('');

    const parsed = Number(targetPriceInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAlertError('Enter a valid positive target price.');
      return;
    }

    onCreateAlert({
      symbol: asset.symbol,
      assetName: asset.name,
      condition: targetCondition,
      targetPrice: parsed,
      currentPrice: asset.price,
      active: true,
    });

    // Request browser push notification permission quietly if supported and undecided
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'default'
    ) {
      void window.Notification.requestPermission().catch(() => {});
    }

    setAlertFeedback(
      `Target price push alert active: notify when ${asset.symbol} moves ${targetCondition} ${formatMoney(parsed, asset.currency)}.`
    );
  };

  const handleApplyPresetTarget = (multiplier: number, cond: 'above' | 'below') => {
    const val = asset.price * multiplier;
    const formatted =
      asset.price < 10
        ? val.toFixed(4)
        : asset.price < 500
          ? val.toFixed(2)
          : String(Math.round(val));
    setTargetPriceInput(formatted);
    setTargetCondition(cond);
    setAlertError('');
  };

  const handleRunLiveAiResearch = async () => {
    setLiveLoading(true);
    setLiveError(null);
    try {
      const res = await fetch('/api/advisor/asset-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: asset.symbol,
          name: asset.name,
          assetClass: asset.assetClass,
          exchange: asset.exchange,
          price: hasVerifiedPrice ? asset.price : null,
          volatility: hasVerifiedPrice ? asset.volatility : null,
          rating: displayRating,
          listingStatus: asset.listingStatus ?? 'listed',
          parentSymbol: asset.parentSymbol ?? '',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json && typeof json.title === 'string' && typeof json.error === 'string') {
          setLiveError({
            title: json.title,
            message: json.error,
            code: json.code || 'GENERAL',
            canRetry: json.canRetry !== false,
          });
          return;
        }
        throw new Error(json?.error || 'Unable to run live AI asset research.');
      }
      setLiveResearch(json);
    } catch (err) {
      setLiveError(formatUserFriendlyAiError(err));
    } finally {
      setLiveLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="asset-details-modal-title"
      data-testid="asset-details-modal"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto flex flex-col">
        {/* Sticky Modal Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-100 px-4 sm:px-6 py-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span
                data-testid="asset-modal-rating"
                className={`font-bold ${
                  displayRating === 'Strong Buy'
                    ? 'text-[#0D6E4F]'
                    : displayRating === 'Accumulate'
                      ? 'text-slate-800'
                      : 'text-[#B45309]'
                }`}
              >
                {displayRating}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">
                {ASSET_CLASS_LABELS[asset.assetClass]} · {venue.primaryExchangeLabel}
              </span>
            </div>
            <h2
              id="asset-details-modal-title"
              className="font-display text-base sm:text-xl font-bold text-slate-900 mt-1 leading-snug break-words"
            >
              {asset.symbol}{' '}
              {asset.name.toUpperCase() !== asset.symbol.toUpperCase() && (
                <span className="font-medium text-slate-600">{asset.name}</span>
              )}
            </h2>
          </div>

          <div className="flex items-start gap-2.5 shrink-0">
            <div className="text-right font-mono-num">
              {hasVerifiedPrice ? (
                <>
                  <p className="text-base sm:text-lg font-bold text-slate-900">
                    {asset.currency === baseCurrency
                      ? formatMoney(asset.price, asset.currency)
                      : formatMoney(priceInBase, baseCurrency)}
                  </p>
                  <p
                    className={`text-xs font-semibold ${
                      asset.change24h >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {asset.change24h >= 0 ? '+' : ''}
                    {asset.change24h.toFixed(2)}% 24h
                    {asset.currency !== baseCurrency && (
                      <span className="block sm:inline text-slate-500 font-normal sm:ml-1.5">
                        ({formatMoney(asset.price, asset.currency)} {asset.currency})
                      </span>
                    )}
                  </p>
                </>
              ) : (
                <>
                  <p
                    data-testid="unlisted-price-status"
                    className="text-xs sm:text-sm font-bold text-[#B45309]"
                  >
                    {isPrivateSubsidiary ? 'Not Listed' : 'Quote Unavailable'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {isPrivateSubsidiary ? 'Private Subsidiary' : 'Verify Exchange'}
                  </p>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {onToggleWatchlist && (
                <button
                  type="button"
                  onClick={() => onToggleWatchlist(asset.symbol)}
                  aria-label={isWatchlisted ? `Remove ${asset.symbol} from watchlist` : `Star ${asset.symbol} in watchlist`}
                  title={isWatchlisted ? 'Saved in Watchlist' : 'Add to Watchlist'}
                  className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center transition-colors ${
                    isWatchlisted
                      ? 'border-amber-400/70 bg-amber-500/15 text-amber-500 dark:text-amber-300'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isWatchlisted ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
              )}
              {screenerRow && (
                <button
                  type="button"
                  onClick={() => {
                    const { filename, csv } = buildSingleAssetSnapshotCsv(asset, screenerRow, baseCurrency);
                    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
                  }}
                  aria-label={`Export ${asset.symbol} CSV snapshot`}
                  title="Export Asset CSV"
                  className="min-h-[38px] px-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-[#FDE68A] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">CSV</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close asset details"
                className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Dossier Section Tabs: Overview & Chart | Security Audit (Binance Audit style) */}
        <div
          role="tablist"
          aria-label="Asset Dossier Sections"
          className="px-4 sm:px-6 py-2.5 bg-slate-50/90 dark:bg-[#0A1122] border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={dossierTab === 'overview'}
            data-testid="dossier-tab-overview"
            onClick={() => setDossierTab('overview')}
            className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              dossierTab === 'overview'
                ? 'bg-[#0D6E4F] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Overview &amp; Chart
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={dossierTab === 'audit'}
            data-testid="dossier-tab-audit"
            onClick={() => setDossierTab('audit')}
            className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
              dossierTab === 'audit'
                ? 'bg-[#D4AF37] text-slate-950'
                : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F182E] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Security Audit</span>
            <span
              className={`px-1.5 py-0.5 rounded-md font-mono-num text-[10px] font-extrabold ${
                activeSecurityAudit.riskCount > 0
                  ? 'bg-rose-600 text-white'
                  : activeSecurityAudit.cautionCount > 0
                    ? 'bg-amber-500/20 text-amber-900 dark:text-amber-200'
                    : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              {activeSecurityAudit.riskCount}R · {activeSecurityAudit.cautionCount}C
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 space-y-5">
          {dossierTab === 'audit' ? (
            <AssetSecurityAuditPanel
              asset={asset}
              screenerRow={screenerRow}
              onAuditUpdated={setLiveSecurityAudit}
            />
          ) : (
            <>
          {/* Verified Trading Venue & Listing Status Guide (Never misleads user onto wrong exchange) */}
          <section
            aria-label="Verified Trading Platform & Listing Status"
            data-testid={hasVerifiedPrice ? 'trading-venue-banner' : 'asset-availability-notice'}
            className={`p-4 rounded-2xl border space-y-3 ${
              !hasVerifiedPrice
                ? 'bg-amber-50/90 dark:bg-[#23190B] border-amber-200 dark:border-amber-500/40'
                : 'bg-[#F7F8FA] border-slate-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {!hasVerifiedPrice ? (
                <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              ) : (
                <Building2 className="w-4 h-4 text-[#0D6E4F] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 text-xs flex-1">
                <p className="font-bold text-slate-900">
                  {isPrivateSubsidiary
                    ? `Listing Verification: ${asset.name} Is Not Independently Listed (Not on Binance)`
                    : isUnverified
                      ? `Exchange Verification Required: No Live Quote Found for "${asset.name}"`
                      : `Verified Trading Platform: ${venue.primaryExchangeLabel}`}
                </p>
                <p className="text-slate-700 leading-relaxed">
                  {venue.availabilityNotice || venue.brokerGuidance}
                </p>
              </div>
            </div>

            {/* Parent / Related Listed Ticker Quick Switcher (e.g., Reliance Jio -> RELIANCE.NS & JIOFIN.NS) */}
            {(asset.parentSymbol || (asset.relatedSymbols && asset.relatedSymbols.length > 0)) && onSwitchAsset && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {asset.parentSymbol && (
                  <button
                    type="button"
                    disabled={switchingTicker === asset.parentSymbol}
                    onClick={() => handleInspectRelatedTicker(asset.parentSymbol!)}
                    data-testid="inspect-parent-stock-btn"
                    className="h-9 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    {switchingTicker === asset.parentSymbol ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                    Inspect Parent Stock: {asset.parentSymbol}
                  </button>
                )}
                {(asset.relatedSymbols ?? [])
                  .filter((sym) => sym !== asset.parentSymbol)
                  .map((relSym) => (
                    <button
                      key={relSym}
                      type="button"
                      disabled={switchingTicker === relSym}
                      onClick={() => handleInspectRelatedTicker(relSym)}
                      className="h-9 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      {switchingTicker === relSym ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5" />
                      )}
                      Check Related: {relSym}
                    </button>
                  ))}
              </div>
            )}

            {/* Verified Official Exchange & Market Research Links */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/70">
              <span className="text-[11px] font-semibold text-slate-500">
                Verified Sources:
              </span>
              {venue.researchLinks.map((lnk) => (
                <a
                  key={lnk.url}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-external-browser="false"
                  data-testid="asset-verified-source-link"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D6E4F] hover:underline"
                >
                  {lnk.label}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </section>

          {/* Screener Buy/Sell Signal & Bullish vs. Bearish Pressure Bar */}
          {hasVerifiedPrice && screenerRow && (
            <section
              aria-label="Asset Buy Sell Signal & Bullish vs Bearish Breakdown"
              data-testid="asset-modal-screener-signal"
              className="gem-gold-section rounded-2xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tracking-wide ${
                      safetyGate?.effectiveSignal === 'AUDIT BLOCKED — AVOID'
                        ? 'bg-rose-600 text-white border border-rose-500'
                        : screenerRow.signal === 'STRONG BUY' || screenerRow.signal === 'BUY'
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                          : screenerRow.signal === 'HOLD'
                            ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                            : 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {safetyGate?.wasDowngraded ? safetyGate.effectiveSignal : screenerRow.signal}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDossierTab('audit')}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 ${
                      activeSecurityAudit.riskCount > 0
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
                        : activeSecurityAudit.cautionCount > 0
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    Audit {activeSecurityAudit.safetyScore}/100 ({activeSecurityAudit.riskCount}R · {activeSecurityAudit.cautionCount}C)
                  </button>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {screenerRow.bias} Conviction ({screenerRow.bullishPct}% Bullish / {screenerRow.bearishPct}% Bearish)
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono-num text-slate-600 dark:text-slate-300">
                  <span>RSI(14): <strong>{screenerRow.rsi14}</strong></span>
                  <span>·</span>
                  <span>{screenerRow.trend50vs200}</span>
                  <span>·</span>
                  <span>R:R <strong>{screenerRow.riskRewardRatio}x</strong></span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-[#1B2540]">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400"
                    style={{ width: `${screenerRow.bullishPct}%` }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-rose-700"
                    style={{ width: `${screenerRow.bearishPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono-num">
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    Bullish Pressure: {screenerRow.bullishPct}% · {screenerRow.valuationMetric}
                  </span>
                  <span className="text-rose-700 dark:text-rose-300 font-semibold">
                    Bearish Risk: {screenerRow.bearishPct}% · MACD {screenerRow.macdSignal}
                  </span>
                </div>
              </div>
              {/* Dual-Horizon Strategy: Short-Term Trend vs Long-Term Dip / DCA Value Zone */}
              <div
                data-testid="asset-dual-horizon-dca-panel"
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-amber-500/20"
              >
                <div className="p-3 rounded-xl bg-white/80 dark:bg-[#0B1222]/90 border border-slate-200/80 dark:border-slate-800 space-y-1">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Short-Term Trend Engine ({screenerRow.buyChecksPassed}/4 Checks)
                  </p>
                  <p
                    className={`text-xs font-bold ${
                      screenerRow.isBuyReady
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : screenerRow.signal === 'HOLD'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {screenerRow.longTermDca.shortTermAction}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {screenerRow.longTermDca.confirmationTrigger}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white/80 dark:bg-[#0B1222]/90 border border-sky-500/30 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                      Long-Term Dip / DCA Value Zone
                    </p>
                    {screenerRow.longTermDca.drawdownFromPeakPct <= -5 && (
                      <span className="text-[11px] font-mono-num font-bold text-sky-700 dark:text-sky-300">
                        {screenerRow.longTermDca.drawdownFromPeakPct.toFixed(0)}% vs peak
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {screenerRow.longTermDca.zone}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {screenerRow.longTermDca.tranchePlan}
                  </p>
                </div>
              </div>

              {onOpenExternalInApp && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenExternalInApp(
                        screenerRow.dataSourceUrl,
                        `${asset.symbol} · ${screenerRow.dataSourceLabel}`
                      )
                    }
                    className="text-[11px] font-semibold text-amber-800 dark:text-[#FDE68A] hover:underline"
                  >
                    Inspect Source In-App ({screenerRow.dataSourceLabel})
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Quantitative Score Strip — Only shown for verified listed assets with live prices */}
          {hasVerifiedPrice && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
                <p className="text-[11px] text-slate-500">Growth &amp; Fit Score</p>
                <p className="text-lg font-bold font-mono-num text-[#0D6E4F] mt-0.5">
                  {rationale.growthScore} / 100
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
                <p className="text-[11px] text-slate-500">Relative Strength (RS)</p>
                <p className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                  {rationale.relativeStrengthScore} / 100
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
                <p className="text-[11px] text-slate-500">Historical Volatility</p>
                <p className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                  {asset.volatility}% ann.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
                <p className="text-[11px] text-slate-500">Market Cap / Volume</p>
                <p className="text-sm font-bold font-mono-num text-slate-900 mt-1">
                  {asset.marketCapLabel}
                </p>
                <p className="text-[11px] text-slate-500 font-mono-num">
                  Vol: {asset.volumeLabel}
                </p>
              </div>
            </div>
          )}

          {/* 0. Detailed Multi-Indicator Institutional Price Chart (1m, 1H, 1D, 1W, 1M, 1Y, ALL) */}
          {hasVerifiedPrice && (
            <div data-testid="asset-timeframe-chart-section">
              <DetailedTechnicalChart
                asset={asset}
                baseCurrency={baseCurrency}
                chartTimeframe={chartTimeframe}
                onChangeChartTimeframe={onChangeChartTimeframe}
                compactHeader
              />
            </div>
          )}

          {/* 0b. D3 Multi-Asset Historical Performance Comparison & Social Media Hope Pulse */}
          {hasVerifiedPrice && (
            <HistoricalComparisonD3Chart
              asset={asset}
              allAssets={allAssets}
              baseCurrency={baseCurrency}
            />
          )}

          {/* 0c. Per-Asset Trade Validation & Signal Proof Ledger ($10 / $100 / $1,000) */}
          {hasVerifiedPrice && (
            <TradeValidationView
              marketAssets={allAssets}
              baseCurrency={baseCurrency}
              preferredCountry={preferredCountry}
              compact
              assetFilterSymbol={asset.symbol}
              onOpenFullValidation={onOpenFullValidation}
            />
          )}

          {/* 1. Price Projection Chart — Strictly gated on verified live prices */}
          {hasVerifiedPrice && (
          <section
            aria-label="Price Projection Chart"
            data-testid="price-projection-section"
            className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-white"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#0D6E4F]" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                    Price Projection ({projectionHorizon}M Forecast)
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bull, Base, and Bear paths calibrated to {asset.volatility}% annualized volatility
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
                {([6, 12, 24] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeProjectionHorizon(m)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      projectionHorizon === m
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m}M
                  </button>
                ))}
              </div>
            </div>

            {endProj && (
              <div className="grid grid-cols-3 gap-3 mb-4 text-xs">
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
                  <p className="text-slate-600">Bull ({projectionHorizon}M)</p>
                  <p className="font-mono-num font-bold text-[#0D6E4F] text-sm mt-0.5">
                    {formatMoney(
                      convertCurrency(endProj.bull, asset.currency, baseCurrency),
                      baseCurrency,
                      true
                    )}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#15803D]">
                    +{(((endProj.bull - asset.price) / Math.max(0.0001, asset.price)) * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200">
                  <p className="text-slate-600">Base ({projectionHorizon}M)</p>
                  <p className="font-mono-num font-bold text-slate-900 text-sm mt-0.5">
                    {formatMoney(
                      convertCurrency(endProj.base, asset.currency, baseCurrency),
                      baseCurrency,
                      true
                    )}
                  </p>
                  <p className="font-mono-num text-[11px] text-slate-700">
                    +{(((endProj.base - asset.price) / Math.max(0.0001, asset.price)) * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-red-50/50 border border-red-200/70">
                  <p className="text-slate-600">Bear ({projectionHorizon}M)</p>
                  <p className="font-mono-num font-bold text-[#B91C1C] text-sm mt-0.5">
                    {formatMoney(
                      convertCurrency(endProj.bear, asset.currency, baseCurrency),
                      baseCurrency,
                      true
                    )}
                  </p>
                  <p className="font-mono-num text-[11px] text-[#B91C1C]">
                    {(((endProj.bear - asset.price) / Math.max(0.0001, asset.price)) * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
            )}

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={projectionSeries}
                  margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="projBullGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0D6E4F" stopOpacity={0.18} />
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
                    width={68}
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) =>
                      Number(v) >= 1000
                        ? `${(Number(v) / 1000).toFixed(1)}k`
                        : Number(v) < 10
                          ? Number(v).toFixed(2)
                          : Number(v).toFixed(0)
                    }
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      formatMoney(Number(val), asset.currency),
                      name === 'bull'
                        ? 'Bull Case'
                        : name === 'base'
                          ? 'Base Projection'
                          : 'Bear Case',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="bull"
                    stroke="#0D6E4F"
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                    fill="url(#projBullGrad)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="base"
                    stroke="#0F172A"
                    strokeWidth={2.25}
                    fill="none"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="bear"
                    stroke="#B91C1C"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    fill="none"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
          )}

          {/* 2. AI Investment Rationale (Technical + Fundamental + Volatility Disclaimer) */}
          <section
            aria-label="AI Investment Rationale"
            data-testid="ai-investment-rationale"
            className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-[#FAFBFD] space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-[#0D6E4F]" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                    {hasVerifiedPrice
                      ? `AI Investment Rationale — Reasons to Invest (${displayRating})`
                      : `AI Research & Due Diligence (${displayRating})`}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {hasVerifiedPrice
                    ? rationale.summaryReason
                    : isPrivateSubsidiary
                      ? `${asset.name} is not directly listed on public exchanges, so no buy rating or synthetic price target is generated. Run Live AI Research for latest IPO news, parent company earnings, and verified governance checks.`
                      : `No live exchange quote could be confirmed for "${asset.name}". Run Live AI Research or verify the exact exchange symbol using the official sources above before making any decision.`}
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunLiveAiResearch}
                disabled={liveLoading}
                className="h-9 px-3.5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto disabled:opacity-60 shrink-0"
              >
                {liveLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Compass className="w-3.5 h-3.5" />
                )}
                {liveLoading ? 'Researching Live...' : 'Run Live AI Research'}
              </button>
            </div>

            {hasVerifiedPrice && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white border border-slate-200/90">
                  <h4 className="text-xs font-bold text-slate-900 mb-2.5">
                    Technical Reasons ({displayRating} Classification)
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {rationale.technicalReasons.map((reason) => (
                      <li key={reason} className="flex items-start gap-2 leading-relaxed">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0 mt-0.5" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-white border border-slate-200/90">
                  <h4 className="text-xs font-bold text-slate-900 mb-2.5">
                    Fundamental Reasons &amp; Moat Quality
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-700">
                    {rationale.fundamentalReasons.map((reason) => (
                      <li key={reason} className="flex items-start gap-2 leading-relaxed">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0 mt-0.5" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Live AI Web-Grounded Research Output — Clean, calm status (ZERO raw JSON dumps) */}
            {(liveResearch || liveError) && (
              <div
                data-testid="live-ai-research-card"
                className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">
                    Live AI Web-Grounded Research Brief
                  </span>
                  {liveResearch && (
                    <span className="font-mono-num text-[11px] text-slate-500">
                      Updated {new Date(liveResearch.verifiedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                {liveError ? (
                  <div
                    role="status"
                    data-testid="live-ai-friendly-notice"
                    className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-[#23190B] border border-amber-200 dark:border-amber-500/40 space-y-2.5"
                  >
                    <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100">
                      <Info className="w-4 h-4 text-[#B45309] dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-slate-900">{liveError.title}</p>
                        <p className="text-slate-700 mt-0.5 leading-relaxed">
                          {liveError.message}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {liveError.canRetry && (
                        <button
                          type="button"
                          onClick={handleRunLiveAiResearch}
                          disabled={liveLoading}
                          className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Retry Live Research
                        </button>
                      )}
                      {venue.researchLinks.slice(0, 2).map((lnk) => (
                        <a
                          key={lnk.url}
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0D6E4F] inline-flex items-center gap-1"
                        >
                          {lnk.label}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                ) : (
                  liveResearch && (
                    <>
                      <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                        {liveResearch.analysis}
                      </p>
                      {liveResearch.sources.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2.5">
                          {liveResearch.sources.map((src) => (
                            <a
                              key={src.uri}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6E4F] hover:underline"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[220px]">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </>
                  )
                )}
              </div>
            )}

            {/* Mandatory Market Volatility Disclaimer */}
            <div
              role="note"
              data-testid="volatility-disclaimer"
              className="p-3.5 rounded-xl bg-amber-50/90 dark:bg-[#23190B] border border-amber-200 dark:border-amber-500/40 text-xs text-amber-950 dark:text-amber-100 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-[#B45309] dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {hasVerifiedPrice
                  ? rationale.volatilityDisclaimer
                  : `Investor Protection Notice: ${asset.name} does not have an independently listed exchange quote here. Always verify official SEBI/SEC/exchange filings and confirm the exact listed ticker before committing capital.`}
              </p>
            </div>
          </section>

          {/* 3. Target Price Push Notifications & Per-Asset Alert Toggle — Only for verified priced assets */}
          {hasVerifiedPrice && (
          <section
            aria-label="Target Price Push Notifications"
            data-testid="asset-target-alert-panel"
            className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-white space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#0D6E4F]" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                    Target Price Push Notifications ({asset.symbol})
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set an exact target price to trigger push notifications and toggle individual alerts on or off
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {isPro && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetTarget(0.95, 'below')}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700"
                    >
                      -5% Dip
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPresetTarget(1.1, 'above')}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-700"
                    >
                      +10% Target
                    </button>
                  </>
                )}
              </div>
            </div>

            {!isPro ? (
              <div
                data-testid="modal-alert-pro-gate"
                className="p-4 rounded-xl bg-[#FAFBFD] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 text-xs">
                  <Lock className="w-4 h-4 text-[#0D6E4F] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900">
                      Pro Version Required (${PRO_PLAN_PRICE_USD}/month) for Opportunity &amp; Target Price Notifications
                    </p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      Subscribe via Google Pay to unlock custom Target Price alerts delivered to your Google Email (Gmail) and Mobile Push notifications.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProModal();
                  }}
                  className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Buy Pro Version (${PRO_PLAN_PRICE_USD}/mo)
                </button>
              </div>
            ) : (
            <>
            <form
              onSubmit={handleSaveTargetAlert}
              noValidate
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-4">
                <label
                  htmlFor="modal-target-condition"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Alert Condition
                </label>
                <select
                  id="modal-target-condition"
                  value={targetCondition}
                  onChange={(e) =>
                    setTargetCondition(e.target.value as 'above' | 'below')
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 bg-white"
                >
                  <option value="above">Price Reaches or Exceeds (Above)</option>
                  <option value="below">Price Drops To or Below (Below)</option>
                </select>
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="modal-target-price-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Target Price ({asset.currency})
                </label>
                <input
                  id="modal-target-price-input"
                  type="number"
                  step="any"
                  value={targetPriceInput}
                  onChange={(e) => setTargetPriceInput(e.target.value)}
                  placeholder="Enter target price"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <BellPlus className="w-3.5 h-3.5" />
                  Save Target Alert
                </button>
              </div>
            </form>

            {alertError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {alertError}
              </p>
            )}
            {alertFeedback && (
              <p role="status" className="text-xs font-medium text-[#0D6E4F]">
                {alertFeedback}
              </p>
            )}

            {/* Individual Asset Alerts With Enable/Disable Switch Toggle */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-500">
                Active &amp; Saved Alerts for {asset.symbol} ({assetAlerts.length})
              </p>
              {assetAlerts.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No target price alerts set for {asset.symbol} yet. Enter a target price above to enable push alerts.
                </p>
              ) : (
                assetAlerts.map((al) => (
                  <div
                    key={al.id}
                    data-testid={`modal-alert-row-${al.id}`}
                    className="p-3 rounded-xl border border-slate-200 bg-[#FAFBFD] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 font-mono-num">
                        {al.condition === 'above'
                          ? `Notify Above ${formatMoney(al.targetPrice, asset.currency)}`
                          : al.condition === 'below'
                            ? `Notify Below ${formatMoney(al.targetPrice, asset.currency)}`
                            : `24h Move ≥ ${al.targetPrice}%`}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {al.triggered
                          ? 'Triggered · Notification logged'
                          : al.active
                            ? 'Push notification enabled'
                            : 'Paused for this asset'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={al.active}
                        aria-label={`Toggle ${asset.symbol} alert ${al.condition} ${al.targetPrice}`}
                        onClick={() => onToggleAlert(al.id)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          al.active ? 'bg-[#0D6E4F]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            al.active ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteAlert(al.id)}
                        aria-label={`Delete ${asset.symbol} alert`}
                        className="min-h-[32px] min-w-[32px] rounded-lg text-slate-400 hover:text-[#B91C1C] hover:bg-red-50 flex items-center justify-center"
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
          )}

          {/* Compact Binance New-User Mystery Box Benefit Strip — ONLY shown for Binance-listed crypto assets */}
          {venue.availableOnBinance && (
            <div
              data-testid="binance-referral-strip"
              className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <Gift className="w-4 h-4 text-[#0D6E4F] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-slate-900">
                    New to Binance? Claim Refer2Earn USDC Rewards
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    Sign up with referral code <strong className="font-mono-num text-slate-900">{BINANCE_REFERRAL_CODE}</strong> &amp; complete eligible Spot tasks to earn USDC rewards together.
                  </p>
                </div>
              </div>
              <a
                href={BINANCE_REFERRAL_LINK}
                target="_blank"
                rel="noopener noreferrer"
                data-external-browser="true"
                data-testid="asset-modal-open-binance-account"
                className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto shrink-0"
              >
                Open Binance Account
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
            </>
          )}
        </div>

        {/* Modal Action Footer — Strictly Venue-Accurate (NEVER routes stocks/unlisted companies to Binance) */}
        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onInspectSentiment && !isCustomResearch && hasVerifiedPrice && (
              <button
                type="button"
                onClick={() => {
                  onInspectSentiment(asset.symbol);
                  onClose();
                }}
                className="h-9 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                Open D3 Sentiment Chart
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {!hasVerifiedPrice ? (
              <>
                {asset.parentSymbol && onSwitchAsset && (
                  <button
                    type="button"
                    onClick={() => handleInspectRelatedTicker(asset.parentSymbol!)}
                    className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    Inspect Parent: {asset.parentSymbol}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {venue.ctaUrl && (
                  <a
                    href={venue.ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {venue.ctaLabel}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </>
            ) : venue.availableOnBinance ? (
              <a
                href={BINANCE_REFERRAL_LINK}
                target="_blank"
                rel="noopener noreferrer"
                data-external-browser="true"
                data-testid="asset-modal-trade-binance-referral"
                className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Trade {asset.symbol} on Binance
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            ) : (
              <>
                {venue.ctaUrl && (
                  <a
                    href={venue.ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {venue.ctaLabel}
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
