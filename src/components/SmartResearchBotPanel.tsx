import React from 'react';
import {
  BarChart3,
  Bot,
  CheckCircle2,
  Crown,
  Download,
  ExternalLink,
  FileText,
  Flame,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';
import type { AssetChartTimeframe } from '../utils/assetChart';
import { formatMoney } from '../utils/finance';
import {
  runSmartAiResearchBot,
  type SmartBotFocusMode,
  type SmartBotTradeSetup,
} from '../utils/smartResearchBot';
import { DetailedTechnicalChart } from './DetailedTechnicalChart';
import { BRAND_VISUAL_ASSETS } from '../utils/brandAssets';
import { BrandLogoMark } from './BrandLogoMark';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface LiveAiBrief {
  headline: string;
  executiveSummary: string;
  topCallouts: { symbol: string; edge: string }[];
  sources: { title: string; uri: string }[];
  verifiedAt: string;
}

interface Props {
  marketAssets: GlobalMarketAsset[];
  preferredCountry: CountryCode;
  baseCurrency: CurrencyCode;
  chartTimeframe: AssetChartTimeframe;
  onChangeChartTimeframe: (tf: AssetChartTimeframe) => void;
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
  onOpenExternalInApp: (url: string, title?: string) => void;
  onQuickCsvExport: (searchQuery: string) => void;
  onQuickPdfExport: (searchQuery: string) => void;
}

const FOCUS_MODES: { id: SmartBotFocusMode; label: string }[] = [
  { id: 'all', label: 'Top Profitable' },
  { id: 'swing', label: 'Swing (1–4W)' },
  { id: 'positional', label: 'Positional (1–3M)' },
  { id: 'long_term', label: 'Long-Term Wealth' },
  { id: 'local', label: 'Local Market' },
];

export const SmartResearchBotPanel: React.FC<Props> = ({
  marketAssets,
  preferredCountry,
  baseCurrency,
  chartTimeframe,
  onChangeChartTimeframe,
  onSelectAsset,
  onOpenExternalInApp,
  onQuickCsvExport,
  onQuickPdfExport,
}) => {
  const [focusMode, setFocusMode] = React.useState<SmartBotFocusMode>('all');
  const [selectedSymbol, setSelectedSymbol] = React.useState<string>('');
  const [showAllPicks, setShowAllPicks] = React.useState<boolean>(false);
  const [liveBrief, setLiveBrief] = React.useState<LiveAiBrief | null>(null);
  const [isScanningLive, setIsScanningLive] = React.useState(false);
  const [liveNotice, setLiveNotice] = React.useState<string>('');
  const chartDeskRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setShowAllPicks(false);
  }, [focusMode]);

  const report = React.useMemo(
    () => runSmartAiResearchBot(marketAssets, preferredCountry, baseCurrency, focusMode, 6),
    [marketAssets, preferredCountry, baseCurrency, focusMode]
  );

  const picksPreview = React.useMemo(
    () => slicePreviewItems(report.picks, showAllPicks, 3),
    [report.picks, showAllPicks]
  );

  const activePick: SmartBotTradeSetup | null = React.useMemo(() => {
    if (report.picks.length === 0) return null;
    return report.picks.find((p) => p.symbol === selectedSymbol) ?? report.picks[0];
  }, [report.picks, selectedSymbol]);

  React.useEffect(() => {
    if (report.picks.length > 0 && !report.picks.some((p) => p.symbol === selectedSymbol)) {
      setSelectedSymbol(report.picks[0].symbol);
    }
  }, [report.picks, selectedSymbol]);

  const fetchLiveAiBotBrief = React.useCallback(
    async (forceRefresh = false) => {
      if (report.picks.length === 0) return;
      setIsScanningLive(true);
      setLiveNotice('');
      try {
        const res = await fetch('/api/bot/smart-research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            country: preferredCountry,
            currency: baseCurrency,
            focusMode,
            forceRefresh,
            topPicks: report.picks.slice(0, 4).map((p) => ({
              symbol: p.symbol,
              name: p.name,
              exchange: p.exchange,
              price: p.currentPriceInBase,
              change24h: p.change24h,
              action: p.action,
              expectedProfitPct: p.expectedProfitPct,
              riskRewardRatio: p.riskRewardRatio,
              rsi14: p.rsi14,
              trend: p.trend50vs200,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setLiveNotice(
            typeof data?.error === 'string'
              ? data.error
              : 'Live AI web briefing is cooling down — genuine multi-factor quantitative setups below are fully active.'
          );
          return;
        }
        setLiveBrief(data as LiveAiBrief);
      } catch {
        setLiveNotice(
          'Live AI web scan paused — multi-factor quantitative profit setups below remain active.'
        );
      } finally {
        setIsScanningLive(false);
      }
    },
    [preferredCountry, baseCurrency, focusMode, report.picks]
  );

  // Auto-run Smart AI Research Bot briefing automatically on mount and when country/mode/top pick changes — ZERO user work required
  const topPickSymbol = report.picks[0]?.symbol || '';
  React.useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) {
        void fetchLiveAiBotBrief(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [preferredCountry, baseCurrency, focusMode, topPickSymbol]);

  const handleLoadIntoChartDesk = (symbol: string) => {
    setSelectedSymbol(symbol);
    chartDeskRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="space-y-6">
      <section
        aria-label="Smart AI Research Bot — Automated Profitable Trade & Investment Finder"
        data-testid="smart-research-bot-panel"
        className="gem-gold-section rounded-2xl p-5 sm:p-6 space-y-5"
      >
        {/* Flagship Bot Header with Editorial Institutional Backdrop */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-[#090F20] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <img
            src={BRAND_VISUAL_ASSETS.profitDeskBanner}
            alt="Institutional AI Research Profit Desk"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#070B16]/95 via-[#0A1224]/86 to-[#090F20]/65 pointer-events-none"
          />
          <div className="relative z-10 space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <BrandLogoMark size="lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#FDE68A]">
                    Smart AI Research Bot · Automated Profit Desk
                  </h2>
                  <span className="text-[11px] font-semibold text-emerald-300">
                    · Auto-Researched · Zero Effort
                  </span>
                </div>
                <p className="text-xs text-slate-200 mt-1 max-w-2xl leading-relaxed">
                  Scanned {report.totalScannedAssets} global assets for{' '}
                  <strong className="text-white">{report.countryName}</strong> ({baseCurrency}) — ranked the highest risk-adjusted profit setups automatically with exact Buy Zones, Targets &amp; Stop-Loss.
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchLiveAiBotBrief(true)}
              disabled={isScanningLive}
              data-testid="bot-rescan-btn"
              className="gem-gold-cta h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              {isScanningLive ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              {isScanningLive ? 'AI Bot Scanning...' : 'Re-Scan Live AI'}
            </button>
            <button
              type="button"
              onClick={() => onQuickCsvExport('')}
              className="h-9 px-3 rounded-xl border border-amber-400/45 bg-[#0D1529]/85 hover:bg-amber-500/20 text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => onQuickPdfExport('')}
              className="h-9 px-3 rounded-xl border border-amber-400/45 bg-[#0D1529]/85 hover:bg-amber-500/20 text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Executive Bot KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Avg Projected Profit (T2)
            </p>
            <p className="font-mono-num text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">
              +{report.avgExpectedProfitPct}%
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Top {report.picks.length} auto-qualified picks
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <p className="text-[11px] font-semibold text-amber-800 dark:text-[#FDE68A]">
              Avg Reward / Risk Ratio
            </p>
            <p className="font-mono-num text-xl font-extrabold text-amber-800 dark:text-[#FDE68A] mt-0.5">
              {report.avgRiskReward}x R:R
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Strict stop-loss protected
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30">
            <p className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              Bot Win Probability
            </p>
            <p className="font-mono-num text-xl font-extrabold text-sky-700 dark:text-sky-300 mt-0.5">
              {report.avgWinProbabilityPct}%
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Multi-factor confluence
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-white/80 dark:bg-[#0B1224] border border-amber-500/25">
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              AI Market Regime
            </p>
            <p className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-1 leading-tight">
              {report.regime}
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold mt-0.5">
              #1 Pick: {report.topPickSymbol}
            </p>
          </div>
        </div>

        {/* Live AI Web-Grounded Executive Briefing Banner */}
        <div
          data-testid="smart-bot-live-brief"
          className="p-4 rounded-xl bg-white/85 dark:bg-[#0B1224]/95 border border-amber-500/30 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-[#FDE68A]">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {liveBrief
                  ? liveBrief.headline
                  : 'Smart AI Research Bot — Institutional Profit Verdict'}
              </span>
            </div>
            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              {isScanningLive
                ? 'Running live web-grounded verification...'
                : liveBrief
                  ? `Live Web Verified · ${new Date(liveBrief.verifiedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Multi-Factor Quant Engine Active'}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {liveBrief
              ? liveBrief.executiveSummary
              : `Autonomous scan of ${report.totalScannedAssets} markets identified ${report.qualifiedSetupsCount} asymmetric opportunities led by ${report.topPickSymbol}. ${report.capitalSplitSummary}.`}
          </p>

          {liveBrief && liveBrief.topCallouts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
              {liveBrief.topCallouts.slice(0, 4).map((c) => (
                <div
                  key={c.symbol}
                  className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs flex items-start gap-2"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span className="text-slate-800 dark:text-slate-200">
                    <strong className="font-mono-num text-slate-900 dark:text-[#FDE68A]">{c.symbol}:</strong>{' '}
                    {c.edge}
                  </span>
                </div>
              ))}
            </div>
          )}

          {liveBrief && liveBrief.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Verified Live Sources:
              </span>
              {liveBrief.sources.slice(0, 4).map((src) => (
                <button
                  key={src.uri}
                  type="button"
                  onClick={() => onOpenExternalInApp(src.uri, src.title)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                >
                  <span className="truncate max-w-[180px]">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {liveNotice && !liveBrief && (
            <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
              {liveNotice}
            </p>
          )}
        </div>

        {/* Strategy Mode Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Smart Bot profit strategy filter"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0A1124] border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-x-auto"
          >
            {FOCUS_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`bot-mode-${m.id}`}
                aria-pressed={focusMode === m.id}
                onClick={() => setFocusMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  focusMode === m.id
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
            {report.capitalSplitSummary}
          </p>
        </div>

        {/* Ranked Ready-to-Act Profitable Trade & Investment Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {picksPreview.visibleItems.map((pick) => {
            const isSelected = activePick?.symbol === pick.symbol;
            const isRank1 = pick.rank === 1;
            return (
              <article
                key={pick.symbol}
                data-testid={`bot-pick-card-${pick.symbol}`}
                className={`rounded-2xl p-4 flex flex-col justify-between gap-3.5 transition-all border ${
                  isSelected
                    ? 'bg-white dark:bg-[#0D1730] border-amber-400/80 shadow-[0_0_0_1px_rgba(245,208,111,0.35),0_14px_30px_-14px_rgba(212,175,55,0.45)]'
                    : 'bg-white/90 dark:bg-[#0A1124]/95 border-slate-200/90 dark:border-slate-700/70 hover:border-amber-400/50'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Rank + Signal + Profit Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                            isRank1
                              ? 'bg-gradient-to-r from-[#F5D06F] to-[#D4AF37] text-slate-950'
                              : 'bg-slate-900/90 dark:bg-slate-800 text-[#FDE68A]'
                          }`}
                        >
                          {isRank1 ? <Crown className="w-3 h-3" /> : <Flame className="w-3 h-3" />}
                          #{pick.rank}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                            pick.action === 'STRONG BUY'
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                              : 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/40'
                          }`}
                        >
                          {pick.action}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {pick.tradeCategory}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white mt-1.5 truncate">
                        {pick.symbol}{' '}
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {pick.name}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {pick.verifiedVenueLabel} · {pick.valuationMetric}
                      </p>
                    </div>

                    <div className="text-right font-mono-num shrink-0">
                      <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-300">
                        +{pick.expectedProfitPct}%
                      </p>
                      <p className="text-[10px] font-bold text-amber-700 dark:text-[#FDE68A]">
                        {pick.riskRewardRatio}x R:R
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {pick.winProbabilityPct}% Win
                      </p>
                    </div>
                  </div>

                  {/* Exact Price & Bull/Bear Meter */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-num">
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatMoney(pick.currentPriceInBase, baseCurrency)}
                      </span>
                      <span
                        className={`font-bold ${
                          pick.change24h >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {pick.change24h >= 0 ? '+' : ''}
                        {pick.change24h.toFixed(2)}% 24h
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400"
                        style={{ width: `${pick.bullishPct}%` }}
                      />
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-rose-700"
                        style={{ width: `${pick.bearishPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono-num">
                      <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                        {pick.bullishPct}% Bullish · RSI {pick.rsi14}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Score {pick.profitScore}/100
                      </span>
                    </div>
                  </div>

                  {/* Exact Trade Blueprint Box: Entry, Target 1, Target 2, Stop-Loss */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#060B18] border border-slate-200/80 dark:border-slate-800 grid grid-cols-2 gap-2 text-[11px] font-mono-num">
                    <div>
                      <p className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                        Buy Entry Zone
                      </p>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {formatMoney(pick.entryLow, baseCurrency, true)}–{formatMoney(pick.entryHigh, baseCurrency, true)}
                      </p>
                    </div>
                    <div>
                      <p className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                        Target 1 (+{pick.target1ProfitPct}%)
                      </p>
                      <p className="font-bold text-emerald-600 dark:text-emerald-300">
                        {formatMoney(pick.target1, baseCurrency, true)}
                      </p>
                    </div>
                    <div>
                      <p className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                        Target 2 (+{pick.expectedProfitPct}%)
                      </p>
                      <p className="font-bold text-amber-700 dark:text-[#FDE68A]">
                        {formatMoney(pick.target2, baseCurrency, true)}
                      </p>
                    </div>
                    <div>
                      <p className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                        Stop-Loss (-{pick.riskPct}%)
                      </p>
                      <p className="font-bold text-rose-600 dark:text-rose-400">
                        {formatMoney(pick.stopLoss, baseCurrency, true)}
                      </p>
                    </div>
                  </div>

                  {/* Genuine Bot Research Summary & Catalysts */}
                  <div className="space-y-1.5 text-xs">
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {pick.botThesis}
                    </p>
                    <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {pick.catalysts.slice(0, 2).map((cat) => (
                        <li key={cat} className="flex items-start gap-1.5 leading-snug">
                          <TrendingUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <span>{cat}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 pt-0.5">
                      <ShieldCheck className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>Size: {pick.suggestedAllocationPct} · {pick.trend50vs200}</span>
                    </p>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <button
                    type="button"
                    data-testid={`bot-load-chart-${pick.symbol}`}
                    onClick={() => handleLoadIntoChartDesk(pick.symbol)}
                    className={`flex-1 h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0D6E4F] hover:bg-[#09553C] text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    {isSelected ? 'Chart Open Below ✓' : 'Open Detailed Chart'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectAsset(pick.asset, false)}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#131E3A] text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    Dossier
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenExternalInApp(
                        pick.dataSourceUrl,
                        `${pick.symbol} · ${pick.dataSourceLabel}`
                      )
                    }
                    aria-label={`Open ${pick.symbol} verified source in app`}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#131E3A] text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center justify-center"
                  >
                    <Target className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <ShowMoreAssetsButton
          totalCount={picksPreview.totalCount}
          visibleCount={picksPreview.visibleCount}
          defaultLimit={3}
          expanded={picksPreview.isExpanded}
          onToggle={() => setShowAllPicks((prev) => !prev)}
          nounPlural="picks"
          testId="research-bot-picks-show-more-btn"
          accent="amber"
        />

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Informational automated research powered by multi-factor technical/fundamental models and live market feeds. Always verify exchange quotes and size positions within your personal risk tolerance.
        </p>
      </section>

      {/* Embedded Institutional Detailed Technical Chart Desk RIGHT ON THE HOME SCREEN */}
      {activePick && (
        <div ref={chartDeskRef}>
          <DetailedTechnicalChart
            asset={activePick.asset}
            baseCurrency={baseCurrency}
            chartTimeframe={chartTimeframe}
            onChangeChartTimeframe={onChangeChartTimeframe}
            tradeLevels={{
              entryLow: activePick.entryLow,
              entryHigh: activePick.entryHigh,
              target1: activePick.target1,
              target2: activePick.target2,
              stopLoss: activePick.stopLoss,
            }}
            quickSwitchAssets={report.picks.map((p) => p.asset)}
            onQuickSwitchAsset={(next) => setSelectedSymbol(next.symbol)}
            onOpenFullModal={(a) => onSelectAsset(a, false)}
          />
        </div>
      )}
    </div>
  );
};
