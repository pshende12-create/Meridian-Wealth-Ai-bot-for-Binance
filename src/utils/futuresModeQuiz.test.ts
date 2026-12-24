import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FUTURES_MODE_QUIZ_ANSWERS,
  evaluateFuturesModeQuiz,
} from './futuresModeQuiz.ts';

test('Conservative beginner with small portfolio is recommended Ultra-Strict Sniper with 2x Isolated & $10 margin', () => {
  const res = evaluateFuturesModeQuiz({
    portfolioSize: 'under_100',
    duration: 'long_term_safety',
    riskAppetite: 'low',
    experience: 'beginner',
    lossPsychology: 'stressed_quickly',
    monitoringTime: 'busy_hands_off',
  });
  assert.equal(res.recommendedMode, 'strict_sniper');
  assert.equal(res.recommendedPsychologyProfile, 'calm_preserver');
  assert.equal(res.recommendedLeverage, 2);
  assert.equal(res.recommendedMarginUsdt, 10);
  assert.equal(res.recommendedDailyMaxLossPct, 1.0);
  assert.equal(res.paperFirstRequired, true);
});

test('Balanced intermediate trader with $100-$500 gets Balanced Active with 3x Isolated & $10 margin', () => {
  const res = evaluateFuturesModeQuiz(DEFAULT_FUTURES_MODE_QUIZ_ANSWERS);
  assert.equal(res.recommendedMode, 'balanced_active');
  assert.equal(res.recommendedPsychologyProfile, 'balanced_growth');
  assert.equal(res.recommendedLeverage, 3);
  assert.equal(res.recommendedMarginUsdt, 10);
  assert.equal(res.riskLevel, 'MEDIUM');
});

test('Experienced active trader with larger portfolio & high risk tolerance qualifies for Fast Active with explicit warning', () => {
  const res = evaluateFuturesModeQuiz({
    portfolioSize: 'over_2500',
    duration: 'intraday_scalp',
    riskAppetite: 'high',
    experience: 'experienced',
    lossPsychology: 'thrives_active',
    monitoringTime: 'active_screen',
  });
  assert.equal(res.recommendedMode, 'fast_active');
  assert.equal(res.recommendedPsychologyProfile, 'active_scalper');
  assert.equal(res.riskLevel, 'HIGH');
  assert.equal(res.paperFirstRequired, true);
  assert.match(res.riskWarningNote, /HIGH RISK WARNING/i);
});

test('Safety Cap prevents recommending High-Risk Fast Active to a beginner or small <$100 portfolio even if they pick high risk', () => {
  const beginnerHighRisk = evaluateFuturesModeQuiz({
    portfolioSize: '500_to_2500',
    duration: 'intraday_scalp',
    riskAppetite: 'high',
    experience: 'beginner',
    lossPsychology: 'thrives_active',
    monitoringTime: 'active_screen',
  });
  assert.notEqual(beginnerHighRisk.recommendedMode, 'fast_active');
  assert.equal(beginnerHighRisk.recommendedLeverage, 2);

  const tinyPortfolioHighRisk = evaluateFuturesModeQuiz({
    portfolioSize: 'under_100',
    duration: 'intraday_scalp',
    riskAppetite: 'high',
    experience: 'experienced',
    lossPsychology: 'thrives_active',
    monitoringTime: 'active_screen',
  });
  assert.notEqual(tinyPortfolioHighRisk.recommendedMode, 'fast_active');
  assert.equal(tinyPortfolioHighRisk.recommendedLeverage, 2);
});
