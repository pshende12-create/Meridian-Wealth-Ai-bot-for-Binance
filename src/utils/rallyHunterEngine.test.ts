import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RALLY_HUNTER_CONFIG,
  computeMultiStageZeroLossPlan,
  evaluateMultiStageZeroLossRunner,
  isEligibleRallyPair,
  sanitizeRallyHunterConfig,
  scanAllBinanceRallyCandidates,
  type RawBinance24hTicker,
} from './rallyHunterEngine';

test('default Shikari Rally Hunter config is enabled 24x7 with Zero-Loss & Multi-Stage profit ON', () => {
  assert.equal(DEFAULT_RALLY_HUNTER_CONFIG.enabled, true);
  assert.equal(DEFAULT_RALLY_HUNTER_CONFIG.run24x7, true);
  assert.equal(DEFAULT_RALLY_HUNTER_CONFIG.autoInjectIntoScanners, true);
  assert.equal(DEFAULT_RALLY_HUNTER_CONFIG.multiStageProfitEnabled, true);
  assert.equal(DEFAULT_RALLY_HUNTER_CONFIG.zeroLossBreakEvenLockEnabled, true);
  assert.equal(DEFAULT_RALLY_HUNTER_CONFIG.spotZeroLossHoldMode, true);

  const sanitized = sanitizeRallyHunterConfig({ maxFuturesLeverage: 99, maxDynamicPairs: 100 });
  assert.equal(sanitized.maxFuturesLeverage, 5);
  assert.equal(sanitized.maxDynamicPairs, 40);
});

test('excludes stablecoins and leveraged tokens from rally scanning', () => {
  assert.equal(isEligibleRallyPair('EDENUSDT'), true);
  assert.equal(isEligibleRallyPair('1000PEPEUSDT'), true);
  assert.equal(isEligibleRallyPair('USDCUSDT'), false);
  assert.equal(isEligibleRallyPair('FDUSDUSDT'), false);
  assert.equal(isEligibleRallyPair('BTCUPUSDT'), false);
  assert.equal(isEligibleRallyPair('ETHDOWNUSDT'), false);
});

test('detects EDENUSDT-style upward rally, downward Futures crash short, pre-rally coil, and blocks FOMO blow-offs & thin coins', () => {
  const sampleTickers: RawBinance24hTicker[] = [
    // EDENUSDT-style multi-day breakout rally (+22.84%, $302.77M vol, holding near highs)
    {
      symbol: 'EDENUSDT',
      lastPrice: 0.11619,
      priceChangePercent: 22.84,
      highPrice: 0.12338,
      lowPrice: 0.07105,
      quoteVolume: 302_770_000,
    },
    // Futures crash breakdown (-14.5%, $185M vol, pinned near lows)
    {
      symbol: 'WIFUSDT',
      lastPrice: 1.42,
      priceChangePercent: -14.5,
      highPrice: 1.72,
      lowPrice: 1.38,
      quoteVolume: 185_000_000,
    },
    // Pre-rally high-volume coil (+3.4%, $160M vol, tight near top of range)
    {
      symbol: 'FETUSDT',
      lastPrice: 1.54,
      priceChangePercent: 3.4,
      highPrice: 1.56,
      lowPrice: 1.44,
      quoteVolume: 160_000_000,
    },
    // Anti-FOMO blow-off top (+92% vertical pump — should be rejected!)
    {
      symbol: 'FOMOCOINUSDT',
      lastPrice: 1.92,
      priceChangePercent: 92.0,
      highPrice: 2.6,
      lowPrice: 0.95,
      quoteVolume: 220_000_000,
    },
    // Low-liquidity thin trap ($2M vol — should be rejected!)
    {
      symbol: 'THINTRAPUSDT',
      lastPrice: 0.04,
      priceChangePercent: 18.0,
      highPrice: 0.042,
      lowPrice: 0.032,
      quoteVolume: 2_000_000,
    },
    // Stablecoin (excluded)
    {
      symbol: 'USDCUSDT',
      lastPrice: 1.0,
      priceChangePercent: 0.01,
      highPrice: 1.001,
      lowPrice: 0.999,
      quoteVolume: 1_500_000_000,
    },
  ];

  const futScan = scanAllBinanceRallyCandidates({
    tickers: sampleTickers,
    market: 'futures',
  });

  assert.equal(futScan.scannedTotalPairs, 5);
  assert.equal(futScan.upwardRallyCount, 1);
  assert.equal(futScan.crashDumpCount, 1);
  assert.equal(futScan.preRallyCoilCount, 1);
  assert.equal(futScan.skippedFomoCount, 1);
  assert.equal(futScan.skippedLowLiquidityCount, 1);

  const eden = futScan.candidates.find((c) => c.pair === 'EDENUSDT');
  assert.ok(eden);
  assert.equal(eden.signalType, 'UPWARD_RALLY');
  assert.equal(eden.direction, 'LONG');
  assert.equal(eden.isQualifiedHunter, true);
  assert.ok(eden.stagePlan.stage1TpPrice > eden.lastPrice);
  assert.ok(eden.stagePlan.stage2TpPrice > eden.stagePlan.stage1TpPrice);
  assert.ok(eden.stagePlan.zeroLossBreakEvenPrice > eden.lastPrice);

  const wif = futScan.candidates.find((c) => c.pair === 'WIFUSDT');
  assert.ok(wif);
  assert.equal(wif.signalType, 'CRASH_DUMP');
  assert.equal(wif.direction, 'SHORT');
  assert.ok(wif.stagePlan.stage1TpPrice < wif.lastPrice);
  assert.ok(wif.stagePlan.zeroLossBreakEvenPrice < wif.lastPrice);

  // Spot scan must NEVER emit SHORT crash dumps
  const spotScan = scanAllBinanceRallyCandidates({
    tickers: sampleTickers,
    market: 'spot',
  });
  assert.equal(spotScan.crashDumpCount, 0);
  assert.equal(
    spotScan.candidates.every((c) => c.direction === 'LONG'),
    true
  );
  const spotEden = spotScan.candidates.find((c) => c.pair === 'EDENUSDT');
  assert.ok(spotEden);
  assert.equal(spotEden.stagePlan.spotZeroLossHoldMode, true);
  assert.equal(spotEden.stagePlan.initialProtectiveStopPrice, null);
});

test('3-Stage Multi-Time Profit & Zero-Loss Runner books TP1, locks strictly profitable BE floor, books TP2, and trails multi-day runner', () => {
  const entry = 0.1;
  const plan = computeMultiStageZeroLossPlan({
    entryPrice: entry,
    direction: 'LONG',
    market: 'spot',
    volatilityPct: 18,
    spotZeroLossHoldMode: true,
  });

  // 1. Price crosses Stage 1 TP1 -> Book 35% + lock Zero-Loss Break-Even strictly above entry
  const s1 = evaluateMultiStageZeroLossRunner({
    entryPrice: entry,
    currentPrice: plan.stage1TpPrice * 1.01,
    peakFavorablePrice: plan.stage1TpPrice * 1.01,
    direction: 'LONG',
    market: 'spot',
    stageCompleted: 0,
    currentStopPrice: null,
    plan,
  });
  assert.equal(s1.action, 'BOOK_STAGE1_AND_LOCK_ZERO_LOSS');
  assert.equal(s1.newStageCompleted, 1);
  assert.equal(s1.bookFraction, 0.35);
  assert.ok(s1.newZeroLossStopPrice !== null && s1.newZeroLossStopPrice > entry);

  // 2. Price crosses Stage 2 TP2 -> Book 35% + raise profit-only floor even higher
  const s2 = evaluateMultiStageZeroLossRunner({
    entryPrice: entry,
    currentPrice: plan.stage2TpPrice * 1.02,
    peakFavorablePrice: plan.stage2TpPrice * 1.02,
    direction: 'LONG',
    market: 'spot',
    stageCompleted: 1,
    currentStopPrice: s1.newZeroLossStopPrice,
    plan,
  });
  assert.equal(s2.action, 'BOOK_STAGE2_AND_TIGHTEN_FLOOR');
  assert.equal(s2.newStageCompleted, 2);
  assert.equal(s2.bookFraction, 0.35);
  assert.ok(
    s2.newZeroLossStopPrice !== null &&
      s1.newZeroLossStopPrice !== null &&
      s2.newZeroLossStopPrice > s1.newZeroLossStopPrice
  );

  // 3. Multi-day rally surges +120% -> Ratchets trailing stop far into profit
  const s3Surge = evaluateMultiStageZeroLossRunner({
    entryPrice: entry,
    currentPrice: 0.22,
    peakFavorablePrice: 0.22,
    direction: 'LONG',
    market: 'spot',
    stageCompleted: 2,
    currentStopPrice: s2.newZeroLossStopPrice,
    plan,
  });
  assert.equal(s3Surge.action, 'RATCHET_PROFIT_TRAIL');
  assert.ok(s3Surge.newZeroLossStopPrice !== null && s3Surge.newZeroLossStopPrice > 0.2);

  // 4. Rally pulls back from $0.22 peak to hit profit trail -> Closes runner in massive profit
  const s3Exit = evaluateMultiStageZeroLossRunner({
    entryPrice: entry,
    currentPrice: (s3Surge.newZeroLossStopPrice ?? 0.21) - 0.0001,
    peakFavorablePrice: 0.22,
    direction: 'LONG',
    market: 'spot',
    stageCompleted: 2,
    currentStopPrice: s3Surge.newZeroLossStopPrice,
    plan,
  });
  assert.equal(s3Exit.action, 'CLOSE_RUNNER_IN_PROFIT');
  assert.ok(s3Exit.favorableGainPct > 100);
});

test('evaluateAutonomousRallyEntry confirms MTF sniper pullback entry, arms limit dip, and blocks vertical FOMO tops hands-free', async () => {
  const { evaluateAutonomousRallyEntry } = await import('./rallyHunterEngine');

  // Build healthy uptrending 15m/1h/4h candles with realistic minor pullbacks (RSI ~64) onto EMA-9 + volume surge
  const makeBullCandles = (count: number, start: number, stepPct: number) => {
    const out = [];
    let p = start;
    for (let i = 0; i < count; i += 1) {
      const prev = p;
      const move = i % 3 === 1 ? 1 - stepPct * 0.55 : 1 + stepPct;
      p = prev * move;
      out.push({
        open: prev,
        high: Math.max(prev, p) * 1.003,
        low: Math.min(prev, p) * 0.997,
        close: p,
        volume: i === count - 1 ? 3200 : 1200,
      });
    }
    return out;
  };

  const c15 = makeBullCandles(24, 0.1, 0.004);
  const c1h = makeBullCandles(20, 0.085, 0.009);
  const c4h = makeBullCandles(20, 0.07, 0.015);

  const sniper = evaluateAutonomousRallyEntry({
    pair: 'EDENUSDT',
    market: 'spot',
    direction: 'LONG',
    candles15m: c15,
    candles1h: c1h,
    candles4h: c4h,
    change24hPct: 19.5,
  });

  assert.equal(sniper.action, 'ENTER_NOW_SNIPER');
  assert.equal(sniper.approved, true);
  assert.equal(sniper.mtfAligned, true);
  assert.ok(sniper.confidenceScore >= 80);
  assert.ok(sniper.volumeSurgeRatio >= 2.0);
  assert.ok(sniper.adaptiveTrailCallbackPct >= 0.9 && sniper.adaptiveTrailCallbackPct <= 5.5);

  // Blow-off vertical spike (+9% on last candle with huge upper wick) -> Anti-FOMO WAIT_COOLOFF!
  const fomo15 = [
    ...c15.slice(0, -1),
    {
      open: c15[c15.length - 1].open,
      high: c15[c15.length - 1].open * 1.14,
      low: c15[c15.length - 1].open * 0.998,
      close: c15[c15.length - 1].open * 1.08,
      volume: 8000,
    },
  ];
  const fomoCheck = evaluateAutonomousRallyEntry({
    pair: 'EDENUSDT',
    market: 'spot',
    direction: 'LONG',
    candles15m: fomo15,
    candles1h: c1h,
    candles4h: c4h,
    change24hPct: 38.0,
  });
  assert.equal(fomoCheck.action, 'WAIT_COOLOFF');
  assert.equal(fomoCheck.approved, false);
  assert.ok(fomoCheck.sniperEntryPrice < fomoCheck.currentPrice);
});

test('detectRallySelectedTradeRemark tags Rally Hunter trades and preserves Remark across P&L normalization and exchange merges', async () => {
  const { detectRallySelectedTradeRemark } = await import('./rallyHunterEngine');
  const {
    analyzeBotPnlForTimeframe,
    mergePnlTradeRecords,
    normalizePaperFuturesToPnlRecords,
  } = await import('./botPnlAnalytics');

  const spotRemark = detectRallySelectedTradeRemark({
    strategyName: 'Shikari 24/7 Rally Selected Trade',
    market: 'spot',
    direction: 'BUY',
  });
  assert.equal(spotRemark.isRallySelected, true);
  assert.equal(spotRemark.badgeText, 'Rally Selected Trade');
  assert.match(spotRemark.remarkLine, /Rally me selected trade/i);

  const regularRemark = detectRallySelectedTradeRemark({
    strategyName: 'Spot 1x Adaptive',
    note: 'Manual Spot entry',
    market: 'spot',
    direction: 'BUY',
  });
  assert.equal(regularRemark.isRallySelected, false);
  assert.equal(regularRemark.remarkLine, '');

  const nowIso = new Date().toISOString();
  const pfRecords = normalizePaperFuturesToPnlRecords(
    [
      {
        id: 'pf-rally-win-1',
        pair: 'EDENUSDT',
        symbol: 'EDEN',
        direction: 'LONG',
        leverage: 3,
        marginUsdt: 50,
        notionalUsdt: 150,
        qty: 1200,
        entryPrice: 0.11,
        exitPrice: 0.125,
        grossPnlUsdt: 18,
        feesUsdt: 0.12,
        netPnlUsdt: 17.88,
        roePct: 35.76,
        exitReason: 'Peak Trail / Quick TP Booked Profit',
        breakEvenSaved: false,
        rallySelected: true,
        selectionRemark: 'Remark: Rally me selected trade (Shikari 24/7 Rally Sniper · Trailing TP)',
        openedAtIso: nowIso,
        closedAtIso: nowIso,
      },
      {
        id: 'pf-regular-win-2',
        pair: 'BTCUSDT',
        symbol: 'BTC',
        direction: 'LONG',
        leverage: 3,
        marginUsdt: 50,
        notionalUsdt: 150,
        qty: 0.002,
        entryPrice: 90000,
        exitPrice: 90900,
        grossPnlUsdt: 1.8,
        feesUsdt: 0.12,
        netPnlUsdt: 1.68,
        roePct: 3.36,
        exitReason: '50% Fast TP1 Booked (+0.55%)',
        breakEvenSaved: false,
        openedAtIso: nowIso,
        closedAtIso: nowIso,
      },
    ],
    []
  );

  assert.equal(pfRecords[0].rallySelected, true);
  assert.match(pfRecords[0].selectionRemark || '', /Rally me selected trade/i);
  assert.equal(pfRecords[1].rallySelected, false);

  const rallyOnly = analyzeBotPnlForTimeframe({
    records: pfRecords,
    timeframe: '24h',
    outcomeFilter: 'rally',
  });
  assert.equal(rallyOnly.filteredRecords.length, 1);
  assert.equal(rallyOnly.filteredRecords[0].pair, 'EDEN/USDT');

  const merged = mergePnlTradeRecords(
    [
      {
        ...pfRecords[0],
        id: 'exch-eden-1',
        botType: 'futures',
        source: 'binance_exchange',
        orderId: '99887766',
        rallySelected: false,
        selectionRemark: undefined,
      },
    ],
    [
      {
        ...pfRecords[0],
        id: 'fut-ledger-eden-1',
        botType: 'futures',
        source: 'bot_ledger',
        orderId: '99887766',
        rallySelected: true,
        selectionRemark: 'Remark: Rally me selected trade (Shikari 24/7 Rally Sniper · Trailing TP)',
      },
    ]
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].source, 'binance_exchange');
  assert.equal(merged[0].rallySelected, true);
  assert.match(merged[0].selectionRemark || '', /Rally me selected trade/i);
});

test('LOWER_CIRCUIT_REBOUND scanner detects deep-flush floor bounces on Spot & Futures while blocking falling knives and extreme collapse traps', async () => {
  const {
    scanAllBinanceRallyCandidates,
    evaluateAutonomousRallyEntry,
    detectRallySelectedTradeRemark,
  } = await import('./rallyHunterEngine');

  const tickers = [
    // Valid Lower Circuit Floor Rebound meme coin: -24.5% 24h flush, bounced +4.2% off 24h low, high volume
    {
      symbol: 'PEPEUSDT',
      lastPrice: 0.0000075,
      priceChangePercent: -24.5,
      highPrice: 0.0000102,
      lowPrice: 0.0000072,
      quoteVolume: 185_000_000,
    },
    // Falling knife pinned at exact 24h low (0.2% off low) -> MUST NOT qualify for Spot rebound
    {
      symbol: 'KNIFEUSDT',
      lastPrice: 1.002,
      priceChangePercent: -26.0,
      highPrice: 1.42,
      lowPrice: 1.0,
      quoteVolume: 65_000_000,
    },
    // Extreme -65% rug/collapse -> MUST BE REJECTED
    {
      symbol: 'COLLAPSEUSDT',
      lastPrice: 0.35,
      priceChangePercent: -65.0,
      highPrice: 1.05,
      lowPrice: 0.32,
      quoteVolume: 90_000_000,
    },
  ];

  const spotScan = scanAllBinanceRallyCandidates({
    tickers,
    market: 'spot',
  });
  assert.equal(spotScan.lowerCircuitReboundCount, 1);
  assert.equal(spotScan.candidates.length, 1);
  assert.equal(spotScan.candidates[0].pair, 'PEPEUSDT');
  assert.equal(spotScan.candidates[0].signalType, 'LOWER_CIRCUIT_REBOUND');
  assert.equal(spotScan.candidates[0].direction, 'LONG');
  assert.equal(spotScan.candidates[0].stagePlan.stage1BookFraction, 0.45);
  assert.ok(spotScan.candidates[0].stagePlan.stage1GainPct <= 5.5);

  const futScan = scanAllBinanceRallyCandidates({
    tickers,
    market: 'futures',
  });
  const pepeFut = futScan.candidates.find((c) => c.pair === 'PEPEUSDT');
  assert.ok(pepeFut);
  assert.equal(pepeFut.signalType, 'LOWER_CIRCUIT_REBOUND');
  assert.equal(pepeFut.direction, 'LONG');

  // Build 15m capitulation downtrend candles ending in a strong bullish absorption hammer bounce
  const crashBars = [];
  let p = 1.0;
  for (let i = 0; i < 19; i += 1) {
    const prev = p;
    p = prev * 0.988;
    crashBars.push({
      open: prev,
      high: prev * 1.002,
      low: p * 0.996,
      close: p,
      volume: 1000,
    });
  }

  // Case A: Still bleeding red at new low -> Falling-Knife Shield MUST REJECT
  const fallingKnifeBars = [
    ...crashBars,
    {
      open: p,
      high: p * 1.001,
      low: p * 0.96,
      close: p * 0.962,
      volume: 3200,
    },
  ];
  const knifeDecision = evaluateAutonomousRallyEntry({
    pair: 'PEPEUSDT',
    market: 'spot',
    direction: 'LONG',
    signalType: 'LOWER_CIRCUIT_REBOUND',
    candles15m: fallingKnifeBars,
    change24hPct: -24.5,
  });
  assert.equal(knifeDecision.action, 'REJECT_WEAK');
  assert.equal(knifeDecision.approved, false);
  assert.match(knifeDecision.headline, /Falling-Knife Shield/i);

  // Case B: Capitulation wick swept low then closed strong green with 2.6x buyer volume -> ENTER_NOW_SNIPER!
  const floorSweep = p * 0.975;
  const bounceClose = p * 1.004;
  const reboundBars = [
    ...crashBars,
    {
      open: p * 0.992,
      high: bounceClose * 1.002,
      low: floorSweep,
      close: bounceClose,
      volume: 2800,
    },
  ];
  const bounceDecision = evaluateAutonomousRallyEntry({
    pair: 'PEPEUSDT',
    market: 'spot',
    direction: 'LONG',
    signalType: 'LOWER_CIRCUIT_REBOUND',
    candles15m: reboundBars,
    change24hPct: -24.5,
  });
  assert.equal(bounceDecision.action, 'ENTER_NOW_SNIPER');
  assert.equal(bounceDecision.approved, true);
  assert.ok(bounceDecision.confidenceScore >= 76);
  assert.ok(bounceDecision.adaptiveTrailCallbackPct <= 2.6);

  // Verify Lower Circuit Rebound Remark detection
  const remark = detectRallySelectedTradeRemark({
    strategyName: 'Shikari 24/7 Lower Circuit Rebound',
    setupLabel: 'Lower Circuit Floor Rebound',
    market: 'spot',
    direction: 'BUY',
  });
  assert.equal(remark.isRallySelected, true);
  assert.equal(remark.badgeText, 'Lower Circuit Rebound');
  assert.match(remark.remarkLine, /Lower Circuit Rebound me selected trade/i);
});



