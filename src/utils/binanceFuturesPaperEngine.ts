import {
  DEFAULT_FUTURES_SCALP_CONFIG,
  createPullbackSniperOrder,
  evaluateOpenFuturesScalpManagement,
  evaluatePullbackSniperOrder,
  resolveFuturesEffectiveMaxPositions,
  resolveFuturesEntryFilterThresholds,
  roundPrice,
  sanitizeFuturesScalpConfig,
  selectFuturesEntryCandidates,
  type FuturesDirection,
  type FuturesScalpConfig,
  type FuturesScalpSetup,
  type OpenFuturesPosition,
  type PendingPullbackSniperOrder,
  type PumpCrashAlert,
} from './binanceFuturesScalper.ts';
import {
  buildBotLearningBrain,
  evaluateEntryWithLearning,
} from './botLearningEngine.ts';
import { normalizePaperFuturesToPnlRecords } from './botPnlAnalytics.ts';
import { buildRallyTradeRemark, isRallySelectedTrade } from './rallyHunterEngine.ts';
import { sanitizePaperAccountSize } from './paperAccountSize.ts';
import { resolveRealFeeClearedBeFrac } from './realBotParityGuards.ts';

export const PAPER_FUTURES_WARMUP_TICKS = 3;

export const FUTURES_PAPER_STARTING_EQUITY = 10000;
export const FUTURES_TAKER_FEE_RATE = 0.0005; // 0.05% Binance non-VIP USDT-M Taker fee
export const FUTURES_MAKER_FEE_RATE = 0.0002; // 0.02% Binance USDT-M Maker Limit fee (60% lower!)

export interface PaperFuturesPosition extends OpenFuturesPosition {
  id: string;
  marginUsdt: number;
  notionalUsdt: number;
  openFeeUsdt: number;
  targetTpPrice: number;
  peakFavorablePrice: number;
  trailingArmed: boolean;
  partialTp1Taken: boolean;
  setupScore: number;
  setupLabel: string;
  rallySelected?: boolean;
  selectionRemark?: string;
  openedAtIso: string;
  lastUpdatedIso: string;
}

export interface PaperFuturesClosedTrade {
  id: string;
  pair: string;
  symbol: string;
  direction: FuturesDirection;
  leverage: number;
  marginUsdt: number;
  notionalUsdt: number;
  qty: number;
  entryPrice: number;
  exitPrice: number;
  grossPnlUsdt: number;
  feesUsdt: number;
  netPnlUsdt: number;
  roePct: number;
  exitReason: string;
  breakEvenSaved: boolean;
  rallySelected?: boolean;
  selectionRemark?: string;
  openedAtIso: string;
  closedAtIso: string;
}

export interface PaperFuturesEvent {
  id: string;
  timestampIso: string;
  kind: 'OPEN' | 'BE_LOCK' | 'TRAIL' | 'BOOK_PROFIT' | 'HARD_SL' | 'BREAKER' | 'SIM' | 'SNIPER' | 'RADAR' | 'BRAIN';
  pair: string;
  title: string;
  detail: string;
}

export interface PaperFuturesState {
  walletBalanceUsdt: number; // Free virtual margin available
  startingEquityUsdt: number;
  config: FuturesScalpConfig;
  isRunning: boolean;
  warmupTicksRemaining: number; // Market-trend analysis warmup ticks after clicking Start (no instant blind entry)
  cycleCount: number;
  consecutiveLosses: number;
  circuitBreakerTripped: boolean;
  dailyRealizedPnlUsdt: number;
  positions: PaperFuturesPosition[];
  pendingSnipers: PendingPullbackSniperOrder[];
  closedTrades: PaperFuturesClosedTrade[];
  events: PaperFuturesEvent[];
  lastTradeClosedAtByPair: Record<string, string>;
}

export interface PaperFuturesMetrics {
  totalEquityUsdt: number;
  freeMarginUsdt: number;
  allocatedMarginUsdt: number;
  openUnrealizedPnlUsdt: number;
  netPnlUsdt: number;
  netReturnPct: number;
  winCount: number;
  lossCount: number;
  winRatePct: number;
  totalFeesPaidUsdt: number;
  profitFactor: number;
  bestScalpNetUsdt: number;
  breakEvenProtectedCount: number;
}

export function createInitialFuturesPaperState(
  customConfig?: Partial<FuturesScalpConfig>,
  startingEquityUsdt?: number
): PaperFuturesState {
  const safeStarting = sanitizePaperAccountSize(
    startingEquityUsdt,
    FUTURES_PAPER_STARTING_EQUITY
  );
  return {
    walletBalanceUsdt: safeStarting,
    startingEquityUsdt: safeStarting,
    config: sanitizeFuturesScalpConfig(customConfig || DEFAULT_FUTURES_SCALP_CONFIG, {
      maxPositionsCap: 8,
    }),
    isRunning: false,
    warmupTicksRemaining: 0,
    cycleCount: 0,
    consecutiveLosses: 0,
    circuitBreakerTripped: false,
    dailyRealizedPnlUsdt: 0,
    positions: [],
    pendingSnipers: [],
    closedTrades: [],
    events: [],
    lastTradeClosedAtByPair: {},
  };
}

export function startPaperFuturesAutopilot(
  state: PaperFuturesState,
  warmupTicks: number = PAPER_FUTURES_WARMUP_TICKS
): PaperFuturesState {
  return {
    ...state,
    isRunning: true,
    circuitBreakerTripped: false,
    pendingSnipers: [],
    warmupTicksRemaining: Math.max(0, Math.round(warmupTicks)),
  };
}

function makeEvent(
  kind: PaperFuturesEvent['kind'],
  pair: string,
  title: string,
  detail: string,
  timestampIso: string
): PaperFuturesEvent {
  return {
    id: `fpe-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestampIso,
    kind,
    pair,
    title,
    detail,
  };
}

function appendEvent(events: PaperFuturesEvent[], next: PaperFuturesEvent): PaperFuturesEvent[] {
  return [next, ...events].slice(0, 60);
}

function computeUnrealizedPnl(
  direction: FuturesDirection,
  entryPrice: number,
  markPrice: number,
  qty: number
): number {
  const diff = direction === 'LONG' ? markPrice - entryPrice : entryPrice - markPrice;
  return Number((diff * qty).toFixed(4));
}

function computeIsolatedLiquidation(
  direction: FuturesDirection,
  entryPrice: number,
  leverage: number
): number {
  const liqBuffer = Math.max(0.08, 0.92 / Math.max(1, leverage));
  return roundPrice(
    direction === 'LONG' ? entryPrice * (1 - liqBuffer) : entryPrice * (1 + liqBuffer)
  );
}

export function openPaperFuturesPosition(
  state: PaperFuturesState,
  setup: FuturesScalpSetup,
  nowIso: string = new Date().toISOString(),
  options?: { bypassCooldown?: boolean; bypassBreaker?: boolean; marginOverrideUsdt?: number }
): { nextState: PaperFuturesState; opened: boolean; reason?: string } {
  const config = sanitizeFuturesScalpConfig(state.config, { maxPositionsCap: 8 });
  const totalPaperWallet =
    state.walletBalanceUsdt + state.positions.reduce((s, p) => s + (Number(p.marginUsdt) || 0), 0);
  const resolvedMaxSlots = resolveFuturesEffectiveMaxPositions({
    config,
    walletBalanceUsdt: totalPaperWallet,
    freeMarginUsdt: state.walletBalanceUsdt,
    isPaper: true,
  }).effectiveMaxPositions;
  if (!options?.bypassBreaker && state.circuitBreakerTripped) {
    return {
      nextState: state,
      opened: false,
      reason: 'Daily loss circuit breaker tripped — reset or resume manually.',
    };
  }
  if (state.positions.length >= resolvedMaxSlots) {
    return {
      nextState: state,
      opened: false,
      reason: `Max ${resolvedMaxSlots}${config.maxPositionsMode === 'auto' ? ' (Auto Optimum)' : ''} concurrent paper scalps reached.`,
    };
  }
  if (state.positions.some((p) => p.pair === setup.pair)) {
    return {
      nextState: state,
      opened: false,
      reason: `${setup.pair} paper scalp already open.`,
    };
  }

  const lastClosedIso = state.lastTradeClosedAtByPair[setup.pair];
  if (!options?.bypassCooldown && lastClosedIso) {
    const elapsedSec = (Date.parse(nowIso) - Date.parse(lastClosedIso)) / 1000;
    if (Number.isFinite(elapsedSec) && elapsedSec >= 0 && elapsedSec < config.cooldownSec) {
      return {
        nextState: state,
        opened: false,
        reason: `Cooldown active on ${setup.pair} (${Math.ceil(config.cooldownSec - elapsedSec)}s left).`,
      };
    }
  }

  const rawMarginOverride = Number(options?.marginOverrideUsdt);
  const marginUsdt =
    Number.isFinite(rawMarginOverride) && rawMarginOverride >= 5
      ? Number(Math.min(config.marginPerTradeUsdt, rawMarginOverride).toFixed(2))
      : config.marginPerTradeUsdt;
  const leverage = config.leverage;
  const entryPrice = setup.markPrice > 0 ? setup.markPrice : setup.entryPrice;
  if (entryPrice <= 0) {
    return { nextState: state, opened: false, reason: 'Invalid mark price.' };
  }

  const notionalUsdt = Number((marginUsdt * leverage).toFixed(2));
  const entryFeeRate = config.makerLimitEntryEnabled
    ? FUTURES_MAKER_FEE_RATE
    : FUTURES_TAKER_FEE_RATE;
  const openFeeUsdt = Number((notionalUsdt * entryFeeRate).toFixed(4));
  if (state.walletBalanceUsdt < marginUsdt + openFeeUsdt) {
    return {
      nextState: state,
      opened: false,
      reason: 'Insufficient virtual USDT margin in Paper Futures wallet.',
    };
  }

  const isTopTraderSwing = config.strategyMode === 'top_trader_swing';
  const highAcc = config.highAccuracySwingMode !== false || isTopTraderSwing;
  const qty = Number((notionalUsdt / entryPrice).toFixed(6));
  const beFrac = resolveRealFeeClearedBeFrac({
    strategyMode: config.strategyMode,
    highAccuracy: highAcc,
  });
  const feeClearedStop = roundPrice(
    setup.direction === 'LONG' ? entryPrice * (1 + beFrac) : entryPrice * (1 - beFrac)
  );
  const defaultSlFrac = isTopTraderSwing ? 0.024 : highAcc ? 0.0095 : 0.0048;
  const defaultTpFrac = isTopTraderSwing ? 0.068 : highAcc ? 0.0245 : 0.0125;
  const hasValidSetupSl =
    setup.stopLossPrice > 0 &&
    (setup.direction === 'LONG'
      ? setup.stopLossPrice < entryPrice
      : setup.stopLossPrice > entryPrice);
  const stopLossPrice = hasValidSetupSl
    ? roundPrice(setup.stopLossPrice)
    : roundPrice(
        setup.direction === 'LONG'
          ? entryPrice * (1 - defaultSlFrac)
          : entryPrice * (1 + defaultSlFrac)
      );
  const targetTpPrice =
    setup.takeProfit2Price > 0
      ? setup.takeProfit2Price
      : roundPrice(
          setup.direction === 'LONG'
            ? entryPrice * (1 + defaultTpFrac)
            : entryPrice * (1 - defaultTpFrac)
        );

  const isRallyPicked = isRallySelectedTrade({
    strategyMode: state.config.strategyMode,
    sourceTag: setup.sourceTag,
    setupLabel: setup.setupLabel,
  });
  const rallyMeta = isRallyPicked
    ? buildRallyTradeRemark({
        market: 'futures',
        direction: setup.direction,
        setupLabel: setup.setupLabel,
      })
    : null;

  const pos: PaperFuturesPosition = {
    id: `fp-pos-${setup.pair}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    symbol: setup.symbol,
    pair: setup.pair,
    direction: setup.direction,
    positionAmt: qty,
    entryPrice,
    markPrice: entryPrice,
    unrealizedPnlUsdt: 0,
    roePct: 0,
    isolatedMarginUsdt: marginUsdt,
    marginUsdt,
    notionalUsdt,
    openFeeUsdt,
    leverage,
    liquidationPrice: computeIsolatedLiquidation(setup.direction, entryPrice, leverage),
    breakEvenLocked: false,
    breakEvenStopPrice: feeClearedStop,
    activeStopLossPrice: stopLossPrice,
    activeTakeProfitPrice: targetTpPrice,
    targetTpPrice,
    peakFavorablePrice: entryPrice,
    trailingArmed: false,
    partialTp1Taken: false,
    setupScore: setup.scalpScore,
    setupLabel: setup.setupLabel,
    rallySelected: isRallyPicked,
    selectionRemark: rallyMeta?.remarkLine,
    openedAtIso: nowIso,
    lastUpdatedIso: nowIso,
  };

  const nextState: PaperFuturesState = {
    ...state,
    walletBalanceUsdt: Number((state.walletBalanceUsdt - marginUsdt - openFeeUsdt).toFixed(4)),
    positions: [pos, ...state.positions],
    events: appendEvent(
      state.events,
      makeEvent(
        'OPEN',
        setup.pair,
        `PAPER ${setup.direction} ${leverage}x Isolated Opened · ${setup.pair}`,
        `Virtual $${marginUsdt} margin ($${notionalUsdt} notional) @ ${roundPrice(entryPrice)} · Tight SL ${stopLossPrice} · Target TP ${targetTpPrice}.`,
        nowIso
      )
    ),
  };

  return { nextState, opened: true };
}

function settlePaperClose(
  state: PaperFuturesState,
  pos: PaperFuturesPosition,
  exitPrice: number,
  exitReason: string,
  eventKind: PaperFuturesEvent['kind'],
  nowIso: string
): PaperFuturesState {
  const safeExit = exitPrice > 0 ? exitPrice : pos.markPrice;
  const grossPnlUsdt = computeUnrealizedPnl(pos.direction, pos.entryPrice, safeExit, pos.positionAmt);
  const exitFeeUsdt = Number((pos.positionAmt * safeExit * FUTURES_TAKER_FEE_RATE).toFixed(4));
  const totalFeesUsdt = Number((pos.openFeeUsdt + exitFeeUsdt).toFixed(4));
  const netPnlUsdt = Number((grossPnlUsdt - totalFeesUsdt).toFixed(4));
  const roePct =
    pos.marginUsdt > 0 ? Number(((netPnlUsdt / pos.marginUsdt) * 100).toFixed(2)) : 0;

  // Wallet already had (marginUsdt + openFeeUsdt) deducted when opened;
  // returning marginUsdt + grossPnlUsdt - exitFeeUsdt yields exact net equity accounting.
  const returnedMarginAndPnl = Math.max(
    0,
    pos.marginUsdt + grossPnlUsdt - exitFeeUsdt
  );
  const nextWalletBalance = Number(
    (state.walletBalanceUsdt + returnedMarginAndPnl).toFixed(4)
  );
  const nextDailyRealized = Number((state.dailyRealizedPnlUsdt + netPnlUsdt).toFixed(4));
  const isLoss = netPnlUsdt < 0;
  const nextConsecutiveLosses = isLoss ? state.consecutiveLosses + 1 : 0;

  const dailyLossCapUsdt =
    Math.max(10, state.startingEquityUsdt) * (state.config.dailyMaxLossPct / 100);
  const shouldTripBreaker =
    nextConsecutiveLosses >= state.config.maxConsecutiveSlHalt ||
    nextDailyRealized <= -dailyLossCapUsdt;

  const closedTrade: PaperFuturesClosedTrade = {
    id: `fp-close-${pos.pair}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pair: pos.pair,
    symbol: pos.symbol,
    direction: pos.direction,
    leverage: pos.leverage,
    marginUsdt: pos.marginUsdt,
    notionalUsdt: pos.notionalUsdt,
    qty: pos.positionAmt,
    entryPrice: pos.entryPrice,
    exitPrice: safeExit,
    grossPnlUsdt,
    feesUsdt: totalFeesUsdt,
    netPnlUsdt,
    roePct,
    exitReason,
    breakEvenSaved: pos.breakEvenLocked && netPnlUsdt >= 0 && eventKind === 'BE_LOCK',
    rallySelected: Boolean(pos.rallySelected),
    selectionRemark: pos.selectionRemark,
    openedAtIso: pos.openedAtIso,
    closedAtIso: nowIso,
  };

  let nextEvents = appendEvent(
    state.events,
    makeEvent(
      eventKind,
      pos.pair,
      `${exitReason} · ${pos.pair} (${netPnlUsdt >= 0 ? '+' : '-'}$${Math.abs(netPnlUsdt).toFixed(3)})`,
      `${pos.direction} ${pos.leverage}x: Entry ${roundPrice(pos.entryPrice)} → Exit ${roundPrice(safeExit)} · Net ${netPnlUsdt >= 0 ? '+' : '-'}$${Math.abs(netPnlUsdt).toFixed(3)} (${roePct >= 0 ? '+' : ''}${roePct.toFixed(2)}% ROE after $${totalFeesUsdt.toFixed(3)} fees).`,
      nowIso
    )
  );

  if (shouldTripBreaker && !state.circuitBreakerTripped) {
    nextEvents = appendEvent(
      nextEvents,
      makeEvent(
        'BREAKER',
        pos.pair,
        `Daily Circuit Breaker Triggered (${nextConsecutiveLosses}/${state.config.maxConsecutiveSlHalt} SL)`,
        `Paper Futures auto-entry halted cleanly to protect capital at -$${Math.abs(Math.min(0, nextDailyRealized)).toFixed(2)} daily net P&L.`,
        nowIso
      )
    );
  }

  return {
    ...state,
    walletBalanceUsdt: nextWalletBalance,
    dailyRealizedPnlUsdt: nextDailyRealized,
    consecutiveLosses: nextConsecutiveLosses,
    circuitBreakerTripped: state.circuitBreakerTripped || shouldTripBreaker,
    isRunning: shouldTripBreaker ? false : state.isRunning,
    positions: state.positions.filter((p) => p.id !== pos.id),
    closedTrades: [closedTrade, ...state.closedTrades].slice(0, 80),
    events: nextEvents,
    lastTradeClosedAtByPair: {
      ...state.lastTradeClosedAtByPair,
      [pos.pair]: nowIso,
    },
  };
}

function settlePaperPartialClose(
  state: PaperFuturesState,
  pos: PaperFuturesPosition,
  exitPrice: number,
  fraction: number,
  newStopPrice: number,
  newPeakPrice: number,
  reason: string,
  nowIso: string
): { nextState: PaperFuturesState; remainingPos: PaperFuturesPosition } {
  const safeExit = exitPrice > 0 ? exitPrice : pos.markPrice;
  const closeQty = Number((pos.positionAmt * fraction).toFixed(6));
  const remQty = Math.max(0.000001, Number((pos.positionAmt - closeQty).toFixed(6)));
  const closeMargin = Number((pos.marginUsdt * fraction).toFixed(4));
  const remMargin = Math.max(0.5, Number((pos.marginUsdt - closeMargin).toFixed(4)));
  const closeOpenFee = Number((pos.openFeeUsdt * fraction).toFixed(4));
  const remOpenFee = Math.max(0, Number((pos.openFeeUsdt - closeOpenFee).toFixed(4)));
  const closeNotional = Number((pos.notionalUsdt * fraction).toFixed(2));
  const remNotional = Math.max(0.5, Number((pos.notionalUsdt - closeNotional).toFixed(2)));

  const grossPnlUsdt = computeUnrealizedPnl(pos.direction, pos.entryPrice, safeExit, closeQty);
  const exitFeeUsdt = Number((closeQty * safeExit * FUTURES_TAKER_FEE_RATE).toFixed(4));
  const totalFeesUsdt = Number((closeOpenFee + exitFeeUsdt).toFixed(4));
  const netPnlUsdt = Number((grossPnlUsdt - totalFeesUsdt).toFixed(4));
  const roePct =
    closeMargin > 0 ? Number(((netPnlUsdt / closeMargin) * 100).toFixed(2)) : 0;

  const returnedMarginAndPnl = Math.max(0, closeMargin + grossPnlUsdt - exitFeeUsdt);
  const nextWalletBalance = Number(
    (state.walletBalanceUsdt + returnedMarginAndPnl).toFixed(4)
  );
  const nextDailyRealized = Number((state.dailyRealizedPnlUsdt + netPnlUsdt).toFixed(4));

  const bookedPct = Math.round(fraction * 100);
  const remPct = Math.max(1, 100 - bookedPct);
  const closedTrade: PaperFuturesClosedTrade = {
    id: `fp-tp1-${pos.pair}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pair: pos.pair,
    symbol: pos.symbol,
    direction: pos.direction,
    leverage: pos.leverage,
    marginUsdt: closeMargin,
    notionalUsdt: closeNotional,
    qty: closeQty,
    entryPrice: pos.entryPrice,
    exitPrice: safeExit,
    grossPnlUsdt,
    feesUsdt: totalFeesUsdt,
    netPnlUsdt,
    roePct,
    exitReason:
      state.config.highAccuracySwingMode !== false
        ? `${bookedPct}% TP1 Booked (+1.45% · ${remPct}% Runner Armed)`
        : `${bookedPct}% Fast TP1 Booked (+0.55%)`,
    breakEvenSaved: false,
    rallySelected: Boolean(pos.rallySelected),
    selectionRemark: pos.selectionRemark,
    openedAtIso: pos.openedAtIso,
    closedAtIso: nowIso,
  };

  const remUnrealized = computeUnrealizedPnl(pos.direction, pos.entryPrice, safeExit, remQty);
  const remainingPos: PaperFuturesPosition = {
    ...pos,
    positionAmt: remQty,
    isolatedMarginUsdt: remMargin,
    marginUsdt: remMargin,
    notionalUsdt: remNotional,
    openFeeUsdt: remOpenFee,
    unrealizedPnlUsdt: remUnrealized,
    roePct: remMargin > 0 ? Number(((remUnrealized / remMargin) * 100).toFixed(2)) : 0,
    breakEvenLocked: true,
    partialTp1Taken: true,
    activeStopLossPrice: newStopPrice,
    peakFavorablePrice: newPeakPrice,
    lastUpdatedIso: nowIso,
  };

  const nextEvents = appendEvent(
    state.events,
    makeEvent(
      'BOOK_PROFIT',
      pos.pair,
      `${bookedPct}% TP1 Booked · ${pos.pair} (+$${Math.max(0, netPnlUsdt).toFixed(3)})`,
      `${reason} Remaining ${remPct}% ($${remMargin.toFixed(2)} margin) is riding risk-free above BE $${newStopPrice} with Progressive Peak Trail.`,
      nowIso
    )
  );

  return {
    nextState: {
      ...state,
      walletBalanceUsdt: nextWalletBalance,
      dailyRealizedPnlUsdt: nextDailyRealized,
      consecutiveLosses: netPnlUsdt >= 0 ? 0 : state.consecutiveLosses,
      closedTrades: [closedTrade, ...state.closedTrades].slice(0, 80),
      events: nextEvents,
    },
    remainingPos,
  };
}

export function closePaperFuturesPositionManual(
  state: PaperFuturesState,
  idOrPair: string,
  overrideExitPrice?: number,
  reason: string = 'Manual Paper Profit Book & Close',
  nowIso: string = new Date().toISOString()
): PaperFuturesState {
  const pos = state.positions.find((p) => p.id === idOrPair || p.pair === idOrPair);
  if (!pos) return state;
  const exitPrice =
    overrideExitPrice && overrideExitPrice > 0 ? overrideExitPrice : pos.markPrice;
  const pnl = computeUnrealizedPnl(pos.direction, pos.entryPrice, exitPrice, pos.positionAmt);
  return settlePaperClose(
    state,
    pos,
    exitPrice,
    reason,
    pnl >= 0 ? 'BOOK_PROFIT' : 'HARD_SL',
    nowIso
  );
}

/**
 * Advances every open Paper Futures scalp by one tick using live Binance Futures mark prices,
 * enforcing:
 *   1) Tight Isolated Stop-Loss or Fee-Cleared Break-Even Stop-Loss hit
 *   2) Automatic Fee-Cleared BE Lock (+0.12% above entry once +0.28% reached)
 *   3) Tight 0.24% Peak Trail Exit (arms at +0.62%, exits instantly on pullback or TP2)
 *   4) Auto-Entry on Score >= 74 impulses when autopilot is ON
 */
export function stepPaperFuturesPositions(
  state: PaperFuturesState,
  setups: FuturesScalpSetup[],
  nowIso: string = new Date().toISOString(),
  options?: { skipWarmup?: boolean; pumpAlerts?: PumpCrashAlert[] }
): PaperFuturesState {
  const config = sanitizeFuturesScalpConfig(state.config, { maxPositionsCap: 8 });
  const getPaperEffectiveMaxSlots = (st: PaperFuturesState) => {
    const totalWallet =
      st.walletBalanceUsdt + st.positions.reduce((s, p) => s + (Number(p.marginUsdt) || 0), 0);
    return resolveFuturesEffectiveMaxPositions({
      config,
      walletBalanceUsdt: totalWallet,
      freeMarginUsdt: st.walletBalanceUsdt,
      isPaper: true,
    }).effectiveMaxPositions;
  };
  const setupByPair = new Map<string, FuturesScalpSetup>();
  for (const s of setups) setupByPair.set(s.pair, s);
  if (Array.isArray(options?.pumpAlerts)) {
    for (const a of options.pumpAlerts) {
      if (!setupByPair.has(a.pair)) setupByPair.set(a.pair, a.setup);
    }
  }
  let working: PaperFuturesState = {
    ...state,
    config: state.config, // Preserve reference stability so React effects never loop
    warmupTicksRemaining: state.warmupTicksRemaining ?? 0,
    pendingSnipers: Array.isArray(state.pendingSnipers) ? state.pendingSnipers : [],
    cycleCount: state.cycleCount + 1,
  };

  const survivingPositions: PaperFuturesPosition[] = [];

  for (const existing of working.positions) {
    const liveSetup = setupByPair.get(existing.pair);
    const markPrice =
      liveSetup && liveSetup.markPrice > 0 ? liveSetup.markPrice : existing.markPrice;

    const updatedPos: PaperFuturesPosition = {
      ...existing,
      markPrice,
      unrealizedPnlUsdt: computeUnrealizedPnl(
        existing.direction,
        existing.entryPrice,
        markPrice,
        existing.positionAmt
      ),
      roePct:
        existing.marginUsdt > 0
          ? Number(
              (
                (computeUnrealizedPnl(
                  existing.direction,
                  existing.entryPrice,
                  markPrice,
                  existing.positionAmt
                ) /
                  existing.marginUsdt) *
                100
              ).toFixed(2)
            )
          : 0,
      lastUpdatedIso: nowIso,
    };

    // 1. Check Active Stop-Loss (either Initial Hard SL or Fee-Cleared Break-Even SL)
    if (updatedPos.activeStopLossPrice && updatedPos.activeStopLossPrice > 0) {
      const stopHit =
        updatedPos.direction === 'LONG'
          ? markPrice <= updatedPos.activeStopLossPrice
          : markPrice >= updatedPos.activeStopLossPrice;
      if (stopHit) {
        // Real STOP_MARKET fills at actual market price (worse on gaps/wicks), never idealized stop price
        const stopExitPrice =
          updatedPos.direction === 'LONG'
            ? Math.min(markPrice, updatedPos.activeStopLossPrice)
            : Math.max(markPrice, updatedPos.activeStopLossPrice);
        working = settlePaperClose(
          working,
          updatedPos,
          stopExitPrice,
          updatedPos.trailingArmed
            ? 'Peak Trail / Quick TP Booked Profit'
            : updatedPos.breakEvenLocked
              ? 'Fee-Cleared Break-Even Lock Exited (Near-Zero Protection)'
              : 'Tight Hard SL Protected Capital',
          updatedPos.trailingArmed
            ? 'BOOK_PROFIT'
            : updatedPos.breakEvenLocked
              ? 'BE_LOCK'
              : 'HARD_SL',
          nowIso
        );
        continue;
      }
    }

    // 2. Evaluate 50% TP1 Partial Book, BE lock (+0.45% -> +0.14%), & 0.24% Peak Trail
    const decision = evaluateOpenFuturesScalpManagement({
      position: updatedPos,
      config,
      targetTpPrice: updatedPos.targetTpPrice,
    });

    if (decision.action === 'TAKE_PROFIT_CLOSE') {
      working = settlePaperClose(
        working,
        updatedPos,
        markPrice,
        'Peak Trail / Quick TP Booked Profit',
        'BOOK_PROFIT',
        nowIso
      );
      continue;
    }

    if (decision.action === 'PARTIAL_TP1_BOOK' && decision.newStopPrice) {
      const fraction = decision.partialCloseFraction ?? 0.5;
      if (updatedPos.marginUsdt * fraction >= 3) {
        const partial = settlePaperPartialClose(
          working,
          updatedPos,
          markPrice,
          fraction,
          decision.newStopPrice,
          decision.newPeakPrice ?? markPrice,
          decision.reason,
          nowIso
        );
        working = partial.nextState;
        survivingPositions.push(partial.remainingPos);
        continue;
      }
      updatedPos.partialTp1Taken = true;
      updatedPos.breakEvenLocked = true;
      updatedPos.activeStopLossPrice = decision.newStopPrice;
      updatedPos.peakFavorablePrice = decision.newPeakPrice ?? markPrice;
      working = {
        ...working,
        events: appendEvent(
          working.events,
          makeEvent('BE_LOCK', updatedPos.pair, `Fee-Cleared BE Locked · ${updatedPos.pair}`, decision.reason, nowIso)
        ),
      };
    } else if (decision.action === 'LOCK_BREAK_EVEN' && decision.newStopPrice) {
      updatedPos.breakEvenLocked = true;
      updatedPos.activeStopLossPrice = decision.newStopPrice;
      updatedPos.peakFavorablePrice = decision.newPeakPrice ?? markPrice;
      working = {
        ...working,
        events: appendEvent(
          working.events,
          makeEvent('BE_LOCK', updatedPos.pair, `Fee-Cleared BE Locked · ${updatedPos.pair}`, decision.reason, nowIso)
        ),
      };
    } else if (decision.action === 'RATCHET_TRAILING_SL' && decision.newStopPrice) {
      updatedPos.breakEvenLocked = true;
      updatedPos.trailingArmed = true;
      updatedPos.activeStopLossPrice = decision.newStopPrice;
      updatedPos.peakFavorablePrice = decision.newPeakPrice ?? markPrice;
      working = {
        ...working,
        events: appendEvent(
          working.events,
          makeEvent('TRAIL', updatedPos.pair, `0.24% Peak Trail Armed · ${updatedPos.pair}`, decision.reason, nowIso)
        ),
      };
    } else if (decision.newPeakPrice) {
      updatedPos.peakFavorablePrice = decision.newPeakPrice;
    }

    survivingPositions.push(updatedPos);
  }

  working = { ...working, positions: survivingPositions };

  // 3. Evaluate Armed Smart Pullback Snipers (fill at better entry price or auto-cancel shield)
  if (working.isRunning && !working.circuitBreakerTripped && working.pendingSnipers.length > 0) {
    const remainingSnipers: PendingPullbackSniperOrder[] = [];
    for (const sniper of working.pendingSnipers) {
      if (working.positions.some((p) => p.pair === sniper.pair)) {
        continue;
      }
      const latest = setupByPair.get(sniper.pair);
      const currentMark = latest?.markPrice ?? sniper.signalPrice;
      const evalRes = evaluatePullbackSniperOrder({
        order: sniper,
        currentMarkPrice: currentMark,
        latestSetup: latest,
      });

      if (evalRes.action === 'CANCEL') {
        working = {
          ...working,
          events: appendEvent(
            working.events,
            makeEvent('SNIPER', sniper.pair, `Pullback Sniper Cancelled · ${sniper.pair}`, evalRes.reason, nowIso)
          ),
        };
      } else if (evalRes.action === 'EXECUTE') {
        if (working.positions.length < getPaperEffectiveMaxSlots(working)) {
          const fillPrice = evalRes.fillPrice ?? currentMark;
          const baseSetup = latest || sniper.setup;
          const slDist = baseSetup.stopLossDistancePct || 0.52;
          const betterSetup: FuturesScalpSetup = {
            ...baseSetup,
            markPrice: fillPrice,
            entryPrice: fillPrice,
            stopLossPrice: roundPrice(
              sniper.direction === 'LONG' ? fillPrice * (1 - slDist / 100) : fillPrice * (1 + slDist / 100)
            ),
            feeClearedBreakEvenPrice: roundPrice(
              sniper.direction === 'LONG' ? fillPrice * 1.0014 : fillPrice * 0.9986
            ),
          };
          const attempt = openPaperFuturesPosition(working, betterSetup, nowIso, {
            bypassCooldown: true,
            marginOverrideUsdt:
              baseSetup.marginUsdt > 0 && baseSetup.marginUsdt < config.marginPerTradeUsdt
                ? baseSetup.marginUsdt
                : undefined,
          });
          if (attempt.opened) {
            working = {
              ...attempt.nextState,
              events: appendEvent(
                attempt.nextState.events,
                makeEvent('SNIPER', sniper.pair, `Sniper Filled Better Price · ${sniper.pair}`, evalRes.reason, nowIso)
              ),
            };
          }
        }
      } else if (evalRes.updatedOrder) {
        remainingSnipers.push(evalRes.updatedOrder);
      }
    }
    working = { ...working, pendingSnipers: remainingSnipers };
  } else if (!working.isRunning && working.pendingSnipers.length > 0) {
    working = { ...working, pendingSnipers: [] };
  }

  // 4. Auto-Entry when Paper Autopilot is ON (respecting startup warmup, multi-strategy, Pullback Sniper & Pump Radar)
  if (
    working.isRunning &&
    config.autoEntryEnabled &&
    !working.circuitBreakerTripped
  ) {
    if (!options?.skipWarmup && (working.warmupTicksRemaining ?? 0) > 0) {
      const nextWarmup = Math.max(0, (working.warmupTicksRemaining ?? 0) - 1);
      const doneTicks = Math.max(1, PAPER_FUTURES_WARMUP_TICKS - nextWarmup);
      working = {
        ...working,
        warmupTicksRemaining: nextWarmup,
        events:
          doneTicks === 1 || nextWarmup === 0
            ? appendEvent(
                working.events,
                makeEvent(
                  'SIM',
                  'SCANNER',
                  nextWarmup === 0
                    ? 'Market Trend, Order Book & Whale Analysis Complete — Sniper Armed'
                    : `Analyzing Market Trend, Order Book & Whales (${doneTicks}/${PAPER_FUTURES_WARMUP_TICKS})`,
                  nextWarmup === 0
                    ? `15m trend, Order Book walls, Whale flow & volatility verified across ${setups.length} pairs.`
                    : `Observing ${setups.length} pairs before taking first entry so bot never blind-fires into opposite spikes.`,
                  nowIso
                )
              )
            : working.events,
      };
    } else if (working.positions.length + working.pendingSnipers.length < getPaperEffectiveMaxSlots(working)) {
      const nowMs = Date.parse(nowIso) || Date.now();
      const paperBrain = config.adaptiveLearningEnabled
        ? buildBotLearningBrain(
            normalizePaperFuturesToPnlRecords(working.closedTrades, working.positions),
            nowIso
          )
        : null;

      // Pre-screen setups through Self-Learning AI Brain BEFORE ranking so a cooldown-blocked #1 coin never blocks clean #2 coins
      const brainAdjustedMarginByPair = new Map<string, number>();
      const brainEligibleSetups: FuturesScalpSetup[] = [];
      for (const setup of setups) {
        if (!setup.qualified || !paperBrain || !config.adaptiveLearningEnabled) {
          brainEligibleSetups.push(setup);
          continue;
        }
        const lowerLbl = String(setup.setupLabel || '').toLowerCase();
        const setupTag = lowerLbl.includes('lower circuit')
          ? 'LOWER_CIRCUIT_REBOUND'
          : lowerLbl.includes('rally') || setup.sourceTag === 'PUMP_CRASH_RADAR'
            ? 'RALLY_SELECTED'
            : 'CORE_SNIPER';
        const brainEval = evaluateEntryWithLearning({
          brain: paperBrain,
          symbol: setup.symbol,
          nowMs,
          direction: setup.direction,
          setupTag,
          fundingRatePct: setup.marketIntel?.fundingRatePct,
          publicLongPct: setup.marketIntel?.publicLongPct,
          whaleLongPct: setup.marketIntel?.whaleLongPct,
          openPositions: [
            ...working.positions.map((p) => ({ symbol: p.symbol, direction: p.direction })),
            ...working.pendingSnipers.map((sp) => ({
              symbol: sp.setup.symbol,
              direction: sp.direction,
            })),
          ],
          enforceAccuracyHalt: false,
        });
        const filterThresholds = resolveFuturesEntryFilterThresholds(config);
        const baseMinScore = filterThresholds.minScore;
        const requiredScore = Math.min(
          92,
          Math.max(filterThresholds.candidateMinScoreFloor, baseMinScore + brainEval.minScoreBoost)
        );
        if (!brainEval.allowed || setup.scalpScore < requiredScore) {
          working = {
            ...working,
            events: appendEvent(
              working.events,
              makeEvent(
                'BRAIN',
                setup.pair,
                `Super Brain Blocked ${setup.pair} ${setup.direction}`,
                brainEval.blockReason ||
                  `Local Super Brain raised minimum score to ${requiredScore} (${brainEval.appliedReasons.join(', ') || 'CFO/Crowd/Pattern guard'}) — setup scored ${setup.scalpScore}.`,
                nowIso
              )
            ),
          };
          continue;
        }
        const scaledMargin = Number(
          Math.max(
            5,
            Math.min(config.marginPerTradeUsdt, config.marginPerTradeUsdt * brainEval.sizeMultiplier)
          ).toFixed(2)
        );
        if (scaledMargin < config.marginPerTradeUsdt) {
          brainAdjustedMarginByPair.set(setup.pair, scaledMargin);
        }
        brainEligibleSetups.push(setup);
      }

      const armedPairs = new Set(working.pendingSnipers.map((s) => s.pair));
      const candidates = selectFuturesEntryCandidates({
        setups: brainEligibleSetups,
        openPositions: [
          ...working.positions,
          ...working.pendingSnipers.map((s) => ({ pair: s.pair, direction: s.direction })),
        ],
        config,
      });

      // Opt-in Pump & Crash Radar Auto-Execution
      if (
        config.pumpCrashRadarEnabled &&
        config.pumpCrashAutoTradeEnabled &&
        Array.isArray(options?.pumpAlerts) &&
        options.pumpAlerts.length > 0 &&
        candidates.length === 0
      ) {
        const bestRadar = options.pumpAlerts.find(
          (a) =>
            a.radarScore >= 76 &&
            !working.positions.some((p) => p.pair === a.pair) &&
            !armedPairs.has(a.pair)
        );
        if (bestRadar) {
          let radarAllowed = true;
          if (paperBrain && config.adaptiveLearningEnabled) {
            const rEval = evaluateEntryWithLearning({
              brain: paperBrain,
              symbol: bestRadar.setup.symbol,
              nowMs,
              direction: bestRadar.setup.direction,
              setupTag: 'RALLY_SELECTED',
              fundingRatePct: bestRadar.setup.marketIntel?.fundingRatePct,
              publicLongPct: bestRadar.setup.marketIntel?.publicLongPct,
              whaleLongPct: bestRadar.setup.marketIntel?.whaleLongPct,
              openPositions: [
                ...working.positions.map((p) => ({ symbol: p.symbol, direction: p.direction })),
                ...working.pendingSnipers.map((sp) => ({
                  symbol: sp.setup.symbol,
                  direction: sp.direction,
                })),
              ],
              enforceAccuracyHalt: false,
            });
            const requiredRadarScore = Math.max(72, 76 + rEval.minScoreBoost);
            if (!rEval.allowed || bestRadar.radarScore < requiredRadarScore) {
              radarAllowed = false;
            } else {
              const scaledRadarMargin = Number(
                Math.max(
                  5,
                  Math.min(
                    config.marginPerTradeUsdt,
                    config.marginPerTradeUsdt * rEval.sizeMultiplier
                  )
                ).toFixed(2)
              );
              if (scaledRadarMargin < config.marginPerTradeUsdt) {
                brainAdjustedMarginByPair.set(bestRadar.setup.pair, scaledRadarMargin);
              }
            }
          }
          if (radarAllowed) {
            candidates.push(bestRadar.setup);
          }
        }
      }

      for (const candidate of candidates) {
        if (working.positions.length + working.pendingSnipers.length >= getPaperEffectiveMaxSlots(working)) break;

        // Respect pair cooldown before even arming a sniper
        const lastClosedIso = working.lastTradeClosedAtByPair[candidate.pair];
        if (lastClosedIso) {
          const elapsedSec = (nowMs - Date.parse(lastClosedIso)) / 1000;
          if (Number.isFinite(elapsedSec) && elapsedSec >= 0 && elapsedSec < config.cooldownSec) {
            continue;
          }
        }

        const effectiveMarginUsdt =
          brainAdjustedMarginByPair.get(candidate.pair) ?? config.marginPerTradeUsdt;
        const sizedCandidate: FuturesScalpSetup =
          effectiveMarginUsdt !== candidate.marginUsdt
            ? { ...candidate, marginUsdt: effectiveMarginUsdt }
            : candidate;

        if (config.pullbackSniperEnabled) {
          const armed = createPullbackSniperOrder(sizedCandidate, nowIso, {
            pullbackOffsetPct: config.pullbackOffsetPct,
          });
          working = {
            ...working,
            pendingSnipers: [...working.pendingSnipers, armed],
            events: appendEvent(
              working.events,
              makeEvent(
                sizedCandidate.sourceTag === 'PUMP_CRASH_RADAR' ? 'RADAR' : 'SNIPER',
                sizedCandidate.pair,
                `Pullback Sniper Armed · ${sizedCandidate.pair} ${sizedCandidate.direction} (${sizedCandidate.direction === 'LONG' ? '-' : '+'}${config.pullbackOffsetPct}%)`,
                `Waiting up to ${armed.maxWaitTicks} ticks for better price $${armed.targetEntryPrice} (vs signal $${armed.signalPrice}). Cancels if trend breaks $${armed.invalidationPrice}.`,
                nowIso
              )
            ),
          };
        } else {
          const attempt = openPaperFuturesPosition(working, sizedCandidate, nowIso, {
            marginOverrideUsdt: effectiveMarginUsdt,
          });
          if (attempt.opened) {
            working = attempt.nextState;
          }
        }
      }
    }
  }

  return working;
}

/**
 * Interactive Stress & Strategy Verification Tool for Paper Futures:
 * Lets the user prove Break-Even zero-loss locking, 0.24% Peak Trailing profit booking,
 * or Tight Hard SL crash protection in 1 click without waiting for volatile candles.
 */
export function simulatePaperFuturesImpulse(
  state: PaperFuturesState,
  scenario: 'pump_profit' | 'be_pullback_save' | 'flash_dump_sl',
  fallbackSetups: FuturesScalpSetup[],
  nowIso: string = new Date().toISOString()
): PaperFuturesState {
  let working = state;
  if (working.positions.length === 0) {
    const topSetup =
      fallbackSetups.find((s) => s.pair === 'BNBUSDT') ||
      fallbackSetups[0] || {
        symbol: 'BNB',
        pair: 'BNBUSDT',
        direction: 'LONG' as const,
        markPrice: 450,
        change24hPct: 1.2,
        emaFast: 450.2,
        emaSlow: 449.5,
        emaSpreadPct: 0.15,
        rsi1m: 58,
        volumeSurgeRatio: 1.6,
        takerBuyRatio: 0.62,
        scalpScore: 86,
        qualified: true,
        setupLabel: 'EMA-9/21 + 15m Trend Bull Scalp',
        entryPrice: 450,
        feeClearedBreakEvenPrice: 450.63,
        breakEvenTriggerPrice: 452.03,
        stopLossPrice: 447.84,
        stopLossDistancePct: 0.48,
        takeProfit1Price: 453.56,
        takeProfit2Price: 455.51,
        trailingTriggerPrice: 453.06,
        trailingCallbackPct: 0.24,
        rewardToRiskRatio: 1.65,
        notionalUsdt: working.config.marginPerTradeUsdt * working.config.leverage,
        marginUsdt: working.config.marginPerTradeUsdt,
        leverage: working.config.leverage,
        estQty: (working.config.marginPerTradeUsdt * working.config.leverage) / 450,
        estRoundTripFeeUsdt: 0.03,
        maxSlLossUsdt: 0.17,
        projectedNetProfitTp1Usdt: 0.21,
        projectedNetProfitTp2Usdt: 0.34,
        projectedRoeTp1Pct: 2.1,
        projectedRoeTp2Pct: 3.4,
        reasonSummary: 'Simulated scalp blueprint',
      };
    const res = openPaperFuturesPosition(working, topSetup, nowIso, {
      bypassCooldown: true,
      bypassBreaker: true,
    });
    working = res.nextState;
  }

  const targetPos = working.positions[0];
  if (!targetPos) return working;

  const dirSign = targetPos.direction === 'LONG' ? 1 : -1;
  const makeSynthetic = (price: number): FuturesScalpSetup[] => [
    {
      symbol: targetPos.symbol,
      pair: targetPos.pair,
      direction: targetPos.direction,
      markPrice: roundPrice(price),
      change24hPct: 0,
      emaFast: price,
      emaSlow: price,
      emaSpreadPct: 0.1,
      rsi1m: 60,
      volumeSurgeRatio: 1.5,
      takerBuyRatio: 0.6,
      scalpScore: 85,
      qualified: true,
      setupLabel: targetPos.setupLabel,
      entryPrice: targetPos.entryPrice,
      feeClearedBreakEvenPrice: targetPos.breakEvenStopPrice,
      breakEvenTriggerPrice: targetPos.entryPrice * (1 + dirSign * 0.0045),
      stopLossPrice: targetPos.activeStopLossPrice || targetPos.entryPrice * (1 - dirSign * 0.0048),
      stopLossDistancePct: 0.48,
      takeProfit1Price: targetPos.entryPrice * (1 + dirSign * 0.0079),
      takeProfit2Price: targetPos.targetTpPrice,
      trailingTriggerPrice: targetPos.entryPrice * (1 + dirSign * 0.0068),
      trailingCallbackPct: 0.24,
      rewardToRiskRatio: 1.65,
      notionalUsdt: targetPos.notionalUsdt,
      marginUsdt: targetPos.marginUsdt,
      leverage: targetPos.leverage,
      estQty: targetPos.positionAmt,
      estRoundTripFeeUsdt: 0.03,
      maxSlLossUsdt: 0.17,
      projectedNetProfitTp1Usdt: 0.21,
      projectedNetProfitTp2Usdt: 0.34,
      projectedRoeTp1Pct: 2.1,
      projectedRoeTp2Pct: 3.4,
      reasonSummary: 'Impulse simulator',
    },
  ];

  const highAcc = working.config.highAccuracySwingMode !== false;
  if (scenario === 'pump_profit') {
    const partialTp1Price = targetPos.entryPrice * (1 + dirSign * (highAcc ? 0.0152 : 0.0058));
    const peakPrice = targetPos.entryPrice * (1 + dirSign * (highAcc ? 0.025 : 0.0095));
    const pullFromPeak = peakPrice * (1 - dirSign * (highAcc ? 0.0062 : 0.0027));
    working = stepPaperFuturesPositions(working, makeSynthetic(partialTp1Price), nowIso, { skipWarmup: true });
    working = stepPaperFuturesPositions(working, makeSynthetic(peakPrice), nowIso, { skipWarmup: true });
    working = stepPaperFuturesPositions(working, makeSynthetic(pullFromPeak), nowIso, { skipWarmup: true });
  } else if (scenario === 'be_pullback_save') {
    const armBePrice = targetPos.entryPrice * (1 + dirSign * (highAcc ? 0.0092 : 0.0049));
    const retraceToEntry = targetPos.entryPrice * (1 - dirSign * 0.0002);
    working = stepPaperFuturesPositions(working, makeSynthetic(armBePrice), nowIso, { skipWarmup: true });
    working = stepPaperFuturesPositions(working, makeSynthetic(retraceToEntry), nowIso, { skipWarmup: true });
  } else {
    const dumpPrice = targetPos.entryPrice * (1 - dirSign * (highAcc ? 0.013 : 0.0075));
    working = stepPaperFuturesPositions(working, makeSynthetic(dumpPrice), nowIso, { skipWarmup: true });
  }

  return working;
}

export function computePaperFuturesMetrics(state: PaperFuturesState): PaperFuturesMetrics {
  const allocatedMarginUsdt = Number(
    state.positions.reduce((s, p) => s + p.marginUsdt, 0).toFixed(2)
  );
  const openUnrealizedPnlUsdt = Number(
    state.positions.reduce((s, p) => s + p.unrealizedPnlUsdt, 0).toFixed(2)
  );
  const totalEquityUsdt = Number(
    (state.walletBalanceUsdt + allocatedMarginUsdt + openUnrealizedPnlUsdt).toFixed(2)
  );
  const netPnlUsdt = Number((totalEquityUsdt - state.startingEquityUsdt).toFixed(2));
  const netReturnPct =
    state.startingEquityUsdt > 0
      ? Number(((netPnlUsdt / state.startingEquityUsdt) * 100).toFixed(2))
      : 0;

  let winCount = 0;
  let lossCount = 0;
  let grossWins = 0;
  let grossLosses = 0;
  let totalFeesPaidUsdt = state.positions.reduce((s, p) => s + p.openFeeUsdt, 0);
  let bestScalpNetUsdt = 0;
  let breakEvenProtectedCount = state.positions.filter((p) => p.breakEvenLocked).length;

  for (const t of state.closedTrades) {
    totalFeesPaidUsdt += t.feesUsdt;
    if (t.netPnlUsdt >= 0) {
      winCount += 1;
      grossWins += t.netPnlUsdt;
      if (t.netPnlUsdt > bestScalpNetUsdt) bestScalpNetUsdt = t.netPnlUsdt;
    } else {
      lossCount += 1;
      grossLosses += Math.abs(t.netPnlUsdt);
    }
    if (t.breakEvenSaved) breakEvenProtectedCount += 1;
  }

  const totalTrades = winCount + lossCount;
  const winRatePct = totalTrades > 0 ? Number(((winCount / totalTrades) * 100).toFixed(1)) : 0;
  const profitFactor =
    grossLosses > 0
      ? Number((grossWins / grossLosses).toFixed(2))
      : grossWins > 0
        ? 9.99
        : 0;

  return {
    totalEquityUsdt,
    freeMarginUsdt: Number(state.walletBalanceUsdt.toFixed(2)),
    allocatedMarginUsdt,
    openUnrealizedPnlUsdt,
    netPnlUsdt,
    netReturnPct,
    winCount,
    lossCount,
    winRatePct,
    totalFeesPaidUsdt: Number(totalFeesPaidUsdt.toFixed(3)),
    profitFactor,
    bestScalpNetUsdt: Number(bestScalpNetUsdt.toFixed(3)),
    breakEvenProtectedCount,
  };
}
