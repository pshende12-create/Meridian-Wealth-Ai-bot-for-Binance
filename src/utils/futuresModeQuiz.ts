import {
  FUTURES_ENTRY_FILTER_PRESETS,
  type FuturesEntryFilterMode,
  type FuturesFilterRiskLevel,
} from './binanceFuturesScalper.ts';
import type { TraderPsychologyProfile } from './futuresPaperArenaEngine.ts';

export type QuizPortfolioSize = 'under_100' | '100_to_500' | '500_to_2500' | 'over_2500';
export type QuizDuration = 'intraday_scalp' | 'swing_days' | 'long_term_safety';
export type QuizRiskAppetite = 'low' | 'medium' | 'high';
export type QuizExperience = 'beginner' | 'intermediate' | 'experienced';
export type QuizLossPsychology = 'stressed_quickly' | 'calm_with_rules' | 'thrives_active';
export type QuizMonitoringTime = 'busy_hands_off' | 'check_few_times' | 'active_screen';

export interface FuturesModeQuizAnswers {
  portfolioSize: QuizPortfolioSize;
  duration: QuizDuration;
  riskAppetite: QuizRiskAppetite;
  experience: QuizExperience;
  lossPsychology: QuizLossPsychology;
  monitoringTime: QuizMonitoringTime;
}

export interface QuizQuestionOption<T extends string = string> {
  value: T;
  label: string;
  hint: string;
}

export interface QuizQuestionDef<K extends keyof FuturesModeQuizAnswers = keyof FuturesModeQuizAnswers> {
  id: K;
  title: string;
  options: QuizQuestionOption<FuturesModeQuizAnswers[K]>[];
}

export const FUTURES_MODE_QUIZ_STORAGE_KEY = 'smart_ai_futures_mode_quiz_v1';

export const DEFAULT_FUTURES_MODE_QUIZ_ANSWERS: FuturesModeQuizAnswers = {
  portfolioSize: '100_to_500',
  duration: 'swing_days',
  riskAppetite: 'medium',
  experience: 'intermediate',
  lossPsychology: 'calm_with_rules',
  monitoringTime: 'check_few_times',
};

export const FUTURES_MODE_QUIZ_QUESTIONS: QuizQuestionDef[] = [
  {
    id: 'portfolioSize',
    title: '1. Futures Portfolio Size',
    options: [
      { value: 'under_100', label: 'Under $100', hint: 'Small capital · protect every $1' },
      { value: '100_to_500', label: '$100 – $500', hint: 'Starter desk · $10 margin trades' },
      { value: '500_to_2500', label: '$500 – $2,500', hint: 'Growing desk · steady scaling' },
      { value: 'over_2500', label: '$2,500+', hint: 'Larger desk · strict % risk cap' },
    ],
  },
  {
    id: 'duration',
    title: '2. Investment / Trade Horizon',
    options: [
      { value: 'long_term_safety', label: 'Slow & Safe (Weeks/Months)', hint: 'Rare high-conviction entries' },
      { value: 'swing_days', label: 'Steady Daily / Swing', hint: 'Regular 3-8 quality setups/day' },
      { value: 'intraday_scalp', label: 'Fast Intraday Scalping', hint: 'Frequent quick entries & exits' },
    ],
  },
  {
    id: 'riskAppetite',
    title: '3. Risk Tolerance & Drawdown Limit',
    options: [
      { value: 'low', label: 'Low Risk (Max 1-2% DD)', hint: 'Safety first, minimal stop-losses' },
      { value: 'medium', label: 'Balanced (3-5% Swings OK)', hint: 'Balanced risk vs trade count' },
      { value: 'high', label: 'High Risk (Active Swings)', hint: 'Accepts faster SLs & fee burn' },
    ],
  },
  {
    id: 'experience',
    title: '4. Futures Trading Experience',
    options: [
      { value: 'beginner', label: 'Beginner (New to Futures)', hint: 'Needs extra protection & Paper test' },
      { value: 'intermediate', label: 'Intermediate', hint: 'Understands SL, BE & Isolated margin' },
      { value: 'experienced', label: 'Experienced Trader', hint: 'Comfortable managing live drawdowns' },
    ],
  },
  {
    id: 'lossPsychology',
    title: '5. Reaction After 2 Stop-Losses in a Row',
    options: [
      { value: 'stressed_quickly', label: 'Stressed / Want to Stop', hint: 'Low-frequency mode protects peace' },
      { value: 'calm_with_rules', label: 'Calm (Trust SL & Daily Halt)', hint: 'Fits disciplined Balanced trading' },
      { value: 'thrives_active', label: 'Unbothered / Active Focus', hint: 'Can handle high-frequency variance' },
    ],
  },
  {
    id: 'monitoringTime',
    title: '6. Daily Time to Check Bot & Markets',
    options: [
      { value: 'busy_hands_off', label: 'Busy (< 15 min/day)', hint: 'Needs conservative hands-off guard' },
      { value: 'check_few_times', label: 'Check 2–3 Times/Day', hint: 'Great for Balanced Active swings' },
      { value: 'active_screen', label: 'Active (1–3+ hrs/day)', hint: 'Can monitor fast scalps closely' },
    ],
  },
];

export interface FuturesModeQuizResult {
  recommendedMode: FuturesEntryFilterMode;
  recommendedPsychologyProfile: TraderPsychologyProfile;
  riskLevel: FuturesFilterRiskLevel;
  riskScoreOutOf10: number;
  suitabilityScore: number; // 0..100
  recommendedLeverage: number; // 2 or 3 (Isolated ONLY)
  recommendedMarginUsdt: number; // Safe margin scaled to portfolio
  recommendedDailyMaxLossPct: number; // 1.0 - 2.0
  safetyCapAppliedReason: string | null;
  headline: string;
  reasons: string[];
  riskWarningNote: string;
  paperFirstRequired: boolean;
}

export function evaluateFuturesModeQuiz(
  answers: FuturesModeQuizAnswers
): FuturesModeQuizResult {
  // Accumulate raw aggressiveness score (0 = ultra conservative .. 100 = ultra aggressive)
  let aggr = 50;

  if (answers.portfolioSize === 'under_100') aggr -= 14;
  else if (answers.portfolioSize === '100_to_500') aggr -= 4;
  else if (answers.portfolioSize === '500_to_2500') aggr += 4;
  else aggr += 6;

  if (answers.duration === 'long_term_safety') aggr -= 18;
  else if (answers.duration === 'swing_days') aggr += 2;
  else aggr += 18;

  if (answers.riskAppetite === 'low') aggr -= 24;
  else if (answers.riskAppetite === 'medium') aggr += 3;
  else aggr += 24;

  if (answers.experience === 'beginner') aggr -= 18;
  else if (answers.experience === 'intermediate') aggr += 2;
  else aggr += 14;

  if (answers.lossPsychology === 'stressed_quickly') aggr -= 20;
  else if (answers.lossPsychology === 'calm_with_rules') aggr += 2;
  else aggr += 14;

  if (answers.monitoringTime === 'busy_hands_off') aggr -= 12;
  else if (answers.monitoringTime === 'check_few_times') aggr += 2;
  else aggr += 12;

  const clampedScore = Math.max(0, Math.min(100, Math.round(aggr)));

  let recommendedMode: FuturesEntryFilterMode =
    clampedScore < 38
      ? 'strict_sniper'
      : clampedScore < 72
        ? 'balanced_active'
        : 'fast_active';

  // Hard Safety Guardrail: Never recommend Fast Active (High Risk 9/10) for beginners, tiny accounts, or high-stress psychology!
  let safetyCapAppliedReason: string | null = null;
  if (recommendedMode === 'fast_active') {
    if (answers.experience === 'beginner') {
      recommendedMode = 'balanced_active';
      safetyCapAppliedReason =
        'Safety Cap Applied: Beginners are capped at Balanced Active (not Fast Active) to prevent rapid fee & stop-loss drain.';
    } else if (answers.portfolioSize === 'under_100') {
      recommendedMode = 'balanced_active';
      safetyCapAppliedReason =
        'Safety Cap Applied: Portfolios under $100 are capped at Balanced Active so high-frequency fees do not eat your margin.';
    } else if (answers.lossPsychology === 'stressed_quickly') {
      recommendedMode = 'strict_sniper';
      safetyCapAppliedReason =
        'Safety Cap Applied: Because consecutive stop-losses cause stress, we capped your recommendation to Ultra-Strict Sniper.';
    } else if (answers.monitoringTime === 'busy_hands_off') {
      recommendedMode = 'balanced_active';
      safetyCapAppliedReason =
        'Safety Cap Applied: Fast Active needs active monitoring; capped at Balanced Active for hands-off safety.';
    }
  }

  // If beginner + low risk + stressed quickly, always ensure strict_sniper
  if (
    answers.experience === 'beginner' &&
    answers.riskAppetite === 'low' &&
    recommendedMode !== 'strict_sniper'
  ) {
    recommendedMode = 'strict_sniper';
  }

  const preset = FUTURES_ENTRY_FILTER_PRESETS[recommendedMode];

  const recommendedPsychologyProfile: TraderPsychologyProfile =
    recommendedMode === 'strict_sniper'
      ? 'calm_preserver'
      : recommendedMode === 'balanced_active'
        ? 'balanced_growth'
        : 'active_scalper';

  const recommendedLeverage =
    answers.experience === 'beginner' ||
    answers.riskAppetite === 'low' ||
    answers.portfolioSize === 'under_100'
      ? 2
      : 3;

  const recommendedMarginUsdt =
    answers.portfolioSize === 'under_100'
      ? 10
      : answers.portfolioSize === '100_to_500'
        ? 10
        : answers.portfolioSize === '500_to_2500'
          ? 20
          : 40;

  const recommendedDailyMaxLossPct =
    answers.riskAppetite === 'low' || answers.experience === 'beginner'
      ? 1.0
      : answers.riskAppetite === 'medium'
        ? 1.5
        : 2.0;

  const paperFirstRequired =
    answers.experience === 'beginner' ||
    answers.portfolioSize === 'under_100' ||
    recommendedMode === 'fast_active';

  const reasons: string[] = [];
  if (recommendedMode === 'strict_sniper') {
    reasons.push(
      'Maximizes trade selectivity (Score 82+, strict 5m/15m/1h alignment, 0.50% pullback dip) so you avoid choppy whipsaws.'
    );
    reasons.push(
      `Matches your ${answers.riskAppetite === 'low' ? 'Low Risk' : 'Safety-First'} preference with the lowest fee burn and lowest drawdown.`
    );
  } else if (recommendedMode === 'balanced_active') {
    reasons.push(
      'Unlocks 3x-5x more trades than Strict Sniper (Score 70+, 0.18% Pullback Sniper) without removing Order Book Walls or Squeeze Shields.'
    );
    reasons.push(
      `Fits your portfolio ($${recommendedMarginUsdt} margin × ${recommendedLeverage}x Isolated) and steady monitoring schedule cleanly.`
    );
  } else {
    reasons.push(
      'Provides highest trade velocity (Score 60+, instant entry, 45s cooldown) for experienced, active traders comfortable with quick variance.'
    );
    reasons.push(
      `Keeps Hard Stop-Loss, Isolated Margin (${recommendedLeverage}x), Break-Even Lock, and -${recommendedDailyMaxLossPct}% Daily Loss Halt active.`
    );
  }

  if (paperFirstRequired) {
    reasons.push(
      'Complete at least 15-20 closed trades in the 3-Mode Paper Arena first before switching to Real Money Futures.'
    );
  }

  return {
    recommendedMode,
    recommendedPsychologyProfile,
    riskLevel: preset.riskLevel,
    riskScoreOutOf10: preset.riskScoreOutOf10,
    suitabilityScore: Math.max(68, Math.min(98, 74 + Math.round(Math.abs(clampedScore - 50) * 0.45))),
    recommendedLeverage,
    recommendedMarginUsdt,
    recommendedDailyMaxLossPct,
    safetyCapAppliedReason,
    headline: `Recommended for You: ${preset.label} (${preset.riskBadge})`,
    reasons,
    riskWarningNote: `${preset.warningHeadline} — Never exceed ${recommendedLeverage}x Isolated margin or $${recommendedMarginUsdt}/trade on Real Futures.`,
    paperFirstRequired,
  };
}
