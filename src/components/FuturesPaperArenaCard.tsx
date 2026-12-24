import React from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  CheckCircle2,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FUTURES_ENTRY_FILTER_PRESETS,
  type FuturesEntryFilterMode,
  type FuturesScalpConfig,
  type FuturesScalpSetup,
  type PumpCrashAlert,
} from '../utils/binanceFuturesScalper';
import {
  computeArenaLaneComparison,
  createInitialFuturesPaperArenaState,
  FUTURES_PAPER_ARENA_STORAGE_KEY,
  pauseFuturesPaperArena,
  sanitizeLoadedArenaState,
  startFuturesPaperArena,
  stepFuturesPaperArena,
  TRADER_PSYCHOLOGY_PROFILES,
  type FuturesPaperArenaState,
  type TraderPsychologyProfile,
} from '../utils/futuresPaperArenaEngine';
import { normalizePaperFuturesToPnlRecords } from '../utils/botPnlAnalytics';
import {
  archiveClosedProfitRecordsLocally,
  pushProfitArchiveToServer,
} from '../utils/profitHistoryArchive';

interface Props {
  baseConfig: FuturesScalpConfig;
  arenaSetups: Record<FuturesEntryFilterMode, FuturesScalpSetup[]> | null;
  pumpAlerts: PumpCrashAlert[];
  syncedPsychologyProfile?: TraderPsychologyProfile;
  onTriggerLiveFetch: () => void;
  onApplyModeToPaperBot: (mode: FuturesEntryFilterMode) => void;
}

const PROFILE_ORDER: TraderPsychologyProfile[] = [
  'calm_preserver',
  'balanced_growth',
  'active_scalper',
];

function loadSavedArenaState(baseConfig: FuturesScalpConfig): FuturesPaperArenaState {
  if (typeof window === 'undefined') {
    return createInitialFuturesPaperArenaState(baseConfig);
  }
  try {
    const raw = window.localStorage.getItem(FUTURES_PAPER_ARENA_STORAGE_KEY);
    if (raw) {
      return sanitizeLoadedArenaState(
        JSON.parse(raw) as Partial<FuturesPaperArenaState>,
        baseConfig
      );
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return createInitialFuturesPaperArenaState(baseConfig);
}

export const FuturesPaperArenaCard: React.FC<Props> = ({
  baseConfig,
  arenaSetups,
  pumpAlerts,
  syncedPsychologyProfile,
  onTriggerLiveFetch,
  onApplyModeToPaperBot,
}) => {
  const [arena, setArena] = React.useState<FuturesPaperArenaState>(() =>
    loadSavedArenaState(baseConfig)
  );
  const [pendingApplyMode, setPendingApplyMode] = React.useState<FuturesEntryFilterMode | null>(
    null
  );
  const [ackChecked, setAckChecked] = React.useState(false);

  React.useEffect(() => {
    if (!syncedPsychologyProfile) return;
    setArena((prev) =>
      prev.psychologyProfile === syncedPsychologyProfile
        ? prev
        : { ...prev, psychologyProfile: syncedPsychologyProfile }
    );
  }, [syncedPsychologyProfile]);

  // Persist Arena state locally
  React.useEffect(() => {
    try {
      window.localStorage.setItem(FUTURES_PAPER_ARENA_STORAGE_KEY, JSON.stringify(arena));
    } catch {
      // Ignore quota
    }
  }, [arena]);

  // Step all 3 lanes in lockstep whenever a fresh live arenaSetups tick arrives while running
  const lastSetupsRef = React.useRef<Record<FuturesEntryFilterMode, FuturesScalpSetup[]> | null>(
    null
  );
  React.useEffect(() => {
    if (!arenaSetups || arenaSetups === lastSetupsRef.current) return;
    lastSetupsRef.current = arenaSetups;
    setArena((prev) =>
      stepFuturesPaperArena(prev, arenaSetups, new Date().toISOString(), { pumpAlerts })
    );
  }, [arenaSetups, pumpAlerts]);

  // While Arena is running, poll parent live fetch every 5s even if single Paper Bot is paused
  React.useEffect(() => {
    if (!arena.isRunning) return;
    onTriggerLiveFetch();
    const timer = window.setInterval(() => {
      onTriggerLiveFetch();
    }, Math.max(5000, (baseConfig.loopIntervalSec || 5) * 1000));
    return () => window.clearInterval(timer);
  }, [arena.isRunning, baseConfig.loopIntervalSec, onTriggerLiveFetch]);

  const comparison = React.useMemo(
    () => computeArenaLaneComparison(arena, arenaSetups ?? undefined),
    [arena, arenaSetups]
  );

  const handleToggleArena = () => {
    if (arena.isRunning) {
      setArena((prev) => pauseFuturesPaperArena(prev));
    } else {
      setArena((prev) => startFuturesPaperArena(prev, new Date().toISOString()));
      onTriggerLiveFetch();
    }
  };

  const handleResetArena = () => {
    const allClosed = Object.values(arena.lanes).flatMap((lane) => lane.closedTrades || []);
    if (allClosed.length > 0) {
      const resetAtIso = new Date().toISOString();
      const normalized = normalizePaperFuturesToPnlRecords(allClosed, []);
      archiveClosedProfitRecordsLocally('paper_futures', normalized, {
        markArchivedOnReset: true,
        resetAtIso,
      });
      void pushProfitArchiveToServer('paper_futures', normalized, resetAtIso);
    }
    setArena(createInitialFuturesPaperArenaState(baseConfig, arena.psychologyProfile));
  };

  const pendingPreset = pendingApplyMode ? FUTURES_ENTRY_FILTER_PRESETS[pendingApplyMode] : null;
  const needsAck = pendingPreset?.riskLevel === 'HIGH';

  return (
    <section
      data-testid="paper-futures-3mode-arena"
      aria-label="3-Mode Parallel Paper Futures Testing Arena"
      className="rounded-2xl border border-indigo-500/35 bg-white dark:bg-[#0B1222] p-4 space-y-3.5 shadow-sm"
    >
      {/* Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FlaskConical className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              3-Mode Parallel Paper Test Arena ($10,000 × 3 Live Comparison)
            </h3>
            <span
              data-testid="paper-arena-status-badge"
              className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded border ${
                arena.isRunning
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300'
              }`}
            >
              {arena.isRunning
                ? `LIVE RUNNING · ${arena.ticksProcessed} Ticks`
                : `PAUSED · ${arena.ticksProcessed} Ticks`}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
            Run <strong className="text-slate-900 dark:text-white">Ultra-Strict Sniper</strong>,{' '}
            <strong className="text-slate-900 dark:text-white">Balanced Active</strong>, and{' '}
            <strong className="text-slate-900 dark:text-white">Fast Active</strong> simultaneously
            on the exact same live Binance candles to discover which mode fits your portfolio &amp;
            trading psychology before risking real money.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="paper-arena-toggle-btn"
            onClick={handleToggleArena}
            className={`h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
              arena.isRunning
                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
            }`}
          >
            {arena.isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause All 3 Modes
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Start All 3 Modes Together
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="paper-arena-reset-btn"
            onClick={handleResetArena}
            className="h-9 px-3 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-700 dark:text-slate-300 hover:border-slate-400 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ($10k × 3)
          </button>
        </div>
      </div>

      {/* Psychology Profile Selector */}
      <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#091020] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
            Select Your Portfolio &amp; Trading Psychology:
          </span>
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            Auto-ranks all 3 live bots to match your comfort with drawdown &amp; trade frequency
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {PROFILE_ORDER.map((pid) => {
            const p = TRADER_PSYCHOLOGY_PROFILES[pid];
            const selected = arena.psychologyProfile === pid;
            return (
              <button
                key={pid}
                type="button"
                data-testid={`paper-arena-profile-${pid}`}
                aria-pressed={selected}
                onClick={() =>
                  setArena((prev) => ({
                    ...prev,
                    psychologyProfile: pid,
                  }))
                }
                className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                  selected
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-slate-800 dark:text-slate-200 hover:border-indigo-400'
                }`}
              >
                <div className="text-[11px] font-extrabold">{p.label}</div>
                <div
                  className={`text-[10px] leading-snug mt-0.5 ${
                    selected ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p.shortDesc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Lane Side-by-Side Live Comparison Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {comparison.lanes.map((lane) => {
          const isBestFit = comparison.recommendedMode === lane.mode;
          const riskColor =
            lane.riskLevel === 'LOW'
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              : lane.riskLevel === 'MEDIUM'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';

          return (
            <div
              key={lane.mode}
              data-testid={`paper-arena-lane-${lane.mode}`}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                isBestFit
                  ? 'border-emerald-500/60 bg-emerald-500/5 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {lane.label}
                      </span>
                      {isBestFit && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                          <Award className="w-2.5 h-2.5" />
                          Best Fit
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-block mt-1 font-mono-num text-[9px] font-bold px-1.5 py-0.5 rounded border ${riskColor}`}
                    >
                      {lane.riskBadge}
                    </span>
                  </div>

                  <div className="text-right">
                    <div
                      className={`font-mono-num text-sm font-extrabold ${
                        lane.totalPnlUsdt > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : lane.totalPnlUsdt < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {lane.totalPnlUsdt >= 0 ? '+' : ''}${lane.totalPnlUsdt.toFixed(2)}
                    </div>
                    <div className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                      ${lane.totalEquityUsdt.toFixed(2)} ({lane.totalPnlPct >= 0 ? '+' : ''}
                      {lane.totalPnlPct.toFixed(2)}%)
                    </div>
                  </div>
                </div>

                {/* Live KPI Grid */}
                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200/80 dark:border-slate-800 px-2 py-1.5">
                    <div className="text-slate-500 dark:text-slate-400">Trades / Open</div>
                    <div className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {lane.closedCount} Closed · {lane.openCount} Open
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200/80 dark:border-slate-800 px-2 py-1.5">
                    <div className="text-slate-500 dark:text-slate-400">Win Rate / PF</div>
                    <div className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {lane.winRatePct}% · PF {lane.profitFactor.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200/80 dark:border-slate-800 px-2 py-1.5">
                    <div className="text-slate-500 dark:text-slate-400">Max Drawdown</div>
                    <div
                      className={`font-mono-num font-bold ${
                        lane.maxDrawdownPct >= 1.5
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      -{lane.maxDrawdownPct.toFixed(2)}% · Fees ${lane.totalFeesUsdt.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200/80 dark:border-slate-800 px-2 py-1.5">
                    <div className="text-slate-500 dark:text-slate-400">Live Market Ready</div>
                    <div className="font-mono-num font-bold text-indigo-600 dark:text-indigo-300">
                      {lane.qualifiedPairsNow}/{lane.totalPairsScanned || 60} Ready ·{' '}
                      {lane.armedSnipersCount} Armed
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] pt-0.5">
                  <span className="text-slate-600 dark:text-slate-400">
                    Psychology Stress:{' '}
                    <strong className="text-slate-900 dark:text-white">{lane.stressRating}</strong>
                  </span>
                  <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-300">
                    Fit {lane.fitScore}/100
                  </span>
                </div>
              </div>

              <button
                type="button"
                data-testid={`paper-arena-apply-${lane.mode}`}
                onClick={() => {
                  setAckChecked(false);
                  setPendingApplyMode(lane.mode);
                }}
                className={`h-8 w-full rounded-lg text-[11px] font-bold border transition-colors ${
                  isBestFit
                    ? 'border-emerald-500 bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-slate-800 dark:text-slate-200 hover:border-indigo-500'
                }`}
              >
                Select {lane.label} for Paper Bot
              </button>
            </div>
          );
        })}
      </div>

      {/* Inline Risk Confirmation when applying a mode directly from Arena */}
      {pendingPreset && (
        <div
          role="alertdialog"
          data-testid="paper-arena-apply-warning"
          className="p-3 rounded-xl border-2 border-amber-500/70 bg-amber-500/10 dark:bg-amber-950/40 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="text-xs">
                <p className="font-extrabold text-slate-900 dark:text-white">
                  Confirm Mode Risk: {pendingPreset.label} ({pendingPreset.riskBadge})
                </p>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5">
                  {pendingPreset.warningHeadline} — {pendingPreset.recommendedCapitalRule}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingApplyMode(null)}
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {needsAck && (
            <label className="flex items-start gap-2 text-[11px] font-semibold text-slate-900 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={ackChecked}
                onChange={(e) => setAckChecked(e.target.checked)}
                className="mt-0.5 rounded border-slate-400"
              />
              <span>
                I understand Fast Active carries High Risk (9/10) with faster stop-losses &amp; higher
                fees.
              </span>
            </label>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={needsAck && !ackChecked}
              onClick={() => {
                onApplyModeToPaperBot(pendingPreset.mode);
                setPendingApplyMode(null);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 ${
                needsAck && !ackChecked
                  ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Confirm &amp; Apply {pendingPreset.shortLabel}
            </button>
            <button
              type="button"
              onClick={() => setPendingApplyMode(null)}
              className="h-8 px-3 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Verdict Footer */}
      <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
          <div className="space-y-0.5 text-[11px]">
            <p className="font-extrabold text-slate-900 dark:text-white">
              {comparison.headlineVerdict}
            </p>
            <p className="text-slate-600 dark:text-slate-300">{comparison.psychologyReason}</p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Zero Real Money Risk · Same Live Binance Feed</span>
        </div>
      </div>
    </section>
  );
};
