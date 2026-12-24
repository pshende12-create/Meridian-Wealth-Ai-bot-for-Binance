import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBinanceRealValidationReport,
  classifyRealHoldDuration,
  formatHoldDurationCompact,
} from './binanceRealValidation';
import { aggregateBinanceAllBalances } from './binanceAllBalances';
import type { BotPnlTradeRecord } from './botPnlAnalytics';

test('classifyRealHoldDuration & formatHoldDurationCompact classify intraday, swing, positional, and long-term holds', () => {
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  assert.equal(classifyRealHoldDuration(6 * hour), 'intraday');
  assert.equal(classifyRealHoldDuration(23.5 * hour), 'intraday');
  assert.equal(classifyRealHoldDuration(2 * day), 'swing');
  assert.equal(classifyRealHoldDuration(45 * day), 'positional');
  assert.equal(classifyRealHoldDuration(120 * day), 'long_term');

  assert.equal(formatHoldDurationCompact(45 * 60 * 1000), '45m');
  assert.equal(formatHoldDurationCompact(7.5 * hour), '7h 30m');
  assert.equal(formatHoldDurationCompact(3 * day + 4 * hour), '3d 4h');
  assert.equal(formatHoldDurationCompact(65 * day), '2mo 5d');
});

test('buildBinanceRealValidationReport computes exact real KPIs, duration breakdown, open positions, and equity curve', () => {
  const balances = aggregateBinanceAllBalances({
    configured: true,
    connected: true,
    endpointHost: 'api.binance.com',
    priceMap: { BNBUSDT: 450, ETHUSDT: 1500 },
    walletStatuses: { spot: { status: 'connected' }, earn: { status: 'empty' } },
    rawAssets: [
      { wallet: 'spot', asset: 'USDT', free: 100, locked: 0 },
      { wallet: 'spot', asset: 'ETH', free: 0, locked: 0.01 },
    ],
  });

  const nowMs = Date.parse('2026-12-10T15:00:00.000Z');
  const closedRecords: BotPnlTradeRecord[] = [
    {
      id: 't1',
      botType: 'spot',
      source: 'binance_exchange',
      symbol: 'BTC',
      pair: 'BTC/USDT',
      side: 'SELL',
      status: 'CLOSED',
      orderId: '1001',
      leverage: 1,
      qty: 0.0002,
      entryPrice: 50000,
      exitPrice: 52000,
      orderUsdt: 10,
      grossPnlUsdt: 0.4,
      feeUsdt: 0.02,
      fundingUsdt: 0,
      netPnlUsdt: 0.38,
      roiPct: 3.8,
      openedAtIso: '2026-12-09T01:00:00.000Z',
      closedAtIso: '2026-12-09T08:00:00.000Z', // 7h -> intraday WIN
      timestampMs: Date.parse('2026-12-09T08:00:00.000Z'),
      note: 'Spot fill',
    },
    {
      id: 't2',
      botType: 'spot',
      source: 'binance_exchange',
      symbol: 'BNB',
      pair: 'BNB/USDT',
      side: 'SELL',
      status: 'CLOSED',
      orderId: '1002',
      leverage: 1,
      qty: 0.02,
      entryPrice: 460,
      exitPrice: 450,
      orderUsdt: 9.2,
      grossPnlUsdt: -0.2,
      feeUsdt: 0.01,
      fundingUsdt: 0,
      netPnlUsdt: -0.21,
      roiPct: -2.28,
      openedAtIso: '2026-12-01T00:00:00.000Z',
      closedAtIso: '2026-12-05T00:00:00.000Z', // 4d -> swing LOSS
      timestampMs: Date.parse('2026-12-05T00:00:00.000Z'),
      note: 'Spot fill',
    },
  ];

  const report = buildBinanceRealValidationReport({
    balances,
    closedRecords,
    openPositionsRaw: [
      {
        symbol: 'ETH',
        pair: 'ETH/USDT',
        market: 'spot',
        qty: 0.01,
        avgEntryPrice: 1480,
        livePrice: 1500,
        costBasisUsd: 14.8,
        currentValueUsd: 15.0,
        unrealizedPnlUsd: 0.2,
        unrealizedPnlPct: 1.35,
        takeProfitPrice: 1530,
        stopLossPrice: null,
        hasOpenProtectionOrder: true,
        openOrderIds: [555],
        entryTimeIso: '2026-12-10T05:00:00.000Z',
      },
    ],
    scannedSymbols: ['BTC', 'ETH', 'BNB'],
    nowMs,
  });

  assert.equal(report.connected, true);
  assert.equal(report.account.grandTotalUsd, 115);
  assert.equal(report.kpis.closedTradesCount, 2);
  assert.equal(report.kpis.wins, 1);
  assert.equal(report.kpis.losses, 1);
  assert.equal(report.kpis.winRatePct, 50);
  assert.equal(report.kpis.realizedNetPnlUsd, 0.17);
  assert.equal(report.kpis.unrealizedPnlUsd, 0.2);
  assert.equal(report.kpis.combinedNetPnlUsd, 0.37);
  assert.equal(report.kpis.totalFeesUsd, 0.03);
  assert.equal(report.kpis.profitFactor, 1.81); // 0.38 / 0.21 = 1.8095 -> 1.81
  assert.equal(report.kpis.openPositionsCount, 1);
  assert.equal(report.kpis.protectedOpenCount, 1);

  const intraday = report.byDuration.find((d) => d.bucket === 'intraday');
  const swing = report.byDuration.find((d) => d.bucket === 'swing');
  const positional = report.byDuration.find((d) => d.bucket === 'positional');
  assert.equal(intraday?.tradeCount, 1);
  assert.equal(intraday?.netPnlUsd, 0.38);
  assert.equal(intraday?.winRatePct, 100);
  assert.equal(swing?.tradeCount, 1);
  assert.equal(swing?.netPnlUsd, -0.21);
  assert.equal(swing?.winRatePct, 0);
  assert.equal(positional?.tradeCount, 0);
  assert.equal(positional?.avgHoldLabel, '0 trades');

  // Equity curve: Start (0) -> Dec 05 (-0.21) -> Dec 09 (+0.17) -> Now (+0.37)
  assert.equal(report.equityCurve.length, 4);
  assert.equal(report.equityCurve[3].cumulativePnlUsd, 0.37);
  assert.equal(report.equityCurve[3].isLiveMark, true);
});

test('buildBinanceRealValidationReport handles all-loss real history cleanly without NaN or Infinity', () => {
  const balances = aggregateBinanceAllBalances({
    configured: true,
    connected: true,
    endpointHost: 'api.binance.com',
    priceMap: {},
    walletStatuses: { spot: { status: 'connected' } },
    rawAssets: [{ wallet: 'spot', asset: 'USDT', free: 90, locked: 0 }],
  });

  const report = buildBinanceRealValidationReport({
    balances,
    closedRecords: [
      {
        id: 'loss1',
        botType: 'spot',
        source: 'binance_exchange',
        symbol: 'BTC',
        pair: 'BTC/USDT',
        side: 'SELL',
        status: 'CLOSED',
        orderId: '9999',
        leverage: 1,
        qty: 0.0002,
        entryPrice: 49391,
        exitPrice: 47810,
        orderUsdt: 9.38,
        grossPnlUsdt: -0.3,
        feeUsdt: 0.01,
        fundingUsdt: 0,
        netPnlUsdt: -0.31,
        roiPct: -3.3,
        openedAtIso: '2026-12-10T01:00:00.000Z',
        closedAtIso: '2026-12-10T08:00:00.000Z',
        timestampMs: Date.parse('2026-12-10T08:00:00.000Z'),
        note: 'Spot loss fill',
      },
    ],
    openPositionsRaw: [],
    scannedSymbols: ['BTC'],
  });

  assert.equal(report.kpis.winRatePct, 0);
  assert.equal(report.kpis.profitFactor, 0);
  assert.equal(report.kpis.avgWinPct, null);
  assert.equal(report.kpis.avgLossPct, -3.3);
  assert.equal(report.kpis.combinedNetPnlUsd, -0.31);
});
