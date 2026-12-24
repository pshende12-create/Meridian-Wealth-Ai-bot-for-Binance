import type { CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency } from './finance';
import {
  evaluateLivePaperTrade,
  type EvaluatedPaperTrade,
  type UserPaperTrade,
  type ValidationDurationBucket,
  type ValidationSignalType,
} from './tradeValidation';

export const DEFAULT_PAPER_STARTING_BALANCE_USD = 10_000;

export type PaperTradeSide = 'LONG' | 'SHORT';

export interface CreatePaperOrderInput {
  asset: GlobalMarketAsset;
  side: PaperTradeSide;
  stakeUsd: number;
  durationBucket: ValidationDurationBucket;
  signalType: ValidationSignalType;
  availableCashUsd: number;
  nowIso?: string;
}

export type CreatePaperOrderResult =
  | { ok: true; trade: UserPaperTrade; nextCashUsd: number }
  | { ok: false; error: string };

function roundUsdPrice(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  return Number(price.toFixed(price < 1 ? 4 : 2));
}

export function createVirtualPaperOrder(
  input: CreatePaperOrderInput
): CreatePaperOrderResult {
  const {
    asset,
    side,
    stakeUsd,
    durationBucket,
    signalType,
    availableCashUsd,
    nowIso = new Date().toISOString(),
  } = input;

  if (!Number.isFinite(stakeUsd) || stakeUsd <= 0) {
    return { ok: false, error: 'Enter a valid virtual trade amount greater than $0.' };
  }
  if (stakeUsd > availableCashUsd + 0.001) {
    return {
      ok: false,
      error: `Insufficient virtual cash ($${availableCashUsd.toFixed(2)} available). Reduce trade stake or reset your virtual balance.`,
    };
  }

  const entryPriceUsd = roundUsdPrice(convertCurrency(asset.price, asset.currency, 'USD'));
  if (entryPriceUsd <= 0) {
    return { ok: false, error: 'Live market price is unavailable for this asset.' };
  }

  const slPct =
    durationBucket === 'intraday'
      ? 0.025
      : durationBucket === 'swing'
        ? 0.055
        : durationBucket === 'positional'
          ? 0.085
          : 0.12;
  const t1Pct = slPct * 2.1;
  const t2Pct = slPct * 3.6;

  const isShort = side === 'SHORT';
  const target1PriceUsd = roundUsdPrice(
    isShort ? Math.max(0.0001, entryPriceUsd * (1 - t1Pct)) : entryPriceUsd * (1 + t1Pct)
  );
  const target2PriceUsd = roundUsdPrice(
    isShort ? Math.max(0.0001, entryPriceUsd * (1 - t2Pct)) : entryPriceUsd * (1 + t2Pct)
  );
  const stopLossPriceUsd = roundUsdPrice(
    isShort ? entryPriceUsd * (1 + slPct) : Math.max(0.0001, entryPriceUsd * (1 - slPct))
  );

  const quantity = Number((stakeUsd / entryPriceUsd).toFixed(entryPriceUsd >= 1000 ? 6 : 4));
  const trade: UserPaperTrade = {
    id: `pt-${asset.symbol}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    symbol: asset.symbol,
    name: asset.name,
    assetClass: asset.assetClass,
    signalType,
    durationBucket,
    stakeUsd: Number(stakeUsd.toFixed(2)),
    entryPriceUsd,
    target1PriceUsd,
    target2PriceUsd,
    stopLossPriceUsd,
    createdAtIso: nowIso,
    side,
    quantity,
    state: 'OPEN',
  };

  const nextCashUsd = Number(Math.max(0, availableCashUsd - trade.stakeUsd).toFixed(2));
  return { ok: true, trade, nextCashUsd };
}

export interface ClosePaperOrderResult {
  closedTrade: UserPaperTrade;
  returnedCashUsd: number;
  realizedPnlUsd: number;
  exitPriceUsd: number;
}

export function closeVirtualPaperOrder(
  trade: UserPaperTrade,
  liveAsset: GlobalMarketAsset | undefined,
  baseCurrency: CurrencyCode,
  nowIso: string = new Date().toISOString()
): ClosePaperOrderResult {
  const evaluated = evaluateLivePaperTrade(
    { ...trade, state: 'OPEN' },
    liveAsset,
    baseCurrency,
    new Date(nowIso).getTime()
  );

  const realizedPnlUsd = evaluated.pnlUsd;
  const returnedCashUsd = Number(Math.max(0, trade.stakeUsd + realizedPnlUsd).toFixed(2));
  const closedTrade: UserPaperTrade = {
    ...trade,
    state: 'CLOSED',
    closedAtIso: nowIso,
    exitPriceUsd: roundUsdPrice(evaluated.currentPriceUsd),
    realizedPnlUsd,
  };

  return {
    closedTrade,
    returnedCashUsd,
    realizedPnlUsd,
    exitPriceUsd: closedTrade.exitPriceUsd ?? evaluated.currentPriceUsd,
  };
}

export interface PaperPortfolioSummary {
  startingBalanceUsd: number;
  startingBalanceInBase: number;
  availableCashUsd: number;
  availableCashInBase: number;
  investedCapitalUsd: number;
  investedCapitalInBase: number;
  openMarketValueUsd: number;
  openMarketValueInBase: number;
  totalEquityUsd: number;
  totalEquityInBase: number;
  unrealizedPnlUsd: number;
  unrealizedPnlInBase: number;
  realizedPnlUsd: number;
  realizedPnlInBase: number;
  totalPnlUsd: number;
  totalPnlInBase: number;
  totalReturnPct: number;
  openCount: number;
  closedCount: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  paperSuccessRatePct: number | null;
  openPositions: EvaluatedPaperTrade[];
  closedPositions: EvaluatedPaperTrade[];
}

export function summarizePaperPortfolio(
  trades: UserPaperTrade[],
  marketAssets: GlobalMarketAsset[],
  availableCashUsd: number,
  baseCurrency: CurrencyCode,
  startingBalanceUsd: number = DEFAULT_PAPER_STARTING_BALANCE_USD,
  nowMs: number = Date.now()
): PaperPortfolioSummary {
  const assetMap = new Map<string, GlobalMarketAsset>();
  for (const a of marketAssets) {
    assetMap.set(a.symbol, a);
  }

  const openPositions: EvaluatedPaperTrade[] = [];
  const closedPositions: EvaluatedPaperTrade[] = [];

  for (const trade of trades) {
    const evaluated = evaluateLivePaperTrade(
      trade,
      assetMap.get(trade.symbol),
      baseCurrency,
      nowMs
    );
    if (trade.state === 'CLOSED') {
      closedPositions.push(evaluated);
    } else {
      openPositions.push(evaluated);
    }
  }

  const investedCapitalUsd = Number(
    openPositions.reduce((sum, p) => sum + p.trade.stakeUsd, 0).toFixed(2)
  );
  const unrealizedPnlUsd = Number(
    openPositions.reduce((sum, p) => sum + p.pnlUsd, 0).toFixed(2)
  );
  const openMarketValueUsd = Number(
    Math.max(0, investedCapitalUsd + unrealizedPnlUsd).toFixed(2)
  );
  const realizedPnlUsd = Number(
    closedPositions.reduce((sum, p) => sum + p.pnlUsd, 0).toFixed(2)
  );

  const safeCashUsd = Number(Math.max(0, availableCashUsd).toFixed(2));
  const totalEquityUsd = Number((safeCashUsd + openMarketValueUsd).toFixed(2));
  const totalPnlUsd = Number((unrealizedPnlUsd + realizedPnlUsd).toFixed(2));
  const totalReturnPct =
    startingBalanceUsd > 0
      ? Number(((totalPnlUsd / startingBalanceUsd) * 100).toFixed(2))
      : 0;

  const allEvaluated = [...openPositions, ...closedPositions];
  const winningTrades = allEvaluated.filter((p) => p.pnlUsd >= 0).length;
  const losingTrades = allEvaluated.length - winningTrades;
  const paperSuccessRatePct =
    allEvaluated.length > 0
      ? Number(((winningTrades / allEvaluated.length) * 100).toFixed(1))
      : null;

  return {
    startingBalanceUsd,
    startingBalanceInBase: convertCurrency(startingBalanceUsd, 'USD', baseCurrency),
    availableCashUsd: safeCashUsd,
    availableCashInBase: convertCurrency(safeCashUsd, 'USD', baseCurrency),
    investedCapitalUsd,
    investedCapitalInBase: convertCurrency(investedCapitalUsd, 'USD', baseCurrency),
    openMarketValueUsd,
    openMarketValueInBase: convertCurrency(openMarketValueUsd, 'USD', baseCurrency),
    totalEquityUsd,
    totalEquityInBase: convertCurrency(totalEquityUsd, 'USD', baseCurrency),
    unrealizedPnlUsd,
    unrealizedPnlInBase: convertCurrency(unrealizedPnlUsd, 'USD', baseCurrency),
    realizedPnlUsd,
    realizedPnlInBase: convertCurrency(realizedPnlUsd, 'USD', baseCurrency),
    totalPnlUsd,
    totalPnlInBase: convertCurrency(totalPnlUsd, 'USD', baseCurrency),
    totalReturnPct,
    openCount: openPositions.length,
    closedCount: closedPositions.length,
    totalTrades: allEvaluated.length,
    winningTrades,
    losingTrades,
    paperSuccessRatePct,
    openPositions,
    closedPositions,
  };
}
