import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADMIN_BOT_PRICING,
} from './binanceBotBilling.ts';
import {
  computeManagedTradePnl,
  evaluateManagedPositionExit,
  floorQtyToStep,
  resolveManagedAccountBilling,
  sanitizeManagedAccountConfig,
  toPublicManagedAccountSummary,
  type ManagedBinanceAccountRecord,
} from './managedBinanceAccounts.ts';

test('sanitizeManagedAccountConfig validates email, sizes, leverage, TP/SL, and custom rates', () => {
  const badEmail = sanitizeManagedAccountConfig({ email: 'not-an-email' });
  assert.equal(badEmail.valid, false);

  const badLev = sanitizeManagedAccountConfig({
    email: 'trader@example.com',
    futuresLeverage: 25,
  });
  assert.equal(badLev.valid, false);

  const badSpot = sanitizeManagedAccountConfig({
    email: 'trader@example.com',
    spotOrderUsdt: 2,
  });
  assert.equal(badSpot.valid, false);

  const good = sanitizeManagedAccountConfig({
    label: 'Rahul Binance',
    email: 'Rahul@Example.com',
    spotEnabled: true,
    futuresEnabled: true,
    autoTradeEnabled: true,
    spotOrderUsdt: 25,
    futuresMarginUsdt: 15,
    futuresLeverage: 3,
    tpPct: 2.5,
    slPct: 1.5,
    maxOpenPositions: 2,
    pairs: ['btcusdt', 'ETHUSDT', 'BAD', 'solusdt'],
    billingMode: 'custom',
    customWeeklyBaseUsdt: 5,
    customProfitFuelRatePct: 12,
    customMinFuelBalanceUsdt: 3,
  });
  assert.equal(good.valid, true);
  assert.equal(good.value?.email, 'rahul@example.com');
  assert.deepEqual(good.value?.pairs, ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
  assert.equal(good.value?.billingMode, 'custom');
  assert.equal(good.value?.customProfitFuelRatePct, 12);
});

test('resolveManagedAccountBilling handles free, standard_plan trial/post-trial, and custom modes', () => {
  const now = Date.parse('2026-12-21T00:00:00.000Z');
  const futureTrial = '2026-12-30T00:00:00.000Z';
  const pastTrial = '2026-12-01T00:00:00.000Z';

  const freeBilling = resolveManagedAccountBilling(
    {
      billingMode: 'free',
      customWeeklyBaseUsdt: 10,
      customProfitFuelRatePct: 20,
      customMinFuelBalanceUsdt: 5,
    },
    DEFAULT_ADMIN_BOT_PRICING,
    pastTrial,
    now
  );
  assert.equal(freeBilling.isExemptFree, true);
  assert.equal(freeBilling.weeklyBaseUsdt, 0);
  assert.equal(freeBilling.profitFuelRatePct, 0);

  const inTrial = resolveManagedAccountBilling(
    {
      billingMode: 'standard_plan',
      customWeeklyBaseUsdt: 0,
      customProfitFuelRatePct: 0,
      customMinFuelBalanceUsdt: 0,
    },
    DEFAULT_ADMIN_BOT_PRICING,
    futureTrial,
    now
  );
  assert.equal(inTrial.inFreeTrial, true);
  assert.equal(inTrial.isExemptFree, false);

  const afterTrial = resolveManagedAccountBilling(
    {
      billingMode: 'standard_plan',
      customWeeklyBaseUsdt: 0,
      customProfitFuelRatePct: 0,
      customMinFuelBalanceUsdt: 0,
    },
    DEFAULT_ADMIN_BOT_PRICING,
    pastTrial,
    now
  );
  assert.equal(afterTrial.inFreeTrial, false);
  assert.equal(afterTrial.profitFuelRatePct, DEFAULT_ADMIN_BOT_PRICING.profitFuelRatePct);

  const customInTrial = resolveManagedAccountBilling(
    {
      billingMode: 'custom',
      includeFreeTrial: true,
      customWeeklyBaseUsdt: 6,
      customProfitFuelRatePct: 12,
      customMinFuelBalanceUsdt: 3,
    },
    DEFAULT_ADMIN_BOT_PRICING,
    futureTrial,
    now
  );
  assert.equal(customInTrial.inFreeTrial, true);
  assert.equal(customInTrial.isExemptFree, false);
  assert.ok(customInTrial.planLabel.includes('15d Free Trial'));

  const customAfterTrial = resolveManagedAccountBilling(
    {
      billingMode: 'custom',
      includeFreeTrial: true,
      customWeeklyBaseUsdt: 6,
      customProfitFuelRatePct: 12,
      customMinFuelBalanceUsdt: 3,
    },
    DEFAULT_ADMIN_BOT_PRICING,
    pastTrial,
    now
  );
  assert.equal(customAfterTrial.inFreeTrial, false);
  assert.equal(customAfterTrial.weeklyBaseUsdt, 6);
  assert.equal(customAfterTrial.profitFuelRatePct, 12);

  const customNoTrial = resolveManagedAccountBilling(
    {
      billingMode: 'custom',
      includeFreeTrial: false,
      customWeeklyBaseUsdt: 6,
      customProfitFuelRatePct: 12,
      customMinFuelBalanceUsdt: 3,
    },
    DEFAULT_ADMIN_BOT_PRICING,
    futureTrial,
    now
  );
  assert.equal(customNoTrial.inFreeTrial, false);
  assert.equal(customNoTrial.trialEndsAtIso, null);

  const customFree = resolveManagedAccountBilling(
    {
      billingMode: 'custom',
      customWeeklyBaseUsdt: 0,
      customProfitFuelRatePct: 0,
      customMinFuelBalanceUsdt: 0,
    },
    DEFAULT_ADMIN_BOT_PRICING,
    pastTrial,
    now
  );
  assert.equal(customFree.isExemptFree, true);
});

test('floorQtyToStep rounds down strictly according to Binance stepSize', () => {
  assert.deepEqual(floorQtyToStep(0.00199, '0.001'), { qty: 0.001, qtyStr: '0.001' });
  assert.deepEqual(floorQtyToStep(12.89, '1'), { qty: 12, qtyStr: '12' });
  assert.deepEqual(floorQtyToStep(0.4567, '0.01'), { qty: 0.45, qtyStr: '0.45' });
  assert.deepEqual(floorQtyToStep(-5, '0.01'), { qty: 0, qtyStr: '0' });
});

test('evaluateManagedPositionExit handles Spot BUY, Futures LONG/SHORT TP & SL accurately', () => {
  const spotTp = evaluateManagedPositionExit(
    { market: 'spot', side: 'BUY', entryPrice: 100, qty: 1, leverage: 1, tpPct: 2, slPct: 1.5 },
    102.5
  );
  assert.equal(spotTp.shouldExit, true);
  assert.ok(spotTp.reason.startsWith('TP Hit'));

  const shortTp = evaluateManagedPositionExit(
    { market: 'futures', side: 'SHORT', entryPrice: 100, qty: 1, leverage: 3, tpPct: 3, slPct: 2 },
    98.8
  );
  assert.equal(shortTp.shouldExit, true);
  assert.ok(shortTp.reason.startsWith('TP Hit'));

  const longSl = evaluateManagedPositionExit(
    { market: 'futures', side: 'LONG', entryPrice: 100, qty: 1, leverage: 5, tpPct: 5, slPct: 2.5 },
    99.4
  );
  assert.equal(longSl.shouldExit, true);
  assert.ok(longSl.reason.startsWith('SL Hit'));

  const hold = evaluateManagedPositionExit(
    { market: 'spot', side: 'BUY', entryPrice: 100, qty: 1, leverage: 1, tpPct: 3, slPct: 2 },
    100.5
  );
  assert.equal(hold.shouldExit, false);

  const pnl = computeManagedTradePnl({
    side: 'SHORT',
    entryPrice: 100,
    exitPrice: 95,
    qty: 2,
    feeRatePerSide: 0.0005,
  });
  assert.ok(pnl.grossPnlUsdt === 10);
  assert.ok(pnl.netPnlUsdt < 10 && pnl.netPnlUsdt > 9.8);
});

test('toPublicManagedAccountSummary strictly strips encrypted secret fields', () => {
  const record: ManagedBinanceAccountRecord = {
    id: 'mba_test',
    label: 'Friend Test',
    email: 'friend@example.com',
    env: 'live_global',
    encrypted: {
      userId: 'managed:mba_test',
      env: 'live_global',
      label: 'Friend Test',
      apiKeyMasked: 'ABCD••••••••WXYZ',
      ivHex: 'secret-iv-hex',
      authTagHex: 'secret-tag-hex',
      ciphertextHex: 'super-secret-ciphertext',
      spotTradingEnabled: true,
      futuresEnabled: true,
      withdrawalsDisabled: true,
      verifiedWithBinance: true,
      updatedAtIso: '2026-12-21T00:00:00.000Z',
    },
    spotEnabled: true,
    futuresEnabled: true,
    autoTradeEnabled: false,
    spotOrderUsdt: 15,
    futuresMarginUsdt: 10,
    futuresLeverage: 3,
    tpPct: 2.2,
    slPct: 1.5,
    maxOpenPositions: 2,
    pairs: ['BTCUSDT'],
    billingMode: 'standard_plan',
    customWeeklyBaseUsdt: 4,
    customProfitFuelRatePct: 10,
    customMinFuelBalanceUsdt: 2,
    cachedSpotUsdt: 100,
    cachedFuturesUsdt: 50,
    lastBalanceCheckAtIso: null,
    lastTickAtIso: null,
    lastTickStatus: 'Ready',
    lastError: null,
    openPositions: [],
    recentTrades: [],
    createdAtIso: '2026-12-21T00:00:00.000Z',
    updatedAtIso: '2026-12-21T00:00:00.000Z',
    createdBy: 'pshende12@gmail.com',
  };

  const summary = toPublicManagedAccountSummary({
    record,
    billing: resolveManagedAccountBilling(record, DEFAULT_ADMIN_BOT_PRICING, null),
    fuelBalanceUsdt: 25,
    totalProfitFuelDeductedUsdt: 4.2,
    totalBaseFeesDeductedUsdt: 4,
    realizedSpotProfitUsdt: 18,
    realizedFuturesProfitUsdt: 24,
    canDeployNewRealTrades: true,
    deployBlockReason: null,
    persistentMasterKeyConfigured: true,
  });

  const serialized = JSON.stringify(summary);
  assert.ok(!serialized.includes('secret-iv-hex'));
  assert.ok(!serialized.includes('secret-tag-hex'));
  assert.ok(!serialized.includes('super-secret-ciphertext'));
  assert.equal(summary.apiKeyMasked, 'ABCD••••••••WXYZ');
});

test('buildManagedUserStatementCsv exports trades and fuel ledger while neutralizing formula cells', async () => {
  const { buildManagedUserStatementCsv } = await import('./managedBinanceAccounts.ts');
  const csv = buildManagedUserStatementCsv({
    accountName: '=HYPERLINK("evil")',
    email: 'rahul@example.com',
    trades: [
      {
        id: 't1',
        market: 'futures',
        symbol: 'BTCUSDT',
        side: 'LONG',
        qty: 0.01,
        entryPrice: 60000,
        exitPrice: 62000,
        leverage: 3,
        grossPnlUsdt: 20,
        estimatedFeeUsdt: 0.61,
        netPnlUsdt: 19.39,
        pnlPct: 9.7,
        fuelDeductedUsdt: 1.94,
        reason: 'TP Hit (+9.70% >= +3%)',
        openedAtIso: '2026-12-21T00:00:00.000Z',
        closedAtIso: '2026-12-21T01:00:00.000Z',
        binanceOrderId: '123456',
      },
    ],
    fuelEntries: [
      {
        atIso: '2026-12-21T01:00:00.000Z',
        type: 'DEDUCT_PROFIT_FUEL',
        amountUsdt: -1.94,
        balanceAfterUsdt: 23.06,
        note: '10% HWM Profit Fuel',
        referenceId: 'mba_1',
      },
    ],
  });

  assert.ok(csv.includes('TRADE (=HYPERLINK'));
  assert.ok(csv.includes('BTCUSDT #123456'));
  assert.ok(csv.includes('FUEL (rahul@example.com)'));
  assert.ok(csv.includes("'-1.94"));
  assert.ok(csv.includes('10% HWM Profit Fuel'));
});

