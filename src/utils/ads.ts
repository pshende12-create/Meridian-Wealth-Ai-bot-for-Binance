import { APP_BRAND_NAME, isValidAdSenseClientId } from './subscription.ts';

export const GOOGLE_PUBLISHER_ID = 'pub-6979541537429632';
export const GOOGLE_ADSENSE_CLIENT_ID = `ca-${GOOGLE_PUBLISHER_ID}`;
export const GOOGLE_ADSENSE_CUSTOMER_ID = '717-424-3736';
export const GOOGLE_ADS_CUSTOMER_ID = '545-928-2071';
export const GOOGLE_ADS_TXT_CERT_AUTHORITY_ID = 'f08c47fec0942fa0';
export const GOOGLE_ADS_TXT_RECORD = `google.com, ${GOOGLE_PUBLISHER_ID}, DIRECT, ${GOOGLE_ADS_TXT_CERT_AUTHORITY_ID}`;

export const DEFAULT_APP_SHARE_URL =
  'https://ais-pre-dost7ktrhsdn7ri6uol7vw-1001760733869.asia-east1.run.app';

export interface OwnerPaidBannerConfig {
  enabled: boolean;
  badge: string;
  headline: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface DefaultCommunityShareAd {
  badge: string;
  headline: string;
  motivationalQuote: string;
  message: string;
  ctaLabel: string;
  shareText: string;
}

export const DEFAULT_COMMUNITY_SHARE_AD: DefaultCommunityShareAd = {
  badge: 'Investor Community Mission',
  headline: 'Empower Fellow Investors — Share Smarter Wealth Research Together',
  motivationalQuote:
    '“When one disciplined investor learns to spot quality opportunities and avoid traps, an entire family’s financial future transforms.”',
  message: `Help friends, colleagues, and your investor circle make calmer, data-backed decisions with ${APP_BRAND_NAME}. Share this app today so more everyday investors grow wealth with clarity instead of guesswork.`,
  ctaLabel: 'Share App with Community',
  shareText: `I use ${APP_BRAND_NAME} for verified multi-asset research, Strong Buy scans, and live market insights across global stocks, India NSE & crypto. Sharing it so our investor community can research smarter and build wealth with discipline:`,
};

export type AdDisplayResolution =
  | {
      mode: 'google_adsense';
      clientId: string;
      publisherId: string;
      slotId: string;
    }
  | {
      mode: 'owner_paid_banner';
      banner: OwnerPaidBannerConfig;
    }
  | {
      mode: 'default_community_share';
      ad: DefaultCommunityShareAd;
    };

export function resolveAdSenseClientId(envClient?: string): string {
  const trimmed = String(envClient || '').trim();
  if (isValidAdSenseClientId(trimmed)) {
    return trimmed;
  }
  return GOOGLE_ADSENSE_CLIENT_ID;
}

export function shouldLoadGoogleAdSenseScript(isPro: boolean): boolean {
  return !isPro;
}

export function isValidHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 300) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateOwnerPaidBanner(
  input: Partial<OwnerPaidBannerConfig>
): {
  valid: boolean;
  sanitized?: OwnerPaidBannerConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const enabled = Boolean(input.enabled);
  const badge = String(input.badge ?? '').trim();
  const headline = String(input.headline ?? '').trim();
  const message = String(input.message ?? '').trim();
  const ctaLabel = String(input.ctaLabel ?? '').trim();
  const ctaUrl = String(input.ctaUrl ?? '').trim();
  const imageUrl = String(input.imageUrl ?? '').trim();

  if (badge.length < 1 || badge.length > 40) {
    errors.push('Badge label must be between 1 and 40 characters.');
  }
  if (headline.length < 1 || headline.length > 120) {
    errors.push('Headline must be between 1 and 120 characters.');
  }
  if (message.length < 1 || message.length > 360) {
    errors.push('Banner message must be between 1 and 360 characters.');
  }
  if (ctaLabel.length < 1 || ctaLabel.length > 40) {
    errors.push('CTA button label must be between 1 and 40 characters.');
  }
  if (!isValidHttpsUrl(ctaUrl)) {
    errors.push('Destination URL must be a valid https:// link (max 300 chars).');
  }
  if (imageUrl && !isValidHttpsUrl(imageUrl)) {
    errors.push('Optional banner image URL must be a valid https:// link (max 300 chars).');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      enabled,
      badge,
      headline,
      message,
      ctaLabel,
      ctaUrl,
      imageUrl,
    },
  };
}

export function hasActiveOwnerPaidBanner(
  banner: OwnerPaidBannerConfig | null | undefined
): banner is OwnerPaidBannerConfig {
  if (!banner || !banner.enabled) return false;
  return validateOwnerPaidBanner(banner).valid;
}

export function resolveAdDisplayMode(params: {
  isPro: boolean;
  ownerBanner?: OwnerPaidBannerConfig | null;
  envClientId?: string;
  envSlotId?: string;
}): AdDisplayResolution {
  // Rule 1: Free users ONLY see Google AdSense ads (never owner paid-user banners)
  if (!params.isPro) {
    const clientId = resolveAdSenseClientId(params.envClientId);
    const rawSlot = String(params.envSlotId || '').trim();
    const slotId = /^\d{6,20}$/.test(rawSlot) ? rawSlot : '';
    return {
      mode: 'google_adsense',
      clientId,
      publisherId: clientId.replace(/^ca-/, ''),
      slotId,
    };
  }

  // Rule 2: Paid Pro users NEVER see Google AdSense ads — only Owner Paid Banner if set & enabled
  if (hasActiveOwnerPaidBanner(params.ownerBanner)) {
    return {
      mode: 'owner_paid_banner',
      banner: params.ownerBanner,
    };
  }

  // Rule 3: If Owner has not set a custom paid ad, display the default motivational investor-community share ad
  return {
    mode: 'default_community_share',
    ad: DEFAULT_COMMUNITY_SHARE_AD,
  };
}

export function buildCommunityShareLinks(shareUrl?: string): {
  appUrl: string;
  copyMessage: string;
  whatsappUrl: string;
  telegramUrl: string;
} {
  const cleanUrl =
    shareUrl && isValidHttpsUrl(shareUrl) ? shareUrl.trim() : DEFAULT_APP_SHARE_URL;
  const copyMessage = `${DEFAULT_COMMUNITY_SHARE_AD.shareText} ${cleanUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(copyMessage)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
    cleanUrl
  )}&text=${encodeURIComponent(DEFAULT_COMMUNITY_SHARE_AD.shareText)}`;

  return {
    appUrl: cleanUrl,
    copyMessage,
    whatsappUrl,
    telegramUrl,
  };
}
