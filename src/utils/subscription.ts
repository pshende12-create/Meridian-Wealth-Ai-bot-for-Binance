export const APP_BRAND_NAME = 'Smart Investment- AI Research';
export const APP_BRAND_SHORT = 'Smart Investment';
export const PRO_PLAN_PRICE_USD = 10;
export const PRO_PLAN_PRICE_INR = 840;
export const CAMPAIGN_CONSENT_VERSION = '2026-pro-v1';
export const CAMPAIGN_DEFAULT_TAG = 'pro_10usd_launch';

export const GOOGLE_PAY_BUSINESS_SIGNUP_URL = 'https://business.pay.google.com/';
export const GOOGLE_PAY_CONSOLE_URL = 'https://pay.google.com/business/console/';

export type ProPaymentMethod = 'google_pay_business_upi' | 'google_pay_web_card';

export interface ProSubscriptionState {
  status: 'free' | 'active';
  planName: string;
  priceUsdPerMonth: number;
  email: string;
  emailNotifications: boolean;
  mobilePushNotifications: boolean;
  telegramNotifications: boolean;
  telegramHandle: string;
  whatsappNotifications: boolean;
  whatsappNumber: string;
  paymentMethod: ProPaymentMethod;
  transactionRef?: string;
  activatedAt?: string;
  renewsAt?: string;
}

export const DEFAULT_PRO_SUBSCRIPTION: ProSubscriptionState = {
  status: 'free',
  planName: `${APP_BRAND_NAME} Monthly`,
  priceUsdPerMonth: PRO_PLAN_PRICE_USD,
  email: '',
  emailNotifications: true,
  mobilePushNotifications: true,
  telegramNotifications: false,
  telegramHandle: '',
  whatsappNotifications: false,
  whatsappNumber: '',
  paymentMethod: 'google_pay_business_upi',
};

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const UPI_ID_RE = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;
const TELEGRAM_USERNAME_RE = /^@?[a-zA-Z][a-zA-Z0-9_]{4,31}$/;
const TELEGRAM_CHAT_ID_RE = /^-?\d{5,20}$/;
const WHATSAPP_E164_RE = /^\+?[1-9]\d{7,14}$/;
const ADSENSE_CLIENT_RE = /^ca-pub-\d{10,20}$/;

export function validateSubscriberEmail(email: string): {
  valid: boolean;
  isGoogleEmail: boolean;
  error?: string;
} {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) {
    return {
      valid: false,
      isGoogleEmail: false,
      error: 'Enter your Google Email (Gmail) address for notifications.',
    };
  }
  if (trimmed.length > 160 || !EMAIL_RE.test(trimmed)) {
    return {
      valid: false,
      isGoogleEmail: false,
      error: 'Enter a valid email address (e.g. yourname@gmail.com).',
    };
  }
  const isGoogleEmail =
    trimmed.endsWith('@gmail.com') || trimmed.endsWith('@googlemail.com');
  return { valid: true, isGoogleEmail };
}

export function validateTelegramHandle(raw: string): {
  valid: boolean;
  normalized: string;
  isChatId: boolean;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      isChatId: false,
      error: 'Enter your Telegram @username or numeric Chat ID (e.g. @investor_pro).',
    };
  }
  if (TELEGRAM_CHAT_ID_RE.test(trimmed)) {
    return { valid: true, normalized: trimmed, isChatId: true };
  }
  if (TELEGRAM_USERNAME_RE.test(trimmed)) {
    const normalized = trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
    return { valid: true, normalized, isChatId: false };
  }
  return {
    valid: false,
    normalized: '',
    isChatId: false,
    error: 'Use a valid Telegram @username (5–32 chars) or numeric Chat ID.',
  };
}

export function validateWhatsappNumber(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const compact = raw.replace(/[\s()-]/g, '').trim();
  if (!compact) {
    return {
      valid: false,
      normalized: '',
      error: 'Enter your WhatsApp phone number with country code (e.g. +919876543210).',
    };
  }
  if (!WHATSAPP_E164_RE.test(compact)) {
    return {
      valid: false,
      normalized: '',
      error: 'Enter a valid international WhatsApp number with country code (8–15 digits, e.g. +919876543210).',
    };
  }
  const normalized = compact.startsWith('+') ? compact : `+${compact}`;
  return { valid: true, normalized };
}

export function isValidAdSenseClientId(clientId: string): boolean {
  return ADSENSE_CLIENT_RE.test(clientId.trim());
}

export function isValidUpiId(upiId: string): boolean {
  return UPI_ID_RE.test(upiId.trim());
}

export function isSafeHttpsCheckoutUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildGooglePayUpiLink(params: {
  upiId: string;
  merchantName: string;
  amountInr?: number;
  note?: string;
}): string | null {
  const upiId = params.upiId.trim();
  if (!isValidUpiId(upiId)) return null;

  const merchantName = (params.merchantName || APP_BRAND_NAME).trim().slice(0, 60);
  const amount =
    Number.isFinite(params.amountInr) && (params.amountInr ?? 0) > 0
      ? Number(params.amountInr).toFixed(2)
      : PRO_PLAN_PRICE_INR.toFixed(2);
  const note = (
    params.note || `${APP_BRAND_NAME} Monthly Pro ($${PRO_PLAN_PRICE_USD}/mo)`
  )
    .trim()
    .slice(0, 80);

  const query = new URLSearchParams({
    pa: upiId,
    pn: merchantName,
    am: amount,
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${query.toString()}`;
}

export function canReceiveOpportunityNotifications(
  subscription: Pick<ProSubscriptionState, 'status'>
): boolean {
  return subscription.status === 'active';
}

export function computeNextBillingDateIso(fromMs = Date.now()): string {
  const d = new Date(fromMs);
  d.setUTCDate(d.getUTCDate() + 30);
  return d.toISOString();
}

export interface ProUnitEconomicsResult {
  monthlyPriceUsd: number;
  telegramApiCostUsd: number;
  whatsappApiCostUsd: number;
  paymentGatewayFeeUsd: number;
  totalDirectCostUsd: number;
  netProfitPerUserUsd: number;
  netMarginPct: number;
}

export function calculateProUnitEconomics(params: {
  monthlyPriceUsd: number;
  whatsappAlertsPerMonth: number;
  whatsappCostPerAlertUsd: number;
  paymentFeePct: number;
}): ProUnitEconomicsResult {
  const price = Math.max(0, params.monthlyPriceUsd);
  const telegramApiCostUsd = 0; // Telegram Bot API is free
  const whatsappApiCostUsd = Number(
    (
      Math.max(0, params.whatsappAlertsPerMonth) *
      Math.max(0, params.whatsappCostPerAlertUsd)
    ).toFixed(2)
  );
  const paymentGatewayFeeUsd = Number(
    ((price * Math.max(0, params.paymentFeePct)) / 100).toFixed(2)
  );
  const totalDirectCostUsd = Number(
    (telegramApiCostUsd + whatsappApiCostUsd + paymentGatewayFeeUsd).toFixed(2)
  );
  const netProfitPerUserUsd = Number((price - totalDirectCostUsd).toFixed(2));
  const netMarginPct =
    price > 0 ? Number(((netProfitPerUserUsd / price) * 100).toFixed(1)) : 0;

  return {
    monthlyPriceUsd: price,
    telegramApiCostUsd,
    whatsappApiCostUsd,
    paymentGatewayFeeUsd,
    totalDirectCostUsd,
    netProfitPerUserUsd,
    netMarginPct,
  };
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Prevent CSV formula injection when opened in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatCampaignLeadsCsv(
  leads: Array<{
    email: string;
    displayName: string;
    locale: string;
    timezone: string;
    marketingOptIn: boolean;
    subscriptionStatus: string;
    telegramOptIn: boolean;
    whatsappOptIn: boolean;
    campaignTag: string;
    createdAt?: string;
  }>
): string {
  const headers = [
    'Email',
    'Name',
    'Locale',
    'Timezone',
    'MarketingOptIn',
    'SubscriptionStatus',
    'TelegramOptIn',
    'WhatsAppOptIn',
    'CampaignTag',
    'SignedUpAt',
  ];
  const rows = leads.map((l) =>
    [
      l.email,
      l.displayName,
      l.locale,
      l.timezone,
      l.marketingOptIn ? 'YES' : 'NO',
      l.subscriptionStatus,
      l.telegramOptIn ? 'YES' : 'NO',
      l.whatsappOptIn ? 'YES' : 'NO',
      l.campaignTag,
      l.createdAt ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
