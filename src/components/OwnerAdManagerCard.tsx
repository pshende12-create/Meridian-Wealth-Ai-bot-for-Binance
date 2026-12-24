import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Megaphone,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_COMMUNITY_SHARE_AD,
  GOOGLE_ADSENSE_CLIENT_ID,
  GOOGLE_ADSENSE_CUSTOMER_ID,
  GOOGLE_ADS_CUSTOMER_ID,
  GOOGLE_ADS_TXT_RECORD,
  GOOGLE_PUBLISHER_ID,
  validateOwnerPaidBanner,
  type OwnerPaidBannerConfig,
} from '../utils/ads';

interface Props {
  ownerPaidBanner: OwnerPaidBannerConfig | null;
  onSaveBanner: (banner: OwnerPaidBannerConfig) => Promise<void> | void;
  onResetToDefault: () => Promise<void> | void;
}

const EMPTY_DRAFT: OwnerPaidBannerConfig = {
  enabled: false,
  badge: 'Pro Member Exclusive',
  headline: '',
  message: '',
  ctaLabel: 'Explore Offer',
  ctaUrl: '',
  imageUrl: '',
};

export const OwnerAdManagerCard: React.FC<Props> = ({
  ownerPaidBanner,
  onSaveBanner,
  onResetToDefault,
}) => {
  const [draft, setDraft] = React.useState<OwnerPaidBannerConfig>(
    ownerPaidBanner ?? EMPTY_DRAFT
  );
  const [saving, setSaving] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [formErrors, setFormErrors] = React.useState<string[]>([]);
  const [statusMessage, setStatusMessage] = React.useState('');

  React.useEffect(() => {
    setDraft(ownerPaidBanner ?? EMPTY_DRAFT);
  }, [ownerPaidBanner]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors([]);
    setStatusMessage('');

    const validation = validateOwnerPaidBanner(draft);
    if (!validation.valid || !validation.sanitized) {
      setFormErrors(validation.errors);
      return;
    }

    setSaving(true);
    try {
      await onSaveBanner(validation.sanitized);
      setStatusMessage(
        validation.sanitized.enabled
          ? 'Custom Paid User Banner saved and live for Pro subscribers (Google Ads remain Free-user only).'
          : 'Banner saved as paused. Paid Pro users currently see the Default Motivational Community Share Ad.'
      );
    } catch (err) {
      setFormErrors([
        err instanceof Error ? err.message : 'Unable to save paid banner settings.',
      ]);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setFormErrors([]);
    setStatusMessage('');
    setResetting(true);
    try {
      await onResetToDefault();
      setDraft(EMPTY_DRAFT);
      setStatusMessage(
        'Custom ad cleared. Paid Pro users now see the Default Motivational Investor Community Share Ad.'
      );
    } catch (err) {
      setFormErrors([
        err instanceof Error ? err.message : 'Unable to reset paid banner.',
      ]);
    } finally {
      setResetting(false);
    }
  };

  return (
    <section
      data-testid="owner-ad-manager"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#0D6E4F]" />
            App Owner: AdSense Setup &amp; Paid Users Banner Manager
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Free users see ONLY Google AdSense. Paid Pro users see ONLY the banner you set below—or the Default Motivational Community Share Ad when unset.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D6E4F] shrink-0">
          <ShieldCheck className="w-4 h-4" />
          Owner Controls Verified
        </span>
      </div>

      {/* Verified Google AdSense / AdMob Publisher Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
          <p className="text-slate-500">Publisher ID (AdSense / AdMob)</p>
          <p className="font-mono-num font-bold text-slate-900 mt-1">
            {GOOGLE_PUBLISHER_ID}
          </p>
          <p className="text-[11px] font-mono-num text-[#0D6E4F] mt-0.5">
            Client: {GOOGLE_ADSENSE_CLIENT_ID}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
          <p className="text-slate-500">AdSense Customer ID</p>
          <p className="font-mono-num font-bold text-slate-900 mt-1">
            {GOOGLE_ADSENSE_CUSTOMER_ID}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Status: Open · IST (UTC+5:30)
          </p>
        </div>

        <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
          <p className="text-slate-500">Google Ads Customer ID</p>
          <p className="font-mono-num font-bold text-slate-900 mt-1">
            {GOOGLE_ADS_CUSTOMER_ID}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Payout: USD $ · Campaign: INR ₹
          </p>
        </div>

        <div className="p-3 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
          <p className="text-slate-500">Verification Requirements</p>
          <p className="font-semibold text-[#0D6E4F] mt-1">
            ads.txt · app-ads.txt · meta tag
          </p>
          <div className="flex items-center gap-2 mt-1 text-[11px]">
            <a
              href="/ads.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-700 hover:text-[#0D6E4F] underline inline-flex items-center gap-0.5"
            >
              /ads.txt
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
            <span className="text-slate-300">·</span>
            <a
              href="/app-ads.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-700 hover:text-[#0D6E4F] underline inline-flex items-center gap-0.5"
            >
              /app-ads.txt
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        </div>
      </div>

      <div className="px-3.5 py-2.5 rounded-xl bg-[#FAFBFD] border border-slate-200/80 text-[11px] font-mono-num text-slate-600 overflow-x-auto">
        <span className="font-sans font-semibold text-slate-700 mr-2">Authorized Seller Record:</span>
        {GOOGLE_ADS_TXT_RECORD}
      </div>

      {/* Paid Users Banner Configuration Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2 border-t border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200">
          <div>
            <p className="text-xs font-bold text-slate-900">
              Show Custom Owner Banner to Paid Pro Users
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              When OFF or empty, Paid Pro users automatically see the Default Motivational Investor Community Share Ad.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={draft.enabled}
            aria-label="Enable custom owner banner for paid users"
            onClick={() => setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
              draft.enabled ? 'bg-[#0D6E4F]' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                draft.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="owner-banner-badge"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Banner Badge / Tag (max 40 chars)
            </label>
            <input
              id="owner-banner-badge"
              type="text"
              maxLength={40}
              value={draft.badge}
              onChange={(e) => setDraft((prev) => ({ ...prev, badge: e.target.value }))}
              placeholder="e.g. Pro Member Exclusive"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="owner-banner-cta-label"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              CTA Button Text (max 40 chars)
            </label>
            <input
              id="owner-banner-cta-label"
              type="text"
              maxLength={40}
              value={draft.ctaLabel}
              onChange={(e) => setDraft((prev) => ({ ...prev, ctaLabel: e.target.value }))}
              placeholder="e.g. Claim Partner Offer"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="owner-banner-headline"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Paid Banner Headline (max 120 chars)
            </label>
            <input
              id="owner-banner-headline"
              type="text"
              maxLength={120}
              value={draft.headline}
              onChange={(e) => setDraft((prev) => ({ ...prev, headline: e.target.value }))}
              placeholder="e.g. Exclusive Zero-Fee Demat & Global Portfolio Desk for Pro Members"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="owner-banner-message"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Banner Description / Message (max 360 chars)
            </label>
            <textarea
              id="owner-banner-message"
              rows={2}
              maxLength={360}
              value={draft.message}
              onChange={(e) => setDraft((prev) => ({ ...prev, message: e.target.value }))}
              placeholder="Short, clear offer or announcement exclusively for subscribed Pro members..."
              className="w-full p-3 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white resize-y"
            />
          </div>

          <div>
            <label
              htmlFor="owner-banner-cta-url"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Destination Link (HTTPS required)
            </label>
            <input
              id="owner-banner-cta-url"
              type="url"
              maxLength={300}
              value={draft.ctaUrl}
              onChange={(e) => setDraft((prev) => ({ ...prev, ctaUrl: e.target.value }))}
              placeholder="https://your-partner-or-offer-link.com"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="owner-banner-image-url"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Optional Banner Image URL (HTTPS)
            </label>
            <input
              id="owner-banner-image-url"
              type="url"
              maxLength={300}
              value={draft.imageUrl ?? ''}
              onChange={(e) => setDraft((prev) => ({ ...prev, imageUrl: e.target.value }))}
              placeholder="https://... (optional)"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white"
            />
          </div>
        </div>

        {/* Live status preview */}
        <div className="p-3.5 rounded-xl bg-[#FAFBFD] border border-slate-200/90 text-xs">
          <p className="font-semibold text-slate-700">
            Active Paid User View Preview:{' '}
            <span className="text-[#0D6E4F]">
              {draft.enabled && draft.headline.trim()
                ? 'Custom Owner Paid Banner'
                : 'Default Motivational Investor Community Share Ad'}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {draft.enabled && draft.headline.trim()
              ? `${draft.badge || 'Featured'} — ${draft.headline}`
              : `${DEFAULT_COMMUNITY_SHARE_AD.badge} — ${DEFAULT_COMMUNITY_SHARE_AD.headline}`}
          </p>
        </div>

        {formErrors.length > 0 && (
          <div role="alert" className="space-y-1">
            {formErrors.map((err) => (
              <p key={err} className="text-xs font-medium text-[#B91C1C]">
                {err}
              </p>
            ))}
          </div>
        )}

        {statusMessage && (
          <p
            role="status"
            className="text-xs font-medium text-[#15803D] inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            {statusMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Paid User Banner
          </button>

          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={resetting}
            className="h-10 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {resetting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            Reset to Default Community Share Ad
          </button>
        </div>
      </form>
    </section>
  );
};
