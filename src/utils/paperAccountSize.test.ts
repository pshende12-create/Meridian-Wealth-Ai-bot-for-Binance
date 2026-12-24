import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PAPER_ACCOUNT_USDT,
  MAX_PAPER_ACCOUNT_USDT,
  MIN_PAPER_ACCOUNT_USDT,
  PAPER_ACCOUNT_PRESETS,
  computePaperAccountAdjustment,
  formatCompactPaperAccount,
  sanitizePaperAccountSize,
} from './paperAccountSize';
import { createInitialFuturesPaperState } from './binanceFuturesPaperEngine';
import { createInitialBinanceBotState, DEFAULT_BINANCE_BOT_CONFIG } from './binanceAiBot';

test('PAPER_ACCOUNT_PRESETS includes balances above $10,000 up to $1,000,000', () => {
  assert.ok(PAPER_ACCOUNT_PRESETS.includes(10_000));
  assert.ok(PAPER_ACCOUNT_PRESETS.includes(50_000));
  assert.ok(PAPER_ACCOUNT_PRESETS.includes(100_000));
  assert.ok(PAPER_ACCOUNT_PRESETS.includes(1_000_000));
});

test('sanitizePaperAccountSize clamps bounds and falls back on invalid inputs', () => {
  assert.equal(sanitizePaperAccountSize('abc'), DEFAULT_PAPER_ACCOUNT_USDT);
  assert.equal(sanitizePaperAccountSize(-500), DEFAULT_PAPER_ACCOUNT_USDT);
  assert.equal(sanitizePaperAccountSize(25), MIN_PAPER_ACCOUNT_USDT);
  assert.equal(sanitizePaperAccountSize(50_000_000), MAX_PAPER_ACCOUNT_USDT);
  assert.equal(sanitizePaperAccountSize(75_499.6), 75_500);
});

test('formatCompactPaperAccount formats thousands and millions cleanly', () => {
  assert.equal(formatCompactPaperAccount(10_000), '$10k');
  assert.equal(formatCompactPaperAccount(100_000), '$100k');
  assert.equal(formatCompactPaperAccount(1_000_000), '$1M');
  assert.equal(formatCompactPaperAccount(2_500_000), '$2.5M');
  assert.equal(formatCompactPaperAccount(500), '$500');
});

test('computePaperAccountAdjustment sets exact balance when empty and preserves P&L delta when active', () => {
  const fresh = computePaperAccountAdjustment({
    currentStartingUsdt: 10_000,
    currentFreeBalanceUsdt: 10_000,
    targetStartingUsdt: 100_000,
    openPositionsCount: 0,
    closedTradesCount: 0,
  });
  assert.equal(fresh.ok, true);
  assert.equal(fresh.nextStartingUsdt, 100_000);
  assert.equal(fresh.nextFreeBalanceUsdt, 100_000);

  // Active account with $100k starting, $500 profit, and $2000 locked -> free = $98,500
  const scaledUp = computePaperAccountAdjustment({
    currentStartingUsdt: 100_000,
    currentFreeBalanceUsdt: 98_500,
    targetStartingUsdt: 250_000,
    openPositionsCount: 2,
    closedTradesCount: 5,
  });
  assert.equal(scaledUp.ok, true);
  assert.equal(scaledUp.nextStartingUsdt, 250_000);
  assert.equal(scaledUp.nextFreeBalanceUsdt, 248_500);
  assert.equal(scaledUp.deltaUsdt, 150_000);

  // Prevent shrinking below locked margin
  const blocked = computePaperAccountAdjustment({
    currentStartingUsdt: 50_000,
    currentFreeBalanceUsdt: 5_000,
    targetStartingUsdt: 10_000,
    openPositionsCount: 3,
    closedTradesCount: 2,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.nextStartingUsdt, 50_000);
  assert.equal(blocked.nextFreeBalanceUsdt, 5_000);
});

test('Paper Futures and Paper Spot initial state helpers honor custom starting balances above $10,000', () => {
  const fut = createInitialFuturesPaperState(undefined, 250_000);
  assert.equal(fut.startingEquityUsdt, 250_000);
  assert.equal(fut.walletBalanceUsdt, 250_000);

  const spot = createInitialBinanceBotState({
    ...DEFAULT_BINANCE_BOT_CONFIG,
    startingCapitalUsdt: 500_000,
  });
  assert.equal(spot.config.startingCapitalUsdt, 500_000);
  assert.equal(spot.availableUsdt, 500_000);
});
