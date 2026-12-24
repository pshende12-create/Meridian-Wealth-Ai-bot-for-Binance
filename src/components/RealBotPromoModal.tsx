import React from 'react';
import { ArrowRight, CheckCircle2, Crown, Film, ShieldCheck, X } from 'lucide-react';
import type { AdminBotPricingConfig } from '../utils/binanceBotBilling';
import type { RealBotSelfAccessState } from '../utils/realBotAccess';
import { REAL_BOT_BENEFIT_HIGHLIGHTS } from './RealBotPromoBanner';

interface Props {
  open: boolean;
  access: RealBotSelfAccessState;
  pricing: AdminBotPricingConfig;
  onDismiss: () => void;
  onEnrollNow: () => void;
  onWatchVideo: () => void;
}

export const RealBotPromoModal: React.FC<Props> = ({
  open,
  access,
  pricing,
  onDismiss,
  onEnrollNow,
  onWatchVideo,
}) => {
  if (!open || access.role !== 'standard') return null;

  const isExpired = access.trialExpired;

  return (
    <div
      data-testid="real-bot-promo-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock Real Bot"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#0B1222] border border-amber-500/40 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-4 bg-gradient-to-r from-[#0B1728] via-[#0F2420] to-[#0B1728] text-white flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              <span>
                {isExpired
                  ? '15-Day Free Trial Completed'
                  : `${access.daysRemainingInTrial} Days Left in Free Trial`}
              </span>
            </p>
            <h2 className="font-display text-lg font-extrabold">
              {isExpired
                ? 'Ready to Go Live with Real AI Bot?'
                : 'Why Traders Upgrade to Real Binance Bot'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close promotion"
            className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-slate-800 dark:text-slate-100">
            <p className="font-mono-num font-extrabold text-emerald-700 dark:text-emerald-300">
              ${pricing.weeklyBaseUsd}/wk or {pricing.weeklyBaseUsdt} USDT/wk + {pricing.profitFuelRatePct}% Profit Fuel (HWM)
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
              0% profit fee on losses or drawdowns. Pay easily with BEP20 USDT QR (TX hash auto-approved), USD Card, or Binance Pay.
            </p>
          </div>

          {/* All 6 Real Bot benefits highlighted cleanly */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {REAL_BOT_BENEFIT_HIGHLIGHTS.map((item) => (
              <div
                key={item.badge}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1729] space-y-1"
              >
                <p className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0D6E4F] dark:text-emerald-400 shrink-0" />
                  <span>{item.badge}</span>
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onDismiss();
                onEnrollNow();
              }}
              className="flex-1 h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Enroll Real Bot Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onDismiss();
                onWatchVideo();
              }}
              className="flex-1 h-10 px-4 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Film className="w-4 h-4" />
              <span>Watch Step-by-Step Video</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="w-full text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Remind me later (Paper Bot stays free)
          </button>
        </div>
      </div>
    </div>
  );
};
