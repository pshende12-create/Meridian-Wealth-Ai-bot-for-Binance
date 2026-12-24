import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBinanceTrialLock } from './binanceTrialLock.ts';

test('first connection records trial lock for regular user', () => {
  const res = evaluateBinanceTrialLock({
    existingLock: null,
    callerEmail: 'alice@gmail.com',
    isExempt: false,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.shouldRecordLock, true);
});

test('same Google account can reconnect its own Binance account', () => {
  const res = evaluateBinanceTrialLock({
    existingLock: {
      keyHash: 'hash_abc',
      ownerEmail: 'alice@gmail.com',
      env: 'live_global',
      claimedAtIso: '2026-12-01T00:00:00.000Z',
    },
    callerEmail: 'Alice@gmail.com',
    isExempt: false,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.shouldRecordLock, false);
});

test('different Google account is blocked from reusing same Binance account free trial', () => {
  const res = evaluateBinanceTrialLock({
    existingLock: {
      keyHash: 'hash_abc',
      ownerEmail: 'alice@gmail.com',
      env: 'live_global',
      claimedAtIso: '2026-12-01T00:00:00.000Z',
    },
    callerEmail: 'alice.alt2@gmail.com',
    isExempt: false,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.shouldRecordLock, false);
  assert.match(res.reason || '', /different Google account/i);
});

test('admin and exempt free allowlisted accounts are never blocked by trial lock', () => {
  const res = evaluateBinanceTrialLock({
    existingLock: {
      keyHash: 'hash_abc',
      ownerEmail: 'someone@gmail.com',
      env: 'live_global',
      claimedAtIso: '2026-12-01T00:00:00.000Z',
    },
    callerEmail: 'pshende12@gmail.com',
    isExempt: true,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.shouldRecordLock, false);
});
