import React from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  ShieldCheck,
} from 'lucide-react';
import type { PartnerReferralLink, PartnerReferralsConfig } from '../utils/partnerReferrals';

interface Props {
  config: PartnerReferralsConfig;
  compact?: boolean;
}

const CATEGORY_LABELS: Record<PartnerReferralLink['category'], string> = {
  crypto_exchange: 'Crypto Exchange',
  stock_broker: 'Stock / Demat Broker',
  futures_desk: 'Futures & Options Desk',
  tools: 'Trading & Charting Tool',
};

export const OfficialPartnerLinksCard: React.FC<Props> = ({ config, compact = false }) => {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const activeLinks = React.useMemo(
    () => config.links.filter((l) => l.enabled),
    [config.links]
  );

  if (activeLinks.length === 0) return null;

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Ignore clipboard failure
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  };

  return (
    <section
      data-testid="official-partner-links-card"
      className="bg-white dark:bg-[#0B1222] border border-amber-400/40 dark:border-amber-500/35 rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Gift className="w-3.5 h-3.5" />
            Official Exchange &amp; Partner Account Links (All Users)
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
            Open Your Verified Exchange / Broker Account
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            All worldwide users register through these official partner links to unlock trading fee rewards and seamless AI bot compatibility.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="w-3.5 h-3.5" />
          {activeLinks.length} Verified Partner{activeLinks.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-3`}>
        {activeLinks.map((item) => (
          <div
            key={item.id}
            data-testid={`partner-link-item-${item.id}`}
            className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
              item.isPrimaryBinance
                ? 'bg-gradient-to-br from-amber-50 via-white to-emerald-50/50 dark:from-[#161207] dark:via-[#0D1426] dark:to-[#091815] border-amber-400/60 dark:border-amber-500/45'
                : 'bg-slate-50 dark:bg-[#091020] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {item.platformName}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                  {item.rewardBadge || CATEGORY_LABELS[item.category]}
                </span>
              </div>
              {item.description && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.description}
                </p>
              )}
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Category: <strong className="text-slate-700 dark:text-slate-200">{CATEGORY_LABELS[item.category]}</strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {item.referralCode && (
                <button
                  type="button"
                  data-testid={`partner-copy-code-${item.id}`}
                  onClick={() => void handleCopyCode(item.id, item.referralCode)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-num font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {copiedId === item.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  {copiedId === item.id ? `Copied ${item.referralCode}` : `Code: ${item.referralCode}`}
                </button>
              )}
              <a
                href={item.referralUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-external-browser="true"
                data-testid={`partner-open-link-${item.id}`}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Open Official Link
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
