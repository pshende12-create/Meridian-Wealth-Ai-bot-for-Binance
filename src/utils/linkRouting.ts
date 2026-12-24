import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from './referral';

export type ExternalLinkTarget = 'default_browser' | 'in_app' | 'ignore';

/**
 * Safely parses an http(s) URL string. Rejects javascript:, data:, mailto:, app://, or malformed URLs.
 */
function parseHttpUrl(rawUrl: string): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    return new URL(trimmed);
  } catch {
    return null;
  }
}

/**
 * Returns true ONLY for referral / open-account URLs that should launch in the user's default browser
 * (e.g. Binance referral & Mystery Box account signup links), and false for all market/exchange/news
 * research source links (including Binance spot market quote pages like binance.com/en/trade/BTC_USDT).
 */
export function isReferralAccountLink(rawUrl: string): boolean {
  const parsed = parseHttpUrl(rawUrl);
  if (!parsed) return false;

  const normalizedInput = parsed.href.toLowerCase();
  const normalizedBinanceReferral = BINANCE_REFERRAL_LINK.toLowerCase();
  if (normalizedInput === normalizedBinanceReferral) {
    return true;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  const refParam = (parsed.searchParams.get('ref') || '').trim();

  // Explicit app referral code anywhere in query params
  if (refParam && refParam.toUpperCase() === BINANCE_REFERRAL_CODE.toUpperCase()) {
    return true;
  }

  const isBinanceHost = host === 'binance.com' || host.endsWith('.binance.com');
  if (isBinanceHost) {
    if (
      path.includes('/referral') ||
      path.includes('/register') ||
      path.includes('/activity/referral') ||
      path.includes('/mystery-box') ||
      Boolean(refParam)
    ) {
      return true;
    }
    return false;
  }

  // Generic referral / partner account signup URLs
  if (/\/(referral|signup|register)(\/|$)/i.test(path) && Boolean(refParam)) {
    return true;
  }

  return false;
}

/**
 * Decides whether a clicked external link should open in the user's default browser (true)
 * or remain inside the app's InAppWebViewerModal (false).
 *
 * Rules:
 * - Explicit `data-external-browser="false"` always keeps the link in-app (source links).
 * - Explicit `data-external-browser="true"` always opens in the user's default browser (open account / referral CTAs).
 * - Otherwise, referral/open-account links open in the default browser and all source/research links stay in-app.
 */
export function shouldOpenInDefaultBrowser(
  rawUrl: string,
  explicitExternalAttr?: string | null
): boolean {
  const parsed = parseHttpUrl(rawUrl);
  if (!parsed) return false;

  if (explicitExternalAttr === 'false') return false;
  if (explicitExternalAttr === 'true') return true;

  return isReferralAccountLink(parsed.href);
}

/**
 * High-level link classifier used by the global click router.
 */
export function classifyExternalLink(
  rawUrl: string,
  explicitExternalAttr?: string | null
): ExternalLinkTarget {
  const parsed = parseHttpUrl(rawUrl);
  if (!parsed) return 'ignore';

  return shouldOpenInDefaultBrowser(parsed.href, explicitExternalAttr)
    ? 'default_browser'
    : 'in_app';
}
