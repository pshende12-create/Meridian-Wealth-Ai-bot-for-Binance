/**
 * User-to-User Referral & Free Pro Days Rewards Engine
 *
 * Every user gets a deterministic, memorable referral code (`SI-XXXXXX`) and
 * shareable app invite URL (`?ref=SI-XXXXXX`).
 *
 * Reward policy:
 *  - +7 Free Pro Days for every verified friend signup (capped at 365 days/year).
 *  - +3 Welcome Bonus Pro Days for the invited friend when they apply a valid referral code.
 *  - Self-referrals are strictly blocked.
 *  - 4 Growth Tiers: Starter (0), Ambassador (3+), VIP Partner (10+), Founding Legend (25+).
 */

export const REFERRAL_STORAGE_PREFIX = 'smart_ai_user_referral_v1:';
export const PENDING_REFERRAL_CODE_KEY = 'smart_ai_pending_ref_code_v1';
export const PRO_DAYS_PER_SIGNUP = 7;
export const INVITED_WELCOME_BONUS_DAYS = 3;
export const MAX_REWARD_DAYS_PER_YEAR = 365;

export interface ReferralTier {
  id: 'starter' | 'ambassador' | 'vip_partner' | 'legend';
  label: string;
  minQualifiedSignups: number;
  bonusPerInviteDays: number;
  badgeColor: string;
  nextMilestone: number | null;
}

export interface UserReferralRecord {
  userId: string;
  referralCode: string;
  referredByCode: string;
  totalInvitesSent: number;
  qualifiedSignups: number;
  rewardProDaysEarned: number;
  rewardProDaysRedeemed: number;
  updatedAtIso: string;
}

export const REFERRAL_TIERS: ReferralTier[] = [
  {
    id: 'starter',
    label: 'Starter Referrer',
    minQualifiedSignups: 0,
    bonusPerInviteDays: 7,
    badgeColor: 'slate',
    nextMilestone: 3,
  },
  {
    id: 'ambassador',
    label: 'Growth Ambassador',
    minQualifiedSignups: 3,
    bonusPerInviteDays: 10,
    badgeColor: 'emerald',
    nextMilestone: 10,
  },
  {
    id: 'vip_partner',
    label: 'VIP Quant Partner',
    minQualifiedSignups: 10,
    bonusPerInviteDays: 14,
    badgeColor: 'amber',
    nextMilestone: 25,
  },
  {
    id: 'legend',
    label: 'Founding Legend',
    minQualifiedSignups: 25,
    bonusPerInviteDays: 21,
    badgeColor: 'violet',
    nextMilestone: null,
  },
];

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Deterministically derives a clean 6-char referral code `SI-XXXXXX` from any userId.
 */
export function deriveUserReferralCode(uid?: string | null): string {
  const clean = (uid || 'guest-default').trim();
  let h1 = fnv1a32(`smart-invest-ref:${clean}`);
  let h2 = fnv1a32(`smart-invest-ref-salt2:${clean}`);
  let chars = '';
  for (let i = 0; i < 6; i += 1) {
    const val = i < 3 ? h1 : h2;
    chars += CODE_ALPHABET[val % CODE_ALPHABET.length];
    if (i < 3) h1 = Math.floor(h1 / CODE_ALPHABET.length) ^ (i * 31);
    else h2 = Math.floor(h2 / CODE_ALPHABET.length) ^ (i * 17);
  }
  return `SI-${chars}`;
}

export function isValidReferralCode(code: string): boolean {
  return /^SI-[A-Z0-9]{6,10}$/.test(code.trim().toUpperCase());
}

export function normalizeReferralCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
}

export function getReferralTier(qualifiedSignups: number): ReferralTier {
  const count = Math.max(0, Math.floor(qualifiedSignups));
  let current = REFERRAL_TIERS[0];
  for (const tier of REFERRAL_TIERS) {
    if (count >= tier.minQualifiedSignups) current = tier;
  }
  return current;
}

export function computeRewardProDays(qualifiedSignups: number, hasReferredByBonus = false): number {
  const count = Math.max(0, Math.floor(qualifiedSignups));
  const raw = count * PRO_DAYS_PER_SIGNUP + (hasReferredByBonus ? INVITED_WELCOME_BONUS_DAYS : 0);
  return Math.min(MAX_REWARD_DAYS_PER_YEAR, raw);
}

export function buildPersonalReferralLink(baseUrl: string, referralCode: string): string {
  const cleanBase = (baseUrl || 'https://smartinvestment.app').replace(/\/+$/, '');
  const code = normalizeReferralCode(referralCode);
  return `${cleanBase}/?ref=${encodeURIComponent(code)}`;
}

export function extractReferralCodeFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('ref') || params.get('referral') || '';
    const norm = normalizeReferralCode(raw);
    return isValidReferralCode(norm) ? norm : null;
  } catch {
    return null;
  }
}

export function applyReferralCodeToRecord(
  record: UserReferralRecord,
  candidateCode: string
): { ok: boolean; record: UserReferralRecord; message: string } {
  const norm = normalizeReferralCode(candidateCode);
  if (!isValidReferralCode(norm)) {
    return {
      ok: false,
      record,
      message: 'Enter a valid referral code in the format SI-XXXXXX.',
    };
  }
  if (norm === record.referralCode) {
    return {
      ok: false,
      record,
      message: 'You cannot apply your own referral code.',
    };
  }
  if (record.referredByCode) {
    return {
      ok: false,
      record,
      message: `Referral code ${record.referredByCode} is already linked to your account.`,
    };
  }
  const updated: UserReferralRecord = {
    ...record,
    referredByCode: norm,
    rewardProDaysEarned: computeRewardProDays(record.qualifiedSignups, true),
    updatedAtIso: new Date().toISOString(),
  };
  return {
    ok: true,
    record: updated,
    message: `Referral code ${norm} applied! +${INVITED_WELCOME_BONUS_DAYS} Free Pro Welcome Days unlocked.`,
  };
}

export function createDefaultReferralRecord(uid?: string | null): UserReferralRecord {
  const key = (uid || '').trim() || 'guest';
  return {
    userId: key,
    referralCode: deriveUserReferralCode(key),
    referredByCode: '',
    totalInvitesSent: 0,
    qualifiedSignups: 0,
    rewardProDaysEarned: 0,
    rewardProDaysRedeemed: 0,
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadLocalReferralRecord(uid?: string | null): UserReferralRecord {
  const fallback = createDefaultReferralRecord(uid);
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(`${REFERRAL_STORAGE_PREFIX}${fallback.userId}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserReferralRecord>;
    return {
      ...fallback,
      referralCode: isValidReferralCode(String(parsed.referralCode || ''))
        ? normalizeReferralCode(String(parsed.referralCode))
        : fallback.referralCode,
      referredByCode: isValidReferralCode(String(parsed.referredByCode || ''))
        ? normalizeReferralCode(String(parsed.referredByCode))
        : '',
      totalInvitesSent: Math.max(0, Math.min(10000, Math.floor(Number(parsed.totalInvitesSent) || 0))),
      qualifiedSignups: Math.max(0, Math.min(10000, Math.floor(Number(parsed.qualifiedSignups) || 0))),
      rewardProDaysEarned: Math.max(
        0,
        Math.min(MAX_REWARD_DAYS_PER_YEAR, Math.floor(Number(parsed.rewardProDaysEarned) || 0))
      ),
      rewardProDaysRedeemed: Math.max(
        0,
        Math.min(MAX_REWARD_DAYS_PER_YEAR, Math.floor(Number(parsed.rewardProDaysRedeemed) || 0))
      ),
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveLocalReferralRecord(record: UserReferralRecord): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      `${REFERRAL_STORAGE_PREFIX}${record.userId}`,
      JSON.stringify(record)
    );
  } catch {
    // Ignore storage quota errors
  }
}
