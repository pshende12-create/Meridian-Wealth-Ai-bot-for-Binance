import {
  DEFAULT_ADMIN_BOT_PRICING,
  resolveAdminPricing,
  type AdminBotPricingConfig,
} from './binanceBotBilling.ts';

export type RealBotAllowlistMode = 'free' | 'custom';

export interface RealBotAllowlistEntry {
  email: string;
  label: string;
  mode: RealBotAllowlistMode;
  weeklyBaseUsd: number;
  weeklyBaseUsdt: number;
  profitSharePct: number;
  active: boolean;
  addedAtIso: string;
  updatedAtIso: string;
  updatedBy: string;
}

export interface RealBotTrialRecord {
  email: string;
  trialStartedAtIso: string;
  trialEndsAtIso: string;
}

export type RealBotAccessRole =
  | 'admin'
  | 'allowlisted_free'
  | 'allowlisted_custom'
  | 'standard';

export type RealBotPromoPhase = 'none' | 'trial_countdown' | 'expired_locked';

export interface RealBotSelfAccessState {
  email: string | null;
  role: RealBotAccessRole;
  freeForever: boolean;
  allowlisted: boolean;
  grantLabel: string | null;
  effectivePricing: AdminBotPricingConfig;
  trialStartedAtIso: string | null;
  trialEndsAtIso: string | null;
  daysRemainingInTrial: number;
  trialExpired: boolean;
  shouldPromoteRealBot: boolean;
  promoPhase: RealBotPromoPhase;
}

export const REAL_BOT_PROMO_COOLDOWN_HOURS = 24;
const EMAIL_RE = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
const MS_PER_DAY = 86_400_000;

export function normalizeAllowlistEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isValidAllowlistEmail(raw: unknown): boolean {
  const clean = normalizeAllowlistEmail(raw);
  return clean.length >= 5 && clean.length <= 160 && EMAIL_RE.test(clean);
}

export function sanitizeAllowlistEntry(
  input: Partial<RealBotAllowlistEntry>,
  updatedBy: string,
  nowIso = new Date().toISOString(),
  existingAddedAtIso?: string
): { valid: boolean; error?: string; entry?: RealBotAllowlistEntry } {
  const email = normalizeAllowlistEmail(input.email);
  if (!isValidAllowlistEmail(email)) {
    return { valid: false, error: 'Enter a valid email address.' };
  }

  const mode: RealBotAllowlistMode = input.mode === 'custom' ? 'custom' : 'free';
  const rawUsd = mode === 'free' ? 0 : Number(input.weeklyBaseUsd ?? 0);
  const rawUsdt = mode === 'free' ? 0 : Number(input.weeklyBaseUsdt ?? rawUsd);
  const rawPct = mode === 'free' ? 0 : Number(input.profitSharePct ?? 0);

  if (!Number.isFinite(rawUsd) || rawUsd < 0 || rawUsd > 500) {
    return { valid: false, error: 'Weekly USD fee must be between $0 and $500.' };
  }
  if (!Number.isFinite(rawUsdt) || rawUsdt < 0 || rawUsdt > 500) {
    return { valid: false, error: 'Weekly USDT fee must be between 0 and 500.' };
  }
  if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 50) {
    return { valid: false, error: 'Profit share % must be between 0% and 50%.' };
  }

  const label = typeof input.label === 'string' ? input.label.trim().slice(0, 80) : '';
  const active = input.active !== false;

  return {
    valid: true,
    entry: {
      email,
      label,
      mode,
      weeklyBaseUsd: Number(rawUsd.toFixed(2)),
      weeklyBaseUsdt: Number(rawUsdt.toFixed(2)),
      profitSharePct: Number(rawPct.toFixed(1)),
      active,
      addedAtIso: existingAddedAtIso || input.addedAtIso || nowIso,
      updatedAtIso: nowIso,
      updatedBy: String(updatedBy || 'admin').slice(0, 160),
    },
  };
}

export function formatAllowlistPlanLabel(entry: Pick<RealBotAllowlistEntry, 'mode' | 'weeklyBaseUsd' | 'weeklyBaseUsdt' | 'profitSharePct'>): string {
  if (entry.mode === 'free' || (entry.weeklyBaseUsd === 0 && entry.weeklyBaseUsdt === 0 && entry.profitSharePct === 0)) {
    return 'Free ($0/wk · 0% Profit Share)';
  }
  const feePart = entry.weeklyBaseUsd > 0 ? `$${entry.weeklyBaseUsd}/wk` : '$0/wk';
  const sharePart = entry.profitSharePct > 0 ? `${entry.profitSharePct}% Profit Share` : '0% Profit Share';
  return `${feePart} + ${sharePart}`;
}

export function resolveRealBotEffectiveAccess(params: {
  email?: string | null;
  isAdmin: boolean;
  allowlistEntry?: RealBotAllowlistEntry | null;
  globalPricing?: Partial<AdminBotPricingConfig> | null;
  trialRecord?: RealBotTrialRecord | null;
  nowMs?: number;
}): RealBotSelfAccessState {
  const nowMs = params.nowMs ?? Date.now();
  const cleanEmail = normalizeAllowlistEmail(params.email) || null;
  const globalPricing = resolveAdminPricing(params.globalPricing ?? DEFAULT_ADMIN_BOT_PRICING);

  const zeroPricing: AdminBotPricingConfig = {
    ...globalPricing,
    weeklyBaseUsd: 0,
    weeklyBaseUsdt: 0,
    profitFuelRatePct: 0,
    minFuelBalance: 0,
  };

  // 1. App Owner Admin always has permanent free access ($0/wk · 0% Profit Share)
  if (params.isAdmin) {
    return {
      email: cleanEmail,
      role: 'admin',
      freeForever: true,
      allowlisted: true,
      grantLabel: 'Admin Access · Free ($0/wk · 0% Profit Share)',
      effectivePricing: zeroPricing,
      trialStartedAtIso: null,
      trialEndsAtIso: null,
      daysRemainingInTrial: 0,
      trialExpired: false,
      shouldPromoteRealBot: false,
      promoPhase: 'none',
    };
  }

  // 2. Admin-Allowlisted account (Free or editable Custom optional fee / profit share %)
  const grant = params.allowlistEntry;
  if (grant && grant.active) {
    const isEffectivelyFree =
      grant.mode === 'free' ||
      (grant.weeklyBaseUsd === 0 && grant.weeklyBaseUsdt === 0 && grant.profitSharePct === 0);
    const effectivePricing: AdminBotPricingConfig = isEffectivelyFree
      ? zeroPricing
      : {
          ...globalPricing,
          weeklyBaseUsd: grant.weeklyBaseUsd,
          weeklyBaseUsdt: grant.weeklyBaseUsdt,
          profitFuelRatePct: grant.profitSharePct,
          minFuelBalance: grant.profitSharePct > 0 ? globalPricing.minFuelBalance : 0,
        };
    return {
      email: cleanEmail,
      role: isEffectivelyFree ? 'allowlisted_free' : 'allowlisted_custom',
      freeForever: isEffectivelyFree,
      allowlisted: true,
      grantLabel: `${grant.label ? `${grant.label} · ` : 'Admin Allowed · '}${formatAllowlistPlanLabel(grant)}`,
      effectivePricing,
      trialStartedAtIso: null,
      trialEndsAtIso: null,
      daysRemainingInTrial: 0,
      trialExpired: false,
      shouldPromoteRealBot: false,
      promoPhase: 'none',
    };
  }

  // 3. Regular worldwide user — 15-day free period then recurring in-app Real Bot promotions
  const trialStartMs = params.trialRecord?.trialStartedAtIso
    ? Date.parse(params.trialRecord.trialStartedAtIso)
    : NaN;
  const trialEndMs = params.trialRecord?.trialEndsAtIso
    ? Date.parse(params.trialRecord.trialEndsAtIso)
    : NaN;

  if (Number.isFinite(trialStartMs) && Number.isFinite(trialEndMs)) {
    const remainingMs = trialEndMs - nowMs;
    const daysRemainingInTrial = Math.max(0, Math.ceil(remainingMs / MS_PER_DAY));
    const trialExpired = remainingMs <= 0;
    const promoPhase: RealBotPromoPhase = trialExpired
      ? 'expired_locked'
      : daysRemainingInTrial <= 4
        ? 'trial_countdown'
        : 'none';
    return {
      email: cleanEmail,
      role: 'standard',
      freeForever: false,
      allowlisted: false,
      grantLabel: null,
      effectivePricing: globalPricing,
      trialStartedAtIso: params.trialRecord!.trialStartedAtIso,
      trialEndsAtIso: params.trialRecord!.trialEndsAtIso,
      daysRemainingInTrial,
      trialExpired,
      shouldPromoteRealBot: promoPhase !== 'none',
      promoPhase,
    };
  }

  return {
    email: cleanEmail,
    role: 'standard',
    freeForever: false,
    allowlisted: false,
    grantLabel: null,
    effectivePricing: globalPricing,
    trialStartedAtIso: null,
    trialEndsAtIso: null,
    daysRemainingInTrial: globalPricing.trialDays,
    trialExpired: false,
    shouldPromoteRealBot: false,
    promoPhase: 'none',
  };
}

export function shouldShowRecurringPromoModal(params: {
  access: RealBotSelfAccessState | null;
  lastDismissedAtMs: number;
  cooldownHours?: number;
  nowMs?: number;
}): boolean {
  const { access, lastDismissedAtMs } = params;
  if (!access) return false;
  if (access.role !== 'standard') return false;
  if (!access.trialExpired && access.promoPhase !== 'trial_countdown') return false;
  // During final countdown days, remind less frequently (every 48h); after expiry remind every 24h
  const effectiveCooldownHours =
    params.cooldownHours ?? (access.trialExpired ? REAL_BOT_PROMO_COOLDOWN_HOURS : 48);
  const nowMs = params.nowMs ?? Date.now();
  if (!lastDismissedAtMs || lastDismissedAtMs <= 0) return true;
  return nowMs - lastDismissedAtMs >= effectiveCooldownHours * 3_600_000;
}

/**
 * Result-Visible, Signal-Gated post-trial lock:
 * - Admin & Admin-allowlisted Free/Custom accounts: ALWAYS unlocked (false)
 * - Standard users during 15-day free trial: unlocked (false)
 * - Standard users after 15-day free trial expires: live signals & Gems blanketed (true)
 *   while Win Rate, ROI%, and closed trade results remain visible for trust.
 */
export function shouldGateLiveSignalsAndGems(
  access: RealBotSelfAccessState | null | undefined,
  isAdmin: boolean
): boolean {
  if (isAdmin) return false;
  if (!access) return false;
  if (access.role !== 'standard' || access.freeForever) return false;
  return Boolean(access.trialExpired);
}
