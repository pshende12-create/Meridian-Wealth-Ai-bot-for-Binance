import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeClaimForensics, rankBestOpportunities } from './forensic';
import { GLOBAL_MARKET_WATCHLIST, SEED_HOLDINGS } from '../data/seedData';

test('analyzeClaimForensics flags promoter pump-and-dump traps with Critical risk and explicit warning', () => {
  const result = analyzeClaimForensics({
    headline:
      'URGENT insider leak: Guaranteed 100x multibagger confirmed after non-binding AI MOU — buy before last chance',
    ticker: 'SCAMX',
    sourceType: 'social_forward',
    promoterSelling: true,
    unverifiedFiling: true,
    volumeSpikePct: 450,
  });

  assert.equal(result.verdict, 'Likely Promoter / Operator Trap');
  assert.equal(result.manipulationRisk, 'Critical');
  assert.ok(result.credibilityScore < 30);
  assert.ok(result.redFlags.length >= 5);
  assert.match(result.investorWarning, /WARNING:/i);
});

test('analyzeClaimForensics recognizes verified regulatory filings with high credibility score', () => {
  const result = analyzeClaimForensics({
    headline:
      'TSMC Q3 audited SEC filing reports 36% YoY revenue growth with 57.8% gross margin and strong operating cash flow.',
    ticker: 'TSM',
    sourceType: 'regulatory_filing',
    promoterSelling: false,
    unverifiedFiling: false,
    volumeSpikePct: 20,
  });

  assert.equal(result.verdict, 'Verified Signal');
  assert.equal(result.manipulationRisk, 'Low');
  assert.ok(result.credibilityScore >= 85);
  assert.equal(result.redFlags.length, 0);
});

test('analyzeClaimForensics detects promoter selling divergence even on moderate PR news', () => {
  const result = analyzeClaimForensics({
    headline: 'Company announces historic tie-up with unnamed global partner in talks with AI firm',
    sourceType: 'promoter_pr',
    promoterSelling: true,
    unverifiedFiling: true,
  });

  assert.ok(
    result.redFlags.some((f) => f.code === 'PROMOTER_EXIT_DIVERGENCE'),
    'Should flag promoter exit divergence'
  );
  assert.ok(
    result.redFlags.some((f) => f.code === 'NON_BINDING_PR_HYPE'),
    'Should flag non-binding PR hype'
  );
  assert.ok(result.credibilityScore < 40);
});

test('rankBestOpportunities returns top 6 high-moat opportunities with mandatory warnings and integrity checks', () => {
  const ops = rankBestOpportunities(
    GLOBAL_MARKET_WATCHLIST,
    SEED_HOLDINGS,
    'balanced',
    'USD'
  );

  assert.equal(ops.length, 6);
  for (const op of ops) {
    assert.ok(op.opportunityScore >= 55 && op.opportunityScore <= 98);
    assert.ok(op.mandatoryWarning.length > 20);
    assert.ok(op.promoterIntegrityCheck.length > 20);
    assert.ok(op.allocationCapPct > 0 && op.allocationCapPct <= 30);
  }
  assert.ok(ops[0].opportunityScore >= ops[ops.length - 1].opportunityScore);
});
