import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Brain,
  CheckCircle2,
  Clock,
  FlaskConical,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { FuturesKlineBar, FuturesScalpConfig } from '../utils/binanceFuturesScalper';
import {
  BINANCE_LEADERBOARD_PATTERNS,
  TOP_TRADER_SWING_PRESET_CONFIG,
  runTopTraderStrategyBenchmark,
  type StrategyBenchmarkReport,
} from '../utils/binanceTopTraderStrategy';
import type { AdminDailyLearningDigest } from '../utils/binanceHourlyStudyEngine';

interface Props {
  config: FuturesScalpConfig;
  onApplyTopTraderPreset: (patch: Partial<FuturesScalpConfig>) => void;
  isAppAdmin?: boolean;
  onOpenAdminReport?: () => void;
}

const LIVE_BENCHMARK_SYMBOLS: readonly string[] = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'];

export const TopTraderPatternLabCard: React.FC<Props> = ({
  config,
  onApplyTopTraderPreset,
  isAppAdmin = false,
  onOpenAdminReport,
}) => {
  const baselineReport = useMemo(() => runTopTraderStrategyBenchmark(), []);
  const [liveReport, setLiveReport] = useState<StrategyBenchmarkReport | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [showPatterns, setShowPatterns] = useState(false);
  const [hourlyDigest, setHourlyDigest] = useState<AdminDailyLearningDigest | null>(null);
  const [scanningHourly, setScanningHourly] = useState(false);

  const activeReport = liveReport ?? baselineReport;
  const isPresetActive = config.strategyMode === 'top_trader_swing' && config.leverage <= 5;

  useEffect(() => {
    let active = true;
    const loadHourly = async () => {
      try {
        const res = await fetch('/api/binance-bot/hourly-study/digest');
        if (!res.ok) return;
        const json = (await res.json()) as { ok?: boolean; digest?: AdminDailyLearningDigest };
        if (active && json.ok && json.digest) {
          setHourlyDigest(json.digest);
        }
      } catch {
        // Non-fatal
      }
    };
    void loadHourly();
    return () => {
      active = false;
    };
  }, []);

  const handleTriggerHourlyScan = async () => {
    setScanningHourly(true);
    try {
      const res = await fetch('/api/binance-bot/hourly-study/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { ok?: boolean; digest?: AdminDailyLearningDigest };
      if (json.ok && json.digest) {
        setHourlyDigest(json.digest);
      }
    } catch {
      // Non-fatal
    } finally {
      setScanningHourly(false);
    }
  };

  const handleRunLiveCandleBacktest = async () => {
    setLoadingLive(true);
    setLiveStatus(null);
    try {
      const results = await Promise.all(
        LIVE_BENCHMARK_SYMBOLS.map(async (pair) => {
          const res = await fetch(
            `/api/binance-bot/futures/klines?symbol=${encodeURIComponent(pair)}&interval=1h&limit=180`
          );
          if (!res.ok) return null;
          const json = (await res.json()) as { ok?: boolean; klines?: FuturesKlineBar[] };
          if (!json.ok || !Array.isArray(json.klines) || json.klines.length < 40) return null;
          return { symbol: pair, bars: json.klines };
        })
      );
      const valid = results.filter(
        (r): r is { symbol: string; bars: FuturesKlineBar[] } => r !== null
      );
      if (valid.length === 0) {
        setLiveStatus('Live Binance candles unavailable right now — showing 4-Regime Stress Benchmark.');
        return;
      }
      const report = runTopTraderStrategyBenchmark({
        datasets: valid,
        dataSourceLabel: `Live Binance 1h Futures Candles (${valid.map((v) => v.symbol.replace('USDT', '')).join(', ')})`,
      });
      setLiveReport(report);
      setLiveStatus(`Measured on ${report.candlesTested} live Binance 1h candles.`);
    } catch {
      setLiveStatus('Could not reach live Binance klines — showing 4-Regime Stress Benchmark.');
    } finally {
      setLoadingLive(false);
    }
  };

  return (
    <section
      data-testid="top-trader-pattern-lab"
      aria-label="Binance Top-Trader Pattern Study and Success-Rate Benchmark"
      className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.06] via-white to-slate-50 dark:from-emerald-500/[0.08] dark:via-[#0D1627] dark:to-[#0A1120] p-3.5 sm:p-4 space-y-3"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Award className="w-4 h-4 text-emerald-500 shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Top-Trader Leaderboard Strategy &amp; Success-Rate Lab
            </h3>
            {isPresetActive && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3 h-3" />
                Active ({config.leverage}x)
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Distilled from Binance top-PnL swings (3x–5x trend holding, funding-rate carry, staged partial exits) with 25x–50x liquidation traps removed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="apply-top-trader-swing-btn"
            onClick={() => onApplyTopTraderPreset(TOP_TRADER_SWING_PRESET_CONFIG)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
              isPresetActive
                ? 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isPresetActive ? 'Top-Trader 4x Swing ON' : 'Apply Top-Trader 4x Swing'}
          </button>

          <button
            type="button"
            data-testid="run-live-benchmark-btn"
            onClick={handleRunLiveCandleBacktest}
            disabled={loadingLive}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] text-slate-700 dark:text-slate-200 hover:border-indigo-400 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${loadingLive ? 'animate-spin' : ''}`} />
            {loadingLive ? 'Testing...' : 'Test Live 1h Candles'}
          </button>
        </div>
      </div>

      {/* Key Empirical Takeaway Banner */}
      <div className="rounded-lg bg-white/90 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800 px-3 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-[11px]">
        <div className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
          <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
          <span className="leading-snug">{activeReport.keyTakeaway}</span>
        </div>
        <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
          {activeReport.candlesTested} candles · {activeReport.regimesTested} markets
        </span>
      </div>

      {liveStatus && (
        <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-medium px-1">
          {liveStatus}
        </div>
      )}

      {/* Live Every-1-Hour Binance New-Trade Study & Today's Learning Strip */}
      {hourlyDigest && (
        <div
          data-testid="paper-hourly-study-strip"
          className="rounded-lg border border-indigo-500/30 bg-indigo-500/[0.06] dark:bg-indigo-500/[0.09] p-2.5 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <Brain className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="font-bold text-slate-900 dark:text-white">
                Hourly Binance Study ({hourlyDigest.totalScansToday}h today · {hourlyDigest.latestHourLabel})
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 font-mono-num text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                Bias: {hourlyDigest.recommendedStrategyBias} · ≤{hourlyDigest.recommendedMaxLeverage}x
              </span>
              {hourlyDigest.last24hStats && (
                <span className="px-1.5 py-0.5 rounded bg-white/90 dark:bg-[#091020] border border-slate-200 dark:border-slate-700 font-mono-num text-[10px] font-bold text-slate-800 dark:text-slate-200">
                  24h: {hourlyDigest.last24hStats.profitTrades}W / {hourlyDigest.last24hStats.lossTrades}L ·{' '}
                  <span
                    className={
                      hourlyDigest.last24hStats.totalNetProfitUsdt >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {hourlyDigest.last24hStats.totalNetProfitUsdt >= 0 ? '+' : '-'}$
                    {Math.abs(hourlyDigest.last24hStats.totalNetProfitUsdt).toFixed(2)}
                  </span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="paper-scan-hourly-btn"
                onClick={() => void handleTriggerHourlyScan()}
                disabled={scanningHourly}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-indigo-400/40 bg-white dark:bg-[#091020] text-[10px] font-bold text-indigo-700 dark:text-indigo-300 hover:border-indigo-400 disabled:opacity-60"
              >
                <Clock className={`w-3 h-3 ${scanningHourly ? 'animate-spin' : ''}`} />
                {scanningHourly ? 'Scanning...' : 'Scan 1h Now'}
              </button>
              {isAppAdmin && onOpenAdminReport && (
                <button
                  type="button"
                  data-testid="paper-open-admin-daily-report-btn"
                  onClick={onOpenAdminReport}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold transition-colors"
                >
                  Open Admin Daily Report
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5 text-[10px]">
            <div className="rounded bg-white/90 dark:bg-[#091020] border border-slate-200/70 dark:border-slate-800 px-2 py-1.5">
              <div className="font-bold text-indigo-700 dark:text-indigo-300">1. Aaj Kya Sikhe</div>
              <p className="text-slate-600 dark:text-slate-300 leading-snug mt-0.5 line-clamp-2">
                {hourlyDigest.whatWasLearned[0]?.title} — {hourlyDigest.whatWasLearned[0]?.detail}
              </p>
            </div>
            <div className="rounded bg-white/90 dark:bg-[#091020] border border-slate-200/70 dark:border-slate-800 px-2 py-1.5">
              <div className="font-bold text-emerald-700 dark:text-emerald-400">2. Us Se Kya Hoga</div>
              <p className="text-slate-600 dark:text-slate-300 leading-snug mt-0.5 line-clamp-2">
                {hourlyDigest.expectedImpact[0]?.title} — {hourlyDigest.expectedImpact[0]?.detail}
              </p>
            </div>
            <div className="rounded bg-white/90 dark:bg-[#091020] border border-slate-200/70 dark:border-slate-800 px-2 py-1.5">
              <div className="font-bold text-amber-700 dark:text-amber-300">3. Kya Savdhani</div>
              <p className="text-slate-600 dark:text-slate-300 leading-snug mt-0.5 line-clamp-2">
                {hourlyDigest.precautionsTaken[0]?.title} — {hourlyDigest.precautionsTaken[0]?.detail}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Measured Success-Rate Comparison Grid (Zero overflow on 390px mobile) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {activeReport.rows.map((row) => {
          const isDanger = row.key === 'raw_high_leverage_copy';
          const isUpgraded = row.recommended;
          return (
            <div
              key={row.key}
              data-testid={`benchmark-row-${row.key}`}
              className={`rounded-lg border p-2.5 space-y-2 ${
                isUpgraded
                  ? 'border-emerald-500/45 bg-emerald-500/[0.07] dark:bg-emerald-500/[0.09]'
                  : isDanger
                    ? 'border-rose-500/35 bg-rose-500/[0.05] dark:bg-rose-500/[0.07]'
                    : 'border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-[#0B1221]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                      {row.label}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {row.leverage}x
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {row.tpSummary}
                  </div>
                </div>
                {isUpgraded ? (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide bg-emerald-600 text-white shrink-0">
                    Best Safe
                  </span>
                ) : isDanger ? (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide bg-rose-600 text-white shrink-0">
                    High Risk
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-center">
                <div className="rounded bg-white/80 dark:bg-[#080E1C] border border-slate-200/60 dark:border-slate-800/80 py-1 px-1">
                  <div className="text-[9px] text-slate-500 dark:text-slate-400">Win Rate</div>
                  <div
                    className={`font-mono-num tabular-nums text-[11px] font-bold ${
                      row.winRatePct >= 60
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : row.winRatePct >= 45
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {row.winRatePct}%
                  </div>
                </div>

                <div className="rounded bg-white/80 dark:bg-[#080E1C] border border-slate-200/60 dark:border-slate-800/80 py-1 px-1">
                  <div className="text-[9px] text-slate-500 dark:text-slate-400">Prof. Factor</div>
                  <div className="font-mono-num tabular-nums text-[11px] font-bold text-slate-900 dark:text-white">
                    {row.profitFactor}x
                  </div>
                </div>

                <div className="rounded bg-white/80 dark:bg-[#080E1C] border border-slate-200/60 dark:border-slate-800/80 py-1 px-1">
                  <div className="text-[9px] text-slate-500 dark:text-slate-400">Net ($10k)</div>
                  <div
                    className={`font-mono-num tabular-nums text-[11px] font-bold ${
                      row.netReturnPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {row.netReturnPct >= 0 ? '+' : ''}
                    {row.netReturnPct}%
                  </div>
                </div>

                <div className="rounded bg-white/80 dark:bg-[#080E1C] border border-slate-200/60 dark:border-slate-800/80 py-1 px-1">
                  <div className="text-[9px] text-slate-500 dark:text-slate-400">
                    {row.liquidations > 0 ? 'Liqs' : 'Max DD'}
                  </div>
                  <div
                    className={`font-mono-num tabular-nums text-[11px] font-bold ${
                      row.liquidations > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {row.liquidations > 0 ? `${row.liquidations} LIQ` : `-${row.maxDrawdownPct}%`}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="leading-snug">{row.verdictNote}</span>
                <span className="font-mono-num shrink-0">{row.totalTrades}T</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Expandable 4-Pattern Forensic Breakdown */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={() => setShowPatterns((v) => !v)}
          aria-expanded={showPatterns}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          {showPatterns
            ? 'Hide 4 Analyzed Binance Top-Trader Patterns'
            : 'View 4 Analyzed Binance Top-Trader Patterns (Adopt vs Reject)'}
        </button>

        {showPatterns && (
          <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2">
            {BINANCE_LEADERBOARD_PATTERNS.map((item) => {
              const badgeCls =
                item.verdict === 'ADOPT'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : item.verdict === 'ADAPT_SAFELY'
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#091020] p-2.5 space-y-1 text-[11px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {item.verdict === 'REJECT_TRAP' ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      ) : (
                        <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                      {item.title}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${badgeCls}`}>
                      {item.verdict.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                    Observed: {item.observedExamples}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.coreMechanic}
                  </p>
                  <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Engine Upgrade: {item.botUpgradeApplied}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
