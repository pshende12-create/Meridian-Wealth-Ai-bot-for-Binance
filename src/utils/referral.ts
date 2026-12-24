export const BINANCE_REFERRAL_LINK =
  'https://www.binance.com/referral/earn-together/refer2earn-usdc/claim?hl=en-IN&ref=GRO_28502_B1NQZ&utm_source=referral_entrance';

export const BINANCE_REFERRAL_CODE = 'GRO_28502_B1NQZ';

export const APP_SHARED_DOWNLOAD_URL =
  'https://ais-pre-dost7ktrhsdn7ri6uol7vw-1001760733869.asia-east1.run.app';

/**
 * Resolves the best public App Launch / PWA Install URL for QR codes & PDF links.
 * Uses the current custom origin when deployed externally, and falls back to the
 * canonical shared app URL when running locally or on a private dev origin.
 */
export function resolveAppDownloadUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    const isLocalOrDev =
      origin.includes('localhost') ||
      origin.includes('127.0.0.1') ||
      origin.includes('ais-dev-');
    if (!isLocalOrDev && origin.startsWith('https://')) {
      return origin;
    }
  }
  return APP_SHARED_DOWNLOAD_URL;
}
