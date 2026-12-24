import type { AssetClass, CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency } from './finance';
import { evaluateAssetScreenerRow } from './screener';
import {
  formatUtcDateTime,
  type ValidationDurationBucket,
  type ValidationSignalType,
} from './tradeValidation';

export type LiveSignalStatus =
  | 'OPEN'
  | 'TARGET_1_HIT'
  | 'TARGET_2_HIT'
  | 'STOP_LOSS_HIT'
  | 'AVOID_VALIDATED'
  | 'CLOSED_MANUAL';

export interface LiveSignalRecord {
  id: string;
  userId: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  currency: CurrencyCode;
  signalType: ValidationSignalType;
  durationBucket: ValidationDurationBucket;
  entryPrice: number;
  target1Price: number;
  target2Price: number;
  stopLossPrice: number;
  entryRsi: number;
  status: LiveSignalStatus;
  exitPrice: number;
  loggedAtIso: string;
  closedAtIso: string;
}

export interface EvaluatedLiveSignal extends LiveSignalRecord {
  currentLivePrice: number;
  effectivePrice: number;
  liveReturnPct: number;
  strategyPnlPct: number;
  hypotheticalPnlInBase: number;
  elapsedLabel: string;
  loggedAtLabel: string;
  closedAtLabel: string | null;
  autoDetectedStatus: LiveSignalStatus;
  verdictLabel: string;
  isWin: boolean;
  isClosed: boolean;
}

export interface LiveSignalLedgerSummary {
  records: EvaluatedLiveSignal[];
  totalLogged: number;
  openCount: number;
  closedCount: number;
  verifiedWinsCount: number;
  closedWinRatePct: number;
  livePositiveRatePct: number;
  avgReturnPct: number;
  netPnlInBase: number;
}

const HORIZON_MULTIPLIER: Record<ValidationDurationBucket, { t1: number; t2: number; sl: number }> = {
  intraday: { t1: 0.025, t2: 0.05, sl: 0.018 },
  swing: { t1: 0.06, t2: 0.12, sl: 0.045 },
  positional: { t1: 0.12, t2: 0.24, sl: 0.08 },
  long_term: { t1: 0.25, t2: 0.5, sl: 0.14 },
};

function roundPrice(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (price < 1) return Number(price.toFixed(4));
  if (price < 100) return Number(price.toFixed(3));
  return Number(price.toFixed(2));
}

export function deriveLiveSignalTargets(
  entryPrice: number,
  signalType: ValidationSignalType,
  durationBucket: ValidationDurationBucket,
  volatility = 28
): { target1Price: number; target2Price: number; stopLossPrice: number } {
  const safeEntry = Math.max(0.0001, entryPrice);
  const volScale = Math.min(1.6, Math.max(0.65, volatility / 30));
  const base = HORIZON_MULTIPLIER[durationBucket];

  if (signalType === 'AVOID / SELL') {
    const t1Drop = Math.min(0.45, base.t1 * volScale);
    const t2Drop = Math.min(0.7, base.t2 * volScale);
    const invalidationUp = Math.min(0.3, base.sl * volScale);
    return {
      target1Price: roundPrice(Math.max(0.0001, safeEntry * (1 - t1Drop))),
      target2Price: roundPrice(Math.max(0.0001, safeEntry * (1 - t2Drop))),
      stopLossPrice: roundPrice(safeEntry * (1 + invalidationUp)),
    };
  }

  const t1Gain = base.t1 * volScale;
  const t2Gain = base.t2 * volScale;
  const slDrop = Math.min(0.45, base.sl * volScale);

  return {
    target1Price: roundPrice(safeEntry * (1 + t1Gain)),
    target2Price: roundPrice(safeEntry * (1 + t2Gain)),
    stopLossPrice: roundPrice(Math.max(0.0001, safeEntry * (1 - slDrop))),
  };
}

export function buildSafeLiveSignalId(symbol: string, nowMs: number, nonce = 0): string {
  const cleanSym = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'ASSET';
  return `ls_${cleanSym}_${Math.floor(nowMs)}${nonce > 0 ? `_${nonce}` : ''}`;
}

export function createLiveSignalFromAsset(
  asset: GlobalMarketAsset,
  baseCurrency: CurrencyCode,
  options: {
    userId: string;
    durationBucket: ValidationDurationBucket;
    now?: Date;
    nonce?: number;
  }
): LiveSignalRecord {
  const now = options.now ?? new Date();
  const screener = evaluateAssetScreenerRow(asset, baseCurrency);

  const signalType: ValidationSignalType =
    screener.signal === 'STRONG BUY'
      ? 'STRONG BUY'
      : screener.signal === 'BUY'
        ? 'BUY'
        : screener.longTermDca.isContrarianDipOpportunity
          ? 'DEEP DIP DCA'
          : screener.signal === 'SELL' || screener.signal === 'STRONG SELL'
            ? 'AVOID / SELL'
            : 'BUY';

  const entryPrice = roundPrice(Math.max(0.0001, asset.price));
  const targets = deriveLiveSignalTargets(
    entryPrice,
    signalType,
    options.durationBucket,
    asset.volatility
  );

  return {
    id: buildSafeLiveSignalId(asset.symbol, now.getTime(), options.nonce ?? 0),
    userId: options.userId,
    symbol: asset.symbol.toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 16),
    name: asset.name.slice(0, 80),
    assetClass: asset.assetClass,
    currency: asset.currency,
    signalType,
    durationBucket: options.durationBucket,
    entryPrice,
    target1Price: targets.target1Price,
    target2Price: targets.target2Price,
    stopLossPrice: targets.stopLossPrice,
    entryRsi: Number(Math.min(100, Math.max(0, screener.rsi14)).toFixed(1)),
    status: 'OPEN',
    exitPrice: 0,
    loggedAtIso: now.toISOString(),
    closedAtIso: '',
  };
}

export function buildDailyLiveSignalBatch(
  marketAssets: GlobalMarketAsset[],
  existingRecords: LiveSignalRecord[],
  baseCurrency: CurrencyCode,
  options: {
    userId: string;
    durationBucket: ValidationDurationBucket;
    limit?: number;
    now?: Date;
  }
): LiveSignalRecord[] {
  const now = options.now ?? new Date();
  const todayUtcDate = now.toISOString().slice(0, 10);
  const limit = Math.max(1, Math.min(12, options.limit ?? 6));

  const alreadyLoggedToday = new Set(
    existingRecords
      .filter((r) => r.loggedAtIso.slice(0, 10) === todayUtcDate)
      .map((r) => `${r.symbol.toUpperCase()}_${r.durationBucket}`)
  );

  const ranked = marketAssets
    .filter((a) => Number.isFinite(a.price) && a.price > 0)
    .map((asset) => {
      const screener = evaluateAssetScreenerRow(asset, baseCurrency);
      const priority =
        screener.signal === 'STRONG BUY'
          ? 100 + screener.convictionScore
          : screener.longTermDca.isContrarianDipOpportunity
            ? 85 + screener.convictionScore
            : screener.signal === 'BUY'
              ? 75 + screener.convictionScore
              : screener.signal === 'STRONG SELL' || screener.signal === 'SELL'
                ? 70 + screener.convictionScore
                : 40 + screener.convictionScore;
      return { asset, priority };
    })
    .sort((a, b) => b.priority - a.priority);

  const created: LiveSignalRecord[] = [];
  for (let i = 0; i < ranked.length && created.length < limit; i++) {
    const { asset } = ranked[i];
    const dedupeKey = `${asset.symbol.toUpperCase()}_${options.durationBucket}`;
    if (alreadyLoggedToday.has(dedupeKey)) continue;
    alreadyLoggedToday.add(dedupeKey);
    created.push(
      createLiveSignalFromAsset(asset, baseCurrency, {
        userId: options.userId,
        durationBucket: options.durationBucket,
        now,
        nonce: created.length + 1,
      })
    );
  }

  return created;
}

export function formatElapsedDuration(startMs: number, endMs: number): string {
  const diffMs = Math.max(0, endMs - startMs);
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 1) return 'Just now';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const totalHours = Math.floor(totalMinutes / 60);
  const remMin = totalMinutes % 60;
  if (totalHours < 24) {
    return remMin > 0 ? `${totalHours}h ${remMin}m` : `${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function detectAutoLiveStatus(
  record: LiveSignalRecord,
  currentLivePrice: number
): LiveSignalStatus {
  if (record.status !== 'OPEN') return record.status;
  if (!Number.isFinite(currentLivePrice) || currentLivePrice <= 0) return 'OPEN';

  if (record.signalType === 'AVOID / SELL') {
    if (currentLivePrice <= record.target1Price) {
      return 'AVOID_VALIDATED';
    }
    if (record.stopLossPrice > 0 && currentLivePrice >= record.stopLossPrice) {
      return 'STOP_LOSS_HIT';
    }
    return 'OPEN';
  }

  if (currentLivePrice >= record.target2Price) {
    return 'TARGET_2_HIT';
  }
  if (currentLivePrice >= record.target1Price) {
    return 'TARGET_1_HIT';
  }
  if (record.stopLossPrice > 0 && currentLivePrice <= record.stopLossPrice) {
    return 'STOP_LOSS_HIT';
  }
  return 'OPEN';
}

export function lockLiveSignalOutcome(
  record: LiveSignalRecord,
  currentLivePrice: number,
  now = new Date()
): LiveSignalRecord {
  if (record.status !== 'OPEN') return record;
  const safeExit = roundPrice(
    Number.isFinite(currentLivePrice) && currentLivePrice > 0
      ? currentLivePrice
      : record.entryPrice
  );
  const detected = detectAutoLiveStatus(record, safeExit);
  const terminalStatus: LiveSignalStatus =
    detected === 'OPEN' ? 'CLOSED_MANUAL' : detected;

  return {
    ...record,
    status: terminalStatus,
    exitPrice: safeExit,
    closedAtIso: now.toISOString(),
  };
}

export function evaluateLiveSignalRecord(
  record: LiveSignalRecord,
  currentLivePrice: number,
  stakeUsd: number,
  baseCurrency: CurrencyCode,
  nowMs = Date.now()
): EvaluatedLiveSignal {
  const safeLive =
    Number.isFinite(currentLivePrice) && currentLivePrice > 0
      ? currentLivePrice
      : record.entryPrice;
  const isClosed = record.status !== 'OPEN' && record.exitPrice > 0;
  const effectivePrice = isClosed ? record.exitPrice : safeLive;

  const rawMovePct =
    record.entryPrice > 0
      ? ((effectivePrice - record.entryPrice) / record.entryPrice) * 100
      : 0;
  const strategyPnlPct =
    record.signalType === 'AVOID / SELL' ? -rawMovePct : rawMovePct;

  const stakeInBase = convertCurrency(stakeUsd, 'USD', baseCurrency);
  const hypotheticalPnlInBase = Number(
    ((stakeInBase * strategyPnlPct) / 100).toFixed(2)
  );

  const startMs = Date.parse(record.loggedAtIso) || nowMs;
  const endMs =
    isClosed && record.closedAtIso ? Date.parse(record.closedAtIso) || nowMs : nowMs;
  const autoDetectedStatus = detectAutoLiveStatus(record, safeLive);
  const effectiveStatus = isClosed ? record.status : autoDetectedStatus;

  let verdictLabel = 'Live Tracking';
  if (effectiveStatus === 'TARGET_2_HIT') {
    verdictLabel = isClosed ? 'Target 2 Locked' : 'Target 2 Reached';
  } else if (effectiveStatus === 'TARGET_1_HIT') {
    verdictLabel = isClosed ? 'Target 1 Locked' : 'Target 1 Reached';
  } else if (effectiveStatus === 'AVOID_VALIDATED') {
    verdictLabel = isClosed ? 'Crash Avoided' : 'Drop Confirmed';
  } else if (effectiveStatus === 'STOP_LOSS_HIT') {
    verdictLabel = isClosed ? 'SL Protected' : 'SL Triggered';
  } else if (effectiveStatus === 'CLOSED_MANUAL') {
    verdictLabel = strategyPnlPct >= 0 ? 'Closed Profit' : 'Closed Loss';
  } else if (strategyPnlPct > 0.05) {
    verdictLabel = 'Live · In Profit';
  } else if (strategyPnlPct < -0.05) {
    verdictLabel = 'Live · Drawdown';
  }

  const isWin =
    effectiveStatus === 'TARGET_2_HIT' ||
    effectiveStatus === 'TARGET_1_HIT' ||
    effectiveStatus === 'AVOID_VALIDATED' ||
    (effectiveStatus === 'CLOSED_MANUAL' && strategyPnlPct >= 0) ||
    (effectiveStatus === 'OPEN' && strategyPnlPct > 0);

  return {
    ...record,
    currentLivePrice: roundPrice(safeLive),
    effectivePrice: roundPrice(effectivePrice),
    liveReturnPct: Number(rawMovePct.toFixed(2)),
    strategyPnlPct: Number(strategyPnlPct.toFixed(2)),
    hypotheticalPnlInBase,
    elapsedLabel: formatElapsedDuration(startMs, endMs),
    loggedAtLabel: formatUtcDateTime(new Date(startMs)),
    closedAtLabel:
      isClosed && record.closedAtIso ? formatUtcDateTime(new Date(endMs)) : null,
    autoDetectedStatus,
    verdictLabel,
    isWin,
    isClosed,
  };
}

export function summarizeLiveSignalLedger(
  records: LiveSignalRecord[],
  marketAssets: GlobalMarketAsset[],
  stakeUsd: number,
  baseCurrency: CurrencyCode,
  nowMs = Date.now()
): LiveSignalLedgerSummary {
  const priceMap = new Map<string, number>();
  for (const asset of marketAssets) {
    priceMap.set(asset.symbol.toUpperCase(), asset.price);
  }

  const evaluated = records
    .map((rec) => {
      const livePrice = priceMap.get(rec.symbol.toUpperCase()) ?? rec.entryPrice;
      return evaluateLiveSignalRecord(rec, livePrice, stakeUsd, baseCurrency, nowMs);
    })
    .sort((a, b) => (Date.parse(b.loggedAtIso) || 0) - (Date.parse(a.loggedAtIso) || 0));

  const totalLogged = evaluated.length;
  const openCount = evaluated.filter((r) => !r.isClosed).length;
  const closed = evaluated.filter((r) => r.isClosed);
  const closedCount = closed.length;
  const closedWins = closed.filter((r) => r.isWin).length;
  const verifiedWinsCount = evaluated.filter((r) => r.isWin).length;

  const avgReturnPct =
    totalLogged > 0
      ? Number(
          (
            evaluated.reduce((sum, r) => sum + r.strategyPnlPct, 0) / totalLogged
          ).toFixed(2)
        )
      : 0;

  const netPnlInBase = Number(
    evaluated.reduce((sum, r) => sum + r.hypotheticalPnlInBase, 0).toFixed(2)
  );

  return {
    records: evaluated,
    totalLogged,
    openCount,
    closedCount,
    verifiedWinsCount,
    closedWinRatePct:
      closedCount > 0 ? Number(((closedWins / closedCount) * 100).toFixed(1)) : 0,
    livePositiveRatePct:
      totalLogged > 0
        ? Number(((verifiedWinsCount / totalLogged) * 100).toFixed(1))
        : 0,
    avgReturnPct,
    netPnlInBase,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLiveSignalLedgerCsv(
  summary: LiveSignalLedgerSummary,
  baseCurrency: CurrencyCode
): string {
  const headers = [
    'Signal Timestamp (UTC)',
    'Symbol',
    'Signal Type',
    'Horizon',
    'Currency',
    'Entry Price',
    'Live / Exit Price',
    'Target 1',
    'Stop-Loss',
    'Duration',
    'Strategy Return (%)',
    `Hypothetical P&L (${baseCurrency})`,
    'Status',
    'Verdict',
    'Closed At (UTC)',
  ];

  const rows = summary.records.map((r) =>
    [
      r.loggedAtLabel,
      r.symbol,
      r.signalType,
      r.durationBucket,
      r.currency,
      r.entryPrice,
      r.effectivePrice,
      r.target1Price,
      r.stopLossPrice,
      r.elapsedLabel,
      r.strategyPnlPct,
      r.hypotheticalPnlInBase,
      r.status,
      r.verdictLabel,
      r.closedAtLabel ?? 'OPEN',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
