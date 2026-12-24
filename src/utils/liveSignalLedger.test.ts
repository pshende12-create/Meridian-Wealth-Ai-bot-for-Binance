import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  buildDailyLiveSignalBatch,
  buildLiveSignalLedgerCsv,
  createLiveSignalFromAsset,
  detectAutoLiveStatus,
  evaluateLiveSignalRecord,
  formatElapsedDuration,
  lockLiveSignalOutcome,
  summarizeLiveSignalLedger,
} from './liveSignalLedger';

test('createLiveSignalFromAsset stamps real current UTC timestamp and OPEN status', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const fixedNow = new Date('2026-12-02T20:15:00.000Z');
  const record = createLiveSignalFromAsset(btc, 'USD', {
    userId: 'user_abc',
    durationBucket: 'swing',
    now: fixedNow,
  });

  assert.equal(record.symbol, 'BTC');
  assert.equal(record.status, 'OPEN');
  assert.equal(record.exitPrice, 0);
  assert.equal(record.closedAtIso, '');
  assert.equal(record.loggedAtIso, '2026-12-02T20:15:00.000Z');
  assert.match(record.id, /^[a-zA-Z0-9_\-]+$/);
  assert.ok(record.entryPrice > 0);
  assert.ok(record.target1Price > 0);
  assert.ok(record.target2Price > 0);
});

test('buildDailyLiveSignalBatch deduplicates same-day symbols and respects limit', () => {
  const fixedNow = new Date('2026-12-02T20:20:00.000Z');
  const batch1 = buildDailyLiveSignalBatch(GLOBAL_MARKET_WATCHLIST, [], 'USD', {
    userId: 'local',
    durationBucket: 'swing',
    limit: 5,
    now: fixedNow,
  });

  assert.equal(batch1.length, 5);
  assert.ok(batch1.every((r) => r.loggedAtIso.startsWith('2026-12-02')));

  // Running again on the exact same UTC date skips already logged symbols
  const batch2 = buildDailyLiveSignalBatch(GLOBAL_MARKET_WATCHLIST, batch1, 'USD', {
    userId: 'local',
    durationBucket: 'swing',
    limit: 5,
    now: fixedNow,
  });

  const batch1Symbols = new Set(batch1.map((r) => r.symbol));
  assert.ok(batch2.every((r) => !batch1Symbols.has(r.symbol)));
});

test('detectAutoLiveStatus and lockLiveSignalOutcome verify Target 1, Target 2, Stop-Loss, and AVOID drops', () => {
  const eth = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'ETH')!;
  const loggedAt = new Date('2026-12-02T18:00:00.000Z');
  const openSignal = createLiveSignalFromAsset(eth, 'USD', {
    userId: 'user_1',
    durationBucket: 'intraday',
    now: loggedAt,
  });
  // Force LONG BUY for deterministic target test
  const longSignal = {
    ...openSignal,
    signalType: 'STRONG BUY' as const,
    entryPrice: 2000,
    target1Price: 2100,
    target2Price: 2200,
    stopLossPrice: 1920,
  };

  assert.equal(detectAutoLiveStatus(longSignal, 2050), 'OPEN');
  assert.equal(detectAutoLiveStatus(longSignal, 2110), 'TARGET_1_HIT');
  assert.equal(detectAutoLiveStatus(longSignal, 2250), 'TARGET_2_HIT');
  assert.equal(detectAutoLiveStatus(longSignal, 1900), 'STOP_LOSS_HIT');

  const closedAt = new Date('2026-12-02T20:30:00.000Z');
  const locked = lockLiveSignalOutcome(longSignal, 2220, closedAt);
  assert.equal(locked.status, 'TARGET_2_HIT');
  assert.equal(locked.exitPrice, 2220);
  assert.equal(locked.closedAtIso, '2026-12-02T20:30:00.000Z');

  // Calling lock again on already-closed signal is a no-op (immutable terminal outcome)
  const relocked = lockLiveSignalOutcome(locked, 1500, new Date('2026-12-03T00:00:00.000Z'));
  assert.equal(relocked.status, 'TARGET_2_HIT');
  assert.equal(relocked.exitPrice, 2220);

  // AVOID / SELL drop validation
  const avoidSignal = {
    ...longSignal,
    signalType: 'AVOID / SELL' as const,
    target1Price: 1900,
    target2Price: 1800,
    stopLossPrice: 2080,
  };
  assert.equal(detectAutoLiveStatus(avoidSignal, 1880), 'AVOID_VALIDATED');
  const evalAvoid = evaluateLiveSignalRecord(
    avoidSignal,
    1880,
    100,
    'USD',
    Date.parse('2026-12-02T20:00:00.000Z')
  );
  assert.equal(evalAvoid.strategyPnlPct, 6);
  assert.equal(evalAvoid.isWin, true);
  assert.equal(evalAvoid.elapsedLabel, '2h');
});

test('summarizeLiveSignalLedger and CSV export compute accurate win rates and P&L', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;
  const eth = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'ETH')!;
  const t0 = new Date('2026-12-02T10:00:00.000Z');
  const t1 = new Date('2026-12-02T14:15:00.000Z');

  const s1 = lockLiveSignalOutcome(
    {
      ...createLiveSignalFromAsset(btc, 'USD', { userId: 'u1', durationBucket: 'swing', now: t0 }),
      signalType: 'STRONG BUY',
      entryPrice: 60000,
      target1Price: 63000,
      target2Price: 66000,
      stopLossPrice: 57000,
    },
    66000,
    t1
  );

  const s2 = {
    ...createLiveSignalFromAsset(eth, 'USD', { userId: 'u1', durationBucket: 'swing', now: t0 }),
    signalType: 'BUY' as const,
    entryPrice: eth.price,
    target1Price: eth.price * 1.06,
    target2Price: eth.price * 1.12,
    stopLossPrice: eth.price * 0.95,
  };

  const summary = summarizeLiveSignalLedger(
    [s1, s2],
    GLOBAL_MARKET_WATCHLIST,
    100,
    'USD',
    t1.getTime()
  );

  assert.equal(summary.totalLogged, 2);
  assert.equal(summary.closedCount, 1);
  assert.equal(summary.openCount, 1);
  assert.equal(summary.closedWinRatePct, 100);
  assert.equal(summary.netPnlInBase, 10); // +10% on $100 stake = +$10, s2 is 0%

  const csv = buildLiveSignalLedgerCsv(summary, 'USD');
  assert.ok(csv.includes('Signal Timestamp (UTC)'));
  assert.ok(csv.includes('BTC'));
  assert.ok(csv.includes('TARGET_2_HIT'));
  assert.equal(formatElapsedDuration(t0.getTime(), t1.getTime()), '4h 15m');
});
