import React from 'react';
import {
  Clock,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Server,
  Infinity as InfinityIcon,
  Target,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BOT_DURATION_PRESETS,
  type BotRunRuntimeState,
  type BotRunScheduleConfig,
  type ManagedBotId,
  formatDurationHoursLabel,
  formatRemainingDuration,
  summarizeActiveAutoStopRules,
} from '../utils/botRunSchedule';

interface BotRunScheduleControlProps {
  botId: ManagedBotId;
  runtime: BotRunRuntimeState;
  onUpdateSchedule: (patch: Partial<BotRunScheduleConfig>) => void;
  isRealBot?: boolean;
  serverLoopActive?: boolean;
  sessionPnlUsdt?: number;
  sessionTrades?: number;
  saving?: boolean;
}

export const BotRunScheduleControl: React.FC<BotRunScheduleControlProps> = ({
  botId,
  runtime,
  onUpdateSchedule,
  isRealBot = false,
  serverLoopActive = false,
  sessionPnlUsdt = 0,
  sessionTrades = 0,
  saving = false,
}) => {
  const [expanded, setExpanded] = React.useState(false);
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (!runtime.isRunning || runtime.schedule.runMode !== 'timed') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [runtime.isRunning, runtime.schedule.runMode]);

  const remainingMs = React.useMemo(() => {
    if (!runtime.isRunning || runtime.schedule.runMode !== 'timed' || !runtime.session?.expiresAtIso) {
      return null;
    }
    const exp = Date.parse(runtime.session.expiresAtIso);
    if (!Number.isFinite(exp)) return null;
    return Math.max(0, exp - nowMs);
  }, [runtime.isRunning, runtime.schedule.runMode, runtime.session?.expiresAtIso, nowMs]);

  const activeTags = React.useMemo(
    () => summarizeActiveAutoStopRules(runtime.schedule),
    [runtime.schedule]
  );

  const schedule = runtime.schedule;

  return (
    <div
      data-testid={`bot-run-schedule-${botId}`}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] overflow-hidden"
    >
      {/* Compact Always-Visible Summary Bar */}
      <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            {schedule.runMode === 'until_stopped' ? (
              <InfinityIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span>Run Mode:</span>
          </span>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
            {runtime.isRunning && schedule.runMode === 'timed' && remainingMs !== null ? (
              <span
                data-testid={`bot-run-countdown-${botId}`}
                className="px-2 py-0.5 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold"
              >
                {formatRemainingDuration(remainingMs)}
              </span>
            ) : null}

            {activeTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#091020] text-slate-700 dark:text-slate-300 font-semibold"
              >
                {tag}
              </span>
            ))}

            {isRealBot ? (
              <span
                data-testid={`bot-server-loop-badge-${botId}`}
                className={`px-2 py-0.5 rounded-md border font-semibold inline-flex items-center gap-1 ${
                  runtime.isRunning && serverLoopActive
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-500 dark:text-slate-400'
                }`}
              >
                <Server className="w-3 h-3 shrink-0" />
                <span>
                  {runtime.isRunning && serverLoopActive
                    ? 'Server 24/7 Background Active'
                    : 'Server 24/7 Ready'}
                </span>
              </span>
            ) : (
              <span
                data-testid={`bot-paper-bg-badge-${botId}`}
                className={`px-2 py-0.5 rounded-md border font-semibold inline-flex items-center gap-1 ${
                  runtime.isRunning
                    ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-500 dark:text-slate-400'
                }`}
              >
                <Server className="w-3 h-3 shrink-0" />
                <span>
                  {runtime.isRunning
                    ? 'Background Tab Runner Active'
                    : 'Background Tab Runner Ready'}
                </span>
              </span>
            )}

            {runtime.isRunning && (
              <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-600 dark:text-slate-300">
                Session:{' '}
                <strong
                  className={
                    sessionPnlUsdt >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {sessionPnlUsdt >= 0 ? '+' : '-'}${Math.abs(sessionPnlUsdt).toFixed(2)}
                </strong>{' '}
                · {sessionTrades}t
              </span>
            )}
          </div>
        </div>

        <div className="w-full sm:w-auto flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            data-testid={`bot-manual-stop-toggle-${botId}`}
            aria-pressed={schedule.manualStopOnly && schedule.runMode === 'until_stopped'}
            onClick={() =>
              onUpdateSchedule(
                schedule.manualStopOnly && schedule.runMode === 'until_stopped'
                  ? { manualStopOnly: false }
                  : { manualStopOnly: true }
              )
            }
            className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors max-w-full ${
              schedule.manualStopOnly && schedule.runMode === 'until_stopped'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
            }`}
          >
            <InfinityIcon className="w-3 h-3 shrink-0" />
            <span>
              {schedule.manualStopOnly && schedule.runMode === 'until_stopped'
                ? 'Manual Stop Only: ON'
                : 'Manual Stop Only: OFF'}
            </span>
          </button>

          <button
            type="button"
            data-testid={`bot-run-schedule-toggle-${botId}`}
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:border-emerald-500/50 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors max-w-full"
          >
            <SlidersHorizontal className="w-3 h-3 shrink-0" />
            <span>Duration &amp; Auto-Stop</span>
            {expanded ? <ChevronUp className="w-3 h-3 shrink-0" /> : <ChevronDown className="w-3 h-3 shrink-0" />}
          </button>
        </div>
      </div>

      {/* Auto-Stop Reason Banner (Shown when an automated condition stopped the bot) */}
      {!runtime.isRunning && runtime.lastStopReason && runtime.lastStopTriggerCode && (
        <div
          data-testid={`bot-autostop-reason-${botId}`}
          role="status"
          className="px-3.5 py-2 border-t border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2"
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="font-semibold">{runtime.lastStopReason}</span>
        </div>
      )}

      {/* Expandable Duration + Auto-Stop Conditions Configurator */}
      {expanded && (
        <div
          data-testid={`bot-run-schedule-panel-${botId}`}
          className="px-3.5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] space-y-4 text-xs"
        >
          {/* 1. Run Duration Section */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  1. Run Duration Mode
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Choose continuous execution until you stop it, or an automatic timed trading session.
                </p>
              </div>
              {saving && (
                <span className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold">
                  Saving...
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid={`bot-run-mode-continuous-${botId}`}
                aria-pressed={schedule.runMode === 'until_stopped' && schedule.manualStopOnly}
                onClick={() => onUpdateSchedule({ manualStopOnly: true })}
                className={`h-8 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  schedule.runMode === 'until_stopped' && schedule.manualStopOnly
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
                }`}
              >
                <InfinityIcon className="w-3.5 h-3.5" />
                <span>Until I Stop (Never Auto-Stop)</span>
              </button>

              <button
                type="button"
                data-testid={`bot-run-mode-timed-${botId}`}
                aria-pressed={schedule.runMode === 'timed'}
                onClick={() => onUpdateSchedule({ runMode: 'timed', manualStopOnly: false })}
                className={`h-8 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  schedule.runMode === 'timed'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-600 dark:text-slate-300 hover:border-amber-500/40'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Timed Session ({formatDurationHoursLabel(schedule.durationHours)})</span>
              </button>

              <label className="ml-auto inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid={`bot-persist-reload-${botId}`}
                  checked={schedule.persistAcrossReload}
                  onChange={(e) =>
                    onUpdateSchedule({
                      persistAcrossReload: e.target.checked,
                      ...(e.target.checked ? {} : { manualStopOnly: false }),
                    })
                  }
                  className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Stay Running after page reload</span>
              </label>
            </div>

            {schedule.runMode === 'timed' && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {BOT_DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.hours}
                    type="button"
                    data-testid={`bot-duration-preset-${botId}-${preset.hours}`}
                    aria-pressed={schedule.durationHours === preset.hours}
                    onClick={() => onUpdateSchedule({ durationHours: preset.hours })}
                    className={`h-7 px-2.5 rounded-md border text-[11px] font-mono-num font-bold transition-colors ${
                      schedule.durationHours === preset.hours
                        ? 'border-amber-500 bg-amber-500 text-slate-950'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-300 hover:border-amber-500/50'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1.5 ml-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Custom hrs:</span>
                  <input
                    type="number"
                    min={0.25}
                    max={720}
                    step={0.25}
                    aria-label="Custom duration in hours"
                    value={schedule.durationHours}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 0.25) {
                        onUpdateSchedule({ durationHours: val });
                      }
                    }}
                    className="w-16 h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] font-mono-num text-xs font-bold text-slate-900 dark:text-white"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 2. Smart Auto-Stop Conditions Grid */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <p className="font-bold text-slate-900 dark:text-white">
                2. Smart Auto-Stop Conditions (Safety &amp; Profit Locks)
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Profit Target */}
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 text-[11px]">
                    Profit Target Lock
                  </span>
                  <input
                    type="checkbox"
                    data-testid={`bot-cond-profit-toggle-${botId}`}
                    checked={schedule.stopOnProfitTargetEnabled}
                    onChange={(e) =>
                      onUpdateSchedule({ stopOnProfitTargetEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-emerald-600"
                  />
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono-num text-slate-500">+$</span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    step={1}
                    aria-label="Profit target USDT"
                    data-testid={`bot-cond-profit-input-${botId}`}
                    disabled={!schedule.stopOnProfitTargetEnabled}
                    value={schedule.profitTargetUsdt}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 1) {
                        onUpdateSchedule({ profitTargetUsdt: val });
                      }
                    }}
                    className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num text-xs font-bold text-slate-900 dark:text-white disabled:opacity-50"
                  />
                  <span className="text-[10px] text-slate-500">USDT</span>
                </div>
              </div>

              {/* Max Loss Kill-Switch */}
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                  <span className="font-bold text-rose-700 dark:text-rose-400 text-[11px]">
                    Max Loss Kill-Switch
                  </span>
                  <input
                    type="checkbox"
                    data-testid={`bot-cond-loss-toggle-${botId}`}
                    checked={schedule.stopOnMaxLossEnabled}
                    onChange={(e) =>
                      onUpdateSchedule({ stopOnMaxLossEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-rose-600"
                  />
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono-num text-slate-500">-$</span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    step={1}
                    aria-label="Max loss USDT"
                    data-testid={`bot-cond-loss-input-${botId}`}
                    disabled={!schedule.stopOnMaxLossEnabled}
                    value={schedule.maxLossUsdt}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 1) {
                        onUpdateSchedule({ maxLossUsdt: val });
                      }
                    }}
                    className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num text-xs font-bold text-slate-900 dark:text-white disabled:opacity-50"
                  />
                  <span className="text-[10px] text-slate-500">USDT</span>
                </div>
              </div>

              {/* Consecutive SL Guard */}
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                  <span className="font-bold text-amber-700 dark:text-amber-400 text-[11px]">
                    Consecutive SL Guard
                  </span>
                  <input
                    type="checkbox"
                    data-testid={`bot-cond-sl-toggle-${botId}`}
                    checked={schedule.stopOnConsecutiveSlEnabled}
                    onChange={(e) =>
                      onUpdateSchedule({ stopOnConsecutiveSlEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-amber-600"
                  />
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    step={1}
                    aria-label="Max consecutive stop losses"
                    data-testid={`bot-cond-sl-input-${botId}`}
                    disabled={!schedule.stopOnConsecutiveSlEnabled}
                    value={schedule.maxConsecutiveSl}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 1) {
                        onUpdateSchedule({ maxConsecutiveSl: Math.round(val) });
                      }
                    }}
                    className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num text-xs font-bold text-slate-900 dark:text-white disabled:opacity-50"
                  />
                  <span className="text-[10px] text-slate-500 whitespace-nowrap">SLs in row</span>
                </div>
              </div>

              {/* Max Session Trades */}
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                  <span className="font-bold text-sky-700 dark:text-sky-400 text-[11px]">
                    Max Session Trades
                  </span>
                  <input
                    type="checkbox"
                    data-testid={`bot-cond-trades-toggle-${botId}`}
                    checked={schedule.stopOnMaxTradesEnabled}
                    onChange={(e) =>
                      onUpdateSchedule({ stopOnMaxTradesEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-sky-600"
                  />
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step={1}
                    aria-label="Max trades per session"
                    data-testid={`bot-cond-trades-input-${botId}`}
                    disabled={!schedule.stopOnMaxTradesEnabled}
                    value={schedule.maxTradesPerSession}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 1) {
                        onUpdateSchedule({ maxTradesPerSession: Math.round(val) });
                      }
                    }}
                    className="w-full h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] font-mono-num text-xs font-bold text-slate-900 dark:text-white disabled:opacity-50"
                  />
                  <span className="text-[10px] text-slate-500">trades</span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
              <strong>Background &amp; Manual Stop Rule:</strong> With <em>Manual Stop Only: ON</em>, the bot never stops automatically — it keeps running in the background until you click Stop. Turn on any condition above only if you want an optional auto-stop guard (open trades always keep SL/TP/Break-Even protection).
              {isRealBot
                ? ' Real bots run 24/7 on the server even when you close the app or switch tabs.'
                : ' Paper bots stay running in the background across all app tabs and auto-sync when returning from device background.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
