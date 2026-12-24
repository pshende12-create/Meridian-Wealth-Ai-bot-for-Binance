import React from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  MessageCircle,
  PenLine,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Share2,
} from 'lucide-react';
import { auth } from '../firebase';
import type { CountryCode } from '../types';
import {
  BINANCE_LEARN_AND_EARN_URL,
  buildAirdropReferralShareMessage,
  buildBinanceSquarePost,
  resolveBinanceAirdropPortalUrl,
  resolveBinanceRewardsHubUrl,
  resolveEffectiveBinanceReferralOffer,
  type BinanceAirdropCampaign,
  type CustomLaunchCampaignOverride,
  type LaunchCampaignRegionScope,
} from '../utils/binanceAirdrops';
import {
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  getActiveBinanceOnboardingOffer,
  loadDecemberPromoManualStopped,
} from '../utils/binanceDecemberPromo';

type CampaignFilter = 'all' | 'upcoming' | 'ongoing' | 'airdrop' | 'competition' | 'earn';

interface FeedCampaign extends BinanceAirdropCampaign {
  articleUrl: string;
}

interface AutoPromoSummary {
  active: boolean;
  intervalMinutes: number;
  seenCount: number;
  totalAutoAlerts: number;
  totalTelegramPosts: number;
  lastRunAtIso: string | null;
  lastDispatchedAtIso: string | null;
  lastDispatchedTitle: string | null;
  telegramChannelConfigured: boolean;
}

interface AirdropsFeedResponse {
  ok: boolean;
  source: 'binance_live' | 'cached' | 'unavailable';
  fetchedAtIso: string;
  customCampaign?: CustomLaunchCampaignOverride | null;
  autoPromo?: AutoPromoSummary;
  campaigns: FeedCampaign[];
}

interface Props {
  variant?: 'full' | 'compact';
  preferredCountry?: CountryCode;
  isAppAdmin?: boolean;
  isCloudSignedIn?: boolean;
  onStatusNotice?: (msg: string) => void;
}

function formatShortDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return iso.slice(0, 10);
  }
}

export const BinanceAirdropsHubCard: React.FC<Props> = ({
  variant = 'full',
  preferredCountry = 'GLOBAL',
  isAppAdmin = false,
  isCloudSignedIn = false,
  onStatusNotice,
}) => {
  const [regionOverride, setRegionOverride] = React.useState<'auto' | 'IN' | 'GLOBAL'>('auto');
  const [lang, setLang] = React.useState<'hi' | 'en'>(() =>
    preferredCountry === 'IN' || preferredCountry === 'GLOBAL' ? 'hi' : 'en'
  );
  const [filter, setFilter] = React.useState<CampaignFilter>('all');
  const [campaigns, setCampaigns] = React.useState<FeedCampaign[]>([]);
  const [customCampaign, setCustomCampaign] =
    React.useState<CustomLaunchCampaignOverride | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [refreshing, setRefreshing] = React.useState<boolean>(false);
  const [feedSource, setFeedSource] = React.useState<'binance_live' | 'cached' | 'unavailable'>('cached');
  const [fetchedAtIso, setFetchedAtIso] = React.useState<string>('');
  const [copiedKey, setCopiedKey] = React.useState<'code' | 'message' | 'square' | null>(null);
  const [showSquareComposer, setShowSquareComposer] = React.useState<boolean>(false);
  const [showOwnerForm, setShowOwnerForm] = React.useState<boolean>(false);
  const [manualDecStopped, setManualDecStopped] = React.useState<boolean>(() =>
    loadDecemberPromoManualStopped()
  );

  // Owner custom launch campaign form state
  const [draftTitle, setDraftTitle] = React.useState('');
  const [draftUrl, setDraftUrl] = React.useState('');
  const [draftCode, setDraftCode] = React.useState('');
  const [draftRewardNote, setDraftRewardNote] = React.useState('');
  const [draftScope, setDraftScope] = React.useState<LaunchCampaignRegionScope>('ALL');
  const [draftExpiry, setDraftExpiry] = React.useState('');
  const [autoPromo, setAutoPromo] = React.useState<AutoPromoSummary | null>(null);
  const [runningAutoPromo, setRunningAutoPromo] = React.useState(false);
  const [savingOwner, setSavingOwner] = React.useState(false);
  const [ownerError, setOwnerError] = React.useState('');
  const [ownerFeedback, setOwnerFeedback] = React.useState('');

  React.useEffect(() => {
    const syncPromo = () => setManualDecStopped(loadDecemberPromoManualStopped());
    window.addEventListener('binance-dec-promo-sync', syncPromo);
    window.addEventListener('storage', syncPromo);
    return () => {
      window.removeEventListener('binance-dec-promo-sync', syncPromo);
      window.removeEventListener('storage', syncPromo);
    };
  }, []);

  const effectiveCountry: CountryCode =
    regionOverride === 'auto' ? preferredCountry : regionOverride;
  const portal = React.useMemo(
    () => resolveBinanceAirdropPortalUrl(effectiveCountry),
    [effectiveCountry]
  );
  const rewardsHubUrl = React.useMemo(
    () => resolveBinanceRewardsHubUrl(effectiveCountry),
    [effectiveCountry]
  );

  const defaultOffer = React.useMemo(
    () => getActiveBinanceOnboardingOffer(Date.now(), manualDecStopped),
    [manualDecStopped]
  );

  const activeOffer = React.useMemo(
    () =>
      resolveEffectiveBinanceReferralOffer({
        customCampaign,
        country: effectiveCountry,
        defaultUrl: defaultOffer.url,
        defaultCode: defaultOffer.code,
        defaultLabel: defaultOffer.badgeEn,
      }),
    [customCampaign, effectiveCountry, defaultOffer]
  );

  const loadFeed = React.useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const query = `country=${encodeURIComponent(effectiveCountry)}${forceRefresh ? '&refresh=1' : ''}`;
        const res = await fetch(`/api/binance/airdrops-feed?${query}`);
        if (!res.ok) throw new Error('Feed request failed');
        const data = (await res.json()) as AirdropsFeedResponse;
        setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
        setCustomCampaign(data.customCampaign ?? null);
        if (data.autoPromo) {
          setAutoPromo(data.autoPromo);
        }
        if (data.customCampaign) {
          setDraftTitle(data.customCampaign.title || '');
          setDraftUrl(data.customCampaign.referralUrl || '');
          setDraftCode(data.customCampaign.referralCode || '');
          setDraftRewardNote(data.customCampaign.rewardNote || '');
          setDraftScope(data.customCampaign.regionScope || 'ALL');
          setDraftExpiry(data.customCampaign.expiresDateIso || '');
        }
        setFeedSource(data.source || 'unavailable');
        setFetchedAtIso(data.fetchedAtIso || '');
      } catch {
        setCampaigns([]);
        setFeedSource('unavailable');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [effectiveCountry]
  );

  React.useEffect(() => {
    void loadFeed(false);
  }, [loadFeed]);

  const counts = React.useMemo(() => {
    return {
      all: campaigns.length,
      upcoming: campaigns.filter((c) => c.status === 'upcoming').length,
      ongoing: campaigns.filter((c) => c.status === 'ongoing').length,
      airdrop: campaigns.filter((c) => c.category === 'airdrop').length,
      competition: campaigns.filter((c) => c.category === 'competition').length,
      earn: campaigns.filter((c) => c.category === 'earn').length,
    };
  }, [campaigns]);

  const filteredCampaigns = React.useMemo(() => {
    if (filter === 'all') return campaigns;
    if (filter === 'upcoming' || filter === 'ongoing') {
      return campaigns.filter((c) => c.status === filter);
    }
    return campaigns.filter((c) => c.category === filter);
  }, [campaigns, filter]);

  const featuredCampaign = filteredCampaigns[0] || campaigns[0] || null;
  const isHi = lang === 'hi';

  const shareMessage = React.useMemo(
    () =>
      buildAirdropReferralShareMessage({
        lang,
        country: effectiveCountry,
        referralUrl: activeOffer.url,
        referralCode: activeOffer.code,
        featuredCampaignTitle: featuredCampaign?.title ?? null,
      }),
    [lang, effectiveCountry, activeOffer.url, activeOffer.code, featuredCampaign?.title]
  );

  const squarePostText = React.useMemo(
    () =>
      buildBinanceSquarePost({
        lang,
        country: effectiveCountry,
        referralUrl: activeOffer.url,
        referralCode: activeOffer.code,
        featuredCampaignTitle: featuredCampaign?.title ?? null,
        campaignRewardHighlight: featuredCampaign?.rewardHighlight ?? null,
      }),
    [
      lang,
      effectiveCountry,
      activeOffer.url,
      activeOffer.code,
      featuredCampaign?.title,
      featuredCampaign?.rewardHighlight,
    ]
  );

  const whatsAppUrl = buildWhatsAppShareUrl(shareMessage);
  const telegramUrl = buildTelegramShareUrl(activeOffer.url, shareMessage);

  const flashCopied = (key: 'code' | 'message' | 'square', msg: string) => {
    setCopiedKey(key);
    onStatusNotice?.(msg);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  const copyText = async (text: string, key: 'code' | 'message' | 'square', msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be restricted in iframe
    }
    flashCopied(key, msg);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: portal.isIndia
            ? 'Binance India Airdrops & Referral Rewards'
            : 'Binance Airdrops & Referral Rewards',
          text: shareMessage,
          url: activeOffer.url,
        });
        return;
      } catch {
        // Cancelled or blocked in iframe — fallback to copy
      }
    }
    await copyText(
      shareMessage,
      'message',
      isHi
        ? 'Airdrop + Referral message copy ho gaya — WhatsApp/Telegram par share karein!'
        : 'Copied Airdrop + Referral invite message.'
    );
  };

  const getBearerHeader = async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    return token
      ? {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      : { 'Content-Type': 'application/json' };
  };

  const handleSaveOwnerCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCloudSignedIn) {
      setOwnerError('Sign in with your Admin Google account first.');
      return;
    }
    setSavingOwner(true);
    setOwnerError('');
    setOwnerFeedback('');
    try {
      const headers = await getBearerHeader();
      const res = await fetch('/api/binance/airdrops-feed/admin-campaign', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          enabled: true,
          title: draftTitle.trim(),
          referralUrl: draftUrl.trim(),
          referralCode: draftCode.trim(),
          rewardNote: draftRewardNote.trim(),
          regionScope: draftScope,
          expiresDateIso: draftExpiry.trim() || null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        customCampaign?: CustomLaunchCampaignOverride | null;
      };
      if (!res.ok || !data.ok) {
        setOwnerError(data.error || 'Could not save campaign link.');
        return;
      }
      setCustomCampaign(data.customCampaign ?? null);
      setOwnerFeedback(
        'Saved! All matching users now see & share this Binance ref= campaign link.'
      );
      window.dispatchEvent(new Event('binance-dec-promo-sync'));
    } catch {
      setOwnerError('Network error while saving launch campaign.');
    } finally {
      setSavingOwner(false);
    }
  };

  const handleClearOwnerCampaign = async () => {
    if (!isCloudSignedIn) {
      setOwnerError('Sign in with your Admin Google account first.');
      return;
    }
    setSavingOwner(true);
    setOwnerError('');
    setOwnerFeedback('');
    try {
      const headers = await getBearerHeader();
      const res = await fetch('/api/binance/airdrops-feed/admin-campaign', {
        method: 'POST',
        headers,
        body: JSON.stringify({ clear: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setOwnerError(data.error || 'Could not reset campaign link.');
        return;
      }
      setCustomCampaign(null);
      setDraftTitle('');
      setDraftUrl('');
      setDraftCode('');
      setDraftRewardNote('');
      setDraftExpiry('');
      setDraftScope('ALL');
      setOwnerFeedback('Reverted to default Binance referral link.');
    } catch {
      setOwnerError('Network error while resetting launch campaign.');
    } finally {
      setSavingOwner(false);
    }
  };

  if (variant === 'compact') {
    return (
      <section
        data-testid="binance-airdrops-compact-card"
        aria-label="Binance Upcoming and Ongoing Airdrops"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                Binance Airdrops &amp; Rewards
              </span>
              <span aria-hidden="true">·</span>
              <span>{portal.isIndia ? 'India Portal (en-IN)' : 'Global Portal (en)'}</span>
              {activeOffer.isCustomLaunchCampaign && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    Featured Campaign
                  </span>
                </>
              )}
              {!loading && counts.ongoing > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num tabular-nums">{counts.ongoing} ongoing</span>
                </>
              )}
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug">
              {isHi
                ? 'Naya Binance Account Banayein aur Live Airdrops Me Participate Karein'
                : 'Open Your New Binance Account to Join Live Airdrops & Token Rewards'}
            </h3>
            {featuredCampaign && (
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {featuredCampaign.rewardHighlight ? `${featuredCampaign.rewardHighlight} — ` : ''}
                {featuredCampaign.title}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={activeOffer.url}
              target="_blank"
              rel="noopener noreferrer"
              data-external-browser="true"
              data-testid="airdrops-compact-referral-cta"
              className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {isHi ? 'New Account Banayein' : 'Create Account'}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              data-external-browser="true"
              data-testid="airdrops-compact-portal-cta"
              className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {portal.isIndia ? 'India Airdrop Page' : 'Airdrop Portal'}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>
    );
  }

  const filterTabs: { id: CampaignFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'ongoing', label: 'Ongoing', count: counts.ongoing },
    { id: 'airdrop', label: 'Airdrops', count: counts.airdrop },
    { id: 'competition', label: 'Competitions', count: counts.competition },
    { id: 'earn', label: 'Earn & Yield', count: counts.earn },
  ];

  const visibleRows = filteredCampaigns.slice(0, 8);

  return (
    <section
      id="binance-airdrops-hub"
      data-testid="binance-airdrops-hub-card"
      aria-label="Binance Upcoming and Ongoing Airdrops and Referral Hub"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Binance Airdrops &amp; Launch Rewards
            </span>
            <span aria-hidden="true">·</span>
            <span data-testid="airdrops-region-label">
              {portal.isIndia ? 'India Portal (en-IN)' : 'Global Portal (en)'}
            </span>
            {activeOffer.isCustomLaunchCampaign && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  {activeOffer.label}
                  {activeOffer.expiresDateIso ? ` (till ${activeOffer.expiresDateIso})` : ''}
                </span>
              </>
            )}
            {fetchedAtIso && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num tabular-nums">
                  {feedSource === 'unavailable'
                    ? 'Direct portal mode'
                    : `Updated ${formatShortDate(fetchedAtIso)}`}
                </span>
              </>
            )}
          </div>

          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug max-w-2xl">
            {isHi
              ? 'Upcoming & Ongoing Airdrops — Naya Account Banakar Rewards & Vouchers Unlock Karein'
              : 'Upcoming & Ongoing Binance Airdrops — Register Early & Unlock Starter Rewards'}
          </h2>
          <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
            {isHi
              ? 'New users pehle referral link se free account banayein, KYC + Rewards Hub + Learn & Earn complete karein, phir official Binance Airdrop Page par join karein.'
              : 'New users register via the referral link, complete KYC, Rewards Hub, and Learn & Earn starter tasks, then join live campaigns on the official Binance Airdrop Portal.'}
          </p>
          {activeOffer.isCustomLaunchCampaign && activeOffer.rewardNote && (
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
              Launch Campaign Highlight: {activeOffer.rewardNote}
            </p>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Airdrop portal region"
            className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <button
              type="button"
              data-testid="airdrops-region-in-btn"
              onClick={() => setRegionOverride('IN')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                portal.isIndia
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              India (en-IN)
            </button>
            <button
              type="button"
              data-testid="airdrops-region-global-btn"
              onClick={() => setRegionOverride('GLOBAL')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                !portal.isIndia
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Global (en)
            </button>
          </div>

          <div
            role="group"
            aria-label="Airdrop guide language"
            className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <button
              type="button"
              data-testid="airdrops-lang-hi"
              onClick={() => setLang('hi')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isHi
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Hinglish
            </button>
            <button
              type="button"
              data-testid="airdrops-lang-en"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                !isHi
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              English
            </button>
          </div>

          <button
            type="button"
            data-testid="airdrops-refresh-btn"
            aria-label="Refresh Binance airdrop campaigns"
            onClick={() => void loadFeed(true)}
            disabled={refreshing}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {isAppAdmin && (
            <button
              type="button"
              data-testid="airdrops-owner-manage-btn"
              onClick={() => setShowOwnerForm((v) => !v)}
              className="h-9 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Campaign Link
            </button>
          )}
        </div>
      </div>

      {/* Owner-Only Custom Affiliate Campaign Manager (Saves server-side for ALL users) */}
      {isAppAdmin && showOwnerForm && (
        <form
          onSubmit={handleSaveOwnerCampaign}
          data-testid="airdrops-owner-campaign-form"
          className="rounded-xl border border-amber-500/35 bg-amber-50/40 dark:bg-slate-900/70 p-4 space-y-3"
        >
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Owner Launch Campaign Override (ref= Tracking Link)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Paste your latest Binance Affiliate / Tournament <span className="font-mono-num">ref=</span> URL so every matching user registers through your active earning campaign without rebuilding the app.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Campaign Title</span>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="e.g. January Binance Launch Campaign"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Referral Code</span>
              <input
                type="text"
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                placeholder="e.g. 18377779"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs font-mono-num"
              />
            </label>

            <label className="space-y-1 text-xs md:col-span-2">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Binance Referral Campaign URL (must be https://*.binance.com)
              </span>
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://www.binance.com/en-IN/activity/referral/..."
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs font-mono-num"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">Reward Note (Optional)</span>
              <input
                type="text"
                value={draftRewardNote}
                onChange={(e) => setDraftRewardNote(e.target.value)}
                placeholder="e.g. KYC + first trade unlocks newcomer vouchers"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Region</span>
                <select
                  value={draftScope}
                  onChange={(e) => setDraftScope(e.target.value as LaunchCampaignRegionScope)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs"
                >
                  <option value="ALL">All Countries</option>
                  <option value="IN">India Only (en-IN)</option>
                  <option value="GLOBAL">Global (Non-India)</option>
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">Auto-Expiry (Optional)</span>
                <input
                  type="date"
                  value={draftExpiry}
                  onChange={(e) => setDraftExpiry(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-white text-xs font-mono-num"
                />
              </label>
            </div>
          </div>

          {ownerError && (
            <p className="text-xs font-medium text-rose-700 dark:text-rose-400">{ownerError}</p>
          )}
          {ownerFeedback && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {ownerFeedback}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={savingOwner}
              className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {savingOwner ? 'Saving...' : 'Save Live Campaign'}
            </button>
            {customCampaign && (
              <button
                type="button"
                disabled={savingOwner}
                onClick={() => void handleClearOwnerCampaign()}
                className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to Default Link
              </button>
            )}
          </div>

          <div
            data-testid="airdrops-auto-promo-panel"
            className="pt-3 mt-2 border-t border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
          >
            <div className="space-y-0.5 text-slate-700 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Auto-Scanner Active ({autoPromo?.intervalMinutes ?? 15}m)
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Telegram Channel:{' '}
                  <strong>
                    {autoPromo?.telegramChannelConfigured ? 'Connected' : 'Not set in Secrets'}
                  </strong>
                </span>
                {autoPromo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num tabular-nums">
                      {autoPromo.totalAutoAlerts} alerts · {autoPromo.totalTelegramPosts} TG posts
                    </span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                New upcoming/ongoing Binance campaigns trigger Push alerts automatically (and post to Telegram once TELEGRAM_BOT_TOKEN + TELEGRAM_PROMO_CHANNEL_ID are set).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={runningAutoPromo}
                data-testid="airdrops-run-auto-promo-btn"
                onClick={async () => {
                  if (!isCloudSignedIn) {
                    setOwnerError('Sign in with your Admin Google account first.');
                    return;
                  }
                  setRunningAutoPromo(true);
                  setOwnerError('');
                  setOwnerFeedback('');
                  try {
                    const headers = await getBearerHeader();
                    const res = await fetch('/api/binance/airdrops-feed/run-auto-promo', {
                      method: 'POST',
                      headers,
                      body: JSON.stringify({ sendTestPost: false }),
                    });
                    const data = (await res.json().catch(() => ({}))) as {
                      ok?: boolean;
                      error?: string;
                      seededSilently?: boolean;
                      newlyDetected?: number;
                      pushSentCount?: number;
                      telegramSentCount?: number;
                      autoPromo?: AutoPromoSummary;
                    };
                    if (!res.ok || !data.ok) {
                      setOwnerError(data.error || 'Could not run auto-promo check.');
                      return;
                    }
                    if (data.autoPromo) setAutoPromo(data.autoPromo);
                    setOwnerFeedback(
                      data.seededSilently
                        ? 'Baseline seeded silently (no old spam sent).'
                        : `Check done: ${data.newlyDetected ?? 0} new campaign(s), ${data.pushSentCount ?? 0} push, ${data.telegramSentCount ?? 0} TG post.`
                    );
                  } catch {
                    setOwnerError('Network error while checking campaigns.');
                  } finally {
                    setRunningAutoPromo(false);
                  }
                }}
                className="h-8 px-3 rounded-lg border border-emerald-600/35 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${runningAutoPromo ? 'animate-spin' : ''}`} />
                {runningAutoPromo ? 'Checking...' : 'Check Now'}
              </button>

              {autoPromo?.telegramChannelConfigured && (
                <button
                  type="button"
                  disabled={runningAutoPromo}
                  data-testid="airdrops-test-tg-promo-btn"
                  onClick={async () => {
                    if (!isCloudSignedIn) {
                      setOwnerError('Sign in with your Admin Google account first.');
                      return;
                    }
                    setRunningAutoPromo(true);
                    setOwnerError('');
                    setOwnerFeedback('');
                    try {
                      const headers = await getBearerHeader();
                      const res = await fetch('/api/binance/airdrops-feed/run-auto-promo', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({ sendTestPost: true }),
                      });
                      const data = (await res.json().catch(() => ({}))) as {
                        ok?: boolean;
                        error?: string;
                        testTelegramSent?: boolean;
                        autoPromo?: AutoPromoSummary;
                      };
                      if (!res.ok || !data.ok) {
                        setOwnerError(data.error || 'Could not send Telegram test post.');
                        return;
                      }
                      if (data.autoPromo) setAutoPromo(data.autoPromo);
                      setOwnerFeedback(
                        data.testTelegramSent
                          ? 'Test campaign post sent to your Telegram channel!'
                          : 'Telegram post failed — check Bot Token, Channel ID, and Admin permission.'
                      );
                    } catch {
                      setOwnerError('Network error while posting to Telegram.');
                    } finally {
                      setRunningAutoPromo(false);
                    }
                  }}
                  className="h-8 px-3 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-800 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                >
                  <Send className="w-3 h-3" />
                  Test TG Post
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      {/* 4-Step Launch Conversion Funnel (turns signups into activated earning referrals) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            01. {isHi ? 'Referral Account Banayein' : 'Register via Referral'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isHi
              ? `Free account banate waqt code ${activeOffer.code} use karein taaki newcomer bonus attach rahe.`
              : `Open a free Binance account using code ${activeOffer.code} so welcome bonuses stay linked.`}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            02. {isHi ? 'KYC & Rewards Hub' : 'KYC & Rewards Hub'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isHi
              ? 'KYC ke baad Rewards Hub check karein aur active starter voucher tasks unlock karein.'
              : 'Verify KYC and visit Rewards Hub to activate newcomer voucher tasks.'}
          </p>
          <a
            href={rewardsHubUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
          >
            Open Rewards Hub
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            03. {isHi ? 'Learn & Earn + 1st Trade' : 'Learn & Earn + 1st Trade'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isHi
              ? 'Learn & Earn quizzes complete karein aur chhote Spot/Convert trade se account active karein.'
              : 'Try Learn & Earn quizzes and complete your first small Spot/Convert trade to activate rewards.'}
          </p>
          <a
            href={BINANCE_LEARN_AND_EARN_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
          >
            Open Learn &amp; Earn
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            04. {isHi ? 'Airdrop Page Join Karein' : 'Join Airdrop Portal'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {portal.isIndia
              ? isHi
                ? 'India users official en-IN/airdrop page par eligible tasks & drops join karein.'
                : 'India users open en-IN/airdrop to join eligible reward campaigns.'
              : isHi
                ? 'Official en/airdrop portal par live & upcoming rewards check karein.'
                : 'Check live and upcoming eligible campaigns on the global airdrop portal.'}
          </p>
        </div>
      </div>

      {/* Primary Actions & Share Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={activeOffer.url}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            data-testid="airdrops-referral-signup-cta"
            className="h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Gift className="w-4 h-4" />
            {isHi ? 'Referral Se Account Banayein' : 'Create Account via Referral'}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <a
            href={portal.url}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            data-testid="airdrops-portal-link-cta"
            className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            {portal.isIndia
              ? isHi
                ? 'India Airdrop Page Kholein'
                : 'Open India Airdrop Page'
              : isHi
                ? 'Global Airdrop Page Kholein'
                : 'Open Airdrop Portal'}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            data-testid="airdrops-copy-code-btn"
            onClick={() =>
              void copyText(
                activeOffer.code,
                'code',
                isHi
                  ? `Referral Code ${activeOffer.code} copy ho gaya!`
                  : `Copied referral code ${activeOffer.code}.`
              )
            }
            className="h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-mono-num font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {copiedKey === 'code' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            )}
            {copiedKey === 'code' ? `Copied ${activeOffer.code}` : `Code: ${activeOffer.code}`}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="airdrops-square-toggle-btn"
            onClick={() => setShowSquareComposer((v) => !v)}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              showSquareComposer
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            Square Post
          </button>

          <button
            type="button"
            data-testid="airdrops-copy-invite-btn"
            onClick={() =>
              void copyText(
                shareMessage,
                'message',
                isHi
                  ? 'Airdrop + Referral invite message copy ho gaya!'
                  : 'Copied Airdrop + Referral invite message.'
              )
            }
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {copiedKey === 'message' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedKey === 'message' ? 'Copied' : 'Copy Invite'}
          </button>

          <button
            type="button"
            data-testid="airdrops-native-share-btn"
            onClick={() => void handleNativeShare()}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>

          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            data-testid="airdrops-whatsapp-btn"
            className="h-9 px-3 rounded-lg border border-emerald-600/35 bg-emerald-600/10 hover:bg-emerald-600/20 text-xs font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>

          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-external-browser="true"
            data-testid="airdrops-telegram-btn"
            className="h-9 px-3 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-xs font-semibold text-sky-800 dark:text-sky-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Telegram
          </a>
        </div>
      </div>

      {/* Collapsible Binance Square (Write2Earn) Launch Post Composer */}
      {showSquareComposer && (
        <div
          data-testid="airdrops-square-composer"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Ready Binance Square (Write2Earn) &amp; Launch Post
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Copy and post directly on Binance Square, X, Telegram, or WhatsApp channels with zero ad spend.
              </p>
            </div>
            <button
              type="button"
              data-testid="airdrops-copy-square-btn"
              onClick={() =>
                void copyText(
                  squarePostText,
                  'square',
                  isHi
                    ? 'Binance Square post copy ho gaya!'
                    : 'Copied Binance Square post.'
                )
              }
              className="h-8 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedKey === 'square' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedKey === 'square' ? 'Post Copied' : 'Copy Post'}
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words font-sans text-xs text-slate-800 dark:text-slate-200 bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 rounded-lg p-3 leading-relaxed">
            {squarePostText}
          </pre>
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div
          role="tablist"
          aria-label="Filter Binance campaigns"
          className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`airdrops-filter-${tab.id}`}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono-num tabular-nums text-[11px] opacity-75">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Official Binance Campaigns List */}
      <div
        data-testid="airdrops-campaigns-list"
        className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800/80"
      >
        {loading ? (
          <div className="space-y-3 py-4" aria-label="Loading Binance campaigns">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-1.5 py-1">
                <div className="h-3 w-40 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-3/4 rounded bg-slate-100 dark:bg-slate-900" />
              </div>
            ))}
          </div>
        ) : visibleRows.length > 0 ? (
          visibleRows.map((item) => {
            const statusText =
              item.status === 'upcoming'
                ? 'Upcoming'
                : item.status === 'ongoing'
                  ? 'Ongoing'
                  : 'Recent';
            const statusColor =
              item.status === 'upcoming'
                ? 'text-amber-700 dark:text-amber-400'
                : item.status === 'ongoing'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400';

            return (
              <div
                key={item.code}
                data-testid={`airdrop-campaign-row-${item.code}`}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className={`font-semibold ${statusColor}`}>{statusText}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.categoryLabel}</span>
                    {item.rewardHighlight && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {item.rewardHighlight}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num tabular-nums">
                      {formatShortDate(item.releaseDateIso)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </p>
                </div>

                <a
                  href={item.articleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-external-browser="true"
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Details
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            );
          })
        ) : (
          <div data-testid="airdrops-empty-state" className="py-6 text-center space-y-2.5">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {feedSource === 'unavailable'
                ? isHi
                  ? 'Abhi live feed load nahi hua — direct official Binance Airdrop Page check karein.'
                  : 'Live announcement feed is temporarily unavailable. Check the official Binance Airdrop Portal directly.'
                : isHi
                  ? 'Is filter me abhi koi verified announcement nahi hai.'
                  : 'No verified announcements currently match this filter.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {filter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Show All Campaigns
                </button>
              )}
              <a
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                data-external-browser="true"
                className="h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {portal.isIndia ? 'Open India Airdrop Page' : 'Open Binance Airdrop Portal'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Footer Disclosure + Exact Portal Link */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {isHi
            ? 'Eligibility, KYC, Rewards Hub aur region rules Binance par apply hote hain. Rewards guaranteed nahi hain.'
            : 'Eligibility depends on Binance KYC, Rewards Hub, and region rules. Rewards are not guaranteed.'}
        </span>
        <span className="font-mono-num truncate">{portal.url}</span>
      </div>
    </section>
  );
};
