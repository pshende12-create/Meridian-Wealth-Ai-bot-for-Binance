import React from 'react';
import { ArrowRight, Film, Lock, ShieldCheck } from 'lucide-react';

interface PostTrialLockContextValue {
  locked: boolean;
  onUnlockClick: () => void;
  onWatchVideoClick: () => void;
}

const PostTrialLockContext = React.createContext<PostTrialLockContextValue>({
  locked: false,
  onUnlockClick: () => {},
  onWatchVideoClick: () => {},
});

export const PostTrialLockProvider: React.FC<{
  value: PostTrialLockContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <PostTrialLockContext.Provider value={value}>{children}</PostTrialLockContext.Provider>
);

export function usePostTrialSignalLock(): PostTrialLockContextValue {
  return React.useContext(PostTrialLockContext);
}

interface OverlayProps {
  locked: boolean;
  title?: string;
  description?: string;
  onEnroll: () => void;
  onWatchVideo?: () => void;
  children: React.ReactNode;
}

/**
 * Result-Visible, Signal-Gated blanket:
 * Blurs live entries/SL/TP/coin names cleanly after the 15-day free period
 * while keeping Win Rate, ROI%, and closed results visible above.
 */
export const PostTrialSignalLockOverlay: React.FC<OverlayProps> = ({
  locked,
  title = 'Live Signals Locked After 15-Day Free Trial',
  description = 'Your closed results, Win Rate, and ROI% stay visible so you can verify performance. Enroll Real Bot to reveal live entries, coin names, SL/TP, and Top Gems.',
  onEnroll,
  onWatchVideo,
  children,
}) => {
  if (!locked) return <>{children}</>;

  return (
    <div
      data-testid="post-trial-signal-lock-overlay"
      className="relative rounded-xl overflow-hidden"
    >
      <div
        className="blur-md opacity-40 select-none pointer-events-none"
        aria-hidden="true"
      >
        {children}
      </div>

      <div className="absolute inset-0 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#0B1222] border border-amber-500/45 shadow-xl p-5 text-center space-y-3">
          <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-500 mx-auto inline-flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
            {title}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {description}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              data-testid="signal-lock-enroll-btn"
              onClick={onEnroll}
              className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Unlock Real Bot</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            {onWatchVideo && (
              <button
                type="button"
                onClick={onWatchVideo}
                className="h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
              >
                <Film className="w-3.5 h-3.5 text-amber-500" />
                <span>Setup Video</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
