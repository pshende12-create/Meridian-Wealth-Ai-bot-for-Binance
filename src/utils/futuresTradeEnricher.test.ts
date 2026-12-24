import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEnrichedDetailsToRecord,
  matchFuturesTradeDetailsFromUserTrades,
} from './futuresTradeEnricher';
import type { BotPnlTradeRecord } from './botPnlAnalytics';

test('reconstructs exact LONG Futures entry, exit, qty, margin, ROI, fees, and duration from userTrades', () => {
  const rec: BotPnlTradeRecord = {
    id: 'bin-fut-trade-OPUSDT-1008505166',
    botType: 'futures',
    source: 'binance_exchange',
    symbol: 'OP',
    pair: 'OP/USDT',
    side: 'LONG',
    status: 'CLOSED',
    orderId: '1008505166',
    leverage: 3,
    qty: 0,
    entryPrice: 0,
    exitPrice: null,
    orderUsdt: 0,
    grossPnlUsdt: 0.7147,
    feeUsdt: 0.0153,
    fundingUsdt: 0,
    netPnlUsdt: 0.6994,
    roiPct: 0,
    openedAtIso: '2026-12-23T09:34:55.070Z',
    closedAtIso: '2026-12-23T09:34:55.070Z',
    timestampMs: 1798018495070,
    note: 'Binance Futures realized fill #1008505166',
  };

  const details = matchFuturesTradeDetailsFromUserTrades({
    record: rec,
    userTrades: [
      {
        id: '1008504000',
        orderId: '2001',
        symbol: 'OPUSDT',
        side: 'BUY',
        price: '0.0616',
        qty: '486.2',
        realizedPnl: '0',
        commission: '0.0150',
        commissionAsset: 'USDT',
        time: 1798015000000, // ~58 min earlier
      },
      {
        id: '1008505166',
        orderId: '2002',
        symbol: 'OPUSDT',
        side: 'SELL',
        price: '0.06307',
        qty: '486.2',
        realizedPnl: '0.7147',
        commission: '0.0153',
        commissionAsset: 'USDT',
        time: 1798018495070,
      },
    ],
  });

  assert.ok(details);
  assert.equal(details.side, 'LONG');
  assert.equal(details.entryPrice, 0.0616);
  assert.equal(details.exitPrice, 0.06307);
  assert.equal(details.qty, 486.2);
  assert.ok(details.marginUsdt > 9.9 && details.marginUsdt < 10.1);
  assert.ok(details.feeUsdt >= 0.03);
  assert.ok(details.roiPct > 6.5 && details.roiPct < 7.5);
  assert.ok(details.durationSec > 3400);

  const merged = applyEnrichedDetailsToRecord(rec, details);
  assert.equal(merged.entryPrice, 0.0616);
  assert.equal(merged.exitPrice, 0.06307);
  assert.ok(merged.orderUsdt > 9.9);
  assert.notEqual(merged.openedAtIso, merged.closedAtIso);
});

test('back-calculates exact SHORT entryPrice from realizedPnl when opening fill is outside fetch window', () => {
  const details = matchFuturesTradeDetailsFromUserTrades({
    record: {
      orderId: '999',
      timestampMs: 1798020000000,
      leverage: 3,
      grossPnlUsdt: 0.6,
      feeUsdt: 0.015,
      netPnlUsdt: 0.585,
      side: 'SHORT',
    },
    userTrades: [
      {
        id: '999',
        orderId: '3001',
        symbol: 'DOTUSDT',
        side: 'BUY',
        price: '0.531',
        qty: '55',
        realizedPnl: '0.6',
        commission: '0.015',
        commissionAsset: 'USDT',
        time: 1798020000000,
      },
    ],
  });

  assert.ok(details);
  assert.equal(details.side, 'SHORT');
  assert.equal(details.exitPrice, 0.531);
  // entry = 0.531 + 0.6 / 55 = 0.541909
  assert.ok(details.entryPrice > 0.541 && details.entryPrice < 0.543);
  assert.ok(details.roiPct > 5);
});
