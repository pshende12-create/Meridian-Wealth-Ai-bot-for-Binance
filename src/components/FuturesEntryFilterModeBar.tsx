import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  FUTURES_ENTRY_FILTER_PRESETS,
  sanitizeFuturesEntryFilterMode,
  type FuturesEntryFilterMode,
  type FuturesFilterRiskLevel,
} from '../utils/binanceFuturesScalper';

interface Props {
  mode?: FuturesEntryFilterMode;
  qualifiedCount: number;
  totalCount: number;
  context: 'paper' | 'real';
  testIdPrefix: string;
  onSelectMode: (mode: FuturesEntryFilterMode) => void;
}

const ORDERED_MODES: FuturesEntryFilterMode[] = [
  'strict_sniper',
  'balanced_active',
  'fast_active',
];

const MODE_SUBTITLE: Record<FuturesEntryFilterMode, string> = {
  strict_sniper: 'Score 82+ · 0.50% Dip Wait',
  balanced_active: 'Score 70+ · 0.18% Dip · Rec.',
  fast_active: 'Score 60+ · Instant Entry',
};

function riskPillClasses(level: FuturesFilterRiskLevel, isSelected: boolean): string {
  if (isSelected) return 'bg-white/20 text-white border-white/30';
  if (level === 'LOW') {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (level === 'MEDIUM') {
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
  }
  return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';
}

export const FuturesEntryFilterModeBar: React.FC<Props> = ({
  mode,
  qualifiedCount,
  totalCount,
  context,
  testIdPrefix,
  onSelectMode,
}) => {
  const activeMode = sanitizeFuturesEntryFilterMode(mode);
  const activePreset = FUTURES_ENTRY_FILTER_PRESETS[activeMode];
  const [pendingMode, setPendingMode] = React.useState<FuturesEntryFilterMode | null>(null);
  const [highRiskAcknowledged, setHighRiskAcknowledged] = React.useState(false);

  const pendingPreset = pendingMode ? FUTURES_ENTRY_FILTER_PRESETS[pendingMode] : null;
  const requiresCheckbox =
    pendingPreset !== null &&
    (pendingPreset.riskLevel === 'HIGH' ||
      (context === 'real' && pendingPreset.riskLevel === 'MEDIUM'));

  const handleModeClick = (targetMode: FuturesEntryFilterMode) => {
    if (targetMode === activeMode) {
      setPendingMode(null);
      return;
    }
    setHighRiskAcknowledged(false);
    setPendingMode(targetMode);
  };

  const handleConfirmMode = () => {
    if (!pendingMode) return;
    if (requiresCheckbox && !highRiskAcknowledged) return;
    onSelectMode(pendingMode);
    setPendingMode(null);
    setHighRiskAcknowledged(false);
  };

  const accentBorder =
    context === 'real' ? 'border-amber-500/30 bg-amber-500/5' : 'border-sky-500/30 bg-sky-500/5';

  return (
    <div
      data-testid={`${testIdPrefix}-filter-mode-bar`}
      className={`p-3 rounded-xl border ${accentBorder} space-y-2.5`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Entry Filter Strictness
          </span>
          <span
            data-testid={`${testIdPrefix}-qualified-count`}
            className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded border ${
              qualifiedCount > 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
            }`}
          >
            {qualifiedCount} / {totalCount} Pairs Qualified Now
          </span>
        </div>

        <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Isolated · Hard SL · Break-Even · Daily Halt ALWAYS ON</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {ORDERED_MODES.map((m) => {
          const preset = FUTURES_ENTRY_FILTER_PRESETS[m];
          const isSelected = activeMode === m;
          const isPending = pendingMode === m;
          const activeClass =
            m === 'strict_sniper'
              ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
              : m === 'balanced_active'
                ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                : 'border-rose-500 bg-rose-600 text-white shadow-sm';
          const idleClass = isPending
            ? 'border-amber-500 bg-amber-500/10 text-slate-900 dark:text-white ring-1 ring-amber-500/50'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#091020] text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500';

          return (
            <button
              key={m}
              type="button"
              data-testid={`${testIdPrefix}-filter-mode-${m}`}
              aria-pressed={isSelected}
              onClick={() => handleModeClick(m)}
              className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                isSelected ? activeClass : idleClass
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-extrabold">{preset.label}</span>
                <span
                  className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border ${riskPillClasses(
                    preset.riskLevel,
                    isSelected
                  )}`}
                >
                  {preset.riskLevel} {preset.riskScoreOutOf10}/10
                </span>
              </div>
              <div
                className={`text-[10px] font-mono-num mt-0.5 ${
                  isSelected ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {MODE_SUBTITLE[m]}
              </div>
            </button>
          );
        })}
      </div>

      {/* Explicit Risk Warning Confirmation Gate before switching modes */}
      {pendingPreset && (
        <div
          role="alertdialog"
          aria-labelledby={`${testIdPrefix}-risk-warning-title`}
          data-testid={`${testIdPrefix}-risk-warning-gate`}
          className={`p-3.5 rounded-xl border-2 space-y-2.5 ${
            pendingPreset.riskLevel === 'HIGH'
              ? 'border-rose-500/70 bg-rose-500/10 dark:bg-rose-950/50'
              : pendingPreset.riskLevel === 'MEDIUM'
                ? 'border-amber-500/70 bg-amber-500/10 dark:bg-amber-950/40'
                : 'border-emerald-500/60 bg-emerald-500/10 dark:bg-emerald-950/40'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  pendingPreset.riskLevel === 'HIGH'
                    ? 'text-rose-600 dark:text-rose-400'
                    : pendingPreset.riskLevel === 'MEDIUM'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4
                    id={`${testIdPrefix}-risk-warning-title`}
                    className="text-xs font-extrabold text-slate-900 dark:text-white"
                  >
                    Risk Warning: Switching to {pendingPreset.label}
                  </h4>
                  <span
                    className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded border ${riskPillClasses(
                      pendingPreset.riskLevel,
                      false
                    )}`}
                  >
                    {pendingPreset.riskBadge}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                  {pendingPreset.warningHeadline}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Cancel mode change"
              onClick={() => {
                setPendingMode(null);
                setHighRiskAcknowledged(false);
              }}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300 list-disc pl-5">
            {pendingPreset.warningBullets.map((b, idx) => (
              <li key={idx} className="leading-snug">
                {b}
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] bg-white/70 dark:bg-[#091020]/70 rounded-lg p-2.5 border border-slate-200/80 dark:border-slate-800">
            <div>
              <span className="font-bold text-slate-900 dark:text-white">Psychology Fit: </span>
              <span className="text-slate-700 dark:text-slate-300">
                {pendingPreset.psychologyFit}
              </span>
            </div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white">Capital Rule: </span>
              <span className="text-slate-700 dark:text-slate-300">
                {pendingPreset.recommendedCapitalRule}
              </span>
            </div>
          </div>

          {requiresCheckbox && (
            <label className="flex items-start gap-2 text-[11px] font-semibold text-slate-900 dark:text-slate-100 cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid={`${testIdPrefix}-risk-ack-checkbox`}
                checked={highRiskAcknowledged}
                onChange={(e) => setHighRiskAcknowledged(e.target.checked)}
                className="mt-0.5 rounded border-slate-400 text-rose-600 focus:ring-rose-500"
              />
              <span>
                {context === 'real'
                  ? `I understand ${pendingPreset.label} (${pendingPreset.riskBadge}) increases stop-loss & trading fee risk on Real Money Futures, and I will keep small margin & low 2x-3x Isolated leverage.`
                  : `I understand ${pendingPreset.label} (${pendingPreset.riskBadge}) has higher whipsaw stop-loss & fee churn and I am testing its risk/reward in Paper Futures.`}
              </span>
            </label>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              data-testid={`${testIdPrefix}-risk-confirm-btn`}
              disabled={requiresCheckbox && !highRiskAcknowledged}
              onClick={handleConfirmMode}
              className={`h-8 px-3.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                requiresCheckbox && !highRiskAcknowledged
                  ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                  : pendingPreset.riskLevel === 'HIGH'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : pendingPreset.riskLevel === 'MEDIUM'
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              I Understand Risk — Activate {pendingPreset.shortLabel}
            </button>
            <button
              type="button"
              data-testid={`${testIdPrefix}-risk-cancel-btn`}
              onClick={() => {
                setPendingMode(null);
                setHighRiskAcknowledged(false);
              }}
              className="h-8 px-3 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel (Keep {activePreset.shortLabel})
            </button>
          </div>
        </div>
      )}

      <div className="space-y-1">
        <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
          <strong className="text-slate-900 dark:text-white">
            Active: {activePreset.label} ({activePreset.riskBadge}) —
          </strong>{' '}
          {activePreset.summary}
        </p>

        {context === 'real' && (
          <div
            className={`flex items-start gap-1.5 text-[11px] leading-snug rounded-lg px-2.5 py-1.5 border ${
              activeMode === 'fast_active'
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200'
                : 'border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-[#091020]/70 text-slate-600 dark:text-slate-300'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Real Money Guard:</strong> {activePreset.realMoneyAdvice}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
