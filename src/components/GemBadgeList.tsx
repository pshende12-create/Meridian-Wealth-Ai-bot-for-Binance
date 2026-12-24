import React from 'react';
import { Flame, Gem, Lock, TrendingUp, Zap } from 'lucide-react';
import type { GemBadge, GemBadgeId } from '../utils/screener';
import { usePostTrialSignalLock } from './PostTrialSignalLockOverlay';

interface Props {
  badges: GemBadge[];
  symbol: string;
  activeBadgeId?: GemBadgeId | 'ALL' | 'ANY_GEM';
  compact?: boolean;
  maxVisible?: number;
}

export function getGemBadgeMeta(id: GemBadgeId): {
  classes: string;
  activeButtonClasses: string;
  idleButtonClasses: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (id) {
    case 'undervalued':
      return {
        classes:
          'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/35 dark:border-sky-400/35',
        activeButtonClasses:
          'bg-sky-600 text-white border-sky-500 shadow-xs',
        idleButtonClasses:
          'bg-white dark:bg-[#0D162B] text-sky-700 dark:text-sky-300 border-sky-500/35 hover:bg-sky-500/10',
        Icon: Gem,
      };
    case 'high_growth':
      return {
        classes:
          'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 dark:border-emerald-400/35',
        activeButtonClasses:
          'bg-[#0D6E4F] text-white border-emerald-500 shadow-xs',
        idleButtonClasses:
          'bg-white dark:bg-[#0D162B] text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/10',
        Icon: TrendingUp,
      };
    case 'momentum':
      return {
        classes:
          'bg-amber-500/14 text-amber-800 dark:text-[#FDE68A] border-amber-500/40 dark:border-amber-400/40',
        activeButtonClasses:
          'bg-amber-600 text-white border-amber-500 shadow-xs',
        idleButtonClasses:
          'bg-white dark:bg-[#0D162B] text-amber-800 dark:text-[#FDE68A] border-amber-500/40 hover:bg-amber-500/12',
        Icon: Flame,
      };
    case 'breakout':
      return {
        classes:
          'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/35 dark:border-violet-400/35',
        activeButtonClasses:
          'bg-violet-600 text-white border-violet-500 shadow-xs',
        idleButtonClasses:
          'bg-white dark:bg-[#0D162B] text-violet-700 dark:text-violet-300 border-violet-500/35 hover:bg-violet-500/10',
        Icon: Zap,
      };
  }
}

export const GemBadgeList: React.FC<Props> = ({
  badges,
  symbol,
  activeBadgeId,
  compact = false,
  maxVisible = 3,
}) => {
  const { locked, onUnlockClick } = usePostTrialSignalLock();
  if (!badges || badges.length === 0) return null;

  // Post-trial blanket: hide live Gem labels & criteria until user enrolls Real Bot
  if (locked) {
    return (
      <div
        data-testid={`gem-badges-locked-${symbol}`}
        className="flex flex-wrap items-center gap-1 mt-1"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUnlockClick();
          }}
          className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300 font-semibold leading-none whitespace-nowrap px-1.5 py-0.5 text-[10px] hover:bg-amber-500/20 transition-colors"
        >
          <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <span>Gem Locked ({badges.length})</span>
        </button>
      </div>
    );
  }

  // If a specific badge filter is active, hoist that badge first so it is always visible.
  const ordered =
    activeBadgeId && activeBadgeId !== 'ALL' && activeBadgeId !== 'ANY_GEM'
      ? [
          ...badges.filter((b) => b.id === activeBadgeId),
          ...badges.filter((b) => b.id !== activeBadgeId),
        ]
      : badges;

  const visible = ordered.slice(0, maxVisible);
  const overflow = ordered.slice(maxVisible);

  return (
    <div
      data-testid={`gem-badges-${symbol}`}
      className="flex flex-wrap items-center gap-1 mt-1"
    >
      {visible.map((badge) => {
        const { classes, Icon } = getGemBadgeMeta(badge.id);
        return (
          <span
            key={`${symbol}-${badge.id}`}
            data-testid={`gem-badge-${symbol}-${badge.id}`}
            title={`${badge.label} Gem · ${badge.triggerDetail} (${badge.criteriaSummary})`}
            className={`inline-flex items-center gap-1 rounded-md border font-semibold leading-none whitespace-nowrap shrink-0 ${
              compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-1.5 py-1 text-[10px]'
            } ${classes}`}
          >
            <Icon className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            <span>{badge.label}</span>
          </span>
        );
      })}
      {overflow.length > 0 && (
        <span
          title={overflow
            .map((b) => `${b.label}: ${b.triggerDetail}`)
            .join(' | ')}
          className="text-[10px] font-mono-num font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"
        >
          +{overflow.length}
        </span>
      )}
    </div>
  );
};
