/**
 * Pure business logic for Real Binance Trade Validation & Duration-Wise P&L Proof.
 * Replaces dummy/simulated backtest numbers with exact metrics derived from the user's
 * real Binance account balances, real open Spot/Futures positions, and real executed fills.
 */

import type { BotPnlTradeRecord } from './botPnlAnalytics.ts';
import type { BinanceAllBalancesSummary } from './binanceAllBalances.ts';

export type RealDurationBucket = 'intraday' | 'swing' | 'positional' | 'long_term';

export const REAL_DURATION_ORDER: RealDurationBucket[] = [
  'intraday',
  'swing',
  'positional',
  'long_term',
];

export const REAL_DURATION_META: Record<
  RealDurationBucket,
  { label: string; rangeLabel: string }
> = {
  intraday: { label: 'Intraday (< 24h)', rangeLabel: '< 24 hours' },
  swing: { label: 'Swing (1–30d)', rangeLabel: '1–30 days' },
  positional: { label: 'Positional (1–3M)', rangeLabel: '30–90 days' },
  long_term: { label: 'Long-Term (3M+)', rangeLabel: '90+ days' },
};

export interface RealBinanceOpenPosition {
  symbol: string;
  pair: string;
  market: 'spot' | 'futures';
  qty: number;
  avgEntryPrice: number;
  livePrice: number;
  costBasisUsd: number;
  currentValueUsd: number;
  unrealizedPnlUsd: number;
  unrealizedPnlPct: number;
  takeProfitPrice: number | null;
  stopLossPrice: number | null;
  hasOpenProtectionOrder: boolean;
  openOrderIds: number[];
  entryTimeIso: string | null;
  holdDurationMs: number;
  durationBucket: RealDurationBucket;
}

export interface RealBinanceExecutedTrade {
  id: string;
  orderId?: string;
  symbol: string;
  pair: string;
  market: 'spot' | 'futures';
  side: string;
  qty: number;
  entryPrice: number;
  exitPrice: number;
  orderUsd: number;
  grossPnlUsd: number;
  feeUsd: number;
  netPnlUsd: number;
  roiPct: number;
  openedAtIso: string;
  closedAtIso: string;
  holdDurationMs: number;
  holdDurationLabel: string;
  durationBucket: RealDurationBucket;
  outcome: 'WIN' | 'LOSS' | 'BREAKEVEN';
  note?: string;
}

export interface RealDurationBreakdownRow {
  bucket: RealDurationBucket;
  label: string;
  rangeLabel: string;
  tradeCount: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netPnlUsd: number;
  avgRoiPct: number;
  profitFactor: number | null;
  avgHoldLabel: string;
}

export interface RealEquityCurvePoint {
  label: string;
  timestampMs: number;
  cumulativePnlUsd: number;
  tradePnlUsd: number;
  symbol: string;
  isLiveMark?: boolean;
}

export interface BinanceRealValidationReport {
  configured: boolean;
  connected: boolean;
  endpointHost: string;
  syncedAtIso: string;
  message: string;
  account: {
    grandTotalUsd: number;
    availableUsd: number;
    lockedUsd: number;
    unrealizedPnlUsd: number;
    uniqueAssetsCount: number;
    wallets: BinanceAllBalancesSummary['wallets'];
  };
  kpis: {
    closedTradesCount: number;
    openPositionsCount: number;
    protectedOpenCount: number;
    wins: number;
    losses: number;
    breakevens: number;
    winRatePct: number | null;
    realizedNetPnlUsd: number;
    unrealizedPnlUsd: number;
    combinedNetPnlUsd: number;
    totalFeesUsd: number;
    totalClosedVolumeUsd: number;
    deployedCostBasisUsd: number;
    openCurrentValueUsd: number;
    profitFactor: number | null;
    avgWinPct: number | null;
    avgLossPct: number | null;
  };
  byDuration: RealDurationBreakdownRow[];
  equityCurve: RealEquityCurvePoint[];
  openPositions: RealBinanceOpenPosition[];
  closedTrades: RealBinanceExecutedTrade[];
  scannedSymbols: string[];
}

export function classifyRealHoldDuration(holdDurationMs: number): RealDurationBucket {
  const safeMs = Math.max(0, Number.isFinite(holdDurationMs) ? holdDurationMs : 0);
  const hours = safeMs / (1000 * 60 * 60);
  if (hours < 24) return 'intraday';
  const days = hours / 24;
  if (days <= 30) return 'swing';
  if (days <= 90) return 'positional';
  return 'long_term';
}

export function formatHoldDurationCompact(holdDurationMs: number): string {
  if (!Number.isFinite(holdDurationMs) || holdDurationMs <= 0) return '< 1m';
  const totalMinutes = Math.round(holdDurationMs / (1000 * 60));
  if (totalMinutes < 1) return '< 1m';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const totalHours = Math.floor(totalMinutes / 60);
  const remMin = totalMinutes % 60;
  if (totalHours < 24) {
    return remMin > 0 ? `${totalHours}h ${remMin}m` : `${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (days < 30) {
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  }
  const months = Math.floor(days / 30);
  const remDays = days % 30;
  return remDays > 0 ? `${months}mo ${remDays}d` : `${months}mo`;
}

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function round4(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(4));
}

export function buildBinanceRealValidationReport(input: {
  balances: BinanceAllBalancesSummary;
  closedRecords: BotPnlTradeRecord[];
  openPositionsRaw: Array<{
    symbol: string;
    pair: string;
    market?: 'spot' | 'futures';
    qty: number;
    avgEntryPrice: number;
    livePrice: number;
    costBasisUsd: number;
    currentValueUsd: number;
    unrealizedPnlUsd: number;
    unrealizedPnlPct: number;
    takeProfitPrice?: number | null;
    stopLossPrice?: number | null;
    hasOpenProtectionOrder?: boolean;
    openOrderIds?: number[];
    entryTimeIso?: string | null;
  }>;
  scannedSymbols: string[];
  nowMs?: number;
}): BinanceRealValidationReport {
  const nowMs = input.nowMs ?? Date.now();
  const syncedAtIso = new Date(nowMs).toISOString();

  // 1. Normalize open positions
  const openPositions: RealBinanceOpenPosition[] = input.openPositionsRaw
    .filter((p) => Number.isFinite(p.qty) && p.qty > 0 && p.currentValueUsd > 0)
    .map((p) => {
      const entryMs = p.entryTimeIso ? Date.parse(p.entryTimeIso) : NaN;
      const holdMs = Number.isFinite(entryMs) ? Math.max(0, nowMs - entryMs) : 0;
      return {
        symbol: String(p.symbol || '').toUpperCase(),
        pair: p.pair || `${String(p.symbol || '').toUpperCase()}/USDT`,
        market: (p.market === 'futures' ? 'futures' : 'spot') as 'spot' | 'futures',
        qty: p.qty,
        avgEntryPrice: p.avgEntryPrice,
        livePrice: p.livePrice,
        costBasisUsd: round2(p.costBasisUsd),
        currentValueUsd: round2(p.currentValueUsd),
        unrealizedPnlUsd: round2(p.unrealizedPnlUsd),
        unrealizedPnlPct: round2(p.unrealizedPnlPct),
        takeProfitPrice: typeof p.takeProfitPrice === 'number' && p.takeProfitPrice > 0 ? p.takeProfitPrice : null,
        stopLossPrice: typeof p.stopLossPrice === 'number' && p.stopLossPrice > 0 ? p.stopLossPrice : null,
        hasOpenProtectionOrder: Boolean(p.hasOpenProtectionOrder),
        openOrderIds: Array.isArray(p.openOrderIds) ? p.openOrderIds : [],
        entryTimeIso: p.entryTimeIso || null,
        holdDurationMs: holdMs,
        durationBucket: classifyRealHoldDuration(holdMs),
      };
    })
    .sort((a, b) => b.currentValueUsd - a.currentValueUsd);

  // 2. Normalize closed real exchange trades (strictly real CLOSED records)
  const closedTrades: RealBinanceExecutedTrade[] = input.closedRecords
    .filter((r) => r.status === 'CLOSED')
    .map((r) => {
      const openedMs = r.openedAtIso ? Date.parse(r.openedAtIso) : r.timestampMs;
      const closedMs = r.closedAtIso ? Date.parse(r.closedAtIso) : r.timestampMs;
      const holdMs =
        Number.isFinite(openedMs) && Number.isFinite(closedMs)
          ? Math.max(0, closedMs - openedMs)
          : 0;
      const netPnlUsd = round4(r.netPnlUsdt);
      const outcome: 'WIN' | 'LOSS' | 'BREAKEVEN' =
        netPnlUsd > 0.0005 ? 'WIN' : netPnlUsd < -0.0005 ? 'LOSS' : 'BREAKEVEN';

      return {
        id: r.id,
        orderId: r.orderId ?? undefined,
        symbol: String(r.symbol || '').toUpperCase(),
        pair: r.pair || `${String(r.symbol || '').toUpperCase()}/USDT`,
        market: (r.botType === 'futures' ? 'futures' : 'spot') as 'spot' | 'futures',
        side: r.side,
        qty: r.qty,
        entryPrice: r.entryPrice,
        exitPrice: r.exitPrice ?? r.entryPrice,
        orderUsd: round2(r.orderUsdt),
        grossPnlUsd: round4(r.grossPnlUsdt),
        feeUsd: round4(Math.abs(r.feeUsdt)),
        netPnlUsd,
        roiPct: round2(r.roiPct),
        openedAtIso: r.openedAtIso || r.closedAtIso || syncedAtIso,
        closedAtIso: r.closedAtIso || r.openedAtIso || syncedAtIso,
        holdDurationMs: holdMs,
        holdDurationLabel: formatHoldDurationCompact(holdMs),
        durationBucket: classifyRealHoldDuration(holdMs),
        outcome,
        note: r.note,
      };
    })
    .sort((a, b) => Date.parse(b.closedAtIso) - Date.parse(a.closedAtIso));

  // 3. Aggregate real KPIs
  const winsList = closedTrades.filter((t) => t.outcome === 'WIN');
  const lossesList = closedTrades.filter((t) => t.outcome === 'LOSS');
  const breakevensList = closedTrades.filter((t) => t.outcome === 'BREAKEVEN');
  const directionalCount = winsList.length + lossesList.length;

  const grossProfitUsd = winsList.reduce((s, t) => s + t.netPnlUsd, 0);
  const grossLossUsd = Math.abs(lossesList.reduce((s, t) => s + t.netPnlUsd, 0));

  const profitFactor: number | null =
    directionalCount === 0
      ? null
      : grossLossUsd > 0
        ? round2(grossProfitUsd / grossLossUsd)
        : grossProfitUsd > 0
          ? 99.99
          : 0;

  const winRatePct: number | null =
    directionalCount > 0 ? round2((winsList.length / directionalCount) * 100) : null;

  const avgWinPct: number | null =
    winsList.length > 0
      ? round2(winsList.reduce((s, t) => s + t.roiPct, 0) / winsList.length)
      : null;

  const avgLossPct: number | null =
    lossesList.length > 0
      ? round2(lossesList.reduce((s, t) => s + t.roiPct, 0) / lossesList.length)
      : null;

  const realizedNetPnlUsd = round2(closedTrades.reduce((s, t) => s + t.netPnlUsd, 0));
  const openUnrealizedPnlUsd = round2(
    openPositions.reduce((s, p) => s + p.unrealizedPnlUsd, 0)
  );
  const combinedNetPnlUsd = round2(realizedNetPnlUsd + openUnrealizedPnlUsd);
  const totalFeesUsd = round4(closedTrades.reduce((s, t) => s + t.feeUsd, 0));
  const totalClosedVolumeUsd = round2(closedTrades.reduce((s, t) => s + t.orderUsd, 0));
  const deployedCostBasisUsd = round2(openPositions.reduce((s, p) => s + p.costBasisUsd, 0));
  const openCurrentValueUsd = round2(openPositions.reduce((s, p) => s + p.currentValueUsd, 0));
  const protectedOpenCount = openPositions.filter((p) => p.hasOpenProtectionOrder).length;

  // 4. Duration-wise breakdown strictly from real closed trades
  const byDuration: RealDurationBreakdownRow[] = REAL_DURATION_ORDER.map((bucket) => {
    const rows = closedTrades.filter((t) => t.durationBucket === bucket);
    const w = rows.filter((t) => t.outcome === 'WIN');
    const l = rows.filter((t) => t.outcome === 'LOSS');
    const dir = w.length + l.length;
    const net = round2(rows.reduce((s, t) => s + t.netPnlUsd, 0));
    const avgRoi =
      rows.length > 0 ? round2(rows.reduce((s, t) => s + t.roiPct, 0) / rows.length) : 0;
    const gp = w.reduce((s, t) => s + t.netPnlUsd, 0);
    const gl = Math.abs(l.reduce((s, t) => s + t.netPnlUsd, 0));
    const pf: number | null =
      dir === 0 ? null : gl > 0 ? round2(gp / gl) : gp > 0 ? 99.99 : 0;
    const avgHoldMs =
      rows.length > 0
        ? rows.reduce((s, t) => s + t.holdDurationMs, 0) / rows.length
        : 0;

    return {
      bucket,
      label: REAL_DURATION_META[bucket].label,
      rangeLabel: REAL_DURATION_META[bucket].rangeLabel,
      tradeCount: rows.length,
      wins: w.length,
      losses: l.length,
      winRatePct: dir > 0 ? round2((w.length / dir) * 100) : 0,
      netPnlUsd: net,
      avgRoiPct: avgRoi,
      profitFactor: pf,
      avgHoldLabel: rows.length > 0 ? `${formatHoldDurationCompact(avgHoldMs)} avg` : '0 trades',
    };
  });

  // 5. Chronological Real Cumulative P&L Curve
  const chronological = [...closedTrades].sort(
    (a, b) => Date.parse(a.closedAtIso) - Date.parse(b.closedAtIso)
  );
  const equityCurve: RealEquityCurvePoint[] = [];
  let runningPnl = 0;

  if (chronological.length > 0) {
    const firstTs = Date.parse(chronological[0].closedAtIso) - 3600_000;
    equityCurve.push({
      label: 'Start',
      timestampMs: Number.isFinite(firstTs) ? firstTs : nowMs - 86400_000,
      cumulativePnlUsd: 0,
      tradePnlUsd: 0,
      symbol: 'START',
    });
  }

  for (const t of chronological) {
    runningPnl = round2(runningPnl + t.netPnlUsd);
    const ts = Date.parse(t.closedAtIso);
    const d = new Date(Number.isFinite(ts) ? ts : nowMs);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
    equityCurve.push({
      label,
      timestampMs: Number.isFinite(ts) ? ts : nowMs,
      cumulativePnlUsd: runningPnl,
      tradePnlUsd: round2(t.netPnlUsd),
      symbol: t.symbol,
    });
  }

  if (openPositions.length > 0 || equityCurve.length > 0) {
    equityCurve.push({
      label: 'Now (Live)',
      timestampMs: nowMs,
      cumulativePnlUsd: round2(runningPnl + openUnrealizedPnlUsd),
      tradePnlUsd: openUnrealizedPnlUsd,
      symbol: 'LIVE',
      isLiveMark: true,
    });
  }

  const message = !input.balances.configured
    ? 'Configure your Binance API keys in Settings → Secrets to load your real Binance account performance, open orders, and executed trade history.'
    : !input.balances.connected
      ? input.balances.message
      : `Live Binance Account Proof synced (${closedTrades.length} real closed trade${closedTrades.length === 1 ? '' : 's'}, ${openPositions.length} live open position${openPositions.length === 1 ? '' : 's'}, $${input.balances.grandTotalUsd.toFixed(2)} total equity).`;

  return {
    configured: input.balances.configured,
    connected: input.balances.connected,
    endpointHost: input.balances.endpointHost,
    syncedAtIso,
    message,
    account: {
      grandTotalUsd: input.balances.grandTotalUsd,
      availableUsd: input.balances.totalAvailableUsd,
      lockedUsd: input.balances.totalLockedUsd,
      unrealizedPnlUsd: openUnrealizedPnlUsd,
      uniqueAssetsCount: input.balances.uniqueAssetsCount,
      wallets: input.balances.wallets,
    },
    kpis: {
      closedTradesCount: closedTrades.length,
      openPositionsCount: openPositions.length,
      protectedOpenCount,
      wins: winsList.length,
      losses: lossesList.length,
      breakevens: breakevensList.length,
      winRatePct,
      realizedNetPnlUsd,
      unrealizedPnlUsd: openUnrealizedPnlUsd,
      combinedNetPnlUsd,
      totalFeesUsd,
      totalClosedVolumeUsd,
      deployedCostBasisUsd,
      openCurrentValueUsd,
      profitFactor,
      avgWinPct,
      avgLossPct,
    },
    byDuration,
    equityCurve,
    openPositions,
    closedTrades,
    scannedSymbols: input.scannedSymbols,
  };
}
