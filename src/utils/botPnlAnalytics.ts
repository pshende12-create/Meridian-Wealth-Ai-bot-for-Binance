import type { LiveSpotTradeRecord } from './binanceLiveMonitor.ts';
import type { OpenFuturesPosition } from './binanceFuturesScalper.ts';
import type { BinanceBotClosedTrade, BinanceBotPosition } from './binanceAiBot.ts';
import type { PaperFuturesClosedTrade, PaperFuturesPosition } from './binanceFuturesPaperEngine.ts';
import { detectRallySelectedTradeRemark } from './rallyHunterEngine.ts';

export type BotPnlKind = 'spot' | 'futures' | 'paper_spot' | 'paper_futures';

export function isPaperBotKind(botType: BotPnlKind): boolean {
  return botType === 'paper_spot' || botType === 'paper_futures';
}

export function getBotPnlFileSlug(botType: BotPnlKind): string {
  if (botType === 'spot') return 'real-spot-bot';
  if (botType === 'futures') return 'real-futures-scalp';
  if (botType === 'paper_spot') return 'paper-spot-bot';
  return 'paper-futures-scalp';
}

export type PnlTimeframeId =
  | '1h'
  | '3h'
  | '6h'
  | '12h'
  | '24h'
  | '1w'
  | '1m'
  | '1y'
  | '5y'
  | 'all';

export interface PnlTimeframeDefinition {
  id: PnlTimeframeId;
  label: string;
  shortLabel: string;
  durationMs: number | null; // null = All Time
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const PNL_TIMEFRAMES: readonly PnlTimeframeDefinition[] = [
  { id: '1h', label: '1 Hr', shortLabel: '1H', durationMs: 1 * HOUR_MS },
  { id: '3h', label: '3 Hrs', shortLabel: '3H', durationMs: 3 * HOUR_MS },
  { id: '6h', label: '6 Hrs', shortLabel: '6H', durationMs: 6 * HOUR_MS },
  { id: '12h', label: '12 Hrs', shortLabel: '12H', durationMs: 12 * HOUR_MS },
  { id: '24h', label: '24 Hrs', shortLabel: '24H', durationMs: 24 * HOUR_MS },
  { id: '1w', label: '1 Week', shortLabel: '1W', durationMs: 7 * DAY_MS },
  { id: '1m', label: '1 Month', shortLabel: '1M', durationMs: 30 * DAY_MS },
  { id: '1y', label: '1 Year', shortLabel: '1Y', durationMs: 365 * DAY_MS },
  { id: '5y', label: '5 Years', shortLabel: '5Y', durationMs: 5 * 365 * DAY_MS },
  { id: 'all', label: 'All Time', shortLabel: 'ALL', durationMs: null },
] as const;

export const VALID_PNL_TIMEFRAME_IDS = new Set<string>(PNL_TIMEFRAMES.map((t) => t.id));

export function sanitizePnlTimeframe(raw: unknown): PnlTimeframeId {
  const s = String(raw || '').trim().toLowerCase();
  return VALID_PNL_TIMEFRAME_IDS.has(s) ? (s as PnlTimeframeId) : '24h';
}

export interface BotPnlTradeRecord {
  id: string;
  botType: BotPnlKind;
  source: 'binance_exchange' | 'bot_ledger' | 'paper_sim';
  symbol: string;
  pair: string;
  side: 'BUY' | 'SELL' | 'LONG' | 'SHORT';
  status: 'CLOSED' | 'OPEN' | 'TEST';
  orderId: string | null;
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
  closedAtIso: string | null;
  timestampMs: number;
  note: string;
  directionVerified?: boolean;
  rallySelected?: boolean;
  selectionRemark?: string;
}

export interface BinanceFuturesIncomeRaw {
  symbol?: string;
  incomeType?: string;
  income?: string | number;
  asset?: string;
  time?: number;
  tranId?: string | number;
  tradeId?: string | number;
  info?: string;
}

export interface BinanceSpotFillRaw {
  id?: number | string;
  orderId?: number | string;
  symbol?: string;
  price?: string | number;
  qty?: string | number;
  quoteQty?: string | number;
  commission?: string | number;
  commissionAsset?: string;
  time?: number;
  isBuyer?: boolean;
}

export interface AssetPnlBreakdownRow {
  symbol: string;
  pair: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  volumeUsdt: number;
  feesUsdt: number;
  netPnlUsdt: number;
  avgPnlUsdt: number;
}

export interface DirectionPnlRow {
  direction: 'LONG / BUY' | 'SHORT / SELL';
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  volumeUsdt: number;
  feesUsdt: number;
  grossPnlUsdt: number;
  netPnlUsdt: number;
  avgPnlUsdt: number;
}

export interface SessionPnlRow {
  sessionId: 'asia' | 'europe' | 'us_overlap' | 'late_us';
  label: string;
  hoursUtc: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  volumeUsdt: number;
  feesUsdt: number;
  netPnlUsdt: number;
}

export interface FilteredTradeTotals {
  count: number;
  closedCount: number;
  openCount: number;
  totalVolumeUsdt: number;
  totalGrossPnlUsdt: number;
  totalFeesUsdt: number;
  totalFundingUsdt: number;
  totalNetPnlUsdt: number;
  weightedRoiPct: number;
}

export interface EquityCurvePoint {
  index: number;
  label: string;
  timestampIso: string;
  tradePnlUsdt: number;
  cumulativePnlUsdt: number;
  symbol: string;
}

export interface BotPnlSummaryMetrics {
  timeframe: PnlTimeframeId;
  timeframeLabel: string;
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  openInProfitCount: number;
  openInLossCount: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRatePct: number;
  grossPnlUsdt: number;
  totalFeesUsdt: number;
  totalFundingUsdt: number;
  realizedPnlUsdt: number;
  unrealizedPnlUsdt: number;
  netPnlUsdt: number;
  avgWinUsdt: number;
  avgLossUsdt: number;
  riskRewardRatio: number;
  profitFactor: number;
  expectancyUsdt: number;
  recoveryFactor: number;
  bestTradeUsdt: number;
  worstTradeUsdt: number;
  bestTradePair: string | null;
  worstTradePair: string | null;
  bestWorstIncludesOpen: boolean;
  maxDrawdownUsdt: number;
  totalVolumeUsdt: number;
  avgTradeSizeUsdt: number;
  roiOnVolumePct: number;
  feeDragPct: number;
  maxWinStreak: number;
  maxLossStreak: number;
  currentStreakType: 'WIN' | 'LOSS' | 'NONE';
  currentStreakCount: number;
  avgHoldMinutes: number;
}

export interface TimeframeQuickSummary {
  timeframe: PnlTimeframeId;
  label: string;
  shortLabel: string;
  netPnlUsdt: number;
  trades: number;
  winRatePct: number;
}

export interface BotPnlAnalysisResult {
  summary: BotPnlSummaryMetrics;
  filteredRecords: BotPnlTradeRecord[];
  filteredTotals: FilteredTradeTotals;
  assetBreakdown: AssetPnlBreakdownRow[];
  directionBreakdown: DirectionPnlRow[];
  sessionBreakdown: SessionPnlRow[];
  equityCurve: EquityCurvePoint[];
  insights: string[];
}

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Number(n.toFixed(2));
}

function round4(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Number(n.toFixed(4));
}

function roundPricePrecision(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= 1000) return Number(n.toFixed(2));
  if (n >= 10) return Number(n.toFixed(3));
  if (n >= 1) return Number(n.toFixed(4));
  if (n >= 0.1) return Number(n.toFixed(5));
  if (n >= 0.01) return Number(n.toFixed(6));
  if (n >= 0.001) return Number(n.toFixed(7));
  if (n >= 0.0001) return Number(n.toFixed(8));
  return Number(n.toFixed(10));
}

/**
 * Parses raw Binance USDT-M Futures `/fapi/v1/income` rows (REALIZED_PNL, COMMISSION, FUNDING_FEE)
 * into clean per-settlement P&L records with exact net profit after fees & funding.
 */
/**
 * Returns true when a Binance Futures `/fapi/v1/income` record is a fee-only opening commission
 * or 8-hour funding settlement rather than a closed directional trade.
 * These rows MUST stay in P&L/fee/funding totals so net P&L matches Binance to the penny,
 * but MUST NOT be counted as standalone winning/losing trades.
 */
export function isNonTradeSettlementRecord(rec: BotPnlTradeRecord): boolean {
  if (!rec || rec.botType !== 'futures' || rec.source !== 'binance_exchange') return false;
  if (rec.status !== 'CLOSED') return false;
  const note = String(rec.note || '');
  const grossAbs = Math.abs(Number(rec.grossPnlUsdt) || 0);
  const fee = Math.abs(Number(rec.feeUsdt) || 0);
  const funding = Number(rec.fundingUsdt) || 0;
  const hasRealPrices = Number(rec.entryPrice) > 0 && Number(rec.exitPrice) > 0;

  if (/8h funding settlement/i.test(note) || (funding !== 0 && grossAbs < 1e-9)) {
    return true;
  }
  if (/entry commission fee/i.test(note)) {
    return true;
  }
  if (grossAbs < 1e-9 && fee > 0 && !hasRealPrices) {
    return true;
  }
  return false;
}

/**
 * Returns false for unenriched Binance Futures `/fapi/v1/income` rows whose direction was not
 * verified via `/fapi/v1/userTrades` or the bot's local ledger (prevents fake LONG/SHORT skew).
 */
export function hasVerifiedTradeDirection(rec: BotPnlTradeRecord): boolean {
  if (!rec) return false;
  if (rec.directionVerified === false) return false;
  if (rec.botType !== 'futures' || rec.source !== 'binance_exchange') return true;
  if (isNonTradeSettlementRecord(rec)) return false;
  if (Number(rec.entryPrice) > 0 && Number(rec.exitPrice) > 0) return true;
  if (/^Binance Futures realized fill/i.test(String(rec.note || ''))) return false;
  return true;
}

/**
 * Filters out entry-fee-only & funding settlements and consolidates partial-fill closing rows
 * sharing the same Futures symbol, realized P&L sign, and 5-second execution window into
 * single real closed trades for accurate Win Rate, W/L counts, Profit Factor, and AI Brain learning.
 */
export function consolidateClosedFuturesTrades(
  records: BotPnlTradeRecord[]
): BotPnlTradeRecord[] {
  const passthrough: BotPnlTradeRecord[] = [];
  const futGroups = new Map<string, BotPnlTradeRecord[]>();

  for (const rec of records || []) {
    if (!rec || rec.status !== 'CLOSED') continue;
    if (isNonTradeSettlementRecord(rec)) continue;

    if (rec.botType !== 'futures' || rec.source !== 'binance_exchange') {
      passthrough.push(rec);
      continue;
    }

    const sym = String(rec.symbol || '').toUpperCase().replace(/USDT$/i, '') || 'UNKNOWN';
    const ts = resolveSafeTimestampMs(rec);
    const gross = Number(rec.grossPnlUsdt) || 0;
    const sign = gross > 0 ? 'POS' : gross < 0 ? 'NEG' : 'ZERO';
    const dirBucket = hasVerifiedTradeDirection(rec)
      ? String(rec.side || '').toUpperCase()
      : sign;
    const key = `${sym}:${dirBucket}:${Math.floor(ts / 5000)}`;
    const list = futGroups.get(key) ?? [];
    list.push(rec);
    futGroups.set(key, list);
  }

  for (const group of futGroups.values()) {
    if (group.length === 1) {
      passthrough.push(group[0]);
      continue;
    }
    const sorted = [...group].sort(
      (a, b) => resolveSafeTimestampMs(b) - resolveSafeTimestampMs(a)
    );
    const primary =
      sorted.find((r) => Number(r.entryPrice) > 0 && Number(r.exitPrice) > 0) || sorted[0];
    const grossSum = round4(sorted.reduce((s, r) => s + (Number(r.grossPnlUsdt) || 0), 0));
    const feeSum = round4(sorted.reduce((s, r) => s + (Number(r.feeUsdt) || 0), 0));
    const fundingSum = round4(sorted.reduce((s, r) => s + (Number(r.fundingUsdt) || 0), 0));
    const netSum = round4(sorted.reduce((s, r) => s + (Number(r.netPnlUsdt) || 0), 0));
    const qtySum = round4(sorted.reduce((s, r) => s + (Number(r.qty) || 0), 0));
    const orderUsdtSum = round2(sorted.reduce((s, r) => s + (Number(r.orderUsdt) || 0), 0));
    const anyVerifiedDir = sorted.some((r) => hasVerifiedTradeDirection(r));
    const bestDirRec = sorted.find((r) => hasVerifiedTradeDirection(r));
    const roiPct =
      orderUsdtSum > 0
        ? round2((netSum / orderUsdtSum) * 100)
        : Number(primary.roiPct) || 0;
    const minOpenIso = sorted.reduce(
      (minIso, r) => (r.openedAtIso && r.openedAtIso < minIso ? r.openedAtIso : minIso),
      primary.openedAtIso
    );

    passthrough.push({
      ...primary,
      side: bestDirRec ? bestDirRec.side : primary.side,
      directionVerified: anyVerifiedDir,
      qty: qtySum > 0 ? qtySum : primary.qty,
      orderUsdt: orderUsdtSum > 0 ? orderUsdtSum : primary.orderUsdt,
      grossPnlUsdt: grossSum,
      feeUsdt: feeSum,
      fundingUsdt: fundingSum,
      netPnlUsdt: netSum,
      roiPct,
      openedAtIso: minOpenIso,
      note: `${primary.note} (${sorted.length} fills combined)`,
    });
  }

  return passthrough.sort((a, b) => resolveSafeTimestampMs(b) - resolveSafeTimestampMs(a));
}

export function parseBinanceFuturesIncomeToPnlRecords(
  rows: BinanceFuturesIncomeRaw[]
): BotPnlTradeRecord[] {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  // Group REALIZED_PNL + COMMISSION sharing the same symbol & tradeId (or close timestamp bucket)
  const grouped = new Map<
    string,
    {
      symbol: string;
      pair: string;
      tradeId: string | null;
      timeMs: number;
      realizedPnl: number;
      commission: number;
      funding: number;
      types: Set<string>;
      fillCount: number;
    }
  >();

  for (const row of rows) {
    const type = String(row.incomeType || '').toUpperCase();
    if (type !== 'REALIZED_PNL' && type !== 'COMMISSION' && type !== 'FUNDING_FEE') {
      continue;
    }
    const val = Number(row.income ?? 0);
    if (!Number.isFinite(val)) continue;
    const timeMs = Number(row.time || 0);
    if (!Number.isFinite(timeMs) || timeMs <= 0) continue;

    const rawPair = String(row.symbol || 'USDT').toUpperCase();
    const pair = rawPair.endsWith('USDT') ? rawPair : `${rawPair}USDT`;
    const symbol = pair.replace(/USDT$/, '') || rawPair;
    const tradeId = row.tradeId ? String(row.tradeId) : null;
    const tranId = row.tranId ? String(row.tranId) : `${timeMs}`;
    const key =
      type === 'FUNDING_FEE'
        ? `funding-${pair}-${tranId}`
        : tradeId
          ? `trade-${pair}-${tradeId}`
          : `bucket-${pair}-${Math.floor(timeMs / 2000)}`;

    const existing = grouped.get(key) ?? {
      symbol,
      pair,
      tradeId,
      timeMs,
      realizedPnl: 0,
      commission: 0,
      funding: 0,
      types: new Set<string>(),
      fillCount: 0,
    };

    if (type === 'REALIZED_PNL') existing.realizedPnl += val;
    if (type === 'COMMISSION') existing.commission += val; // Binance reports commission as negative
    if (type === 'FUNDING_FEE') existing.funding += val;
    existing.timeMs = Math.max(existing.timeMs, timeMs);
    existing.types.add(type);
    existing.fillCount += 1;
    grouped.set(key, existing);
  }

  // Merge partial-fill closing chunks sharing the same symbol, P&L sign, and 2-second bucket
  const consolidated = new Map<
    string,
    {
      originalKey: string;
      symbol: string;
      pair: string;
      tradeId: string | null;
      timeMs: number;
      realizedPnl: number;
      commission: number;
      funding: number;
      types: Set<string>;
      fillGroups: number;
    }
  >();

  for (const [key, g] of grouped.entries()) {
    const isFundingOnly =
      g.types.has('FUNDING_FEE') && !g.types.has('REALIZED_PNL') && !g.types.has('COMMISSION');
    const isCommissionOnly =
      g.types.has('COMMISSION') && Math.abs(g.realizedPnl) < 1e-9 && !g.types.has('FUNDING_FEE');
    const bucketKey = isFundingOnly
      ? key
      : isCommissionOnly
        ? `entryfee-${g.pair}-${Math.floor(g.timeMs / 2000)}`
        : `close-${g.pair}-${g.realizedPnl >= 0 ? 'POS' : 'NEG'}-${Math.floor(g.timeMs / 2000)}`;

    const prev = consolidated.get(bucketKey);
    if (!prev) {
      consolidated.set(bucketKey, {
        originalKey: key,
        symbol: g.symbol,
        pair: g.pair,
        tradeId: g.tradeId,
        timeMs: g.timeMs,
        realizedPnl: g.realizedPnl,
        commission: g.commission,
        funding: g.funding,
        types: new Set(g.types),
        fillGroups: 1,
      });
    } else {
      prev.realizedPnl += g.realizedPnl;
      prev.commission += g.commission;
      prev.funding += g.funding;
      prev.timeMs = Math.max(prev.timeMs, g.timeMs);
      for (const t of g.types) prev.types.add(t);
      prev.fillGroups += 1;
      if (!prev.tradeId && g.tradeId) prev.tradeId = g.tradeId;
    }
  }

  const out: BotPnlTradeRecord[] = [];
  for (const g of consolidated.values()) {
    const grossPnl = round4(g.realizedPnl);
    const feeCost = round4(Math.abs(g.commission));
    const funding = round4(g.funding);
    const netPnl = round4(g.realizedPnl + g.commission + g.funding);
    const iso = new Date(g.timeMs).toISOString();
    const isFundingOnly =
      g.types.has('FUNDING_FEE') && !g.types.has('REALIZED_PNL') && !g.types.has('COMMISSION');
    const isEntryFeeOnly =
      !isFundingOnly && g.types.has('COMMISSION') && Math.abs(grossPnl) < 1e-9;

    out.push({
      id: `bin-fut-${g.originalKey}`,
      botType: 'futures',
      source: 'binance_exchange',
      symbol: g.symbol,
      pair: `${g.symbol}/USDT`,
      side: g.realizedPnl >= 0 ? 'LONG' : 'SHORT',
      directionVerified: false,
      status: 'CLOSED',
      orderId: g.tradeId,
      leverage: 3,
      qty: 0,
      entryPrice: 0,
      exitPrice: null,
      orderUsdt: 0,
      grossPnlUsdt: grossPnl,
      feeUsdt: feeCost,
      fundingUsdt: funding,
      netPnlUsdt: netPnl,
      roiPct: 0,
      openedAtIso: iso,
      closedAtIso: iso,
      timestampMs: g.timeMs,
      note: isFundingOnly
        ? 'Binance Futures 8h Funding settlement'
        : isEntryFeeOnly
          ? `Binance Futures entry commission fee${g.tradeId ? ` #${g.tradeId}` : ''}`
          : `Binance Futures realized fill${g.tradeId ? ` #${g.tradeId}` : ''}${g.fillGroups > 1 ? ` (${g.fillGroups} fills combined)` : ''}`,
    });
  }

  return out.sort((a, b) => b.timestampMs - a.timestampMs);
}

/**
 * Parses raw Binance Spot `/api/v3/myTrades` fills for a given symbol using moving weighted-average
 * cost basis so every SELL fill produces an exact realized Net P&L record.
 */
export function parseBinanceSpotMyTradesToPnlRecords(
  symbol: string,
  fills: BinanceSpotFillRaw[]
): BotPnlTradeRecord[] {
  if (!Array.isArray(fills) || fills.length === 0) return [];
  const cleanSym = symbol.replace(/USDT$/i, '').toUpperCase();
  const sorted = [...fills].sort((a, b) => Number(a.time || 0) - Number(b.time || 0));

  let heldQty = 0;
  let heldCostUsdt = 0;
  let lastBuyIso: string | null = null;
  const out: BotPnlTradeRecord[] = [];

  for (const f of sorted) {
    const qty = Number(f.qty ?? 0);
    const price = Number(f.price ?? 0);
    const quoteQty = Number(f.quoteQty ?? qty * price);
    const timeMs = Number(f.time ?? 0);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0 || timeMs <= 0) {
      continue;
    }

    const comm = Number(f.commission ?? 0);
    const commAsset = String(f.commissionAsset || '').toUpperCase();
    const feeUsdt =
      commAsset === 'USDT' || commAsset === 'USDC' || commAsset === 'FDUSD'
        ? comm
        : commAsset === cleanSym
          ? comm * price
          : quoteQty * 0.001; // Conservative 0.1% Spot taker estimate if paid in BNB

    const iso = new Date(timeMs).toISOString();

    if (f.isBuyer) {
      heldQty += qty;
      heldCostUsdt += quoteQty + feeUsdt;
      lastBuyIso = iso;
    } else {
      const avgEntry = heldQty > 0 ? heldCostUsdt / heldQty : price;
      const matchedQty = Math.min(qty, heldQty > 0 ? heldQty : qty);
      const costBasis = avgEntry * matchedQty;
      const proceeds = price * matchedQty;
      const grossPnl = proceeds - costBasis;
      const netPnl = grossPnl - feeUsdt;
      const roiPct = costBasis > 0 ? (netPnl / costBasis) * 100 : 0;

      if (heldQty > 0) {
        const ratio = Math.min(1, qty / heldQty);
        heldCostUsdt = Math.max(0, heldCostUsdt * (1 - ratio));
        heldQty = Math.max(0, heldQty - qty);
      }

      out.push({
        id: `bin-spot-${cleanSym}-${f.id ?? f.orderId ?? timeMs}`,
        botType: 'spot',
        source: 'binance_exchange',
        symbol: cleanSym,
        pair: `${cleanSym}/USDT`,
        side: 'SELL',
        status: 'CLOSED',
        orderId: f.orderId ? String(f.orderId) : null,
        leverage: 1,
        qty: round4(matchedQty),
        entryPrice: roundPricePrecision(avgEntry),
        exitPrice: roundPricePrecision(price),
        orderUsdt: round2(costBasis),
        grossPnlUsdt: round4(grossPnl),
        feeUsdt: round4(feeUsdt),
        fundingUsdt: 0,
        netPnlUsdt: round4(netPnl),
        roiPct: round2(roiPct),
        openedAtIso: lastBuyIso ?? iso,
        closedAtIso: iso,
        timestampMs: timeMs,
        note: `Binance Spot SELL realized${f.orderId ? ` (Order #${f.orderId})` : ''}`,
      });
    }
  }

  return out.sort((a, b) => b.timestampMs - a.timestampMs);
}

/**
 * Normalizes local/server Real Spot Bot ledger records into unified BotPnlTradeRecord items.
 */
export function normalizeSpotLedgerToPnlRecords(
  trades: LiveSpotTradeRecord[],
  livePrices: Record<string, number> = {}
): BotPnlTradeRecord[] {
  if (!Array.isArray(trades) || trades.length === 0) return [];
  return trades
    .filter((t) => t.executionMode === 'binance_live_spot')
    .map((t) => {
      const isClosed = t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL';
      const livePrice = livePrices[t.symbol] || t.entryPrice;
      const exitPrice = isClosed ? t.exitPrice ?? livePrice : null;
      const refPrice = exitPrice ?? livePrice;
      const qty = t.executedQty > 0 ? t.executedQty : t.orderUsdt / Math.max(t.entryPrice, 1e-8);
      const gross = (refPrice - t.entryPrice) * qty;
      const estFee = round4(t.orderUsdt * (isClosed ? 0.002 : 0.001));
      const net = gross - estFee;
      const roiPct = t.orderUsdt > 0 ? (net / t.orderUsdt) * 100 : 0;
      const tsIso = t.closedAtIso || t.executedAtIso;
      const tsMs = Date.parse(tsIso) || Date.now();

      const spotRally = detectRallySelectedTradeRemark({
        strategyName: (t as { strategyName?: string }).strategyName,
        note: t.note,
        market: 'spot',
        direction: t.side,
      });

      return {
        id: `spot-ledger-${t.id}`,
        botType: 'spot' as const,
        source: 'bot_ledger' as const,
        symbol: t.symbol,
        pair: t.pair || `${t.symbol}/USDT`,
        side: t.side === 'SELL' ? ('SELL' as const) : ('BUY' as const),
        status: isClosed ? ('CLOSED' as const) : ('OPEN' as const),
        orderId: t.orderId ? String(t.orderId) : null,
        leverage: 1,
        qty: round4(qty),
        entryPrice: roundPricePrecision(t.entryPrice),
        exitPrice: exitPrice !== null ? roundPricePrecision(exitPrice) : null,
        orderUsdt: round2(t.orderUsdt),
        grossPnlUsdt: round4(gross),
        feeUsdt: estFee,
        fundingUsdt: 0,
        netPnlUsdt: round4(net),
        roiPct: round2(roiPct),
        openedAtIso: t.executedAtIso,
        closedAtIso: isClosed ? t.closedAtIso ?? tsIso : null,
        timestampMs: tsMs,
        note: t.note || `Spot ${t.status}`,
        rallySelected: spotRally.isRallySelected,
        selectionRemark: spotRally.isRallySelected ? spotRally.remarkLine : undefined,
      };
    });
}

export interface FuturesLedgerLike {
  id: string;
  orderId: number | null;
  symbol: string;
  pair: string;
  direction: 'LONG' | 'SHORT';
  executionMode: string;
  leverage: number;
  marginUsdt: number;
  notionalUsdt: number;
  qty: number;
  entryPrice: number;
  exitPrice: number | null;
  status: string;
  realizedPnlUsdt: number;
  openedAtIso: string;
  closedAtIso: string | null;
  note: string;
}

/**
 * Normalizes Real Futures Scalping ledger + live open positions into unified BotPnlTradeRecord items.
 */
export function normalizeFuturesLedgerToPnlRecords(
  ledger: FuturesLedgerLike[],
  openPositions: OpenFuturesPosition[] = []
): BotPnlTradeRecord[] {
  const out: BotPnlTradeRecord[] = [];

  for (const row of ledger || []) {
    if (row.executionMode !== 'futures_live') continue;
    const isClosed = row.status.startsWith('CLOSED') || row.closedAtIso !== null;
    const estFee = round4(row.notionalUsdt * (isClosed ? 0.0008 : 0.0004));
    const net = round4(row.realizedPnlUsdt);
    const gross = round4(net + estFee);
    const roiPct = row.marginUsdt > 0 ? (net / row.marginUsdt) * 100 : 0;
    const tsIso = row.closedAtIso || row.openedAtIso;
    const tsMs = Date.parse(tsIso) || Date.now();

    const futRally = detectRallySelectedTradeRemark({
      note: row.note,
      market: 'futures',
      direction: row.direction,
    });

    out.push({
      id: `fut-ledger-${row.id}`,
      botType: 'futures',
      source: 'bot_ledger',
      symbol: row.symbol,
      pair: row.pair,
      side: row.direction,
      status: isClosed ? 'CLOSED' : 'OPEN',
      orderId: row.orderId ? String(row.orderId) : null,
      leverage: row.leverage,
      qty: round4(row.qty),
      entryPrice: roundPricePrecision(row.entryPrice),
      exitPrice: row.exitPrice !== null ? roundPricePrecision(row.exitPrice) : null,
      orderUsdt: round2(row.marginUsdt),
      grossPnlUsdt: gross,
      feeUsdt: estFee,
      fundingUsdt: 0,
      netPnlUsdt: net,
      roiPct: round2(roiPct),
      openedAtIso: row.openedAtIso,
      closedAtIso: row.closedAtIso,
      timestampMs: tsMs,
      note: row.note || `Futures ${row.direction} ${row.leverage}x`,
      rallySelected: futRally.isRallySelected,
      selectionRemark: futRally.isRallySelected ? futRally.remarkLine : undefined,
    });
  }

  for (const pos of openPositions || []) {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const qty = Math.abs(pos.positionAmt);
    const notionalUsdt = qty * (pos.markPrice || pos.entryPrice);
    out.push({
      id: `fut-open-${pos.pair}-${pos.direction}`,
      botType: 'futures',
      source: 'binance_exchange',
      symbol: pos.symbol,
      pair: `${pos.symbol}/USDT`,
      side: pos.direction,
      status: 'OPEN',
      orderId: null,
      leverage: pos.leverage,
      qty: round4(qty),
      entryPrice: roundPricePrecision(pos.entryPrice),
      exitPrice: roundPricePrecision(pos.markPrice),
      orderUsdt: round2(pos.isolatedMarginUsdt),
      grossPnlUsdt: round4(pos.unrealizedPnlUsdt),
      feeUsdt: round4(notionalUsdt * 0.0004),
      fundingUsdt: 0,
      netPnlUsdt: round4(pos.unrealizedPnlUsdt),
      roiPct: round2(pos.roePct),
      openedAtIso: nowIso,
      closedAtIso: null,
      timestampMs: nowMs,
      note: `Live Open ${pos.direction} ${pos.leverage}x Isolated (Mark ${pos.markPrice})`,
    });
  }

  return out;
}

/**
 * Normalizes Paper Spot Simulator closed trades + live open paper positions into BotPnlTradeRecord items.
 */
export function normalizePaperSpotToPnlRecords(
  closedTrades: BinanceBotClosedTrade[] = [],
  openPositions: BinanceBotPosition[] = []
): BotPnlTradeRecord[] {
  const out: BotPnlTradeRecord[] = [];

  for (const tr of closedTrades || []) {
    const qty = tr.entryPrice > 0 ? tr.allocatedUsdt / tr.entryPrice : 0;
    const estFee = round4(tr.allocatedUsdt * 0.002); // 0.1% entry + 0.1% exit simulated Binance Spot fee
    const net = round4(tr.realizedPnlUsdt);
    const gross = round4(net + estFee);
    const tsIso = tr.closedAtIso || tr.openedAtIso;
    const tsMs = Date.parse(tsIso) || Date.now();
    const cleanPair = tr.pair.includes('/') ? tr.pair : `${tr.symbol}/USDT`;

    const paperSpotRally = detectRallySelectedTradeRemark({
      strategyName: tr.strategyName,
      note: tr.note,
      market: 'spot',
      direction: tr.side === 'SHORT_HEDGE' ? 'SHORT' : 'LONG',
    });

    out.push({
      id: `paper-spot-closed-${tr.id}`,
      botType: 'paper_spot',
      source: 'paper_sim',
      symbol: tr.symbol,
      pair: cleanPair,
      side: tr.side === 'SHORT_HEDGE' ? 'SHORT' : 'LONG',
      status: 'CLOSED',
      orderId: tr.id.slice(0, 12),
      leverage: 1,
      qty: round4(qty),
      entryPrice: roundPricePrecision(tr.entryPrice),
      exitPrice: roundPricePrecision(tr.exitPrice),
      orderUsdt: round2(tr.allocatedUsdt),
      grossPnlUsdt: gross,
      feeUsdt: estFee,
      fundingUsdt: 0,
      netPnlUsdt: net,
      roiPct: round2(tr.returnPct),
      openedAtIso: tr.openedAtIso,
      closedAtIso: tr.closedAtIso,
      timestampMs: tsMs,
      note: `${tr.strategyName} · ${tr.outcome.replace(/_/g, ' ')}${tr.note ? ` — ${tr.note}` : ''}`,
      rallySelected: paperSpotRally.isRallySelected,
      selectionRemark: paperSpotRally.isRallySelected ? paperSpotRally.remarkLine : undefined,
    });
  }

  for (const pos of openPositions || []) {
    const qty = pos.entryPrice > 0 ? pos.allocatedUsdt / pos.entryPrice : 0;
    const estFee = round4(pos.allocatedUsdt * 0.001);
    const net = round4((pos.unrealizedPnlUsdt || 0) + (pos.realizedPnlUsdt || 0));
    const gross = round4(net + estFee);
    const roiPct = pos.allocatedUsdt > 0 ? (net / pos.allocatedUsdt) * 100 : 0;
    const tsMs = Date.parse(pos.openedAtIso) || Date.now();
    const cleanPair = pos.pair.includes('/') ? pos.pair : `${pos.symbol}/USDT`;

    out.push({
      id: `paper-spot-open-${pos.id}`,
      botType: 'paper_spot',
      source: 'paper_sim',
      symbol: pos.symbol,
      pair: cleanPair,
      side: pos.side === 'SHORT_HEDGE' ? 'SHORT' : 'LONG',
      status: 'OPEN',
      orderId: pos.id.slice(0, 12),
      leverage: 1,
      qty: round4(qty),
      entryPrice: roundPricePrecision(pos.entryPrice),
      exitPrice: roundPricePrecision(pos.currentPrice),
      orderUsdt: round2(pos.allocatedUsdt),
      grossPnlUsdt: gross,
      feeUsdt: estFee,
      fundingUsdt: 0,
      netPnlUsdt: net,
      roiPct: round2(roiPct),
      openedAtIso: pos.openedAtIso,
      closedAtIso: null,
      timestampMs: tsMs,
      note: `${pos.strategyName} · ${pos.breakevenArmed ? 'BE Locked' : 'Active'} — ${pos.lastActionNote}`,
    });
  }

  return out;
}

/**
 * Normalizes Paper Futures Scalping closed trades + live open paper positions into BotPnlTradeRecord items.
 */
export function normalizePaperFuturesToPnlRecords(
  closedTrades: PaperFuturesClosedTrade[] = [],
  openPositions: PaperFuturesPosition[] = []
): BotPnlTradeRecord[] {
  const out: BotPnlTradeRecord[] = [];

  for (const tr of closedTrades || []) {
    const tsIso = tr.closedAtIso || tr.openedAtIso;
    const tsMs = Date.parse(tsIso) || Date.now();
    const cleanPair = tr.pair.includes('/') ? tr.pair : `${tr.symbol}/USDT`;

    const pfClosedRally = detectRallySelectedTradeRemark({
      rallySelected: tr.rallySelected,
      selectionRemark: tr.selectionRemark,
      exitReason: tr.exitReason,
      market: 'futures',
      direction: tr.direction,
    });

    const safeDirection = tr.direction === 'SHORT' ? 'SHORT' : 'LONG';
    const safeExitReason = String(tr.exitReason || '').trim() || 'Position Closed';

    out.push({
      id: `paper-fut-closed-${tr.id}`,
      botType: 'paper_futures',
      source: 'paper_sim',
      symbol: tr.symbol,
      pair: cleanPair,
      side: safeDirection,
      status: 'CLOSED',
      orderId: tr.id.slice(0, 12),
      leverage: tr.leverage,
      qty: round4(tr.qty),
      entryPrice: roundPricePrecision(tr.entryPrice),
      exitPrice: roundPricePrecision(tr.exitPrice),
      orderUsdt: round2(tr.marginUsdt),
      grossPnlUsdt: round4(tr.grossPnlUsdt),
      feeUsdt: round4(tr.feesUsdt),
      fundingUsdt: 0,
      netPnlUsdt: round4(tr.netPnlUsdt),
      roiPct: round2(tr.roePct),
      openedAtIso: tr.openedAtIso,
      closedAtIso: tr.closedAtIso,
      timestampMs: tsMs,
      note: `${safeExitReason}${tr.breakEvenSaved ? ' · BE Saved' : ''}`,
      rallySelected: pfClosedRally.isRallySelected,
      selectionRemark: pfClosedRally.isRallySelected ? pfClosedRally.remarkLine : undefined,
    });
  }

  for (const pos of openPositions || []) {
    const tsMs = Date.parse(pos.openedAtIso) || Date.now();
    const cleanPair = pos.pair.includes('/') ? pos.pair : `${pos.symbol}/USDT`;
    const qty = Math.abs(pos.positionAmt);
    const fee = round4(pos.openFeeUsdt || pos.notionalUsdt * 0.0004);
    const net = round4(pos.unrealizedPnlUsdt);
    const gross = round4(net + fee);
    const pfOpenRally = detectRallySelectedTradeRemark({
      rallySelected: pos.rallySelected,
      selectionRemark: pos.selectionRemark,
      setupLabel: pos.setupLabel,
      market: 'futures',
      direction: pos.direction,
    });

    out.push({
      id: `paper-fut-open-${pos.id}`,
      botType: 'paper_futures',
      source: 'paper_sim',
      symbol: pos.symbol,
      pair: cleanPair,
      side: pos.direction,
      status: 'OPEN',
      orderId: pos.id.slice(0, 12),
      leverage: pos.leverage,
      qty: round4(qty),
      entryPrice: roundPricePrecision(pos.entryPrice),
      exitPrice: roundPricePrecision(pos.markPrice),
      orderUsdt: round2(pos.marginUsdt),
      grossPnlUsdt: gross,
      feeUsdt: fee,
      fundingUsdt: 0,
      netPnlUsdt: net,
      roiPct: round2(pos.roePct),
      openedAtIso: pos.openedAtIso,
      closedAtIso: null,
      timestampMs: tsMs,
      note: `${pos.setupLabel || 'Paper 1m Scalp'} · ${pos.trailingArmed ? 'Peak Trail Armed' : pos.partialTp1Taken ? 'TP1 50% Booked' : 'Live Open'}`,
      rallySelected: pfOpenRally.isRallySelected,
      selectionRemark: pfOpenRally.isRallySelected ? pfOpenRally.remarkLine : undefined,
    });
  }

  return out;
}

/**
 * Deduplicates and merges multiple P&L record arrays (exchange history + persisted archive + live ledger).
 * Prefers official `binance_exchange` records when an orderId overlaps.
 */
function resolveSafeTimestampMs(
  rec: Partial<BotPnlTradeRecord>,
  fallbackMs: number = Date.now()
): number {
  if (typeof rec.timestampMs === 'number' && Number.isFinite(rec.timestampMs) && rec.timestampMs > 0) {
    return rec.timestampMs;
  }
  const parsed = Date.parse(rec.closedAtIso || rec.openedAtIso || '');
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackMs;
}

function pickPreferredPnlRecord(
  prev: BotPnlTradeRecord,
  next: BotPnlTradeRecord
): BotPnlTradeRecord {
  const preserveRallyMeta = (winner: BotPnlTradeRecord, other: BotPnlTradeRecord): BotPnlTradeRecord => {
    const rallySelected = Boolean(winner.rallySelected || other.rallySelected);
    const selectionRemark = winner.selectionRemark || other.selectionRemark;
    if (rallySelected !== Boolean(winner.rallySelected) || selectionRemark !== winner.selectionRemark) {
      return { ...winner, rallySelected, selectionRemark };
    }
    return winner;
  };
  // Official exchange fill always takes priority over local ledger estimates
  if (next.source === 'binance_exchange' && prev.source !== 'binance_exchange') {
    return preserveRallyMeta(next, prev);
  }
  if (prev.source === 'binance_exchange' && next.source !== 'binance_exchange') {
    return preserveRallyMeta(prev, next);
  }
  // When the same trade transitions from OPEN to CLOSED, always prefer CLOSED
  if (next.status === 'CLOSED' && prev.status !== 'CLOSED') {
    return preserveRallyMeta(next, prev);
  }
  if (prev.status === 'CLOSED' && next.status !== 'CLOSED') {
    return preserveRallyMeta(prev, next);
  }
  // When both records share source & CLOSED status, ALWAYS prefer the one enriched with real fill prices/size
  if (prev.status === 'CLOSED' && next.status === 'CLOSED') {
    const prevHasPrices =
      Number(prev.entryPrice) > 0 && Number(prev.exitPrice) > 0;
    const nextHasPrices =
      Number(next.entryPrice) > 0 && Number(next.exitPrice) > 0;
    if (nextHasPrices && !prevHasPrices) {
      return preserveRallyMeta(next, prev);
    }
    if (prevHasPrices && !nextHasPrices) {
      return preserveRallyMeta(prev, next);
    }
    if (prevHasPrices && nextHasPrices) {
      const prevHasSize = Number(prev.orderUsdt) > 0;
      const nextHasSize = Number(next.orderUsdt) > 0;
      if (nextHasSize && !prevHasSize) {
        return preserveRallyMeta(next, prev);
      }
      if (prevHasSize && !nextHasSize) {
        return preserveRallyMeta(prev, next);
      }
    }
  }
  // Prefer newer timestamp, then populated orderId
  if (next.timestampMs > prev.timestampMs) {
    return preserveRallyMeta(next, prev);
  }
  if (prev.timestampMs > next.timestampMs) {
    return preserveRallyMeta(prev, next);
  }
  if (next.orderId && !prev.orderId) {
    return preserveRallyMeta(next, prev);
  }
  return preserveRallyMeta(prev, next);
}

export function mergePnlTradeRecords(
  ...groups: BotPnlTradeRecord[][]
): BotPnlTradeRecord[] {
  const byId = new Map<string, BotPnlTradeRecord>();
  const all = groups.flat();

  // Stage 1: Guarantee unique `rec.id` (prevents duplicate React keys and OPEN+CLOSED double-counting
  // when the same ledger trade exists in both archived snapshots and live state with different status/orderId)
  for (const raw of all) {
    if (!raw || !raw.id) continue;
    const safeTs = resolveSafeTimestampMs(raw);
    const rec: BotPnlTradeRecord = {
      ...raw,
      pair: raw.pair || (raw.symbol ? `${raw.symbol.replace(/USDT$/i, '')}/USDT` : 'UNKNOWN/USDT'),
      status: raw.status || (raw.closedAtIso ? 'CLOSED' : 'OPEN'),
      leverage: Number.isFinite(raw.leverage) ? raw.leverage : 1,
      orderUsdt: Number.isFinite(raw.orderUsdt) ? raw.orderUsdt : 0,
      grossPnlUsdt: Number.isFinite(raw.grossPnlUsdt) ? raw.grossPnlUsdt : 0,
      feeUsdt: Number.isFinite(raw.feeUsdt) ? raw.feeUsdt : 0,
      fundingUsdt: Number.isFinite(raw.fundingUsdt) ? raw.fundingUsdt : 0,
      netPnlUsdt: Number.isFinite(raw.netPnlUsdt) ? raw.netPnlUsdt : 0,
      roiPct: Number.isFinite(raw.roiPct) ? raw.roiPct : 0,
      openedAtIso: raw.openedAtIso || raw.closedAtIso || new Date(safeTs).toISOString(),
      timestampMs: safeTs,
      note: raw.note || '',
    };
    const prevById = byId.get(rec.id);
    byId.set(rec.id, prevById ? pickPreferredPnlRecord(prevById, rec) : rec);
  }

  // Stage 2: Cross-source deduplication when an exchange fill overlaps a local ledger orderId
  const byOrderKey = new Map<string, BotPnlTradeRecord>();
  for (const rec of byId.values()) {
    const dedupKey = rec.orderId
      ? `${rec.botType}-order-${rec.symbol}-${rec.orderId}-${rec.status}`
      : rec.id;
    const prev = byOrderKey.get(dedupKey);
    byOrderKey.set(dedupKey, prev ? pickPreferredPnlRecord(prev, rec) : rec);
  }

  return Array.from(byOrderKey.values()).sort((a, b) => b.timestampMs - a.timestampMs);
}

/**
 * Filters records to an exact timeframe window relative to `nowMs`.
 */
export function filterPnlRecordsByTimeframe(
  records: BotPnlTradeRecord[],
  timeframe: PnlTimeframeId,
  nowMs: number = Date.now()
): BotPnlTradeRecord[] {
  const def = PNL_TIMEFRAMES.find((t) => t.id === timeframe);
  if (!def || def.durationMs === null) {
    return [...records].sort(
      (a, b) => resolveSafeTimestampMs(b, nowMs) - resolveSafeTimestampMs(a, nowMs)
    );
  }
  const cutoffMs = nowMs - def.durationMs;
  return records
    .filter((r) => r.status === 'OPEN' || resolveSafeTimestampMs(r, nowMs) >= cutoffMs)
    .sort((a, b) => resolveSafeTimestampMs(b, nowMs) - resolveSafeTimestampMs(a, nowMs));
}

/**
 * Computes full analytics, per-asset breakdown, cumulative equity curve, and plain-language
 * diagnostic insights for a chosen timeframe.
 */
export function analyzeBotPnlForTimeframe(params: {
  records: BotPnlTradeRecord[];
  timeframe: PnlTimeframeId;
  nowMs?: number;
  outcomeFilter?: 'all' | 'profit' | 'loss' | 'open' | 'rally';
  searchQuery?: string;
}): BotPnlAnalysisResult {
  const { records, timeframe, outcomeFilter = 'all', searchQuery = '' } = params;
  const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
  const def = PNL_TIMEFRAMES.find((t) => t.id === timeframe) ?? PNL_TIMEFRAMES[4];

  const windowRecords = filterPnlRecordsByTimeframe(records, timeframe, nowMs);
  const q = searchQuery.trim().toLowerCase();

  const filteredRecords = windowRecords.filter((r) => {
    const rallyInfo = detectRallySelectedTradeRemark({
      rallySelected: r.rallySelected,
      selectionRemark: r.selectionRemark,
      note: r.note,
      market: r.botType.includes('spot') ? 'spot' : 'futures',
      direction: r.side,
    });
    if (outcomeFilter === 'profit' && r.netPnlUsdt <= 0) return false;
    if (outcomeFilter === 'loss' && r.netPnlUsdt >= 0) return false;
    if (outcomeFilter === 'open' && r.status !== 'OPEN') return false;
    if (outcomeFilter === 'rally' && !rallyInfo.isRallySelected) return false;
    if (q) {
      const hay = `${r.symbol} ${r.pair} ${r.side} ${r.status} ${r.note} ${r.selectionRemark || ''} ${rallyInfo.badgeText} ${r.orderId || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Compute headline metrics from the full timeframe window (unfiltered by search)
  const rawClosed = windowRecords.filter((r) => r.status === 'CLOSED');
  const closed = consolidateClosedFuturesTrades(rawClosed);
  const open = windowRecords.filter((r) => r.status === 'OPEN');
  const countableAll = [...closed, ...open];

  let wins = 0;
  let losses = 0;
  let breakeven = 0;
  let openInProfitCount = 0;
  let openInLossCount = 0;
  let sumWins = 0;
  let sumLossesAbs = 0;
  let grossPnl = 0;
  let totalFees = 0;
  let totalFunding = 0;
  let realizedPnl = 0;
  let unrealizedPnl = 0;
  let totalVolume = 0;
  let bestTrade = Number.NEGATIVE_INFINITY;
  let worstTrade = Number.POSITIVE_INFINITY;
  let bestTradePair: string | null = null;
  let worstTradePair: string | null = null;
  let bestOpen = Number.NEGATIVE_INFINITY;
  let worstOpen = Number.POSITIVE_INFINITY;
  let bestOpenPair: string | null = null;
  let worstOpenPair: string | null = null;
  let holdMinutesSum = 0;
  let holdMinutesCount = 0;

  // Keep wallet totals (gross, fees, funding, realized, unrealized, volume) 100% reconciled with Binance
  for (const r of windowRecords) {
    grossPnl += r.grossPnlUsdt;
    totalFees += r.feeUsdt;
    totalFunding += r.fundingUsdt;
    totalVolume += r.orderUsdt;

    if (r.status === 'OPEN') {
      unrealizedPnl += r.netPnlUsdt;
      if (r.netPnlUsdt > 0.0001) openInProfitCount++;
      else if (r.netPnlUsdt < -0.0001) openInLossCount++;
      if (r.netPnlUsdt > bestOpen) {
        bestOpen = r.netPnlUsdt;
        bestOpenPair = r.pair;
      }
      if (r.netPnlUsdt < worstOpen) {
        worstOpen = r.netPnlUsdt;
        worstOpenPair = r.pair;
      }
    } else {
      realizedPnl += r.netPnlUsdt;
    }
  }

  // Count wins, losses, best/worst trade & avg hold time strictly on real consolidated trades
  for (const r of countableAll) {
    const openMs = Date.parse(r.openedAtIso || '');
    const endMs = r.closedAtIso ? Date.parse(r.closedAtIso) : nowMs;
    if (Number.isFinite(openMs) && Number.isFinite(endMs) && endMs >= openMs) {
      holdMinutesSum += (endMs - openMs) / 60_000;
      holdMinutesCount++;
    }
    if (r.status === 'CLOSED') {
      if (r.netPnlUsdt > 0.0001) {
        wins++;
        sumWins += r.netPnlUsdt;
      } else if (r.netPnlUsdt < -0.0001) {
        losses++;
        sumLossesAbs += Math.abs(r.netPnlUsdt);
      } else {
        breakeven++;
      }
      if (r.netPnlUsdt > bestTrade) {
        bestTrade = r.netPnlUsdt;
        bestTradePair = r.pair;
      }
      if (r.netPnlUsdt < worstTrade) {
        worstTrade = r.netPnlUsdt;
        worstTradePair = r.pair;
      }
    }
  }

  const bestWorstIncludesOpen = closed.length === 0 && open.length > 0;
  const resolvedBestTrade = bestWorstIncludesOpen
    ? Number.isFinite(bestOpen)
      ? bestOpen
      : 0
    : Number.isFinite(bestTrade)
      ? bestTrade
      : 0;
  const resolvedWorstTrade = bestWorstIncludesOpen
    ? Number.isFinite(worstOpen)
      ? worstOpen
      : 0
    : Number.isFinite(worstTrade)
      ? worstTrade
      : 0;
  const resolvedBestPair = bestWorstIncludesOpen ? bestOpenPair : bestTradePair;
  const resolvedWorstPair = bestWorstIncludesOpen ? worstOpenPair : worstTradePair;

  const netPnl = realizedPnl + unrealizedPnl;
  const decidedCount = wins + losses;
  const winRatePct = decidedCount > 0 ? round2((wins / decidedCount) * 100) : 0;
  const avgWinUsdt = wins > 0 ? round2(sumWins / wins) : 0;
  const avgLossUsdt = losses > 0 ? round2(-(sumLossesAbs / losses)) : 0;
  const riskRewardRatio =
    avgWinUsdt > 0 && Math.abs(avgLossUsdt) > 0
      ? round2(avgWinUsdt / Math.abs(avgLossUsdt))
      : avgWinUsdt > 0
        ? 9.9
        : 0;
  const profitFactor =
    sumLossesAbs > 0 ? round2(sumWins / sumLossesAbs) : sumWins > 0 ? 99.9 : 0;
  const expectancyUsdt = closed.length > 0 ? round2(realizedPnl / closed.length) : 0;
  const roiOnVolumePct = totalVolume > 0 ? round2((netPnl / totalVolume) * 100) : 0;
  const avgTradeSizeUsdt = countableAll.length > 0 ? round2(totalVolume / countableAll.length) : 0;
  const feeDragPct =
    Math.abs(grossPnl) > 0.01 ? round2((totalFees / Math.abs(grossPnl)) * 100) : 0;
  const avgHoldMinutes = holdMinutesCount > 0 ? round2(holdMinutesSum / holdMinutesCount) : 0;

  // Build chronological cumulative equity curve & max drawdown from ALL settlements (wallet-exact)
  const chrono = [...windowRecords].sort(
    (a, b) => resolveSafeTimestampMs(a, nowMs) - resolveSafeTimestampMs(b, nowMs)
  );
  let running = 0;
  let peak = 0;
  let maxDrawdown = 0;
  let maxWinStreak = 0;
  let maxLossStreak = 0;
  let curWinStreak = 0;
  let curLossStreak = 0;
  let currentStreakType: 'WIN' | 'LOSS' | 'NONE' = 'NONE';
  let currentStreakCount = 0;

  // Streaks computed strictly on real consolidated closed trades
  const chronoClosed = [...closed].sort(
    (a, b) => resolveSafeTimestampMs(a, nowMs) - resolveSafeTimestampMs(b, nowMs)
  );
  for (const r of chronoClosed) {
    if (r.netPnlUsdt > 0.0001) {
      curWinStreak++;
      curLossStreak = 0;
      if (curWinStreak > maxWinStreak) maxWinStreak = curWinStreak;
      currentStreakType = 'WIN';
      currentStreakCount = curWinStreak;
    } else if (r.netPnlUsdt < -0.0001) {
      curLossStreak++;
      curWinStreak = 0;
      if (curLossStreak > maxLossStreak) maxLossStreak = curLossStreak;
      currentStreakType = 'LOSS';
      currentStreakCount = curLossStreak;
    }
  }

  const equityCurve: EquityCurvePoint[] = chrono.map((r, idx) => {
    running += r.netPnlUsdt;
    if (running > peak) peak = running;
    const dd = peak - running;
    if (dd > maxDrawdown) maxDrawdown = dd;

    const safeTs = resolveSafeTimestampMs(r, nowMs);
    const d = new Date(safeTs);
    const label =
      timeframe === '1h' || timeframe === '3h' || timeframe === '6h' || timeframe === '12h' || timeframe === '24h'
        ? d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
        : d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
    return {
      index: idx + 1,
      label,
      timestampIso: d.toISOString(),
      tradePnlUsdt: round2(r.netPnlUsdt),
      cumulativePnlUsdt: round2(running),
      symbol: r.symbol,
    };
  });

  const recoveryFactor =
    maxDrawdown > 0.01 ? round2(netPnl / maxDrawdown) : netPnl > 0 ? 9.9 : 0;

  // Per-asset performance breakdown (count real consolidated trades only)
  const assetMap = new Map<string, AssetPnlBreakdownRow>();
  for (const r of countableAll) {
    const normalizedSymbol = (r.symbol || '').toUpperCase().replace(/USDT$/i, '') || 'UNKNOWN';
    const normalizedPair = (r.pair || `${normalizedSymbol}/USDT`).toUpperCase();
    const existing = assetMap.get(normalizedPair) ?? {
      symbol: normalizedSymbol,
      pair: normalizedPair,
      trades: 0,
      wins: 0,
      losses: 0,
      winRatePct: 0,
      volumeUsdt: 0,
      feesUsdt: 0,
      netPnlUsdt: 0,
      avgPnlUsdt: 0,
    };
    existing.trades++;
    if (r.netPnlUsdt > 0.0001) existing.wins++;
    else if (r.netPnlUsdt < -0.0001) existing.losses++;
    existing.volumeUsdt += r.orderUsdt;
    existing.feesUsdt += r.feeUsdt;
    existing.netPnlUsdt += r.netPnlUsdt;
    assetMap.set(normalizedPair, existing);
  }

  const assetBreakdown = Array.from(assetMap.values())
    .map((a) => {
      const decided = a.wins + a.losses;
      return {
        ...a,
        winRatePct: decided > 0 ? round2((a.wins / decided) * 100) : 0,
        volumeUsdt: round2(a.volumeUsdt),
        feesUsdt: round2(a.feesUsdt),
        netPnlUsdt: round2(a.netPnlUsdt),
        avgPnlUsdt: a.trades > 0 ? round2(a.netPnlUsdt / a.trades) : 0,
      };
    })
    .sort((a, b) => b.netPnlUsdt - a.netPnlUsdt);

  // Direction Breakdown (LONG/BUY vs SHORT/SELL) — exclude unverified Futures income guesses
  const dirMap = new Map<'LONG / BUY' | 'SHORT / SELL', DirectionPnlRow>();
  for (const r of countableAll) {
    if (!hasVerifiedTradeDirection(r)) continue;
    const dirKey: 'LONG / BUY' | 'SHORT / SELL' =
      r.side === 'SHORT' || r.side === 'SELL' ? 'SHORT / SELL' : 'LONG / BUY';
    const existing = dirMap.get(dirKey) ?? {
      direction: dirKey,
      trades: 0,
      wins: 0,
      losses: 0,
      winRatePct: 0,
      volumeUsdt: 0,
      feesUsdt: 0,
      grossPnlUsdt: 0,
      netPnlUsdt: 0,
      avgPnlUsdt: 0,
    };
    existing.trades++;
    if (r.netPnlUsdt > 0.0001) existing.wins++;
    else if (r.netPnlUsdt < -0.0001) existing.losses++;
    existing.volumeUsdt += r.orderUsdt;
    existing.feesUsdt += r.feeUsdt;
    existing.grossPnlUsdt += r.grossPnlUsdt;
    existing.netPnlUsdt += r.netPnlUsdt;
    dirMap.set(dirKey, existing);
  }
  const directionBreakdown: DirectionPnlRow[] = Array.from(dirMap.values()).map((d) => {
    const decided = d.wins + d.losses;
    return {
      ...d,
      winRatePct: decided > 0 ? round2((d.wins / decided) * 100) : 0,
      volumeUsdt: round2(d.volumeUsdt),
      feesUsdt: round2(d.feesUsdt),
      grossPnlUsdt: round2(d.grossPnlUsdt),
      netPnlUsdt: round2(d.netPnlUsdt),
      avgPnlUsdt: d.trades > 0 ? round2(d.netPnlUsdt / d.trades) : 0,
    };
  });

  // Market Session Breakdown (Asia / Europe / US Overlap / Late US)
  const sessionDefs: Array<{
    sessionId: SessionPnlRow['sessionId'];
    label: string;
    hoursUtc: string;
    match: (utcHour: number) => boolean;
  }> = [
    { sessionId: 'asia', label: 'Asia Session', hoursUtc: '00:00–08:00 UTC', match: (h) => h >= 0 && h < 8 },
    { sessionId: 'europe', label: 'Europe / London', hoursUtc: '08:00–14:00 UTC', match: (h) => h >= 8 && h < 14 },
    { sessionId: 'us_overlap', label: 'US / NY Overlap', hoursUtc: '14:00–20:00 UTC', match: (h) => h >= 14 && h < 20 },
    { sessionId: 'late_us', label: 'Late US / Pacific', hoursUtc: '20:00–24:00 UTC', match: (h) => h >= 20 },
  ];
  const sessionBreakdown: SessionPnlRow[] = sessionDefs.map((s) => {
    const bucket = countableAll.filter((r) => {
      const h = new Date(resolveSafeTimestampMs(r, nowMs)).getUTCHours();
      return s.match(h);
    });
    let sWins = 0;
    let sLosses = 0;
    let sVol = 0;
    let sFees = 0;
    let sNet = 0;
    for (const r of bucket) {
      if (r.netPnlUsdt > 0.0001) sWins++;
      else if (r.netPnlUsdt < -0.0001) sLosses++;
      sVol += r.orderUsdt;
      sFees += r.feeUsdt;
      sNet += r.netPnlUsdt;
    }
    const decided = sWins + sLosses;
    return {
      sessionId: s.sessionId,
      label: s.label,
      hoursUtc: s.hoursUtc,
      trades: bucket.length,
      wins: sWins,
      losses: sLosses,
      winRatePct: decided > 0 ? round2((sWins / decided) * 100) : 0,
      volumeUsdt: round2(sVol),
      feesUsdt: round2(sFees),
      netPnlUsdt: round2(sNet),
    };
  });

  // Exact Totals for the currently filtered Trade List table footer
  let fClosed = 0;
  let fOpen = 0;
  let fVol = 0;
  let fGross = 0;
  let fFees = 0;
  let fFunding = 0;
  let fNet = 0;
  for (const r of filteredRecords) {
    if (r.status === 'OPEN') fOpen++;
    else fClosed++;
    fVol += r.orderUsdt;
    fGross += r.grossPnlUsdt;
    fFees += r.feeUsdt;
    fFunding += r.fundingUsdt;
    fNet += r.netPnlUsdt;
  }
  const filteredTotals: FilteredTradeTotals = {
    count: filteredRecords.length,
    closedCount: fClosed,
    openCount: fOpen,
    totalVolumeUsdt: round2(fVol),
    totalGrossPnlUsdt: round2(fGross),
    totalFeesUsdt: round2(fFees),
    totalFundingUsdt: round2(fFunding),
    totalNetPnlUsdt: round2(fNet),
    weightedRoiPct: fVol > 0 ? round2((fNet / fVol) * 100) : 0,
  };

  // Actionable diagnostic insights
  const insights: string[] = [];
  if (windowRecords.length === 0) {
    insights.push(
      `No recorded trades found inside the ${def.label} window yet. Run the bot, sync exchange history, or switch to a wider timeframe (e.g. 1 Month / All Time).`
    );
  } else {
    if (netPnl > 0) {
      insights.push(
        `Net profitable in ${def.label}: +$${round2(netPnl).toFixed(2)} across ${windowRecords.length} trades (${closed.length > 0 ? `${winRatePct.toFixed(1)}% closed win rate, PF ${profitFactor.toFixed(2)}` : `${openInProfitCount}/${open.length} open positions in profit`}).`
      );
    } else if (netPnl < 0) {
      insights.push(
        `Net drawdown in ${def.label}: -$${Math.abs(round2(netPnl)).toFixed(2)} across ${windowRecords.length} trades (Max DD $${round2(maxDrawdown).toFixed(2)}). Review stop-loss sizing or enable Whale/OB & Pullback Sniper filters.`
      );
    }
    if (assetBreakdown.length > 0) {
      const top = assetBreakdown[0];
      const worst = assetBreakdown[assetBreakdown.length - 1];
      if (top.netPnlUsdt > 0) {
        insights.push(
          `Top performer: ${top.pair} (+$${top.netPnlUsdt.toFixed(2)} net across ${top.trades} trades, ${top.winRatePct.toFixed(0)}% win rate).`
        );
      }
      if (worst && worst.symbol !== top.symbol && worst.netPnlUsdt < 0) {
        insights.push(
          `Biggest drag: ${worst.pair} (-$${Math.abs(worst.netPnlUsdt).toFixed(2)} across ${worst.trades} trades) — consider pausing or lowering allocation on this pair.`
        );
      }
    }
    const activeSessions = sessionBreakdown.filter((s) => s.trades > 0);
    if (activeSessions.length > 1) {
      const bestSess = [...activeSessions].sort((a, b) => b.netPnlUsdt - a.netPnlUsdt)[0];
      if (bestSess && bestSess.netPnlUsdt > 0) {
        insights.push(
          `Best trading session: ${bestSess.label} (${bestSess.hoursUtc}) earned +$${bestSess.netPnlUsdt.toFixed(2)} across ${bestSess.trades} trades (${bestSess.winRatePct.toFixed(0)}% win rate).`
        );
      }
    }
    if (totalFees > 0 && Math.abs(grossPnl) > 0 && feeDragPct > 25) {
      insights.push(
        `High fee drag (${feeDragPct.toFixed(1)}% of gross P&L = $${round2(totalFees).toFixed(2)} in fees). Favor higher conviction setups (Score >= 82) to cut over-trading churn.`
      );
    }
    if (wins > 0 && losses > 0 && Math.abs(avgLossUsdt) > avgWinUsdt * 1.35) {
      insights.push(
        `Average loss ($${Math.abs(avgLossUsdt).toFixed(2)}) exceeds average win ($${avgWinUsdt.toFixed(2)}) — keep Break-Even lock and tight SL active to protect winners.`
      );
    }
  }

  return {
    summary: {
      timeframe,
      timeframeLabel: def.label,
      totalTrades: countableAll.length,
      closedTrades: closed.length,
      openTrades: open.length,
      openInProfitCount,
      openInLossCount,
      wins,
      losses,
      breakeven,
      winRatePct,
      grossPnlUsdt: round2(grossPnl),
      totalFeesUsdt: round2(totalFees),
      totalFundingUsdt: round2(totalFunding),
      realizedPnlUsdt: round2(realizedPnl),
      unrealizedPnlUsdt: round2(unrealizedPnl),
      netPnlUsdt: round2(netPnl),
      avgWinUsdt,
      avgLossUsdt,
      riskRewardRatio,
      profitFactor,
      expectancyUsdt,
      recoveryFactor,
      bestTradeUsdt: round2(resolvedBestTrade),
      worstTradeUsdt: round2(resolvedWorstTrade),
      bestTradePair: resolvedBestPair,
      worstTradePair: resolvedWorstPair,
      bestWorstIncludesOpen,
      maxDrawdownUsdt: round2(maxDrawdown),
      totalVolumeUsdt: round2(totalVolume),
      avgTradeSizeUsdt,
      roiOnVolumePct,
      feeDragPct,
      maxWinStreak,
      maxLossStreak,
      currentStreakType,
      currentStreakCount,
      avgHoldMinutes,
    },
    filteredRecords,
    filteredTotals,
    assetBreakdown,
    directionBreakdown,
    sessionBreakdown,
    equityCurve,
    insights,
  };
}

/**
 * Computes quick headline Net P&L, trade count, and win rate across ALL 10 timeframes
 * (1 Hr, 3 Hrs, 6 Hrs, 12 Hrs, 24 Hrs, 1 Week, 1 Month, 1 Year, 5 Years, All Time).
 */
export function buildAllTimeframeGrid(
  records: BotPnlTradeRecord[],
  nowMs: number = Date.now()
): TimeframeQuickSummary[] {
  return PNL_TIMEFRAMES.map((tf) => {
    const res = analyzeBotPnlForTimeframe({ records, timeframe: tf.id, nowMs });
    return {
      timeframe: tf.id,
      label: tf.label,
      shortLabel: tf.shortLabel,
      netPnlUsdt: res.summary.netPnlUsdt,
      trades: res.summary.totalTrades,
      winRatePct: res.summary.winRatePct,
    };
  });
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) on text cells and applies RFC-4180 CSV escaping.
 */
export function escapeSafeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface BotPnlExportMeta {
  botName: string;
  botType: BotPnlKind;
  generatedAtIso: string;
}

/**
 * Builds a complete CSV export containing summary metrics, 10-timeframe breakdown, and full P&L ledger.
 */
export function buildBotPnlCsv(
  records: BotPnlTradeRecord[],
  summary: BotPnlSummaryMetrics,
  timeframeGrid: TimeframeQuickSummary[],
  meta: BotPnlExportMeta
): string {
  const lines: string[] = [];
  const pushRow = (cells: (string | number | boolean | null | undefined)[]) => {
    lines.push(cells.map(escapeSafeCsvCell).join(','));
  };

  pushRow([`${meta.botName} — Profit & Loss Analysis Report`]);
  pushRow(['Generated At', meta.generatedAtIso, 'Selected Timeframe', summary.timeframeLabel]);
  pushRow([]);
  pushRow(['TIMEFRAME SUMMARY', 'Net P&L (USDT)', 'Trades', 'Win Rate (%)']);
  for (const tf of timeframeGrid) {
    pushRow([tf.label, tf.netPnlUsdt, tf.trades, tf.winRatePct]);
  }
  pushRow([]);
  pushRow([
    'SELECTED WINDOW KPI',
    'Net P&L (USDT)',
    'Gross P&L (USDT)',
    'Fees (USDT)',
    'Funding (USDT)',
    'Wins',
    'Losses',
    'Win Rate (%)',
    'Profit Factor',
    'Max Drawdown (USDT)',
  ]);
  pushRow([
    summary.timeframeLabel,
    summary.netPnlUsdt,
    summary.grossPnlUsdt,
    summary.totalFeesUsdt,
    summary.totalFundingUsdt,
    summary.wins,
    summary.losses,
    summary.winRatePct,
    summary.profitFactor,
    summary.maxDrawdownUsdt,
  ]);
  pushRow([]);
  pushRow([
    'Timestamp (ISO)',
    'Bot',
    'Source',
    'Pair',
    'Side',
    'Status',
    'Order ID',
    'Leverage',
    'Qty',
    'Entry Price',
    'Exit Price',
    'Size/Margin (USDT)',
    'Gross P&L (USDT)',
    'Fee (USDT)',
    'Funding (USDT)',
    'Net P&L (USDT)',
    'ROI (%)',
    'Remark',
    'Note',
  ]);
  for (const r of records) {
    const rallyInfo = detectRallySelectedTradeRemark({
      rallySelected: r.rallySelected,
      selectionRemark: r.selectionRemark,
      note: r.note,
      market: r.botType.includes('spot') ? 'spot' : 'futures',
      direction: r.side,
    });
    pushRow([
      r.closedAtIso || r.openedAtIso,
      r.botType.toUpperCase(),
      r.source,
      r.pair,
      r.side,
      r.status,
      r.orderId ?? '',
      `${r.leverage}x`,
      r.qty,
      r.entryPrice,
      r.exitPrice ?? '',
      r.orderUsdt,
      r.grossPnlUsdt,
      r.feeUsdt,
      r.fundingUsdt,
      r.netPnlUsdt,
      r.roiPct,
      rallyInfo.isRallySelected ? rallyInfo.remarkLine : '',
      r.note,
    ]);
  }
  const csvTotVol = round2(records.reduce((s, r) => s + r.orderUsdt, 0));
  const csvTotGross = round2(records.reduce((s, r) => s + r.grossPnlUsdt, 0));
  const csvTotFee = round2(records.reduce((s, r) => s + r.feeUsdt, 0));
  const csvTotFund = round2(records.reduce((s, r) => s + r.fundingUsdt, 0));
  const csvTotNet = round2(records.reduce((s, r) => s + r.netPnlUsdt, 0));
  const csvTotRoi = csvTotVol > 0 ? round2((csvTotNet / csvTotVol) * 100) : 0;
  pushRow([
    'TOTAL',
    meta.botType.toUpperCase(),
    '',
    `${records.length} trades`,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    csvTotVol,
    csvTotGross,
    csvTotFee,
    csvTotFund,
    csvTotNet,
    csvTotRoi,
    `Realized ${summary.realizedPnlUsdt} | Open ${summary.unrealizedPnlUsdt}`,
  ]);

  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerTextFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates and downloads an institutional PDF P&L report with 10-timeframe table,
 * per-asset breakdown, and full trade-by-trade details using jsPDF + jspdf-autotable.
 */
export async function exportBotPnlPdf(params: {
  records: BotPnlTradeRecord[];
  summary: BotPnlSummaryMetrics;
  timeframeGrid: TimeframeQuickSummary[];
  assetBreakdown: AssetPnlBreakdownRow[];
  meta: BotPnlExportMeta;
}): Promise<void> {
  const { records, summary, timeframeGrid, assetBreakdown, meta } = params;
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`${meta.botName} — Profit & Loss Full Report`, 40, 42);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Selected Window: ${summary.timeframeLabel}  |  Generated: ${meta.generatedAtIso}  |  Trades: ${summary.totalTrades} (${summary.wins}W / ${summary.losses}L)  |  Net P&L: ${summary.netPnlUsdt >= 0 ? '+' : '-'}$${Math.abs(summary.netPnlUsdt).toFixed(2)}`,
    40,
    58
  );

  // Table 1: All 10 Timeframes Profit Matrix
  autoTable(doc, {
    startY: 72,
    head: [['Timeframe', 'Net P&L (USDT)', 'Trades', 'Win Rate %']],
    body: timeframeGrid.map((tf) => [
      tf.label,
      `${tf.netPnlUsdt >= 0 ? '+' : '-'}$${Math.abs(tf.netPnlUsdt).toFixed(2)}`,
      String(tf.trades),
      `${tf.winRatePct.toFixed(1)}%`,
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [13, 110, 79] },
    margin: { left: 40, right: 40 },
  });

  const afterGridY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 220;

  // Table 2: Per-Asset Breakdown (if present)
  let nextY = afterGridY + 18;
  if (assetBreakdown.length > 0) {
    const aTotTrades = assetBreakdown.reduce((s, a) => s + a.trades, 0);
    const aTotWins = assetBreakdown.reduce((s, a) => s + a.wins, 0);
    const aTotLosses = assetBreakdown.reduce((s, a) => s + a.losses, 0);
    const aTotWr = aTotWins + aTotLosses > 0 ? (aTotWins / (aTotWins + aTotLosses)) * 100 : 0;
    const aTotVol = assetBreakdown.reduce((s, a) => s + a.volumeUsdt, 0);
    const aTotFees = assetBreakdown.reduce((s, a) => s + a.feesUsdt, 0);
    const aTotNet = assetBreakdown.reduce((s, a) => s + a.netPnlUsdt, 0);

    autoTable(doc, {
      startY: nextY,
      head: [['Asset', 'Trades', 'W / L', 'Win Rate', 'Volume (USDT)', 'Fees (USDT)', 'Net P&L (USDT)']],
      body: assetBreakdown.map((a) => [
        a.pair,
        String(a.trades),
        `${a.wins}W / ${a.losses}L`,
        `${a.winRatePct.toFixed(1)}%`,
        `$${a.volumeUsdt.toFixed(2)}`,
        `$${a.feesUsdt.toFixed(2)}`,
        `${a.netPnlUsdt >= 0 ? '+' : '-'}$${Math.abs(a.netPnlUsdt).toFixed(2)}`,
      ]),
      foot: [[
        `TOTAL (${assetBreakdown.length} coins)`,
        String(aTotTrades),
        `${aTotWins}W / ${aTotLosses}L`,
        `${aTotWr.toFixed(1)}%`,
        `$${aTotVol.toFixed(2)}`,
        `$${aTotFees.toFixed(2)}`,
        `${aTotNet >= 0 ? '+' : '-'}$${Math.abs(aTotNet).toFixed(2)}`,
      ]],
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [30, 41, 59] },
      footStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 40, right: 40 },
    });
    nextY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? nextY + 80) + 18;
  }

  // Table 3: Full Trade-by-Trade P&L List with TOTAL footer
  const tTotVol = records.reduce((s, r) => s + r.orderUsdt, 0);
  const tTotGross = records.reduce((s, r) => s + r.grossPnlUsdt, 0);
  const tTotFees = records.reduce((s, r) => s + r.feeUsdt, 0);
  const tTotNet = records.reduce((s, r) => s + r.netPnlUsdt, 0);
  const tTotRoi = tTotVol > 0 ? (tTotNet / tTotVol) * 100 : 0;

  autoTable(doc, {
    startY: nextY,
    head: [['Date / Time', 'Pair', 'Side', 'Status', 'Qty', 'Entry', 'Exit', 'Gross', 'Fees', 'Net P&L', 'ROI %', 'Note']],
    body: records.slice(0, 250).map((r) => [
      (r.closedAtIso || r.openedAtIso).replace('T', ' ').slice(0, 19),
      r.pair,
      `${r.side}${r.leverage > 1 ? ` ${r.leverage}x` : ''}`,
      r.status,
      r.qty ? String(r.qty) : '-',
      r.entryPrice ? `$${r.entryPrice}` : '-',
      r.exitPrice ? `$${r.exitPrice}` : '-',
      `${r.grossPnlUsdt >= 0 ? '+' : '-'}$${Math.abs(r.grossPnlUsdt).toFixed(2)}`,
      `$${r.feeUsdt.toFixed(3)}`,
      `${r.netPnlUsdt >= 0 ? '+' : '-'}$${Math.abs(r.netPnlUsdt).toFixed(2)}`,
      `${r.roiPct >= 0 ? '+' : ''}${r.roiPct.toFixed(2)}%`,
      r.note.slice(0, 48),
    ]),
    foot: [[
      'TOTAL',
      `${records.length} trades`,
      '',
      '',
      '',
      '',
      `Vol $${tTotVol.toFixed(2)}`,
      `${tTotGross >= 0 ? '+' : '-'}$${Math.abs(tTotGross).toFixed(2)}`,
      `$${tTotFees.toFixed(3)}`,
      `${tTotNet >= 0 ? '+' : '-'}$${Math.abs(tTotNet).toFixed(2)}`,
      `${tTotRoi >= 0 ? '+' : ''}${tTotRoi.toFixed(2)}%`,
      '',
    ]],
    styles: { fontSize: 7.5, cellPadding: 3.5 },
    headStyles: { fillColor: [15, 23, 42] },
    footStyles: { fillColor: [13, 110, 79], textColor: [255, 255, 255], fontStyle: 'bold' },
    margin: { left: 40, right: 40 },
  });

  const slug = getBotPnlFileSlug(meta.botType);
  const datePart = meta.generatedAtIso.slice(0, 10);
  doc.save(`${slug}-pnl-${summary.timeframe}-${datePart}.pdf`);
}
