import { isSafeHttpsCheckoutUrl } from './subscription.ts';

export interface AdminPaymentRailsOverride {
  usdCheckoutUrl: string;
  usdtAutopayUrl: string;
  binancePayMerchantId: string;
  updatedAtIso: string;
  updatedBy: string;
}

export interface ActivePaymentRailsSummary {
  usdCheckoutUrl: string;
  usdtAutopayUrl: string;
  binancePayMerchantId: string | null;
  stripeCheckoutApiReady: boolean;
  binancePayApiReady: boolean;
  paymentRailsSource: 'admin_override' | 'env' | 'none';
}

export function sanitizeBinancePayMerchantId(raw: unknown): {
  valid: boolean;
  value: string;
  error?: string;
} {
  const cleaned = String(raw ?? '').trim();
  if (!cleaned) {
    return { valid: true, value: '' };
  }
  if (!/^[a-zA-Z0-9_-]{3,32}$/.test(cleaned)) {
    return {
      valid: false,
      value: '',
      error: 'Binance Pay ID must be 3 to 32 letters, numbers, underscores, or hyphens.',
    };
  }
  return { valid: true, value: cleaned };
}

export function sanitizeAdminPaymentRailsInput(raw: {
  usdCheckoutUrl?: unknown;
  usdtAutopayUrl?: unknown;
  binancePayMerchantId?: unknown;
}): {
  valid: boolean;
  usdCheckoutUrl: string;
  usdtAutopayUrl: string;
  binancePayMerchantId: string;
  error?: string;
} {
  const usdUrl = String(raw.usdCheckoutUrl ?? '').trim();
  const usdtUrl = String(raw.usdtAutopayUrl ?? '').trim();
  const payIdCheck = sanitizeBinancePayMerchantId(raw.binancePayMerchantId);

  if (usdUrl && !isSafeHttpsCheckoutUrl(usdUrl)) {
    return {
      valid: false,
      usdCheckoutUrl: '',
      usdtAutopayUrl: '',
      binancePayMerchantId: '',
      error: 'USD Card Checkout URL must be a valid public https:// link (e.g. Stripe or Razorpay).',
    };
  }

  if (usdtUrl && !isSafeHttpsCheckoutUrl(usdtUrl)) {
    return {
      valid: false,
      usdCheckoutUrl: '',
      usdtAutopayUrl: '',
      binancePayMerchantId: '',
      error: 'Binance Pay / Auto-Pay URL must be a valid public https:// link.',
    };
  }

  if (!payIdCheck.valid) {
    return {
      valid: false,
      usdCheckoutUrl: '',
      usdtAutopayUrl: '',
      binancePayMerchantId: '',
      error: payIdCheck.error,
    };
  }

  return {
    valid: true,
    usdCheckoutUrl: usdUrl,
    usdtAutopayUrl: usdtUrl,
    binancePayMerchantId: payIdCheck.value,
  };
}

export function resolveActivePaymentRails(params: {
  override?: Partial<AdminPaymentRailsOverride> | null;
  envUsdUrl?: string;
  envUsdtUrl?: string;
  envBinancePayId?: string;
  stripeSecretKey?: string;
  binancePayApiKey?: string;
  binancePayApiSecret?: string;
}): ActivePaymentRailsSummary {
  const envUsd = String(params.envUsdUrl ?? '').trim();
  const envUsdt = String(params.envUsdtUrl ?? '').trim();
  const envPayIdCheck = sanitizeBinancePayMerchantId(params.envBinancePayId);
  const envPayId = envPayIdCheck.valid ? envPayIdCheck.value : '';

  const hasOverride = Boolean(
    params.override &&
      (params.override.usdCheckoutUrl ||
        params.override.usdtAutopayUrl ||
        params.override.binancePayMerchantId)
  );

  const candidateUsd =
    params.override && params.override.usdCheckoutUrl !== undefined
      ? String(params.override.usdCheckoutUrl || '').trim() || envUsd
      : envUsd;

  const candidateUsdt =
    params.override && params.override.usdtAutopayUrl !== undefined
      ? String(params.override.usdtAutopayUrl || '').trim() || envUsdt
      : envUsdt;

  const candidatePayIdRaw =
    params.override && params.override.binancePayMerchantId !== undefined
      ? String(params.override.binancePayMerchantId || '').trim() || envPayId
      : envPayId;

  const safeUsd = isSafeHttpsCheckoutUrl(candidateUsd) ? candidateUsd : '';
  const safeUsdt = isSafeHttpsCheckoutUrl(candidateUsdt) ? candidateUsdt : '';
  const safePayIdCheck = sanitizeBinancePayMerchantId(candidatePayIdRaw);
  const safePayId = safePayIdCheck.valid && safePayIdCheck.value ? safePayIdCheck.value : null;

  const stripeKey = String(params.stripeSecretKey ?? '').trim();
  const bpayKey = String(params.binancePayApiKey ?? '').trim();
  const bpaySecret = String(params.binancePayApiSecret ?? '').trim();

  const paymentRailsSource: 'admin_override' | 'env' | 'none' = hasOverride
    ? 'admin_override'
    : envUsd || envUsdt || envPayId
      ? 'env'
      : 'none';

  return {
    usdCheckoutUrl: safeUsd,
    usdtAutopayUrl: safeUsdt,
    binancePayMerchantId: safePayId,
    stripeCheckoutApiReady: stripeKey.startsWith('sk_'),
    binancePayApiReady: bpayKey.length >= 16 && bpaySecret.length >= 16,
    paymentRailsSource,
  };
}
