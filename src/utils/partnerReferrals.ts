/**
 * Owner-Managed Official Exchange & Broker Referral Links Registry
 *
 * Ensures that:
 *  1. The app owner's official Binance referral link (GRO_28502_B1NQZ) is ALWAYS
 *     active and opened for every user worldwide by default.
 *  2. The app owner (pshende12@gmail.com) can add, edit, toggle, or remove
 *     additional exchange / broker referral links in the future (e.g., Bybit, OKX,
 *     Delta Exchange, CoinDCX, Zerodha, Upstox, TradingView) via Firestore
 *     `/appConfig/partnerReferrals` and every user immediately receives them.
 */

import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from './referral.ts';

export type PartnerReferralCategory = 'crypto_exchange' | 'stock_broker' | 'futures_desk' | 'tools';

export interface PartnerReferralLink {
  id: string;
  platformName: string;
  category: PartnerReferralCategory;
  referralUrl: string;
  referralCode: string;
  rewardBadge: string;
  description: string;
  enabled: boolean;
  isPrimaryBinance?: boolean;
}

export interface PartnerReferralsConfig {
  links: PartnerReferralLink[];
  updatedAtIso: string;
}

export const PARTNER_REFERRALS_STORAGE_KEY = 'smart_ai_owner_partner_referrals_v1';
export const MAX_PARTNER_REFERRAL_LINKS = 20;

export const DEFAULT_BINANCE_PARTNER_LINK: PartnerReferralLink = {
  id: 'binance-official',
  platformName: 'Binance (Global Spot & Futures)',
  category: 'crypto_exchange',
  referralUrl: BINANCE_REFERRAL_LINK,
  referralCode: BINANCE_REFERRAL_CODE,
  rewardBadge: 'Official Refer2Earn · USDC Rewards',
  description:
    'Official Binance account registration link for all Smart Investment users — supports Spot, Futures, and automated AI bot execution.',
  enabled: true,
  isPrimaryBinance: true,
};

export const DEFAULT_PARTNER_REFERRALS_CONFIG: PartnerReferralsConfig = {
  links: [DEFAULT_BINANCE_PARTNER_LINK],
  updatedAtIso: '2026-12-14T00:00:00.000Z',
};

const VALID_CATEGORIES = new Set<PartnerReferralCategory>([
  'crypto_exchange',
  'stock_broker',
  'futures_desk',
  'tools',
]);

export function isSafePartnerHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (trimmed.length < 10 || trimmed.length > 400) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizePartnerReferralId(raw: string, fallbackIndex = 0): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return clean || `partner-${fallbackIndex + 1}`;
}

export function sanitizePartnerReferralLink(
  raw: Partial<PartnerReferralLink> | null | undefined,
  index = 0
): PartnerReferralLink | null {
  if (!raw || typeof raw !== 'object') return null;
  const platformName = String(raw.platformName || '').trim().slice(0, 60);
  const referralUrl = String(raw.referralUrl || '').trim().slice(0, 400);
  if (!platformName || !isSafePartnerHttpsUrl(referralUrl)) return null;

  const catRaw = String(raw.category || 'crypto_exchange').trim() as PartnerReferralCategory;
  const category: PartnerReferralCategory = VALID_CATEGORIES.has(catRaw)
    ? catRaw
    : 'crypto_exchange';

  const id = sanitizePartnerReferralId(String(raw.id || platformName), index);
  const isPrimaryBinance = id === 'binance-official' || Boolean(raw.isPrimaryBinance);

  return {
    id,
    platformName,
    category,
    referralUrl,
    referralCode: String(raw.referralCode || '').trim().slice(0, 48),
    rewardBadge:
      String(raw.rewardBadge || 'Official Partner Link').trim().slice(0, 60) ||
      'Official Partner Link',
    description: String(raw.description || '').trim().slice(0, 220),
    enabled: raw.enabled !== false,
    isPrimaryBinance,
  };
}

/**
 * Sanitizes a full PartnerReferralsConfig and guarantees the owner's primary
 * Binance referral link is always present first (never accidentally lost).
 */
export function sanitizePartnerReferralsConfig(
  raw: Partial<PartnerReferralsConfig> | null | undefined
): PartnerReferralsConfig {
  const seen = new Set<string>();
  const cleaned: PartnerReferralLink[] = [];

  if (Array.isArray(raw?.links)) {
    for (let i = 0; i < raw.links.length && cleaned.length < MAX_PARTNER_REFERRAL_LINKS; i += 1) {
      const item = sanitizePartnerReferralLink(raw.links[i], i);
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      cleaned.push(item);
    }
  }

  const hasBinance = cleaned.some(
    (l) => l.id === 'binance-official' || l.isPrimaryBinance
  );
  if (!hasBinance) {
    cleaned.unshift({ ...DEFAULT_BINANCE_PARTNER_LINK });
  }

  return {
    links: cleaned.slice(0, MAX_PARTNER_REFERRAL_LINKS),
    updatedAtIso:
      typeof raw?.updatedAtIso === 'string' && raw.updatedAtIso.length >= 10
        ? raw.updatedAtIso
        : new Date().toISOString(),
  };
}

export function validateNewPartnerLinkDraft(draft: {
  platformName: string;
  referralUrl: string;
  referralCode?: string;
  rewardBadge?: string;
  description?: string;
}): { valid: boolean; error?: string } {
  if (draft.platformName.trim().length < 2) {
    return { valid: false, error: 'Enter a platform name (e.g., Bybit, OKX, Delta Exchange, Zerodha).' };
  }
  if (!isSafePartnerHttpsUrl(draft.referralUrl)) {
    return { valid: false, error: 'Referral link must be a valid https:// URL.' };
  }
  return { valid: true };
}

export function resolveActiveBinanceReferral(config?: PartnerReferralsConfig | null): {
  url: string;
  code: string;
} {
  const primary = config?.links?.find(
    (l) => l.enabled && (l.id === 'binance-official' || l.isPrimaryBinance)
  );
  if (primary && isSafePartnerHttpsUrl(primary.referralUrl)) {
    return {
      url: primary.referralUrl,
      code: primary.referralCode || BINANCE_REFERRAL_CODE,
    };
  }
  return {
    url: BINANCE_REFERRAL_LINK,
    code: BINANCE_REFERRAL_CODE,
  };
}

export function loadStoredPartnerReferrals(): PartnerReferralsConfig {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_PARTNER_REFERRALS_CONFIG;
  }
  try {
    const raw = window.localStorage.getItem(PARTNER_REFERRALS_STORAGE_KEY);
    if (!raw) return DEFAULT_PARTNER_REFERRALS_CONFIG;
    return sanitizePartnerReferralsConfig(JSON.parse(raw) as Partial<PartnerReferralsConfig>);
  } catch {
    return DEFAULT_PARTNER_REFERRALS_CONFIG;
  }
}

export function saveStoredPartnerReferrals(config: PartnerReferralsConfig): PartnerReferralsConfig {
  const clean = sanitizePartnerReferralsConfig({
    ...config,
    updatedAtIso: new Date().toISOString(),
  });
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(PARTNER_REFERRALS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }
  return clean;
}
