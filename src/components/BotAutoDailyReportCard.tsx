import React from 'react';
import {
  Brain,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Share2,
  TrendingDown,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import type { BotPnlKind } from '../utils/botPnlAnalytics';
import type {
  BotPaperSnapshotPayload,
  SingleBotAutoReport,
  UnifiedBotAutoReport,
} from '../utils/botTelemetrySync';
import type { BotEnvironmentMode, BotWorkspaceDesk } from '../utils/botWorkspace';
import { BOT_AUTO_REPORT_SYNCED_EVENT } from '../utils/botAutoReportClient';
import {
  extractAllShareableProfits,
  formatSignedProfitUsdt,
  type ShareableProfitSnapshot,
} from '../utils/profitShareEngine';
import {
  requestOpenProfitShareModal,
  requestOpenProfitSoundSettings,
} from './ProfitShareWatcher';
import { deskToMarketFilter, type RealOpenTradeFilter } from '../utils/realOpenTrades';

interface Props {
  onSelectDesk: (desk: BotWorkspaceDesk) => void;
  mode?: BotEnvironmentMode;
  activeDesk?: BotWorkspaceDesk;
}

const DESK_BY_BOT: Record<BotPnlKind, BotWorkspaceDesk> = {
  paper_futures: 'futures_paper',
  futures: 'futures_scalp',
  paper_spot: 'paper',
  spot: 'live',
};

function fmtSignedUsd(val: number): string {
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}$${Math.abs(val).toFixed(2)}`;
}

export const BotAutoDailyReportCard: React.FC<Props> = ({ onSelectDesk, mode, activeDesk }) => {
  const [report, setReport] = React.useState<UnifiedBotAutoReport | null>(null);
  const [allWins, setAllWins] = React.useState<ShareableProfitSnapshot[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [expanded, setExpanded] = React.useState(true);
  const [marketFilter, setMarketFilter] = React.useState<RealOpenTradeFilter>(() =>
    deskToMarketFilter(activeDesk)
  );

  React.useEffect(() => {
    if (activeDesk) {
      setMarketFilter(deskToMarketFilter(activeDesk));
    }
  }, [activeDesk]);

  const loadSummary = React.useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const url = forceRefresh
        ? '/api/bot-auto-report/summary?refresh=1'
        : '/api/bot-auto-report/summary';
      const [res, paperRes] = await Promise.all([
        fetch(url).catch(() => null),
        fetch('/api/bot-auto-report/paper-snapshot').catch(() => null),
      ]);
      let nextReport: UnifiedBotAutoReport | null = null;
      let paperFuturesSnapshot: BotPaperSnapshotPayload | null = null;
      let paperSpotSnapshot: BotPaperSnapshotPayload | null = null;

      if (res && res.ok) {
        const json = (await res.json()) as { ok?: boolean; report?: UnifiedBotAutoReport };
        if (json.ok && json.report) {
          nextReport = json.report;
          setReport(json.report);
        }
      }
      if (paperRes && paperRes.ok) {
        const pJson = (await paperRes.json().catch(() => null)) as {
          ok?: boolean;
          paper_futures?: BotPaperSnapshotPayload | null;
          paper_spot?: BotPaperSnapshotPayload | null;
        } | null;
        if (pJson?.ok) {
          paperFuturesSnapshot = pJson.paper_futures ?? null;
          paperSpotSnapshot = pJson.paper_spot ?? null;
        }
      }
      const wins = extractAllShareableProfits({
        unifiedReport: nextReport,
        paperFuturesSnapshot,
        paperSpotSnapshot,
      });
      setAllWins(wins);
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSummary(false);
    const onSynced = () => {
      void loadSummary(false);
    };
    window.addEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
    const interval = window.setInterval(() => {
      void loadSummary(false);
    }, 30_000);
    return () => {
      window.removeEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
      window.clearInterval(interval);
    };
  }, [loadSummary]);

  const orderedBots: SingleBotAutoReport[] = React.useMemo(() => {
    if (!report) return [];
    if (mode === 'real') {
      if (marketFilter === 'futures') return [report.bots.futures];
      if (marketFilter === 'spot') return [report.bots.spot];
      return [report.bots.spot, report.bots.futures];
    }
    if (mode === 'paper') {
      if (marketFilter === 'futures') return [report.bots.paper_futures];
      if (marketFilter === 'spot') return [report.bots.paper_spot];
      return [report.bots.paper_spot, report.bots.paper_futures];
    }
    return [
      report.bots.paper_futures,
      report.bots.futures,
      report.bots.paper_spot,
      report.bots.spot,
    ];
  }, [report, mode, marketFilter]);

  const isReal = mode === 'real';
  const isPaper = mode === 'paper';

  const scopedLatestWin = React.useMemo(() => {
    if (allWins.length === 0) return null;
    if (!mode) return allWins[0] ?? null;
    const modeFiltered = allWins.filter((w) => (isReal ? w.isRealMoney : !w.isRealMoney));
    if (marketFilter === 'all') return modeFiltered[0] ?? null;
    const expectedBot: BotPnlKind = isReal
      ? marketFilter === 'futures'
        ? 'futures'
        : 'spot'
      : marketFilter === 'futures'
        ? 'paper_futures'
        : 'paper_spot';
    return modeFiltered.find((w) => w.botType === expectedBot) ?? modeFiltered[0] ?? null;
  }, [allWins, mode, marketFilter, isReal]);

  const modeSummaryLine = React.useMemo(() => {
    if (!report) {
      if (isReal) {
        return marketFilter === 'futures'
          ? 'Loading today’s Real Futures (USDT-M) performance and AI Brain insights...'
          : marketFilter === 'spot'
            ? 'Loading today’s Real Spot (1x USDT) performance and AI Brain insights...'
            : 'Loading today’s Real Spot & Real Futures performance and AI Brain insights...';
      }
      if (isPaper) {
        return marketFilter === 'futures'
          ? 'Loading today’s Paper Futures practice performance and AI Brain insights...'
          : marketFilter === 'spot'
            ? 'Loading today’s Paper Spot practice performance and AI Brain insights...'
            : 'Loading today’s Paper Spot & Paper Futures practice performance and AI Brain insights...';
      }
      return 'Loading today’s profit summary & AI Brain lessons across all 4 bots...';
    }
    if (!mode) return report.headlineVerdict;
    const totalPnl = orderedBots.reduce((sum, b) => sum + b.todayNetPnlUsdt, 0);
    const totalWins = orderedBots.reduce((sum, b) => sum + b.todayWins, 0);
    const totalLosses = orderedBots.reduce((sum, b) => sum + b.todayLosses, 0);
    const totalOpen = orderedBots.reduce((sum, b) => sum + b.openPositionsCount, 0);
    const label = isReal
      ? marketFilter === 'futures'
        ? 'Real Futures Today'
        : marketFilter === 'spot'
          ? 'Real Spot Today'
          : 'Real Bot Today'
      : marketFilter === 'futures'
        ? 'Paper Futures Today'
        : marketFilter === 'spot'
          ? 'Paper Spot Today'
          : 'Paper Bot Today';
    return `${label}: ${fmtSignedUsd(totalPnl)} · ${totalWins}W / ${totalLosses}L closed · ${totalOpen} open position${totalOpen === 1 ? '' : 's'}`;
  }, [report, mode, orderedBots, isReal, isPaper, marketFilter]);

  const containerTone = isReal
    ? 'border-amber-500/35 bg-gradient-to-br from-amber-50/70 via-white to-emerald-50/30 dark:from-[#12182A] dark:via-[#0D1322] dark:to-[#0A111E]'
    : isPaper
      ? 'border-sky-500/30 bg-gradient-to-br from-sky-50/70 via-white to-indigo-50/30 dark:from-[#0C172B] dark:via-[#091224] dark:to-[#081020]'
      : 'border-indigo-500/25 bg-indigo-500/[0.03] dark:bg-indigo-500/[0.05]';

  const iconTone = isReal
    ? 'bg-amber-500/15 text-amber-700 dark:text-[#F5D06F] border border-amber-500/25'
    : isPaper
      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25'
      : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300';

  const subtitleTagTone = isReal
    ? 'text-amber-700 dark:text-[#F5D06F]'
    : isPaper
      ? 'text-sky-700 dark:text-sky-300'
      : 'text-indigo-600 dark:text-indigo-300';

  const cardHoverTone = isReal
    ? 'border-amber-500/20 dark:border-amber-500/20 hover:border-amber-500/55'
    : isPaper
      ? 'border-sky-500/20 dark:border-sky-500/20 hover:border-sky-500/55'
      : 'border-slate-200 dark:border-slate-800 hover:border-indigo-500/50';

  const brainTitleTone = isReal
    ? 'text-amber-700 dark:text-[#F5D06F]'
    : isPaper
      ? 'text-sky-700 dark:text-sky-300'
      : 'text-indigo-700 dark:text-indigo-300';

  const gridColsClass =
    orderedBots.length === 1
      ? 'grid grid-cols-1 gap-2.5'
      : mode
        ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
        : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5';

  const subtitleLabel = isReal
    ? marketFilter === 'futures'
      ? 'Real Futures Only · Live Synced'
      : marketFilter === 'spot'
        ? 'Real Spot Only · Live Synced'
        : 'Real Spot + Futures · Live Synced'
    : isPaper
      ? marketFilter === 'futures'
        ? 'Paper Futures Only · $10k Practice'
        : marketFilter === 'spot'
          ? 'Paper Spot Only · $10k Practice'
          : 'Paper Spot + Futures · $10k Practice'
      : 'Real + Paper · Auto-Updated';

  return (
    <div
      data-testid="bot-auto-daily-report-card"
      data-report-mode={mode ?? 'all'}
      data-report-market={marketFilter}
      className={`rounded-xl border p-3.5 space-y-3 ${containerTone}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconTone}`}>
            <Brain className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-display font-extrabold text-slate-900 dark:text-white">
                Today&apos;s Auto-Synced Bot &amp; AI Brain Report
              </h3>
              <span
                data-testid="bot-auto-report-scope-tag"
                className={`text-[10px] font-mono-num font-bold ${subtitleTagTone}`}
              >
                {subtitleLabel}
              </span>
            </div>
            <p
              data-testid="bot-auto-report-summary-line"
              className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug"
            >
              {modeSummaryLine}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          {mode && (
            <div
              role="group"
              aria-label="Filter daily report by market"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800"
            >
              {(
                [
                  { id: 'spot', label: isReal ? 'Spot' : 'P. Spot' },
                  { id: 'futures', label: isReal ? 'Futures' : 'P. Futures' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`bot-auto-report-filter-${opt.id}`}
                  onClick={() => setMarketFilter(opt.id)}
                  className={`h-6 px-2 rounded-md text-[10px] font-bold whitespace-nowrap transition-colors ${
                    marketFilter === opt.id
                      ? isReal
                        ? 'bg-amber-500/20 text-amber-800 dark:text-[#F5D06F]'
                        : 'bg-sky-500/20 text-sky-800 dark:text-sky-200'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            data-testid="bot-profit-sound-settings-btn"
            onClick={() => requestOpenProfitSoundSettings()}
            className="h-7 px-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Volume2 className="w-3 h-3" />
            <span>Profit Sound</span>
          </button>
          {scopedLatestWin && (
            <button
              type="button"
              data-testid="bot-share-latest-profit-btn"
              onClick={() => requestOpenProfitShareModal(scopedLatestWin)}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                isReal
                  ? 'bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-slate-950 font-extrabold'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              <Share2 className="w-3 h-3" />
              <span>Share Win ({formatSignedProfitUsdt(scopedLatestWin.netPnlUsdt)})</span>
            </button>
          )}
          <button
            type="button"
            data-testid="bot-auto-report-refresh-btn"
            onClick={() => void loadSummary(true)}
            disabled={loading}
            className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] hover:border-slate-400 dark:hover:border-slate-500 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-60"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] text-slate-600 dark:text-slate-300 inline-flex items-center"
            aria-label={expanded ? 'Collapse daily bot report' : 'Expand daily bot report'}
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {expanded && orderedBots.length > 0 && (
        <div className={gridColsClass}>
          {orderedBots.map((bot) => {
            const positive = bot.todayNetPnlUsdt > 0;
            const negative = bot.todayNetPnlUsdt < 0;
            return (
              <button
                key={bot.botType}
                type="button"
                data-testid={`auto-report-bot-${bot.botType}`}
                onClick={() => onSelectDesk(DESK_BY_BOT[bot.botType])}
                className={`text-left rounded-xl border bg-white/95 dark:bg-[#091020] p-3 space-y-2 transition-colors ${cardHoverTone}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-display font-extrabold text-slate-900 dark:text-white truncate">
                    {bot.label}
                  </span>
                  <span
                    className={`font-mono-num text-xs font-extrabold inline-flex items-center gap-0.5 ${
                      positive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : negative
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {positive ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : negative ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : null}
                    {fmtSignedUsd(bot.todayNetPnlUsdt)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                  <span>
                    Today: <strong className="text-emerald-600 dark:text-emerald-400">{bot.todayWins}W</strong>
                    {' / '}
                    <strong className="text-rose-600 dark:text-rose-400">{bot.todayLosses}L</strong>
                  </span>
                  <span>Open: {bot.openPositionsCount}</span>
                </div>

                {bot.bestTodayTrade ? (
                  <p className="text-[10px] font-mono-num text-emerald-700 dark:text-emerald-400 truncate">
                    Best Profit: {bot.bestTodayTrade.pair} {fmtSignedUsd(bot.bestTodayTrade.netPnlUsdt)} ({bot.bestTodayTrade.roiPct >= 0 ? '+' : ''}{bot.bestTodayTrade.roiPct}%)
                  </p>
                ) : (
                  <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                    All-Time: {bot.allTimeWins}W / {bot.allTimeLosses}L · {fmtSignedUsd(bot.allTimeNetPnlUsdt)}
                  </p>
                )}

                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
                  <p className={`text-[10px] font-bold truncate ${brainTitleTone}`}>
                    Brain L{bot.brain.level}: {bot.brain.topLessonTitle}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug mt-0.5">
                    {bot.brain.topLessonDetail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
