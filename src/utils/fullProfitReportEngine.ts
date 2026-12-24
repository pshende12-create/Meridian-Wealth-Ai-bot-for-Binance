import { escapeSafeCsvCell, type BotPnlTradeRecord } from './botPnlAnalytics.ts';

export type ReportScopeMode = 'real' | 'paper';
export type TaxRegimeId = 'india_vda' | 'india_business' | 'us_stcg' | 'custom';
export type DisplayReportCurrency = 'USDT' | 'INR';

export type HoldDurationBucketId =
  | 'lt_5m'
  | '5m_1h'
  | '1h_6h'
  | '6h_24h'
  | '1d_7d'
  | 'gt_7d'
  | 'open';

export type PivotDimensionId =
  | 'pair'
  | 'desk'
  | 'side'
  | 'dateKey'
  | 'monthKey'
  | 'indiaFyKey'
  | 'holdBucket'
  | 'sessionLabel'
  | 'exitReason'
  | 'weekdayLabel'
  | 'hourUtcLabel';

export type PivotColumnDimensionId =
  | 'none'
  | 'outcome'
  | 'desk'
  | 'side'
  | 'holdBucket'
  | 'sessionLabel';

export type PivotMetricId =
  | 'netPnl'
  | 'grossPnl'
  | 'fees'
  | 'count'
  | 'volume'
  | 'winRate'
  | 'avgPnl'
  | 'avgHoldHours';

export interface TaxConfig {
  regime: TaxRegimeId;
  taxRatePct: number;
  cessPct: number;
  tdsPct: number;
  allowLossOffset: boolean;
  allowFeeDeduction: boolean;
  usdToInr: number;
}

export const TAX_REGIME_PRESETS: Record<TaxRegimeId, Omit<TaxConfig, 'usdToInr'> & {
  label: string;
  shortLabel: string;
  description: string;
  disclaimer: string;
}> = {
  india_vda: {
    regime: 'india_vda',
    label: 'India Crypto / VDA (Sec 115BBH)',
    shortLabel: 'India VDA 30%',
    description: 'Flat 30% tax + 4% Health & Education Cess on profitable trades. Losses cannot be offset; 1% TDS (Sec 194S) estimated on Spot sales.',
    disclaimer: 'Estimate only under Income Tax Act Sec 115BBH & 194S. Consult your Chartered Accountant for VDA classification (Spot vs Derivatives) and surcharge applicability.',
    taxRatePct: 30,
    cessPct: 4,
    tdsPct: 1,
    allowLossOffset: false,
    allowFeeDeduction: false,
  },
  india_business: {
    regime: 'india_business',
    label: 'India Derivatives / Business Income',
    shortLabel: 'India F&O Net',
    description: 'Net profit after offsetting losses & trading fees/funding. Default 30% slab + 4% cess (adjustable to your slab).',
    disclaimer: 'Estimate only for active trading treated as Business/Non-Speculative income (e.g., Futures/F&O). Verify turnover & tax audit thresholds (Sec 44AB) with your CA.',
    taxRatePct: 30,
    cessPct: 4,
    tdsPct: 0,
    allowLossOffset: true,
    allowFeeDeduction: true,
  },
  us_stcg: {
    regime: 'us_stcg',
    label: 'Global / US Short-Term Gains',
    shortLabel: 'Global STCG',
    description: 'Net capital gains after losses and allowable trading fees. Adjust rate % to match your federal/state bracket.',
    disclaimer: 'Estimate only. Short-term capital gains rules, wash-sale treatment, and local reporting forms vary by country. Confirm with a licensed tax advisor.',
    taxRatePct: 24,
    cessPct: 0,
    tdsPct: 0,
    allowLossOffset: true,
    allowFeeDeduction: true,
  },
  custom: {
    regime: 'custom',
    label: 'Custom Tax Configuration',
    shortLabel: 'Custom',
    description: 'Manually configure tax %, cess/surcharge %, TDS %, loss offset, and fee deduction rules.',
    disclaimer: 'User-defined simulation estimate for financial planning only. Confirm final filings with your Chartered Accountant or tax advisor.',
    taxRatePct: 20,
    cessPct: 0,
    tdsPct: 0,
    allowLossOffset: true,
    allowFeeDeduction: true,
  },
};

export function createDefaultTaxConfig(): TaxConfig {
  const preset = TAX_REGIME_PRESETS.india_vda;
  return {
    regime: preset.regime,
    taxRatePct: preset.taxRatePct,
    cessPct: preset.cessPct,
    tdsPct: preset.tdsPct,
    allowLossOffset: preset.allowLossOffset,
    allowFeeDeduction: preset.allowFeeDeduction,
    usdToInr: 84.5,
  };
}

export interface HoldDurationBucketMeta {
  id: HoldDurationBucketId;
  label: string;
  order: number;
}

export const HOLD_DURATION_BUCKETS: readonly HoldDurationBucketMeta[] = [
  { id: 'lt_5m', label: '< 5 min', order: 0 },
  { id: '5m_1h', label: '5m – 1 hr', order: 1 },
  { id: '1h_6h', label: '1h – 6 hrs', order: 2 },
  { id: '6h_24h', label: '6h – 24 hrs', order: 3 },
  { id: '1d_7d', label: '1 – 7 days', order: 4 },
  { id: 'gt_7d', label: '> 7 days', order: 5 },
  { id: 'open', label: 'Still Open', order: 6 },
] as const;

export const HOLD_BUCKET_LABEL_MAP: Record<HoldDurationBucketId, string> = {
  lt_5m: '< 5 min',
  '5m_1h': '5m – 1 hr',
  '1h_6h': '1h – 6 hrs',
  '6h_24h': '6h – 24 hrs',
  '1d_7d': '1 – 7 days',
  gt_7d: '> 7 days',
  open: 'Still Open',
};

export const PIVOT_ROW_DIMENSIONS: readonly { id: PivotDimensionId; label: string }[] = [
  { id: 'pair', label: 'Pair / Asset' },
  { id: 'desk', label: 'Bot Desk (Spot / Futures)' },
  { id: 'side', label: 'Side (LONG / SHORT)' },
  { id: 'dateKey', label: 'Date (Day)' },
  { id: 'monthKey', label: 'Month (YYYY-MM)' },
  { id: 'indiaFyKey', label: 'Financial Year (India FY)' },
  { id: 'holdBucket', label: 'Hold Duration Bucket' },
  { id: 'sessionLabel', label: 'Trading Session (UTC)' },
  { id: 'exitReason', label: 'Exit / Close Reason' },
  { id: 'weekdayLabel', label: 'Day of Week' },
  { id: 'hourUtcLabel', label: 'Hour of Day (UTC)' },
] as const;

export const PIVOT_COL_DIMENSIONS: readonly { id: PivotColumnDimensionId; label: string }[] = [
  { id: 'none', label: 'None (Summary Table)' },
  { id: 'outcome', label: 'Outcome (Win / Loss / Open)' },
  { id: 'desk', label: 'Bot Desk' },
  { id: 'side', label: 'Side' },
  { id: 'holdBucket', label: 'Hold Duration' },
  { id: 'sessionLabel', label: 'Trading Session' },
] as const;

export const PIVOT_METRICS: readonly { id: PivotMetricId; label: string }[] = [
  { id: 'netPnl', label: 'Net P&L (USDT)' },
  { id: 'grossPnl', label: 'Gross P&L (USDT)' },
  { id: 'fees', label: 'Fees & Funding (USDT)' },
  { id: 'count', label: 'Trade Count' },
  { id: 'volume', label: 'Volume (USDT)' },
  { id: 'winRate', label: 'Win Rate %' },
  { id: 'avgPnl', label: 'Avg P&L / Trade' },
  { id: 'avgHoldHours', label: 'Avg Hold Hours' },
] as const;

export interface EnrichedProfitTrade extends BotPnlTradeRecord {
  desk: 'spot' | 'futures';
  deskLabel: string;
  startMs: number;
  endMs: number | null;
  startIso: string;
  endIso: string | null;
  holdMinutes: number | null;
  holdHours: number | null;
  holdDays: number | null;
  holdFormatted: string;
  holdBucket: HoldDurationBucketId;
  holdBucketLabel: string;
  sessionLabel: string;
  dateKey: string;
  monthKey: string;
  indiaFyKey: string;
  calendarYearKey: string;
  weekdayLabel: string;
  hourUtcLabel: string;
  outcome: 'WIN' | 'LOSS' | 'BREAKEVEN' | 'OPEN';
  exitReason: string;
  totalFeeAndFundingDragUsdt: number;
  costBasisUsdt: number;
  proceedsUsdt: number;
  estimatedTaxUsdt: number;
  estimatedTdsUsdt: number;
}

export interface FullReportFilterState {
  desk: 'all' | 'spot' | 'futures';
  side: 'all' | 'long' | 'short';
  outcome: 'all' | 'WIN' | 'LOSS' | 'BREAKEVEN' | 'OPEN';
  status: 'all' | 'CLOSED' | 'OPEN';
  source: 'all' | 'binance_exchange' | 'bot_ledger' | 'paper_sim' | 'rally' | 'reset_archive';
  holdBucket: 'all' | HoldDurationBucketId;
  financialYear: string; // 'all' or 'FY 2026-27'
  dateFrom: string; // YYYY-MM-DD or ''
  dateTo: string; // YYYY-MM-DD or ''
  minNetPnl: string;
  maxNetPnl: string;
  search: string;
}

export function createDefaultFullReportFilters(): FullReportFilterState {
  return {
    desk: 'all',
    side: 'all',
    outcome: 'all',
    status: 'all',
    source: 'all',
    holdBucket: 'all',
    financialYear: 'all',
    dateFrom: '',
    dateTo: '',
    minNetPnl: '',
    maxNetPnl: '',
    search: '',
  };
}

export function getIndiaFinancialYear(ms: number): string {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth(); // 0=Jan..11=Dec
  // India FY runs Apr 1 (month 3) to Mar 31 (month 2)
  const startYear = month >= 3 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `FY ${startYear}-${endShort}`;
}

export function formatHoldDurationDetailed(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes) || minutes < 0) {
    return '—';
  }
  if (minutes < 1) {
    const secs = Math.max(1, Math.round(minutes * 60));
    return `${secs}s`;
  }
  if (minutes < 60) {
    const mins = Math.floor(minutes);
    const secs = Math.round((minutes - mins) * 60);
    return secs >= 10 && mins < 10 ? `${mins}m ${secs}s` : `${Math.round(minutes)}m`;
  }
  if (minutes < 1440) {
    const hrs = Math.floor(minutes / 60);
    const remMin = Math.round(minutes % 60);
    return remMin > 0 ? `${hrs}h ${remMin}m` : `${hrs}h`;
  }
  const days = Math.floor(minutes / 1440);
  const remHrs = Math.round((minutes % 1440) / 60);
  return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
}

export function formatIsoToCompactIst(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso.replace('T', ' ').slice(0, 19);
  const istMs = ms + 5.5 * 60 * 60 * 1000;
  return `${new Date(istMs).toISOString().replace('T', ' ').slice(0, 19)} IST`;
}

export function classifyHoldBucket(
  minutes: number | null,
  isOpen: boolean
): HoldDurationBucketId {
  if (isOpen) return 'open';
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return 'lt_5m';
  if (minutes < 5) return 'lt_5m';
  if (minutes < 60) return '5m_1h';
  if (minutes < 360) return '1h_6h';
  if (minutes < 1440) return '6h_24h';
  if (minutes < 10080) return '1d_7d';
  return 'gt_7d';
}

function resolveSessionLabel(ms: number): string {
  const hr = new Date(ms).getUTCHours();
  if (hr < 8) return 'Asia (00–08 UTC)';
  if (hr < 13) return 'Europe (08–13 UTC)';
  if (hr < 21) return 'US Overlap (13–21 UTC)';
  return 'Late US (21–24 UTC)';
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function classifyExitReason(record: BotPnlTradeRecord): string {
  if (record.status === 'OPEN') return 'Open Position';
  const n = String(record.note || '').toLowerCase();
  if (n.includes('break-even') || n.includes('breakeven') || n.includes('be lock') || n.includes('shield')) {
    return 'Break-Even / Shield';
  }
  if (n.includes('trail')) return 'Trailing Exit';
  if (n.includes('tp2') || n.includes('tp1') || n.includes('take profit') || n.includes('target')) {
    return 'Take Profit';
  }
  if (n.includes('stop loss') || n.includes('closed_sl') || n.includes(' sl ') || n.includes('stop-loss')) {
    return 'Stop Loss';
  }
  if (n.includes('manual')) return 'Manual Close';
  if (n.includes('reset archive')) return 'Reset Archive';
  if (record.source === 'binance_exchange') return 'Exchange Realized Fill';
  if (record.netPnlUsdt > 0.0001) return 'Profit Close';
  if (record.netPnlUsdt < -0.0001) return 'Loss Close';
  return 'Break-Even Close';
}

function computeTradeTaxEstimate(
  record: {
    status: BotPnlTradeRecord['status'];
    botType: BotPnlTradeRecord['botType'];
    grossPnlUsdt: number;
    feeUsdt: number;
    fundingUsdt: number;
    netPnlUsdt: number;
    orderUsdt: number;
    side: BotPnlTradeRecord['side'];
  },
  taxConfig: TaxConfig
): { estimatedTaxUsdt: number; estimatedTdsUsdt: number } {
  if (record.status !== 'CLOSED') {
    return { estimatedTaxUsdt: 0, estimatedTdsUsdt: 0 };
  }
  const effectiveMultiplier =
    (Math.max(0, Math.min(80, taxConfig.taxRatePct)) / 100) *
    (1 + Math.max(0, Math.min(50, taxConfig.cessPct)) / 100);

  const profitBasis = taxConfig.allowFeeDeduction ? record.netPnlUsdt : record.grossPnlUsdt;
  const isSpot = record.botType === 'spot' || record.botType === 'paper_spot';
  const proceedsEstimate = Math.max(0, record.orderUsdt + record.grossPnlUsdt);
  const estimatedTdsUsdt =
    isSpot && taxConfig.tdsPct > 0
      ? Number(((proceedsEstimate * Math.max(0, Math.min(10, taxConfig.tdsPct))) / 100).toFixed(4))
      : 0;

  if (!taxConfig.allowLossOffset) {
    // Sec 115BBH style: tax strictly on positive profit trades; losses yield 0 credit
    const taxable = profitBasis > 0 ? profitBasis : 0;
    return {
      estimatedTaxUsdt: Number((taxable * effectiveMultiplier).toFixed(4)),
      estimatedTdsUsdt,
    };
  }
  return {
    estimatedTaxUsdt: Number((profitBasis * effectiveMultiplier).toFixed(4)),
    estimatedTdsUsdt,
  };
}

export function enrichProfitTrades(
  records: BotPnlTradeRecord[],
  taxConfig: TaxConfig,
  nowMs: number = Date.now()
): EnrichedProfitTrade[] {
  return records.map((r) => {
    const desk: 'spot' | 'futures' =
      r.botType === 'futures' || r.botType === 'paper_futures' ? 'futures' : 'spot';
    const deskLabel =
      r.botType === 'spot'
        ? 'Real Spot'
        : r.botType === 'futures'
          ? 'Real Futures'
          : r.botType === 'paper_spot'
            ? 'Paper Spot'
            : 'Paper Futures';

    const parsedStart = Date.parse(r.openedAtIso);
    const parsedEnd = r.closedAtIso ? Date.parse(r.closedAtIso) : NaN;
    const isOpen = r.status === 'OPEN';

    const startMs = Number.isFinite(parsedStart)
      ? parsedStart
      : Number.isFinite(r.timestampMs)
        ? r.timestampMs
        : nowMs;
    const endMs = isOpen
      ? null
      : Number.isFinite(parsedEnd)
        ? parsedEnd
        : Number.isFinite(r.timestampMs)
          ? r.timestampMs
          : startMs;

    const effectiveEndMs = isOpen ? nowMs : endMs ?? startMs;
    const rawDiffMs = Math.max(0, effectiveEndMs - startMs);
    const hasDistinctTimes = isOpen
      ? Number.isFinite(parsedStart)
      : Number.isFinite(parsedStart) && Number.isFinite(parsedEnd);

    const holdMinutes = hasDistinctTimes ? rawDiffMs / 60000 : null;
    const holdHours = holdMinutes !== null ? holdMinutes / 60 : null;
    const holdDays = holdMinutes !== null ? holdMinutes / 1440 : null;
    const holdBucket = classifyHoldBucket(holdMinutes, isOpen);

    const refMs = endMs ?? startMs;
    const refIso = new Date(refMs).toISOString();
    const dateKey = refIso.slice(0, 10);
    const monthKey = refIso.slice(0, 7);
    const indiaFyKey = getIndiaFinancialYear(refMs);
    const calendarYearKey = `CY ${new Date(refMs).getUTCFullYear()}`;
    const weekdayLabel = WEEKDAYS[new Date(refMs).getUTCDay()];
    const hourUtcLabel = `${String(new Date(startMs).getUTCHours()).padStart(2, '0')}:00`;

    const outcome: EnrichedProfitTrade['outcome'] = isOpen
      ? 'OPEN'
      : r.netPnlUsdt > 0.005
        ? 'WIN'
        : r.netPnlUsdt < -0.005
          ? 'LOSS'
          : 'BREAKEVEN';

    const costBasisUsdt = Math.max(0, Number(r.orderUsdt) || 0);
    const proceedsUsdt = isOpen
      ? Math.max(0, costBasisUsdt + r.grossPnlUsdt)
      : Math.max(0, costBasisUsdt + r.grossPnlUsdt);
    const totalFeeAndFundingDragUsdt =
      Math.max(0, Number(r.feeUsdt) || 0) + Math.max(0, -(Number(r.fundingUsdt) || 0));

    const { estimatedTaxUsdt, estimatedTdsUsdt } = computeTradeTaxEstimate(r, taxConfig);

    return {
      ...r,
      desk,
      deskLabel,
      startMs,
      endMs,
      startIso: new Date(startMs).toISOString(),
      endIso: endMs !== null ? new Date(endMs).toISOString() : null,
      holdMinutes,
      holdHours,
      holdDays,
      holdFormatted: isOpen
        ? holdMinutes !== null
          ? `${formatHoldDurationDetailed(holdMinutes)} (live)`
          : 'Open'
        : holdMinutes !== null
          ? formatHoldDurationDetailed(holdMinutes)
          : 'Instant / Fill',
      holdBucket,
      holdBucketLabel: HOLD_BUCKET_LABEL_MAP[holdBucket],
      sessionLabel: resolveSessionLabel(startMs),
      dateKey,
      monthKey,
      indiaFyKey,
      calendarYearKey,
      weekdayLabel,
      hourUtcLabel,
      outcome,
      exitReason: classifyExitReason(r),
      totalFeeAndFundingDragUsdt,
      costBasisUsdt,
      proceedsUsdt,
      estimatedTaxUsdt,
      estimatedTdsUsdt,
    };
  });
}

export function filterEnrichedTrades(
  trades: EnrichedProfitTrade[],
  filters: FullReportFilterState
): EnrichedProfitTrade[] {
  const q = filters.search.trim().toLowerCase();
  const minPnl = filters.minNetPnl.trim() !== '' ? Number(filters.minNetPnl) : NaN;
  const maxPnl = filters.maxNetPnl.trim() !== '' ? Number(filters.maxNetPnl) : NaN;

  return trades.filter((t) => {
    if (filters.desk !== 'all' && t.desk !== filters.desk) return false;
    if (filters.side === 'long' && t.side !== 'LONG' && t.side !== 'BUY') return false;
    if (filters.side === 'short' && t.side !== 'SHORT' && t.side !== 'SELL') return false;
    if (filters.outcome !== 'all' && t.outcome !== filters.outcome) return false;
    if (filters.status !== 'all' && t.status !== filters.status) return false;
    if (filters.source !== 'all') {
      if (filters.source === 'rally') {
        if (!t.rallySelected && !String(t.note || '').toLowerCase().includes('rally')) return false;
      } else if (filters.source === 'reset_archive') {
        if (!String(t.note || '').toLowerCase().includes('reset archive')) return false;
      } else if (t.source !== filters.source) {
        return false;
      }
    }
    if (filters.holdBucket !== 'all' && t.holdBucket !== filters.holdBucket) return false;
    if (filters.financialYear !== 'all' && t.indiaFyKey !== filters.financialYear) return false;
    if (filters.dateFrom && t.dateKey < filters.dateFrom) return false;
    if (filters.dateTo && t.dateKey > filters.dateTo) return false;
    if (Number.isFinite(minPnl) && t.netPnlUsdt < minPnl) return false;
    if (Number.isFinite(maxPnl) && t.netPnlUsdt > maxPnl) return false;
    if (q) {
      const hay = `${t.pair} ${t.symbol} ${t.side} ${t.deskLabel} ${t.exitReason} ${t.note} ${t.orderId ?? ''} ${t.indiaFyKey} ${t.source}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface ExecutiveReportSummary {
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  wins: number;
  losses: number;
  breakEvenCount: number;
  winRatePct: number;
  totalVolumeUsdt: number;
  grossProfitUsdt: number;
  grossLossUsdt: number; // positive magnitude
  totalGrossPnlUsdt: number;
  totalFeesUsdt: number;
  totalFundingUsdt: number;
  netRealizedPnlUsdt: number;
  unrealizedOpenPnlUsdt: number;
  combinedNetPnlUsdt: number;
  avgPnlPerClosedTrade: number;
  avgWinUsdt: number;
  avgLossUsdt: number; // positive magnitude
  profitFactor: number;
  payoffRatio: number;
  expectancyUsdt: number;
  feeDragPct: number;
  maxDrawdownUsdt: number;
  maxDrawdownPct: number;
  recoveryFactor: number;
  longestWinStreak: number;
  longestLossStreak: number;
  avgHoldMinutesAll: number | null;
  avgHoldMinutesWinners: number | null;
  avgHoldMinutesLosers: number | null;
  medianHoldMinutes: number | null;
  shortestHoldMinutes: number | null;
  longestHoldMinutes: number | null;
  activeTradingDays: number;
  avgTradesPerActiveDay: number;
  dailyAvgNetPnlUsdt: number;
  bestTrade: EnrichedProfitTrade | null;
  worstTrade: EnrichedProfitTrade | null;
  bestDay: { dateKey: string; netPnlUsdt: number; trades: number } | null;
  worstDay: { dateKey: string; netPnlUsdt: number; trades: number } | null;
  firstTradeIso: string | null;
  lastTradeIso: string | null;
}

export function computeExecutiveSummary(trades: EnrichedProfitTrade[]): ExecutiveReportSummary {
  const closed = trades.filter((t) => t.status === 'CLOSED');
  const open = trades.filter((t) => t.status === 'OPEN');

  const winsArr = closed.filter((t) => t.netPnlUsdt > 0.005);
  const lossesArr = closed.filter((t) => t.netPnlUsdt < -0.005);
  const breakEvenCount = closed.length - winsArr.length - lossesArr.length;

  const grossProfitUsdt = winsArr.reduce((s, t) => s + t.netPnlUsdt, 0);
  const grossLossUsdt = Math.abs(lossesArr.reduce((s, t) => s + t.netPnlUsdt, 0));
  const totalGrossPnlUsdt = closed.reduce((s, t) => s + t.grossPnlUsdt, 0);
  const totalFeesUsdt = trades.reduce((s, t) => s + Math.max(0, t.feeUsdt), 0);
  const totalFundingUsdt = trades.reduce((s, t) => s + t.fundingUsdt, 0);
  const netRealizedPnlUsdt = closed.reduce((s, t) => s + t.netPnlUsdt, 0);
  const unrealizedOpenPnlUsdt = open.reduce((s, t) => s + t.netPnlUsdt, 0);
  const combinedNetPnlUsdt = netRealizedPnlUsdt + unrealizedOpenPnlUsdt;
  const totalVolumeUsdt = trades.reduce((s, t) => s + Math.max(0, t.orderUsdt), 0);

  const winRatePct =
    winsArr.length + lossesArr.length > 0
      ? (winsArr.length / (winsArr.length + lossesArr.length)) * 100
      : 0;
  const avgPnlPerClosedTrade = closed.length > 0 ? netRealizedPnlUsdt / closed.length : 0;
  const avgWinUsdt = winsArr.length > 0 ? grossProfitUsdt / winsArr.length : 0;
  const avgLossUsdt = lossesArr.length > 0 ? grossLossUsdt / lossesArr.length : 0;
  const profitFactor =
    grossLossUsdt > 0.0001 ? grossProfitUsdt / grossLossUsdt : grossProfitUsdt > 0 ? 99.9 : 0;
  const payoffRatio = avgLossUsdt > 0.0001 ? avgWinUsdt / avgLossUsdt : avgWinUsdt > 0 ? 99.9 : 0;

  const winProb = closed.length > 0 ? winsArr.length / closed.length : 0;
  const lossProb = closed.length > 0 ? lossesArr.length / closed.length : 0;
  const expectancyUsdt = winProb * avgWinUsdt - lossProb * avgLossUsdt;

  const grossPositiveMag = closed.reduce((s, t) => s + Math.max(0, t.grossPnlUsdt), 0);
  const feeDragPct = grossPositiveMag > 0.01 ? (totalFeesUsdt / grossPositiveMag) * 100 : 0;

  // Chronological drawdown & streaks on closed trades
  const sortedClosed = [...closed].sort((a, b) => (a.endMs ?? a.startMs) - (b.endMs ?? b.startMs));
  let cum = 0;
  let peak = 0;
  let maxDrawdownUsdt = 0;
  let maxDrawdownPct = 0;
  let curW = 0;
  let curL = 0;
  let longestWinStreak = 0;
  let longestLossStreak = 0;

  for (const t of sortedClosed) {
    cum += t.netPnlUsdt;
    if (cum > peak) peak = cum;
    const dd = peak - cum;
    if (dd > maxDrawdownUsdt) {
      maxDrawdownUsdt = dd;
      maxDrawdownPct = peak > 1 ? (dd / peak) * 100 : 0;
    }
    if (t.netPnlUsdt > 0.005) {
      curW += 1;
      curL = 0;
      if (curW > longestWinStreak) longestWinStreak = curW;
    } else if (t.netPnlUsdt < -0.005) {
      curL += 1;
      curW = 0;
      if (curL > longestLossStreak) longestLossStreak = curL;
    }
  }
  const recoveryFactor = maxDrawdownUsdt > 0.01 ? netRealizedPnlUsdt / maxDrawdownUsdt : 0;

  const avgOf = (arr: number[]): number | null =>
    arr.length > 0 ? arr.reduce((s, v) => s + v, 0) / arr.length : null;
  const closedHoldVals = closed
    .map((t) => t.holdMinutes)
    .filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);
  const winHoldVals = winsArr
    .map((t) => t.holdMinutes)
    .filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0);
  const lossHoldVals = lossesArr
    .map((t) => t.holdMinutes)
    .filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0);

  const medianHoldMinutes =
    closedHoldVals.length === 0
      ? null
      : closedHoldVals.length % 2 === 1
        ? closedHoldVals[Math.floor(closedHoldVals.length / 2)]
        : (closedHoldVals[closedHoldVals.length / 2 - 1] +
            closedHoldVals[closedHoldVals.length / 2]) /
          2;

  // Daily aggregates
  const dayMap = new Map<string, { netPnlUsdt: number; trades: number }>();
  for (const t of closed) {
    const prev = dayMap.get(t.dateKey) ?? { netPnlUsdt: 0, trades: 0 };
    dayMap.set(t.dateKey, {
      netPnlUsdt: prev.netPnlUsdt + t.netPnlUsdt,
      trades: prev.trades + 1,
    });
  }
  const dayEntries = Array.from(dayMap.entries()).map(([dateKey, d]) => ({
    dateKey,
    netPnlUsdt: d.netPnlUsdt,
    trades: d.trades,
  }));
  const bestDay =
    dayEntries.length > 0
      ? [...dayEntries].sort((a, b) => b.netPnlUsdt - a.netPnlUsdt)[0]
      : null;
  const worstDay =
    dayEntries.length > 0
      ? [...dayEntries].sort((a, b) => a.netPnlUsdt - b.netPnlUsdt)[0]
      : null;

  const bestTrade =
    closed.length > 0 ? [...closed].sort((a, b) => b.netPnlUsdt - a.netPnlUsdt)[0] : null;
  const worstTrade =
    closed.length > 0 ? [...closed].sort((a, b) => a.netPnlUsdt - b.netPnlUsdt)[0] : null;

  const allStarts = [...trades].sort((a, b) => a.startMs - b.startMs);
  const firstTradeIso = allStarts.length > 0 ? allStarts[0].startIso : null;
  const lastTradeIso =
    allStarts.length > 0 ? allStarts[allStarts.length - 1].endIso ?? allStarts[allStarts.length - 1].startIso : null;

  return {
    totalTrades: trades.length,
    closedTrades: closed.length,
    openTrades: open.length,
    wins: winsArr.length,
    losses: lossesArr.length,
    breakEvenCount,
    winRatePct,
    totalVolumeUsdt,
    grossProfitUsdt,
    grossLossUsdt,
    totalGrossPnlUsdt,
    totalFeesUsdt,
    totalFundingUsdt,
    netRealizedPnlUsdt,
    unrealizedOpenPnlUsdt,
    combinedNetPnlUsdt,
    avgPnlPerClosedTrade,
    avgWinUsdt,
    avgLossUsdt,
    profitFactor,
    payoffRatio,
    expectancyUsdt,
    feeDragPct,
    maxDrawdownUsdt,
    maxDrawdownPct,
    recoveryFactor,
    longestWinStreak,
    longestLossStreak,
    avgHoldMinutesAll: avgOf(closedHoldVals),
    avgHoldMinutesWinners: avgOf(winHoldVals),
    avgHoldMinutesLosers: avgOf(lossHoldVals),
    medianHoldMinutes,
    shortestHoldMinutes: closedHoldVals.length > 0 ? closedHoldVals[0] : null,
    longestHoldMinutes:
      closedHoldVals.length > 0 ? closedHoldVals[closedHoldVals.length - 1] : null,
    activeTradingDays: dayEntries.length,
    avgTradesPerActiveDay: dayEntries.length > 0 ? closed.length / dayEntries.length : 0,
    dailyAvgNetPnlUsdt: dayEntries.length > 0 ? netRealizedPnlUsdt / dayEntries.length : 0,
    bestTrade,
    worstTrade,
    bestDay,
    worstDay,
    firstTradeIso,
    lastTradeIso,
  };
}

export interface MonthlyTaxScheduleRow {
  monthKey: string;
  indiaFyKey: string;
  trades: number;
  wins: number;
  losses: number;
  turnoverUsdt: number;
  grossGainsUsdt: number;
  grossLossesUsdt: number;
  feesUsdt: number;
  fundingUsdt: number;
  netPnlUsdt: number;
  taxableBaseUsdt: number;
  estimatedTaxUsdt: number;
  estimatedTdsUsdt: number;
}

export interface CaTaxSummary {
  regime: TaxRegimeId;
  regimeLabel: string;
  totalClosedTrades: number;
  spotClosedTrades: number;
  futuresClosedTrades: number;
  realizedGainsUsdt: number;
  realizedLossesUsdt: number; // positive magnitude
  netRealizedPnlUsdt: number;
  totalTradingFeesUsdt: number;
  totalFundingUsdt: number;
  totalTurnoverUsdt: number;
  spotTurnoverUsdt: number;
  futuresTurnoverUsdt: number;
  taxableBaseUsdt: number;
  baseIncomeTaxUsdt: number;
  cessUsdt: number;
  totalEstimatedTaxUsdt: number;
  estimatedTdsUsdt: number;
  estimatedPostTaxNetUsdt: number;
  effectiveTaxRateOnNetPct: number | null;
  lossOffsetDisallowedUsdt: number;
  openUnrealizedNoteUsdt: number;
  monthlySchedule: MonthlyTaxScheduleRow[];
}

export function computeTaxSummary(
  trades: EnrichedProfitTrade[],
  taxConfig: TaxConfig
): CaTaxSummary {
  const closed = trades.filter((t) => t.status === 'CLOSED');
  const open = trades.filter((t) => t.status === 'OPEN');

  const spotClosed = closed.filter((t) => t.desk === 'spot');
  const futuresClosed = closed.filter((t) => t.desk === 'futures');

  const gainBasis = (t: EnrichedProfitTrade) =>
    taxConfig.allowFeeDeduction ? t.netPnlUsdt : t.grossPnlUsdt;

  const realizedGainsUsdt = closed.reduce((s, t) => s + Math.max(0, gainBasis(t)), 0);
  const realizedLossesUsdt = closed.reduce((s, t) => s + Math.max(0, -gainBasis(t)), 0);
  const netRealizedPnlUsdt = closed.reduce((s, t) => s + t.netPnlUsdt, 0);
  const totalTradingFeesUsdt = closed.reduce((s, t) => s + Math.max(0, t.feeUsdt), 0);
  const totalFundingUsdt = closed.reduce((s, t) => s + t.fundingUsdt, 0);
  const spotTurnoverUsdt = spotClosed.reduce((s, t) => s + Math.max(0, t.orderUsdt), 0);
  const futuresTurnoverUsdt = futuresClosed.reduce((s, t) => s + Math.max(0, t.orderUsdt), 0);
  const totalTurnoverUsdt = spotTurnoverUsdt + futuresTurnoverUsdt;

  const taxableBaseUsdt = taxConfig.allowLossOffset
    ? Math.max(0, realizedGainsUsdt - realizedLossesUsdt)
    : realizedGainsUsdt;

  const rate = Math.max(0, Math.min(80, taxConfig.taxRatePct)) / 100;
  const cessRate = Math.max(0, Math.min(50, taxConfig.cessPct)) / 100;

  const baseIncomeTaxUsdt = taxableBaseUsdt * rate;
  const cessUsdt = baseIncomeTaxUsdt * cessRate;
  const totalEstimatedTaxUsdt = baseIncomeTaxUsdt + cessUsdt;
  const estimatedTdsUsdt = closed.reduce((s, t) => s + t.estimatedTdsUsdt, 0);
  const estimatedPostTaxNetUsdt = netRealizedPnlUsdt - totalEstimatedTaxUsdt;
  const effectiveTaxRateOnNetPct =
    netRealizedPnlUsdt > 0.01 ? (totalEstimatedTaxUsdt / netRealizedPnlUsdt) * 100 : null;
  const lossOffsetDisallowedUsdt = taxConfig.allowLossOffset ? 0 : realizedLossesUsdt;
  const openUnrealizedNoteUsdt = open.reduce((s, t) => s + t.netPnlUsdt, 0);

  // Build monthly tax schedule
  const monthMap = new Map<string, MonthlyTaxScheduleRow>();
  for (const t of closed) {
    const prev = monthMap.get(t.monthKey) ?? {
      monthKey: t.monthKey,
      indiaFyKey: t.indiaFyKey,
      trades: 0,
      wins: 0,
      losses: 0,
      turnoverUsdt: 0,
      grossGainsUsdt: 0,
      grossLossesUsdt: 0,
      feesUsdt: 0,
      fundingUsdt: 0,
      netPnlUsdt: 0,
      taxableBaseUsdt: 0,
      estimatedTaxUsdt: 0,
      estimatedTdsUsdt: 0,
    };
    const b = gainBasis(t);
    prev.trades += 1;
    if (t.netPnlUsdt > 0.005) prev.wins += 1;
    else if (t.netPnlUsdt < -0.005) prev.losses += 1;
    prev.turnoverUsdt += Math.max(0, t.orderUsdt);
    if (b > 0) prev.grossGainsUsdt += b;
    else prev.grossLossesUsdt += Math.abs(b);
    prev.feesUsdt += Math.max(0, t.feeUsdt);
    prev.fundingUsdt += t.fundingUsdt;
    prev.netPnlUsdt += t.netPnlUsdt;
    prev.estimatedTdsUsdt += t.estimatedTdsUsdt;
    monthMap.set(t.monthKey, prev);
  }

  const monthlySchedule = Array.from(monthMap.values())
    .map((m) => {
      const taxable = taxConfig.allowLossOffset
        ? Math.max(0, m.grossGainsUsdt - m.grossLossesUsdt)
        : m.grossGainsUsdt;
      const tax = taxable * rate * (1 + cessRate);
      return {
        ...m,
        taxableBaseUsdt: taxable,
        estimatedTaxUsdt: tax,
      };
    })
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

  return {
    regime: taxConfig.regime,
    regimeLabel: TAX_REGIME_PRESETS[taxConfig.regime].label,
    totalClosedTrades: closed.length,
    spotClosedTrades: spotClosed.length,
    futuresClosedTrades: futuresClosed.length,
    realizedGainsUsdt,
    realizedLossesUsdt,
    netRealizedPnlUsdt,
    totalTradingFeesUsdt,
    totalFundingUsdt,
    totalTurnoverUsdt,
    spotTurnoverUsdt,
    futuresTurnoverUsdt,
    taxableBaseUsdt,
    baseIncomeTaxUsdt,
    cessUsdt,
    totalEstimatedTaxUsdt,
    estimatedTdsUsdt,
    estimatedPostTaxNetUsdt,
    effectiveTaxRateOnNetPct,
    lossOffsetDisallowedUsdt,
    openUnrealizedNoteUsdt,
    monthlySchedule,
  };
}

export interface PivotCellStats {
  count: number;
  closedCount: number;
  wins: number;
  losses: number;
  netPnlUsdt: number;
  grossPnlUsdt: number;
  feesUsdt: number;
  volumeUsdt: number;
  winRatePct: number;
  avgPnlUsdt: number;
  avgHoldHours: number | null;
  value: number;
}

export interface PivotTableResult {
  rowDim: PivotDimensionId;
  colDim: PivotColumnDimensionId;
  metric: PivotMetricId;
  columns: string[];
  rows: Array<{
    rowKey: string;
    cells: Record<string, PivotCellStats>;
    total: PivotCellStats;
  }>;
  colTotals: Record<string, PivotCellStats>;
  grandTotal: PivotCellStats;
}

function getRowDimValue(t: EnrichedProfitTrade, dim: PivotDimensionId): string {
  switch (dim) {
    case 'pair':
      return t.pair;
    case 'desk':
      return t.deskLabel;
    case 'side':
      return t.side === 'LONG' || t.side === 'BUY' ? 'LONG / BUY' : 'SHORT / SELL';
    case 'dateKey':
      return t.dateKey;
    case 'monthKey':
      return t.monthKey;
    case 'indiaFyKey':
      return t.indiaFyKey;
    case 'holdBucket':
      return t.holdBucketLabel;
    case 'sessionLabel':
      return t.sessionLabel;
    case 'exitReason':
      return t.exitReason;
    case 'weekdayLabel':
      return t.weekdayLabel;
    case 'hourUtcLabel':
      return t.hourUtcLabel;
  }
}

function getColDimValue(t: EnrichedProfitTrade, dim: PivotColumnDimensionId): string {
  if (dim === 'none') return 'Total';
  if (dim === 'outcome') return t.outcome;
  if (dim === 'desk') return t.deskLabel;
  if (dim === 'side') return t.side === 'LONG' || t.side === 'BUY' ? 'LONG / BUY' : 'SHORT / SELL';
  if (dim === 'holdBucket') return t.holdBucketLabel;
  return t.sessionLabel;
}

function computeCellStats(items: EnrichedProfitTrade[], metric: PivotMetricId): PivotCellStats {
  const closed = items.filter((t) => t.status === 'CLOSED');
  const wins = closed.filter((t) => t.netPnlUsdt > 0.005).length;
  const losses = closed.filter((t) => t.netPnlUsdt < -0.005).length;
  const netPnlUsdt = items.reduce((s, t) => s + t.netPnlUsdt, 0);
  const grossPnlUsdt = items.reduce((s, t) => s + t.grossPnlUsdt, 0);
  const feesUsdt = items.reduce((s, t) => s + t.totalFeeAndFundingDragUsdt, 0);
  const volumeUsdt = items.reduce((s, t) => s + Math.max(0, t.orderUsdt), 0);
  const winRatePct = wins + losses > 0 ? (wins / (wins + losses)) * 100 : 0;
  const avgPnlUsdt = items.length > 0 ? netPnlUsdt / items.length : 0;
  const holdArr = items
    .map((t) => t.holdHours)
    .filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0);
  const avgHoldHours =
    holdArr.length > 0 ? holdArr.reduce((s, v) => s + v, 0) / holdArr.length : null;

  let value = netPnlUsdt;
  if (metric === 'grossPnl') value = grossPnlUsdt;
  else if (metric === 'fees') value = feesUsdt;
  else if (metric === 'count') value = items.length;
  else if (metric === 'volume') value = volumeUsdt;
  else if (metric === 'winRate') value = winRatePct;
  else if (metric === 'avgPnl') value = avgPnlUsdt;
  else if (metric === 'avgHoldHours') value = avgHoldHours ?? 0;

  return {
    count: items.length,
    closedCount: closed.length,
    wins,
    losses,
    netPnlUsdt,
    grossPnlUsdt,
    feesUsdt,
    volumeUsdt,
    winRatePct,
    avgPnlUsdt,
    avgHoldHours,
    value,
  };
}

export function buildPivotTable(
  trades: EnrichedProfitTrade[],
  rowDim: PivotDimensionId,
  colDim: PivotColumnDimensionId,
  metric: PivotMetricId
): PivotTableResult {
  const rowKeysSet = new Set<string>();
  const colKeysSet = new Set<string>();
  const bucketMap = new Map<string, EnrichedProfitTrade[]>();

  for (const t of trades) {
    const rKey = getRowDimValue(t, rowDim);
    const cKey = getColDimValue(t, colDim);
    rowKeysSet.add(rKey);
    colKeysSet.add(cKey);
    const combo = `${rKey}\u0000${cKey}`;
    const list = bucketMap.get(combo);
    if (list) list.push(t);
    else bucketMap.set(combo, [t]);
  }

  const columns =
    colDim === 'none'
      ? ['Total']
      : Array.from(colKeysSet).sort((a, b) => a.localeCompare(b));

  const rowOrderRank = (key: string): number | null => {
    if (rowDim === 'holdBucket') {
      const found = HOLD_DURATION_BUCKETS.find((b) => b.label === key);
      return found ? found.order : 99;
    }
    if (rowDim === 'weekdayLabel') {
      return WEEKDAYS.indexOf(key as (typeof WEEKDAYS)[number]);
    }
    return null;
  };

  const rows = Array.from(rowKeysSet)
    .map((rowKey) => {
      const rowAll: EnrichedProfitTrade[] = [];
      const cells: Record<string, PivotCellStats> = {};
      for (const colKey of columns) {
        const items = bucketMap.get(`${rowKey}\u0000${colKey}`) ?? [];
        rowAll.push(...items);
        cells[colKey] = computeCellStats(items, metric);
      }
      return {
        rowKey,
        cells,
        total: computeCellStats(rowAll, metric),
      };
    })
    .sort((a, b) => {
      if (rowDim === 'dateKey' || rowDim === 'monthKey' || rowDim === 'indiaFyKey') {
        return b.rowKey.localeCompare(a.rowKey);
      }
      if (rowDim === 'hourUtcLabel') {
        return a.rowKey.localeCompare(b.rowKey);
      }
      const rankA = rowOrderRank(a.rowKey);
      const rankB = rowOrderRank(b.rowKey);
      if (rankA !== null && rankB !== null) return rankA - rankB;
      return b.total.value - a.total.value;
    });

  const colTotals: Record<string, PivotCellStats> = {};
  for (const colKey of columns) {
    const colItems = trades.filter((t) => getColDimValue(t, colDim) === colKey);
    colTotals[colKey] = computeCellStats(colItems, metric);
  }

  return {
    rowDim,
    colDim,
    metric,
    columns,
    rows,
    colTotals,
    grandTotal: computeCellStats(trades, metric),
  };
}

export interface DurationBucketChartRow {
  bucketId: HoldDurationBucketId;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  netPnlUsdt: number;
  avgPnlUsdt: number;
}

export function buildDurationBucketAnalysis(
  trades: EnrichedProfitTrade[]
): DurationBucketChartRow[] {
  return HOLD_DURATION_BUCKETS.map((meta) => {
    const items = trades.filter((t) => t.holdBucket === meta.id);
    const closed = items.filter((t) => t.status === 'CLOSED');
    const wins = closed.filter((t) => t.netPnlUsdt > 0.005).length;
    const losses = closed.filter((t) => t.netPnlUsdt < -0.005).length;
    const netPnlUsdt = items.reduce((s, t) => s + t.netPnlUsdt, 0);
    return {
      bucketId: meta.id,
      label: meta.label,
      trades: items.length,
      wins,
      losses,
      winRatePct: wins + losses > 0 ? (wins / (wins + losses)) * 100 : 0,
      netPnlUsdt: Number(netPnlUsdt.toFixed(2)),
      avgPnlUsdt: items.length > 0 ? Number((netPnlUsdt / items.length).toFixed(2)) : 0,
    };
  }).filter((r) => r.trades > 0);
}

export interface EquityDrawdownPoint {
  index: number;
  label: string;
  pair: string;
  tradePnlUsdt: number;
  cumulativePnlUsdt: number;
  drawdownUsdt: number;
  endIso: string;
}

export function buildEquityDrawdownCurve(
  trades: EnrichedProfitTrade[]
): EquityDrawdownPoint[] {
  const closed = [...trades]
    .filter((t) => t.status === 'CLOSED')
    .sort((a, b) => (a.endMs ?? a.startMs) - (b.endMs ?? b.startMs));

  let cum = 0;
  let peak = 0;
  return closed.map((t, idx) => {
    cum += t.netPnlUsdt;
    if (cum > peak) peak = cum;
    const dd = peak - cum;
    const iso = t.endIso ?? t.startIso;
    return {
      index: idx + 1,
      label: iso.slice(5, 16).replace('T', ' '),
      pair: t.pair,
      tradePnlUsdt: Number(t.netPnlUsdt.toFixed(2)),
      cumulativePnlUsdt: Number(cum.toFixed(2)),
      drawdownUsdt: Number((-dd).toFixed(2)),
      endIso: iso,
    };
  });
}

export function buildCaTaxCsv(params: {
  trades: EnrichedProfitTrade[];
  summary: ExecutiveReportSummary;
  taxSummary: CaTaxSummary;
  taxConfig: TaxConfig;
  scopeLabel: string;
  generatedAtIso?: string;
}): string {
  const { trades, summary, taxSummary, taxConfig, scopeLabel } = params;
  const generatedAtIso = params.generatedAtIso ?? new Date().toISOString();
  const rate = taxConfig.usdToInr > 0 ? taxConfig.usdToInr : 84.5;

  const lines: string[] = [
    [
      'Report Title',
      `${scopeLabel} — Full Profit Analysis & CA Taxation Ledger`,
      'Generated At (UTC)',
      generatedAtIso,
      'Tax Regime',
      taxSummary.regimeLabel,
    ]
      .map(escapeSafeCsvCell)
      .join(','),
    [
      'Tax Rate %',
      taxConfig.taxRatePct,
      'Cess/Surcharge %',
      taxConfig.cessPct,
      'Spot TDS %',
      taxConfig.tdsPct,
      'Loss Offset Allowed',
      taxConfig.allowLossOffset ? 'YES' : 'NO (Sec 115BBH)',
      'USD to INR Rate',
      rate,
    ]
      .map(escapeSafeCsvCell)
      .join(','),
    '',
    [
      'Trade ID',
      'Order ID',
      'Financial Year',
      'Month',
      'Bot Desk',
      'Source',
      'Pair',
      'Side',
      'Leverage',
      'Status',
      'Outcome',
      'Start Time (UTC)',
      'End Time (UTC)',
      'Start Time (IST)',
      'End Time (IST)',
      'Hold Duration',
      'Hold Hours',
      'Hold Days',
      'Duration Bucket',
      'Session (UTC)',
      'Qty',
      'Entry Price (USDT)',
      'Exit Price (USDT)',
      'Cost Basis (USDT)',
      'Sale Proceeds (USDT)',
      'Gross P&L (USDT)',
      'Fees (USDT)',
      'Funding (USDT)',
      'Net P&L (USDT)',
      'Net P&L (INR)',
      'ROI %',
      'Est. Tax (USDT)',
      'Est. Tax (INR)',
      'Est. TDS (USDT)',
      'Est. TDS (INR)',
      'Exit Reason',
      'Notes / Audit Trail',
    ]
      .map(escapeSafeCsvCell)
      .join(','),
  ];

  for (const t of trades) {
    lines.push(
      [
        t.id,
        t.orderId ?? '',
        t.indiaFyKey,
        t.monthKey,
        t.deskLabel,
        t.source,
        t.pair,
        t.side,
        `${t.leverage}x`,
        t.status,
        t.outcome,
        t.startIso.replace('T', ' ').slice(0, 19),
        t.endIso ? t.endIso.replace('T', ' ').slice(0, 19) : 'OPEN',
        formatIsoToCompactIst(t.startIso),
        t.endIso ? formatIsoToCompactIst(t.endIso) : 'OPEN',
        t.holdFormatted,
        t.holdHours !== null ? t.holdHours.toFixed(2) : '',
        t.holdDays !== null ? t.holdDays.toFixed(3) : '',
        t.holdBucketLabel,
        t.sessionLabel,
        t.qty || '',
        t.entryPrice || '',
        t.exitPrice ?? '',
        t.costBasisUsdt.toFixed(2),
        t.proceedsUsdt.toFixed(2),
        t.grossPnlUsdt.toFixed(4),
        t.feeUsdt.toFixed(4),
        t.fundingUsdt.toFixed(4),
        t.netPnlUsdt.toFixed(4),
        (t.netPnlUsdt * rate).toFixed(2),
        t.roiPct.toFixed(2),
        t.estimatedTaxUsdt.toFixed(4),
        (t.estimatedTaxUsdt * rate).toFixed(2),
        t.estimatedTdsUsdt.toFixed(4),
        (t.estimatedTdsUsdt * rate).toFixed(2),
        t.exitReason,
        t.note,
      ]
        .map(escapeSafeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push(
    [
      'GRAND TOTAL',
      `${summary.totalTrades} trades (${summary.closedTrades} closed / ${summary.openTrades} open)`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `WR ${summary.winRatePct.toFixed(1)}%`,
      '',
      '',
      '',
      '',
      formatHoldDurationDetailed(summary.avgHoldMinutesAll),
      summary.avgHoldMinutesAll !== null ? (summary.avgHoldMinutesAll / 60).toFixed(2) : '',
      summary.avgHoldMinutesAll !== null ? (summary.avgHoldMinutesAll / 1440).toFixed(3) : '',
      '',
      '',
      '',
      '',
      '',
      summary.totalVolumeUsdt.toFixed(2),
      '',
      summary.totalGrossPnlUsdt.toFixed(4),
      summary.totalFeesUsdt.toFixed(4),
      summary.totalFundingUsdt.toFixed(4),
      summary.netRealizedPnlUsdt.toFixed(4),
      (summary.netRealizedPnlUsdt * rate).toFixed(2),
      '',
      taxSummary.totalEstimatedTaxUsdt.toFixed(4),
      (taxSummary.totalEstimatedTaxUsdt * rate).toFixed(2),
      taxSummary.estimatedTdsUsdt.toFixed(4),
      (taxSummary.estimatedTdsUsdt * rate).toFixed(2),
      `Post-Tax Net: $${taxSummary.estimatedPostTaxNetUsdt.toFixed(2)}`,
      TAX_REGIME_PRESETS[taxConfig.regime].disclaimer,
    ]
      .map(escapeSafeCsvCell)
      .join(',')
  );

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildPivotCsv(
  pivot: PivotTableResult,
  scopeLabel: string,
  rowLabel: string,
  metricLabel: string
): string {
  const formatCell = (cell: PivotCellStats): string => {
    if (pivot.metric === 'count') return String(cell.count);
    if (pivot.metric === 'winRate') return `${cell.winRatePct.toFixed(2)}%`;
    if (pivot.metric === 'avgHoldHours') {
      return cell.avgHoldHours !== null ? cell.avgHoldHours.toFixed(2) : '';
    }
    return cell.value.toFixed(4);
  };

  const lines: string[] = [
    [`${scopeLabel} — Pivot Table (${rowLabel} x ${metricLabel})`]
      .map(escapeSafeCsvCell)
      .join(','),
    [rowLabel, ...pivot.columns, ...(pivot.colDim !== 'none' ? ['Row Total'] : []), 'Trades', 'Win Rate %']
      .map(escapeSafeCsvCell)
      .join(','),
  ];

  for (const row of pivot.rows) {
    lines.push(
      [
        row.rowKey,
        ...pivot.columns.map((c) => formatCell(row.cells[c])),
        ...(pivot.colDim !== 'none' ? [formatCell(row.total)] : []),
        row.total.count,
        `${row.total.winRatePct.toFixed(1)}%`,
      ]
        .map(escapeSafeCsvCell)
        .join(',')
    );
  }

  lines.push(
    [
      'GRAND TOTAL',
      ...pivot.columns.map((c) => formatCell(pivot.colTotals[c])),
      ...(pivot.colDim !== 'none' ? [formatCell(pivot.grandTotal)] : []),
      pivot.grandTotal.count,
      `${pivot.grandTotal.winRatePct.toFixed(1)}%`,
    ]
      .map(escapeSafeCsvCell)
      .join(',')
  );

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildCaAuditJson(params: {
  trades: EnrichedProfitTrade[];
  summary: ExecutiveReportSummary;
  taxSummary: CaTaxSummary;
  taxConfig: TaxConfig;
  scopeLabel: string;
}): string {
  return JSON.stringify(
    {
      schemaVersion: '1.0',
      reportTitle: `${params.scopeLabel} — Full Profit Analysis & CA Tax Audit Pack`,
      generatedAtIso: new Date().toISOString(),
      disclaimer: TAX_REGIME_PRESETS[params.taxConfig.regime].disclaimer,
      taxConfig: params.taxConfig,
      executiveSummary: params.summary,
      taxSummary: params.taxSummary,
      trades: params.trades,
    },
    null,
    2
  );
}

export function buildExecutiveShareText(params: {
  summary: ExecutiveReportSummary;
  taxSummary: CaTaxSummary;
  taxConfig: TaxConfig;
  scopeLabel: string;
  currency: DisplayReportCurrency;
}): string {
  const { summary, taxSummary, taxConfig, scopeLabel, currency } = params;
  const mult = currency === 'INR' ? (taxConfig.usdToInr > 0 ? taxConfig.usdToInr : 84.5) : 1;
  const sym = currency === 'INR' ? '₹' : '$';
  const fmt = (v: number) =>
    `${v > 0 ? '+' : v < 0 ? '-' : ''}${sym}${Math.abs(v * mult).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  const fmtAbs = (v: number) =>
    `${sym}${Math.abs(v * mult).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return [
    `📊 ${scopeLabel} — Full Profit Analysis & Tax Report`,
    `Generated: ${formatIsoToCompactIst(new Date().toISOString())}`,
    `────────────────────`,
    `Trades: ${summary.totalTrades} (${summary.closedTrades} Closed, ${summary.openTrades} Open)`,
    `Win Rate: ${summary.winRatePct.toFixed(1)}% (${summary.wins}W / ${summary.losses}L) · Profit Factor: ${summary.profitFactor.toFixed(2)}`,
    `Net Realized P&L: ${fmt(summary.netRealizedPnlUsdt)}`,
    `Gross P&L: ${fmt(summary.totalGrossPnlUsdt)} · Fees: ${fmtAbs(summary.totalFeesUsdt)} · Funding: ${fmt(summary.totalFundingUsdt)}`,
    `Avg Hold Time: ${formatHoldDurationDetailed(summary.avgHoldMinutesAll)} (Win: ${formatHoldDurationDetailed(summary.avgHoldMinutesWinners)} | Loss: ${formatHoldDurationDetailed(summary.avgHoldMinutesLosers)})`,
    `Max Drawdown: ${fmtAbs(summary.maxDrawdownUsdt)} (${summary.maxDrawdownPct.toFixed(1)}%)`,
    summary.bestTrade
      ? `Best Trade: ${summary.bestTrade.pair} ${fmt(summary.bestTrade.netPnlUsdt)} (${summary.bestTrade.holdFormatted})`
      : null,
    summary.worstTrade
      ? `Worst Trade: ${summary.worstTrade.pair} ${fmt(summary.worstTrade.netPnlUsdt)} (${summary.worstTrade.holdFormatted})`
      : null,
    `────────────────────`,
    `🧾 CA Tax Estimate (${taxSummary.regimeLabel}):`,
    `Taxable Gains: ${fmtAbs(taxSummary.taxableBaseUsdt)}`,
    `Est. Income Tax + Cess: ${fmtAbs(taxSummary.totalEstimatedTaxUsdt)}`,
    taxSummary.estimatedTdsUsdt > 0 ? `Est. 1% TDS (Spot): ${fmtAbs(taxSummary.estimatedTdsUsdt)}` : null,
    `Est. Post-Tax Net: ${fmt(taxSummary.estimatedPostTaxNetUsdt)}`,
    taxSummary.lossOffsetDisallowedUsdt > 0
      ? `Note: Losses of ${fmtAbs(taxSummary.lossOffsetDisallowedUsdt)} are non-offsetable under Sec 115BBH.`
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export async function exportFullProfitAnalysisPdf(params: {
  trades: EnrichedProfitTrade[];
  summary: ExecutiveReportSummary;
  taxSummary: CaTaxSummary;
  taxConfig: TaxConfig;
  pivot: PivotTableResult;
  pivotRowLabel: string;
  pivotMetricLabel: string;
  durationRows: DurationBucketChartRow[];
  scopeLabel: string;
  fileSlug: string;
  currency: DisplayReportCurrency;
}): Promise<void> {
  const {
    trades,
    summary,
    taxSummary,
    taxConfig,
    pivot,
    pivotRowLabel,
    pivotMetricLabel,
    durationRows,
    scopeLabel,
    fileSlug,
    currency,
  } = params;

  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  const mult = currency === 'INR' ? (taxConfig.usdToInr > 0 ? taxConfig.usdToInr : 84.5) : 1;
  const sym = currency === 'INR' ? 'INR ' : '$';
  const fmtSigned = (v: number) =>
    `${v > 0 ? '+' : v < 0 ? '-' : ''}${sym}${Math.abs(v * mult).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  const fmtAbs = (v: number) =>
    `${sym}${Math.abs(v * mult).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // Header
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(`${scopeLabel} — Full Profit Analysis & CA Tax Report`, 36, 38);

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Generated: ${formatIsoToCompactIst(new Date().toISOString())}   |   Tax Regime: ${taxSummary.regimeLabel}   |   Currency: ${currency}${currency === 'INR' ? ` (1 USD = ${taxConfig.usdToInr} INR)` : ''}`,
    36,
    54
  );

  // Table 1: Executive Financial Summary
  autoTable(doc, {
    startY: 66,
    head: [['Metric', 'Value', 'Metric', 'Value', 'Metric', 'Value']],
    body: [
      [
        'Total Trades (Closed/Open)',
        `${summary.totalTrades} (${summary.closedTrades}/${summary.openTrades})`,
        'Net Realized P&L',
        fmtSigned(summary.netRealizedPnlUsdt),
        'Taxable Base',
        fmtAbs(taxSummary.taxableBaseUsdt),
      ],
      [
        'Win Rate / W-L',
        `${summary.winRatePct.toFixed(1)}% (${summary.wins}W / ${summary.losses}L)`,
        'Gross P&L / Fees / Funding',
        `${fmtSigned(summary.totalGrossPnlUsdt)} / ${fmtAbs(summary.totalFeesUsdt)}`,
        'Est. Tax + Cess',
        fmtAbs(taxSummary.totalEstimatedTaxUsdt),
      ],
      [
        'Profit Factor / Expectancy',
        `${summary.profitFactor.toFixed(2)} / ${fmtSigned(summary.expectancyUsdt)}`,
        'Avg Hold (All / Win / Loss)',
        `${formatHoldDurationDetailed(summary.avgHoldMinutesAll)} / ${formatHoldDurationDetailed(summary.avgHoldMinutesWinners)} / ${formatHoldDurationDetailed(summary.avgHoldMinutesLosers)}`,
        'Est. 1% TDS (Spot)',
        fmtAbs(taxSummary.estimatedTdsUsdt),
      ],
      [
        'Max Drawdown',
        `${fmtAbs(summary.maxDrawdownUsdt)} (${summary.maxDrawdownPct.toFixed(1)}%)`,
        'Total Turnover',
        fmtAbs(summary.totalVolumeUsdt),
        'Est. Post-Tax Net',
        fmtSigned(taxSummary.estimatedPostTaxNetUsdt),
      ],
    ],
    styles: { fontSize: 8, cellPadding: 4.5 },
    headStyles: { fillColor: [13, 110, 79] },
    margin: { left: 36, right: 36 },
  });

  let nextY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 180) + 14;

  // Table 2: Monthly Tax Schedule
  if (taxSummary.monthlySchedule.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [
        [
          'Month',
          'FY',
          'Trades',
          'W/L',
          'Turnover',
          'Gains',
          'Losses',
          'Fees',
          'Net P&L',
          'Taxable Base',
          'Est. Tax',
          'Est. TDS',
        ],
      ],
      body: taxSummary.monthlySchedule.map((m) => [
        m.monthKey,
        m.indiaFyKey,
        String(m.trades),
        `${m.wins}/${m.losses}`,
        fmtAbs(m.turnoverUsdt),
        fmtAbs(m.grossGainsUsdt),
        fmtAbs(m.grossLossesUsdt),
        fmtAbs(m.feesUsdt),
        fmtSigned(m.netPnlUsdt),
        fmtAbs(m.taxableBaseUsdt),
        fmtAbs(m.estimatedTaxUsdt),
        fmtAbs(m.estimatedTdsUsdt),
      ]),
      styles: { fontSize: 7.5, cellPadding: 3.5 },
      headStyles: { fillColor: [30, 41, 59] },
      margin: { left: 36, right: 36 },
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? nextY + 80) + 14;
  }

  // Table 3: Holding Duration Breakdown
  if (durationRows.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [['Holding Duration', 'Trades', 'Wins', 'Losses', 'Win Rate %', 'Net P&L', 'Avg / Trade']],
      body: durationRows.map((d) => [
        d.label,
        String(d.trades),
        String(d.wins),
        String(d.losses),
        `${d.winRatePct.toFixed(1)}%`,
        fmtSigned(d.netPnlUsdt),
        fmtSigned(d.avgPnlUsdt),
      ]),
      styles: { fontSize: 7.5, cellPadding: 3.5 },
      headStyles: { fillColor: [51, 65, 85] },
      margin: { left: 36, right: 36 },
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? nextY + 80) + 14;
  }

  // Table 4: Active Pivot Snapshot (top 20 rows)
  if (pivot.rows.length > 0) {
    const fmtPivot = (c: PivotCellStats) => {
      if (pivot.metric === 'count') return String(c.count);
      if (pivot.metric === 'winRate') return `${c.winRatePct.toFixed(1)}%`;
      if (pivot.metric === 'avgHoldHours') return c.avgHoldHours !== null ? `${c.avgHoldHours.toFixed(1)}h` : '—';
      if (pivot.metric === 'fees' || pivot.metric === 'volume') return fmtAbs(c.value);
      return fmtSigned(c.value);
    };
    autoTable(doc, {
      startY: nextY,
      head: [[`${pivotRowLabel} (${pivotMetricLabel})`, ...pivot.columns, 'Trades', 'Win %']],
      body: pivot.rows.slice(0, 20).map((r) => [
        r.rowKey,
        ...pivot.columns.map((c) => fmtPivot(r.cells[c])),
        String(r.total.count),
        `${r.total.winRatePct.toFixed(1)}%`,
      ]),
      styles: { fontSize: 7.5, cellPadding: 3.5 },
      headStyles: { fillColor: [15, 23, 42] },
      margin: { left: 36, right: 36 },
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? nextY + 80) + 14;
  }

  // Table 5: Full Trade Timing Ledger (with Start, End & Hold Duration)
  autoTable(doc, {
    startY: nextY,
    head: [
      [
        'Desk',
        'Pair / Side',
        'Start (UTC)',
        'End (UTC)',
        'Hold',
        'Entry',
        'Exit',
        'Size',
        'Gross',
        'Fees',
        'Net P&L',
        'Tax Est.',
        'Exit Reason',
      ],
    ],
    body: trades.slice(0, 300).map((t) => [
      t.deskLabel.replace('Paper ', 'P-').replace('Real ', 'R-'),
      `${t.pair} ${t.side}${t.leverage > 1 ? ` ${t.leverage}x` : ''}`,
      t.startIso.replace('T', ' ').slice(2, 16),
      t.endIso ? t.endIso.replace('T', ' ').slice(2, 16) : 'OPEN',
      t.holdFormatted,
      t.entryPrice > 0 ? `$${t.entryPrice}` : '—',
      t.exitPrice ? `$${t.exitPrice}` : '—',
      `$${t.orderUsdt.toFixed(0)}`,
      fmtSigned(t.grossPnlUsdt),
      fmtAbs(t.feeUsdt),
      fmtSigned(t.netPnlUsdt),
      fmtAbs(t.estimatedTaxUsdt),
      t.exitReason,
    ]),
    styles: { fontSize: 6.8, cellPadding: 2.8 },
    headStyles: { fillColor: [15, 23, 42] },
    margin: { left: 36, right: 36 },
  });

  // Footer Disclaimer on last page
  const pageCount = doc.getNumberOfPages();
  doc.setPage(pageCount);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(TAX_REGIME_PRESETS[taxConfig.regime].disclaimer, 36, doc.internal.pageSize.getHeight() - 20, {
    maxWidth: doc.internal.pageSize.getWidth() - 72,
  });

  const datePart = new Date().toISOString().slice(0, 10);
  doc.save(`${fileSlug}-full-profit-tax-report-${datePart}.pdf`);
}
