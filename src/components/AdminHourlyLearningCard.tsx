import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudCheck,
  Copy,
  History,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  toArchivedAdminLearningDay,
  type AdminDailyLearningBullet,
  type AdminDailyLearningDigest,
  type ArchivedAdminLearningDay,
  type HourlyBinanceCoinSnapshot,
  type HourlyBinanceStudySnapshot,
  type Last24hTradingStatsReport,
} from '../utils/binanceHourlyStudyEngine';
import {
  listAdminDailyLearningReports,
  saveAdminDailyLearningReport,
} from '../services/firestoreSync';

interface Props {
  adminUserId: string | null;
  isCloudSignedIn: boolean;
}

interface HourlyStudyApiResponse {
  ok?: boolean;
  digest?: AdminDailyLearningDigest;
  latestSnapshot?: HourlyBinanceStudySnapshot | null;
  recentSnapshots?: HourlyBinanceStudySnapshot[];
  error?: string;
}

function fmtPrice(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '$0.00';
  if (val >= 1000) return `$${val.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  return `$${val.toFixed(4)}`;
}

function formatCountdown(nextIso: string, nowMs: number): string {
  const target = Date.parse(nextIso);
  if (!Number.isFinite(target)) return '60m';
  const diffSec = Math.max(0, Math.floor((target - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

function patternBadgeStyle(pattern: HourlyBinanceCoinSnapshot['pattern']): string {
  switch (pattern) {
    case 'WHALE_LONG_ACCUMULATION':
    case 'FUNDING_CARRY_SHORT_SQUEEZE':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'WHALE_SHORT_DISTRIBUTION':
    case 'FUNDING_CARRY_LONG_FLUSH':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
    case 'SHORT_COVERING_BOUNCE':
    case 'LONG_LIQUIDATION_FLUSH':
    case 'CHOPPY_WHIPSAW_TRAP':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    default:
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-slate-700';
  }
}

function renderPillarList(
  items: AdminDailyLearningBullet[],
  dotClass: string,
  badgeClass: string
) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li
          key={item.id}
          className="rounded-xl bg-white/90 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-2.5 space-y-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5 leading-snug">
              <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
              {item.title}
            </span>
            {item.metricBadge && (
              <span
                className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${badgeClass}`}
              >
                {item.metricBadge}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed pl-3.5">
            {item.detail}
          </p>
        </li>
      ))}
    </ul>
  );
}

export const AdminHourlyLearningCard: React.FC<Props> = ({
  adminUserId,
  isCloudSignedIn,
}) => {
  const [digest, setDigest] = useState<AdminDailyLearningDigest | null>(null);
  const [latestSnapshot, setLatestSnapshot] = useState<HourlyBinanceStudySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cloudSavedAt, setCloudSavedAt] = useState<string | null>(null);
  const [archivedDays, setArchivedDays] = useState<ArchivedAdminLearningDay[]>([]);
  const [showTimeline, setShowTimeline] = useState(false);
  const [showAllCoins, setShowAllCoins] = useState(false);
  const [statsScope, setStatsScope] = useState<
    'all' | 'real' | 'paper' | 'futures' | 'spot' | 'paper_futures' | 'paper_spot'
  >('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const syncDigestToCloud = useCallback(
    async (nextDigest: AdminDailyLearningDigest) => {
      if (!isCloudSignedIn || !adminUserId || nextDigest.totalScansToday <= 0) return;
      const archived = toArchivedAdminLearningDay(nextDigest);
      const saved = await saveAdminDailyLearningReport(adminUserId, archived);
      if (saved) {
        setCloudSavedAt(nextDigest.latestHourLabel);
        const days = await listAdminDailyLearningReports();
        if (days.length > 0) setArchivedDays(days);
      }
    },
    [adminUserId, isCloudSignedIn]
  );

  const fetchDigest = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/binance-bot/hourly-study/digest');
      const json = (await res.json()) as HourlyStudyApiResponse;
      if (!res.ok || !json.ok || !json.digest) {
        throw new Error(json.error || 'Unable to load hourly Binance study digest.');
      }
      setDigest(json.digest);
      setLatestSnapshot(json.latestSnapshot ?? null);
      void syncDigestToCloud(json.digest);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load hourly Binance study.');
    } finally {
      setLoading(false);
    }
  }, [syncDigestToCloud]);

  useEffect(() => {
    void fetchDigest();
    const poll = window.setInterval(() => {
      void fetchDigest();
    }, 5 * 60 * 1000);
    return () => window.clearInterval(poll);
  }, [fetchDigest]);

  useEffect(() => {
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!isCloudSignedIn || !adminUserId) return;
    void listAdminDailyLearningReports().then((days) => {
      if (days.length > 0) setArchivedDays(days);
    });
  }, [adminUserId, isCloudSignedIn]);

  const handleRunHourlyScanNow = async () => {
    setScanning(true);
    setError(null);
    try {
      const res = await fetch('/api/binance-bot/hourly-study/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      });
      const json = (await res.json()) as HourlyStudyApiResponse;
      if (!res.ok || !json.ok || !json.digest) {
        throw new Error(json.error || 'Hourly Binance scan failed.');
      }
      setDigest(json.digest);
      setLatestSnapshot(json.latestSnapshot ?? null);
      void syncDigestToCloud(json.digest);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hourly Binance scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleCopyBrief = async () => {
    if (!digest?.plainTextBrief) return;
    try {
      await navigator.clipboard.writeText(digest.plainTextBrief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const visibleCoins = useMemo(() => {
    const list = latestSnapshot?.coinsStudied ?? [];
    return showAllCoins ? list : list.slice(0, 4);
  }, [latestSnapshot, showAllCoins]);

  const scoped24hStats = useMemo(() => {
    const full: Last24hTradingStatsReport | undefined = digest?.last24hStats;
    if (!full) return null;
    if (statsScope === 'all') return full;
    if (statsScope === 'futures' || statsScope === 'spot' || statsScope === 'paper_futures' || statsScope === 'paper_spot') {
      return full.byBot[statsScope];
    }
    const buckets =
      statsScope === 'real'
        ? [full.byBot.futures, full.byBot.spot]
        : [full.byBot.paper_futures, full.byBot.paper_spot];
    const closedTrades = buckets.reduce((s, b) => s + b.closedTrades, 0);
    const profitTrades = buckets.reduce((s, b) => s + b.profitTrades, 0);
    const lossTrades = buckets.reduce((s, b) => s + b.lossTrades, 0);
    const grossProfitUsdt = Number(buckets.reduce((s, b) => s + b.grossProfitUsdt, 0).toFixed(2));
    const grossLossUsdt = Number(buckets.reduce((s, b) => s + b.grossLossUsdt, 0).toFixed(2));
    const totalNetProfitUsdt = Number(buckets.reduce((s, b) => s + b.totalNetProfitUsdt, 0).toFixed(2));
    const totalFeesUsdt = Number(buckets.reduce((s, b) => s + b.totalFeesUsdt, 0).toFixed(2));
    const openTradesCount = buckets.reduce((s, b) => s + b.openTradesCount, 0);
    const openUnrealizedPnlUsdt = Number(buckets.reduce((s, b) => s + b.openUnrealizedPnlUsdt, 0).toFixed(2));
    const decisive = profitTrades + lossTrades;
    const winRatePct = decisive > 0 ? Number(((profitTrades / decisive) * 100).toFixed(2)) : 0;
    const profitFactor =
      grossLossUsdt > 0
        ? Number((grossProfitUsdt / grossLossUsdt).toFixed(2))
        : grossProfitUsdt > 0
          ? 9.99
          : 0;
    const bestTrade = buckets.reduce((best, b) => {
      if (!b.bestTrade) return best;
      if (!best || b.bestTrade.netPnlUsdt > best.netPnlUsdt) return b.bestTrade;
      return best;
    }, null as Last24hTradingStatsReport['bestTrade']);
    const worstTrade = buckets.reduce((worst, b) => {
      if (!b.worstTrade) return worst;
      if (!worst || b.worstTrade.netPnlUsdt < worst.netPnlUsdt) return b.worstTrade;
      return worst;
    }, null as Last24hTradingStatsReport['worstTrade']);
    return {
      closedTrades,
      profitTrades,
      lossTrades,
      winRatePct,
      grossProfitUsdt,
      grossLossUsdt,
      totalNetProfitUsdt,
      totalFeesUsdt,
      profitFactor,
      openTradesCount,
      openUnrealizedPnlUsdt,
      bestTrade,
      worstTrade,
    };
  }, [digest?.last24hStats, statsScope]);

  const fmtSignedUsd = (v: number) => `${v >= 0 ? '+' : '-'}$${Math.abs(v).toFixed(2)}`;

  const countdownLabel = digest ? formatCountdown(digest.nextScanAtIso, nowMs) : '60m';

  const sourceLabel =
    digest?.source === 'binance_futures_live'
      ? 'Live Binance Futures (OI + Top Traders + Funding)'
      : digest?.source === 'binance_spot_fallback'
        ? 'Live Binance 1h Candle & Taker Flow'
        : 'Hourly Market Study';

  return (
    <section
      data-testid="admin-hourly-learning-card"
      aria-label="Admin Daily Binance Hourly Learning Report"
      className="bg-white dark:bg-[#0B1222] border border-emerald-500/35 rounded-2xl p-4 sm:p-6 space-y-5 shadow-sm"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <Brain className="w-3.5 h-3.5" />
              ADMIN DAILY BRIEF · EVERY 1 HOUR
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5 text-indigo-500" />
              Next Auto-Scan: <strong className="text-slate-800 dark:text-slate-200">{countdownLabel}</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/12 border border-indigo-500/30 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              App Notification: Daily 6:00 PM
            </span>
            {cloudSavedAt && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <CloudCheck className="w-3.5 h-3.5" />
                Archived ({cloudSavedAt})
              </span>
            )}
          </div>

          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
            Binance 1-Hour New-Trade Study &amp; Daily Admin Learning Report
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Har 1 ghante me Binance par kaise new trades open ho rahe hain (Top Traders, Open Interest, Funding Rate &amp; Taker Flow) — bot khud seekhta hai aur Admin ko daily 3-part briefing deta hai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="admin-run-hourly-study-btn"
            onClick={() => void handleRunHourlyScanNow()}
            disabled={scanning}
            className="h-9 px-3.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Studying Binance...' : 'Run 1h Study Now'}
          </button>

          <button
            type="button"
            data-testid="admin-copy-daily-brief-btn"
            onClick={() => void handleCopyBrief()}
            disabled={!digest}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:border-slate-400 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
          >
            {copied ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Admin Brief
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 font-medium"
        >
          {error}
        </div>
      )}

      {loading && !digest ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Analyzing live Binance 1-hour new-trade flow (Top Traders, OI, Funding)...
        </div>
      ) : digest ? (
        <>
          {/* TOP OF REPORT: REAL BOT & PAPER BOT — LAST 24 HOURS PROFIT REPORT */}
          {digest.last24hStats && scoped24hStats && (() => {
            const rf = digest.last24hStats.byBot.futures;
            const rs = digest.last24hStats.byBot.spot;
            const pf = digest.last24hStats.byBot.paper_futures;
            const ps = digest.last24hStats.byBot.paper_spot;
            const realNet = Number((rf.totalNetProfitUsdt + rs.totalNetProfitUsdt).toFixed(2));
            const realWins = rf.profitTrades + rs.profitTrades;
            const realLosses = rf.lossTrades + rs.lossTrades;
            const realOpen = rf.openTradesCount + rs.openTradesCount;
            const realOpenUpnl = Number((rf.openUnrealizedPnlUsdt + rs.openUnrealizedPnlUsdt).toFixed(2));
            const paperNet = Number((pf.totalNetProfitUsdt + ps.totalNetProfitUsdt).toFixed(2));
            const paperWins = pf.profitTrades + ps.profitTrades;
            const paperLosses = pf.lossTrades + ps.lossTrades;
            const paperOpen = pf.openTradesCount + ps.openTradesCount;
            const paperOpenUpnl = Number((pf.openUnrealizedPnlUsdt + ps.openUnrealizedPnlUsdt).toFixed(2));

            return (
              <div
                data-testid="admin-last-24h-stats-panel"
                className="rounded-xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/[0.06] via-white to-slate-50 dark:from-emerald-500/[0.08] dark:via-[#0B1426] dark:to-[#091020] p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      Real Bot &amp; Paper Bot — Last 24 Hours Profit Report
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Real vs Paper 24h net profit, profit trades, loss trades, fees &amp; win rate
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="Filter 24h stat report by bot"
                    className="flex flex-wrap items-center gap-1"
                  >
                    {(
                      [
                        { id: 'all', label: 'All Bots' },
                        { id: 'real', label: 'Real Only' },
                        { id: 'paper', label: 'Paper Only' },
                        { id: 'futures', label: 'R. Futures' },
                        { id: 'spot', label: 'R. Spot' },
                        { id: 'paper_futures', label: 'P. Futures' },
                        { id: 'paper_spot', label: 'P. Spot' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`admin-24h-scope-${opt.id}`}
                        onClick={() => setStatsScope(opt.id)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                          statsScope === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-[#091020] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Top Side-by-Side Hero Comparison: REAL BOT vs PAPER BOT (24h Profit) */}
                <div
                  data-testid="admin-real-vs-paper-24h-top"
                  className="grid grid-cols-1 md:grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    data-testid="admin-24h-real-summary-card"
                    onClick={() => setStatsScope(statsScope === 'real' ? 'all' : 'real')}
                    className={`text-left rounded-xl border p-3 transition-colors ${
                      statsScope === 'real'
                        ? 'border-amber-500 bg-amber-500/10 dark:bg-amber-500/15'
                        : 'border-amber-500/35 bg-white/95 dark:bg-[#091020] hover:border-amber-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                        Real Bot · 24h Profit
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                        <strong className="text-emerald-600 dark:text-emerald-400">{realWins}W</strong> /{' '}
                        <strong className="text-rose-600 dark:text-rose-400">{realLosses}L</strong> · {realOpen} open
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span
                        data-testid="admin-24h-real-net-profit"
                        className={`font-mono-num text-lg sm:text-xl font-extrabold ${
                          realNet >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmtSignedUsd(realNet)}
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                        Open uPnL: {fmtSignedUsd(realOpenUpnl)}
                      </span>
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] font-mono-num text-slate-600 dark:text-slate-300">
                      <span>
                        Real Futures: <strong>{fmtSignedUsd(rf.totalNetProfitUsdt)}</strong> ({rf.profitTrades}W/{rf.lossTrades}L)
                      </span>
                      <span>
                        Real Spot: <strong>{fmtSignedUsd(rs.totalNetProfitUsdt)}</strong> ({rs.profitTrades}W/{rs.lossTrades}L)
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="admin-24h-paper-summary-card"
                    onClick={() => setStatsScope(statsScope === 'paper' ? 'all' : 'paper')}
                    className={`text-left rounded-xl border p-3 transition-colors ${
                      statsScope === 'paper'
                        ? 'border-sky-500 bg-sky-500/10 dark:bg-sky-500/15'
                        : 'border-sky-500/35 bg-white/95 dark:bg-[#091020] hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                        Paper Bot · 24h Profit
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                        <strong className="text-emerald-600 dark:text-emerald-400">{paperWins}W</strong> /{' '}
                        <strong className="text-rose-600 dark:text-rose-400">{paperLosses}L</strong> · {paperOpen} open
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span
                        data-testid="admin-24h-paper-net-profit"
                        className={`font-mono-num text-lg sm:text-xl font-extrabold ${
                          paperNet >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {fmtSignedUsd(paperNet)}
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                        Open uPnL: {fmtSignedUsd(paperOpenUpnl)}
                      </span>
                    </div>
                    <div className="mt-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] font-mono-num text-slate-600 dark:text-slate-300">
                      <span>
                        Paper Futures: <strong>{fmtSignedUsd(pf.totalNetProfitUsdt)}</strong> ({pf.profitTrades}W/{pf.lossTrades}L)
                      </span>
                      <span>
                        Paper Spot: <strong>{fmtSignedUsd(ps.totalNetProfitUsdt)}</strong> ({ps.profitTrades}W/{ps.lossTrades}L)
                      </span>
                    </div>
                  </button>
                </div>

                {/* 6 Primary 24h Stat KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <div className="rounded-lg bg-white dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Total Net Profit (24h)</div>
                    <div
                      data-testid="admin-24h-net-profit"
                      className={`font-mono-num text-sm font-extrabold mt-0.5 ${
                        scoped24hStats.totalNetProfitUsdt >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {fmtSignedUsd(scoped24hStats.totalNetProfitUsdt)}
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                      Fees: ${scoped24hStats.totalFeesUsdt.toFixed(2)}
                    </div>
                  </div>

                  <div className="rounded-lg bg-white dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Profit Trades</div>
                    <div
                      data-testid="admin-24h-profit-trades"
                      className="font-mono-num text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5"
                    >
                      {scoped24hStats.profitTrades} Wins
                    </div>
                    <div className="text-[10px] font-mono-num text-emerald-700 dark:text-emerald-400">
                      +${scoped24hStats.grossProfitUsdt.toFixed(2)} gross
                    </div>
                  </div>

                  <div className="rounded-lg bg-white dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Loss Trades</div>
                    <div
                      data-testid="admin-24h-loss-trades"
                      className="font-mono-num text-sm font-extrabold text-rose-600 dark:text-rose-400 mt-0.5"
                    >
                      {scoped24hStats.lossTrades} Losses
                    </div>
                    <div className="text-[10px] font-mono-num text-rose-600 dark:text-rose-400">
                      -${scoped24hStats.grossLossUsdt.toFixed(2)} gross
                    </div>
                  </div>

                  <div className="rounded-lg bg-white dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Win Rate · PF</div>
                    <div className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {scoped24hStats.closedTrades > 0 ? `${scoped24hStats.winRatePct}%` : '—'}
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                      {scoped24hStats.closedTrades} closed ·{' '}
                      {scoped24hStats.profitFactor >= 99
                        ? '>99x'
                        : `${scoped24hStats.profitFactor}x`}{' '}
                      PF
                    </div>
                  </div>

                  <div className="rounded-lg bg-white dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Open Positions</div>
                    <div className="font-mono-num text-sm font-extrabold text-indigo-700 dark:text-indigo-300 mt-0.5">
                      {scoped24hStats.openTradesCount} Open
                    </div>
                    <div
                      className={`text-[10px] font-mono-num ${
                        scoped24hStats.openUnrealizedPnlUsdt >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      uPnL {fmtSignedUsd(scoped24hStats.openUnrealizedPnlUsdt)}
                    </div>
                  </div>

                  <div className="rounded-lg bg-white dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 p-2.5">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Best / Worst (24h)</div>
                    <div className="font-mono-num text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
                      {scoped24hStats.bestTrade
                        ? `Best: ${scoped24hStats.bestTrade.pair.replace(/\/?USDT$/i, '')} ${fmtSignedUsd(scoped24hStats.bestTrade.netPnlUsdt)}`
                        : 'Best: —'}
                    </div>
                    <div className="font-mono-num text-[10px] text-rose-600 dark:text-rose-400 truncate">
                      {scoped24hStats.worstTrade && scoped24hStats.worstTrade.netPnlUsdt < 0
                        ? `Worst: ${scoped24hStats.worstTrade.pair.replace(/\/?USDT$/i, '')} ${fmtSignedUsd(scoped24hStats.worstTrade.netPnlUsdt)}`
                        : 'Worst: $0.00'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Hourly Study Headline & 4 KPI Tiles (Details Below 24h Profit Summary) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#091020] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p
                data-testid="admin-learning-headline"
                className="font-semibold text-slate-900 dark:text-white leading-snug"
              >
                {digest.headlineForAdmin}
              </p>
              <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                {sourceLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200/80 dark:border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Today&apos;s Hourly Scans</div>
                <div className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {digest.totalScansToday} <span className="text-[10px] font-normal text-slate-500">({digest.latestHourLabel})</span>
                </div>
              </div>

              <div className="rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200/80 dark:border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Dominant Regime</div>
                <div className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 mt-1 truncate">
                  {digest.dominantRegimeToday.replace(/_/g, ' ')}
                </div>
              </div>

              <div className="rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200/80 dark:border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Auto-Tuned Bot Bias</div>
                <div className="font-mono-num text-sm font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {digest.recommendedStrategyBias} · ≤{digest.recommendedMaxLeverage}x
                </div>
              </div>

              <div className="rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200/80 dark:border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">1h Self-Audit Accuracy</div>
                <div className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {digest.verifiedCallsCount > 0
                    ? `${digest.verifiedWinRatePct}% (${digest.verifiedWinsCount}/${digest.verifiedCallsCount})`
                    : 'Armed (2nd hr)'}
                </div>
              </div>
            </div>
          </div>

          {/* 3-PILLAR ADMIN REPORT: (1) Aaj Kya Sikhe, (2) Us Se Kya Hoga, (3) Kya Savdhani Liya Jayega */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
            {/* Pillar 1: Aaj Kya Sikhe */}
            <div
              data-testid="admin-pillar-learned"
              className="rounded-xl border border-indigo-500/30 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.07] p-3.5 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    1. Aaj Kya Sikhe
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    What Was Learned From 1h Binance Scans
                  </p>
                </div>
              </div>
              {renderPillarList(
                digest.whatWasLearned,
                'bg-indigo-500',
                'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
              )}
            </div>

            {/* Pillar 2: Us Se Kya Hoga */}
            <div
              data-testid="admin-pillar-impact"
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.07] p-3.5 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    2. Us Se Kya Hoga
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Expected Impact &amp; Bot Strategy Upgrades
                  </p>
                </div>
              </div>
              {renderPillarList(
                digest.expectedImpact,
                'bg-emerald-500',
                'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              )}
            </div>

            {/* Pillar 3: Kya Savdhani Liya Jayega */}
            <div
              data-testid="admin-pillar-precautions"
              className="rounded-xl border border-amber-500/35 bg-amber-500/[0.05] dark:bg-amber-500/[0.08] p-3.5 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    3. Kya Savdhani Liya Jayega
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Active Precautions &amp; Risk Guardrails Enforced
                  </p>
                </div>
              </div>
              {renderPillarList(
                digest.precautionsTaken,
                'bg-amber-500',
                'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35'
              )}
            </div>
          </div>

          {/* Latest 1-Hour Live Coin Flow Breakdown */}
          {visibleCoins.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Latest 1h Scan: Binance Par Kaise New Trades Liye Jaa Rahe Hain ({digest.latestHourLabel})
                  </h3>
                </div>
                {(latestSnapshot?.coinsStudied.length ?? 0) > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllCoins((v) => !v)}
                    className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline"
                  >
                    {showAllCoins
                      ? 'Show Top 4 Coins'
                      : `Show All ${latestSnapshot?.coinsStudied.length} Coins`}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {visibleCoins.map((coin) => {
                  const chgPositive = coin.priceChange1hPct >= 0;
                  return (
                    <div
                      key={coin.pair}
                      data-testid={`hourly-coin-${coin.pair}`}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                              {coin.symbol}/USDT
                            </span>
                            <span className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                              {fmtPrice(coin.price)}
                            </span>
                            <span
                              className={`font-mono-num text-[10px] font-bold inline-flex items-center gap-0.5 ${
                                chgPositive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {chgPositive ? (
                                <TrendingUp className="w-3 h-3" />
                              ) : (
                                <TrendingDown className="w-3 h-3" />
                              )}
                              {chgPositive ? '+' : ''}
                              {coin.priceChange1hPct}% (1h)
                            </span>
                          </div>
                        </div>

                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${patternBadgeStyle(
                            coin.pattern
                          )}`}
                        >
                          {coin.patternLabel}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200/70 dark:border-slate-800 py-1 px-1.5">
                          <div className="text-[9px] text-slate-500 dark:text-slate-400">OI 1h Δ</div>
                          <div
                            className={`font-mono-num text-[11px] font-bold ${
                              coin.openInterestDelta1hPct >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {coin.openInterestDelta1hPct >= 0 ? '+' : ''}
                            {coin.openInterestDelta1hPct}%
                          </div>
                        </div>

                        <div className="rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200/70 dark:border-slate-800 py-1 px-1.5">
                          <div className="text-[9px] text-slate-500 dark:text-slate-400">Top Traders</div>
                          <div className="font-mono-num text-[11px] font-bold text-slate-900 dark:text-white">
                            {coin.topTraderLongPct}% L
                          </div>
                        </div>

                        <div className="rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200/70 dark:border-slate-800 py-1 px-1.5">
                          <div className="text-[9px] text-slate-500 dark:text-slate-400">Funding</div>
                          <div
                            className={`font-mono-num text-[11px] font-bold ${
                              coin.fundingRatePct <= -0.02
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : coin.fundingRatePct >= 0.03
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {coin.fundingRatePct >= 0 ? '+' : ''}
                            {coin.fundingRatePct.toFixed(3)}%
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                        {coin.howTradesAreBeingTaken}
                      </p>
                      <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 leading-snug">
                        Bot Rule: {coin.botAction}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible Today's Hourly Log & Past Days Firestore Archive */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowTimeline((v) => !v)}
              aria-expanded={showTimeline}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300"
            >
              <History className="w-3.5 h-3.5" />
              <span>
                Today&apos;s Hourly Study Timeline ({digest.hourlyTimeline.length})
                {archivedDays.length > 0 ? ` & Past ${archivedDays.length} Day Cloud Archive` : ''}
              </span>
              {showTimeline ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showTimeline && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  {digest.hourlyTimeline.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] px-3 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-[11px]"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                            {row.hourLabel}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                            {row.marketRegime.replace(/_/g, ' ')}
                          </span>
                          <span className="font-mono-num text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                            Bias: {row.recommendedBias}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 leading-snug">
                          {row.topPairSummary}
                        </p>
                      </div>

                      <div className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                        {row.verificationAccuracyPct !== null
                          ? `Prev 1h Audit: ${row.verificationAccuracyPct}% (${row.verifiedWins}/${row.verifiedTotal})`
                          : 'Baseline Recorded'}
                      </div>
                    </div>
                  ))}
                </div>

                {archivedDays.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Saved Daily Admin Briefs (Firestore Archive)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {archivedDays.slice(0, 6).map((day) => (
                        <div
                          key={day.dateKey}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] p-2.5 text-[11px] space-y-1"
                        >
                          <div className="flex items-center justify-between font-mono-num">
                            <strong className="text-slate-900 dark:text-white">{day.dateKey}</strong>
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                              {day.recommendedStrategyBias} · {day.totalScansToday}h
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                            {day.headlineForAdmin}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
};
