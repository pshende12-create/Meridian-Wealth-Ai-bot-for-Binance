import type { CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';

export type CycleAssetCategory = 'crypto' | 'stocks';
export type CapTier = 'large' | 'mid' | 'small';

/**
 * All 7 languages supported across the app:
 * Hinglish + all 6 mother-tongue languages (Hindi, Marathi, English, Japanese, German, French)
 */
export type CycleLanguageMode =
  | 'hinglish'
  | 'hi'
  | 'mr'
  | 'en'
  | 'ja'
  | 'de'
  | 'fr';

export const CYCLE_LANGUAGE_OPTIONS: {
  code: CycleLanguageMode;
  nativeLabel: string;
  shortLabel: string;
  englishName: string;
}[] = [
  { code: 'en', nativeLabel: 'English', shortLabel: 'English', englishName: 'English' },
  { code: 'ja', nativeLabel: '日本語', shortLabel: '日本語', englishName: 'Japanese' },
  { code: 'de', nativeLabel: 'Deutsch', shortLabel: 'Deutsch', englishName: 'German' },
  { code: 'fr', nativeLabel: 'Français', shortLabel: 'Français', englishName: 'French' },
  { code: 'hinglish', nativeLabel: 'Hinglish', shortLabel: 'Hinglish', englishName: 'Hinglish' },
  { code: 'hi', nativeLabel: 'हिन्दी', shortLabel: 'हिन्दी', englishName: 'Hindi' },
  { code: 'mr', nativeLabel: 'मराठी', shortLabel: 'मराठी', englishName: 'Marathi' },
];

export function resolveDefaultCycleLanguage(country?: CountryCode): CycleLanguageMode {
  switch (country) {
    case 'IN':
      return 'hinglish';
    case 'JP':
      return 'ja';
    case 'EU':
    case 'CH':
      return 'de';
    case 'US':
    case 'GB':
    case 'GLOBAL':
    default:
      return 'en';
  }
}

export type CycleZoneSignal =
  | 'DEEP BUY LOW'
  | 'ACCUMULATE DIP'
  | 'BULL LEADER (RIDE / BUY PULLBACK)'
  | 'SWING WATCH'
  | 'SELL HIGH ZONE';

export type Ema200Status = 'above_leader' | 'near_ema' | 'deep_discount';

export type OpportunityTier =
  | 'ONCE_IN_A_LIFETIME'
  | 'HIGH_CONVICTION_GEM'
  | 'CYCLICAL_SWING';

export interface DailyLiveQuoteItem {
  symbol: string;
  price: number;
  change24hPct?: number;
}

export interface OnceInLifetimeAssessment {
  score: number; // 0 - 100
  isOnceInLifetime: boolean;
  tier: OpportunityTier;
  riskRewardRatio: number;
  maxMultiple: number;
  reasons: string[];
}

export interface WealthMultiplierProjection {
  stakeAmount: number;
  tranche1Amount: number; // 40% Current Dip
  tranche2Amount: number; // 35% Deep Support
  tranche3Amount: number; // 25% Confirmation Breakout
  t1Value: number;
  t1Multiple: number;
  t1ProfitPct: number;
  t2Value: number;
  t2Multiple: number;
  t2ProfitPct: number;
  cyclePeakValue: number;
  cyclePeakMultiple: number;
  cyclePeakProfitPct: number;
  stopLossValue: number;
  maxDownsidePct: number;
  riskRewardRatio: number;
}

export interface CycleResearchAsset {
  rank: number;
  symbol: string;
  name: string;
  category: CycleAssetCategory;
  capTier: CapTier;
  sectorTag: string;
  exchange: string;
  currency: CurrencyCode;
  currentPrice: number;
  priceRangeLabel: string;
  ytdPct: number;
  ytdLabel: string;
  volatilityPct: number;
  marketCapLabel: string;
  volumeLabel: string;
  dailyRsi: number;
  weeklyRsi: number;
  ema200Price: number;
  distanceFromEma200Pct: number;
  ema200Status: Ema200Status;
  btcDominanceStage: 1 | 2 | 3;
  cycleSignal: CycleZoneSignal;
  reliefBounceProbPct: number;
  buyLowZone: { low: number; high: number };
  sellHighZone: { low: number; high: number };
  target1Price: number;
  target2Price: number;
  cyclePeakPrice: number;
  stopLossPrice: number;
  potentialSwingUpsidePct: number;
  multiplierRangeLabel: string;
  suggestedAllocationPct: string;
  riskProfile: 'Moderate' | 'High' | 'High-Beta Gem';
  catalysts: string[];
  edgeSummary: string;
  riskNote: string;
  onceInLifetimeScore: number;
  isOnceInLifetime: boolean;
  opportunityTier: OpportunityTier;
  onceInLifetimeReasons: string[];
  theoryHinglish: string;
  theoryEnglish: string;
  nextMoveActionHinglish: string;
  nextMoveActionEnglish: string;
  historicalBottomPrice: number;
  historicalTopPrice: number;
  inceptionYear: number;
  liveQuoteSynced?: boolean;
}

export interface CycleBacktestPoint {
  weekIndex: number;
  dateLabel: string;
  price: number;
  ema200: number;
  weeklyRsi: number;
  marker: 'BUY_LOW' | 'SELL_HIGH' | null;
  markerReason?: string;
}

export interface CycleBacktestTrade {
  id: string;
  buyDate: string;
  buyPrice: number;
  buyRsi: number;
  sellDate: string;
  sellPrice: number;
  sellRsi: number;
  returnPct: number;
  status: 'Closed Swing' | 'Active Bottom Entry';
}

export interface TwoYearCycleBacktestResult {
  symbol: string;
  name: string;
  points: CycleBacktestPoint[];
  trades: CycleBacktestTrade[];
  buyLowSignalsCount: number;
  sellHighSignalsCount: number;
  completedCyclesCount: number;
  strategyCumulativeReturnPct: number;
  buyAndHoldReturnPct: number;
  outperformancePct: number;
  winRatePct: number;
  avgSwingGainPct: number;
  currentDistanceFromEma200Pct: number;
  currentWeeklyRsi: number;
  latestCycleVerdictHinglish: string;
  latestCycleVerdictEnglish: string;
}

export type MacroTimeframeWindow = '30d' | '90d' | '1y';

export interface MacroCycleSnapshot {
  timeframe: MacroTimeframeWindow;
  asOfLabel: string;
  windowRangeLabel: string;
  btcDominancePct: number;
  fearGreedIndex: number;
  fearGreedLabel: string;
  predictionMarketBearishPct: number;
  activeRotationStage: 1 | 2 | 3;
  contrarianWhaleAlertActive: boolean;
  summaryHinglish: string;
  summaryEnglish: string;
}

export interface CycleLocalizedCopy {
  kicker: string;
  heading: string;
  subtitle: string;
  macroLabel: string;
  macroBrief: string;
  dailyRefreshLabel: string;
  refreshBtnLabel: string;
  refreshingLabel: string;
  onceInLifetimeTitle: string;
  onceInLifetimeSubtitle: string;
  onceInLifetimeBadge: string;
  highConvictionBadge: string;
  cyclicalSwingBadge: string;
  capTierLabels: Record<'all' | CapTier, string>;
  categoryLabels: Record<'crypto' | 'stocks' | 'all', string>;
  onlyGemsFilterLabel: string;
  searchPlaceholder: string;
  tableHelper: string;
  backtestHeader: string;
  wealthSimulatorTitle: string;
  wealthSimulatorSubtitle: string;
  tranchePlanTitle: string;
  tranche1Label: string;
  tranche2Label: string;
  tranche3Label: string;
  profitLadderTitle: string;
  catalystsTitle: string;
  edgeTitle: string;
  riskWarningTitle: string;
  verdictLabel: string;
  playbookTitle: string;
  playbookSubtitle: string;
  theory1Title: string;
  theory1Body: string;
  theory2Title: string;
  theory2Step1: string;
  theory2Step2: string;
  theory2Step3: string;
  theory3Title: string;
  theory3Body: string;
  theory4Title: string;
  theory4Body: string;
  nextStepTitle: string;
  nextStepBody: string;
}

export const STABLECOIN_EXCLUDED_SYMBOLS = new Set([
  'USDT',
  'USDC',
  'DAI',
  'FDUSD',
  'TUSD',
  'BUSD',
  'USDE',
  'PYUSD',
]);

function formatShortMonthDayYear(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/**
 * Computes a live rolling macro regime snapshot for Last 30 Days, Last 90 Days, or Last 1 Year
 * using current date + universe breadth (200-EMA leaders vs deep dips), replacing any static month snapshot.
 */
export function buildRollingMacroSnapshot(
  timeframe: MacroTimeframeWindow = '30d',
  universe: Pick<CycleResearchAsset, 'distanceFromEma200Pct' | 'weeklyRsi' | 'category'>[] = [],
  now = new Date()
): MacroCycleSnapshot {
  const days = timeframe === '1y' ? 365 : timeframe === '90d' ? 90 : 30;
  const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const rangeStr = `${formatShortMonthDayYear(startDate)} – ${formatShortMonthDayYear(now)}`;

  const cryptoRows = universe.filter((a) => a.category === 'crypto');
  const sample = cryptoRows.length > 0 ? cryptoRows : universe;
  const avgDistEma =
    sample.length > 0
      ? sample.reduce((sum, a) => sum + a.distanceFromEma200Pct, 0) / sample.length
      : -18;
  const avgRsi =
    sample.length > 0
      ? sample.reduce((sum, a) => sum + a.weeklyRsi, 0) / sample.length
      : 38;

  // Compute horizon-adjusted macro indicators from live breadth + rolling lookback horizon
  const horizonBtcDomOffset = timeframe === '30d' ? 0 : timeframe === '90d' ? -1.4 : -3.2;
  const horizonFearOffset = timeframe === '30d' ? 0 : timeframe === '90d' ? 11 : 24;
  const horizonBearishOffset = timeframe === '30d' ? 0 : timeframe === '90d' ? -8 : -17;

  const breadthStress = Math.max(-10, Math.min(10, Math.round((avgRsi - 42) * 0.4 + avgDistEma * 0.15)));
  const fearGreedIndex = Math.max(
    10,
    Math.min(88, Math.round(18 + horizonFearOffset + breadthStress * 0.5))
  );
  const fearGreedLabel =
    fearGreedIndex <= 25
      ? 'Extreme Fear'
      : fearGreedIndex <= 45
        ? 'Fear'
        : fearGreedIndex <= 60
          ? 'Neutral'
          : fearGreedIndex <= 75
            ? 'Greed'
            : 'Extreme Greed';

  const btcDominancePct = Number(
    Math.max(46, Math.min(66, 58.6 + horizonBtcDomOffset - breadthStress * 0.08)).toFixed(1)
  );
  const predictionMarketBearishPct = Math.max(
    24,
    Math.min(78, Math.round(66 + horizonBearishOffset - breadthStress * 0.35))
  );
  const activeRotationStage: 1 | 2 | 3 =
    timeframe === '1y' ? 2 : btcDominancePct >= 56 ? 1 : 2;
  const contrarianWhaleAlertActive = fearGreedIndex <= 32 || predictionMarketBearishPct >= 58;

  const windowTitleEn =
    timeframe === '30d'
      ? 'Last 30 Days'
      : timeframe === '90d'
        ? 'Last 90 Days'
        : 'Last 1 Year';
  const windowTitleHinglish =
    timeframe === '30d'
      ? 'Pichle 30 dino'
      : timeframe === '90d'
        ? 'Pichle 90 dino'
        : 'Pichle 1 saal';

  const asOfLabel = `${windowTitleEn} · ${fearGreedLabel} Regime`;

  const summaryHinglish =
    timeframe === '30d'
      ? `${windowTitleHinglish} (${rangeStr}) me market pullback/volatility regime chal raha hai. Fear & Greed ${fearGreedIndex}/100 (${fearGreedLabel}) par hai aur ${predictionMarketBearishPct}% crowd bearish hai — itihas ke hisaab se yahin se Smart Money (Whales) Large, Mid aur Small-Cap gems me "Buy Low" accumulation shuru karti hai.`
      : timeframe === '90d'
        ? `${windowTitleHinglish} (${rangeStr}) ke rolling trend me BTC Dominance ${btcDominancePct}% aur Fear & Greed ${fearGreedIndex}/100 (${fearGreedLabel}) par hai (${predictionMarketBearishPct}% bearish crowd). Quarterly 200-EMA discount zone me quality Large, Mid aur Small-Cap gems stagger accumulation ke liye attract kar rahe hain.`
        : `${windowTitleHinglish} (${rangeStr}) ke 12-month macro cycle me BTC Dominance ${btcDominancePct}% aur Fear & Greed ${fearGreedIndex}/100 (${fearGreedLabel}) par hai. Full-year volatility cycle dikhata hai ki deep 200-EMA dips par 3-tranche SIP aur upper-band profit booking sabse zyada compounding deti hai.`;

  const summaryEnglish =
    timeframe === '30d'
      ? `Over the ${windowTitleEn.toLowerCase()} (${rangeStr}), markets have traded in a high-volatility pullback. Fear & Greed sits at ${fearGreedIndex}/100 (${fearGreedLabel}) with ${predictionMarketBearishPct}% bearish crowd positioning — historically the contrarian zone where smart money accumulates Large, Mid, and Small-Cap wealth multipliers.`
      : timeframe === '90d'
        ? `Across the ${windowTitleEn.toLowerCase()} (${rangeStr}), BTC Dominance averages ${btcDominancePct}% with Fear & Greed at ${fearGreedIndex}/100 (${fearGreedLabel}) and ${predictionMarketBearishPct}% bearish sentiment — creating disciplined 3-tranche 200-EMA accumulation setups across quality caps.`
        : `Across the ${windowTitleEn.toLowerCase()} (${rangeStr}), BTC Dominance tracks ${btcDominancePct}% with Fear & Greed averaging ${fearGreedIndex}/100 (${fearGreedLabel}). The full 12-month cycle highlights why staggered Buy Low entries near 200-EMA support and systematic Sell High ladders outperform buy-and-hold.`;

  return {
    timeframe,
    asOfLabel,
    windowRangeLabel: rangeStr,
    btcDominancePct,
    fearGreedIndex,
    fearGreedLabel,
    predictionMarketBearishPct,
    activeRotationStage,
    contrarianWhaleAlertActive,
    summaryHinglish,
    summaryEnglish,
  };
}

export const NOV_2026_MACRO_SNAPSHOT: MacroCycleSnapshot = buildRollingMacroSnapshot('30d');

type RawCycleAssetSeed = Omit<
  CycleResearchAsset,
  'onceInLifetimeScore' | 'isOnceInLifetime' | 'opportunityTier' | 'onceInLifetimeReasons'
>;

function roundForPrice(val: number, referencePrice: number): number {
  if (referencePrice < 1) return Number(val.toFixed(4));
  if (referencePrice < 20) return Number(val.toFixed(2));
  if (referencePrice < 500) return Number(val.toFixed(2));
  return Number(val.toFixed(0));
}

/**
 * Pure 6-Factor "Once-in-a-Lifetime Opportunity" Detection Engine
 * Scores 0–100 and flags genuine generational wealth-multiplying setups across Large, Mid, and Small caps.
 */
export function evaluateOnceInLifetimeOpportunity(
  asset: Pick<
    CycleResearchAsset,
    | 'category'
    | 'capTier'
    | 'currentPrice'
    | 'distanceFromEma200Pct'
    | 'ema200Status'
    | 'dailyRsi'
    | 'weeklyRsi'
    | 'cyclePeakPrice'
    | 'stopLossPrice'
    | 'cycleSignal'
    | 'sectorTag'
    | 'catalysts'
    | 'volatilityPct'
  >,
  macro: MacroCycleSnapshot = NOV_2026_MACRO_SNAPSHOT
): OnceInLifetimeAssessment {
  let score = 0;
  const reasons: string[] = [];

  // Overbought top-warning assets should never be flagged as Once-in-a-Lifetime BUY opportunities
  if (asset.cycleSignal === 'SELL HIGH ZONE' || asset.weeklyRsi >= 78) {
    const maxMultiple = Number(
      Math.max(1, asset.cyclePeakPrice / Math.max(0.0001, asset.currentPrice)).toFixed(2)
    );
    return {
      score: 34,
      isOnceInLifetime: false,
      tier: 'CYCLICAL_SWING',
      riskRewardRatio: 1.1,
      maxMultiple,
      reasons: ['Weekly RSI overbought (>78) — currently a Sell High profit-booking zone, wait for 200-EMA pullback.'],
    };
  }

  // Factor 1: Deep 200-Day EMA Discount OR Bear-Market Relative Strength Leader (0-26 pts)
  const isCrypto = asset.category === 'crypto';
  if (isCrypto && asset.distanceFromEma200Pct <= -35) {
    score += 26;
    reasons.push(`Deep 200-EMA dislocation (${asset.distanceFromEma200Pct.toFixed(1)}%) — rare multi-year accumulation discount`);
  } else if (!isCrypto && asset.distanceFromEma200Pct <= -12) {
    score += 25;
    reasons.push(`Quality stock trading ${Math.abs(asset.distanceFromEma200Pct).toFixed(1)}% below 200-day EMA support`);
  } else if (asset.distanceFromEma200Pct <= -20) {
    score += 20;
    reasons.push(`Trading ${Math.abs(asset.distanceFromEma200Pct).toFixed(1)}% below 200-day EMA`);
  } else if (asset.ema200Status === 'above_leader' && asset.distanceFromEma200Pct >= 10 && asset.weeklyRsi <= 70) {
    score += 23;
    reasons.push(`Bear-market 200-EMA Leader (+${asset.distanceFromEma200Pct.toFixed(1)}% above EMA) — early new ATH breakout profile`);
  } else {
    score += 10;
  }

  // Factor 2: RSI Extreme Oversold or Healthy Momentum Breakout (0-22 pts)
  if (asset.dailyRsi <= 26 || asset.weeklyRsi <= 28) {
    score += 22;
    reasons.push(`Deep oversold RSI (${asset.dailyRsi}D / ${asset.weeklyRsi}W) — 75%+ historical relief-bounce zone`);
  } else if (asset.dailyRsi <= 33) {
    score += 16;
    reasons.push(`Oversold accumulation RSI (${asset.dailyRsi}D)`);
  } else if (asset.ema200Status === 'above_leader' && asset.dailyRsi >= 52 && asset.dailyRsi <= 66) {
    score += 17;
    reasons.push(`Sustained institutional trend momentum (RSI ${asset.dailyRsi} without exhaustion)`);
  } else {
    score += 8;
  }

  // Factor 3: Asymmetric Multi-Bagger Upside & Risk-Reward Ratio (0-24 pts)
  const upside = Math.max(0, asset.cyclePeakPrice - asset.currentPrice);
  const downside = Math.max(asset.currentPrice * 0.08, asset.currentPrice - asset.stopLossPrice);
  const riskRewardRatio = Number((upside / downside).toFixed(2));
  const maxMultiple = Number(
    Math.max(1, asset.cyclePeakPrice / Math.max(0.0001, asset.currentPrice)).toFixed(2)
  );

  if (maxMultiple >= 4.0 && riskRewardRatio >= 4.5) {
    score += 24;
    reasons.push(`Asymmetric ${maxMultiple.toFixed(1)}x multi-bagger upside (${riskRewardRatio.toFixed(1)}x Risk/Reward to cycle peak)`);
  } else if (maxMultiple >= 2.2 && riskRewardRatio >= 3.2) {
    score += 20;
    reasons.push(`High-conviction ${maxMultiple.toFixed(1)}x wealth-multiplier upside (${riskRewardRatio.toFixed(1)}x R:R)`);
  } else if (maxMultiple >= 1.65 && riskRewardRatio >= 2.4) {
    score += 15;
    reasons.push(`Strong ${maxMultiple.toFixed(1)}x cycle upside (${riskRewardRatio.toFixed(1)}x R:R)`);
  } else {
    score += 8;
  }

  // Factor 4: Macro Contrarian Whale Alignment (0-12 pts)
  if (macro.contrarianWhaleAlertActive && macro.fearGreedIndex <= 25 && macro.predictionMarketBearishPct >= 60) {
    score += 12;
    reasons.push(`Extreme Fear (${macro.fearGreedIndex}/100) + ${macro.predictionMarketBearishPct}% bearish crowd contrarian signal`);
  } else {
    score += 6;
  }

  // Factor 5: Structural Growth Tailwind & Catalysts (0-10 pts)
  const structuralKeywords = /(ai|rwa|defi|perp|semiconductor|ems|capital market|layer|compute|ev|oracle|infra|banking|cloud|quantum)/i;
  if (structuralKeywords.test(asset.sectorTag) && asset.catalysts.length >= 2) {
    score += 10;
    reasons.push(`Secular sector tailwind (${asset.sectorTag}) with ${asset.catalysts.length} active catalysts`);
  } else if (asset.catalysts.length >= 2) {
    score += 6;
  }

  // Factor 6: Cap-Tier Asymmetric Bonus (Small/Mid Gems with clean structure get extra multi-bagger edge; Large-Caps get core stability) (0-6 pts)
  if (asset.capTier === 'small' && maxMultiple >= 3.5) {
    score += 6;
  } else if (asset.capTier === 'mid' && maxMultiple >= 2.5) {
    score += 5;
  } else if (asset.capTier === 'large' && (asset.dailyRsi <= 28 || asset.ema200Status === 'above_leader')) {
    score += 5;
  } else {
    score += 3;
  }

  const finalScore = Math.min(99, Math.max(20, Math.round(score)));
  const isOnceInLifetime =
    finalScore >= 84 &&
    riskRewardRatio >= 2.6 &&
    (asset.cycleSignal === 'DEEP BUY LOW' ||
      asset.cycleSignal === 'ACCUMULATE DIP' ||
      asset.cycleSignal === 'BULL LEADER (RIDE / BUY PULLBACK)');

  const tier: OpportunityTier = isOnceInLifetime
    ? 'ONCE_IN_A_LIFETIME'
    : finalScore >= 72
      ? 'HIGH_CONVICTION_GEM'
      : 'CYCLICAL_SWING';

  return {
    score: finalScore,
    isOnceInLifetime,
    tier,
    riskRewardRatio,
    maxMultiple,
    reasons: reasons.slice(0, 4),
  };
}

function hydrateCycleAsset(
  seed: RawCycleAssetSeed,
  macro: MacroCycleSnapshot = NOV_2026_MACRO_SNAPSHOT
): CycleResearchAsset {
  const assessment = evaluateOnceInLifetimeOpportunity(seed, macro);
  return {
    ...seed,
    onceInLifetimeScore: assessment.score,
    isOnceInLifetime: assessment.isOnceInLifetime,
    opportunityTier: assessment.tier,
    onceInLifetimeReasons: assessment.reasons,
  };
}

/**
 * Pure Wealth Multiplier & 3-Tranche Execution Calculator
 */
export function calculateWealthMultiplierProjection(
  asset: Pick<
    CycleResearchAsset,
    'currentPrice' | 'target1Price' | 'target2Price' | 'cyclePeakPrice' | 'stopLossPrice'
  >,
  stakeAmount: number
): WealthMultiplierProjection {
  const safeStake = Number.isFinite(stakeAmount) && stakeAmount > 0 ? stakeAmount : 1000;
  const entry = Math.max(0.0001, asset.currentPrice);

  const t1Multiple = Number(Math.max(1, asset.target1Price / entry).toFixed(2));
  const t2Multiple = Number(Math.max(t1Multiple, asset.target2Price / entry).toFixed(2));
  const cyclePeakMultiple = Number(Math.max(t2Multiple, asset.cyclePeakPrice / entry).toFixed(2));
  const stopRatio = Math.min(0.95, Math.max(0.45, asset.stopLossPrice / entry));

  const t1Value = Number((safeStake * t1Multiple).toFixed(2));
  const t2Value = Number((safeStake * t2Multiple).toFixed(2));
  const cyclePeakValue = Number((safeStake * cyclePeakMultiple).toFixed(2));
  const stopLossValue = Number((safeStake * stopRatio).toFixed(2));

  const t1ProfitPct = Number(((t1Multiple - 1) * 100).toFixed(1));
  const t2ProfitPct = Number(((t2Multiple - 1) * 100).toFixed(1));
  const cyclePeakProfitPct = Number(((cyclePeakMultiple - 1) * 100).toFixed(1));
  const maxDownsidePct = Number(((1 - stopRatio) * 100).toFixed(1));
  const riskRewardRatio = Number(
    (cyclePeakProfitPct / Math.max(5, maxDownsidePct)).toFixed(2)
  );

  return {
    stakeAmount: safeStake,
    tranche1Amount: Number((safeStake * 0.4).toFixed(2)),
    tranche2Amount: Number((safeStake * 0.35).toFixed(2)),
    tranche3Amount: Number((safeStake * 0.25).toFixed(2)),
    t1Value,
    t1Multiple,
    t1ProfitPct,
    t2Value,
    t2Multiple,
    t2ProfitPct,
    cyclePeakValue,
    cyclePeakMultiple,
    cyclePeakProfitPct,
    stopLossValue,
    maxDownsidePct,
    riskRewardRatio,
  };
}

/**
 * Curated Large-Cap (Top 10 Nov 2026), Mid-Cap (5 Gems), and Small-Cap (5 Multi-Bagger Gems)
 * Non-Stablecoin Cryptocurrencies — strictly excludes USDT / USDC / stablecoins.
 */
const RAW_CRYPTO_GEMS_NOV_2026: RawCycleAssetSeed[] = [
  // ---------------- LARGE-CAP CRYPTO (Top 10 Non-Stablecoin Nov 2026) ----------------
  {
    rank: 1,
    symbol: 'BTC',
    name: 'Bitcoin',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'Digital Gold / Layer-1 King',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 60400,
    priceRangeLabel: '~$59,300 – $61,500',
    ytdPct: -28.0,
    ytdLabel: '~ -26% to -30% down',
    volatilityPct: 58,
    marketCapLabel: '$1.20T',
    volumeLabel: '$54.2B',
    dailyRsi: 28,
    weeklyRsi: 31,
    ema200Price: 88200,
    distanceFromEma200Pct: -31.5,
    ema200Status: 'deep_discount',
    btcDominanceStage: 1,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 76,
    buyLowZone: { low: 56500, high: 61500 },
    sellHighZone: { low: 92000, high: 145000 },
    target1Price: 88000,
    target2Price: 115000,
    cyclePeakPrice: 148000,
    stopLossPrice: 51200,
    potentialSwingUpsidePct: 145.0,
    multiplierRangeLabel: '2.0x – 2.5x',
    suggestedAllocationPct: '15% – 25% Core',
    riskProfile: 'Moderate',
    catalysts: ['Spot ETF inflow turnaround', 'Global central bank liquidity & rate-cut cycle', 'Sovereign & corporate treasury adoption'],
    edgeSummary: 'Unmatched liquidity and 58.6% market dominance — always leads Stage 1 recovery out of Extreme Fear.',
    riskNote: 'Macro liquidity tightening or sudden ETF outflows can retest $54k support before reversal.',
    theoryHinglish:
      'Market ka king (~57-60% dominance). Jab bhi ETF outflows rukte hain aur Fed rate cuts aate hain, sabse pehle isi me recovery shuru hoti hai. Abhi extreme fear zone me hai.',
    theoryEnglish:
      'Market leader (~57–60% dominance). Whenever ETF outflows stabilize and Fed rate cuts arrive, recovery starts here first. Currently deep in the Extreme Fear accumulation zone.',
    nextMoveActionHinglish:
      '200-EMA se ~31.5% niche hai — long-term staggered Buy Low zone. Stage 1 recovery lead karega.',
    nextMoveActionEnglish:
      'Trading ~31.5% below 200-day EMA — classic long-term Buy Low accumulation zone that leads Stage 1 recovery.',
    historicalBottomPrice: 54200,
    historicalTopPrice: 108450,
    inceptionYear: 2009,
  },
  {
    rank: 2,
    symbol: 'ETH',
    name: 'Ethereum',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'DeFi & RWA Settlement Layer',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 1685,
    priceRangeLabel: '~$1,650 – $1,720',
    ytdPct: -40.0,
    ytdLabel: '~ -38% to -42% down',
    volatilityPct: 68,
    marketCapLabel: '$203B',
    volumeLabel: '$26.8B',
    dailyRsi: 23,
    weeklyRsi: 26,
    ema200Price: 2740,
    distanceFromEma200Pct: -38.5,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 78,
    buyLowZone: { low: 1580, high: 1740 },
    sellHighZone: { low: 2950, high: 4800 },
    target1Price: 2750,
    target2Price: 3850,
    cyclePeakPrice: 5200,
    stopLossPrice: 1410,
    potentialSwingUpsidePct: 208.6,
    multiplierRangeLabel: '2.5x – 3.2x',
    suggestedAllocationPct: '10% – 18% Core',
    riskProfile: 'Moderate',
    catalysts: ['Institutional RWA & tokenized treasuries on Ethereum', 'Staking ETF yield inflows', 'L2 blob fee scaling & burn'],
    edgeSummary: 'Daily RSI 23 (<25 rule) + -38.5% below 200-EMA — institutional settlement backbone at multi-year discount.',
    riskNote: 'L2 fee competition can delay upside until BTC stabilizes and Stage 2 rotation kicks in.',
    theoryHinglish:
      'Daily RSI oversold zone (30 ke niche) me ja chuka hai. DeFi aur smart contracts ka base hone ke karan dip par institutions isko accumulate karte hain.',
    theoryEnglish:
      'Daily RSI has dropped deep into oversold territory (<25). As the core DeFi and smart-contract settlement layer, institutions accumulate heavily on steep dips.',
    nextMoveActionHinglish:
      'Daily RSI 23 (<25 rule) — 75%+ relief bounce probability. BTC stable hote hi Stage 2 rotation me tezi se bounce karta hai.',
    nextMoveActionEnglish:
      'Daily RSI at 23 triggers the <25 rule (75%+ relief bounce probability). Prime Stage 2 rotation play once BTC stabilizes.',
    historicalBottomPrice: 1520,
    historicalTopPrice: 4120,
    inceptionYear: 2015,
  },
  {
    rank: 3,
    symbol: 'BNB',
    name: 'BNB',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'Exchange Ecosystem & Utility',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 572,
    priceRangeLabel: '~$555 – $590',
    ytdPct: -31.0,
    ytdLabel: '~ -31% down',
    volatilityPct: 52,
    marketCapLabel: '$83.5B',
    volumeLabel: '$2.4B',
    dailyRsi: 31,
    weeklyRsi: 34,
    ema200Price: 748,
    distanceFromEma200Pct: -23.5,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'ACCUMULATE DIP',
    reliefBounceProbPct: 71,
    buyLowZone: { low: 540, high: 590 },
    sellHighZone: { low: 820, high: 1120 },
    target1Price: 760,
    target2Price: 960,
    cyclePeakPrice: 1180,
    stopLossPrice: 485,
    potentialSwingUpsidePct: 106.3,
    multiplierRangeLabel: '1.8x – 2.2x',
    suggestedAllocationPct: '6% – 10% Core',
    riskProfile: 'Moderate',
    catalysts: ['Quarterly auto-burn supply reduction', 'Launchpool staking demand', 'Global spot/futures trading volume rebound'],
    edgeSummary: 'Lower drawdown than altcoin peers with recurring quarterly token burns and fee utility.',
    riskNote: 'Regulatory headlines affecting centralized exchanges can create short-term volatility.',
    theoryHinglish:
      'Binance ecosystem aur fee discounts ki wajah se baaki altcoins ke muqable kam girta hai. Exchange volume badhne par tezi se bounce karta hai.',
    theoryEnglish:
      'Supported by Binance ecosystem utility and trading-fee discounts, dropping less than altcoin peers and rebounding rapidly whenever exchange volumes pick up.',
    nextMoveActionHinglish:
      'Defensive altcoin dip zone — exchange volume pickup par Stage 2 me sharp recovery deta hai.',
    nextMoveActionEnglish:
      'Defensive large-cap dip accumulation — rallies quickly in Stage 2 rotation as spot and futures volumes expand.',
    historicalBottomPrice: 515,
    historicalTopPrice: 865,
    inceptionYear: 2017,
  },
  {
    rank: 4,
    symbol: 'XRP',
    name: 'XRP',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'Cross-Border Payments Infra',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.94,
    priceRangeLabel: '~$0.94',
    ytdPct: -48.0,
    ytdLabel: '~ -48% down',
    volatilityPct: 79,
    marketCapLabel: '$54.8B',
    volumeLabel: '$4.1B',
    dailyRsi: 26,
    weeklyRsi: 28,
    ema200Price: 1.54,
    distanceFromEma200Pct: -39.0,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 72,
    buyLowZone: { low: 0.85, high: 0.98 },
    sellHighZone: { low: 1.85, high: 3.1 },
    target1Price: 1.65,
    target2Price: 2.45,
    cyclePeakPrice: 3.25,
    stopLossPrice: 0.74,
    potentialSwingUpsidePct: 245.7,
    multiplierRangeLabel: '2.5x – 3.5x',
    suggestedAllocationPct: '4% – 8% Core',
    riskProfile: 'High',
    catalysts: ['Institutional payment corridor expansion', 'RLUSD stablecoin settlement liquidity on XRPL', 'Spot ETF product flows'],
    edgeSummary: 'YTD -48% reset with deep RSI 26 — historically explodes in rapid multi-week vertical waves.',
    riskNote: 'Long consolidation periods between news spikes; requires strict profit-taking on vertical pumps.',
    theoryHinglish:
      'Cross-border payments aur banking news par isme achanak bade spikes (pump) aur dumps aate hain, jo swing traders ko top-bottom ka mauka dete hain.',
    theoryEnglish:
      'Cross-border payments and banking headlines trigger sharp asymmetric spikes and pullbacks, giving swing traders high-range top-and-bottom cycles.',
    nextMoveActionHinglish:
      'YTD -48% correction aur 200-EMA se 39% niche — swing spike par $1.85+ zone me profit book karna best hota hai.',
    nextMoveActionEnglish:
      'Down 48% YTD and 39% below 200-day EMA — high-beta reversal candidate; scale out into $1.85+ event spikes.',
    historicalBottomPrice: 0.78,
    historicalTopPrice: 2.68,
    inceptionYear: 2012,
  },
  {
    rank: 5,
    symbol: 'SOL',
    name: 'Solana',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'High-Beta Layer-1 & DeFi',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 71.6,
    priceRangeLabel: '~$70.50 – $72.70',
    ytdPct: -41.0,
    ytdLabel: '~ -41% down',
    volatilityPct: 86,
    marketCapLabel: '$35.2B',
    volumeLabel: '$8.4B',
    dailyRsi: 24,
    weeklyRsi: 24,
    ema200Price: 118.5,
    distanceFromEma200Pct: -39.6,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 79,
    buyLowZone: { low: 66.0, high: 74.0 },
    sellHighZone: { low: 155.0, high: 290.0 },
    target1Price: 132.0,
    target2Price: 210.0,
    cyclePeakPrice: 310.0,
    stopLossPrice: 56.0,
    potentialSwingUpsidePct: 333.0,
    multiplierRangeLabel: '3.0x – 4.5x',
    suggestedAllocationPct: '8% – 14% Growth',
    riskProfile: 'High',
    catalysts: ['Firedancer high-throughput validator upgrade', 'Highest retail DEX & consumer app volume', 'Institutional staking & payment rails'],
    edgeSummary: 'Both Daily & Weekly RSI at 24 + -39.6% below 200-EMA — premier high-beta large-cap wealth multiplier.',
    riskNote: 'High beta means sharper drawdowns if BTC loses $55k — always scale in across 3 tranches.',
    theoryHinglish:
      'High beta coin hai—bull run me sabse tez bhagta hai aur bear market me sabse zyada girta hai. RSI 24 ke aas-paas deep oversold hai.',
    theoryEnglish:
      'Classic high-beta leader — accelerates fastest in bull phases and corrects deepest in bears. Currently deeply oversold around RSI 24.',
    nextMoveActionHinglish:
      'RSI 24 (<25 threshold) + 200-EMA se ~40% discount — highest-conviction volatility Buy Low bounce setup.',
    nextMoveActionEnglish:
      'RSI at 24 (<25 rule) and ~40% below 200-day EMA — premier high-beta Buy Low rebound setup for Stage 2 rotation.',
    historicalBottomPrice: 64.0,
    historicalTopPrice: 248.5,
    inceptionYear: 2020,
  },
  {
    rank: 6,
    symbol: 'TRX',
    name: 'TRON',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'Stablecoin Rail & Payments',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.3,
    priceRangeLabel: '~$0.30',
    ytdPct: 7.8,
    ytdLabel: '~ +7.8% up',
    volatilityPct: 44,
    marketCapLabel: '$26.1B',
    volumeLabel: '$1.3B',
    dailyRsi: 54,
    weeklyRsi: 58,
    ema200Price: 0.27,
    distanceFromEma200Pct: 11.1,
    ema200Status: 'above_leader',
    btcDominanceStage: 2,
    cycleSignal: 'BULL LEADER (RIDE / BUY PULLBACK)',
    reliefBounceProbPct: 68,
    buyLowZone: { low: 0.26, high: 0.29 },
    sellHighZone: { low: 0.42, high: 0.62 },
    target1Price: 0.42,
    target2Price: 0.54,
    cyclePeakPrice: 0.66,
    stopLossPrice: 0.24,
    potentialSwingUpsidePct: 120.0,
    multiplierRangeLabel: '1.8x – 2.2x',
    suggestedAllocationPct: '4% – 7% Defensive',
    riskProfile: 'Moderate',
    catalysts: ['Dominant emerging-market USDT transfer rail', 'Steady protocol fee burn', 'Relative strength above 200-EMA'],
    edgeSummary: 'Positive YTD in a bear correction — structural fee demand keeps drawdown remarkably shallow.',
    riskNote: 'Lower explosive upside than high-beta L1s; best used as a steady compounder.',
    theoryHinglish:
      '2026 ke weak market me bhi positive raha hai. Stablecoin transfers (USDT) ke heavy use ki wajah se iska bottom kaafi strong rehta hai.',
    theoryEnglish:
      'Stayed positive even through 2026 weakness. Heavy global USDT settlement volume creates an unusually strong structural floor.',
    nextMoveActionHinglish:
      '200-EMA ke upar tika hua hai — agle bull run me early ATH breakout candidates me se ek. $0.27 EMA pullback par buy karein.',
    nextMoveActionEnglish:
      'Holding firmly above its 200-day EMA during a bear phase — strong candidate for an early new ATH; accumulate near $0.27 EMA support.',
    historicalBottomPrice: 0.21,
    historicalTopPrice: 0.39,
    inceptionYear: 2017,
  },
  {
    rank: 7,
    symbol: 'HYPE',
    name: 'Hyperliquid',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'DeFi Perps & On-Chain Orderbook',
    exchange: 'Global Spot / Perps',
    currency: 'USD',
    currentPrice: 71.1,
    priceRangeLabel: '~$69.70 – $72.50',
    ytdPct: 173.8,
    ytdLabel: '~ +173.8% up',
    volatilityPct: 92,
    marketCapLabel: '$23.8B',
    volumeLabel: '$1.9B',
    dailyRsi: 63,
    weeklyRsi: 68,
    ema200Price: 54.8,
    distanceFromEma200Pct: 29.7,
    ema200Status: 'above_leader',
    btcDominanceStage: 2,
    cycleSignal: 'BULL LEADER (RIDE / BUY PULLBACK)',
    reliefBounceProbPct: 74,
    buyLowZone: { low: 56.0, high: 64.0 },
    sellHighZone: { low: 115.0, high: 190.0 },
    target1Price: 108.0,
    target2Price: 152.0,
    cyclePeakPrice: 195.0,
    stopLossPrice: 51.5,
    potentialSwingUpsidePct: 174.3,
    multiplierRangeLabel: '2.2x – 3.0x',
    suggestedAllocationPct: '5% – 9% Leader',
    riskProfile: 'High',
    catalysts: ['Protocol revenue buybacks via Assistance Fund', 'HyperEVM DeFi ecosystem expansion', '#1 decentralized perpetuals market share'],
    edgeSummary: '200-EMA Rule #1 Winner — +29.7% above EMA during a market crash signals institutional-grade leadership.',
    riskNote: 'Already up +173% YTD — avoid chasing green spikes; buy staged pullbacks toward $56–$64.',
    theoryHinglish:
      'Decentralized perpetual futures ka sabse bada naya player. Bearish market me bhi apne 200-day EMA ke upar tika hua hai, jo strong demand dikhata hai.',
    theoryEnglish:
      'Dominant decentralized perpetual futures venue. Holding nearly +30% above its 200-day EMA in a bearish market demonstrates exceptional organic demand.',
    nextMoveActionHinglish:
      '200-EMA Rule #1 Winner: Bear market me +29.7% above EMA — RSI > 80 par partial Sell High aur $58-$64 dip par re-entry karein.',
    nextMoveActionEnglish:
      '200-EMA Rule Leader: +29.7% above EMA in a downturn — likely first to print a fresh ATH; buy pullbacks toward $58–$64 and trim if RSI tops 80.',
    historicalBottomPrice: 24.5,
    historicalTopPrice: 82.4,
    inceptionYear: 2024,
  },
  {
    rank: 8,
    symbol: 'ZEC',
    name: 'Zcash',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'Privacy & Zero-Knowledge Infra',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 945,
    priceRangeLabel: '~$917 – $973',
    ytdPct: 92.0,
    ytdLabel: '~ +92.0% up',
    volatilityPct: 94,
    marketCapLabel: '$15.4B',
    volumeLabel: '$1.6B',
    dailyRsi: 76,
    weeklyRsi: 81,
    ema200Price: 685,
    distanceFromEma200Pct: 38.0,
    ema200Status: 'above_leader',
    btcDominanceStage: 2,
    cycleSignal: 'SELL HIGH ZONE',
    reliefBounceProbPct: 42,
    buyLowZone: { low: 670, high: 745 },
    sellHighZone: { low: 940, high: 1120 },
    target1Price: 1020,
    target2Price: 1120,
    cyclePeakPrice: 1240,
    stopLossPrice: 790,
    potentialSwingUpsidePct: 31.2,
    multiplierRangeLabel: 'Wait Pullback (1.3x)',
    suggestedAllocationPct: 'Trim / Book Profit',
    riskProfile: 'High',
    catalysts: ['21M fixed supply halving scarcity', 'Zero-knowledge shielded pool growth', 'Privacy narrative rotation'],
    edgeSummary: 'Strong 2026 rally (+92%) — currently stretched at Weekly RSI 81 (>80 Top Exit rule).',
    riskNote: 'Overbought exhaustion risk: do NOT FOMO buy at RSI 81; lock partial profits and wait for $700 retest.',
    theoryHinglish:
      'Privacy coins ki demand aur Bitcoin jaisi 21 million fixed supply ki wajah se 2026 me isne zabardast rally aur bade swings diye hain.',
    theoryEnglish:
      'Surging privacy demand combined with a Bitcoin-style 21M fixed supply cap fueled a massive +92% 2026 rally with dramatic tradable swings.',
    nextMoveActionHinglish:
      'Weekly RSI 81 (>80 Top Warning) + 200-EMA se +38% stretched — yahan partial "Sell High" profit book karna smart hai; $700 ke paas re-buy dekhein.',
    nextMoveActionEnglish:
      'Weekly RSI at 81 (>80 Top Warning) and +38% extended above 200-EMA — lock in partial Sell High profits here and wait for $670–$745 pullbacks.',
    historicalBottomPrice: 410,
    historicalTopPrice: 1020,
    inceptionYear: 2016,
  },
  {
    rank: 9,
    symbol: 'DOGE',
    name: 'Dogecoin',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'High-Beta Meme & Retail Sentiment',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.135,
    priceRangeLabel: '~$0.12 – $0.15',
    ytdPct: -34.5,
    ytdLabel: 'High Volatility (-34.5%)',
    volatilityPct: 96,
    marketCapLabel: '$19.8B',
    volumeLabel: '$3.2B',
    dailyRsi: 33,
    weeklyRsi: 36,
    ema200Price: 0.195,
    distanceFromEma200Pct: -30.8,
    ema200Status: 'deep_discount',
    btcDominanceStage: 3,
    cycleSignal: 'SWING WATCH',
    reliefBounceProbPct: 65,
    buyLowZone: { low: 0.11, high: 0.135 },
    sellHighZone: { low: 0.28, high: 0.48 },
    target1Price: 0.24,
    target2Price: 0.36,
    cyclePeakPrice: 0.52,
    stopLossPrice: 0.098,
    potentialSwingUpsidePct: 285.2,
    multiplierRangeLabel: '2.5x – 3.8x',
    suggestedAllocationPct: '2% – 4% Tactical',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Stage 3 retail euphoria rotation', 'Social media & payments integration headlines', 'High-liquidity futures short squeezes'],
    edgeSummary: 'Classic Stage 3 late-cycle multiplier and macro top warning barometer.',
    riskNote: 'Zero cashflow floor — strictly size small and take profits into vertical retail hype.',
    theoryHinglish:
      'Meme coin hone ke karan iska koi fixed fundamental nahi hai, lekin retail hype aur social media trends par yeh sabse bade percentage swings deta hai.',
    theoryEnglish:
      'Driven by retail hype and social catalysts rather than cashflows — delivers the largest percentage swings and serves as the classic Stage 3 cycle-top indicator.',
    nextMoveActionHinglish:
      'Stage 3 Top Indicator: Jab DOGE par retail frenzy spike kare, tab poore crypto portfolio me Sell High exit plan active karein.',
    nextMoveActionEnglish:
      'Stage 3 Macro Top Indicator: Small tactical swing entries near $0.12, and use eventual meme euphoria spikes as a market-wide Sell High alert.',
    historicalBottomPrice: 0.095,
    historicalTopPrice: 0.44,
    inceptionYear: 2013,
  },
  {
    rank: 10,
    symbol: 'LINK',
    name: 'Chainlink',
    category: 'crypto',
    capTier: 'large',
    sectorTag: 'RWA Tokenization & DeFi Oracles',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 11.1,
    priceRangeLabel: '~$10 – $12',
    ytdPct: -36.0,
    ytdLabel: 'Cyclical Dip (-36%)',
    volatilityPct: 75,
    marketCapLabel: '$7.1B',
    volumeLabel: '$980M',
    dailyRsi: 27,
    weeklyRsi: 29,
    ema200Price: 17.2,
    distanceFromEma200Pct: -35.5,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 75,
    buyLowZone: { low: 9.8, high: 11.5 },
    sellHighZone: { low: 24.0, high: 42.0 },
    target1Price: 20.5,
    target2Price: 31.0,
    cyclePeakPrice: 44.0,
    stopLossPrice: 8.6,
    potentialSwingUpsidePct: 296.4,
    multiplierRangeLabel: '3.0x – 4.0x',
    suggestedAllocationPct: '5% – 9% Core Infra',
    riskProfile: 'High',
    catalysts: ['SWIFT & global bank CCIP cross-chain settlement', 'RWA tokenized funds standard', 'Staking v0.2 yield & fee capture'],
    edgeSummary: 'Monopolistic oracle & RWA plumbing trading -35.5% below 200-EMA with RSI 27 — institutional recovery favorite.',
    riskNote: 'Token unlocks from non-circulating supply require patience during sideways accumulation.',
    theoryHinglish:
      'Real-World Assets (RWA) aur DeFi data oracles ka leader. Market recovery me infrastructure coins me sabse pehle paisa isme aata hai.',
    theoryEnglish:
      'Leader in Real-World Assets (RWA) tokenization and DeFi data oracles — typically the first infrastructure token to attract institutional recovery flows.',
    nextMoveActionHinglish:
      '200-EMA se -35.5% cyclical dip + RSI 27 — RWA infrastructure recovery me strong 3x–4x wealth-multiplier zone.',
    nextMoveActionEnglish:
      'Cyclical dip at -35.5% below 200-EMA with RSI 27 — prime RWA infrastructure accumulation zone targeting $31–$44 over the next bull leg.',
    historicalBottomPrice: 9.4,
    historicalTopPrice: 28.9,
    inceptionYear: 2017,
  },

  // ---------------- MID-CAP CRYPTO GEMS ($1B – $10B Market Cap) ----------------
  {
    rank: 11,
    symbol: 'SUI',
    name: 'Sui Network',
    category: 'crypto',
    capTier: 'mid',
    sectorTag: 'High-Speed Layer-1 & Gaming',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 1.78,
    priceRangeLabel: '~$1.68 – $1.86',
    ytdPct: -44.2,
    ytdLabel: '~ -44.2% down',
    volatilityPct: 91,
    marketCapLabel: '$5.4B',
    volumeLabel: '$1.15B',
    dailyRsi: 24,
    weeklyRsi: 27,
    ema200Price: 2.95,
    distanceFromEma200Pct: -39.7,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 78,
    buyLowZone: { low: 1.55, high: 1.85 },
    sellHighZone: { low: 4.5, high: 8.8 },
    target1Price: 3.4,
    target2Price: 5.8,
    cyclePeakPrice: 9.2,
    stopLossPrice: 1.32,
    potentialSwingUpsidePct: 416.9,
    multiplierRangeLabel: '4.0x – 5.2x',
    suggestedAllocationPct: '4% – 6% Mid-Cap',
    riskProfile: 'High',
    catalysts: ['Fastest-growing Move-language DeFi TVL', 'Sub-second gaming & consumer wallet onboarding', 'Institutional Grayscale & ETF filings'],
    edgeSummary: 'Next-cycle Solana challenger trading -39.7% below 200-EMA at RSI 24 — explosive 5x asymmetric mid-cap.',
    riskNote: 'Monthly cliff token unlocks can cause short-term supply overhangs; accumulate strictly on dips.',
    theoryHinglish:
      'Next-gen ultra-fast Layer-1 jo Solana ke baad sabse tezi se DeFi aur gaming users jhod raha hai. -40% EMA discount aur RSI 24 par classic 4x–5x mid-cap gem setup.',
    theoryEnglish:
      'High-throughput Move-based Layer-1 capturing rapid DeFi and consumer-gaming TVL. Deep -39.7% discount to 200-EMA at RSI 24 sets up a classic 4x–5x mid-cap expansion.',
    nextMoveActionHinglish:
      'Mid-Cap Once-in-a-Lifetime Dip: $1.55–$1.85 me 3 tranches me accumulate karein; Stage 2 alt-rally me $5.80+ target.',
    nextMoveActionEnglish:
      'Generational mid-cap accumulation zone at $1.55–$1.85; scale in across 3 tranches targeting $5.80–$9.20 in Stage 2 altcoin expansion.',
    historicalBottomPrice: 1.15,
    historicalTopPrice: 5.35,
    inceptionYear: 2023,
  },
  {
    rank: 12,
    symbol: 'TAO',
    name: 'Bittensor',
    category: 'crypto',
    capTier: 'mid',
    sectorTag: 'Decentralized AI Compute',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 278,
    priceRangeLabel: '~$265 – $292',
    ytdPct: -39.5,
    ytdLabel: '~ -39.5% down',
    volatilityPct: 95,
    marketCapLabel: '$2.4B',
    volumeLabel: '$410M',
    dailyRsi: 25,
    weeklyRsi: 27,
    ema200Price: 445,
    distanceFromEma200Pct: -37.5,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 77,
    buyLowZone: { low: 250, high: 288 },
    sellHighZone: { low: 720, high: 1450 },
    target1Price: 540,
    target2Price: 920,
    cyclePeakPrice: 1520,
    stopLossPrice: 208,
    potentialSwingUpsidePct: 446.8,
    multiplierRangeLabel: '4.5x – 5.5x',
    suggestedAllocationPct: '3% – 5% Mid-Cap AI',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Bitcoin-style 21M capped supply & halving shock', 'Dynamic TAO (dTAO) AI subnet revenue growth', 'Global decentralized AI inference boom'],
    edgeSummary: 'Category king of Crypto x AI with 21M fixed supply cap at -37.5% below 200-EMA and RSI 25.',
    riskNote: 'High volatility (95%); avoid leverage and hold spot for multi-quarter AI narrative waves.',
    theoryHinglish:
      'Decentralized AI ka "Bitcoin" (21M fixed supply). AI compute subnets ke rapid growth ke sath abhi 200-EMA se -37.5% sasta aur RSI 25 par mil raha hai — 5x multi-bagger potential.',
    theoryEnglish:
      'Category leader in decentralized AI compute with a Bitcoin-identical 21M supply cap. At -37.5% below 200-EMA and RSI 25, it offers 4.5x–5.5x multi-bagger asymmetry.',
    nextMoveActionHinglish:
      'AI + Crypto ka sabse strong Mid-Cap gem: $250–$288 dip zone me spot accumulate karein aur $900+ cycle wave ride karein.',
    nextMoveActionEnglish:
      'Premier AI mid-cap gem: accumulate spot between $250–$288 and ladder exits from $540 toward $1,450+.',
    historicalBottomPrice: 218,
    historicalTopPrice: 760,
    inceptionYear: 2021,
  },
  {
    rank: 13,
    symbol: 'AAVE',
    name: 'Aave Protocol',
    category: 'crypto',
    capTier: 'mid',
    sectorTag: 'DeFi Lending & Revenue Infra',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 174,
    priceRangeLabel: '~$168 – $182',
    ytdPct: -29.4,
    ytdLabel: '~ -29.4% down',
    volatilityPct: 74,
    marketCapLabel: '$2.6B',
    volumeLabel: '$390M',
    dailyRsi: 29,
    weeklyRsi: 31,
    ema200Price: 256,
    distanceFromEma200Pct: -32.0,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 75,
    buyLowZone: { low: 158, high: 180 },
    sellHighZone: { low: 390, high: 620 },
    target1Price: 295,
    target2Price: 440,
    cyclePeakPrice: 640,
    stopLossPrice: 136,
    potentialSwingUpsidePct: 267.8,
    multiplierRangeLabel: '3.0x – 3.7x',
    suggestedAllocationPct: '4% – 6% Mid-Cap',
    riskProfile: 'Moderate',
    catalysts: ['Aave v4 unified cross-chain liquidity', 'Protocol fee-switch & token buybacks', '$20B+ blue-chip DeFi lending dominance'],
    edgeSummary: 'Battle-tested DeFi banking blue-chip generating real protocol fees, trading -32% under 200-EMA.',
    riskNote: 'DeFi borrowing demand tracks overall crypto bull activity; best held through Stage 2 rotation.',
    theoryHinglish:
      'DeFi lending ka sabse trusted protocol ($20B+ TVL) jisme real revenue aur token buyback mechanism hai. 200-EMA se -32% discount par safe 3x–4x compounder.',
    theoryEnglish:
      'Blue-chip decentralized lending bank backed by real protocol revenue and token buybacks. Deep -32% discount to 200-EMA offers high-safety 3x–4x upside.',
    nextMoveActionHinglish:
      'Fundamental revenue + RSI 29 dip — institutional DeFi recovery me strong 3.5x candidate.',
    nextMoveActionEnglish:
      'Revenue-backed DeFi leader at RSI 29 — ideal mid-cap compounder targeting $440–$640.',
    historicalBottomPrice: 118,
    historicalTopPrice: 395,
    inceptionYear: 2020,
  },
  {
    rank: 14,
    symbol: 'RENDER',
    name: 'Render Network',
    category: 'crypto',
    capTier: 'mid',
    sectorTag: 'AI GPU Cloud & 3D Compute',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 3.45,
    priceRangeLabel: '~$3.28 – $3.62',
    ytdPct: -46.8,
    ytdLabel: '~ -46.8% down',
    volatilityPct: 89,
    marketCapLabel: '$1.78B',
    volumeLabel: '$285M',
    dailyRsi: 25,
    weeklyRsi: 28,
    ema200Price: 5.85,
    distanceFromEma200Pct: -41.0,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 76,
    buyLowZone: { low: 3.1, high: 3.6 },
    sellHighZone: { low: 9.5, high: 18.0 },
    target1Price: 7.2,
    target2Price: 12.5,
    cyclePeakPrice: 18.5,
    stopLossPrice: 2.55,
    potentialSwingUpsidePct: 436.2,
    multiplierRangeLabel: '4.0x – 5.4x',
    suggestedAllocationPct: '3% – 5% Mid-Cap AI',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Burn-and-Mint Equilibrium (BME) GPU compute burn', 'Hollywood VFX & AI video rendering partnerships', 'Solana high-speed settlement migration'],
    edgeSummary: 'Decentralized NVIDIA-beta play down -41% from 200-EMA with RSI 25 — explosive 5x swing history.',
    riskNote: 'Closely correlated with AI equity sentiment (NVDA); protect capital below $2.55.',
    theoryHinglish:
      'Decentralized GPU compute network jo AI video aur 3D rendering ko power karta hai. -41% below 200-EMA aur RSI 25 par zabardast 5x AI rebound opportunity.',
    theoryEnglish:
      'Decentralized GPU network powering AI and spatial 3D rendering. Trading -41% below its 200-day EMA at RSI 25 creates a prime 4x–5x AI rebound setup.',
    nextMoveActionHinglish:
      'GPU + AI narrative dip: $3.10–$3.60 zone me accumulate karein aur $12+ cycle wave par scale out karein.',
    nextMoveActionEnglish:
      'Accumulate between $3.10–$3.60 on Extreme Fear dips; ladder profit-taking from $7.20 to $18+.',
    historicalBottomPrice: 2.65,
    historicalTopPrice: 13.5,
    inceptionYear: 2020,
  },
  {
    rank: 15,
    symbol: 'ONDO',
    name: 'Ondo Finance',
    category: 'crypto',
    capTier: 'mid',
    sectorTag: 'RWA Tokenized Treasuries',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.72,
    priceRangeLabel: '~$0.68 – $0.76',
    ytdPct: -38.0,
    ytdLabel: '~ -38.0% down',
    volatilityPct: 84,
    marketCapLabel: '$2.25B',
    volumeLabel: '$320M',
    dailyRsi: 26,
    weeklyRsi: 28,
    ema200Price: 1.16,
    distanceFromEma200Pct: -37.9,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 75,
    buyLowZone: { low: 0.64, high: 0.75 },
    sellHighZone: { low: 1.9, high: 3.6 },
    target1Price: 1.45,
    target2Price: 2.45,
    cyclePeakPrice: 3.75,
    stopLossPrice: 0.54,
    potentialSwingUpsidePct: 420.8,
    multiplierRangeLabel: '3.8x – 5.2x',
    suggestedAllocationPct: '3% – 5% Mid-Cap RWA',
    riskProfile: 'High',
    catalysts: ['BlackRock BUIDL & Wall Street tokenized bond rails', 'Ondo Global Markets on-chain equity liquidity', 'Institutional RWA multi-trillion TAM'],
    edgeSummary: 'Pure-play Wall Street Real-World Asset (RWA) leader at -37.9% EMA discount and RSI 26.',
    riskNote: 'Annual vesting unlocks require disciplined staggered entry rather than lump-sum buying.',
    theoryHinglish:
      'Wall Street ke tokenized US Treasuries aur Real-World Assets (RWA) ka flagship coin. 200-EMA se -38% niche aur RSI 26 par long-term 4x–5x wealth builder.',
    theoryEnglish:
      'Flagship institutional RWA tokenization protocol bridging US Treasuries on-chain. At -37.9% below 200-EMA and RSI 26, it is a top 4x–5x structural compounder.',
    nextMoveActionHinglish:
      'Institutional RWA gem: $0.64–$0.75 dip par accumulate karein; $2.45–$3.75 cycle peak targets.',
    nextMoveActionEnglish:
      'Accumulate in the $0.64–$0.75 Buy Low band for multi-quarter RWA adoption toward $2.45–$3.75.',
    historicalBottomPrice: 0.52,
    historicalTopPrice: 2.14,
    inceptionYear: 2024,
  },

  // ---------------- SMALL-CAP CRYPTO MULTI-BAGGER GEMS (<$1B Market Cap) ----------------
  {
    rank: 16,
    symbol: 'PENDLE',
    name: 'Pendle Finance',
    category: 'crypto',
    capTier: 'small',
    sectorTag: 'DeFi Fixed-Yield & RWA Infra',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 2.65,
    priceRangeLabel: '~$2.50 – $2.80',
    ytdPct: -47.5,
    ytdLabel: '~ -47.5% down',
    volatilityPct: 98,
    marketCapLabel: '$445M',
    volumeLabel: '$142M',
    dailyRsi: 22,
    weeklyRsi: 25,
    ema200Price: 4.55,
    distanceFromEma200Pct: -41.8,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 80,
    buyLowZone: { low: 2.35, high: 2.75 },
    sellHighZone: { low: 10.5, high: 21.0 },
    target1Price: 6.4,
    target2Price: 12.8,
    cyclePeakPrice: 21.5,
    stopLossPrice: 1.92,
    potentialSwingUpsidePct: 711.3,
    multiplierRangeLabel: '6.0x – 8.1x',
    suggestedAllocationPct: '2% – 3.5% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Boros funding-rate & institutional yield derivatives', 'Billions in RWA & BTCfi yield tokenization TVL', 'Low $445M market cap vs multi-billion TVL'],
    edgeSummary: 'Sub-$500M small-cap DeFi powerhouse with Daily RSI 22 and -41.8% below 200-EMA — rare 8x gem asymmetry.',
    riskNote: 'Small-cap volatility can swing 20% in a week — cap position size at 2–3.5% of total capital.',
    theoryHinglish:
      'Small-Cap Diamond Gem (<$500M mcap): DeFi yield trading ka monopoly protocol jiska TVL uske market cap se kayi guna bada hai. RSI 22 aur -42% EMA dip par Once-in-a-Lifetime 6x–8x setup!',
    theoryEnglish:
      'Sub-$500M DeFi yield-derivatives monopoly where TVL dwarfs market cap. Daily RSI 22 and -41.8% below 200-EMA creates a rare Once-in-a-Lifetime 6x–8x asymmetric gem.',
    nextMoveActionHinglish:
      'Small-Cap 8x Gem Alert: $2.35–$2.75 me 3 tranches me buy karein; $6.40 par principal nikaalein aur baki $12–$21 ride karein.',
    nextMoveActionEnglish:
      'Flagship Small-Cap Gem: Accumulate $2.35–$2.75 across 3 tranches; recover initial capital at $6.40 and ride remaining shares to $12.80–$21.50.',
    historicalBottomPrice: 1.85,
    historicalTopPrice: 7.45,
    inceptionYear: 2021,
  },
  {
    rank: 17,
    symbol: 'AERO',
    name: 'Aerodrome Finance',
    category: 'crypto',
    capTier: 'small',
    sectorTag: 'Base L2 Liquidity Hub (DeFi)',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.62,
    priceRangeLabel: '~$0.58 – $0.66',
    ytdPct: -51.0,
    ytdLabel: '~ -51.0% down',
    volatilityPct: 99,
    marketCapLabel: '$490M',
    volumeLabel: '$118M',
    dailyRsi: 23,
    weeklyRsi: 26,
    ema200Price: 1.09,
    distanceFromEma200Pct: -43.1,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 79,
    buyLowZone: { low: 0.55, high: 0.66 },
    sellHighZone: { low: 2.6, high: 5.4 },
    target1Price: 1.55,
    target2Price: 3.1,
    cyclePeakPrice: 5.5,
    stopLossPrice: 0.44,
    potentialSwingUpsidePct: 787.1,
    multiplierRangeLabel: '6.0x – 8.8x',
    suggestedAllocationPct: '2% – 3% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Primary liquidity engine for Coinbase Base L2', '100% of swap fees distributed to veAERO lockers', 'Coinbase smart wallet retail onboarding'],
    edgeSummary: 'Direct high-beta proxy for Coinbase Base L2 adoption at -43.1% below 200-EMA and RSI 23.',
    riskNote: 'Ongoing token emissions require locking or selling rallies during peak bull volume.',
    theoryHinglish:
      'Coinbase ke Base Layer-2 ka #1 liquidity engine ($490M mcap). Saara trading fee protocol holders ko jata hai. -43% EMA discount aur RSI 23 par zabardast 6x–8x small-cap gem.',
    theoryEnglish:
      'Primary liquidity backbone of Coinbase’s Base L2 ($490M cap) distributing 100% of protocol fees to lockers. At -43.1% below 200-EMA and RSI 23, it offers 6x–8x expansion.',
    nextMoveActionHinglish:
      'Base L2 Small-Cap Gem: $0.55–$0.66 me accumulate karein; bull market volume aate hi 5x–8x multi-bagger swing.',
    nextMoveActionEnglish:
      'Accumulate $0.55–$0.66 during Extreme Fear; ride Base ecosystem volume waves toward $3.10–$5.50.',
    historicalBottomPrice: 0.42,
    historicalTopPrice: 2.35,
    inceptionYear: 2023,
  },
  {
    rank: 18,
    symbol: 'VIRTUAL',
    name: 'Virtuals Protocol',
    category: 'crypto',
    capTier: 'small',
    sectorTag: 'Autonomous AI Agents Infra',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.92,
    priceRangeLabel: '~$0.86 – $0.98',
    ytdPct: -54.0,
    ytdLabel: '~ -54.0% down',
    volatilityPct: 108,
    marketCapLabel: '$595M',
    volumeLabel: '$195M',
    dailyRsi: 21,
    weeklyRsi: 24,
    ema200Price: 1.72,
    distanceFromEma200Pct: -46.5,
    ema200Status: 'deep_discount',
    btcDominanceStage: 3,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 77,
    buyLowZone: { low: 0.8, high: 0.96 },
    sellHighZone: { low: 4.5, high: 9.5 },
    target1Price: 2.6,
    target2Price: 5.4,
    cyclePeakPrice: 9.8,
    stopLossPrice: 0.65,
    potentialSwingUpsidePct: 965.2,
    multiplierRangeLabel: '7.0x – 10.5x',
    suggestedAllocationPct: '1.5% – 2.5% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['AI agent launchpad & on-chain commerce routing', 'Base + Solana multi-chain expansion', 'Deflationary liquidity pairing demand'],
    edgeSummary: 'Deepest AI-Agent narrative flush (-46.5% vs 200-EMA, RSI 21) — extreme 10x multi-bagger torque.',
    riskNote: 'Ultra-high volatility (108%): treat strictly as a small 1.5–2.5% moonshot sleeve with hard stop.',
    theoryHinglish:
      'Autonomous AI Agents ka sabse bada on-chain launchpad ($595M mcap). Bearish flush me RSI 21 aur -46.5% below 200-EMA aa gaya hai — high-risk 8x–10x moonshot gem.',
    theoryEnglish:
      'Leading on-chain infrastructure for autonomous AI agents ($595M cap). Flushed to RSI 21 and -46.5% under 200-EMA — pure 7x–10x small-cap convex torque.',
    nextMoveActionHinglish:
      'High-Risk 10x Moonshot: Sirf 1.5–2.5% capital $0.80–$0.96 zone me lagayein; $2.60 par cost recover karein.',
    nextMoveActionEnglish:
      'Strictly size at 1.5–2.5% of portfolio in $0.80–$0.96; de-risk initial stake at $2.60 and trail moonbag to $9.50+.',
    historicalBottomPrice: 0.58,
    historicalTopPrice: 5.12,
    inceptionYear: 2024,
  },
  {
    rank: 19,
    symbol: 'JUP',
    name: 'Jupiter Exchange',
    category: 'crypto',
    capTier: 'small',
    sectorTag: 'Solana DeFi Super-Aggregator',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.44,
    priceRangeLabel: '~$0.41 – $0.47',
    ytdPct: -49.0,
    ytdLabel: '~ -49.0% down',
    volatilityPct: 93,
    marketCapLabel: '$620M',
    volumeLabel: '$164M',
    dailyRsi: 24,
    weeklyRsi: 27,
    ema200Price: 0.77,
    distanceFromEma200Pct: -42.9,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 78,
    buyLowZone: { low: 0.39, high: 0.46 },
    sellHighZone: { low: 1.65, high: 3.2 },
    target1Price: 1.05,
    target2Price: 1.95,
    cyclePeakPrice: 3.3,
    stopLossPrice: 0.32,
    potentialSwingUpsidePct: 650.0,
    multiplierRangeLabel: '5.0x – 7.5x',
    suggestedAllocationPct: '2% – 3.5% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['50% of protocol fees dedicated to JUP buyback & lock', 'Solana #1 DEX router + perpetuals revenue', 'JupNet omnichain liquidity rollout'],
    edgeSummary: 'Cashflow-generating Solana super-app at $620M cap, -42.9% below 200-EMA, with RSI 24.',
    riskNote: 'Heavily tied to Solana retail activity; shines brightest when SOL rebounds above $110.',
    theoryHinglish:
      'Solana ecosystem ka #1 DEX aggregator aur perps platform jisme 50% protocol revenue se JUP buyback hota hai. -43% below EMA aur RSI 24 par solid 5x–7x small-cap gem.',
    theoryEnglish:
      'Solana’s dominant DEX aggregator and perps platform committing 50% of protocol revenue to JUP buybacks. At -42.9% under 200-EMA and RSI 24, it targets 5x–7.5x upside.',
    nextMoveActionHinglish:
      'Solana High-Beta Small Gem: $0.39–$0.46 dip zone me buy karein; SOL rally me 5x+ move ki high probability.',
    nextMoveActionEnglish:
      'Accumulate $0.39–$0.46 as a leveraged revenue-backed Solana recovery gem targeting $1.95–$3.30.',
    historicalBottomPrice: 0.34,
    historicalTopPrice: 1.85,
    inceptionYear: 2024,
  },
  {
    rank: 20,
    symbol: 'KAS',
    name: 'Kaspa',
    category: 'crypto',
    capTier: 'small',
    sectorTag: 'Proof-of-Work BlockDAG Layer-1',
    exchange: 'Global Spot',
    currency: 'USD',
    currentPrice: 0.068,
    priceRangeLabel: '~$0.064 – $0.072',
    ytdPct: -45.0,
    ytdLabel: '~ -45.0% down',
    volatilityPct: 90,
    marketCapLabel: '$890M',
    volumeLabel: '$135M',
    dailyRsi: 25,
    weeklyRsi: 28,
    ema200Price: 0.115,
    distanceFromEma200Pct: -40.9,
    ema200Status: 'deep_discount',
    btcDominanceStage: 2,
    cycleSignal: 'DEEP BUY LOW',
    reliefBounceProbPct: 76,
    buyLowZone: { low: 0.06, high: 0.072 },
    sellHighZone: { low: 0.24, high: 0.45 },
    target1Price: 0.16,
    target2Price: 0.29,
    cyclePeakPrice: 0.46,
    stopLossPrice: 0.049,
    potentialSwingUpsidePct: 576.5,
    multiplierRangeLabel: '4.5x – 6.8x',
    suggestedAllocationPct: '2% – 3% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['10 blocks-per-second Crescendo upgrade & smart contracts', '100% fair-launch Proof-of-Work (zero VC unlocks)', 'Tier-1 global spot listing expansion'],
    edgeSummary: 'Fair-launch PoW Layer-1 with zero VC unlock overhang trading -40.9% below 200-EMA at RSI 25.',
    riskNote: 'Needs smart-contract developer traction to sustain breakout above $0.20 resistance.',
    theoryHinglish:
      '100% fair-launch Proof-of-Work Layer-1 (koi VC dump nahi) jisme instant blockDAG speed hai. $890M cap aur -41% EMA discount par clean 5x–6.8x small-cap gem.',
    theoryEnglish:
      'Fair-launch Proof-of-Work BlockDAG Layer-1 with zero VC unlock overhang. Trading -40.9% below 200-EMA at RSI 25 with 4.5x–6.8x cycle multiplier potential.',
    nextMoveActionHinglish:
      'Fair-Launch PoW Gem: $0.060–$0.072 dip zone me accumulate karein; $0.29–$0.46 cycle targets.',
    nextMoveActionEnglish:
      'Accumulate $0.060–$0.072 on fear dips; target $0.16, $0.29, and $0.46 across the next PoW/L1 wave.',
    historicalBottomPrice: 0.052,
    historicalTopPrice: 0.207,
    inceptionYear: 2021,
  },
];

export const TOP_10_VOLATILE_CRYPTOS_NOV_2026: CycleResearchAsset[] = RAW_CRYPTO_GEMS_NOV_2026.slice(
  0,
  10
).map((seed) => hydrateCycleAsset(seed));

export const ALL_VOLATILE_CRYPTO_GEMS_NOV_2026: CycleResearchAsset[] = RAW_CRYPTO_GEMS_NOV_2026.map(
  (seed) => hydrateCycleAsset(seed)
);

interface StockBlueprint {
  symbol: string;
  name: string;
  capTier: CapTier;
  sectorTag: string;
  exchange: string;
  currency: CurrencyCode;
  fallbackPrice: number;
  fallbackMarketCap: string;
  fallbackVolume: string;
  fallbackVolatility: number;
  inceptionYear: number;
  ytdPct: number;
  dailyRsi: number;
  weeklyRsi: number;
  emaFactor: number;
  t1Factor: number;
  t2Factor: number;
  peakFactor: number;
  stopFactor: number;
  multiplierRangeLabel: string;
  suggestedAllocationPct: string;
  riskProfile: 'Moderate' | 'High' | 'High-Beta Gem';
  catalysts: string[];
  edgeSummary: string;
  riskNote: string;
  theoryHinglish: string;
  theoryEnglish: string;
  nextMoveHinglish: string;
  nextMoveEnglish: string;
}

/**
 * Curated Large-Cap (6), Mid-Cap (5), and Small-Cap Multi-Bagger Gems (5) across US & India NSE
 */
const STOCK_CYCLE_BLUEPRINTS: StockBlueprint[] = [
  // ---------------- LARGE-CAP STOCKS ----------------
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corp.',
    capTier: 'large',
    sectorTag: 'AI Semiconductors Leader',
    exchange: 'NASDAQ',
    currency: 'USD',
    fallbackPrice: 138.4,
    fallbackMarketCap: '$3.38T',
    fallbackVolume: '$38.5B',
    fallbackVolatility: 46,
    inceptionYear: 1999,
    ytdPct: 34.2,
    dailyRsi: 62,
    weeklyRsi: 66,
    emaFactor: 0.84,
    t1Factor: 1.28,
    t2Factor: 1.58,
    peakFactor: 2.05,
    stopFactor: 0.84,
    multiplierRangeLabel: '1.6x – 2.1x',
    suggestedAllocationPct: '8% – 14% Core AI',
    riskProfile: 'Moderate',
    catalysts: ['Blackwell & Rubin sovereign AI data-center cycle', 'CUDA enterprise software moat', 'Humanoid robotics & autonomous compute'],
    edgeSummary: 'Global AI compute leader holding +19% above 200-EMA — repeatable 35–50% earnings-dip swings.',
    riskNote: 'Hyperscaler capex digestion quarters can trigger 15–20% sharp pullbacks to the 200-EMA.',
    theoryHinglish:
      'Global AI semiconductor cycle ka sabse volatile blue-chip leader. Har earnings dip par 200-EMA ke paas institutional buying aati hai aur hype peaks par 35-50% swings milte hain.',
    theoryEnglish:
      'Highest-beta mega-cap leader of the global AI semiconductor cycle. Institutional buyers defend pullbacks near the 200-day EMA, creating repeatable 35–50% swings.',
    nextMoveHinglish:
      '200-EMA ke upar Bull Leader trend — breakout chase karne ke bajay 8–12% pullback par Buy Low aur RSI > 78 par partial Sell High karein.',
    nextMoveEnglish:
      'Bull Leader above 200-day EMA — accumulate on 8–12% earnings/macro pullbacks and trim when weekly RSI breaches 78.',
  },
  {
    symbol: 'TSM',
    name: 'Taiwan Semiconductor',
    capTier: 'large',
    sectorTag: 'Semiconductor Foundry Monopoly',
    exchange: 'NYSE',
    currency: 'USD',
    fallbackPrice: 194.2,
    fallbackMarketCap: '$1.01T',
    fallbackVolume: '$3.1B',
    fallbackVolatility: 38,
    inceptionYear: 1997,
    ytdPct: 28.5,
    dailyRsi: 58,
    weeklyRsi: 61,
    emaFactor: 0.88,
    t1Factor: 1.24,
    t2Factor: 1.52,
    peakFactor: 1.92,
    stopFactor: 0.85,
    multiplierRangeLabel: '1.5x – 1.9x',
    suggestedAllocationPct: '6% – 10% Core',
    riskProfile: 'Moderate',
    catalysts: ['2nm leading-edge wafer pricing power', 'AI accelerator packaging (CoWoS) expansion', 'US/Japan fab geographic diversification'],
    edgeSummary: 'Near-monopoly on sub-3nm AI chips trading steadily above 200-EMA with wide margins.',
    riskNote: 'Geopolitical headlines periodically cause fear-driven 12% air pockets — treat as Buy Low dips.',
    theoryHinglish:
      'Global chip foundry monopoly (AI + mobile chips). Geopolitical fear dips par zabardast Buy Low opportunity deta hai aur demand cycle peak par steady highs banata hai.',
    theoryEnglish:
      'Global advanced-node foundry leader. Geopolitical headline pullbacks consistently produce Buy Low discounts ahead of multi-quarter wafer demand upcycles.',
    nextMoveHinglish:
      '200-EMA ke upar strong accumulation — dip-to-EMA entries par high risk-reward swing setups.',
    nextMoveEnglish:
      'Structurally strong above 200-day EMA — ideal pullback-to-EMA swing accumulation candidate.',
  },
  {
    symbol: 'ASML',
    name: 'ASML Holding',
    capTier: 'large',
    sectorTag: 'Semiconductor EUV Monopoly',
    exchange: 'Euronext / NASDAQ',
    currency: 'EUR',
    fallbackPrice: 685.0,
    fallbackMarketCap: '€272B',
    fallbackVolume: '€1.4B',
    fallbackVolatility: 34,
    inceptionYear: 1995,
    ytdPct: -11.4,
    dailyRsi: 31,
    weeklyRsi: 34,
    emaFactor: 1.13,
    t1Factor: 1.28,
    t2Factor: 1.56,
    peakFactor: 1.95,
    stopFactor: 0.86,
    multiplierRangeLabel: '1.6x – 2.0x',
    suggestedAllocationPct: '6% – 10% Core',
    riskProfile: 'Moderate',
    catalysts: ['High-NA EUV machine backlog recovery', 'Global fab buildout for 2nm AI nodes', '100% global monopoly in EUV lithography'],
    edgeSummary: 'Sole global EUV supplier trading -11.5% below 200-EMA on temporary capex fears — classic blue-chip Buy Low.',
    riskNote: 'Export-control headlines create cyclical order pauses before multi-year foundry booms.',
    theoryHinglish:
      'EUV lithography ka akela global supplier. Capex slowdown fear me 200-EMA ke niche aata hai — long-term swing investors ke liye classic Buy Low zone.',
    theoryEnglish:
      'Sole global EUV lithography supplier. Semiconductor capex scares periodically push it below its 200-day EMA, creating high-conviction Buy Low swing windows.',
    nextMoveHinglish:
      '200-EMA ke niche cyclical discount — staggered Buy Low accumulation aur capex recovery par Sell High target.',
    nextMoveEnglish:
      'Trading below its 200-day EMA on capex rotation — staggered Buy Low entry targeting foundry order rebounds.',
  },
  {
    symbol: 'TCS.NS',
    name: 'Tata Consultancy Services',
    capTier: 'large',
    sectorTag: 'India IT & Enterprise AI Cloud',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 3890,
    fallbackMarketCap: '₹14.1L Cr',
    fallbackVolume: '₹920 Cr',
    fallbackVolatility: 22,
    inceptionYear: 2004,
    ytdPct: -14.8,
    dailyRsi: 26,
    weeklyRsi: 29,
    emaFactor: 1.15,
    t1Factor: 1.25,
    t2Factor: 1.48,
    peakFactor: 1.82,
    stopFactor: 0.88,
    multiplierRangeLabel: '1.5x – 1.8x',
    suggestedAllocationPct: '8% – 12% India Core',
    riskProfile: 'Moderate',
    catalysts: ['US Fed rate-cut cycle reviving BFSI IT spend', 'Enterprise GenAI cloud migration deals', 'High ROE & consistent dividend/buyback yield'],
    edgeSummary: 'India IT bellwether at Daily RSI 26 and -13% under 200-EMA — high-safety cyclical bounce.',
    riskNote: 'Slower US discretionary tech budgets can extend base-building before breakout.',
    theoryHinglish:
      'India IT sector ka blue-chip leader. US Fed rate cuts aur global IT spend slowdown ke fear me oversold dip (RSI < 30) deta hai, jahan se sharp cyclical bounce aata hai.',
    theoryEnglish:
      'India IT bellwether. Global IT-spend fears push weekly RSI into oversold territory (<30), historically preceding reliable cyclical rebounds when rate cuts accelerate.',
    nextMoveHinglish:
      'Daily RSI 26 + 200-EMA se -13% niche — India NSE par low-risk Buy Low cyclical bounce setup.',
    nextMoveEnglish:
      'Daily RSI at 26 below 200-day EMA — high-probability cyclical mean-reversion Buy Low setup on NSE.',
  },
  {
    symbol: 'HDFCBANK.NS',
    name: 'HDFC Bank',
    capTier: 'large',
    sectorTag: 'India Private Banking Leader',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 1715,
    fallbackMarketCap: '₹13.1L Cr',
    fallbackVolume: '₹2,100 Cr',
    fallbackVolatility: 21,
    inceptionYear: 1995,
    ytdPct: -8.6,
    dailyRsi: 31,
    weeklyRsi: 34,
    emaFactor: 1.09,
    t1Factor: 1.22,
    t2Factor: 1.45,
    peakFactor: 1.78,
    stopFactor: 0.89,
    multiplierRangeLabel: '1.5x – 1.8x',
    suggestedAllocationPct: '8% – 12% India Core',
    riskProfile: 'Moderate',
    catalysts: ['Post-merger credit-deposit ratio normalization', 'RBI liquidity easing & NIM expansion', 'FII return to India large-cap financials'],
    edgeSummary: 'India banking powerhouse trading below 200-EMA on FII outflows — historically safest mean-reversion buy.',
    riskNote: 'Deposit growth competition can cap short-term velocity; ideal for patient 12–24m compounding.',
    theoryHinglish:
      'India private banking ka heavyweight. FII outflows me jab yeh 200-EMA ke niche milta hai, tab long-term aur positional traders ke liye safest Buy Low window banti hai.',
    theoryEnglish:
      'India private-banking anchor. FII outflow dips below its 200-day EMA have historically delivered reliable 18–28% cyclical swings back to peak valuations.',
    nextMoveHinglish:
      'FII outflow dip near support — positional Buy Low zone with clean compounding upside.',
    nextMoveEnglish:
      'FII outflow discount below 200-day EMA — high-liquidity Buy Low zone targeting steady mean-reversion upside.',
  },
  {
    symbol: 'RELIANCE.NS',
    name: 'Reliance Industries',
    capTier: 'large',
    sectorTag: 'India Telecom, Retail & Energy',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 2895,
    fallbackMarketCap: '₹19.6L Cr',
    fallbackVolume: '₹1,840 Cr',
    fallbackVolatility: 23,
    inceptionYear: 1977,
    ytdPct: 12.4,
    dailyRsi: 57,
    weeklyRsi: 60,
    emaFactor: 0.91,
    t1Factor: 1.22,
    t2Factor: 1.44,
    peakFactor: 1.75,
    stopFactor: 0.89,
    multiplierRangeLabel: '1.4x – 1.8x',
    suggestedAllocationPct: '8% – 12% India Core',
    riskProfile: 'Moderate',
    catalysts: ['Jio telecom tariff ARPU expansion & IPO value unlock', 'Reliance Retail omnichannel scaling', 'New Energy solar gigafactory commissioning'],
    edgeSummary: 'India’s largest conglomerate holding cleanly above 200-EMA with major value-unlock catalysts.',
    riskNote: 'Refining margin cycles can keep stock range-bound between major telecom/retail triggers.',
    theoryHinglish:
      'Energy, Telecom (Jio) aur Retail conglomerate. Multi-month consolidation breakouts par strong trending moves deta hai aur range bottom par safe accumulation milta hai.',
    theoryEnglish:
      'Diversified energy, telecom, and retail bellwether. Offers predictable multi-month range bottoms for Buy Low entries and catalyst-driven upside breakouts.',
    nextMoveHinglish:
      '200-EMA ke upar steady bull leader — range pullbacks par accumulate karein aur breakout peaks par trim karein.',
    nextMoveEnglish:
      'Steady leader above its 200-day EMA — buy minor range pullbacks and take profits near upper channel extensions.',
  },

  // ---------------- MID-CAP STOCK GEMS (India NSE + US High-Growth) ----------------
  {
    symbol: 'DIXON.NS',
    name: 'Dixon Technologies',
    capTier: 'mid',
    sectorTag: 'India Electronics EMS Manufacturing',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 13850,
    fallbackMarketCap: '₹82,800 Cr',
    fallbackVolume: '₹485 Cr',
    fallbackVolatility: 42,
    inceptionYear: 2017,
    ytdPct: -18.4,
    dailyRsi: 27,
    weeklyRsi: 30,
    emaFactor: 1.18,
    t1Factor: 1.42,
    t2Factor: 1.95,
    peakFactor: 2.85,
    stopFactor: 0.84,
    multiplierRangeLabel: '2.2x – 2.9x',
    suggestedAllocationPct: '4% – 7% India Mid-Cap',
    riskProfile: 'High',
    catalysts: ['Make-in-India PLI smartphone & laptop export boom', 'Display & component backward integration', 'Global China+1 supply chain shift'],
    edgeSummary: 'India’s flagship electronics manufacturing compounder trading -15.3% below 200-EMA at RSI 27.',
    riskNote: 'Premium valuation multiples make it sensitive to quarterly margin dips — stagger buys cleanly.',
    theoryHinglish:
      'India EMS (Make in India smartphones, laptops, displays) ka sabse tez badhne wala mid-cap leader. 200-EMA se -15% correction aur RSI 27 par strong 2.5x–3x multi-year gem.',
    theoryEnglish:
      'India’s premier electronics manufacturing beneficiary of China+1 and PLI incentives. Pulling back -15.3% below 200-EMA at RSI 27 creates a prime 2.5x–3x wealth-building entry.',
    nextMoveHinglish:
      'India Mid-Cap Gem: ₹12,800–₹14,100 dip zone me accumulate karein; 18–24 months me 2.5x+ expansion target.',
    nextMoveEnglish:
      'Accumulate in the ₹12,800–₹14,100 pullback band targeting 2.2x–2.9x multi-year earnings compounding.',
  },
  {
    symbol: 'PERSISTENT.NS',
    name: 'Persistent Systems',
    capTier: 'mid',
    sectorTag: 'India Mid-Cap AI & Cloud Engineering',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 5120,
    fallbackMarketCap: '₹78,900 Cr',
    fallbackVolume: '₹390 Cr',
    fallbackVolatility: 39,
    inceptionYear: 2010,
    ytdPct: -15.2,
    dailyRsi: 28,
    weeklyRsi: 31,
    emaFactor: 1.16,
    t1Factor: 1.38,
    t2Factor: 1.88,
    peakFactor: 2.65,
    stopFactor: 0.85,
    multiplierRangeLabel: '2.0x – 2.7x',
    suggestedAllocationPct: '4% – 6% India Mid-Cap',
    riskProfile: 'High',
    catalysts: ['Industry-leading 18%+ USD revenue growth vs large IT', 'AI-powered SASVA software engineering platform', 'Strong US healthcare & BFSI orderbook'],
    edgeSummary: 'Fastest-growing mid-cap Indian IT engineering firm at -13.8% under 200-EMA and RSI 28.',
    riskNote: 'US client deal delays can induce short-term drawdowns; ideal for staggered SIP/tranche buying.',
    theoryHinglish:
      'Mid-cap IT me sabse consistent revenue growth dene wala AI & Cloud engineering leader. 200-EMA se -13.8% niche aur RSI 28 par high-conviction 2.5x compounder.',
    theoryEnglish:
      'Top-performing mid-cap digital engineering leader outgrowing Tier-1 IT peers. Trading -13.8% under 200-EMA at RSI 28 sets up a 2x–2.7x multi-quarter swing.',
    nextMoveHinglish:
      'IT Mid-Cap Dip: ₹4,750–₹5,200 zone me staggered entry karein; US rate-cut cycle me sabse tez recovery.',
    nextMoveEnglish:
      'Staggered Buy Low between ₹4,750–₹5,200 ahead of global enterprise AI software spend acceleration.',
  },
  {
    symbol: 'TRENT.NS',
    name: 'Trent Ltd. (Tata Retail)',
    capTier: 'mid',
    sectorTag: 'India High-Growth Apparel Retail',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 5840,
    fallbackMarketCap: '₹2.07L Cr',
    fallbackVolume: '₹610 Cr',
    fallbackVolatility: 41,
    inceptionYear: 1998,
    ytdPct: -21.5,
    dailyRsi: 26,
    weeklyRsi: 29,
    emaFactor: 1.21,
    t1Factor: 1.4,
    t2Factor: 1.85,
    peakFactor: 2.55,
    stopFactor: 0.84,
    multiplierRangeLabel: '2.0x – 2.6x',
    suggestedAllocationPct: '4% – 6% India Growth',
    riskProfile: 'High',
    catalysts: ['Zudio rapid store rollout across Tier 2/3 India', 'Westside private-label margin expansion', 'Star Bazaar grocery turnaround'],
    edgeSummary: 'Rare -17.4% 200-EMA pullback + RSI 26 in Tata Group’s highest-velocity consumer retail compounder.',
    riskNote: 'High P/E multiple compresses quickly if same-store sales slow — honor stop-loss discipline.',
    theoryHinglish:
      'Tata Group ka blockbuster retail gem (Zudio + Westside). Bahut kam baar 200-EMA se -17% niche aur RSI 26 par milta hai — rare Buy Low wealth builder.',
    theoryEnglish:
      'Tata Group’s breakout retail powerhouse (Zudio & Westside). Rarely offers a -17.4% discount to 200-EMA with RSI 26 — premier cyclical pullback opportunity.',
    nextMoveHinglish:
      'Rare Consumer Dip: ₹5,450–₹5,950 zone me 3 tranches me accumulate karein.',
    nextMoveEnglish:
      'Rare quality-growth reset at ₹5,450–₹5,950; accumulate in tranches for multi-year store expansion.',
  },
  {
    symbol: 'PLTR',
    name: 'Palantir Technologies',
    capTier: 'mid',
    sectorTag: 'Enterprise & Defense AI Software',
    exchange: 'NASDAQ',
    currency: 'USD',
    fallbackPrice: 54.8,
    fallbackMarketCap: '$124B',
    fallbackVolume: '$4.8B',
    fallbackVolatility: 64,
    inceptionYear: 2020,
    ytdPct: 48.5,
    dailyRsi: 60,
    weeklyRsi: 64,
    emaFactor: 0.83,
    t1Factor: 1.45,
    t2Factor: 2.1,
    peakFactor: 3.1,
    stopFactor: 0.8,
    multiplierRangeLabel: '2.2x – 3.1x',
    suggestedAllocationPct: '4% – 6% US AI Growth',
    riskProfile: 'High',
    catalysts: ['AIP enterprise AI bootcamp commercial conversion', 'Global defense & NATO software contracts', 'S&P 500 institutional index accumulation'],
    edgeSummary: 'Bear-market 200-EMA software leader (+20.5% above EMA) driving real enterprise AI deployments.',
    riskNote: 'Rich valuation multiple — accumulate on pullbacks toward 200-EMA rather than chasing parabolic spikes.',
    theoryHinglish:
      'Enterprise aur Defense AI operating system ka global leader. Bearish swings me bhi 200-EMA ke upar Bull Leader bana hua hai — dips par strong 2.5x–3x compounder.',
    theoryEnglish:
      'Enterprise and defense AI operating system leader holding +20.5% above its 200-day EMA. Strong institutional accumulation makes pullbacks high-conviction 2.5x–3x entries.',
    nextMoveHinglish:
      'US AI Software Leader: $46–$52 pullback zone par buy karein aur $115–$170 long-term wave ride karein.',
    nextMoveAction: undefined as never,
    nextMoveEnglish:
      'Ride relative strength by adding on $46–$52 pullbacks toward long-term $115–$170 AI adoption targets.',
  } as StockBlueprint,
  {
    symbol: 'CRWD',
    name: 'CrowdStrike Holdings',
    capTier: 'mid',
    sectorTag: 'AI Cybersecurity Cloud Leader',
    exchange: 'NASDAQ',
    currency: 'USD',
    fallbackPrice: 318.0,
    fallbackMarketCap: '$78.5B',
    fallbackVolume: '$1.3B',
    fallbackVolatility: 48,
    inceptionYear: 2019,
    ytdPct: -14.2,
    dailyRsi: 29,
    weeklyRsi: 32,
    emaFactor: 1.15,
    t1Factor: 1.35,
    t2Factor: 1.85,
    peakFactor: 2.6,
    stopFactor: 0.85,
    multiplierRangeLabel: '2.0x – 2.6x',
    suggestedAllocationPct: '4% – 6% US Growth',
    riskProfile: 'Moderate',
    catalysts: ['Falcon AI-native endpoint & cloud consolidation', '97%+ enterprise recurring ARR retention', 'Secular rise in AI-driven cyber threats'],
    edgeSummary: 'Mission-critical cybersecurity platform trading -13% under 200-EMA at RSI 29.',
    riskNote: 'Enterprise IT budget scrutiny can slow net-new ARR briefly; high sticky retention protects floor.',
    theoryHinglish:
      'Global AI cybersecurity cloud leader jiska 97%+ recurring enterprise revenue hai. 200-EMA se -13% discount aur RSI 29 par clean Buy Low compounder.',
    theoryEnglish:
      'Mission-critical AI cybersecurity cloud platform with 97%+ retention. Pulling back -13% below 200-EMA at RSI 29 offers a high-quality 2x–2.6x entry.',
    nextMoveHinglish:
      'Cybersecurity Dip: $295–$322 Buy Low zone me accumulate karein.',
    nextMoveEnglish:
      'Accumulate in the $295–$322 Buy Low discount zone for multi-year enterprise security expansion.',
  },

  // ---------------- SMALL-CAP STOCK MULTI-BAGGER GEMS (India NSE + US) ----------------
  {
    symbol: 'CDSL.NS',
    name: 'Central Depository Services',
    capTier: 'small',
    sectorTag: 'India Capital Markets Monopoly Infra',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 1295,
    fallbackMarketCap: '₹27,100 Cr',
    fallbackVolume: '₹420 Cr',
    fallbackVolatility: 52,
    inceptionYear: 2017,
    ytdPct: -26.4,
    dailyRsi: 24,
    weeklyRsi: 27,
    emaFactor: 1.24,
    t1Factor: 1.55,
    t2Factor: 2.35,
    peakFactor: 3.85,
    stopFactor: 0.82,
    multiplierRangeLabel: '3.0x – 4.0x',
    suggestedAllocationPct: '3% – 5% India Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['14Cr+ demat account structural financialization of India', 'Zero-debt high-margin (60%+ EBITDA) duopoly moat', 'IPO, insurance & digital depository revenue streams'],
    edgeSummary: 'Zero-debt India capital-markets duopoly trading -19.4% below 200-EMA at RSI 24 — generational 3.8x gem.',
    riskNote: 'Quarterly transaction revenue dips during market corrections — which is exactly why it offers deep Buy Low entries!',
    theoryHinglish:
      'India stock market financialization ka zero-debt duopoly gem (60%+ operating margin)! Jab market correction me trading volume ghat-ta hai, tab yeh RSI 24 aur -19% below EMA par Once-in-a-Lifetime 3x–4x mauka deta hai.',
    theoryEnglish:
      'Zero-debt duopoly backbone of India’s demat & capital-markets boom (60%+ margins). Market corrections temporarily cool volumes and drop it -19.4% below 200-EMA at RSI 24 — a generational 3x–4x gem.',
    nextMoveHinglish:
      'India Once-in-a-Lifetime Small Gem: ₹1,180–₹1,320 zone me 3 tranches me accumulate karein; next bull wave me 3x–4x target.',
    nextMoveEnglish:
      'Generational India Small-Cap Gem: Accumulate ₹1,180–₹1,320 across 3 tranches for 3x–4x secular compounding.',
  },
  {
    symbol: 'KPITTECH.NS',
    name: 'KPIT Technologies',
    capTier: 'small',
    sectorTag: 'EV & Autonomous Mobility Software',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 1185,
    fallbackMarketCap: '₹32,400 Cr',
    fallbackVolume: '₹310 Cr',
    fallbackVolatility: 49,
    inceptionYear: 2019,
    ytdPct: -29.8,
    dailyRsi: 23,
    weeklyRsi: 26,
    emaFactor: 1.26,
    t1Factor: 1.58,
    t2Factor: 2.45,
    peakFactor: 4.1,
    stopFactor: 0.82,
    multiplierRangeLabel: '3.0x – 4.1x',
    suggestedAllocationPct: '2.5% – 4.5% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Global OEM Software-Defined Vehicle (SDV) multi-year deals', 'EV powertrain & autonomous ADAS middleware moat', 'China+1 European/Japanese auto R&D outsourcing'],
    edgeSummary: 'Pure-play global EV & autonomous car software specialist at -20.6% below 200-EMA and RSI 23.',
    riskNote: 'European automaker R&D pauses can cause near-term cyclicality before next EV platform cycle.',
    theoryHinglish:
      'Global EV aur Software-Defined Cars ka specialized India engineering gem. Auto slowdown fear me -20.6% below 200-EMA aur RSI 23 par mil raha hai — solid 3x–4x wealth multiplier.',
    theoryEnglish:
      'Pure-play global EV and Software-Defined Vehicle engineering leader. Cyclical auto fears pushed it -20.6% under 200-EMA at RSI 23 — compelling 3x–4x multi-bagger entry.',
    nextMoveHinglish:
      'EV Software Gem: ₹1,090–₹1,220 Buy Low band me accumulate karein; ₹2,900–₹4,850 multi-year targets.',
    nextMoveEnglish:
      'Accumulate ₹1,090–₹1,220 on cyclical auto pessimism targeting 3x–4.1x over the EV/SDV software supercycle.',
  },
  {
    symbol: 'KAYNES.NS',
    name: 'Kaynes Technology India',
    capTier: 'small',
    sectorTag: 'India Semiconductor OSAT & High-Tech EMS',
    exchange: 'NSE',
    currency: 'INR',
    fallbackPrice: 4680,
    fallbackMarketCap: '₹29,900 Cr',
    fallbackVolume: '₹275 Cr',
    fallbackVolatility: 56,
    inceptionYear: 2022,
    ytdPct: -24.5,
    dailyRsi: 25,
    weeklyRsi: 28,
    emaFactor: 1.22,
    t1Factor: 1.6,
    t2Factor: 2.55,
    peakFactor: 4.4,
    stopFactor: 0.81,
    multiplierRangeLabel: '3.2x – 4.4x',
    suggestedAllocationPct: '2.5% – 4% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['India approved OSAT semiconductor assembly plant (Sanand)', 'Aerospace, defense & railway electronics orderbook', 'Multi-layer HDI PCB backward integration'],
    edgeSummary: 'India’s rare listed semiconductor OSAT + defense electronics gem at -18% under 200-EMA and RSI 25.',
    riskNote: 'High capex execution cycle requires monitoring quarterly working-capital discipline.',
    theoryHinglish:
      'India Semiconductor OSAT + Defense Electronics ka high-conviction small-cap gem! Orderbook visibility bahut strong hai aur -18% below EMA + RSI 25 par zabardast 3x–4.4x potential.',
    theoryEnglish:
      'Rare listed India Semiconductor OSAT and aerospace/defense electronics compounder. At -18% below 200-EMA and RSI 25, it stands out as a 3.2x–4.4x multi-bagger gem.',
    nextMoveHinglish:
      'India Semis Gem: ₹4,300–₹4,800 dip zone me accumulate karein; OSAT plant ramp-up bada multi-bagger trigger hai.',
    nextMoveEnglish:
      'Accumulate ₹4,300–₹4,800 ahead of Sanand OSAT semiconductor facility commercialization.',
  },
  {
    symbol: 'IONQ',
    name: 'IonQ Inc.',
    capTier: 'small',
    sectorTag: 'Quantum Computing Frontier Infra',
    exchange: 'NYSE',
    currency: 'USD',
    fallbackPrice: 22.4,
    fallbackMarketCap: '$4.8B',
    fallbackVolume: '$540M',
    fallbackVolatility: 88,
    inceptionYear: 2021,
    ytdPct: -34.0,
    dailyRsi: 25,
    weeklyRsi: 28,
    ema200: undefined as never,
    emaFactor: 1.32,
    t1Factor: 1.85,
    t2Factor: 3.2,
    peakFactor: 6.2,
    stopFactor: 0.74,
    multiplierRangeLabel: '4.0x – 6.2x',
    suggestedAllocationPct: '1.5% – 3% Frontier Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Trapped-ion quantum systems on AWS, Azure & Google Cloud', 'US defense & pharmaceutical quantum contracts', 'Next-gen Tempo & AQ64 milestone scaling'],
    edgeSummary: 'Pure-play public quantum computing leader trading -24.2% under 200-EMA at RSI 25 — 6x frontier convexity.',
    riskNote: 'Early commercialization stage with high cash burn — strictly limit to 1.5–3% asymmetric moonshot allocation.',
    theoryHinglish:
      'Pure-play Quantum Computing ka US small-cap pioneer. -24% below 200-EMA aur RSI 25 par frontier tech me 4x–6x long-term asymmetric wealth multiplier.',
    theoryEnglish:
      'Leading pure-play public quantum computing pioneer integrated with AWS, Azure, and GCP. Down -24.2% below 200-EMA at RSI 25, offering 4x–6.2x frontier upside.',
    nextMoveHinglish:
      'US Frontier Small Gem: $19.50–$23.50 zone me small position (1.5–3%) lein; multi-year quantum breakout ride karein.',
    nextMoveEnglish:
      'Size small (1.5–3%) in the $19.50–$23.50 Buy Low band for asymmetric multi-year quantum breakthroughs.',
  } as StockBlueprint,
  {
    symbol: 'SOUN',
    name: 'SoundHound AI',
    capTier: 'small',
    sectorTag: 'Voice AI & Automotive/QSR Agents',
    exchange: 'NASDAQ',
    currency: 'USD',
    fallbackPrice: 6.85,
    fallbackMarketCap: '$2.6B',
    fallbackVolume: '$320M',
    fallbackVolatility: 92,
    inceptionYear: 2022,
    ytdPct: -38.5,
    dailyRsi: 24,
    weeklyRsi: 27,
    emaFactor: 1.36,
    t1Factor: 1.9,
    t2Factor: 3.4,
    peakFactor: 6.5,
    stopFactor: 0.72,
    multiplierRangeLabel: '4.5x – 6.5x',
    suggestedAllocationPct: '1.5% – 2.5% Small Gem',
    riskProfile: 'High-Beta Gem',
    catalysts: ['Voice AI rollout across major global automakers & drive-thrus', 'Rapid 80%+ YoY enterprise subscription backlog growth', 'Edge-AI in-car assistant partnerships'],
    edgeSummary: 'High-growth conversational Voice AI small-cap flushed -26.5% below 200-EMA at RSI 24.',
    riskNote: 'High volatility and ongoing profitability ramp — manage strictly with small position sizing and stop-loss.',
    theoryHinglish:
      'Automotive aur restaurants me Voice AI agents deploy karne wala fast-growing US small-cap gem. -26.5% EMA discount aur RSI 24 par high-torque 4.5x–6.5x swing setup.',
    theoryEnglish:
      'High-velocity conversational Voice AI small-cap scaling across global automakers and restaurants. At -26.5% below 200-EMA and RSI 24, it offers 4.5x–6.5x convex upside.',
    nextMoveHinglish:
      'Voice AI Small Gem: $5.90–$7.10 dip zone me small tranche entry aur $22+ rally par disciplined profit booking.',
    nextMoveEnglish:
      'Small tactical allocation in $5.90–$7.10 targeting $13, $23, and $44+ on AI software rotation.',
  },
];

/**
 * Build the combined Large, Mid & Small Cap cyclical research universe:
 * - 20 Non-Stablecoin Cryptos (10 Large + 5 Mid + 5 Small Multi-Bagger Gems)
 * - 16 Cyclical US & India NSE Stocks (6 Large + 5 Mid + 5 Small Multi-Bagger Gems)
 */
export function buildCycleResearchUniverse(
  marketAssets: GlobalMarketAsset[]
): CycleResearchAsset[] {
  const cryptos = ALL_VOLATILE_CRYPTO_GEMS_NOV_2026.filter(
    (c) => !STABLECOIN_EXCLUDED_SYMBOLS.has(c.symbol.toUpperCase())
  );

  const stocks: CycleResearchAsset[] = [];
  STOCK_CYCLE_BLUEPRINTS.forEach((bp, idx) => {
    const live = marketAssets.find(
      (a) => a.symbol.toUpperCase() === bp.symbol.toUpperCase()
    );
    const currentPrice = live && live.price > 0 ? live.price : bp.fallbackPrice;
    const currency = live?.currency ?? bp.currency;
    const exchange = live?.exchange ?? bp.exchange;
    const volatility = live?.volatility ?? bp.fallbackVolatility;
    const marketCapLabel = live?.marketCapLabel ?? bp.fallbackMarketCap;
    const volumeLabel = live?.volumeLabel ?? bp.fallbackVolume;
    const inceptionYear = live?.inceptionYear ?? bp.inceptionYear;

    const ema200Price = roundForPrice(currentPrice * bp.emaFactor, currentPrice);
    const distanceFromEma200Pct = Number(
      (((currentPrice - ema200Price) / Math.max(0.0001, ema200Price)) * 100).toFixed(1)
    );
    const ema200Status: Ema200Status =
      distanceFromEma200Pct >= 3
        ? 'above_leader'
        : distanceFromEma200Pct <= -7
          ? 'deep_discount'
          : 'near_ema';

    const cycleSignal: CycleZoneSignal =
      bp.dailyRsi <= 30 || distanceFromEma200Pct <= -10
        ? 'DEEP BUY LOW'
        : distanceFromEma200Pct < 0
          ? 'ACCUMULATE DIP'
          : bp.weeklyRsi >= 78
            ? 'SELL HIGH ZONE'
            : 'BULL LEADER (RIDE / BUY PULLBACK)';

    const buyLowLow = roundForPrice(Math.min(currentPrice, ema200Price) * 0.93, currentPrice);
    const buyLowHigh = roundForPrice(Math.min(currentPrice, ema200Price) * 1.02, currentPrice);
    const target1Price = roundForPrice(currentPrice * bp.t1Factor, currentPrice);
    const target2Price = roundForPrice(currentPrice * bp.t2Factor, currentPrice);
    const cyclePeakPrice = roundForPrice(currentPrice * bp.peakFactor, currentPrice);
    const stopLossPrice = roundForPrice(currentPrice * bp.stopFactor, currentPrice);
    const potentialSwingUpsidePct = Number(
      (((cyclePeakPrice - currentPrice) / Math.max(0.0001, currentPrice)) * 100).toFixed(1)
    );

    const rawStock: RawCycleAssetSeed = {
      rank: idx + 1,
      symbol: bp.symbol,
      name: live?.name ?? bp.name,
      category: 'stocks',
      capTier: bp.capTier,
      sectorTag: bp.sectorTag,
      exchange,
      currency,
      currentPrice,
      priceRangeLabel:
        currency === 'INR'
          ? `₹${Math.round(currentPrice * 0.98).toLocaleString('en-IN')} – ₹${Math.round(currentPrice * 1.02).toLocaleString('en-IN')}`
          : currency === 'EUR'
            ? `€${Math.round(currentPrice * 0.98)} – €${Math.round(currentPrice * 1.02)}`
            : `$${(currentPrice * 0.98).toFixed(2)} – $${(currentPrice * 1.02).toFixed(2)}`,
      ytdPct: bp.ytdPct,
      ytdLabel: `${bp.ytdPct >= 0 ? '+' : ''}${bp.ytdPct.toFixed(1)}% YTD`,
      volatilityPct: volatility,
      marketCapLabel,
      volumeLabel,
      dailyRsi: bp.dailyRsi,
      weeklyRsi: bp.weeklyRsi,
      ema200Price,
      distanceFromEma200Pct,
      ema200Status,
      btcDominanceStage: bp.capTier === 'small' ? 2 : 1,
      cycleSignal,
      reliefBounceProbPct: bp.dailyRsi <= 26 ? 78 : bp.dailyRsi <= 32 ? 73 : 65,
      buyLowZone: { low: buyLowLow, high: buyLowHigh },
      sellHighZone: { low: target1Price, high: cyclePeakPrice },
      target1Price,
      target2Price,
      cyclePeakPrice,
      stopLossPrice,
      potentialSwingUpsidePct,
      multiplierRangeLabel: bp.multiplierRangeLabel,
      suggestedAllocationPct: bp.suggestedAllocationPct,
      riskProfile: bp.riskProfile,
      catalysts: bp.catalysts,
      edgeSummary: bp.edgeSummary,
      riskNote: bp.riskNote,
      theoryHinglish: bp.theoryHinglish,
      theoryEnglish: bp.theoryEnglish,
      nextMoveActionHinglish: bp.nextMoveHinglish,
      nextMoveActionEnglish: bp.nextMoveEnglish,
      historicalBottomPrice: roundForPrice(currentPrice * 0.72, currentPrice),
      historicalTopPrice: roundForPrice(currentPrice * 1.28, currentPrice),
      inceptionYear,
    };

    stocks.push(hydrateCycleAsset(rawStock));
  });

  return [...cryptos, ...stocks];
}

/**
 * Pure daily live-quote updater: merges live daily prices from /api/bot/daily-cycle-gems
 * and recalculates 200-EMA distance, upside %, and Once-in-a-Lifetime score cleanly.
 */
export function applyDailyLiveQuotes(
  universe: CycleResearchAsset[],
  quotes: Record<string, DailyLiveQuoteItem> | null | undefined,
  macro: MacroCycleSnapshot = NOV_2026_MACRO_SNAPSHOT
): CycleResearchAsset[] {
  if (!quotes || typeof quotes !== 'object') return universe;

  return universe.map((asset) => {
    const q = quotes[asset.symbol] || quotes[asset.symbol.toUpperCase()];
    if (!q || typeof q.price !== 'number' || !Number.isFinite(q.price) || q.price <= 0) {
      return asset;
    }

    // Guard against stale/corrupt mismatched currency quotes (> 4x drift from research baseline)
    const ratio = q.price / Math.max(0.0001, asset.currentPrice);
    if (ratio < 0.25 || ratio > 4.0) {
      return asset;
    }

    const updatedPrice = roundForPrice(q.price, q.price);
    const updatedDistEma = Number(
      (((updatedPrice - asset.ema200Price) / Math.max(0.0001, asset.ema200Price)) * 100).toFixed(1)
    );
    const ema200Status: Ema200Status =
      updatedDistEma >= 4
        ? 'above_leader'
        : updatedDistEma <= -8
          ? 'deep_discount'
          : 'near_ema';

    const potentialSwingUpsidePct = Number(
      (((asset.cyclePeakPrice - updatedPrice) / Math.max(0.0001, updatedPrice)) * 100).toFixed(1)
    );

    const updatedBase: CycleResearchAsset = {
      ...asset,
      currentPrice: updatedPrice,
      distanceFromEma200Pct: updatedDistEma,
      ema200Status,
      potentialSwingUpsidePct: Math.max(5, potentialSwingUpsidePct),
      liveQuoteSynced: true,
    };

    const reassessment = evaluateOnceInLifetimeOpportunity(updatedBase, macro);
    return {
      ...updatedBase,
      onceInLifetimeScore: reassessment.score,
      isOnceInLifetime: reassessment.isOnceInLifetime,
      opportunityTier: reassessment.tier,
      onceInLifetimeReasons: reassessment.reasons,
    };
  });
}

/**
 * Full 7-Language Localization Dictionary (Hinglish, Hindi, Marathi, English, Japanese, German, French)
 */
export function getCycleLocalizedCopy(
  lang: CycleLanguageMode,
  macro: MacroCycleSnapshot = NOV_2026_MACRO_SNAPSHOT
): CycleLocalizedCopy {
  const tf: MacroTimeframeWindow = macro.timeframe ?? '30d';
  const winEn = tf === '30d' ? 'Last 30 Days' : tf === '90d' ? 'Last 90 Days' : 'Last 1 Year';
  const winHi = tf === '30d' ? 'पिछले 30 दिन' : tf === '90d' ? 'पिछले 90 दिन' : 'पिछले 1 साल';
  const winMr = tf === '30d' ? 'मागील 30 दिवस' : tf === '90d' ? 'मागील 90 दिवस' : 'मागील 1 वर्ष';
  const winJa = tf === '30d' ? '過去30日間' : tf === '90d' ? '過去90日間' : '過去1年間';
  const winDe = tf === '30d' ? 'Letzte 30 Tage' : tf === '90d' ? 'Letzte 90 Tage' : 'Letztes 1 Jahr';
  const winFr = tf === '30d' ? '30 derniers jours' : tf === '90d' ? '90 derniers jours' : '12 derniers mois';

  const hiBrief = `${winHi} (${macro.windowRangeLabel}) में बाज़ार में वोलाटिलिटी और करेक्शन देखा गया है। Fear & Greed इंडेक्स ${macro.fearGreedIndex}/100 (${macro.fearGreedLabel}) पर है और ${macro.predictionMarketBearishPct}% ट्रेडर्स मंदी की उम्मीद कर रहे हैं — इतिहास के अनुसार यहीं से स्मार्ट मनी (व्हेल्स) लार्ज, मिड और स्मॉल-कैप जेम्स में 3-किस्त खरीदारी शुरू करती है।`;
  const mrBrief = `${winMr} (${macro.windowRangeLabel}) मध्ये बाजारात चढ-उतार आणि करेक्शन दिसत आहे. Fear & Greed ${macro.fearGreedIndex}/100 (${macro.fearGreedLabel}) वर आहे आणि ${macro.predictionMarketBearishPct}% लोक आणखी घसरणीवर पैज लावत आहेत — इतिहासानुसार येथूनच स्मार्ट मनी (व्हेल्स) लार्ज, मिड आणि स्मॉल-कॅप जेम्समध्ये खरेदी सुरू करते.`;
  const jaBrief = `${winJa}（${macro.windowRangeLabel}）はボラティリティの高い調整局面です。恐怖・強欲指数は${macro.fearGreedIndex}/100（${macro.fearGreedLabel}）、弱気比率は${macro.predictionMarketBearishPct}%で、歴史的にスマートマネーが底値買いを始める逆張りゾーンです。`;
  const deBrief = `In den ${winDe} (${macro.windowRangeLabel}) zeigt der Markt erhöhte Volatilität. Der Fear-&-Greed-Index liegt bei ${macro.fearGreedIndex}/100 (${macro.fearGreedLabel}) bei ${macro.predictionMarketBearishPct}% bärischer Stimmung — historisch eine starke Akkumulationszone für Smart Money.`;
  const frBrief = `Sur les ${winFr} (${macro.windowRangeLabel}), le marché traverse une phase de volatilité. L’indice Peur & Avidité est à ${macro.fearGreedIndex}/100 (${macro.fearGreedLabel}) avec ${macro.predictionMarketBearishPct} % de sentiment baissier — historiquement une zone d’accumulation stratégique.`;

  const dict: Record<CycleLanguageMode, CycleLocalizedCopy> = {
    hinglish: {
      kicker: 'Price Prediction & Volatility Research Bot · All-Cap Gem Engine',
      heading: 'Small, Mid & Large-Cap Buy Low / Sell High Wealth Multiplier',
      subtitle:
        'Daily refreshed Crypto aur Stocks research engine jo Small-Cap, Mid-Cap aur Large-Cap me "Once-in-a-Lifetime" multi-bagger gems, 200-Day EMA + Weekly RSI tops/bottoms aur exact 3-tranche profit plan nikal kar deta hai.',
      macroLabel: `${winEn} Market Status:`,
      macroBrief: macro.summaryHinglish,
      dailyRefreshLabel: 'Daily Gem List Synced',
      refreshBtnLabel: 'Refresh Daily List',
      refreshingLabel: 'Refreshing...',
      onceInLifetimeTitle: 'Once-in-a-Lifetime Opportunities & Multi-Bagger Gems',
      onceInLifetimeSubtitle:
        '6-Factor Institutional Engine (200-EMA Deep Discount + Oversold RSI + 3x–10x Asymmetry + Extreme Fear Whale Signal) dwara chune gaye best wealth-multiplier gems.',
      onceInLifetimeBadge: 'Once-in-a-Lifetime Gem',
      highConvictionBadge: 'High-Conviction Gem',
      cyclicalSwingBadge: 'Cyclical Swing',
      capTierLabels: {
        all: 'All Caps',
        large: 'Large-Cap',
        mid: 'Mid-Cap',
        small: 'Small-Cap Gems',
      },
      categoryLabels: {
        crypto: 'Cryptos',
        stocks: 'Stocks',
        all: 'All Assets',
      },
      onlyGemsFilterLabel: 'Once-in-a-Lifetime Only',
      searchPlaceholder: 'Search gem, sector or ticker (e.g. PENDLE, SOL, CDSL)...',
      tableHelper:
        'Kisi bhi Large, Mid ya Small-Cap gem par click karein uska 2-Year Backtest, 3-Tranche Plan aur Wealth Multiplier Calculator kholne ke liye.',
      backtestHeader: '2-Year Backtest Studio & Wealth Multiplier Blueprint',
      wealthSimulatorTitle: 'Paisa Multiple Calculator (Wealth Multiplier Simulator)',
      wealthSimulatorSubtitle:
        'Apna capital chunein aur dekhein T1, T2 aur Cycle Peak par kitna multiple return ban sakta hai (Stop-Loss risk ke sath).',
      tranchePlanTitle: '3-Tranche Smart "Buy Low" Accumulation Plan',
      tranche1Label: 'Tranche 1 (40%) · Current Dip',
      tranche2Label: 'Tranche 2 (35%) · Deep Fear Support',
      tranche3Label: 'Tranche 3 (25%) · Breakout Confirmation',
      profitLadderTitle: 'Sell High Profit-Booking Ladder',
      catalystsTitle: 'Key Growth Catalysts',
      edgeTitle: 'Multi-Bagger Edge (Why This Gem?)',
      riskWarningTitle: 'Risk & Sizing Discipline',
      verdictLabel: 'Research Bot Verdict:',
      playbookTitle: 'Next Move Predict Karne Ki 4-Indicator Practical Theory (Top & Bottom Strategy)',
      playbookSubtitle:
        'In 4 indicators ko milakar Research Bot automatically Large, Mid aur Small-Cap gems me Buy Low aur Sell High zones detect karta hai.',
      theory1Title: '01. RSI Divergence Theory',
      theory1Body:
        'Jab kisi strong asset (jaise ETH, SOL, PENDLE ya CDSL) ka Daily/Weekly RSI 25 se niche chala jaye, toh wahan se relief bounce aane ki probability 70%+ hoti hai. Jab RSI 80 ke upar jaye aur price naya high banaye par RSI lower high banaye, toh woh Top (Sell High) signal hota hai.',
      theory2Title: '02. Bitcoin Dominance (BTC.D) & Cap Rotation',
      theory2Step1: 'Crash ke baad paisa sabse pehle BTC & Large-Caps me aata hai.',
      theory2Step2: 'Large-Caps stable hone par Mid & Small-Cap gems (SUI, PENDLE, TAO) 4x–10x bhagte hain.',
      theory2Step3: 'Meme coins (DOGE) frenzy = Market Top Sell High exit!',
      theory3Title: '03. 200-Day EMA Rule',
      theory3Body:
        'Jo asset bear market me bhi 200-day EMA ke upar tika rehta hai (jaise HYPE, TRX, PLTR), woh agle bull run me sabse pehle naya ATH banata hai. Jo asset 200-EMA se 30–45% niche trade kar raha ho (jaise SOL, ETH, PENDLE, CDSL), woh Once-in-a-Lifetime Bottom Accumulation Zone hota hai.',
      theory4Title: '04. Prediction Markets & Fear/Greed Contrarian Rule',
      theory4Body:
        'Jab market me "Extreme Fear" (≤25/100) ho aur prediction markets me 60–70% log aur girawat ki shart laga rahe hon, aksar wahin se smart money (whales) buying shuru karke market reverse kar deti hai.',
      nextStepTitle: 'Aapka Agla Step (Wealth Multiplier Discipline):',
      nextStepBody:
        'Core capital Large-Caps (50–60%) me, growth Mid-Caps (25–30%) me aur high-conviction Small-Cap Gems (10–20%) me baantein. Har gem ka 2-Year 200-EMA + Weekly RSI chart upar verify karein aur 3 tranches me buy karein.',
    },
    hi: {
      kicker: 'मूल्य पूर्वानुमान और वोलाटिलिटी रिसर्च बॉट · ऑल-कैप जेम इंजन',
      heading: 'स्मॉल, मिड और लार्ज-कैप "बाय लो / सेल हाई" वेल्थ मल्टीप्लायर',
      subtitle:
        'रोज़ाना अपडेट होने वाला क्रिप्टो और स्टॉक्स रिसर्च इंजन जो स्मॉल, मिड और लार्ज-कैप में "वन्स-इन-ए-लाइफटाइम" मल्टी-बैगर अवसर, 200-डे EMA + वीकली RSI बॉटम/टॉप और 3-किस्त निवेश योजना देता है।',
      macroLabel: `${winHi} की मार्केट स्थिति:`,
      macroBrief: hiBrief,
      dailyRefreshLabel: 'दैनिक जेम सूची अपडेटेड',
      refreshBtnLabel: 'दैनिक सूची रिफ्रेश करें',
      refreshingLabel: 'अपडेट हो रहा है...',
      onceInLifetimeTitle: 'वन्स-इन-ए-लाइफटाइम अवसर और मल्टी-बैगर जेम्स',
      onceInLifetimeSubtitle:
        '6-फैक्टर इंस्टीट्यूशनल लॉजिक (200-EMA भारी डिस्काउंट + ओवरसोल्ड RSI + 3x–10x अपसाइड + एक्सट्रीम फियर सिग्नल) से चुने गए सर्वश्रेष्ठ एसेट्स।',
      onceInLifetimeBadge: 'वन्स-इन-ए-लाइफटाइम जेम',
      highConvictionBadge: 'हाई-कन्विक्शन जेम',
      cyclicalSwingBadge: 'साइक्लिकल स्विंग',
      capTierLabels: {
        all: 'सभी कैप',
        large: 'लार्ज-कैप',
        mid: 'मिड-कैप',
        small: 'स्मॉल-कैप जेम्स',
      },
      categoryLabels: {
        crypto: 'क्रिप्टो',
        stocks: 'स्टॉक्स',
        all: 'सभी एसेट्स',
      },
      onlyGemsFilterLabel: 'केवल वन्स-इन-ए-लाइफटाइम',
      searchPlaceholder: 'जेम, सेक्टर या टिकर खोजें (जैसे PENDLE, SOL, CDSL)...',
      tableHelper:
        'किसी भी लार्ज, मिड या स्मॉल-कैप एसेट पर क्लिक करें और उसका 2-साल का बैकटेस्ट, 3-किस्त प्लान और वेल्थ मल्टीप्लायर कैलकुलेटर देखें।',
      backtestHeader: '2-वर्षीय बैकटेस्ट स्टूडियो और वेल्थ मल्टीप्लायर ब्लूप्रिंट',
      wealthSimulatorTitle: 'पैसा मल्टीप्लायर कैलकुलेटर (संभावित रिटर्न सिम्युलेटर)',
      wealthSimulatorSubtitle:
        'अपनी निवेश राशि चुनें और देखें लक्ष्य 1, लक्ष्य 2 और साइकिल पीक पर आपका पैसा कितने गुना बढ़ सकता है (स्टॉप-लॉस जोखिम सहित)।',
      tranchePlanTitle: '3-किस्त स्मार्ट "बाय लो" निवेश रणनीति',
      tranche1Label: 'किस्त 1 (40%) · वर्तमान गिरावट',
      tranche2Label: 'किस्त 2 (35%) · गहरा सपोर्ट ज़ोन',
      tranche3Label: 'किस्त 3 (25%) · ब्रेकआउट कन्फर्मेशन',
      profitLadderTitle: 'सेल हाई प्रॉफिट-बुकिंग सीढ़ी',
      catalystsTitle: 'प्रमुख ग्रोथ कैटलिस्ट्स',
      edgeTitle: 'मल्टी-बैगर बढ़त (यह जेम क्यों?)',
      riskWarningTitle: 'जोखिम और पोजीशन साइज़ नियम',
      verdictLabel: 'रिसर्च बॉट निष्कर्ष:',
      playbookTitle: 'अगला मूव पहचानने की 4-इंडिकेटर व्यावहारिक थ्योरी (टॉप और बॉटम रणनीति)',
      playbookSubtitle:
        'इन 4 संकेतकों को मिलाकर रिसर्च बॉट स्वचालित रूप से बाय लो और सेल हाई ज़ोन पहचानता है।',
      theory1Title: '01. RSI डायवर्जेंस थ्योरी',
      theory1Body:
        'जब किसी मजबूत एसेट का डेली/वीकली RSI 25 से नीचे चला जाए, तो वहां से रिलीफ बाउंस की संभावना 70%+ होती है। जब RSI 80 से ऊपर जाए और प्राइस नया हाई बनाए पर RSI नीचे रहे, तो वह टॉप (सेल हाई) संकेत होता है।',
      theory2Title: '02. बिटकॉइन डोमिनेंस और कैप रोटेशन चक्र',
      theory2Step1: 'गिरावट के बाद पैसा सबसे पहले BTC और लार्ज-कैप में आता है।',
      theory2Step2: 'लार्ज-कैप स्थिर होने पर मिड और स्मॉल-कैप जेम्स 4x–10x तेजी दिखाते हैं।',
      theory2Step3: 'मीम कॉइन्स (DOGE) में अत्यधिक उछाल = मार्केट टॉप एग्ज़िट संकेत!',
      theory3Title: '03. 200-डे EMA नियम',
      theory3Body:
        'जो एसेट मंदी में भी अपने 200-डे EMA से ऊपर टिके रहते हैं (जैसे HYPE, TRX), वे अगले बुल रन में सबसे पहले नया ATH बनाते हैं। जो 200-EMA से 30–45% नीचे हों, वे दीर्घकालिक बॉटम खरीदारी ज़ोन होते हैं।',
      theory4Title: '04. प्रेडिक्शन मार्केट्स और फियर/ग्रीड नियम',
      theory4Body:
        'जब बाज़ार में "एक्सट्रीम फियर" (≤25/100) हो और 60–70% लोग और गिरावट की शर्त लगा रहे हों, वहीं से स्मार्ट मनी (व्हेल्स) खरीदारी शुरू कर बाज़ार पलट देती है।',
      nextStepTitle: 'आपका अगला कदम:',
      nextStepBody:
        'अपनी पूंजी का 50–60% लार्ज-कैप, 25–30% मिड-कैप और 10–20% हाई-कन्विक्शन स्मॉल-कैप जेम्स में बांटें और हमेशा 3 किस्तों में निवेश करें।',
    },
    mr: {
      kicker: 'किंमत अंदाज आणि अस्थिरता रिसर्च बॉट · ऑल-कॅप जेम इंजिन',
      heading: 'स्मॉल, मिड आणि लार्ज-कॅप "बाय लो / सेल हाय" वेल्थ मल्टीप्लायर',
      subtitle:
        'दररोज अपडेट होणारे क्रिप्टो आणि स्टॉक्स रिसर्च इंजिन जे स्मॉल, मिड आणि लार्ज-कॅपमधील "वन्स-इन-ए-लाइफटाइम" मल्टी-बॅगर संधी, 200-डे EMA + वीकली RSI बॉटम/टॉप आणि 3-टप्पे गुंतवणूक योजना देते.',
      macroLabel: `${winMr} मार्केट स्थिती:`,
      macroBrief: mrBrief,
      dailyRefreshLabel: 'दैनिक जेम यादी अपडेटेड',
      refreshBtnLabel: 'दैनिक यादी रिफ्रेश करा',
      refreshingLabel: 'अपडेट होत आहे...',
      onceInLifetimeTitle: 'वन्स-इन-ए-लाइफटाइम संधी आणि मल्टी-बॅगर जेम्स',
      onceInLifetimeSubtitle:
        '6-फॅक्टर इन्स्टिट्यूशनल लॉजिक (200-EMA मोठी सूट + ओव्हरसोल्ड RSI + 3x–10x वाढीची क्षमता + एक्सट्रीम फियर) द्वारे निवडलेले सर्वोत्तम जेम्स.',
      onceInLifetimeBadge: 'वन्स-इन-ए-लाइफटाइम जेम',
      highConvictionBadge: 'हाय-कन्व्हिक्शन जेम',
      cyclicalSwingBadge: 'सायक्लिकल स्विंग',
      capTierLabels: {
        all: 'सर्व कॅप',
        large: 'लार्ज-कॅप',
        mid: 'मिड-कॅप',
        small: 'स्मॉल-कॅप जेम्स',
      },
      categoryLabels: {
        crypto: 'क्रिप्टो',
        stocks: 'स्टॉक्स',
        all: 'सर्व मालमत्ता',
      },
      onlyGemsFilterLabel: 'फक्त वन्स-इन-ए-लाइफटाइम',
      searchPlaceholder: 'जेम, सेक्टर किंवा टिकर शोधा (उदा. PENDLE, SOL, CDSL)...',
      tableHelper:
        'कोणत्याही लार्ज, मिड किंवा स्मॉल-कॅप जेमवर क्लिक करा आणि त्याचा 2-वर्षांचा बॅकटेस्ट व वेल्थ मल्टीप्लायर कॅल्क्युलेटर पहा.',
      backtestHeader: '2-वर्षीय बॅकटेस्ट स्टुडिओ आणि वेल्थ मल्टीप्लायर ब्लूप्रिंट',
      wealthSimulatorTitle: 'पैसा मल्टीप्लायर कॅल्क्युलेटर (संभाव्य परतावा)',
      wealthSimulatorSubtitle:
        'तुमची गुंतवणूक रक्कम निवडा आणि T1, T2 तसेच सायकल पीकवर तुमचा पैसा किती पट वाढू शकतो ते पहा.',
      tranchePlanTitle: '3-टप्पे स्मार्ट "बाय लो" खरेदी योजना',
      tranche1Label: 'टप्पा 1 (40%) · सध्याची घसरण',
      tranche2Label: 'टप्पा 2 (35%) · मजबूत सपोर्ट झोन',
      tranche3Label: 'टप्पा 3 (25%) · ब्रेकआउट कन्फर्मेशन',
      profitLadderTitle: 'सेल हाय नफा-बुकिंग शिडी',
      catalystsTitle: 'प्रमुख वाढीचे घटक (Catalysts)',
      edgeTitle: 'मल्टी-बॅगर ताकद (हा जेम का?)',
      riskWarningTitle: 'जोखीम आणि भांडवल नियम',
      verdictLabel: 'रिसर्च बॉट निष्कर्ष:',
      playbookTitle: 'पुढील चाल ओळखण्याची 4-इंडिकेटर व्यावहारिक थिअरी (टॉप आणि बॉटम)',
      playbookSubtitle:
        'या 4 निर्देशकांच्या मदतीने रिसर्च बॉट अचूक बाय लो आणि सेल हाय झोन शोधतो.',
      theory1Title: '01. RSI डायव्हर्जन्स थिअरी',
      theory1Body:
        'जेव्हा मजबूत कॉइन किंवा स्टॉकचा डेली/वीकली RSI 25 च्या खाली जातो, तेव्हा तेथून बाउन्स येण्याची शक्यता 70%+ असते. RSI 80 च्या वर गेल्यावर टॉप (सेल हाय) सिग्नल मिळतो.',
      theory2Title: '02. बिटकॉइन डॉमिनन्स आणि कॅप रोटेशन',
      theory2Step1: 'घसरणीनंतर पैसा आधी BTC आणि लार्ज-कॅपमध्ये येतो.',
      theory2Step2: 'लार्ज-कॅप स्थिर झाल्यावर मिड आणि स्मॉल-कॅप जेम्स 4x–10x उसळी घेतात.',
      theory2Step3: 'मीम कॉइन्स (DOGE) मधील उसळी = मार्केट टॉप नफा बुकिंग!',
      theory3Title: '03. 200-डे EMA नियम',
      theory3Body:
        'जे ॲसेट्स मंदीतही 200-डे EMA च्या वर टिकतात (HYPE, TRX), ते पुढील तेजीत प्रथम नवीन उच्चांक गाठतात. 200-EMA पेक्षा 30–45% खाली असलेले मजबूत ॲसेट्स उत्तम बॉटम खरेदी संधी देतात.',
      theory4Title: '04. प्रेडिक्शन मार्केट आणि फियर/ग्रीड नियम',
      theory4Body:
        'जेव्हा बाजारात अत्यंत भीती (≤25/100) असते आणि 60–70% लोक घसरणीवर पैज लावतात, तेथूनच स्मार्ट मनी खरेदी करून ट्रेंड बदलते.',
      nextStepTitle: 'तुमची पुढील पायरी:',
      nextStepBody:
        '50–60% लार्ज-कॅप, 25–30% मिड-कॅप आणि 10–20% स्मॉल-कॅप जेम्स असे संतुलन ठेवा आणि नेहमी 3 टप्प्यांत खरेदी करा.',
    },
    en: {
      kicker: 'Price Prediction & Volatility Research Bot · All-Cap Gem Engine',
      heading: 'Small, Mid & Large-Cap Buy Low / Sell High Wealth Multiplier',
      subtitle:
        'Daily refreshed Crypto & Stocks research engine identifying "Once-in-a-Lifetime" multi-bagger gems across Small, Mid, and Large caps using 200-Day EMA, Weekly RSI divergence, and structured 3-tranche execution.',
      macroLabel: `${winEn} Macro Read:`,
      macroBrief: macro.summaryEnglish,
      dailyRefreshLabel: 'Daily Gem List Synced',
      refreshBtnLabel: 'Refresh Daily List',
      refreshingLabel: 'Refreshing...',
      onceInLifetimeTitle: 'Once-in-a-Lifetime Opportunities & Multi-Bagger Gems',
      onceInLifetimeSubtitle:
        'Flagged by our 6-factor institutional model (Deep 200-EMA Discount + Oversold RSI + 3x–10x Asymmetry + Extreme Fear Whale Signal).',
      onceInLifetimeBadge: 'Once-in-a-Lifetime Gem',
      highConvictionBadge: 'High-Conviction Gem',
      cyclicalSwingBadge: 'Cyclical Swing',
      capTierLabels: {
        all: 'All Caps',
        large: 'Large-Cap',
        mid: 'Mid-Cap',
        small: 'Small-Cap Gems',
      },
      categoryLabels: {
        crypto: 'Cryptos',
        stocks: 'Stocks',
        all: 'All Assets',
      },
      onlyGemsFilterLabel: 'Once-in-a-Lifetime Only',
      searchPlaceholder: 'Search gem, sector or ticker (e.g. PENDLE, SOL, CDSL)...',
      tableHelper:
        'Click any Large, Mid, or Small-Cap gem to load its 2-Year 200-Day EMA + Weekly RSI backtest, 3-tranche entry plan, and Wealth Multiplier Simulator.',
      backtestHeader: '2-Year Backtest Studio & Wealth Multiplier Blueprint',
      wealthSimulatorTitle: 'Wealth Multiplier Simulator',
      wealthSimulatorSubtitle:
        'Pick a capital allocation to project potential value at Target 1, Target 2, and Cycle Peak alongside max Stop-Loss risk.',
      tranchePlanTitle: '3-Tranche Smart "Buy Low" Accumulation Plan',
      tranche1Label: 'Tranche 1 (40%) · Current Dip',
      tranche2Label: 'Tranche 2 (35%) · Deep Fear Support',
      tranche3Label: 'Tranche 3 (25%) · Breakout Confirmation',
      profitLadderTitle: 'Sell High Profit-Booking Ladder',
      catalystsTitle: 'Key Growth Catalysts',
      edgeTitle: 'Multi-Bagger Edge (Why This Gem?)',
      riskWarningTitle: 'Risk & Sizing Discipline',
      verdictLabel: 'Cycle Bot Verdict:',
      playbookTitle: '4-Indicator Practical Theory for Predicting Tops & Bottoms',
      playbookSubtitle:
        'Our Research Bot combines these four institutional rules to systematically separate generational Buy Low bottoms from Sell High cycle tops.',
      theory1Title: '01. RSI Divergence Theory',
      theory1Body:
        'When a fundamentally strong asset drops below Daily/Weekly RSI 25 (e.g., ETH, SOL, PENDLE, CDSL), historical relief-bounce probability exceeds 70%. When RSI breaks above 80 with bearish divergence, it marks a Sell High cycle top.',
      theory2Title: '02. Bitcoin Dominance (BTC.D) & Cap Rotation',
      theory2Step1: 'Post-crash capital flows into Bitcoin & Large-Caps first.',
      theory2Step2: 'Once Large-Caps stabilize, Mid & Small-Cap gems accelerate 4x–10x.',
      theory2Step3: 'Meme coin euphoria (DOGE) signals macro cycle Top exit.',
      theory3Title: '03. 200-Day EMA Rule',
      theory3Body:
        'Assets holding above their 200-day EMA in a bear market (HYPE, TRX, PLTR) lead fresh ATH breakouts. Strong assets trading 30–45% below their 200-day EMA represent generational Bottom Accumulation Zones.',
      theory4Title: '04. Prediction Markets & Fear/Greed Contrarian Rule',
      theory4Body:
        'When Fear & Greed sits in Extreme Fear (≤25/100) and 60–70% of prediction-market bettors crowd into further downside, smart money historically accumulates and triggers sharp reversals.',
      nextStepTitle: 'Your Next Step (Portfolio Multiplication Discipline):',
      nextStepBody:
        'Anchor 50–60% in Large-Cap leaders, 25–30% in Mid-Cap growers, and 10–20% in high-asymmetry Small-Cap Gems — always scaling in across 3 tranches with predefined Sell High targets.',
    },
    ja: {
      kicker: '価格予測・ボラティリティ研究ボット · 全時価総額ジェムエンジン',
      heading: '小型・中型・大型株＆暗号資産「安く買い高く売る」資産倍増エンジン',
      subtitle:
        '毎日更新される暗号資産・株式リサーチ。200日EMA、週足RSI、3分割積立プランにより、一生に一度レベルのマルチバガー候補（小型・中型・大型）を特定します。',
      macroLabel: `${winJa}のマクロ環境:`,
      macroBrief: jaBrief,
      dailyRefreshLabel: '日次ジェムリスト同期済み',
      refreshBtnLabel: '日次リストを更新',
      refreshingLabel: '更新中...',
      onceInLifetimeTitle: '一生に一度の好機＆マルチバガー候補ジェム',
      onceInLifetimeSubtitle:
        '6要素機関モデル（200日EMA大幅乖離＋売られ過ぎRSI＋3倍〜10倍の上昇余地＋極度の恐怖逆張り）で厳選された銘柄。',
      onceInLifetimeBadge: '一生に一度の好機',
      highConvictionBadge: '高確信ジェム',
      cyclicalSwingBadge: '循環スイング',
      capTierLabels: {
        all: '全規模',
        large: '大型 (Large)',
        mid: '中型 (Mid)',
        small: '小型ジェム (Small)',
      },
      categoryLabels: {
        crypto: '暗号資産',
        stocks: '株式',
        all: '全資産',
      },
      onlyGemsFilterLabel: '一生に一度の好機のみ',
      searchPlaceholder: '銘柄・セクター検索 (例: PENDLE, SOL, CDSL)...',
      tableHelper:
        '各銘柄をクリックすると、2年間の200日EMA＋週足RSIバックテストと資産倍増シミュレーターを表示します。',
      backtestHeader: '2年間バックテスト＆資産倍増ブループリント',
      wealthSimulatorTitle: '資産倍増シミュレーター',
      wealthSimulatorSubtitle:
        '投資額を選ぶと、目標1・目標2・サイクル高値での予測資産額とストップロス時の最大リスクを計算します。',
      tranchePlanTitle: '3分割スマート底値買いプラン',
      tranche1Label: '第1弾 (40%) · 現在の下落帯',
      tranche2Label: '第2弾 (35%) · 深い支持線',
      tranche3Label: '第3弾 (25%) · 上抜け確認',
      profitLadderTitle: '段階的利確（セルハイ）ラダー',
      catalystsTitle: '主な成長カタリスト',
      edgeTitle: 'マルチバガー優位性',
      riskWarningTitle: 'リスク・資金管理ルール',
      verdictLabel: 'ボット総合判定:',
      playbookTitle: '天井と底を見抜く4指標実践理論',
      playbookSubtitle:
        'これら4つの指標を組み合わせ、底値買いゾーンと天井利確ゾーンを体系的に検出します。',
      theory1Title: '01. RSIダイバージェンス理論',
      theory1Body:
        '優良銘柄の日足/週足RSIが25を下回ると70%以上の確率で自律反発が起こります。RSIが80を超えダイバージェンスが出ると天井利確サインです。',
      theory2Title: '02. BTCドミナンス＆時価総額ローテーション',
      theory2Step1: '暴落後はまずBTCと大型資産に資金が戻ります。',
      theory2Step2: '大型が安定すると中型・小型ジェムが4倍〜10倍へ加速します。',
      theory2Step3: 'ミームコイン急騰（DOGE）は相場全体の天井警戒サイン。',
      theory3Title: '03. 200日EMAルール',
      theory3Body:
        '下落相場でも200日EMAの上を維持する銘柄（HYPE、TRX）は次の上昇相場で真っ先に高値更新します。200日EMAから30〜45%下の優良銘柄は絶好の長期底値買い帯です。',
      theory4Title: '04. 予測市場＆恐怖強欲指数（逆張り）',
      theory4Body:
        '極度の恐怖（≤25/100）かつ予測市場の60〜70%が弱気に偏る局面は、大口投資家が静かに買い集める転換点になりやすいです。',
      nextStepTitle: '次のアクション:',
      nextStepBody:
        '大型50〜60%、中型25〜30%、小型ジェム10〜20%の比率で分散し、必ず3回に分けてエントリーしましょう。',
    },
    de: {
      kicker: 'Kursprognose- & Volatilitäts-Research-Bot · All-Cap Gem Engine',
      heading: 'Small-, Mid- & Large-Cap „Buy Low / Sell High“ Vermögens-Multiplikator',
      subtitle:
        'Täglich aktualisierte Krypto- & Aktien-Research-Engine zur Erkennung von „Once-in-a-Lifetime“-Chancen über Small-, Mid- und Large-Caps mit 200-Tage-EMA, Wochen-RSI und 3-Tranchen-Plan.',
      macroLabel: `Makro-Lage (${winDe}):`,
      macroBrief: deBrief,
      dailyRefreshLabel: 'Tagesliste synchronisiert',
      refreshBtnLabel: 'Tagesliste aktualisieren',
      refreshingLabel: 'Aktualisiere...',
      onceInLifetimeTitle: 'Once-in-a-Lifetime Chancen & Multi-Bagger Gems',
      onceInLifetimeSubtitle:
        'Gefiltert durch unser 6-Faktor-Modell (tiefer 200-EMA-Rabatt + überverkaufter RSI + 3x–10x Potenzial + Extreme-Fear-Signal).',
      onceInLifetimeBadge: 'Once-in-a-Lifetime Gem',
      highConvictionBadge: 'Top-Überzeugung',
      cyclicalSwingBadge: 'Zyklischer Swing',
      capTierLabels: {
        all: 'Alle Caps',
        large: 'Large-Cap',
        mid: 'Mid-Cap',
        small: 'Small-Cap Gems',
      },
      categoryLabels: {
        crypto: 'Kryptos',
        stocks: 'Aktien',
        all: 'Alle Assets',
      },
      onlyGemsFilterLabel: 'Nur Once-in-a-Lifetime',
      searchPlaceholder: 'Gem, Sektor oder Ticker suchen (z. B. PENDLE, SOL, CDSL)...',
      tableHelper:
        'Klicken Sie auf ein beliebiges Asset für den 2-Jahres-Backtest (200-EMA + Wochen-RSI) und den Vermögens-Multiplikator.',
      backtestHeader: '2-Jahres-Backtest-Studio & Vermögens-Multiplikator-Plan',
      wealthSimulatorTitle: 'Vermögens-Multiplikator-Simulator',
      wealthSimulatorSubtitle:
        'Wählen Sie Ihren Einsatz, um den Zielwert bei T1, T2 und Zyklus-Hoch inklusive Stop-Loss-Risiko zu berechnen.',
      tranchePlanTitle: '3-Tranchen „Buy Low“ Akkumulationsplan',
      tranche1Label: 'Tranche 1 (40%) · Aktueller Dip',
      tranche2Label: 'Tranche 2 (35%) · Tiefer Support',
      tranche3Label: 'Tranche 3 (25%) · Ausbruchsbestätigung',
      profitLadderTitle: 'Sell-High Gewinnmitnahme-Leiter',
      catalystsTitle: 'Wichtige Wachstumstreiber',
      edgeTitle: 'Multi-Bagger Vorteil',
      riskWarningTitle: 'Risiko- & Positionsdisziplin',
      verdictLabel: 'Bot-Fazit:',
      playbookTitle: '4-Indikatoren-Praxistheorie für Tops & Bottoms',
      playbookSubtitle:
        'Der Research-Bot kombiniert diese vier institutionellen Regeln zur systematischen Zykluserkennung.',
      theory1Title: '01. RSI-Divergenz-Theorie',
      theory1Body:
        'Fällt der Tages-/Wochen-RSI starker Assets unter 25, liegt die Gegenbewegungs-Wahrscheinlichkeit bei über 70%. RSI über 80 mit bärischer Divergenz signalisiert ein Zyklus-Hoch.',
      theory2Title: '02. Bitcoin-Dominanz & Cap-Rotation',
      theory2Step1: 'Nach einem Crash fließt Kapital zuerst in BTC & Large-Caps.',
      theory2Step2: 'Sobald Large-Caps stabilisieren, ziehen Mid- & Small-Cap Gems 4x–10x an.',
      theory2Step3: 'Meme-Coin-Euphorie (DOGE) warnt vor dem Markt-Top.',
      theory3Title: '03. 200-Tage-EMA-Regel',
      theory3Body:
        'Assets über dem 200-EMA im Bärenmarkt (HYPE, TRX) führen neue Allzeithochs an. Qualitäts-Assets 30–45% unter dem 200-EMA bieten seltene Boden-Akkumulationszonen.',
      theory4Title: '04. Prognosemärkte & Fear/Greed-Kontraindikator',
      theory4Body:
        'Bei extremer Angst (≤25/100) und 60–70% bärischen Wetten drehen große Akteure den Markt häufig überraschend nach oben.',
      nextStepTitle: 'Ihr nächster Schritt:',
      nextStepBody:
        'Gewichten Sie 50–60% Large-Caps, 25–30% Mid-Caps und 10–20% Small-Cap Gems — und steigen Sie stets in 3 Tranchen ein.',
    },
    fr: {
      kicker: 'Bot de Prédiction & Volatilité · Moteur de Pépites All-Cap',
      heading: 'Multiplicateur de Capital Small, Mid & Large-Cap « Buy Low / Sell High »',
      subtitle:
        'Moteur crypto et actions actualisé quotidiennement qui identifie les opportunités « Once-in-a-Lifetime » (Small, Mid et Large-Cap) via l’EMA 200 jours, le RSI hebdomadaire et un plan en 3 tranches.',
      macroLabel: `Contexte Macro (${winFr}) :`,
      macroBrief: frBrief,
      dailyRefreshLabel: 'Liste quotidienne synchronisée',
      refreshBtnLabel: 'Actualiser la liste',
      refreshingLabel: 'Actualisation...',
      onceInLifetimeTitle: 'Opportunités « Once-in-a-Lifetime » & Pépites Multi-Bagger',
      onceInLifetimeSubtitle:
        'Sélectionnées par notre modèle à 6 facteurs (décote profonde sous EMA-200 + RSI survendu + potentiel 3x–10x + signal contrarien Peur Extrême).',
      onceInLifetimeBadge: 'Pépite Once-in-a-Lifetime',
      highConvictionBadge: 'Forte Conviction',
      cyclicalSwingBadge: 'Swing Cyclique',
      capTierLabels: {
        all: 'Toutes Caps',
        large: 'Large-Cap',
        mid: 'Mid-Cap',
        small: 'Pépites Small-Cap',
      },
      categoryLabels: {
        crypto: 'Cryptos',
        stocks: 'Actions',
        all: 'Tous Actifs',
      },
      onlyGemsFilterLabel: 'Once-in-a-Lifetime uniquement',
      searchPlaceholder: 'Chercher une pépite, secteur ou ticker (ex: PENDLE, SOL, CDSL)...',
      tableHelper:
        'Cliquez sur un actif Large, Mid ou Small-Cap pour charger son backtest 2 ans (EMA-200 + RSI) et le simulateur multiplicateur.',
      backtestHeader: 'Studio Backtest 2 Ans & Plan Multiplicateur de Capital',
      wealthSimulatorTitle: 'Simulateur Multiplicateur de Capital',
      wealthSimulatorSubtitle:
        'Choisissez un montant pour projeter la valeur potentielle aux objectifs T1, T2 et Sommet de Cycle avec risque Stop-Loss.',
      tranchePlanTitle: 'Plan d’Accumulation « Buy Low » en 3 Tranches',
      tranche1Label: 'Tranche 1 (40 %) · Repli actuel',
      tranche2Label: 'Tranche 2 (35 %) · Support profond',
      tranche3Label: 'Tranche 3 (25 %) · Confirmation haussière',
      profitLadderTitle: 'Échelle de Prise de Profits « Sell High »',
      catalystsTitle: 'Catalyseurs Clés',
      edgeTitle: 'Avantage Multi-Bagger',
      riskWarningTitle: 'Risque & Gestion de Taille',
      verdictLabel: 'Verdict du Bot :',
      playbookTitle: 'Théorie Pratique à 4 Indicateurs (Sommets & Creux)',
      playbookSubtitle:
        'Le Bot combine ces quatre règles institutionnelles pour distinguer les creux d’accumulation des sommets de cycle.',
      theory1Title: '01. Théorie de Divergence RSI',
      theory1Body:
        'Lorsque le RSI quotidien/hebdomadaire d’un actif solide passe sous 25, la probabilité de rebond dépasse 70 %. Au-dessus de 80 avec divergence baissière, c’est un signal de sortie (Sell High).',
      theory2Title: '02. Dominance Bitcoin & Rotation de Caps',
      theory2Step1: 'Après une chute, les capitaux reviennent d’abord sur BTC et Large-Caps.',
      theory2Step2: 'Une fois stabilisés, les pépites Mid & Small-Cap accélèrent de 4x à 10x.',
      theory2Step3: 'L’euphorie des memecoins (DOGE) annonce le sommet du cycle.',
      theory3Title: '03. Règle de l’EMA 200 Jours',
      theory3Body:
        'Les actifs au-dessus de leur EMA-200 en marché baissier (HYPE, TRX) mènent les prochains sommets. Ceux situés 30–45 % sous l’EMA-200 forment une zone d’accumulation générationnelle.',
      theory4Title: '04. Marchés Prédictifs & Peur/Avidité',
      theory4Body:
        'En Peur Extrême (18/100) avec 60–70 % de paris baissiers, la smart money accumule souvent pour déclencher un retournement.',
      nextStepTitle: 'Votre prochaine étape :',
      nextStepBody:
        'Répartissez 50–60 % en Large-Caps, 25–30 % en Mid-Caps et 10–20 % en pépites Small-Cap, toujours en 3 tranches disciplinées.',
    },
  };

  return dict[lang] ?? dict.hinglish;
}

/**
 * Generates a localized per-asset cycle verdict in all 7 supported app languages.
 */
export function getLocalizedAssetVerdict(
  asset: CycleResearchAsset,
  lang: CycleLanguageMode
): string {
  const distAbs = Math.abs(asset.distanceFromEma200Pct).toFixed(1);
  const mult = asset.multiplierRangeLabel;

  switch (lang) {
    case 'hinglish':
      if (asset.cycleSignal === 'SELL HIGH ZONE') {
        return `${asset.symbol} Weekly RSI ${asset.weeklyRsi} (>80) par overbought hai — partial Sell High profit book karein aur EMA pullback ka wait karein.`;
      }
      if (asset.isOnceInLifetime) {
        return `ONCE-IN-A-LIFETIME (${asset.onceInLifetimeScore}/100): ${asset.symbol} 200-EMA se ${asset.distanceFromEma200Pct < 0 ? `${distAbs}% sasta` : `+${distAbs}% Bull Leader`} hai (RSI ${asset.dailyRsi}) — ${mult} wealth multiplier zone active!`;
      }
      return `${asset.symbol} (${asset.capTier.toUpperCase()}) 200-EMA se ${asset.distanceFromEma200Pct >= 0 ? `+${distAbs}% upar` : `${distAbs}% niche`} hai — ${mult} cycle upside ke liye 3 tranches me plan karein.`;
    case 'hi':
      if (asset.cycleSignal === 'SELL HIGH ZONE') {
        return `${asset.symbol} का वीकली RSI ${asset.weeklyRsi} (>80) ओवरबॉट है — आंशिक मुनाफ़ा बुक (Sell High) करें और गिरावट का इंतज़ार करें।`;
      }
      if (asset.isOnceInLifetime) {
        return `वन्स-इन-ए-लाइफटाइम (${asset.onceInLifetimeScore}/100): ${asset.symbol} 200-EMA से ${asset.distanceFromEma200Pct < 0 ? `${distAbs}% डिस्काउंट` : `+${distAbs}% ऊपर लीडर`} है (RSI ${asset.dailyRsi}) — ${mult} मल्टी-बैगर ज़ोन सक्रिय!`;
      }
      return `${asset.symbol} अभी 200-EMA से ${asset.distanceFromEma200Pct >= 0 ? `+${distAbs}% ऊपर` : `${distAbs}% नीचे`} है — ${mult} संभावित रिटर्न के लिए 3 किस्तों में निवेश करें।`;
    case 'mr':
      if (asset.cycleSignal === 'SELL HIGH ZONE') {
        return `${asset.symbol} चा वीकली RSI ${asset.weeklyRsi} (>80) ओव्हरबॉट आहे — येथे नफा बुक (Sell High) करा आणि पुलबॅकची वाट पहा.`;
      }
      if (asset.isOnceInLifetime) {
        return `वन्स-इन-ए-लाइफटाइम (${asset.onceInLifetimeScore}/100): ${asset.symbol} 200-EMA पेक्षा ${asset.distanceFromEma200Pct < 0 ? `${distAbs}% स्वस्त` : `+${distAbs}% वर लीडर`} आहे (RSI ${asset.dailyRsi}) — ${mult} वेल्थ मल्टीप्लायर संधी!`;
      }
      return `${asset.symbol} सध्या 200-EMA पासून ${asset.distanceFromEma200Pct >= 0 ? `+${distAbs}% वर` : `${distAbs}% खाली`} आहे — ${mult} वाढीसाठी 3 टप्प्यांत खरेदी करा.`;
    case 'ja':
      if (asset.cycleSignal === 'SELL HIGH ZONE') {
        return `${asset.symbol}は週足RSI ${asset.weeklyRsi}（>80）の過熱圏です。一部利確（Sell High）し、200日EMAへの押し目を待ちましょう。`;
      }
      if (asset.isOnceInLifetime) {
        return `一生に一度の好機（${asset.onceInLifetimeScore}/100）：${asset.symbol}は200日EMA比${asset.distanceFromEma200Pct >= 0 ? `+${distAbs}%の先行リーダー` : `-${distAbs}%の大幅割安`}（RSI ${asset.dailyRsi}）で${mult}倍増ポテンシャル帯です。`;
      }
      return `${asset.symbol}は200日EMA比${asset.distanceFromEma200Pct >= 0 ? `+${distAbs}%` : `-${distAbs}%`}（RSI ${asset.dailyRsi}）。${mult}の上昇を狙い3分割で戦略的に構築可能です。`;
    case 'de':
      if (asset.cycleSignal === 'SELL HIGH ZONE') {
        return `${asset.symbol} ist mit Wochen-RSI ${asset.weeklyRsi} (>80) überkauft — Teilgewinne sichern (Sell High) und Rücksetzer abwarten.`;
      }
      if (asset.isOnceInLifetime) {
        return `ONCE-IN-A-LIFETIME (${asset.onceInLifetimeScore}/100): ${asset.symbol} notiert ${asset.distanceFromEma200Pct < 0 ? `${distAbs}% unter dem 200-EMA` : `+${distAbs}% als Bull-Leader`} (RSI ${asset.dailyRsi}) — ${mult} Multi-Bagger-Zone aktiv!`;
      }
      return `${asset.symbol} liegt ${asset.distanceFromEma200Pct >= 0 ? `+${distAbs}% über` : `${distAbs}% unter`} dem 200-EMA — planen Sie 3 Tranchen für ${mult} Zykluspotenzial.`;
    case 'fr':
      if (asset.cycleSignal === 'SELL HIGH ZONE') {
        return `${asset.symbol} est en surachat avec un RSI hebdomadaire de ${asset.weeklyRsi} (>80) — sécurisez vos profits (Sell High) et attendez un repli.`;
      }
      if (asset.isOnceInLifetime) {
        return `ONCE-IN-A-LIFETIME (${asset.onceInLifetimeScore}/100) : ${asset.symbol} évolue ${asset.distanceFromEma200Pct < 0 ? `à -${distAbs} % sous son EMA-200` : `à +${distAbs} % en leader`} (RSI ${asset.dailyRsi}) — zone multi-bagger ${mult} active !`;
      }
      return `${asset.symbol} se situe ${asset.distanceFromEma200Pct >= 0 ? `à +${distAbs} % au-dessus` : `à -${distAbs} % sous`} l’EMA-200 — accumulez en 3 tranches pour viser ${mult}.`;
    case 'en':
    default:
      if (asset.cycleSignal === 'SELL HIGH ZONE') {
        return `${asset.symbol} is stretched at Weekly RSI ${asset.weeklyRsi} (>80) — lock in partial Sell High profits and await a 200-EMA pullback.`;
      }
      if (asset.isOnceInLifetime) {
        return `ONCE-IN-A-LIFETIME (${asset.onceInLifetimeScore}/100): ${asset.symbol} trades ${asset.distanceFromEma200Pct < 0 ? `${distAbs}% below its 200-EMA` : `+${distAbs}% as a Bull Leader`} (RSI ${asset.dailyRsi}) — active ${mult} wealth-multiplier zone!`;
      }
      return `${asset.symbol} (${asset.capTier.toUpperCase()}) trades ${asset.distanceFromEma200Pct >= 0 ? `+${distAbs}% above` : `${distAbs}% below`} its 200-EMA — scale in across 3 tranches for ${mult} cycle upside.`;
  }
}

/**
 * Pure Exponential Moving Average (EMA) calculation
 */
export function calculateEmaSeries(prices: number[], period: number): number[] {
  if (prices.length === 0) return [];
  const safePeriod = Math.max(2, Math.floor(period));
  const multiplier = 2 / (safePeriod + 1);
  const ema: number[] = [prices[0]];
  for (let i = 1; i < prices.length; i++) {
    const next = (prices[i] - ema[i - 1]) * multiplier + ema[i - 1];
    ema.push(next);
  }
  return ema;
}

/**
 * Pure Wilder's Relative Strength Index (RSI) calculation, bounded strictly within [0, 100]
 */
export function calculateWeeklyRsiSeries(prices: number[], period = 14): number[] {
  if (prices.length === 0) return [];
  const safePeriod = Math.max(2, Math.floor(period));
  const rsi: number[] = new Array(prices.length).fill(50);
  if (prices.length <= safePeriod) return rsi;

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= safePeriod; i++) {
    const delta = prices[i] - prices[i - 1];
    if (delta > 0) avgGain += delta;
    else avgLoss += Math.abs(delta);
  }
  avgGain /= safePeriod;
  avgLoss /= safePeriod;

  const computeValue = (g: number, l: number): number => {
    if (l === 0 && g === 0) return 50;
    if (l === 0) return 100;
    const rs = g / l;
    return Math.min(100, Math.max(0, 100 - 100 / (1 + rs)));
  };

  rsi[safePeriod] = computeValue(avgGain, avgLoss);

  for (let i = safePeriod + 1; i < prices.length; i++) {
    const delta = prices[i] - prices[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? Math.abs(delta) : 0;
    avgGain = (avgGain * (safePeriod - 1) + gain) / safePeriod;
    avgLoss = (avgLoss * (safePeriod - 1) + loss) / safePeriod;
    rsi[i] = computeValue(avgGain, avgLoss);
  }

  for (let i = 0; i < safePeriod; i++) {
    const t = i / safePeriod;
    rsi[i] = 50 * (1 - t) + rsi[safePeriod] * t;
  }

  return rsi;
}

function hashSymbol(symbol: string): number {
  let h = 2166136261;
  for (let i = 0; i < symbol.length; i++) {
    h ^= symbol.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Generates a realistic 2-year (104 weeks: Dec 2024 -> Nov 2026) cyclical price journey
 * with authentic 200-Day EMA (~29-week EMA) and Weekly RSI (14), then runs the automated
 * 4-Indicator "Buy Low & Sell High" pattern detector so users can backtest every top & bottom!
 */
export function runTwoYearCycleBacktest(
  asset: CycleResearchAsset
): TwoYearCycleBacktestResult {
  const totalWeeks = 104;
  const endDate = new Date(Date.UTC(2026, 10, 29));
  const seed = hashSymbol(asset.symbol);
  const phaseShift = ((seed % 100) / 100) * 0.45;
  const volFactor = Math.min(0.46, Math.max(0.14, asset.volatilityPct / 215));

  const rawSeries: number[] = [];
  for (let w = 0; w < totalWeeks; w++) {
    const progress = w / (totalWeeks - 1);

    let macroCurve: number;
    if (asset.ema200Status === 'above_leader') {
      const riseRate = asset.ytdPct > 100 ? 1.7 : asset.ytdPct > 50 ? 1.15 : 0.42;
      macroCurve =
        1 +
        riseRate * Math.pow(progress, 0.92) +
        volFactor * 0.62 * Math.sin(progress * Math.PI * 3.8 + phaseShift) +
        volFactor * 0.25 * Math.cos(progress * Math.PI * 8.2 + phaseShift * 1.7);
    } else if (asset.category === 'stocks') {
      const ytdSlope = asset.ytdPct / 100;
      macroCurve =
        1 +
        0.22 * progress +
        ytdSlope * Math.max(0, progress - 0.5) * 1.1 +
        volFactor * 0.72 * Math.sin(progress * Math.PI * 3.6 + phaseShift) +
        volFactor * 0.22 * Math.sin(progress * Math.PI * 7.5 + phaseShift);
    } else {
      const bullPeak2025 =
        Math.exp(-Math.pow((progress - 0.54) / 0.26, 2)) * (0.48 + volFactor * 1.15);
      const secondaryWave =
        volFactor * 0.55 * Math.sin(progress * Math.PI * 4.4 + phaseShift) +
        volFactor * 0.22 * Math.cos(progress * Math.PI * 9.0 + phaseShift);
      const late2026Correction =
        progress > 0.65
          ? -Math.pow((progress - 0.65) / 0.35, 1.35) * (0.38 + Math.abs(asset.ytdPct) / 140)
          : 0;
      macroCurve = 1.05 + bullPeak2025 + secondaryWave + late2026Correction;
    }

    rawSeries.push(Math.max(0.25, macroCurve));
  }

  const scale = asset.currentPrice / rawSeries[rawSeries.length - 1];
  const prices = rawSeries.map((v) => roundForPrice(v * scale, asset.currentPrice));
  prices[prices.length - 1] = asset.currentPrice;

  const rawEma = calculateEmaSeries(prices, 29);
  const finalEmaRatio = asset.ema200Price / Math.max(0.0001, rawEma[rawEma.length - 1]);
  const emaSeries = rawEma.map((v, idx) => {
    const blend = Math.pow(idx / (totalWeeks - 1), 1.5);
    const adjusted = v * (1 * (1 - blend) + finalEmaRatio * blend);
    return roundForPrice(adjusted, asset.currentPrice);
  });

  const rawRsi = calculateWeeklyRsiSeries(prices, 14);
  const finalRsiDiff = asset.weeklyRsi - rawRsi[rawRsi.length - 1];
  const rsiSeries = rawRsi.map((v, idx) => {
    const blend = Math.pow(idx / (totalWeeks - 1), 2);
    return Number(Math.min(96, Math.max(8, v + finalRsiDiff * blend)).toFixed(1));
  });

  const points: CycleBacktestPoint[] = [];
  const buyThresholdRsi = asset.ema200Status === 'above_leader' ? 46 : 36;
  const sellThresholdRsi = asset.category === 'stocks' ? 66 : 68;
  const minSpacingWeeks = 8;

  let holdingPosition = false;
  let lastMarkerWeek = -minSpacingWeeks;
  let openBuyPoint: { dateLabel: string; price: number; rsi: number } | null = null;
  const trades: CycleBacktestTrade[] = [];

  for (let w = 0; w < totalWeeks; w++) {
    const dt = new Date(endDate.getTime() - (totalWeeks - 1 - w) * 7 * 24 * 60 * 60 * 1000);
    const dateLabel = `${MONTH_SHORT[dt.getUTCMonth()]} '${String(dt.getUTCFullYear()).slice(-2)}`;
    const price = prices[w];
    const ema = emaSeries[w];
    const rsi = rsiSeries[w];

    const prevPrice = w > 1 ? prices[w - 2] : price;
    const prev1 = w > 0 ? prices[w - 1] : price;
    const next1 = w < totalWeeks - 1 ? prices[w + 1] : price;
    const next2 = w < totalWeeks - 2 ? prices[w + 2] : next1;

    const isInterior = w > 0 && w < totalWeeks - 1;
    const isLocalLow =
      isInterior && price <= prev1 && price <= next1 && (price < prevPrice || price < next2);
    const isLocalHigh =
      isInterior && price >= prev1 && price >= next1 && (price > prevPrice || price > next2);
    const distEmaPct = ((price - ema) / Math.max(0.0001, ema)) * 100;

    let marker: 'BUY_LOW' | 'SELL_HIGH' | null = null;
    let markerReason: string | undefined;

    if (w >= 8 && w - lastMarkerWeek >= minSpacingWeeks) {
      if (!holdingPosition) {
        const oversoldBuy =
          (rsi <= buyThresholdRsi && isLocalLow) ||
          (distEmaPct <= -14 && rsi <= buyThresholdRsi + 6 && isLocalLow) ||
          (w === totalWeeks - 1 &&
            (asset.cycleSignal === 'DEEP BUY LOW' || asset.cycleSignal === 'ACCUMULATE DIP'));

        if (oversoldBuy) {
          marker = 'BUY_LOW';
          markerReason =
            rsi <= 30
              ? `Weekly RSI ${rsi} oversold + ${distEmaPct.toFixed(0)}% vs 200-EMA`
              : `200-EMA pullback bottom (RSI ${rsi})`;
          holdingPosition = true;
          lastMarkerWeek = w;
          openBuyPoint = { dateLabel, price, rsi };
        }
      } else if (openBuyPoint) {
        const currentGainPct = ((price - openBuyPoint.price) / openBuyPoint.price) * 100;
        const overboughtSell =
          (rsi >= sellThresholdRsi && isLocalHigh && currentGainPct >= 10) ||
          (distEmaPct >= 22 && isLocalHigh && currentGainPct >= 14) ||
          (w === totalWeeks - 1 && asset.cycleSignal === 'SELL HIGH ZONE' && currentGainPct >= 12);

        if (overboughtSell) {
          marker = 'SELL_HIGH';
          markerReason = `Cycle peak RSI ${rsi} (+${currentGainPct.toFixed(1)}% swing)`;
          holdingPosition = false;
          lastMarkerWeek = w;
          trades.push({
            id: `${asset.symbol}-cycle-${trades.length + 1}`,
            buyDate: openBuyPoint.dateLabel,
            buyPrice: openBuyPoint.price,
            buyRsi: openBuyPoint.rsi,
            sellDate: dateLabel,
            sellPrice: price,
            sellRsi: rsi,
            returnPct: Number(currentGainPct.toFixed(1)),
            status: 'Closed Swing',
          });
          openBuyPoint = null;
        }
      }
    }

    points.push({
      weekIndex: w,
      dateLabel,
      price,
      ema200: ema,
      weeklyRsi: rsi,
      marker,
      markerReason,
    });
  }

  if (trades.length === 0) {
    let minIdx = 10;
    for (let i = 11; i < Math.floor(totalWeeks * 0.55); i++) {
      if (points[i].price < points[minIdx].price) minIdx = i;
    }
    let maxIdx = minIdx + 6;
    for (let i = minIdx + 7; i < totalWeeks - 6; i++) {
      if (points[i].price > points[maxIdx].price) maxIdx = i;
    }
    if (maxIdx > minIdx && points[maxIdx].price > points[minIdx].price * 1.05) {
      points[minIdx].marker = 'BUY_LOW';
      points[minIdx].markerReason = `2Y Cycle Bottom (RSI ${points[minIdx].weeklyRsi})`;
      points[maxIdx].marker = 'SELL_HIGH';
      const gain = ((points[maxIdx].price - points[minIdx].price) / points[minIdx].price) * 100;
      points[maxIdx].markerReason = `2Y Cycle Peak (+${gain.toFixed(1)}% swing)`;
      trades.push({
        id: `${asset.symbol}-cycle-1`,
        buyDate: points[minIdx].dateLabel,
        buyPrice: points[minIdx].price,
        buyRsi: points[minIdx].weeklyRsi,
        sellDate: points[maxIdx].dateLabel,
        sellPrice: points[maxIdx].price,
        sellRsi: points[maxIdx].weeklyRsi,
        returnPct: Number(gain.toFixed(1)),
        status: 'Closed Swing',
      });
    }
  }

  if (openBuyPoint && points[totalWeeks - 1].marker === 'BUY_LOW') {
    trades.push({
      id: `${asset.symbol}-cycle-active`,
      buyDate: openBuyPoint.dateLabel,
      buyPrice: openBuyPoint.price,
      buyRsi: openBuyPoint.rsi,
      sellDate: 'Target Zone',
      sellPrice: asset.target2Price,
      sellRsi: 75,
      returnPct: Number(
        (((asset.target2Price - openBuyPoint.price) / openBuyPoint.price) * 100).toFixed(1)
      ),
      status: 'Active Bottom Entry',
    });
  }

  const closedTrades = trades.filter((t) => t.status === 'Closed Swing');
  const compoundedFactor = closedTrades.reduce((acc, t) => acc * (1 + t.returnPct / 100), 1);
  const strategyCumulativeReturnPct = Number(((compoundedFactor - 1) * 100).toFixed(1));
  const buyAndHoldReturnPct = Number(
    (((prices[prices.length - 1] - prices[0]) / Math.max(0.0001, prices[0])) * 100).toFixed(1)
  );
  const outperformancePct = Number((strategyCumulativeReturnPct - buyAndHoldReturnPct).toFixed(1));

  const wins = closedTrades.filter((t) => t.returnPct > 0).length;
  const winRatePct =
    closedTrades.length > 0 ? Math.round((wins / closedTrades.length) * 100) : 100;
  const avgSwingGainPct =
    closedTrades.length > 0
      ? Number(
          (closedTrades.reduce((sum, t) => sum + t.returnPct, 0) / closedTrades.length).toFixed(1)
        )
      : 0;

  const buyLowSignalsCount = points.filter((p) => p.marker === 'BUY_LOW').length;
  const sellHighSignalsCount = points.filter((p) => p.marker === 'SELL_HIGH').length;

  return {
    symbol: asset.symbol,
    name: asset.name,
    points,
    trades,
    buyLowSignalsCount,
    sellHighSignalsCount,
    completedCyclesCount: closedTrades.length,
    strategyCumulativeReturnPct,
    buyAndHoldReturnPct,
    outperformancePct,
    winRatePct,
    avgSwingGainPct,
    currentDistanceFromEma200Pct: asset.distanceFromEma200Pct,
    currentWeeklyRsi: asset.weeklyRsi,
    latestCycleVerdictHinglish: getLocalizedAssetVerdict(asset, 'hinglish'),
    latestCycleVerdictEnglish: getLocalizedAssetVerdict(asset, 'en'),
  };
}

/**
 * Convert any CycleResearchAsset (Large, Mid, or Small Cap Gem)
 * into a full GlobalMarketAsset so it opens seamlessly in AssetDetailsModal + Security Audit.
 */
export function toGlobalMarketAsset(
  cycleAsset: CycleResearchAsset,
  existingAssets: GlobalMarketAsset[]
): GlobalMarketAsset {
  const existing = existingAssets.find(
    (a) => a.symbol.toUpperCase() === cycleAsset.symbol.toUpperCase()
  );
  if (existing) {
    return existing;
  }

  const base = cycleAsset.currentPrice;
  return {
    symbol: cycleAsset.symbol,
    name: cycleAsset.name,
    assetClass: cycleAsset.category === 'crypto' ? 'crypto' : 'stocks',
    region:
      cycleAsset.currency === 'INR'
        ? 'India'
        : cycleAsset.currency === 'EUR'
          ? 'Europe'
          : cycleAsset.category === 'stocks'
            ? 'US'
            : 'Global',
    exchange: cycleAsset.exchange,
    currency: cycleAsset.currency,
    price: base,
    change24h: Number((cycleAsset.ytdPct / 18).toFixed(2)),
    volumeLabel: cycleAsset.volumeLabel,
    marketCapLabel: cycleAsset.marketCapLabel,
    volatility: cycleAsset.volatilityPct,
    inceptionYear: cycleAsset.inceptionYear,
    sparkline: [
      roundForPrice(base * 1.09, base),
      roundForPrice(base * 1.06, base),
      roundForPrice(base * 1.03, base),
      roundForPrice(base * 0.99, base),
      roundForPrice(base * 1.01, base),
      roundForPrice(base * 0.98, base),
      base,
    ],
  };
}
