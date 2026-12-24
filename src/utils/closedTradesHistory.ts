import {
  consolidateClosedFuturesTrades,
  escapeSafeCsvCell,
  hasVerifiedTradeDirection,
  isNonTradeSettlementRecord,
  type BotPnlTradeRecord,
} from './botPnlAnalytics.ts';

export type ClosedTradeDuration =
  | '24h'
  | '3d'
  | '7d'
  | '14d'
  | '30d'
  | '90d'
  | 'all'
  | 'custom';

export type ClosedTradeMarketFilter = 'all' | 'spot' | 'futures';
export type ClosedTradeOutcomeFilter = 'all' | 'wins' | 'losses' | 'breakeven';
export type ClosedTradeSortBy =
  | 'newest'
  | 'oldest'
  | 'highest_profit'
  | 'biggest_loss'
  | 'largest_size'
  | 'longest_hold'
  | 'pair_asc';

export interface ClosedTradeRow {
  id: string;
  market: 'spot' | 'futures';
  pair: string;
  symbol: string;
  sideLabel: string;
  directionVerified: boolean;
  leverage: number;
  qty: number;
  entryPrice: number;
  exitPrice: number | null;
  orderUsdt: number;
  grossPnlUsdt: number;
  feeUsdt: number;
  fundingUsdt: number;
  netPnlUsdt: number;
  roiPct: number;
  openedAtIso: string;
  closedAtIso: string;
  closedMs: number;
  holdMinutes: number | null;
  orderId: string;
  note: string;
  outcome: 'win' | 'loss' | 'breakeven';
  source: BotPnlTradeRecord['source'];
}

export interface ClosedSymbolSummary {
  symbol: string;
  market: 'spot' | 'futures' | 'mixed';
  trades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRatePct: number;
  grossPnlUsdt: number;
  feesUsdt: number;
  netPnlUsdt: number;
}

export interface ClosedTradesSummaryStats {
  totalTrades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRatePct: number;
  walletNetPnlUsdt: number;
  tradesNetPnlUsdt: number;
  grossPnlUsdt: number;
  totalFeesUsdt: number;
  totalFundingUsdt: number;
  nonTradeSettlementCount: number;
  nonTradeSettlementNetUsdt: number;
  totalVolumeUsdt: number;
  avgWinUsdt: number;
  avgLossUsdt: number;
  profitFactor: number | null;
  riskRewardRatio: number | null;
  expectancyUsdt: number;
  maxWinStreak: number;
  maxLossStreak: number;
  avgHoldMinutes: number | null;
  bestTrade: ClosedTradeRow | null;
  worstTrade: ClosedTradeRow | null;
  symbolBreakdown: ClosedSymbolSummary[];
}

export interface ClosedTradesComputationInput {
  rawSpotRecords: BotPnlTradeRecord[];
  rawFuturesRecords: BotPnlTradeRecord[];
  duration: ClosedTradeDuration;
  customFrom?: string;
  customTo?: string;
  marketFilter: ClosedTradeMarketFilter;
  outcomeFilter: ClosedTradeOutcomeFilter;
  searchQuery?: string;
  sortBy: ClosedTradeSortBy;
  nowMs?: number;
}

export interface ClosedTradesComputationResult {
  rangeLabel: string;
  marketCounts: {
    all: number;
    spot: number;
    futures: number;
  };
  outcomeCounts: {
    all: number;
    wins: number;
    losses: number;
    breakeven: number;
  };
  trades: ClosedTradeRow[];
  summary: ClosedTradesSummaryStats;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const BREAKEVEN_EPSILON = 0.0005;

export const CLOSED_TRADE_DURATION_OPTIONS: { id: ClosedTradeDuration; label: string }[] = [
  { id: '24h', label: '24 Hrs' },
  { id: '3d', label: '3D' },
  { id: '7d', label: '7D' },
  { id: '14d', label: '14D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: 'all', label: 'All' },
  { id: 'custom', label: 'Custom' },
];

function resolveRecordClosedMs(rec: BotPnlTradeRecord): number {
  const fromIso = rec.closedAtIso ? Date.parse(rec.closedAtIso) : NaN;
  if (Number.isFinite(fromIso) && fromIso > 0) return fromIso;
  if (Number.isFinite(rec.timestampMs) && rec.timestampMs > 0) return rec.timestampMs;
  const fromOpen = rec.openedAtIso ? Date.parse(rec.openedAtIso) : NaN;
  if (Number.isFinite(fromOpen) && fromOpen > 0) return fromOpen;
  return 0;
}

function classifyOutcome(netPnlUsdt: number): 'win' | 'loss' | 'breakeven' {
  if (netPnlUsdt > BREAKEVEN_EPSILON) return 'win';
  if (netPnlUsdt < -BREAKEVEN_EPSILON) return 'loss';
  return 'breakeven';
}

function computeHoldMinutes(openedAtIso: string, closedMs: number): number | null {
  if (!openedAtIso || !Number.isFinite(closedMs) || closedMs <= 0) return null;
  const openMs = Date.parse(openedAtIso);
  if (!Number.isFinite(openMs) || openMs <= 0 || closedMs < openMs) return null;
  const diffMin = (closedMs - openMs) / 60_000;
  if (diffMin > 365 * 24 * 60) return null;
  return diffMin;
}

function resolveDateBounds(
  duration: ClosedTradeDuration,
  nowMs: number,
  customFrom?: string,
  customTo?: string
): { startMs: number | null; endMs: number; label: string } {
  if (duration === 'custom') {
    const startParsed =
      customFrom && /^\d{4}-\d{2}-\d{2}$/.test(customFrom.trim())
        ? Date.parse(`${customFrom.trim()}T00:00:00.000Z`)
        : NaN;
    const endParsed =
      customTo && /^\d{4}-\d{2}-\d{2}$/.test(customTo.trim())
        ? Date.parse(`${customTo.trim()}T23:59:59.999Z`)
        : NaN;
    const startMs = Number.isFinite(startParsed) ? startParsed : null;
    const endMs = Number.isFinite(endParsed) ? endParsed : nowMs;
    const label =
      customFrom || customTo
        ? `${customFrom || 'Start'} → ${customTo || 'Now'}`
        : 'Custom Range';
    return { startMs, endMs, label };
  }

  switch (duration) {
    case '24h':
      return { startMs: nowMs - DAY_MS, endMs: nowMs, label: 'Last 24 Hrs' };
    case '3d':
      return { startMs: nowMs - 3 * DAY_MS, endMs: nowMs, label: 'Last 3 Days' };
    case '7d':
      return { startMs: nowMs - 7 * DAY_MS, endMs: nowMs, label: 'Last 7 Days' };
    case '14d':
      return { startMs: nowMs - 14 * DAY_MS, endMs: nowMs, label: 'Last 14 Days' };
    case '30d':
      return { startMs: nowMs - 30 * DAY_MS, endMs: nowMs, label: 'Last 30 Days' };
    case '90d':
      return { startMs: nowMs - 90 * DAY_MS, endMs: nowMs, label: 'Last 90 Days' };
    case 'all':
    default:
      return { startMs: null, endMs: nowMs, label: 'All-Time' };
  }
}

function normalizePairLabel(pair: string, symbol: string): string {
  const cleanPair = String(pair || '').trim().toUpperCase();
  if (cleanPair.includes('/')) return cleanPair;
  if (cleanPair.endsWith('USDT') && cleanPair.length > 4) {
    return `${cleanPair.slice(0, -4)}/USDT`;
  }
  const cleanSym = String(symbol || '').trim().toUpperCase().replace(/USDT$/i, '');
  return cleanSym ? `${cleanSym}/USDT` : cleanPair || 'UNKNOWN';
}

function toClosedTradeRow(rec: BotPnlTradeRecord, market: 'spot' | 'futures'): ClosedTradeRow {
  const closedMs = resolveRecordClosedMs(rec);
  const symbol =
    String(rec.symbol || '')
      .trim()
      .toUpperCase()
      .replace(/USDT$/i, '') || 'UNKNOWN';
  const directionVerified = hasVerifiedTradeDirection(rec);
  const rawSide = String(rec.side || '').toUpperCase();
  const sideLabel =
    market === 'futures'
      ? directionVerified
        ? rawSide === 'SHORT'
          ? 'SHORT'
          : 'LONG'
        : '—'
      : rawSide === 'SELL'
        ? 'SELL'
        : 'LONG';
  const net = Number(rec.netPnlUsdt) || 0;
  const orderUsdt = Number(rec.orderUsdt) || 0;
  const roiPct =
    Number.isFinite(rec.roiPct) && rec.roiPct !== 0
      ? rec.roiPct
      : orderUsdt > 0
        ? (net / orderUsdt) * 100
        : 0;

  return {
    id: rec.id,
    market,
    pair: normalizePairLabel(rec.pair, symbol),
    symbol,
    sideLabel,
    directionVerified,
    leverage: Math.max(1, Number(rec.leverage) || 1),
    qty: Math.max(0, Number(rec.qty) || 0),
    entryPrice: Math.max(0, Number(rec.entryPrice) || 0),
    exitPrice: rec.exitPrice && Number(rec.exitPrice) > 0 ? Number(rec.exitPrice) : null,
    orderUsdt: Math.max(0, orderUsdt),
    grossPnlUsdt: Number(rec.grossPnlUsdt) || 0,
    feeUsdt: Math.abs(Number(rec.feeUsdt) || 0),
    fundingUsdt: Number(rec.fundingUsdt) || 0,
    netPnlUsdt: net,
    roiPct,
    openedAtIso: rec.openedAtIso || rec.closedAtIso || '',
    closedAtIso: rec.closedAtIso || (closedMs > 0 ? new Date(closedMs).toISOString() : ''),
    closedMs,
    holdMinutes: computeHoldMinutes(rec.openedAtIso, closedMs),
    orderId: String(rec.orderId || ''),
    note: String(rec.note || ''),
    outcome: classifyOutcome(net),
    source: rec.source,
  };
}

function inRange(closedMs: number, startMs: number | null, endMs: number): boolean {
  if (closedMs <= 0) return false;
  if (startMs !== null && closedMs < startMs) return false;
  if (closedMs > endMs) return false;
  return true;
}

export function computeClosedTradesView(
  input: ClosedTradesComputationInput
): ClosedTradesComputationResult {
  const nowMs = input.nowMs ?? Date.now();
  const { startMs, endMs, label: rangeLabel } = resolveDateBounds(
    input.duration,
    nowMs,
    input.customFrom,
    input.customTo
  );

  // Filter raw closed records into selected date range
  const rawSpotInRange = (input.rawSpotRecords || []).filter(
    (r) => r && r.status === 'CLOSED' && inRange(resolveRecordClosedMs(r), startMs, endMs)
  );
  const rawFuturesInRange = (input.rawFuturesRecords || []).filter(
    (r) => r && r.status === 'CLOSED' && inRange(resolveRecordClosedMs(r), startMs, endMs)
  );

  // Consolidate Real Futures partial fills and separate non-trade entry-fee/funding settlements
  const spotRows = rawSpotInRange.map((r) => toClosedTradeRow(r, 'spot'));
  const consolidatedFutures = consolidateClosedFuturesTrades(rawFuturesInRange);
  const futuresRows = consolidatedFutures.map((r) => toClosedTradeRow(r, 'futures'));

  const nonTradeSettlementsFutures = rawFuturesInRange.filter(isNonTradeSettlementRecord);
  const nonTradeSettlementNetFutures = nonTradeSettlementsFutures.reduce(
    (sum, r) => sum + (Number(r.netPnlUsdt) || 0),
    0
  );
  const nonTradeFeeFutures = nonTradeSettlementsFutures.reduce(
    (sum, r) => sum + Math.abs(Number(r.feeUsdt) || 0),
    0
  );
  const nonTradeFundingFutures = nonTradeSettlementsFutures.reduce(
    (sum, r) => sum + (Number(r.fundingUsdt) || 0),
    0
  );

  const marketCounts = {
    all: spotRows.length + futuresRows.length,
    spot: spotRows.length,
    futures: futuresRows.length,
  };

  let scopedRows: ClosedTradeRow[];
  if (input.marketFilter === 'spot') scopedRows = spotRows;
  else if (input.marketFilter === 'futures') scopedRows = futuresRows;
  else scopedRows = [...spotRows, ...futuresRows];

  const q = String(input.searchQuery || '').trim().toLowerCase();
  const searchedRows = q
    ? scopedRows.filter(
        (t) =>
          t.pair.toLowerCase().includes(q) ||
          t.symbol.toLowerCase().includes(q) ||
          t.orderId.toLowerCase().includes(q) ||
          t.note.toLowerCase().includes(q) ||
          t.sideLabel.toLowerCase().includes(q)
      )
    : scopedRows;

  const outcomeCounts = {
    all: searchedRows.length,
    wins: searchedRows.filter((t) => t.outcome === 'win').length,
    losses: searchedRows.filter((t) => t.outcome === 'loss').length,
    breakeven: searchedRows.filter((t) => t.outcome === 'breakeven').length,
  };

  const filteredRows =
    input.outcomeFilter === 'all'
      ? searchedRows
      : searchedRows.filter((t) =>
          input.outcomeFilter === 'wins'
            ? t.outcome === 'win'
            : input.outcomeFilter === 'losses'
              ? t.outcome === 'loss'
              : t.outcome === 'breakeven'
        );

  const sortedRows = [...filteredRows].sort((a, b) => {
    switch (input.sortBy) {
      case 'oldest':
        return a.closedMs - b.closedMs;
      case 'highest_profit':
        return b.netPnlUsdt - a.netPnlUsdt;
      case 'biggest_loss':
        return a.netPnlUsdt - b.netPnlUsdt;
      case 'largest_size':
        return b.orderUsdt - a.orderUsdt;
      case 'longest_hold':
        return (b.holdMinutes ?? -1) - (a.holdMinutes ?? -1);
      case 'pair_asc':
        return a.pair.localeCompare(b.pair) || b.closedMs - a.closedMs;
      case 'newest':
      default:
        return b.closedMs - a.closedMs;
    }
  });

  // Compute summary metrics on filtered rows (plus include non-trade settlements when unfiltered by search/outcome)
  const includeSettlementsInWalletSum =
    input.marketFilter !== 'spot' && input.outcomeFilter === 'all' && !q;

  const winsArr = sortedRows.filter((t) => t.outcome === 'win');
  const lossArr = sortedRows.filter((t) => t.outcome === 'loss');
  const beCount = sortedRows.filter((t) => t.outcome === 'breakeven').length;
  const totalTrades = sortedRows.length;
  const winRatePct = totalTrades > 0 ? (winsArr.length / totalTrades) * 100 : 0;

  const tradesNetPnlUsdt = sortedRows.reduce((s, t) => s + t.netPnlUsdt, 0);
  const tradesGrossPnlUsdt = sortedRows.reduce((s, t) => s + t.grossPnlUsdt, 0);
  const tradesFeeUsdt = sortedRows.reduce((s, t) => s + t.feeUsdt, 0);
  const tradesFundingUsdt = sortedRows.reduce((s, t) => s + t.fundingUsdt, 0);

  const walletNetPnlUsdt = includeSettlementsInWalletSum
    ? tradesNetPnlUsdt + nonTradeSettlementNetFutures
    : tradesNetPnlUsdt;
  const totalFeesUsdt = includeSettlementsInWalletSum
    ? tradesFeeUsdt + nonTradeFeeFutures
    : tradesFeeUsdt;
  const totalFundingUsdt = includeSettlementsInWalletSum
    ? tradesFundingUsdt + nonTradeFundingFutures
    : tradesFundingUsdt;

  const totalVolumeUsdt = sortedRows.reduce((s, t) => s + t.orderUsdt, 0);
  const grossWinSum = winsArr.reduce((s, t) => s + t.netPnlUsdt, 0);
  const grossLossSumAbs = Math.abs(lossArr.reduce((s, t) => s + t.netPnlUsdt, 0));

  const avgWinUsdt = winsArr.length > 0 ? grossWinSum / winsArr.length : 0;
  const avgLossUsdt = lossArr.length > 0 ? grossLossSumAbs / lossArr.length : 0;
  const profitFactor =
    grossLossSumAbs > 0 ? grossWinSum / grossLossSumAbs : grossWinSum > 0 ? null : 0;
  const riskRewardRatio = avgLossUsdt > 0 ? avgWinUsdt / avgLossUsdt : null;
  const expectancyUsdt = totalTrades > 0 ? tradesNetPnlUsdt / totalTrades : 0;

  // Streaks computed chronologically
  const chron = [...sortedRows].sort((a, b) => a.closedMs - b.closedMs);
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let curWin = 0;
  let curLoss = 0;
  for (const t of chron) {
    if (t.outcome === 'win') {
      curWin += 1;
      curLoss = 0;
      if (curWin > maxWinStreak) maxWinStreak = curWin;
    } else if (t.outcome === 'loss') {
      curLoss += 1;
      curWin = 0;
      if (curLoss > maxLossStreak) maxLossStreak = curLoss;
    } else {
      curWin = 0;
      curLoss = 0;
    }
  }

  const holds = sortedRows
    .map((t) => t.holdMinutes)
    .filter((m): m is number => m !== null && Number.isFinite(m));
  const avgHoldMinutes =
    holds.length > 0 ? holds.reduce((s, m) => s + m, 0) / holds.length : null;

  let bestTrade: ClosedTradeRow | null = null;
  let worstTrade: ClosedTradeRow | null = null;
  for (const t of sortedRows) {
    if (!bestTrade || t.netPnlUsdt > bestTrade.netPnlUsdt) bestTrade = t;
    if (!worstTrade || t.netPnlUsdt < worstTrade.netPnlUsdt) worstTrade = t;
  }

  // Per-symbol breakdown sorted by net P&L descending
  const bySym = new Map<
    string,
    {
      symbol: string;
      markets: Set<'spot' | 'futures'>;
      trades: number;
      wins: number;
      losses: number;
      breakeven: number;
      grossPnlUsdt: number;
      feesUsdt: number;
      netPnlUsdt: number;
    }
  >();
  for (const t of sortedRows) {
    const entry = bySym.get(t.symbol) ?? {
      symbol: t.symbol,
      markets: new Set<'spot' | 'futures'>(),
      trades: 0,
      wins: 0,
      losses: 0,
      breakeven: 0,
      grossPnlUsdt: 0,
      feesUsdt: 0,
      netPnlUsdt: 0,
    };
    entry.markets.add(t.market);
    entry.trades += 1;
    if (t.outcome === 'win') entry.wins += 1;
    else if (t.outcome === 'loss') entry.losses += 1;
    else entry.breakeven += 1;
    entry.grossPnlUsdt += t.grossPnlUsdt;
    entry.feesUsdt += t.feeUsdt;
    entry.netPnlUsdt += t.netPnlUsdt;
    bySym.set(t.symbol, entry);
  }

  const symbolBreakdown: ClosedSymbolSummary[] = Array.from(bySym.values())
    .map((e) => ({
      symbol: e.symbol,
      market: e.markets.size > 1 ? ('mixed' as const) : Array.from(e.markets)[0],
      trades: e.trades,
      wins: e.wins,
      losses: e.losses,
      breakeven: e.breakeven,
      winRatePct: e.trades > 0 ? (e.wins / e.trades) * 100 : 0,
      grossPnlUsdt: e.grossPnlUsdt,
      feesUsdt: e.feesUsdt,
      netPnlUsdt: e.netPnlUsdt,
    }))
    .sort((a, b) => b.netPnlUsdt - a.netPnlUsdt);

  return {
    rangeLabel,
    marketCounts,
    outcomeCounts,
    trades: sortedRows,
    summary: {
      totalTrades,
      wins: winsArr.length,
      losses: lossArr.length,
      breakeven: beCount,
      winRatePct,
      walletNetPnlUsdt,
      tradesNetPnlUsdt,
      grossPnlUsdt: tradesGrossPnlUsdt,
      totalFeesUsdt,
      totalFundingUsdt,
      nonTradeSettlementCount: includeSettlementsInWalletSum
        ? nonTradeSettlementsFutures.length
        : 0,
      nonTradeSettlementNetUsdt: includeSettlementsInWalletSum
        ? nonTradeSettlementNetFutures
        : 0,
      totalVolumeUsdt,
      avgWinUsdt,
      avgLossUsdt,
      profitFactor,
      riskRewardRatio,
      expectancyUsdt,
      maxWinStreak,
      maxLossStreak,
      avgHoldMinutes,
      bestTrade,
      worstTrade,
      symbolBreakdown,
    },
  };
}

export function buildClosedTradesCsv(
  modeLabel: string,
  result: ClosedTradesComputationResult
): string {
  const headers = [
    'Mode',
    'Range',
    'Closed At (ISO)',
    'Market',
    'Pair',
    'Direction',
    'Leverage',
    'Qty',
    'Entry Price',
    'Exit Price',
    'Order Size (USDT)',
    'Hold Minutes',
    'Gross PnL (USDT)',
    'Fees (USDT)',
    'Funding (USDT)',
    'Net PnL (USDT)',
    'ROI (%)',
    'Outcome',
    'Order ID',
    'Note',
  ];

  const lines = [headers.map((h) => escapeSafeCsvCell(h)).join(',')];
  for (const t of result.trades) {
    lines.push(
      [
        modeLabel,
        result.rangeLabel,
        t.closedAtIso,
        t.market.toUpperCase(),
        t.pair,
        t.sideLabel,
        `${t.leverage}x`,
        t.qty > 0 ? t.qty : '',
        t.entryPrice > 0 ? t.entryPrice : '',
        t.exitPrice ?? '',
        t.orderUsdt > 0 ? t.orderUsdt.toFixed(2) : '',
        t.holdMinutes !== null ? t.holdMinutes.toFixed(1) : '',
        t.grossPnlUsdt.toFixed(4),
        t.feeUsdt.toFixed(4),
        t.fundingUsdt.toFixed(4),
        t.netPnlUsdt.toFixed(4),
        t.roiPct.toFixed(2),
        t.outcome.toUpperCase(),
        t.orderId,
        t.note,
      ]
        .map((v) => escapeSafeCsvCell(v))
        .join(',')
    );
  }

  lines.push('');
  lines.push(
    [
      'SUMMARY',
      result.rangeLabel,
      `Trades: ${result.summary.totalTrades}`,
      `W/L/BE: ${result.summary.wins}/${result.summary.losses}/${result.summary.breakeven}`,
      `WinRate: ${result.summary.winRatePct.toFixed(2)}%`,
      `Net PnL Sum (Wallet-Exact): ${result.summary.walletNetPnlUsdt.toFixed(4)}`,
      `Gross PnL: ${result.summary.grossPnlUsdt.toFixed(4)}`,
      `Total Fees: ${result.summary.totalFeesUsdt.toFixed(4)}`,
      `Funding: ${result.summary.totalFundingUsdt.toFixed(4)}`,
      `Expectancy: ${result.summary.expectancyUsdt.toFixed(4)}`,
    ]
      .map((v) => escapeSafeCsvCell(v))
      .join(',')
  );
  return lines.join('\n');
}
