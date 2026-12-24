import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BINANCE_BOT_PROFIT_FUEL_PCT,
  BINANCE_BOT_TRIAL_DAYS,
  BINANCE_BOT_WEEKLY_BASE_USD,
  BINANCE_BOT_WEEKLY_BASE_USDT,
  cancelBinanceBotAutoDeduct,
  DEFAULT_BINANCE_BOT_SUBSCRIPTION,
  evaluateBinanceBotAccess,
  processWeeklyAutoDeductIfDue,
  sanitizeBinanceBotBillingConfig,
  settleProfitFuelHighWaterMark,
  startBinanceBotTrial,
  topUpBinanceBotFuel,
} from './binanceBotBilling';

test('default subscription starts locked and requires valid email, payer ref, and hybrid mandate consent', () => {
  const lockedAccess = evaluateBinanceBotAccess(DEFAULT_BINANCE_BOT_SUBSCRIPTION);
  assert.equal(lockedAccess.hasAccess, false);
  assert.equal(lockedAccess.canDeployNewTrades, false);
  assert.equal(lockedAccess.status, 'locked');

  const noConsent = startBinanceBotTrial({
    email: 'trader@gmail.com',
    billingCurrency: 'USDT',
    payerAccountRef: 'binance_uid_9921',
    autoDeductAuthorized: false,
  });
  assert.equal(noConsent.ok, false);

  const badEmail = startBinanceBotTrial({
    email: 'not-an-email',
    billingCurrency: 'USD',
    payerAccountRef: 'Visa-4242',
    autoDeductAuthorized: true,
  });
  assert.equal(badEmail.ok, false);
});

test('startBinanceBotTrial grants 15-day free trial ($0 base, 0% profit fuel) with optional prepaid Fuel deposit', () => {
  const day0Ms = Date.UTC(2026, 11, 5, 12, 0, 0);
  const res = startBinanceBotTrial({
    email: 'pro.trader@gmail.com',
    billingCurrency: 'USDT',
    payerAccountRef: 'BPAY_884210',
    autoDeductAuthorized: true,
    initialFuelDeposit: 25,
    startingEquity: 10000,
    nowMs: day0Ms,
  });

  assert.equal(res.ok, true);
  const sub = res.subscription!;
  assert.equal(sub.billingModel, 'hybrid_base_plus_hwm_fuel');
  assert.equal(sub.status, 'trial');
  assert.equal(sub.weeklyRateAmount, BINANCE_BOT_WEEKLY_BASE_USDT);
  assert.equal(sub.profitFuelRatePct, BINANCE_BOT_PROFIT_FUEL_PCT);
  assert.equal(sub.fuelBalance, 25);
  assert.equal(sub.highWaterMarkEquity, 10000);
  assert.equal(sub.totalBilledAmount, 0);
  assert.equal(sub.trialEndsAtIso, '2026-12-20T12:00:00.000Z');
  assert.equal(sub.invoices.length, 2); // FUEL_TOPUP + TRIAL_START

  // Trial profits raise HWM freely with 0% profit fuel deducted!
  const trialProfit = settleProfitFuelHighWaterMark(sub, 10400, day0Ms + 3 * 86_400_000);
  assert.equal(trialProfit.feeDeducted, 0);
  assert.equal(trialProfit.next.fuelBalance, 25);
  assert.equal(trialProfit.next.highWaterMarkEquity, 10400);

  const accessDay1 = evaluateBinanceBotAccess(sub, day0Ms + 86_400_000);
  assert.equal(accessDay1.hasAccess, true);
  assert.equal(accessDay1.daysRemainingInTrial, BINANCE_BOT_TRIAL_DAYS - 1);
});

test('Day-15 auto-deducts $4/week base fee and 10% HWM Profit Fuel charges ONLY on new net profit peaks (0% on losses)', () => {
  const day0Ms = Date.UTC(2026, 11, 5, 12, 0, 0);
  const { subscription } = startBinanceBotTrial({
    email: 'hybrid.pro@gmail.com',
    billingCurrency: 'USD',
    payerAccountRef: 'Mastercard-8821',
    autoDeductAuthorized: true,
    initialFuelDeposit: 50,
    startingEquity: 10000,
    nowMs: day0Ms,
  });

  // Day 15: transitions to active_weekly, bills $4 USD base fee, anchors HWM at 10200 (trial gain untouched)
  const day15Ms = day0Ms + 15 * 86_400_000;
  const day15 = processWeeklyAutoDeductIfDue(subscription!, day15Ms, 10200);
  assert.equal(day15.billedNow, true);
  assert.equal(day15.next.status, 'active_weekly');
  assert.equal(day15.next.totalBaseFeesBilled, BINANCE_BOT_WEEKLY_BASE_USD);
  assert.equal(day15.next.highWaterMarkEquity, 10200);

  // Day 16: bot makes +$300 net new profit above HWM (10200 -> 10500) -> 10% = $30 Fuel deducted!
  const settle1 = settleProfitFuelHighWaterMark(day15.next, 10500, day15Ms + 86_400_000);
  assert.equal(settle1.feeDeducted, 30);
  assert.equal(settle1.next.fuelBalance, 20);
  assert.equal(settle1.next.highWaterMarkEquity, 10500);
  assert.equal(settle1.next.totalProfitFuelDeducted, 30);
  assert.equal(settle1.next.totalBilledAmount, 34); // $4 base + $30 HWM profit fuel
  assert.equal(settle1.next.invoices[0].type, 'PROFIT_FUEL_HWM');

  // Day 17: bot has a drawdown (10500 -> 10300) -> 0% profit fuel charged!
  const settleLoss = settleProfitFuelHighWaterMark(settle1.next, 10300, day15Ms + 2 * 86_400_000);
  assert.equal(settleLoss.feeDeducted, 0);
  assert.equal(settleLoss.next.fuelBalance, 20);
  assert.equal(settleLoss.next.highWaterMarkEquity, 10500);

  // Day 18: bot recovers back to 10480 (still below 10500 HWM) -> 0% profit fuel charged!
  const settleRecovery = settleProfitFuelHighWaterMark(
    settleLoss.next,
    10480,
    day15Ms + 3 * 86_400_000
  );
  assert.equal(settleRecovery.feeDeducted, 0);
  assert.equal(settleRecovery.next.fuelBalance, 20);

  // Day 19: bot breaks above 10500 HWM to 10600 (+$100 new peak) -> 10% = $10 Fuel deducted!
  const settleNewPeak = settleProfitFuelHighWaterMark(
    settleRecovery.next,
    10600,
    day15Ms + 4 * 86_400_000
  );
  assert.equal(settleNewPeak.feeDeducted, 10);
  assert.equal(settleNewPeak.next.fuelBalance, 10);
  assert.equal(settleNewPeak.next.highWaterMarkEquity, 10600);
});

test('topUpBinanceBotFuel validates bounds, credits balance, and unblocks low-fuel guardrail', () => {
  const day0Ms = Date.UTC(2026, 11, 5, 12, 0, 0);
  const { subscription } = startBinanceBotTrial({
    email: 'fuel.test@gmail.com',
    billingCurrency: 'USDT',
    payerAccountRef: 'UID_9911',
    autoDeductAuthorized: true,
    initialFuelDeposit: 0,
    nowMs: day0Ms,
  });

  // Advance to active_weekly with 0 fuel -> canDeployNewTrades should be false (low fuel warning)
  const active = processWeeklyAutoDeductIfDue(subscription!, day0Ms + 15 * 86_400_000).next;
  const lowAccess = evaluateBinanceBotAccess(active, day0Ms + 15 * 86_400_000);
  assert.equal(lowAccess.hasAccess, true);
  assert.equal(lowAccess.fuelLowWarning, true);
  assert.equal(lowAccess.canDeployNewTrades, false);

  // Invalid tiny top-up rejected
  const badTopup = topUpBinanceBotFuel(active, 1);
  assert.equal(badTopup.ok, false);

  // Valid $25 top-up clears warning & enables new trades
  const goodTopup = topUpBinanceBotFuel(active, 25, day0Ms + 16 * 86_400_000);
  assert.equal(goodTopup.ok, true);
  assert.equal(goodTopup.next.fuelBalance, 25);
  assert.equal(evaluateBinanceBotAccess(goodTopup.next, day0Ms + 16 * 86_400_000).canDeployNewTrades, true);
});

test('cancelBinanceBotAutoDeduct prevents Day-15 base charge and expires cleanly at trial end', () => {
  const day0Ms = Date.UTC(2026, 11, 5, 12, 0, 0);
  const { subscription } = startBinanceBotTrial({
    email: 'cancel.test@gmail.com',
    billingCurrency: 'USDT',
    payerAccountRef: 'UID_12345',
    autoDeductAuthorized: true,
    nowMs: day0Ms,
  });

  const cancelled = cancelBinanceBotAutoDeduct(subscription!);
  assert.equal(cancelled.status, 'cancelled_pending_expiry');
  assert.equal(cancelled.autoDeductAuthorized, false);

  const afterEnd = processWeeklyAutoDeductIfDue(cancelled, day0Ms + 16 * 86_400_000);
  assert.equal(afterEnd.billedNow, false);
  assert.equal(afterEnd.next.status, 'expired');
  assert.equal(afterEnd.next.totalBilledAmount, 0);
});

test('sanitizeBinanceBotBillingConfig exposes Hybrid $4/wk + 10% HWM Fuel parameters safely', () => {
  const safe = sanitizeBinanceBotBillingConfig({
    usdCheckoutUrl: 'https://buy.stripe.com/weekly_4usd_hybrid_trial15',
    usdtAutopayUrl: 'javascript:alert(1)',
    usdtMerchantWallet: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
    usdtNetwork: 'TRC20',
  });
  assert.equal(safe.billingModel, 'hybrid_base_plus_hwm_fuel');
  assert.equal(safe.weeklyPriceUsd, 4);
  assert.equal(safe.profitFuelRatePct, 10);
  assert.equal(safe.usdWeeklyCheckoutConfigured, true);
  assert.equal(safe.usdtAutopayConfigured, false);
});

test('validateAdminBotPricing allows admin to adjust weekly $ base and Profit % freely within safe bounds', async () => {
  const {
    validateAdminBotPricing,
    syncSubscriptionWithAdminPricing,
    formatAdminPricingSummary,
  } = await import('./binanceBotBilling');

  const invalid = validateAdminBotPricing({
    trialDays: -5,
    weeklyBaseUsd: 900,
    weeklyBaseUsdt: -1,
    profitFuelRatePct: 80,
    minFuelBalance: 200,
  });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.length, 5);

  // Admin switches to Custom Higher Rate: $7/wk + 18% Profit Fuel
  const custom = validateAdminBotPricing({
    trialDays: 7,
    weeklyBaseUsd: 7,
    weeklyBaseUsdt: 7,
    profitFuelRatePct: 18,
    minFuelBalance: 5,
  });
  assert.equal(custom.valid, true);
  const pricing = custom.sanitized!;
  assert.equal(formatAdminPricingSummary(pricing, 'USD'), '$7/wk + 18% HWM Fuel');

  const day0Ms = Date.UTC(2026, 11, 5, 12, 0, 0);
  const started = startBinanceBotTrial({
    email: 'custom.rate@gmail.com',
    billingCurrency: 'USDT',
    payerAccountRef: 'BPAY_777',
    autoDeductAuthorized: true,
    initialFuelDeposit: 100,
    startingEquity: 10000,
    pricing,
    nowMs: day0Ms,
  });
  assert.equal(started.ok, true);
  assert.equal(started.subscription!.weeklyRateAmount, 7);
  assert.equal(started.subscription!.profitFuelRatePct, 18);

  // Advance past 7-day trial -> bills 7 USDT base, then 18% HWM profit fuel on +$500 profit = 90 USDT
  const active = processWeeklyAutoDeductIfDue(
    started.subscription!,
    day0Ms + 7 * 86_400_000,
    10000,
    pricing
  ).next;
  assert.equal(active.totalBaseFeesBilled, 7);

  const settled = settleProfitFuelHighWaterMark(
    active,
    10500,
    day0Ms + 8 * 86_400_000,
    pricing
  );
  assert.equal(settled.feeDeducted, 90);
  assert.equal(settled.next.fuelBalance, 10);

  // Admin lowers Profit Fuel % to 0% (Pure Fixed Mode) -> synced subscription charges 0% fuel
  const fixedOnly = validateAdminBotPricing({
    trialDays: 15,
    weeklyBaseUsd: 12,
    weeklyBaseUsdt: 12,
    profitFuelRatePct: 0,
    minFuelBalance: 0,
  }).sanitized!;
  const synced = syncSubscriptionWithAdminPricing(settled.next, fixedOnly);
  assert.equal(synced.weeklyRateAmount, 12);
  assert.equal(synced.profitFuelRatePct, 0);
  const settledZeroFuel = settleProfitFuelHighWaterMark(
    synced,
    11000,
    day0Ms + 9 * 86_400_000,
    fixedOnly
  );
  assert.equal(settledZeroFuel.feeDeducted, 0);
});

test('validateAdminBotPricing allows admin to adjust weekly $ base and Profit % freely within safe bounds', async () => {
  const {
    validateAdminBotPricing,
    syncSubscriptionWithAdminPricing,
    formatAdminPricingSummary,
  } = await import('./binanceBotBilling');

  const invalid = validateAdminBotPricing({
    trialDays: -5,
    weeklyBaseUsd: 900,
    weeklyBaseUsdt: -1,
    profitFuelRatePct: 80,
    minFuelBalance: 200,
  });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.length, 5);

  // Admin switches to Custom Higher Rate: $7/wk + 18% Profit Fuel
  const custom = validateAdminBotPricing({
    trialDays: 7,
    weeklyBaseUsd: 7,
    weeklyBaseUsdt: 7,
    profitFuelRatePct: 18,
    minFuelBalance: 5,
  });
  assert.equal(custom.valid, true);
  const pricing = custom.sanitized!;
  assert.equal(formatAdminPricingSummary(pricing, 'USD'), '$7/wk + 18% HWM Fuel');

  const day0Ms = Date.UTC(2026, 11, 5, 12, 0, 0);
  const started = startBinanceBotTrial({
    email: 'custom.rate@gmail.com',
    billingCurrency: 'USDT',
    payerAccountRef: 'BPAY_777',
    autoDeductAuthorized: true,
    initialFuelDeposit: 100,
    startingEquity: 10000,
    pricing,
    nowMs: day0Ms,
  });
  assert.equal(started.ok, true);
  assert.equal(started.subscription!.weeklyRateAmount, 7);
  assert.equal(started.subscription!.profitFuelRatePct, 18);

  // Advance past 7-day trial -> bills 7 USDT base, then 18% HWM profit fuel on +$500 profit = 90 USDT
  const active = processWeeklyAutoDeductIfDue(
    started.subscription!,
    day0Ms + 7 * 86_400_000,
    10000,
    pricing
  ).next;
  assert.equal(active.totalBaseFeesBilled, 7);

  const settled = settleProfitFuelHighWaterMark(
    active,
    10500,
    day0Ms + 8 * 86_400_000,
    pricing
  );
  assert.equal(settled.feeDeducted, 90);
  assert.equal(settled.next.fuelBalance, 10);

  // Admin lowers Profit Fuel % to 0% (Pure Fixed Mode) -> synced subscription charges 0% fuel
  const fixedOnly = validateAdminBotPricing({
    trialDays: 15,
    weeklyBaseUsd: 12,
    weeklyBaseUsdt: 12,
    profitFuelRatePct: 0,
    minFuelBalance: 0,
  }).sanitized!;
  const synced = syncSubscriptionWithAdminPricing(settled.next, fixedOnly);
  assert.equal(synced.weeklyRateAmount, 12);
  assert.equal(synced.profitFuelRatePct, 0);
  const settledZeroFuel = settleProfitFuelHighWaterMark(
    synced,
    11000,
    day0Ms + 9 * 86_400_000,
    fixedOnly
  );
  assert.equal(settledZeroFuel.feeDeducted, 0);
});
