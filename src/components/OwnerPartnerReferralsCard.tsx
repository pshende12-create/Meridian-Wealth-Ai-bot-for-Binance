import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_PARTNER_REFERRALS_CONFIG,
  MAX_PARTNER_REFERRAL_LINKS,
  sanitizePartnerReferralId,
  validateNewPartnerLinkDraft,
  type PartnerReferralCategory,
  type PartnerReferralLink,
  type PartnerReferralsConfig,
} from '../utils/partnerReferrals';

interface Props {
  config: PartnerReferralsConfig;
  onSaveConfig: (next: PartnerReferralsConfig) => Promise<void> | void;
  onResetConfig: () => Promise<void> | void;
}

export const OwnerPartnerReferralsCard: React.FC<Props> = ({
  config,
  onSaveConfig,
  onResetConfig,
}) => {
  const [links, setLinks] = React.useState<PartnerReferralLink[]>(config.links);
  const [platformName, setPlatformName] = React.useState('');
  const [category, setCategory] = React.useState<PartnerReferralCategory>('crypto_exchange');
  const [referralUrl, setReferralUrl] = React.useState('');
  const [referralCode, setReferralCode] = React.useState('');
  const [rewardBadge, setRewardBadge] = React.useState('Official Partner Bonus');
  const [description, setDescription] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [feedback, setFeedback] = React.useState('');

  React.useEffect(() => {
    setLinks(config.links);
  }, [config.links]);

  const persistLinks = async (nextLinks: PartnerReferralLink[], message: string) => {
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      await onSaveConfig({
        links: nextLinks,
        updatedAtIso: new Date().toISOString(),
      });
      setLinks(nextLinks);
      setFeedback(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sync partner links.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    if (links.length >= MAX_PARTNER_REFERRAL_LINKS) {
      setError(`Maximum ${MAX_PARTNER_REFERRAL_LINKS} partner referral links allowed.`);
      return;
    }

    const check = validateNewPartnerLinkDraft({
      platformName,
      referralUrl,
      referralCode,
      rewardBadge,
      description,
    });
    if (!check.valid) {
      setError(check.error || 'Enter a valid platform name and https:// referral link.');
      return;
    }

    const baseId = sanitizePartnerReferralId(platformName, links.length);
    const uniqueId = links.some((l) => l.id === baseId)
      ? `${baseId}-${Date.now().toString(36).slice(-4)}`
      : baseId;

    const newItem: PartnerReferralLink = {
      id: uniqueId,
      platformName: platformName.trim().slice(0, 60),
      category,
      referralUrl: referralUrl.trim().slice(0, 400),
      referralCode: referralCode.trim().slice(0, 48),
      rewardBadge: rewardBadge.trim().slice(0, 60) || 'Official Partner Link',
      description:
        description.trim().slice(0, 220) ||
        `Official ${platformName.trim()} referral link for Smart Investment users.`,
      enabled: true,
      isPrimaryBinance: false,
    };

    const nextLinks = [...links, newItem];
    await persistLinks(
      nextLinks,
      `Added "${newItem.platformName}"! All worldwide users now see and open this official referral link.`
    );
    setPlatformName('');
    setReferralUrl('');
    setReferralCode('');
    setRewardBadge('Official Partner Bonus');
    setDescription('');
  };

  const handleToggleEnabled = async (id: string) => {
    const nextLinks = links.map((l) =>
      l.id === id && !l.isPrimaryBinance ? { ...l, enabled: !l.enabled } : l
    );
    await persistLinks(nextLinks, 'Updated partner link visibility for all users.');
  };

  const handleRemove = async (id: string) => {
    const target = links.find((l) => l.id === id);
    if (!target || target.isPrimaryBinance) return;
    const nextLinks = links.filter((l) => l.id !== id);
    await persistLinks(nextLinks, `Removed "${target.platformName}" from active partner links.`);
  };

  const handleReset = async () => {
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      await onResetConfig();
      setLinks(DEFAULT_PARTNER_REFERRALS_CONFIG.links);
      setFeedback('Reset to default official Binance referral link (GRO_28502_B1NQZ).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset partner links.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      data-testid="owner-partner-referrals-card"
      className="bg-white dark:bg-[#0B1222] border border-amber-400/50 dark:border-amber-500/40 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Link2 className="w-3.5 h-3.5" />
            App Owner Admin · Global Exchange &amp; Partner Referral Links
          </div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
            Manage Official Referral Links for All Worldwide Users
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Your Binance referral link (<span className="font-mono-num font-semibold">GRO_28502_B1NQZ</span>) is locked as the primary global link for every user. Add future exchanges or brokers (Bybit, OKX, Delta, CoinDCX, Zerodha, TradingView) anytime below — synced globally to all users.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleReset()}
          disabled={saving}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Default
        </button>
      </div>

      {/* Existing Configured Partner Links */}
      <div className="space-y-2.5">
        {links.map((item) => (
          <div
            key={item.id}
            data-testid={`owner-partner-row-${item.id}`}
            className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {item.platformName}
                </span>
                {item.isPrimaryBinance && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    Primary Global Link · Locked ON
                  </span>
                )}
                {item.referralCode && (
                  <span className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    {item.referralCode}
                  </span>
                )}
              </div>
              <a
                href={item.referralUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-external-browser="true"
                className="text-[11px] font-mono-num text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 break-all"
              >
                {item.referralUrl}
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!item.isPrimaryBinance && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleEnabled(item.id)}
                    disabled={saving}
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border ${
                      item.enabled
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {item.enabled ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    data-testid={`owner-partner-delete-${item.id}`}
                    onClick={() => void handleRemove(item.id)}
                    disabled={saving}
                    aria-label={`Remove ${item.platformName}`}
                    className="h-8 w-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Future Exchange / Broker Referral Link Form */}
      <form
        onSubmit={handleAddLink}
        data-testid="owner-add-partner-form"
        className="p-4 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 space-y-3"
      >
        <div className="text-xs font-bold text-slate-900 dark:text-white">
          + Add New Exchange / Broker Referral Link (Live for All Users)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            data-testid="owner-partner-name-input"
            value={platformName}
            onChange={(e) => setPlatformName(e.target.value)}
            placeholder="Platform (e.g. Bybit, Delta, Zerodha)"
            maxLength={60}
            className="h-9 px-3 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PartnerReferralCategory)}
            className="h-9 px-3 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
          >
            <option value="crypto_exchange">Crypto Exchange</option>
            <option value="futures_desk">Futures &amp; Options Desk</option>
            <option value="stock_broker">Stock / Demat Broker</option>
            <option value="tools">Trading &amp; Charting Tool</option>
          </select>
          <input
            type="text"
            data-testid="owner-partner-code-input"
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value)}
            placeholder="Referral Code (Optional)"
            maxLength={48}
            className="h-9 px-3 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-300 dark:border-slate-700 text-xs font-mono-num text-slate-900 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="url"
            data-testid="owner-partner-url-input"
            value={referralUrl}
            onChange={(e) => setReferralUrl(e.target.value)}
            placeholder="https://... (Your exact referral signup URL)"
            maxLength={400}
            className="h-9 px-3 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-300 dark:border-slate-700 text-xs font-mono-num text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={rewardBadge}
            onChange={(e) => setRewardBadge(e.target.value)}
            placeholder="Badge (e.g. 20% Fee Discount)"
            maxLength={60}
            className="h-9 px-3 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description shown to users (Optional)"
            maxLength={220}
            className="flex-1 min-w-[200px] h-9 px-3 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            data-testid="owner-partner-add-btn"
            disabled={saving || !platformName.trim() || !referralUrl.trim()}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-bold"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Save &amp; Publish to All Users
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
      {feedback && (
        <p
          data-testid="owner-partner-feedback"
          role="status"
          className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {feedback}
        </p>
      )}
    </section>
  );
};
