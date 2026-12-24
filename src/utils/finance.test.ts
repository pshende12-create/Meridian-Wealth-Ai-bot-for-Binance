import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyExpenseCategory,
  computeCagr,
  computeFinancialHealth,
  computePortfolioSummary,
  computeRebalancePlan,
  computeRiskAssessment,
  convertCurrency,
  evaluateMarketAlerts,
  formatMoney,
} from './finance';
import { SEED_ACCOUNTS, SEED_ALERTS, SEED_EXPENSES, SEED_HOLDINGS } from '../data/seedData';

test('convertCurrency converts accurately between USD, EUR, JPY, and INR', () => {
  assert.equal(convertCurrency(100, 'USD', 'USD'), 100);
  assert.equal(Number(convertCurrency(100, 'USD', 'EUR').toFixed(2)), 92);
  const roundTrip = convertCurrency(convertCurrency(500, 'GBP', 'JPY'), 'JPY', 'GBP');
  assert.ok(Math.abs(roundTrip - 500) < 0.01);
});

test('formatMoney formats currencies with proper symbols and compact suffixes', () => {
  assert.equal(formatMoney(1234.5, 'USD'), '$1,234.50');
  assert.equal(formatMoney(1500000, 'USD', true), '$1.50M');
  assert.equal(formatMoney(150000, 'JPY'), '¥150,000');
});

test('computePortfolioSummary aggregates multi-currency cash and holdings consistently', () => {
  const usdSummary = computePortfolioSummary(SEED_ACCOUNTS, SEED_HOLDINGS, 'USD');
  const eurSummary = computePortfolioSummary(SEED_ACCOUNTS, SEED_HOLDINGS, 'EUR');

  assert.ok(usdSummary.totalNetWorth > 200000);
  assert.ok(usdSummary.totalCash > 50000);
  assert.ok(usdSummary.unrealizedPnl > 0);
  assert.ok(Math.abs(usdSummary.totalNetWorth * 0.92 - eurSummary.totalNetWorth) < 1);

  const weightSum = usdSummary.byAssetClass.reduce((s, x) => s + x.weightPct, 0);
  assert.ok(Math.abs(weightSum - 100) < 0.1);
});

test('computeRiskAssessment produces valid diversification score, volatility, and stress tests', () => {
  const risk = computeRiskAssessment(SEED_ACCOUNTS, SEED_HOLDINGS, 'USD');
  assert.ok(risk.diversificationScore >= 1 && risk.diversificationScore <= 100);
  assert.ok(risk.weightedVolatilityPct > 10 && risk.weightedVolatilityPct < 100);
  assert.equal(risk.stressTests.length, 3);
  assert.ok(risk.stressTests[0].impactValue < 0);
});

test('computeRebalancePlan computes zero-sum percentage adjustments across asset classes', () => {
  const plan = computeRebalancePlan(SEED_HOLDINGS, 'balanced', 'USD');
  assert.equal(plan.length, 6);
  const targetSum = plan.reduce((s, item) => s + item.targetPct, 0);
  assert.equal(targetSum, 100);
  const netDelta = plan.reduce((s, item) => s + item.deltaAmount, 0);
  assert.ok(Math.abs(netDelta) < 250);
});

test('classifyExpenseCategory auto-classifies merchants accurately', () => {
  assert.equal(classifyExpenseCategory('Whole Foods Market'), 'Groceries');
  assert.equal(classifyExpenseCategory('Uber Airport Ride'), 'Transport');
  assert.equal(classifyExpenseCategory('Netflix Premium'), 'Subscriptions');
  assert.equal(classifyExpenseCategory('ConEd Electric'), 'Utilities');
  assert.equal(classifyExpenseCategory('Executive Payroll', 'income'), 'Income');
  assert.equal(classifyExpenseCategory('Local Artisan Shop'), 'Other');
});

test('computeFinancialHealth calculates savings rate, runway, and investable surplus', () => {
  const health = computeFinancialHealth(SEED_EXPENSES, SEED_ACCOUNTS, 'USD');
  assert.ok(health.monthlyIncome > health.monthlyExpenses);
  assert.ok(health.savingsRatePct > 40);
  assert.ok(health.emergencyRunwayMonths > 6);
  assert.equal(health.healthRating, 'Strong');
  assert.ok(health.investableSurplus > 0);
});

test('evaluateMarketAlerts triggers newly crossed price thresholds without duplicating already-triggered alerts', () => {
  const { updatedAlerts, newlyTriggered } = evaluateMarketAlerts(SEED_ALERTS, {
    BTC: { price: 112500, change24h: 3.1 },
    NVDA: { price: 162.4, change24h: 1.2 },
    SOL: { price: 248.5, change24h: 4.15 },
    ASML: { price: 892.5, change24h: 0.94 },
  });

  assert.equal(newlyTriggered.length, 1);
  assert.equal(newlyTriggered[0].symbol, 'BTC');
  assert.equal(updatedAlerts.find((a) => a.symbol === 'BTC')?.triggered, true);
});

test('computeCagr computes multi-year annualized growth accurately', () => {
  assert.equal(computeCagr(100, 200, 10), 7.18);
  assert.equal(computeCagr(44.06, 6540.25, 69), 7.52);
});
