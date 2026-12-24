import React from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  signInWithGoogleAccount,
  signOutAccount,
  testFirestoreConnection,
} from './firebase';
import {
  clearOwnerPaidBanner,
  loadAdminBotPricing,
  loadOrBootstrapUserWorkspace,
  loadOwnerPaidBanner,
  resetAdminBotPricing,
  saveAdminBotPricing,
  saveOwnerPaidBanner,
  syncAccountBalance,
  syncAppendAuditLog,
  syncCampaignProChannels,
  syncCreateAlert,
  syncCreateExpense,
  syncDeleteAlert,
  syncDeleteExpense,
  syncProfilePreferences,
  syncProfileSecurity,
  syncUpdateAlertStatus,
  syncUpsertHolding,
  updateCampaignMarketingConsent,
  upsertCampaignLead,
} from './services/firestoreSync';
import {
  GLOBAL_MARKET_WATCHLIST,
  SEED_NOTIFICATIONS,
} from './data/seedData';
import { GLOBAL_MARKET_HISTORY, HISTORICAL_MILESTONES } from './data/marketHistory';
import type {
  AuditLog,
  CampaignLeadRecord,
  CountryCode,
  CurrencyAccount,
  CurrencyCode,
  Expense,
  GlobalMarketAsset,
  HistoricalDataPoint,
  HistoricalMilestone,
  Holding,
  MarketAlert,
  MarketNotification,
  NavTab,
  StrategyProfile,
  UserProfile,
} from './types';
import { getCountryConfig, prioritizeAssetsForCountry } from './utils/country';
import type { AssetChartTimeframe } from './utils/assetChart';
import {
  loadPersistedUserSettings,
  savePersistedUserSettings,
  type MarketsRegionFilter,
  type OpportunityScopeFilter,
  type PersistedUserSettings,
  type PortfolioRange,
  type ProjectionHorizon,
} from './utils/userSettings';
import {
  computeFinancialHealth,
  computePortfolioSummary,
  computeRiskAssessment,
  convertCurrency,
  evaluateMarketAlerts,
  formatMoney,
} from './utils/finance';
import { evaluateGlobalVolatilityBreaches } from './utils/opportunities';
import { buildScreenerDataset } from './utils/screener';
import { syncStoredPaperBotsFromLocalStorage } from './utils/botAutoReportClient';
import {
  downloadInstitutionalCsv,
  downloadInstitutionalPdf,
} from './utils/exportData';
import {
  DesktopSidebar,
  MobileBottomNav,
  TopHeader,
} from './components/Navigation';
import { OverviewView } from './components/OverviewView';
import type { PresentationModalMode } from './components/BotAndGemPresentationModal';
import {
  coerceDeskForMode,
  resolveModeForDesk,
  type BotWorkspaceDesk,
} from './utils/botWorkspace';
import {
  TransactionModal,
  type TransactionMode,
  type TransactionSubmitPayload,
} from './components/TransactionModal';
import { NotificationDrawer } from './components/NotificationDrawer';
import { GoogleLoginGate } from './components/GoogleLoginGate';
import { ProSubscriptionModal } from './components/ProSubscriptionModal';
import {
  InAppWebViewerModal,
  type InAppViewerTarget,
} from './components/InAppWebViewerModal';
import { shouldOpenInDefaultBrowser } from './utils/linkRouting';
import { QuickExplorerModal } from './components/QuickExplorerModal';
import { ProfitShareWatcher } from './components/ProfitShareWatcher';
import { RealBotPromoBanner } from './components/RealBotPromoBanner';
import { RealBotPromoModal } from './components/RealBotPromoModal';
import { RealBotEnrollVideoModal } from './components/RealBotEnrollVideoModal';
import { PostTrialLockProvider } from './components/PostTrialSignalLockOverlay';
import { FinanceAdSlot } from './components/FinanceAdSlot';
import {
  shouldGateLiveSignalsAndGems,
  shouldShowRecurringPromoModal,
  type RealBotSelfAccessState,
} from './utils/realBotAccess';

const BinanceSmartAiBot = React.lazy(() =>
  import('./components/BinanceSmartAiBot').then((m) => ({ default: m.BinanceSmartAiBot }))
);
const MarketsView = React.lazy(() =>
  import('./components/MarketsView').then((m) => ({ default: m.MarketsView }))
);
const TradeValidationView = React.lazy(() =>
  import('./components/TradeValidationView').then((m) => ({ default: m.TradeValidationView }))
);
const AdvisorView = React.lazy(() =>
  import('./components/AdvisorView').then((m) => ({ default: m.AdvisorView }))
);
const CashflowView = React.lazy(() =>
  import('./components/CashflowView').then((m) => ({ default: m.CashflowView }))
);
const SecurityView = React.lazy(() =>
  import('./components/SecurityView').then((m) => ({ default: m.SecurityView }))
);
const BotAndGemPresentationModal = React.lazy(() =>
  import('./components/BotAndGemPresentationModal').then((m) => ({
    default: m.BotAndGemPresentationModal,
  }))
);
const AssetDetailsModal = React.lazy(() =>
  import('./components/AssetDetailsModal').then((m) => ({ default: m.AssetDetailsModal }))
);
const ExportResearchModal = React.lazy(() =>
  import('./components/ExportResearchModal').then((m) => ({ default: m.ExportResearchModal }))
);

const TabLoadingFallback: React.FC = () => (
  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-8 flex items-center justify-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
    <span className="w-4 h-4 rounded-full border-2 border-[#0D6E4F] dark:border-amber-400 border-t-transparent animate-spin" />
    <span>Loading workspace module…</span>
  </div>
);
import {
  CAMPAIGN_CONSENT_VERSION,
  CAMPAIGN_DEFAULT_TAG,
  DEFAULT_PRO_SUBSCRIPTION,
  canReceiveOpportunityNotifications,
  type ProSubscriptionState,
} from './utils/subscription';
import type { OwnerPaidBannerConfig } from './utils/ads';
import {
  DEFAULT_ADMIN_BOT_PRICING,
  formatAdminPricingSummary,
  resolveAdminPricing,
  type AdminBotPricingConfig,
} from './utils/binanceBotBilling';
import { APP_ADMIN_EMAIL } from './firebase';
import {
  PlayStoreComplianceModal,
  type ComplianceTab,
} from './components/PlayStoreComplianceModal';
import { purgeLocalAppStorage } from './utils/playStoreCompliance';
import {
  extractReferralCodeFromSearch,
  PENDING_REFERRAL_CODE_KEY,
} from './utils/referralRewards';
import {
  deleteAllUserCloudData,
  loadPartnerReferralsConfig,
  resetPartnerReferralsConfig,
  savePartnerReferralsConfig,
} from './services/firestoreSync';
import {
  DEFAULT_PARTNER_REFERRALS_CONFIG,
  loadStoredPartnerReferrals,
  saveStoredPartnerReferrals,
  type PartnerReferralsConfig,
} from './utils/partnerReferrals';
import {
  buildInitialWorkspaceBundle,
  isAppAdminAccount,
  loadAdminDemoDataEnabled,
  saveAdminDemoDataEnabled,
} from './utils/portfolioIsolation';
import { RoyalInteractionLayer } from './components/RoyalInteractionLayer';
import {
  buildAdminDaily6PmNotificationItem,
  formatNextDaily6PmScheduleLabel,
  getLocalDateKey,
  shouldDeliverDaily6PmAdminReport,
  type AdminDailyLearningDigest,
} from './utils/binanceHourlyStudyEngine';
import {
  buildRealBotStoppedNotifications,
  isRealBotStoppedNotification,
  mergeRealBotStoppedNotifications,
  REAL_BOT_STOPPED_PREFIX,
} from './utils/realBotStoppedAlerts';
import {
  hasAnyActiveBackgroundBot,
  stepPaperFuturesInBackground,
  stepPaperSpotInBackground,
  triggerImmediateBackgroundCatchUp,
} from './utils/globalBackgroundBotRunner';
import { BOT_RUNTIME_CHANGED_EVENT } from './utils/botRunSchedule';

const PRO_STORAGE_KEY = 'ai_research_pro_sub_v1';
const MARKETING_OPTIN_KEY = 'ai_research_campaign_optin_v1';
const OWNER_PAID_BANNER_STORAGE_KEY = 'ai_research_owner_paid_banner_v1';
const ADMIN_BOT_PRICING_STORAGE_KEY = 'ai_research_admin_bot_pricing_v1';
const ADMIN_DAILY_6PM_DELIVERED_KEY = 'ai_research_admin_daily_6pm_delivered_v1';
const ADMIN_DAILY_6PM_NOTIFS_KEY = 'ai_research_admin_daily_6pm_notifs_v1';
const REAL_BOT_STOPPED_DISMISSED_KEY = 'ai_research_real_bot_stopped_dismissed_v1';

function loadRealBotStoppedDismissed(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(REAL_BOT_STOPPED_DISMISSED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveRealBotStoppedDismissed(map: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REAL_BOT_STOPPED_DISMISSED_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

function loadAdminDaily6PmDeliveredKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ADMIN_DAILY_6PM_DELIVERED_KEY);
  } catch {
    return null;
  }
}

function saveAdminDaily6PmDeliveredKey(dateKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADMIN_DAILY_6PM_DELIVERED_KEY, dateKey);
  } catch {
    // Ignore quota errors
  }
}

function loadStoredAdminDaily6PmNotifs(): MarketNotification[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ADMIN_DAILY_6PM_NOTIFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as MarketNotification[]).slice(0, 14) : [];
  } catch {
    return [];
  }
}

function saveStoredAdminDaily6PmNotifs(items: MarketNotification[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ADMIN_DAILY_6PM_NOTIFS_KEY,
      JSON.stringify(items.slice(0, 14))
    );
  } catch {
    // Ignore quota errors
  }
}

function loadStoredAdminBotPricing(): AdminBotPricingConfig {
  if (typeof window === 'undefined') return DEFAULT_ADMIN_BOT_PRICING;
  try {
    const raw = window.localStorage.getItem(ADMIN_BOT_PRICING_STORAGE_KEY);
    if (!raw) return DEFAULT_ADMIN_BOT_PRICING;
    const parsed = JSON.parse(raw) as Partial<AdminBotPricingConfig>;
    return resolveAdminPricing(parsed);
  } catch {
    return DEFAULT_ADMIN_BOT_PRICING;
  }
}

function isAutostartOwnerPreview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' && params.get('owner') === '1';
  } catch {
    return false;
  }
}

function loadStoredOwnerPaidBanner(): OwnerPaidBannerConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OWNER_PAID_BANNER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OwnerPaidBannerConfig;
  } catch {
    return null;
  }
}

function isAutostartTestBypass(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}

function loadStoredMarketingOptIn(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(MARKETING_OPTIN_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function loadStoredSubscription(): ProSubscriptionState {
  if (typeof window === 'undefined') return DEFAULT_PRO_SUBSCRIPTION;
  try {
    const raw = window.localStorage.getItem(PRO_STORAGE_KEY);
    if (!raw) return DEFAULT_PRO_SUBSCRIPTION;
    const parsed = JSON.parse(raw) as Partial<ProSubscriptionState>;
    if (parsed.status === 'active' && typeof parsed.email === 'string') {
      return { ...DEFAULT_PRO_SUBSCRIPTION, ...parsed, status: 'active' };
    }
    return DEFAULT_PRO_SUBSCRIPTION;
  } catch {
    return DEFAULT_PRO_SUBSCRIPTION;
  }
}

function dispatchBrowserNotification(title: string, body: string): void {
  try {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      new window.Notification(title, { body });
    }
  } catch {
    // Ignore restricted iframe notification contexts
  }
}

export default function App() {
  const [userSettings, setUserSettings] = React.useState<PersistedUserSettings>(
    loadPersistedUserSettings
  );
  const activeTab = userSettings.activeTab;
  const volatilityThresholdPct = userSettings.volatilityThresholdPct;
  const [botDesk, setBotDesk] = React.useState<BotWorkspaceDesk>('live');

  const setActiveTab = React.useCallback((tab: NavTab) => {
    if (tab === 'real_bot') {
      setBotDesk((prev) => coerceDeskForMode('real', prev));
    } else if (tab === 'paper_bot') {
      setBotDesk((prev) => coerceDeskForMode('paper', prev));
    }
    setUserSettings((prev) => ({ ...prev, activeTab: tab }));
  }, []);

  const handleOpenBotDesk = React.useCallback((desk: BotWorkspaceDesk) => {
    setBotDesk(desk);
    const targetTab: NavTab = resolveModeForDesk(desk) === 'paper' ? 'paper_bot' : 'real_bot';
    setUserSettings((prev) => ({ ...prev, activeTab: targetTab }));
  }, []);

  const setVolatilityThresholdPct = React.useCallback((next: number) => {
    setUserSettings((prev) => ({ ...prev, volatilityThresholdPct: next }));
  }, []);

  const updateUserSetting = React.useCallback(
    <K extends keyof PersistedUserSettings>(key: K, value: PersistedUserSettings[K]) => {
      setUserSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  React.useEffect(() => {
    savePersistedUserSettings(userSettings);
  }, [userSettings]);

  // Automatically sync any local Paper Futures / Paper Spot history to the server on app launch
  React.useEffect(() => {
    void syncStoredPaperBotsFromLocalStorage();
  }, []);

  // Synchronize Tailwind CSS class-based dark mode with persisted user theme preference
  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const isDark = userSettings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [userSettings.theme]);

  const userSettingsRef = React.useRef(userSettings);
  React.useEffect(() => {
    userSettingsRef.current = userSettings;
  }, [userSettings]);

  const userPickedCountryBeforeAuthRef = React.useRef(false);

  const [authReady, setAuthReady] = React.useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = React.useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = React.useState<boolean>(false);
  const [loginGateError, setLoginGateError] = React.useState<string>('');
  const [complianceModal, setComplianceModal] = React.useState<{
    open: boolean;
    tab: ComplianceTab;
  }>({ open: false, tab: 'privacy' });

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const refCode = extractReferralCodeFromSearch(window.location.search);
    if (refCode) {
      try {
        window.localStorage.setItem(PENDING_REFERRAL_CODE_KEY, refCode);
      } catch {
        // Ignore storage error
      }
    }
  }, []);

  const initialOwnerPreview = React.useMemo(() => isAutostartOwnerPreview(), []);
  const [adminDemoEnabled, setAdminDemoEnabled] = React.useState<boolean>(() =>
    loadAdminDemoDataEnabled(initialOwnerPreview)
  );
  const initialBundle = React.useMemo(
    () =>
      buildInitialWorkspaceBundle({
        isAdmin: initialOwnerPreview,
        includeAdminDemoData: initialOwnerPreview && loadAdminDemoDataEnabled(initialOwnerPreview),
        preferredCountry: userSettings.preferredCountry,
        baseCurrency: userSettings.baseCurrency,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [marketingOptIn, setMarketingOptIn] = React.useState<boolean>(
    loadStoredMarketingOptIn
  );
  const [campaignLead, setCampaignLead] = React.useState<CampaignLeadRecord | null>(null);
  const [profile, setProfile] = React.useState<UserProfile>(initialBundle.profile);
  const [accounts, setAccounts] = React.useState<CurrencyAccount[]>(initialBundle.accounts);
  const [holdings, setHoldings] = React.useState<Holding[]>(initialBundle.holdings);
  const [expenses, setExpenses] = React.useState<Expense[]>(initialBundle.expenses);
  const [alerts, setAlerts] = React.useState<MarketAlert[]>(initialBundle.alerts);
  const [auditLogs, setAuditLogs] = React.useState<AuditLog[]>(initialBundle.auditLogs);
  const [notifications, setNotifications] = React.useState<MarketNotification[]>(
    initialBundle.notifications
  );

  const [marketAssets, setMarketAssets] = React.useState<GlobalMarketAsset[]>(
    GLOBAL_MARKET_WATCHLIST
  );
  const [historySeries, setHistorySeries] = React.useState<HistoricalDataPoint[]>(
    GLOBAL_MARKET_HISTORY
  );
  const [milestones, setMilestones] =
    React.useState<HistoricalMilestone[]>(HISTORICAL_MILESTONES);
  const [marketSource, setMarketSource] = React.useState<'live' | 'baseline'>('baseline');
  const [lastUpdated, setLastUpdated] = React.useState<string>('Synced');
  const [isSyncingMarkets, setIsSyncingMarkets] = React.useState(false);

  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [proModalOpen, setProModalOpen] = React.useState(false);
  const [proSubscription, setProSubscription] = React.useState<ProSubscriptionState>(
    loadStoredSubscription
  );
  const [ownerPaidBanner, setOwnerPaidBanner] =
    React.useState<OwnerPaidBannerConfig | null>(loadStoredOwnerPaidBanner);
  const [adminBotPricing, setAdminBotPricing] =
    React.useState<AdminBotPricingConfig>(loadStoredAdminBotPricing);
  const [partnerReferrals, setPartnerReferrals] =
    React.useState<PartnerReferralsConfig>(loadStoredPartnerReferrals);
  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [txInitialMode, setTxInitialMode] = React.useState<TransactionMode>('fx_convert');
  const [txInitialSymbol, setTxInitialSymbol] = React.useState<string>('BTC');
  const [statusBanner, setStatusBanner] = React.useState<string>('');
  const [selectedAssetModal, setSelectedAssetModal] = React.useState<{
    asset: GlobalMarketAsset;
    isCustom: boolean;
  } | null>(null);
  const [inAppViewerTarget, setInAppViewerTarget] = React.useState<InAppViewerTarget | null>(null);
  const [exportModalState, setExportModalState] = React.useState<{
    open: boolean;
    initialSearch: string;
  }>({ open: false, initialSearch: '' });
  const [explorerOpen, setExplorerOpen] = React.useState(false);
  const [presentationState, setPresentationState] = React.useState<{
    open: boolean;
    mode: PresentationModalMode;
    slideIndex: number;
  }>({ open: false, mode: 'slides', slideIndex: 0 });
  const notifiedBreachesRef = React.useRef<Set<string>>(new Set());

  // Smart Link Routing:
  // - Verified data/research source links open INSIDE the app via InAppWebViewerModal.
  // - Referral / Open Account links (BINANCE_REFERRAL_LINK or data-external-browser="true")
  //   bypass interception and open directly in the user's default browser.
  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleGlobalExternalLinkClick = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const targetEl = e.target as HTMLElement | null;
      const anchor = targetEl?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute('download')) return;
      const rawHref = anchor.getAttribute('href') || '';
      if (!/^https?:\/\//i.test(rawHref)) return;
      try {
        const parsed = new URL(rawHref);
        if (parsed.origin === window.location.origin) return;
      } catch {
        return;
      }
      // Let referral / Open Account links open natively in the user's default browser
      if (
        shouldOpenInDefaultBrowser(
          rawHref,
          anchor.getAttribute('data-external-browser')
        )
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const label =
        anchor.getAttribute('aria-label') ||
        anchor.textContent?.trim() ||
        rawHref;
      setInAppViewerTarget({ url: rawHref, title: label });
    };
    document.addEventListener('click', handleGlobalExternalLinkClick, true);
    return () => document.removeEventListener('click', handleGlobalExternalLinkClick, true);
  }, []);

  // Global Quick Explorer keyboard shortcut (Ctrl+K / Cmd+K)
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setExplorerOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isPro = canReceiveOpportunityNotifications(proSubscription);
  const proSubRef = React.useRef(proSubscription);
  React.useEffect(() => {
    proSubRef.current = proSubscription;
  }, [proSubscription]);

  const marketingOptInRef = React.useRef(marketingOptIn);
  React.useEffect(() => {
    marketingOptInRef.current = marketingOptIn;
    try {
      window.localStorage.setItem(MARKETING_OPTIN_KEY, String(marketingOptIn));
    } catch {
      // Ignore storage quota errors
    }
  }, [marketingOptIn]);

  const dispatchOpportunityToProChannels = React.useCallback(
    async (payload: { symbol: string; title: string; detail: string; price?: number }) => {
      const sub = proSubRef.current;
      if (!canReceiveOpportunityNotifications(sub)) return;

      if (sub.mobilePushNotifications) {
        dispatchBrowserNotification(payload.title, payload.detail);
      }

      if (
        sub.email &&
        (sub.emailNotifications || sub.telegramNotifications || sub.whatsappNotifications)
      ) {
        try {
          await fetch('/api/notifications/opportunity', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: sub.email,
              channel: sub.mobilePushNotifications ? 'both' : 'email',
              symbol: payload.symbol,
              title: payload.title,
              detail: payload.detail,
              price: payload.price,
              telegramHandle: sub.telegramNotifications ? sub.telegramHandle : '',
              whatsappNumber: sub.whatsappNotifications ? sub.whatsappNumber : '',
            }),
          });
        } catch {
          // Ignore optional external relay errors on client
        }
      }
    },
    []
  );

  const volatilityBreaches = React.useMemo(
    () => evaluateGlobalVolatilityBreaches(marketAssets, volatilityThresholdPct),
    [marketAssets, volatilityThresholdPct]
  );

  // Automatically trigger alerts into the Notification Drawer & Pro channels ONLY for active Pro subscribers
  React.useEffect(() => {
    if (!isPro) return;
    const freshBreaches = volatilityBreaches.filter((b) => {
      const key = `${b.symbol}:${volatilityThresholdPct}:${b.change24h.toFixed(1)}`;
      if (notifiedBreachesRef.current.has(key)) return false;
      notifiedBreachesRef.current.add(key);
      return true;
    });

    if (freshBreaches.length > 0) {
      setNotifications((prev) => [
        ...freshBreaches.map((b) => ({
          id: `vol-${Date.now()}-${b.symbol}`,
          title: `${b.symbol} 24h Volatility Alert (${b.change24h >= 0 ? '+' : ''}${b.change24h.toFixed(2)}%)`,
          detail: b.warningMessage,
          symbol: b.symbol,
          severity: (b.severity === 'Critical' ? 'alert' : 'warning') as 'alert' | 'warning',
          timestamp: 'Auto-triggered',
          read: false,
        })),
        ...prev,
      ]);

      for (const b of freshBreaches.slice(0, 2)) {
        void dispatchOpportunityToProChannels({
          symbol: b.symbol,
          title: `${b.symbol} 24h Volatility Alert (${b.change24h >= 0 ? '+' : ''}${b.change24h.toFixed(2)}%)`,
          detail: b.warningMessage,
          price: b.price,
        });
      }
    }
  }, [isPro, volatilityBreaches, volatilityThresholdPct, dispatchOpportunityToProChannels]);

  // Startup Firestore connectivity check (and re-check when returning online)
  React.useEffect(() => {
    void testFirestoreConnection();
    const handleOnline = () => {
      void testFirestoreConnection();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Firebase Auth listener, Firestore workspace sync & legal Google campaign lead capture
  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void loadPartnerReferralsConfig()
          .then((cloudLinks) => {
            if (cloudLinks) {
              setPartnerReferrals(saveStoredPartnerReferrals(cloudLinks));
            }
          })
          .catch(() => null);
        try {
          const currentLocalSettings = userSettingsRef.current;
          const userIsAdmin = isAppAdminAccount(user.email, isAutostartOwnerPreview());
          const includeDemoForAdmin = loadAdminDemoDataEnabled(userIsAdmin);
          setAdminDemoEnabled(includeDemoForAdmin);
          const cleanSeedBundle = buildInitialWorkspaceBundle({
            isAdmin: userIsAdmin,
            includeAdminDemoData: includeDemoForAdmin,
            displayName: user.displayName || 'Investor',
            preferredCountry: currentLocalSettings.preferredCountry,
            baseCurrency: currentLocalSettings.baseCurrency,
          });

          const workspace = await loadOrBootstrapUserWorkspace(
            user.uid,
            user.displayName || 'Investor',
            {
              profile: cleanSeedBundle.profile,
              accounts: cleanSeedBundle.accounts,
              holdings: cleanSeedBundle.holdings,
              expenses: cleanSeedBundle.expenses,
              alerts: cleanSeedBundle.alerts,
              auditLogs: cleanSeedBundle.auditLogs,
            }
          );

          const resolvedCountry = userPickedCountryBeforeAuthRef.current
            ? currentLocalSettings.preferredCountry
            : workspace.profile.preferredCountry || currentLocalSettings.preferredCountry;
          const resolvedCurrency = userPickedCountryBeforeAuthRef.current
            ? currentLocalSettings.baseCurrency
            : workspace.profile.baseCurrency || currentLocalSettings.baseCurrency;

          const mergedProfile: UserProfile = {
            ...workspace.profile,
            preferredCountry: resolvedCountry,
            baseCurrency: resolvedCurrency,
          };

          setProfile(mergedProfile);
          setUserSettings((prev) => ({
            ...prev,
            preferredCountry: resolvedCountry,
            baseCurrency: resolvedCurrency,
          }));

          if (userPickedCountryBeforeAuthRef.current) {
            userPickedCountryBeforeAuthRef.current = false;
            void syncProfilePreferences(user.uid, {
              displayName: mergedProfile.displayName,
              baseCurrency: resolvedCurrency,
              preferredCountry: resolvedCountry,
              strategyProfile: mergedProfile.strategyProfile,
            });
          }

          setAccounts(workspace.accounts);
          setHoldings(workspace.holdings);
          setExpenses(workspace.expenses);
          setAlerts(workspace.alerts);
          setAuditLogs(workspace.auditLogs);
          setNotifications(userIsAdmin && includeDemoForAdmin ? SEED_NOTIFICATIONS : []);
        } catch (err) {
          console.warn('Workspace sync deferred (offline/network):', err instanceof Error ? err.message : err);
        }

        if (user.email) {
          try {
            const sub = proSubRef.current;
            const savedLead = await upsertCampaignLead({
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || 'Investor',
              marketingOptIn: marketingOptInRef.current,
              consentVersion: CAMPAIGN_CONSENT_VERSION,
              campaignTag: CAMPAIGN_DEFAULT_TAG,
              subscriptionStatus: sub.status,
              telegramOptIn: sub.telegramNotifications,
              whatsappOptIn: sub.whatsappNotifications,
            });
            if (savedLead) setCampaignLead(savedLead);
          } catch (err) {
            console.warn('Campaign lead sync deferred:', err instanceof Error ? err.message : err);
          }
        }
        try {
          const remoteBanner = await loadOwnerPaidBanner();
          if (remoteBanner !== null) {
            setOwnerPaidBanner(remoteBanner);
            try {
              window.localStorage.setItem(
                OWNER_PAID_BANNER_STORAGE_KEY,
                JSON.stringify(remoteBanner)
              );
            } catch {
              // Ignore storage errors
            }
          }
        } catch (err) {
          console.warn('Owner paid banner sync deferred:', err instanceof Error ? err.message : err);
        }
        try {
          const remoteBotPricing = await loadAdminBotPricing();
          if (remoteBotPricing) {
            const cleanPricing = resolveAdminPricing(remoteBotPricing);
            setAdminBotPricing(cleanPricing);
            try {
              window.localStorage.setItem(
                ADMIN_BOT_PRICING_STORAGE_KEY,
                JSON.stringify(cleanPricing)
              );
            } catch {
              // Ignore storage errors
            }
          }
        } catch (err) {
          console.warn('Admin bot pricing sync deferred:', err instanceof Error ? err.message : err);
        }
      } else {
        setCampaignLead(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const syncGlobalMarkets = React.useCallback(async () => {
    setIsSyncingMarkets(true);
    try {
      const [liveRes, histRes] = await Promise.all([
        fetch('/api/markets/live'),
        fetch('/api/markets/history'),
      ]);

      if (liveRes.ok) {
        const liveData = await liveRes.json();
        if (Array.isArray(liveData.assets)) {
          setMarketAssets(liveData.assets);
          setMarketSource(liveData.source === 'live' ? 'live' : 'baseline');
          setLastUpdated(
            new Date(liveData.updatedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })
          );

          const priceMap: Record<string, { price: number; change24h: number }> = {};
          for (const a of liveData.assets as GlobalMarketAsset[]) {
            priceMap[a.symbol] = { price: a.price, change24h: a.change24h };
          }

          setHoldings((prev) =>
            prev.map((h) =>
              priceMap[h.symbol]
                ? {
                    ...h,
                    currentPrice: priceMap[h.symbol].price,
                    change24h: priceMap[h.symbol].change24h,
                  }
                : h
            )
          );

          setAlerts((prevAlerts) => {
            const { updatedAlerts, newlyTriggered } = evaluateMarketAlerts(
              prevAlerts,
              priceMap
            );
            if (
              newlyTriggered.length > 0 &&
              canReceiveOpportunityNotifications(proSubRef.current)
            ) {
              for (const t of newlyTriggered) {
                void dispatchOpportunityToProChannels({
                  symbol: t.symbol,
                  title: `${t.symbol} Price Alert Triggered`,
                  detail: `${t.assetName} crossed ${t.condition} ${t.targetPrice} (Current: ${t.currentPrice}).`,
                  price: t.currentPrice,
                });
              }
              setNotifications((prevNotifs) => [
                ...newlyTriggered.map((t) => ({
                  id: `not-${Date.now()}-${t.symbol}`,
                  title: `${t.symbol} Price Alert Triggered`,
                  detail: `${t.assetName} crossed ${t.condition} ${t.targetPrice} (Current: ${t.currentPrice}).`,
                  symbol: t.symbol,
                  severity: 'alert' as const,
                  timestamp: 'Just now',
                  read: false,
                })),
                ...prevNotifs,
              ]);
            }
            return updatedAlerts;
          });
        }
      }

      if (histRes.ok) {
        const histData = await histRes.json();
        if (Array.isArray(histData.series)) {
          setHistorySeries(histData.series);
        }
        if (Array.isArray(histData.milestones)) {
          setMilestones(histData.milestones);
        }
      }
    } catch {
      // Retain baseline data silently on offline fallback
    } finally {
      setIsSyncingMarkets(false);
    }
  }, [dispatchOpportunityToProChannels]);

  // Load Day 1 history & live global quotes on startup
  React.useEffect(() => {
    void syncGlobalMarkets();
  }, [syncGlobalMarkets]);

  const showNotice = React.useCallback((message: string) => {
    setStatusBanner(message);
    setTimeout(() => {
      setStatusBanner((cur) => (cur === message ? '' : cur));
    }, 4500);
  }, []);

  const appendAudit = React.useCallback(
    (entry: Omit<AuditLog, 'id' | 'timestamp'>) => {
      const log: AuditLog = {
        ...entry,
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      setAuditLogs((prev) => [log, ...prev]);
      if (firebaseUser) {
        void syncAppendAuditLog(firebaseUser.uid, log);
      }
    },
    [firebaseUser]
  );

  const summary = React.useMemo(
    () => computePortfolioSummary(accounts, holdings, profile.baseCurrency),
    [accounts, holdings, profile.baseCurrency]
  );

  const risk = React.useMemo(
    () => computeRiskAssessment(accounts, holdings, profile.baseCurrency),
    [accounts, holdings, profile.baseCurrency]
  );

  const health = React.useMemo(
    () => computeFinancialHealth(expenses, accounts, profile.baseCurrency),
    [expenses, accounts, profile.baseCurrency]
  );

  const screenerRows = React.useMemo(
    () =>
      buildScreenerDataset(
        prioritizeAssetsForCountry(marketAssets, profile.preferredCountry),
        profile.baseCurrency
      ),
    [marketAssets, profile.preferredCountry, profile.baseCurrency]
  );

  const handleToggleTheme = React.useCallback(() => {
    setUserSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const handleToggleWatchlist = React.useCallback(
    (symbol: string) => {
      setUserSettings((prev) => {
        const exists = prev.watchlistSymbols.includes(symbol);
        const nextList = exists
          ? prev.watchlistSymbols.filter((s) => s !== symbol)
          : [symbol, ...prev.watchlistSymbols];
        return { ...prev, watchlistSymbols: nextList };
      });
    },
    []
  );

  const handleOpenExternalInApp = React.useCallback((url: string, title?: string) => {
    setInAppViewerTarget({ url, title });
  }, []);

  const handleOpenDataSources = React.useCallback(() => {
    setInAppViewerTarget({
      url: 'app://data-sources',
      title: 'Verified Institutional Data Sources & Exchanges',
    });
  }, []);

  const handleOpenExportModal = React.useCallback((defaultSearch = '') => {
    setExportModalState({ open: true, initialSearch: defaultSearch });
  }, []);

  const handleQuickCsvExport = React.useCallback(
    (searchQuery: string) => {
      const result = downloadInstitutionalCsv({
        kind: 'screener',
        baseCurrency: profile.baseCurrency,
        preferredCountry: profile.preferredCountry,
        searchQuery,
        screenerRows,
        holdings,
        accounts,
        alerts,
        summary,
        risk,
      });
      showNotice(`CSV exported: ${result.filename} (${result.rowCount} assets).`);
    },
    [
      profile.baseCurrency,
      profile.preferredCountry,
      screenerRows,
      holdings,
      accounts,
      alerts,
      summary,
      risk,
      showNotice,
    ]
  );

  const handleQuickPdfExport = React.useCallback(
    (searchQuery: string) => {
      void (async () => {
        try {
          const result = await downloadInstitutionalPdf({
            kind: 'screener',
            baseCurrency: profile.baseCurrency,
            preferredCountry: profile.preferredCountry,
            searchQuery,
            screenerRows,
            holdings,
            accounts,
            alerts,
            summary,
            risk,
          });
          showNotice(`PDF report exported: ${result.filename} (${result.rowCount} assets).`);
        } catch {
          showNotice('PDF generation encountered an issue. Try CSV export or retry.');
        }
      })();
    },
    [
      profile.baseCurrency,
      profile.preferredCountry,
      screenerRows,
      holdings,
      accounts,
      alerts,
      summary,
      risk,
      showNotice,
    ]
  );

  const handleChangePreferredCountry = (country: CountryCode) => {
    const nextCurrency = getCountryConfig(country).defaultCurrency;
    if (!firebaseUser) {
      userPickedCountryBeforeAuthRef.current = true;
    }
    setUserSettings((prev) => ({
      ...prev,
      preferredCountry: country,
      baseCurrency: nextCurrency,
    }));
    const nextProfile: UserProfile = {
      ...profile,
      preferredCountry: country,
      baseCurrency: nextCurrency,
    };
    setProfile(nextProfile);
    if (firebaseUser) {
      void syncProfilePreferences(firebaseUser.uid, {
        displayName: nextProfile.displayName,
        baseCurrency: nextProfile.baseCurrency,
        preferredCountry: nextProfile.preferredCountry,
        strategyProfile: nextProfile.strategyProfile,
      });
    }
  };

  const handleChangeBaseCurrency = (currency: CurrencyCode) => {
    setUserSettings((prev) => ({
      ...prev,
      baseCurrency: currency,
    }));
    const nextProfile = { ...profile, baseCurrency: currency };
    setProfile(nextProfile);
    if (firebaseUser) {
      void syncProfilePreferences(firebaseUser.uid, {
        displayName: nextProfile.displayName,
        baseCurrency: nextProfile.baseCurrency,
        preferredCountry: nextProfile.preferredCountry,
        strategyProfile: nextProfile.strategyProfile,
      });
    }
  };

  const handleChangeStrategy = (strategyProfile: StrategyProfile) => {
    const nextProfile = { ...profile, strategyProfile };
    setProfile(nextProfile);
    if (firebaseUser) {
      void syncProfilePreferences(firebaseUser.uid, {
        displayName: nextProfile.displayName,
        baseCurrency: nextProfile.baseCurrency,
        preferredCountry: nextProfile.preferredCountry,
        strategyProfile: nextProfile.strategyProfile,
      });
    }
  };

  const handleUpdateSecurity = (
    security: Pick<UserProfile, 'mfaEnabled' | 'mfaThresholdUsd' | 'biometricEnabled'>
  ) => {
    setProfile((prev) => ({ ...prev, ...security }));
    appendAudit({
      action: 'Security Policy Updated',
      summary: `MFA ${security.mfaEnabled ? 'Enabled' : 'Disabled'} (Threshold $${security.mfaThresholdUsd}), Biometrics ${security.biometricEnabled ? 'Active' : 'Paused'}.`,
      mfaVerified: true,
      status: 'completed',
    });
    if (firebaseUser) {
      void syncProfileSecurity(firebaseUser.uid, security);
    }
  };

  const handleExecuteTransaction = (payload: TransactionSubmitPayload) => {
    if (payload.mode === 'buy' && payload.symbol && payload.quantity) {
      const asset = marketAssets.find((a) => a.symbol === payload.symbol);
      if (!asset) return;

      const costInSource = convertCurrency(
        payload.quantity * asset.price,
        asset.currency,
        payload.sourceCurrency
      );

      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.currency !== payload.sourceCurrency) return acc;
          const nextBal = Math.max(0, acc.balance - costInSource);
          if (firebaseUser) void syncAccountBalance(firebaseUser.uid, acc.id, nextBal);
          return { ...acc, balance: nextBal };
        })
      );

      setHoldings((prev) => {
        const existing = prev.find((h) => h.symbol === asset.symbol);
        if (existing) {
          const totalQty = existing.quantity + payload.quantity!;
          const weightedAvg =
            (existing.quantity * existing.avgBuyPrice +
              payload.quantity! * asset.price) /
            totalQty;
          const updated: Holding = {
            ...existing,
            quantity: Number(totalQty.toFixed(6)),
            avgBuyPrice: Number(weightedAvg.toFixed(2)),
            currentPrice: asset.price,
          };
          if (firebaseUser) void syncUpsertHolding(firebaseUser.uid, updated, false);
          return prev.map((h) => (h.id === existing.id ? updated : h));
        }

        const created: Holding = {
          id: `hold-${asset.symbol.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now()}`,
          symbol: asset.symbol,
          name: asset.name,
          assetClass: asset.assetClass,
          exchange: asset.exchange,
          currency: asset.currency,
          quantity: payload.quantity!,
          avgBuyPrice: asset.price,
          currentPrice: asset.price,
          change24h: asset.change24h,
          volatility: asset.volatility,
        };
        if (firebaseUser) void syncUpsertHolding(firebaseUser.uid, created, true);
        return [created, ...prev];
      });

      const summaryText = `Bought ${payload.quantity} ${asset.symbol} funded from ${payload.sourceCurrency} (${formatMoney(costInSource, payload.sourceCurrency)}).`;
      appendAudit({
        action: 'Asset Purchase Executed',
        summary: summaryText,
        mfaVerified: payload.mfaVerified,
        status: 'completed',
      });
      showNotice(summaryText);
    } else if (payload.mode === 'sell' && payload.symbol && payload.quantity) {
      const asset = marketAssets.find((a) => a.symbol === payload.symbol);
      if (!asset) return;

      const proceedsInSource = convertCurrency(
        payload.quantity * asset.price,
        asset.currency,
        payload.sourceCurrency
      );

      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.currency !== payload.sourceCurrency) return acc;
          const nextBal = acc.balance + proceedsInSource;
          if (firebaseUser) void syncAccountBalance(firebaseUser.uid, acc.id, nextBal);
          return { ...acc, balance: nextBal };
        })
      );

      setHoldings((prev) =>
        prev
          .map((h) => {
            if (h.symbol !== asset.symbol) return h;
            const nextQty = Math.max(0, Number((h.quantity - payload.quantity!).toFixed(6)));
            const updated = { ...h, quantity: nextQty };
            if (firebaseUser) void syncUpsertHolding(firebaseUser.uid, updated, false);
            return updated;
          })
          .filter((h) => h.quantity > 0)
      );

      const summaryText = `Sold ${payload.quantity} ${asset.symbol} into ${payload.sourceCurrency} (+${formatMoney(proceedsInSource, payload.sourceCurrency)}).`;
      appendAudit({
        action: 'Asset Sale Executed',
        summary: summaryText,
        mfaVerified: payload.mfaVerified,
        status: 'completed',
      });
      showNotice(summaryText);
    } else if (payload.mode === 'fx_convert' && payload.targetCurrency) {
      const converted = convertCurrency(
        payload.amount,
        payload.sourceCurrency,
        payload.targetCurrency
      );

      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.currency === payload.sourceCurrency) {
            const nextBal = Math.max(0, acc.balance - payload.amount);
            if (firebaseUser) void syncAccountBalance(firebaseUser.uid, acc.id, nextBal);
            return { ...acc, balance: nextBal };
          }
          if (acc.currency === payload.targetCurrency) {
            const nextBal = acc.balance + converted;
            if (firebaseUser) void syncAccountBalance(firebaseUser.uid, acc.id, nextBal);
            return { ...acc, balance: nextBal };
          }
          return acc;
        })
      );

      const summaryText = `Converted ${formatMoney(payload.amount, payload.sourceCurrency)} to ${formatMoney(converted, payload.targetCurrency)}.`;
      appendAudit({
        action: 'FX Account Conversion',
        summary: summaryText,
        mfaVerified: payload.mfaVerified,
        status: 'completed',
      });
      showNotice(summaryText);
    } else if (payload.mode === 'deposit') {
      setAccounts((prev) =>
        prev.map((acc) => {
          if (acc.currency !== payload.sourceCurrency) return acc;
          const nextBal = acc.balance + payload.amount;
          if (firebaseUser) void syncAccountBalance(firebaseUser.uid, acc.id, nextBal);
          return { ...acc, balance: nextBal };
        })
      );

      const summaryText = `Deposited ${formatMoney(payload.amount, payload.sourceCurrency)} into ${payload.sourceCurrency} account.`;
      appendAudit({
        action: 'Cash Deposit Settled',
        summary: summaryText,
        mfaVerified: payload.mfaVerified,
        status: 'completed',
      });
      showNotice(summaryText);
    }
  };

  const handleAddExpense = (entry: Omit<Expense, 'id'>) => {
    const created: Expense = {
      ...entry,
      id: `exp-${Date.now()}`,
    };
    setExpenses((prev) => [created, ...prev]);

    setAccounts((prev) =>
      prev.map((acc) => {
        if (acc.currency !== entry.currency) return acc;
        const delta = entry.type === 'income' ? entry.amount : -entry.amount;
        const nextBal = Math.max(0, acc.balance + delta);
        if (firebaseUser) void syncAccountBalance(firebaseUser.uid, acc.id, nextBal);
        return { ...acc, balance: nextBal };
      })
    );

    if (firebaseUser) {
      void syncCreateExpense(firebaseUser.uid, created);
    }
    showNotice(
      `Logged ${entry.merchant} (${entry.category}) — ${formatMoney(
        entry.amount,
        entry.currency
      )}.`
    );
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    if (firebaseUser) {
      void syncDeleteExpense(firebaseUser.uid, id);
    }
  };

  const handleCreateAlert = (input: Omit<MarketAlert, 'id' | 'triggered'>) => {
    if (!isPro) {
      setProModalOpen(true);
      return;
    }

    const triggered =
      (input.condition === 'above' && input.currentPrice >= input.targetPrice) ||
      (input.condition === 'below' && input.currentPrice <= input.targetPrice);

    const created: MarketAlert = {
      ...input,
      id: `alt-${Date.now()}`,
      triggered,
    };
    setAlerts((prev) => [created, ...prev]);

    if (triggered) {
      void dispatchOpportunityToProChannels({
        symbol: created.symbol,
        title: `${created.symbol} Target Price Alert Triggered`,
        detail: `${created.assetName} is already at ${created.currentPrice}, matching ${created.condition} ${created.targetPrice}.`,
        price: created.currentPrice,
      });
      setNotifications((prev) => [
        {
          id: `not-${Date.now()}`,
          title: `${created.symbol} Alert Immediately Triggered`,
          detail: `${created.assetName} is already at ${created.currentPrice}, matching ${created.condition} ${created.targetPrice}.`,
          symbol: created.symbol,
          severity: 'alert',
          timestamp: 'Just now',
          read: false,
        },
        ...prev,
      ]);
    }
    if (firebaseUser) {
      void syncCreateAlert(firebaseUser.uid, created);
    }
    showNotice(`Pro alert created for ${created.symbol} (Gmail & Push active).`);
  };

  const handleSubscriptionActivated = (next: ProSubscriptionState) => {
    proSubRef.current = next;
    setProSubscription(next);
    try {
      window.localStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    if (firebaseUser) {
      void syncCampaignProChannels(firebaseUser.uid, {
        subscriptionStatus: 'active',
        telegramOptIn: next.telegramNotifications,
        whatsappOptIn: next.whatsappNotifications,
      }).catch(() => {});
    }
    const extraChannels = [
      next.telegramNotifications ? `Telegram (${next.telegramHandle})` : null,
      next.whatsappNotifications ? `WhatsApp (${next.whatsappNumber})` : null,
    ].filter(Boolean);
    const channelSuffix = extraChannels.length > 0 ? ` + ${extraChannels.join(' & ')}` : '';
    appendAudit({
      action: 'Pro Subscription Activated ($10/mo)',
      summary: `Google Pay (${next.paymentMethod}) · Alerts active for ${next.email}${channelSuffix}.`,
      mfaVerified: true,
      status: 'completed',
    });
    setNotifications((prev) => [
      {
        id: `pro-welcome-${Date.now()}`,
        title: 'Pro Investment Opportunity Alerts Unlocked',
        detail: `Subscribed at $${next.priceUsdPerMonth}/month. Live Strong Buy & 24h volatility alerts will be sent to ${next.email}, Mobile Push${channelSuffix}.`,
        symbol: 'PRO',
        severity: 'info',
        timestamp: 'Just now',
        read: false,
      },
      ...prev,
    ]);
    showNotice(`Smart Investment- AI Research Pro active for ${next.email} ($10/month).`);
  };

  const handleCancelSubscription = () => {
    proSubRef.current = DEFAULT_PRO_SUBSCRIPTION;
    setProSubscription(DEFAULT_PRO_SUBSCRIPTION);
    try {
      window.localStorage.removeItem(PRO_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    if (firebaseUser) {
      void syncCampaignProChannels(firebaseUser.uid, {
        subscriptionStatus: 'free',
        telegramOptIn: false,
        whatsappOptIn: false,
      }).catch(() => {});
    }
    showNotice('Pro subscription paused. Investment opportunity notifications are now locked.');
  };

  const handleSendTestProNotification = async () => {
    const topAsset = marketAssets.find((a) => a.symbol === 'NVDA') || marketAssets[0];
    const title = `${topAsset.symbol} Strong Buy Opportunity Alert`;
    const detail = `${topAsset.name} (${formatMoney(topAsset.price, topAsset.currency)}, ${topAsset.change24h >= 0 ? '+' : ''}${topAsset.change24h.toFixed(2)}% 24h) flagged by Smart Investment- AI Research scanner.`;
    await dispatchOpportunityToProChannels({
      symbol: topAsset.symbol,
      title,
      detail,
      price: topAsset.price,
    });
    setNotifications((prev) => [
      {
        id: `pro-test-${Date.now()}`,
        title,
        detail: `${detail} Delivered to ${proSubscription.email}.`,
        symbol: topAsset.symbol,
        severity: 'alert',
        timestamp: 'Just now',
        read: false,
      },
      ...prev,
    ]);
  };

  const handleToggleAlert = (id: string) => {
    setAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        const updated = { ...a, active: !a.active };
        if (firebaseUser) void syncUpdateAlertStatus(firebaseUser.uid, updated);
        return updated;
      })
    );
  };

  const handleDeleteAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    if (firebaseUser) {
      void syncDeleteAlert(firebaseUser.uid, id);
    }
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setLoginGateError('');
    try {
      await signInWithGoogleAccount();
      showNotice('Signed in with Google. Cloud portfolio sync active.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in popup was closed or blocked. Please select a Google account to continue.';
      setLoginGateError(msg);
      showNotice(msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleToggleMarketingOptIn = (next: boolean) => {
    setMarketingOptIn(next);
    if (firebaseUser) {
      void updateCampaignMarketingConsent(
        firebaseUser.uid,
        next,
        CAMPAIGN_CONSENT_VERSION
      ).catch(() => {});
      setCampaignLead((prev) => (prev ? { ...prev, marketingOptIn: next } : prev));
    }
    showNotice(
      next
        ? '$10 Pro promotional updates enabled for your Google email.'
        : 'Opted out of promotional campaign emails.'
    );
  };

  const handleSignOut = async () => {
    try {
      await signOutAccount();
      showNotice('Signed out of your Google account.');
    } catch {
      // Ignore sign-out errors
    }
  };

  const handleSaveOwnerPaidBanner = async (banner: OwnerPaidBannerConfig) => {
    let saved = banner;
    if (firebaseUser) {
      saved = await saveOwnerPaidBanner(firebaseUser.uid, banner);
    }
    setOwnerPaidBanner(saved);
    try {
      window.localStorage.setItem(OWNER_PAID_BANNER_STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage errors
    }
    showNotice(
      saved.enabled
        ? 'Owner Paid Banner saved for Pro users (Google AdSense remains Free-user only).'
        : 'Custom Paid Banner paused — Pro users now see the Default Motivational Community Share Ad.'
    );
  };

  const handleResetOwnerPaidBanner = async () => {
    if (firebaseUser) {
      await clearOwnerPaidBanner();
    }
    setOwnerPaidBanner(null);
    try {
      window.localStorage.removeItem(OWNER_PAID_BANNER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    showNotice('Reset to Default Motivational Investor Community Share Ad for Paid Pro users.');
  };

  const handleSaveAdminBotPricing = async (config: AdminBotPricingConfig) => {
    let saved = resolveAdminPricing(config);
    if (firebaseUser) {
      saved = await saveAdminBotPricing(firebaseUser.uid, saved);
    } else {
      saved = { ...saved, updatedAt: new Date().toISOString().slice(0, 10) };
    }
    setAdminBotPricing(saved);
    try {
      window.localStorage.setItem(ADMIN_BOT_PRICING_STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage errors
    }
    showNotice(
      `Admin Bot Rates updated live: ${formatAdminPricingSummary(saved, 'USD')} (${saved.trialDays}d trial).`
    );
  };

  const handleResetAdminBotPricing = async () => {
    if (firebaseUser) {
      await resetAdminBotPricing();
    }
    setAdminBotPricing(DEFAULT_ADMIN_BOT_PRICING);
    try {
      window.localStorage.removeItem(ADMIN_BOT_PRICING_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    showNotice('Reset Binance AI Bot pricing to default ($4/wk + 10% HWM Fuel, 15d trial).');
  };

  const handleSavePartnerReferrals = async (config: PartnerReferralsConfig) => {
    let saved = saveStoredPartnerReferrals(config);
    if (firebaseUser) {
      saved = await savePartnerReferralsConfig(firebaseUser.uid, saved);
      saved = saveStoredPartnerReferrals(saved);
    }
    setPartnerReferrals(saved);
    showNotice(
      `Published ${saved.links.filter((l) => l.enabled).length} official partner referral link(s) globally for all users.`
    );
  };

  const handleResetPartnerReferrals = async () => {
    if (firebaseUser) {
      await resetPartnerReferralsConfig();
    }
    const reset = saveStoredPartnerReferrals(DEFAULT_PARTNER_REFERRALS_CONFIG);
    setPartnerReferrals(reset);
    showNotice('Reset official partner referral links to default Binance referral (GRO_28502_B1NQZ).');
  };

  const autostartBypass = React.useMemo(() => isAutostartTestBypass(), []);
  const autostartOwnerPreview = React.useMemo(() => isAutostartOwnerPreview(), []);

  const isCurrentUserAdmin = isAppAdminAccount(
    firebaseUser?.email,
    autostartOwnerPreview
  );

  // Server-verified Real Bot access (Admin Free, Admin Allowlist Free/Custom, or 15-day free trial)
  const [realBotAccess, setRealBotAccess] = React.useState<RealBotSelfAccessState | null>(null);
  const [realBotAccessRefreshTick, setRealBotAccessRefreshTick] = React.useState(0);
  const [enrollVideoOpen, setEnrollVideoOpen] = React.useState(false);
  const [realBotPromoModalOpen, setRealBotPromoModalOpen] = React.useState(false);

  const REAL_BOT_PROMO_DISMISSED_KEY = 'smart_invest_real_bot_promo_dismissed_v1';

  React.useEffect(() => {
    let cancelled = false;
    const loadAccess = async () => {
      try {
        const token = firebaseUser
          ? await auth.currentUser?.getIdToken().catch(() => null)
          : null;
        const headers: Record<string, string> = token
          ? { Authorization: `Bearer ${token}` }
          : {};
        const trialDays = adminBotPricing.trialDays ?? 15;
        const res = await fetch(
          `/api/real-bot/access/me?trialDays=${encodeURIComponent(String(trialDays))}`,
          { headers }
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          access?: RealBotSelfAccessState;
        } | null;
        if (!cancelled && data?.ok && data.access) {
          setRealBotAccess(data.access);
        }
      } catch {
        // Non-blocking fallback
      }
    };
    void loadAccess();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, adminBotPricing.trialDays, realBotAccessRefreshTick]);

  // Recurring in-app Real Bot promo modal after 15-day trial expiry (never shown to Admin or allowlisted VIPs)
  React.useEffect(() => {
    if (!firebaseUser || isCurrentUserAdmin || !realBotAccess) return;
    if (realBotAccess.role !== 'standard') return;
    let lastDismissedMs = 0;
    try {
      lastDismissedMs = Number(window.localStorage.getItem(REAL_BOT_PROMO_DISMISSED_KEY) || 0) || 0;
    } catch {
      lastDismissedMs = 0;
    }
    if (shouldShowRecurringPromoModal({ access: realBotAccess, lastDismissedAtMs: lastDismissedMs })) {
      const t = window.setTimeout(() => setRealBotPromoModalOpen(true), 2200);
      return () => window.clearTimeout(t);
    }
  }, [firebaseUser, isCurrentUserAdmin, realBotAccess]);

  const postTrialSignalsLocked = React.useMemo(
    () => shouldGateLiveSignalsAndGems(realBotAccess, isCurrentUserAdmin),
    [realBotAccess, isCurrentUserAdmin]
  );

  // Ad-Free strictly for Admin, Allowlisted Free accounts, Pro, or active Real Bot subscribers
  const isAdFreeUser =
    isPro ||
    isCurrentUserAdmin ||
    Boolean(realBotAccess?.freeForever);

  const dismissRealBotPromoModal = React.useCallback(() => {
    setRealBotPromoModalOpen(false);
    try {
      window.localStorage.setItem(REAL_BOT_PROMO_DISMISSED_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const unreadCount = notifications.filter((n) => {
    if (n.read) return false;
    if (isPro) return true;
    if (isRealBotStoppedNotification(n)) return true;
    if (isCurrentUserAdmin && n.id.startsWith('admin-daily-6pm-')) return true;
    return false;
  }).length;

  // Daily 6:00 PM local-time Admin Report App Notification scheduler (24h Stats + Kya Sikhe + Asar + Savdhani)
  const [admin6PmDeliveredKey, setAdmin6PmDeliveredKey] = React.useState<string | null>(
    loadAdminDaily6PmDeliveredKey
  );
  const [isSendingAdmin6PmReport, setIsSendingAdmin6PmReport] = React.useState(false);
  const [adminScheduleTick, setAdminScheduleTick] = React.useState(() => Date.now());
  const delivering6PmRef = React.useRef(false);

  const deliverAdminDaily6PmReport = React.useCallback(
    async (forceNow: boolean = false) => {
      if (!isCurrentUserAdmin || delivering6PmRef.current) return;
      const now = new Date();
      const todayKey = getLocalDateKey(now);
      const currentDelivered = loadAdminDaily6PmDeliveredKey();
      if (!forceNow && !shouldDeliverDaily6PmAdminReport(now, currentDelivered)) {
        return;
      }
      delivering6PmRef.current = true;
      if (forceNow) setIsSendingAdmin6PmReport(true);
      try {
        const res = await fetch('/api/binance-bot/hourly-study/digest');
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          digest?: AdminDailyLearningDigest;
        };
        if (!json.ok || !json.digest) return;

        const timeLabel = forceNow
          ? `6:00 PM Brief (${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
          : '6:00 PM Daily';
        const notifItem: MarketNotification = buildAdminDaily6PmNotificationItem(
          json.digest,
          todayKey,
          timeLabel
        );

        saveAdminDaily6PmDeliveredKey(todayKey);
        setAdmin6PmDeliveredKey(todayKey);

        const existingSaved = loadStoredAdminDaily6PmNotifs();
        const nextSaved = [
          notifItem,
          ...existingSaved.filter((n) => n.id !== notifItem.id),
        ].slice(0, 14);
        saveStoredAdminDaily6PmNotifs(nextSaved);

        setNotifications((prev) => [
          notifItem,
          ...prev.filter((n) => n.id !== notifItem.id),
        ]);

        dispatchBrowserNotification(notifItem.title, notifItem.detail);
      } catch {
        // Non-fatal
      } finally {
        delivering6PmRef.current = false;
        if (forceNow) setIsSendingAdmin6PmReport(false);
      }
    },
    [isCurrentUserAdmin]
  );

  // Hydrate previously delivered 6:00 PM admin reports & check every 30s for 6:00 PM local trigger
  React.useEffect(() => {
    if (!isCurrentUserAdmin) return;
    const saved = loadStoredAdminDaily6PmNotifs();
    if (saved.length > 0) {
      setNotifications((prev) => {
        const existingIds = new Set(prev.map((n) => n.id));
        const missing = saved.filter((n) => !existingIds.has(n.id));
        return missing.length > 0 ? [...missing, ...prev] : prev;
      });
    }
    void deliverAdminDaily6PmReport(false);
    const timer = window.setInterval(() => {
      setAdminScheduleTick(Date.now());
      void deliverAdminDaily6PmReport(false);
    }, 30 * 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [isCurrentUserAdmin, deliverAdminDaily6PmReport]);

  const admin6PmScheduleLabel = React.useMemo(
    () => formatNextDaily6PmScheduleLabel(new Date(adminScheduleTick), admin6PmDeliveredKey),
    [adminScheduleTick, admin6PmDeliveredKey]
  );

  const handleOpenAdminTodayReport = React.useCallback(() => {
    setNotificationsOpen(false);
    setActiveTab('overview');
    window.setTimeout(() => {
      document
        .getElementById('admin-today-report')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }, [setActiveTab]);

  // Monitor Real Spot & Real Futures bot stopped state for ALL users and notify with 1-tap Start Bot jump
  const realBotStoppedSignaturesRef = React.useRef<Record<string, string>>({});
  const realBotStoppedDismissedRef = React.useRef<Record<string, string>>(
    loadRealBotStoppedDismissed()
  );

  React.useEffect(() => {
    let cancelled = false;
    const checkRealBotsStoppedStatus = async () => {
      try {
        const [runtimeRes, liveRes, futRes] = await Promise.all([
          fetch('/api/binance-bot/runtime-state').catch(() => null),
          fetch('/api/binance-bot/live/status').catch(() => null),
          fetch('/api/binance-futures/status').catch(() => null),
        ]);
        if (cancelled || !runtimeRes?.ok) return;

        const runtimeJson = (await runtimeRes.json()) as {
          ok?: boolean;
          real_spot?: {
            isRunning?: boolean;
            lastStopReason?: string | null;
            lastStopTriggerCode?: string | null;
            lastStoppedAtIso?: string | null;
          };
          real_futures?: {
            isRunning?: boolean;
            lastStopReason?: string | null;
            lastStopTriggerCode?: string | null;
            lastStoppedAtIso?: string | null;
          };
        };
        if (!runtimeJson.ok || cancelled) return;

        const liveJson = liveRes?.ok
          ? ((await liveRes.json().catch(() => null)) as {
              connected?: boolean;
              message?: string;
              freeUsdtBalance?: number;
            } | null)
          : null;
        const futJson = futRes?.ok
          ? ((await futRes.json().catch(() => null)) as {
              connected?: boolean;
              message?: string;
            } | null)
          : null;

        const { alerts, signaturesById } = buildRealBotStoppedNotifications({
          realSpot: runtimeJson.real_spot
            ? {
                botId: 'real_spot',
                isRunning: Boolean(runtimeJson.real_spot.isRunning),
                lastStopReason: runtimeJson.real_spot.lastStopReason ?? null,
                lastStopTriggerCode: runtimeJson.real_spot.lastStopTriggerCode ?? null,
                lastStoppedAtIso: runtimeJson.real_spot.lastStoppedAtIso ?? null,
                apiConnected: liveJson?.connected,
                apiMessage: liveJson?.message ?? null,
                freeUsdtBalance: liveJson?.freeUsdtBalance ?? null,
              }
            : null,
          realFutures: runtimeJson.real_futures
            ? {
                botId: 'real_futures',
                isRunning: Boolean(runtimeJson.real_futures.isRunning),
                lastStopReason: runtimeJson.real_futures.lastStopReason ?? null,
                lastStopTriggerCode: runtimeJson.real_futures.lastStopTriggerCode ?? null,
                lastStoppedAtIso: runtimeJson.real_futures.lastStoppedAtIso ?? null,
                apiConnected: futJson?.connected,
                apiMessage: futJson?.message ?? null,
              }
            : null,
        });

        if (cancelled) return;
        const prevSigs = realBotStoppedSignaturesRef.current;
        setNotifications((prev) => {
          const { next, newlyTriggered } = mergeRealBotStoppedNotifications(
            prev,
            alerts,
            signaturesById,
            realBotStoppedDismissedRef.current,
            prevSigs
          );
          if (newlyTriggered.length > 0 && Object.keys(prevSigs).length > 0) {
            for (const item of newlyTriggered) {
              dispatchBrowserNotification(item.title, item.detail);
            }
          }
          return next;
        });
        realBotStoppedSignaturesRef.current = signaturesById;
      } catch {
        // Non-fatal
      }
    };

    void checkRealBotsStoppedStatus();
    const timer = window.setInterval(() => {
      void checkRealBotsStoppedStatus();
    }, 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Global background bot runner: keeps Paper Spot & Paper Futures running across ALL tabs
  // (Overview, Markets, Real Bot, etc.), catches up immediately when returning from phone/browser
  // background, and keeps an optional silent Screen Wake Lock while any bot is active.
  const backgroundMarketAssetsRef = React.useRef(marketAssets);
  backgroundMarketAssetsRef.current = marketAssets;
  const backgroundMarketSourceRef = React.useRef(marketSource);
  backgroundMarketSourceRef.current = marketSource;
  const backgroundCurrencyRef = React.useRef(profile.baseCurrency);
  backgroundCurrencyRef.current = profile.baseCurrency;

  React.useEffect(() => {
    let wakeLockSentinel: { release?: () => Promise<void> } | null = null;
    let disposed = false;

    const syncWakeLock = async () => {
      if (disposed || typeof document === 'undefined' || document.visibilityState !== 'visible') return;
      const shouldKeepAwake = hasAnyActiveBackgroundBot();
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
      };
      if (shouldKeepAwake && !wakeLockSentinel && nav.wakeLock?.request) {
        try {
          wakeLockSentinel = await nav.wakeLock.request('screen');
        } catch {
          // Silently ignore if browser blocks wake lock without gesture
        }
      } else if (!shouldKeepAwake && wakeLockSentinel) {
        try {
          await wakeLockSentinel.release?.();
        } catch {
          // Ignore release failure
        }
        wakeLockSentinel = null;
      }
    };

    const runCatchUp = () => {
      triggerImmediateBackgroundCatchUp({
        marketAssets: backgroundMarketAssetsRef.current,
        baseCurrency: backgroundCurrencyRef.current,
        isLiveMarketFeed: backgroundMarketSourceRef.current === 'live',
      });
      void syncWakeLock();
    };

    const paperSpotBgTimer = window.setInterval(() => {
      stepPaperSpotInBackground({
        marketAssets: backgroundMarketAssetsRef.current,
        baseCurrency: backgroundCurrencyRef.current,
        isLiveMarketFeed: backgroundMarketSourceRef.current === 'live',
      });
    }, 8000);

    const paperFuturesBgTimer = window.setInterval(() => {
      void stepPaperFuturesInBackground(false);
    }, 6000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runCatchUp();
      }
    };
    const onFocus = () => {
      runCatchUp();
    };
    const onRuntimeChange = () => {
      void syncWakeLock();
    };

    void syncWakeLock();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener(BOT_RUNTIME_CHANGED_EVENT, onRuntimeChange);

    return () => {
      disposed = true;
      window.clearInterval(paperSpotBgTimer);
      window.clearInterval(paperFuturesBgTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(BOT_RUNTIME_CHANGED_EVENT, onRuntimeChange);
      if (wakeLockSentinel) {
        void wakeLockSentinel.release?.().catch(() => null);
        wakeLockSentinel = null;
      }
    };
  }, []);

  const handleOpenStartBotFromNotification = React.useCallback(
    (notification: MarketNotification) => {
      const targetDesk: BotWorkspaceDesk = notification.actionBotDesk ?? 'live';
      const targetId =
        notification.actionTargetId ??
        (targetDesk === 'futures_scalp'
          ? 'start-bot-screen-futures_scalp'
          : 'start-bot-screen-live');

      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n))
      );
      setNotificationsOpen(false);
      handleOpenBotDesk(targetDesk);

      const scrollToStartControl = () => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
      window.setTimeout(scrollToStartControl, 140);
      window.setTimeout(scrollToStartControl, 420);
    },
    [handleOpenBotDesk]
  );

  const handleToggleAdminDemoData = React.useCallback(
    (enabled: boolean) => {
      if (!isCurrentUserAdmin) return;
      saveAdminDemoDataEnabled(enabled);
      setAdminDemoEnabled(enabled);
      const nextBundle = buildInitialWorkspaceBundle({
        isAdmin: true,
        includeAdminDemoData: enabled,
        displayName: firebaseUser?.displayName || profile.displayName,
        preferredCountry: profile.preferredCountry,
        baseCurrency: profile.baseCurrency,
      });
      setAccounts(nextBundle.accounts);
      setHoldings(nextBundle.holdings);
      setExpenses(nextBundle.expenses);
      setAlerts(nextBundle.alerts);
      setAuditLogs(nextBundle.auditLogs);
      setNotifications(nextBundle.notifications);
      showNotice(
        enabled
          ? 'Admin sample portfolio enabled (visible strictly to admin).'
          : 'Switched to clean real-data mode (zero sample balances).'
      );
    },
    [
      isCurrentUserAdmin,
      firebaseUser?.displayName,
      profile.displayName,
      profile.preferredCountry,
      profile.baseCurrency,
    ]
  );

  if (!authReady && !autostartBypass) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#070B16] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-[#0D6E4F] dark:border-amber-400 border-t-transparent animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Verifying Google Account session...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser && !autostartBypass) {
    return (
      <GoogleLoginGate
        isSigningIn={isSigningIn}
        errorMessage={loginGateError}
        theme={userSettings.theme}
        onToggleTheme={handleToggleTheme}
        preferredCountry={profile.preferredCountry}
        onChangePreferredCountry={handleChangePreferredCountry}
        marketingOptIn={marketingOptIn}
        onChangeMarketingOptIn={setMarketingOptIn}
        onSelectGoogleAccount={() => void handleSignIn()}
      />
    );
  }

  return (
    <div className="min-h-screen max-w-full overflow-x-clip bg-[#F7F8FA] dark:bg-[#070B16] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <RoyalInteractionLayer />
      <DesktopSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={userSettings.theme}
        onToggleTheme={handleToggleTheme}
        preferredCountry={profile.preferredCountry}
        onChangePreferredCountry={handleChangePreferredCountry}
        baseCurrency={profile.baseCurrency}
        onChangeBaseCurrency={handleChangeBaseCurrency}
        unreadNotifications={unreadCount}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenExplorer={() => setExplorerOpen(true)}
        onOpenExportModal={() => handleOpenExportModal('')}
        onOpenDataSources={handleOpenDataSources}
        onOpenPresentation={() =>
          setPresentationState({ open: true, mode: 'slides', slideIndex: 0 })
        }
        isPro={isPro}
        onOpenProModal={() => setProModalOpen(true)}
        userDisplayName={firebaseUser?.displayName || profile.displayName}
        isCloudSignedIn={Boolean(firebaseUser)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen min-w-0 max-w-full overflow-x-clip">
        <TopHeader
          activeTab={activeTab}
          theme={userSettings.theme}
          onToggleTheme={handleToggleTheme}
          preferredCountry={profile.preferredCountry}
          onChangePreferredCountry={handleChangePreferredCountry}
          baseCurrency={profile.baseCurrency}
          onChangeBaseCurrency={handleChangeBaseCurrency}
          unreadNotifications={unreadCount}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenExplorer={() => setExplorerOpen(true)}
          onOpenExportModal={() => handleOpenExportModal('')}
          isPro={isPro}
          onOpenProModal={() => setProModalOpen(true)}
        />

        {isCurrentUserAdmin && (
          <div
            data-testid="admin-demo-mode-bar"
            className="mx-4 lg:mx-8 mt-3 px-3.5 py-2 rounded-xl border border-amber-400/40 bg-amber-500/10 text-amber-900 dark:text-[#FDE68A] text-xs flex flex-wrap items-center justify-between gap-2"
          >
            <span className="font-semibold">
              Admin Mode · {adminDemoEnabled ? 'Sample Portfolio Preview ON (Admin-Only)' : 'Clean Real-Data Mode'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="admin-open-today-report-btn"
                onClick={() => {
                  setActiveTab('overview');
                  window.setTimeout(() => {
                    document
                      .getElementById('admin-today-report')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 120);
                }}
                className="h-7 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] whitespace-nowrap shadow-sm"
              >
                Aaj Ki Report (24h + 1h)
              </button>
              <button
                type="button"
                data-testid="admin-toggle-demo-btn"
                onClick={() => handleToggleAdminDemoData(!adminDemoEnabled)}
                className="h-7 px-3 rounded-lg border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/30 font-bold text-[11px] whitespace-nowrap"
              >
                {adminDemoEnabled ? 'Switch to Empty Real View' : 'Load Admin Sample Data'}
              </button>
            </div>
          </div>
        )}

        {statusBanner && (
          <div
            role="status"
            className="mx-4 lg:mx-8 mt-4 px-4 py-3 rounded-xl bg-[#0D6E4F] dark:bg-gradient-to-r dark:from-[#0D6E4F] dark:to-[#115E59] border border-emerald-400/30 text-white text-xs font-medium flex items-center justify-between gap-3"
          >
            <span>{statusBanner}</span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="text-white/80 hover:text-white text-xs font-semibold shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <PostTrialLockProvider
          value={{
            locked: postTrialSignalsLocked,
            onUnlockClick: () => handleOpenBotDesk('live'),
            onWatchVideoClick: () => setEnrollVideoOpen(true),
          }}
        >
        <main className="flex-1 w-full min-w-0 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10 overflow-x-clip">
          {(activeTab === 'overview' || activeTab === 'markets' || activeTab === 'paper_bot') && (
            <div className="mb-4">
              <RealBotPromoBanner
                access={realBotAccess}
                pricing={adminBotPricing}
                onEnrollNow={() => handleOpenBotDesk('live')}
                onWatchVideo={() => setEnrollVideoOpen(true)}
              />
            </div>
          )}
          {activeTab === 'paper_bot' && !isAdFreeUser && (
            <div className="mb-4">
              <FinanceAdSlot
                isPro={isAdFreeUser}
                ownerPaidBanner={ownerPaidBanner}
                onOpenProModal={() => handleOpenBotDesk('live')}
                placement="markets"
              />
            </div>
          )}
          <div key={activeTab} className="animate-royal-tab min-w-0 max-w-full">
          {activeTab === 'overview' && (
            <OverviewView
              preferredCountry={profile.preferredCountry}
              onChangePreferredCountry={handleChangePreferredCountry}
              baseCurrency={profile.baseCurrency}
              onChangeBaseCurrency={handleChangeBaseCurrency}
              portfolioRange={userSettings.portfolioRange}
              onChangePortfolioRange={(range: PortfolioRange) =>
                updateUserSetting('portfolioRange', range)
              }
              chartTimeframe={userSettings.chartTimeframe}
              onChangeChartTimeframe={(tf: AssetChartTimeframe) =>
                updateUserSetting('chartTimeframe', tf)
              }
              opportunityScope={userSettings.opportunityScope}
              onChangeOpportunityScope={(scope: OpportunityScopeFilter) =>
                updateUserSetting('opportunityScope', scope)
              }
              accounts={accounts}
              holdings={holdings}
              marketAssets={marketAssets}
              alerts={alerts}
              watchlistSymbols={userSettings.watchlistSymbols}
              onToggleWatchlist={handleToggleWatchlist}
              volatilityThresholdPct={volatilityThresholdPct}
              summary={summary}
              risk={risk}
              isPro={isAdFreeUser}
              ownerPaidBanner={ownerPaidBanner}
              adminBotPricing={adminBotPricing}
              isAppAdmin={
                (Boolean(firebaseUser?.email) &&
                  firebaseUser!.email!.trim().toLowerCase() === APP_ADMIN_EMAIL.toLowerCase()) ||
                autostartOwnerPreview
              }
              adminUserId={firebaseUser?.uid ?? null}
              isCloudSignedIn={Boolean(firebaseUser)}
              onOpenAdminPricing={() => setActiveTab('security')}
              onOpenProModal={() => setProModalOpen(true)}
              onCreateAlert={handleCreateAlert}
              onSelectAsset={(asset, isCustom = false) =>
                setSelectedAssetModal({ asset, isCustom })
              }
              onOpenExternalInApp={handleOpenExternalInApp}
              onOpenExplorer={() => setExplorerOpen(true)}
              onOpenExportModal={handleOpenExportModal}
              onQuickCsvExport={handleQuickCsvExport}
              onQuickPdfExport={handleQuickPdfExport}
              onOpenDataSources={handleOpenDataSources}
              onOpenFxConvert={() => {
                setTxInitialMode('fx_convert');
                setTxModalOpen(true);
              }}
              onOpenDeposit={() => {
                setTxInitialMode('deposit');
                setTxModalOpen(true);
              }}
              onExploreAllMarkets={() => setActiveTab('markets')}
              onOpenRealBot={() => handleOpenBotDesk('live')}
              onOpenPaperBot={() => handleOpenBotDesk('paper')}
              onOpenPaperFutures={() => handleOpenBotDesk('futures_paper')}
              onOpenPresentation={(mode = 'slides', slideIndex = 0) =>
                setPresentationState({ open: true, mode, slideIndex })
              }
              suppressPresentationAutoplay={presentationState.open}
            />
          )}

          <React.Suspense fallback={<TabLoadingFallback />}>
          {(activeTab === 'real_bot' || activeTab === 'paper_bot') && (
            <BinanceSmartAiBot
              marketAssets={marketAssets}
              marketSource={marketSource}
              baseCurrency={profile.baseCurrency}
              userId={firebaseUser?.uid ?? null}
              defaultEmail={firebaseUser?.email ?? ''}
              adminBotPricing={adminBotPricing}
              isAppAdmin={
                (Boolean(firebaseUser?.email) &&
                  firebaseUser!.email!.trim().toLowerCase() === APP_ADMIN_EMAIL.toLowerCase()) ||
                autostartOwnerPreview
              }
              workspaceMode={activeTab === 'paper_bot' ? 'paper' : 'real'}
              activeDesk={botDesk}
              onChangeDesk={handleOpenBotDesk}
              onOpenAdminPricing={() => setActiveTab('security')}
              onSelectAsset={(asset) => setSelectedAssetModal({ asset, isCustom: false })}
              onOpenExternalInApp={handleOpenExternalInApp}
              realBotAccess={realBotAccess}
              onOpenEnrollVideo={() => setEnrollVideoOpen(true)}
            />
          )}

          {activeTab === 'markets' && (
            <MarketsView
              preferredCountry={profile.preferredCountry}
              baseCurrency={profile.baseCurrency}
              opportunityScope={userSettings.opportunityScope}
              onChangeOpportunityScope={(scope: OpportunityScopeFilter) =>
                updateUserSetting('opportunityScope', scope)
              }
              regionFilter={userSettings.marketsRegionFilter}
              onChangeRegionFilter={(region: MarketsRegionFilter) =>
                updateUserSetting('marketsRegionFilter', region)
              }
              marketAssets={marketAssets}
              historySeries={historySeries}
              milestones={milestones}
              marketSource={marketSource}
              lastUpdated={lastUpdated}
              isSyncing={isSyncingMarkets}
              onSyncLiveMarkets={syncGlobalMarkets}
              alerts={alerts}
              watchlistSymbols={userSettings.watchlistSymbols}
              onToggleWatchlist={handleToggleWatchlist}
              volatilityThresholdPct={volatilityThresholdPct}
              volatilityBreaches={volatilityBreaches}
              isPro={isAdFreeUser}
              ownerPaidBanner={ownerPaidBanner}
              onOpenProModal={() => setProModalOpen(true)}
              onChangeVolatilityThreshold={(next) => {
                setVolatilityThresholdPct(next);
                showNotice(`24h volatility auto-alert threshold updated to ±${next}%.`);
              }}
              onCreateAlert={handleCreateAlert}
              onToggleAlert={handleToggleAlert}
              onDeleteAlert={handleDeleteAlert}
              onSelectAsset={(asset, isCustom = false) =>
                setSelectedAssetModal({ asset, isCustom })
              }
              onOpenExternalInApp={handleOpenExternalInApp}
              onOpenExportModal={handleOpenExportModal}
              onQuickCsvExport={handleQuickCsvExport}
              onQuickPdfExport={handleQuickPdfExport}
            />
          )}

          {activeTab === 'validation' && (
            <TradeValidationView
              marketAssets={marketAssets}
              baseCurrency={profile.baseCurrency}
              preferredCountry={profile.preferredCountry}
              firebaseUserUid={firebaseUser?.uid ?? null}
              onSelectAsset={(asset) => setSelectedAssetModal({ asset, isCustom: false })}
            />
          )}

          {activeTab === 'advisor' && (
            <AdvisorView
              preferredCountry={profile.preferredCountry}
              baseCurrency={profile.baseCurrency}
              strategyProfile={profile.strategyProfile}
              onChangeStrategy={handleChangeStrategy}
              marketAssets={marketAssets}
              holdings={holdings}
              summary={summary}
              risk={risk}
              health={health}
              onExploreMarkets={() => setActiveTab('markets')}
              onSelectAsset={(asset, isCustom = false) =>
                setSelectedAssetModal({ asset, isCustom })
              }
            />
          )}

          {activeTab === 'cashflow' && (
            <CashflowView
              baseCurrency={profile.baseCurrency}
              expenses={expenses}
              health={health}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
              onInvestSurplus={() => {
                const preferredAsset =
                  profile.preferredCountry === 'IN'
                    ? marketAssets.find((a) => a.symbol === 'NIFTYBEES.NS')
                    : marketAssets.find((a) => a.symbol === 'VOO');
                if (preferredAsset) {
                  setSelectedAssetModal({ asset: preferredAsset, isCustom: false });
                } else {
                  setActiveTab('markets');
                }
              }}
              onOpenBinanceSetup={() => handleOpenBotDesk('live')}
            />
          )}

          {activeTab === 'security' && (
            <SecurityView
              userId={firebaseUser?.uid ?? null}
              profile={profile}
              isCloudSignedIn={Boolean(firebaseUser)}
              authEmail={firebaseUser?.email ?? null}
              onRealBotAllowlistChanged={() => setRealBotAccessRefreshTick((n) => n + 1)}
              campaignLead={campaignLead}
              marketingOptIn={marketingOptIn}
              onToggleMarketingOptIn={handleToggleMarketingOptIn}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onUpdateSecurity={handleUpdateSecurity}
              auditLogs={auditLogs}
              ownerPaidBanner={ownerPaidBanner}
              onSaveOwnerPaidBanner={handleSaveOwnerPaidBanner}
              onResetOwnerPaidBanner={handleResetOwnerPaidBanner}
              adminBotPricing={adminBotPricing}
              onSaveAdminBotPricing={handleSaveAdminBotPricing}
              onResetAdminBotPricing={handleResetAdminBotPricing}
              partnerReferrals={partnerReferrals}
              onSavePartnerReferrals={handleSavePartnerReferrals}
              onResetPartnerReferrals={handleResetPartnerReferrals}
              onOpenComplianceModal={(tab) => setComplianceModal({ open: true, tab })}
              allowOwnerPreview={autostartOwnerPreview}
              onRecordMfaVerification={(success) =>
                appendAudit({
                  action: success ? 'MFA Challenge Passed' : 'MFA Challenge Failed',
                  summary: success
                    ? 'Manual 6-digit TOTP verification succeeded.'
                    : 'Manual TOTP code check rejected due to invalid digits.',
                  mfaVerified: success,
                  status: success ? 'verified' : 'blocked',
                })
              }
            />
          )}
          </React.Suspense>
          </div>
        </main>
        </PostTrialLockProvider>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        preferredCountry={profile.preferredCountry}
        onChangePreferredCountry={handleChangePreferredCountry}
        baseCurrency={profile.baseCurrency}
        onChangeBaseCurrency={handleChangeBaseCurrency}
        onOpenExplorer={() => setExplorerOpen(true)}
        onOpenExportModal={() => handleOpenExportModal('')}
        onOpenPresentation={() =>
          setPresentationState({ open: true, mode: 'slides', slideIndex: 0 })
        }
      />

      <NotificationDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        isPro={isPro}
        isAppAdmin={isCurrentUserAdmin}
        admin6PmScheduleLabel={admin6PmScheduleLabel}
        isSendingAdminReport={isSendingAdmin6PmReport}
        onSendAdmin6PmReportNow={() => {
          void deliverAdminDaily6PmReport(true);
        }}
        onOpenAdminTodayReport={handleOpenAdminTodayReport}
        onOpenBotFromNotification={handleOpenStartBotFromNotification}
        subscriberEmail={proSubscription.email}
        onOpenProModal={() => {
          setNotificationsOpen(false);
          setProModalOpen(true);
        }}
        onMarkAllRead={() => {
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          if (isCurrentUserAdmin) {
            const saved = loadStoredAdminDaily6PmNotifs();
            if (saved.length > 0) {
              saveStoredAdminDaily6PmNotifs(saved.map((n) => ({ ...n, read: true })));
            }
          }
        }}
        onClearNotification={(id) => {
          setNotifications((prev) => prev.filter((n) => n.id !== id));
          if (id.startsWith(REAL_BOT_STOPPED_PREFIX)) {
            const sig = realBotStoppedSignaturesRef.current[id];
            if (sig) {
              const nextDismissed = { ...realBotStoppedDismissedRef.current, [id]: sig };
              realBotStoppedDismissedRef.current = nextDismissed;
              saveRealBotStoppedDismissed(nextDismissed);
            }
          }
          if (isCurrentUserAdmin && id.startsWith('admin-daily-6pm-')) {
            const saved = loadStoredAdminDaily6PmNotifs();
            saveStoredAdminDaily6PmNotifs(saved.filter((n) => n.id !== id));
          }
        }}
      />

      <TransactionModal
        open={txModalOpen}
        initialMode={txInitialMode}
        initialSymbol={txInitialSymbol}
        onClose={() => setTxModalOpen(false)}
        accounts={accounts}
        holdings={holdings}
        marketAssets={marketAssets}
        mfaEnabled={profile.mfaEnabled}
        mfaThresholdUsd={profile.mfaThresholdUsd}
        onExecute={handleExecuteTransaction}
        onLogBlockedAttempt={(summaryText) =>
          appendAudit({
            action: 'Transaction Blocked (MFA)',
            summary: summaryText,
            mfaVerified: false,
            status: 'blocked',
          })
        }
      />

      <React.Suspense fallback={null}>
        {selectedAssetModal && (
          <AssetDetailsModal
            asset={selectedAssetModal.asset}
            allAssets={marketAssets}
            baseCurrency={profile.baseCurrency}
            preferredCountry={profile.preferredCountry}
            chartTimeframe={userSettings.chartTimeframe}
            onOpenFullValidation={() => {
              setSelectedAssetModal(null);
              setActiveTab('validation');
            }}
            onChangeChartTimeframe={(tf: AssetChartTimeframe) =>
              updateUserSetting('chartTimeframe', tf)
            }
            projectionHorizon={userSettings.projectionHorizon}
            onChangeProjectionHorizon={(h: ProjectionHorizon) =>
              updateUserSetting('projectionHorizon', h)
            }
            alerts={alerts}
            isPro={isPro}
            isWatchlisted={userSettings.watchlistSymbols.includes(selectedAssetModal.asset.symbol)}
            onToggleWatchlist={handleToggleWatchlist}
            onOpenExternalInApp={handleOpenExternalInApp}
            onOpenProModal={() => setProModalOpen(true)}
            isCustomResearch={selectedAssetModal.isCustom ?? false}
            onClose={() => setSelectedAssetModal(null)}
            onSwitchAsset={(nextAsset, isCustom = false) =>
              setSelectedAssetModal({ asset: nextAsset, isCustom })
            }
            onCreateAlert={handleCreateAlert}
            onToggleAlert={handleToggleAlert}
            onDeleteAlert={handleDeleteAlert}
            onInspectSentiment={() => {
              setActiveTab('markets');
            }}
          />
        )}
      </React.Suspense>

      <ProSubscriptionModal
        open={proModalOpen}
        onClose={() => setProModalOpen(false)}
        subscription={proSubscription}
        defaultEmail={firebaseUser?.email ?? ''}
        onSubscriptionActivated={handleSubscriptionActivated}
        onCancelSubscription={handleCancelSubscription}
        onSendTestNotification={handleSendTestProNotification}
      />

      <React.Suspense fallback={null}>
        {exportModalState.open && (
          <ExportResearchModal
            open={exportModalState.open}
            initialSearch={exportModalState.initialSearch}
            onClose={() => setExportModalState((prev) => ({ ...prev, open: false }))}
            baseCurrency={profile.baseCurrency}
            preferredCountry={profile.preferredCountry}
            screenerRows={screenerRows}
            holdings={holdings}
            accounts={accounts}
            alerts={alerts}
            summary={summary}
            risk={risk}
            onExportComplete={showNotice}
          />
        )}
      </React.Suspense>

      <QuickExplorerModal
        open={explorerOpen}
        onClose={() => setExplorerOpen(false)}
        screenerRows={screenerRows}
        baseCurrency={profile.baseCurrency}
        watchlistSymbols={userSettings.watchlistSymbols}
        theme={userSettings.theme}
        onToggleTheme={handleToggleTheme}
        onSelectAsset={(asset) => setSelectedAssetModal({ asset, isCustom: false })}
        onSelectTab={setActiveTab}
        onOpenExport={() => handleOpenExportModal('')}
        onOpenDataSources={handleOpenDataSources}
      />

      <InAppWebViewerModal
        target={inAppViewerTarget}
        marketAssets={marketAssets}
        screenerRows={screenerRows}
        baseCurrency={profile.baseCurrency}
        onSelectSource={(next) => setInAppViewerTarget(next)}
        onClose={() => setInAppViewerTarget(null)}
      />

      <React.Suspense fallback={null}>
        {presentationState.open && (
          <BotAndGemPresentationModal
            open={presentationState.open}
            initialMode={presentationState.mode}
            initialSlideIndex={presentationState.slideIndex}
            preferredCountry={profile.preferredCountry}
            onClose={() => setPresentationState((prev) => ({ ...prev, open: false }))}
          />
        )}
      </React.Suspense>

      <PlayStoreComplianceModal
        open={complianceModal.open}
        initialTab={complianceModal.tab}
        isSignedIn={Boolean(firebaseUser)}
        userEmail={firebaseUser?.email ?? null}
        onClose={() => setComplianceModal((prev) => ({ ...prev, open: false }))}
        onConfirmDeleteAccount={async () => {
          let cloudDeleted = 0;
          if (firebaseUser) {
            try {
              const token = await auth.currentUser?.getIdToken();
              if (token) {
                await fetch('/api/account/delete', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                  },
                });
              }
            } catch {
              // Continue wiping cloud & local data
            }
            cloudDeleted = await deleteAllUserCloudData(firebaseUser.uid);
          }
          const localDeleted = purgeLocalAppStorage();
          setProSubscription(DEFAULT_PRO_SUBSCRIPTION);
          if (firebaseUser) {
            void handleSignOut();
          }
          return {
            ok: true,
            message: firebaseUser
              ? `Account data deleted (${cloudDeleted} cloud records + ${localDeleted} local entries + encrypted API vault wiped). Signed out cleanly.`
              : `Local guest data permanently cleared (${localDeleted} local storage entries removed).`,
          };
        }}
      />

      <ProfitShareWatcher
        isAppAdmin={isCurrentUserAdmin}
        userId={firebaseUser?.uid ?? null}
        activeSection={
          activeTab === 'real_bot'
            ? 'real'
            : activeTab === 'paper_bot'
              ? 'paper'
              : 'other'
        }
      />

      {realBotAccess && (
        <RealBotPromoModal
          open={realBotPromoModalOpen}
          access={realBotAccess}
          pricing={adminBotPricing}
          onDismiss={dismissRealBotPromoModal}
          onEnrollNow={() => handleOpenBotDesk('live')}
          onWatchVideo={() => setEnrollVideoOpen(true)}
        />
      )}

      <RealBotEnrollVideoModal
        open={enrollVideoOpen}
        onClose={() => setEnrollVideoOpen(false)}
        onEnrollNow={() => handleOpenBotDesk('live')}
      />
    </div>
  );
}
