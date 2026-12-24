import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachLast24hStatsToDigest,
  buildAdminDaily6PmNotificationItem,
  buildAdminDailyLearningDigest,
  buildHourlyBinanceStudySnapshot,
  buildLast24hBotStatsSummary,
  buildLearnedPairAdjustments,
  classifyHourlyBinanceCoinFlow,
  formatNextDaily6PmScheduleLabel,
  getLocalDateKey,
  shouldDeliverDaily6PmAdminReport,
  toArchivedAdminLearningDay,
  verifyPreviousHourlyStudy,
  type RawHourlyBinanceCoinInput,
} from './binanceHourlyStudyEngine';

const sampleCoinsHour1: RawHourlyBinanceCoinInput[] = [
  {
    pair: 'BTCUSDT',
    price: 92000,
    priceChange1hPct: 0.95,
    priceChange24hPct: 2.8,
    quoteVolume24hUsdt: 18_500_000_000,
    fundingRatePct: 0.008,
    openInterestDelta1hPct: 1.9,
    topTraderLongPct: 61.5,
    topTraderLongDelta1hPct: 1.4,
    retailLongPct: 54.0,
    takerBuySellRatio: 1.24,
    wickVolatilityPct: 0.72,
  },
  {
    pair: 'ANTUSDT',
    price: 120.0,
    priceChange1hPct: 0.45,
    priceChange24hPct: 6.2,
    quoteVolume24hUsdt: 280_000_000,
    fundingRatePct: -0.042,
    openInterestDelta1hPct: 1.2,
    topTraderLongPct: 58.2,
    topTraderLongDelta1hPct: 0.9,
    retailLongPct: 39.0,
    takerBuySellRatio: 1.15,
    wickVolatilityPct: 0.85,
  },
  {
    pair: 'SOLUSDT',
    price: 210.0,
    priceChange1hPct: 0.85,
    priceChange24hPct: 1.4,
    quoteVolume24hUsdt: 3_400_000_000,
    fundingRatePct: 0.01,
    openInterestDelta1hPct: -1.45,
    topTraderLongPct: 49.0,
    topTraderLongDelta1hPct: -0.3,
    retailLongPct: 58.0,
    takerBuySellRatio: 0.98,
    wickVolatilityPct: 0.9,
  },
  {
    pair: 'DOGEUSDT',
    price: 0.32,
    priceChange1hPct: -1.1,
    priceChange24hPct: -4.2,
    quoteVolume24hUsdt: 1_900_000_000,
    fundingRatePct: 0.048,
    openInterestDelta1hPct: 1.5,
    topTraderLongPct: 43.0,
    topTraderLongDelta1hPct: -1.6,
    retailLongPct: 66.5,
    takerBuySellRatio: 0.82,
    wickVolatilityPct: 1.1,
  },
];

test('classifyHourlyBinanceCoinFlow identifies whale accumulation, funding carry squeeze, crowded long flush, and short-covering traps', () => {
  const btc = classifyHourlyBinanceCoinFlow(sampleCoinsHour1[0]);
  assert.equal(btc.pattern, 'WHALE_LONG_ACCUMULATION');
  assert.equal(btc.predictedDirection, 'LONG');
  assert.ok(btc.scoreAdjustment > 0);

  const ant = classifyHourlyBinanceCoinFlow(sampleCoinsHour1[1]);
  assert.equal(ant.pattern, 'FUNDING_CARRY_SHORT_SQUEEZE');
  assert.equal(ant.predictedDirection, 'LONG');
  assert.equal(ant.scoreAdjustment, 8);

  const sol = classifyHourlyBinanceCoinFlow(sampleCoinsHour1[2]);
  assert.equal(sol.pattern, 'SHORT_COVERING_BOUNCE');
  assert.equal(sol.predictedDirection, 'NEUTRAL');
  assert.ok(sol.scoreAdjustment < 0);

  const doge = classifyHourlyBinanceCoinFlow(sampleCoinsHour1[3]);
  assert.equal(doge.pattern, 'FUNDING_CARRY_LONG_FLUSH');
  assert.equal(doge.predictedDirection, 'SHORT');
  assert.ok(doge.scoreAdjustment > 0);
});

test('classifyHourlyBinanceCoinFlow detects liquidation flush and choppy whipsaw stop-hunts', () => {
  const flush = classifyHourlyBinanceCoinFlow({
    pair: 'XRPUSDT',
    price: 2.1,
    priceChange1hPct: -1.8,
    priceChange24hPct: -5.2,
    quoteVolume24hUsdt: 2_100_000_000,
    fundingRatePct: 0.005,
    openInterestDelta1hPct: -2.2,
    topTraderLongPct: 48,
    topTraderLongDelta1hPct: -0.4,
    retailLongPct: 56,
    takerBuySellRatio: 0.88,
    wickVolatilityPct: 1.4,
  });
  assert.equal(flush.pattern, 'LONG_LIQUIDATION_FLUSH');
  assert.equal(flush.predictedDirection, 'NEUTRAL');

  const chop = classifyHourlyBinanceCoinFlow({
    pair: 'ADAUSDT',
    price: 0.95,
    priceChange1hPct: 0.12,
    priceChange24hPct: 0.3,
    quoteVolume24hUsdt: 800_000_000,
    fundingRatePct: 0.009,
    openInterestDelta1hPct: 0.1,
    topTraderLongPct: 50.5,
    topTraderLongDelta1hPct: 0.0,
    retailLongPct: 52.0,
    takerBuySellRatio: 1.0,
    wickVolatilityPct: 2.15,
  });
  assert.equal(chop.pattern, 'CHOPPY_WHIPSAW_TRAP');
  assert.equal(chop.scoreAdjustment, -7);
});

test('verifyPreviousHourlyStudy scores 1h follow-through wins & losses accurately', () => {
  const snap1 = buildHourlyBinanceStudySnapshot({
    rawCoins: sampleCoinsHour1,
    scannedAtIso: '2026-12-15T10:00:00.000Z',
    trigger: 'scheduled_1h',
    source: 'binance_futures_live',
  });

  // Hour 2: BTC rose (+1.1% -> WIN), ANT rose (+1.5% -> WIN), DOGE dropped (-1.6% -> SHORT WIN)
  const hour2Coins = sampleCoinsHour1.map((c) => {
    if (c.pair === 'BTCUSDT') return { ...c, price: 93012 };
    if (c.pair === 'ANTUSDT') return { ...c, price: 121.8 };
    if (c.pair === 'DOGEUSDT') return { ...c, price: 0.3148 };
    return c;
  });

  const snap2 = buildHourlyBinanceStudySnapshot({
    rawCoins: hour2Coins,
    scannedAtIso: '2026-12-15T11:00:00.000Z',
    trigger: 'scheduled_1h',
    source: 'binance_futures_live',
    previousSnapshot: snap1,
  });

  assert.ok(snap2.verificationOfPreviousHour);
  assert.equal(snap2.verificationOfPreviousHour!.checkedCount, 3);
  assert.equal(snap2.verificationOfPreviousHour!.confirmedWins, 3);
  assert.equal(snap2.verificationOfPreviousHour!.falseSignals, 0);
  assert.equal(snap2.verificationOfPreviousHour!.accuracyPct, 100);

  const directCheck = verifyPreviousHourlyStudy(snap1, snap2.coinsStudied);
  assert.equal(directCheck?.confirmedWins, 3);
});

test('buildAdminDailyLearningDigest produces all 3 required Admin pillars and pair adjustments', () => {
  const snap1 = buildHourlyBinanceStudySnapshot({
    rawCoins: sampleCoinsHour1,
    scannedAtIso: '2026-12-15T10:00:00.000Z',
    trigger: 'scheduled_1h',
    source: 'binance_futures_live',
  });
  const snap2 = buildHourlyBinanceStudySnapshot({
    rawCoins: sampleCoinsHour1.map((c) =>
      c.pair === 'BTCUSDT' ? { ...c, price: 93100 } : c.pair === 'ANTUSDT' ? { ...c, price: 122.4 } : c
    ),
    scannedAtIso: '2026-12-15T11:00:00.000Z',
    trigger: 'scheduled_1h',
    source: 'binance_futures_live',
    previousSnapshot: snap1,
  });

  const digest = buildAdminDailyLearningDigest({
    snapshots: [snap1, snap2],
    nowIso: '2026-12-15T11:05:00.000Z',
  });

  assert.equal(digest.dateKey, '2026-12-15');
  assert.equal(digest.totalScansToday, 2);
  assert.equal(digest.recommendedMaxLeverage, 4);
  assert.ok(digest.whatWasLearned.length >= 3, 'Must report Aaj Kya Sikhe bullets');
  assert.ok(digest.expectedImpact.length >= 3, 'Must report Us Se Kya Hoga bullets');
  assert.ok(digest.precautionsTaken.length >= 3, 'Must report Kya Savdhani Liya Jayega bullets');
  assert.ok(digest.plainTextBrief.includes('1. AAJ KYA SIKHE'));
  assert.ok(digest.plainTextBrief.includes('2. US SE KYA HOGA'));
  assert.ok(digest.plainTextBrief.includes('3. KYA SAVDHANI LIYA JAYEGA'));
  assert.ok(digest.trapCoinsToAvoid.includes('SOL'));

  const adjustments = buildLearnedPairAdjustments(snap2);
  assert.equal(adjustments.SOLUSDT.blockChasing, true);
  assert.equal(adjustments.ANTUSDT.scoreDelta, 8);

  const archived = toArchivedAdminLearningDay(digest);
  assert.equal(archived.dateKey, '2026-12-15');
  assert.ok(archived.whatWasLearnedSummary.length > 0);
  assert.ok(archived.precautionsSummary.length > 0);
});

test('buildLast24hBotStatsSummary accurately aggregates rolling 24h profit trades, loss trades, total net profit, fees, and best/worst trades', () => {
  const nowIso = '2026-12-15T12:00:00.000Z';
  const stats = buildLast24hBotStatsSummary({
    nowIso,
    realFuturesRecords: [
      {
        pair: 'BTCUSDT',
        side: 'LONG',
        status: 'CLOSED',
        netPnlUsdt: 42.5,
        feeUsdt: 0.85,
        roiPct: 8.4,
        closedAtIso: '2026-12-15T09:00:00.000Z',
      },
      {
        pair: 'ETHUSDT',
        side: 'SHORT',
        status: 'CLOSED',
        netPnlUsdt: -12.0,
        feeUsdt: 0.45,
        roiPct: -2.4,
        closedAtIso: '2026-12-15T06:00:00.000Z',
      },
      // Older than 24h -> must be excluded from rolling 24h report
      {
        pair: 'SOLUSDT',
        side: 'LONG',
        status: 'CLOSED',
        netPnlUsdt: -99.0,
        feeUsdt: 1.0,
        roiPct: -10.0,
        closedAtIso: '2026-12-13T10:00:00.000Z',
      },
      {
        pair: 'BNBUSDT',
        side: 'LONG',
        status: 'OPEN',
        netPnlUsdt: 6.25,
        openedAtIso: '2026-12-15T11:30:00.000Z',
      },
    ],
    paperFuturesRecords: [
      {
        pair: 'ANTUSDT',
        side: 'LONG',
        status: 'CLOSED',
        netPnlUsdt: 18.2,
        feeUsdt: 0.3,
        roiPct: 6.1,
        closedAtIso: '2026-12-15T10:30:00.000Z',
      },
    ],
  });

  assert.equal(stats.closedTrades, 3);
  assert.equal(stats.profitTrades, 2);
  assert.equal(stats.lossTrades, 1);
  assert.equal(stats.winRatePct, 66.67);
  assert.equal(stats.grossProfitUsdt, 60.7);
  assert.equal(stats.grossLossUsdt, 12);
  assert.equal(stats.totalNetProfitUsdt, 48.7);
  assert.equal(stats.totalFeesUsdt, 1.6);
  assert.equal(stats.openTradesCount, 1);
  assert.equal(stats.openUnrealizedPnlUsdt, 6.25);
  assert.equal(stats.bestTrade?.pair, 'BTCUSDT');
  assert.equal(stats.worstTrade?.pair, 'ETHUSDT');
  assert.equal(stats.byBot.futures.profitTrades, 1);
  assert.equal(stats.byBot.futures.lossTrades, 1);
  assert.equal(stats.byBot.paper_futures.profitTrades, 1);

  const snap = buildHourlyBinanceStudySnapshot({
    rawCoins: sampleCoinsHour1,
    scannedAtIso: nowIso,
    trigger: 'manual',
    source: 'binance_futures_live',
  });
  const digest = attachLast24hStatsToDigest(
    buildAdminDailyLearningDigest({ snapshots: [snap], nowIso }),
    stats
  );
  assert.equal(digest.last24hStats?.totalNetProfitUsdt, 48.7);
  assert.ok(
    digest.plainTextBrief.indexOf('REAL BOT & PAPER BOT (LAST 24 HOURS PROFIT)') <
      digest.plainTextBrief.indexOf('1. AAJ KYA SIKHE'),
    'Real & Paper 24h profit summary must appear at the top before learning details'
  );
  assert.ok(digest.plainTextBrief.includes('REAL BOT (24h): +$30.50 (1 Profit / 1 Loss)'));
  assert.ok(digest.plainTextBrief.includes('PAPER BOT (24h): +$18.20 (1 Profit / 0 Loss)'));
  assert.ok(digest.plainTextBrief.includes('2 Profit Trades / 1 Loss Trades'));
});

test('daily 6:00 PM admin notification scheduler fires at/after 18:00 once per local day and builds full 24h + 3-pillar notification', () => {
  const before6Pm = new Date(2026, 11, 15, 17, 59, 0); // Dec 15 5:59 PM local
  const at6Pm = new Date(2026, 11, 15, 18, 0, 0); // Dec 15 6:00 PM local
  const lateEvening = new Date(2026, 11, 15, 21, 15, 0); // Dec 15 9:15 PM local
  const nextDay6Pm = new Date(2026, 11, 16, 18, 0, 0); // Dec 16 6:00 PM local

  const day1Key = getLocalDateKey(at6Pm);
  assert.equal(day1Key, '2026-12-15');

  // Before 6 PM -> should NOT trigger yet
  assert.equal(shouldDeliverDaily6PmAdminReport(before6Pm, null), false);
  assert.equal(
    formatNextDaily6PmScheduleLabel(before6Pm, null),
    'Next Auto-Alert: Today at 6:00 PM'
  );

  // Exactly at 6 PM -> triggers once
  assert.equal(shouldDeliverDaily6PmAdminReport(at6Pm, null), true);

  // Already delivered today -> must NOT duplicate later the same evening
  assert.equal(shouldDeliverDaily6PmAdminReport(lateEvening, day1Key), false);
  assert.equal(
    formatNextDaily6PmScheduleLabel(lateEvening, day1Key),
    'Delivered Today · Next: Tomorrow 6:00 PM'
  );

  // Next day at 6 PM -> triggers again
  assert.equal(shouldDeliverDaily6PmAdminReport(nextDay6Pm, day1Key), true);

  // Verify notification payload includes 24h stats + 3 pillars
  const snap = buildHourlyBinanceStudySnapshot({
    rawCoins: sampleCoinsHour1,
    scannedAtIso: '2026-12-15T12:00:00.000Z',
    trigger: 'scheduled_1h',
    source: 'binance_futures_live',
  });
  const stats = buildLast24hBotStatsSummary({
    nowIso: '2026-12-15T12:00:00.000Z',
    paperSpotRecords: [
      {
        pair: 'BNB/USDT',
        side: 'LONG',
        status: 'CLOSED',
        netPnlUsdt: 27.75,
        feeUsdt: 3.6,
        roiPct: 1.54,
        closedAtIso: '2026-12-15T11:00:00.000Z',
      },
    ],
  });
  const digest = attachLast24hStatsToDigest(
    buildAdminDailyLearningDigest({ snapshots: [snap], nowIso: '2026-12-15T12:00:00.000Z' }),
    stats
  );
  const notif = buildAdminDaily6PmNotificationItem(digest, day1Key, '6:00 PM Daily');
  assert.equal(notif.id, 'admin-daily-6pm-2026-12-15');
  assert.equal(notif.symbol, 'ADMIN 6PM');
  assert.ok(notif.title.includes('6:00 PM Admin Report'));
  assert.ok(notif.detail.startsWith('Real Bot 24h: +$0.00 (0W/0L) | Paper Bot 24h: +$27.75 (1W/0L)'));
  assert.ok(notif.detail.includes('1 Profit / 0 Loss'));
  assert.ok(notif.detail.includes('1) Sikhe:'));
  assert.ok(notif.detail.includes('2) Asar:'));
  assert.ok(notif.detail.includes('3) Savdhani:'));
});


