import type { AdminBotPricingConfig } from './binanceBotBilling.ts';
import type { VaultBinanceEnv, EncryptedVaultRecord } from './userApiKeyVault.ts';

export type ManagedBillingMode = 'free' | 'standard_plan' | 'custom';

export interface ManagedOpenPosition {
  id: string;
  market: 'spot' | 'futures';
  symbol: string;
  side: 'BUY' | 'LONG' | 'SHORT';
  qty: number;
  entryPrice: number;
  notionalUsdt: number;
  leverage: number;
  tpPct: number;
  slPct: number;
  lastPrice: number;
  unrealizedPnlUsdt: number;
  openedAtIso: string;
  binanceOrderId: string | null;
}

export interface ManagedTradeLogEntry {
  id: string;
  market: 'spot' | 'futures';
  symbol: string;
  side: 'BUY' | 'LONG' | 'SHORT';
  qty: number;
  entryPrice: number;
  exitPrice: number;
  leverage: number;
  grossPnlUsdt: number;
  estimatedFeeUsdt: number;
  netPnlUsdt: number;
  pnlPct: number;
  fuelDeductedUsdt: number;
  reason: string;
  openedAtIso: string;
  closedAtIso: string;
  binanceOrderId: string | null;
}

export interface ManagedBinanceAccountRecord {
  id: string;
  label: string;
  email: string;
  env: VaultBinanceEnv;
  encrypted: EncryptedVaultRecord;
  spotEnabled: boolean;
  futuresEnabled: boolean;
  autoTradeEnabled: boolean;
  spotOrderUsdt: number;
  futuresMarginUsdt: number;
  futuresLeverage: number;
  tpPct: number;
  slPct: number;
  maxOpenPositions: number;
  pairs: string[];
  billingMode: ManagedBillingMode;
  includeFreeTrial?: boolean;
  customWeeklyBaseUsdt: number;
  customProfitFuelRatePct: number;
  customMinFuelBalanceUsdt: number;
  cachedSpotUsdt: number | null;
  cachedFuturesUsdt: number | null;
  lastBalanceCheckAtIso: string | null;
  lastTickAtIso: string | null;
  lastTickStatus: string;
  lastError: string | null;
  openPositions: ManagedOpenPosition[];
  recentTrades: ManagedTradeLogEntry[];
  createdAtIso: string;
  updatedAtIso: string;
  createdBy: string;
}

export interface ManagedBillingResolution {
  billingMode: ManagedBillingMode;
  isExemptFree: boolean;
  inFreeTrial: boolean;
  includeFreeTrial: boolean;
  trialEndsAtIso: string | null;
  weeklyBaseUsdt: number;
  profitFuelRatePct: number;
  minFuelBalanceUsdt: number;
  planLabel: string;
}

export interface ManagedBinanceAccountPublicSummary {
  id: string;
  label: string;
  email: string;
  env: VaultBinanceEnv;
  apiKeyMasked: string;
  spotTradingPermitted: boolean;
  futuresTradingPermitted: boolean;
  withdrawalsDisabled: boolean;
  verifiedWithBinance: boolean;
  encryptionCipher: 'AES-256-GCM';
  persistentMasterKeyConfigured: boolean;
  spotEnabled: boolean;
  futuresEnabled: boolean;
  autoTradeEnabled: boolean;
  spotOrderUsdt: number;
  futuresMarginUsdt: number;
  futuresLeverage: number;
  tpPct: number;
  slPct: number;
  maxOpenPositions: number;
  pairs: string[];
  billing: ManagedBillingResolution;
  fuelBalanceUsdt: number;
  totalProfitFuelDeductedUsdt: number;
  totalBaseFeesDeductedUsdt: number;
  realizedSpotProfitUsdt: number;
  realizedFuturesProfitUsdt: number;
  canDeployNewRealTrades: boolean;
  deployBlockReason: string | null;
  cachedSpotUsdt: number | null;
  cachedFuturesUsdt: number | null;
  lastBalanceCheckAtIso: string | null;
  lastTickAtIso: string | null;
  lastTickStatus: string;
  lastError: string | null;
  openPositions: ManagedOpenPosition[];
  recentTrades: ManagedTradeLogEntry[];
  createdAtIso: string;
  updatedAtIso: string;
}

export const DEFAULT_MANAGED_PAIRS = [
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'XRPUSDT',
  'DOGEUSDT',
] as const;

const PAIR_RE = /^[A-Z0-9]{2,12}USDT$/;
const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function round4(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(4));
}

export function sanitizeManagedPairs(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_MANAGED_PAIRS];
  const cleaned = Array.from(
    new Set(
      raw
        .map((p) => String(p || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''))
        .filter((p) => PAIR_RE.test(p))
    )
  ).slice(0, 12);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_MANAGED_PAIRS];
}

export function sanitizeManagedAccountConfig(input: {
  label?: unknown;
  email?: unknown;
  spotEnabled?: unknown;
  futuresEnabled?: unknown;
  autoTradeEnabled?: unknown;
  spotOrderUsdt?: unknown;
  futuresMarginUsdt?: unknown;
  futuresLeverage?: unknown;
  tpPct?: unknown;
  slPct?: unknown;
  maxOpenPositions?: unknown;
  pairs?: unknown;
  billingMode?: unknown;
  includeFreeTrial?: unknown;
  customWeeklyBaseUsdt?: unknown;
  customProfitFuelRatePct?: unknown;
  customMinFuelBalanceUsdt?: unknown;
}): {
  valid: boolean;
  error?: string;
  value?: {
    label: string;
    email: string;
    spotEnabled: boolean;
    futuresEnabled: boolean;
    autoTradeEnabled: boolean;
    spotOrderUsdt: number;
    futuresMarginUsdt: number;
    futuresLeverage: number;
    tpPct: number;
    slPct: number;
    maxOpenPositions: number;
    pairs: string[];
    billingMode: ManagedBillingMode;
    includeFreeTrial: boolean;
    customWeeklyBaseUsdt: number;
    customProfitFuelRatePct: number;
    customMinFuelBalanceUsdt: number;
  };
} {
  const email = String(input.email || '').trim().toLowerCase();
  if (!email || email.length > 160 || !EMAIL_RE.test(email)) {
    return { valid: false, error: 'Enter a valid user email address to link their plan and Fuel Wallet.' };
  }

  const label = String(input.label || '').trim().slice(0, 60) || email.split('@')[0];
  const spotEnabled = input.spotEnabled !== false;
  const futuresEnabled = Boolean(input.futuresEnabled);
  const autoTradeEnabled = Boolean(input.autoTradeEnabled);

  const spotOrderUsdt = round2(Number(input.spotOrderUsdt ?? 15));
  if (!Number.isFinite(spotOrderUsdt) || spotOrderUsdt < 10 || spotOrderUsdt > 5000) {
    return { valid: false, error: 'Spot order size must be between $10 and $5,000 USDT.' };
  }

  const futuresMarginUsdt = round2(Number(input.futuresMarginUsdt ?? 10));
  if (!Number.isFinite(futuresMarginUsdt) || futuresMarginUsdt < 5 || futuresMarginUsdt > 2000) {
    return { valid: false, error: 'Futures margin per trade must be between $5 and $2,000 USDT.' };
  }

  const futuresLeverage = Math.round(Number(input.futuresLeverage ?? 3));
  if (!Number.isFinite(futuresLeverage) || futuresLeverage < 1 || futuresLeverage > 10) {
    return { valid: false, error: 'Futures leverage must be between 1x and 10x for safety.' };
  }

  const tpPct = round2(Number(input.tpPct ?? 2.2));
  if (!Number.isFinite(tpPct) || tpPct < 0.4 || tpPct > 35) {
    return { valid: false, error: 'Take Profit % must be between 0.4% and 35%.' };
  }

  const slPct = round2(Number(input.slPct ?? 1.5));
  if (!Number.isFinite(slPct) || slPct < 0.4 || slPct > 20) {
    return { valid: false, error: 'Stop Loss % must be between 0.4% and 20%.' };
  }

  const maxOpenPositions = Math.round(Number(input.maxOpenPositions ?? 2));
  if (!Number.isFinite(maxOpenPositions) || maxOpenPositions < 1 || maxOpenPositions > 6) {
    return { valid: false, error: 'Max open positions must be between 1 and 6.' };
  }

  const rawBilling = String(input.billingMode || 'standard_plan').trim();
  const billingMode: ManagedBillingMode =
    rawBilling === 'free' || rawBilling === 'custom' ? rawBilling : 'standard_plan';
  const includeFreeTrial = input.includeFreeTrial !== false;

  const customWeeklyBaseUsdt = round2(Math.max(0, Number(input.customWeeklyBaseUsdt ?? 4)));
  const customProfitFuelRatePct = round2(Math.max(0, Number(input.customProfitFuelRatePct ?? 10)));
  const customMinFuelBalanceUsdt = round2(Math.max(0, Number(input.customMinFuelBalanceUsdt ?? 2)));

  if (customWeeklyBaseUsdt > 500) {
    return { valid: false, error: 'Custom weekly fee must be between $0 and $500 USDT.' };
  }
  if (customProfitFuelRatePct > 50) {
    return { valid: false, error: 'Custom profit share % must be between 0% and 50%.' };
  }
  if (customMinFuelBalanceUsdt > 200) {
    return { valid: false, error: 'Minimum fuel balance must be between $0 and $200 USDT.' };
  }

  return {
    valid: true,
    value: {
      label,
      email,
      spotEnabled,
      futuresEnabled,
      autoTradeEnabled,
      spotOrderUsdt,
      futuresMarginUsdt,
      futuresLeverage,
      tpPct,
      slPct,
      maxOpenPositions,
      pairs: sanitizeManagedPairs(input.pairs),
      billingMode,
      includeFreeTrial,
      customWeeklyBaseUsdt,
      customProfitFuelRatePct,
      customMinFuelBalanceUsdt,
    },
  };
}

export function resolveManagedAccountBilling(
  account: Pick<
    ManagedBinanceAccountRecord,
    | 'billingMode'
    | 'includeFreeTrial'
    | 'customWeeklyBaseUsdt'
    | 'customProfitFuelRatePct'
    | 'customMinFuelBalanceUsdt'
  >,
  globalPricing: AdminBotPricingConfig,
  trialEndsAtIso: string | null,
  nowMs = Date.now()
): ManagedBillingResolution {
  const includeFreeTrial = account.includeFreeTrial !== false;

  if (account.billingMode === 'free') {
    return {
      billingMode: 'free',
      isExemptFree: true,
      inFreeTrial: false,
      includeFreeTrial: false,
      trialEndsAtIso: null,
      weeklyBaseUsdt: 0,
      profitFuelRatePct: 0,
      minFuelBalanceUsdt: 0,
      planLabel: 'Free ($0/wk · 0% Fuel)',
    };
  }

  const trialEndMs = includeFreeTrial && trialEndsAtIso ? Date.parse(trialEndsAtIso) : NaN;
  const inFreeTrial = Number.isFinite(trialEndMs) && nowMs < trialEndMs;
  const safeTrialEndIso = includeFreeTrial && Number.isFinite(trialEndMs) ? trialEndsAtIso : null;

  if (account.billingMode === 'custom') {
    const isEffectivelyFree =
      account.customWeeklyBaseUsdt === 0 && account.customProfitFuelRatePct === 0;
    const planLabel = isEffectivelyFree
      ? 'Custom Free ($0/wk · 0% Fuel)'
      : inFreeTrial
        ? `15d Free Trial · Then Custom ($${account.customWeeklyBaseUsdt}/wk · ${account.customProfitFuelRatePct}% Fuel)`
        : `Custom ($${account.customWeeklyBaseUsdt}/wk · ${account.customProfitFuelRatePct}% Fuel)`;
    return {
      billingMode: 'custom',
      isExemptFree: isEffectivelyFree,
      inFreeTrial: !isEffectivelyFree && inFreeTrial,
      includeFreeTrial,
      trialEndsAtIso: isEffectivelyFree ? null : safeTrialEndIso,
      weeklyBaseUsdt: account.customWeeklyBaseUsdt,
      profitFuelRatePct: account.customProfitFuelRatePct,
      minFuelBalanceUsdt: account.customMinFuelBalanceUsdt,
      planLabel,
    };
  }

  const wk = round2(globalPricing.weeklyBaseUsdt);
  const pct = round2(globalPricing.profitFuelRatePct);
  const minFuel = round2(globalPricing.minFuelBalance);

  return {
    billingMode: 'standard_plan',
    isExemptFree: false,
    inFreeTrial,
    includeFreeTrial,
    trialEndsAtIso: safeTrialEndIso,
    weeklyBaseUsdt: wk,
    profitFuelRatePct: pct,
    minFuelBalanceUsdt: minFuel,
    planLabel: inFreeTrial
      ? `15d Free Trial · Then Standard ($${wk}/wk · ${pct}% Fuel)`
      : `Standard ($${wk}/wk · ${pct}% Fuel)`,
  };
}

/**
 * Floors an order quantity strictly to Binance's LOT_SIZE stepSize string.
 */
export function floorQtyToStep(qty: number, stepSizeStr: string): { qty: number; qtyStr: string } {
  if (!Number.isFinite(qty) || qty <= 0) return { qty: 0, qtyStr: '0' };
  const step = Number(stepSizeStr);
  if (!Number.isFinite(step) || step <= 0) {
    const rounded = Math.floor(qty * 1000) / 1000;
    return { qty: rounded, qtyStr: rounded.toFixed(3) };
  }
  const decimals = stepSizeStr.includes('.')
    ? stepSizeStr.split('.')[1].replace(/0+$/, '').length
    : 0;
  const factor = Math.pow(10, decimals);
  const stepped = Math.floor((qty + 1e-12) / step) * step;
  const clean = Math.floor(stepped * factor + 1e-9) / factor;
  return {
    qty: clean,
    qtyStr: decimals > 0 ? clean.toFixed(decimals) : String(Math.floor(clean)),
  };
}

export function computeManagedTradePnl(params: {
  side: 'BUY' | 'LONG' | 'SHORT';
  entryPrice: number;
  exitPrice: number;
  qty: number;
  feeRatePerSide?: number;
}): { grossPnlUsdt: number; estimatedFeeUsdt: number; netPnlUsdt: number; pnlPct: number } {
  const { side, entryPrice, exitPrice, qty } = params;
  const feeRate = params.feeRatePerSide ?? 0.001; // 0.1% spot / safe conservative estimate
  if (
    !Number.isFinite(entryPrice) ||
    entryPrice <= 0 ||
    !Number.isFinite(exitPrice) ||
    exitPrice <= 0 ||
    !Number.isFinite(qty) ||
    qty <= 0
  ) {
    return { grossPnlUsdt: 0, estimatedFeeUsdt: 0, netPnlUsdt: 0, pnlPct: 0 };
  }
  const direction = side === 'SHORT' ? -1 : 1;
  const gross = (exitPrice - entryPrice) * qty * direction;
  const fees = (entryPrice * qty + exitPrice * qty) * feeRate;
  const net = gross - fees;
  const notional = entryPrice * qty;
  const pnlPct = notional > 0 ? (net / notional) * 100 : 0;
  return {
    grossPnlUsdt: round4(gross),
    estimatedFeeUsdt: round4(fees),
    netPnlUsdt: round4(net),
    pnlPct: round2(pnlPct),
  };
}

export function evaluateManagedPositionExit(
  position: Pick<ManagedOpenPosition, 'side' | 'entryPrice' | 'qty' | 'tpPct' | 'slPct' | 'leverage' | 'market'>,
  currentPrice: number
): { shouldExit: boolean; reason: string; pnlPct: number; netPnlUsdt: number } {
  const feeRate = position.market === 'futures' ? 0.0005 : 0.001;
  const pnl = computeManagedTradePnl({
    side: position.side,
    entryPrice: position.entryPrice,
    exitPrice: currentPrice,
    qty: position.qty,
    feeRatePerSide: feeRate,
  });

  // For Futures, compare leveraged ROE% against TP/SL%; for Spot, compare spot price move %
  const lev = position.market === 'futures' ? Math.max(1, position.leverage || 1) : 1;
  const effectiveMovePct =
    position.entryPrice > 0
      ? (((currentPrice - position.entryPrice) / position.entryPrice) * 100) *
        (position.side === 'SHORT' ? -1 : 1) *
        lev
      : 0;

  if (effectiveMovePct >= position.tpPct) {
    return {
      shouldExit: true,
      reason: `TP Hit (+${effectiveMovePct.toFixed(2)}% >= +${position.tpPct}%)`,
      pnlPct: round2(effectiveMovePct),
      netPnlUsdt: pnl.netPnlUsdt,
    };
  }
  if (effectiveMovePct <= -position.slPct) {
    return {
      shouldExit: true,
      reason: `SL Hit (${effectiveMovePct.toFixed(2)}% <= -${position.slPct}%)`,
      pnlPct: round2(effectiveMovePct),
      netPnlUsdt: pnl.netPnlUsdt,
    };
  }
  return {
    shouldExit: false,
    reason: 'HOLD',
    pnlPct: round2(effectiveMovePct),
    netPnlUsdt: pnl.netPnlUsdt,
  };
}

/**
 * Projects a server ManagedBinanceAccountRecord into a safe Admin UI DTO.
 * Strictly strips all ciphertext/IV/authTag fields so secrets never leave the server.
 */
export function toPublicManagedAccountSummary(params: {
  record: ManagedBinanceAccountRecord;
  billing: ManagedBillingResolution;
  fuelBalanceUsdt: number;
  totalProfitFuelDeductedUsdt: number;
  totalBaseFeesDeductedUsdt: number;
  realizedSpotProfitUsdt: number;
  realizedFuturesProfitUsdt: number;
  canDeployNewRealTrades: boolean;
  deployBlockReason: string | null;
  persistentMasterKeyConfigured: boolean;
}): ManagedBinanceAccountPublicSummary {
  const { record } = params;
  return {
    id: record.id,
    label: record.label,
    email: record.email,
    env: record.env,
    apiKeyMasked: record.encrypted.apiKeyMasked,
    spotTradingPermitted: record.encrypted.spotTradingEnabled,
    futuresTradingPermitted: record.encrypted.futuresEnabled,
    withdrawalsDisabled: record.encrypted.withdrawalsDisabled,
    verifiedWithBinance: record.encrypted.verifiedWithBinance,
    encryptionCipher: 'AES-256-GCM',
    persistentMasterKeyConfigured: params.persistentMasterKeyConfigured,
    spotEnabled: record.spotEnabled,
    futuresEnabled: record.futuresEnabled,
    autoTradeEnabled: record.autoTradeEnabled,
    spotOrderUsdt: record.spotOrderUsdt,
    futuresMarginUsdt: record.futuresMarginUsdt,
    futuresLeverage: record.futuresLeverage,
    tpPct: record.tpPct,
    slPct: record.slPct,
    maxOpenPositions: record.maxOpenPositions,
    pairs: record.pairs,
    billing: params.billing,
    fuelBalanceUsdt: round2(params.fuelBalanceUsdt),
    totalProfitFuelDeductedUsdt: round2(params.totalProfitFuelDeductedUsdt),
    totalBaseFeesDeductedUsdt: round2(params.totalBaseFeesDeductedUsdt),
    realizedSpotProfitUsdt: round4(params.realizedSpotProfitUsdt),
    realizedFuturesProfitUsdt: round4(params.realizedFuturesProfitUsdt),
    canDeployNewRealTrades: params.canDeployNewRealTrades,
    deployBlockReason: params.deployBlockReason,
    cachedSpotUsdt: record.cachedSpotUsdt,
    cachedFuturesUsdt: record.cachedFuturesUsdt,
    lastBalanceCheckAtIso: record.lastBalanceCheckAtIso,
    lastTickAtIso: record.lastTickAtIso,
    lastTickStatus: record.lastTickStatus,
    lastError: record.lastError,
    openPositions: record.openPositions,
    recentTrades: record.recentTrades.slice(0, 60),
    createdAtIso: record.createdAtIso,
    updatedAtIso: record.updatedAtIso,
  };
}

function escapeCsvCell(raw: unknown): string {
  let s = String(raw ?? '');
  // Neutralize spreadsheet formula injection characters
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildManagedUserStatementCsv(params: {
  accountName: string;
  email: string;
  trades: readonly ManagedTradeLogEntry[];
  fuelEntries: ReadonlyArray<{
    atIso: string;
    type: string;
    amountUsdt: number;
    balanceAfterUsdt: number;
    note: string;
    referenceId?: string;
  }>;
}): string {
  const lines: string[] = [];
  lines.push(
    ['Section', 'Date (UTC)', 'Market / Type', 'Symbol / Ref', 'Side', 'Entry', 'Exit', 'Qty', 'Gross P&L / Amount ($)', 'Fees ($)', 'Net P&L / Bal After ($)', 'Fuel Deducted ($)', 'Reason / Note']
      .map(escapeCsvCell)
      .join(',')
  );

  for (const t of params.trades) {
    lines.push(
      [
        `TRADE (${params.accountName})`,
        t.closedAtIso,
        t.market.toUpperCase(),
        `${t.symbol}${t.binanceOrderId ? ` #${t.binanceOrderId}` : ''}`,
        `${t.side}${t.leverage > 1 ? ` ${t.leverage}x` : ''}`,
        t.entryPrice,
        t.exitPrice,
        t.qty,
        t.grossPnlUsdt.toFixed(4),
        t.estimatedFeeUsdt.toFixed(4),
        t.netPnlUsdt.toFixed(4),
        t.fuelDeductedUsdt.toFixed(2),
        t.reason,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const f of params.fuelEntries) {
    lines.push(
      [
        `FUEL (${params.email})`,
        f.atIso,
        f.type,
        f.referenceId || '',
        '',
        '',
        '',
        '',
        f.amountUsdt.toFixed(2),
        '',
        f.balanceAfterUsdt.toFixed(2),
        '',
        f.note,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\n');
}

