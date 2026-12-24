export type FuelLedgerEntryType =
  | 'CREDIT_TX'
  | 'CREDIT_ADMIN'
  | 'DEDUCT_PROFIT_FUEL'
  | 'DEDUCT_WEEKLY_BASE';

export interface FuelLedgerAuditEntry {
  id: string;
  atIso: string;
  type: FuelLedgerEntryType;
  amountUsdt: number; // positive for credit, negative for deduction
  balanceAfterUsdt: number;
  note: string;
  referenceId?: string;
  botType?: 'real_spot' | 'real_futures';
}

export interface RealBotFuelLedgerAccount {
  email: string;
  fuelBalanceUsdt: number;
  totalCreditedUsdt: number;
  totalBaseFeesDeductedUsdt: number;
  totalProfitFuelDeductedUsdt: number;
  totalShortfallUsdt: number;
  realizedSpotProfitUsdt: number;
  realizedFuturesProfitUsdt: number;
  highWaterMarkProfitUsdt: number;
  settledTradeIds: string[];
  creditedTxKeys: string[];
  lastWeeklyChargeAtIso: string | null;
  nextWeeklyChargeAtIso: string | null;
  updatedAtIso: string;
  entries: FuelLedgerAuditEntry[];
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 80;
const MAX_SETTLED_TRADES = 500;
const MAX_CREDITED_TXS = 250;

function round2(val: number): number {
  return Number((Number.isFinite(val) ? val : 0).toFixed(2));
}

function round4(val: number): number {
  return Number((Number.isFinite(val) ? val : 0).toFixed(4));
}

export function createDefaultFuelLedgerAccount(
  email: string,
  nowIso = new Date().toISOString()
): RealBotFuelLedgerAccount {
  return {
    email: String(email || '').trim().toLowerCase(),
    fuelBalanceUsdt: 0,
    totalCreditedUsdt: 0,
    totalBaseFeesDeductedUsdt: 0,
    totalProfitFuelDeductedUsdt: 0,
    totalShortfallUsdt: 0,
    realizedSpotProfitUsdt: 0,
    realizedFuturesProfitUsdt: 0,
    highWaterMarkProfitUsdt: 0,
    settledTradeIds: [],
    creditedTxKeys: [],
    lastWeeklyChargeAtIso: null,
    nextWeeklyChargeAtIso: null,
    updatedAtIso: nowIso,
    entries: [],
  };
}

export function creditFuelLedgerDeposit(
  account: RealBotFuelLedgerAccount,
  params: {
    txKey: string;
    amountUsdt: number;
    type: 'CREDIT_TX' | 'CREDIT_ADMIN';
    note: string;
    referenceId?: string;
    nowIso?: string;
  }
): { next: RealBotFuelLedgerAccount; credited: boolean; error?: string } {
  const amount = round2(params.amountUsdt);
  const txKey = String(params.txKey || '').trim();
  if (!txKey) {
    return { next: account, credited: false, error: 'Missing credit reference key.' };
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000) {
    return { next: account, credited: false, error: 'Credit amount must be between $0.01 and $100,000.' };
  }
  if (account.creditedTxKeys.includes(txKey)) {
    return { next: account, credited: false };
  }

  const nowIso = params.nowIso || new Date().toISOString();
  const nextBalance = round2(account.fuelBalanceUsdt + amount);
  const entry: FuelLedgerAuditEntry = {
    id: `fl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    atIso: nowIso,
    type: params.type,
    amountUsdt: amount,
    balanceAfterUsdt: nextBalance,
    note: params.note.slice(0, 220),
    referenceId: params.referenceId,
  };

  return {
    credited: true,
    next: {
      ...account,
      fuelBalanceUsdt: nextBalance,
      totalCreditedUsdt: round2(account.totalCreditedUsdt + amount),
      creditedTxKeys: [...account.creditedTxKeys, txKey].slice(-MAX_CREDITED_TXS),
      updatedAtIso: nowIso,
      entries: [entry, ...account.entries].slice(0, MAX_ENTRIES),
    },
  };
}

export function settleRealTradeProfitFuelOnServer(
  account: RealBotFuelLedgerAccount,
  params: {
    tradeId: string;
    botType: 'real_spot' | 'real_futures';
    pair?: string;
    realizedPnlUsdt: number;
    profitFuelRatePct: number;
    isExemptFree: boolean;
    nowIso?: string;
  }
): {
  next: RealBotFuelLedgerAccount;
  settled: boolean;
  feeDeductedUsdt: number;
  shortfallUsdt: number;
} {
  const tradeId = String(params.tradeId || '').trim();
  const pnl = Number(params.realizedPnlUsdt);
  if (!tradeId || !Number.isFinite(pnl)) {
    return { next: account, settled: false, feeDeductedUsdt: 0, shortfallUsdt: 0 };
  }
  if (account.settledTradeIds.includes(tradeId)) {
    return { next: account, settled: false, feeDeductedUsdt: 0, shortfallUsdt: 0 };
  }

  const nowIso = params.nowIso || new Date().toISOString();
  const nextSpotProfit =
    params.botType === 'real_spot'
      ? round4(account.realizedSpotProfitUsdt + pnl)
      : account.realizedSpotProfitUsdt;
  const nextFuturesProfit =
    params.botType === 'real_futures'
      ? round4(account.realizedFuturesProfitUsdt + pnl)
      : account.realizedFuturesProfitUsdt;
  const totalRealProfit = round4(nextSpotProfit + nextFuturesProfit);

  const settledIds = [...account.settledTradeIds, tradeId].slice(-MAX_SETTLED_TRADES);

  const ratePct = Math.max(0, Math.min(50, Number(params.profitFuelRatePct) || 0));
  const newPeakGain = round4(Math.max(0, totalRealProfit - account.highWaterMarkProfitUsdt));

  // Admin / Free allowlisted or no new peak profit or 0% rate -> track profit, charge $0
  if (params.isExemptFree || ratePct <= 0 || newPeakGain <= 0.01) {
    return {
      settled: true,
      feeDeductedUsdt: 0,
      shortfallUsdt: 0,
      next: {
        ...account,
        realizedSpotProfitUsdt: nextSpotProfit,
        realizedFuturesProfitUsdt: nextFuturesProfit,
        highWaterMarkProfitUsdt: Math.max(account.highWaterMarkProfitUsdt, totalRealProfit),
        settledTradeIds: settledIds,
        updatedAtIso: nowIso,
      },
    };
  }

  const rawFee = round2((newPeakGain * ratePct) / 100);
  if (rawFee <= 0) {
    return {
      settled: true,
      feeDeductedUsdt: 0,
      shortfallUsdt: 0,
      next: {
        ...account,
        realizedSpotProfitUsdt: nextSpotProfit,
        realizedFuturesProfitUsdt: nextFuturesProfit,
        highWaterMarkProfitUsdt: Math.max(account.highWaterMarkProfitUsdt, totalRealProfit),
        settledTradeIds: settledIds,
        updatedAtIso: nowIso,
      },
    };
  }

  const deducted = round2(Math.min(account.fuelBalanceUsdt, rawFee));
  const shortfall = round2(Math.max(0, rawFee - deducted));
  const nextBalance = round2(Math.max(0, account.fuelBalanceUsdt - deducted));

  const label = params.botType === 'real_futures' ? 'Real Futures' : 'Real Spot';
  const pairSuffix = params.pair ? ` ${params.pair}` : '';
  const entry: FuelLedgerAuditEntry = {
    id: `fl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    atIso: nowIso,
    type: 'DEDUCT_PROFIT_FUEL',
    amountUsdt: -deducted,
    balanceAfterUsdt: nextBalance,
    referenceId: tradeId,
    botType: params.botType,
    note:
      shortfall > 0
        ? `${ratePct}% HWM fee on +$${newPeakGain.toFixed(2)} ${label}${pairSuffix} profit (${deducted.toFixed(2)} deducted, ${shortfall.toFixed(2)} USDT shortfall).`
        : `${ratePct}% HWM Profit Fuel on +$${newPeakGain.toFixed(2)} ${label}${pairSuffix} new peak profit.`,
  };

  return {
    settled: true,
    feeDeductedUsdt: deducted,
    shortfallUsdt: shortfall,
    next: {
      ...account,
      fuelBalanceUsdt: nextBalance,
      totalProfitFuelDeductedUsdt: round2(account.totalProfitFuelDeductedUsdt + deducted),
      totalShortfallUsdt: round2(account.totalShortfallUsdt + shortfall),
      realizedSpotProfitUsdt: nextSpotProfit,
      realizedFuturesProfitUsdt: nextFuturesProfit,
      highWaterMarkProfitUsdt: totalRealProfit,
      settledTradeIds: settledIds,
      updatedAtIso: nowIso,
      entries: [entry, ...account.entries].slice(0, MAX_ENTRIES),
    },
  };
}

export function processServerWeeklyBaseFeeIfDue(
  account: RealBotFuelLedgerAccount,
  params: {
    weeklyFeeUsdt: number;
    isExemptFree: boolean;
    trialEndsAtIso: string | null;
    nowMs?: number;
  }
): {
  next: RealBotFuelLedgerAccount;
  chargedNow: boolean;
  feeDeductedUsdt: number;
  shortfallUsdt: number;
} {
  const nowMs = params.nowMs ?? Date.now();
  const weeklyFee = round2(Math.max(0, Number(params.weeklyFeeUsdt) || 0));
  if (params.isExemptFree || weeklyFee <= 0) {
    return { next: account, chargedNow: false, feeDeductedUsdt: 0, shortfallUsdt: 0 };
  }

  const trialEndMs = params.trialEndsAtIso ? Date.parse(params.trialEndsAtIso) : NaN;
  if (Number.isFinite(trialEndMs) && nowMs < trialEndMs) {
    return { next: account, chargedNow: false, feeDeductedUsdt: 0, shortfallUsdt: 0 };
  }

  const dueMs = account.nextWeeklyChargeAtIso
    ? Date.parse(account.nextWeeklyChargeAtIso)
    : Number.isFinite(trialEndMs)
      ? trialEndMs
      : nowMs;

  if (!Number.isFinite(dueMs) || nowMs < dueMs) {
    return { next: account, chargedNow: false, feeDeductedUsdt: 0, shortfallUsdt: 0 };
  }

  const nowIso = new Date(nowMs).toISOString();
  const nextCycleIso = new Date(nowMs + WEEK_MS).toISOString();
  const deducted = round2(Math.min(account.fuelBalanceUsdt, weeklyFee));
  const shortfall = round2(Math.max(0, weeklyFee - deducted));
  const nextBalance = round2(Math.max(0, account.fuelBalanceUsdt - deducted));

  const entry: FuelLedgerAuditEntry = {
    id: `fl_wk_${Math.floor(nowMs)}`,
    atIso: nowIso,
    type: 'DEDUCT_WEEKLY_BASE',
    amountUsdt: -deducted,
    balanceAfterUsdt: nextBalance,
    note:
      shortfall > 0
        ? `Weekly base fee (${weeklyFee.toFixed(2)} USDT): ${deducted.toFixed(2)} deducted, ${shortfall.toFixed(2)} USDT shortfall.`
        : `Weekly base fee (${weeklyFee.toFixed(2)} USDT) deducted from Fuel Wallet. Next: ${nextCycleIso.slice(0, 10)}.`,
  };

  return {
    chargedNow: true,
    feeDeductedUsdt: deducted,
    shortfallUsdt: shortfall,
    next: {
      ...account,
      fuelBalanceUsdt: nextBalance,
      totalBaseFeesDeductedUsdt: round2(account.totalBaseFeesDeductedUsdt + deducted),
      totalShortfallUsdt: round2(account.totalShortfallUsdt + shortfall),
      lastWeeklyChargeAtIso: nowIso,
      nextWeeklyChargeAtIso: nextCycleIso,
      updatedAtIso: nowIso,
      entries: [entry, ...account.entries].slice(0, MAX_ENTRIES),
    },
  };
}

export function canDeployNewRealTradesFromServerLedger(
  account: RealBotFuelLedgerAccount,
  params: {
    isExemptFree: boolean;
    inFreeTrial: boolean;
    minFuelBalanceUsdt: number;
    profitFuelRatePct: number;
    weeklyFeeUsdt: number;
  }
): { allowed: boolean; reason?: string } {
  if (params.isExemptFree || params.inFreeTrial) {
    return { allowed: true };
  }
  if (params.profitFuelRatePct <= 0 && params.weeklyFeeUsdt <= 0) {
    return { allowed: true };
  }
  const minFuel = Math.max(0, Number(params.minFuelBalanceUsdt) || 0);
  if (account.fuelBalanceUsdt < minFuel) {
    return {
      allowed: false,
      reason: `Server Fuel Wallet low (${account.fuelBalanceUsdt.toFixed(2)} USDT < ${minFuel.toFixed(2)} USDT min). Top up USDT to deploy new real trades.`,
    };
  }
  return { allowed: true };
}
