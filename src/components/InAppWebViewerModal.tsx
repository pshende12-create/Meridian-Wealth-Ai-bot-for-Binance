import React from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  Copy,
  Database,
  ExternalLink,
  Gift,
  Globe2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset } from '../types';
import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from '../utils/referral';
import { isReferralAccountLink } from '../utils/linkRouting';
import {
  extractSourceHost,
  resolveInAppSourceMetadata,
} from '../utils/inAppSourceResolver';
import type { AssetScreenerRow } from '../utils/screener';
import { convertCurrency, formatMoney } from '../utils/finance';

export interface InAppViewerTarget {
  url: string;
  title?: string;
}

interface Props {
  target: InAppViewerTarget | null;
  marketAssets?: GlobalMarketAsset[];
  screenerRows?: AssetScreenerRow[];
  baseCurrency?: CurrencyCode;
  onSelectSource?: (next: InAppViewerTarget) => void;
  onClose: () => void;
}

interface DataSourceMeta {
  name: string;
  category: string;
  coverage: string;
  cadence: string;
  url: string;
}

export const VERIFIED_DATA_SOURCES: DataSourceMeta[] = [
  {
    name: 'CoinGecko Global Spot Crypto API',
    category: 'Digital Assets & RWA',
    coverage: 'BTC, ETH, SOL, BNB, ONDO live USD spot & 24h delta',
    cadence: 'Live on-demand sync',
    url: 'https://www.coingecko.com',
  },
  {
    name: 'NSE India Official Equity & ETF Feed',
    category: 'India Equities & ETFs',
    coverage: 'RELIANCE.NS, TCS.NS, HDFCBANK.NS, NIFTYBEES.NS, GOLDBEES.NS',
    cadence: 'Market session quotes',
    url: 'https://www.nseindia.com',
  },
  {
    name: 'Yahoo Finance / NASDAQ / NYSE / LSE',
    category: 'Global Equities, ETFs & Commodities',
    coverage: 'AAPL, NVDA, MSFT, VOO, GLD, URA, ASML, TSM, SAP',
    cadence: 'Intraday & daily closes',
    url: 'https://finance.yahoo.com',
  },
  {
    name: 'Binance Refer2Earn USDC Partner Program',
    category: 'Crypto Spot Execution Partner',
    coverage: 'Spot crypto pairs only (NOT stocks or NSE equities)',
    cadence: `Referral code ${BINANCE_REFERRAL_CODE}`,
    url: BINANCE_REFERRAL_LINK,
  },
  {
    name: 'Global Secular Market Archive (1602–2026)',
    category: 'Historical Macro & Cycles',
    coverage: 'Amsterdam VOC (1602), DJIA (1896), S&P 500 (1957), BTC Genesis (2009)',
    cadence: 'Verified archive benchmarks',
    url: 'https://fred.stlouisfed.org',
  },
];

export const InAppWebViewerModal: React.FC<Props> = ({
  target,
  marketAssets = [],
  screenerRows = [],
  baseCurrency = 'USD',
  onSelectSource,
  onClose,
}) => {
  const [viewMode, setViewMode] = React.useState<'reader' | 'frame'>('reader');
  const [copiedUrl, setCopiedUrl] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [frameKey, setFrameKey] = React.useState(0);
  const [openedFromDirectory, setOpenedFromDirectory] = React.useState(false);

  React.useEffect(() => {
    if (!target) return;
    setViewMode('reader');
    setCopiedUrl(false);
    setCopiedCode(false);
    setFrameKey((k) => k + 1);
    if (target.url === 'app://data-sources') {
      setOpenedFromDirectory(false);
    }
  }, [target]);

  React.useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const isDirectory = target.url === 'app://data-sources';
  const resolved = resolveInAppSourceMetadata(
    target.url,
    target.title,
    marketAssets
  );
  const { host, iframeRestricted, providerLabel, restrictionReason, matchedAsset } =
    resolved;
  const matchedRow = matchedAsset
    ? screenerRows.find((r) => r.symbol === matchedAsset.symbol) || null
    : null;
  const isBinance = host.includes('binance.com');
  const effectiveViewMode = iframeRestricted ? 'reader' : viewMode;

  const handleCopyText = async (value: string, setter: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(value);
      setter(true);
      setTimeout(() => setter(false), 2000);
    } catch {
      setter(false);
    }
  };

  const handleOpenSourceFromDirectory = (src: DataSourceMeta) => {
    setOpenedFromDirectory(true);
    if (onSelectSource) {
      onSelectSource({ url: src.url, title: src.name });
    }
  };

  const handleBackToDirectory = () => {
    setOpenedFromDirectory(false);
    if (onSelectSource) {
      onSelectSource({
        url: 'app://data-sources',
        title: 'Verified Institutional Data Sources & Exchanges',
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={target.title || 'In-App Source Viewer'}
      data-testid="in-app-viewer-modal"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl overflow-hidden flex flex-col bg-white dark:bg-[#0B1120] border border-amber-500/35 shadow-2xl">
        {/* Top In-App Browser Bar */}
        <div className="px-3.5 sm:px-4 py-3 bg-[#0D1426] text-white border-b border-amber-500/25 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {openedFromDirectory && !isDirectory && onSelectSource && (
              <button
                type="button"
                onClick={handleBackToDirectory}
                aria-label="Back to Data Sources"
                className="w-8 h-8 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
              {isDirectory ? (
                <Database className="w-4 h-4 text-[#F5D06F]" />
              ) : (
                <Lock className="w-4 h-4 text-emerald-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {target.title || (isDirectory ? 'Verified Data Sources & Feed Provenance' : host)}
              </p>
              <p
                data-testid="in-app-viewer-url"
                className="text-[11px] font-mono-num text-slate-400 truncate"
              >
                {isDirectory ? 'In-App Institutional Data Registry' : target.url}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isDirectory && (
              <>
                {!iframeRestricted && (
                  <div className="hidden sm:flex items-center gap-1 p-0.5 bg-slate-800/90 rounded-lg mr-1">
                    <button
                      type="button"
                      onClick={() => setViewMode('reader')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                        effectiveViewMode === 'reader'
                          ? 'bg-[#D4AF37] text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      In-App Brief
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('frame')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                        effectiveViewMode === 'frame'
                          ? 'bg-[#D4AF37] text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Embedded View
                    </button>
                  </div>
                )}

                {effectiveViewMode === 'frame' && !iframeRestricted && (
                  <button
                    type="button"
                    onClick={() => setFrameKey((k) => k + 1)}
                    aria-label="Reload embedded frame"
                    className="w-8 h-8 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 flex items-center justify-center"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleCopyText(target.url, setCopiedUrl)}
                  aria-label="Copy source URL"
                  className="h-8 px-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1.5"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="hidden sm:inline">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Copy URL</span>
                    </>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close in-app viewer"
              data-testid="close-in-app-viewer"
              className="w-8 h-8 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-[#F7F8FA] dark:bg-[#080D1A]">
          {isDirectory ? (
            <div className="p-5 sm:p-6 space-y-4">
              <div className="gem-gold-section rounded-xl p-4">
                <p className="text-xs font-bold text-slate-900 dark:text-[#FDE68A]">
                  Smart Source &amp; Referral Link Routing
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  Verified market data &amp; research sources open directly inside this in-app viewer so you never lose your research session. Partner account-opening referral links open cleanly in your default browser.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {VERIFIED_DATA_SOURCES.map((src) => {
                  const isReferral = isReferralAccountLink(src.url);
                  return (
                    <div
                      key={src.name}
                      className="p-4 rounded-xl bg-white dark:bg-[#0E1629] border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {src.category}
                          </span>
                          <span className="font-mono-num text-slate-500 dark:text-slate-400">
                            {src.cadence}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {src.name}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {src.coverage}
                        </p>
                        <p className="text-[11px] font-mono-num text-amber-700 dark:text-[#F5D06F] truncate pt-0.5">
                          {src.url}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        {isReferral ? (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-external-browser="true"
                            data-testid="directory-open-account-browser"
                            className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            Open Account in Browser
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenSourceFromDirectory(src)}
                            data-testid={`directory-source-${extractSourceHost(src.url)}`}
                            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Globe2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            Open Source In-App
                          </button>
                        )}
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          {isReferral ? 'Default Browser' : 'In-App Viewer'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : effectiveViewMode === 'frame' ? (
            <div className="flex flex-col h-[72vh]">
              <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 text-[11px] text-amber-900 dark:text-[#FDE68A] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Viewing <strong>{host}</strong> inside app. If this site blocks embedding, open it directly in your browser.
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <a
                    href={target.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-external-browser="true"
                    className="font-bold underline inline-flex items-center gap-1"
                  >
                    Open in Browser
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setViewMode('reader')}
                    className="font-bold underline"
                  >
                    In-App Brief
                  </button>
                </div>
              </div>
              <iframe
                key={frameKey}
                src={target.url}
                title={target.title || host}
                sandbox="allow-scripts allow-same-origin allow-forms"
                referrerPolicy="no-referrer"
                className="w-full flex-1 bg-white"
              />
            </div>
          ) : (
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
              {/* Mobile mode toggle — only shown for non-restricted hosts that allow iframes */}
              {!iframeRestricted && (
                <div className="flex sm:hidden items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode('reader')}
                    className="flex-1 py-1.5 text-xs font-semibold rounded-lg bg-[#D4AF37] text-slate-950"
                  >
                    In-App Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('frame')}
                    className="flex-1 py-1.5 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-300"
                  >
                    Try Live Frame
                  </button>
                </div>
              )}

              {/* Live In-App Market Verification Snapshot (replaces broken exchange iframes) */}
              {matchedAsset && (
                <section
                  aria-label="Live In-App Market Verification Snapshot"
                  data-testid="in-app-live-verification-card"
                  className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-[#0E1629] border border-emerald-500/35 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        <Activity className="w-3.5 h-3.5 shrink-0" />
                        <span>Live In-App Market Verification · {providerLabel} Feed</span>
                      </div>
                      <h3 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                        {matchedAsset.symbol} · {matchedAsset.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {matchedAsset.exchange} · {matchedAsset.region} · {matchedAsset.assetClass.toUpperCase()}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="font-mono-num text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                        {formatMoney(
                          convertCurrency(
                            matchedAsset.price,
                            matchedAsset.currency,
                            baseCurrency
                          ),
                          baseCurrency
                        )}
                      </p>
                      <div className="flex items-center sm:justify-end gap-2 mt-0.5 text-xs font-mono-num">
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            matchedAsset.change24h >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {matchedAsset.change24h >= 0 ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          {matchedAsset.change24h >= 0 ? '+' : ''}
                          {matchedAsset.change24h.toFixed(2)}% (24h)
                        </span>
                        {matchedAsset.currency !== baseCurrency && (
                          <span className="text-slate-500 dark:text-slate-400">
                            · {formatMoney(matchedAsset.price, matchedAsset.currency)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {matchedRow && (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            AI Signal Verdict
                          </p>
                          <p
                            className={`text-xs sm:text-sm font-extrabold mt-0.5 ${
                              matchedRow.signal === 'STRONG BUY' || matchedRow.signal === 'BUY'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : matchedRow.signal === 'HOLD'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {matchedRow.signal}
                          </p>
                          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                            {matchedRow.bullishPct}% Bullish · {matchedRow.bearishPct}% Bearish
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            RSI(14) &amp; Trend
                          </p>
                          <p className="text-xs sm:text-sm font-extrabold font-mono-num text-slate-900 dark:text-white mt-0.5">
                            {matchedRow.rsi14} · {matchedRow.trend50vs200}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            MACD {matchedRow.macdSignal}
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Support / Resistance
                          </p>
                          <p className="text-xs sm:text-sm font-extrabold font-mono-num text-slate-900 dark:text-white mt-0.5">
                            {formatMoney(matchedRow.supportLevel, baseCurrency, true)} /{' '}
                            {formatMoney(matchedRow.resistanceLevel, baseCurrency, true)}
                          </p>
                          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                            R:R {matchedRow.riskRewardRatio}x
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Valuation &amp; Vol
                          </p>
                          <p className="text-xs sm:text-sm font-extrabold font-mono-num text-slate-900 dark:text-white mt-0.5">
                            {matchedRow.valuationMetric}
                          </p>
                          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                            Annual Vol {matchedRow.volatility}%
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                        <strong className="text-slate-900 dark:text-white">
                          Verification Note:
                        </strong>{' '}
                        {matchedRow.signalReason}
                      </p>
                    </>
                  )}
                </section>
              )}

              {isBinance ? (
                <div className="gem-gold-section rounded-2xl p-4 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                      <Gift className="w-5 h-5 text-amber-600 dark:text-[#F5D06F]" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-amber-700 dark:text-[#F5D06F]">
                        Binance Spot Market Source &amp; Partner Program
                      </p>
                      <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                        {target.title || 'Binance Spot Market Reference'}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        Inspecting this Binance market source inside Smart Investment- AI Research. Binance blocks third-party iframes for account security, so open the official Binance page or referral signup directly in your default browser below.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-white/90 dark:bg-[#0B1222] border border-amber-500/30">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Official Referral Code
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-[#FDE68A]">
                          {BINANCE_REFERRAL_CODE}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(BINANCE_REFERRAL_CODE, setCopiedCode)
                          }
                          className="h-8 px-3 rounded-lg gem-gold-cta text-xs font-bold inline-flex items-center gap-1"
                        >
                          {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedCode ? 'Copied' : 'Copy Code'}
                        </button>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white/90 dark:bg-[#0B1222] border border-amber-500/30">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Open Account via Referral Link
                      </p>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <a
                          href={BINANCE_REFERRAL_LINK}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-external-browser="true"
                          className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                        >
                          Open Account in Browser
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(BINANCE_REFERRAL_LINK, setCopiedUrl)
                          }
                          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                        >
                          {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedUrl ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-white/80 dark:bg-[#0B1222]/80 border border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <p className="font-bold text-slate-900 dark:text-white">
                      Eligibility &amp; Safety Checklist:
                    </p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>Register on Binance using referral code <strong className="font-mono-num">{BINANCE_REFERRAL_CODE}</strong>.</li>
                      <li>Complete account verification &amp; eligible deposit/trade tasks on Binance to claim <strong>Refer2Earn USDC</strong> rewards.</li>
                      <li>Applies strictly to Binance-listed crypto pairs — equities and Indian NSE stocks must be traded via licensed stockbrokers.</li>
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={target.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-external-browser="true"
                      data-testid="in-app-open-browser-cta"
                      className="h-10 px-4 rounded-xl gem-gold-cta text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Official Binance Page in Browser
                    </a>
                  </div>
                </div>
              ) : (
                <div className="gem-sapphire-section rounded-2xl p-4 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
                      <Globe2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-sky-700 dark:text-sky-300">
                        Verified External Source · {providerLabel}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {target.title || host}
                      </h3>
                      <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400 break-all mt-1">
                        {target.url}
                      </p>
                    </div>
                  </div>

                  {iframeRestricted ? (
                    <div
                      data-testid="in-app-iframe-security-notice"
                      className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-400/40 space-y-2 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-[#FDE68A]">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>Direct Embedding Blocked by {providerLabel} Security Policy</span>
                      </div>
                      <p className="leading-relaxed">
                        {restrictionReason}
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-white/90 dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                      <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="w-4 h-4" />
                        Opened Inside Smart Investment- AI Research
                      </div>
                      <p className="leading-relaxed">
                        Source links open safely inside the app so you never lose your analysis workflow. Load the page in <strong>Embedded View</strong> or open it directly in your browser.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <a
                      href={target.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-external-browser="true"
                      data-testid="in-app-open-browser-cta"
                      className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Official {providerLabel} Page in Browser
                    </a>
                    {!iframeRestricted && (
                      <button
                        type="button"
                        onClick={() => setViewMode('frame')}
                        className="h-10 px-4 rounded-xl gem-gold-cta text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Globe2 className="w-3.5 h-3.5" />
                        Load Embedded View
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyText(target.url, setCopiedUrl)}
                      className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedUrl ? 'Verified URL Copied' : 'Copy Verified Source URL'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

