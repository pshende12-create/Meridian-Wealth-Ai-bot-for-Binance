import { APP_ADMIN_EMAIL } from '../constants/admin.ts';
import {
  DEFAULT_USER_PROFILE,
  SEED_ACCOUNTS,
  SEED_ALERTS,
  SEED_AUDIT_LOGS,
  SEED_EXPENSES,
  SEED_HOLDINGS,
  SEED_NOTIFICATIONS,
} from '../data/seedData.ts';
import type {
  AuditLog,
  CountryCode,
  CurrencyAccount,
  CurrencyCode,
  Expense,
  Holding,
  MarketAlert,
  MarketNotification,
  UserProfile,
} from '../types.ts';

export interface WorkspaceDataBundle {
  profile: UserProfile;
  accounts: CurrencyAccount[];
  holdings: Holding[];
  expenses: Expense[];
  alerts: MarketAlert[];
  auditLogs: AuditLog[];
  notifications: MarketNotification[];
}

export const ADMIN_DEMO_DATA_STORAGE_KEY = 'smart_invest_admin_demo_mode_v1';

/**
 * Returns true ONLY for the app owner admin account (or explicit admin preview query).
 * Regular worldwide users must NEVER be treated as admin and must NEVER see dummy seed data.
 */
export function isAppAdminAccount(
  email?: string | null,
  allowOwnerPreview = false
): boolean {
  if (allowOwnerPreview) return true;
  if (!email || typeof email !== 'string') return false;
  return email.trim().toLowerCase() === APP_ADMIN_EMAIL.toLowerCase();
}

/**
 * Loads the admin-only demo data toggle preference (always false for non-admins).
 */
export function loadAdminDemoDataEnabled(isAdmin: boolean): boolean {
  if (!isAdmin) return false;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(ADMIN_DEMO_DATA_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveAdminDemoDataEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_DEMO_DATA_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Builds an empty, clean worldwide user workspace (zero dummy data) for regular users,
 * or optionally returns the sample preview portfolio strictly when `isAdmin && includeDemoData`.
 */
export function buildInitialWorkspaceBundle(params: {
  isAdmin: boolean;
  includeAdminDemoData?: boolean;
  displayName?: string | null;
  preferredCountry: CountryCode;
  baseCurrency: CurrencyCode;
}): WorkspaceDataBundle {
  const {
    isAdmin,
    includeAdminDemoData = false,
    displayName,
    preferredCountry,
    baseCurrency,
  } = params;

  const cleanName =
    (displayName && displayName.trim()) ||
    (isAdmin ? 'Admin Preview' : 'Global Investor');

  const baseProfile: UserProfile = {
    ...DEFAULT_USER_PROFILE,
    displayName: cleanName.slice(0, 80),
    preferredCountry,
    baseCurrency,
  };

  if (isAdmin && includeAdminDemoData) {
    return {
      profile: baseProfile,
      accounts: SEED_ACCOUNTS,
      holdings: SEED_HOLDINGS,
      expenses: SEED_EXPENSES,
      alerts: SEED_ALERTS,
      auditLogs: SEED_AUDIT_LOGS,
      notifications: SEED_NOTIFICATIONS,
    };
  }

  return {
    profile: baseProfile,
    accounts: [],
    holdings: [],
    expenses: [],
    alerts: [],
    auditLogs: [],
    notifications: [],
  };
}
