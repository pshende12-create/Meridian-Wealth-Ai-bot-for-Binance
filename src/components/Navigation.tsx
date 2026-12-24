import React from 'react';
import {
  Bell,
  ClipboardCheck,
  Compass,
  Crown,
  Database,
  Download,
  FlaskConical,
  Globe2,
  LayoutDashboard,
  Menu,
  Moon,
  Presentation,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import type { CountryCode, CurrencyCode, NavTab } from '../types';
import { COUNTRY_OPTIONS } from '../utils/country';
import {
  APP_BRAND_NAME,
  APP_BRAND_SHORT,
  PRO_PLAN_PRICE_USD,
} from '../utils/subscription';
import type { AppThemeMode } from '../utils/userSettings';
import { BrandLogoMark } from './BrandLogoMark';

const AVATAR_URL = '/src/assets/images/avatar_investor_profile_1795481287137.jpg';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  mobileLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'real_bot', label: 'Real Bot', mobileLabel: 'Real Bot', icon: Crown },
  { id: 'paper_bot', label: 'Paper Bot', mobileLabel: 'Paper Bot', icon: FlaskConical },
  { id: 'markets', label: 'Markets', mobileLabel: 'Markets', icon: Globe2 },
  { id: 'validation', label: 'Validate', mobileLabel: 'Validate', icon: ClipboardCheck },
  { id: 'advisor', label: 'Advisor', mobileLabel: 'Advisor', icon: Compass },
  { id: 'cashflow', label: 'Cashflow', mobileLabel: 'Cash', icon: Wallet },
  { id: 'security', label: 'Security', mobileLabel: 'Security', icon: ShieldCheck },
];

export const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CHF'];

interface NavigationProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: AppThemeMode;
  onToggleTheme: () => void;
  preferredCountry: CountryCode;
  onChangePreferredCountry: (country: CountryCode) => void;
  baseCurrency: CurrencyCode;
  onChangeBaseCurrency: (currency: CurrencyCode) => void;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenExplorer: () => void;
  onOpenExportModal: () => void;
  onOpenDataSources: () => void;
  onOpenPresentation?: () => void;
  userDisplayName: string;
  isCloudSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  isPro: boolean;
  onOpenProModal: () => void;
}

export const DesktopSidebar: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  preferredCountry,
  onChangePreferredCountry,
  baseCurrency,
  onChangeBaseCurrency,
  onOpenExplorer,
  onOpenExportModal,
  onOpenDataSources,
  onOpenPresentation,
  userDisplayName,
  isCloudSignedIn,
  onSignIn,
  onSignOut,
  isPro,
  onOpenProModal,
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-[#090E1C] border-r border-slate-200 dark:border-amber-500/20 z-30">
      <div className="min-h-16 px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-amber-500/20">
        <a
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('overview');
          }}
          className="flex items-center gap-2.5 min-w-0 group"
        >
          <BrandLogoMark size="sm" />
          <span className="font-display text-xs font-extrabold tracking-normal gold-shimmer-text leading-tight">
            {APP_BRAND_NAME}
          </span>
        </a>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const isRealBot = item.id === 'real_bot';
          const isPaperBot = item.id === 'paper_bot';
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`desktop-nav-${item.id}`}
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? isRealBot
                    ? 'bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-emerald-500/15 text-amber-900 dark:text-[#FDE68A] border border-amber-500/50 shadow-sm'
                    : isPaperBot
                      ? 'bg-sky-500/12 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-500/40'
                      : 'bg-amber-500/12 dark:bg-amber-500/15 text-amber-800 dark:text-[#FDE68A] border border-amber-500/30'
                  : isRealBot
                    ? 'text-amber-800 dark:text-[#F5D06F] hover:bg-amber-500/10 dark:hover:bg-amber-500/10'
                    : isPaperBot
                      ? 'text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 dark:hover:bg-sky-500/10'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131C32] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </span>
              {isRealBot && (
                <span className="text-[10px] font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                  PRO
                </span>
              )}
              {isPaperBot && (
                <span className="text-[10px] font-mono-num font-bold text-sky-600 dark:text-sky-400">
                  SIM
                </span>
              )}
            </button>
          );
        })}

        {/* Quick Investor Tools */}
        <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <button
            type="button"
            onClick={onOpenExplorer}
            className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131C32] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              <Search className="w-4 h-4 text-amber-500" />
              Quick Explorer
            </span>
            <span className="text-[10px] font-mono-num text-slate-400">⌘K</span>
          </button>
          <button
            type="button"
            onClick={onOpenExportModal}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131C32] transition-colors"
          >
            <Download className="w-4 h-4 text-emerald-500" />
            Export CSV / PDF
          </button>
          <button
            type="button"
            onClick={onOpenDataSources}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131C32] transition-colors"
          >
            <Database className="w-4 h-4 text-sky-500" />
            Data Sources
          </button>
          {onOpenPresentation && (
            <button
              type="button"
              data-testid="sidebar-presentation-btn"
              onClick={onOpenPresentation}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-amber-800 dark:text-[#FDE68A] hover:bg-amber-500/10 transition-colors"
            >
              <Presentation className="w-4 h-4 text-amber-500" />
              Visual Deck &amp; Video
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131C32] transition-colors"
          >
            <span className="inline-flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#F5D06F]" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
              {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </span>
            <span className="text-[10px] font-semibold text-amber-600 dark:text-[#F5D06F] uppercase">
              {theme}
            </span>
          </button>
        </div>

        <div className="pt-5 mt-5 border-t border-slate-200 space-y-3">
          <div className="px-3.5">
            <label
              htmlFor="desktop-country-select"
              className="block text-xs font-medium text-slate-500 mb-1.5"
            >
              Preferred Country
            </label>
            <select
              id="desktop-country-select"
              data-testid="desktop-country-select"
              value={preferredCountry}
              onChange={(e) => onChangePreferredCountry(e.target.value as CountryCode)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F7F8FA] text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="px-3.5">
            <label
              htmlFor="desktop-currency-select"
              className="block text-xs font-medium text-slate-500 mb-1.5"
            >
              Display Currency
            </label>
            <select
              id="desktop-currency-select"
              value={baseCurrency}
              onChange={(e) => onChangeBaseCurrency(e.target.value as CurrencyCode)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-[#F7F8FA] text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </div>

          <div className="px-3.5 pt-1">
            <button
              type="button"
              onClick={onOpenProModal}
              data-testid="sidebar-pro-btn"
              className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                isPro
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'gem-gold-cta'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {isPro ? 'Pro Alerts Active ($10/mo)' : `Buy Pro ($${PRO_PLAN_PRICE_USD}/mo)`}
            </button>
          </div>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-200">
        <div className="flex items-center gap-3 px-2 py-2">
          {!imgFailed ? (
            <img
              src={AVATAR_URL}
              alt={userDisplayName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {userDisplayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {userDisplayName}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {isCloudSignedIn ? 'Cloud Sync Active' : 'Local Portfolio'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={isCloudSignedIn ? onSignOut : onSignIn}
          className="mt-2 w-full py-2 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          {isCloudSignedIn ? 'Sign Out' : 'Sign In with Google'}
        </button>
      </div>
    </aside>
  );
};

export const TopHeader: React.FC<{
  activeTab: NavTab;
  theme: AppThemeMode;
  onToggleTheme: () => void;
  preferredCountry: CountryCode;
  onChangePreferredCountry: (country: CountryCode) => void;
  baseCurrency: CurrencyCode;
  onChangeBaseCurrency: (currency: CurrencyCode) => void;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenExplorer: () => void;
  onOpenExportModal: () => void;
  isPro: boolean;
  onOpenProModal: () => void;
}> = ({
  activeTab,
  theme,
  onToggleTheme,
  preferredCountry,
  onChangePreferredCountry,
  baseCurrency,
  onChangeBaseCurrency,
  unreadNotifications,
  onOpenNotifications,
  onOpenExplorer,
  onOpenExportModal,
  isPro,
  onOpenProModal,
}) => {
  const titles: Record<NavTab, string> = {
    overview: 'Home & Research Overview',
    real_bot: 'Real Bot — Royal Live Binance Pro Desk',
    paper_bot: 'Paper Bot — Practice Simulator Desk',
    markets: 'Global Markets & Signal Screener',
    validation: 'Trade Validation & Signal Proof',
    advisor: 'AI Financial Advisor',
    cashflow: 'Expenses & Financial Health',
    security: 'Security & Pro Billing',
  };

  return (
    <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 dark:bg-[#090E1C]/95 backdrop-blur-md border-b border-slate-200 dark:border-amber-500/20 px-4 lg:px-8 flex items-center justify-between gap-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <div className="lg:hidden flex items-center gap-2 min-w-0">
          <BrandLogoMark size="sm" />
          <span className="font-display text-sm font-extrabold tracking-tight gold-shimmer-text whitespace-nowrap truncate">
            {APP_BRAND_SHORT}
          </span>
        </div>
        <h1 className="hidden lg:block font-display text-lg font-bold text-slate-900 dark:text-white truncate">
          {titles[activeTab]}
        </h1>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Quick Explorer Search Button (Desktop/Tablet) */}
        <button
          type="button"
          onClick={onOpenExplorer}
          data-testid="header-explorer-btn"
          aria-label="Open Quick Asset Explorer"
          className="hidden xl:inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F7F8FA] dark:bg-[#111A2E] text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-amber-500/40 transition-colors"
        >
          <Search className="w-3.5 h-3.5 text-amber-500" />
          <span>Explore...</span>
          <span className="text-[10px] font-mono-num text-slate-400">⌘K</span>
        </button>

        {/* Export CSV/PDF button (Desktop/Tablet) */}
        <button
          type="button"
          onClick={onOpenExportModal}
          data-testid="header-export-btn"
          aria-label="Export CSV or PDF report"
          className="hidden md:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-[#FDE68A] transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Export</span>
        </button>

        {/* Compact Country & Currency controls visible in Top Header on tablet/desktop */}
        <div className="hidden md:flex items-center gap-1.5">
          <label htmlFor="header-country-select" className="sr-only">
            Preferred Country
          </label>
          <select
            id="header-country-select"
            data-testid="header-country-select"
            value={preferredCountry}
            onChange={(e) => onChangePreferredCountry(e.target.value as CountryCode)}
            className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F7F8FA] dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/35"
          >
            {COUNTRY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.shortLabel}
              </option>
            ))}
          </select>

          <label htmlFor="header-currency-select" className="sr-only">
            Display Currency
          </label>
          <select
            id="header-currency-select"
            data-testid="header-currency-select"
            value={baseCurrency}
            onChange={(e) => onChangeBaseCurrency(e.target.value as CurrencyCode)}
            className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F7F8FA] dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/35"
          >
            {CURRENCIES.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </select>
        </div>

        {/* Global Dark / Light Theme Toggle (Always accessible on Mobile + Desktop) */}
        <button
          type="button"
          onClick={onToggleTheme}
          data-testid="theme-toggle-btn"
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] rounded-lg border border-slate-200 dark:border-amber-500/30 bg-white dark:bg-[#111A2E] text-slate-700 dark:text-[#F5D06F] hover:bg-slate-50 dark:hover:bg-[#192642] flex items-center justify-center transition-colors shrink-0"
        >
          {theme === 'dark' ? (
            <Sun className="w-[17px] h-[17px]" />
          ) : (
            <Moon className="w-[17px] h-[17px]" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenProModal}
          data-testid="header-pro-btn"
          className={`h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
            isPro
              ? 'border border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              : 'gem-gold-cta'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">
            {isPro ? 'Pro Active' : `Buy Pro ($${PRO_PLAN_PRICE_USD}/mo)`}
          </span>
          <span className="sm:hidden">{isPro ? 'Pro' : '$10 Pro'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label={
            unreadNotifications > 0
              ? `Open notifications (${unreadNotifications} unread)`
              : isPro
                ? 'Open market notifications (0 unread)'
                : 'Open Pro opportunity notifications'
          }
          data-testid="header-notifications-bell"
          className="relative min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192642] flex items-center justify-center transition-colors shrink-0"
        >
          <Bell className="w-[17px] h-[17px]" />
          {unreadNotifications > 0 && (
            <span
              data-testid="header-notifications-badge"
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums"
            >
              {unreadNotifications}
            </span>
          )}
        </button>
      </div>
    </header>
  );
};

const MOBILE_PRIMARY_TABS: NavTab[] = ['overview', 'real_bot', 'paper_bot', 'markets'];
const MOBILE_DRAWER_TABS: NavTab[] = ['validation', 'advisor', 'cashflow', 'security'];

export const MobileBottomNav: React.FC<{
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  preferredCountry?: CountryCode;
  onChangePreferredCountry?: (country: CountryCode) => void;
  baseCurrency?: CurrencyCode;
  onChangeBaseCurrency?: (currency: CurrencyCode) => void;
  onOpenExplorer?: () => void;
  onOpenExportModal?: () => void;
  onOpenPresentation?: () => void;
}> = ({
  activeTab,
  onSelectTab,
  preferredCountry,
  onChangePreferredCountry,
  baseCurrency,
  onChangeBaseCurrency,
  onOpenExplorer,
  onOpenExportModal,
  onOpenPresentation,
}) => {
  const [moreOpen, setMoreOpen] = React.useState(false);
  const primaryItems = NAV_ITEMS.filter((i) => MOBILE_PRIMARY_TABS.includes(i.id));
  const drawerItems = NAV_ITEMS.filter((i) => MOBILE_DRAWER_TABS.includes(i.id));
  const isDrawerTabActive = MOBILE_DRAWER_TABS.includes(activeTab);

  React.useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  return (
    <>
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More navigation and tools"
          data-testid="mobile-more-drawer"
          className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end"
        >
          <div
            aria-hidden="true"
            onClick={() => setMoreOpen(false)}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs animate-royal-fade"
          />
          <div className="relative z-10 rounded-t-3xl bg-white dark:bg-[#0B1222] border-t border-amber-400/35 px-4 pt-3 pb-24 shadow-[0_-20px_50px_rgba(0,0,0,0.55)] animate-royal-pop max-h-[82vh] overflow-y-auto">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3" />
            <div className="flex items-center justify-between mb-3">
              <p className="font-display text-sm font-bold text-slate-900 dark:text-[#FDE68A]">
                Workspace &amp; Tools
              </p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close navigation menu"
                className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {drawerItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`mobile-nav-${item.id}`}
                    onClick={() => {
                      onSelectTab(item.id);
                      setMoreOpen(false);
                    }}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 text-left text-xs font-bold transition-all ${
                      active
                        ? 'border-amber-400/60 bg-amber-500/15 text-amber-800 dark:text-[#FDE68A]'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111A2E] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-amber-500" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Tools Row */}
            <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              {onOpenExplorer && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenExplorer();
                  }}
                  className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111A2E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Explore</span>
                </button>
              )}
              {onOpenExportModal && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenExportModal();
                  }}
                  className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111A2E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Export</span>
                </button>
              )}
              {onOpenPresentation && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenPresentation();
                  }}
                  className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111A2E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                >
                  <Presentation className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Deck</span>
                </button>
              )}
            </div>

            {preferredCountry && onChangePreferredCountry && baseCurrency && onChangeBaseCurrency && (
              <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Market Region
                  </label>
                  <select
                    aria-label="Mobile Market Region"
                    value={preferredCountry}
                    onChange={(e) => onChangePreferredCountry(e.target.value as CountryCode)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Display Currency
                  </label>
                  <select
                    aria-label="Mobile Display Currency"
                    value={baseCurrency}
                    onChange={(e) => onChangeBaseCurrency(e.target.value as CurrencyCode)}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {CURRENCIES.map((cur) => (
                      <option key={cur} value={cur}>
                        {cur}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#090E1C]/95 backdrop-blur-xl border-t border-slate-200 dark:border-amber-500/25 pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.22)]"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1.5 max-w-full">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isRealBot = item.id === 'real_bot';
            const isPaperBot = item.id === 'paper_bot';
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`mobile-nav-${item.id}`}
                onClick={() => {
                  setMoreOpen(false);
                  onSelectTab(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[48px] h-full flex flex-col items-center justify-center gap-1 px-1 transition-all relative ${
                  active
                    ? isPaperBot
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-amber-600 dark:text-[#F5D06F]'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 left-2.5 right-2.5 h-[2.5px] rounded-full ${
                      isPaperBot
                        ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.65)]'
                        : isRealBot
                          ? 'bg-gradient-to-r from-amber-400 via-[#FDE68A] to-emerald-400 shadow-[0_0_8px_rgba(245,208,111,0.65)]'
                          : 'bg-amber-400 shadow-[0_0_8px_rgba(245,208,111,0.6)]'
                    }`}
                  />
                )}
                <Icon className="w-[19px] h-[19px] shrink-0" />
                <span className="text-[10px] font-bold leading-none whitespace-nowrap tracking-tight">
                  {item.mobileLabel || item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            data-testid="mobile-nav-more"
            aria-expanded={moreOpen}
            aria-label="Open more tabs and tools"
            onClick={() => setMoreOpen((prev) => !prev)}
            className={`min-h-[48px] h-full flex flex-col items-center justify-center gap-1 px-1 transition-all relative ${
              moreOpen || isDrawerTabActive
                ? 'text-amber-600 dark:text-[#F5D06F]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {(moreOpen || isDrawerTabActive) && (
              <span
                aria-hidden="true"
                className="absolute top-0 left-2.5 right-2.5 h-[2.5px] rounded-full bg-amber-400 shadow-[0_0_8px_rgba(245,208,111,0.6)]"
              />
            )}
            {moreOpen ? (
              <X className="w-[19px] h-[19px] shrink-0" />
            ) : (
              <Menu className="w-[19px] h-[19px] shrink-0" />
            )}
            <span className="text-[10px] font-bold leading-none whitespace-nowrap tracking-tight">
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
