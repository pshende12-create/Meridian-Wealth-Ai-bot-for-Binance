import React from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { QrCodeSvg } from './QrCodeSvg';
import {
  applyReferralCodeToRecord,
  buildPersonalReferralLink,
  getReferralTier,
  INVITED_WELCOME_BONUS_DAYS,
  loadLocalReferralRecord,
  PENDING_REFERRAL_CODE_KEY,
  PRO_DAYS_PER_SIGNUP,
  saveLocalReferralRecord,
  type UserReferralRecord,
} from '../utils/referralRewards';
import { loadUserReferralProfile, syncUserReferralProfile } from '../services/firestoreSync';

interface Props {
  userId?: string | null;
}

export const ReferralRewardsCard: React.FC<Props> = ({ userId }) => {
  const [record, setRecord] = React.useState<UserReferralRecord>(() =>
    loadLocalReferralRecord(userId)
  );
  const [friendCodeInput, setFriendCodeInput] = React.useState('');
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const local = loadLocalReferralRecord(userId);
    setRecord(local);

    const hydrate = async () => {
      let current = local;
      if (userId) {
        const cloud = await loadUserReferralProfile(userId).catch(() => null);
        if (!cancelled && cloud) {
          current = cloud;
          saveLocalReferralRecord(cloud);
          setRecord(cloud);
        }
      }

      // Auto-apply any captured ?ref=SI-XXXXXX from landing URL
      try {
        const pending = window.localStorage.getItem(PENDING_REFERRAL_CODE_KEY);
        if (pending && !current.referredByCode && pending !== current.referralCode) {
          const applied = applyReferralCodeToRecord(current, pending);
          if (applied.ok && !cancelled) {
            setRecord(applied.record);
            saveLocalReferralRecord(applied.record);
            window.localStorage.removeItem(PENDING_REFERRAL_CODE_KEY);
            if (userId) {
              void syncUserReferralProfile(userId, applied.record);
            }
            setFeedback({ ok: true, text: applied.message });
          }
        }
      } catch {
        // Ignore storage access errors
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const appOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://smartinvestment.app';
  const personalInviteLink = buildPersonalReferralLink(appOrigin, record.referralCode);
  const tier = getReferralTier(record.qualifiedSignups);
  const availableProDays = Math.max(
    0,
    record.rewardProDaysEarned - record.rewardProDaysRedeemed
  );

  const persistUpdate = (next: UserReferralRecord) => {
    setRecord(next);
    saveLocalReferralRecord(next);
    if (userId) {
      void syncUserReferralProfile(userId, next);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(personalInviteLink);
    } catch {
      // Clipboard fallback
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    persistUpdate({
      ...record,
      totalInvitesSent: record.totalInvitesSent + 1,
      updatedAtIso: new Date().toISOString(),
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(record.referralCode);
    } catch {
      // Clipboard fallback
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleWhatsAppShare = () => {
    const text = `Try Smart Investment — AI Research Bot FREE ($10,000 Paper Bot + Live AI Gem Radar)! Use my invite code ${record.referralCode} for +${INVITED_WELCOME_BONUS_DAYS} Free Pro Welcome Days: ${personalInviteLink}`;
    persistUpdate({
      ...record,
      totalInvitesSent: record.totalInvitesSent + 1,
      updatedAtIso: new Date().toISOString(),
    });
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleApplyFriendCode = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyReferralCodeToRecord(record, friendCodeInput);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      persistUpdate(res.record);
      setFriendCodeInput('');
    }
  };

  return (
    <section
      data-testid="referral-rewards-dashboard"
      className="bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <Gift className="w-3.5 h-3.5" />
            Invite Friends &amp; Earn Free Pro Days
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
            Personal Referral &amp; Rewards Dashboard
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Earn <strong>+{PRO_DAYS_PER_SIGNUP} Free Pro Days</strong> for every verified friend who joins with your invite code, and your friend gets <strong>+{INVITED_WELCOME_BONUS_DAYS} Welcome Pro Days</strong>.
          </p>
        </div>
        <span
          data-testid="referral-tier-badge"
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs font-bold text-amber-700 dark:text-amber-300"
        >
          <Award className="w-3.5 h-3.5" />
          {tier.label}
        </span>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Your Referral Code
          </div>
          <div className="mt-1 flex items-center justify-between gap-1">
            <span
              data-testid="referral-own-code"
              className="font-mono-num text-base font-bold text-slate-900 dark:text-white"
            >
              {record.referralCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              aria-label="Copy referral code"
              className="p-1 rounded-md text-slate-500 hover:text-emerald-600"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Invites Shared
          </div>
          <div
            data-testid="referral-invites-count"
            className="mt-1 font-mono-num text-base font-bold text-slate-900 dark:text-white"
          >
            {record.totalInvitesSent}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
            <Users className="w-3 h-3" />
            Verified Signups
          </div>
          <div className="mt-1 font-mono-num text-base font-bold text-emerald-600 dark:text-emerald-400">
            {record.qualifiedSignups}
            {tier.nextMilestone ? (
              <span className="text-[11px] font-normal text-slate-400"> / {tier.nextMilestone}</span>
            ) : null}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            Free Pro Days Earned
          </div>
          <div
            data-testid="referral-pro-days-earned"
            className="mt-1 font-mono-num text-base font-bold text-emerald-700 dark:text-emerald-300"
          >
            +{availableProDays} days
          </div>
        </div>
      </div>

      {/* Shareable Invite Link + QR Code */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-4 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800">
        <div className="lg:col-span-9 space-y-2.5">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Your Personal Invite Link (Auto-tracks referrals)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              readOnly
              data-testid="referral-invite-link-input"
              value={personalInviteLink}
              className="flex-1 min-w-[200px] h-10 px-3 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-slate-800 dark:text-slate-200"
            />
            <button
              type="button"
              data-testid="referral-copy-link-btn"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-bold"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copied!' : 'Copy Invite Link'}
            </button>
            <button
              type="button"
              data-testid="referral-whatsapp-btn"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share on WhatsApp
            </button>
          </div>
        </div>
        <div className="lg:col-span-3 flex flex-col items-center justify-center">
          <div className="p-2 rounded-xl bg-white border border-slate-200 shadow-xs">
            <QrCodeSvg value={personalInviteLink} size={84} label="Personal Invite QR" />
          </div>
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
            Scan to Join Free
          </span>
        </div>
      </div>

      {/* Apply Friend's Referral Code */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
        {record.referredByCode ? (
          <div
            data-testid="referral-applied-badge"
            className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 rounded-xl"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Invited by <strong>{record.referredByCode}</strong> · +{INVITED_WELCOME_BONUS_DAYS} Welcome Pro Days credited!
            </span>
          </div>
        ) : (
          <form
            onSubmit={handleApplyFriendCode}
            className="flex flex-wrap items-center gap-2"
          >
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Have a friend&apos;s code?
            </span>
            <input
              type="text"
              data-testid="referral-apply-input"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(e.target.value)}
              placeholder="SI-XXXXXX"
              maxLength={14}
              className="w-40 h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-xs font-mono-num uppercase text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              data-testid="referral-apply-btn"
              disabled={!friendCodeInput.trim()}
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 disabled:opacity-45 text-white dark:text-slate-950 text-xs font-bold"
            >
              Claim +{INVITED_WELCOME_BONUS_DAYS} Pro Days
            </button>
          </form>
        )}

        {feedback && (
          <p
            data-testid="referral-feedback"
            role="status"
            className={`mt-2 text-xs font-semibold ${
              feedback.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </section>
  );
};
