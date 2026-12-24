/**
 * Shikari 24/7 All-Binance Rally & Crash Hunter Engine
 *
 * Pure quantitative engine (zero DOM / network dependencies, 100% deterministic):
 * 1. Scans ALL live Binance USDT Spot & USDT-M Futures pairs (300+ pairs) with a strict Liquidity Shield.
 * 2. Detects:
 *    - UPWARD_RALLY (LONG — Spot & Futures): Early Day-1 / Day-2 momentum breakouts (+5.5% to +58%) holding upper range.
 *    - CRASH_DUMP (SHORT — Futures only): High-volume breakdown rallies (-5.5% to -45%) holding lower range.
 *    - PRE_RALLY_COIL (LONG Watch/Early Trigger): Heavy volume accumulation coiling near 24h highs (+1.5% to +5.49%).
 *    - Anti-FOMO Blow-Off Protection: Rejects vertical over-extended wick traps so bots don't buy the exact top.
 * 3. Computes a 3-Stage Multi-Time Profit + Zero-Loss Lock Plan:
 *    - Stage 1 (TP1): Book 35% profit & immediately lock Fee-Cleared Zero-Loss Break-Even (+0.30% net profit floor).
 *    - Stage 2 (TP2): Book 35% profit & lock elevated profit-only trailing floor.
 *    - Stage 3 (Runner): Ride final 30% with a Profit-Only Peak Trail to capture multi-day +50% to +250% rallies.
 */

import {
  classifyBinanceAssetCategory,
  isValidBinanceUsdtPair,
  normalizeBinanceUsdtPair,
  type BinanceAssetCategory,
  type BinanceAssetMarket,
} from './binanceAssetUniverse.ts';

export type RallySignalType =
  | 'UPWARD_RALLY'
  | 'CRASH_DUMP'
  | 'PRE_RALLY_COIL'
  | 'LOWER_CIRCUIT_REBOUND';
export type RallyDirection = 'LONG' | 'SHORT';
export type RallyMarketFilter = 'all' | 'spot' | 'futures';

export interface RawBinance24hTicker {
  symbol: string;
  lastPrice: number;
  priceChangePercent: number;
  highPrice?: number;
  lowPrice?: number;
  quoteVolume: number;
  openPrice?: number;
  tradeCount?: number;
}

export interface MultiStageZeroLossPlan {
  direction: RallyDirection;
  market: BinanceAssetMarket;
  entryPrice: number;
  /** Pullback sniper limit entry zone to avoid chasing the top wick */
  idealEntryPrice: number;
  /** Fee-cleared Break-Even stop locked automatically after Stage 1 / BE trigger */
  zeroLossBreakEvenPrice: number;
  zeroLossBreakEvenOffsetPct: number;
  /** Initial protective stop (Futures only; Spot stays in Zero-Loss Hold Mode when enabled) */
  initialProtectiveStopPrice: number | null;
  spotZeroLossHoldMode: boolean;
  /** Stage 1: Book 35% + lock Zero-Loss Break-Even */
  stage1TpPrice: number;
  stage1GainPct: number;
  stage1BookFraction: number;
  /** Stage 2: Book 35% + lift profit floor */
  stage2TpPrice: number;
  stage2GainPct: number;
  stage2BookFraction: number;
  stage2ProfitFloorPrice: number;
  /** Stage 3: Ride remaining 30% with Profit-Only Peak Trailing Stop */
  stage3RunnerFraction: number;
  stage3TargetHintPrice: number;
  stage3TargetHintPct: number;
  runnerTrailCallbackPct: number;
}

export interface RallyHunterCandidate {
  id: string;
  pair: string;
  baseAsset: string;
  market: BinanceAssetMarket;
  category: BinanceAssetCategory;
  signalType: RallySignalType;
  direction: RallyDirection;
  lastPrice: number;
  change24hPct: number;
  high24h: number;
  low24h: number;
  quoteVolumeUsdt: number;
  /** Position of current price inside 24h [low, high] range (0..100%) */
  rangePositionPct: number;
  /** Distance above 24h low (%) */
  extensionFromLowPct: number;
  /** Pullback below 24h high (%) */
  pullbackFromHighPct: number;
  /** Composite 0..100 Shikari Rally Score */
  rallyScore: number;
  /** Short readable setup label */
  setupLabel: string;
  /** Clear concise reasoning */
  reason: string;
  /** True when high-conviction ready for immediate bot hunting */
  isQualifiedHunter: boolean;
  stagePlan: MultiStageZeroLossPlan;
}

export interface RallyHunterConfig {
  /** Default ON: 24/7 Shikari Rally & Crash Hunter active */
  enabled: boolean;
  /** Default ON: Runs continuously in background 24x7 on server */
  run24x7: boolean;
  /** Default ON: Automatically feeds top validated rally/crash pairs into active Spot & Futures bots */
  autoInjectIntoScanners: boolean;
  /** Hunt upward breakout rallies (Spot + Futures LONG) */
  allowUpwardRallies: boolean;
  /** Hunt downward crash breakdowns (Futures SHORT) */
  allowDownwardCrashes: boolean;
  /** Track early high-volume pre-rally coils before Day-1 breakout */
  allowPreRallyCoils: boolean;
  /** Hunt Lower Circuit / deep capitulation flush rebounds after buyer absorption confirms */
  allowLowerCircuitRebounds: boolean;
  /** Minimum 24h USDT quote volume for Spot Liquidity Shield */
  minSpotVolumeUsdt: number;
  /** Minimum 24h USDT quote volume for Futures Liquidity Shield */
  minFuturesVolumeUsdt: number;
  /** Anti-FOMO guard: block vertical blow-off extensions above this % from 24h low */
  antiFomoMaxExtensionPct: number;
  /** 3-stage multi-time profit booking enabled */
  multiStageProfitEnabled: boolean;
  /** Lock fee-cleared Break-Even Zero-Loss floor immediately on TP1 / early profit */
  zeroLossBreakEvenLockEnabled: boolean;
  /** Spot 1x holds without Stop-Loss (never sells at a loss) */
  spotZeroLossHoldMode: boolean;
  /** Maximum Futures isolated leverage for volatile rally hunting (1..5, default 3x) */
  maxFuturesLeverage: number;
  /** Max top dynamic rally pairs auto-injected per scan cycle */
  maxDynamicPairs: number;
}

export const DEFAULT_RALLY_HUNTER_CONFIG: RallyHunterConfig = {
  enabled: true,
  run24x7: true,
  autoInjectIntoScanners: true,
  allowUpwardRallies: true,
  allowDownwardCrashes: true,
  allowPreRallyCoils: true,
  allowLowerCircuitRebounds: true,
  minSpotVolumeUsdt: 15_000_000,
  minFuturesVolumeUsdt: 25_000_000,
  antiFomoMaxExtensionPct: 85,
  multiStageProfitEnabled: true,
  zeroLossBreakEvenLockEnabled: true,
  spotZeroLossHoldMode: true,
  maxFuturesLeverage: 3,
  maxDynamicPairs: 24,
};

export interface RallyRadarScanSummary {
  scannedTotalPairs: number;
  liquidEligiblePairs: number;
  upwardRallyCount: number;
  crashDumpCount: number;
  preRallyCoilCount: number;
  lowerCircuitReboundCount: number;
  skippedFomoCount: number;
  skippedLowLiquidityCount: number;
  candidates: RallyHunterCandidate[];
  topDynamicSpotPairs: string[];
  topDynamicFuturesPairs: string[];
  scannedAtIso: string;
}

export function sanitizeRallyHunterConfig(
  raw?: Partial<RallyHunterConfig> | null
): RallyHunterConfig {
  const minSpotRaw = Number(raw?.minSpotVolumeUsdt);
  const minSpotVolumeUsdt = Number.isFinite(minSpotRaw)
    ? Math.min(500_000_000, Math.max(5_000_000, Math.round(minSpotRaw)))
    : DEFAULT_RALLY_HUNTER_CONFIG.minSpotVolumeUsdt;

  const minFutRaw = Number(raw?.minFuturesVolumeUsdt);
  const minFuturesVolumeUsdt = Number.isFinite(minFutRaw)
    ? Math.min(500_000_000, Math.max(10_000_000, Math.round(minFutRaw)))
    : DEFAULT_RALLY_HUNTER_CONFIG.minFuturesVolumeUsdt;

  const fomoRaw = Number(raw?.antiFomoMaxExtensionPct);
  const antiFomoMaxExtensionPct = Number.isFinite(fomoRaw)
    ? Math.min(200, Math.max(25, Math.round(fomoRaw)))
    : DEFAULT_RALLY_HUNTER_CONFIG.antiFomoMaxExtensionPct;

  const levRaw = Number(raw?.maxFuturesLeverage);
  const maxFuturesLeverage = Number.isFinite(levRaw)
    ? Math.min(5, Math.max(1, Math.round(levRaw)))
    : DEFAULT_RALLY_HUNTER_CONFIG.maxFuturesLeverage;

  const maxDynRaw = Number(raw?.maxDynamicPairs);
  const maxDynamicPairs = Number.isFinite(maxDynRaw)
    ? Math.min(40, Math.max(6, Math.round(maxDynRaw)))
    : DEFAULT_RALLY_HUNTER_CONFIG.maxDynamicPairs;

  return {
    enabled: raw?.enabled !== false,
    run24x7: raw?.run24x7 !== false,
    autoInjectIntoScanners: raw?.autoInjectIntoScanners !== false,
    allowUpwardRallies: raw?.allowUpwardRallies !== false,
    allowDownwardCrashes: raw?.allowDownwardCrashes !== false,
    allowPreRallyCoils: raw?.allowPreRallyCoils !== false,
    allowLowerCircuitRebounds: raw?.allowLowerCircuitRebounds !== false,
    minSpotVolumeUsdt,
    minFuturesVolumeUsdt,
    antiFomoMaxExtensionPct,
    multiStageProfitEnabled: raw?.multiStageProfitEnabled !== false,
    zeroLossBreakEvenLockEnabled: raw?.zeroLossBreakEvenLockEnabled !== false,
    spotZeroLossHoldMode: raw?.spotZeroLossHoldMode !== false,
    maxFuturesLeverage,
    maxDynamicPairs,
  };
}

export function roundRallyPrice(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (val >= 1000) return Number(val.toFixed(2));
  if (val >= 10) return Number(val.toFixed(3));
  if (val >= 1) return Number(val.toFixed(4));
  if (val >= 0.01) return Number(val.toFixed(5));
  if (val >= 0.0001) return Number(val.toFixed(6));
  return Number(val.toFixed(8));
}

/**
 * Exclude stablecoin-to-stablecoin pegs & leveraged/up-down tokens from rally hunting.
 */
const EXCLUDED_STABLE_BASES = new Set<string>([
  'USDC',
  'FDUSD',
  'TUSD',
  'USDP',
  'BUSD',
  'DAI',
  'EUR',
  'EURI',
  'USD1',
  'USDE',
  'AEUR',
  'XUSD',
  'BFUSD',
  'RLUSD',
  'PYUSD',
]);

export function isEligibleRallyPair(pair: string): boolean {
  const normalized = normalizeBinanceUsdtPair(pair);
  if (!normalized || !isValidBinanceUsdtPair(normalized)) return false;
  const base = normalized.replace(/USDT$/, '');
  if (EXCLUDED_STABLE_BASES.has(base)) return false;
  if (base.endsWith('UP') || base.endsWith('DOWN') || base.endsWith('BULL') || base.endsWith('BEAR')) {
    return false;
  }
  return true;
}

/**
 * Computes the deterministic 3-Stage Multi-Time Profit & Zero-Loss Lock Plan for a candidate.
 */
export function computeMultiStageZeroLossPlan(params: {
  entryPrice: number;
  direction: RallyDirection;
  market: BinanceAssetMarket;
  volatilityPct: number;
  spotZeroLossHoldMode?: boolean;
  signalType?: RallySignalType;
}): MultiStageZeroLossPlan {
  const { entryPrice, direction, market, signalType } = params;
  const spotZeroLossHoldMode = market === 'spot' && params.spotZeroLossHoldMode !== false;
  const isLowerCircuitRebound = signalType === 'LOWER_CIRCUIT_REBOUND';

  // Scale targets adaptively to asset volatility while staying disciplined.
  // Lower Circuit Rebounds use faster short-term profit booking (45% / 35% / 20%) + tighter trail.
  const clampedVol = Math.min(35, Math.max(4, Math.abs(params.volatilityPct || 10)));
  const stage1GainPct = isLowerCircuitRebound
    ? Number(Math.min(5.5, Math.max(3.0, clampedVol * 0.24)).toFixed(2))
    : Number(Math.min(10, Math.max(4.5, clampedVol * 0.42)).toFixed(2));
  const stage2GainPct = isLowerCircuitRebound
    ? Number(Math.min(12.0, Math.max(6.5, stage1GainPct * 2.05)).toFixed(2))
    : Number(Math.min(26, Math.max(11.5, stage1GainPct * 2.45)).toFixed(2));
  const stage3TargetHintPct = isLowerCircuitRebound
    ? Number(Math.min(24.0, Math.max(12.0, stage2GainPct * 1.85)).toFixed(2))
    : Number(Math.min(80, Math.max(25, stage2GainPct * 2.4)).toFixed(2));
  const runnerTrailCallbackPct = isLowerCircuitRebound
    ? Number(Math.min(2.8, Math.max(1.3, clampedVol * 0.11)).toFixed(2))
    : Number(Math.min(6.5, Math.max(2.2, clampedVol * 0.22)).toFixed(2));

  // Fee-cleared Zero-Loss Break-Even floor (+0.32% Spot covers 0.20% round-trip fees + profit buffer; +0.25% Futures)
  const zeroLossBreakEvenOffsetPct = market === 'spot' ? 0.32 : 0.25;
  // Pullback sniper entry offset (-0.8% for LONG / +0.8% for SHORT) to catch mini-retests
  const pullbackOffsetFrac = Math.min(0.015, Math.max(0.004, (clampedVol / 100) * 0.06));
  // Initial Futures protective SL (tighter on counter-trend lower-circuit bounces; Spot stays Zero-Loss Hold)
  const initialFuturesSlFrac = isLowerCircuitRebound
    ? Math.min(0.022, Math.max(0.012, (clampedVol / 100) * 0.09))
    : Math.min(0.032, Math.max(0.014, (clampedVol / 100) * 0.14));

  const isLong = direction === 'LONG';
  const sign = isLong ? 1 : -1;

  const idealEntryPrice = roundRallyPrice(entryPrice * (1 - sign * pullbackOffsetFrac));
  const zeroLossBreakEvenPrice = roundRallyPrice(
    entryPrice * (1 + sign * (zeroLossBreakEvenOffsetPct / 100))
  );
  const initialProtectiveStopPrice = spotZeroLossHoldMode
    ? null
    : roundRallyPrice(entryPrice * (1 - sign * initialFuturesSlFrac));

  const stage1TpPrice = roundRallyPrice(entryPrice * (1 + sign * (stage1GainPct / 100)));
  const stage2TpPrice = roundRallyPrice(entryPrice * (1 + sign * (stage2GainPct / 100)));
  const stage2ProfitFloorPct = Number((stage1GainPct * 0.85).toFixed(2));
  const stage2ProfitFloorPrice = roundRallyPrice(
    entryPrice * (1 + sign * (stage2ProfitFloorPct / 100))
  );
  const stage3TargetHintPrice = roundRallyPrice(
    entryPrice * (1 + sign * (stage3TargetHintPct / 100))
  );

  return {
    direction,
    market,
    entryPrice: roundRallyPrice(entryPrice),
    idealEntryPrice,
    zeroLossBreakEvenPrice,
    zeroLossBreakEvenOffsetPct,
    initialProtectiveStopPrice,
    spotZeroLossHoldMode,
    stage1TpPrice,
    stage1GainPct,
    stage1BookFraction: isLowerCircuitRebound ? 0.45 : 0.35,
    stage2TpPrice,
    stage2GainPct,
    stage2BookFraction: 0.35,
    stage2ProfitFloorPrice,
    stage3RunnerFraction: isLowerCircuitRebound ? 0.2 : 0.3,
    stage3TargetHintPrice,
    stage3TargetHintPct,
    runnerTrailCallbackPct,
  };
}

/**
 * Scans ALL live Binance 24h tickers (Spot or Futures) and extracts high-conviction
 * Upward Rallies (LONG), Downward Crash Dumps (SHORT — Futures only), and Pre-Rally Coils.
 */
export function scanAllBinanceRallyCandidates(params: {
  tickers: readonly RawBinance24hTicker[];
  market: BinanceAssetMarket;
  config?: Partial<RallyHunterConfig>;
  maxResults?: number;
}): RallyRadarScanSummary {
  const cfg = sanitizeRallyHunterConfig(params.config);
  const minVol =
    params.market === 'futures' ? cfg.minFuturesVolumeUsdt : cfg.minSpotVolumeUsdt;
  const maxResults = Math.max(5, Math.min(80, params.maxResults ?? 40));

  let scannedTotalPairs = 0;
  let liquidEligiblePairs = 0;
  let upwardRallyCount = 0;
  let crashDumpCount = 0;
  let preRallyCoilCount = 0;
  let lowerCircuitReboundCount = 0;
  let skippedFomoCount = 0;
  let skippedLowLiquidityCount = 0;

  const candidates: RallyHunterCandidate[] = [];

  for (const row of params.tickers) {
    const pair = normalizeBinanceUsdtPair(row.symbol);
    if (!pair || !isEligibleRallyPair(pair)) continue;

    const lastPrice = Number(row.lastPrice);
    const change24hPct = Number(row.priceChangePercent);
    const quoteVolumeUsdt = Number(row.quoteVolume);
    if (!Number.isFinite(lastPrice) || lastPrice <= 0 || !Number.isFinite(change24hPct)) {
      continue;
    }

    scannedTotalPairs += 1;

    if (!Number.isFinite(quoteVolumeUsdt) || quoteVolumeUsdt < minVol) {
      skippedLowLiquidityCount += 1;
      continue;
    }

    liquidEligiblePairs += 1;

    const rawHigh = Number(row.highPrice);
    const rawLow = Number(row.lowPrice);
    const high24h = Number.isFinite(rawHigh) && rawHigh >= lastPrice ? rawHigh : lastPrice;
    const low24h =
      Number.isFinite(rawLow) && rawLow > 0 && rawLow <= lastPrice ? rawLow : lastPrice;

    const span = high24h - low24h;
    const rangePositionPct =
      span > 0 ? Number((((lastPrice - low24h) / span) * 100).toFixed(1)) : 50;
    const extensionFromLowPct =
      low24h > 0 ? Number((((lastPrice - low24h) / low24h) * 100).toFixed(2)) : 0;
    const pullbackFromHighPct =
      high24h > 0 ? Number((((high24h - lastPrice) / high24h) * 100).toFixed(2)) : 0;

    // Anti-FOMO Blow-Off Protection: skip over-extended vertical pumps with heavy upper-wick rejection
    const isBlowOffFomo =
      change24hPct > 65 ||
      (extensionFromLowPct > cfg.antiFomoMaxExtensionPct && pullbackFromHighPct >= 14);
    if (isBlowOffFomo) {
      skippedFomoCount += 1;
      continue;
    }

    const baseAsset = pair.replace(/USDT$/, '');
    const category = classifyBinanceAssetCategory(baseAsset, params.market);

    let signalType: RallySignalType | null = null;
    let direction: RallyDirection = 'LONG';
    let setupLabel = '';
    let reason = '';
    let score = 0;

    // 1. UPWARD RALLY (LONG — Spot & Futures)
    if (
      cfg.allowUpwardRallies &&
      change24hPct >= 5.5 &&
      change24hPct <= 65 &&
      rangePositionPct >= 55 &&
      pullbackFromHighPct <= 16
    ) {
      signalType = 'UPWARD_RALLY';
      direction = 'LONG';
      upwardRallyCount += 1;

      // Sweet-spot early Day-1/Day-2 breakout (+8%..+30%) gets highest momentum score
      const momentumScore =
        change24hPct >= 8 && change24hPct <= 30
          ? 34
          : change24hPct > 30
            ? Math.max(18, 34 - (change24hPct - 30) * 0.4)
            : 24 + (change24hPct - 5.5) * 3.5;
      const volumeScore = Math.min(
        26,
        12 + Math.log10(Math.max(1, quoteVolumeUsdt / minVol)) * 11
      );
      const structureScore = Math.min(24, (rangePositionPct - 50) * 0.48);
      const cleanEntryBonus = pullbackFromHighPct >= 1.2 && pullbackFromHighPct <= 8.5 ? 12 : 6;
      const categoryBonus = category === 'meme' || category === 'ai_defi' ? 4 : 2;
      score = Math.min(
        99,
        Math.max(60, Math.round(momentumScore + volumeScore + structureScore + cleanEntryBonus + categoryBonus))
      );

      setupLabel =
        change24hPct >= 18
          ? 'Multi-Day Rally Ignition'
          : change24hPct >= 10
            ? 'Strong Breakout Surge'
            : 'Early Day-1 Breakout';
      reason = `+${change24hPct.toFixed(1)}% surge · Holding ${rangePositionPct.toFixed(0)}% of 24h range · ${pullbackFromHighPct.toFixed(1)}% off peak (Anti-FOMO clear).`;
    }
    // 2. LOWER CIRCUIT / DEEP CAPITULATION FLOOR REBOUND (LONG — Spot & Futures)
    // Detects deep panic flushes (-12%..-42% Spot / -18%..-42% Futures, mimicking a 20% Lower Circuit)
    // where selling has exhausted & buyers are already defending the floor (bounced >=1.2% Spot / >=2.5% Futures
    // off 24h low — NEVER catches a vertical falling knife, and keeps -5.5%..-17.9% Futures drops as CRASH_DUMP SHORT!).
    else if (
      cfg.allowLowerCircuitRebounds &&
      change24hPct <= (params.market === 'spot' ? -12 : -18) &&
      change24hPct >= -42 &&
      extensionFromLowPct >= (params.market === 'spot' ? 1.2 : 2.5) &&
      extensionFromLowPct <= 14 &&
      rangePositionPct >= 6 &&
      rangePositionPct <= 38
    ) {
      signalType = 'LOWER_CIRCUIT_REBOUND';
      direction = 'LONG';
      lowerCircuitReboundCount += 1;

      const absDrop = Math.abs(change24hPct);
      // Sweet-spot capitulation flush (-15%..-30%) with visible floor absorption bounce (+2%..+7%)
      const flushScore =
        absDrop >= 15 && absDrop <= 30
          ? 30
          : absDrop > 30
            ? Math.max(18, 30 - (absDrop - 30) * 0.8)
            : 22 + (absDrop - 12) * 2.5;
      const bounceAbsorptionScore =
        extensionFromLowPct >= 2.0 && extensionFromLowPct <= 7.5 ? 24 : 15;
      const volumeScore = Math.min(
        26,
        12 + Math.log10(Math.max(1, quoteVolumeUsdt / minVol)) * 11
      );
      const floorZoneScore = rangePositionPct >= 10 && rangePositionPct <= 30 ? 12 : 7;
      const categoryBonus = category === 'meme' || category === 'ai_defi' ? 4 : 2;
      score = Math.min(
        96,
        Math.max(
          64,
          Math.round(flushScore + bounceAbsorptionScore + volumeScore + floorZoneScore + categoryBonus)
        )
      );

      setupLabel =
        absDrop >= 22
          ? 'Lower Circuit Floor Rebound'
          : 'Oversold Flush Bounce LONG';
      reason = `${change24hPct.toFixed(1)}% lower-circuit flush · Rebounded +${extensionFromLowPct.toFixed(1)}% off 24h floor (${rangePositionPct.toFixed(0)}% range) · Short-term relief bounce sniper.`;
    }
    // 3. DOWNWARD CRASH DUMP (SHORT — Futures ONLY)
    else if (
      params.market === 'futures' &&
      cfg.allowDownwardCrashes &&
      change24hPct <= -5.5 &&
      change24hPct >= -48 &&
      rangePositionPct <= 45
    ) {
      signalType = 'CRASH_DUMP';
      direction = 'SHORT';
      crashDumpCount += 1;

      const absDrop = Math.abs(change24hPct);
      const momentumScore =
        absDrop >= 8 && absDrop <= 26
          ? 34
          : absDrop > 26
            ? Math.max(18, 34 - (absDrop - 26) * 0.45)
            : 24 + (absDrop - 5.5) * 3.5;
      const volumeScore = Math.min(
        26,
        12 + Math.log10(Math.max(1, quoteVolumeUsdt / minVol)) * 11
      );
      const breakdownScore = Math.min(24, (50 - rangePositionPct) * 0.48);
      const bounceBonus = rangePositionPct >= 12 && rangePositionPct <= 36 ? 12 : 6;
      score = Math.min(
        98,
        Math.max(60, Math.round(momentumScore + volumeScore + breakdownScore + bounceBonus))
      );

      setupLabel =
        absDrop >= 15 ? 'Crash Cascade SHORT' : 'Breakdown Momentum SHORT';
      reason = `${change24hPct.toFixed(1)}% breakdown · Heavy sell volume · Price pinned at ${rangePositionPct.toFixed(0)}% of 24h range.`;
    }
    // 4. PRE-RALLY COIL (Early high-volume compression right before breakout)
    else if (
      cfg.allowPreRallyCoils &&
      change24hPct >= 1.5 &&
      change24hPct < 5.5 &&
      quoteVolumeUsdt >= minVol * 1.6 &&
      rangePositionPct >= 66 &&
      pullbackFromHighPct <= 5.5
    ) {
      signalType = 'PRE_RALLY_COIL';
      direction = 'LONG';
      preRallyCoilCount += 1;

      const volMultScore = Math.min(32, 16 + Math.log10(quoteVolumeUsdt / minVol) * 14);
      const tightnessScore = Math.min(28, (rangePositionPct - 60) * 0.72);
      const driftScore = 18 + (change24hPct - 1.5) * 3;
      score = Math.min(92, Math.max(62, Math.round(volMultScore + tightnessScore + driftScore)));

      setupLabel = 'Pre-Rally Coil (Ready to Fire)';
      reason = `Volume buildup near highs (${rangePositionPct.toFixed(0)}% range, +${change24hPct.toFixed(1)}%) — early Day-1 breakout radar.`;
    }

    if (!signalType) continue;

    const volatilityPct = Math.max(
      Math.abs(change24hPct),
      span > 0 && low24h > 0 ? (span / low24h) * 100 : 8
    );

    const stagePlan = computeMultiStageZeroLossPlan({
      entryPrice: lastPrice,
      direction,
      market: params.market,
      volatilityPct,
      spotZeroLossHoldMode: cfg.spotZeroLossHoldMode,
      signalType,
    });

    candidates.push({
      id: `${params.market}-${pair}-${signalType}`,
      pair,
      baseAsset,
      market: params.market,
      category,
      signalType,
      direction,
      lastPrice: roundRallyPrice(lastPrice),
      change24hPct: Number(change24hPct.toFixed(2)),
      high24h: roundRallyPrice(high24h),
      low24h: roundRallyPrice(low24h),
      quoteVolumeUsdt,
      rangePositionPct,
      extensionFromLowPct,
      pullbackFromHighPct,
      rallyScore: score,
      setupLabel,
      reason,
      isQualifiedHunter: score >= 76,
      stagePlan,
    });
  }

  // Sort by highest Shikari Rally Score, breaking ties by 24h liquidity
  candidates.sort((a, b) => {
    if (b.rallyScore !== a.rallyScore) return b.rallyScore - a.rallyScore;
    return b.quoteVolumeUsdt - a.quoteVolumeUsdt;
  });

  const sliced = candidates.slice(0, maxResults);
  const topPairs = sliced
    .filter((c) => c.isQualifiedHunter)
    .slice(0, cfg.maxDynamicPairs)
    .map((c) => c.pair);

  return {
    scannedTotalPairs,
    liquidEligiblePairs,
    upwardRallyCount,
    crashDumpCount,
    preRallyCoilCount,
    lowerCircuitReboundCount,
    skippedFomoCount,
    skippedLowLiquidityCount,
    candidates: sliced,
    topDynamicSpotPairs: params.market === 'spot' ? topPairs : [],
    topDynamicFuturesPairs: params.market === 'futures' ? topPairs : [],
    scannedAtIso: new Date().toISOString(),
  };
}

export interface MultiStageRunnerEvalInput {
  entryPrice: number;
  currentPrice: number;
  peakFavorablePrice: number;
  direction: RallyDirection;
  market: BinanceAssetMarket;
  /** 0 = initial, 1 = Stage 1 booked & Zero-Loss BE locked, 2 = Stage 2 booked & Runner active */
  stageCompleted: 0 | 1 | 2;
  currentStopPrice: number | null;
  plan: MultiStageZeroLossPlan;
}

export interface MultiStageRunnerDecision {
  action:
    | 'HOLD_MONITOR'
    | 'BOOK_STAGE1_AND_LOCK_ZERO_LOSS'
    | 'BOOK_STAGE2_AND_TIGHTEN_FLOOR'
    | 'RATCHET_PROFIT_TRAIL'
    | 'CLOSE_RUNNER_IN_PROFIT';
  newStageCompleted: 0 | 1 | 2;
  newPeakPrice: number;
  newZeroLossStopPrice: number | null;
  bookFraction: number;
  favorableGainPct: number;
  reason: string;
}

/**
 * Deterministic 3-Stage Multi-Time Profit & Zero-Loss Runner Evaluator.
 * Guarantees that once Stage 1 triggers, the trailing stop NEVER drops below
 * Fee-Cleared Break-Even (`zeroLossBreakEvenPrice`) so remaining profit cannot turn into a loss.
 */
export function evaluateMultiStageZeroLossRunner(
  input: MultiStageRunnerEvalInput
): MultiStageRunnerDecision {
  const { entryPrice, currentPrice, direction, stageCompleted, currentStopPrice, plan } = input;
  const isLong = direction === 'LONG';

  if (entryPrice <= 0 || currentPrice <= 0) {
    return {
      action: 'HOLD_MONITOR',
      newStageCompleted: stageCompleted,
      newPeakPrice: input.peakFavorablePrice || entryPrice,
      newZeroLossStopPrice: currentStopPrice,
      bookFraction: 0,
      favorableGainPct: 0,
      reason: 'Waiting for valid live mark price.',
    };
  }

  const favorableGainPct = Number(
    (isLong
      ? ((currentPrice - entryPrice) / entryPrice) * 100
      : ((entryPrice - currentPrice) / entryPrice) * 100
    ).toFixed(2)
  );

  const newPeakPrice = isLong
    ? Math.max(input.peakFavorablePrice || entryPrice, currentPrice)
    : Math.min(
        input.peakFavorablePrice > 0 ? input.peakFavorablePrice : entryPrice,
        currentPrice
      );

  const beFloor = plan.zeroLossBreakEvenPrice;

  // Stage 1: Hit TP1 -> Book 35% + immediately lock Fee-Cleared Zero-Loss Break-Even
  if (stageCompleted === 0 && favorableGainPct >= plan.stage1GainPct) {
    return {
      action: 'BOOK_STAGE1_AND_LOCK_ZERO_LOSS',
      newStageCompleted: 1,
      newPeakPrice,
      newZeroLossStopPrice: beFloor,
      bookFraction: plan.stage1BookFraction,
      favorableGainPct,
      reason: `Stage 1 TP1 (+${favorableGainPct.toFixed(2)}%) hit — booked 35% profit & locked Zero-Loss Break-Even at $${beFloor}.`,
    };
  }

  // Stage 2: Hit TP2 -> Book 35% + lift profit floor to Stage 2 locked green zone
  if (stageCompleted < 2 && favorableGainPct >= plan.stage2GainPct) {
    const lockedFloor = isLong
      ? Math.max(beFloor, plan.stage2ProfitFloorPrice)
      : Math.min(beFloor, plan.stage2ProfitFloorPrice);
    return {
      action: 'BOOK_STAGE2_AND_TIGHTEN_FLOOR',
      newStageCompleted: 2,
      newPeakPrice,
      newZeroLossStopPrice: roundRallyPrice(lockedFloor),
      bookFraction: plan.stage2BookFraction,
      favorableGainPct,
      reason: `Stage 2 TP2 (+${favorableGainPct.toFixed(2)}%) hit — booked 35% profit & raised profit-only floor to $${roundRallyPrice(lockedFloor)}.`,
    };
  }

  // Stage 3: Multi-Day Runner Profit-Only Trailing Stop (rides +50% to +250% rallies!)
  if (stageCompleted >= 1) {
    const callbackFrac = plan.runnerTrailCallbackPct / 100;
    const rawTrailStop = isLong
      ? newPeakPrice * (1 - callbackFrac)
      : newPeakPrice * (1 + callbackFrac);

    // Strictly enforce Zero-Loss Floor: stop NEVER drops worse than Fee-Cleared Break-Even!
    const protectedTrailStop = roundRallyPrice(
      isLong
        ? Math.max(beFloor, currentStopPrice ?? beFloor, rawTrailStop)
        : Math.min(beFloor, currentStopPrice ?? beFloor, rawTrailStop)
    );

    const trailTriggered = isLong
      ? currentPrice <= protectedTrailStop && currentPrice >= beFloor
      : currentPrice >= protectedTrailStop && currentPrice <= beFloor;

    if (trailTriggered && stageCompleted === 2) {
      return {
        action: 'CLOSE_RUNNER_IN_PROFIT',
        newStageCompleted: 2,
        newPeakPrice,
        newZeroLossStopPrice: protectedTrailStop,
        bookFraction: 1,
        favorableGainPct,
        reason: `Multi-Day Runner Profit-Only Trail hit at $${roundRallyPrice(currentPrice)} (Peak $${roundRallyPrice(newPeakPrice)}) — closing final 30% in green profit.`,
      };
    }

    const improved =
      currentStopPrice == null ||
      (isLong ? protectedTrailStop > currentStopPrice * 1.002 : protectedTrailStop < currentStopPrice * 0.998);

    if (improved) {
      return {
        action: 'RATCHET_PROFIT_TRAIL',
        newStageCompleted: stageCompleted,
        newPeakPrice,
        newZeroLossStopPrice: protectedTrailStop,
        bookFraction: 0,
        favorableGainPct,
        reason: `Riding rally (Peak $${roundRallyPrice(newPeakPrice)}) — ratcheted Zero-Loss Profit Trail to $${protectedTrailStop}.`,
      };
    }
  }

  return {
    action: 'HOLD_MONITOR',
    newStageCompleted: stageCompleted,
    newPeakPrice,
    newZeroLossStopPrice: currentStopPrice,
    bookFraction: 0,
    favorableGainPct,
    reason:
      stageCompleted === 0
        ? `Hunting Stage 1 TP1 (+${plan.stage1GainPct}%) with ${plan.spotZeroLossHoldMode ? 'Spot Zero-Loss Hold' : 'Isolated SL Guard'}.`
        : `Zero-Loss Break-Even locked ($${currentStopPrice ?? beFloor}) — riding remaining rally.`,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUTONOMOUS 5-PILLAR MTF RALLY CONFIRMATION & OPTIMAL SNIPER ENTRY ENGINE
// Runs 100% hands-free 24/7 (no user confirmation needed):
//   1. Multi-Timeframe Alignment (15m + 1h + 4h EMA trend structure)
//   2. Real Volume Expansion Confirmation (>= 1.4x 20-bar average)
//   3. Anti-FOMO Wick-Trap & RSI Blow-Off Rejection
//   4. Optimal Sniper Entry Point (EMA-9 / VWAP Pullback Retest vs Limit Dip)
//   5. ATR-Adaptive Profit-Only Trailing TP Maximization
// ═══════════════════════════════════════════════════════════════════════════════

export interface RallyCandle {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type AutonomousEntryAction =
  | 'ENTER_NOW_SNIPER'
  | 'ARM_LIMIT_PULLBACK'
  | 'WAIT_COOLOFF'
  | 'REJECT_WEAK';

export interface AutonomousRallyEntryDecision {
  pair: string;
  direction: RallyDirection;
  market: BinanceAssetMarket;
  action: AutonomousEntryAction;
  approved: boolean;
  confidenceScore: number;
  currentPrice: number;
  sniperEntryPrice: number;
  ema9Price15m: number;
  ema21Price15m: number;
  rsi15m: number;
  volumeSurgeRatio: number;
  atrPct15m: number;
  mtfAligned: boolean;
  adaptiveTrailCallbackPct: number;
  headline: string;
  reason: string;
  stagePlan: MultiStageZeroLossPlan;
}

function calcEma(values: number[], period: number): number {
  if (values.length === 0) return 0;
  const k = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i += 1) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRsi(closes: number[], period = 14): number {
  if (closes.length <= period) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i += 1) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff;
    else losses += Math.abs(diff);
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 95;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

function calcAtrPct(candles: readonly RallyCandle[], period = 14): number {
  if (candles.length < 2) return 1.5;
  const start = Math.max(1, candles.length - period);
  let trSum = 0;
  let count = 0;
  for (let i = start; i < candles.length; i += 1) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose)
    );
    trSum += tr;
    count += 1;
  }
  const lastClose = candles[candles.length - 1].close;
  if (count === 0 || lastClose <= 0) return 1.5;
  return Number((((trSum / count) / lastClose) * 100).toFixed(2));
}

export function evaluateAutonomousRallyEntry(params: {
  pair: string;
  market: BinanceAssetMarket;
  direction: RallyDirection;
  signalType?: RallySignalType;
  candles15m: readonly RallyCandle[];
  candles1h?: readonly RallyCandle[];
  candles4h?: readonly RallyCandle[];
  change24hPct?: number;
  spotZeroLossHoldMode?: boolean;
}): AutonomousRallyEntryDecision {
  const { pair, market, direction, signalType, candles15m } = params;
  const isLong = direction === 'LONG';
  const isLowerCircuitRebound = signalType === 'LOWER_CIRCUIT_REBOUND';
  const last15 = candles15m[candles15m.length - 1];
  const currentPrice = last15?.close ?? 0;

  const fallbackPlan = computeMultiStageZeroLossPlan({
    entryPrice: Math.max(0.0001, currentPrice),
    direction,
    market,
    volatilityPct: Math.abs(params.change24hPct ?? 10),
    spotZeroLossHoldMode: params.spotZeroLossHoldMode,
    signalType,
  });

  if (!last15 || candles15m.length < 15 || currentPrice <= 0) {
    return {
      pair,
      direction,
      market,
      action: 'REJECT_WEAK',
      approved: false,
      confidenceScore: 0,
      currentPrice,
      sniperEntryPrice: currentPrice,
      ema9Price15m: currentPrice,
      ema21Price15m: currentPrice,
      rsi15m: 50,
      volumeSurgeRatio: 1,
      atrPct15m: 1.5,
      mtfAligned: false,
      adaptiveTrailCallbackPct: fallbackPlan.runnerTrailCallbackPct,
      headline: 'Insufficient candle history',
      reason: 'Waiting for minimum 15 live 15m candles before autonomous entry.',
      stagePlan: fallbackPlan,
    };
  }

  const closes15 = candles15m.map((c) => c.close);
  const ema9 = calcEma(closes15, 9);
  const ema21 = calcEma(closes15, 21);
  const rsi15 = calcRsi(closes15, 14);
  const atrPct = calcAtrPct(candles15m, 14);

  // Volume surge relative to prior 14 candles
  const priorVols = candles15m.slice(Math.max(0, candles15m.length - 15), -1).map((c) => c.volume);
  const avgVol =
    priorVols.length > 0 ? priorVols.reduce((acc, v) => acc + v, 0) / priorVols.length : 1;
  const recentVol = Math.max(
    last15.volume,
    candles15m[candles15m.length - 2]?.volume ?? 0
  );
  const volumeSurgeRatio = Number((avgVol > 0 ? recentVol / avgVol : 1).toFixed(2));

  // Wick ratios on latest 15m candle
  const candleSpan = Math.max(1e-9, last15.high - last15.low);
  const upperWickRatio = (last15.high - Math.max(last15.open, last15.close)) / candleSpan;
  const lowerWickRatio = (Math.min(last15.open, last15.close) - last15.low) / candleSpan;

  // Dedicated Lower Circuit / Deep Capitulation Floor Rebound Sniper Path
  // Enforces strict Falling-Knife Protection: requires floor stabilization + bullish absorption wick/close + volume surge!
  if (isLowerCircuitRebound) {
    const prev15 = candles15m[candles15m.length - 2];
    const recent15Lows = candles15m.slice(-15).map((c) => c.low);
    const floorLow = Math.min(...recent15Lows);
    const bounceOffFloorPct = floorLow > 0 ? ((currentPrice - floorLow) / floorLow) * 100 : 0;

    const isRedBreakdownKnife =
      last15.close < last15.open &&
      (last15.close <= floorLow * 1.004 || lowerWickRatio < 0.25);
    const hasBullishAbsorption =
      last15.close > last15.open ||
      lowerWickRatio >= 0.34 ||
      (prev15 ? last15.close > prev15.close && last15.low >= floorLow * 0.999 : false);
    const isOversoldReclaim = rsi15 <= 48;
    const tightTrail = Number(Math.min(2.6, Math.max(1.1, atrPct * 1.15)).toFixed(2));

    const reboundPlan = computeMultiStageZeroLossPlan({
      entryPrice: currentPrice,
      direction: 'LONG',
      market,
      volatilityPct: Math.max(Math.abs(params.change24hPct ?? 14), atrPct * 3.2),
      spotZeroLossHoldMode: params.spotZeroLossHoldMode,
      signalType: 'LOWER_CIRCUIT_REBOUND',
    });
    reboundPlan.runnerTrailCallbackPct = tightTrail;

    // Guard 1: Block Falling Knife (still crashing red at new lows without buyer defense)
    if (isRedBreakdownKnife || !hasBullishAbsorption) {
      return {
        pair,
        direction: 'LONG',
        market,
        action: 'REJECT_WEAK',
        approved: false,
        confidenceScore: 38,
        currentPrice: roundRallyPrice(currentPrice),
        sniperEntryPrice: roundRallyPrice(floorLow * 1.006),
        ema9Price15m: roundRallyPrice(ema9),
        ema21Price15m: roundRallyPrice(ema21),
        rsi15m: rsi15,
        volumeSurgeRatio,
        atrPct15m: atrPct,
        mtfAligned: false,
        adaptiveTrailCallbackPct: tightTrail,
        headline: 'Falling-Knife Shield Active',
        reason: `Price still bleeding near floor ($${roundRallyPrice(floorLow)}) without buyer absorption candle — bot waiting for reversal wick before entry.`,
        stagePlan: reboundPlan,
      };
    }

    // Guard 2: Block late chases if rebound already jumped too far above the floor (> 7.5%)
    if (!isOversoldReclaim || bounceOffFloorPct > 7.5) {
      const dipTarget = roundRallyPrice(Math.max(floorLow * 1.01, currentPrice * 0.985));
      return {
        pair,
        direction: 'LONG',
        market,
        action: 'WAIT_COOLOFF',
        approved: false,
        confidenceScore: 62,
        currentPrice: roundRallyPrice(currentPrice),
        sniperEntryPrice: dipTarget,
        ema9Price15m: roundRallyPrice(ema9),
        ema21Price15m: roundRallyPrice(ema21),
        rsi15m: rsi15,
        volumeSurgeRatio,
        atrPct15m: atrPct,
        mtfAligned: true,
        adaptiveTrailCallbackPct: tightTrail,
        headline: 'Rebound Extended — Waiting Higher-Low',
        reason: `Already bounced +${bounceOffFloorPct.toFixed(1)}% off floor (RSI ${rsi15}) — bot waiting for higher-low retest near $${dipTarget}.`,
        stagePlan: reboundPlan,
      };
    }

    const oversoldPts = rsi15 <= 32 ? 32 : rsi15 <= 40 ? 26 : 20;
    const absorbPts = lowerWickRatio >= 0.38 || last15.close > last15.open ? 26 : 18;
    const volPts = Math.min(24, volumeSurgeRatio >= 1.3 ? 16 + Math.min(8, (volumeSurgeRatio - 1.3) * 6) : volumeSurgeRatio * 10);
    const floorPts = bounceOffFloorPct >= 0.8 && bounceOffFloorPct <= 4.5 ? 14 : 9;
    const confidenceScore = Math.min(96, Math.max(66, Math.round(oversoldPts + absorbPts + volPts + floorPts)));

    if (volumeSurgeRatio >= 1.25 && bounceOffFloorPct >= 0.6 && bounceOffFloorPct <= 4.8 && upperWickRatio < 0.45) {
      return {
        pair,
        direction: 'LONG',
        market,
        action: 'ENTER_NOW_SNIPER',
        approved: true,
        confidenceScore,
        currentPrice: roundRallyPrice(currentPrice),
        sniperEntryPrice: roundRallyPrice(currentPrice * 0.998),
        ema9Price15m: roundRallyPrice(ema9),
        ema21Price15m: roundRallyPrice(ema21),
        rsi15m: rsi15,
        volumeSurgeRatio,
        atrPct15m: atrPct,
        mtfAligned: true,
        adaptiveTrailCallbackPct: tightTrail,
        headline: 'Lower Circuit Floor Bounce Confirmed',
        reason: `Capitulation floor defended (+${bounceOffFloorPct.toFixed(1)}% bounce, RSI ${rsi15}, ${volumeSurgeRatio}x buyer absorption) · Fast TP1 +${reboundPlan.stage1GainPct}% & ${tightTrail}% Trail.`,
        stagePlan: reboundPlan,
      };
    }

    const limitRetest = roundRallyPrice(Math.max(floorLow * 1.005, currentPrice * 0.991));
    return {
      pair,
      direction: 'LONG',
      market,
      action: 'ARM_LIMIT_PULLBACK',
      approved: confidenceScore >= 76 && volumeSurgeRatio >= 1.1,
      confidenceScore,
      currentPrice: roundRallyPrice(currentPrice),
      sniperEntryPrice: limitRetest,
      ema9Price15m: roundRallyPrice(ema9),
      ema21Price15m: roundRallyPrice(ema21),
      rsi15m: rsi15,
      volumeSurgeRatio,
      atrPct15m: atrPct,
      mtfAligned: true,
      adaptiveTrailCallbackPct: tightTrail,
      headline: 'Floor Retest Limit Armed',
      reason: `Oversold lower-circuit bounce detected (RSI ${rsi15}) — bot arms higher-low sniper limit near $${limitRetest} with fast ${tightTrail}% Trailing TP.`,
      stagePlan: reboundPlan,
    };
  }

  // Higher-timeframe trend alignment (1h & 4h EMA-20)
  const checkHtfAligned = (bars?: readonly RallyCandle[]): boolean => {
    if (!bars || bars.length < 10) return true;
    const cls = bars.map((b) => b.close);
    const htfEma = calcEma(cls, Math.min(20, cls.length));
    const htfLast = cls[cls.length - 1];
    return isLong ? htfLast >= htfEma * 0.995 : htfLast <= htfEma * 1.005;
  };
  const h1Aligned = checkHtfAligned(params.candles1h);
  const h4Aligned = checkHtfAligned(params.candles4h);
  const mtf15Aligned = isLong ? ema9 >= ema21 * 0.998 : ema9 <= ema21 * 1.002;
  const mtfAligned = mtf15Aligned && h1Aligned && h4Aligned;

  // Wick trap check on latest 15m candle
  const adverseWickTrap = isLong ? upperWickRatio > 0.55 : lowerWickRatio > 0.55;

  // Distance from EMA-9 (%) in favorable direction
  const distFromEma9Pct = isLong
    ? ((currentPrice - ema9) / ema9) * 100
    : ((ema9 - currentPrice) / ema9) * 100;

  // ATR-adaptive Profit-Only Trailing TP callback (tightens automatically near RSI blow-off!)
  const rsiBlowOff = isLong ? rsi15 >= 83 : rsi15 <= 17;
  const baseAdaptiveTrail = Math.min(5.5, Math.max(1.2, atrPct * 1.45));
  const adaptiveTrailCallbackPct = Number(
    (rsiBlowOff ? Math.max(0.9, baseAdaptiveTrail * 0.6) : baseAdaptiveTrail).toFixed(2)
  );

  const stagePlan = computeMultiStageZeroLossPlan({
    entryPrice: currentPrice,
    direction,
    market,
    volatilityPct: Math.max(Math.abs(params.change24hPct ?? 8), atrPct * 3.5),
    spotZeroLossHoldMode: params.spotZeroLossHoldMode,
    signalType,
  });
  stagePlan.runnerTrailCallbackPct = adaptiveTrailCallbackPct;

  // 1. Reject if higher-timeframe or 15m trend is broken against trade direction
  if (!mtfAligned) {
    return {
      pair,
      direction,
      market,
      action: 'REJECT_WEAK',
      approved: false,
      confidenceScore: 42,
      currentPrice: roundRallyPrice(currentPrice),
      sniperEntryPrice: roundRallyPrice(ema9),
      ema9Price15m: roundRallyPrice(ema9),
      ema21Price15m: roundRallyPrice(ema21),
      rsi15m: rsi15,
      volumeSurgeRatio,
      atrPct15m: atrPct,
      mtfAligned: false,
      adaptiveTrailCallbackPct,
      headline: 'MTF Trend Not Aligned',
      reason: `15m/1h/4h EMA alignment incomplete for ${direction} — bot skipping to protect capital.`,
      stagePlan,
    };
  }

  // 2. Anti-FOMO Blow-Off Protection: never buy vertical tops or exhaustion wick traps
  if (rsiBlowOff || distFromEma9Pct > 4.2 || (adverseWickTrap && distFromEma9Pct > 1.8)) {
    const pullbackTarget = roundRallyPrice(
      isLong ? Math.min(currentPrice * 0.985, ema9 * 1.003) : Math.max(currentPrice * 1.015, ema9 * 0.997)
    );
    return {
      pair,
      direction,
      market,
      action: 'WAIT_COOLOFF',
      approved: false,
      confidenceScore: 61,
      currentPrice: roundRallyPrice(currentPrice),
      sniperEntryPrice: pullbackTarget,
      ema9Price15m: roundRallyPrice(ema9),
      ema21Price15m: roundRallyPrice(ema21),
      rsi15m: rsi15,
      volumeSurgeRatio,
      atrPct15m: atrPct,
      mtfAligned: true,
      adaptiveTrailCallbackPct,
      headline: 'Anti-FOMO Cool-Off Shield',
      reason: `RSI ${rsi15} / ${distFromEma9Pct.toFixed(1)}% stretched from EMA-9 — bot waiting for pullback near $${pullbackTarget}.`,
      stagePlan,
    };
  }

  // Compute quantitative confidence score (0..99)
  const volPts = Math.min(26, volumeSurgeRatio >= 1.3 ? 16 + Math.min(10, (volumeSurgeRatio - 1.3) * 8) : volumeSurgeRatio * 10);
  const rsiSweet = isLong
    ? rsi15 >= 50 && rsi15 <= 72
      ? 24
      : 16
    : rsi15 <= 50 && rsi15 >= 28
      ? 24
      : 16;
  const pullPts = distFromEma9Pct >= -0.4 && distFromEma9Pct <= 1.1 ? 26 : distFromEma9Pct <= 2.4 ? 19 : 12;
  const htfPts = 22;
  const confidenceScore = Math.min(99, Math.max(55, Math.round(volPts + rsiSweet + pullPts + htfPts)));

  // 3. Optimal Sniper Entry right on EMA-9 pullback / clean breakout launch with volume confirmation
  if (distFromEma9Pct >= -0.45 && distFromEma9Pct <= 1.25 && volumeSurgeRatio >= 1.25 && !adverseWickTrap) {
    const optimalEntry = roundRallyPrice(
      isLong ? Math.min(currentPrice, currentPrice * 0.998) : Math.max(currentPrice, currentPrice * 1.002)
    );
    return {
      pair,
      direction,
      market,
      action: 'ENTER_NOW_SNIPER',
      approved: true,
      confidenceScore,
      currentPrice: roundRallyPrice(currentPrice),
      sniperEntryPrice: optimalEntry,
      ema9Price15m: roundRallyPrice(ema9),
      ema21Price15m: roundRallyPrice(ema21),
      rsi15m: rsi15,
      volumeSurgeRatio,
      atrPct15m: atrPct,
      mtfAligned: true,
      adaptiveTrailCallbackPct,
      headline: 'Autonomous Sniper Entry Ready',
      reason: `MTF aligned + ${volumeSurgeRatio}x volume surge + ideal EMA-9 pullback zone (RSI ${rsi15}) · Trailing TP ${adaptiveTrailCallbackPct}%.`,
      stagePlan,
    };
  }

  // 4. Strong trend but slightly above EMA-9 -> Arm automatic Maker Limit Pullback at EMA-9!
  const limitTarget = roundRallyPrice(
    isLong ? Math.max(ema9, currentPrice * 0.992) : Math.min(ema9, currentPrice * 1.008)
  );
  return {
    pair,
    direction,
    market,
    action: 'ARM_LIMIT_PULLBACK',
    approved: confidenceScore >= 76 && volumeSurgeRatio >= 1.1,
    confidenceScore,
    currentPrice: roundRallyPrice(currentPrice),
    sniperEntryPrice: limitTarget,
    ema9Price15m: roundRallyPrice(ema9),
    ema21Price15m: roundRallyPrice(ema21),
    rsi15m: rsi15,
    volumeSurgeRatio,
    atrPct15m: atrPct,
    mtfAligned: true,
    adaptiveTrailCallbackPct,
    headline: 'Limit Pullback Sniper Armed',
    reason: `Strong MTF rally (${distFromEma9Pct.toFixed(1)}% above EMA-9) — bot arms pullback entry near $${limitTarget} to maximize R:R & ride ${adaptiveTrailCallbackPct}% Trailing TP.`,
    stagePlan,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// RALLY SELECTED TRADE REMARK DETECTOR & FORMATTER
// Tags every profitable / closed / open trade picked by the 24/7 Shikari Rally
// Hunter so users can immediately see in trade lists that the trade was selected
// from a live Rally / Crash move.
// ═══════════════════════════════════════════════════════════════════════════════

export interface RallyTradeRemarkInfo {
  isRallySelected: boolean;
  badgeText: string;
  remarkLine: string;
}

const RALLY_SIGNATURE_PATTERNS: readonly RegExp[] = [
  /rally[\s_-]*selected/i,
  /rally[\s_-]*hunter/i,
  /rally[\s_-]*sniper/i,
  /rally[\s_-]*ignition/i,
  /multi[-\s]*day\s+rally/i,
  /pre[-\s]*rally\s+coil/i,
  /vol[-\s]*surge\s+rally/i,
  /shikari/i,
  /pump[\/\s-]*crash\s+radar/i,
  /breakdown\s+momentum\s+short/i,
  /breakout\s+momentum\s+long/i,
  /crash\s+hunter/i,
  /lower[\s_-]*circuit/i,
  /oversold\s+flush\s+bounce/i,
  /floor\s+rebound/i,
  /crash\s+snapback\s+bounce/i,
];

const LOWER_CIRCUIT_PATTERN = /lower[\s_-]*circuit|oversold\s+flush\s+bounce|floor\s+rebound|crash\s+snapback\s+bounce/i;

export function isRallySelectedTrade(input: {
  rallySelected?: boolean;
  strategyMode?: string | null;
  sourceTag?: string | null;
  strategyName?: string | null;
  setupLabel?: string | null;
  note?: string | null;
  exitReason?: string | null;
  selectionRemark?: string | null;
}): boolean {
  if (input.rallySelected === true) return true;
  if (input.strategyMode === 'rally_hunter') return true;
  if (input.sourceTag === 'PUMP_CRASH_RADAR') return true;

  const combined = [
    input.selectionRemark,
    input.strategyName,
    input.setupLabel,
    input.note,
    input.exitReason,
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' | ');

  if (!combined) return false;
  return RALLY_SIGNATURE_PATTERNS.some((re) => re.test(combined));
}

export function buildRallyTradeRemark(params: {
  market?: 'spot' | 'futures' | string;
  direction?: 'LONG' | 'SHORT' | 'BUY' | 'SELL' | string;
  setupLabel?: string | null;
  customRemark?: string | null;
  signalType?: RallySignalType;
}): RallyTradeRemarkInfo {
  const isLowerCircuit =
    params.signalType === 'LOWER_CIRCUIT_REBOUND' ||
    LOWER_CIRCUIT_PATTERN.test(params.setupLabel || '') ||
    LOWER_CIRCUIT_PATTERN.test(params.customRemark || '');

  if (params.customRemark && params.customRemark.trim().length > 0) {
    return {
      isRallySelected: true,
      badgeText: isLowerCircuit ? 'Lower Circuit Rebound' : 'Rally Selected Trade',
      remarkLine: params.customRemark.trim(),
    };
  }
  const dir = String(params.direction || 'LONG').toUpperCase();
  const isShort = dir === 'SHORT';
  const isSpot = String(params.market || '').toLowerCase().includes('spot');
  const setupSuffix =
    params.setupLabel && params.setupLabel.trim().length > 0
      ? ` · ${params.setupLabel.trim()}`
      : '';

  if (isLowerCircuit) {
    return {
      isRallySelected: true,
      badgeText: 'Lower Circuit Rebound',
      remarkLine: `Remark: Lower Circuit Rebound me selected trade (Shikari 24/7 ${isSpot ? 'Spot Floor Bounce' : 'Floor Rebound LONG'} · Fast Trailing TP${setupSuffix})`,
    };
  }

  if (isSpot) {
    return {
      isRallySelected: true,
      badgeText: 'Rally Selected Trade',
      remarkLine: `Remark: Rally me selected trade (Shikari 24/7 Spot Rally · Zero-Loss Trailing TP${setupSuffix})`,
    };
  }
  if (isShort) {
    return {
      isRallySelected: true,
      badgeText: 'Rally Selected Trade',
      remarkLine: `Remark: Rally me selected trade (Shikari 24/7 Crash Short · Trailing TP${setupSuffix})`,
    };
  }
  return {
    isRallySelected: true,
    badgeText: 'Rally Selected Trade',
    remarkLine: `Remark: Rally me selected trade (Shikari 24/7 Rally Sniper · Trailing TP${setupSuffix})`,
  };
}

export function detectRallySelectedTradeRemark(input: {
  rallySelected?: boolean;
  strategyMode?: string | null;
  sourceTag?: string | null;
  strategyName?: string | null;
  setupLabel?: string | null;
  note?: string | null;
  exitReason?: string | null;
  selectionRemark?: string | null;
  market?: 'spot' | 'futures' | string;
  direction?: 'LONG' | 'SHORT' | 'BUY' | 'SELL' | string;
}): RallyTradeRemarkInfo {
  if (!isRallySelectedTrade(input)) {
    return {
      isRallySelected: false,
      badgeText: '',
      remarkLine: '',
    };
  }
  const combinedText = [
    input.selectionRemark,
    input.strategyName,
    input.setupLabel,
    input.note,
    input.exitReason,
  ]
    .filter(Boolean)
    .join(' ');
  const isLowerCircuit = LOWER_CIRCUIT_PATTERN.test(combinedText);
  return buildRallyTradeRemark({
    market: input.market,
    direction: input.direction,
    setupLabel: input.setupLabel,
    customRemark: input.selectionRemark,
    signalType: isLowerCircuit ? 'LOWER_CIRCUIT_REBOUND' : undefined,
  });
}

