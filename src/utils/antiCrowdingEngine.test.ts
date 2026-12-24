import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEE_CLEARED_MIN_TP_PCT,
  GLOBAL_COHORT_SHARD_COUNT,
  classifyLiquidityTier,
  computeAntiCrowdingProfile,
  getAccountCohortId,
  selectCohortRotatedCandidate,
} from './antiCrowdingEngine';

test('deterministic cohort sharding distributes distinct global users evenly across shards', () => {
  const cohorts = new Set<number>();
  for (let i = 0; i < 600; i += 1) {
    const id = getAccountCohortId(`playstore-user-${i}`);
    assert.ok(id >= 1 && id <= GLOBAL_COHORT_SHARD_COUNT);
    cohorts.add(id);
  }
  // 600 users should hit well over 180 unique shards out of 256
  assert.ok(cohorts.size >= 180, `Expected broad shard coverage, got ${cohorts.size}`);
  // Deterministic for same user
  assert.equal(getAccountCohortId('user-alpha-42'), getAccountCohortId('user-alpha-42'));
});

test('multi-user execution dispersion prevents synchronized entry/exit crowding', () => {
  const nowMs = Date.UTC(2026, 11, 14, 12, 0, 0);
  const delays = new Set<number>();
  const offsets = new Set<number>();
  const tps = new Set<number>();
  const sls = new Set<number>();

  for (let i = 0; i < 120; i += 1) {
    const p = computeAntiCrowdingProfile({
      accountKey: `global-trader-${i}`,
      symbol: 'SOL',
      quoteVolume24hUsd: 120_000_000, // LIQUID tier
      baseSniperOffsetPct: 1.5,
      baseTpPct: 2.5,
      baseSlPct: 2.0,
      nowMs,
      enabled: true,
    });
    assert.equal(p.allowedForGlobalAutoEntry, true);
    assert.equal(p.liquidityTier, 'LIQUID');
    assert.ok(p.entryDelaySec >= 7 && p.entryDelaySec <= 24);
    assert.ok(p.effectiveSniperOffsetPct >= 1.4 && p.effectiveSniperOffsetPct <= 1.7);
    assert.ok(p.effectiveTpPct >= FEE_CLEARED_MIN_TP_PCT);
    assert.ok(p.effectiveSlPct >= 1.8 && p.effectiveSlPct <= 2.2);
    delays.add(p.entryDelaySec);
    offsets.add(p.effectiveSniperOffsetPct);
    tps.add(p.effectiveTpPct);
    sls.add(p.effectiveSlPct);
  }

  // Distinct users get genuinely dispersed entry timings, prices, TP, and SL
  assert.ok(delays.size >= 10, `Expected diverse delays, got ${delays.size}`);
  assert.ok(offsets.size >= 10, `Expected diverse maker offsets, got ${offsets.size}`);
  assert.ok(tps.size >= 10, `Expected diverse TP targets, got ${tps.size}`);
  assert.ok(sls.size >= 8, `Expected diverse SL targets, got ${sls.size}`);
});

test('never violates fee-cleared TP floor and blocks thin micro-caps under $15M 24h volume', () => {
  const thin = computeAntiCrowdingProfile({
    accountKey: 'user-99',
    symbol: 'MICROCOIN',
    quoteVolume24hUsd: 4_500_000,
    baseSniperOffsetPct: 1.0,
    baseTpPct: 2.5,
    baseSlPct: 0,
  });
  assert.equal(thin.liquidityTier, 'THIN');
  assert.equal(thin.allowedForGlobalAutoEntry, false);
  assert.ok(thin.blockReason && thin.blockReason.includes('$15M'));

  const lowTp = computeAntiCrowdingProfile({
    accountKey: 'user-low-tp',
    symbol: 'BTC',
    quoteVolume24hUsd: 1_800_000_000,
    baseSniperOffsetPct: 0.2,
    baseTpPct: 0.35,
    baseSlPct: 0,
  });
  assert.equal(lowTp.liquidityTier, 'DEEP');
  assert.ok(lowTp.effectiveTpPct >= FEE_CLEARED_MIN_TP_PCT);
  assert.equal(lowTp.effectiveSlPct, 0);
});

test('cohort pair rotation spreads global users across top near-equal liquid candidates', () => {
  const nowMs = Date.UTC(2026, 11, 14, 15, 0, 0);
  const candidates = [
    { symbol: 'BTC', score: 91, quoteVolume24hUsd: 2_500_000_000 },
    { symbol: 'ETH', score: 89, quoteVolume24hUsd: 1_500_000_000 },
    { symbol: 'SOL', score: 88, quoteVolume24hUsd: 600_000_000 },
    { symbol: 'BNB', score: 86, quoteVolume24hUsd: 450_000_000 },
    { symbol: 'WEAKALT', score: 72, quoteVolume24hUsd: 80_000_000 }, // >6pt gap, excluded
    { symbol: 'ILLIQUID', score: 95, quoteVolume24hUsd: 2_000_000 }, // THIN, blocked
  ];

  const counts: Record<string, number> = {};
  for (let i = 0; i < 200; i += 1) {
    const pick = selectCohortRotatedCandidate({
      candidates,
      accountKey: `global-user-${i}`,
      nowMs,
      enabled: true,
    });
    assert.ok(pick.selected);
    assert.notEqual(pick.selected!.symbol, 'ILLIQUID');
    assert.notEqual(pick.selected!.symbol, 'WEAKALT');
    counts[pick.selected!.symbol] = (counts[pick.selected!.symbol] ?? 0) + 1;
  }

  // All 4 top liquid gems should receive a healthy share of cohorts
  assert.equal(Object.keys(counts).length, 4);
  for (const sym of ['BTC', 'ETH', 'SOL', 'BNB']) {
    assert.ok((counts[sym] ?? 0) >= 20, `Expected ${sym} to receive >=20 users, got ${counts[sym]}`);
  }
});

test('classifyLiquidityTier maps volume tiers accurately', () => {
  assert.equal(classifyLiquidityTier('BTC', 500_000_000), 'DEEP');
  assert.equal(classifyLiquidityTier('LINK', 90_000_000), 'LIQUID');
  assert.equal(classifyLiquidityTier('ONDO', 25_000_000), 'MODERATE');
  assert.equal(classifyLiquidityTier('TINY', 5_000_000), 'THIN');
});
