import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOptimumFuturesMaxPositions,
  computeOptimumSpotMaxPositions,
  resolveEffectiveMaxPositions,
} from './balanceOptimumSlots';

test('computeOptimumSpotMaxPositions scales Real Spot slots strictly with balance & DCA safety', () => {
  // Small $45 balance ($31.50 deployable after 30% vault) -> 1 slot so DCA reserve survives
  const small = computeOptimumSpotMaxPositions({
    totalEquityUsdt: 45,
    freeUsdt: 45,
    orderUsdt: 10,
    reserveVaultPct: 30,
    safeReentryEnabled: true,
    disableStopLossHoldMode: true,
    isPaper: false,
  });
  assert.equal(small.effectiveMaxPositions, 1);

  // Mid $160 balance ($112 deployable) -> 2 slots (at $20 DCA slot budget -> 5 raw, capped at $60-$119 tier=2)
  const mid = computeOptimumSpotMaxPositions({
    totalEquityUsdt: 160,
    freeUsdt: 160,
    orderUsdt: 10,
    reserveVaultPct: 30,
    safeReentryEnabled: true,
    disableStopLossHoldMode: true,
    isPaper: false,
  });
  assert.equal(mid.effectiveMaxPositions, 2);

  // $600 balance ($420 deployable) -> reaches Real Spot cap 5 when orderUsdt=$10
  const large = computeOptimumSpotMaxPositions({
    totalEquityUsdt: 600,
    freeUsdt: 600,
    orderUsdt: 10,
    reserveVaultPct: 30,
    safeReentryEnabled: true,
    disableStopLossHoldMode: true,
    isPaper: false,
  });
  assert.equal(large.effectiveMaxPositions, 5);

  // Same $600 balance ($420 deployable) but larger $100/trade -> capital slots = floor(420/200) = 2
  const largeOrder = computeOptimumSpotMaxPositions({
    totalEquityUsdt: 600,
    freeUsdt: 600,
    orderUsdt: 100,
    reserveVaultPct: 30,
    safeReentryEnabled: true,
    disableStopLossHoldMode: true,
    isPaper: false,
  });
  assert.equal(largeOrder.effectiveMaxPositions, 2);
});

test('computeOptimumFuturesMaxPositions protects 40% margin cushion across Real & Paper Futures', () => {
  // $25 micro futures wallet -> 1 slot
  const micro = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: 25,
    marginPerTradeUsdt: 10,
    isPaper: false,
  });
  assert.equal(micro.effectiveMaxPositions, 1);

  // $55 futures wallet -> 2 slots ($33 deployable / $10 = 3, tier=2)
  const compact = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: 55,
    marginPerTradeUsdt: 10,
    isPaper: false,
  });
  assert.equal(compact.effectiveMaxPositions, 2);

  // $110 futures wallet -> 3 slots
  const balanced = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: 110,
    marginPerTradeUsdt: 10,
    isPaper: false,
  });
  assert.equal(balanced.effectiveMaxPositions, 3);

  // $250 futures wallet with $10 margin -> 4 slots; with $60 margin -> floor(150/60) = 2 slots
  const full = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: 250,
    marginPerTradeUsdt: 10,
    isPaper: false,
  });
  assert.equal(full.effectiveMaxPositions, 4);

  const bigMargin = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: 250,
    marginPerTradeUsdt: 60,
    isPaper: false,
  });
  assert.equal(bigMargin.effectiveMaxPositions, 2);

  // Paper $10,000 wallet -> 6 optimum slots
  const paper = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: 10000,
    marginPerTradeUsdt: 10,
    isPaper: true,
  });
  assert.equal(paper.effectiveMaxPositions, 6);
});

test('resolveEffectiveMaxPositions honors auto vs manual mode cleanly', () => {
  const optimum = computeOptimumFuturesMaxPositions({
    walletBalanceUsdt: 110,
    marginPerTradeUsdt: 10,
    isPaper: false,
  });
  assert.equal(
    resolveEffectiveMaxPositions({ mode: 'auto', manualMax: 1, optimumResult: optimum }),
    3
  );
  assert.equal(
    resolveEffectiveMaxPositions({ mode: 'manual', manualMax: 1, optimumResult: optimum }),
    1
  );
});
