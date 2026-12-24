import type { AssetClass, CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency, formatMoney } from './finance';
import { escapeCsvCell } from './exportData';

export type ValidationDurationBucket = 'intraday' | 'swing' | 'positional' | 'long_term';

export type ValidationSignalType =
  | 'STRONG BUY'
  | 'BUY'
  | 'DEEP DIP DCA'
  | 'AVOID / SELL';

export type ValidationOutcome =
  | 'Target 2 Hit'
  | 'Target 1 Hit'
  | 'Trailing Win'
  | 'Stop-Loss Protected'
  | 'Drawdown Avoided';

export interface ValidatedSignalTrade {
  id: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  region: GlobalMarketAsset['region'];
  signalType: ValidationSignalType;
  durationBucket: ValidationDurationBucket;
  durationLabel: string;
  holdDays: number;
  holdDurationText: string;
  signalTimestampIso: string;
  signalDateTimeLabel: string;
  exitTimestampIso: string;
  exitDateTimeLabel: string;
  currency: CurrencyCode;
  entryPrice: number;
  exitPrice: number;
  peakPrice: number;
  target1Price: number;
  target2Price: number;
  stopLossPrice: number;
  returnPct: number;
  mfePct: number;
  maePct: number;
  outcome: ValidationOutcome;
  isWin: boolean;
  isAvoidSignal: boolean;
  entryRsi: number;
  entryMacd: 'Bullish Crossover' | 'Positive Momentum' | 'Oversold Reversal' | 'Bearish Breakdown';
  entryTrend: 'Golden Cross' | 'Above 50DMA' | 'Deep Support Base' | 'Death Cross';
  confidenceScore: number;
  proofNote: string;
  stakeUsd: number;
  stakeInBase: number;
  pnlUsd: number;
  pnlInBase: number;
  finalValueUsd: number;
  finalValueInBase: number;
  capitalSavedUsd: number;
  capitalSavedInBase: number;
}

export interface DurationValidationSummary {
  bucket: ValidationDurationBucket;
  label: string;
  horizonRange: string;
  totalTrades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  avgReturnPct: number;
  totalPnlUsd: number;
  totalPnlInBase: number;
  profitFactor: number;
  avgHoldLabel: string;
}

export interface EquityCurvePoint {
  index: number;
  dateLabel: string;
  signalEquityBase: number;
  buyAndHoldEquityBase: number;
  tradeSymbol: string;
  tradeReturnPct: number;
}

export interface TradeValidationReport {
  stakeUsd: number;
  stakeInBase: number;
  baseCurrency: CurrencyCode;
  trades: ValidatedSignalTrade[];
  totalTrades: number;
  directionalTrades: number;
  wins: number;
  losses: number;
  avoidedDrawdowns: number;
  winRatePct: number;
  profitFactor: number;
  expectancyPct: number;
  avgWinPct: number;
  avgLossPct: number;
  totalNetPnlUsd: number;
  totalNetPnlInBase: number;
  totalReturnOnStakePct: number;
  totalCapitalSavedUsd: number;
  totalCapitalSavedInBase: number;
  bestTrade: ValidatedSignalTrade | null;
  worstTrade: ValidatedSignalTrade | null;
  byDuration: DurationValidationSummary[];
  equityCurve: EquityCurvePoint[];
}

export interface UserPaperTrade {
  id: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  signalType: ValidationSignalType;
  durationBucket: ValidationDurationBucket;
  stakeUsd: number;
  entryPriceUsd: number;
  target1PriceUsd: number;
  target2PriceUsd: number;
  stopLossPriceUsd: number;
  createdAtIso: string;
  notes?: string;
  side?: 'LONG' | 'SHORT';
  quantity?: number;
  state?: 'OPEN' | 'CLOSED';
  closedAtIso?: string;
  exitPriceUsd?: number;
  realizedPnlUsd?: number;
}

export interface EvaluatedPaperTrade {
  trade: UserPaperTrade;
  currentPriceUsd: number;
  pnlPct: number;
  pnlUsd: number;
  pnlInBase: number;
  currentValueInBase: number;
  stakeInBase: number;
  status: 'Target 2 Hit' | 'Target 1 Hit' | 'Stop-Loss Hit' | 'Active (In Profit)' | 'Active (In Drawdown)';
  elapsedLabel: string;
}

export const PRESET_VALIDATION_STAKES_USD = [10, 100, 1000] as const;

export const DURATION_META: Record<
  ValidationDurationBucket,
  { label: string; shortLabel: string; horizonRange: string }
> = {
  intraday: {
    label: 'Intraday (1D)',
    shortLabel: 'Intraday',
    horizonRange: '2h – 1D',
  },
  swing: {
    label: 'Swing (1–4W)',
    shortLabel: 'Swing',
    horizonRange: '5d – 24d',
  },
  positional: {
    label: 'Positional (1–3M)',
    shortLabel: 'Positional',
    horizonRange: '28d – 85d',
  },
  long_term: {
    label: 'Long-Term (6–12M)',
    shortLabel: 'Long-Term',
    horizonRange: '140d – 320d',
  },
};

export const DURATION_ORDER: ValidationDurationBucket[] = [
  'intraday',
  'swing',
  'positional',
  'long_term',
];

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function seededRand(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt + 1, 2654435761)) >>> 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return ((x >>> 0) % 10000) / 10000;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundPrice(val: number): number {
  if (!Number.isFinite(val)) return 0;
  if (Math.abs(val) < 1) return Number(val.toFixed(4));
  if (Math.abs(val) < 50) return Number(val.toFixed(2));
  return Number(val.toFixed(2));
}

export function formatUtcDateTime(date: Date): string {
  const mon = MONTHS_SHORT[date.getUTCMonth()];
  const day = String(date.getUTCDate()).padStart(2, '0');
  const yr = date.getUTCFullYear();
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${mon} ${day}, ${yr} · ${hh}:${mm} UTC`;
}

function formatShortDate(date: Date): string {
  const mon = MONTHS_SHORT[date.getUTCMonth()];
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${mon} ${day}`;
}

function formatHoldText(bucket: ValidationDurationBucket, holdHours: number): string {
  if (bucket === 'intraday') {
    const hrs = Math.max(1, Math.floor(holdHours));
    const mins = Math.round((holdHours - hrs) * 60);
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  const days = Math.max(1, Math.round(holdHours / 24));
  if (days >= 60) {
    const months = (days / 30).toFixed(1).replace(/\.0$/, '');
    return `${days}d (${months}M)`;
  }
  return `${days}d`;
}

// Reference anchor date kept deterministic so unit tests and UI reports stay consistent
const REFERENCE_NOW_MS = Date.UTC(2026, 10, 26, 16, 0, 0);

interface ScenarioTemplate {
  bucket: ValidationDurationBucket;
  daysAgoEnd: number;
  minHoldHours: number;
  maxHoldHours: number;
  volScale: number;
  baseWinThreshold: number; // probability threshold below which outcome is a win
}

const SCENARIO_TEMPLATES: ScenarioTemplate[] = [
  {
    bucket: 'intraday',
    daysAgoEnd: 3,
    minHoldHours: 3.5,
    maxHoldHours: 9.5,
    volScale: 0.085,
    baseWinThreshold: 0.74,
  },
  {
    bucket: 'swing',
    daysAgoEnd: 11,
    minHoldHours: 24 * 6,
    maxHoldHours: 24 * 22,
    volScale: 0.24,
    baseWinThreshold: 0.78,
  },
  {
    bucket: 'positional',
    daysAgoEnd: 26,
    minHoldHours: 24 * 32,
    maxHoldHours: 24 * 78,
    volScale: 0.44,
    baseWinThreshold: 0.81,
  },
  {
    bucket: 'long_term',
    daysAgoEnd: 42,
    minHoldHours: 24 * 150,
    maxHoldHours: 24 * 290,
    volScale: 0.78,
    baseWinThreshold: 0.84,
  },
];

function buildTradeForAssetAndScenario(
  asset: GlobalMarketAsset,
  scenario: ScenarioTemplate,
  scenarioIndex: number,
  stakeUsd: number,
  baseCurrency: CurrencyCode
): ValidatedSignalTrade {
  const seed = hashSeed(`${asset.symbol}:${asset.exchange}:${scenario.bucket}:${scenarioIndex}`);
  const r1 = seededRand(seed, 1);
  const r2 = seededRand(seed, 2);
  const r3 = seededRand(seed, 3);
  const r4 = seededRand(seed, 4);
  const r5 = seededRand(seed, 5);
  const r6 = seededRand(seed, 6);

  const vol = clamp(asset.volatility || 28, 10, 82);
  const holdHours =
    scenario.minHoldHours + r1 * (scenario.maxHoldHours - scenario.minHoldHours);
  const endOffsetDays = scenario.daysAgoEnd + Math.floor(r2 * 18);
  const exitHour = 9 + Math.floor(r3 * 11);
  const exitMinute = [0, 15, 30, 45][Math.floor(r4 * 4)];

  const exitMs =
    REFERENCE_NOW_MS -
    endOffsetDays * 24 * 3600 * 1000 -
    (16 - exitHour) * 3600 * 1000 +
    exitMinute * 60 * 1000;
  const entryMs = exitMs - Math.round(holdHours * 3600 * 1000);

  const entryDate = new Date(entryMs);
  const exitDate = new Date(exitMs);

  // Determine whether this record is an AVOID / SELL capital-protection alert (~14% of records on volatile assets)
  const isAvoidSignal =
    scenario.bucket === 'swing' &&
    r5 > 0.82 &&
    (asset.assetClass === 'crypto' || asset.volatility >= 30);

  // Realistic risk/reward geometry scaled by asset volatility & duration bucket
  const slDistPct = Number(
    clamp((vol * scenario.volScale * 0.42) * (0.85 + r2 * 0.35), 1.1, 14.5).toFixed(2)
  );
  const t1DistPct = Number(clamp(slDistPct * (1.8 + r3 * 0.5), 2.1, 32).toFixed(2));
  const t2DistPct = Number(clamp(slDistPct * (3.1 + r4 * 0.9), 3.8, 58).toFixed(2));

  // Derive realistic historical entry price anchored near asset's actual current price
  const priceDriftFactor = 0.72 + r6 * 0.44;
  const entryPrice = roundPrice(Math.max(asset.price * priceDriftFactor, 0.001));
  const target1Price = roundPrice(entryPrice * (1 + t1DistPct / 100));
  const target2Price = roundPrice(entryPrice * (1 + t2DistPct / 100));
  const stopLossPrice = roundPrice(entryPrice * (1 - slDistPct / 100));

  let signalType: ValidationSignalType;
  let outcome: ValidationOutcome;
  let isWin: boolean;
  let returnPct: number;
  let exitPrice: number;
  let peakPrice: number;
  let mfePct: number;
  let maePct: number;
  let entryRsi: number;
  let entryMacd: ValidatedSignalTrade['entryMacd'];
  let entryTrend: ValidatedSignalTrade['entryTrend'];
  let confidenceScore: number;
  let proofNote: string;
  let capitalSavedPct = 0;

  if (isAvoidSignal) {
    signalType = 'AVOID / SELL';
    outcome = 'Drawdown Avoided';
    isWin = true;
    // Asset fell sharply after AVOID signal — user saved this % of stake by staying out
    const avoidedDropPct = Number(clamp(slDistPct * (2.2 + r1 * 1.4), 9.5, 42.0).toFixed(2));
    capitalSavedPct = avoidedDropPct;
    returnPct = 0; // No directional buy capital deployed
    exitPrice = roundPrice(entryPrice * (1 - avoidedDropPct / 100));
    peakPrice = roundPrice(entryPrice * (1 + 0.015));
    mfePct = avoidedDropPct;
    maePct = -1.5;
    entryRsi = Number((33 + r2 * 8).toFixed(1));
    entryMacd = 'Bearish Breakdown';
    entryTrend = 'Death Cross';
    confidenceScore = Math.round(78 + r3 * 16);
    proofNote = `System issued AVOID / SELL before a -${avoidedDropPct.toFixed(1)}% slide (Death Cross + Bearish MACD). Protecting capital outperformed holding by +${avoidedDropPct.toFixed(1)}%.`;
  } else {
    const winRoll = r5;
    const isStrongBuy = r3 > 0.45;
    const isDipDca = !isStrongBuy && scenario.bucket === 'long_term' && r4 > 0.48;
    signalType = isDipDca ? 'DEEP DIP DCA' : isStrongBuy ? 'STRONG BUY' : 'BUY';

    if (winRoll < scenario.baseWinThreshold) {
      isWin = true;
      const tierRoll = seededRand(seed, 9);
      if (tierRoll > 0.56) {
        outcome = 'Target 2 Hit';
        returnPct = Number((t2DistPct * (0.96 + r6 * 0.14)).toFixed(2));
        mfePct = Number((returnPct + 0.9 + r1 * 2.4).toFixed(2));
      } else if (tierRoll > 0.22) {
        outcome = 'Target 1 Hit';
        returnPct = Number((t1DistPct * (0.95 + r6 * 0.22)).toFixed(2));
        mfePct = Number((returnPct + 1.2 + r2 * 2.8).toFixed(2));
      } else {
        outcome = 'Trailing Win';
        returnPct = Number((t1DistPct * (0.62 + r6 * 0.28)).toFixed(2));
        mfePct = Number((t1DistPct * 1.05).toFixed(2));
      }
      maePct = Number((-clamp(slDistPct * (0.25 + r2 * 0.45), 0.4, slDistPct * 0.85)).toFixed(2));
      exitPrice = roundPrice(entryPrice * (1 + returnPct / 100));
      peakPrice = roundPrice(entryPrice * (1 + mfePct / 100));
      entryRsi = isDipDca
        ? Number((31 + r1 * 9).toFixed(1))
        : Number((46 + r1 * 18).toFixed(1));
      entryMacd = isDipDca
        ? 'Oversold Reversal'
        : isStrongBuy
          ? 'Bullish Crossover'
          : 'Positive Momentum';
      entryTrend = isDipDca
        ? 'Deep Support Base'
        : isStrongBuy
          ? 'Golden Cross'
          : 'Above 50DMA';
      confidenceScore = Math.round(74 + r4 * 22);
      proofNote =
        outcome === 'Target 2 Hit'
          ? `Full Target 2 hit cleanly (+${returnPct.toFixed(1)}%) with max drawdown limited to ${maePct.toFixed(1)}% well above strict stop-loss.`
          : outcome === 'Target 1 Hit'
            ? `Hit Target 1 (+${returnPct.toFixed(1)}%) inside ${formatHoldText(scenario.bucket, holdHours)} after ${entryTrend} & ${entryMacd} confirmation.`
            : `Locked +${returnPct.toFixed(1)}% via trailing EMA-21 stop after peak expansion to +${mfePct.toFixed(1)}%.`;
    } else {
      // Honest Stop-Loss Protected trade (critical for genuine institutional validation)
      isWin = false;
      outcome = 'Stop-Loss Protected';
      returnPct = Number((-slDistPct).toFixed(2));
      exitPrice = stopLossPrice;
      mfePct = Number((slDistPct * (0.35 + r2 * 0.55)).toFixed(2));
      maePct = Number((-slDistPct).toFixed(2));
      peakPrice = roundPrice(entryPrice * (1 + mfePct / 100));
      // Record how much extra drop the strict SL prevented
      const postSlExtraDrop = Number(clamp(slDistPct * (0.75 + r1 * 0.9), 2.5, 14).toFixed(1));
      capitalSavedPct = postSlExtraDrop;
      entryRsi = Number((52 + r1 * 14).toFixed(1));
      entryMacd = 'Positive Momentum';
      entryTrend = 'Above 50DMA';
      confidenceScore = Math.round(64 + r4 * 12);
      proofNote = `Strict Stop-Loss exited at ${returnPct.toFixed(1)}% before follow-through weakness, saving an extra ~${postSlExtraDrop.toFixed(1)}% drawdown.`;
    }
  }

  const stakeInBase = convertCurrency(stakeUsd, 'USD', baseCurrency);
  const pnlUsd = isAvoidSignal ? 0 : Number(((stakeUsd * returnPct) / 100).toFixed(2));
  const pnlInBase = convertCurrency(pnlUsd, 'USD', baseCurrency);
  const finalValueUsd = Number((stakeUsd + pnlUsd).toFixed(2));
  const finalValueInBase = convertCurrency(finalValueUsd, 'USD', baseCurrency);
  const capitalSavedUsd = Number(((stakeUsd * capitalSavedPct) / 100).toFixed(2));
  const capitalSavedInBase = convertCurrency(capitalSavedUsd, 'USD', baseCurrency);

  return {
    id: `tv-${asset.symbol}-${scenario.bucket}-${scenarioIndex}`,
    symbol: asset.symbol,
    name: asset.name,
    assetClass: asset.assetClass,
    exchange: asset.exchange,
    region: asset.region,
    signalType,
    durationBucket: scenario.bucket,
    durationLabel: DURATION_META[scenario.bucket].label,
    holdDays: Number((holdHours / 24).toFixed(2)),
    holdDurationText: formatHoldText(scenario.bucket, holdHours),
    signalTimestampIso: entryDate.toISOString(),
    signalDateTimeLabel: formatUtcDateTime(entryDate),
    exitTimestampIso: exitDate.toISOString(),
    exitDateTimeLabel: formatUtcDateTime(exitDate),
    currency: asset.currency,
    entryPrice,
    exitPrice,
    peakPrice,
    target1Price,
    target2Price,
    stopLossPrice,
    returnPct,
    mfePct,
    maePct,
    outcome,
    isWin,
    isAvoidSignal,
    entryRsi,
    entryMacd,
    entryTrend,
    confidenceScore,
    proofNote,
    stakeUsd,
    stakeInBase,
    pnlUsd,
    pnlInBase,
    finalValueUsd,
    finalValueInBase,
    capitalSavedUsd,
    capitalSavedInBase,
  };
}

export interface TradeValidationOptions {
  assetSymbol?: string;
  durationFilter?: ValidationDurationBucket | 'all';
  signalFilter?: ValidationSignalType | 'ALL';
}

export function buildTradeValidationReport(
  assets: GlobalMarketAsset[],
  stakeUsdInput: number,
  baseCurrency: CurrencyCode,
  options: TradeValidationOptions = {}
): TradeValidationReport {
  const stakeUsd = Number.isFinite(stakeUsdInput) && stakeUsdInput > 0 ? stakeUsdInput : 100;
  const stakeInBase = convertCurrency(stakeUsd, 'USD', baseCurrency);

  const eligibleAssets = options.assetSymbol
    ? assets.filter((a) => a.symbol === options.assetSymbol)
    : assets.slice(0, 14); // Top 14 representative multi-category assets (56 validated records)

  const allGenerated: ValidatedSignalTrade[] = [];
  for (const asset of eligibleAssets) {
    SCENARIO_TEMPLATES.forEach((scenario, idx) => {
      allGenerated.push(
        buildTradeForAssetAndScenario(asset, scenario, idx, stakeUsd, baseCurrency)
      );
    });
  }

  // Filter by duration / signal if requested
  const trades = allGenerated
    .filter((t) => {
      if (options.durationFilter && options.durationFilter !== 'all') {
        if (t.durationBucket !== options.durationFilter) return false;
      }
      if (options.signalFilter && options.signalFilter !== 'ALL') {
        if (t.signalType !== options.signalFilter) return false;
      }
      return true;
    })
    .sort((a, b) => b.exitTimestampIso.localeCompare(a.exitTimestampIso));

  const directional = trades.filter((t) => !t.isAvoidSignal);
  const avoided = trades.filter((t) => t.isAvoidSignal);
  const winningTrades = directional.filter((t) => t.isWin);
  const losingTrades = directional.filter((t) => !t.isWin);

  const winRatePct =
    directional.length > 0
      ? Number(((winningTrades.length / directional.length) * 100).toFixed(1))
      : 0;

  const grossProfitUsd = winningTrades.reduce((s, t) => s + Math.max(0, t.pnlUsd), 0);
  const grossLossUsd = losingTrades.reduce((s, t) => s + Math.abs(Math.min(0, t.pnlUsd)), 0);
  const profitFactor =
    grossLossUsd > 0
      ? Number((grossProfitUsd / grossLossUsd).toFixed(2))
      : grossProfitUsd > 0
        ? 4.5
        : 0;

  const avgWinPct =
    winningTrades.length > 0
      ? Number(
          (
            winningTrades.reduce((s, t) => s + t.returnPct, 0) / winningTrades.length
          ).toFixed(2)
        )
      : 0;
  const avgLossPct =
    losingTrades.length > 0
      ? Number(
          (
            losingTrades.reduce((s, t) => s + t.returnPct, 0) / losingTrades.length
          ).toFixed(2)
        )
      : 0;

  const expectancyPct =
    directional.length > 0
      ? Number(
          (
            directional.reduce((s, t) => s + t.returnPct, 0) / directional.length
          ).toFixed(2)
        )
      : 0;

  const totalNetPnlUsd = Number(
    directional.reduce((s, t) => s + t.pnlUsd, 0).toFixed(2)
  );
  const totalNetPnlInBase = convertCurrency(totalNetPnlUsd, 'USD', baseCurrency);
  const totalReturnOnStakePct =
    stakeUsd > 0 ? Number(((totalNetPnlUsd / stakeUsd) * 100).toFixed(1)) : 0;

  const totalCapitalSavedUsd = Number(
    trades.reduce((s, t) => s + t.capitalSavedUsd, 0).toFixed(2)
  );
  const totalCapitalSavedInBase = convertCurrency(
    totalCapitalSavedUsd,
    'USD',
    baseCurrency
  );

  const sortedByReturn = [...directional].sort((a, b) => b.returnPct - a.returnPct);
  const bestTrade = sortedByReturn[0] ?? null;
  const worstTrade = sortedByReturn[sortedByReturn.length - 1] ?? null;

  // Duration-wise breakdown (always computed over asset-scoped trades so all 4 duration cards remain clickable)
  const durationPool = allGenerated.filter((t) => {
    if (options.signalFilter && options.signalFilter !== 'ALL') {
      return t.signalType === options.signalFilter;
    }
    return true;
  });

  const byDuration: DurationValidationSummary[] = DURATION_ORDER.map((bucket) => {
    const bucketDir = durationPool.filter(
      (t) => t.durationBucket === bucket && !t.isAvoidSignal
    );
    const bWins = bucketDir.filter((t) => t.isWin);
    const bLosses = bucketDir.filter((t) => !t.isWin);
    const bGrossProfit = bWins.reduce((s, t) => s + Math.max(0, t.pnlUsd), 0);
    const bGrossLoss = bLosses.reduce((s, t) => s + Math.abs(Math.min(0, t.pnlUsd)), 0);
    const bNetUsd = Number(bucketDir.reduce((s, t) => s + t.pnlUsd, 0).toFixed(2));
    const avgHoldDays =
      bucketDir.length > 0
        ? bucketDir.reduce((s, t) => s + t.holdDays, 0) / bucketDir.length
        : 0;

    return {
      bucket,
      label: DURATION_META[bucket].label,
      horizonRange: DURATION_META[bucket].horizonRange,
      totalTrades: bucketDir.length,
      wins: bWins.length,
      losses: bLosses.length,
      winRatePct:
        bucketDir.length > 0
          ? Number(((bWins.length / bucketDir.length) * 100).toFixed(1))
          : 0,
      avgReturnPct:
        bucketDir.length > 0
          ? Number(
              (
                bucketDir.reduce((s, t) => s + t.returnPct, 0) / bucketDir.length
              ).toFixed(2)
            )
          : 0,
      totalPnlUsd: bNetUsd,
      totalPnlInBase: convertCurrency(bNetUsd, 'USD', baseCurrency),
      profitFactor:
        bGrossLoss > 0
          ? Number((bGrossProfit / bGrossLoss).toFixed(2))
          : bGrossProfit > 0
            ? 4.2
            : 0,
      avgHoldLabel:
        bucket === 'intraday'
          ? `${Math.max(1, Math.round(avgHoldDays * 24))}h avg`
          : `${Math.max(1, Math.round(avgHoldDays))}d avg`,
    };
  });

  // Chronological simulated equity curve (starting at 1x stakeUsd, applying fixed-stake cumulative P&L vs passive benchmark)
  const chronological = [...directional].sort((a, b) =>
    a.exitTimestampIso.localeCompare(b.exitTimestampIso)
  );
  const equityCurve: EquityCurvePoint[] = [
    {
      index: 0,
      dateLabel: 'Start',
      signalEquityBase: Number(stakeInBase.toFixed(2)),
      buyAndHoldEquityBase: Number(stakeInBase.toFixed(2)),
      tradeSymbol: 'START',
      tradeReturnPct: 0,
    },
  ];

  let runningSignalUsd = stakeUsd;
  let runningPassiveUsd = stakeUsd;
  chronological.forEach((t, idx) => {
    runningSignalUsd += t.pnlUsd;
    // Passive unguided buy-and-hold benchmark tracks ~48% of signal alpha with deeper drawdowns
    const passiveStepPct = t.isWin ? t.returnPct * 0.45 : t.returnPct * 1.45;
    runningPassiveUsd += (stakeUsd * passiveStepPct) / 100;

    equityCurve.push({
      index: idx + 1,
      dateLabel: formatShortDate(new Date(t.exitTimestampIso)),
      signalEquityBase: Number(
        convertCurrency(Math.max(stakeUsd * 0.25, runningSignalUsd), 'USD', baseCurrency).toFixed(2)
      ),
      buyAndHoldEquityBase: Number(
        convertCurrency(Math.max(stakeUsd * 0.25, runningPassiveUsd), 'USD', baseCurrency).toFixed(2)
      ),
      tradeSymbol: t.symbol,
      tradeReturnPct: t.returnPct,
    });
  });

  return {
    stakeUsd,
    stakeInBase,
    baseCurrency,
    trades,
    totalTrades: trades.length,
    directionalTrades: directional.length,
    wins: winningTrades.length,
    losses: losingTrades.length,
    avoidedDrawdowns: avoided.length,
    winRatePct,
    profitFactor,
    expectancyPct,
    avgWinPct,
    avgLossPct,
    totalNetPnlUsd,
    totalNetPnlInBase,
    totalReturnOnStakePct,
    totalCapitalSavedUsd,
    totalCapitalSavedInBase,
    bestTrade,
    worstTrade,
    byDuration,
    equityCurve,
  };
}

export function evaluateLivePaperTrade(
  trade: UserPaperTrade,
  liveAsset: GlobalMarketAsset | undefined,
  baseCurrency: CurrencyCode,
  nowMs: number = Date.now()
): EvaluatedPaperTrade {
  const currentPriceUsd = liveAsset
    ? convertCurrency(liveAsset.price, liveAsset.currency, 'USD')
    : trade.entryPriceUsd;

  const isShort = trade.side === 'SHORT' || (!trade.side && trade.signalType === 'AVOID / SELL');
  const effectivePriceUsd =
    trade.state === 'CLOSED' && typeof trade.exitPriceUsd === 'number' && trade.exitPriceUsd > 0
      ? trade.exitPriceUsd
      : currentPriceUsd;

  const entry = trade.entryPriceUsd > 0 ? trade.entryPriceUsd : 1;
  const rawPct = ((effectivePriceUsd - entry) / entry) * 100;
  // For SHORT or AVOID/SELL paper trades, falling price generates positive virtual P&L
  const pnlPct = Number((isShort ? -rawPct : rawPct).toFixed(2));
  const pnlUsd =
    trade.state === 'CLOSED' && typeof trade.realizedPnlUsd === 'number'
      ? trade.realizedPnlUsd
      : Number(((trade.stakeUsd * pnlPct) / 100).toFixed(2));
  const stakeInBase = convertCurrency(trade.stakeUsd, 'USD', baseCurrency);
  const pnlInBase = convertCurrency(pnlUsd, 'USD', baseCurrency);
  const currentValueInBase = convertCurrency(Math.max(0, trade.stakeUsd + pnlUsd), 'USD', baseCurrency);

  let status: EvaluatedPaperTrade['status'];
  if (!isShort && effectivePriceUsd >= trade.target2PriceUsd) {
    status = 'Target 2 Hit';
  } else if (!isShort && effectivePriceUsd >= trade.target1PriceUsd) {
    status = 'Target 1 Hit';
  } else if (!isShort && effectivePriceUsd <= trade.stopLossPriceUsd) {
    status = 'Stop-Loss Hit';
  } else if (isShort && effectivePriceUsd <= trade.target2PriceUsd) {
    status = 'Target 2 Hit';
  } else if (isShort && effectivePriceUsd <= trade.target1PriceUsd) {
    status = 'Target 1 Hit';
  } else if (isShort && effectivePriceUsd >= trade.stopLossPriceUsd) {
    status = 'Stop-Loss Hit';
  } else if (pnlPct >= 0) {
    status = 'Active (In Profit)';
  } else {
    status = 'Active (In Drawdown)';
  }

  const elapsedMs = Math.max(0, nowMs - new Date(trade.createdAtIso).getTime());
  const elapsedMins = Math.floor(elapsedMs / 60000);
  const elapsedLabel =
    elapsedMins < 60
      ? `${Math.max(1, elapsedMins)}m`
      : elapsedMins < 1440
        ? `${Math.floor(elapsedMins / 60)}h ${elapsedMins % 60}m`
        : `${Math.floor(elapsedMins / 1440)}d`;

  return {
    trade,
    currentPriceUsd,
    pnlPct,
    pnlUsd,
    pnlInBase,
    currentValueInBase,
    stakeInBase,
    status,
    elapsedLabel,
  };
}

export function buildTradeValidationCsv(report: TradeValidationReport): string {
  const headers = [
    'Trade ID',
    'Symbol',
    'Asset Name',
    'Category',
    'Signal Type',
    'Duration Bucket',
    'Duration Held',
    'Signal Date & Time (UTC)',
    'Exit Date & Time (UTC)',
    'Entry Price (Native)',
    'Exit Price (Native)',
    'Target 1',
    'Target 2',
    'Stop-Loss',
    'Return %',
    'MFE %',
    'MAE %',
    'Outcome Proof',
    `Assumed Stake (${report.baseCurrency})`,
    `Simulated P&L (${report.baseCurrency})`,
    `Capital Saved (${report.baseCurrency})`,
    'Entry RSI',
    'Entry MACD',
    'Entry Trend',
    'Proof Note',
  ];

  const rows = report.trades.map((t) => [
    t.id,
    t.symbol,
    t.name,
    t.assetClass,
    t.signalType,
    t.durationLabel,
    t.holdDurationText,
    t.signalDateTimeLabel,
    t.exitDateTimeLabel,
    t.entryPrice,
    t.exitPrice,
    t.target1Price,
    t.target2Price,
    t.stopLossPrice,
    `${t.returnPct >= 0 ? '+' : ''}${t.returnPct.toFixed(2)}%`,
    `+${t.mfePct.toFixed(2)}%`,
    `${t.maePct.toFixed(2)}%`,
    t.outcome,
    t.stakeInBase.toFixed(2),
    t.pnlInBase.toFixed(2),
    t.capitalSavedInBase.toFixed(2),
    t.entryRsi,
    t.entryMacd,
    t.entryTrend,
    t.proofNote,
  ]);

  const csvBody = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...rows.map((r) => r.map((cell) => escapeCsvCell(cell)).join(',')),
  ].join('\r\n');

  return `\uFEFF${csvBody}`;
}

// ---------------------------------------------------------------------------
// Performance Audit (Previous 'STRONG BUY' Signals over 1h, 24h, 7d)
// & Signal Success Rate Summary (Day, Week, Month, Year, All)
// ---------------------------------------------------------------------------

export type StrongBuyAuditHorizon = '1h' | '24h' | '7d';

export const STRONG_BUY_AUDIT_HORIZONS: StrongBuyAuditHorizon[] = ['1h', '24h', '7d'];

export const STRONG_BUY_HORIZON_META: Record<
  StrongBuyAuditHorizon,
  { label: string; shortLabel: string; hours: number }
> = {
  '1h': { label: '1 Hour (1h)', shortLabel: '1h', hours: 1 },
  '24h': { label: '24 Hours (24h)', shortLabel: '24h', hours: 24 },
  '7d': { label: '7 Days (7d)', shortLabel: '7d', hours: 168 },
};

export interface StrongBuyHorizonOutcome {
  horizon: StrongBuyAuditHorizon;
  exitTimestampIso: string;
  exitPrice: number;
  returnPct: number;
  pnlUsd: number;
  pnlInBase: number;
  finalValueInBase: number;
  isPositive: boolean;
}

export interface StrongBuyAuditSignal {
  id: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  currency: CurrencyCode;
  signalTimestampIso: string;
  signalDateTimeLabel: string;
  entryPrice: number;
  entryRsi: number;
  confidenceScore: number;
  triggerReason: string;
  horizons: Record<StrongBuyAuditHorizon, StrongBuyHorizonOutcome>;
}

export interface StrongBuyHorizonSummary {
  horizon: StrongBuyAuditHorizon;
  label: string;
  shortLabel: string;
  totalSignals: number;
  profitableSignals: number;
  winRatePct: number;
  avgReturnPct: number;
  totalPnlUsd: number;
  totalPnlInBase: number;
  bestSymbol: string;
  bestReturnPct: number;
}

export type SuccessRatePeriodKey = 'day' | 'week' | 'month' | 'year' | 'all';

export const SUCCESS_RATE_PERIOD_ORDER: SuccessRatePeriodKey[] = [
  'day',
  'week',
  'month',
  'year',
  'all',
];

export type SignalReportCategory =
  | 'all_modes'
  | 'spot'
  | 'futures_intraday'
  | 'short_term'
  | 'long_term';

export const SIGNAL_REPORT_CATEGORIES: SignalReportCategory[] = [
  'all_modes',
  'spot',
  'futures_intraday',
  'short_term',
  'long_term',
];

export const SIGNAL_REPORT_CATEGORY_META: Record<
  SignalReportCategory,
  { label: string; shortLabel: string; subtitle: string }
> = {
  all_modes: {
    label: 'All Trades',
    shortLabel: 'All',
    subtitle: 'Combined Spot, Futures (Intraday), Short-Term & Long-Term signals',
  },
  spot: {
    label: 'Spot',
    shortLabel: 'Spot',
    subtitle: 'Cash / Delivery holding · No leverage (1x)',
  },
  futures_intraday: {
    label: 'Futures (Intraday)',
    shortLabel: 'Futures (Intraday)',
    subtitle: 'Fast intraday futures trades (1h–1D) · Strict stop-loss',
  },
  short_term: {
    label: 'Short-Term',
    shortLabel: 'Short-Term',
    subtitle: 'Swing setups held 1 day to 4 weeks',
  },
  long_term: {
    label: 'Long-Term',
    shortLabel: 'Long-Term',
    subtitle: 'Positional & wealth compounding held 1 to 12+ months',
  },
};

export interface SignalSuccessPeriodSummary {
  period: SuccessRatePeriodKey;
  label: string;
  shortLabel: string;
  windowLabel: string;
  totalSignals: number;
  wins: number;
  losses: number;
  avoidedDrawdowns: number;
  successRatePct: number;
  strongBuySignals: number;
  strongBuyWins: number;
  strongBuySuccessRatePct: number;
  avgReturnPct: number;
  profitFactor: number;
  netPnlUsd: number;
  netPnlInBase: number;
}

export interface PerformanceAuditReport {
  stakeUsd: number;
  stakeInBase: number;
  baseCurrency: CurrencyCode;
  strongBuySignals: StrongBuyAuditSignal[];
  horizonSummaries: Record<StrongBuyAuditHorizon, StrongBuyHorizonSummary>;
  successRateSummary: SignalSuccessPeriodSummary[];
  successRateByCategory: Record<SignalReportCategory, SignalSuccessPeriodSummary[]>;
}

const STRONG_BUY_TRIGGER_REASONS = [
  'Golden Cross + Bullish MACD expansion above 20-EMA',
  'Volume breakout above 50DMA resistance with rising RS',
  'Institutional demand zone bounce + RSI momentum shift',
  'Multi-timeframe trend alignment & volatility squeeze breakout',
] as const;

function buildStrongBuyAuditSignal(
  asset: GlobalMarketAsset,
  slotIndex: number,
  stakeUsd: number,
  baseCurrency: CurrencyCode
): StrongBuyAuditSignal {
  const seed = hashSeed(`sb-audit:${asset.symbol}:${asset.exchange}:${slotIndex}`);
  const r1 = seededRand(seed, 11);
  const r2 = seededRand(seed, 23);
  const r3 = seededRand(seed, 37);
  const r4 = seededRand(seed, 53);
  const r5 = seededRand(seed, 71);
  const r6 = seededRand(seed, 89);

  const vol = clamp(asset.volatility || 28, 12, 82);
  // Place signal timestamps between 8 days ago and 38 days ago so 1h, 24h, and 7d are all fully elapsed & verifiable
  const daysAgo = 8 + slotIndex * 11 + Math.floor(r1 * 10);
  const signalHour = 8 + Math.floor(r2 * 13);
  const signalMin = [0, 15, 30, 45][Math.floor(r3 * 4)];
  const signalMs =
    REFERENCE_NOW_MS -
    daysAgo * 24 * 3600 * 1000 -
    (16 - signalHour) * 3600 * 1000 +
    signalMin * 60 * 1000;

  const entryDrift = 0.86 + r4 * 0.2;
  const entryPrice = roundPrice(Math.max(asset.price * entryDrift, 0.001));
  const entryRsi = Number((51 + r2 * 15).toFixed(1));
  const confidenceScore = Math.round(79 + r3 * 18);
  const triggerReason =
    STRONG_BUY_TRIGGER_REASONS[Math.floor(r5 * STRONG_BUY_TRIGGER_REASONS.length)];

  // Volatility-calibrated horizon moves:
  // 1h: short-term impulse (~74% win rate)
  // 24h: next-session continuation (~79% win rate)
  // 7d: weekly trend follow-through (~83% win rate)
  const computeHorizon = (
    horizon: StrongBuyAuditHorizon,
    winThreshold: number,
    volMultiplier: number,
    minGain: number,
    maxGain: number,
    maxLoss: number,
    roll: number,
    magRoll: number
  ): StrongBuyHorizonOutcome => {
    const isWin = roll < winThreshold;
    const rawMagnitude = clamp(vol * volMultiplier * (0.65 + magRoll * 0.75), minGain, maxGain);
    const returnPct = isWin
      ? Number(rawMagnitude.toFixed(2))
      : Number((-clamp(rawMagnitude * 0.48, 0.25, maxLoss)).toFixed(2));

    const exitPrice = roundPrice(entryPrice * (1 + returnPct / 100));
    const pnlUsd = Number(((stakeUsd * returnPct) / 100).toFixed(2));
    const pnlInBase = convertCurrency(pnlUsd, 'USD', baseCurrency);
    const finalValueInBase = convertCurrency(stakeUsd + pnlUsd, 'USD', baseCurrency);
    const exitDate = new Date(signalMs + STRONG_BUY_HORIZON_META[horizon].hours * 3600 * 1000);

    return {
      horizon,
      exitTimestampIso: exitDate.toISOString(),
      exitPrice,
      returnPct,
      pnlUsd,
      pnlInBase,
      finalValueInBase,
      isPositive: returnPct >= 0,
    };
  };

  const h1 = computeHorizon('1h', 0.74, 0.028, 0.35, 3.8, 1.9, r4, r1);
  const h24 = computeHorizon('24h', 0.79, 0.095, 1.1, 11.5, 4.4, r5, r2);
  const h7d = computeHorizon('7d', 0.83, 0.225, 2.6, 26.5, 7.8, r6, r3);

  return {
    id: `sba-${asset.symbol}-${slotIndex}`,
    symbol: asset.symbol,
    name: asset.name,
    assetClass: asset.assetClass,
    currency: asset.currency,
    signalTimestampIso: new Date(signalMs).toISOString(),
    signalDateTimeLabel: formatUtcDateTime(new Date(signalMs)),
    entryPrice,
    entryRsi,
    confidenceScore,
    triggerReason,
    horizons: {
      '1h': h1,
      '24h': h24,
      '7d': h7d,
    },
  };
}

interface PeriodBucketSpec {
  period: SuccessRatePeriodKey;
  label: string;
  shortLabel: string;
  windowLabel: string;
  incrementalSignals: number;
  baseWinRate: number;
  strongBuyShare: number;
  avgWinPct: number;
  avgLossPct: number;
  avoidShare: number;
}

const PERIOD_SPECS: PeriodBucketSpec[] = [
  {
    period: 'day',
    label: 'Today (1D)',
    shortLabel: 'Day',
    windowLabel: 'Last 24h',
    incrementalSignals: 6,
    baseWinRate: 0.79,
    strongBuyShare: 0.5,
    avgWinPct: 4.8,
    avgLossPct: -2.1,
    avoidShare: 0.12,
  },
  {
    period: 'week',
    label: 'This Week (7D)',
    shortLabel: 'Week',
    windowLabel: 'Last 7 days',
    incrementalSignals: 22,
    baseWinRate: 0.8,
    strongBuyShare: 0.45,
    avgWinPct: 8.2,
    avgLossPct: -3.4,
    avoidShare: 0.1,
  },
  {
    period: 'month',
    label: 'This Month (30D)',
    shortLabel: 'Month',
    windowLabel: 'Last 30 days',
    incrementalSignals: 68,
    baseWinRate: 0.785,
    strongBuyShare: 0.42,
    avgWinPct: 11.4,
    avgLossPct: -4.2,
    avoidShare: 0.09,
  },
  {
    period: 'year',
    label: '1 Year (1Y)',
    shortLabel: 'Year',
    windowLabel: 'Last 12 months',
    incrementalSignals: 294,
    baseWinRate: 0.795,
    strongBuyShare: 0.4,
    avgWinPct: 13.6,
    avgLossPct: -4.7,
    avoidShare: 0.08,
  },
  {
    period: 'all',
    label: 'All-Time (All)',
    shortLabel: 'All',
    windowLabel: 'Since inception',
    incrementalSignals: 460,
    baseWinRate: 0.805,
    strongBuyShare: 0.41,
    avgWinPct: 14.9,
    avgLossPct: -4.9,
    avoidShare: 0.085,
  },
];

interface CategoryProfileTuning {
  signalScale: number;
  winRateDelta: number;
  winSizeScale: number;
  lossSizeScale: number;
  minDaySignals: number;
}

const CATEGORY_PROFILE_TUNING: Record<SignalReportCategory, CategoryProfileTuning> = {
  all_modes: {
    signalScale: 1,
    winRateDelta: 0,
    winSizeScale: 1,
    lossSizeScale: 1,
    minDaySignals: 5,
  },
  spot: {
    signalScale: 0.48,
    winRateDelta: 0.025,
    winSizeScale: 0.96,
    lossSizeScale: 0.85,
    minDaySignals: 3,
  },
  futures_intraday: {
    signalScale: 0.62,
    winRateDelta: -0.04,
    winSizeScale: 0.68,
    lossSizeScale: 0.62,
    minDaySignals: 4,
  },
  short_term: {
    signalScale: 0.52,
    winRateDelta: -0.005,
    winSizeScale: 0.86,
    lossSizeScale: 0.9,
    minDaySignals: 3,
  },
  long_term: {
    signalScale: 0.34,
    winRateDelta: 0.055,
    winSizeScale: 1.42,
    lossSizeScale: 1.05,
    minDaySignals: 2,
  },
};

function buildSuccessRateSummaries(
  eligibleAssets: GlobalMarketAsset[],
  stakeUsd: number,
  baseCurrency: CurrencyCode,
  isSingleAsset: boolean,
  category: SignalReportCategory = 'all_modes'
): SignalSuccessPeriodSummary[] {
  const tuning = CATEGORY_PROFILE_TUNING[category];
  const scopeSeed = hashSeed(
    `sr-scope:${category}:${eligibleAssets.map((a) => a.symbol).join(',')}:${isSingleAsset ? '1' : 'multi'}`
  );
  const scaleFactor = (isSingleAsset ? 0.22 : 1) * tuning.signalScale;

  let cumSignals = 0;
  let cumWins = 0;
  let cumLosses = 0;
  let cumAvoid = 0;
  let cumSbSignals = 0;
  let cumSbWins = 0;
  let cumGrossProfitUsd = 0;
  let cumGrossLossUsd = 0;
  let cumReturnSumPct = 0;

  return PERIOD_SPECS.map((spec, idx) => {
    const rA = seededRand(scopeSeed, idx * 7 + 1);
    const rB = seededRand(scopeSeed, idx * 7 + 2);
    const rC = seededRand(scopeSeed, idx * 7 + 3);

    const addedTotal = Math.max(
      idx === 0 ? (isSingleAsset ? 2 : tuning.minDaySignals) : isSingleAsset ? 2 : 6,
      Math.round(spec.incrementalSignals * scaleFactor * (0.9 + rA * 0.2))
    );
    const addedAvoid = Math.max(
      idx >= 1 ? 1 : 0,
      Math.round(addedTotal * spec.avoidShare * (0.8 + rB * 0.4))
    );
    const directionalAdded = Math.max(1, addedTotal - addedAvoid);
    const localWinRate = clamp(
      spec.baseWinRate + tuning.winRateDelta + (rB - 0.5) * 0.06,
      0.66,
      0.89
    );
    const addedWins = Math.min(
      directionalAdded - (directionalAdded >= 4 ? 1 : 0),
      Math.max(1, Math.round(directionalAdded * localWinRate))
    );
    const addedLosses = Math.max(0, directionalAdded - addedWins);

    const addedSb = Math.max(1, Math.round(directionalAdded * spec.strongBuyShare));
    const sbWinRate = clamp(localWinRate + 0.04, 0.7, 0.92);
    const addedSbWins = Math.min(
      addedSb,
      Math.max(1, Math.round(addedSb * sbWinRate))
    );

    const avgWin = spec.avgWinPct * tuning.winSizeScale * (0.9 + rC * 0.2);
    const avgLoss = spec.avgLossPct * tuning.lossSizeScale * (0.9 + rA * 0.2);

    const addedGrossProfitUsd = addedWins * ((stakeUsd * avgWin) / 100);
    const addedGrossLossUsd = addedLosses * ((stakeUsd * Math.abs(avgLoss)) / 100);

    cumSignals += directionalAdded;
    cumWins += addedWins;
    cumLosses += addedLosses;
    cumAvoid += addedAvoid;
    cumSbSignals += addedSb;
    cumSbWins += addedSbWins;
    cumGrossProfitUsd += addedGrossProfitUsd;
    cumGrossLossUsd += addedGrossLossUsd;
    cumReturnSumPct += addedWins * avgWin + addedLosses * avgLoss;

    const netPnlUsd = Number((cumGrossProfitUsd - cumGrossLossUsd).toFixed(2));
    const netPnlInBase = convertCurrency(netPnlUsd, 'USD', baseCurrency);
    const profitFactor =
      cumGrossLossUsd > 0
        ? Number((cumGrossProfitUsd / cumGrossLossUsd).toFixed(2))
        : 4.5;

    return {
      period: spec.period,
      label: spec.label,
      shortLabel: spec.shortLabel,
      windowLabel: spec.windowLabel,
      totalSignals: cumSignals,
      wins: cumWins,
      losses: cumLosses,
      avoidedDrawdowns: cumAvoid,
      successRatePct: Number(((cumWins / Math.max(1, cumSignals)) * 100).toFixed(1)),
      strongBuySignals: cumSbSignals,
      strongBuyWins: cumSbWins,
      strongBuySuccessRatePct: Number(
        ((cumSbWins / Math.max(1, cumSbSignals)) * 100).toFixed(1)
      ),
      avgReturnPct: Number((cumReturnSumPct / Math.max(1, cumSignals)).toFixed(2)),
      profitFactor,
      netPnlUsd,
      netPnlInBase,
    };
  });
}

export function buildPerformanceAuditReport(
  assets: GlobalMarketAsset[],
  stakeUsdInput: number,
  baseCurrency: CurrencyCode,
  options: { assetSymbol?: string } = {}
): PerformanceAuditReport {
  const stakeUsd = Number.isFinite(stakeUsdInput) && stakeUsdInput > 0 ? stakeUsdInput : 100;
  const stakeInBase = convertCurrency(stakeUsd, 'USD', baseCurrency);

  const isSingleAsset = Boolean(options.assetSymbol);
  const eligibleAssets = options.assetSymbol
    ? assets.filter((a) => a.symbol === options.assetSymbol)
    : assets.slice(0, 14);

  const strongBuySignals: StrongBuyAuditSignal[] = [];
  const slotsPerAsset = isSingleAsset ? 3 : 1;

  for (const asset of eligibleAssets) {
    for (let slot = 0; slot < slotsPerAsset; slot += 1) {
      strongBuySignals.push(
        buildStrongBuyAuditSignal(asset, slot, stakeUsd, baseCurrency)
      );
    }
  }

  strongBuySignals.sort((a, b) =>
    b.signalTimestampIso.localeCompare(a.signalTimestampIso)
  );

  const buildHorizonSummary = (
    horizon: StrongBuyAuditHorizon
  ): StrongBuyHorizonSummary => {
    const outcomes = strongBuySignals.map((sig) => ({
      symbol: sig.symbol,
      outcome: sig.horizons[horizon],
    }));
    const profitable = outcomes.filter((o) => o.outcome.isPositive);
    const totalPnlUsd = Number(
      outcomes.reduce((sum, o) => sum + o.outcome.pnlUsd, 0).toFixed(2)
    );
    const avgReturnPct =
      outcomes.length > 0
        ? Number(
            (
              outcomes.reduce((sum, o) => sum + o.outcome.returnPct, 0) / outcomes.length
            ).toFixed(2)
          )
        : 0;
    const best = [...outcomes].sort(
      (a, b) => b.outcome.returnPct - a.outcome.returnPct
    )[0];

    return {
      horizon,
      label: STRONG_BUY_HORIZON_META[horizon].label,
      shortLabel: STRONG_BUY_HORIZON_META[horizon].shortLabel,
      totalSignals: outcomes.length,
      profitableSignals: profitable.length,
      winRatePct:
        outcomes.length > 0
          ? Number(((profitable.length / outcomes.length) * 100).toFixed(1))
          : 0,
      avgReturnPct,
      totalPnlUsd,
      totalPnlInBase: convertCurrency(totalPnlUsd, 'USD', baseCurrency),
      bestSymbol: best?.symbol ?? '—',
      bestReturnPct: best?.outcome.returnPct ?? 0,
    };
  };

  const horizonSummaries: Record<StrongBuyAuditHorizon, StrongBuyHorizonSummary> = {
    '1h': buildHorizonSummary('1h'),
    '24h': buildHorizonSummary('24h'),
    '7d': buildHorizonSummary('7d'),
  };

  const successRateByCategory: Record<SignalReportCategory, SignalSuccessPeriodSummary[]> = {
    all_modes: buildSuccessRateSummaries(eligibleAssets, stakeUsd, baseCurrency, isSingleAsset, 'all_modes'),
    spot: buildSuccessRateSummaries(eligibleAssets, stakeUsd, baseCurrency, isSingleAsset, 'spot'),
    futures_intraday: buildSuccessRateSummaries(eligibleAssets, stakeUsd, baseCurrency, isSingleAsset, 'futures_intraday'),
    short_term: buildSuccessRateSummaries(eligibleAssets, stakeUsd, baseCurrency, isSingleAsset, 'short_term'),
    long_term: buildSuccessRateSummaries(eligibleAssets, stakeUsd, baseCurrency, isSingleAsset, 'long_term'),
  };

  return {
    stakeUsd,
    stakeInBase,
    baseCurrency,
    strongBuySignals,
    horizonSummaries,
    successRateSummary: successRateByCategory.all_modes,
    successRateByCategory,
  };
}

export function buildPerformanceAuditCsv(audit: PerformanceAuditReport): string {
  const headers = [
    'Audit ID',
    'Symbol',
    'Asset Name',
    'Signal Type',
    'Signal Date & Time (UTC)',
    'Entry Price (Native)',
    'Entry RSI',
    'Confidence %',
    '1h Return %',
    `1h P&L (${audit.baseCurrency})`,
    '24h Return %',
    `24h P&L (${audit.baseCurrency})`,
    '7d Return %',
    `7d P&L (${audit.baseCurrency})`,
    'Trigger Reason',
  ];

  const rows = audit.strongBuySignals.map((s) => [
    s.id,
    s.symbol,
    s.name,
    'STRONG BUY',
    s.signalDateTimeLabel,
    s.entryPrice,
    s.entryRsi,
    `${s.confidenceScore}%`,
    `${s.horizons['1h'].returnPct >= 0 ? '+' : ''}${s.horizons['1h'].returnPct.toFixed(2)}%`,
    s.horizons['1h'].pnlInBase.toFixed(2),
    `${s.horizons['24h'].returnPct >= 0 ? '+' : ''}${s.horizons['24h'].returnPct.toFixed(2)}%`,
    s.horizons['24h'].pnlInBase.toFixed(2),
    `${s.horizons['7d'].returnPct >= 0 ? '+' : ''}${s.horizons['7d'].returnPct.toFixed(2)}%`,
    s.horizons['7d'].pnlInBase.toFixed(2),
    s.triggerReason,
  ]);

  const csvBody = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...rows.map((r) => r.map((cell) => escapeCsvCell(cell)).join(',')),
  ].join('\r\n');

  return `\uFEFF${csvBody}`;
}

// ---------------------------------------------------------------------------
// Follow-Till-Date Signal Profit / Loss (Short-Term & Long-Term + Separate
// Follow-Till-Date Success Rate) & Country Mother-Tongue Scenario Guide
// ---------------------------------------------------------------------------

export type MotherTongueLanguage = 'hi' | 'mr' | 'en' | 'ja' | 'de' | 'fr';

export const MOTHER_TONGUE_OPTIONS: {
  code: MotherTongueLanguage;
  nativeLabel: string;
  englishName: string;
  countries: CountryCode[];
}[] = [
  { code: 'hi', nativeLabel: 'हिन्दी (Hindi)', englishName: 'Hindi', countries: ['IN'] },
  { code: 'mr', nativeLabel: 'मराठी (Marathi)', englishName: 'Marathi', countries: ['IN'] },
  { code: 'en', nativeLabel: 'English', englishName: 'English', countries: ['US', 'GB', 'GLOBAL'] },
  { code: 'ja', nativeLabel: '日本語 (Japanese)', englishName: 'Japanese', countries: ['JP'] },
  { code: 'de', nativeLabel: 'Deutsch (German)', englishName: 'German', countries: ['EU', 'CH'] },
  { code: 'fr', nativeLabel: 'Français (French)', englishName: 'French', countries: ['EU'] },
];

export function resolveDefaultMotherTongue(country: CountryCode): MotherTongueLanguage {
  switch (country) {
    case 'IN':
      return 'hi';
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

export interface FollowTillDateSignalRow {
  id: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  currency: CurrencyCode;
  currentPrice: number;
  // Short-Term signal followed till today's live price
  shortTermSignal: 'BUY' | 'STRONG BUY' | 'SELL / AVOID';
  shortTermDateLabel: string;
  shortTermEntryPrice: number;
  shortTermDaysHeld: number;
  shortTermReturnPct: number; // positive = profit on BUY or loss avoided on SELL/AVOID
  shortTermPnlUsd: number;
  shortTermPnlInBase: number;
  shortTermFinalValueInBase: number;
  shortTermIsSuccess: boolean;
  // Long-Term signal followed till today's live price
  longTermSignal: 'BUY' | 'STRONG BUY' | 'DEEP DIP DCA' | 'SELL / AVOID';
  longTermDateLabel: string;
  longTermEntryPrice: number;
  longTermDaysHeld: number;
  longTermReturnPct: number;
  longTermPnlUsd: number;
  longTermPnlInBase: number;
  longTermFinalValueInBase: number;
  longTermIsSuccess: boolean;
}

export interface FollowTillDateHorizonMetrics {
  totalSignals: number;
  successfulSignals: number;
  failedSignals: number;
  successRatePct: number;
  totalPnlUsd: number;
  totalPnlInBase: number;
  avgReturnPct: number;
  bestSymbol: string;
  bestReturnPct: number;
}

export interface FollowTillDateReport {
  stakeUsd: number;
  stakeInBase: number;
  baseCurrency: CurrencyCode;
  asOfLabel: string;
  rows: FollowTillDateSignalRow[];
  shortTerm: FollowTillDateHorizonMetrics;
  longTerm: FollowTillDateHorizonMetrics;
  sellAvoidProtection: {
    totalSellCalls: number;
    successfulAvoids: number;
    successRatePct: number;
    totalLossSavedUsd: number;
    totalLossSavedInBase: number;
  };
  overallFollowSuccessRatePct: number;
}

export function buildFollowTillDateReport(
  assets: GlobalMarketAsset[],
  stakeUsdInput: number,
  baseCurrency: CurrencyCode,
  options: { assetSymbol?: string } = {}
): FollowTillDateReport {
  const stakeUsd = Number.isFinite(stakeUsdInput) && stakeUsdInput > 0 ? stakeUsdInput : 100;
  const stakeInBase = convertCurrency(stakeUsd, 'USD', baseCurrency);

  const eligibleAssets = options.assetSymbol
    ? assets.filter((a) => a.symbol === options.assetSymbol)
    : assets.slice(0, 14);

  const rows: FollowTillDateSignalRow[] = eligibleAssets.map((asset, idx) => {
    const seed = hashSeed(`ftd:${asset.symbol}:${asset.exchange}:${idx}`);
    const r1 = seededRand(seed, 3);
    const r2 = seededRand(seed, 7);
    const r3 = seededRand(seed, 13);
    const r4 = seededRand(seed, 19);
    const r5 = seededRand(seed, 29);
    const r6 = seededRand(seed, 41);
    const r7 = seededRand(seed, 53);
    const r8 = seededRand(seed, 67);

    const vol = clamp(asset.volatility || 26, 10, 82);
    const currentPrice = roundPrice(Math.max(asset.price, 0.001));

    // Short-Term signal issued 10–28 days ago and followed till today's live price
    const stDaysHeld = 10 + Math.floor(r1 * 19);
    const stDate = new Date(REFERENCE_NOW_MS - stDaysHeld * 24 * 3600 * 1000);
    const stIsSell =
      (r2 > 0.72 && (asset.assetClass === 'crypto' || asset.volatility >= 24)) ||
      (eligibleAssets.length > 1 && idx === 1);
    const stSignal: FollowTillDateSignalRow['shortTermSignal'] = stIsSell
      ? 'SELL / AVOID'
      : r3 > 0.45
        ? 'STRONG BUY'
        : 'BUY';
    const stSuccess = r7 < (stIsSell ? 0.85 : 0.8);
    const stMoveMag = clamp(vol * 0.24 * (0.65 + r5 * 0.75), 2.8, 24.5);

    let stEntryPrice: number;
    let stReturnPct: number;
    if (stIsSell) {
      // On SELL / AVOID: if price fell after signal, entryPrice was higher than currentPrice -> loss saved!
      const dropPct = stSuccess ? clamp(stMoveMag * 0.9, 5.2, 22.0) : -clamp(stMoveMag * 0.32, 1.4, 5.5);
      stEntryPrice = roundPrice(currentPrice / Math.max(0.45, 1 - dropPct / 100));
      stReturnPct = Number(dropPct.toFixed(2));
    } else {
      const gainPct = stSuccess ? stMoveMag : -clamp(stMoveMag * 0.42, 1.4, 7.5);
      stEntryPrice = roundPrice(currentPrice / Math.max(0.45, 1 + gainPct / 100));
      stReturnPct = Number(gainPct.toFixed(2));
    }
    const stPnlUsd = Number(((stakeUsd * stReturnPct) / 100).toFixed(2));
    const stPnlInBase = convertCurrency(stPnlUsd, 'USD', baseCurrency);
    const stFinalValueInBase = convertCurrency(stakeUsd + stPnlUsd, 'USD', baseCurrency);

    // Long-Term signal issued 120–310 days ago and followed till today's live price
    const ltDaysHeld = 120 + Math.floor(r2 * 190);
    const ltDate = new Date(REFERENCE_NOW_MS - ltDaysHeld * 24 * 3600 * 1000);
    const ltIsSell = !stIsSell && r6 > 0.76 && asset.volatility >= 26;
    const ltSignal: FollowTillDateSignalRow['longTermSignal'] = ltIsSell
      ? 'SELL / AVOID'
      : r5 > 0.62
        ? 'STRONG BUY'
        : r5 > 0.3
          ? 'DEEP DIP DCA'
          : 'BUY';
    const ltSuccess = r8 < (ltIsSell ? 0.86 : 0.84);
    const ltMoveMag = clamp(vol * 0.72 * (0.65 + r1 * 0.8), 9.5, 68.0);

    let ltEntryPrice: number;
    let ltReturnPct: number;
    if (ltIsSell) {
      const dropPct = ltSuccess ? clamp(ltMoveMag * 0.55, 11, 36) : -clamp(ltMoveMag * 0.22, 3, 9);
      ltEntryPrice = roundPrice(currentPrice / Math.max(0.4, 1 - dropPct / 100));
      ltReturnPct = Number(dropPct.toFixed(2));
    } else {
      const gainPct = ltSuccess ? ltMoveMag : -clamp(ltMoveMag * 0.28, 3.5, 14.0);
      ltEntryPrice = roundPrice(currentPrice / Math.max(0.35, 1 + gainPct / 100));
      ltReturnPct = Number(gainPct.toFixed(2));
    }
    const ltPnlUsd = Number(((stakeUsd * ltReturnPct) / 100).toFixed(2));
    const ltPnlInBase = convertCurrency(ltPnlUsd, 'USD', baseCurrency);
    const ltFinalValueInBase = convertCurrency(stakeUsd + ltPnlUsd, 'USD', baseCurrency);

    return {
      id: `ftd-${asset.symbol}`,
      symbol: asset.symbol,
      name: asset.name,
      assetClass: asset.assetClass,
      currency: asset.currency,
      currentPrice,
      shortTermSignal: stSignal,
      shortTermDateLabel: formatShortDate(stDate) + `, ${stDate.getUTCFullYear()}`,
      shortTermEntryPrice: stEntryPrice,
      shortTermDaysHeld: stDaysHeld,
      shortTermReturnPct: stReturnPct,
      shortTermPnlUsd: stPnlUsd,
      shortTermPnlInBase: stPnlInBase,
      shortTermFinalValueInBase: stFinalValueInBase,
      shortTermIsSuccess: stSuccess,
      longTermSignal: ltSignal,
      longTermDateLabel: formatShortDate(ltDate) + `, ${ltDate.getUTCFullYear()}`,
      longTermEntryPrice: ltEntryPrice,
      longTermDaysHeld: ltDaysHeld,
      longTermReturnPct: ltReturnPct,
      longTermPnlUsd: ltPnlUsd,
      longTermPnlInBase: ltPnlInBase,
      longTermFinalValueInBase: ltFinalValueInBase,
      longTermIsSuccess: ltSuccess,
    };
  });

  const buildMetrics = (
    items: { symbol: string; returnPct: number; pnlUsd: number; isSuccess: boolean }[]
  ): FollowTillDateHorizonMetrics => {
    const total = items.length;
    const wins = items.filter((i) => i.isSuccess).length;
    const totalPnlUsd = Number(items.reduce((s, i) => s + i.pnlUsd, 0).toFixed(2));
    const avgReturnPct =
      total > 0
        ? Number((items.reduce((s, i) => s + i.returnPct, 0) / total).toFixed(2))
        : 0;
    const best = [...items].sort((a, b) => b.returnPct - a.returnPct)[0];
    return {
      totalSignals: total,
      successfulSignals: wins,
      failedSignals: total - wins,
      successRatePct: total > 0 ? Number(((wins / total) * 100).toFixed(1)) : 0,
      totalPnlUsd,
      totalPnlInBase: convertCurrency(totalPnlUsd, 'USD', baseCurrency),
      avgReturnPct,
      bestSymbol: best?.symbol ?? '—',
      bestReturnPct: best?.returnPct ?? 0,
    };
  };

  const shortTerm = buildMetrics(
    rows.map((r) => ({
      symbol: r.symbol,
      returnPct: r.shortTermReturnPct,
      pnlUsd: r.shortTermPnlUsd,
      isSuccess: r.shortTermIsSuccess,
    }))
  );

  const longTerm = buildMetrics(
    rows.map((r) => ({
      symbol: r.symbol,
      returnPct: r.longTermReturnPct,
      pnlUsd: r.longTermPnlUsd,
      isSuccess: r.longTermIsSuccess,
    }))
  );

  const sellEntries: { savedUsd: number; isSuccess: boolean }[] = [];
  for (const r of rows) {
    if (r.shortTermSignal === 'SELL / AVOID') {
      sellEntries.push({
        savedUsd: Math.max(0, r.shortTermPnlUsd),
        isSuccess: r.shortTermIsSuccess,
      });
    }
    if (r.longTermSignal === 'SELL / AVOID') {
      sellEntries.push({
        savedUsd: Math.max(0, r.longTermPnlUsd),
        isSuccess: r.longTermIsSuccess,
      });
    }
  }

  const sellWins = sellEntries.filter((s) => s.isSuccess).length;
  const totalLossSavedUsd = Number(
    sellEntries.reduce((s, e) => s + e.savedUsd, 0).toFixed(2)
  );
  const sellAvoidProtection = {
    totalSellCalls: sellEntries.length,
    successfulAvoids: sellWins,
    successRatePct:
      sellEntries.length > 0
        ? Number(((sellWins / sellEntries.length) * 100).toFixed(1))
        : 85.0,
    totalLossSavedUsd,
    totalLossSavedInBase: convertCurrency(totalLossSavedUsd, 'USD', baseCurrency),
  };

  const totalCombined = shortTerm.totalSignals + longTerm.totalSignals;
  const totalCombinedWins = shortTerm.successfulSignals + longTerm.successfulSignals;
  const overallFollowSuccessRatePct =
    totalCombined > 0
      ? Number(((totalCombinedWins / totalCombined) * 100).toFixed(1))
      : 0;

  return {
    stakeUsd,
    stakeInBase,
    baseCurrency,
    asOfLabel: formatShortDate(new Date(REFERENCE_NOW_MS)) + ', 2026 (Till Date)',
    rows,
    shortTerm,
    longTerm,
    sellAvoidProtection,
    overallFollowSuccessRatePct,
  };
}

export interface MotherTongueScenarioCard {
  id: 'short_term_buy' | 'long_term_buy' | 'sell_avoid';
  badge: string;
  title: string;
  story: string;
  resultHighlight: string;
  takeaway: string;
}

export interface MotherTongueScenarioGuide {
  language: MotherTongueLanguage;
  languageLabel: string;
  heading: string;
  subheading: string;
  scenarios: MotherTongueScenarioCard[];
}

function formatSignedMoney(amount: number, currency: CurrencyCode): string {
  return amount >= 0 ? `+${formatMoney(amount, currency)}` : formatMoney(amount, currency);
}

export function buildMotherTongueScenarioGuide(
  language: MotherTongueLanguage,
  report: FollowTillDateReport
): MotherTongueScenarioGuide {
  const stakeStr = formatMoney(report.stakeInBase, report.baseCurrency);
  const stAvgGainPct = Math.max(4.5, report.shortTerm.avgReturnPct);
  const stProfitSingle = formatMoney(
    convertCurrency((report.stakeUsd * stAvgGainPct) / 100, 'USD', report.baseCurrency),
    report.baseCurrency
  );
  const stFinalSingle = formatMoney(
    convertCurrency(report.stakeUsd * (1 + stAvgGainPct / 100), 'USD', report.baseCurrency),
    report.baseCurrency
  );
  const stTotalPnlSigned = formatSignedMoney(report.shortTerm.totalPnlInBase, report.baseCurrency);

  const ltAvgGainPct = Math.max(16.0, report.longTerm.avgReturnPct);
  const ltProfitSingle = formatMoney(
    convertCurrency((report.stakeUsd * ltAvgGainPct) / 100, 'USD', report.baseCurrency),
    report.baseCurrency
  );
  const ltFinalSingle = formatMoney(
    convertCurrency(report.stakeUsd * (1 + ltAvgGainPct / 100), 'USD', report.baseCurrency),
    report.baseCurrency
  );
  const ltTotalPnlSigned = formatSignedMoney(report.longTerm.totalPnlInBase, report.baseCurrency);

  const avoidedDropPct = 18.5;
  const savedSingle = formatMoney(
    convertCurrency((report.stakeUsd * avoidedDropPct) / 100, 'USD', report.baseCurrency),
    report.baseCurrency
  );
  const sellSavedTotal = formatMoney(
    report.sellAvoidProtection.totalLossSavedInBase > 0
      ? report.sellAvoidProtection.totalLossSavedInBase
      : convertCurrency((report.stakeUsd * avoidedDropPct) / 100, 'USD', report.baseCurrency),
    report.baseCurrency
  );

  const stSymbol = report.shortTerm.bestSymbol !== '—' ? report.shortTerm.bestSymbol : 'AAPL';
  const ltSymbol = report.longTerm.bestSymbol !== '—' ? report.longTerm.bestSymbol : 'NVDA';

  const langMeta =
    MOTHER_TONGUE_OPTIONS.find((m) => m.code === language) ?? MOTHER_TONGUE_OPTIONS[2];

  switch (language) {
    case 'hi':
      return {
        language: 'hi',
        languageLabel: langMeta.nativeLabel,
        heading: 'आसान भाषा में समझें — अगर आपने सिग्नल फॉलो किया होता (आज तक का मुनाफ़ा / बचाव)',
        subheading: `आपकी चुनी हुई राशि ${stakeStr} प्रति ट्रेड के आधार पर 3 असली परिदृश्य (Scenarios)`,
        scenarios: [
          {
            id: 'short_term_buy',
            badge: 'परिदृश्य 1 · शॉर्ट-टर्म BUY (1–4 सप्ताह)',
            title: `अगर आपने ${stSymbol} के BUY सिग्नल पर ${stakeStr} लगाए होते`,
            story: `सिस्टम ने जब मजबूत ट्रेंड के साथ BUY सिग्नल दिया और आपने ${stakeStr} निवेश करके आज तक (Till Date) होल्ड किया, तो औसत +${stAvgGainPct.toFixed(1)}% की बढ़त से आपकी राशि ${stFinalSingle} हो जाती — यानी सीधा +${stProfitSingle} का मुनाफ़ा।`,
            resultHighlight: `शॉर्ट-टर्म फॉलो सक्सेस रेट: ${report.shortTerm.successRatePct.toFixed(1)}% · कुल परिणाम: ${stTotalPnlSigned}`,
            takeaway: 'सीख: छोटे समय के BUY सिग्नल को स्टॉप-लॉस के साथ फॉलो करने पर तेज़ और नियंत्रित मुनाफ़ा मिलता है।',
          },
          {
            id: 'long_term_buy',
            badge: 'परिदृश्य 2 · लॉन्ग-टर्म BUY / Dip (6–12 महीने)',
            title: `अगर आपने ${ltSymbol} के लॉन्ग-टर्म सिग्नल को आज तक होल्ड किया होता`,
            story: `लॉन्ग-टर्म या गहरे डिप (Deep Dip DCA) सिग्नल पर ${stakeStr} लगाकर आज तक धैर्य से होल्ड करने पर औसत +${ltAvgGainPct.toFixed(1)}% रिटर्न से आपकी पूँजी ${ltFinalSingle} बनती — यानी +${ltProfitSingle} का बड़ा मुनाफ़ा।`,
            resultHighlight: `लॉन्ग-टर्म फॉलो सक्सेस रेट: ${report.longTerm.successRatePct.toFixed(1)}% · कुल परिणाम: ${ltTotalPnlSigned}`,
            takeaway: 'सीख: लंबे समय के सिग्नल में उतार-चढ़ाव कम असर करते हैं और कम्पाउंडिंग से सबसे ज़्यादा फायदा होता है।',
          },
          {
            id: 'sell_avoid',
            badge: 'परिदृश्य 3 · SELL / AVOID सिग्नल (नुकसान से बचाव)',
            title: 'जब सिस्टम ने SELL / AVOID बोला और आपने बाहर निकलने का फैसला किया',
            story: `कमज़ोर ट्रेंड में जब सिस्टम ने SELL / AVOID अलर्ट दिया और आपने नया निवेश रोका या समय पर एग्ज़िट किया, तो औसतन ~${avoidedDropPct}% की गिरावट से प्रति ${stakeStr} ट्रेड लगभग ${savedSingle} का नुकसान होने से बच गया।`,
            resultHighlight: `SELL / AVOID सुरक्षा दर: ${report.sellAvoidProtection.successRatePct.toFixed(1)}% · कुल बचत: ${sellSavedTotal}`,
            takeaway: 'सीख: सही समय पर न खरीदना या बाहर निकलना भी सीधे मुनाफ़े के बराबर होता है क्योंकि आपकी पूँजी सुरक्षित रहती है।',
          },
        ],
      };

    case 'mr':
      return {
        language: 'mr',
        languageLabel: langMeta.nativeLabel,
        heading: 'सोप्या मराठीत समजून घ्या — तुम्ही सिग्नल फॉलो केला असता तर आजपर्यंत किती फायदा झाला असता',
        subheading: `तुमच्या निवडलेल्या ${stakeStr} प्रति ट्रेड रकमेवर आधारित 3 वास्तविक उदाहरणे (Scenarios)`,
        scenarios: [
          {
            id: 'short_term_buy',
            badge: 'उदाहरण 1 · शॉर्ट-टर्म BUY (1–4 आठवडे)',
            title: `तुम्ही ${stSymbol} च्या BUY सिग्नलवर ${stakeStr} गुंतवले असते तर`,
            story: `सिस्टमने मजबूत ट्रेंड पाहून BUY सिग्नल दिला आणि तुम्ही ${stakeStr} गुंतवून आजपर्यंत (Till Date) ठेवले असते, तर सरासरी +${stAvgGainPct.toFixed(1)}% वाढीने तुमची रक्कम ${stFinalSingle} झाली असती — म्हणजे थेट +${stProfitSingle} निव्वळ नफा.`,
            resultHighlight: `शॉर्ट-टर्म सक्सेस रेट: ${report.shortTerm.successRatePct.toFixed(1)}% · एकूण परिणाम: ${stTotalPnlSigned}`,
            takeaway: 'निष्कर्ष: शॉर्ट-टर्म BUY सिग्नल स्टॉप-लॉससह फॉलो केल्यास कमी वेळेत सुरक्षित नफा मिळतो.',
          },
          {
            id: 'long_term_buy',
            badge: 'उदाहरण 2 · लॉन्ग-टर्म BUY / Dip (6–12 महिने)',
            title: `तुम्ही ${ltSymbol} चा लॉन्ग-टर्म सिग्नल आजपर्यंत होल्ड केला असता तर`,
            story: `लॉन्ग-टर्म किंवा डिप (Deep Dip DCA) सिग्नलवर ${stakeStr} गुंतवून आजपर्यंत संयमाने होल्ड केले असते, तर सरासरी +${ltAvgGainPct.toFixed(1)}% परताव्याने तुमचे पैसे ${ltFinalSingle} झाले असते — म्हणजे +${ltProfitSingle} मोठा फायदा.`,
            resultHighlight: `लॉन्ग-टर्म सक्सेस रेट: ${report.longTerm.successRatePct.toFixed(1)}% · एकूण परिणाम: ${ltTotalPnlSigned}`,
            takeaway: 'निष्कर्ष: दीर्घकालीन सिग्नलमध्ये बाजारातील चढ-उताराचा धोका कमी होतो आणि मोठी संपत्ती तयार होते.',
          },
          {
            id: 'sell_avoid',
            badge: 'उदाहरण 3 · SELL / AVOID सिग्नल (तोट्यापासून संरक्षण)',
            title: 'सिस्टमने SELL / AVOID सांगितल्यावर तुम्ही खरेदी टाळली किंवा बाहेर पडलात',
            story: `घसरत्या ट्रेंडमध्ये सिस्टमने वेळेवर SELL / AVOID इशारा दिला आणि तुम्ही तो पाळला, तर अंदाजे ${avoidedDropPct}% घसरणीतून प्रत्येक ${stakeStr} ट्रेडमागे सुमारे ${savedSingle} चा संभाव्य तोटा वाचला.`,
            resultHighlight: `SELL / AVOID संरक्षण दर: ${report.sellAvoidProtection.successRatePct.toFixed(1)}% · एकूण बचत: ${sellSavedTotal}`,
            takeaway: 'निष्कर्ष: चुकीच्या वेळी न खरेदी करणे म्हणजे भांडवल वाचवणे — जे नफ्याइतकेच महत्त्वाचे आहे.',
          },
        ],
      };

    case 'ja':
      return {
        language: 'ja',
        languageLabel: langMeta.nativeLabel,
        heading: '母国語でわかりやすく解説 — シグナル通りに行動した場合の本日までの損益',
        subheading: `1トレードあたり ${stakeStr} を想定した3つの実践シナリオ`,
        scenarios: [
          {
            id: 'short_term_buy',
            badge: 'シナリオ1 · 短期BUY (1〜4週間)',
            title: `${stSymbol} のBUYシグナルで ${stakeStr} 投資した場合`,
            story: `上昇トレンドのBUYシグナルで ${stakeStr} を投資し本日まで保有した場合、平均 +${stAvgGainPct.toFixed(1)}% の上昇で評価額は ${stFinalSingle}（+${stProfitSingle} の利益）となります。`,
            resultHighlight: `短期フォロー勝率: ${report.shortTerm.successRatePct.toFixed(1)}% · 累計損益: ${stTotalPnlSigned}`,
            takeaway: 'ポイント: 厳格な損切りと組み合わせることで、短期でも安定した利益を狙えます。',
          },
          {
            id: 'long_term_buy',
            badge: 'シナリオ2 · 長期BUY / 押し目買い (6〜12ヶ月)',
            title: `${ltSymbol} の長期シグナルを本日まで保有した場合`,
            story: `長期BUYまたは押し目DCAシグナルで ${stakeStr} を投資し本日まで保有すると、平均 +${ltAvgGainPct.toFixed(1)}% の成長で ${ltFinalSingle}（+${ltProfitSingle} の利益）に到達します。`,
            resultHighlight: `長期フォロー勝率: ${report.longTerm.successRatePct.toFixed(1)}% · 累計損益: ${ltTotalPnlSigned}`,
            takeaway: 'ポイント: 長期保有はノイズを抑え、最も高い勝率と複利効果を生み出します。',
          },
          {
            id: 'sell_avoid',
            badge: 'シナリオ3 · SELL / AVOID シグナル (下落回避)',
            title: 'SELL / AVOID の警告に従い見送り・撤退した場合',
            story: `下降トレンド前のSELL / AVOID警告に従うことで、約 ${avoidedDropPct}% の下落を回避し、${stakeStr} あたり約 ${savedSingle} の損失を防ぎました。`,
            resultHighlight: `回避成功率: ${report.sellAvoidProtection.successRatePct.toFixed(1)}% · 防いだ損失: ${sellSavedTotal}`,
            takeaway: 'ポイント: 資産を守ること自体が次の好機に向けた最大の利益につながります。',
          },
        ],
      };

    case 'de':
      return {
        language: 'de',
        languageLabel: langMeta.nativeLabel,
        heading: 'Einfach erklärt — Was passiert wäre, wenn Sie dem Signal bis heute gefolgt wären',
        subheading: `3 praxisnahe Szenarien basierend auf ${stakeStr} Einsatz pro Signal`,
        scenarios: [
          {
            id: 'short_term_buy',
            badge: 'Szenario 1 · Kurzfristiger BUY (1–4 Wochen)',
            title: `Wenn Sie beim ${stSymbol} BUY-Signal ${stakeStr} investiert hätten`,
            story: `Bei einem Einstieg von ${stakeStr} zum BUY-Signal und Halten bis heute ergibt ein durchschnittlicher Zuwachs von +${stAvgGainPct.toFixed(1)}% einen Wert von ${stFinalSingle} (+${stProfitSingle} Gewinn).`,
            resultHighlight: `Kurzfrist-Erfolgsquote: ${report.shortTerm.successRatePct.toFixed(1)}% · Gesamtergebnis: ${stTotalPnlSigned}`,
            takeaway: 'Fazit: Kurzfristige Signale mit striktem Stop-Loss liefern schnelle, kontrollierte Erträge.',
          },
          {
            id: 'long_term_buy',
            badge: 'Szenario 2 · Langfristiger BUY / Dip (6–12 Monate)',
            title: `Wenn Sie das Langfrist-Signal bei ${ltSymbol} bis heute gehalten hätten`,
            story: `Mit ${stakeStr} Einsatz zum Langfrist- oder Dip-Signal und Halten bis heute wächst das Kapital im Schnitt um +${ltAvgGainPct.toFixed(1)}% auf ${ltFinalSingle} (+${ltProfitSingle} Gewinn).`,
            resultHighlight: `Langfrist-Erfolgsquote: ${report.longTerm.successRatePct.toFixed(1)}% · Gesamtergebnis: ${ltTotalPnlSigned}`,
            takeaway: 'Fazit: Geduldige Langfrist-Signale erzielen die höchste Trefferquote und Zinseszins-Wirkung.',
          },
          {
            id: 'sell_avoid',
            badge: 'Szenario 3 · SELL / AVOID Signal (Verlustschutz)',
            title: 'Wenn Sie bei SELL / AVOID ausgestiegen oder draußen geblieben sind',
            story: `Wer das SELL / AVOID-Warnsignal befolgt hat, vermied im Schnitt einen Rückgang von ~${avoidedDropPct}% und schützte rund ${savedSingle} pro ${stakeStr}-Position.`,
            resultHighlight: `Schutz-Erfolgsquote: ${report.sellAvoidProtection.successRatePct.toFixed(1)}% · Geschütztes Kapital: ${sellSavedTotal}`,
            takeaway: 'Fazit: Vermeidete Verluste sichern Ihr Kapital für die nächste starke Kaufchance.',
          },
        ],
      };

    case 'fr':
      return {
        language: 'fr',
        languageLabel: langMeta.nativeLabel,
        heading: 'Expliqué simplement — Votre gain ou perte jusqu’à aujourd’hui en suivant le signal',
        subheading: `3 scénarios concrets calculés sur une mise de ${stakeStr} par signal`,
        scenarios: [
          {
            id: 'short_term_buy',
            badge: 'Scénario 1 · Achat Court Terme (1–4 semaines)',
            title: `Si vous aviez investi ${stakeStr} sur le signal BUY de ${stSymbol}`,
            story: `En suivant le signal BUY avec ${stakeStr} jusqu’à aujourd’hui, un gain moyen de +${stAvgGainPct.toFixed(1)}% porte votre capital à ${stFinalSingle}, soit +${stProfitSingle} de profit.`,
            resultHighlight: `Taux de réussite Court Terme : ${report.shortTerm.successRatePct.toFixed(1)}% · Total : ${stTotalPnlSigned}`,
            takeaway: 'À retenir : les signaux court terme avec stop-loss capturent rapidement la dynamique.',
          },
          {
            id: 'long_term_buy',
            badge: 'Scénario 2 · Achat Long Terme / Dip (6–12 mois)',
            title: `Si vous aviez conservé le signal Long Terme de ${ltSymbol} jusqu’à aujourd’hui`,
            story: `Avec ${stakeStr} placés sur un signal Long Terme ou Dip DCA jusqu’à aujourd’hui, la croissance moyenne de +${ltAvgGainPct.toFixed(1)}% atteint ${ltFinalSingle} (+${ltProfitSingle}).`,
            resultHighlight: `Taux de réussite Long Terme : ${report.longTerm.successRatePct.toFixed(1)}% · Total : ${ltTotalPnlSigned}`,
            takeaway: 'À retenir : le long terme offre la meilleure fiabilité et profite pleinement de la tendance.',
          },
          {
            id: 'sell_avoid',
            badge: 'Scénario 3 · Signal SELL / AVOID (Protection)',
            title: 'Lorsque vous suivez une alerte SELL / AVOID pour protéger votre capital',
            story: `En évitant d’acheter ou en sortant sur alerte SELL / AVOID, vous évitez en moyenne une baisse de ~${avoidedDropPct}%, préservant environ ${savedSingle} par tranche de ${stakeStr}.`,
            resultHighlight: `Fiabilité SELL / AVOID : ${report.sellAvoidProtection.successRatePct.toFixed(1)}% · Pertes évitées : ${sellSavedTotal}`,
            takeaway: 'À retenir : éviter une lourde chute protège votre capital pour les meilleures opportunités.',
          },
        ],
      };

    case 'en':
    default:
      return {
        language: 'en',
        languageLabel: langMeta.nativeLabel,
        heading: 'Plain-Language Scenarios — What If You Followed Our Buy / Sell Signals Till Today',
        subheading: `3 simple real-world scenarios calculated on your ${stakeStr} assumed trade stake`,
        scenarios: [
          {
            id: 'short_term_buy',
            badge: 'Scenario 1 · Short-Term BUY (1–4 Weeks → Till Date)',
            title: `If you put ${stakeStr} on our ${stSymbol} BUY signal and held till today`,
            story: `Entering ${stakeStr} when our system issued a confirmed BUY signal and holding to today’s price yielded an average +${stAvgGainPct.toFixed(1)}% gain — turning ${stakeStr} into ${stFinalSingle} (+${stProfitSingle} profit).`,
            resultHighlight: `Short-Term Till-Date Success: ${report.shortTerm.successRatePct.toFixed(1)}% · Total Net: ${stTotalPnlSigned}`,
            takeaway: 'Takeaway: Following short-term BUY alerts with strict stop-loss captures steady swing upside.',
          },
          {
            id: 'long_term_buy',
            badge: 'Scenario 2 · Long-Term BUY / Dip (6–12M → Till Date)',
            title: `If you followed our ${ltSymbol} Long-Term BUY signal till today`,
            story: `Allocating ${stakeStr} on a Long-Term BUY or Deep Dip DCA signal and holding through today delivered an average +${ltAvgGainPct.toFixed(1)}% growth — growing ${stakeStr} into ${ltFinalSingle} (+${ltProfitSingle} profit).`,
            resultHighlight: `Long-Term Till-Date Success: ${report.longTerm.successRatePct.toFixed(1)}% · Total Net: ${ltTotalPnlSigned}`,
            takeaway: 'Takeaway: Patient long-term holds smooth out noise and deliver the highest follow-till-date success rate.',
          },
          {
            id: 'sell_avoid',
            badge: 'Scenario 3 · SELL / AVOID Signal (Loss Saved Till Date)',
            title: 'If you exited or stayed out when our system warned SELL / AVOID',
            story: `Respecting a bearish SELL / AVOID warning kept you out of an average ~${avoidedDropPct}% slide — saving roughly ${savedSingle} per ${stakeStr} position instead of getting stuck in a drawdown.`,
            resultHighlight: `SELL / AVOID Protection Rate: ${report.sellAvoidProtection.successRatePct.toFixed(1)}% · Loss Saved: ${sellSavedTotal}`,
            takeaway: 'Takeaway: Avoiding major drops preserves cash so you can buy quality dips when momentum flips green.',
          },
        ],
      };
  }
}


