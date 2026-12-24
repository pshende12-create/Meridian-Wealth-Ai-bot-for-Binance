import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnifiedBotAutoReport,
  computePaperSnapshotFingerprint,
  hasSecretFieldsInTelemetryPayload,
  sanitizePaperSnapshotPayload,
} from './botTelemetrySync';
import type { BotPnlTradeRecord } from './botPnlAnalytics';

function makeRecord(overrides: Partial<BotPnlTradeRecord> = {}): BotPnlTradeRecord {
  return {
    id: 'pf-1',
    botType: 'paper_futures',
    source: 'paper_sim',
    symbol: 'ETH',
    pair: 'ETHUSDT',
    side: 'LONG',
    status: 'CLOSED',
    orderId: null,
    leverage: 3,
    qty: 0.1,
    entryPrice: 1450,
    exitPrice: 1480,
    orderUsdt: 145,
    grossPnlUsdt: 3.0,
    feeUsdt: 0.06,
    fundingUsdt: 0,
    netPnlUsdt: 2.94,
    roiPct: 2.03,
    openedAtIso: '2026-12-11T09:00:00.000Z',
    closedAtIso: '2026-12-11T09:15:00.000Z',
    timestampMs: Date.parse('2026-12-11T09:15:00.000Z'),
    note: '50% TP1 Booked (+1.45%)',
    ...overrides,
  };
}

test('sanitizePaperSnapshotPayload rejects payloads with API secrets and bounds arrays safely', () => {
  assert.equal(
    hasSecretFieldsInTelemetryPayload({ botType: 'paper_futures', apiKey: 'leak' }),
    true
  );
  assert.equal(
    sanitizePaperSnapshotPayload({ botType: 'paper_futures', apiSecret: 'bad' }),
    null
  );
  assert.equal(
    sanitizePaperSnapshotPayload({ botType: 'unknown_bot', records: [] }),
    null
  );

  const manyRecords = Array.from({ length: 240 }, (_, i) =>
    makeRecord({ id: `rec-${i}`, timestampMs: 1797000000000 + i * 1000 })
  );
  const clean = sanitizePaperSnapshotPayload({
    botType: 'paper_futures',
    updatedAtIso: '2026-12-11T16:00:00.000Z',
    isRunning: true,
    startingEquityUsdt: 10000,
    walletBalanceUsdt: 10012.5,
    totalEquityUsdt: 10015.2,
    unrealizedPnlUsdt: 2.7,
    realizedPnlUsdt: 12.5,
    openPositionsCount: 1,
    openPositions: [
      {
        pair: 'btcusdt',
        symbol: 'btc',
        direction: 'LONG',
        entryPrice: 47000,
        markPrice: 47300,
        unrealizedPnlUsdt: 2.7,
        roePct: 1.9,
        leverage: 3,
      },
    ],
    closedTradesCount: 240,
    pendingSnipersCount: 2,
    highAccuracySwingMode: true,
    makerLimitEntryEnabled: true,
    pullbackOffsetPct: 0.5,
    records: manyRecords,
  });

  assert.ok(clean);
  assert.equal(clean!.records.length, 200);
  assert.equal(clean!.openPositions[0].pair, 'BTCUSDT');
  assert.equal(clean!.highAccuracySwingMode, true);
  assert.equal(clean!.makerLimitEntryEnabled, true);
});

test('computePaperSnapshotFingerprint deduplicates identical states and changes when trades update', () => {
  const base = sanitizePaperSnapshotPayload({
    botType: 'paper_futures',
    updatedAtIso: '2026-12-11T16:00:00.000Z',
    isRunning: true,
    startingEquityUsdt: 10000,
    walletBalanceUsdt: 10000,
    totalEquityUsdt: 10000,
    unrealizedPnlUsdt: 0,
    realizedPnlUsdt: 0,
    openPositionsCount: 0,
    openPositions: [],
    closedTradesCount: 1,
    pendingSnipersCount: 0,
    records: [makeRecord({ id: 'pf-1', netPnlUsdt: 1.25 })],
  })!;

  const sameCopy = { ...base, updatedAtIso: '2026-12-11T16:00:15.000Z' };
  assert.equal(
    computePaperSnapshotFingerprint(base),
    computePaperSnapshotFingerprint(sameCopy)
  );

  const afterNewTrade = {
    ...base,
    realizedPnlUsdt: 4.19,
    records: [makeRecord({ id: 'pf-2', netPnlUsdt: 2.94 }), ...base.records],
  };
  assert.notEqual(
    computePaperSnapshotFingerprint(base),
    computePaperSnapshotFingerprint(afterNewTrade)
  );
});

test('buildUnifiedBotAutoReport aggregates today wins, losses, best trade, and AI Brain lessons across all 4 bots', () => {
  const nowIso = '2026-12-11T16:10:00.000Z';
  const pf = sanitizePaperSnapshotPayload({
    botType: 'paper_futures',
    updatedAtIso: nowIso,
    isRunning: true,
    startingEquityUsdt: 10000,
    walletBalanceUsdt: 10002.1,
    totalEquityUsdt: 10002.1,
    unrealizedPnlUsdt: 0,
    realizedPnlUsdt: 2.1,
    openPositionsCount: 0,
    openPositions: [],
    closedTradesCount: 2,
    pendingSnipersCount: 1,
    records: [
      makeRecord({ id: 'pf-win', pair: 'ETHUSDT', symbol: 'ETH', netPnlUsdt: 2.94, roiPct: 2.03 }),
      makeRecord({
        id: 'pf-loss',
        pair: 'SOLUSDT',
        symbol: 'SOL',
        netPnlUsdt: -0.84,
        roiPct: -1.68,
        closedAtIso: '2026-12-11T08:30:00.000Z',
        timestampMs: Date.parse('2026-12-11T08:30:00.000Z'),
        note: 'Hard SL Hit',
      }),
    ],
  })!;

  const report = buildUnifiedBotAutoReport({
    nowIso,
    paperFutures: pf,
    paperSpot: null,
    realFutures: {
      connected: true,
      syncedAtIso: nowIso,
      isRunning: false,
      equityUsdt: 0,
      unrealizedPnlUsdt: 0,
      openPositionsCount: 0,
      pendingSnipersCount: 0,
      records: [],
    },
    realSpot: {
      connected: true,
      syncedAtIso: nowIso,
      isRunning: false,
      equityUsdt: 25,
      unrealizedPnlUsdt: 0,
      openPositionsCount: 0,
      records: [],
    },
  });

  assert.equal(report.todayDateKey, '2026-12-11');
  assert.equal(report.totalTodayProfitableTrades, 1);
  assert.equal(report.totalTodayClosedTrades, 2);
  assert.equal(report.totalTodayNetPnlUsdt, 2.1);
  assert.equal(report.bots.paper_futures.synced, true);
  assert.equal(report.bots.paper_futures.todayWins, 1);
  assert.equal(report.bots.paper_futures.todayLosses, 1);
  assert.equal(report.bots.paper_futures.bestTodayTrade?.pair, 'ETHUSDT');
  assert.equal(report.bots.paper_futures.worstTodayTrade?.pair, 'SOLUSDT');
  assert.ok(report.bots.paper_futures.brain.totalTradesAnalyzed === 2);
  assert.match(report.headlineVerdict, /1\/2 profitable trades/i);
});
