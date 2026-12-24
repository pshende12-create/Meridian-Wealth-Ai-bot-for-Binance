import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOBAL_MARKET_WATCHLIST } from '../data/seedData';
import {
  closeVirtualPaperOrder,
  createVirtualPaperOrder,
  DEFAULT_PAPER_STARTING_BALANCE_USD,
  summarizePaperPortfolio,
} from './paperTrading';

test('createVirtualPaperOrder debits virtual cash, computes LONG/SHORT targets, and rejects overspending', () => {
  const btc = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'BTC')!;

  const badZero = createVirtualPaperOrder({
    asset: btc,
    side: 'LONG',
    stakeUsd: 0,
    durationBucket: 'swing',
    signalType: 'STRONG BUY',
    availableCashUsd: DEFAULT_PAPER_STARTING_BALANCE_USD,
  });
  assert.equal(badZero.ok, false);

  const badInsufficient = createVirtualPaperOrder({
    asset: btc,
    side: 'LONG',
    stakeUsd: 25_000,
    durationBucket: 'swing',
    signalType: 'STRONG BUY',
    availableCashUsd: DEFAULT_PAPER_STARTING_BALANCE_USD,
  });
  assert.equal(badInsufficient.ok, false);

  const longOrder = createVirtualPaperOrder({
    asset: btc,
    side: 'LONG',
    stakeUsd: 1000,
    durationBucket: 'swing',
    signalType: 'STRONG BUY',
    availableCashUsd: DEFAULT_PAPER_STARTING_BALANCE_USD,
  });
  assert.equal(longOrder.ok, true);
  if (longOrder.ok) {
    assert.equal(longOrder.nextCashUsd, 9000);
    assert.equal(longOrder.trade.state, 'OPEN');
    assert.equal(longOrder.trade.side, 'LONG');
    assert.ok(longOrder.trade.target1PriceUsd > longOrder.trade.entryPriceUsd);
    assert.ok(longOrder.trade.target2PriceUsd > longOrder.trade.target1PriceUsd);
    assert.ok(longOrder.trade.stopLossPriceUsd < longOrder.trade.entryPriceUsd);
  }

  const shortOrder = createVirtualPaperOrder({
    asset: btc,
    side: 'SHORT',
    stakeUsd: 500,
    durationBucket: 'intraday',
    signalType: 'AVOID / SELL',
    availableCashUsd: 9000,
  });
  assert.equal(shortOrder.ok, true);
  if (shortOrder.ok) {
    assert.equal(shortOrder.nextCashUsd, 8500);
    assert.ok(shortOrder.trade.target1PriceUsd < shortOrder.trade.entryPriceUsd);
    assert.ok(shortOrder.trade.stopLossPriceUsd > shortOrder.trade.entryPriceUsd);
  }
});

test('summarizePaperPortfolio and closeVirtualPaperOrder track live P&L, equity, and AI signal success rate accurately', () => {
  const nvda = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'NVDA')!;
  const eth = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol === 'ETH')!;

  const order1 = createVirtualPaperOrder({
    asset: nvda,
    side: 'LONG',
    stakeUsd: 1000,
    durationBucket: 'swing',
    signalType: 'STRONG BUY',
    availableCashUsd: DEFAULT_PAPER_STARTING_BALANCE_USD,
  });
  assert.equal(order1.ok, true);
  if (!order1.ok) return;

  const order2 = createVirtualPaperOrder({
    asset: eth,
    side: 'SHORT',
    stakeUsd: 1000,
    durationBucket: 'swing',
    signalType: 'AVOID / SELL',
    availableCashUsd: order1.nextCashUsd,
  });
  assert.equal(order2.ok, true);
  if (!order2.ok) return;

  // Simulate live market movement: NVDA rises +10% (LONG wins +$100), ETH rises +5% (SHORT loses -$50)
  const movedAssets = GLOBAL_MARKET_WATCHLIST.map((a) => {
    if (a.symbol === 'NVDA') return { ...a, price: Number((a.price * 1.1).toFixed(2)) };
    if (a.symbol === 'ETH') return { ...a, price: Number((a.price * 1.05).toFixed(2)) };
    return a;
  });

  const openSummary = summarizePaperPortfolio(
    [order1.trade, order2.trade],
    movedAssets,
    order2.nextCashUsd,
    'USD'
  );
  assert.equal(openSummary.openCount, 2);
  assert.equal(openSummary.closedCount, 0);
  assert.equal(openSummary.winningTrades, 1);
  assert.equal(openSummary.losingTrades, 1);
  assert.equal(openSummary.paperSuccessRatePct, 50);
  assert.ok(Math.abs(openSummary.unrealizedPnlUsd - 50) < 1.5);
  assert.ok(Math.abs(openSummary.totalEquityUsd - 10050) < 1.5);

  // Close NVDA position and verify realized P&L + returned cash
  const movedNvda = movedAssets.find((a) => a.symbol === 'NVDA')!;
  const closed = closeVirtualPaperOrder(order1.trade, movedNvda, 'USD');
  assert.equal(closed.closedTrade.state, 'CLOSED');
  assert.ok(closed.realizedPnlUsd > 95 && closed.realizedPnlUsd < 105);
  assert.ok(closed.returnedCashUsd > 1095 && closed.returnedCashUsd < 1105);

  const afterCloseCash = Number((order2.nextCashUsd + closed.returnedCashUsd).toFixed(2));
  const postCloseSummary = summarizePaperPortfolio(
    [closed.closedTrade, order2.trade],
    movedAssets,
    afterCloseCash,
    'USD'
  );
  assert.equal(postCloseSummary.openCount, 1);
  assert.equal(postCloseSummary.closedCount, 1);
  assert.ok(postCloseSummary.realizedPnlUsd > 95);
  assert.ok(Math.abs(postCloseSummary.totalEquityUsd - 10050) < 1.5);
});
