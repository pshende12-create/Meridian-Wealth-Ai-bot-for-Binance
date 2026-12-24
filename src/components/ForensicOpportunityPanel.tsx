import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type {
  CountryCode,
  CurrencyCode,
  ForensicAnalysisResult,
  GlobalMarketAsset,
  Holding,
  InvestmentOpportunity,
  LiveForensicResponse,
  NewsSourceType,
  StrategyProfile,
} from '../types';
import {
  analyzeClaimForensics,
  rankBestOpportunities,
} from '../utils/forensic';
import {
  ASSET_CLASS_LABELS,
  convertCurrency,
  formatMoney,
} from '../utils/finance';
import { BINANCE_REFERRAL_LINK } from '../utils/referral';
import {
  formatUserFriendlyAiError,
  isBinanceTradeableAsset,
} from '../utils/tradingVenue';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface Props {
  preferredCountry: CountryCode;
  baseCurrency: CurrencyCode;
  strategyProfile: StrategyProfile;
  marketAssets: GlobalMarketAsset[];
  holdings: Holding[];
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
}

const SAMPLE_SCENARIOS: {
  label: string;
  ticker: string;
  headline: string;
  sourceType: NewsSourceType;
  promoterSelling: boolean;
  unverifiedFiling: boolean;
  volumeSpikePct: string;
}[] = [
  {
    label: 'Promoter Hype / Exit Trap',
    ticker: 'APEXSM',
    headline:
      'Small-cap promoter announces historic $500M global AI MOU with unnamed global partner while promoter stake dropped 8% last quarter.',
    sourceType: 'promoter_pr',
    promoterSelling: true,
    unverifiedFiling: true,
    volumeSpikePct: '420',
  },
  {
    label: 'Crypto 100x Forward',
    ticker: 'MOONAI',
    headline:
      'URGENT insider leak: Guaranteed 100x multibagger confirmed before Friday exchange listing — buy before last chance!',
    sourceType: 'social_forward',
    promoterSelling: false,
    unverifiedFiling: true,
    volumeSpikePct: '680',
  },
  {
    label: 'Audited Exchange Filing',
    ticker: 'TSM',
    headline:
      'TSMC Q3 audited SEC filing reports 36% YoY revenue growth with 57.8% gross margin and expanding operating cash flow.',
    sourceType: 'regulatory_filing',
    promoterSelling: false,
    unverifiedFiling: false,
    volumeSpikePct: '18',
  },
];

export const ForensicOpportunityPanel: React.FC<Props> = ({
  preferredCountry,
  baseCurrency,
  strategyProfile,
  marketAssets,
  holdings,
  onSelectAsset,
}) => {
  const [headline, setHeadline] = React.useState(SAMPLE_SCENARIOS[0].headline);
  const [ticker, setTicker] = React.useState(SAMPLE_SCENARIOS[0].ticker);
  const [sourceType, setSourceType] = React.useState<NewsSourceType>(
    SAMPLE_SCENARIOS[0].sourceType
  );
  const [promoterSelling, setPromoterSelling] = React.useState(
    SAMPLE_SCENARIOS[0].promoterSelling
  );
  const [unverifiedFiling, setUnverifiedFiling] = React.useState(
    SAMPLE_SCENARIOS[0].unverifiedFiling
  );
  const [volumeSpikePct, setVolumeSpikePct] = React.useState(
    SAMPLE_SCENARIOS[0].volumeSpikePct
  );
  const [formError, setFormError] = React.useState('');

  const [forensicResult, setForensicResult] =
    React.useState<ForensicAnalysisResult>(() =>
      analyzeClaimForensics({
        headline: SAMPLE_SCENARIOS[0].headline,
        ticker: SAMPLE_SCENARIOS[0].ticker,
        sourceType: SAMPLE_SCENARIOS[0].sourceType,
        promoterSelling: SAMPLE_SCENARIOS[0].promoterSelling,
        unverifiedFiling: SAMPLE_SCENARIOS[0].unverifiedFiling,
        volumeSpikePct: Number(SAMPLE_SCENARIOS[0].volumeSpikePct),
      })
    );

  const [liveReport, setLiveReport] = React.useState<LiveForensicResponse | null>(
    null
  );
  const [loadingLive, setLoadingLive] = React.useState(false);
  const [liveError, setLiveError] = React.useState('');

  const [tierFilter, setTierFilter] = React.useState<
    'ALL' | InvestmentOpportunity['convictionTier']
  >('ALL');
  const [showAllOpportunities, setShowAllOpportunities] = React.useState(false);

  React.useEffect(() => {
    setShowAllOpportunities(false);
  }, [tierFilter]);

  const opportunities = React.useMemo(
    () =>
      rankBestOpportunities(
        marketAssets,
        holdings,
        strategyProfile,
        baseCurrency
      ),
    [marketAssets, holdings, strategyProfile, baseCurrency]
  );

  const visibleOpportunities = React.useMemo(
    () =>
      tierFilter === 'ALL'
        ? opportunities
        : opportunities.filter((o) => o.convictionTier === tierFilter),
    [opportunities, tierFilter]
  );

  const opportunitiesPreview = React.useMemo(
    () => slicePreviewItems(visibleOpportunities, showAllOpportunities, 4),
    [visibleOpportunities, showAllOpportunities]
  );

  const runInstantScan = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFormError('');
    if (!headline.trim() || headline.trim().length < 10) {
      setFormError(
        'Paste a market headline, promoter statement, or tip (at least 10 characters) to analyze.'
      );
      return;
    }
    const vol = Number(volumeSpikePct);
    const next = analyzeClaimForensics({
      headline: headline.trim(),
      ticker: ticker.trim().toUpperCase() || undefined,
      sourceType,
      promoterSelling,
      unverifiedFiling,
      volumeSpikePct: Number.isFinite(vol) ? vol : undefined,
    });
    setForensicResult(next);
  };

  const handleLoadScenario = (idx: number) => {
    const s = SAMPLE_SCENARIOS[idx];
    setHeadline(s.headline);
    setTicker(s.ticker);
    setSourceType(s.sourceType);
    setPromoterSelling(s.promoterSelling);
    setUnverifiedFiling(s.unverifiedFiling);
    setVolumeSpikePct(s.volumeSpikePct);
    setFormError('');
    setLiveReport(null);
    setLiveError('');
    setForensicResult(
      analyzeClaimForensics({
        headline: s.headline,
        ticker: s.ticker,
        sourceType: s.sourceType,
        promoterSelling: s.promoterSelling,
        unverifiedFiling: s.unverifiedFiling,
        volumeSpikePct: Number(s.volumeSpikePct),
      })
    );
  };

  const handleRunLiveAiFactCheck = async () => {
    setFormError('');
    setLiveError('');
    if (!headline.trim() || headline.trim().length < 10) {
      setFormError('Enter a market claim or company news headline first.');
      return;
    }
    // Always refresh deterministic forensic scan alongside AI fact check
    runInstantScan();
    setLoadingLive(true);

    try {
      const res = await fetch('/api/advisor/forensic-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headline: headline.trim(),
          ticker: ticker.trim().toUpperCase(),
          sourceType,
          promoterSelling,
          unverifiedFiling,
          volumeSpikePct: Number(volumeSpikePct) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Live web fact-check failed.');
      }
      setLiveReport(data as LiveForensicResponse);
    } catch (err) {
      setLiveError(formatUserFriendlyAiError(err).message);
    } finally {
      setLoadingLive(false);
    }
  };

  const riskAccent =
    forensicResult.manipulationRisk === 'Critical' ||
    forensicResult.manipulationRisk === 'High'
      ? 'text-[#B91C1C]'
      : forensicResult.manipulationRisk === 'Moderate'
        ? 'text-[#B45309]'
        : 'text-[#15803D]';

  const warningBoxStyle =
    forensicResult.manipulationRisk === 'Critical' ||
    forensicResult.manipulationRisk === 'High'
      ? 'bg-red-50 border-red-200 text-[#991B1B]'
      : forensicResult.manipulationRisk === 'Moderate'
        ? 'bg-amber-50 border-amber-200 text-[#92400E]'
        : 'bg-emerald-50 border-emerald-200 text-[#065F46]';

  return (
    <div className="space-y-6">
      {/* Fake News & Promoter Manipulation Defense Desk */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Fake News Shield &amp; Promoter Misinformation Detector
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Expose misleading promoter PR, pump-and-dump forwards, and hidden exit-liquidity agendas before risking capital
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Test scenario:</span>
            {SAMPLE_SCENARIOS.map((s, idx) => (
              <button
                key={s.label}
                type="button"
                onClick={() => handleLoadScenario(idx)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F7F8FA] hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 pt-5">
          {/* Input Scanner Form */}
          <form
            onSubmit={runInstantScan}
            noValidate
            className="xl:col-span-5 space-y-4"
          >
            <div>
              <label
                htmlFor="forensic-headline"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                News Headline, Promoter Claim, or Market Tip
              </label>
              <textarea
                id="forensic-headline"
                rows={4}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Paste any company announcement, WhatsApp/Telegram tip, or crypto claim to decode what is really happening..."
                className="w-full p-3 rounded-xl border border-slate-200 text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="forensic-ticker"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Ticker / Asset (Optional)
                </label>
                <input
                  id="forensic-ticker"
                  type="text"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  placeholder="e.g. NVDA, BTC, RELIANCE"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900 uppercase"
                />
              </div>
              <div>
                <label
                  htmlFor="forensic-source"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Information Source
                </label>
                <select
                  id="forensic-source"
                  value={sourceType}
                  onChange={(e) =>
                    setSourceType(e.target.value as NewsSourceType)
                  }
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 bg-white"
                >
                  <option value="regulatory_filing">
                    Official SEC / SEBI / Exchange Filing
                  </option>
                  <option value="tier1_press">Tier-1 Financial Press</option>
                  <option value="promoter_pr">
                    Company Promoter Interview / Paid PR
                  </option>
                  <option value="social_forward">
                    Social Media / Telegram / WhatsApp Tip
                  </option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
              <p className="text-xs font-semibold text-slate-700">
                Promoter &amp; Tape Anomaly Signals
              </p>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={promoterSelling}
                  onChange={(e) => setPromoterSelling(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 accent-[#0D6E4F]"
                />
                <span>
                  Promoters/insiders reduced stake, pledged shares, or have upcoming token unlocks
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unverifiedFiling}
                  onChange={(e) => setUnverifiedFiling(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 accent-[#0D6E4F]"
                />
                <span>
                  No binding contract or audited filing found on official exchange (SEC/SEBI/NSE/EDGAR)
                </span>
              </label>
              <div className="pt-1 flex items-center justify-between gap-3">
                <label
                  htmlFor="forensic-volume"
                  className="text-xs text-slate-700"
                >
                  Abnormal 24h Volume Spike (%):
                </label>
                <input
                  id="forensic-volume"
                  type="number"
                  min="0"
                  value={volumeSpikePct}
                  onChange={(e) => setVolumeSpikePct(e.target.value)}
                  className="w-24 h-9 px-2.5 rounded-lg border border-slate-200 bg-white font-mono-num text-xs text-slate-900 text-right"
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="flex-1 h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <SearchCheck className="w-4 h-4" />
                Run Forensic Scan
              </button>
              <button
                type="button"
                onClick={handleRunLiveAiFactCheck}
                disabled={loadingLive}
                className="flex-1 h-11 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {loadingLive ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                {loadingLive ? 'Checking Web Filings...' : 'Live AI Web Fact-Check'}
              </button>
            </div>
          </form>

          {/* Forensic Verdict & Behind-the-Headline Decoder */}
          <div className="xl:col-span-7 space-y-4">
            <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-[#F7F8FA] border border-slate-200/90">
              <div>
                <p className="text-xs text-slate-500">Forensic Verdict</p>
                <p
                  data-testid="forensic-verdict"
                  className={`text-sm font-bold mt-1 ${riskAccent}`}
                >
                  {forensicResult.verdict}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Credibility Score</p>
                <p
                  data-testid="forensic-score"
                  className="text-lg font-bold font-mono-num text-slate-900 mt-0.5"
                >
                  {forensicResult.credibilityScore} / 100
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Manipulation Risk</p>
                <p className={`text-sm font-bold mt-1 ${riskAccent}`}>
                  {forensicResult.manipulationRisk}
                </p>
              </div>
            </div>

            {/* Mandatory Investor Warning Banner */}
            <div
              role="note"
              className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${warningBoxStyle}`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{forensicResult.investorWarning}</p>
                <p className="mt-1 opacity-90">
                  {forensicResult.behindTheHeadlineSummary}
                </p>
              </div>
            </div>

            {/* Detected Manipulation Tactics — "What's Really Behind the News" */}
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                What Is Really Happening Behind This News ({forensicResult.redFlags.length}{' '}
                {forensicResult.redFlags.length === 1 ? 'Signal' : 'Signals'})
              </h3>
              {forensicResult.redFlags.length === 0 ? (
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 text-xs text-emerald-900 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>
                    No promotional hype, FOMO bait, or promoter-exit anomalies detected in this claim. Still confirm valuation and quarterly cash flow in primary filings.
                  </span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {forensicResult.redFlags.map((flag) => (
                    <div
                      key={flag.code}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <ShieldAlert
                          className={`w-3.5 h-3.5 shrink-0 ${
                            flag.severity === 'High'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                          }`}
                        />
                        <span className="font-semibold text-slate-900">
                          {flag.tactic}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`font-semibold ${
                            flag.severity === 'High'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                          }`}
                        >
                          {flag.severity} Risk
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        {flag.behindTheNews}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Live AI Web-Grounded Verification Output */}
            {(liveReport || liveError) && (
              <div className="p-4 rounded-xl border border-slate-200 bg-[#F7F8FA] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Live AI Investigative Fact-Check (Web Grounded)
                  </h3>
                  {liveReport && (
                    <span className="text-[11px] font-mono-num text-slate-500">
                      Checked {new Date(liveReport.verifiedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                {liveError ? (
                  <p role="alert" className="text-xs text-[#B91C1C] font-medium">
                    {liveError}
                  </p>
                ) : (
                  liveReport && (
                    <>
                      <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                        {liveReport.analysis}
                      </p>
                      {liveReport.sources.length > 0 && (
                        <div className="pt-2 border-t border-slate-200">
                          <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                            Verified Sources &amp; Filings
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {liveReport.sources.map((src) => (
                              <a
                                key={src.uri}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#0D6E4F] hover:underline font-medium"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[240px]">
                                  {src.title}
                                </span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )
                )}
              </div>
            )}

            {/* Anti-Fake-News 5-Step Strategy Checklist */}
            <div className="pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Anti-Fake-News Research Protocol (Run Before Every Trade)
              </h3>
              <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside">
                {forensicResult.verificationChecklist.map((step) => (
                  <li key={step} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Best-of-the-Best Investment Opportunities With Mandatory Warnings */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Best-of-the-Best Global Investment Opportunities
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              High-governance equities, index funds, bullion, and digital assets screened for audited transparency, moat durability, and portfolio fit—paired with mandatory risk warnings
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start md:self-auto overflow-x-auto">
            {(
              [
                ['ALL', 'All Top Picks'],
                ['Core Compounder', 'Core Compounders'],
                ['Asymmetric Growth', 'Asymmetric Growth'],
                ['Defensive Hedge', 'Defensive Hedges'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTierFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  tierFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-5">
          {opportunitiesPreview.visibleItems.map((op) => (
            <article
              key={op.symbol}
              className="p-5 rounded-2xl border border-slate-200 bg-white flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#0D6E4F]">
                        {op.convictionTier}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ASSET_CLASS_LABELS[op.assetClass]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{op.exchange}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 mt-1">
                      {op.symbol}{' '}
                      <span className="font-medium text-slate-600">
                        {op.name}
                      </span>
                    </h3>
                  </div>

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
                      {op.change24h.toFixed(2)}% 24h
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">Investment Thesis: </strong>
                  {op.moatSummary}
                </p>

                <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80 space-y-1.5 text-xs">
                  <p className="text-slate-700">
                    <strong className="text-slate-900">Portfolio Fit: </strong>
                    {op.portfolioFit}
                  </p>
                  <p className="text-slate-700">
                    <strong className="text-slate-900">
                      Promoter &amp; Audit Check:{' '}
                    </strong>
                    {op.promoterIntegrityCheck}
                  </p>
                  <p className="text-slate-700">
                    <strong className="text-slate-900">Entry Plan: </strong>
                    {op.entryStrategy} (Max Cap:{' '}
                    <span className="font-mono-num font-semibold">
                      {op.allocationCapPct}%
                    </span>
                    )
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/90 text-xs text-[#92400E] flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{op.mandatoryWarning}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <TrendingUp className="w-3.5 h-3.5 text-[#0D6E4F]" />
                  <span>
                    Quality &amp; Fit Rating:{' '}
                    <strong className="font-mono-num text-slate-900">
                      {op.opportunityScore}/100
                    </strong>
                  </span>
                </div>

                {isBinanceTradeableAsset(op) ? (
                  <a
                    href={BINANCE_REFERRAL_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-external-browser="true"
                    aria-label={`Trade ${op.symbol} on Binance`}
                    className="h-9 px-3.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center transition-colors whitespace-nowrap"
                  >
                    Trade {op.symbol} on Binance
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const matched = marketAssets.find((m) => m.symbol === op.symbol);
                      if (matched) {
                        onSelectAsset(matched, false);
                      } else {
                        onSelectAsset(
                          {
                            symbol: op.symbol,
                            name: op.name,
                            assetClass: op.assetClass,
                            region: op.region,
                            exchange: op.exchange,
                            price: op.price,
                            currency: op.currency,
                            change24h: op.change24h,
                            marketCapLabel: 'Global',
                            volumeLabel: '—',
                            sparkline: [op.price * 0.98, op.price * 0.99, op.price],
                            inceptionYear: 2015,
                            volatility: 22,
                          },
                          false
                        );
                      }
                    }}
                    aria-label={`Open ${op.symbol} chart and broker guide`}
                    className="h-9 px-3.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center transition-colors whitespace-nowrap"
                  >
                    Chart &amp; Brokers
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>

        <ShowMoreAssetsButton
          totalCount={opportunitiesPreview.totalCount}
          visibleCount={opportunitiesPreview.visibleCount}
          defaultLimit={4}
          expanded={opportunitiesPreview.isExpanded}
          onToggle={() => setShowAllOpportunities((prev) => !prev)}
          nounPlural="opportunities"
          testId="forensic-ops-show-more-btn"
          accent="emerald"
        />
      </section>
    </div>
  );
};
