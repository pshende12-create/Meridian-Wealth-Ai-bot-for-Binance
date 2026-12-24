import test from 'node:test';
import assert from 'node:assert/strict';
import type { BotPnlTradeRecord } from './botPnlAnalytics.ts';
import {
  PAPER_SHARE_DISCLAIMER,
  REAL_SHARE_DISCLAIMER,
  buildConsolidated24hShareText,
  buildIndividualTradeShareText,
  selectTopWinningTrades,
  sumTradesNetPnl,
} from './tradeShareCard.ts';

function makeTrade(overrides: Partial<BotPnlTradeRecord>): BotPnlTradeRecord {
  return {
    id: overrides.id || 't-1',
    botType: overrides.botType || 'paper_spot',
    source: overrides.source || 'paper_sim',
    symbol: overrides.symbol || 'BTCUSDT',
    pair: overrides.pair || 'BTC/USDT',
    side: overrides.side || 'BUY',
    status: overrides.status || 'CLOSED',
    orderId: null,
    leverage: overrides.leverage ?? 1,
    qty: overrides.qty ?? 0.01,
    entryPrice: overrides.entryPrice ?? 60000,
    exitPrice: overrides.exitPrice ?? 63000,
    orderUsdt: overrides.orderUsdt ?? 600,
    grossPnlUsdt: overrides.grossPnlUsdt ?? 30,
    feeUsdt: overrides.feeUsdt ?? 0.6,
    fundingUsdt: overrides.fundingUsdt ?? 0,
    netPnlUsdt: overrides.netPnlUsdt ?? 29.4,
    roiPct: overrides.roiPct ?? 4.9,
    openedAtIso: '2026-12-21T00:00:00.000Z',
    closedAtIso: '2026-12-21T01:00:00.000Z',
    timestampMs: 1_797_814_800_000,
    note: 'Take Profit hit',
    ...overrides,
  };
}

test('selectTopWinningTrades filters out open, test, zero, and losing trades and sorts desc', () => {
  const records: BotPnlTradeRecord[] = [
    makeTrade({ id: 'loss', pair: 'XRP/USDT', netPnlUsdt: -120 }),
    makeTrade({ id: 'open-win', pair: 'DOGE/USDT', status: 'OPEN', netPnlUsdt: 999 }),
    makeTrade({ id: 'test-win', pair: 'ADA/USDT', status: 'TEST', netPnlUsdt: 888 }),
    makeTrade({ id: 'zero', pair: 'TRX/USDT', netPnlUsdt: 0 }),
    makeTrade({ id: 'w1', pair: 'SOL/USDT', netPnlUsdt: 150.25 }),
    makeTrade({ id: 'w2', pair: 'BTC/USDT', netPnlUsdt: 420.5 }),
    makeTrade({ id: 'w3', pair: 'ETH/USDT', netPnlUsdt: 210.0 }),
    makeTrade({ id: 'w4', pair: 'BNB/USDT', netPnlUsdt: 95.1 }),
    makeTrade({ id: 'w5', pair: 'AVAX/USDT', netPnlUsdt: 310.75 }),
    makeTrade({ id: 'w6', pair: 'LINK/USDT', netPnlUsdt: 50.0 }),
  ];

  const top5 = selectTopWinningTrades(records, 5);
  assert.deepEqual(
    top5.map((t) => t.id),
    ['w2', 'w5', 'w3', 'w1', 'w4']
  );
  assert.equal(selectTopWinningTrades(records, 0).length, 0);
  assert.equal(sumTradesNetPnl(top5).toFixed(2), (420.5 + 310.75 + 210 + 150.25 + 95.1).toFixed(2));
});

test('buildIndividualTradeShareText shows honest Paper vs Real labels and trade math', () => {
  const paperTrade = makeTrade({
    pair: 'SOL/USDT',
    side: 'LONG',
    leverage: 3,
    entryPrice: 140.5,
    exitPrice: 154.55,
    netPnlUsdt: 185.4,
    roiPct: 24.72,
  });

  const paperText = buildIndividualTradeShareText(paperTrade, 'Smart AI Paper Bot', true);
  assert.ok(paperText.includes('SIMULATED PAPER'));
  assert.ok(paperText.includes('SOL/USDT (LONG · 3x)'));
  assert.ok(paperText.includes('+$185.40'));
  assert.ok(paperText.includes('+24.72% ROI'));
  assert.ok(paperText.includes('$140.50 → $154.55'));
  assert.ok(paperText.includes(PAPER_SHARE_DISCLAIMER));

  const realText = buildIndividualTradeShareText(
    makeTrade({ pair: 'BTC/USDT', side: 'BUY', leverage: 1, netPnlUsdt: 72.15, roiPct: 3.6 }),
    'Binance Real Spot Bot',
    false
  );
  assert.ok(realText.includes('REAL EXECUTION'));
  assert.ok(realText.includes('1x Spot'));
  assert.ok(realText.includes(REAL_SHARE_DISCLAIMER));
  assert.ok(!realText.includes(PAPER_SHARE_DISCLAIMER));
});

test('buildConsolidated24hShareText includes accurate summary, capped top winners, and empty state', () => {
  const trades = [
    makeTrade({ id: 'a', pair: 'BTC/USDT', netPnlUsdt: 400, roiPct: 8.2 }),
    makeTrade({ id: 'b', pair: 'ETH/USDT', netPnlUsdt: 250, roiPct: 5.5 }),
    makeTrade({ id: 'c', pair: 'SOL/USDT', netPnlUsdt: -40, roiPct: -1.1 }),
    makeTrade({ id: 'd', pair: 'OPEN/USDT', status: 'OPEN', netPnlUsdt: 999, roiPct: 50 }),
  ];

  const text = buildConsolidated24hShareText({
    botName: 'Smart AI Paper Spot',
    isPaper: true,
    netPnl24hUsdt: 949.57,
    wins24h: 18,
    totalClosed24h: 25,
    winRatePct: 72,
    topTrades: trades,
  });

  assert.ok(text.includes('SIMULATED PAPER · 24H PROFIT SUMMARY'));
  assert.ok(text.includes('+$949.57'));
  assert.ok(text.includes('Closed Trades: 25 | Wins: 18 (72.0% Win Rate)'));
  assert.ok(text.includes('1. BTC/USDT'));
  assert.ok(text.includes('2. ETH/USDT'));
  assert.ok(!text.includes('SOL/USDT'));
  assert.ok(!text.includes('OPEN/USDT'));
  assert.ok(text.includes(PAPER_SHARE_DISCLAIMER));

  const emptyText = buildConsolidated24hShareText({
    botName: 'Real Futures Scalp',
    isPaper: false,
    netPnl24hUsdt: -12.3,
    wins24h: 0,
    totalClosed24h: 3,
    winRatePct: 0,
    topTrades: [],
  });
  assert.ok(emptyText.includes('REAL EXECUTION · 24H PROFIT SUMMARY'));
  assert.ok(emptyText.includes('-$12.30'));
  assert.ok(emptyText.includes('No closed winning trades in the last 24 hours.'));
  assert.ok(emptyText.includes(REAL_SHARE_DISCLAIMER));
});
