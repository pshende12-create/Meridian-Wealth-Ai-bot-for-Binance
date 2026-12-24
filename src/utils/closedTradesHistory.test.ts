import test from 'node:test';
import assert from 'node:assert/strict';
import type { BotPnlTradeRecord } from './botPnlAnalytics';
import { buildClosedTradesCsv, computeClosedTradesView } from './closedTradesHistory';

const NOW_MS = Date.parse('2026-12-23T18:00:00.000Z');

function makeRecord(overrides: Partial<BotPnlTradeRecord>): BotPnlTradeRecord {
  return {
    id: 'r1',
    botType: 'spot',
    source: 'bot_ledger',
    symbol: 'BTC',
    pair: 'BTC/USDT',
    side: 'BUY',
    status: 'CLOSED',
    orderId: 'ord-1',
    leverage: 1,
    qty: 0.01,
    entryPrice: 50000,
    exitPrice: 51000,
    orderUsdt: 500,
    grossPnlUsdt: 10,
    feeUsdt: 1,
    fundingUsdt: 0,
    netPnlUsdt: 9,
    roiPct: 1.8,
    openedAtIso: '2026-12-23T14:00:00.000Z',
    closedAtIso: '2026-12-23T16:00:00.000Z',
    timestampMs: Date.parse('2026-12-23T16:00:00.000Z'),
    note: 'TP hit',
    ...overrides,
  };
}

test('computeClosedTradesView defaults to last 24h and keeps wallet-exact sum while excluding non-trade settlements from W/L counts', () => {
  const spotRecords: BotPnlTradeRecord[] = [
    makeRecord({ id: 'spot-recent-win', netPnlUsdt: 2.5, grossPnlUsdt: 2.6, feeUsdt: 0.1 }),
    makeRecord({
      id: 'spot-old-loss',
      symbol: 'ETH',
      pair: 'ETH/USDT',
      netPnlUsdt: -4.0,
      grossPnlUsdt: -3.8,
      feeUsdt: 0.2,
      openedAtIso: '2026-12-18T10:00:00.000Z',
      closedAtIso: '2026-12-18T12:00:00.000Z',
      timestampMs: Date.parse('2026-12-18T12:00:00.000Z'),
    }),
  ];

  const futuresRecords: BotPnlTradeRecord[] = [
    makeRecord({
      id: 'fut-fee-only',
      botType: 'futures',
      source: 'binance_exchange',
      symbol: 'TIA',
      pair: 'TIA/USDT',
      side: 'SHORT',
      directionVerified: false,
      grossPnlUsdt: 0,
      feeUsdt: 0.05,
      fundingUsdt: 0,
      netPnlUsdt: -0.05,
      orderUsdt: 0,
      entryPrice: 0,
      exitPrice: null,
      note: 'Binance Futures entry commission fee',
      closedAtIso: '2026-12-23T17:00:00.000Z',
      timestampMs: Date.parse('2026-12-23T17:00:00.000Z'),
    }),
    makeRecord({
      id: 'fut-loss-1',
      botType: 'futures',
      source: 'binance_exchange',
      symbol: 'TIA',
      pair: 'TIA/USDT',
      side: 'SHORT',
      directionVerified: false,
      grossPnlUsdt: -0.76,
      feeUsdt: 0.04,
      fundingUsdt: 0,
      netPnlUsdt: -0.8,
      orderUsdt: 0,
      entryPrice: 0,
      exitPrice: null,
      note: 'Binance Futures realized fill #892176239',
      openedAtIso: '2026-12-23T17:43:06.000Z',
      closedAtIso: '2026-12-23T17:43:06.000Z',
      timestampMs: Date.parse('2026-12-23T17:43:06.000Z'),
    }),
    makeRecord({
      id: 'fut-win-enriched',
      botType: 'futures',
      source: 'binance_exchange',
      symbol: 'OP',
      pair: 'OP/USDT',
      side: 'LONG',
      directionVerified: true,
      leverage: 3,
      orderUsdt: 30,
      entryPrice: 0.0615,
      exitPrice: 0.063,
      grossPnlUsdt: 0.72,
      feeUsdt: 0.03,
      fundingUsdt: 0,
      netPnlUsdt: 0.69,
      roiPct: 6.9,
      openedAtIso: '2026-12-23T05:37:00.000Z',
      closedAtIso: '2026-12-23T09:34:00.000Z',
      timestampMs: Date.parse('2026-12-23T09:34:00.000Z'),
      note: 'Binance Futures realized fill #1008505166',
    }),
  ];

  const r24 = computeClosedTradesView({
    rawSpotRecords: spotRecords,
    rawFuturesRecords: futuresRecords,
    duration: '24h',
    marketFilter: 'all',
    outcomeFilter: 'all',
    sortBy: 'newest',
    nowMs: NOW_MS,
  });

  // 24h excludes ETH old loss and excludes entry-fee row from trade count
  assert.equal(r24.summary.totalTrades, 3);
  assert.equal(r24.summary.wins, 2);
  assert.equal(r24.summary.losses, 1);
  assert.equal(r24.summary.nonTradeSettlementCount, 1);
  // Wallet-exact net sum includes the -0.05 entry commission fee
  assert.ok(Math.abs(r24.summary.walletNetPnlUsdt - (2.5 + 0.69 - 0.8 - 0.05)) < 1e-6);
  // Unverified income direction renders as '—', verified renders as 'LONG'
  const tiaRow = r24.trades.find((t) => t.symbol === 'TIA');
  const opRow = r24.trades.find((t) => t.symbol === 'OP');
  assert.equal(tiaRow?.sideLabel, '—');
  assert.equal(opRow?.sideLabel, 'LONG');
  assert.equal(r24.summary.symbolBreakdown[0].symbol, 'BTC');

  // All-time brings in ETH old loss
  const rAll = computeClosedTradesView({
    rawSpotRecords: spotRecords,
    rawFuturesRecords: futuresRecords,
    duration: 'all',
    marketFilter: 'all',
    outcomeFilter: 'all',
    sortBy: 'biggest_loss',
    nowMs: NOW_MS,
  });
  assert.equal(rAll.summary.totalTrades, 4);
  assert.equal(rAll.trades[0].symbol, 'ETH');

  // Custom date range + search + CSV
  const rCustom = computeClosedTradesView({
    rawSpotRecords: spotRecords,
    rawFuturesRecords: futuresRecords,
    duration: 'custom',
    customFrom: '2026-12-18',
    customTo: '2026-12-18',
    marketFilter: 'spot',
    outcomeFilter: 'losses',
    searchQuery: 'ETH',
    sortBy: 'pair_asc',
    nowMs: NOW_MS,
  });
  assert.equal(rCustom.summary.totalTrades, 1);
  assert.equal(rCustom.trades[0].symbol, 'ETH');

  const csv = buildClosedTradesCsv('Real', r24);
  assert.ok(csv.includes('OP/USDT'));
  assert.ok(csv.includes('SUMMARY'));
});
