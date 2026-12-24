import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateStaleRestingLimitOrder,
  evaluateFuturesPairCooldown,
  resolveFuturesEntryExecutionStyle,
  resolveRealFeeClearedBeFrac,
  evaluateDefensiveAccuracyRecovery,
} from './realBotParityGuards';

test('cancels runaway resting LONG/BUY limit orders when price breaks out', () => {
  const res = evaluateStaleRestingLimitOrder({
    side: 'LONG',
    orderPrice: 100,
    currentPrice: 100.35,
    createdAtMs: 1_000,
    nowMs: 11_000,
    maxWaitSec: 45,
    runawayPct: 0.25,
  });
  assert.equal(res.action, 'CANCEL_RUNAWAY');
  assert.ok(res.favorableDriftPct >= 0.3);
});

test('cancels runaway resting SHORT limit orders when price drops past target', () => {
  const res = evaluateStaleRestingLimitOrder({
    side: 'SHORT',
    orderPrice: 100,
    currentPrice: 99.7,
    createdAtMs: 1_000,
    nowMs: 6_000,
    maxWaitSec: 45,
    runawayPct: 0.25,
  });
  assert.equal(res.action, 'CANCEL_RUNAWAY');
  assert.ok(res.favorableDriftPct >= 0.25);
});

test('cancels stale resting limit order once maxWaitSec elapses even if price stays flat', () => {
  const res = evaluateStaleRestingLimitOrder({
    side: 'BUY',
    orderPrice: 500,
    currentPrice: 499.9,
    createdAtMs: 0,
    nowMs: 95_000,
    maxWaitSec: 90,
    runawayPct: 0.45,
  });
  assert.equal(res.action, 'CANCEL_STALE');
  assert.equal(res.ageSec, 95);
});

test('keeps fresh resting limit order within wait window and drift threshold', () => {
  const res = evaluateStaleRestingLimitOrder({
    side: 'LONG',
    orderPrice: 100,
    currentPrice: 100.08,
    createdAtMs: 10_000,
    nowMs: 25_000,
    maxWaitSec: 45,
    runawayPct: 0.25,
  });
  assert.equal(res.action, 'KEEP');
});

test('per-pair cooldown allows different pair after short anti-burst delay', () => {
  const now = 100_000;
  // BTC entered 20s ago; SOL has never closed -> SOL allowed immediately!
  const solCheck = evaluateFuturesPairCooldown({
    pair: 'SOLUSDT',
    nowMs: now,
    lastGlobalEntryAtMs: now - 20_000,
    pairCooldownSec: 180,
    globalAntiBurstSec: 15,
  });
  assert.equal(solCheck.allowed, true);

  // BTC closed 30s ago -> blocked by per-pair cooldown
  const btcCheck = evaluateFuturesPairCooldown({
    pair: 'BTCUSDT',
    nowMs: now,
    lastGlobalEntryAtMs: now - 30_000,
    lastPairClosedAtMs: now - 30_000,
    pairCooldownSec: 180,
    globalAntiBurstSec: 15,
  });
  assert.equal(btcCheck.allowed, false);
  assert.equal(btcCheck.waitSec, 150);

  // Global burst 5s ago -> blocked briefly
  const burstCheck = evaluateFuturesPairCooldown({
    pair: 'ETHUSDT',
    nowMs: now,
    lastGlobalEntryAtMs: now - 5_000,
    pairCooldownSec: 180,
    globalAntiBurstSec: 15,
  });
  assert.equal(burstCheck.allowed, false);
  assert.equal(burstCheck.waitSec, 10);
});

test('uses MARKET execution for already-dipped Pullback Sniper & Paper-Dip Scout entries', () => {
  assert.equal(
    resolveFuturesEntryExecutionStyle({
      makerLimitEntryEnabled: true,
      fromPullbackSniper: true,
    }),
    'MARKET'
  );
  assert.equal(
    resolveFuturesEntryExecutionStyle({
      makerLimitEntryEnabled: true,
      fromPaperDipScout: true,
    }),
    'MARKET'
  );
  assert.equal(
    resolveFuturesEntryExecutionStyle({
      makerLimitEntryEnabled: true,
    }),
    'MAKER_LIMIT'
  );
});

test('break-even offsets clear real Binance non-VIP taker fees plus slippage buffer', () => {
  assert.ok(resolveRealFeeClearedBeFrac({ highAccuracy: false }) >= 0.002);
  assert.ok(resolveRealFeeClearedBeFrac({ highAccuracy: true }) >= 0.0024);
  assert.ok(resolveRealFeeClearedBeFrac({ strategyMode: 'top_trader_swing' }) >= 0.0028);
});

test('defensive recovery allows high-score 0.5x trades while strictly respecting hard halts', () => {
  // Blocked when daily loss halt active
  const blockedDaily = evaluateDefensiveAccuracyRecovery({
    accuracyHaltTriggered: true,
    consecutiveLosses: 1,
    maxConsecutiveSlHalt: 3,
    dailyLossHaltActive: true,
    setupScore: 88,
    baseRequiredScore: 78,
  });
  assert.equal(blockedDaily.allowDefensiveEntry, false);

  // Blocked when consecutive SL halt active
  const blockedConsec = evaluateDefensiveAccuracyRecovery({
    accuracyHaltTriggered: true,
    consecutiveLosses: 3,
    maxConsecutiveSlHalt: 3,
    dailyLossHaltActive: false,
    setupScore: 90,
    baseRequiredScore: 78,
  });
  assert.equal(blockedConsec.allowDefensiveEntry, false);

  // Blocked if score too weak
  const blockedLowScore = evaluateDefensiveAccuracyRecovery({
    accuracyHaltTriggered: true,
    consecutiveLosses: 1,
    maxConsecutiveSlHalt: 3,
    dailyLossHaltActive: false,
    setupScore: 74,
    baseRequiredScore: 78,
  });
  assert.equal(blockedLowScore.allowDefensiveEntry, false);

  // Allowed at 0.5x size when score is strong & hard breakers are safe
  const allowedRecovery = evaluateDefensiveAccuracyRecovery({
    accuracyHaltTriggered: true,
    consecutiveLosses: 1,
    maxConsecutiveSlHalt: 3,
    dailyLossHaltActive: false,
    setupScore: 84,
    baseRequiredScore: 78,
  });
  assert.equal(allowedRecovery.allowDefensiveEntry, true);
  assert.equal(allowedRecovery.sizeMultiplier, 0.5);
});
