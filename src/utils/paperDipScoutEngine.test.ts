import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePriceAdvantagePct,
  findFuturesPaperDipScoutOpportunities,
  findSpotPaperDipScoutCandidates,
} from './paperDipScoutEngine.ts';
import type { FuturesScalpSetup } from './binanceFuturesScalper.ts';
import type { BotPaperSnapshotPayload } from './botTelemetrySync.ts';

function makeFuturesSetup(overrides: Partial<FuturesScalpSetup> = {}): FuturesScalpSetup {
  return {
    symbol: 'SOL',
    pair: 'SOLUSDT',
    direction: 'LONG',
    markPrice: 140,
    change24hPct: 2.1,
    emaFast: 140.1,
    emaSlow: 139.8,
    emaSpreadPct: 0.21,
    rsi1m: 39,
    volumeSurgeRatio: 1.5,
    takerBuyRatio: 0.56,
    chopEfficiencyPct: 45,
    scalpScore: 76,
    qualified: false,
    setupLabel: 'Momentum Pullback',
    entryPrice: 140,
    feeClearedBreakEvenPrice: 140.25,
    breakEvenTriggerPrice: 141.2,
    stopLossPrice: 138.6,
    stopLossDistancePct: 1.0,
    takeProfit1Price: 142.1,
    takeProfit2Price: 143.5,
    trailingTriggerPrice: 142.5,
    trailingCallbackPct: 0.42,
    rewardToRiskRatio: 2.0,
    notionalUsdt: 60,
    marginUsdt: 20,
    leverage: 3,
    estQty: 0.42,
    estRoundTripFeeUsdt: 0.04,
    maxSlLossUsdt: 0.6,
    projectedNetProfitTp1Usdt: 0.9,
    projectedNetProfitTp2Usdt: 1.5,
    projectedRoeTp1Pct: 4.5,
    projectedRoeTp2Pct: 7.5,
    reasonSummary: 'Bullish pullback',
    ...overrides,
  };
}

function makePaperFuturesSnapshot(
  overrides: Partial<BotPaperSnapshotPayload> = {}
): BotPaperSnapshotPayload {
  return {
    botType: 'paper_futures',
    updatedAtIso: new Date().toISOString(),
    isRunning: true,
    startingEquityUsdt: 10000,
    walletBalanceUsdt: 9950,
    totalEquityUsdt: 9992,
    unrealizedPnlUsdt: -8,
    realizedPnlUsdt: 0,
    openPositionsCount: 1,
    openPositions: [
      {
        pair: 'SOLUSDT',
        symbol: 'SOL',
        direction: 'LONG',
        entryPrice: 141.0,
        markPrice: 140.0,
        unrealizedPnlUsdt: -8.0,
        roePct: -2.13,
        leverage: 3,
      },
    ],
    closedTradesCount: 0,
    pendingSnipersCount: 0,
    records: [],
    ...overrides,
  };
}

test('computePriceAdvantagePct handles LONG/BUY lower dip and SHORT higher bounce', () => {
  const longAdv = computePriceAdvantagePct({
    direction: 'LONG',
    paperEntryPrice: 100,
    currentPrice: 99.2,
  });
  assert.ok(Math.abs(longAdv - 0.8) < 1e-6);

  const shortAdv = computePriceAdvantagePct({
    direction: 'SHORT',
    paperEntryPrice: 100,
    currentPrice: 101.25,
  });
  assert.ok(Math.abs(shortAdv - 1.25) < 1e-6);
});

test('findFuturesPaperDipScoutOpportunities catches discounted red Paper LONG when trend stays valid', () => {
  const now = Date.now();
  const res = findFuturesPaperDipScoutOpportunities({
    paperSnapshot: makePaperFuturesSnapshot({ updatedAtIso: new Date(now - 10_000).toISOString() }),
    setups: [makeFuturesSetup({ pair: 'SOLUSDT', direction: 'LONG', markPrice: 140.0, scalpScore: 72 })],
    existingRealPairs: [],
    config: {
      paperDipScoutEnabled: true,
      allowLongScalps: true,
      allowShortScalps: true,
      btcCrashShieldEnabled: true,
      marginPerTradeUsdt: 20,
      leverage: 3,
    },
    btcCrashBlocked: false,
    nowMs: now,
  });

  assert.equal(res.matches.length, 1);
  assert.equal(res.summary.eligibleCount, 1);
  assert.equal(res.matches[0].setup.pair, 'SOLUSDT');
  assert.equal(res.matches[0].setup.qualified, true);
  assert.ok(res.matches[0].opportunity.priceAdvantagePct > 0.6);
});

test('findFuturesPaperDipScoutOpportunities blocks flipped trends, deep crashes, and stale snapshots', () => {
  const now = Date.now();

  // Flipped trend -> skip
  const flipped = findFuturesPaperDipScoutOpportunities({
    paperSnapshot: makePaperFuturesSnapshot({ updatedAtIso: new Date(now - 5_000).toISOString() }),
    setups: [makeFuturesSetup({ pair: 'SOLUSDT', direction: 'SHORT', markPrice: 140.0, scalpScore: 80 })],
    existingRealPairs: [],
    config: {
      paperDipScoutEnabled: true,
      allowLongScalps: true,
      allowShortScalps: true,
      btcCrashShieldEnabled: true,
      marginPerTradeUsdt: 20,
      leverage: 3,
    },
    nowMs: now,
  });
  assert.equal(flipped.matches.length, 0);
  assert.match(flipped.summary.opportunities[0].skipReason || '', /flipped SHORT/i);

  // Deep falling knife (> 6.5% dip) -> skip
  const crash = findFuturesPaperDipScoutOpportunities({
    paperSnapshot: makePaperFuturesSnapshot({
      updatedAtIso: new Date(now - 5_000).toISOString(),
      openPositions: [
        {
          pair: 'SOLUSDT',
          symbol: 'SOL',
          direction: 'LONG',
          entryPrice: 150.0,
          markPrice: 135.0,
          unrealizedPnlUsdt: -40,
          roePct: -30,
          leverage: 3,
        },
      ],
    }),
    setups: [makeFuturesSetup({ pair: 'SOLUSDT', direction: 'LONG', markPrice: 135.0, scalpScore: 76 })],
    existingRealPairs: [],
    config: {
      paperDipScoutEnabled: true,
      allowLongScalps: true,
      allowShortScalps: true,
      btcCrashShieldEnabled: true,
      marginPerTradeUsdt: 20,
      leverage: 3,
    },
    nowMs: now,
  });
  assert.equal(crash.matches.length, 0);
  assert.match(crash.summary.opportunities[0].skipReason || '', /falling knife/i);
});

test('findSpotPaperDipScoutCandidates finds red Paper Spot BUY dips when BTC Shield allows', () => {
  const now = Date.now();
  const paperSpot: BotPaperSnapshotPayload = {
    botType: 'paper_spot',
    updatedAtIso: new Date(now - 8_000).toISOString(),
    isRunning: true,
    startingEquityUsdt: 10000,
    walletBalanceUsdt: 9000,
    totalEquityUsdt: 9985,
    unrealizedPnlUsdt: -15,
    realizedPnlUsdt: 0,
    openPositionsCount: 1,
    openPositions: [
      {
        pair: 'ETH/USDT',
        symbol: 'ETH',
        direction: 'BUY',
        entryPrice: 3000,
        markPrice: 2965,
        unrealizedPnlUsdt: -11.6,
        roePct: -1.17,
        leverage: 1,
      },
    ],
    closedTradesCount: 0,
    pendingSnipersCount: 0,
    records: [],
  };

  const res = findSpotPaperDipScoutCandidates({
    paperSnapshot: paperSpot,
    livePrices: { ETH: 2965 },
    btcShield: { entriesAllowed: true, regime: 'HEALTHY' },
    heldSymbols: [],
    config: {
      paperDipScoutEnabled: true,
      minGemScoreForAutoEntry: 78,
      tpOnlyTargetPct: 2.5,
    },
    change1hBySymbol: { ETH: -0.9 },
    nowMs: now,
  });

  assert.equal(res.matches.length, 1);
  assert.equal(res.matches[0].candidate.symbol, 'ETH');
  assert.equal(res.matches[0].candidate.entryPrice, 2965);
  assert.ok(res.matches[0].opportunity.priceAdvantagePct > 1.0);
});
