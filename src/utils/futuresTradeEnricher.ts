import type { BotPnlTradeRecord } from './botPnlAnalytics.ts';

export interface BinanceFuturesUserTradeRaw {
  id?: number | string;
  orderId?: number | string;
  symbol?: string;
  side?: 'BUY' | 'SELL' | string;
  price?: string | number;
  qty?: string | number;
  quoteQty?: string | number;
  realizedPnl?: string | number;
  commission?: string | number;
  commissionAsset?: string;
  time?: number | string;
  buyer?: boolean;
  positionSide?: string;
}

export interface EnrichedFuturesTradeDetails {
  entryPrice: number;
  exitPrice: number;
  qty: number;
  notionalUsdt: number;
  marginUsdt: number;
  side: 'LONG' | 'SHORT';
  feeUsdt: number;
  grossPnlUsdt: number;
  netPnlUsdt: number;
  roiPct: number;
  openedAtIso: string;
  closedAtIso: string;
  durationSec: number;
  matchedTradeIds: string[];
}

function toPosNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function toNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Matches a Binance Futures realized P&L income entry against raw `/fapi/v1/userTrades` fills
 * to reconstruct the exact Entry Price, Exit Price, Quantity, Margin, ROI %, Fee, and Duration.
 */
export function matchFuturesTradeDetailsFromUserTrades(params: {
  record: Pick<
    BotPnlTradeRecord,
    'orderId' | 'timestampMs' | 'leverage' | 'grossPnlUsdt' | 'feeUsdt' | 'netPnlUsdt' | 'side'
  >;
  userTrades: readonly BinanceFuturesUserTradeRaw[];
}): EnrichedFuturesTradeDetails | null {
  const { record, userTrades } = params;
  if (!Array.isArray(userTrades) || userTrades.length === 0) return null;

  const normalized = userTrades
    .map((t) => ({
      id: String(t.id ?? ''),
      orderId: String(t.orderId ?? ''),
      side: String(t.side ?? (t.buyer ? 'BUY' : 'SELL')).toUpperCase(),
      price: toPosNum(t.price),
      qty: toPosNum(t.qty),
      quoteQty: toPosNum(t.quoteQty),
      realizedPnl: toNum(t.realizedPnl),
      commission: Math.abs(toNum(t.commission)),
      commissionAsset: String(t.commissionAsset ?? 'USDT').toUpperCase(),
      timeMs: toPosNum(t.time),
    }))
    .filter((t) => t.price > 0 && t.qty > 0 && t.timeMs > 0)
    .sort((a, b) => a.timeMs - b.timeMs);

  if (normalized.length === 0) return null;

  const targetId = record.orderId ? String(record.orderId).trim() : '';
  const targetTimeMs = toPosNum(record.timestampMs);

  // 1. Find the exact closing fill(s): prefer exact tradeId/orderId match, fallback to ±5s realizedPnl match
  let closingFills = targetId
    ? normalized.filter((t) => t.id === targetId || t.orderId === targetId)
    : [];

  if (closingFills.length === 0 && targetTimeMs > 0) {
    closingFills = normalized.filter(
      (t) => Math.abs(t.timeMs - targetTimeMs) <= 5_000 && Math.abs(t.realizedPnl) > 0
    );
  }
  if (closingFills.length === 0 && targetTimeMs > 0) {
    // Wider fallback: closest fill with non-zero realizedPnl within 2 minutes
    const candidates = normalized.filter(
      (t) => Math.abs(t.timeMs - targetTimeMs) <= 120_000 && Math.abs(t.realizedPnl) > 0
    );
    if (candidates.length > 0) {
      candidates.sort(
        (a, b) => Math.abs(a.timeMs - targetTimeMs) - Math.abs(b.timeMs - targetTimeMs)
      );
      closingFills = [candidates[0]];
    }
  }

  if (closingFills.length === 0) return null;

  // Determine exact orderId group if multiple partial fills executed under the same close order
  const closeOrderId = closingFills[0].orderId;
  if (closeOrderId) {
    const sameOrderFills = normalized.filter(
      (t) => t.orderId === closeOrderId && Math.abs(t.realizedPnl) > 0
    );
    if (sameOrderFills.length > closingFills.length) {
      closingFills = sameOrderFills;
    }
  }

  const closeSide = closingFills[0].side === 'BUY' ? 'BUY' : 'SELL';
  const tradeDirection: 'LONG' | 'SHORT' = closeSide === 'SELL' ? 'LONG' : 'SHORT';
  const openSide = tradeDirection === 'LONG' ? 'BUY' : 'SELL';

  const exitQty = closingFills.reduce((sum, f) => sum + f.qty, 0);
  const exitQuote = closingFills.reduce((sum, f) => sum + f.price * f.qty, 0);
  if (exitQty <= 0 || exitQuote <= 0) return null;

  const exitPrice = exitQuote / exitQty;
  const closeTimeMs = Math.max(...closingFills.map((f) => f.timeMs));
  const firstCloseTimeMs = Math.min(...closingFills.map((f) => f.timeMs));
  const closeFeeUsdt = closingFills.reduce(
    (sum, f) => sum + (f.commissionAsset === 'USDT' ? f.commission : 0),
    0
  );
  const closeRealizedSum = closingFills.reduce((sum, f) => sum + f.realizedPnl, 0);

  // 2. Walk backwards through opening fills (opposite side, before close) to cover exitQty
  const priorOpens = normalized
    .filter((t) => t.side === openSide && t.timeMs <= firstCloseTimeMs)
    .reverse();

  let remainingToCover = exitQty;
  let openQuoteWeighted = 0;
  let openQtyMatched = 0;
  let openFeeWeighted = 0;
  let openedAtMs = firstCloseTimeMs;

  for (const fill of priorOpens) {
    if (remainingToCover <= 1e-9) break;
    const takeQty = Math.min(remainingToCover, fill.qty);
    const takeFraction = fill.qty > 0 ? takeQty / fill.qty : 1;
    openQuoteWeighted += takeQty * fill.price;
    openQtyMatched += takeQty;
    if (fill.commissionAsset === 'USDT') {
      openFeeWeighted += fill.commission * takeFraction;
    }
    openedAtMs = Math.min(openedAtMs, fill.timeMs);
    remainingToCover -= takeQty;
  }

  // If no prior opening fill was inside the fetched window, back-calculate exact entryPrice from realizedPnl!
  // LONG: realizedPnl = (exitPrice - entryPrice) * qty  =>  entryPrice = exitPrice - realizedPnl / qty
  // SHORT: realizedPnl = (entryPrice - exitPrice) * qty =>  entryPrice = exitPrice + realizedPnl / qty
  const effectiveGross =
    Math.abs(closeRealizedSum) > 0 ? closeRealizedSum : toNum(record.grossPnlUsdt);
  let entryPrice =
    openQtyMatched > 0 ? openQuoteWeighted / openQtyMatched : 0;

  if (!(entryPrice > 0) && exitQty > 0 && Math.abs(effectiveGross) > 0) {
    const derived =
      tradeDirection === 'LONG'
        ? exitPrice - effectiveGross / exitQty
        : exitPrice + effectiveGross / exitQty;
    if (Number.isFinite(derived) && derived > 0) {
      entryPrice = derived;
    }
  }

  if (!(entryPrice > 0)) return null;

  const notionalUsdt = exitQty * entryPrice;
  const leverage = Math.max(1, Math.round(toPosNum(record.leverage) || 1));
  const marginUsdt = notionalUsdt / leverage;
  const totalFeeUsdt =
    closeFeeUsdt + openFeeWeighted > 0
      ? closeFeeUsdt + openFeeWeighted
      : Math.max(0, toNum(record.feeUsdt));
  const netPnlUsdt =
    Math.abs(toNum(record.netPnlUsdt)) > 0
      ? toNum(record.netPnlUsdt)
      : effectiveGross - totalFeeUsdt;
  const roiPct = marginUsdt > 0 ? Number(((netPnlUsdt / marginUsdt) * 100).toFixed(2)) : 0;
  const durationSec = Math.max(0, Math.round((closeTimeMs - openedAtMs) / 1000));

  return {
    entryPrice: Number(entryPrice.toFixed(entryPrice >= 100 ? 2 : entryPrice >= 1 ? 4 : 6)),
    exitPrice: Number(exitPrice.toFixed(exitPrice >= 100 ? 2 : exitPrice >= 1 ? 4 : 6)),
    qty: Number(exitQty.toFixed(6)),
    notionalUsdt: Number(notionalUsdt.toFixed(2)),
    marginUsdt: Number(marginUsdt.toFixed(2)),
    side: tradeDirection,
    feeUsdt: Number(totalFeeUsdt.toFixed(4)),
    grossPnlUsdt: Number(effectiveGross.toFixed(4)),
    netPnlUsdt: Number(netPnlUsdt.toFixed(4)),
    roiPct,
    openedAtIso: new Date(openedAtMs).toISOString(),
    closedAtIso: new Date(closeTimeMs).toISOString(),
    durationSec,
    matchedTradeIds: closingFills.map((f) => f.id).filter(Boolean),
  };
}

/**
 * Merges enriched real fill details into an existing BotPnlTradeRecord without losing its id/archive metadata.
 */
export function applyEnrichedDetailsToRecord(
  record: BotPnlTradeRecord,
  details: EnrichedFuturesTradeDetails
): BotPnlTradeRecord {
  return {
    ...record,
    side: details.side,
    directionVerified: true,
    qty: details.qty,
    entryPrice: details.entryPrice,
    exitPrice: details.exitPrice,
    orderUsdt: details.marginUsdt > 0 ? details.marginUsdt : details.notionalUsdt,
    grossPnlUsdt: details.grossPnlUsdt,
    feeUsdt: Math.max(record.feeUsdt || 0, details.feeUsdt),
    netPnlUsdt: record.netPnlUsdt > 0 ? record.netPnlUsdt : details.netPnlUsdt,
    roiPct: details.roiPct !== 0 ? details.roiPct : record.roiPct,
    openedAtIso: details.openedAtIso,
    closedAtIso: details.closedAtIso,
  };
}
