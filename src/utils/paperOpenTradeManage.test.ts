import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialBinanceBotState,
  DEFAULT_BINANCE_BOT_CONFIG,
  type BinanceBotPosition,
} from './binanceAiBot';
import {
  createInitialFuturesPaperState,
  type PaperFuturesPosition,
} from './binanceFuturesPaperEngine';
import {
  lockPaperFuturesBreakEven,
  lockPaperSpotBreakEven,
  updatePaperFuturesTargets,
  updatePaperSpotTargets,
} from './paperOpenTradeManage';

function makeSpotPos(overrides: Partial<BinanceBotPosition> = {}): BinanceBotPosition {
  return {
    id: 'pos-eth-1',
    symbol: 'ETH',
    pair: 'ETH/USDT',
    side: 'LONG',
    strategyId: 'MOMENTUM_BREAKOUT',
    strategyName: 'Momentum Breakout + Trailing Lock',
    entryPrice: 1424.95,
    currentPrice: 1475.02,
    stopLossPrice: 1374.79,
    initialStopLossPrice: 1374.79,
    tp1Price: 1500,
    tp2Price: 1575.42,
    tp3Price: 1650,
    tp1Hit: false,
    breakevenArmed: false,
    allocatedUsdt: 1426.78,
    remainingUsdt: 1426.78,
    riskUsdt: 50.16,
    rewardToRiskRatio: 3,
    unrealizedPnlUsdt: 50.13,
    realizedPnlUsdt: 0,
    highestPrice: 1475.02,
    zeroLossTrailingArmed: true,
    openedAtIso: '2026-12-18T11:08:12.000Z',
    lastActionNote: 'Active trailing monitor',
    ...overrides,
  };
}

function makeFuturesPos(overrides: Partial<PaperFuturesPosition> = {}): PaperFuturesPosition {
  return {
    id: 'pfut-btc-1',
    pair: 'BTCUSDT',
    symbol: 'BTC',
    direction: 'LONG',
    leverage: 3,
    marginUsdt: 25,
    isolatedMarginUsdt: 25,
    notionalUsdt: 75,
    positionAmt: 0.0015,
    entryPrice: 47000,
    markPrice: 47350,
    liquidationPrice: 32000,
    openFeeUsdt: 0.03,
    breakEvenStopPrice: 47065.8,
    activeStopLossPrice: 46500,
    targetTpPrice: 47800,
    activeTakeProfitPrice: 47800,
    peakFavorablePrice: 47350,
    unrealizedPnlUsdt: 0.525,
    roePct: 2.1,
    breakEvenLocked: false,
    trailingArmed: false,
    partialTp1Taken: false,
    setupScore: 84,
    setupLabel: 'Momentum Breakout',
    openedAtIso: '2026-12-18T11:00:00.000Z',
    lastUpdatedIso: '2026-12-18T11:05:00.000Z',
    ...overrides,
  };
}

test('lockPaperSpotBreakEven locks SL above entry when live spot cleared fee-covered BE', () => {
  const base = createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  const state = { ...base, positions: [makeSpotPos()] };
  const res = lockPaperSpotBreakEven(state, 'pos-eth-1');
  assert.equal(res.updated, true);
  const updatedPos = res.nextState.positions[0];
  assert.equal(updatedPos.breakevenArmed, true);
  assert.equal(updatedPos.riskUsdt, 0);
  assert.ok(updatedPos.stopLossPrice > updatedPos.entryPrice);
});

test('lockPaperSpotBreakEven blocks lock when price has not cleared BE threshold', () => {
  const base = createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  const state = {
    ...base,
    positions: [makeSpotPos({ currentPrice: 1425.1, unrealizedPnlUsdt: 0.15 })],
  };
  const res = lockPaperSpotBreakEven(state, 'pos-eth-1');
  assert.equal(res.updated, false);
  assert.equal(res.nextState.positions[0].breakevenArmed, false);
});

test('updatePaperSpotTargets validates SL below live and TP above live for LONG', () => {
  const base = createInitialBinanceBotState(DEFAULT_BINANCE_BOT_CONFIG);
  const state = { ...base, positions: [makeSpotPos()] };

  const badSl = updatePaperSpotTargets(state, 'pos-eth-1', { stopLossPrice: 1490 });
  assert.equal(badSl.updated, false);

  const okUpdate = updatePaperSpotTargets(state, 'pos-eth-1', {
    stopLossPrice: 1445,
    takeProfitPrice: 1590,
  });
  assert.equal(okUpdate.updated, true);
  assert.equal(okUpdate.nextState.positions[0].stopLossPrice, 1445);
  assert.equal(okUpdate.nextState.positions[0].tp2Price, 1590);
  assert.equal(okUpdate.nextState.positions[0].breakevenArmed, true);
});

test('lockPaperFuturesBreakEven locks BE and updatePaperFuturesTargets respects liquidation guard', () => {
  const base = createInitialFuturesPaperState();
  const state = { ...base, positions: [makeFuturesPos()] };

  const beRes = lockPaperFuturesBreakEven(state, 'pfut-btc-1');
  assert.equal(beRes.updated, true);
  assert.equal(beRes.nextState.positions[0].breakEvenLocked, true);
  assert.ok((beRes.nextState.positions[0].activeStopLossPrice ?? 0) > 47000);

  const badLiq = updatePaperFuturesTargets(state, 'pfut-btc-1', { stopLossPrice: 31000 });
  assert.equal(badLiq.updated, false);

  const okTargets = updatePaperFuturesTargets(state, 'pfut-btc-1', {
    stopLossPrice: 47120,
    takeProfitPrice: 48200,
  });
  assert.equal(okTargets.updated, true);
  assert.equal(okTargets.nextState.positions[0].activeStopLossPrice, 47120);
  assert.equal(okTargets.nextState.positions[0].activeTakeProfitPrice, 48200);
});
