import React from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  HeartHandshake,
  Megaphone,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { PRO_PLAN_PRICE_USD } from '../utils/subscription';
import {
  buildCommunityShareLinks,
  resolveAdDisplayMode,
  shouldLoadGoogleAdSenseScript,
  type OwnerPaidBannerConfig,
} from '../utils/ads';

interface Props {
  isPro: boolean;
  placement: 'overview' | 'markets';
  ownerPaidBanner?: OwnerPaidBannerConfig | null;
  onOpenProModal: () => void;
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const ADSENSE_SCRIPT_ID = 'google-adsense-finance-script';

function removeGoogleAdSenseArtifacts(): void {
  if (typeof document === 'undefined') return;
  const existingScript = document.getElementById(ADSENSE_SCRIPT_ID);
  if (existingScript) {
    existingScript.remove();
  }
  document
    .querySelectorAll('.google-auto-placed, ins.adsbygoogle-noablate')
    .forEach((node) => node.remove());
}

export const FinanceAdSlot: React.FC<Props> = ({
  isPro,
  placement,
  ownerPaidBanner,
  onOpenProModal,
}) => {
  const [dismissed, setDismissed] = React.useState(false);
  const [copiedShare, setCopiedShare] = React.useState(false);
  const [shareFeedback, setShareFeedback] = React.useState('');
  const [bannerImgFailed, setBannerImgFailed] = React.useState(false);
  const pushedSlotRef = React.useRef(false);

  // Reset dismissal & AdSense push flag whenever subscription tier changes
  React.useEffect(() => {
    setDismissed(false);
    if (isPro) {
      pushedSlotRef.current = false;
      removeGoogleAdSenseArtifacts();
    }
  }, [isPro]);

  const resolution = React.useMemo(
    () =>
      resolveAdDisplayMode({
        isPro,
        ownerBanner: ownerPaidBanner,
        envClientId: String(import.meta.env.VITE_GOOGLE_ADSENSE_CLIENT || ''),
        envSlotId: String(import.meta.env.VITE_GOOGLE_ADSENSE_FINANCE_SLOT || ''),
      }),
    [isPro, ownerPaidBanner]
  );

  React.useEffect(() => {
    setBannerImgFailed(false);
  }, [ownerPaidBanner?.imageUrl]);

  // Inject Google AdSense script STRICTLY for non-subscribed Free users (actively stripped for Pro subscribers)
  React.useEffect(() => {
    if (!shouldLoadGoogleAdSenseScript(isPro) || resolution.mode !== 'google_adsense') {
      removeGoogleAdSenseArtifacts();
      return;
    }
    if (dismissed || typeof document === 'undefined') return;

    if (!document.getElementById(ADSENSE_SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = ADSENSE_SCRIPT_ID;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        resolution.clientId
      )}`;
      document.head.appendChild(script);
    }

    if (!pushedSlotRef.current) {
      pushedSlotRef.current = true;
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {
        // Ignore AdSense push errors in sandboxed preview
      }
    }
  }, [isPro, resolution, dismissed]);

  const shareLinks = React.useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin.startsWith('https://')
        ? window.location.origin
        : undefined;
    return buildCommunityShareLinks(origin);
  }, []);

  const copyTextReliably = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall through to execCommand fallback
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  };

  const handleCopyInvite = async () => {
    const ok = await copyTextReliably(shareLinks.copyMessage);
    setCopiedShare(true);
    setShareFeedback(
      ok
        ? 'Invite message & link copied — ready to share with fellow investors.'
        : `Share link ready: ${shareLinks.appUrl}`
    );
    setTimeout(() => {
      setCopiedShare(false);
      setShareFeedback('');
    }, 3200);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Smart Investment- AI Research',
          text: shareLinks.copyMessage,
          url: shareLinks.appUrl,
        });
        setShareFeedback('Thank you for helping grow a smarter investor community.');
        setTimeout(() => setShareFeedback(''), 3200);
        return;
      } catch {
        // User cancelled or native share unsupported in iframe -> fall back to clipboard
      }
    }
    await handleCopyInvite();
  };

  if (dismissed) return null;

  // 1. NON-SUBSCRIBED FREE USERS -> STRICTLY Google AdSense (Publisher ID pub-6979541537429632)
  if (resolution.mode === 'google_adsense') {
    return (
      <aside
        aria-label="Google Finance Advertisement"
        data-testid="finance-ad-slot"
        data-ad-mode="google_adsense"
        data-placement={placement}
        data-publisher-id={resolution.publisherId}
        className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="font-semibold uppercase tracking-wide text-slate-600">
              Sponsored · Google Finance Ad
            </span>
            <span className="text-slate-300">·</span>
            <span className="hidden sm:inline">
              Finance-category placement for free members
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenProModal}
              className="text-[11px] font-semibold text-[#0D6E4F] hover:underline inline-flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3" />
              Remove Google Ads (${PRO_PLAN_PRICE_USD}/mo Pro)
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Hide Google finance ad for this session"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative min-h-[90px] w-full overflow-hidden rounded-xl bg-[#FAFBFD] border border-slate-200/80 flex items-center justify-center">
          <ins
            className="adsbygoogle"
            style={{ display: 'block', width: '100%', minHeight: '90px' }}
            data-ad-client={resolution.clientId}
            {...(resolution.slotId ? { 'data-ad-slot': resolution.slotId } : {})}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
          <div className="pointer-events-none absolute inset-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-left -z-0 opacity-90">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-700">
                Google AdSense · High-CPC Finance Placement
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Brokerages, ETFs &amp; Wealth Management · Non-intrusive inline unit
              </p>
            </div>
            <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
              Ad by Google
            </span>
          </div>
        </div>
      </aside>
    );
  }

  // 2. PAID PRO SUBSCRIBERS -> Owner's Custom Paid Banner (ZERO Google AdSense)
  if (resolution.mode === 'owner_paid_banner') {
    const { banner } = resolution;
    return (
      <aside
        aria-label="Pro Member Featured Banner"
        data-testid="paid-owner-banner"
        data-ad-mode="owner_paid_banner"
        data-placement={placement}
        className="bg-white border border-[#0D6E4F]/25 rounded-2xl p-4 sm:p-5 overflow-hidden"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            {banner.imageUrl && !bannerImgFailed ? (
              <img
                src={banner.imageUrl}
                alt={banner.headline}
                onError={() => setBannerImgFailed(true)}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-[#0D6E4F]/10 text-[#0D6E4F] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-semibold uppercase tracking-wide text-[#0D6E4F]">
                  {banner.badge}
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-slate-500">
                  Exclusive Pro Member Banner · Google Ads Off
                </span>
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 mt-1 break-words">
                {banner.headline}
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed break-words">
                {banner.message}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
            <a
              href={banner.ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {banner.ctaLabel}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Hide featured Pro banner for this session"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    );
  }

  // 3. PAID PRO SUBSCRIBERS (Default High-Quality Community Sharing & Platform Growth Banner — ZERO Google AdSense)
  const { ad } = resolution;
  return (
    <aside
      aria-label="Motivational Investor Community Share Banner"
      data-testid="default-community-share-ad"
      data-ad-mode="default_community_share"
      data-placement={placement}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0D6E4F] via-[#0A5940] to-[#0B2D24] text-white p-5 sm:p-6 border border-[#0D6E4F]"
    >
      {/* Subtle architectural financial grid accent */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-full w-72 text-emerald-200/10"
        viewBox="0 0 320 220"
        fill="none"
      >
        <path
          d="M20 190 L95 140 L155 155 L235 72 L310 24"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="95" cy="140" r="4" fill="currentColor" />
        <circle cx="155" cy="155" r="4" fill="currentColor" />
        <circle cx="235" cy="72" r="5" fill="currentColor" />
        <circle cx="310" cy="24" r="5" fill="currentColor" />
      </svg>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
              <HeartHandshake className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{ad.badge}</span>
              <span className="text-emerald-400/60">·</span>
              <span className="text-emerald-100/90 normal-case tracking-normal font-medium">
                Pro Ad-Free · Community Growth
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss community share banner for this session"
              className="lg:hidden p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-white leading-snug">
            {ad.headline}
          </h3>

          <blockquote className="border-l-2 border-emerald-300/70 pl-3 text-xs sm:text-[13px] italic text-emerald-100 leading-relaxed">
            {ad.motivationalQuote}
          </blockquote>

          <p className="text-xs text-emerald-50/90 leading-relaxed max-w-2xl">
            {ad.message}
          </p>

          <p className="text-[11px] text-emerald-200/90 font-medium">
            Zero Google Ads for Pro Members · Global Stocks, India NSE &amp; Crypto Research · Grow Our Investor Community
          </p>

          {shareFeedback && (
            <p
              role="status"
              className="text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 pt-0.5"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              {shareFeedback}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 shrink-0 lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="h-10 px-4 rounded-xl bg-white hover:bg-emerald-50 text-[#0A4E38] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              {ad.ctaLabel}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="h-10 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-200" />
                  Invite Link Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss community share banner"
              className="hidden lg:inline-flex p-2 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <a
              href={shareLinks.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-emerald-950/45 hover:bg-emerald-950/70 border border-emerald-300/25 text-emerald-100 font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3 h-3" />
              Share on WhatsApp
            </a>
            <a
              href={shareLinks.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-emerald-950/45 hover:bg-emerald-950/70 border border-emerald-300/25 text-emerald-100 font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3 h-3" />
              Share on Telegram
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
};
