import React from 'react';
import {
  BellRing,
  CheckCircle2,
  Globe2,
  LineChart,
  Loader2,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  TrendingUp,
} from 'lucide-react';
import type { CountryCode } from '../types';
import { COUNTRY_OPTIONS, getCountryConfig } from '../utils/country';
import { APP_BRAND_NAME, PRO_PLAN_PRICE_USD } from '../utils/subscription';
import type { AppThemeMode } from '../utils/userSettings';
import { BRAND_VISUAL_ASSETS } from '../utils/brandAssets';
import { BrandLogoMark } from './BrandLogoMark';

interface Props {
  isSigningIn: boolean;
  errorMessage: string;
  theme: AppThemeMode;
  onToggleTheme: () => void;
  preferredCountry: CountryCode;
  onChangePreferredCountry: (country: CountryCode) => void;
  marketingOptIn: boolean;
  onChangeMarketingOptIn: (next: boolean) => void;
  onSelectGoogleAccount: () => void;
}

export const GoogleLoginGate: React.FC<Props> = ({
  isSigningIn,
  errorMessage,
  theme,
  onToggleTheme,
  preferredCountry,
  onChangePreferredCountry,
  marketingOptIn,
  onChangeMarketingOptIn,
  onSelectGoogleAccount,
}) => {
  const activeCountry = getCountryConfig(preferredCountry);

  return (
    <div
      data-testid="google-login-gate"
      className="min-h-screen bg-[#F7F8FA] dark:bg-[#070B16] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8 transition-colors"
    >
      <div className="w-full max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Brand & Value Proposition Column */}
        <section className="lg:col-span-7 relative overflow-hidden bg-[#0B1122] border border-amber-500/30 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-lg">
          <img
            src={BRAND_VISUAL_ASSETS.profitDeskBanner}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#070B16]/95 via-[#0B1122]/88 to-[#091225]/78 pointer-events-none"
          />
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <BrandLogoMark size="md" />
              <div>
                <p className="font-display text-sm font-bold tracking-tight text-white">
                  {APP_BRAND_NAME}
                </p>
                <p className="text-[11px] text-slate-300">
                  Global Stocks · India NSE · Crypto · Wealth Intelligence
                </p>
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white mt-7 leading-tight">
              Institutional multi-asset research built for busy investors.
            </h1>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              Choose your preferred country and sign in directly with your Google Account to tailor markets, currency quotes, Strong Buy opportunities, and 12-month price projection charts to your region.
            </p>

            <div className="mt-7 space-y-3.5">
              <div className="flex items-start gap-3">
                <LineChart className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Strong Buy Scanner &amp; AI Investment Rationale
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Screens high-momentum, low-volatility assets across US, India NSE, Europe, Asia, and crypto with live projections.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <BellRing className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Pro Opportunity Alerts (${PRO_PLAN_PRICE_USD}/month)
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Upgrade anytime for instant Gmail, Mobile Push, plus included Telegram &amp; WhatsApp investment tips alerts.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    Zero-Trust Google Identity &amp; Private Cloud Sync
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    One-tap Google Account picker with encrypted Firestore storage isolated to your verified account.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="relative z-10 text-[11px] text-slate-300 pt-6 mt-6 border-t border-slate-700/70">
            Market investments carry volatility risk. Research tools are informational and not personalized SEBI/SEC investment advice.
          </p>
        </section>

        {/* Right Direct Google Account Picker & Preferred Country Card */}
        <section className="lg:col-span-5 gem-gold-section rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6E4F] dark:text-[#FDE68A]">
                <Lock className="w-3.5 h-3.5" />
                <span>Required First-Time Setup</span>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                data-testid="login-theme-toggle-btn"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="h-8 px-2.5 rounded-lg border border-amber-500/35 bg-white/80 dark:bg-[#10182E] text-xs font-semibold text-slate-700 dark:text-[#FDE68A] inline-flex items-center gap-1.5"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-600" />}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
            </div>

            <h2 className="font-display text-xl font-bold text-slate-900 mt-2">
              Sign in with Google Account
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Select your preferred country and sign in with Google to enter {APP_BRAND_NAME} with local market priority and currency quotes.
            </p>

            {/* Step 1: Preferred Country Selection at Login */}
            <div className="mt-5">
              <label
                htmlFor="login-country-select"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1.5"
              >
                <Globe2 className="w-3.5 h-3.5 text-[#0D6E4F]" />
                <span>Preferred Country &amp; Market Region</span>
              </label>
              <select
                id="login-country-select"
                data-testid="login-country-select"
                value={preferredCountry}
                onChange={(e) => onChangePreferredCountry(e.target.value as CountryCode)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-[#FAFBFD] text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.defaultCurrency} · {c.localExchangeLabel})
                  </option>
                ))}
              </select>
              <p
                data-testid="login-country-preview"
                className="mt-1.5 text-[11px] text-slate-500 leading-relaxed"
              >
                Starts in <strong className="text-slate-700">{activeCountry.name}</strong> with{' '}
                <strong className="text-slate-700">{activeCountry.defaultCurrency}</strong> pricing and {activeCountry.localExchangeLabel} priority. You can switch anytime on the home page.
              </p>
            </div>

            {/* Primary Direct Google Account Picker CTA */}
            <button
              type="button"
              onClick={onSelectGoogleAccount}
              disabled={isSigningIn}
              data-testid="google-login-picker-btn"
              className="mt-5 w-full h-12 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              {isSigningIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.7 4.32-5.27 4.32-3.17 0-5.76-2.62-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.18 14.69 3.2 12.17 3.2 7.12 3.2 3.02 7.3 3.02 12.55s4.1 9.35 9.15 9.35c5.28 0 8.79-3.71 8.79-8.94 0-.6-.06-1.06-.15-1.86z"
                  />
                </svg>
              )}
              <span>
                {isSigningIn
                  ? 'Opening Google Account Picker...'
                  : 'Select Google Account & Continue'}
              </span>
            </button>

            {errorMessage && (
              <p
                role="alert"
                data-testid="google-login-error"
                className="mt-3 text-xs font-medium text-[#B91C1C] bg-red-50 border border-red-200 rounded-xl px-3 py-2"
              >
                {errorMessage}
              </p>
            )}

            {/* Legal Consent & Transparent Data Disclosure */}
            <div className="mt-5 p-4 rounded-xl bg-[#FAFBFD] border border-slate-200 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => onChangeMarketingOptIn(e.target.checked)}
                  data-testid="campaign-consent-checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0D6E4F] focus:ring-[#0D6E4F]"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  Keep me informed about the{' '}
                  <strong className="text-slate-900">
                    ${PRO_PLAN_PRICE_USD}/month Pro Version
                  </strong>{' '}
                  promotions, Strong Buy opportunity alerts, and product updates on my Google Email. (You can opt out anytime in Security Settings.)
                </span>
              </label>

              <div className="pt-2.5 border-t border-slate-200/80 text-[11px] text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700">
                  Legally saved account fields (encrypted in Firestore):
                </p>
                <p className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-[#0D6E4F] shrink-0" />
                  Verified Google Email ID &amp; Display Name
                </p>
                <p className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-[#0D6E4F] shrink-0" />
                  Browser Language Locale, Timezone &amp; Consent Timestamp
                </p>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 mt-6">
            We never request Gmail inbox read permissions, contacts, or passwords. Only standard Google Sign-In identity is used.
          </p>
        </section>
      </div>
    </div>
  );
};
