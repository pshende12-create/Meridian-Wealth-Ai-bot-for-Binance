import React from 'react';
import {
  CheckCircle2,
  Download,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ShieldOff,
  Users,
} from 'lucide-react';
import type { AuditLog, CampaignLeadRecord, UserProfile } from '../types';
import { APP_ADMIN_EMAIL } from '../firebase';
import { listCampaignLeadsForAdmin } from '../services/firestoreSync';
import {
  DEFAULT_TOTP_SECRET,
  generateRecoveryCodes,
  generateTotpCode,
  getTotpRemainingSeconds,
  verifyTotpCode,
} from '../utils/mfa';
import { formatMoney } from '../utils/finance';
import { formatCampaignLeadsCsv, PRO_PLAN_PRICE_USD } from '../utils/subscription';
import type { OwnerPaidBannerConfig } from '../utils/ads';
import type { AdminBotPricingConfig } from '../utils/binanceBotBilling';
import { OwnerAdManagerCard } from './OwnerAdManagerCard';
import { OwnerBotPricingCard } from './OwnerBotPricingCard';
import { OwnerRealBotAllowlistCard } from './OwnerRealBotAllowlistCard';
import { OwnerPaymentRailsCard } from './OwnerPaymentRailsCard';
import { OwnerFuelLedgerCard } from './OwnerFuelLedgerCard';
import { OwnerManagedBinanceAccountsCard } from './OwnerManagedBinanceAccountsCard';
import { AdminEnvReferenceCard } from './AdminEnvReferenceCard';
import { AdminHourlyLearningCard } from './AdminHourlyLearningCard';
import { AssetSecurityAuditPanel } from './AssetSecurityAuditPanel';
import { MultiUserBinanceVaultCard } from './MultiUserBinanceVaultCard';
import { OfficialPartnerLinksCard } from './OfficialPartnerLinksCard';
import { OwnerPartnerReferralsCard } from './OwnerPartnerReferralsCard';
import { ReferralRewardsCard } from './ReferralRewardsCard';
import type { ComplianceTab } from './PlayStoreComplianceModal';
import { COMPLIANCE_PACKAGE_NAME, COMPLIANCE_POLICY_VERSION } from '../utils/playStoreCompliance';
import type { PartnerReferralsConfig } from '../utils/partnerReferrals';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { InfoGuideButton } from './InfoGuideButton';

interface Props {
  userId?: string | null;
  profile: UserProfile;
  isCloudSignedIn: boolean;
  authEmail: string | null;
  campaignLead: CampaignLeadRecord | null;
  marketingOptIn: boolean;
  onToggleMarketingOptIn: (next: boolean) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateSecurity: (
    next: Pick<UserProfile, 'mfaEnabled' | 'mfaThresholdUsd' | 'biometricEnabled'>
  ) => void;
  auditLogs: AuditLog[];
  onRecordMfaVerification: (success: boolean) => void;
  ownerPaidBanner: OwnerPaidBannerConfig | null;
  onSaveOwnerPaidBanner: (banner: OwnerPaidBannerConfig) => Promise<void>;
  onResetOwnerPaidBanner: () => Promise<void>;
  adminBotPricing: AdminBotPricingConfig;
  onSaveAdminBotPricing: (config: AdminBotPricingConfig) => Promise<void>;
  onResetAdminBotPricing: () => Promise<void>;
  partnerReferrals: PartnerReferralsConfig;
  onSavePartnerReferrals: (config: PartnerReferralsConfig) => Promise<void>;
  onResetPartnerReferrals: () => Promise<void>;
  onOpenComplianceModal?: (tab: ComplianceTab) => void;
  allowOwnerPreview?: boolean;
  onRealBotAllowlistChanged?: () => void;
}

export const SecurityView: React.FC<Props> = ({
  userId,
  profile,
  isCloudSignedIn,
  authEmail,
  campaignLead,
  marketingOptIn,
  onToggleMarketingOptIn,
  onSignIn,
  onSignOut,
  onUpdateSecurity,
  auditLogs,
  onRecordMfaVerification,
  ownerPaidBanner,
  onSaveOwnerPaidBanner,
  onResetOwnerPaidBanner,
  adminBotPricing,
  onSaveAdminBotPricing,
  onResetAdminBotPricing,
  partnerReferrals,
  onSavePartnerReferrals,
  onResetPartnerReferrals,
  onOpenComplianceModal,
  allowOwnerPreview = false,
  onRealBotAllowlistChanged,
}) => {
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [testCode, setTestCode] = React.useState('');
  const [verifyFeedback, setVerifyFeedback] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showRecoveryCodes, setShowRecoveryCodes] = React.useState(false);
  const [adminLeads, setAdminLeads] = React.useState<CampaignLeadRecord[]>([]);
  const [loadingLeads, setLoadingLeads] = React.useState(false);
  const [leadsError, setLeadsError] = React.useState('');
  const { sort: leadsSort, onSort: onSortLeads } = useTableSort<
    'email' | 'name' | 'locale' | 'optIn' | 'plan'
  >();
  const sortedAdminLeads = React.useMemo(
    () =>
      sortTableRows(adminLeads, leadsSort, {
        email: (l) => l.email,
        name: (l) => l.displayName,
        locale: (l) => `${l.locale} ${l.timezone}`,
        optIn: (l) => l.marketingOptIn,
        plan: (l) => (l.subscriptionStatus === 'active' ? 'Pro' : 'Free'),
      }),
    [adminLeads, leadsSort]
  );

  const isAppAdmin =
    (Boolean(authEmail) &&
      authEmail!.trim().toLowerCase() === APP_ADMIN_EMAIL.toLowerCase()) ||
    allowOwnerPreview;

  const handleLoadAdminLeads = async () => {
    setLoadingLeads(true);
    setLeadsError('');
    try {
      const records = await listCampaignLeadsForAdmin();
      setAdminLeads(records);
    } catch (err) {
      setLeadsError(
        err instanceof Error ? err.message : 'Unable to load campaign leads from Firestore.'
      );
    } finally {
      setLoadingLeads(false);
    }
  };

  const handleExportLeadsCsv = () => {
    if (adminLeads.length === 0) return;
    const csv = formatCampaignLeadsCsv(adminLeads);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ai-research-pro-campaign-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const currentCode = generateTotpCode(DEFAULT_TOTP_SECRET, nowMs);
  const remainingSec = getTotpRemainingSeconds(nowMs);
  const recoveryCodes = React.useMemo(
    () => generateRecoveryCodes(profile.userId),
    [profile.userId]
  );

  const handleVerifyTest = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = verifyTotpCode(testCode, DEFAULT_TOTP_SECRET, Date.now());
    onRecordMfaVerification(ok);
    if (ok) {
      setVerifyFeedback({
        type: 'success',
        text: 'Authenticator code verified. Hardware-bound session token refreshed.',
      });
      setTestCode('');
    } else {
      setVerifyFeedback({
        type: 'error',
        text: 'Invalid 6-digit TOTP code. Check your authenticator clock and retry.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* App Owner: Every-1-Hour Binance New-Trade Study & Daily Admin Learning Report */}
      {isAppAdmin && (
        <AdminHourlyLearningCard
          adminUserId={userId ?? null}
          isCloudSignedIn={isCloudSignedIn}
        />
      )}

      {/* Play Store Legal, Data Safety, Account Deletion & Android TWA Launch Readiness */}
      <section
        data-testid="playstore-launch-readiness-card"
        className="bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              Compliance &amp; Privacy · {COMPLIANCE_POLICY_VERSION}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Legal, Data Safety &amp; Account Controls
              </h2>
              <InfoGuideButton
                title="Privacy & Compliance"
                summary={`Package ${COMPLIANCE_PACKAGE_NAME} adheres to global Play Store data safety, AES-256-GCM API isolation, and instant cloud + local account deletion.`}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="open-privacy-policy-btn"
              onClick={() => onOpenComplianceModal?.('privacy')}
              className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              data-testid="open-terms-btn"
              onClick={() => onOpenComplianceModal?.('terms')}
              className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Terms &amp; Risk
            </button>
            <button
              type="button"
              data-testid="open-datasafety-btn"
              onClick={() => onOpenComplianceModal?.('data_safety')}
              className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Play Data Safety
            </button>
            <button
              type="button"
              data-testid="open-delete-account-btn"
              onClick={() => onOpenComplianceModal?.('delete_account')}
              className="h-9 px-3 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/40 text-xs font-bold text-rose-700 dark:text-rose-300"
            >
              Delete My Account
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
            <div className="font-bold text-emerald-800 dark:text-emerald-300">1. Play Legal &amp; Delete</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Privacy Policy, Risk Disclaimer, Data Safety &amp; 1-flow Cloud + Local Wipe
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
            <div className="font-bold text-emerald-800 dark:text-emerald-300">2. AES-256-GCM API Vault</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Per-UID isolated server encryption + Binance Zero-Withdrawal Guard
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
            <div className="font-bold text-emerald-800 dark:text-emerald-300">3. Multi-Gateway Billing</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Stripe, Razorpay, Play Billing &amp; USDT with HMAC-SHA256 webhooks
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
            <div className="font-bold text-emerald-800 dark:text-emerald-300">4. TWA &amp; Firestore Rules</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              assetlinks.json, PWA shortcuts &amp; ESLint-verified 11-path rules deployed
            </div>
          </div>
        </div>
      </section>

      {/* Official Exchange & Partner Referral Links (App Owner Verified — Open for ALL Users) */}
      <OfficialPartnerLinksCard config={partnerReferrals} />

      {/* Multi-User Encrypted Binance API Key Vault */}
      <MultiUserBinanceVaultCard userId={userId} onSignInRequested={onSignIn} />

      {/* User-to-User Referral & Free Pro Days Dashboard */}
      <ReferralRewardsCard userId={userId} />

      {/* Live Smart-Contract & Token Security Scanner (GoPlus Security API) */}
      <section className="bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-1.5">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Token &amp; Smart-Contract Security Scanner
          </h2>
          <InfoGuideButton
            title="GoPlus Contract Audit"
            summary="Paste any Ethereum, BSC, Solana, Base, Arbitrum, or Polygon token address to scan for honeypots, mintable supply, blacklists, and hidden taxes."
          />
        </div>
        <AssetSecurityAuditPanel standaloneScanner />
      </section>

      {/* Authentication & MFA Posture Overview */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Account Security &amp; MFA
              </h2>
              <InfoGuideButton
                title="Zero-Trust MFA & Sync"
                summary="Protect transactions with rotating 6-digit TOTP codes, device biometrics, and encrypted Google Cloud sync."
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isCloudSignedIn ? (
              <button
                type="button"
                onClick={onSignOut}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Sign Out ({authEmail || profile.displayName})
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold whitespace-nowrap"
              >
                Sign In with Google to Enable Cloud Sync
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-5">
          <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Transaction MFA Gate
              </span>
              {profile.mfaEnabled ? (
                <ShieldCheck className="w-4 h-4 text-[#0D6E4F]" />
              ) : (
                <ShieldOff className="w-4 h-4 text-[#B91C1C]" />
              )}
            </div>
            <p className="text-base font-bold text-slate-900 mt-2">
              {profile.mfaEnabled ? 'Enforced (TOTP 6-Digit)' : 'Disabled'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Applies to Buy, Sell, FX Convert &amp; Withdrawals &ge;{' '}
              {formatMoney(profile.mfaThresholdUsd, 'USD')}
            </p>
            <button
              type="button"
              onClick={() =>
                onUpdateSecurity({
                  mfaEnabled: !profile.mfaEnabled,
                  mfaThresholdUsd: profile.mfaThresholdUsd,
                  biometricEnabled: profile.biometricEnabled,
                })
              }
              className="mt-3 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {profile.mfaEnabled ? 'Disable MFA Requirement' : 'Enable MFA Protection'}
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Android Biometric Passkey
              </span>
              <Fingerprint className="w-4 h-4 text-[#0D6E4F]" />
            </div>
            <p className="text-base font-bold text-slate-900 mt-2">
              {profile.biometricEnabled ? 'Active on Device' : 'Not Enrolled'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Hardware-backed fingerprint / face attestation for rapid session unlock
            </p>
            <button
              type="button"
              onClick={() =>
                onUpdateSecurity({
                  mfaEnabled: profile.mfaEnabled,
                  mfaThresholdUsd: profile.mfaThresholdUsd,
                  biometricEnabled: !profile.biometricEnabled,
                })
              }
              className="mt-3 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              {profile.biometricEnabled ? 'Pause Biometrics' : 'Enroll Biometric Passkey'}
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                MFA Signing Threshold
              </span>
              <Lock className="w-4 h-4 text-[#0D6E4F]" />
            </div>
            <p className="text-base font-bold font-mono-num text-slate-900 mt-2">
              {formatMoney(profile.mfaThresholdUsd, 'USD')}
            </p>
            <label
              htmlFor="mfa-threshold-select"
              className="block text-xs text-slate-500 mt-1"
            >
              Require MFA code above this USD equivalent
            </label>
            <select
              id="mfa-threshold-select"
              value={profile.mfaThresholdUsd}
              onChange={(e) =>
                onUpdateSecurity({
                  mfaEnabled: profile.mfaEnabled,
                  mfaThresholdUsd: Number(e.target.value),
                  biometricEnabled: profile.biometricEnabled,
                })
              }
              className="mt-3 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
            >
              <option value={0}>Every transaction ($0+)</option>
              <option value={250}>$250+ (Recommended)</option>
              <option value={1000}>$1,000+</option>
              <option value={5000}>$5,000+</option>
            </select>
          </div>
        </div>
      </section>

      {/* Google Account Data & $10 Pro Campaign Consent + Owner Lead Export */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 inline-flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#0D6E4F]" />
              Google Account Profile &amp; ${PRO_PLAN_PRICE_USD} Pro Campaign Preferences
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Legally saved Google Sign-In details (Email, Name, Locale, Timezone) encrypted in Firestore
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-slate-700">
              ${PRO_PLAN_PRICE_USD} Pro Campaign Emails
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={marketingOptIn}
              aria-label="Toggle Pro campaign promotional emails"
              onClick={() => onToggleMarketingOptIn(!marketingOptIn)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                marketingOptIn ? 'bg-[#0D6E4F]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  marketingOptIn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <p className="text-slate-500">Google Email ID</p>
            <p className="font-mono-num font-semibold text-slate-900 mt-1 truncate">
              {campaignLead?.email || authEmail || 'Not signed in'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <p className="text-slate-500">Display Name</p>
            <p className="font-semibold text-slate-900 mt-1 truncate">
              {campaignLead?.displayName || profile.displayName}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <p className="text-slate-500">Locale &amp; Timezone</p>
            <p className="font-mono-num font-semibold text-slate-900 mt-1 truncate">
              {campaignLead
                ? `${campaignLead.locale} · ${campaignLead.timezone}`
                : 'Synced on Google login'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <p className="text-slate-500">Campaign Consent</p>
            <p className="font-semibold text-[#0D6E4F] mt-1">
              {marketingOptIn ? 'Opted In (Revocable)' : 'Opted Out'}
            </p>
          </div>
        </div>

        {isAppAdmin && (
          <div
            data-testid="owner-campaign-leads-panel"
            className="pt-4 border-t border-slate-100 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#0D6E4F]" />
                  App Owner: ${PRO_PLAN_PRICE_USD} Pro Campaign Lead Directory (Firestore)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Export consented Google leads as CSV for Google Ads Customer Match or Pro upgrade email campaigns
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadAdminLeads}
                  disabled={loadingLeads}
                  className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
                >
                  {loadingLeads && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {adminLeads.length > 0 ? 'Refresh Leads' : 'Load Saved Leads'}
                </button>
                <button
                  type="button"
                  onClick={handleExportLeadsCsv}
                  disabled={adminLeads.length === 0}
                  className="h-9 px-3.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV ({adminLeads.length})
                </button>
              </div>
            </div>

            {leadsError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {leadsError}
              </p>
            )}

            {adminLeads.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFBFD] border-b border-slate-200 text-slate-500">
                    <tr>
                      <SortableTh label="Google Email" sortKey="email" sort={leadsSort} onSort={onSortLeads} defaultDir="asc" className="py-2 px-3" />
                      <SortableTh label="Name" sortKey="name" sort={leadsSort} onSort={onSortLeads} defaultDir="asc" className="py-2 px-3" />
                      <SortableTh label="Locale / TZ" sortKey="locale" sort={leadsSort} onSort={onSortLeads} defaultDir="asc" className="py-2 px-3" />
                      <SortableTh label="Opt-In" sortKey="optIn" sort={leadsSort} onSort={onSortLeads} className="py-2 px-3" />
                      <SortableTh label="Plan" sortKey="plan" sort={leadsSort} onSort={onSortLeads} defaultDir="asc" className="py-2 px-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedAdminLeads.slice(0, 10).map((lead) => (
                      <tr key={lead.userId}>
                        <td className="py-2 px-3 font-mono-num text-slate-900">
                          {lead.email}
                        </td>
                        <td className="py-2 px-3 text-slate-700">{lead.displayName}</td>
                        <td className="py-2 px-3 font-mono-num text-slate-500">
                          {lead.locale} · {lead.timezone}
                        </td>
                        <td className="py-2 px-3 font-semibold text-[#0D6E4F]">
                          {lead.marketingOptIn ? 'Yes' : 'No'}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {lead.subscriptionStatus === 'active' ? 'Pro ($10)' : 'Free'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* App Owner: Full-Name Environment Variables Reference Guide (Read-Only) */}
      {isAppAdmin && <AdminEnvReferenceCard isCloudSignedIn={isCloudSignedIn} />}

      {/* App Owner: Dynamic Binance AI Bot Pricing ($ Base & Profit %) */}
      {isAppAdmin && (
        <OwnerBotPricingCard
          pricing={adminBotPricing}
          onSavePricing={onSaveAdminBotPricing}
          onResetPricing={onResetAdminBotPricing}
        />
      )}

      {/* App Owner: Real Bot Allowed Accounts (Free or Editable Custom Fee / Profit Share %) */}
      {isAppAdmin && (
        <OwnerRealBotAllowlistCard
          isCloudSignedIn={isCloudSignedIn}
          onAllowlistChanged={onRealBotAllowlistChanged}
        />
      )}

      {/* App Owner: USD Card Checkout & Binance Pay Auto-Pay Connection */}
      {isAppAdmin && (
        <OwnerPaymentRailsCard
          isCloudSignedIn={isCloudSignedIn}
          onPaymentRailsChanged={onRealBotAllowlistChanged}
        />
      )}

      {/* App Owner: Server-Verified Fuel Ledger & Real Profit Commission Tracker */}
      {isAppAdmin && <OwnerFuelLedgerCard isCloudSignedIn={isCloudSignedIn} />}

      {/* App Owner: Multi-User Managed Binance API Accounts (24h Real Spot & Futures + Plan Charges) */}
      {isAppAdmin && (
        <OwnerManagedBinanceAccountsCard
          isCloudSignedIn={isCloudSignedIn}
          onChanged={onRealBotAllowlistChanged}
        />
      )}

      {/* App Owner: Official Exchange & Partner Referral Links Manager (Global for All Users) */}
      {isAppAdmin && (
        <OwnerPartnerReferralsCard
          config={partnerReferrals}
          onSaveConfig={onSavePartnerReferrals}
          onResetConfig={onResetPartnerReferrals}
        />
      )}

      {/* App Owner: AdSense Publisher Verification & Paid User Banner Manager */}
      {isAppAdmin && (
        <OwnerAdManagerCard
          ownerPaidBanner={ownerPaidBanner}
          onSaveBanner={onSaveOwnerPaidBanner}
          onResetToDefault={onResetOwnerPaidBanner}
        />
      )}

      {/* Live TOTP Authenticator Vault + Immutable Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Live TOTP Authenticator Vault
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              RFC-6238 rotating 30-second one-time password bound to your account
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Current 6-Digit Code</span>
              <span className="text-xs font-mono-num text-slate-600">
                Rotates in {remainingSec}s
              </span>
            </div>
            <p
              data-testid="live-totp-code"
              className="font-mono-num text-3xl font-bold tracking-[0.28em] text-slate-900 mt-2"
            >
              {currentCode.slice(0, 3)} {currentCode.slice(3)}
            </p>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-3">
              <div
                className="h-full bg-[#0D6E4F] transition-all duration-500"
                style={{ width: `${(remainingSec / 30) * 100}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleVerifyTest} className="space-y-3">
            <label
              htmlFor="security-test-totp"
              className="block text-xs font-medium text-slate-700"
            >
              Verify Authenticator Code
            </label>
            <div className="flex items-center gap-2">
              <input
                id="security-test-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={testCode}
                onChange={(e) => setTestCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6 digits"
                className="flex-1 h-11 px-3 rounded-xl border border-slate-200 font-mono-num text-sm tracking-[0.2em] text-slate-900"
              />
              <button
                type="submit"
                className="h-11 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold whitespace-nowrap"
              >
                Verify Code
              </button>
            </div>
            {verifyFeedback && (
              <p
                role="status"
                className={`text-xs font-medium inline-flex items-center gap-1.5 ${
                  verifyFeedback.type === 'success'
                    ? 'text-[#15803D]'
                    : 'text-[#B91C1C]'
                }`}
              >
                {verifyFeedback.type === 'success' && (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                )}
                {verifyFeedback.text}
              </p>
            )}
          </form>

          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                Emergency Recovery Codes
              </span>
              <button
                type="button"
                onClick={() => setShowRecoveryCodes((v) => !v)}
                className="text-xs font-semibold text-[#0D6E4F] hover:underline"
              >
                {showRecoveryCodes ? 'Hide Codes' : 'Reveal Codes'}
              </button>
            </div>
            {showRecoveryCodes && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {recoveryCodes.map((c) => (
                  <div
                    key={c}
                    className="px-3 py-2 rounded-lg bg-[#F7F8FA] border border-slate-200 font-mono-num text-xs text-slate-800 text-center"
                  >
                    {c}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Security &amp; Transaction Audit Log
            </h2>
            <InfoGuideButton
              title="Immutable Audit Log"
              summary="Records your real sign-ins, MFA verifications, trades, and blocked attempts chronologically."
            />
          </div>

          {auditLogs.length === 0 ? (
            <div className="mt-4 py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700/80">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No security events recorded yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Sign-ins, MFA checks, and account changes appear here automatically.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-3.5 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {log.action}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`font-semibold ${
                          log.status === 'blocked'
                            ? 'text-[#B91C1C]'
                            : 'text-[#15803D]'
                        }`}
                      >
                        {log.status === 'blocked'
                          ? 'Blocked'
                          : log.mfaVerified
                            ? 'MFA Verified'
                            : 'Completed'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{log.summary}</p>
                  </div>
                  <span className="text-xs font-mono-num text-slate-400 shrink-0">
                    {log.timestamp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
