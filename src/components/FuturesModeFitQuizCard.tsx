import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_FUTURES_MODE_QUIZ_ANSWERS,
  evaluateFuturesModeQuiz,
  FUTURES_MODE_QUIZ_QUESTIONS,
  FUTURES_MODE_QUIZ_STORAGE_KEY,
  type FuturesModeQuizAnswers,
} from '../utils/futuresModeQuiz';
import {
  FUTURES_ENTRY_FILTER_PRESETS,
  type FuturesEntryFilterMode,
} from '../utils/binanceFuturesScalper';
import type { TraderPsychologyProfile } from '../utils/futuresPaperArenaEngine';

interface Props {
  context: 'paper' | 'real';
  testIdPrefix: string;
  defaultOpen?: boolean;
  forceOpenSignal?: number;
  sectionId?: string;
  onApplyRecommendation: (params: {
    mode: FuturesEntryFilterMode;
    leverage: number;
    marginPerTradeUsdt: number;
    dailyMaxLossPct: number;
    psychologyProfile: TraderPsychologyProfile;
  }) => void;
}

function loadSavedAnswers(): FuturesModeQuizAnswers {
  if (typeof window === 'undefined') return DEFAULT_FUTURES_MODE_QUIZ_ANSWERS;
  try {
    const raw = window.localStorage.getItem(FUTURES_MODE_QUIZ_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FuturesModeQuizAnswers>;
      return { ...DEFAULT_FUTURES_MODE_QUIZ_ANSWERS, ...parsed };
    }
  } catch {
    // Ignore invalid storage
  }
  return DEFAULT_FUTURES_MODE_QUIZ_ANSWERS;
}

export const FuturesModeFitQuizCard: React.FC<Props> = ({
  context,
  testIdPrefix,
  defaultOpen = true,
  forceOpenSignal,
  sectionId,
  onApplyRecommendation,
}) => {
  const [open, setOpen] = React.useState(defaultOpen);
  const [answers, setAnswers] = React.useState<FuturesModeQuizAnswers>(() => loadSavedAnswers());
  const [ackChecked, setAckChecked] = React.useState(false);
  const [appliedBanner, setAppliedBanner] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (forceOpenSignal && forceOpenSignal > 0) {
      setOpen(true);
    }
  }, [forceOpenSignal]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(FUTURES_MODE_QUIZ_STORAGE_KEY, JSON.stringify(answers));
    } catch {
      // Ignore storage quota
    }
  }, [answers]);

  const result = React.useMemo(() => evaluateFuturesModeQuiz(answers), [answers]);
  const preset = FUTURES_ENTRY_FILTER_PRESETS[result.recommendedMode];
  const needsAck =
    result.riskLevel === 'HIGH' || (context === 'real' && result.riskLevel === 'MEDIUM');

  React.useEffect(() => {
    setAckChecked(false);
    setAppliedBanner(null);
  }, [result.recommendedMode]);

  const handleSelectOption = <K extends keyof FuturesModeQuizAnswers>(
    field: K,
    value: FuturesModeQuizAnswers[K]
  ) => {
    setAnswers((prev) => ({ ...prev, [field]: value }));
  };

  const handleApply = () => {
    if (needsAck && !ackChecked) return;
    onApplyRecommendation({
      mode: result.recommendedMode,
      leverage: result.recommendedLeverage,
      marginPerTradeUsdt: result.recommendedMarginUsdt,
      dailyMaxLossPct: result.recommendedDailyMaxLossPct,
      psychologyProfile: result.recommendedPsychologyProfile,
    });
    setAppliedBanner(
      `Applied ${preset.label} (${result.recommendedLeverage}x Isolated · $${result.recommendedMarginUsdt} margin · -${result.recommendedDailyMaxLossPct}% Daily Halt).`
    );
  };

  const riskBadgeClass =
    result.riskLevel === 'LOW'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
      : result.riskLevel === 'MEDIUM'
        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40';

  return (
    <section
      id={sectionId}
      data-testid={`${testIdPrefix}-mode-quiz-card`}
      aria-label="Personal Futures Mode Fit Finder Quiz"
      className="rounded-2xl border border-teal-500/35 bg-white dark:bg-[#0B1222] overflow-hidden shadow-sm scroll-mt-20"
    >
      <button
        type="button"
        data-testid={`${testIdPrefix}-mode-quiz-toggle`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left bg-teal-500/5 hover:bg-teal-500/10 transition-colors"
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <ClipboardCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5 sm:mt-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                Find Your Best Mode (6-Question Risk &amp; Psychology Finder)
              </span>
              <span
                data-testid={`${testIdPrefix}-quiz-result-pill`}
                className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded border ${riskBadgeClass}`}
              >
                Match: {preset.shortLabel} · {preset.riskLevel} {preset.riskScoreOutOf10}/10
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Select your portfolio size, time horizon, risk tolerance, experience &amp; loss
              psychology to get a personalized mode + safe leverage &amp; margin plan.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-teal-300 shrink-0">
          {open ? 'Hide Questions' : 'Answer 6 Questions'}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="p-4 space-y-4 border-t border-slate-200 dark:border-slate-800">
          {/* 6 MCQ Questions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {FUTURES_MODE_QUIZ_QUESTIONS.map((q) => {
              const currentVal = answers[q.id];
              return (
                <div
                  key={q.id}
                  data-testid={`${testIdPrefix}-quiz-q-${q.id}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020] p-3 space-y-2"
                >
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {q.title}
                  </div>
                  <div className="space-y-1.5">
                    {q.options.map((opt) => {
                      const selected = currentVal === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          data-testid={`${testIdPrefix}-quiz-${q.id}-${opt.value}`}
                          aria-pressed={selected}
                          onClick={() =>
                            handleSelectOption(
                              q.id,
                              opt.value as FuturesModeQuizAnswers[typeof q.id]
                            )
                          }
                          className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                            selected
                              ? 'border-teal-500 bg-teal-600 text-white shadow-sm'
                              : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1629] text-slate-800 dark:text-slate-200 hover:border-teal-400'
                          }`}
                        >
                          <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                          <div
                            className={`text-[10px] leading-tight mt-0.5 ${
                              selected ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {opt.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Personalized Recommendation + Risk Warning Result Card */}
          <div
            data-testid={`${testIdPrefix}-quiz-recommendation`}
            className={`rounded-xl border-2 p-3.5 space-y-3 ${
              result.riskLevel === 'HIGH'
                ? 'border-rose-500/60 bg-rose-500/5 dark:bg-rose-950/30'
                : result.riskLevel === 'MEDIUM'
                  ? 'border-amber-500/60 bg-amber-500/5 dark:bg-amber-950/25'
                  : 'border-emerald-500/60 bg-emerald-500/5 dark:bg-emerald-950/25'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {result.headline}
                  </h4>
                  <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                    Suitability {result.suitabilityScore}%
                  </span>
                </div>
                {result.safetyCapAppliedReason && (
                  <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{result.safetyCapAppliedReason}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
                <span className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] font-bold text-slate-900 dark:text-white">
                  Safe Margin: ${result.recommendedMarginUsdt}
                </span>
                <span className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] font-bold text-slate-900 dark:text-white">
                  Max Leverage: {result.recommendedLeverage}x Isolated
                </span>
                <span className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] font-bold text-slate-900 dark:text-white">
                  Daily Halt: -{result.recommendedDailyMaxLossPct}%
                </span>
              </div>
            </div>

            <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300 list-disc pl-5">
              {result.reasons.map((r, i) => (
                <li key={i} className="leading-snug">
                  {r}
                </li>
              ))}
            </ul>

            <div className="flex items-start gap-2 rounded-lg p-2.5 border border-amber-500/40 bg-amber-500/10 text-[11px] text-slate-900 dark:text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <span>
                <strong>Risk Warning:</strong> {result.riskWarningNote}
              </span>
            </div>

            {needsAck && (
              <label className="flex items-start gap-2 text-[11px] font-semibold text-slate-900 dark:text-slate-100 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid={`${testIdPrefix}-quiz-ack-checkbox`}
                  checked={ackChecked}
                  onChange={(e) => setAckChecked(e.target.checked)}
                  className="mt-0.5 rounded border-slate-400"
                />
                <span>
                  I understand the {preset.riskBadge} risk of {preset.label} and want to apply these
                  recommended safe limits ({result.recommendedLeverage}x Isolated, $
                  {result.recommendedMarginUsdt} margin, -{result.recommendedDailyMaxLossPct}% daily
                  halt).
                </span>
              </label>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-quiz-apply-btn`}
                  disabled={needsAck && !ackChecked}
                  onClick={handleApply}
                  className={`h-9 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                    needsAck && !ackChecked
                      ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Apply {preset.shortLabel} + Safe Limits ({result.recommendedLeverage}x / $
                  {result.recommendedMarginUsdt})
                </button>
                {appliedBanner && (
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {appliedBanner}
                  </span>
                )}
              </div>

              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Isolated Margin &amp; Hard SL Always Locked ON</span>
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
