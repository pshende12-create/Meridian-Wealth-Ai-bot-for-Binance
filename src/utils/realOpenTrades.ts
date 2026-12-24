import type { EnrichedLiveSpotHolding, LiveSpotTradeRecord } from './binanceLiveMonitor';
import type { OpenFuturesPosition } from './binanceFuturesScalper';
import type { BotWorkspaceDesk } from './botWorkspace';

export type RealOpenTradeMarket = 'spot' | 'futures';
export type RealOpenTradeFilter = 'all' | 'spot' | 'futures';

export function deskToMarketFilter(desk?: BotWorkspaceDesk): RealOpenTradeFilter {
  if (desk === 'futures_scalp' || desk === 'futures_paper') return 'futures';
  if (desk === 'live' || desk === 'paper') return 'spot';
  return 'all';
}

export interface UnifiedRealOpenTrade {
  id: string;
  market: RealOpenTradeMarket;
  symbol: string;
  pair: string;
  side: 'LONG' | 'SHORT';
  leverage: number;
  quantity: number;
  freeQty: number | null;
  lockedQty: number | null;
  entryPrice: number | null;
  livePrice: number;
  capitalDeployedUsdt: number; // Spot cost basis (or value fallback) / Futures isolated margin
  notionalValueUsdt: number; // Current market value / Futures position notional
  unrealizedPnlUsdt: number | null;
  unrealizedPnlPct: number | null; // Spot % P&L or Futures ROE %
  stopLossPrice: number | null;
  takeProfitPrice: number | null;
  distanceToSlPct: number | null;
  distanceToTpPct: number | null;
  liquidationPrice: number | null;
  liquidationBufferPct: number | null;
  peakFavorablePrice: number | null;
  breakEvenLocked: boolean;
  breakEvenStopPrice: number | null;
  trailingArmed: boolean;
  partialTp1Taken: boolean;
  protectedOnExchange: boolean;
  openOrderCount: number;
  slToTpProgressPct: number | null;
  entryMarkerPct: number | null;
  riskAtSlUsdt: number | null;
  rewardAtTpUsdt: number | null;
  openedAtIso: string | null;
  entrySourceLabel: string;
  isCachedSnapshot: boolean;
  plannedStopLossPrice?: number | null;
  plannedTakeProfitPrice?: number | null;
  slDiagnosticNote?: string | null;
}

export interface RealOpenTradesSummary {
  totalOpenCount: number;
  spotOpenCount: number;
  futuresOpenCount: number;
  combinedUnrealizedPnlUsdt: number;
  combinedCapitalDeployedUsdt: number;
  combinedNotionalUsdt: number;
  combinedRoePct: number;
  protectedCount: number;
  unprotectedCount: number;
  breakEvenLockedCount: number;
}

export interface NormalizeRealOpenTradesInput {
  spotHoldings?: EnrichedLiveSpotHolding[] | null;
  futuresPositions?: OpenFuturesPosition[] | null;
  spotOrders?: LiveSpotTradeRecord[] | null;
  spotIsCachedSnapshot?: boolean;
}

function roundNum(val: number, digits = 2): number {
  if (!Number.isFinite(val)) return 0;
  return Number(val.toFixed(digits));
}

function computeDistancePct(livePrice: number, targetPrice: number | null): number | null {
  if (!Number.isFinite(livePrice) || livePrice <= 0 || targetPrice === null || targetPrice <= 0) {
    return null;
  }
  return roundNum(((targetPrice - livePrice) / livePrice) * 100, 2);
}

function computeSlToTpProgress(
  side: 'LONG' | 'SHORT',
  livePrice: number,
  entryPrice: number | null,
  sl: number | null,
  tp: number | null
): { progressPct: number | null; entryMarkerPct: number | null } {
  if (!Number.isFinite(livePrice) || livePrice <= 0 || sl === null || tp === null || sl <= 0 || tp <= 0) {
    return { progressPct: null, entryMarkerPct: null };
  }
  const span = side === 'LONG' ? tp - sl : sl - tp;
  if (!Number.isFinite(span) || span <= 0) {
    return { progressPct: null, entryMarkerPct: null };
  }
  const rawProg = side === 'LONG' ? ((livePrice - sl) / span) * 100 : ((sl - livePrice) / span) * 100;
  const progressPct = Math.max(0, Math.min(100, roundNum(rawProg, 1)));
  let entryMarkerPct: number | null = null;
  if (entryPrice && entryPrice > 0) {
    const rawEntry =
      side === 'LONG' ? ((entryPrice - sl) / span) * 100 : ((sl - entryPrice) / span) * 100;
    entryMarkerPct = Math.max(0, Math.min(100, roundNum(rawEntry, 1)));
  }
  return { progressPct, entryMarkerPct };
}

/**
 * Unifies Real Binance Spot open holdings and Real Binance USDT-M Futures open positions
 * into a single real-time array. Strictly REAL exchange positions only — never Paper trades.
 */
export function normalizeRealOpenTrades(
  input: NormalizeRealOpenTradesInput
): UnifiedRealOpenTrade[] {
  const trades: UnifiedRealOpenTrade[] = [];
  const spotHoldings = Array.isArray(input.spotHoldings) ? input.spotHoldings : [];
  const futuresPositions = Array.isArray(input.futuresPositions) ? input.futuresPositions : [];
  const spotOrders = Array.isArray(input.spotOrders) ? input.spotOrders : [];

  for (const pos of futuresPositions) {
    const qty = Math.abs(Number(pos.positionAmt) || 0);
    if (qty <= 0) continue;
    const entryPrice = Number(pos.entryPrice) || 0;
    const livePrice = Number(pos.markPrice) || entryPrice;
    if (livePrice <= 0) continue;

    const leverage = Math.max(1, Math.round(Number(pos.leverage) || 1));
    const notional = roundNum(qty * livePrice, 2);
    const margin =
      Number(pos.isolatedMarginUsdt) > 0
        ? roundNum(Number(pos.isolatedMarginUsdt), 2)
        : roundNum(notional / leverage, 2);
    const unrealizedPnlUsdt = roundNum(Number(pos.unrealizedPnlUsdt) || 0, 3);
    const roePct =
      Number.isFinite(Number(pos.roePct))
        ? roundNum(Number(pos.roePct), 2)
        : margin > 0
          ? roundNum((unrealizedPnlUsdt / margin) * 100, 2)
          : 0;

    const sl = pos.activeStopLossPrice && pos.activeStopLossPrice > 0 ? pos.activeStopLossPrice : null;
    const tp = pos.activeTakeProfitPrice && pos.activeTakeProfitPrice > 0 ? pos.activeTakeProfitPrice : null;
    const liq = pos.liquidationPrice && pos.liquidationPrice > 0 ? pos.liquidationPrice : null;
    const liqBufferPct =
      liq !== null && livePrice > 0
        ? roundNum((Math.abs(livePrice - liq) / livePrice) * 100, 2)
        : null;

    const { progressPct, entryMarkerPct } = computeSlToTpProgress(
      pos.direction,
      livePrice,
      entryPrice > 0 ? entryPrice : null,
      sl,
      tp
    );

    const riskAtSlUsdt =
      sl !== null && entryPrice > 0
        ? roundNum(
            (pos.direction === 'LONG' ? sl - entryPrice : entryPrice - sl) * qty,
            2
          )
        : null;
    const rewardAtTpUsdt =
      tp !== null && entryPrice > 0
        ? roundNum(
            (pos.direction === 'LONG' ? tp - entryPrice : entryPrice - tp) * qty,
            2
          )
        : null;

    const cleanSym = String(pos.symbol || pos.pair.replace(/USDT$/i, '')).toUpperCase();
    const cleanPair = pos.pair.includes('/') ? pos.pair.toUpperCase() : `${cleanSym}/USDT`;

    const confirmedSlOrders = (sl !== null ? 1 : 0) + (tp !== null ? 1 : 0);
    const reportedOpenOrderCount =
      typeof pos.openOrderCount === 'number' && Number.isFinite(pos.openOrderCount)
        ? Math.max(confirmedSlOrders, pos.openOrderCount)
        : confirmedSlOrders;

    trades.push({
      id: `real-futures-${cleanSym}-${pos.direction}`,
      market: 'futures',
      symbol: cleanSym,
      pair: cleanPair,
      side: pos.direction === 'SHORT' ? 'SHORT' : 'LONG',
      leverage,
      quantity: qty,
      freeQty: null,
      lockedQty: null,
      entryPrice: entryPrice > 0 ? entryPrice : null,
      livePrice,
      capitalDeployedUsdt: margin,
      notionalValueUsdt: notional,
      unrealizedPnlUsdt,
      unrealizedPnlPct: roePct,
      stopLossPrice: sl,
      takeProfitPrice: tp,
      distanceToSlPct: computeDistancePct(livePrice, sl),
      distanceToTpPct: computeDistancePct(livePrice, tp),
      liquidationPrice: liq,
      liquidationBufferPct: liqBufferPct,
      peakFavorablePrice:
        pos.peakFavorablePrice && pos.peakFavorablePrice > 0 ? pos.peakFavorablePrice : null,
      breakEvenLocked: Boolean(pos.breakEvenLocked),
      breakEvenStopPrice:
        pos.breakEvenStopPrice && pos.breakEvenStopPrice > 0 ? pos.breakEvenStopPrice : null,
      trailingArmed: Boolean(pos.trailingArmed),
      partialTp1Taken: Boolean(pos.partialTp1Taken),
      protectedOnExchange: sl !== null,
      openOrderCount: reportedOpenOrderCount,
      slToTpProgressPct: progressPct,
      entryMarkerPct,
      riskAtSlUsdt,
      rewardAtTpUsdt,
      openedAtIso: pos.openedAtIso ?? null,
      entrySourceLabel: pos.entrySourceLabel || 'Binance USDT-M Futures Live',
      isCachedSnapshot: false,
      plannedStopLossPrice:
        pos.plannedStopLossPrice && pos.plannedStopLossPrice > 0
          ? pos.plannedStopLossPrice
          : null,
      plannedTakeProfitPrice:
        pos.plannedTakeProfitPrice && pos.plannedTakeProfitPrice > 0
          ? pos.plannedTakeProfitPrice
          : null,
      slDiagnosticNote: pos.slDiagnosticNote ?? null,
    });
  }

  for (const h of spotHoldings) {
    const qty = Number(h.totalQty) || 0;
    const livePrice = Number(h.livePrice) || 0;
    const estimatedVal = Number(h.estimatedValueUsdt) || qty * livePrice;
    // Ignore tiny dust balances (< $1) so only real tradeable open Spot positions show
    if (qty <= 0 || livePrice <= 0 || estimatedVal < 1) continue;

    const cleanSym = String(h.symbol || '').toUpperCase();
    const matchingLedger = spotOrders.find(
      (o) => o.symbol.toUpperCase() === cleanSym && o.side === 'BUY'
    );
    const entryPrice =
      h.avgEntryPrice !== null && h.avgEntryPrice > 0
        ? h.avgEntryPrice
        : matchingLedger?.entryPrice ?? null;
    const costBasis =
      h.costBasisUsdt !== null && h.costBasisUsdt > 0
        ? roundNum(h.costBasisUsdt, 2)
        : entryPrice
          ? roundNum(entryPrice * qty, 2)
          : roundNum(estimatedVal, 2);

    const unrealizedPnlUsdt =
      h.unrealizedPnlUsdt !== null
        ? roundNum(h.unrealizedPnlUsdt, 3)
        : entryPrice
          ? roundNum((livePrice - entryPrice) * qty, 3)
          : null;
    const unrealizedPnlPct =
      h.unrealizedPnlPct !== null
        ? roundNum(h.unrealizedPnlPct, 2)
        : entryPrice && entryPrice > 0
          ? roundNum(((livePrice - entryPrice) / entryPrice) * 100, 2)
          : null;

    const sl = h.stopLossPrice && h.stopLossPrice > 0 ? h.stopLossPrice : null;
    const tp = h.takeProfitPrice && h.takeProfitPrice > 0 ? h.takeProfitPrice : null;
    const beStop = entryPrice ? roundNum(entryPrice * 1.0025, 6) : null;
    const breakEvenLocked = Boolean(sl && beStop && sl >= beStop * 0.9995);

    const fallbackProgress = computeSlToTpProgress('LONG', livePrice, entryPrice, sl, tp);

    trades.push({
      id: `real-spot-${cleanSym}`,
      market: 'spot',
      symbol: cleanSym,
      pair: h.pair || `${cleanSym}/USDT`,
      side: 'LONG',
      leverage: 1,
      quantity: qty,
      freeQty: Number(h.freeQty) || 0,
      lockedQty: Number(h.lockedQty) || 0,
      entryPrice,
      livePrice,
      capitalDeployedUsdt: costBasis,
      notionalValueUsdt: roundNum(estimatedVal, 2),
      unrealizedPnlUsdt,
      unrealizedPnlPct,
      stopLossPrice: sl,
      takeProfitPrice: tp,
      distanceToSlPct: h.distanceToSlPct ?? computeDistancePct(livePrice, sl),
      distanceToTpPct: h.distanceToTpPct ?? computeDistancePct(livePrice, tp),
      liquidationPrice: null,
      liquidationBufferPct: null,
      peakFavorablePrice: null,
      breakEvenLocked,
      breakEvenStopPrice: beStop,
      trailingArmed: Boolean(
        matchingLedger?.status === 'TP1_TRAILING' || matchingLedger?.status === 'TP2_TRAILING'
      ),
      partialTp1Taken: Boolean(
        matchingLedger?.status === 'TP1_TRAILING' || matchingLedger?.status === 'TP2_TRAILING'
      ),
      protectedOnExchange: Boolean(h.hasOpenSellOrder || sl !== null),
      openOrderCount: Array.isArray(h.openSellOrderIds) ? h.openSellOrderIds.length : 0,
      slToTpProgressPct: h.slToTpProgressPct ?? fallbackProgress.progressPct,
      entryMarkerPct: h.entryMarkerPct ?? fallbackProgress.entryMarkerPct,
      riskAtSlUsdt: h.riskAtSlUsdt,
      rewardAtTpUsdt: h.rewardAtTpUsdt,
      openedAtIso: h.entryTimeIso ?? matchingLedger?.executedAtIso ?? null,
      entrySourceLabel:
        h.entrySource === 'binance_my_trades'
          ? 'Binance Spot Trade History'
          : h.entrySource === 'bot_ledger'
            ? 'Real Spot Bot Ledger'
            : 'Binance Spot Wallet',
      isCachedSnapshot: Boolean(input.spotIsCachedSnapshot),
    });
  }

  // Sort: Futures active leveraged positions first, then largest notional value
  return trades.sort((a, b) => {
    if (a.market !== b.market) return a.market === 'futures' ? -1 : 1;
    return b.notionalValueUsdt - a.notionalValueUsdt;
  });
}

export function filterRealOpenTrades(
  trades: readonly UnifiedRealOpenTrade[],
  filter: RealOpenTradeFilter
): UnifiedRealOpenTrade[] {
  if (filter === 'all') return [...trades];
  return trades.filter((t) => t.market === filter);
}

export function summarizeRealOpenTrades(
  trades: readonly UnifiedRealOpenTrade[]
): RealOpenTradesSummary {
  let spotOpenCount = 0;
  let futuresOpenCount = 0;
  let combinedUnrealizedPnlUsdt = 0;
  let combinedCapitalDeployedUsdt = 0;
  let combinedNotionalUsdt = 0;
  let protectedCount = 0;
  let breakEvenLockedCount = 0;

  for (const t of trades) {
    if (t.market === 'spot') spotOpenCount += 1;
    else futuresOpenCount += 1;
    if (t.unrealizedPnlUsdt !== null && Number.isFinite(t.unrealizedPnlUsdt)) {
      combinedUnrealizedPnlUsdt += t.unrealizedPnlUsdt;
    }
    combinedCapitalDeployedUsdt += t.capitalDeployedUsdt;
    combinedNotionalUsdt += t.notionalValueUsdt;
    if (t.protectedOnExchange) protectedCount += 1;
    if (t.breakEvenLocked) breakEvenLockedCount += 1;
  }

  const totalOpenCount = trades.length;
  const combinedRoePct =
    combinedCapitalDeployedUsdt > 0
      ? roundNum((combinedUnrealizedPnlUsdt / combinedCapitalDeployedUsdt) * 100, 2)
      : 0;

  return {
    totalOpenCount,
    spotOpenCount,
    futuresOpenCount,
    combinedUnrealizedPnlUsdt: roundNum(combinedUnrealizedPnlUsdt, 3),
    combinedCapitalDeployedUsdt: roundNum(combinedCapitalDeployedUsdt, 2),
    combinedNotionalUsdt: roundNum(combinedNotionalUsdt, 2),
    combinedRoePct,
    protectedCount,
    unprotectedCount: Math.max(0, totalOpenCount - protectedCount),
    breakEvenLockedCount,
  };
}
