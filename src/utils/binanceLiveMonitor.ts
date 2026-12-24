/**
 * Pure business logic for the Live Binance Spot Trade Monitor:
 * - Spot Gem Selector & 5-Pillar Ranking Engine
 * - Exact Balance & Safety Vault Sufficiency Audit
 * - Full Trade Blueprint (Entry, Qty, SL, Break-Even Lock, TP1/TP2/TP3, Trailing TP, Fees, Net Profit)
 * - Real-time Bot Thought Stream ("What the bot is doing & thinking next")
 * - Live Trade P&L, Trailing Stop, and Date/Time Formatting
 */

import type { BinanceBotTradePlan } from './binanceAiBot.ts';
import {
  BINANCE_ALLOWED_SPOT_PAIRS,
  calcMinFreeUsdtForOrder,
  normalizeBinanceSpotPair,
  type BinanceExecutionMode,
  type BinanceLiveConnectionStatus,
} from './binanceLiveSetup.ts';

export interface SpotBalanceReadiness {
  sufficient: boolean;
  verdictLabel: string;
  sourceLabel:
    | 'Live Binance Spot Wallet'
    | 'Live Binance Spot Wallet (Cached Snapshot · Re-Sync Needed)'
    | 'Live Binance Spot Wallet (Sync Required)'
    | 'Paper Simulation Preview';
  isLiveBalance: boolean;
  plannedOrderUsdt: number;
  maxCapUsdt: number;
  reserveVaultPct: number;
  currentFreeUsdt: number;
  totalEquityUsdt: number;
  vaultFloorUsdt: number;
  deployableUsdt: number;
  minRequiredFreeUsdt: number;
  shortfallUsdt: number;
  surplusUsdt: number;
  remainingFreeAfterTradeUsdt: number;
  maxAffordableTrades: number;
  guidance: string;
}

export interface TradeExecutionBlueprint {
  symbol: string;
  pair: string;
  orderUsdt: number;
  estimatedQty: number;
  entryPrice: number;
  stopLossPrice: number;
  stopLossPct: number;
  maxLossUsdt: number;
  breakevenTriggerPrice: number;
  breakevenLockPrice: number;
  tp1Price: number;
  tp1GainPct: number;
  tp1AllocationPct: number;
  tp1ProfitUsdt: number;
  tp2Price: number;
  tp2GainPct: number;
  tp2AllocationPct: number;
  tp2ProfitUsdt: number;
  tp3Price: number;
  tp3GainPct: number;
  tp3AllocationPct: number;
  tp3ProfitUsdt: number;
  trailingActivationPrice: number;
  trailingCallbackPct: number;
  trailingTightCallbackPct: number;
  estimatedRoundTripFeeUsdt: number;
  blendedGrossProfitUsdt: number;
  blendedNetProfitUsdt: number;
  blendedNetProfitPct: number;
  rewardToRiskRatio: number;
}

export interface RankedSpotGem {
  rank: number;
  plan: BinanceBotTradePlan;
  gemScore: number; // 0-100 composite derived strictly from live technical & safety inputs
  gemTier: 'Top Gem' | 'Strong Setup' | 'Watchlist' | 'Avoid (Defensive)';
  spotBuyEligible: boolean;
  pillars: {
    trendScore: number; // max 25
    rrScore: number; // max 25
    flowScore: number; // max 20
    entryDisciplineScore: number; // max 20
    liquidityGateScore: number; // max 10
  };
  whyGem: string;
  nextActionSummary: string;
  blueprint: TradeExecutionBlueprint;
}

export interface BotThoughtEntry {
  id: string;
  timestampIso: string;
  stage: 'SCAN' | 'GEM_PICK' | 'BALANCE' | 'PLAN' | 'PROTECTION' | 'EXECUTION';
  severity: 'positive' | 'info' | 'warning' | 'blocked';
  title: string;
  detail: string;
}

export type LiveTradeRecordStatus =
  | 'OPEN'
  | 'TP1_TRAILING'
  | 'TP2_TRAILING'
  | 'CLOSED_PROFIT'
  | 'CLOSED_SL'
  | 'TEST_VALIDATED'
  | 'PAPER_CHECKED';

export interface LiveSpotTradeRecord {
  id: string;
  orderId: string | number | null;
  symbol: string;
  pair: string;
  side: 'BUY' | 'SELL';
  executionMode: BinanceExecutionMode;
  endpointHost: string;
  status: LiveTradeRecordStatus;
  executedAtIso: string;
  updatedAtIso: string;
  orderUsdt: number;
  executedQty: number;
  entryPrice: number;
  stopLossPrice: number;
  breakevenLockPrice: number;
  tp1Price: number;
  tp2Price: number;
  tp3Price: number;
  trailingCallbackPct: number;
  highestSeenPrice: number;
  strategyName: string;
  gemScore: number;
  gemReason: string;
  closedAtIso?: string;
  exitPrice?: number;
  note?: string;
  ocoOrderListId?: number | null;
  activeOcoStopPrice?: number | null;
  activeOcoTpPrice?: number | null;
  ocoStatus?: 'PROTECTED' | 'UNPROTECTED' | 'FILLED_TP' | 'FILLED_SL' | 'CANCELED' | 'ERROR';
  ocoError?: string | null;
  breakevenLocked?: boolean;
  tp1Filled?: boolean;
  tp2Filled?: boolean;
  remainingQty?: number;
  autoManaged?: boolean;
  reentryCount?: number;
  zeroLossTrailingArmed?: boolean;
  zeroLossProfitFloorPrice?: number;
  calibratedTpPct?: number;
  calibratedDcaDipStepPct?: number;
  entryOrderType?: 'MARKET' | 'LIMIT_PULLBACK';
}

export interface LiveTradePnlSnapshot {
  livePrice: number;
  currentValueUsdt: number;
  pnlUsdt: number;
  pnlPct: number;
  highestSeenPrice: number;
  breakevenActive: boolean;
  tp1Reached: boolean;
  tp2Reached: boolean;
  tp3Reached: boolean;
  trailingActive: boolean;
  activeStopPrice: number;
  activeTrailingStopPrice: number | null;
  distanceToSlPct: number;
  distanceToTp1Pct: number;
  distanceToTp2Pct: number;
  statusText: string;
}

export interface BotLifecycleEvent {
  id: string;
  action: 'STARTED' | 'STOPPED';
  timestampIso: string;
  mode: BinanceExecutionMode;
  reason: string;
}

export interface BotLifecycleState {
  isActive: boolean;
  lastStartedAtIso: string | null;
  lastStoppedAtIso: string | null;
  events: BotLifecycleEvent[];
}

export const INITIAL_BOT_LIFECYCLE_STATE: BotLifecycleState = {
  isActive: false,
  lastStartedAtIso: null,
  lastStoppedAtIso: null,
  events: [],
};

/**
 * Records a Bot Started (green) or Bot Stopped (red) lifecycle event with exact ISO date & time.
 */
export function recordBotLifecycleEvent(
  current: BotLifecycleState,
  action: 'STARTED' | 'STOPPED',
  mode: BinanceExecutionMode,
  reason: string,
  timestampIso: string = new Date().toISOString()
): BotLifecycleState {
  const entry: BotLifecycleEvent = {
    id: `lifecycle-${action.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    action,
    timestampIso,
    mode,
    reason,
  };
  return {
    isActive: action === 'STARTED',
    lastStartedAtIso: action === 'STARTED' ? timestampIso : current.lastStartedAtIso,
    lastStoppedAtIso: action === 'STOPPED' ? timestampIso : current.lastStoppedAtIso,
    events: [entry, ...current.events].slice(0, 30),
  };
}

const BINANCE_SPOT_FEE_RATE = 0.001; // 0.10% standard Binance Spot fee per side (0.20% round-trip)

/**
 * Formats an ISO timestamp into a clear, readable date & time string (e.g. "07 Dec 2026, 09:45:12").
 */
export function formatTradeDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso || '—';
    const datePart = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    return `${datePart}, ${timePart}`;
  } catch {
    return iso || '—';
  }
}

/**
 * Computes the complete, exact trade blueprint (SL, Break-Even Lock, TP1/TP2/TP3,
 * Trailing TP activation & callback, coin quantity, fees, and expected dollar profit/loss).
 */
export function computeTradeExecutionBlueprint(
  plan: BinanceBotTradePlan,
  rawOrderUsdt: number
): TradeExecutionBlueprint {
  const orderUsdt = Math.max(10, Number(rawOrderUsdt) || 10);
  const entry = Math.max(0.000001, Number(plan.entryPrice) || Number(plan.currentPrice) || 1);
  const sl = Math.max(0.000001, Number(plan.stopLossPrice) || entry * 0.965);
  const tp1 = Number(plan.tp1Price) || entry * 1.05;
  const tp2 = Number(plan.tp2Price) || entry * 1.1;
  const tp3 = Number(plan.tp3Price) || entry * 1.15;

  const estimatedQty = Number((orderUsdt / entry).toFixed(entry >= 1000 ? 6 : entry >= 10 ? 4 : 2));

  const isLong = plan.side === 'LONG';
  const stopDistanceFrac = isLong
    ? Math.max(0.005, (entry - sl) / entry)
    : Math.max(0.005, (sl - entry) / entry);
  const stopLossPct = Number((stopDistanceFrac * 100).toFixed(2));
  const maxLossUsdt = Number((orderUsdt * stopDistanceFrac).toFixed(2));

  const tp1Frac = isLong
    ? Math.max(0.01, (tp1 - entry) / entry)
    : Math.max(0.01, (entry - tp1) / entry);
  const tp2Frac = isLong
    ? Math.max(tp1Frac + 0.01, (tp2 - entry) / entry)
    : Math.max(tp1Frac + 0.01, (entry - tp2) / entry);
  const tp3Frac = isLong
    ? Math.max(tp2Frac + 0.01, (tp3 - entry) / entry)
    : Math.max(tp2Frac + 0.01, (entry - tp3) / entry);

  const tp1AllocationPct = 40;
  const tp2AllocationPct = 35;
  const tp3AllocationPct = 25;

  const tp1ProfitUsdt = Number((orderUsdt * (tp1AllocationPct / 100) * tp1Frac).toFixed(2));
  const tp2ProfitUsdt = Number((orderUsdt * (tp2AllocationPct / 100) * tp2Frac).toFixed(2));
  const tp3ProfitUsdt = Number((orderUsdt * (tp3AllocationPct / 100) * tp3Frac).toFixed(2));

  const blendedGrossProfitUsdt = Number((tp1ProfitUsdt + tp2ProfitUsdt + tp3ProfitUsdt).toFixed(2));
  const estimatedRoundTripFeeUsdt = Number((orderUsdt * BINANCE_SPOT_FEE_RATE * 2).toFixed(4));
  const blendedNetProfitUsdt = Number(
    Math.max(0, blendedGrossProfitUsdt - estimatedRoundTripFeeUsdt).toFixed(2)
  );
  const blendedNetProfitPct = Number(((blendedNetProfitUsdt / orderUsdt) * 100).toFixed(2));

  // Fee-cleared Break-Even locks at +0.30% (clears 0.10% buy + 0.10% sell + buffer) once price travels 55% to TP1
  const breakevenTriggerPrice = isLong
    ? entry + (tp1 - entry) * 0.55
    : entry - (entry - tp1) * 0.55;
  const breakevenLockPrice = isLong ? entry * 1.003 : entry * 0.997;

  // Dynamic Trailing TP callback scales smoothly with stop volatility (1.2% – 2.2%, tightened to 0.8% – 1.3% after TP2)
  const trailingCallbackPct = Number(
    Math.min(2.2, Math.max(1.2, stopLossPct * 0.45)).toFixed(2)
  );
  const trailingTightCallbackPct = Number(
    Math.min(1.3, Math.max(0.8, trailingCallbackPct * 0.6)).toFixed(2)
  );

  return {
    symbol: plan.symbol,
    pair: plan.pair,
    orderUsdt,
    estimatedQty,
    entryPrice: entry,
    stopLossPrice: sl,
    stopLossPct,
    maxLossUsdt,
    breakevenTriggerPrice,
    breakevenLockPrice,
    tp1Price: tp1,
    tp1GainPct: Number((tp1Frac * 100).toFixed(2)),
    tp1AllocationPct,
    tp1ProfitUsdt,
    tp2Price: tp2,
    tp2GainPct: Number((tp2Frac * 100).toFixed(2)),
    tp2AllocationPct,
    tp2ProfitUsdt,
    tp3Price: tp3,
    tp3GainPct: Number((tp3Frac * 100).toFixed(2)),
    tp3AllocationPct,
    tp3ProfitUsdt,
    trailingActivationPrice: tp1,
    trailingCallbackPct,
    trailingTightCallbackPct,
    estimatedRoundTripFeeUsdt,
    blendedGrossProfitUsdt,
    blendedNetProfitUsdt,
    blendedNetProfitPct,
    rewardToRiskRatio: Number((plan.rewardToRiskRatio || 0).toFixed(2)),
  };
}

/**
 * Ranks Binance Spot USDT candidates to surface genuine high-conviction Spot Gems
 * (prioritizing clean 1x Spot LONG setups with strong R:R, healthy RSI, positive EMA & volume accumulation).
 */
export function rankBinanceSpotGems(
  tradePlans: BinanceBotTradePlan[],
  orderUsdt: number,
  allowedPairs?: Set<string>
): RankedSpotGem[] {
  const effectiveAllowlist = allowedPairs && allowedPairs.size > 0 ? allowedPairs : BINANCE_ALLOWED_SPOT_PAIRS;
  const scored = tradePlans.map((plan) => {
    const normalizedPair = normalizeBinanceSpotPair(plan.symbol);
    const onAllowlist = effectiveAllowlist.has(normalizedPair) || BINANCE_ALLOWED_SPOT_PAIRS.has(normalizedPair);
    const isSpotLong = plan.side === 'LONG';
    const spotBuyEligible = isSpotLong && onAllowlist && plan.gateApproved;

    const { rsi14, emaSpreadPct, volumePriceCorr } = plan.diagnostics;

    // 1. Trend & Structure (max 25)
    let trendScore = 0;
    if (isSpotLong) {
      if (plan.regime === 'BULL_BREAKOUT' && emaSpreadPct > 0) {
        trendScore = Math.min(25, Math.round(16 + Math.min(9, emaSpreadPct * 1.8)));
      } else if (plan.regime === 'CAPITULATION_DIP') {
        trendScore = 20; // Deep oversold mean-reversion gem
      } else if (plan.regime === 'SIDEWAYS_RANGE') {
        trendScore = 15;
      } else {
        trendScore = 10;
      }
    } else {
      // SHORT_HEDGE / Distribution cannot be bought as 1x Spot LONG
      trendScore = 4;
    }

    // 2. Risk-Reward Asymmetry (max 25)
    const rrScore = Math.min(25, Math.max(0, Math.round((plan.rewardToRiskRatio / 3.5) * 25)));

    // 3. Volume-Price Accumulation Flow (max 20)
    const flowScore = Math.min(20, Math.max(0, Math.round(((volumePriceCorr + 0.2) / 1.2) * 20)));

    // 4. Entry Discipline & Anti-FOMO (max 20)
    // Sweet spot for Spot LONG: RSI 30–66 (not parabolic overbought > 72), 24h gain not chasing > +10%
    let entryDisciplineScore = 14;
    if (!isSpotLong) {
      entryDisciplineScore = 5;
    } else if (rsi14 >= 30 && rsi14 <= 62 && plan.change24h <= 8) {
      entryDisciplineScore = 20;
    } else if (rsi14 > 62 && rsi14 <= 69 && plan.change24h <= 10) {
      entryDisciplineScore = 16;
    } else if (rsi14 < 30) {
      entryDisciplineScore = 18; // Oversold dip opportunity
    } else {
      entryDisciplineScore = 7; // Overheated / near FOMO
    }

    // 5. Spot Allowlist & 7-Layer Gate (max 10)
    const liquidityGateScore = (onAllowlist ? 5 : 0) + (plan.gateApproved ? 5 : 0);

    const gemScore = Math.min(
      100,
      trendScore + rrScore + flowScore + entryDisciplineScore + liquidityGateScore
    );

    const gemTier: RankedSpotGem['gemTier'] = !isSpotLong
      ? 'Avoid (Defensive)'
      : spotBuyEligible && gemScore >= 82
        ? 'Top Gem'
        : spotBuyEligible && gemScore >= 68
          ? 'Strong Setup'
          : 'Watchlist';

    const blueprint = computeTradeExecutionBlueprint(plan, orderUsdt);

    let whyGem = '';
    if (!isSpotLong) {
      whyGem = `Distribution warning (EMA ${emaSpreadPct.toFixed(1)}%, flow ${volumePriceCorr.toFixed(2)}) — skipped for 1x Spot BUY to protect USDT.`;
    } else if (!plan.gateApproved) {
      whyGem = `Blocked by risk shield: ${plan.gateReason}`;
    } else if (rsi14 <= 42) {
      whyGem = `Oversold Spot gem (RSI ${rsi14.toFixed(0)}) with 1:${plan.rewardToRiskRatio.toFixed(1)} R:R & healthy accumulation flow (${volumePriceCorr.toFixed(2)}).`;
    } else {
      whyGem = `Confirmed ${plan.strategyName} · EMA ${emaSpreadPct >= 0 ? '+' : ''}${emaSpreadPct.toFixed(1)}%, RSI ${rsi14.toFixed(0)}, volume flow ${volumePriceCorr.toFixed(2)}, 1:${plan.rewardToRiskRatio.toFixed(1)} R:R.`;
    }

    const nextActionSummary = !isSpotLong
      ? 'HOLD USDT · Do not buy Spot until distribution ends'
      : !plan.gateApproved
        ? `WAIT · ${plan.gateReason}`
        : `READY FOR 1x SPOT BUY · SL -${blueprint.stopLossPct}% · TP1 +${blueprint.tp1GainPct}% (40%) → Trail ${blueprint.trailingCallbackPct}%`;

    return {
      rank: 0,
      plan,
      gemScore,
      gemTier,
      spotBuyEligible,
      pillars: {
        trendScore,
        rrScore,
        flowScore,
        entryDisciplineScore,
        liquidityGateScore,
      },
      whyGem,
      nextActionSummary,
      blueprint,
    };
  });

  scored.sort((a, b) => {
    if (a.spotBuyEligible !== b.spotBuyEligible) return a.spotBuyEligible ? -1 : 1;
    if (b.gemScore !== a.gemScore) return b.gemScore - a.gemScore;
    return b.plan.rewardToRiskRatio - a.plan.rewardToRiskRatio;
  });

  return scored.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

/**
 * Evaluates exact USDT balance sufficiency for a planned Spot order against
 * Binance's $10 minimum notional, user's max cap, and the 30%-80% Safety Vault lock.
 */
export function evaluateSpotBalanceReadiness(input: {
  liveStatus: BinanceLiveConnectionStatus | null;
  paperFreeUsdt?: number;
  paperTotalEquityUsdt?: number;
  plannedOrderUsdt: number;
  maxCapUsdt: number;
  reserveVaultPct: number;
  cachedLiveBalances?: {
    freeUsdtBalance: number;
    totalSpotUsdtEstimate: number;
  } | null;
  allowPaperFallback?: boolean;
}): SpotBalanceReadiness {
  const allowPaperFallback = input.allowPaperFallback !== false;
  const isLiveConnected = Boolean(input.liveStatus?.connected);
  const usingCachedLive =
    !isLiveConnected &&
    Boolean(input.liveStatus?.configured) &&
    Boolean(input.cachedLiveBalances);
  const isLiveBalance = isLiveConnected || usingCachedLive;
  const plannedOrderUsdt = Math.max(0, Number(input.plannedOrderUsdt) || 0);
  const maxCapUsdt = Math.max(10, Number(input.maxCapUsdt) || 10);
  const reserveVaultPct = Math.min(80, Math.max(30, Number(input.reserveVaultPct) || 30));

  const rawLiveFree = isLiveConnected
    ? (input.liveStatus?.freeUsdtBalance ?? 0)
    : (input.cachedLiveBalances?.freeUsdtBalance ?? 0);
  const rawLiveTotal = isLiveConnected
    ? (input.liveStatus?.totalSpotUsdtEstimate ?? rawLiveFree)
    : (input.cachedLiveBalances?.totalSpotUsdtEstimate ?? rawLiveFree);

  const paperFree = Math.max(0, Number(input.paperFreeUsdt) || 0);
  const paperTotal = Math.max(paperFree, Number(input.paperTotalEquityUsdt) || 0);

  const currentFreeUsdt = Number(
    (isLiveBalance
      ? Math.max(0, rawLiveFree)
      : allowPaperFallback
        ? paperFree
        : 0
    ).toFixed(2)
  );
  const totalEquityUsdt = Number(
    (isLiveBalance
      ? Math.max(currentFreeUsdt, rawLiveTotal)
      : allowPaperFallback
        ? Math.max(currentFreeUsdt, paperTotal)
        : 0
    ).toFixed(2)
  );

  const vaultFloorUsdt = Number(((totalEquityUsdt * reserveVaultPct) / 100).toFixed(2));
  const deployableUsdt = Number(Math.max(0, currentFreeUsdt - vaultFloorUsdt).toFixed(2));
  const minRequiredFreeUsdt = calcMinFreeUsdtForOrder(
    Math.max(10, plannedOrderUsdt),
    reserveVaultPct
  );

  // If user already holds other coins in Spot (so totalEquityUsdt > currentFreeUsdt),
  // required free USDT is max(vaultFloorUsdt + plannedOrderUsdt, minRequiredFreeUsdt)
  const effectiveRequiredFreeUsdt = Number(
    Math.max(minRequiredFreeUsdt, vaultFloorUsdt + Math.max(10, plannedOrderUsdt)).toFixed(2)
  );

  const awaitingRealSync = !isLiveBalance && !allowPaperFallback;
  const orderSizeValid = plannedOrderUsdt >= 10 && plannedOrderUsdt <= maxCapUsdt;
  const remainingFreeAfterTradeUsdt = awaitingRealSync
    ? 0
    : Number((currentFreeUsdt - plannedOrderUsdt).toFixed(2));
  const hasEnoughFreeUsdt =
    !awaitingRealSync &&
    currentFreeUsdt >= plannedOrderUsdt &&
    remainingFreeAfterTradeUsdt >= vaultFloorUsdt;

  const sufficient = !awaitingRealSync && orderSizeValid && hasEnoughFreeUsdt;
  const shortfallUsdt = awaitingRealSync
    ? minRequiredFreeUsdt
    : sufficient
      ? 0
      : Number(Math.max(0, effectiveRequiredFreeUsdt - currentFreeUsdt).toFixed(2));
  const surplusUsdt = sufficient
    ? Number(Math.max(0, deployableUsdt - plannedOrderUsdt).toFixed(2))
    : 0;

  const maxAffordableTrades =
    !awaitingRealSync && plannedOrderUsdt >= 10
      ? Math.floor(deployableUsdt / plannedOrderUsdt)
      : 0;

  let verdictLabel = 'SUFFICIENT · READY TO TRADE';
  let guidance = `Your ${isLiveBalance ? 'Live Binance Spot' : 'Paper'} wallet has $${currentFreeUsdt.toFixed(2)} free USDT ($${deployableUsdt.toFixed(2)} deployable above the ${reserveVaultPct}% $${vaultFloorUsdt.toFixed(2)} Safety Vault). You can safely place a $${plannedOrderUsdt.toFixed(2)} trade and keep $${remainingFreeAfterTradeUsdt.toFixed(2)} free.`;

  if (awaitingRealSync) {
    verdictLabel = 'AWAITING LIVE BINANCE SYNC';
    guidance =
      'Real Binance Spot balance has not been synced yet (or trusted IP re-sync is pending). Connect Binance under Setup & Keys — Paper Simulator virtual funds stay separate in the Paper Simulator tab.';
  } else if (!orderSizeValid) {
    verdictLabel =
      plannedOrderUsdt < 10
        ? 'BELOW BINANCE $10 MIN ORDER'
        : `ABOVE YOUR $${maxCapUsdt.toFixed(0)} MAX CAP`;
    guidance =
      plannedOrderUsdt < 10
        ? 'Binance Spot requires at least $10.00 USDT per order. Increase Order Size to $10 or more.'
        : `Order size ($${plannedOrderUsdt.toFixed(2)}) exceeds your configured Max Cap ($${maxCapUsdt.toFixed(0)}). Raise the cap or reduce order size.`;
  } else if (!hasEnoughFreeUsdt) {
    verdictLabel = `INSUFFICIENT BALANCE · NEED +$${shortfallUsdt.toFixed(2)} USDT`;
    guidance = `Need at least $${effectiveRequiredFreeUsdt.toFixed(2)} free USDT to place a $${plannedOrderUsdt.toFixed(2)} trade while keeping your ${reserveVaultPct}% Safety Vault ($${vaultFloorUsdt.toFixed(2)}) untouched. Deposit $${shortfallUsdt.toFixed(2)} more USDT to Spot (or reduce order size).`;
  }

  return {
    sufficient,
    verdictLabel,
    sourceLabel: isLiveConnected
      ? 'Live Binance Spot Wallet'
      : usingCachedLive
        ? 'Live Binance Spot Wallet (Cached Snapshot · Re-Sync Needed)'
        : allowPaperFallback
          ? 'Paper Simulation Preview'
          : 'Live Binance Spot Wallet (Sync Required)',
    isLiveBalance,
    plannedOrderUsdt,
    maxCapUsdt,
    reserveVaultPct,
    currentFreeUsdt,
    totalEquityUsdt,
    vaultFloorUsdt,
    deployableUsdt,
    minRequiredFreeUsdt: effectiveRequiredFreeUsdt,
    shortfallUsdt,
    surplusUsdt,
    remainingFreeAfterTradeUsdt,
    maxAffordableTrades,
    guidance,
  };
}

/**
 * Calculates live Unrealized/Realized P&L, Break-Even lock status, and dynamic Trailing TP stop
 * for any tracked Live or Test Spot trade.
 */
export function computeLiveTradePnl(
  trade: LiveSpotTradeRecord,
  liveMarketPrice: number
): LiveTradePnlSnapshot {
  const entry = Math.max(0.000001, Number(trade.entryPrice) || 1);
  const isClosed = trade.status === 'CLOSED_PROFIT' || trade.status === 'CLOSED_SL';
  const livePrice =
    isClosed && trade.exitPrice && trade.exitPrice > 0
      ? trade.exitPrice
      : liveMarketPrice > 0
        ? liveMarketPrice
        : entry;

  const qty =
    trade.executedQty > 0 ? trade.executedQty : Number((trade.orderUsdt / entry).toFixed(6));
  const currentValueUsdt = Number((qty * livePrice).toFixed(2));
  const rawDiff =
    trade.side === 'BUY'
      ? (livePrice - entry) * qty
      : (entry - livePrice) * qty;
  const pnlUsdt = Number(rawDiff.toFixed(4));
  const pnlPct = Number((((livePrice - entry) / entry) * (trade.side === 'BUY' ? 100 : -100)).toFixed(2));

  const highestSeenPrice = Math.max(trade.highestSeenPrice || entry, livePrice, entry);
  const breakevenTrigger = entry + (trade.tp1Price - entry) * 0.55;
  const breakevenActive = trade.side === 'BUY' ? highestSeenPrice >= breakevenTrigger : false;
  const tp1Reached = trade.side === 'BUY' ? highestSeenPrice >= trade.tp1Price : false;
  const tp2Reached = trade.side === 'BUY' ? highestSeenPrice >= trade.tp2Price : false;
  const tp3Reached = trade.side === 'BUY' ? highestSeenPrice >= trade.tp3Price : false;
  const trailingActive = tp1Reached;

  const effectiveTrailPct = tp2Reached
    ? Math.max(0.8, Number((trade.trailingCallbackPct * 0.6).toFixed(2)))
    : trade.trailingCallbackPct;

  const activeTrailingStopPrice = trailingActive
    ? Number((highestSeenPrice * (1 - effectiveTrailPct / 100)).toFixed(entry >= 100 ? 2 : 4))
    : null;

  let activeStopPrice = trade.stopLossPrice;
  if (breakevenActive) {
    activeStopPrice = Math.max(activeStopPrice, trade.breakevenLockPrice);
  }
  if (activeTrailingStopPrice !== null) {
    activeStopPrice = Math.max(activeStopPrice, activeTrailingStopPrice);
  }

  const distanceToSlPct = Number((((livePrice - activeStopPrice) / livePrice) * 100).toFixed(2));
  const distanceToTp1Pct = Number((((trade.tp1Price - livePrice) / livePrice) * 100).toFixed(2));
  const distanceToTp2Pct = Number((((trade.tp2Price - livePrice) / livePrice) * 100).toFixed(2));

  let statusText = 'Active · Monitoring SL & TP1';
  if (trade.status === 'TEST_VALIDATED') {
    statusText = 'Binance Test Passed ($0 spend · Live Tracking Preview)';
  } else if (trade.status === 'PAPER_CHECKED') {
    statusText = 'Pre-Flight Simulated ($0 real spend)';
  } else if (trade.status === 'CLOSED_PROFIT') {
    statusText = 'Closed in Profit';
  } else if (trade.status === 'CLOSED_SL') {
    statusText = 'Closed at Stop-Loss Protection';
  } else if (tp3Reached) {
    statusText = `TP3 Reached · Tight Trailing (${effectiveTrailPct}%) Locking Runner`;
  } else if (tp2Reached) {
    statusText = `TP2 Hit (75% Booked) · Tight Trailing Stop Active (${effectiveTrailPct}%)`;
  } else if (tp1Reached) {
    statusText = `TP1 Hit (40% Booked) · Trailing TP Active (${effectiveTrailPct}%)`;
  } else if (breakevenActive) {
    statusText = 'Fee-Cleared Break-Even Locked (+0.30%) · Waiting for TP1';
  }

  return {
    livePrice,
    currentValueUsdt,
    pnlUsdt,
    pnlPct,
    highestSeenPrice,
    breakevenActive,
    tp1Reached,
    tp2Reached,
    tp3Reached,
    trailingActive,
    activeStopPrice,
    activeTrailingStopPrice,
    distanceToSlPct,
    distanceToTp1Pct,
    distanceToTp2Pct,
    statusText,
  };
}

/**
 * Generates the real-time transparent Bot Thought Stream showing exactly what the bot
 * is evaluating right now, why it picked the Top Gem, whether balance is sufficient,
 * and every conditional action it plans to execute next.
 */
export function buildBotThoughtStream(params: {
  rankedGems: RankedSpotGem[];
  selectedGem: RankedSpotGem | null;
  balance: SpotBalanceReadiness;
  executionMode: BinanceExecutionMode;
  liveStatus: BinanceLiveConnectionStatus | null;
  openTradesCount: number;
  nowIso?: string;
  realOnly?: boolean;
}): BotThoughtEntry[] {
  const nowIso = params.nowIso || new Date().toISOString();
  const thoughts: BotThoughtEntry[] = [];
  const eligibleCount = params.rankedGems.filter((g) => g.spotBuyEligible).length;
  const skippedDefensive = params.rankedGems.filter((g) => !g.spotBuyEligible);
  const topGem = params.selectedGem || params.rankedGems[0] || null;

  // 1. Live Universe Scan Thought
  thoughts.push({
    id: 'thought-scan',
    timestampIso: nowIso,
    stage: 'SCAN',
    severity: eligibleCount > 0 ? 'positive' : 'warning',
    title: `Scanned ${params.rankedGems.length} Binance Spot Pairs → ${eligibleCount} Spot-Buy Gems Qualified`,
    detail:
      skippedDefensive.length > 0
        ? `Filtered out ${skippedDefensive.map((s) => s.plan.pair).join(', ')} (${skippedDefensive[0]?.plan.side === 'SHORT_HEDGE' ? 'bearish distribution flow' : 'failed 7-layer shield'}) to protect capital in 1x Spot.`
        : 'All scanned Spot pairs show constructive momentum with positive risk-reward asymmetry.',
  });

  // 2. Gem Selection Thought
  if (topGem) {
    thoughts.push({
      id: 'thought-gem',
      timestampIso: nowIso,
      stage: 'GEM_PICK',
      severity: topGem.spotBuyEligible ? 'positive' : 'warning',
      title: `Selected #${topGem.rank} ${topGem.gemTier}: ${topGem.plan.pair} (Gem Score ${topGem.gemScore}/100)`,
      detail: `${topGem.whyGem} Entry near $${topGem.blueprint.entryPrice.toLocaleString('en-US', { maximumFractionDigits: 4 })} for ~${topGem.blueprint.estimatedQty} ${topGem.plan.symbol} ($${topGem.blueprint.orderUsdt.toFixed(2)}).`,
    });
  }

  // 3. Balance Sufficiency Thought
  thoughts.push({
    id: 'thought-balance',
    timestampIso: nowIso,
    stage: 'BALANCE',
    severity: params.balance.sufficient ? 'positive' : 'blocked',
    title: params.balance.sufficient
      ? `Balance Check Passed: $${params.balance.currentFreeUsdt.toFixed(2)} Free USDT (${params.balance.maxAffordableTrades} trade${params.balance.maxAffordableTrades === 1 ? '' : 's'} of $${params.balance.plannedOrderUsdt.toFixed(0)} possible)`
      : `Balance Check Alert: ${params.balance.verdictLabel}`,
    detail: params.balance.guidance,
  });

  // 4. Exact Profit, SL, TP1/TP2/TP3 & Trailing TP Plan Thought
  if (topGem) {
    const bp = topGem.blueprint;
    thoughts.push({
      id: 'thought-plan',
      timestampIso: nowIso,
      stage: 'PLAN',
      severity: 'info',
      title: `Next Profit & Trailing Plan for ${bp.pair}: Target +$${bp.blendedNetProfitUsdt.toFixed(2)} (+${bp.blendedNetProfitPct}%) vs Max Risk -$${bp.maxLossUsdt.toFixed(2)}`,
      detail: `Step 1: Place hard SL at $${bp.stopLossPrice.toFixed(bp.entryPrice >= 100 ? 2 : 4)} (-${bp.stopLossPct}%). Step 2: At $${bp.breakevenTriggerPrice.toFixed(bp.entryPrice >= 100 ? 2 : 4)}, lock SL to Fee-Cleared Break-Even (+0.30%). Step 3: Book 40% at TP1 ($${bp.tp1Price.toFixed(bp.entryPrice >= 100 ? 2 : 4)}, +$${bp.tp1ProfitUsdt.toFixed(2)}) and arm ${bp.trailingCallbackPct}% Trailing TP. Step 4: Book 35% at TP2 ($${bp.tp2Price.toFixed(bp.entryPrice >= 100 ? 2 : 4)}, +$${bp.tp2ProfitUsdt.toFixed(2)}) and tighten trail to ${bp.trailingTightCallbackPct}% for TP3 runner (+$${bp.tp3ProfitUsdt.toFixed(2)}).`,
    });
  }

  // 5. Execution & Connection State Thought
  const liveReady = Boolean(
    params.liveStatus?.connected &&
      params.liveStatus?.permissionsVerified &&
      params.liveStatus?.withdrawalsDisabled &&
      params.liveStatus?.serverLiveTradingEnabled
  );
  thoughts.push({
    id: 'thought-execution',
    timestampIso: nowIso,
    stage: 'EXECUTION',
    severity:
      params.executionMode === 'binance_live_spot' && liveReady
        ? 'positive'
        : params.liveStatus?.status === 'withdrawal_blocked'
          ? 'blocked'
          : 'info',
    title:
      params.executionMode === 'binance_live_spot' && liveReady
        ? `Live 1x Spot Execution Armed on ${params.liveStatus?.endpointHost} (${params.openTradesCount} tracked trade${params.openTradesCount === 1 ? '' : 's'})`
        : params.executionMode === 'binance_test_order'
          ? 'Running in Safe Binance Test Order Mode ($0 Real Spend)'
          : params.realOnly
            ? liveReady
              ? `Real Binance Account Connected (${params.openTradesCount} tracked trade${params.openTradesCount === 1 ? '' : 's'}) — Tap Switch to Live Spot 1x`
              : 'Awaiting Live Binance Spot Sync — Connect or Whitelist IP under Setup & Keys'
            : 'Waiting in Safe Paper Preview — Click Test Binance Connection in Step 3 to Arm Live Spot',
    detail:
      params.executionMode === 'binance_live_spot' && liveReady
        ? 'Withdrawals strictly OFF · 30% USDT Safety Vault locked · Every order requires explicit guardrail verification before hitting Binance.'
        : 'Before real USDT leaves your account, verify Spot-only API permissions (Withdrawals OFF), pass a $0 Binance Test Order, and confirm sufficient free USDT.',
  });

  return thoughts;
}

export interface BinanceMyTradeEntry {
  price: number;
  qty: number;
  quoteQty: number;
  isBuyer: boolean;
  time: number;
}

export interface HoldingCostBasisResult {
  avgEntryPrice: number;
  costBasisUsdt: number;
  entryTimeIso: string | null;
  source: 'binance_my_trades' | 'bot_ledger';
}

export interface ExchangeSellOrderBrief {
  orderId: number;
  type: string;
  price: number;
  stopPrice: number;
  origQty: number;
}

export interface EnrichedLiveSpotHolding {
  symbol: string;
  pair: string;
  freeQty: number;
  lockedQty: number;
  totalQty: number;
  livePrice: number;
  estimatedValueUsdt: number;
  hasOpenSellOrder: boolean;
  openSellOrderIds: number[];
  avgEntryPrice: number | null;
  entryTimeIso: string | null;
  entrySource: 'binance_my_trades' | 'bot_ledger' | null;
  costBasisUsdt: number | null;
  unrealizedPnlUsdt: number | null;
  unrealizedPnlPct: number | null;
  stopLossPrice: number | null;
  takeProfitPrice: number | null;
  distanceToSlPct: number | null;
  distanceToTpPct: number | null;
  riskAtSlUsdt: number | null;
  rewardAtTpUsdt: number | null;
  slToTpProgressPct: number | null;
  entryMarkerPct: number | null;
}

export interface OpenPositionsPnlSummary {
  openCount: number;
  protectedCount: number;
  unprotectedCount: number;
  totalCurrentValueUsdt: number;
  totalCostBasisUsdt: number | null;
  totalUnrealizedPnlUsdt: number | null;
  totalUnrealizedPnlPct: number | null;
  totalRiskAtSlUsdt: number | null;
  totalRewardAtTpUsdt: number | null;
}

/**
 * Computes real weighted-average Spot BUY entry price from chronological Binance `/api/v3/myTrades` fills.
 * Uses moving weighted-average cost basis (buys accumulate qty & cost; sells reduce qty at avg cost).
 */
export function computeBinanceHoldingCostBasis(
  trades: BinanceMyTradeEntry[],
  currentHeldQty: number
): HoldingCostBasisResult | null {
  if (!Array.isArray(trades) || trades.length === 0 || !(currentHeldQty > 0)) {
    return null;
  }

  const sorted = [...trades]
    .filter((t) => Number.isFinite(t.price) && t.price > 0 && Number.isFinite(t.qty) && t.qty > 0)
    .sort((a, b) => a.time - b.time);

  if (sorted.length === 0) return null;

  let runningQty = 0;
  let runningCost = 0;
  let lastOpenEntryTime: number | null = null;

  for (const t of sorted) {
    const quote = Number.isFinite(t.quoteQty) && t.quoteQty > 0 ? t.quoteQty : t.price * t.qty;
    if (t.isBuyer) {
      if (runningQty <= 1e-9) {
        lastOpenEntryTime = t.time;
      }
      runningQty += t.qty;
      runningCost += quote;
    } else if (runningQty > 0) {
      const avg = runningCost / runningQty;
      const soldQty = Math.min(runningQty, t.qty);
      runningQty = Math.max(0, runningQty - soldQty);
      runningCost = Math.max(0, runningQty * avg);
      if (runningQty <= 1e-9) {
        runningQty = 0;
        runningCost = 0;
        lastOpenEntryTime = null;
      }
    }
  }

  if (runningQty > 1e-9 && runningCost > 0) {
    const avgEntryPrice = runningCost / runningQty;
    return {
      avgEntryPrice: Number(avgEntryPrice.toFixed(avgEntryPrice >= 100 ? 4 : 6)),
      costBasisUsdt: Number((currentHeldQty * avgEntryPrice).toFixed(2)),
      entryTimeIso: lastOpenEntryTime ? new Date(lastOpenEntryTime).toISOString() : null,
      source: 'binance_my_trades',
    };
  }

  // Fallback: if recent history only had buys/sells whose net went flat due to an earlier transfer,
  // use the most recent BUY fill price if available.
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].isBuyer) {
      const avgEntryPrice = sorted[i].price;
      return {
        avgEntryPrice: Number(avgEntryPrice.toFixed(avgEntryPrice >= 100 ? 4 : 6)),
        costBasisUsdt: Number((currentHeldQty * avgEntryPrice).toFixed(2)),
        entryTimeIso: sorted[i].time ? new Date(sorted[i].time).toISOString() : null,
        source: 'binance_my_trades',
      };
    }
  }

  return null;
}

/**
 * Enriches a live Binance Spot holding with exact unrealized P&L, attached exchange SL/TP levels,
 * distance to SL/TP, projected risk/reward in USDT, and SL→TP visual progress bar percentage.
 */
export function enrichLiveSpotHoldingPnl(input: {
  symbol: string;
  pair: string;
  freeQty: number;
  lockedQty: number;
  totalQty: number;
  livePrice: number;
  avgEntryPrice?: number | null;
  entryTimeIso?: string | null;
  entrySource?: 'binance_my_trades' | 'bot_ledger' | null;
  openSellOrders: ExchangeSellOrderBrief[];
}): EnrichedLiveSpotHolding {
  const totalQty = Math.max(0, input.totalQty);
  const livePrice = Math.max(0, input.livePrice);
  const estimatedValueUsdt = Number((totalQty * livePrice).toFixed(2));

  const slOrder = input.openSellOrders.find(
    (o) =>
      o.type === 'STOP_LOSS_LIMIT' ||
      o.type === 'STOP_LOSS' ||
      (o.stopPrice > 0 && (livePrice <= 0 || o.stopPrice < livePrice))
  );
  const tpOrder = input.openSellOrders.find(
    (o) =>
      o.type === 'LIMIT_MAKER' ||
      (o.type === 'LIMIT' && o.price > 0 && (livePrice <= 0 || o.price >= livePrice))
  );

  const stopLossPrice = slOrder
    ? Number((slOrder.stopPrice > 0 ? slOrder.stopPrice : slOrder.price).toFixed(livePrice >= 100 ? 2 : 4))
    : null;
  const takeProfitPrice = tpOrder && tpOrder.price > 0
    ? Number(tpOrder.price.toFixed(livePrice >= 100 ? 2 : 4))
    : null;

  const avgEntryPrice =
    typeof input.avgEntryPrice === 'number' && Number.isFinite(input.avgEntryPrice) && input.avgEntryPrice > 0
      ? Number(input.avgEntryPrice.toFixed(input.avgEntryPrice >= 100 ? 2 : 4))
      : null;

  const costBasisUsdt = avgEntryPrice !== null ? Number((totalQty * avgEntryPrice).toFixed(2)) : null;
  const unrealizedPnlUsdt =
    costBasisUsdt !== null ? Number((estimatedValueUsdt - costBasisUsdt).toFixed(2)) : null;
  const unrealizedPnlPct =
    avgEntryPrice !== null && livePrice > 0
      ? Number((((livePrice - avgEntryPrice) / avgEntryPrice) * 100).toFixed(2))
      : null;

  const distanceToSlPct =
    stopLossPrice !== null && livePrice > 0
      ? Number((((stopLossPrice - livePrice) / livePrice) * 100).toFixed(2))
      : null;
  const distanceToTpPct =
    takeProfitPrice !== null && livePrice > 0
      ? Number((((takeProfitPrice - livePrice) / livePrice) * 100).toFixed(2))
      : null;

  const refEntry = avgEntryPrice ?? livePrice;
  const protectedQty = slOrder?.origQty && slOrder.origQty > 0 ? Math.min(totalQty, slOrder.origQty) : totalQty;
  const riskAtSlUsdt =
    stopLossPrice !== null && refEntry > 0
      ? Number(((stopLossPrice - refEntry) * protectedQty).toFixed(2))
      : null;
  const rewardAtTpUsdt =
    takeProfitPrice !== null && refEntry > 0
      ? Number(((takeProfitPrice - refEntry) * protectedQty).toFixed(2))
      : null;

  let slToTpProgressPct: number | null = null;
  let entryMarkerPct: number | null = null;
  if (stopLossPrice !== null && takeProfitPrice !== null && takeProfitPrice > stopLossPrice && livePrice > 0) {
    const span = takeProfitPrice - stopLossPrice;
    slToTpProgressPct = Number(
      Math.min(100, Math.max(0, ((livePrice - stopLossPrice) / span) * 100)).toFixed(1)
    );
    if (avgEntryPrice !== null) {
      entryMarkerPct = Number(
        Math.min(100, Math.max(0, ((avgEntryPrice - stopLossPrice) / span) * 100)).toFixed(1)
      );
    }
  }

  return {
    symbol: input.symbol,
    pair: input.pair,
    freeQty: Number(input.freeQty.toFixed(6)),
    lockedQty: Number(input.lockedQty.toFixed(6)),
    totalQty: Number(totalQty.toFixed(6)),
    livePrice,
    estimatedValueUsdt,
    hasOpenSellOrder: input.openSellOrders.length > 0,
    openSellOrderIds: input.openSellOrders.map((o) => o.orderId),
    avgEntryPrice,
    entryTimeIso: input.entryTimeIso ?? null,
    entrySource: avgEntryPrice !== null ? (input.entrySource ?? null) : null,
    costBasisUsdt,
    unrealizedPnlUsdt,
    unrealizedPnlPct,
    stopLossPrice,
    takeProfitPrice,
    distanceToSlPct,
    distanceToTpPct,
    riskAtSlUsdt,
    rewardAtTpUsdt,
    slToTpProgressPct,
    entryMarkerPct,
  };
}

/**
 * Aggregates live Unrealized P&L, Cost Basis, SL risk, and TP target across all open Spot holdings.
 */
export function summarizeOpenPositionsPnl(
  holdings: EnrichedLiveSpotHolding[]
): OpenPositionsPnlSummary {
  const openCount = holdings.length;
  const protectedCount = holdings.filter((h) => h.hasOpenSellOrder).length;
  const unprotectedCount = Math.max(0, openCount - protectedCount);
  const totalCurrentValueUsdt = Number(
    holdings.reduce((sum, h) => sum + h.estimatedValueUsdt, 0).toFixed(2)
  );

  const withCost = holdings.filter(
    (h) => h.costBasisUsdt !== null && h.unrealizedPnlUsdt !== null
  );
  const totalCostBasisUsdt =
    withCost.length > 0
      ? Number(withCost.reduce((sum, h) => sum + (h.costBasisUsdt ?? 0), 0).toFixed(2))
      : null;
  const totalUnrealizedPnlUsdt =
    withCost.length > 0
      ? Number(withCost.reduce((sum, h) => sum + (h.unrealizedPnlUsdt ?? 0), 0).toFixed(2))
      : null;
  const totalUnrealizedPnlPct =
    totalCostBasisUsdt !== null && totalCostBasisUsdt > 0 && totalUnrealizedPnlUsdt !== null
      ? Number(((totalUnrealizedPnlUsdt / totalCostBasisUsdt) * 100).toFixed(2))
      : null;

  const withSl = holdings.filter((h) => h.riskAtSlUsdt !== null);
  const totalRiskAtSlUsdt =
    withSl.length > 0
      ? Number(withSl.reduce((sum, h) => sum + (h.riskAtSlUsdt ?? 0), 0).toFixed(2))
      : null;

  const withTp = holdings.filter((h) => h.rewardAtTpUsdt !== null);
  const totalRewardAtTpUsdt =
    withTp.length > 0
      ? Number(withTp.reduce((sum, h) => sum + (h.rewardAtTpUsdt ?? 0), 0).toFixed(2))
      : null;

  return {
    openCount,
    protectedCount,
    unprotectedCount,
    totalCurrentValueUsdt,
    totalCostBasisUsdt,
    totalUnrealizedPnlUsdt,
    totalUnrealizedPnlPct,
    totalRiskAtSlUsdt,
    totalRewardAtTpUsdt,
  };
}

/**
 * Re-prices a previously verified Spot holding snapshot using fresh public Binance ticker prices
 * so real-time P&L, distance to SL/TP, and the SL→TP bar stay accurate even if authenticated
 * account polling is briefly paused due to cloud IP rotation.
 */
export function repriceCachedSpotHoldings(
  holdings: EnrichedLiveSpotHolding[],
  livePrices: Record<string, number>
): EnrichedLiveSpotHolding[] {
  if (!Array.isArray(holdings) || holdings.length === 0) return [];
  return holdings.map((h) => {
    const freshPrice = livePrices[h.symbol];
    const livePrice =
      typeof freshPrice === 'number' && Number.isFinite(freshPrice) && freshPrice > 0
        ? freshPrice
        : h.livePrice;

    const estimatedValueUsdt = Number((h.totalQty * livePrice).toFixed(2));
    const unrealizedPnlUsdt =
      h.costBasisUsdt !== null ? Number((estimatedValueUsdt - h.costBasisUsdt).toFixed(2)) : null;
    const unrealizedPnlPct =
      h.avgEntryPrice !== null && h.avgEntryPrice > 0 && livePrice > 0
        ? Number((((livePrice - h.avgEntryPrice) / h.avgEntryPrice) * 100).toFixed(2))
        : h.unrealizedPnlPct;

    const distanceToSlPct =
      h.stopLossPrice !== null && livePrice > 0
        ? Number((((h.stopLossPrice - livePrice) / livePrice) * 100).toFixed(2))
        : h.distanceToSlPct;
    const distanceToTpPct =
      h.takeProfitPrice !== null && livePrice > 0
        ? Number((((h.takeProfitPrice - livePrice) / livePrice) * 100).toFixed(2))
        : h.distanceToTpPct;

    let slToTpProgressPct = h.slToTpProgressPct;
    let entryMarkerPct = h.entryMarkerPct;
    if (
      h.stopLossPrice !== null &&
      h.takeProfitPrice !== null &&
      h.takeProfitPrice > h.stopLossPrice &&
      livePrice > 0
    ) {
      const span = h.takeProfitPrice - h.stopLossPrice;
      slToTpProgressPct = Number(
        Math.min(100, Math.max(0, ((livePrice - h.stopLossPrice) / span) * 100)).toFixed(1)
      );
      if (h.avgEntryPrice !== null) {
        entryMarkerPct = Number(
          Math.min(100, Math.max(0, ((h.avgEntryPrice - h.stopLossPrice) / span) * 100)).toFixed(1)
        );
      }
    }

    return {
      ...h,
      livePrice,
      estimatedValueUsdt,
      unrealizedPnlUsdt,
      unrealizedPnlPct,
      distanceToSlPct,
      distanceToTpPct,
      slToTpProgressPct,
      entryMarkerPct,
    };
  });
}

/**
 * Fallback helper: reconstructs open Spot holdings from locally recorded `binance_live_spot` trades
 * when the exchange snapshot isn't available yet (e.g. pending IP re-whitelist).
 */
export function buildFallbackHoldingsFromLedger(
  liveTrades: LiveSpotTradeRecord[],
  livePrices: Record<string, number>
): EnrichedLiveSpotHolding[] {
  if (!Array.isArray(liveTrades) || liveTrades.length === 0) return [];
  const openLive = liveTrades.filter(
    (t) =>
      t.executionMode === 'binance_live_spot' &&
      (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING') &&
      t.executedQty > 0
  );
  if (openLive.length === 0) return [];

  const grouped = new Map<string, LiveSpotTradeRecord[]>();
  for (const t of openLive) {
    const arr = grouped.get(t.symbol) ?? [];
    arr.push(t);
    grouped.set(t.symbol, arr);
  }

  const out: EnrichedLiveSpotHolding[] = [];
  for (const [sym, trades] of grouped.entries()) {
    const totalQty = trades.reduce((sum, t) => sum + (t.remainingQty ?? t.executedQty), 0);
    const totalCost = trades.reduce(
      (sum, t) => sum + (t.remainingQty ?? t.executedQty) * t.entryPrice,
      0
    );
    const avgEntryPrice = totalQty > 0 ? totalCost / totalQty : trades[0].entryPrice;
    const latest = trades[0];
    const freshPrice = livePrices[sym];
    const livePrice =
      typeof freshPrice === 'number' && Number.isFinite(freshPrice) && freshPrice > 0
        ? freshPrice
        : avgEntryPrice;

    const baseOrderId = Number(latest.ocoOrderListId ?? latest.orderId ?? 0) || 0;
    const fakeSellOrders: ExchangeSellOrderBrief[] = [];
    if (latest.stopLossPrice > 0) {
      fakeSellOrders.push({
        orderId: baseOrderId,
        type: 'STOP_LOSS_LIMIT',
        price: latest.stopLossPrice,
        stopPrice: latest.stopLossPrice,
        origQty: totalQty,
      });
    }
    if (latest.tp2Price > 0 || latest.tp1Price > 0) {
      fakeSellOrders.push({
        orderId: baseOrderId + 1,
        type: 'LIMIT_MAKER',
        price: latest.tp2Price > 0 ? latest.tp2Price : latest.tp1Price,
        stopPrice: 0,
        origQty: totalQty,
      });
    }

    out.push(
      enrichLiveSpotHoldingPnl({
        symbol: sym,
        pair: `${sym}/USDT`,
        freeQty: latest.ocoOrderListId ? 0 : totalQty,
        lockedQty: latest.ocoOrderListId ? totalQty : 0,
        totalQty,
        livePrice,
        avgEntryPrice,
        entryTimeIso: latest.executedAtIso,
        entrySource: 'bot_ledger',
        openSellOrders: fakeSellOrders,
      })
    );
  }
  return out;
}

export const STALE_LIVE_SNAPSHOT_MAX_AGE_MS = 5 * 60 * 1000;

/**
 * Returns true if a cached Spot snapshot is missing, invalid, or older than maxAgeMs (default 5 min)
 * so stale trades that may already be closed on Binance are automatically purged.
 */
export function isLiveSnapshotExpired(
  capturedAtIso: string | null | undefined,
  nowMs: number = Date.now(),
  maxAgeMs: number = STALE_LIVE_SNAPSHOT_MAX_AGE_MS
): boolean {
  if (!capturedAtIso) return true;
  const parsedMs = Date.parse(capturedAtIso);
  if (!Number.isFinite(parsedMs)) return true;
  return nowMs - parsedMs >= maxAgeMs;
}

export type SpotBotRuntimeState = 'running_live' | 'paused_disconnected' | 'stopped';

export interface SpotBotRuntimeStatus {
  state: SpotBotRuntimeState;
  isLiveConnected: boolean;
  bannerLabel: string;
  stoppedCardLabel: string;
  globalStripLabel: string;
  watcherHint: string;
  snapshotAgeMinutes: number | null;
  snapshotAgeLabel: string | null;
  isSnapshotStale: boolean;
}

/**
 * Formats an elapsed snapshot age in minutes into a concise human-readable label.
 */
export function formatSnapshotAgeLabel(ageMinutes: number | null): string | null {
  if (ageMinutes === null || !Number.isFinite(ageMinutes) || ageMinutes < 0) {
    return null;
  }
  const rounded = Math.floor(ageMinutes);
  if (rounded < 1) return 'just now';
  if (rounded < 60) return `${rounded}m ago`;
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours}h ${mins}m ago` : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h ago` : `${days}d ago`;
}

/**
 * Resolves the honest runtime status of the Real Spot Bot by combining the persisted
 * Start/Stop lifecycle flag with real-time Binance API connectivity. Prevents showing
 * "Running" / "Active Monitoring" when Binance API is disconnected (e.g. IP rotation -2015).
 */
export function resolveSpotBotRuntimeStatus(params: {
  isActive: boolean;
  lastStoppedAtIso?: string | null;
  liveStatus: BinanceLiveConnectionStatus | null;
  snapshotCapturedAtIso?: string | null;
  nowMs?: number;
}): SpotBotRuntimeStatus {
  const { isActive, lastStoppedAtIso, liveStatus, snapshotCapturedAtIso } = params;
  const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const isLiveConnected = Boolean(liveStatus?.connected);
  const isArmed = Boolean(
    liveStatus?.connected &&
      liveStatus?.permissionsVerified &&
      liveStatus?.withdrawalsDisabled &&
      liveStatus?.serverLiveTradingEnabled
  );

  let snapshotAgeMinutes: number | null = null;
  if (snapshotCapturedAtIso) {
    const parsedMs = Date.parse(snapshotCapturedAtIso);
    if (Number.isFinite(parsedMs) && nowMs >= parsedMs) {
      snapshotAgeMinutes = Math.max(0, (nowMs - parsedMs) / 60_000);
    }
  }
  const snapshotAgeLabel = formatSnapshotAgeLabel(snapshotAgeMinutes);
  const isSnapshotStale = !isLiveConnected && (snapshotAgeMinutes === null || snapshotAgeMinutes >= 5);

  if (!isActive) {
    return {
      state: 'stopped',
      isLiveConnected,
      bannerLabel: 'Bot Stopped · Standby',
      stoppedCardLabel: lastStoppedAtIso ? formatTradeDateTime(lastStoppedAtIso) : 'Not stopped yet',
      globalStripLabel: lastStoppedAtIso ? formatTradeDateTime(lastStoppedAtIso) : 'Not stopped yet',
      watcherHint: 'Press Start Spot Bot above to run Auto-Entry · Manual Buy/OCO/Sell works anytime.',
      snapshotAgeMinutes,
      snapshotAgeLabel,
      isSnapshotStale,
    };
  }

  if (!isLiveConnected) {
    const ipHint = liveStatus?.outboundIp
      ? `Add IP ${liveStatus.outboundIp} on Binance to resume.`
      : 'Update Binance API Trusted IP to resume.';
    return {
      state: 'paused_disconnected',
      isLiveConnected: false,
      bannerLabel: 'Bot Paused · Binance API Disconnected',
      stoppedCardLabel: 'Paused · Binance Sync Needed',
      globalStripLabel: 'Paused (Binance Sync Needed)',
      watcherHint: `Watcher paused — Binance API disconnected (0 orders sent). ${ipHint}`,
      snapshotAgeMinutes,
      snapshotAgeLabel,
      isSnapshotStale,
    };
  }

  return {
    state: 'running_live',
    isLiveConnected: true,
    bannerLabel: isArmed
      ? 'Bot Running · Live Binance Connected'
      : 'Bot Started · Connected (Read-Only / Test)',
    stoppedCardLabel: 'Currently Running',
    globalStripLabel: 'Running Live',
    watcherHint: isArmed
      ? 'Live watcher active (15s loop) · Manual Buy/OCO/Sell also available below.'
      : 'Connected to Binance · Enable Spot Trading permission or switch to Live Spot 1x to execute orders.',
    snapshotAgeMinutes,
    snapshotAgeLabel,
    isSnapshotStale: false,
  };
}



