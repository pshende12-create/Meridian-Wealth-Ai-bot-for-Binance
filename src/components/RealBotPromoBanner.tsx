import React from 'react';
import { ArrowRight, Crown, Film, ShieldCheck, Sparkles } from 'lucide-react';
import type { AdminBotPricingConfig } from '../utils/binanceBotBilling';
import type { RealBotSelfAccessState } from '../utils/realBotAccess';

interface Props {
  access: RealBotSelfAccessState | null;
  pricing: AdminBotPricingConfig;
  onEnrollNow: () => void;
  onWatchVideo: () => void;
}

export const REAL_BOT_BENEFIT_HIGHLIGHTS = [
  {
    badge: 'Zero-Withdrawal Security',
    title: 'Your Money Stays 100% in Your Binance Account',
    detail: 'API keys run with Withdrawals strictly OFF — only you can ever move your funds.',
  },
  {
    badge: '24/7 Auto Execution',
    title: 'Never Miss a Trade While Sleeping or Working',
    detail: 'Automated Real Spot & Futures scanner executes high-conviction setups around the clock.',
  },
  {
    badge: 'Pay Only on New Highs',
    title: '0% Profit Fee on Losses & Drawdowns',
    detail: 'High-Water Mark Profit Fuel only charges when closed real profits beat your previous peak.',
  },
  {
    badge: 'Risk Shield Built-In',
    title: 'Break-Even Lock & Daily Max-Loss Guard',
    detail: 'Auto profit booking, trailing locks, and free WebSocket shield protect your capital & API.',
  },
  {
    badge: 'Multi-Coin Smart Radar',
    title: 'Live Gems, Spot & Futures Scanner in One Place',
    detail: 'Real-time market screening ranks setups by liquidity, momentum, and risk/reward automatically.',
  },
  {
    badge: 'Guided Setup Video',
    title: 'Launch Safely in Minutes (Hinglish & English)',
    detail: 'Watch the 8-step animated audio guide from USDT deposit to safe risk settings.',
  },
] as const;

export const RealBotPromoBanner: React.FC<Props> = ({
  access,
  pricing,
  onEnrollNow,
  onWatchVideo,
}) => {
  const [activeIndex, setActiveIndex] = React.useState(0);

  // Rotate through all Real Bot benefits periodically every 6 seconds
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % REAL_BOT_BENEFIT_HIGHLIGHTS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  // Never promote paid upgrade to Admin or Admin-allowlisted Free/Custom accounts
  if (!access || access.role !== 'standard') {
    return null;
  }

  const isExpired = access.trialExpired;
  const isCountdown = access.promoPhase === 'trial_countdown' && !isExpired;
  const benefit = REAL_BOT_BENEFIT_HIGHLIGHTS[activeIndex];

  return (
    <div
      data-testid="real-bot-promo-banner"
      className={`rounded-2xl border p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
        isExpired
          ? 'bg-gradient-to-r from-amber-500/12 via-emerald-500/10 to-amber-500/12 border-amber-500/40'
          : isCountdown
            ? 'bg-emerald-500/10 border-emerald-500/35'
            : 'bg-slate-50 dark:bg-[#0D1628] border-emerald-500/25'
      }`}
    >
      <div className="space-y-1 min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span
            className={`inline-flex items-center gap-1.5 ${
              isExpired
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-[#0D6E4F] dark:text-emerald-300'
            }`}
          >
            {isExpired ? (
              <Crown className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {isExpired
                ? `15-Day Free Trial Ended · ${benefit.badge}`
                : isCountdown
                  ? `${access.daysRemainingInTrial}d Left · ${benefit.badge}`
                  : `Real Bot Benefit · ${benefit.badge}`}
            </span>
          </span>
        </div>

        <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
          {benefit.title}
        </p>
        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
          {benefit.detail}{' '}
          {isExpired && (
            <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300">
              (${pricing.weeklyBaseUsd}/wk or {pricing.weeklyBaseUsdt} USDT/wk + {pricing.profitFuelRatePct}% HWM)
            </span>
          )}
        </p>

        {/* Subtle rotation dots so users can cycle through all 6 benefits */}
        <div className="flex items-center gap-1.5 pt-0.5" aria-label="Benefit highlights">
          {REAL_BOT_BENEFIT_HIGHLIGHTS.map((b, idx) => (
            <button
              key={b.badge}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Show benefit: ${b.badge}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === activeIndex
                  ? 'w-5 bg-[#0D6E4F] dark:bg-emerald-400'
                  : 'w-1.5 bg-slate-300 dark:bg-slate-600 hover:bg-emerald-400/70'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          data-testid="promo-banner-watch-video"
          onClick={onWatchVideo}
          className="h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
        >
          <Film className="w-3.5 h-3.5 text-amber-500" />
          <span>Watch Video</span>
        </button>

        <button
          type="button"
          data-testid="promo-banner-enroll-btn"
          onClick={onEnrollNow}
          className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isExpired ? 'Enroll Real Bot' : 'Explore Real Bot'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
