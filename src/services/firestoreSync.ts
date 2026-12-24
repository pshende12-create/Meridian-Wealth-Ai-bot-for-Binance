import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../firebase';
import type {
  AuditLog,
  CurrencyAccount,
  Expense,
  Holding,
  MarketAlert,
  UserProfile,
} from '../types';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
}

export async function loadOrBootstrapUserWorkspace(
  uid: string,
  displayName: string,
  seed: {
    profile: UserProfile;
    accounts: CurrencyAccount[];
    holdings: Holding[];
    expenses: Expense[];
    alerts: MarketAlert[];
    auditLogs: AuditLog[];
  }
) {
  const userDocPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      return {
        profile: {
          ...seed.profile,
          displayName: (displayName || seed.profile.displayName).slice(0, 80),
        },
        accounts: seed.accounts,
        holdings: seed.holdings,
        expenses: seed.expenses,
        alerts: seed.alerts,
        auditLogs: seed.auditLogs,
      };
    }
    handleFirestoreError(err, OperationType.GET, userDocPath);
  }

  if (!snap.exists()) {
    // Create parent profile first so Master Gate parentUserExists(uid) passes
    try {
      await setDoc(userRef, {
        userId: uid,
        displayName: (displayName || seed.profile.displayName).slice(0, 80),
        baseCurrency: seed.profile.baseCurrency,
        preferredCountry: seed.profile.preferredCountry,
        strategyProfile: seed.profile.strategyProfile,
        mfaEnabled: seed.profile.mfaEnabled,
        mfaThresholdUsd: seed.profile.mfaThresholdUsd,
        biometricEnabled: seed.profile.biometricEnabled,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        return {
          profile: {
            ...seed.profile,
            userId: uid,
            displayName: (displayName || seed.profile.displayName).slice(0, 80),
          },
          accounts: seed.accounts,
          holdings: seed.holdings,
          expenses: seed.expenses,
          alerts: seed.alerts,
          auditLogs: seed.auditLogs,
        };
      }
      handleFirestoreError(err, OperationType.CREATE, userDocPath);
    }

    const batch = writeBatch(db);
    for (const acc of seed.accounts) {
      const ref = doc(db, 'users', uid, 'accounts', sanitizeId(acc.id));
      batch.set(ref, {
        userId: uid,
        currency: acc.currency,
        label: acc.label.slice(0, 80),
        institution: acc.institution.slice(0, 80),
        balance: acc.balance,
        apy: acc.apy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const h of seed.holdings) {
      const ref = doc(db, 'users', uid, 'holdings', sanitizeId(h.id));
      batch.set(ref, {
        userId: uid,
        symbol: h.symbol.toUpperCase().slice(0, 16),
        name: h.name.slice(0, 80),
        assetClass: h.assetClass,
        exchange: h.exchange.slice(0, 40),
        currency: h.currency,
        quantity: h.quantity,
        avgBuyPrice: h.avgBuyPrice,
        currentPrice: h.currentPrice,
        change24h: h.change24h,
        volatility: h.volatility,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const e of seed.expenses) {
      const ref = doc(db, 'users', uid, 'expenses', sanitizeId(e.id));
      batch.set(ref, {
        userId: uid,
        merchant: e.merchant.slice(0, 80),
        category: e.category,
        type: e.type,
        amount: e.amount,
        currency: e.currency,
        date: e.date,
        automated: e.automated,
        notes: (e.notes ?? '').slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const a of seed.alerts) {
      const ref = doc(db, 'users', uid, 'alerts', sanitizeId(a.id));
      batch.set(ref, {
        userId: uid,
        symbol: a.symbol.toUpperCase().slice(0, 16),
        assetName: a.assetName.slice(0, 80),
        condition: a.condition,
        targetPrice: a.targetPrice,
        currentPrice: a.currentPrice,
        active: a.active,
        triggered: a.triggered,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const log of seed.auditLogs) {
      const ref = doc(db, 'users', uid, 'auditLogs', sanitizeId(log.id));
      batch.set(ref, {
        userId: uid,
        action: log.action.slice(0, 60),
        summary: log.summary.slice(0, 240),
        mfaVerified: log.mfaVerified,
        status: log.status,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      if (!isFirestoreOfflineError(err)) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/*`);
      }
    }

    return {
      profile: {
        ...seed.profile,
        userId: uid,
        displayName: (displayName || seed.profile.displayName).slice(0, 80),
      },
      accounts: seed.accounts,
      holdings: seed.holdings,
      expenses: seed.expenses,
      alerts: seed.alerts,
      auditLogs: seed.auditLogs,
    };
  }

  const profileData = snap.data();
  const profile: UserProfile = {
    userId: uid,
    displayName: String(profileData.displayName || displayName || 'Investor'),
    baseCurrency: profileData.baseCurrency || seed.profile.baseCurrency || 'USD',
    preferredCountry: profileData.preferredCountry || seed.profile.preferredCountry || 'GLOBAL',
    strategyProfile: profileData.strategyProfile || 'global_alpha',
    mfaEnabled: Boolean(profileData.mfaEnabled),
    mfaThresholdUsd: Number(profileData.mfaThresholdUsd ?? 250),
    biometricEnabled: Boolean(profileData.biometricEnabled),
  };

  const loadSub = async <T,>(sub: string, mapper: (id: string, d: Record<string, unknown>) => T): Promise<T[]> => {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, 'users', uid, sub), where('userId', '==', uid));
      const res = await getDocs(q);
      return res.docs.map((docSnap) => mapper(docSnap.id, docSnap.data() as Record<string, unknown>));
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        return [];
      }
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [accounts, holdings, expenses, alerts, auditLogs] = await Promise.all([
    loadSub<CurrencyAccount>('accounts', (id, d) => ({
      id,
      currency: d.currency as CurrencyAccount['currency'],
      label: String(d.label),
      institution: String(d.institution),
      balance: Number(d.balance),
      apy: Number(d.apy),
    })),
    loadSub<Holding>('holdings', (id, d) => ({
      id,
      symbol: String(d.symbol),
      name: String(d.name),
      assetClass: d.assetClass as Holding['assetClass'],
      exchange: String(d.exchange),
      currency: d.currency as Holding['currency'],
      quantity: Number(d.quantity),
      avgBuyPrice: Number(d.avgBuyPrice),
      currentPrice: Number(d.currentPrice),
      change24h: Number(d.change24h),
      volatility: Number(d.volatility),
    })),
    loadSub<Expense>('expenses', (id, d) => ({
      id,
      merchant: String(d.merchant),
      category: d.category as Expense['category'],
      type: d.type as Expense['type'],
      amount: Number(d.amount),
      currency: d.currency as Expense['currency'],
      date: String(d.date),
      automated: Boolean(d.automated),
      notes: d.notes ? String(d.notes) : undefined,
    })),
    loadSub<MarketAlert>('alerts', (id, d) => ({
      id,
      symbol: String(d.symbol),
      assetName: String(d.assetName),
      condition: d.condition as MarketAlert['condition'],
      targetPrice: Number(d.targetPrice),
      currentPrice: Number(d.currentPrice),
      active: Boolean(d.active),
      triggered: Boolean(d.triggered),
    })),
    loadSub<AuditLog>('auditLogs', (id, d) => {
      const ts = d.createdAt as { toDate?: () => Date } | undefined;
      return {
        id,
        action: String(d.action),
        summary: String(d.summary),
        mfaVerified: Boolean(d.mfaVerified),
        status: d.status as AuditLog['status'],
        timestamp: ts?.toDate
          ? ts.toDate().toISOString().slice(0, 16).replace('T', ' ')
          : 'Recent',
      };
    }),
  ]);

  return { profile, accounts, holdings, expenses, alerts, auditLogs };
}

export async function syncProfilePreferences(
  uid: string,
  prefs: Pick<UserProfile, 'displayName' | 'baseCurrency' | 'preferredCountry' | 'strategyProfile'>
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: prefs.displayName.slice(0, 80),
      baseCurrency: prefs.baseCurrency,
      preferredCountry: prefs.preferredCountry,
      strategyProfile: prefs.strategyProfile,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncProfileSecurity(
  uid: string,
  security: Pick<UserProfile, 'mfaEnabled' | 'mfaThresholdUsd' | 'biometricEnabled'>
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      mfaEnabled: security.mfaEnabled,
      mfaThresholdUsd: security.mfaThresholdUsd,
      biometricEnabled: security.biometricEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncAccountBalance(uid: string, accountId: string, balance: number) {
  const safeId = sanitizeId(accountId);
  const path = `users/${uid}/accounts/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'accounts', safeId), {
      balance: Math.max(0, Number(balance.toFixed(2))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncUpsertHolding(uid: string, holding: Holding, isNew: boolean) {
  const safeId = sanitizeId(holding.id);
  const path = `users/${uid}/holdings/${safeId}`;
  const ref = doc(db, 'users', uid, 'holdings', safeId);
  try {
    if (isNew) {
      await setDoc(ref, {
        userId: uid,
        symbol: holding.symbol.toUpperCase().slice(0, 16),
        name: holding.name.slice(0, 80),
        assetClass: holding.assetClass,
        exchange: holding.exchange.slice(0, 40),
        currency: holding.currency,
        quantity: holding.quantity,
        avgBuyPrice: holding.avgBuyPrice,
        currentPrice: holding.currentPrice,
        change24h: holding.change24h,
        volatility: holding.volatility,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        quantity: holding.quantity,
        avgBuyPrice: holding.avgBuyPrice,
        currentPrice: holding.currentPrice,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncCreateExpense(uid: string, expense: Expense) {
  const safeId = sanitizeId(expense.id);
  const path = `users/${uid}/expenses/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'expenses', safeId), {
      userId: uid,
      merchant: expense.merchant.slice(0, 80),
      category: expense.category,
      type: expense.type,
      amount: expense.amount,
      currency: expense.currency,
      date: expense.date,
      automated: expense.automated,
      notes: (expense.notes ?? '').slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncDeleteExpense(uid: string, expenseId: string) {
  const safeId = sanitizeId(expenseId);
  const path = `users/${uid}/expenses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', safeId));
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncCreateAlert(uid: string, alert: MarketAlert) {
  const safeId = sanitizeId(alert.id);
  const path = `users/${uid}/alerts/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'alerts', safeId), {
      userId: uid,
      symbol: alert.symbol.toUpperCase().slice(0, 16),
      assetName: alert.assetName.slice(0, 80),
      condition: alert.condition,
      targetPrice: alert.targetPrice,
      currentPrice: alert.currentPrice,
      active: alert.active,
      triggered: alert.triggered,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncUpdateAlertStatus(uid: string, alert: MarketAlert) {
  const safeId = sanitizeId(alert.id);
  const path = `users/${uid}/alerts/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'alerts', safeId), {
      active: alert.active,
      triggered: alert.triggered,
      currentPrice: alert.currentPrice,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteAlert(uid: string, alertId: string) {
  const safeId = sanitizeId(alertId);
  const path = `users/${uid}/alerts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'alerts', safeId));
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncAppendAuditLog(uid: string, log: AuditLog) {
  const safeId = sanitizeId(log.id);
  const path = `users/${uid}/auditLogs/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'auditLogs', safeId), {
      userId: uid,
      action: log.action.slice(0, 60),
      summary: log.summary.slice(0, 240),
      mfaVerified: log.mfaVerified,
      status: log.status,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

function getBrowserLocale(): string {
  try {
    const raw = typeof navigator !== 'undefined' ? navigator.language : 'en-US';
    return (raw || 'en-US').slice(0, 20);
  } catch {
    return 'en-US';
  }
}

function getBrowserTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return (tz || 'UTC').slice(0, 60);
  } catch {
    return 'UTC';
  }
}

export async function upsertCampaignLead(params: {
  uid: string;
  email: string;
  displayName: string;
  marketingOptIn: boolean;
  consentVersion: string;
  campaignTag: string;
  subscriptionStatus: 'free' | 'active';
  telegramOptIn: boolean;
  whatsappOptIn: boolean;
}): Promise<import('../types').CampaignLeadRecord | null> {
  const safeUid = sanitizeId(params.uid);
  const cleanEmail = params.email.trim().slice(0, 160);
  if (!safeUid || cleanEmail.length < 5) return null;

  const docPath = `campaignLeads/${safeUid}`;
  const ref = doc(db, 'campaignLeads', safeUid);
  const cleanName = (params.displayName || 'Investor').trim().slice(0, 80) || 'Investor';
  const locale = getBrowserLocale();
  const timezone = getBrowserTimezone();

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        userId: params.uid,
        email: cleanEmail,
        displayName: cleanName,
        locale,
        timezone,
        marketingOptIn: Boolean(params.marketingOptIn),
        consentVersion: params.consentVersion.slice(0, 24),
        campaignTag: params.campaignTag.slice(0, 40),
        subscriptionStatus: params.subscriptionStatus,
        telegramOptIn: Boolean(params.telegramOptIn),
        whatsappOptIn: Boolean(params.whatsappOptIn),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: cleanName,
        locale,
        timezone,
        marketingOptIn: Boolean(params.marketingOptIn),
        consentVersion: params.consentVersion.slice(0, 24),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      userId: params.uid,
      email: cleanEmail,
      displayName: cleanName,
      locale,
      timezone,
      marketingOptIn: Boolean(params.marketingOptIn),
      consentVersion: params.consentVersion.slice(0, 24),
      campaignTag: params.campaignTag.slice(0, 40),
      subscriptionStatus: params.subscriptionStatus,
      telegramOptIn: Boolean(params.telegramOptIn),
      whatsappOptIn: Boolean(params.whatsappOptIn),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  } catch (err) {
    if (isFirestoreOfflineError(err)) return null;
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

export async function updateCampaignMarketingConsent(
  uid: string,
  marketingOptIn: boolean,
  consentVersion: string
) {
  const safeUid = sanitizeId(uid);
  const docPath = `campaignLeads/${safeUid}`;
  try {
    await updateDoc(doc(db, 'campaignLeads', safeUid), {
      marketingOptIn: Boolean(marketingOptIn),
      consentVersion: consentVersion.slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function syncCampaignProChannels(
  uid: string,
  channels: {
    subscriptionStatus: 'free' | 'active';
    telegramOptIn: boolean;
    whatsappOptIn: boolean;
  }
) {
  const safeUid = sanitizeId(uid);
  const docPath = `campaignLeads/${safeUid}`;
  try {
    const ref = doc(db, 'campaignLeads', safeUid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      subscriptionStatus: channels.subscriptionStatus,
      telegramOptIn: Boolean(channels.telegramOptIn),
      whatsappOptIn: Boolean(channels.whatsappOptIn),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function listCampaignLeadsForAdmin(): Promise<
  import('../types').CampaignLeadRecord[]
> {
  const path = 'campaignLeads';
  try {
    const res = await getDocs(collection(db, 'campaignLeads'));
    return res.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const created = d.createdAt as { toDate?: () => Date } | undefined;
      const updated = d.updatedAt as { toDate?: () => Date } | undefined;
      return {
        userId: String(d.userId || docSnap.id),
        email: String(d.email || ''),
        displayName: String(d.displayName || 'Investor'),
        locale: String(d.locale || 'en-US'),
        timezone: String(d.timezone || 'UTC'),
        marketingOptIn: Boolean(d.marketingOptIn),
        consentVersion: String(d.consentVersion || '2026-pro-v1'),
        campaignTag: String(d.campaignTag || 'pro_10usd_launch'),
        subscriptionStatus: d.subscriptionStatus === 'active' ? 'active' : 'free',
        telegramOptIn: Boolean(d.telegramOptIn),
        whatsappOptIn: Boolean(d.whatsappOptIn),
        createdAt: created?.toDate ? created.toDate().toISOString().slice(0, 10) : undefined,
        updatedAt: updated?.toDate ? updated.toDate().toISOString().slice(0, 10) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadOwnerPaidBanner(): Promise<
  import('../utils/ads').OwnerPaidBannerConfig | null
> {
  const path = 'appConfig/paidBanner';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'paidBanner'));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const updated = d.updatedAt as { toDate?: () => Date } | undefined;
    return {
      enabled: Boolean(d.enabled),
      badge: String(d.badge || ''),
      headline: String(d.headline || ''),
      message: String(d.message || ''),
      ctaLabel: String(d.ctaLabel || ''),
      ctaUrl: String(d.ctaUrl || ''),
      imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : '',
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      updatedAt: updated?.toDate ? updated.toDate().toISOString().slice(0, 10) : undefined,
    };
  } catch (err) {
    if (isFirestoreOfflineError(err)) return null;
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveOwnerPaidBanner(
  uid: string,
  banner: import('../utils/ads').OwnerPaidBannerConfig
): Promise<import('../utils/ads').OwnerPaidBannerConfig> {
  const path = 'appConfig/paidBanner';
  const ref = doc(db, 'appConfig', 'paidBanner');
  const payload = {
    enabled: Boolean(banner.enabled),
    badge: banner.badge.trim().slice(0, 40),
    headline: banner.headline.trim().slice(0, 120),
    message: banner.message.trim().slice(0, 360),
    ctaLabel: banner.ctaLabel.trim().slice(0, 40),
    ctaUrl: banner.ctaUrl.trim().slice(0, 300),
    imageUrl: (banner.imageUrl ?? '').trim().slice(0, 300),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
    return {
      ...banner,
      updatedBy: uid,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearOwnerPaidBanner(): Promise<void> {
  const path = 'appConfig/paidBanner';
  try {
    await deleteDoc(doc(db, 'appConfig', 'paidBanner'));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadAdminBotPricing(): Promise<
  import('../utils/binanceBotBilling').AdminBotPricingConfig | null
> {
  const path = 'appConfig/botPricing';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'botPricing'));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const updated = d.updatedAt as { toDate?: () => Date } | undefined;
    return {
      trialDays: Number(d.trialDays ?? 15),
      weeklyBaseUsd: Number(d.weeklyBaseUsd ?? 4),
      weeklyBaseUsdt: Number(d.weeklyBaseUsdt ?? 4),
      profitFuelRatePct: Number(d.profitFuelRatePct ?? 10),
      minFuelBalance: Number(d.minFuelBalance ?? 2),
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      updatedAt: updated?.toDate ? updated.toDate().toISOString().slice(0, 10) : undefined,
    };
  } catch (err) {
    if (isFirestoreOfflineError(err)) return null;
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveAdminBotPricing(
  uid: string,
  config: import('../utils/binanceBotBilling').AdminBotPricingConfig
): Promise<import('../utils/binanceBotBilling').AdminBotPricingConfig> {
  const path = 'appConfig/botPricing';
  const ref = doc(db, 'appConfig', 'botPricing');
  const payload = {
    trialDays: Math.max(0, Math.min(90, Math.round(Number(config.trialDays)))),
    weeklyBaseUsd: Math.max(0, Math.min(500, Number(Number(config.weeklyBaseUsd).toFixed(2)))),
    weeklyBaseUsdt: Math.max(0, Math.min(500, Number(Number(config.weeklyBaseUsdt).toFixed(2)))),
    profitFuelRatePct: Math.max(
      0,
      Math.min(50, Number(Number(config.profitFuelRatePct).toFixed(1)))
    ),
    minFuelBalance: Math.max(0, Math.min(100, Number(Number(config.minFuelBalance).toFixed(2)))),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
    return {
      ...config,
      trialDays: payload.trialDays,
      weeklyBaseUsd: payload.weeklyBaseUsd,
      weeklyBaseUsdt: payload.weeklyBaseUsdt,
      profitFuelRatePct: payload.profitFuelRatePct,
      minFuelBalance: payload.minFuelBalance,
      updatedBy: uid,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function resetAdminBotPricing(): Promise<void> {
  const path = 'appConfig/botPricing';
  try {
    await deleteDoc(doc(db, 'appConfig', 'botPricing'));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadLiveSignals(
  uid: string
): Promise<import('../utils/liveSignalLedger').LiveSignalRecord[]> {
  const path = `users/${uid}/liveSignals`;
  try {
    const q = query(
      collection(db, 'users', uid, 'liveSignals'),
      where('userId', '==', uid)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        userId: String(d.userId || uid),
        symbol: String(d.symbol || ''),
        name: String(d.name || ''),
        assetClass: d.assetClass as import('../types').AssetClass,
        currency: d.currency as import('../types').CurrencyCode,
        signalType: d.signalType as import('../utils/tradeValidation').ValidationSignalType,
        durationBucket: d.durationBucket as import('../utils/tradeValidation').ValidationDurationBucket,
        entryPrice: Number(d.entryPrice || 0),
        target1Price: Number(d.target1Price || 0),
        target2Price: Number(d.target2Price || 0),
        stopLossPrice: Number(d.stopLossPrice || 0),
        entryRsi: Number(d.entryRsi || 50),
        status: d.status as import('../utils/liveSignalLedger').LiveSignalStatus,
        exitPrice: Number(d.exitPrice || 0),
        loggedAtIso: String(d.loggedAtIso || new Date().toISOString()),
        closedAtIso: String(d.closedAtIso || ''),
      };
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return [];
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function syncCreateLiveSignal(
  uid: string,
  record: import('../utils/liveSignalLedger').LiveSignalRecord
): Promise<void> {
  const safeId = sanitizeId(record.id);
  const path = `users/${uid}/liveSignals/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'liveSignals', safeId), {
      userId: uid,
      symbol: record.symbol.toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 16),
      name: record.name.slice(0, 80),
      assetClass: record.assetClass,
      currency: record.currency,
      signalType: record.signalType,
      durationBucket: record.durationBucket,
      entryPrice: Math.max(0.0001, Math.min(100000000, Number(record.entryPrice))),
      target1Price: Math.max(0.0001, Math.min(100000000, Number(record.target1Price))),
      target2Price: Math.max(0.0001, Math.min(100000000, Number(record.target2Price))),
      stopLossPrice: Math.max(0, Math.min(100000000, Number(record.stopLossPrice))),
      entryRsi: Math.max(0, Math.min(100, Number(record.entryRsi))),
      status: 'OPEN',
      exitPrice: 0,
      loggedAtIso: record.loggedAtIso.slice(0, 32),
      closedAtIso: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncLockLiveSignal(
  uid: string,
  record: import('../utils/liveSignalLedger').LiveSignalRecord
): Promise<void> {
  const safeId = sanitizeId(record.id);
  const path = `users/${uid}/liveSignals/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'liveSignals', safeId), {
      status: record.status,
      exitPrice: Math.max(0.0001, Math.min(100000000, Number(record.exitPrice))),
      closedAtIso: record.closedAtIso.slice(0, 32),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteLiveSignal(uid: string, signalId: string): Promise<void> {
  const safeId = sanitizeId(signalId);
  const path = `users/${uid}/liveSignals/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'liveSignals', safeId));
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadAccountBotSettings(
  uid: string
): Promise<import('../utils/accountBotSettings').AccountBotSettingsRecord | null> {
  const path = `users/${uid}/botSettings/default`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'botSettings', 'default'));
    if (!snap.exists()) return null;
    const { fromFirestoreBotSettingsDoc } = await import('../utils/accountBotSettings');
    return fromFirestoreBotSettingsDoc(snap.data() as Record<string, unknown>);
  } catch (err) {
    if (isFirestoreOfflineError(err)) return null;
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function syncAccountBotSettings(
  uid: string,
  record: import('../utils/accountBotSettings').AccountBotSettingsRecord
): Promise<boolean> {
  const path = `users/${uid}/botSettings/default`;
  try {
    const { toFirestoreBotSettingsPayload } = await import('../utils/accountBotSettings');
    const payload = toFirestoreBotSettingsPayload(uid, record);
    const ref = doc(db, 'users', uid, 'botSettings', 'default');
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        realSpot: payload.realSpot,
        realFutures: payload.realFutures,
        paperSpotPullbackPct: payload.paperSpotPullbackPct,
        paperSpotOrderUsdt: payload.paperSpotOrderUsdt,
        paperFuturesPullbackPct: payload.paperFuturesPullbackPct,
        paperFuturesLeverage: payload.paperFuturesLeverage,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    if (isFirestoreOfflineError(err)) return false;
    // Non-fatal fallback when parent user profile hasn't finished bootstrapping yet
    console.warn('[FirestoreSync] Bot settings cloud sync skipped:', err);
    return false;
  }
}

export async function loadUserReferralProfile(
  uid: string
): Promise<import('../utils/referralRewards').UserReferralRecord | null> {
  const path = `users/${uid}/referrals/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'referrals', 'profile'));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      userId: uid,
      referralCode: String(d.referralCode || ''),
      referredByCode: String(d.referredByCode || ''),
      totalInvitesSent: Number(d.totalInvitesSent || 0),
      qualifiedSignups: Number(d.qualifiedSignups || 0),
      rewardProDaysEarned: Number(d.rewardProDaysEarned || 0),
      rewardProDaysRedeemed: Number(d.rewardProDaysRedeemed || 0),
      updatedAtIso: new Date().toISOString(),
    };
  } catch (err) {
    if (isFirestoreOfflineError(err)) return null;
    console.warn('[FirestoreSync] Referral load skipped:', path, err);
    return null;
  }
}

export async function syncUserReferralProfile(
  uid: string,
  record: import('../utils/referralRewards').UserReferralRecord
): Promise<boolean> {
  try {
    const ref = doc(db, 'users', uid, 'referrals', 'profile');
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        userId: uid,
        referralCode: record.referralCode,
        referredByCode: record.referredByCode || '',
        totalInvitesSent: Math.max(0, Math.min(10000, Math.floor(record.totalInvitesSent))),
        qualifiedSignups: 0,
        rewardProDaysEarned: record.referredByCode ? 3 : 0,
        rewardProDaysRedeemed: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        referredByCode: record.referredByCode || '',
        totalInvitesSent: Math.max(0, Math.min(10000, Math.floor(record.totalInvitesSent))),
        rewardProDaysEarned: Math.max(0, Math.min(365, Math.floor(record.rewardProDaysEarned))),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    if (isFirestoreOfflineError(err)) return false;
    console.warn('[FirestoreSync] Referral sync skipped:', err);
    return false;
  }
}

/**
 * Permanently deletes all deletable cloud collections and root profile for a signed-in user
 * to satisfy Google Play Store's mandatory In-App Account Deletion requirement.
 */
export async function deleteAllUserCloudData(uid: string): Promise<number> {
  let deletedDocs = 0;
  const subcollections = ['accounts', 'holdings', 'expenses', 'alerts', 'liveSignals'] as const;

  for (const sub of subcollections) {
    try {
      const q = query(collection(db, 'users', uid, sub), where('userId', '==', uid));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
        deletedDocs += 1;
      }
    } catch {
      // Continue wiping remaining collections
    }
  }

  const singleDocs = [
    doc(db, 'users', uid, 'botSettings', 'default'),
    doc(db, 'users', uid, 'referrals', 'profile'),
    doc(db, 'campaignLeads', uid),
    doc(db, 'users', uid),
  ];
  for (const ref of singleDocs) {
    try {
      await deleteDoc(ref);
      deletedDocs += 1;
    } catch {
      // Doc may not exist
    }
  }
  return deletedDocs;
}

export async function loadPartnerReferralsConfig(): Promise<
  import('../utils/partnerReferrals').PartnerReferralsConfig | null
> {
  const path = 'appConfig/partnerReferrals';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'partnerReferrals'));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const { sanitizePartnerReferralsConfig } = await import('../utils/partnerReferrals');
    return sanitizePartnerReferralsConfig({
      links: Array.isArray(d.links) ? d.links : [],
      updatedAtIso: new Date().toISOString(),
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return null;
    console.warn('[FirestoreSync] Partner referrals load skipped:', path, err);
    return null;
  }
}

export async function savePartnerReferralsConfig(
  uid: string,
  config: import('../utils/partnerReferrals').PartnerReferralsConfig
): Promise<import('../utils/partnerReferrals').PartnerReferralsConfig> {
  const path = 'appConfig/partnerReferrals';
  const { sanitizePartnerReferralsConfig } = await import('../utils/partnerReferrals');
  const clean = sanitizePartnerReferralsConfig(config);
  const ref = doc(db, 'appConfig', 'partnerReferrals');
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        links: clean.links,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        links: clean.links,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
    return clean;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function resetPartnerReferralsConfig(): Promise<void> {
  const path = 'appConfig/partnerReferrals';
  try {
    await deleteDoc(doc(db, 'appConfig', 'partnerReferrals'));
  } catch (err) {
    if (isFirestoreOfflineError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveAdminDailyLearningReport(
  uid: string,
  report: import('../utils/binanceHourlyStudyEngine').ArchivedAdminLearningDay
): Promise<boolean> {
  const dateKey = report.dateKey.slice(0, 10);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey)) return false;
  const path = `adminDailyLearning/${dateKey}`;
  const ref = doc(db, 'adminDailyLearning', dateKey);
  const sanitizeList = (items: string[]): string[] => {
    const clean = items
      .filter((s) => typeof s === 'string' && s.trim().length > 0)
      .slice(0, 6)
      .map((s) => s.trim().slice(0, 220));
    return clean.length > 0 ? clean : ['Daily Binance hourly study synchronized.'];
  };
  const payload = {
    dateKey,
    generatedAtIso: (report.generatedAtIso || new Date().toISOString()).slice(0, 40),
    totalScansToday: Math.max(0, Math.min(100, Math.floor(Number(report.totalScansToday) || 0))),
    verifiedWinRatePct: Math.max(0, Math.min(100, Number(report.verifiedWinRatePct) || 0)),
    dominantRegimeToday: (report.dominantRegimeToday || 'MIXED_ROTATION').slice(0, 40),
    recommendedStrategyBias:
      report.recommendedStrategyBias === 'LONG' || report.recommendedStrategyBias === 'SHORT'
        ? report.recommendedStrategyBias
        : 'NEUTRAL',
    recommendedMaxLeverage: Math.max(1, Math.min(10, Math.floor(Number(report.recommendedMaxLeverage) || 4))),
    headlineForAdmin: (report.headlineForAdmin || 'Daily Binance study report').slice(0, 260),
    whatWasLearnedSummary: sanitizeList(report.whatWasLearnedSummary),
    expectedImpactSummary: sanitizeList(report.expectedImpactSummary),
    precautionsSummary: sanitizeList(report.precautionsSummary),
    updatedBy: uid,
  };
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        generatedAtIso: payload.generatedAtIso,
        totalScansToday: payload.totalScansToday,
        verifiedWinRatePct: payload.verifiedWinRatePct,
        dominantRegimeToday: payload.dominantRegimeToday,
        recommendedStrategyBias: payload.recommendedStrategyBias,
        recommendedMaxLeverage: payload.recommendedMaxLeverage,
        headlineForAdmin: payload.headlineForAdmin,
        whatWasLearnedSummary: payload.whatWasLearnedSummary,
        expectedImpactSummary: payload.expectedImpactSummary,
        precautionsSummary: payload.precautionsSummary,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    if (isFirestoreOfflineError(err)) return false;
    console.warn('[FirestoreSync] Admin daily learning archive skipped:', path, err);
    return false;
  }
}

export async function listAdminDailyLearningReports(): Promise<
  import('../utils/binanceHourlyStudyEngine').ArchivedAdminLearningDay[]
> {
  const path = 'adminDailyLearning';
  try {
    const { limit, orderBy } = await import('firebase/firestore');
    const q = query(
      collection(db, 'adminDailyLearning'),
      where('dateKey', '>=', '2020-01-01'),
      orderBy('dateKey', 'desc'),
      limit(14)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        dateKey: String(data.dateKey || d.id),
        generatedAtIso: String(data.generatedAtIso || ''),
        totalScansToday: Number(data.totalScansToday || 0),
        verifiedWinRatePct: Number(data.verifiedWinRatePct || 0),
        dominantRegimeToday: String(data.dominantRegimeToday || 'MIXED_ROTATION'),
        recommendedStrategyBias:
          data.recommendedStrategyBias === 'LONG' || data.recommendedStrategyBias === 'SHORT'
            ? data.recommendedStrategyBias
            : 'NEUTRAL',
        recommendedMaxLeverage: Number(data.recommendedMaxLeverage || 4),
        headlineForAdmin: String(data.headlineForAdmin || ''),
        whatWasLearnedSummary: Array.isArray(data.whatWasLearnedSummary)
          ? data.whatWasLearnedSummary.map(String)
          : [],
        expectedImpactSummary: Array.isArray(data.expectedImpactSummary)
          ? data.expectedImpactSummary.map(String)
          : [],
        precautionsSummary: Array.isArray(data.precautionsSummary)
          ? data.precautionsSummary.map(String)
          : [],
      };
    });
  } catch (err) {
    if (isFirestoreOfflineError(err)) return [];
    console.warn('[FirestoreSync] Admin daily learning archive load skipped:', path, err);
    return [];
  }
}
