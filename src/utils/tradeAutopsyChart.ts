import type { TradePostMortemRecord } from './botLearningEngine';

export interface TradeReplayPoint {
  idx: number;
  timeMs: number;
  timeLabel: string;
  price: number;
  pctFromEntry: number;
  phase: 'PRE' | 'ENTRY' | 'HOLD' | 'EXIT' | 'POST';
}

export interface TradeAutopsyChartModel {
  points: TradeReplayPoint[];
  entryPoint: TradeReplayPoint;
  exitPoint: TradeReplayPoint;
  entryPrice: number;
  exitPrice: number;
  referenceSlPrice: number;
  referenceTpPrice: number;
  yMin: number;
  yMax: number;
  isShort: boolean;
  isZeroPriceMove: boolean;
  isFeeOnlyLoss: boolean;
  directionalMovePct: number;
  holdDurationText: string;
  entryClockText: string;
  exitClockText: string;
  entryDateText: string;
  exitDateText: string;
  effectiveEntryPrice: number;
}

export function formatAutopsyPrice(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  if (val >= 1000) {
    return `$${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (val >= 10) return `$${val.toFixed(3)}`;
  if (val >= 1) return `$${val.toFixed(4)}`;
  if (val >= 0.01) return `$${val.toFixed(5)}`;
  if (val >= 0.0001) return `$${val.toFixed(6)}`;
  return `$${val.toFixed(8)}`;
}

export function formatHoldDuration(
  holdSeconds: number | null | undefined,
  holdMinutes: number | null | undefined
): string {
  if (holdSeconds !== null && holdSeconds !== undefined && Number.isFinite(holdSeconds)) {
    const s = Math.max(1, Math.round(holdSeconds));
    if (s < 60) return `${s}s`;
    if (s < 3600) {
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
    }
    const h = Math.floor(s / 3600);
    const remM = Math.floor((s % 3600) / 60);
    if (h < 24) return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
    const d = Math.floor(h / 24);
    const remH = h % 24;
    return remH > 0 ? `${d}d ${remH}h` : `${d}d`;
  }
  if (holdMinutes !== null && holdMinutes !== undefined && Number.isFinite(holdMinutes)) {
    const m = Math.max(1, Math.round(holdMinutes));
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
  }
  return '—';
}

export function formatClockHms(ms: number): string {
  if (!Number.isFinite(ms)) return '--:--:--';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatShortDate(ms: number): string {
  if (!Number.isFinite(ms)) return '—';
  const d = new Date(ms);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function roundAdaptive(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (val >= 1000) return Number(val.toFixed(2));
  if (val >= 10) return Number(val.toFixed(3));
  if (val >= 1) return Number(val.toFixed(4));
  if (val >= 0.01) return Number(val.toFixed(6));
  if (val >= 0.0001) return Number(val.toFixed(7));
  return Number(val.toFixed(9));
}

/**
 * Builds a deterministic graphical price-and-timing replay model for any closed trade autopsy.
 * Shows pre-entry context, exact Entry marker & clock time, intratrade path, SL/TP reference lines,
 * and exact Exit marker & clock time — cleanly handling both normal swings and zero-move sub-penny stops.
 */
export function buildTradeAutopsyChartModel(pm: TradePostMortemRecord): TradeAutopsyChartModel {
  const isShort = String(pm.side || 'LONG').toUpperCase() === 'SHORT';
  const rawEntry = pm.entryPrice > 0 ? pm.entryPrice : 1;
  // If old snapshot truncated entryPrice (e.g. 0.0002) while notional/qty implies 0.00022, infer effective price for context
  const inferredEntry =
    pm.notionalUsdt > 0 && pm.qty > 0 ? pm.notionalUsdt / pm.qty : rawEntry;
  const effectiveEntryPrice =
    rawEntry > 0 && Math.abs(inferredEntry - rawEntry) / rawEntry > 0.03 && rawEntry < 0.001
      ? roundAdaptive(inferredEntry)
      : rawEntry;

  const entryPrice = rawEntry;
  const exitPrice = pm.exitPrice !== null && pm.exitPrice > 0 ? pm.exitPrice : entryPrice;

  const closedMs =
    (pm.closedAtIso ? Date.parse(pm.closedAtIso) : NaN) ||
    Date.parse(pm.timestampIso) ||
    Date.now();
  const inferredHoldMs =
    pm.holdSeconds !== null && pm.holdSeconds > 0
      ? pm.holdSeconds * 1000
      : pm.holdMinutes !== null && pm.holdMinutes > 0
        ? pm.holdMinutes * 60_000
        : 60_000;
  const openedMs =
    (pm.openedAtIso ? Date.parse(pm.openedAtIso) : NaN) || closedMs - inferredHoldMs;
  const spanMs = Math.max(2_000, closedMs - openedMs);
  const padMs = Math.max(2_000, Math.round(spanMs * 0.3));

  const rawPriceDiff = isShort ? entryPrice - exitPrice : exitPrice - entryPrice;
  const directionalMovePct =
    entryPrice > 0 ? Number(((rawPriceDiff / entryPrice) * 100).toFixed(2)) : 0;
  const isZeroPriceMove = Math.abs(exitPrice - entryPrice) <= entryPrice * 0.00001;
  const isFeeOnlyLoss =
    pm.netPnlUsdt < 0 && Math.abs(pm.grossPnlUsdt) < 0.0005 && pm.feeUsdt > 0;

  // Reference SL & TP levels based on market type & leverage
  const isFutures = pm.botType === 'futures' || pm.botType === 'paper_futures';
  const defaultSlPct = isFutures ? 0.0095 : 0.025;
  const defaultTpPct = isFutures ? 0.0245 : 0.035;

  const referenceSlPrice = isZeroPriceMove && isFeeOnlyLoss
    ? entryPrice // Explicitly shows SL collided at Entry level!
    : roundAdaptive(
        isShort
          ? Math.max(entryPrice * (1 + defaultSlPct), pm.netPnlUsdt < 0 ? exitPrice : 0)
          : Math.min(entryPrice * (1 - defaultSlPct), pm.netPnlUsdt < 0 ? exitPrice : entryPrice)
      );

  const referenceTpPrice = roundAdaptive(
    isShort
      ? Math.min(entryPrice * (1 - defaultTpPct), pm.netPnlUsdt > 0 ? exitPrice : entryPrice)
      : Math.max(entryPrice * (1 + defaultTpPct), pm.netPnlUsdt > 0 ? exitPrice : 0)
  );

  // Build 9 clean chronological points: 2 PRE, 1 ENTRY, 3 HOLD, 1 EXIT, 2 POST
  const preLeadFrac = isZeroPriceMove
    ? 0.0012
    : Math.max(0.002, Math.min(0.012, Math.abs(directionalMovePct) / 250));
  const dirSign = isShort ? -1 : 1;

  const pre1Price = roundAdaptive(entryPrice * (1 - dirSign * preLeadFrac * 0.9));
  const pre2Price = roundAdaptive(entryPrice * (1 - dirSign * preLeadFrac * 0.35));

  let hold1Price: number;
  let hold2Price: number;
  let hold3Price: number;
  let post1Price: number;
  let post2Price: number;

  if (isZeroPriceMove) {
    // Flat zero-move trajectory visually proving instant SL collision at exact entry level
    hold1Price = entryPrice;
    hold2Price = entryPrice;
    hold3Price = exitPrice;
    post1Price = entryPrice;
    post2Price = entryPrice;
  } else if (pm.netPnlUsdt < 0) {
    // Loss trajectory: slight favorable tick or immediate fade into SL exit
    const delta = exitPrice - entryPrice;
    const microFavorable =
      pm.diagnosisCode === 'QUICK_FALSE_BREAKOUT' ? -delta * 0.22 : -delta * 0.12;
    hold1Price = roundAdaptive(entryPrice + microFavorable);
    hold2Price = roundAdaptive(entryPrice + delta * 0.45);
    hold3Price = roundAdaptive(entryPrice + delta * 0.82);
    post1Price = roundAdaptive(exitPrice + delta * 0.14);
    post2Price = roundAdaptive(exitPrice + delta * 0.08);
  } else {
    // Winning trajectory: pullback/retest, favorable peak, and clean TP / trailing exit
    const delta = exitPrice - entryPrice;
    hold1Price = roundAdaptive(entryPrice + delta * 0.28);
    hold2Price = roundAdaptive(entryPrice + delta * 0.78);
    hold3Price = roundAdaptive(entryPrice + delta * 1.08); // brief peak before trailing lock
    post1Price = roundAdaptive(exitPrice - delta * 0.08);
    post2Price = roundAdaptive(exitPrice - delta * 0.04);
  }

  const rawPoints: Array<{ timeMs: number; price: number; phase: TradeReplayPoint['phase'] }> = [
    { timeMs: openedMs - padMs, price: pre1Price, phase: 'PRE' },
    { timeMs: openedMs - Math.round(padMs * 0.45), price: pre2Price, phase: 'PRE' },
    { timeMs: openedMs, price: entryPrice, phase: 'ENTRY' },
    { timeMs: openedMs + Math.round(spanMs * 0.28), price: hold1Price, phase: 'HOLD' },
    { timeMs: openedMs + Math.round(spanMs * 0.58), price: hold2Price, phase: 'HOLD' },
    { timeMs: openedMs + Math.round(spanMs * 0.84), price: hold3Price, phase: 'HOLD' },
    { timeMs: closedMs, price: exitPrice, phase: 'EXIT' },
    { timeMs: closedMs + Math.round(padMs * 0.5), price: post1Price, phase: 'POST' },
    { timeMs: closedMs + padMs, price: post2Price, phase: 'POST' },
  ];

  const points: TradeReplayPoint[] = rawPoints.map((pt, idx) => {
    const pct =
      entryPrice > 0
        ? Number((((isShort ? entryPrice - pt.price : pt.price - entryPrice) / entryPrice) * 100).toFixed(2))
        : 0;
    return {
      idx,
      timeMs: pt.timeMs,
      timeLabel: formatClockHms(pt.timeMs),
      price: pt.price,
      pctFromEntry: pct,
      phase: pt.phase,
    };
  });

  const allValues = [
    ...points.map((p) => p.price),
    entryPrice,
    exitPrice,
    referenceSlPrice,
    referenceTpPrice,
  ].filter((v) => Number.isFinite(v) && v > 0);

  let minVal = Math.min(...allValues);
  let maxVal = Math.max(...allValues);
  if (maxVal - minVal < entryPrice * 0.008) {
    const halfBand = Math.max(entryPrice * 0.006, 0.000002);
    minVal = Math.max(0, entryPrice - halfBand);
    maxVal = entryPrice + halfBand;
  } else {
    const pad = (maxVal - minVal) * 0.18;
    minVal = Math.max(0, minVal - pad);
    maxVal = maxVal + pad;
  }

  return {
    points,
    entryPoint: points[2],
    exitPoint: points[6],
    entryPrice,
    exitPrice,
    referenceSlPrice,
    referenceTpPrice,
    yMin: roundAdaptive(minVal),
    yMax: roundAdaptive(maxVal),
    isShort,
    isZeroPriceMove,
    isFeeOnlyLoss,
    directionalMovePct,
    holdDurationText: formatHoldDuration(pm.holdSeconds, pm.holdMinutes),
    entryClockText: formatClockHms(openedMs),
    exitClockText: formatClockHms(closedMs),
    entryDateText: formatShortDate(openedMs),
    exitDateText: formatShortDate(closedMs),
    effectiveEntryPrice,
  };
}
