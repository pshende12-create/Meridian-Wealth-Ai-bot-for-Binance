import { isSafeHttpsCheckoutUrl, validateSubscriberEmail } from './subscription.ts';

export const BINANCE_BOT_TRIAL_DAYS = 15;
export const BINANCE_BOT_WEEKLY_BASE_USD = 4;
export const BINANCE_BOT_WEEKLY_BASE_USDT = 4;
export const BINANCE_BOT_WEEKLY_PRICE_USD = BINANCE_BOT_WEEKLY_BASE_USD;
export const BINANCE_BOT_WEEKLY_PRICE_USDT = BINANCE_BOT_WEEKLY_BASE_USDT;
export const BINANCE_BOT_PROFIT_FUEL_PCT = 10;
export const BINANCE_BOT_MIN_FUEL_BALANCE = 2;
export const BINANCE_BOT_BILLING_CYCLE_DAYS = 7;

export type BinanceBotBillingCurrency = 'USD' | 'USDT';
export type BinanceBotPaymentRail =
  | 'usd_card_autopay'
  | 'usdt_binance_pay_autopay';

export type BinanceBotSubscriptionStatus =
  | 'locked'
  | 'trial'
  | 'active_weekly'
  | 'cancelled_pending_expiry'
  | 'expired';

export type BinanceBotInvoiceType =
  | 'TRIAL_START'
  | 'WEEKLY_BASE_FEE'
  | 'FUEL_TOPUP'
  | 'PROFIT_FUEL_HWM';

export interface AdminBotPricingConfig {
  trialDays: number; // 0 - 90 days
  weeklyBaseUsd: number; // 0 - 500 USD (0 = pure Profit % mode)
  weeklyBaseUsdt: number; // 0 - 500 USDT (0 = pure Profit % mode)
  profitFuelRatePct: number; // 0 - 50 % (0 = pure Fixed Base mode)
  minFuelBalance: number; // 0 - 100 USD/USDT minimum prepaid fuel floor
  updatedBy?: string;
  updatedAt?: string;
}

export const DEFAULT_ADMIN_BOT_PRICING: AdminBotPricingConfig = {
  trialDays: BINANCE_BOT_TRIAL_DAYS,
  weeklyBaseUsd: BINANCE_BOT_WEEKLY_BASE_USD,
  weeklyBaseUsdt: BINANCE_BOT_WEEKLY_BASE_USDT,
  profitFuelRatePct: BINANCE_BOT_PROFIT_FUEL_PCT,
  minFuelBalance: BINANCE_BOT_MIN_FUEL_BALANCE,
};

export interface BinanceBotBillingInvoice {
  id: string;
  billedAtIso: string;
  amount: number;
  currency: BinanceBotBillingCurrency;
  rail: BinanceBotPaymentRail;
  type: BinanceBotInvoiceType;
  status: 'PAID' | 'TRIAL_FREE' | 'CREDITED';
  note: string;
}

export interface BinanceBotSubscriptionState {
  billingModel: 'hybrid_base_plus_hwm_fuel';
  status: BinanceBotSubscriptionStatus;
  email: string;
  billingCurrency: BinanceBotBillingCurrency;
  paymentRail: BinanceBotPaymentRail;
  payerAccountRef: string; // Binance Pay ID / USDT wallet / Card last-4 label
  autoDeductAuthorized: boolean;
  mandateId: string;
  trialStartedAtIso: string | null;
  trialEndsAtIso: string | null;
  nextAutoDeductAtIso: string | null;
  lastDeductedAtIso: string | null;
  weeklyRateAmount: number; // Dynamic Admin-controlled weekly USD or USDT base fee
  profitFuelRatePct: number; // Dynamic Admin-controlled % profit fuel above High-Water Mark
  fuelBalance: number; // Prepaid USD/USDT Fuel Wallet balance
  highWaterMarkEquity: number; // Peak realized equity watermark (no double-charging on drawdowns)
  totalBaseFeesBilled: number;
  totalProfitFuelDeducted: number;
  totalBilledAmount: number;
  invoices: BinanceBotBillingInvoice[];
}

export interface BinanceBotBillingConfigResponse {
  billingModel: 'hybrid_base_plus_hwm_fuel';
  trialDays: number;
  weeklyPriceUsd: number;
  weeklyPriceUsdt: number;
  profitFuelRatePct: number;
  minFuelBalance: number;
  usdWeeklyCheckoutConfigured: boolean;
  usdWeeklyCheckoutUrl: string | null;
  usdtAutopayConfigured: boolean;
  usdtAutopayUrl: string | null;
  binancePayMerchantId?: string | null;
  stripeCheckoutApiReady?: boolean;
  binancePayApiReady?: boolean;
  paymentRailsSource?: 'admin_override' | 'env' | 'none';
  usdtMerchantWallet: string | null;
  usdtNetwork: 'TRC20' | 'BEP20';
  usdtWalletSource?: 'admin_override' | 'env' | 'default';
}

export interface BinanceBotAccessStatus {
  hasAccess: boolean;
  canDeployNewTrades: boolean;
  fuelLowWarning: boolean;
  status: BinanceBotSubscriptionStatus;
  daysRemainingInTrial: number;
  daysUntilNextCharge: number;
  headline: string;
  subline: string;
}

export const DEFAULT_BINANCE_BOT_SUBSCRIPTION: BinanceBotSubscriptionState = {
  billingModel: 'hybrid_base_plus_hwm_fuel',
  status: 'locked',
  email: '',
  billingCurrency: 'USDT',
  paymentRail: 'usdt_binance_pay_autopay',
  payerAccountRef: '',
  autoDeductAuthorized: false,
  mandateId: '',
  trialStartedAtIso: null,
  trialEndsAtIso: null,
  nextAutoDeductAtIso: null,
  lastDeductedAtIso: null,
  weeklyRateAmount: BINANCE_BOT_WEEKLY_BASE_USDT,
  profitFuelRatePct: BINANCE_BOT_PROFIT_FUEL_PCT,
  fuelBalance: 0,
  highWaterMarkEquity: 10000,
  totalBaseFeesBilled: 0,
  totalProfitFuelDeducted: 0,
  totalBilledAmount: 0,
  invoices: [],
};

const BINANCE_PAY_OR_WALLET_RE = /^[a-zA-Z0-9._@\-]{4,64}$/;

export function validateAdminBotPricing(
  input: Partial<AdminBotPricingConfig>
): { valid: boolean; errors: string[]; sanitized?: AdminBotPricingConfig } {
  const errors: string[] = [];

  const trialDays = Number(input.trialDays);
  const weeklyBaseUsd = Number(input.weeklyBaseUsd);
  const weeklyBaseUsdt = Number(input.weeklyBaseUsdt);
  const profitFuelRatePct = Number(input.profitFuelRatePct);
  const minFuelBalance = Number(input.minFuelBalance);

  if (!Number.isFinite(trialDays) || !Number.isInteger(trialDays) || trialDays < 0 || trialDays > 90) {
    errors.push('Free trial days must be a whole number between 0 and 90.');
  }
  if (!Number.isFinite(weeklyBaseUsd) || weeklyBaseUsd < 0 || weeklyBaseUsd > 500) {
    errors.push('Weekly Base Fee (USD) must be between $0 and $500.');
  }
  if (!Number.isFinite(weeklyBaseUsdt) || weeklyBaseUsdt < 0 || weeklyBaseUsdt > 500) {
    errors.push('Weekly Base Fee (USDT) must be between 0 and 500 USDT.');
  }
  if (!Number.isFinite(profitFuelRatePct) || profitFuelRatePct < 0 || profitFuelRatePct > 50) {
    errors.push('Profit Fuel % (High-Water Mark) must be between 0% and 50%.');
  }
  if (!Number.isFinite(minFuelBalance) || minFuelBalance < 0 || minFuelBalance > 100) {
    errors.push('Minimum Prepaid Fuel Balance must be between 0 and 100.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      trialDays: Math.round(trialDays),
      weeklyBaseUsd: Number(weeklyBaseUsd.toFixed(2)),
      weeklyBaseUsdt: Number(weeklyBaseUsdt.toFixed(2)),
      profitFuelRatePct: Number(profitFuelRatePct.toFixed(1)),
      minFuelBalance: Number(minFuelBalance.toFixed(2)),
      updatedBy: typeof input.updatedBy === 'string' ? input.updatedBy : undefined,
      updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : undefined,
    },
  };
}

export function resolveAdminPricing(
  pricing?: Partial<AdminBotPricingConfig> | null
): AdminBotPricingConfig {
  if (!pricing) return DEFAULT_ADMIN_BOT_PRICING;
  const check = validateAdminBotPricing({
    trialDays: pricing.trialDays ?? DEFAULT_ADMIN_BOT_PRICING.trialDays,
    weeklyBaseUsd: pricing.weeklyBaseUsd ?? DEFAULT_ADMIN_BOT_PRICING.weeklyBaseUsd,
    weeklyBaseUsdt: pricing.weeklyBaseUsdt ?? DEFAULT_ADMIN_BOT_PRICING.weeklyBaseUsdt,
    profitFuelRatePct: pricing.profitFuelRatePct ?? DEFAULT_ADMIN_BOT_PRICING.profitFuelRatePct,
    minFuelBalance: pricing.minFuelBalance ?? DEFAULT_ADMIN_BOT_PRICING.minFuelBalance,
    updatedBy: pricing.updatedBy,
    updatedAt: pricing.updatedAt,
  });
  return check.valid && check.sanitized ? check.sanitized : DEFAULT_ADMIN_BOT_PRICING;
}

export function formatAdminPricingSummary(
  pricing: AdminBotPricingConfig,
  currency: BinanceBotBillingCurrency = 'USD'
): string {
  const baseAmt = currency === 'USDT' ? pricing.weeklyBaseUsdt : pricing.weeklyBaseUsd;
  const baseLabel = currency === 'USDT' ? `${baseAmt} USDT/wk` : `$${baseAmt}/wk`;
  if (baseAmt === 0 && pricing.profitFuelRatePct > 0) {
    return `Pure Profit Fuel (${pricing.profitFuelRatePct}% HWM · $0 Base)`;
  }
  if (baseAmt > 0 && pricing.profitFuelRatePct === 0) {
    return `Fixed Weekly (${baseLabel} · 0% Fuel)`;
  }
  if (baseAmt === 0 && pricing.profitFuelRatePct === 0) {
    return 'Free Access ($0/wk · 0% Fuel)';
  }
  return `${baseLabel} + ${pricing.profitFuelRatePct}% HWM Fuel`;
}

export function syncSubscriptionWithAdminPricing(
  sub: BinanceBotSubscriptionState,
  pricing: AdminBotPricingConfig
): BinanceBotSubscriptionState {
  const nextWeeklyRate =
    sub.billingCurrency === 'USDT' ? pricing.weeklyBaseUsdt : pricing.weeklyBaseUsd;
  if (
    sub.weeklyRateAmount === nextWeeklyRate &&
    sub.profitFuelRatePct === pricing.profitFuelRatePct
  ) {
    return sub;
  }
  return {
    ...sub,
    weeklyRateAmount: nextWeeklyRate,
    profitFuelRatePct: pricing.profitFuelRatePct,
  };
}

export function validatePayerAccountRef(
  rail: BinanceBotPaymentRail,
  rawRef: string
): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawRef.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      error:
        rail === 'usdt_binance_pay_autopay'
          ? 'Enter your Binance Pay ID, Binance UID, or USDT wallet address for USDT billing.'
          : 'Enter a cardholder label or billing reference (e.g., Visa-4242) for USD billing.',
    };
  }
  if (!BINANCE_PAY_OR_WALLET_RE.test(trimmed)) {
    return {
      valid: false,
      normalized: '',
      error: 'Use 4–64 alphanumeric characters (letters, numbers, ., _, -, @).',
    };
  }
  return { valid: true, normalized: trimmed };
}

export function addUtcDaysIso(fromMs: number, days: number): string {
  const d = new Date(fromMs);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export function startBinanceBotTrial(params: {
  email: string;
  billingCurrency: BinanceBotBillingCurrency;
  payerAccountRef: string;
  autoDeductAuthorized: boolean;
  initialFuelDeposit?: number;
  startingEquity?: number;
  pricing?: Partial<AdminBotPricingConfig>;
  nowMs?: number;
}): {
  ok: boolean;
  error?: string;
  subscription?: BinanceBotSubscriptionState;
} {
  const emailCheck = validateSubscriberEmail(params.email);
  if (!emailCheck.valid) {
    return { ok: false, error: emailCheck.error || 'Enter a valid email address.' };
  }

  const activePricing = resolveAdminPricing(params.pricing);
  const paymentRail: BinanceBotPaymentRail =
    params.billingCurrency === 'USDT'
      ? 'usdt_binance_pay_autopay'
      : 'usd_card_autopay';

  const refCheck = validatePayerAccountRef(paymentRail, params.payerAccountRef);
  if (!refCheck.valid) {
    return { ok: false, error: refCheck.error };
  }

  const weeklyRateAmount =
    params.billingCurrency === 'USDT'
      ? activePricing.weeklyBaseUsdt
      : activePricing.weeklyBaseUsd;

  if (!params.autoDeductAuthorized) {
    return {
      ok: false,
      error: `Please confirm the ${activePricing.trialDays}-day trial & ${formatAdminPricingSummary(activePricing, params.billingCurrency)} mandate to activate.`,
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  const trialStartedAtIso = new Date(nowMs).toISOString();
  const hasTrial = activePricing.trialDays > 0;
  const trialEndsAtIso = addUtcDaysIso(nowMs, activePricing.trialDays);
  const nextAutoDeductAtIso = hasTrial
    ? trialEndsAtIso
    : addUtcDaysIso(nowMs, BINANCE_BOT_BILLING_CYCLE_DAYS);
  const mandateId = `HYB_${params.billingCurrency}_${Math.floor(nowMs / 1000)}`;

  const cleanFuel = Number.isFinite(params.initialFuelDeposit)
    ? Math.max(0, Math.min(10000, Number(params.initialFuelDeposit)))
    : 0;
  const startingEquity =
    Number.isFinite(params.startingEquity) && (params.startingEquity ?? 0) > 0
      ? Number(params.startingEquity)
      : 10000;

  const invoices: BinanceBotBillingInvoice[] = [
    {
      id: `inv_trial_${Math.floor(nowMs)}`,
      billedAtIso: trialStartedAtIso,
      amount: hasTrial ? 0 : weeklyRateAmount,
      currency: params.billingCurrency,
      rail: paymentRail,
      type: hasTrial ? 'TRIAL_START' : 'WEEKLY_BASE_FEE',
      status: hasTrial ? 'TRIAL_FREE' : 'PAID',
      note: hasTrial
        ? `${activePricing.trialDays}-day free trial ($0 base, 0% profit fuel during trial). ${formatAdminPricingSummary(activePricing, params.billingCurrency)} starts ${trialEndsAtIso.slice(0, 10)}.`
        : `Plan activated immediately (${formatAdminPricingSummary(activePricing, params.billingCurrency)}). Next cycle: ${nextAutoDeductAtIso.slice(0, 10)}.`,
    },
  ];

  if (cleanFuel > 0) {
    invoices.unshift({
      id: `inv_fuel_${Math.floor(nowMs) + 1}`,
      billedAtIso: trialStartedAtIso,
      amount: Number(cleanFuel.toFixed(2)),
      currency: params.billingCurrency,
      rail: paymentRail,
      type: 'FUEL_TOPUP',
      status: 'CREDITED',
      note: `Prepaid Profit Fuel Wallet loaded (+${cleanFuel.toFixed(2)} ${params.billingCurrency}). Used ONLY for ${activePricing.profitFuelRatePct}% net profit above High-Water Mark after trial.`,
    });
  }

  return {
    ok: true,
    subscription: {
      billingModel: 'hybrid_base_plus_hwm_fuel',
      status: hasTrial ? 'trial' : 'active_weekly',
      email: params.email.trim().toLowerCase(),
      billingCurrency: params.billingCurrency,
      paymentRail,
      payerAccountRef: refCheck.normalized,
      autoDeductAuthorized: true,
      mandateId,
      trialStartedAtIso,
      trialEndsAtIso,
      nextAutoDeductAtIso,
      lastDeductedAtIso: hasTrial ? null : trialStartedAtIso,
      weeklyRateAmount,
      profitFuelRatePct: activePricing.profitFuelRatePct,
      fuelBalance: Number(cleanFuel.toFixed(2)),
      highWaterMarkEquity: Number(startingEquity.toFixed(2)),
      totalBaseFeesBilled: hasTrial ? 0 : weeklyRateAmount,
      totalProfitFuelDeducted: 0,
      totalBilledAmount: hasTrial ? 0 : weeklyRateAmount,
      invoices,
    },
  };
}

export function topUpBinanceBotFuel(
  sub: BinanceBotSubscriptionState,
  amount: number,
  nowMs = Date.now(),
  verifiedTx?: { txHash: string; network: 'TRC20' | 'BEP20' }
): { ok: boolean; error?: string; next: BinanceBotSubscriptionState; notice?: string } {
  const minAmt = verifiedTx ? 1 : 5;
  if (!Number.isFinite(amount) || amount < minAmt || amount > 10000) {
    return {
      ok: false,
      error: `Enter a Fuel Wallet top-up amount between ${minAmt} and 10,000.`,
      next: sub,
    };
  }

  const cleanAmount = Number(amount.toFixed(2));
  const nextFuel = Number(((sub.fuelBalance || 0) + cleanAmount).toFixed(2));
  const tsIso = new Date(nowMs).toISOString();
  const shortTx = verifiedTx?.txHash
    ? `${verifiedTx.txHash.slice(0, 10)}...${verifiedTx.txHash.slice(-6)}`
    : '';

  const invoice: BinanceBotBillingInvoice = {
    id: verifiedTx
      ? `inv_fuel_chain_${verifiedTx.network.toLowerCase()}_${verifiedTx.txHash.slice(0, 12)}`
      : `inv_fuel_${Math.floor(nowMs)}`,
    billedAtIso: tsIso,
    amount: cleanAmount,
    currency: sub.billingCurrency,
    rail: sub.paymentRail,
    type: 'FUEL_TOPUP',
    status: 'CREDITED',
    note: verifiedTx
      ? `Auto-Verified On-Chain ${verifiedTx.network} USDT (+${cleanAmount.toFixed(2)} ${sub.billingCurrency}, Tx ${shortTx}). Balance: ${nextFuel.toFixed(2)} ${sub.billingCurrency}.`
      : `Prepaid Fuel Wallet topped up (+${cleanAmount.toFixed(2)} ${sub.billingCurrency}). Balance: ${nextFuel.toFixed(2)} ${sub.billingCurrency}.`,
  };

  return {
    ok: true,
    next: {
      ...sub,
      fuelBalance: nextFuel,
      invoices: [invoice, ...sub.invoices].slice(0, 60),
    },
    notice: verifiedTx
      ? `Auto-Approved! Verified +${cleanAmount.toFixed(2)} USDT on ${verifiedTx.network} (New Fuel Balance: ${nextFuel.toFixed(2)} ${sub.billingCurrency}).`
      : `Added ${cleanAmount.toFixed(2)} ${sub.billingCurrency} to Prepaid Fuel Wallet (New balance: ${nextFuel.toFixed(2)} ${sub.billingCurrency}).`,
  };
}

export function settleProfitFuelHighWaterMark(
  sub: BinanceBotSubscriptionState,
  currentRealizedEquity: number,
  nowMs = Date.now(),
  pricing?: Partial<AdminBotPricingConfig>
): {
  next: BinanceBotSubscriptionState;
  feeDeducted: number;
  newProfitAboveHwm: number;
  fuelShortfall: number;
  notice?: string;
} {
  if (!Number.isFinite(currentRealizedEquity) || currentRealizedEquity <= 0) {
    return { next: sub, feeDeducted: 0, newProfitAboveHwm: 0, fuelShortfall: 0 };
  }

  const activePricing = pricing ? resolveAdminPricing(pricing) : null;
  const ratePct = activePricing ? activePricing.profitFuelRatePct : sub.profitFuelRatePct;

  // During free trial, 0% profit fuel is charged — raise HWM freely so trial profits are never taxed later!
  if (sub.status === 'trial') {
    const updatedHwm = Math.max(sub.highWaterMarkEquity || 0, currentRealizedEquity);
    if (updatedHwm > (sub.highWaterMarkEquity || 0)) {
      return {
        next: {
          ...sub,
          highWaterMarkEquity: Number(updatedHwm.toFixed(2)),
        },
        feeDeducted: 0,
        newProfitAboveHwm: 0,
        fuelShortfall: 0,
      };
    }
    return { next: sub, feeDeducted: 0, newProfitAboveHwm: 0, fuelShortfall: 0 };
  }

  if (sub.status !== 'active_weekly' && sub.status !== 'cancelled_pending_expiry') {
    return { next: sub, feeDeducted: 0, newProfitAboveHwm: 0, fuelShortfall: 0 };
  }

  // If Admin set Profit Fuel % to 0%, never deduct fuel — simply track HWM silently
  if (ratePct <= 0) {
    const updatedHwm = Math.max(sub.highWaterMarkEquity || 0, currentRealizedEquity);
    return {
      next:
        updatedHwm > (sub.highWaterMarkEquity || 0)
          ? { ...sub, profitFuelRatePct: 0, highWaterMarkEquity: Number(updatedHwm.toFixed(2)) }
          : sub,
      feeDeducted: 0,
      newProfitAboveHwm: 0,
      fuelShortfall: 0,
    };
  }

  const prevHwm = sub.highWaterMarkEquity > 0 ? sub.highWaterMarkEquity : currentRealizedEquity;
  const newProfitAboveHwm = Number((currentRealizedEquity - prevHwm).toFixed(2));

  // High-Water Mark protection: 0% profit fuel if in drawdown or merely recovering previous peak
  if (newProfitAboveHwm < 0.1) {
    return { next: sub, feeDeducted: 0, newProfitAboveHwm: 0, fuelShortfall: 0 };
  }

  const rawFee = Number(((newProfitAboveHwm * ratePct) / 100).toFixed(2));
  if (rawFee < 0.01) {
    return { next: sub, feeDeducted: 0, newProfitAboveHwm: 0, fuelShortfall: 0 };
  }

  const availableFuel = Math.max(0, sub.fuelBalance || 0);
  const feeDeducted = Number(Math.min(availableFuel, rawFee).toFixed(2));
  const fuelShortfall = Number(Math.max(0, rawFee - feeDeducted).toFixed(2));
  const nextFuelBalance = Number(Math.max(0, availableFuel - feeDeducted).toFixed(2));

  const settledProfitPortion =
    rawFee > 0 ? Number((newProfitAboveHwm * (feeDeducted / rawFee)).toFixed(2)) : 0;
  const nextHwm = Number((prevHwm + settledProfitPortion).toFixed(2));

  if (feeDeducted <= 0) {
    return {
      next: sub,
      feeDeducted: 0,
      newProfitAboveHwm,
      fuelShortfall,
      notice: `New profit +$${newProfitAboveHwm.toFixed(2)} above High-Water Mark ($${prevHwm.toFixed(2)}), but Prepaid Fuel Wallet is empty. Top up ${sub.billingCurrency} Fuel to resume new trades.`,
    };
  }

  const tsIso = new Date(nowMs).toISOString();
  const invoice: BinanceBotBillingInvoice = {
    id: `inv_hwm_${Math.floor(nowMs)}`,
    billedAtIso: tsIso,
    amount: feeDeducted,
    currency: sub.billingCurrency,
    rail: sub.paymentRail,
    type: 'PROFIT_FUEL_HWM',
    status: 'PAID',
    note: `${ratePct}% HWM Profit Fuel on +$${settledProfitPortion.toFixed(2)} net profit above $${prevHwm.toFixed(2)} peak. New HWM: $${nextHwm.toFixed(2)}.`,
  };

  const nextTotalFuel = Number(((sub.totalProfitFuelDeducted || 0) + feeDeducted).toFixed(2));
  const nextTotalBilled = Number(((sub.totalBilledAmount || 0) + feeDeducted).toFixed(2));

  return {
    next: {
      ...sub,
      profitFuelRatePct: ratePct,
      fuelBalance: nextFuelBalance,
      highWaterMarkEquity: nextHwm,
      totalProfitFuelDeducted: nextTotalFuel,
      totalBilledAmount: nextTotalBilled,
      invoices: [invoice, ...sub.invoices].slice(0, 60),
    },
    feeDeducted,
    newProfitAboveHwm,
    fuelShortfall,
    notice: `${ratePct}% HWM Profit Fuel settled: ${feeDeducted.toFixed(2)} ${sub.billingCurrency} deducted from Fuel Wallet on +$${settledProfitPortion.toFixed(2)} new peak profit (New HWM $${nextHwm.toFixed(2)}).`,
  };
}

export function processWeeklyAutoDeductIfDue(
  sub: BinanceBotSubscriptionState,
  nowMs = Date.now(),
  currentRealizedEquity?: number,
  pricing?: Partial<AdminBotPricingConfig>
): { next: BinanceBotSubscriptionState; billedNow: boolean; notice?: string } {
  if (sub.status === 'locked' || sub.status === 'expired') {
    return { next: sub, billedNow: false };
  }

  const activePricing = pricing ? resolveAdminPricing(pricing) : null;
  const trialEndMs = sub.trialEndsAtIso ? Date.parse(sub.trialEndsAtIso) : NaN;
  const nextChargeMs = sub.nextAutoDeductAtIso
    ? Date.parse(sub.nextAutoDeductAtIso)
    : trialEndMs;

  if (sub.status === 'cancelled_pending_expiry') {
    if (Number.isFinite(nextChargeMs) && nowMs >= nextChargeMs) {
      return {
        next: {
          ...sub,
          status: 'expired',
          autoDeductAuthorized: false,
          nextAutoDeductAtIso: null,
        },
        billedNow: false,
        notice:
          'Your trial or weekly pass has ended. Auto-deduct was cancelled — $0 charged.',
      };
    }
    return { next: sub, billedNow: false };
  }

  if (!sub.autoDeductAuthorized || !Number.isFinite(nextChargeMs) || nowMs < nextChargeMs) {
    return { next: sub, billedNow: false };
  }

  const chargeIso = new Date(nowMs).toISOString();
  const followingChargeIso = addUtcDaysIso(nowMs, BINANCE_BOT_BILLING_CYCLE_DAYS);
  const chargeAmount = activePricing
    ? sub.billingCurrency === 'USDT'
      ? activePricing.weeklyBaseUsdt
      : activePricing.weeklyBaseUsd
    : sub.weeklyRateAmount;
  const fuelRatePct = activePricing ? activePricing.profitFuelRatePct : sub.profitFuelRatePct;

  const anchoredHwm =
    sub.status === 'trial' && Number.isFinite(currentRealizedEquity)
      ? Math.max(sub.highWaterMarkEquity || 0, Number(currentRealizedEquity))
      : sub.highWaterMarkEquity;

  const newInvoice: BinanceBotBillingInvoice = {
    id: `inv_base_${Math.floor(nowMs)}`,
    billedAtIso: chargeIso,
    amount: chargeAmount,
    currency: sub.billingCurrency,
    rail: sub.paymentRail,
    type: 'WEEKLY_BASE_FEE',
    status: 'PAID',
    note:
      chargeAmount > 0
        ? `Weekly Base Fee (${chargeAmount} ${sub.billingCurrency}) auto-deducted via ${
            sub.billingCurrency === 'USDT' ? 'Binance Pay / USDT Mandate' : 'USD Card Autopay'
          } (${sub.payerAccountRef}). Next cycle: ${followingChargeIso.slice(0, 10)}.`
        : `Weekly cycle renewed ($0 base fee — Pure ${fuelRatePct}% HWM Profit Fuel mode). Next cycle: ${followingChargeIso.slice(0, 10)}.`,
  };

  const nextBaseTotal = Number(((sub.totalBaseFeesBilled || 0) + chargeAmount).toFixed(2));
  const nextTotalBilled = Number(((sub.totalBilledAmount || 0) + chargeAmount).toFixed(2));

  const nextState: BinanceBotSubscriptionState = {
    ...sub,
    status: 'active_weekly',
    weeklyRateAmount: chargeAmount,
    profitFuelRatePct: fuelRatePct,
    lastDeductedAtIso: chargeIso,
    nextAutoDeductAtIso: followingChargeIso,
    highWaterMarkEquity: Number(anchoredHwm.toFixed(2)),
    totalBaseFeesBilled: nextBaseTotal,
    totalBilledAmount: nextTotalBilled,
    invoices: [newInvoice, ...sub.invoices].slice(0, 60),
  };

  return {
    next: nextState,
    billedNow: true,
    notice: `Weekly cycle activated: ${chargeAmount} ${sub.billingCurrency} base fee settled (${sub.mandateId}). ${fuelRatePct}% HWM Profit Fuel active above $${nextState.highWaterMarkEquity.toFixed(2)} peak.`,
  };
}

export function cancelBinanceBotAutoDeduct(
  sub: BinanceBotSubscriptionState
): BinanceBotSubscriptionState {
  if (sub.status !== 'trial' && sub.status !== 'active_weekly') {
    return sub;
  }
  return {
    ...sub,
    status: 'cancelled_pending_expiry',
    autoDeductAuthorized: false,
  };
}

export function evaluateBinanceBotAccess(
  sub: BinanceBotSubscriptionState,
  nowMs = Date.now(),
  pricing?: Partial<AdminBotPricingConfig>
): BinanceBotAccessStatus {
  const activePricing = resolveAdminPricing(pricing);
  const msPerDay = 86_400_000;
  const trialEndMs = sub.trialEndsAtIso ? Date.parse(sub.trialEndsAtIso) : NaN;
  const nextChargeMs = sub.nextAutoDeductAtIso
    ? Date.parse(sub.nextAutoDeductAtIso)
    : trialEndMs;

  const daysRemainingInTrial = Number.isFinite(trialEndMs)
    ? Math.max(0, Math.ceil((trialEndMs - nowMs) / msPerDay))
    : 0;
  const daysUntilNextCharge = Number.isFinite(nextChargeMs)
    ? Math.max(0, Math.ceil((nextChargeMs - nowMs) / msPerDay))
    : 0;

  const weeklyRate =
    sub.billingCurrency === 'USDT' ? activePricing.weeklyBaseUsdt : activePricing.weeklyBaseUsd;
  const fuelRate = activePricing.profitFuelRatePct;
  const minFuel = fuelRate > 0 ? activePricing.minFuelBalance : 0;
  const fuelBal = Number((sub.fuelBalance || 0).toFixed(2));
  const planSummary = formatAdminPricingSummary(activePricing, sub.billingCurrency);

  if (sub.status === 'trial') {
    return {
      hasAccess: true,
      canDeployNewTrades: true,
      fuelLowWarning: false,
      status: 'trial',
      daysRemainingInTrial,
      daysUntilNextCharge,
      headline: `${daysRemainingInTrial}d Free Trial Active (0% Fuel)`,
      subline: `${planSummary} starts ${sub.trialEndsAtIso?.slice(0, 10) ?? ''} · Fuel Wallet: ${fuelBal.toFixed(2)} ${sub.billingCurrency}.`,
    };
  }

  if (sub.status === 'active_weekly') {
    const fuelLowWarning = fuelRate > 0 && fuelBal < minFuel;
    return {
      hasAccess: true,
      canDeployNewTrades: !fuelLowWarning,
      fuelLowWarning,
      status: 'active_weekly',
      daysRemainingInTrial: 0,
      daysUntilNextCharge,
      headline: `Pro Active · ${planSummary}`,
      subline: fuelLowWarning
        ? `Fuel Wallet low (${fuelBal.toFixed(2)} ${sub.billingCurrency} < ${minFuel} min) — top up Fuel to deploy new trades (existing SL/BE stays active).`
        : `${
            fuelRate > 0 ? `Fuel Wallet: ${fuelBal.toFixed(2)} ${sub.billingCurrency} · ` : ''
          }Next base cycle (${weeklyRate} ${sub.billingCurrency}) in ${daysUntilNextCharge}d (${
            sub.nextAutoDeductAtIso?.slice(0, 10) ?? ''
          }).`,
    };
  }

  if (sub.status === 'cancelled_pending_expiry') {
    const stillValid = Number.isFinite(nextChargeMs) && nowMs < nextChargeMs;
    return {
      hasAccess: stillValid,
      canDeployNewTrades: stillValid,
      fuelLowWarning: false,
      status: stillValid ? 'cancelled_pending_expiry' : 'expired',
      daysRemainingInTrial: stillValid ? daysRemainingInTrial : 0,
      daysUntilNextCharge: 0,
      headline: stillValid
        ? `Auto-Deduct Cancelled · ${daysUntilNextCharge}d Access Left`
        : 'Bot Pass Expired',
      subline: stillValid
        ? `No further ${sub.billingCurrency} base fee will auto-deduct. Access ends ${
            sub.nextAutoDeductAtIso?.slice(0, 10) ?? ''
          }.`
        : `Re-enable your ${planSummary} pass to resume Binance AI Bot execution.`,
    };
  }

  const trialPrefix =
    activePricing.trialDays > 0 ? `${activePricing.trialDays}-Day Free Trial → ` : '';
  return {
    hasAccess: false,
    canDeployNewTrades: false,
    fuelLowWarning: false,
    status: sub.status,
    daysRemainingInTrial: 0,
    daysUntilNextCharge: 0,
    headline: `${trialPrefix}${formatAdminPricingSummary(activePricing, 'USD')}`,
    subline:
      activePricing.trialDays > 0
        ? `${activePricing.trialDays} days free ($0 base, 0% profit fee), then $${activePricing.weeklyBaseUsd} USD or ${activePricing.weeklyBaseUsdt} USDT/wk + ${activePricing.profitFuelRatePct}% HWM profit fuel (0% on losses).`
        : `$${activePricing.weeklyBaseUsd} USD or ${activePricing.weeklyBaseUsdt} USDT/wk + ${activePricing.profitFuelRatePct}% HWM profit fuel (0% on losses).`,
  };
}

export function sanitizeBinanceBotBillingConfig(raw: {
  usdCheckoutUrl?: string;
  usdtAutopayUrl?: string;
  usdtMerchantWallet?: string;
  usdtNetwork?: string;
  pricing?: Partial<AdminBotPricingConfig>;
}): BinanceBotBillingConfigResponse {
  const activePricing = resolveAdminPricing(raw.pricing);
  const usdUrl = (raw.usdCheckoutUrl || '').trim();
  const usdtUrl = (raw.usdtAutopayUrl || '').trim();
  const wallet = (raw.usdtMerchantWallet || '').trim();
  const network = raw.usdtNetwork?.toUpperCase() === 'BEP20' ? 'BEP20' : 'TRC20';

  const usdOk = isSafeHttpsCheckoutUrl(usdUrl);
  const usdtOk = isSafeHttpsCheckoutUrl(usdtUrl);
  const walletOk = /^[a-zA-Z0-9]{24,64}$/.test(wallet);

  return {
    billingModel: 'hybrid_base_plus_hwm_fuel',
    trialDays: activePricing.trialDays,
    weeklyPriceUsd: activePricing.weeklyBaseUsd,
    weeklyPriceUsdt: activePricing.weeklyBaseUsdt,
    profitFuelRatePct: activePricing.profitFuelRatePct,
    minFuelBalance: activePricing.minFuelBalance,
    usdWeeklyCheckoutConfigured: usdOk,
    usdWeeklyCheckoutUrl: usdOk ? usdUrl : null,
    usdtAutopayConfigured: usdtOk,
    usdtAutopayUrl: usdtOk ? usdtUrl : null,
    usdtMerchantWallet: walletOk ? wallet : null,
    usdtNetwork: network,
  };
}
