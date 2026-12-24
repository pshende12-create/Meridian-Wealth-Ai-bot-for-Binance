import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from './referral.ts';

/**
 * Official Binance December Referral Tournament Campaign (Time-Gated)
 *
 * Activity Window: 1 Dec 2026 00:00:00 UTC -> 31 Dec 2026 23:59:59 UTC
 * STRICT EXPIRY RULE:
 *   Once the offer ends (past Dec 31, 2026 23:59:59 UTC) OR if Admin manually
 *   stops the campaign early, `isBinanceDecemberPromoActive()` immediately
 *   returns `false` — hiding all December promo cards/share buttons and
 *   reverting default onboarding QR/links back to the permanent Refer2Earn link.
 */
export const BINANCE_DEC_PROMO_URL =
  'https://www.binance.com/activity/trading-competition/dec-referral-tournament-official?ref=18377779&utm_medium=web_share_copy';

export const BINANCE_DEC_PROMO_CODE = '18377779';

export const BINANCE_DEC_PROMO_START_ISO = '2026-12-01T00:00:00.000Z';
export const BINANCE_DEC_PROMO_END_ISO = '2026-12-31T23:59:59.999Z';

export const BINANCE_DEC_PROMO_MANUAL_STOP_KEY =
  'smart_ai_binance_dec_2026_promo_stopped_v1';

export interface BinanceDecemberPromoStatus {
  active: boolean;
  expiredByDate: boolean;
  manuallyStopped: boolean;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
  remainingMinutes: number;
  countdownLabel: string;
  expiresLabel: string;
  url: string;
  code: string;
}

export interface ActiveBinanceOnboardingOffer {
  isDecemberPromo: boolean;
  url: string;
  code: string;
  badgeEn: string;
  badgeHi: string;
  titleEn: string;
  titleHi: string;
}

export function loadDecemberPromoManualStopped(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(BINANCE_DEC_PROMO_MANUAL_STOP_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveDecemberPromoManualStopped(stopped: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (stopped) {
      window.localStorage.setItem(BINANCE_DEC_PROMO_MANUAL_STOP_KEY, 'true');
    } else {
      window.localStorage.removeItem(BINANCE_DEC_PROMO_MANUAL_STOP_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function isBinanceDecemberPromoActive(
  nowMs: number = Date.now(),
  manuallyStopped: boolean = loadDecemberPromoManualStopped()
): boolean {
  if (manuallyStopped) return false;
  const startMs = Date.parse(BINANCE_DEC_PROMO_START_ISO);
  const endMs = Date.parse(BINANCE_DEC_PROMO_END_ISO);
  return Number.isFinite(nowMs) && nowMs >= startMs && nowMs <= endMs;
}

export function getBinanceDecemberPromoStatus(
  nowMs: number = Date.now(),
  manuallyStopped: boolean = loadDecemberPromoManualStopped()
): BinanceDecemberPromoStatus {
  const startMs = Date.parse(BINANCE_DEC_PROMO_START_ISO);
  const endMs = Date.parse(BINANCE_DEC_PROMO_END_ISO);
  const expiredByDate = !Number.isFinite(nowMs) || nowMs < startMs || nowMs > endMs;
  const active = !manuallyStopped && !expiredByDate;
  const remainingMs = active ? Math.max(0, endMs - nowMs) : 0;

  const totalMinutes = Math.floor(remainingMs / 60000);
  const remainingDays = Math.floor(totalMinutes / (60 * 24));
  const remainingHours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const remainingMinutes = totalMinutes % 60;

  const countdownLabel = active
    ? remainingDays > 0
      ? `${remainingDays}d ${remainingHours}h left`
      : `${remainingHours}h ${remainingMinutes}m left`
    : 'Offer Ended';

  return {
    active,
    expiredByDate,
    manuallyStopped,
    remainingMs,
    remainingDays,
    remainingHours,
    remainingMinutes,
    countdownLabel,
    expiresLabel: '31 Dec 2026, 23:59 UTC',
    url: BINANCE_DEC_PROMO_URL,
    code: BINANCE_DEC_PROMO_CODE,
  };
}

/**
 * Returns the active December Referral Tournament offer ONLY while the campaign
 * is live; automatically falls back to the permanent Refer2Earn link once the
 * December offer closes.
 */
export function getActiveBinanceOnboardingOffer(
  nowMs: number = Date.now(),
  manuallyStopped: boolean = loadDecemberPromoManualStopped()
): ActiveBinanceOnboardingOffer {
  if (isBinanceDecemberPromoActive(nowMs, manuallyStopped)) {
    return {
      isDecemberPromo: true,
      url: BINANCE_DEC_PROMO_URL,
      code: BINANCE_DEC_PROMO_CODE,
      badgeEn: 'December Referral Tournament · Limited Time',
      badgeHi: 'Binance December Offer · Limited Time',
      titleEn: 'Join Binance December Referral Tournament & Unlock USDC Rewards',
      titleHi: 'Binance December Offer Join Karein — Naya Account Kholein & USDC Rewards Paayein',
    };
  }

  return {
    isDecemberPromo: false,
    url: BINANCE_REFERRAL_LINK,
    code: BINANCE_REFERRAL_CODE,
    badgeEn: 'Official Binance Partner · Refer2Earn',
    badgeHi: 'Official Binance Partner · Refer2Earn',
    titleEn: 'Create a New Binance Account — Refer2Earn USDC Benefits',
    titleHi: 'Naya Binance Account Kholein & Refer2Earn USDC Paayein',
  };
}

/**
 * Builds a ready-to-share motivational invite message with link + referral code.
 * Returns `null` once the December offer has ended so expired links are NEVER shared.
 */
export function buildBinanceDecemberShareMessage(
  lang: 'hi' | 'en' = 'hi',
  nowMs: number = Date.now(),
  manuallyStopped: boolean = loadDecemberPromoManualStopped()
): string | null {
  if (!isBinanceDecemberPromoActive(nowMs, manuallyStopped)) {
    return null;
  }

  if (lang === 'en') {
    return [
      'Binance December Referral Tournament is LIVE (Ends 31 Dec 2026)!',
      '',
      'Start your crypto journey on the world’s #1 liquidity exchange and unlock December newcomer USDC rewards + automated AI Spot & Futures Bot trading (Withdrawals OFF):',
      '',
      '1) Register via Official Link:',
      BINANCE_DEC_PROMO_URL,
      `2) Referral Code: ${BINANCE_DEC_PROMO_CODE}`,
      '3) Complete quick KYC, deposit $30+ (zero-fee P2P) & make your first Spot/Convert trade to claim rewards!',
      '',
      'Limited-time December offer — join before 31 Dec 2026!',
    ].join('\n');
  }

  return [
    'Binance December Referral Tournament LIVE hai (Last Date: 31 Dec 2026)!',
    '',
    'Duniya ke #1 crypto exchange Binance par apna naya account kholein, December newcomer USDC rewards unlock karein aur Smart AI Bot se safe automated Spot/Futures trading shuru karein (Withdrawals OFF):',
    '',
    '1) Official Registration Link:',
    BINANCE_DEC_PROMO_URL,
    `2) Referral Code: ${BINANCE_DEC_PROMO_CODE}`,
    '3) Fast KYC complete karein, $30+ deposit karein (0% fee P2P) aur pehla Spot/Convert trade karke December rewards claim karein!',
    '',
    'Limited-time December offer — 31 Dec 2026 se pehle zaroor join karein!',
  ].join('\n');
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildTelegramShareUrl(url: string, message: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(message)}`;
}
