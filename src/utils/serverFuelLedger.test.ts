import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDeployNewRealTradesFromServerLedger,
  createDefaultFuelLedgerAccount,
  creditFuelLedgerDeposit,
  processServerWeeklyBaseFeeIfDue,
  settleRealTradeProfitFuelOnServer,
} from './serverFuelLedger.ts';

test('creditFuelLedgerDeposit prevents duplicate TxID replay credits', () => {
  const acc0 = createDefaultFuelLedgerAccount('trader@example.com');
  const first = creditFuelLedgerDeposit(acc0, {
    txKey: 'BEP20:0xabc123',
    amountUsdt: 25,
    type: 'CREDIT_TX',
    note: 'Verified BEP20 USDT deposit',
  });
  assert.equal(first.credited, true);
  assert.equal(first.next.fuelBalanceUsdt, 25);

  const dup = creditFuelLedgerDeposit(first.next, {
    txKey: 'BEP20:0xabc123',
    amountUsdt: 25,
    type: 'CREDIT_TX',
    note: 'Replay attempt',
  });
  assert.equal(dup.credited, false);
  assert.equal(dup.next.fuelBalanceUsdt, 25);
});

test('settleRealTradeProfitFuelOnServer charges strictly on new HWM profit across Real Spot & Futures', () => {
  let acc = createDefaultFuelLedgerAccount('trader@example.com');
  acc = creditFuelLedgerDeposit(acc, {
    txKey: 'BEP20:0x1',
    amountUsdt: 20,
    type: 'CREDIT_TX',
    note: 'Deposit',
  }).next;

  // Real Spot profit +$10 -> 10% fuel = $1.00 deducted (balance 19.00, HWM 10.00)
  const spotWin = settleRealTradeProfitFuelOnServer(acc, {
    tradeId: 'spot_1',
    botType: 'real_spot',
    pair: 'BTCUSDT',
    realizedPnlUsdt: 10,
    profitFuelRatePct: 10,
    isExemptFree: false,
  });
  assert.equal(spotWin.feeDeductedUsdt, 1);
  assert.equal(spotWin.next.fuelBalanceUsdt, 19);
  assert.equal(spotWin.next.highWaterMarkProfitUsdt, 10);

  // Replay same tradeId -> $0 charged
  const spotReplay = settleRealTradeProfitFuelOnServer(spotWin.next, {
    tradeId: 'spot_1',
    botType: 'real_spot',
    realizedPnlUsdt: 10,
    profitFuelRatePct: 10,
    isExemptFree: false,
  });
  assert.equal(spotReplay.settled, false);
  assert.equal(spotReplay.next.fuelBalanceUsdt, 19);

  // Real Futures loss -$4 -> $0 charged, total profit = 6, HWM stays 10
  const futLoss = settleRealTradeProfitFuelOnServer(spotWin.next, {
    tradeId: 'fut_loss_1',
    botType: 'real_futures',
    pair: 'ETHUSDT',
    realizedPnlUsdt: -4,
    profitFuelRatePct: 10,
    isExemptFree: false,
  });
  assert.equal(futLoss.feeDeductedUsdt, 0);
  assert.equal(futLoss.next.fuelBalanceUsdt, 19);
  assert.equal(futLoss.next.highWaterMarkProfitUsdt, 10);

  // Real Futures win +$14 -> total profit = 20, new peak above HWM(10) = +10 -> 10% = $1.00
  const futWin = settleRealTradeProfitFuelOnServer(futLoss.next, {
    tradeId: 'fut_win_2',
    botType: 'real_futures',
    pair: 'SOLUSDT',
    realizedPnlUsdt: 14,
    profitFuelRatePct: 10,
    isExemptFree: false,
  });
  assert.equal(futWin.feeDeductedUsdt, 1);
  assert.equal(futWin.next.fuelBalanceUsdt, 18);
  assert.equal(futWin.next.highWaterMarkProfitUsdt, 20);
  assert.equal(futWin.next.totalProfitFuelDeductedUsdt, 2);
});

test('exempt admin/free accounts incur $0 fee and weekly deduction respects trial expiry', () => {
  const adminAcc = createDefaultFuelLedgerAccount('pshende12@gmail.com');
  const adminWin = settleRealTradeProfitFuelOnServer(adminAcc, {
    tradeId: 'adm_1',
    botType: 'real_futures',
    realizedPnlUsdt: 500,
    profitFuelRatePct: 10,
    isExemptFree: true,
  });
  assert.equal(adminWin.feeDeductedUsdt, 0);
  assert.equal(adminWin.next.totalProfitFuelDeductedUsdt, 0);

  const nowMs = Date.UTC(2026, 11, 21);
  let userAcc = createDefaultFuelLedgerAccount('user@example.com');
  userAcc = creditFuelLedgerDeposit(userAcc, {
    txKey: 'TRC20:tx9',
    amountUsdt: 5,
    type: 'CREDIT_TX',
    note: 'Deposit',
  }).next;

  // Still inside trial -> $0 charged
  const inTrial = processServerWeeklyBaseFeeIfDue(userAcc, {
    weeklyFeeUsdt: 4,
    isExemptFree: false,
    trialEndsAtIso: new Date(nowMs + 86_400_000).toISOString(),
    nowMs,
  });
  assert.equal(inTrial.chargedNow, false);

  // Past trial -> $4 charged, remaining balance 1 < minFuel 2 -> blocked from new trades
  const pastTrial = processServerWeeklyBaseFeeIfDue(userAcc, {
    weeklyFeeUsdt: 4,
    isExemptFree: false,
    trialEndsAtIso: new Date(nowMs - 1000).toISOString(),
    nowMs,
  });
  assert.equal(pastTrial.chargedNow, true);
  assert.equal(pastTrial.feeDeductedUsdt, 4);
  assert.equal(pastTrial.next.fuelBalanceUsdt, 1);

  const gate = canDeployNewRealTradesFromServerLedger(pastTrial.next, {
    isExemptFree: false,
    inFreeTrial: false,
    minFuelBalanceUsdt: 2,
    profitFuelRatePct: 10,
    weeklyFeeUsdt: 4,
  });
  assert.equal(gate.allowed, false);
});
