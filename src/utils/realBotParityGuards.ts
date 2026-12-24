export type RestingLimitAction = 'KEEP' | 'CANCEL_STALE' | 'CANCEL_RUNAWAY';

export interface StaleRestingLimitDecision {
  action: RestingLimitAction;
  ageSec: number;
  favorableDriftPct: number;
  reason: string;
}

/**
 * Detects resting unfilled LIMIT entry orders on Real Binance Spot/Futures that are either
 * too old or where the market already moved favorably away (adverse-selection protection).
 * Cancelling promptly frees the slot so the bot catches real winning setups instead of only
 * filling trades that reverse into Stop-Loss.
 */
export function evaluateStaleRestingLimitOrder(input: {
  side: 'LONG' | 'SHORT' | 'BUY';
  orderPrice: number;
  currentPrice: number;
  createdAtMs: number;
  nowMs: number;
  maxWaitSec: number;
  runawayPct: number;
}): StaleRestingLimitDecision {
  const safeNow = Number.isFinite(input.nowMs) ? input.nowMs : Date.now();
  const safeCreated = Number.isFinite(input.createdAtMs) ? input.createdAtMs : safeNow;
  const ageSec = Math.max(0, Math.round((safeNow - safeCreated) / 1000));

  const orderPrice = Number(input.orderPrice);
  const currentPrice = Number(input.currentPrice);
  const isLongLike = input.side === 'LONG' || input.side === 'BUY';

  const favorableDriftPct =
    orderPrice > 0 && currentPrice > 0
      ? Number(
          (
            ((isLongLike ? currentPrice - orderPrice : orderPrice - currentPrice) / orderPrice) *
            100
          ).toFixed(3)
        )
      : 0;

  if (favorableDriftPct >= input.runawayPct) {
    return {
      action: 'CANCEL_RUNAWAY',
      ageSec,
      favorableDriftPct,
      reason: `Price moved +${favorableDriftPct.toFixed(2)}% past resting limit $${orderPrice} (now $${currentPrice}) — cancelling to prevent missed winner / late adverse fill.`,
    };
  }

  if (ageSec >= input.maxWaitSec) {
    return {
      action: 'CANCEL_STALE',
      ageSec,
      favorableDriftPct,
      reason: `Resting limit @ $${orderPrice} stayed unfilled for ${ageSec}s (>= ${input.maxWaitSec}s limit) — cancelling to free trade slot.`,
    };
  }

  return {
    action: 'KEEP',
    ageSec,
    favorableDriftPct,
    reason: `Resting limit still fresh (${ageSec}s/${input.maxWaitSec}s, drift ${favorableDriftPct >= 0 ? '+' : ''}${favorableDriftPct.toFixed(2)}%).`,
  };
}

export interface FuturesPairCooldownResult {
  allowed: boolean;
  reason?: string;
  waitSec: number;
}

/**
 * Aligns Real Futures cooldown with Paper Futures: applies the full cooldown PER PAIR
 * (so BTC entering doesn't lock out SOL for 3 minutes) while keeping a short global
 * anti-burst delay (default 15s) between consecutive live exchange API order placements.
 */
export function evaluateFuturesPairCooldown(input: {
  pair: string;
  nowMs: number;
  lastGlobalEntryAtMs: number;
  lastPairClosedAtMs?: number;
  pairCooldownSec: number;
  globalAntiBurstSec?: number;
}): FuturesPairCooldownResult {
  const antiBurstSec = Math.max(5, Math.min(60, input.globalAntiBurstSec ?? 15));
  const globalElapsedSec =
    input.lastGlobalEntryAtMs > 0 ? (input.nowMs - input.lastGlobalEntryAtMs) / 1000 : Infinity;

  if (Number.isFinite(globalElapsedSec) && globalElapsedSec >= 0 && globalElapsedSec < antiBurstSec) {
    const waitSec = Math.max(1, Math.ceil(antiBurstSec - globalElapsedSec));
    return {
      allowed: false,
      waitSec,
      reason: `Anti-burst spacing active (${waitSec}s left before next live order).`,
    };
  }

  const pairElapsedSec =
    input.lastPairClosedAtMs && input.lastPairClosedAtMs > 0
      ? (input.nowMs - input.lastPairClosedAtMs) / 1000
      : Infinity;

  if (
    Number.isFinite(pairElapsedSec) &&
    pairElapsedSec >= 0 &&
    pairElapsedSec < input.pairCooldownSec
  ) {
    const waitSec = Math.max(1, Math.ceil(input.pairCooldownSec - pairElapsedSec));
    return {
      allowed: false,
      waitSec,
      reason: `Per-pair cooldown active on ${input.pair} (${waitSec}s left).`,
    };
  }

  return { allowed: true, waitSec: 0 };
}

/**
 * Prevents "double-waiting" where Pullback Sniper (or Paper-Dip Scout) already waited for a
 * better dip price, and then execution stacks a second passive LIMIT GTX order deeper —
 * causing strong rebound trades to run away unfilled.
 */
export function resolveFuturesEntryExecutionStyle(input: {
  makerLimitEntryEnabled: boolean;
  fromPullbackSniper?: boolean;
  fromPaperDipScout?: boolean;
}): 'MARKET' | 'MAKER_LIMIT' {
  if (input.fromPullbackSniper || input.fromPaperDipScout) {
    return 'MARKET';
  }
  return input.makerLimitEntryEnabled ? 'MAKER_LIMIT' : 'MARKET';
}

/**
 * Returns a Break-Even lock offset that actually clears real Binance non-VIP round-trip
 * taker fees (0.05% x 2 = 0.10%) plus realistic spread/slippage buffer so "BE exits"
 * finish net green instead of slightly red.
 */
export function resolveRealFeeClearedBeFrac(input: {
  strategyMode?: string;
  highAccuracy?: boolean;
}): number {
  if (input.strategyMode === 'top_trader_swing') return 0.0028; // +0.28%
  if (input.highAccuracy !== false) return 0.0024; // +0.24%
  return 0.002; // +0.20%
}

export interface DefensiveRecoveryDecision {
  allowDefensiveEntry: boolean;
  minScoreFloor: number;
  sizeMultiplier: number;
  reason?: string;
}

/**
 * Breaks the self-deadlock where rolling Accuracy-Decay AUTO_HALT blocks Real Futures from
 * ever taking a winning trade to restore its own Profit Factor — while keeping Daily Max
 * Loss Halt and Consecutive Stop-Loss Halt 100% strictly enforced.
 */
export function evaluateDefensiveAccuracyRecovery(input: {
  accuracyHaltTriggered: boolean;
  consecutiveLosses: number;
  maxConsecutiveSlHalt: number;
  dailyLossHaltActive: boolean;
  setupScore: number;
  baseRequiredScore: number;
}): DefensiveRecoveryDecision {
  if (!input.accuracyHaltTriggered) {
    return {
      allowDefensiveEntry: true,
      minScoreFloor: input.baseRequiredScore,
      sizeMultiplier: 1.0,
    };
  }

  if (input.dailyLossHaltActive) {
    return {
      allowDefensiveEntry: false,
      minScoreFloor: 92,
      sizeMultiplier: 0.5,
      reason: 'Daily Max Loss Halt is active — blocking recovery entry.',
    };
  }

  if (input.consecutiveLosses >= input.maxConsecutiveSlHalt) {
    return {
      allowDefensiveEntry: false,
      minScoreFloor: 92,
      sizeMultiplier: 0.5,
      reason: `Consecutive SL Halt (${input.consecutiveLosses}/${input.maxConsecutiveSlHalt}) active — blocking recovery entry.`,
    };
  }

  const recoveryFloor = Math.max(80, Math.min(88, input.baseRequiredScore));
  if (input.setupScore < recoveryFloor) {
    return {
      allowDefensiveEntry: false,
      minScoreFloor: recoveryFloor,
      sizeMultiplier: 0.5,
      reason: `Defensive Recovery requires Score >= ${recoveryFloor} (current ${input.setupScore}).`,
    };
  }

  return {
    allowDefensiveEntry: true,
    minScoreFloor: recoveryFloor,
    sizeMultiplier: 0.5,
    reason: `Defensive Recovery cleared (0.5x size, Score ${input.setupScore} >= ${recoveryFloor}) so Real Bot can rebuild Profit Factor safely.`,
  };
}
