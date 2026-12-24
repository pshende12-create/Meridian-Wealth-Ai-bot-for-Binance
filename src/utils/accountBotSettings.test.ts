import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBotSettingsFingerprint,
  createDefaultAccountBotSettings,
  fromFirestoreBotSettingsDoc,
  resolveAccountSettingsKey,
  sanitizeAccountBotSettings,
  toFirestoreBotSettingsPayload,
} from './accountBotSettings';

test('resolveAccountSettingsKey isolates user accounts safely', () => {
  assert.equal(resolveAccountSettingsKey('user_abc_123'), 'user_abc_123');
  assert.equal(resolveAccountSettingsKey(''), 'guest');
  assert.equal(resolveAccountSettingsKey(null), 'guest');
  assert.equal(resolveAccountSettingsKey('bad/path?id=1'), 'bad_path_id_1');
});

test('sanitizeAccountBotSettings clamps user preferences within strict institutional bounds', () => {
  const clean = sanitizeAccountBotSettings({
    realSpot: {
      ...createDefaultAccountBotSettings().realSpot,
      smartLimitPullbackPct: 1.5,
      orderUsdt: 25,
      maxConcurrentPositions: 5,
      entryCooldownMinutes: 15,
      disableStopLossHoldMode: true,
      blueChipOnlyNoSl: true,
      antiCrowdingEnabled: true,
    },
    realFutures: {
      ...createDefaultAccountBotSettings().realFutures,
      leverage: 99, // should clamp to 10
      marginPerTradeUsdt: 50,
      pullbackOffsetPct: 1.25,
    },
    paperSpotPullbackPct: 1.5,
    paperSpotOrderUsdt: 250,
    paperFuturesPullbackPct: 0.75,
    paperFuturesLeverage: 5,
    hasCustomSavedRealSpot: true,
  });

  assert.equal(clean.realSpot.smartLimitPullbackPct, 1.5);
  assert.equal(clean.realSpot.orderUsdt, 25);
  assert.equal(clean.realSpot.maxConcurrentPositions, 5);
  assert.equal(clean.realSpot.entryCooldownMinutes, 15);
  assert.equal(clean.realSpot.antiCrowdingEnabled, true);
  assert.equal(clean.realFutures.leverage, 10);
  assert.equal(clean.realFutures.pullbackOffsetPct, 1.25);
  assert.equal(clean.paperSpotPullbackPct, 1.5);
  assert.equal(clean.hasCustomSavedRealSpot, true);
});

test('toFirestoreBotSettingsPayload produces strict native maps and round-trips cleanly', () => {
  const base = createDefaultAccountBotSettings();
  const custom = sanitizeAccountBotSettings({
    ...base,
    realSpot: {
      ...base.realSpot,
      smartLimitPullbackPct: 1.5,
      orderUsdt: 50,
      maxConcurrentPositions: 5,
      entryCooldownMinutes: 10,
      antiCrowdingEnabled: true,
    },
    realFutures: {
      ...base.realFutures,
      leverage: 4,
      marginPerTradeUsdt: 25,
      pullbackOffsetPct: 1.0,
    },
    hasCustomSavedRealSpot: true,
    hasCustomSavedRealFutures: true,
  });

  const payload = toFirestoreBotSettingsPayload('uid_investor_1', custom);
  assert.equal(payload.userId, 'uid_investor_1');
  assert.equal(payload.realSpot.smartLimitPullbackPct, 1.5);
  assert.equal(payload.realSpot.orderUsdt, 50);
  assert.equal(payload.realSpot.maxConcurrentPositions, 5);
  assert.equal(payload.realSpot.entryCooldownMinutes, 10);
  assert.equal(payload.realFutures.leverage, 4);
  assert.equal(payload.realFutures.pullbackOffsetPct, 1.0);

  // Strict key counts match firestore.rules isValidRealSpotSettings & isValidRealFuturesSettings
  assert.equal(Object.keys(payload.realSpot).length, 26);
  assert.equal(Object.keys(payload.realFutures).length, 22);

  const restored = fromFirestoreBotSettingsDoc(payload as unknown as Record<string, unknown>);
  assert.ok(restored);
  assert.equal(restored!.realSpot.smartLimitPullbackPct, 1.5);
  assert.equal(restored!.realSpot.orderUsdt, 50);
  assert.equal(restored!.realSpot.maxConcurrentPositions, 5);
  assert.equal(restored!.realFutures.leverage, 4);
  assert.equal(restored!.hasCustomSavedRealSpot, true);
  assert.equal(restored!.hasCustomSavedRealFutures, true);

  // Fingerprint detects equality to skip no-op Firestore writes
  assert.equal(
    buildBotSettingsFingerprint('uid_investor_1', custom),
    buildBotSettingsFingerprint('uid_investor_1', restored!)
  );
});
