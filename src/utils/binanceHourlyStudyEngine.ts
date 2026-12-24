export type HourlyTradeFlowPattern =
  | 'WHALE_LONG_ACCUMULATION'
  | 'WHALE_SHORT_DISTRIBUTION'
  | 'FUNDING_CARRY_SHORT_SQUEEZE'
  | 'FUNDING_CARRY_LONG_FLUSH'
  | 'SHORT_COVERING_BOUNCE'
  | 'LONG_LIQUIDATION_FLUSH'
  | 'CHOPPY_WHIPSAW_TRAP'
  | 'NEUTRAL_RANGE';

export type HourlyDirectionalBias = 'LONG' | 'SHORT' | 'NEUTRAL';

export type HourlyFollowThroughVerdict = 'CONFIRMED_WIN' | 'FALSE_SIGNAL' | 'NEUTRAL';

export interface RawHourlyBinanceCoinInput {
  pair: string;
  price: number;
  priceChange1hPct: number;
  priceChange24hPct: number;
  quoteVolume24hUsdt: number;
  fundingRatePct: number;
  openInterestDelta1hPct: number;
  topTraderLongPct: number;
  topTraderLongDelta1hPct: number;
  retailLongPct: number;
  takerBuySellRatio: number;
  wickVolatilityPct: number;
}

export interface HourlyBinanceCoinSnapshot extends RawHourlyBinanceCoinInput {
  symbol: string;
  pattern: HourlyTradeFlowPattern;
  patternLabel: string;
  predictedDirection: HourlyDirectionalBias;
  confidenceScore: number;
  howTradesAreBeingTaken: string;
  botAction: string;
  precautionNote: string;
  scoreAdjustment: number;
}

export interface HourlyVerificationItem {
  pair: string;
  symbol: string;
  previousPattern: HourlyTradeFlowPattern;
  predictedDirection: HourlyDirectionalBias;
  previousPrice: number;
  currentPrice: number;
  actualMove1hPct: number;
  verdict: HourlyFollowThroughVerdict;
}

export interface HourlyFollowThroughSummary {
  comparedToScanIso: string;
  checkedCount: number;
  confirmedWins: number;
  falseSignals: number;
  neutralCount: number;
  accuracyPct: number;
  avgDirectedMovePct: number;
  lessonFromOutcome: string;
  items: HourlyVerificationItem[];
}

export interface HourlyBinanceStudySnapshot {
  id: string;
  scannedAtIso: string;
  dateKey: string;
  hourLabel: string;
  trigger: 'startup' | 'scheduled_1h' | 'manual';
  source: 'binance_futures_live' | 'binance_spot_fallback' | 'synthetic_fallback';
  marketRegime: 'BULL_EXPANSION' | 'BEAR_DISTRIBUTION' | 'SHORT_SQUEEZE_CARRY' | 'CHOPPY_WHIPSAW' | 'MIXED_ROTATION';
  recommendedBias: HourlyDirectionalBias;
  recommendedMaxLeverage: number;
  dominantFlowSummary: string;
  coinsStudied: HourlyBinanceCoinSnapshot[];
  topSetups: HourlyBinanceCoinSnapshot[];
  trapAlerts: HourlyBinanceCoinSnapshot[];
  verificationOfPreviousHour: HourlyFollowThroughSummary | null;
  adaptiveRulesApplied: string[];
}

export interface HourlyTimelineItem {
  id: string;
  scannedAtIso: string;
  hourLabel: string;
  marketRegime: HourlyBinanceStudySnapshot['marketRegime'];
  recommendedBias: HourlyDirectionalBias;
  dominantFlowSummary: string;
  topPairSummary: string;
  verificationAccuracyPct: number | null;
  verifiedWins: number;
  verifiedTotal: number;
}

export interface AdminDailyLearningBullet {
  id: string;
  title: string;
  detail: string;
  metricBadge?: string;
  severity?: 'positive' | 'caution' | 'critical' | 'info';
}

export interface Last24hTradeHighlight {
  pair: string;
  side: string;
  botLabel: string;
  netPnlUsdt: number;
  roiPct: number;
}

export interface Last24hBotBucketStats {
  botKey: 'futures' | 'spot' | 'paper_futures' | 'paper_spot';
  label: string;
  isReal: boolean;
  closedTrades: number;
  profitTrades: number;
  lossTrades: number;
  breakevenTrades: number;
  winRatePct: number;
  grossProfitUsdt: number;
  grossLossUsdt: number;
  totalNetProfitUsdt: number;
  totalFeesUsdt: number;
  profitFactor: number;
  openTradesCount: number;
  openUnrealizedPnlUsdt: number;
  bestTrade: Last24hTradeHighlight | null;
  worstTrade: Last24hTradeHighlight | null;
}

export interface Last24hTradingStatsReport {
  windowHours: 24;
  computedAtIso: string;
  closedTrades: number;
  profitTrades: number;
  lossTrades: number;
  breakevenTrades: number;
  winRatePct: number;
  grossProfitUsdt: number;
  grossLossUsdt: number;
  totalNetProfitUsdt: number;
  totalFeesUsdt: number;
  profitFactor: number;
  openTradesCount: number;
  openUnrealizedPnlUsdt: number;
  bestTrade: Last24hTradeHighlight | null;
  worstTrade: Last24hTradeHighlight | null;
  byBot: Record<'futures' | 'spot' | 'paper_futures' | 'paper_spot', Last24hBotBucketStats>;
}

export interface AdminDailyLearningDigest {
  dateKey: string;
  generatedAtIso: string;
  nextScanAtIso: string;
  intervalMinutes: number;
  totalScansToday: number;
  latestScanId: string | null;
  latestHourLabel: string;
  source: HourlyBinanceStudySnapshot['source'];
  dominantRegimeToday: HourlyBinanceStudySnapshot['marketRegime'];
  recommendedStrategyBias: HourlyDirectionalBias;
  recommendedMaxLeverage: number;
  verifiedCallsCount: number;
  verifiedWinsCount: number;
  verifiedWinRatePct: number;
  topMomentumCoins: string[];
  fundingCarryCoins: string[];
  trapCoinsToAvoid: string[];
  headlineForAdmin: string;
  /** Pillar 1: Aaj Kya Sikhe (What the bot learned today from hourly Binance trade flows) */
  whatWasLearned: AdminDailyLearningBullet[];
  /** Pillar 2: Us Se Kya Hoga (Expected impact on bot win-rate, PnL, and strategy bias) */
  expectedImpact: AdminDailyLearningBullet[];
  /** Pillar 3: Kya Savdhani Liya Jayega (Concrete risk guardrails & precautions enforced) */
  precautionsTaken: AdminDailyLearningBullet[];
  hourlyTimeline: HourlyTimelineItem[];
  last24hStats?: Last24hTradingStatsReport;
  plainTextBrief: string;
}

export interface ArchivedAdminLearningDay {
  dateKey: string;
  generatedAtIso: string;
  totalScansToday: number;
  verifiedWinRatePct: number;
  dominantRegimeToday: string;
  recommendedStrategyBias: HourlyDirectionalBias;
  recommendedMaxLeverage: number;
  headlineForAdmin: string;
  whatWasLearnedSummary: string[];
  expectedImpactSummary: string[];
  precautionsSummary: string[];
}

export interface LearnedPairAdjustment {
  pair: string;
  pattern: HourlyTradeFlowPattern;
  preferredDirection: HourlyDirectionalBias;
  scoreDelta: number;
  blockChasing: boolean;
  reason: string;
}

export function toUtcDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function formatHourLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '00:00 UTC';
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} UTC`;
}

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Classifies how new trades are being entered on Binance Futures for a single coin
 * over the latest 1-hour window using Open Interest, Top Trader positioning,
 * Retail crowding, Funding Rate, Taker aggression, and Wick Volatility.
 */
export function classifyHourlyBinanceCoinFlow(
  raw: RawHourlyBinanceCoinInput
): HourlyBinanceCoinSnapshot {
  const pair = String(raw.pair || 'BTCUSDT').toUpperCase();
  const symbol = pair.replace(/USDT$/i, '');
  const price = Math.max(0, Number(raw.price) || 0);
  const priceChange1hPct = round2(raw.priceChange1hPct);
  const priceChange24hPct = round2(raw.priceChange24hPct);
  const quoteVolume24hUsdt = Math.max(0, Number(raw.quoteVolume24hUsdt) || 0);
  const fundingRatePct = Number((Number(raw.fundingRatePct) || 0).toFixed(4));
  const openInterestDelta1hPct = round2(raw.openInterestDelta1hPct);
  const topTraderLongPct = round2(clamp(raw.topTraderLongPct || 50, 5, 95));
  const topTraderLongDelta1hPct = round2(raw.topTraderLongDelta1hPct);
  const retailLongPct = round2(clamp(raw.retailLongPct || 50, 5, 95));
  const takerBuySellRatio = round2(clamp(raw.takerBuySellRatio || 1, 0.2, 5));
  const wickVolatilityPct = round2(Math.max(0, raw.wickVolatilityPct || 0));

  let pattern: HourlyTradeFlowPattern = 'NEUTRAL_RANGE';
  let patternLabel = 'Balanced Range';
  let predictedDirection: HourlyDirectionalBias = 'NEUTRAL';
  let confidenceScore = 52;
  let howTradesAreBeingTaken = 'Balanced 1h flow — no dominant institutional push yet.';
  let botAction = 'Wait for clearer 1h OI + top-trader alignment before opening.';
  let precautionNote = 'Avoid forcing entries inside low-conviction chop.';
  let scoreAdjustment = 0;

  // 1. Extreme negative funding + overcrowded retail shorts + whales holding/leaning Long (ANT 4x style)
  if (
    fundingRatePct <= -0.02 &&
    (topTraderLongPct >= 52 || topTraderLongDelta1hPct >= 0.4 || priceChange1hPct >= -0.25)
  ) {
    pattern = 'FUNDING_CARRY_SHORT_SQUEEZE';
    patternLabel = 'Funding Carry Squeeze (LONG)';
    predictedDirection = 'LONG';
    confidenceScore = Math.round(
      clamp(74 + Math.abs(fundingRatePct) * 180 + Math.max(0, topTraderLongPct - 50) * 0.6, 72, 95)
    );
    howTradesAreBeingTaken = `Crowd heavily shorting (Funding ${fundingRatePct.toFixed(3)}%); Top Traders ${topTraderLongPct.toFixed(1)}% Long collecting funding carry + squeeze fuel.`;
    botAction = 'Prioritize 3x–4x Pullback LONG entries (Top-Trader Carry Edge +8 score).';
    precautionNote = 'Do not chase green vertical spikes; use pullback limit entry with 2.4% wide SL.';
    scoreAdjustment = 8;
  }
  // 2. Extreme positive funding + overcrowded retail longs + whales trimming/shorting
  else if (
    fundingRatePct >= 0.03 &&
    retailLongPct >= 60 &&
    (topTraderLongDelta1hPct <= -0.3 || topTraderLongPct < retailLongPct - 4)
  ) {
    pattern = 'FUNDING_CARRY_LONG_FLUSH';
    patternLabel = 'Crowded Long Flush (SHORT)';
    predictedDirection = 'SHORT';
    confidenceScore = Math.round(
      clamp(72 + fundingRatePct * 160 + (retailLongPct - 55) * 0.7, 70, 94)
    );
    howTradesAreBeingTaken = `Retail crowded Long (${retailLongPct.toFixed(0)}%, Funding +${fundingRatePct.toFixed(3)}%) while Top Traders trim (${topTraderLongDelta1hPct >= 0 ? '+' : ''}${topTraderLongDelta1hPct.toFixed(1)}% 1h).`;
    botAction = 'Favor 3x–4x Pullback SHORT on weak bounces (+7 score) & block FOMO Longs.';
    precautionNote = 'Keep leverage <= 4x to survive final retail squeeze wick before drop.';
    scoreAdjustment = 7;
  }
  // 3. Fresh Whale Long Accumulation (OI rising + Top Traders adding Long + Taker/Price supportive)
  else if (
    openInterestDelta1hPct >= 0.6 &&
    priceChange1hPct >= 0.35 &&
    (topTraderLongPct >= 53 || topTraderLongDelta1hPct >= 0.5 || takerBuySellRatio >= 1.05)
  ) {
    pattern = 'WHALE_LONG_ACCUMULATION';
    patternLabel = 'Fresh Whale Longs';
    predictedDirection = 'LONG';
    confidenceScore = Math.round(
      clamp(
        68 +
          openInterestDelta1hPct * 3.5 +
          Math.max(0, topTraderLongPct - 50) * 0.5 +
          (takerBuySellRatio > 1 ? (takerBuySellRatio - 1) * 18 : 0),
        66,
        93
      )
    );
    howTradesAreBeingTaken = `New Long positions opening: OI +${openInterestDelta1hPct.toFixed(2)}% (1h), Top Traders ${topTraderLongPct.toFixed(1)}% Long, Taker B/S ${takerBuySellRatio.toFixed(2)}x.`;
    botAction = 'Allow 4x Top-Trader Swing LONG on minor pullback (+6 score boost).';
    precautionNote = 'Lock fee-cleared Break-Even at +1.2% and book 35% partial profit at +2.6%.';
    scoreAdjustment = 6;
  }
  // 4. Fresh Whale Short Distribution (OI rising + Price dropping + Top Traders Short / Taker Selling)
  else if (
    openInterestDelta1hPct >= 0.6 &&
    priceChange1hPct <= -0.35 &&
    (topTraderLongPct <= 48 || topTraderLongDelta1hPct <= -0.5 || takerBuySellRatio <= 0.96)
  ) {
    pattern = 'WHALE_SHORT_DISTRIBUTION';
    patternLabel = 'Fresh Whale Shorts';
    predictedDirection = 'SHORT';
    confidenceScore = Math.round(
      clamp(
        68 +
          openInterestDelta1hPct * 3.5 +
          Math.max(0, 50 - topTraderLongPct) * 0.5 +
          (takerBuySellRatio < 1 ? (1 - takerBuySellRatio) * 18 : 0),
        66,
        93
      )
    );
    howTradesAreBeingTaken = `Fresh Short positions building: OI +${openInterestDelta1hPct.toFixed(2)}% while price fell ${priceChange1hPct.toFixed(2)}% (1h), Top Traders ${topTraderLongPct.toFixed(1)}% Long.`;
    botAction = 'Allow 4x Swing SHORT on weak bounce retest (+6 score) & block counter-trend Longs.';
    precautionNote = 'Respect BTC crash/bounce shield — never catch falling knives with Spot/Longs.';
    scoreAdjustment = 6;
  }
  // 5. Short-Covering Bounce (Price up, OI falling -> closing shorts, NOT fresh buying)
  else if (priceChange1hPct >= 0.45 && openInterestDelta1hPct <= -0.6) {
    pattern = 'SHORT_COVERING_BOUNCE';
    patternLabel = 'Short-Covering Trap';
    predictedDirection = 'NEUTRAL';
    confidenceScore = Math.round(clamp(62 + Math.abs(openInterestDelta1hPct) * 3, 60, 86));
    howTradesAreBeingTaken = `Price rose +${priceChange1hPct.toFixed(2)}% while OI dropped ${openInterestDelta1hPct.toFixed(2)}% — traders closing old shorts rather than opening fresh longs.`;
    botAction = 'Avoid FOMO Long chase (-6 penalty); wait for OI to turn positive on retest.';
    precautionNote = 'Short-covering rallies fade fast — do not chase breakout candles.';
    scoreAdjustment = -6;
  }
  // 6. Long Liquidation Flush (Price down, OI falling -> forced liquidations)
  else if (priceChange1hPct <= -0.45 && openInterestDelta1hPct <= -0.6) {
    pattern = 'LONG_LIQUIDATION_FLUSH';
    patternLabel = 'Long Liquidation Flush';
    predictedDirection = 'NEUTRAL';
    confidenceScore = Math.round(clamp(64 + Math.abs(openInterestDelta1hPct) * 3, 62, 88));
    howTradesAreBeingTaken = `Forced long liquidations: price ${priceChange1hPct.toFixed(2)}% and OI washed out ${openInterestDelta1hPct.toFixed(2)}% in 1h.`;
    botAction = 'Pause new Shorts & Longs (-5 penalty) until 15m/1h candle stabilizes.';
    precautionNote = 'Post-liquidation V-wicks stop out late shorts AND early longs — wait 15–30m.';
    scoreAdjustment = -5;
  }
  // 7. Choppy Stop-Hunt Whipsaw
  else if (wickVolatilityPct >= 1.65 && Math.abs(priceChange1hPct) < 0.75) {
    pattern = 'CHOPPY_WHIPSAW_TRAP';
    patternLabel = 'Whipsaw Stop-Hunt';
    predictedDirection = 'NEUTRAL';
    confidenceScore = Math.round(clamp(60 + wickVolatilityPct * 8, 60, 88));
    howTradesAreBeingTaken = `High 1h wick noise (${wickVolatilityPct.toFixed(2)}% range) with flat close (${priceChange1hPct >= 0 ? '+' : ''}${priceChange1hPct.toFixed(2)}%) — stop-hunting both sides.`;
    botAction = 'Stay flat / enforce 240s+ cooldown (-7 penalty) until clean breakout closes.';
    precautionNote = 'Tight Stop-Loss gets hunted here — only trade wide 2.4%+ Swing SL or stay flat.';
    scoreAdjustment = -7;
  }

  return {
    pair,
    symbol,
    price,
    priceChange1hPct,
    priceChange24hPct,
    quoteVolume24hUsdt,
    fundingRatePct,
    openInterestDelta1hPct,
    topTraderLongPct,
    topTraderLongDelta1hPct,
    retailLongPct,
    takerBuySellRatio,
    wickVolatilityPct,
    pattern,
    patternLabel,
    predictedDirection,
    confidenceScore,
    howTradesAreBeingTaken,
    botAction,
    precautionNote,
    scoreAdjustment,
  };
}

/**
 * Audits the previous hour's directional calls against actual current prices
 * so the bot objectively measures whether its hourly Binance study is accurate.
 */
export function verifyPreviousHourlyStudy(
  previousSnapshot: HourlyBinanceStudySnapshot | null,
  currentCoins: HourlyBinanceCoinSnapshot[]
): HourlyFollowThroughSummary | null {
  if (!previousSnapshot || previousSnapshot.coinsStudied.length === 0) return null;
  const currentByPair = new Map(currentCoins.map((c) => [c.pair, c]));
  const items: HourlyVerificationItem[] = [];

  for (const prev of previousSnapshot.coinsStudied) {
    if (prev.predictedDirection === 'NEUTRAL' || prev.price <= 0) continue;
    const curr = currentByPair.get(prev.pair);
    if (!curr || curr.price <= 0) continue;
    const rawMovePct = ((curr.price - prev.price) / prev.price) * 100;
    const directedMovePct = prev.predictedDirection === 'LONG' ? rawMovePct : -rawMovePct;
    let verdict: HourlyFollowThroughVerdict = 'NEUTRAL';
    if (directedMovePct >= 0.18) verdict = 'CONFIRMED_WIN';
    else if (directedMovePct <= -0.22) verdict = 'FALSE_SIGNAL';

    items.push({
      pair: prev.pair,
      symbol: prev.symbol,
      previousPattern: prev.pattern,
      predictedDirection: prev.predictedDirection,
      previousPrice: prev.price,
      currentPrice: curr.price,
      actualMove1hPct: round2(rawMovePct),
      verdict,
    });
  }

  if (items.length === 0) {
    return {
      comparedToScanIso: previousSnapshot.scannedAtIso,
      checkedCount: 0,
      confirmedWins: 0,
      falseSignals: 0,
      neutralCount: 0,
      accuracyPct: 0,
      avgDirectedMovePct: 0,
      lessonFromOutcome: 'Previous hour was defensive/neutral — capital preserved with zero forced signals.',
      items: [],
    };
  }

  const confirmedWins = items.filter((i) => i.verdict === 'CONFIRMED_WIN').length;
  const falseSignals = items.filter((i) => i.verdict === 'FALSE_SIGNAL').length;
  const neutralCount = items.filter((i) => i.verdict === 'NEUTRAL').length;
  const decisive = confirmedWins + falseSignals;
  const accuracyPct = decisive > 0 ? round2((confirmedWins / decisive) * 100) : 50;
  const totalDirected = items.reduce(
    (sum, i) => sum + (i.predictedDirection === 'LONG' ? i.actualMove1hPct : -i.actualMove1hPct),
    0
  );
  const avgDirectedMovePct = round2(totalDirected / items.length);

  const lessonFromOutcome =
    decisive === 0
      ? `Checked ${items.length} previous-hour setups — market stayed flat (avg ${avgDirectedMovePct >= 0 ? '+' : ''}${avgDirectedMovePct}%). Patience rewarded.`
      : accuracyPct >= 65
        ? `Previous hour calls delivered ${accuracyPct}% verified accuracy (${confirmedWins}W/${falseSignals}L, avg ${avgDirectedMovePct >= 0 ? '+' : ''}${avgDirectedMovePct}% move) — keeping Top-Trader 4x Swing alignment active.`
        : `Previous hour saw reversal noise (${confirmedWins}W/${falseSignals}L, ${accuracyPct}% accuracy) — tightening pullback filter & holding leverage at 3x–4x defensive cap.`;

  return {
    comparedToScanIso: previousSnapshot.scannedAtIso,
    checkedCount: items.length,
    confirmedWins,
    falseSignals,
    neutralCount,
    accuracyPct,
    avgDirectedMovePct,
    lessonFromOutcome,
    items,
  };
}

/**
 * Builds a complete hourly Binance market-flow study snapshot from raw coin inputs.
 */
export function buildHourlyBinanceStudySnapshot(params: {
  rawCoins: RawHourlyBinanceCoinInput[];
  scannedAtIso?: string;
  trigger: HourlyBinanceStudySnapshot['trigger'];
  source: HourlyBinanceStudySnapshot['source'];
  previousSnapshot?: HourlyBinanceStudySnapshot | null;
}): HourlyBinanceStudySnapshot {
  const scannedAtIso = params.scannedAtIso ?? new Date().toISOString();
  const dateKey = toUtcDateKey(scannedAtIso);
  const hourLabel = formatHourLabel(scannedAtIso);
  const coinsStudied = params.rawCoins
    .map(classifyHourlyBinanceCoinFlow)
    .sort((a, b) => b.confidenceScore - a.confidenceScore);

  const longSetups = coinsStudied.filter((c) => c.predictedDirection === 'LONG');
  const shortSetups = coinsStudied.filter((c) => c.predictedDirection === 'SHORT');
  const fundingSqueezeCount = coinsStudied.filter(
    (c) => c.pattern === 'FUNDING_CARRY_SHORT_SQUEEZE'
  ).length;
  const trapAlerts = coinsStudied.filter(
    (c) =>
      c.pattern === 'SHORT_COVERING_BOUNCE' ||
      c.pattern === 'LONG_LIQUIDATION_FLUSH' ||
      c.pattern === 'CHOPPY_WHIPSAW_TRAP'
  );

  let marketRegime: HourlyBinanceStudySnapshot['marketRegime'] = 'MIXED_ROTATION';
  let recommendedBias: HourlyDirectionalBias = 'NEUTRAL';
  let recommendedMaxLeverage = 4;

  if (fundingSqueezeCount >= 2 || (fundingSqueezeCount >= 1 && longSetups.length > shortSetups.length)) {
    marketRegime = 'SHORT_SQUEEZE_CARRY';
    recommendedBias = 'LONG';
    recommendedMaxLeverage = 4;
  } else if (trapAlerts.length >= Math.ceil(coinsStudied.length * 0.45)) {
    marketRegime = 'CHOPPY_WHIPSAW';
    recommendedBias = 'NEUTRAL';
    recommendedMaxLeverage = 3;
  } else if (longSetups.length >= shortSetups.length + 2) {
    marketRegime = 'BULL_EXPANSION';
    recommendedBias = 'LONG';
    recommendedMaxLeverage = 4;
  } else if (shortSetups.length >= longSetups.length + 2) {
    marketRegime = 'BEAR_DISTRIBUTION';
    recommendedBias = 'SHORT';
    recommendedMaxLeverage = 4;
  }

  const verificationOfPreviousHour = verifyPreviousHourlyStudy(
    params.previousSnapshot ?? null,
    coinsStudied
  );

  if (
    verificationOfPreviousHour &&
    verificationOfPreviousHour.checkedCount >= 2 &&
    verificationOfPreviousHour.accuracyPct < 45
  ) {
    recommendedMaxLeverage = 3;
  }

  const topSetups = coinsStudied
    .filter((c) => c.predictedDirection !== 'NEUTRAL')
    .slice(0, 4);

  const topNames = topSetups.map((c) => `${c.symbol} (${c.predictedDirection})`).join(', ');
  const dominantFlowSummary =
    marketRegime === 'SHORT_SQUEEZE_CARRY'
      ? `Crowded shorts paying funding carry — Top Traders accumulating Longs in ${topNames || 'major pairs'}.`
      : marketRegime === 'BULL_EXPANSION'
        ? `Fresh institutional Long positions opening with rising OI in ${topNames || 'top pairs'}.`
        : marketRegime === 'BEAR_DISTRIBUTION'
          ? `Fresh Short positions building with rising OI on red candles in ${topNames || 'weak pairs'}.`
          : marketRegime === 'CHOPPY_WHIPSAW'
            ? `Whipsaw / liquidation stop-hunt hour (${trapAlerts.length} trap coins detected) — defensive stance enforced.`
            : `Selective rotation on Binance (${longSetups.length} Long / ${shortSetups.length} Short setups) — pullback-only entries.`;

  const adaptiveRulesApplied: string[] = [];
  if (recommendedBias === 'LONG') {
    adaptiveRulesApplied.push('Boost Top-Trader Swing LONG entries (+6 to +8 score) on rising-OI pullback setups.');
  } else if (recommendedBias === 'SHORT') {
    adaptiveRulesApplied.push('Prioritize Pullback SHORT entries on whale distribution & block counter-trend FOMO Longs.');
  } else {
    adaptiveRulesApplied.push('Raise entry selectivity & keep 240s cooldown to avoid sideways stop-hunts.');
  }
  if (trapAlerts.length > 0) {
    adaptiveRulesApplied.push(
      `Trap shield active on ${trapAlerts
        .slice(0, 3)
        .map((t) => t.symbol)
        .join(', ')} (${trapAlerts[0].patternLabel}).`
    );
  }
  adaptiveRulesApplied.push(`Leverage hard-capped at ${recommendedMaxLeverage}x isolated (25x–50x liquidation risk blocked).`);

  return {
    id: `hstudy_${Date.parse(scannedAtIso) || Date.now()}`,
    scannedAtIso,
    dateKey,
    hourLabel,
    trigger: params.trigger,
    source: params.source,
    marketRegime,
    recommendedBias,
    recommendedMaxLeverage,
    dominantFlowSummary,
    coinsStudied,
    topSetups,
    trapAlerts,
    verificationOfPreviousHour,
    adaptiveRulesApplied,
  };
}

/**
 * Extracts pair-level adaptive score adjustments from the latest hourly study
 * so the Paper & Real Futures bots directly learn from every 1-hour Binance scan.
 */
export function buildLearnedPairAdjustments(
  latestSnapshot: HourlyBinanceStudySnapshot | null
): Record<string, LearnedPairAdjustment> {
  if (!latestSnapshot) return {};
  const map: Record<string, LearnedPairAdjustment> = {};
  for (const coin of latestSnapshot.coinsStudied) {
    map[coin.pair] = {
      pair: coin.pair,
      pattern: coin.pattern,
      preferredDirection: coin.predictedDirection,
      scoreDelta: coin.scoreAdjustment,
      blockChasing:
        coin.pattern === 'SHORT_COVERING_BOUNCE' ||
        coin.pattern === 'LONG_LIQUIDATION_FLUSH' ||
        coin.pattern === 'CHOPPY_WHIPSAW_TRAP',
      reason: `${coin.patternLabel}: ${coin.botAction}`,
    };
  }
  return map;
}

/**
 * Aggregates all hourly Binance studies from today into a structured Admin Daily Report
 * answering:
 *   1. Aaj Kya Sikhe (What Was Learned Today)
 *   2. Us Se Kya Hoga (Expected Impact & Bot Strategy Upgrades)
 *   3. Kya Savdhani Liya Jayega (Precautions & Risk Guardrails Enforced)
 */
export function buildAdminDailyLearningDigest(params: {
  snapshots: HourlyBinanceStudySnapshot[];
  nowIso?: string;
  intervalMinutes?: number;
}): AdminDailyLearningDigest {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const intervalMinutes = params.intervalMinutes ?? 60;
  const dateKey = toUtcDateKey(nowIso);

  const sortedAll = [...params.snapshots].sort(
    (a, b) => Date.parse(b.scannedAtIso) - Date.parse(a.scannedAtIso)
  );
  const todayScans = sortedAll.filter((s) => s.dateKey === dateKey);
  const workingScans = todayScans.length > 0 ? todayScans : sortedAll.slice(0, 1);
  const latest = workingScans[0] ?? null;

  const lastScanMs = latest ? Date.parse(latest.scannedAtIso) : Date.parse(nowIso);
  const nextScanAtIso = new Date(
    (Number.isFinite(lastScanMs) ? lastScanMs : Date.now()) + intervalMinutes * 60 * 1000
  ).toISOString();

  // Aggregate regime votes & verified follow-through stats across today's scans
  const regimeCounts = new Map<HourlyBinanceStudySnapshot['marketRegime'], number>();
  let verifiedWinsCount = 0;
  let verifiedFalseCount = 0;
  const momentumCount = new Map<string, number>();
  const fundingCarrySet = new Set<string>();
  const trapSet = new Set<string>();

  for (const scan of workingScans) {
    regimeCounts.set(scan.marketRegime, (regimeCounts.get(scan.marketRegime) ?? 0) + 1);
    if (scan.verificationOfPreviousHour) {
      verifiedWinsCount += scan.verificationOfPreviousHour.confirmedWins;
      verifiedFalseCount += scan.verificationOfPreviousHour.falseSignals;
    }
    for (const c of scan.coinsStudied) {
      if (c.pattern === 'WHALE_LONG_ACCUMULATION' || c.pattern === 'WHALE_SHORT_DISTRIBUTION') {
        const tag = `${c.symbol} ${c.predictedDirection}`;
        momentumCount.set(tag, (momentumCount.get(tag) ?? 0) + 1);
      }
      if (c.pattern === 'FUNDING_CARRY_SHORT_SQUEEZE' || c.pattern === 'FUNDING_CARRY_LONG_FLUSH') {
        fundingCarrySet.add(`${c.symbol} (${c.fundingRatePct >= 0 ? '+' : ''}${c.fundingRatePct.toFixed(3)}%)`);
      }
      if (
        c.pattern === 'SHORT_COVERING_BOUNCE' ||
        c.pattern === 'LONG_LIQUIDATION_FLUSH' ||
        c.pattern === 'CHOPPY_WHIPSAW_TRAP'
      ) {
        trapSet.add(c.symbol);
      }
    }
  }

  let dominantRegimeToday: HourlyBinanceStudySnapshot['marketRegime'] =
    latest?.marketRegime ?? 'MIXED_ROTATION';
  let topRegimeVotes = -1;
  for (const [reg, count] of regimeCounts.entries()) {
    if (count > topRegimeVotes) {
      topRegimeVotes = count;
      dominantRegimeToday = reg;
    }
  }

  const verifiedCallsCount = verifiedWinsCount + verifiedFalseCount;
  const verifiedWinRatePct =
    verifiedCallsCount > 0 ? round2((verifiedWinsCount / verifiedCallsCount) * 100) : 0;

  const topMomentumCoins = Array.from(momentumCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label]) => label);

  const fundingCarryCoins = Array.from(fundingCarrySet).slice(0, 4);
  const trapCoinsToAvoid = Array.from(trapSet).slice(0, 5);

  const recommendedStrategyBias: HourlyDirectionalBias = latest?.recommendedBias ?? 'NEUTRAL';
  const recommendedMaxLeverage = latest?.recommendedMaxLeverage ?? 4;

  // --- PILLAR 1: AAJ KYA SIKHE (What Was Learned Today) ---
  const whatWasLearned: AdminDailyLearningBullet[] = [];
  if (latest) {
    whatWasLearned.push({
      id: 'learned_regime',
      title: `Binance 1h New-Trade Flow: ${dominantRegimeToday.replace(/_/g, ' ')}`,
      detail: `${workingScans.length} hourly scan${workingScans.length === 1 ? '' : 's'} today showed: ${latest.dominantFlowSummary}`,
      metricBadge: `${workingScans.length}h Scans`,
      severity: dominantRegimeToday === 'CHOPPY_WHIPSAW' ? 'caution' : 'info',
    });

    if (topMomentumCoins.length > 0) {
      whatWasLearned.push({
        id: 'learned_whales',
        title: 'Fresh Whale Positions (OI + Top Traders Aligned)',
        detail: `Binance top traders actively opened new positions in ${topMomentumCoins.join(', ')} with rising Open Interest instead of chasing flat chop.`,
        metricBadge: `${topMomentumCoins.length} Active`,
        severity: 'positive',
      });
    }

    if (fundingCarryCoins.length > 0) {
      whatWasLearned.push({
        id: 'learned_funding',
        title: 'Funding-Rate Contrarian Carry Spotted',
        detail: `Extreme crowd positioning detected on ${fundingCarryCoins.join(', ')} — confirming how Binance top traders earn extra funding carry on the opposite side.`,
        metricBadge: 'Carry Edge',
        severity: 'positive',
      });
    }

    if (verifiedCallsCount > 0) {
      whatWasLearned.push({
        id: 'learned_accuracy',
        title: '1-Hour Follow-Through Self-Audit',
        detail: `Out of ${verifiedCallsCount} directional calls verified 1 hour later today, ${verifiedWinsCount} moved in our predicted direction (${verifiedWinRatePct}% accuracy) and ${verifiedFalseCount} reversed.`,
        metricBadge: `${verifiedWinRatePct}% Verified`,
        severity: verifiedWinRatePct >= 60 ? 'positive' : 'caution',
      });
    } else {
      whatWasLearned.push({
        id: 'learned_warmup',
        title: 'Baseline Hourly Snapshot Locked — 1h Audit Armed',
        detail: 'First hourly snapshot is recorded. On the next 1-hour scan, the bot will automatically score how each Binance flow signal followed through.',
        metricBadge: 'Audit Armed',
        severity: 'info',
      });
    }
  } else {
    whatWasLearned.push({
      id: 'learned_empty',
      title: 'Waiting for First Hourly Binance Scan',
      detail: 'Click "Run 1h Study Now" to capture live Binance top-trader positioning, OI delta, and funding rates immediately.',
      severity: 'info',
    });
  }

  // --- PILLAR 2: US SE KYA HOGA (Expected Impact & Bot Strategy Upgrades) ---
  const expectedImpact: AdminDailyLearningBullet[] = [
    {
      id: 'impact_bias',
      title: `Bot Strategy Bias Auto-Tuned to ${recommendedStrategyBias} (${recommendedMaxLeverage}x Max)`,
      detail:
        recommendedStrategyBias === 'LONG'
          ? 'Paper & Real Futures bots boost pullback LONG candidates (+6 to +8 score) on coins with rising OI + Top Trader accumulation, capturing cleaner multi-hour swings.'
          : recommendedStrategyBias === 'SHORT'
            ? 'Bot prioritizes pullback SHORT setups on whale distribution and avoids buying weak falling knives, protecting equity during selloffs.'
            : 'Bot tightens entry filters and avoids low-conviction sideways chop — fewer false stop-outs and higher win-rate quality.',
      metricBadge: `Bias: ${recommendedStrategyBias}`,
      severity: 'positive',
    },
    {
      id: 'impact_winrate',
      title: 'Higher Win Rate & Stronger Risk-to-Reward',
      detail:
        'Filtering out short-covering traps and combining Top-Trader 4x Swing wide SL (2.2%–2.8%) with +2.6% partial TP1 booking prevents noise stop-outs and lets winners run.',
      metricBadge: '35% TP1 + Trail',
      severity: 'positive',
    },
    {
      id: 'impact_funding',
      title: 'Extra Carry Edge + Lower Slippage Drag',
      detail:
        fundingCarryCoins.length > 0
          ? `Maker pullback limit entries + funding-carry alignment on ${fundingCarryCoins.slice(0, 2).join(', ')} reduce fee drag and avoid paying extreme funding to whales.`
          : 'Maker pullback entries and 240s cooldown cut overtrading fee bleed while waiting for verified institutional candles.',
      metricBadge: 'Maker Pullback',
      severity: 'info',
    },
  ];

  // --- PILLAR 3: KYA SAVDHANI LIYA JAYEGA (Precautions & Risk Guardrails Enforced) ---
  const precautionsTaken: AdminDailyLearningBullet[] = [
    {
      id: 'precaution_leverage',
      title: `Hard ${recommendedMaxLeverage}x Leverage Cap (25x–50x Leaderboard Trap Blocked)`,
      detail: `Even when top traders show high-leverage gains, our engine blocks >${recommendedMaxLeverage}x isolated leverage so normal 2.5%–3% Binance wicks can never trigger liquidation.`,
      metricBadge: `Max ${recommendedMaxLeverage}x`,
      severity: 'critical',
    },
    {
      id: 'precaution_traps',
      title:
        trapCoinsToAvoid.length > 0
          ? `FOMO & Stop-Hunt Shield Active on ${trapCoinsToAvoid.slice(0, 3).join(', ')}`
          : 'Anti-FOMO Short-Covering & Liquidation Wick Shield Active',
      detail:
        trapCoinsToAvoid.length > 0
          ? `${trapCoinsToAvoid.join(', ')} showed falling-OI bounce, liquidation washout, or high-wick chop today — bot applies -5 to -7 score penalty and blocks chasing.`
          : 'Whenever price jumps while Open Interest falls (short-covering) or wicks spike >1.65%, the bot automatically blocks chase entries and waits for candle confirmation.',
      metricBadge: trapCoinsToAvoid.length > 0 ? `${trapCoinsToAvoid.length} Shielded` : 'Guard ON',
      severity: 'caution',
    },
    {
      id: 'precaution_capital',
      title: 'Fee-Cleared Break-Even Lock + BTC Crash Shield + Daily Loss Halt',
      detail:
        'Every open swing locks Break-Even (+0.22%) once profit crosses +1.2%, halts new entries if BTC dumps sharply, and enforces daily max-loss & consecutive-SL circuit breakers.',
      metricBadge: 'Auto-Shield ON',
      severity: 'caution',
    },
  ];

  const hourlyTimeline: HourlyTimelineItem[] = workingScans.slice(0, 24).map((scan) => ({
    id: scan.id,
    scannedAtIso: scan.scannedAtIso,
    hourLabel: scan.hourLabel,
    marketRegime: scan.marketRegime,
    recommendedBias: scan.recommendedBias,
    dominantFlowSummary: scan.dominantFlowSummary,
    topPairSummary:
      scan.topSetups
        .slice(0, 3)
        .map((c) => `${c.symbol} ${c.predictedDirection} (${c.patternLabel})`)
        .join(' · ') || 'Defensive / Wait for clean setup',
    verificationAccuracyPct:
      scan.verificationOfPreviousHour && scan.verificationOfPreviousHour.checkedCount > 0
        ? scan.verificationOfPreviousHour.accuracyPct
        : null,
    verifiedWins: scan.verificationOfPreviousHour?.confirmedWins ?? 0,
    verifiedTotal:
      (scan.verificationOfPreviousHour?.confirmedWins ?? 0) +
      (scan.verificationOfPreviousHour?.falseSignals ?? 0),
  }));

  const headlineForAdmin = latest
    ? `${dateKey} Admin Brief (${workingScans.length} hourly scan${workingScans.length === 1 ? '' : 's'}): Market is ${dominantRegimeToday.replace(/_/g, ' ')} · Bot Bias ${recommendedStrategyBias} (${recommendedMaxLeverage}x max)${verifiedCallsCount > 0 ? ` · ${verifiedWinRatePct}% 1h verified accuracy` : ''}.`
    : `${dateKey} Admin Brief: Hourly Binance study ready — run first scan to start learning log.`;

  const plainTextBrief = formatAdminDailyBriefText({
    dateKey,
    headlineForAdmin,
    whatWasLearned,
    expectedImpact,
    precautionsTaken,
    latest,
  });

  return {
    dateKey,
    generatedAtIso: nowIso,
    nextScanAtIso,
    intervalMinutes,
    totalScansToday: workingScans.length,
    latestScanId: latest?.id ?? null,
    latestHourLabel: latest?.hourLabel ?? formatHourLabel(nowIso),
    source: latest?.source ?? 'binance_futures_live',
    dominantRegimeToday,
    recommendedStrategyBias,
    recommendedMaxLeverage,
    verifiedCallsCount,
    verifiedWinsCount,
    verifiedWinRatePct,
    topMomentumCoins,
    fundingCarryCoins,
    trapCoinsToAvoid,
    headlineForAdmin,
    whatWasLearned,
    expectedImpact,
    precautionsTaken,
    hourlyTimeline,
    plainTextBrief,
  };
}

export function formatAdminDailyBriefText(params: {
  dateKey: string;
  headlineForAdmin: string;
  whatWasLearned: AdminDailyLearningBullet[];
  expectedImpact: AdminDailyLearningBullet[];
  precautionsTaken: AdminDailyLearningBullet[];
  latest: HourlyBinanceStudySnapshot | null;
}): string {
  const lines: string[] = [
    `SMART INVESTMENT — ADMIN DAILY BINANCE LEARNING REPORT (${params.dateKey})`,
    params.headlineForAdmin,
    '',
    '1. AAJ KYA SIKHE (What We Learned From Hourly Binance Scans):',
    ...params.whatWasLearned.map((b) => `- ${b.title}: ${b.detail}`),
    '',
    '2. US SE KYA HOGA (Expected Impact & Bot Strategy Upgrades):',
    ...params.expectedImpact.map((b) => `- ${b.title}: ${b.detail}`),
    '',
    '3. KYA SAVDHANI LIYA JAYEGA (Precautions & Risk Guardrails):',
    ...params.precautionsTaken.map((b) => `- ${b.title}: ${b.detail}`),
  ];

  if (params.latest && params.latest.topSetups.length > 0) {
    lines.push('', `LATEST 1H BINANCE NEW-TRADE FLOW (${params.latest.hourLabel}):`);
    for (const c of params.latest.topSetups.slice(0, 4)) {
      lines.push(
        `- ${c.symbol}: ${c.patternLabel} | OI 1h ${c.openInterestDelta1hPct >= 0 ? '+' : ''}${c.openInterestDelta1hPct}% | Top Traders ${c.topTraderLongPct}% Long | Funding ${c.fundingRatePct >= 0 ? '+' : ''}${c.fundingRatePct}%`
      );
    }
  }
  return lines.join('\n');
}

export interface RawBotTradeFor24hStats {
  pair: string;
  side?: string;
  status: 'OPEN' | 'CLOSED' | 'TEST' | string;
  netPnlUsdt: number;
  feeUsdt?: number;
  roiPct?: number;
  openedAtIso?: string | null;
  closedAtIso?: string | null;
}

const BOT_LABELS_24H: Record<
  'futures' | 'spot' | 'paper_futures' | 'paper_spot',
  { label: string; isReal: boolean }
> = {
  futures: { label: 'Real Futures', isReal: true },
  spot: { label: 'Real Spot', isReal: true },
  paper_futures: { label: 'Paper Futures', isReal: false },
  paper_spot: { label: 'Paper Spot', isReal: false },
};

function computeSingleBot24hStats(
  botKey: 'futures' | 'spot' | 'paper_futures' | 'paper_spot',
  records: RawBotTradeFor24hStats[],
  cutoffMs: number,
  openUnrealizedOverride?: number
): Last24hBotBucketStats {
  const meta = BOT_LABELS_24H[botKey];
  let closedTrades = 0;
  let profitTrades = 0;
  let lossTrades = 0;
  let breakevenTrades = 0;
  let grossProfitUsdt = 0;
  let grossLossUsdt = 0;
  let totalNetProfitUsdt = 0;
  let totalFeesUsdt = 0;
  let openTradesCount = 0;
  let openUnrealizedSum = 0;
  let bestTrade: Last24hTradeHighlight | null = null;
  let worstTrade: Last24hTradeHighlight | null = null;

  for (const r of records) {
    if (r.status === 'OPEN') {
      openTradesCount += 1;
      openUnrealizedSum += Number(r.netPnlUsdt) || 0;
      continue;
    }
    if (r.status !== 'CLOSED') continue;
    const ts = Date.parse(r.closedAtIso || r.openedAtIso || '');
    if (Number.isFinite(ts) && ts < cutoffMs) continue;

    const pnl = Number(r.netPnlUsdt) || 0;
    const fee = Math.abs(Number(r.feeUsdt) || 0);
    const roi = Number(r.roiPct) || 0;
    closedTrades += 1;
    totalNetProfitUsdt += pnl;
    totalFeesUsdt += fee;

    if (pnl > 0.0001) {
      profitTrades += 1;
      grossProfitUsdt += pnl;
    } else if (pnl < -0.0001) {
      lossTrades += 1;
      grossLossUsdt += Math.abs(pnl);
    } else {
      breakevenTrades += 1;
    }

    const highlight: Last24hTradeHighlight = {
      pair: String(r.pair || 'UNKNOWN').toUpperCase(),
      side: String(r.side || 'LONG').toUpperCase(),
      botLabel: meta.label,
      netPnlUsdt: round2(pnl),
      roiPct: round2(roi),
    };
    if (!bestTrade || pnl > bestTrade.netPnlUsdt) bestTrade = highlight;
    if (!worstTrade || pnl < worstTrade.netPnlUsdt) worstTrade = highlight;
  }

  const decisive = profitTrades + lossTrades;
  const winRatePct = decisive > 0 ? round2((profitTrades / decisive) * 100) : 0;
  const profitFactor =
    grossLossUsdt > 0
      ? round2(grossProfitUsdt / grossLossUsdt)
      : grossProfitUsdt > 0
        ? 9.99
        : 0;
  const openUnrealizedPnlUsdt = round2(
    typeof openUnrealizedOverride === 'number' && Number.isFinite(openUnrealizedOverride)
      ? openUnrealizedOverride
      : openUnrealizedSum
  );

  return {
    botKey,
    label: meta.label,
    isReal: meta.isReal,
    closedTrades,
    profitTrades,
    lossTrades,
    breakevenTrades,
    winRatePct,
    grossProfitUsdt: round2(grossProfitUsdt),
    grossLossUsdt: round2(grossLossUsdt),
    totalNetProfitUsdt: round2(totalNetProfitUsdt),
    totalFeesUsdt: round2(totalFeesUsdt),
    profitFactor,
    openTradesCount,
    openUnrealizedPnlUsdt,
    bestTrade,
    worstTrade,
  };
}

/**
 * Computes complete rolling Last 24 Hours trading stats (Profit Trades, Loss Trades,
 * Gross Profit, Gross Loss, Total Net Profit, Win Rate, Profit Factor, Open PnL,
 * Best & Worst Trade) across all 4 bots.
 */
export function buildLast24hBotStatsSummary(params: {
  nowIso?: string;
  realFuturesRecords?: RawBotTradeFor24hStats[];
  realSpotRecords?: RawBotTradeFor24hStats[];
  paperFuturesRecords?: RawBotTradeFor24hStats[];
  paperSpotRecords?: RawBotTradeFor24hStats[];
  realFuturesUnrealizedPnlUsdt?: number;
  paperFuturesUnrealizedPnlUsdt?: number;
  paperSpotUnrealizedPnlUsdt?: number;
}): Last24hTradingStatsReport {
  const computedAtIso = params.nowIso ?? new Date().toISOString();
  const nowMs = Date.parse(computedAtIso) || Date.now();
  const cutoffMs = nowMs - 24 * 60 * 60 * 1000;

  const byBot: Last24hTradingStatsReport['byBot'] = {
    futures: computeSingleBot24hStats(
      'futures',
      params.realFuturesRecords ?? [],
      cutoffMs,
      params.realFuturesUnrealizedPnlUsdt
    ),
    spot: computeSingleBot24hStats('spot', params.realSpotRecords ?? [], cutoffMs),
    paper_futures: computeSingleBot24hStats(
      'paper_futures',
      params.paperFuturesRecords ?? [],
      cutoffMs,
      params.paperFuturesUnrealizedPnlUsdt
    ),
    paper_spot: computeSingleBot24hStats(
      'paper_spot',
      params.paperSpotRecords ?? [],
      cutoffMs,
      params.paperSpotUnrealizedPnlUsdt
    ),
  };

  const buckets = Object.values(byBot);
  const closedTrades = buckets.reduce((s, b) => s + b.closedTrades, 0);
  const profitTrades = buckets.reduce((s, b) => s + b.profitTrades, 0);
  const lossTrades = buckets.reduce((s, b) => s + b.lossTrades, 0);
  const breakevenTrades = buckets.reduce((s, b) => s + b.breakevenTrades, 0);
  const grossProfitUsdt = round2(buckets.reduce((s, b) => s + b.grossProfitUsdt, 0));
  const grossLossUsdt = round2(buckets.reduce((s, b) => s + b.grossLossUsdt, 0));
  const totalNetProfitUsdt = round2(buckets.reduce((s, b) => s + b.totalNetProfitUsdt, 0));
  const totalFeesUsdt = round2(buckets.reduce((s, b) => s + b.totalFeesUsdt, 0));
  const openTradesCount = buckets.reduce((s, b) => s + b.openTradesCount, 0);
  const openUnrealizedPnlUsdt = round2(buckets.reduce((s, b) => s + b.openUnrealizedPnlUsdt, 0));

  const decisive = profitTrades + lossTrades;
  const winRatePct = decisive > 0 ? round2((profitTrades / decisive) * 100) : 0;
  const profitFactor =
    grossLossUsdt > 0
      ? round2(grossProfitUsdt / grossLossUsdt)
      : grossProfitUsdt > 0
        ? 9.99
        : 0;

  let bestTrade: Last24hTradeHighlight | null = null;
  let worstTrade: Last24hTradeHighlight | null = null;
  for (const b of buckets) {
    if (b.bestTrade && (!bestTrade || b.bestTrade.netPnlUsdt > bestTrade.netPnlUsdt)) {
      bestTrade = b.bestTrade;
    }
    if (b.worstTrade && (!worstTrade || b.worstTrade.netPnlUsdt < worstTrade.netPnlUsdt)) {
      worstTrade = b.worstTrade;
    }
  }

  return {
    windowHours: 24,
    computedAtIso,
    closedTrades,
    profitTrades,
    lossTrades,
    breakevenTrades,
    winRatePct,
    grossProfitUsdt,
    grossLossUsdt,
    totalNetProfitUsdt,
    totalFeesUsdt,
    profitFactor,
    openTradesCount,
    openUnrealizedPnlUsdt,
    bestTrade,
    worstTrade,
    byBot,
  };
}

export function attachLast24hStatsToDigest(
  digest: AdminDailyLearningDigest,
  stats: Last24hTradingStatsReport
): AdminDailyLearningDigest {
  const sign = (v: number) => `${v >= 0 ? '+' : '-'}$${Math.abs(v).toFixed(2)}`;
  const realNet = round2(stats.byBot.futures.totalNetProfitUsdt + stats.byBot.spot.totalNetProfitUsdt);
  const realWins = stats.byBot.futures.profitTrades + stats.byBot.spot.profitTrades;
  const realLosses = stats.byBot.futures.lossTrades + stats.byBot.spot.lossTrades;
  const paperNet = round2(
    stats.byBot.paper_futures.totalNetProfitUsdt + stats.byBot.paper_spot.totalNetProfitUsdt
  );
  const paperWins = stats.byBot.paper_futures.profitTrades + stats.byBot.paper_spot.profitTrades;
  const paperLosses = stats.byBot.paper_futures.lossTrades + stats.byBot.paper_spot.lossTrades;

  const topStatsLines = [
    `SMART INVESTMENT — ADMIN DAILY REPORT (${digest.dateKey})`,
    '=== TOP SUMMARY: REAL BOT & PAPER BOT (LAST 24 HOURS PROFIT) ===',
    `- REAL BOT (24h): ${sign(realNet)} (${realWins} Profit / ${realLosses} Loss) | Real Futures ${sign(stats.byBot.futures.totalNetProfitUsdt)} (${stats.byBot.futures.profitTrades}W/${stats.byBot.futures.lossTrades}L) | Real Spot ${sign(stats.byBot.spot.totalNetProfitUsdt)} (${stats.byBot.spot.profitTrades}W/${stats.byBot.spot.lossTrades}L)`,
    `- PAPER BOT (24h): ${sign(paperNet)} (${paperWins} Profit / ${paperLosses} Loss) | Paper Futures ${sign(stats.byBot.paper_futures.totalNetProfitUsdt)} (${stats.byBot.paper_futures.profitTrades}W/${stats.byBot.paper_futures.lossTrades}L) | Paper Spot ${sign(stats.byBot.paper_spot.totalNetProfitUsdt)} (${stats.byBot.paper_spot.profitTrades}W/${stats.byBot.paper_spot.lossTrades}L)`,
    `- COMBINED 24h: ${sign(stats.totalNetProfitUsdt)} (${stats.profitTrades} Profit Trades / ${stats.lossTrades} Loss Trades · Win Rate ${stats.winRatePct}% · Gross +$${stats.grossProfitUsdt.toFixed(2)} / -$${stats.grossLossUsdt.toFixed(2)} · Fees $${stats.totalFeesUsdt.toFixed(2)} · Open ${stats.openTradesCount} / uPnL ${sign(stats.openUnrealizedPnlUsdt)})`,
    ...(stats.bestTrade
      ? [`- Best Trade (24h): ${stats.bestTrade.pair} (${stats.bestTrade.botLabel}) ${sign(stats.bestTrade.netPnlUsdt)} (${stats.bestTrade.roiPct >= 0 ? '+' : ''}${stats.bestTrade.roiPct}%)`]
      : []),
    ...(stats.worstTrade && stats.worstTrade.netPnlUsdt < 0
      ? [`- Worst Trade (24h): ${stats.worstTrade.pair} (${stats.worstTrade.botLabel}) ${sign(stats.worstTrade.netPnlUsdt)} (${stats.worstTrade.roiPct}%)`]
      : []),
    '',
  ];

  return {
    ...digest,
    last24hStats: stats,
    plainTextBrief: `${topStatsLines.join('\n')}\n${digest.plainTextBrief}`,
  };
}

export function toArchivedAdminLearningDay(
  digest: AdminDailyLearningDigest
): ArchivedAdminLearningDay {
  return {
    dateKey: digest.dateKey,
    generatedAtIso: digest.generatedAtIso,
    totalScansToday: digest.totalScansToday,
    verifiedWinRatePct: digest.verifiedWinRatePct,
    dominantRegimeToday: digest.dominantRegimeToday,
    recommendedStrategyBias: digest.recommendedStrategyBias,
    recommendedMaxLeverage: digest.recommendedMaxLeverage,
    headlineForAdmin: digest.headlineForAdmin.slice(0, 240),
    whatWasLearnedSummary: digest.whatWasLearned
      .slice(0, 5)
      .map((b) => `${b.title}: ${b.detail}`.slice(0, 220)),
    expectedImpactSummary: digest.expectedImpact
      .slice(0, 5)
      .map((b) => `${b.title}: ${b.detail}`.slice(0, 220)),
    precautionsSummary: digest.precautionsTaken
      .slice(0, 5)
      .map((b) => `${b.title}: ${b.detail}`.slice(0, 220)),
  };
}

export const ADMIN_DAILY_NOTIFICATION_HOUR_LOCAL = 18; // 6:00 PM local time
export const ADMIN_DAILY_NOTIFICATION_MINUTE_LOCAL = 0;

/**
 * Formats a Date into YYYY-MM-DD in the user's local timezone so daily 6:00 PM
 * delivery tracks the admin's actual local calendar day.
 */
export function getLocalDateKey(now: Date): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function isAtOrAfterDailyNotificationTime(
  now: Date,
  targetHour: number = ADMIN_DAILY_NOTIFICATION_HOUR_LOCAL,
  targetMinute: number = ADMIN_DAILY_NOTIFICATION_MINUTE_LOCAL
): boolean {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetHour * 60 + targetMinute;
  return currentMinutes >= targetMinutes;
}

/**
 * Returns true once per local day at or after 6:00 PM local time if today's
 * Admin Daily Report notification has not yet been delivered.
 */
export function shouldDeliverDaily6PmAdminReport(
  now: Date,
  lastDeliveredLocalDateKey: string | null,
  targetHour: number = ADMIN_DAILY_NOTIFICATION_HOUR_LOCAL,
  targetMinute: number = ADMIN_DAILY_NOTIFICATION_MINUTE_LOCAL
): boolean {
  const todayKey = getLocalDateKey(now);
  if (lastDeliveredLocalDateKey === todayKey) return false;
  return isAtOrAfterDailyNotificationTime(now, targetHour, targetMinute);
}

export function formatNextDaily6PmScheduleLabel(
  now: Date,
  lastDeliveredLocalDateKey: string | null
): string {
  const todayKey = getLocalDateKey(now);
  if (lastDeliveredLocalDateKey === todayKey) {
    return 'Delivered Today · Next: Tomorrow 6:00 PM';
  }
  if (isAtOrAfterDailyNotificationTime(now)) {
    return 'Ready Now · Daily 6:00 PM Report';
  }
  return 'Next Auto-Alert: Today at 6:00 PM';
}

export interface AdminDaily6PmNotificationItem {
  id: string;
  title: string;
  detail: string;
  symbol: string;
  severity: 'info' | 'warning' | 'alert';
  timestamp: string;
  read: boolean;
}

export function buildAdminDaily6PmNotificationItem(
  digest: AdminDailyLearningDigest,
  localDateKey: string,
  deliveredTimeLabel: string = '6:00 PM Daily'
): AdminDaily6PmNotificationItem {
  const learned = digest.whatWasLearned[0]?.title || 'Hourly Binance flow analyzed';
  const impact =
    digest.expectedImpact[0]?.title || `Bot bias tuned to ${digest.recommendedStrategyBias}`;
  const precaution =
    digest.precautionsTaken[0]?.title ||
    `Hard ≤${digest.recommendedMaxLeverage}x leverage shield active`;
  const s24 = digest.last24hStats;
  const sign = (v: number) => `${v >= 0 ? '+' : '-'}$${Math.abs(v).toFixed(2)}`;
  const realNet = s24
    ? round2(s24.byBot.futures.totalNetProfitUsdt + s24.byBot.spot.totalNetProfitUsdt)
    : 0;
  const realW = s24 ? s24.byBot.futures.profitTrades + s24.byBot.spot.profitTrades : 0;
  const realL = s24 ? s24.byBot.futures.lossTrades + s24.byBot.spot.lossTrades : 0;
  const paperNet = s24
    ? round2(s24.byBot.paper_futures.totalNetProfitUsdt + s24.byBot.paper_spot.totalNetProfitUsdt)
    : 0;
  const paperW = s24 ? s24.byBot.paper_futures.profitTrades + s24.byBot.paper_spot.profitTrades : 0;
  const paperL = s24 ? s24.byBot.paper_futures.lossTrades + s24.byBot.paper_spot.lossTrades : 0;

  const statsPart = s24
    ? `Real Bot 24h: ${sign(realNet)} (${realW}W/${realL}L) | Paper Bot 24h: ${sign(paperNet)} (${paperW}W/${paperL}L) · Combined ${s24.profitTrades} Profit / ${s24.lossTrades} Loss (Win ${s24.winRatePct}%).`
    : `Scans Today: ${digest.totalScansToday} · Regime: ${digest.dominantRegimeToday.replace(/_/g, ' ')}.`;

  return {
    id: `admin-daily-6pm-${localDateKey}`,
    title: `Daily 6:00 PM Admin Report (${localDateKey})`,
    detail: `${statsPart} 1) Sikhe: ${learned}. 2) Asar: ${impact}. 3) Savdhani: ${precaution}.`,
    symbol: 'ADMIN 6PM',
    severity: s24 && realNet < 0 ? 'warning' : 'info',
    timestamp: deliveredTimeLabel,
    read: false,
  };
}

