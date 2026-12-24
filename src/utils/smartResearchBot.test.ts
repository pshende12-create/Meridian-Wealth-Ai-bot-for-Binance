import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import { runSmartAiResearchBot } from './smartResearchBot';

test('runSmartAiResearchBot autonomously ranks verified profitable setups with valid Entry/Target/Stop geometry', () => {
  const report = runSmartAiResearchBot(GLOBAL_MARKET_WATCHLIST, 'IN', 'INR', 'all', 6);
  assert.equal(report.countryName, 'India');
  assert.equal(report.baseCurrency, 'INR');
  assert.ok(report.picks.length === 6);
  assert.ok(report.avgExpectedProfitPct > 10);
  assert.ok(report.avgRiskReward >= 1.5);
  assert.ok(report.avgWinProbabilityPct >= 55 && report.avgWinProbabilityPct <= 90);

  for (let i = 0; i < report.picks.length; i += 1) {
    const p = report.picks[i];
    assert.equal(p.rank, i + 1);
    assert.ok(p.stopLoss < p.entryLow, `${p.symbol} stopLoss must be below entryLow`);
    assert.ok(p.entryLow <= p.entryHigh, `${p.symbol} entryLow <= entryHigh`);
    assert.ok(p.target1 > p.entryHigh, `${p.symbol} target1 must exceed entryHigh`);
    assert.ok(p.target2 > p.target1, `${p.symbol} target2 must exceed target1`);
    assert.ok(p.expectedProfitPct > p.target1ProfitPct);
    assert.equal(p.bullishPct + p.bearishPct, 100);
    assert.ok(p.catalysts.length >= 3);
  }
});

test('runSmartAiResearchBot filters cleanly by local country and trade horizon modes', () => {
  const indiaLocal = runSmartAiResearchBot(GLOBAL_MARKET_WATCHLIST, 'IN', 'INR', 'local', 4);
  assert.ok(indiaLocal.picks.length > 0);
  assert.ok(indiaLocal.picks.every((p) => p.region === 'India'));

  const swingReport = runSmartAiResearchBot(GLOBAL_MARKET_WATCHLIST, 'US', 'USD', 'swing', 4);
  assert.ok(swingReport.picks.length > 0);
  assert.ok(swingReport.picks.every((p) => p.tradeCategory === 'Swing Trade (1–4W)'));

  const longTerm = runSmartAiResearchBot(GLOBAL_MARKET_WATCHLIST, 'US', 'USD', 'long_term', 4);
  assert.ok(longTerm.picks.length > 0);
  assert.ok(longTerm.picks.every((p) => p.tradeCategory === 'Long-Term Wealth (6–12M)'));
});
