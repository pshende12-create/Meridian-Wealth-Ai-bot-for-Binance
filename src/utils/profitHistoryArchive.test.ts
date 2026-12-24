import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeProfitArchiveArrays } from './profitHistoryArchive';
import type { BotPnlTradeRecord } from './botPnlAnalytics';

function makeRecord(id: string, pair: string, netPnlUsdt: number, ts: number): BotPnlTradeRecord {
  return {
    id,
    botType: 'paper_futures',
    source: 'paper_sim',
    pair,
    symbol: pair.replace(/\/USDT$/, ''),
    side: 'LONG',
    status: 'CLOSED',
    orderId: null,
    leverage: 1,
    entryPrice: 100,
    exitPrice: netPnlUsdt >= 0 ? 105 : 98,
    qty: 1,
    orderUsdt: 100,
    grossPnlUsdt: netPnlUsdt,
    feeUsdt: 0.1,
    fundingUsdt: 0,
    netPnlUsdt,
    roiPct: netPnlUsdt,
    openedAtIso: new Date(ts - 60000).toISOString(),
    closedAtIso: new Date(ts).toISOString(),
    timestampMs: ts,
    note: 'Peak Trail TP',
  };
}

test('mergeProfitArchiveArrays preserves pre-existing archive across resets and deduplicates by id', () => {
  const older = makeRecord('t1', 'BTC/USDT', 4.5, 1_700_000_000_000);
  const preReset = makeRecord('t2', 'ETH/USDT', 3.25, 1_700_000_500_000);
  const emptyResetSync: BotPnlTradeRecord[] = [];

  // Tag on user reset preserves prior trade with Reset Archive marker
  const afterReset = mergeProfitArchiveArrays([older], [preReset], {
    markArchivedOnReset: true,
    resetAtIso: '2026-12-19T01:00:00.000Z',
  });
  assert.equal(afterReset.length, 2);
  const ethRow = afterReset.find((r) => r.id === 't2');
  assert.ok(ethRow);
  assert.match(ethRow.note || '', /Reset Archive/);

  // Subsequent empty sync (e.g. after update or fresh session) NEVER wipes archive
  const afterEmptySync = mergeProfitArchiveArrays(afterReset, emptyResetSync);
  assert.equal(afterEmptySync.length, 2);
  assert.equal(afterEmptySync.reduce((s, r) => s + r.netPnlUsdt, 0), 7.75);
});
