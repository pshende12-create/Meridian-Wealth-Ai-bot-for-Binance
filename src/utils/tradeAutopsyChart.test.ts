import test from 'node:test';
import assert from 'node:assert/strict';
import { roundPrice } from './binanceFuturesScalper';
import { buildBotLearningBrain } from './botLearningEngine';
import type { BotPnlTradeRecord } from './botPnlAnalytics';
import {
  buildTradeAutopsyChartModel,
  formatAutopsyPrice,
  formatHoldDuration,
} from './tradeAutopsyChart';

test('roundPrice preserves sub-penny precision so stop-loss never collides with entry price', () => {
  const notEntry = roundPrice(0.00022);
  const notSlLong = roundPrice(0.00022 * (1 - 0.0095));
  const notSlShort = roundPrice(0.00022 * (1 + 0.0095));
  assert.equal(notEntry, 0.00022);
  assert.ok(notSlLong < notEntry, `Expected SL ${notSlLong} < entry ${notEntry}`);
  assert.ok(notSlShort > notEntry, `Expected SL ${notSlShort} > entry ${notEntry}`);

  const pepeEntry = roundPrice(0.00001234);
  const pepeSl = roundPrice(0.00001234 * (1 - 0.0095));
  assert.ok(pepeSl < pepeEntry, `Expected PEPE SL ${pepeSl} < entry ${pepeEntry}`);
});

test('Super Brain diagnoses 5-second zero-move NOT/USDT fee-only SL collision truthfully and builds flat replay chart', () => {
  const notLossTrade: BotPnlTradeRecord = {
    id: 'paper-fut-closed-fp-close-NOTUSDT-1',
    botType: 'paper_futures',
    source: 'paper_sim',
    symbol: 'NOT',
    pair: 'NOT/USDT',
    side: 'LONG',
    status: 'CLOSED',
    orderId: 'fp-close-NOT',
    leverage: 3,
    qty: 136363.6364,
    entryPrice: 0.0002,
    exitPrice: 0.0002,
    orderUsdt: 10,
    grossPnlUsdt: 0,
    feeUsdt: 0.018,
    fundingUsdt: 0,
    netPnlUsdt: -0.018,
    roiPct: -0.18,
    openedAtIso: '2026-12-15T08:52:33.500Z',
    closedAtIso: '2026-12-15T08:52:38.834Z',
    timestampMs: Date.parse('2026-12-15T08:52:38.834Z'),
    note: 'Tight Hard SL Protected Capital',
  };

  const brain = buildBotLearningBrain([notLossTrade], '2026-12-15T09:00:00.000Z');
  assert.equal(brain.postMortems.length, 1);
  const pm = brain.postMortems[0];

  assert.equal(pm.diagnosisCode, 'INSTANT_SL_PRECISION_OR_FEE_STOP');
  assert.equal(pm.holdSeconds, 5);
  assert.equal(pm.side, 'LONG');
  assert.equal(pm.leverage, 3);
  assert.equal(pm.feeUsdt, 0.018);
  assert.equal(pm.grossPnlUsdt, 0);
  assert.match(pm.exitReasonSummary, /Tight Hard SL/i);

  const chart = buildTradeAutopsyChartModel(pm);
  assert.equal(chart.isZeroPriceMove, true);
  assert.equal(chart.isFeeOnlyLoss, true);
  assert.equal(chart.holdDurationText, '5s');
  assert.equal(chart.referenceSlPrice, chart.entryPrice);
  assert.ok(chart.yMax > chart.yMin);
  assert.equal(chart.points.length, 9);
  assert.equal(formatAutopsyPrice(0.00022), '$0.000220');
  assert.equal(formatHoldDuration(5, 1), '5s');
  assert.equal(formatHoldDuration(272, 5), '4m 32s');
});

test('buildTradeAutopsyChartModel builds accurate SHORT winning replay trajectory for SOL/USDT', () => {
  const solWinTrade: BotPnlTradeRecord = {
    id: 'paper-fut-closed-fp-close-SOLUSDT-1',
    botType: 'paper_futures',
    source: 'paper_sim',
    symbol: 'SOL',
    pair: 'SOL/USDT',
    side: 'SHORT',
    status: 'CLOSED',
    orderId: 'fp-close-SOL',
    leverage: 3,
    qty: 2.5048,
    entryPrice: 59.885,
    exitPrice: 57.9,
    orderUsdt: 50,
    grossPnlUsdt: 4.972,
    feeUsdt: 0.088,
    fundingUsdt: 0,
    netPnlUsdt: 4.884,
    roiPct: 9.77,
    openedAtIso: '2026-12-12T15:37:00.515Z',
    closedAtIso: '2026-12-12T15:41:32.753Z',
    timestampMs: Date.parse('2026-12-12T15:41:32.753Z'),
    note: 'Peak Trail / Quick TP Booked Profit',
  };

  const brain = buildBotLearningBrain([solWinTrade], '2026-12-12T16:00:00.000Z');
  const pm = brain.postMortems[0];
  const chart = buildTradeAutopsyChartModel(pm);

  assert.equal(chart.isShort, true);
  assert.equal(chart.isZeroPriceMove, false);
  assert.equal(chart.isFeeOnlyLoss, false);
  assert.equal(chart.holdDurationText, '4m 32s');
  assert.ok(chart.directionalMovePct > 3.0);
  assert.equal(chart.entryPoint.price, 59.885);
  assert.equal(chart.exitPoint.price, 57.9);
  assert.ok(chart.referenceSlPrice > chart.entryPrice);
  assert.ok(chart.referenceTpPrice <= chart.exitPrice);
});
