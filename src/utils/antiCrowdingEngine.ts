/**
 * Global Multi-User Anti-Crowding & Distributed Execution Engine
 *
 * Designed for Play Store / worldwide scale (100,000+ simultaneous users).
 * Prevents self-inflicted slippage, synchronized candle spikes, and exchange stop-hunting
 * when large numbers of accounts run the automated Spot / Futures bots simultaneously.
 *
 * Six Institutional Pillars:
 * 1. Deterministic Per-Account Cohort Sharding (256 shards derived from account fingerprint)
 * 2. Liquidity-Weighted Entry Time Staggering (3s–45s jitter window across cohorts)
 * 3. Maker Micro-Price Laddering (distributes limit buys across multiple order-book ticks)
 * 4. Anti-Stop-Hunt TP & SL Dispersion (micro-bps offsets prevent single-price walls/clusters)
 * 5. Multi-Candidate Cohort Pair Rotation (spreads entries across top qualified liquid coins)
 * 6. Global Liquidity Crowding Guard (blocks thin micro-caps < $15M 24h volume from mass auto-entries)
 */

export type LiquidityTier = 'DEEP' | 'LIQUID' | 'MODERATE' | 'THIN';

export interface AntiCrowdingInput {
  /** Firebase UID or persistent local account/device fingerprint */
  accountKey: string;
  /** Trading pair symbol (e.g. 'BTC', 'ETH', 'SOL', 'BNB') */
  symbol: string;
  /** Base 24h quote volume in USD/USDT (if unavailable, defaults to liquid blue-chip tier) */
  quoteVolume24hUsd?: number;
  /** User's base Sniper Entry Offset % (e.g. 1.50 means -1.50% below signal) */
  baseSniperOffsetPct: number;
  /** User's base Take-Profit % (e.g. 2.5%) */
  baseTpPct: number;
  /** User's base Stop-Loss % (e.g. 2.0%), 0 if Zero-Loss Hold Mode */
  baseSlPct: number;
  /** Optional epoch ms used to bucket rotation cleanly every 15 minutes (deterministic for tests) */
  nowMs?: number;
  /** Whether anti-crowding dispersion is enabled (defaults to true) */
  enabled?: boolean;
}

export interface AntiCrowdingExecutionProfile {
  enabled: boolean;
  cohortId: number;
  cohortCount: number;
  cohortTag: string;
  liquidityTier: LiquidityTier;
  /** Whether mass auto-entry is permitted for this coin's liquidity tier */
  allowedForGlobalAutoEntry: boolean;
  blockReason: string | null;
  /** Randomized deterministic entry delay in seconds (0 when disabled) */
  entryDelaySec: number;
  /** Delta applied to user's Sniper Entry Offset % (positive = slightly deeper Maker limit) */
  entryOffsetDeltaPct: number;
  /** Effective personalized Sniper Entry Offset % */
  effectiveSniperOffsetPct: number;
  /** Delta applied to Take-Profit % (never breaches +0.30% fee-cleared floor) */
  tpOffsetDeltaPct: number;
  /** Effective personalized Take-Profit % */
  effectiveTpPct: number;
  /** Delta applied to Stop-Loss % (0 when baseSlPct <= 0) */
  slOffsetDeltaPct: number;
  /** Effective personalized Stop-Loss % */
  effectiveSlPct: number;
  /** Human-readable summary for trade audit logs */
  summary: string;
}

export interface AccountCohortSummary {
  cohortId: number;
  cohortCount: number;
  cohortTag: string;
  jitterWindowRangeLabel: string;
  entryLadderSpreadLabel: string;
  exitDispersionLabel: string;
  pairRotationLabel: string;
  liquidityFloorLabel: string;
}

export interface QualifiedCandidateAsset {
  symbol: string;
  score: number;
  quoteVolume24hUsd?: number;
}

export const GLOBAL_COHORT_SHARD_COUNT = 256;
export const FEE_CLEARED_MIN_TP_PCT = 0.32;
export const GLOBAL_MIN_AUTO_VOLUME_24H_USD = 15_000_000;

const BLUE_CHIP_DEEP_SYMBOLS = new Set(['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA', 'AVAX']);

/**
 * Fast, deterministic FNV-1a 32-bit hash for reproducible per-account cohort sharding.
 */
export function hashStringFnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Returns a deterministic uniform float in [0, 1) from a string seed.
 */
function seededUnit(seed: string): number {
  const h = hashStringFnv1a32(seed);
  return h / 0x100000000;
}

export function classifyLiquidityTier(
  symbol: string,
  quoteVolume24hUsd?: number
): LiquidityTier {
  const clean = symbol.toUpperCase().replace(/USDT$/, '').trim();
  if (typeof quoteVolume24hUsd === 'number' && Number.isFinite(quoteVolume24hUsd) && quoteVolume24hUsd > 0) {
    if (quoteVolume24hUsd >= 250_000_000) return 'DEEP';
    if (quoteVolume24hUsd >= 50_000_000) return 'LIQUID';
    if (quoteVolume24hUsd >= GLOBAL_MIN_AUTO_VOLUME_24H_USD) return 'MODERATE';
    return 'THIN';
  }
  return BLUE_CHIP_DEEP_SYMBOLS.has(clean) ? 'DEEP' : 'LIQUID';
}

export function getAccountCohortId(accountKey: string): number {
  const normalized = (accountKey || 'guest').trim() || 'guest';
  return (hashStringFnv1a32(`cohort:${normalized}`) % GLOBAL_COHORT_SHARD_COUNT) + 1;
}

export function formatCohortTag(cohortId: number): string {
  return `SHARD-${String(Math.max(1, Math.min(GLOBAL_COHORT_SHARD_COUNT, cohortId))).padStart(3, '0')}`;
}

export function getAccountCohortSummary(accountKey: string): AccountCohortSummary {
  const cohortId = getAccountCohortId(accountKey);
  return {
    cohortId,
    cohortCount: GLOBAL_COHORT_SHARD_COUNT,
    cohortTag: formatCohortTag(cohortId),
    jitterWindowRangeLabel: '3s–42s staggered per liquidity tier',
    entryLadderSpreadLabel: '±0.08% to ±0.22% Maker tick ladder',
    exitDispersionLabel: 'TP ±0.18% · SL ±0.12% anti-stop-hunt',
    pairRotationLabel: 'Top-4 qualified coin rotation by shard',
    liquidityFloorLabel: 'Blocks thin coins (<$15M 24h vol)',
  };
}

/**
 * Computes a personalized, deterministic Anti-Crowding execution profile for a single
 * user + symbol + 15-minute execution bucket.
 */
export function computeAntiCrowdingProfile(input: AntiCrowdingInput): AntiCrowdingExecutionProfile {
  const enabled = input.enabled !== false;
  const accountKey = (input.accountKey || 'guest').trim() || 'guest';
  const symbol = (input.symbol || 'BTC').toUpperCase().replace(/USDT$/, '').trim();
  const cohortId = getAccountCohortId(accountKey);
  const cohortTag = formatCohortTag(cohortId);
  const liquidityTier = classifyLiquidityTier(symbol, input.quoteVolume24hUsd);

  const safeBaseOffset = Math.max(0.05, Math.min(3.0, Number(input.baseSniperOffsetPct) || 0.2));
  const safeBaseTp = Math.max(FEE_CLEARED_MIN_TP_PCT, Math.min(25, Number(input.baseTpPct) || 2.5));
  const safeBaseSl = Math.max(0, Math.min(20, Number(input.baseSlPct) || 0));

  if (!enabled) {
    return {
      enabled: false,
      cohortId,
      cohortCount: GLOBAL_COHORT_SHARD_COUNT,
      cohortTag,
      liquidityTier,
      allowedForGlobalAutoEntry: true,
      blockReason: null,
      entryDelaySec: 0,
      entryOffsetDeltaPct: 0,
      effectiveSniperOffsetPct: Number(safeBaseOffset.toFixed(2)),
      tpOffsetDeltaPct: 0,
      effectiveTpPct: Number(safeBaseTp.toFixed(2)),
      slOffsetDeltaPct: 0,
      effectiveSlPct: Number(safeBaseSl.toFixed(2)),
      summary: 'Anti-Crowding OFF — exact base parameters used.',
    };
  }

  if (liquidityTier === 'THIN') {
    return {
      enabled: true,
      cohortId,
      cohortCount: GLOBAL_COHORT_SHARD_COUNT,
      cohortTag,
      liquidityTier,
      allowedForGlobalAutoEntry: false,
      blockReason: `${symbol}/USDT 24h volume is below the $15M Global Liquidity Crowding Guard floor — skipped to prevent multi-user slippage.`,
      entryDelaySec: 0,
      entryOffsetDeltaPct: 0,
      effectiveSniperOffsetPct: Number(safeBaseOffset.toFixed(2)),
      tpOffsetDeltaPct: 0,
      effectiveTpPct: Number(safeBaseTp.toFixed(2)),
      slOffsetDeltaPct: 0,
      effectiveSlPct: Number(safeBaseSl.toFixed(2)),
      summary: `Blocked by Liquidity Crowding Guard (${symbol} < $15M 24h vol).`,
    };
  }

  // Rotate micro-jitter every 15 minutes so entries never become static/predictable across days
  const bucket15m = Math.floor((input.nowMs ?? Date.now()) / (15 * 60_000));
  const baseSeed = `${accountKey}|${symbol}|${bucket15m}`;

  const uDelay = seededUnit(`${baseSeed}|delay`);
  const uEntry = seededUnit(`${baseSeed}|entry`);
  const uTp = seededUnit(`${baseSeed}|tp`);
  const uSl = seededUnit(`${baseSeed}|sl`);

  // Liquidity-tier dispersion parameters
  const tierParams =
    liquidityTier === 'DEEP'
      ? { minDelay: 3, maxDelay: 12, entryMin: -0.06, entryMax: 0.12, tpMin: -0.1, tpMax: 0.16, slMin: -0.08, slMax: 0.08 }
      : liquidityTier === 'LIQUID'
        ? { minDelay: 7, maxDelay: 24, entryMin: -0.08, entryMax: 0.18, tpMin: -0.14, tpMax: 0.22, slMin: -0.1, slMax: 0.1 }
        : { minDelay: 14, maxDelay: 42, entryMin: -0.1, entryMax: 0.24, tpMin: -0.18, tpMax: 0.26, slMin: -0.12, slMax: 0.12 };

  const entryDelaySec = Math.round(
    tierParams.minDelay + uDelay * (tierParams.maxDelay - tierParams.minDelay)
  );
  const entryOffsetDeltaPct = Number(
    (tierParams.entryMin + uEntry * (tierParams.entryMax - tierParams.entryMin)).toFixed(2)
  );
  const effectiveSniperOffsetPct = Number(
    Math.max(0.05, Math.min(3.25, safeBaseOffset + entryOffsetDeltaPct)).toFixed(2)
  );

  const tpOffsetDeltaPct = Number(
    (tierParams.tpMin + uTp * (tierParams.tpMax - tierParams.tpMin)).toFixed(2)
  );
  const effectiveTpPct = Number(
    Math.max(FEE_CLEARED_MIN_TP_PCT, Math.min(25, safeBaseTp + tpOffsetDeltaPct)).toFixed(2)
  );

  const slOffsetDeltaPct =
    safeBaseSl > 0
      ? Number((tierParams.slMin + uSl * (tierParams.slMax - tierParams.slMin)).toFixed(2))
      : 0;
  const effectiveSlPct =
    safeBaseSl > 0
      ? Number(Math.max(0.35, Math.min(20, safeBaseSl + slOffsetDeltaPct)).toFixed(2))
      : 0;

  return {
    enabled: true,
    cohortId,
    cohortCount: GLOBAL_COHORT_SHARD_COUNT,
    cohortTag,
    liquidityTier,
    allowedForGlobalAutoEntry: true,
    blockReason: null,
    entryDelaySec,
    entryOffsetDeltaPct,
    effectiveSniperOffsetPct,
    tpOffsetDeltaPct,
    effectiveTpPct,
    slOffsetDeltaPct,
    effectiveSlPct,
    summary: `${cohortTag} (${liquidityTier}) · +${entryDelaySec}s stagger · Maker -${effectiveSniperOffsetPct.toFixed(2)}% · TP +${effectiveTpPct.toFixed(2)}%${effectiveSlPct > 0 ? ` · SL -${effectiveSlPct.toFixed(2)}%` : ' · No-SL Hold'}`,
  };
}

/**
 * Distributes global users across the top qualified liquid candidates instead of piling
 * 100% of accounts into Rank #1 at the exact same second.
 *
 * Rules:
 * - Filters out THIN liquidity coins (<$15M 24h volume) when volume is provided.
 * - Keeps only candidates within `maxScoreGap` (default 6 pts) of the #1 top-scoring gem
 *   so quality is never sacrificed just for diversification.
 * - Uses the user's deterministic cohort + hourly rotation bucket to pick among the top-4
 *   near-equal institutional setups.
 */
export function selectCohortRotatedCandidate<T extends QualifiedCandidateAsset>(params: {
  candidates: T[];
  accountKey: string;
  nowMs?: number;
  maxPoolSize?: number;
  maxScoreGap?: number;
  enabled?: boolean;
}): {
  selected: T | null;
  eligiblePoolCount: number;
  cohortSlotIndex: number;
} {
  const liquid = params.candidates.filter(
    (c) => classifyLiquidityTier(c.symbol, c.quoteVolume24hUsd) !== 'THIN'
  );
  if (liquid.length === 0) {
    return { selected: null, eligiblePoolCount: 0, cohortSlotIndex: 0 };
  }

  const sorted = [...liquid].sort((a, b) => b.score - a.score);
  if (params.enabled === false || sorted.length === 1) {
    return { selected: sorted[0], eligiblePoolCount: 1, cohortSlotIndex: 0 };
  }

  const topScore = sorted[0].score;
  const maxGap = params.maxScoreGap ?? 6;
  const maxPool = Math.max(1, Math.min(6, params.maxPoolSize ?? 4));
  const topPool = sorted.filter((c) => topScore - c.score <= maxGap).slice(0, maxPool);

  const hourBucket = Math.floor((params.nowMs ?? Date.now()) / (60 * 60_000));
  const cohortId = getAccountCohortId(params.accountKey);
  const slotIndex =
    hashStringFnv1a32(`rotate:${cohortId}:${hourBucket}:${topPool.map((c) => c.symbol).join(',')}`) %
    topPool.length;

  return {
    selected: topPool[slotIndex],
    eligiblePoolCount: topPool.length,
    cohortSlotIndex: slotIndex,
  };
}
