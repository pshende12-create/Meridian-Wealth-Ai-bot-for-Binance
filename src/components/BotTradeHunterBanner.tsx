import React from 'react';
import { Languages, Radar, X } from 'lucide-react';
import {
  CYCLE_LANGUAGE_OPTIONS,
  type CycleLanguageMode,
} from '../utils/cycleResearchBot';
import {
  APP_LANGUAGE_CHANGED_EVENT,
  loadSavedAppLanguage,
  resolveBotHuntingDisplay,
  saveAppLanguage,
} from '../utils/botHuntingStatus';
import type { CountryCode } from '../types';

interface Props {
  botName: string;
  isRunning: boolean;
  openPositionsCount: number;
  pendingSnipersCount?: number;
  leadSniperPair?: string;
  warmupTicksRemaining?: number;
  scannedPairsCount?: number;
  preferredCountry?: CountryCode;
  accent?: 'indigo' | 'emerald' | 'amber';
  testIdPrefix?: string;
}

export const BotTradeHunterBanner: React.FC<Props> = ({
  botName,
  isRunning,
  openPositionsCount,
  pendingSnipersCount = 0,
  leadSniperPair,
  warmupTicksRemaining = 0,
  scannedPairsCount = 6,
  preferredCountry,
  accent = 'indigo',
  testIdPrefix = 'bot-hunter',
}) => {
  const [language, setLanguage] = React.useState<CycleLanguageMode>(() =>
    loadSavedAppLanguage(preferredCountry)
  );
  const [toastDismissed, setToastDismissed] = React.useState(false);
  const [inlineInView, setInlineInView] = React.useState(true);
  const inlineBannerRef = React.useRef<HTMLDivElement | null>(null);

  // Re-show the small non-blocking corner toast when a fresh run session starts
  const prevRunningRef = React.useRef(isRunning);
  React.useEffect(() => {
    if (isRunning && !prevRunningRef.current) {
      setToastDismissed(false);
    }
    prevRunningRef.current = isRunning;
  }, [isRunning]);

  // Keep language synced across the entire app (Research Bot & all 4 Trading Bots)
  React.useEffect(() => {
    const onLangChanged = (e: Event) => {
      const detail = (e as CustomEvent<CycleLanguageMode>).detail;
      if (detail) {
        setLanguage(detail);
      } else {
        setLanguage(loadSavedAppLanguage(preferredCountry));
      }
    };
    window.addEventListener(APP_LANGUAGE_CHANGED_EVENT, onLangChanged);
    return () => window.removeEventListener(APP_LANGUAGE_CHANGED_EVENT, onLangChanged);
  }, [preferredCountry]);

  const display = React.useMemo(
    () =>
      resolveBotHuntingDisplay({
        isRunning,
        openPositionsCount,
        pendingSnipersCount,
        leadSniperPair,
        warmupTicksRemaining,
        scannedPairsCount,
        language,
      }),
    [
      isRunning,
      openPositionsCount,
      pendingSnipersCount,
      leadSniperPair,
      warmupTicksRemaining,
      scannedPairsCount,
      language,
    ]
  );

  // Only show the floating corner mini-popup when the inline banner is scrolled off-screen
  // so it never duplicates or overlaps the inline card on mobile or desktop.
  React.useEffect(() => {
    if (!display.visible) {
      setInlineInView(true);
      return;
    }
    const el = inlineBannerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInlineInView(false);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInlineInView(entry.isIntersecting);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [display.visible]);

  if (!display.visible) return null;

  const accentStyles =
    accent === 'emerald'
      ? {
          box: 'border-emerald-500/40 bg-emerald-500/10',
          dot: 'bg-emerald-500',
          ping: 'bg-emerald-400',
          title: 'text-emerald-700 dark:text-emerald-300',
          icon: 'text-emerald-600 dark:text-emerald-400',
        }
      : accent === 'amber'
        ? {
            box: 'border-amber-500/40 bg-amber-500/10',
            dot: 'bg-amber-500',
            ping: 'bg-amber-400',
            title: 'text-amber-700 dark:text-amber-300',
            icon: 'text-amber-600 dark:text-amber-400',
          }
        : {
            box: 'border-indigo-500/40 bg-indigo-500/10',
            dot: 'bg-indigo-500',
            ping: 'bg-indigo-400',
            title: 'text-indigo-700 dark:text-indigo-300',
            icon: 'text-indigo-600 dark:text-indigo-400',
          };

  const handleLanguageChange = (next: CycleLanguageMode) => {
    setLanguage(next);
    saveAppLanguage(next);
  };

  return (
    <>
      {/* 1. Inline Non-Blocking Flashing Status Banner (Never interrupts browsing or clicks) */}
      <div
        ref={inlineBannerRef}
        role="status"
        aria-live="polite"
        data-testid={`${testIdPrefix}-inline-banner`}
        className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${accentStyles.box}`}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
          <span className="relative flex h-3 w-3 shrink-0 mt-0.5 sm:mt-0">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${accentStyles.ping}`}
            />
            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${accentStyles.dot}`}
            />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Radar className={`w-3.5 h-3.5 shrink-0 animate-pulse ${accentStyles.icon}`} />
              <p
                data-testid={`${testIdPrefix}-flashing-text`}
                className={`text-xs sm:text-sm font-display font-extrabold animate-pulse ${accentStyles.title}`}
              >
                {display.flashingHeadline}
              </p>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mt-0.5">
              {display.subMessage}
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-1 px-2 h-7 rounded-lg border border-slate-300/60 dark:border-slate-700 bg-white/85 dark:bg-[#091020]/90 text-[11px] text-slate-700 dark:text-slate-200 shrink-0">
          <Languages className="w-3 h-3 text-slate-500 shrink-0" />
          <span className="sr-only">Bot message language</span>
          <select
            aria-label="Bot message language"
            data-testid={`${testIdPrefix}-lang-select`}
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as CycleLanguageMode)}
            className="bg-transparent text-[11px] font-bold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
          >
            {CYCLE_LANGUAGE_OPTIONS.map((opt) => (
              <option
                key={opt.code}
                value={opt.code}
                className="bg-white dark:bg-[#0B1224] text-slate-900 dark:text-white"
              >
                {opt.shortLabel}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 2. Non-Blocking, Click-Through Floating Mini-Popup (only appears when inline banner scrolls off-screen) */}
      {!toastDismissed && !inlineInView && (
        <div
          role="status"
          aria-live="polite"
          data-testid={`${testIdPrefix}-floating-toast`}
          className="fixed bottom-[76px] lg:bottom-4 right-3 sm:right-4 z-30 max-w-[245px] sm:max-w-[280px] pointer-events-none"
        >
          <div
            className={`rounded-xl border shadow-lg backdrop-blur-md bg-white/95 dark:bg-[#0B1224]/95 px-2.5 py-2 sm:px-3 sm:py-2 flex items-start gap-2 ${accentStyles.box}`}
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0 mt-1">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${accentStyles.ping}`}
              />
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${accentStyles.dot}`}
              />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[9px] sm:text-[10px] font-mono-num font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {botName}
              </p>
              <p className={`text-[11px] sm:text-xs font-display font-extrabold animate-pulse leading-tight mt-0.5 ${accentStyles.title}`}>
                {display.compactToastTitle}
              </p>
              <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-snug mt-0.5 truncate">
                {display.compactToastSubtitle}
              </p>
            </div>

            <button
              type="button"
              aria-label="Hide scanning notice"
              data-testid={`${testIdPrefix}-dismiss-toast-btn`}
              onClick={() => setToastDismissed(true)}
              className="pointer-events-auto p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
