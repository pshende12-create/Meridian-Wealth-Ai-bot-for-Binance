import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { formatShowMoreButtonLabel, normalizePreviewLimit } from '../utils/assetListPreview';

interface ShowMoreAssetsButtonProps {
  totalCount: number;
  visibleCount: number;
  defaultLimit: number;
  expanded: boolean;
  onToggle: () => void;
  nounPlural?: string;
  testId?: string;
  accent?: 'amber' | 'indigo' | 'emerald' | 'slate';
  className?: string;
}

export const ShowMoreAssetsButton: React.FC<ShowMoreAssetsButtonProps> = ({
  totalCount,
  visibleCount,
  defaultLimit,
  expanded,
  onToggle,
  nounPlural = 'assets',
  testId,
  accent = 'slate',
  className = '',
}) => {
  const limit = normalizePreviewLimit(defaultLimit);
  if (totalCount <= limit) return null;

  const remaining = Math.max(0, totalCount - visibleCount);
  const label = formatShowMoreButtonLabel(expanded, remaining, limit, nounPlural);

  const buttonToneClass =
    accent === 'amber'
      ? 'border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300'
      : accent === 'indigo'
        ? 'border-indigo-500/35 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300'
        : accent === 'emerald'
          ? 'border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
          : 'border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-[#091020] dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200';

  return (
    <div
      className={`pt-2.5 flex flex-wrap items-center justify-between gap-2 ${className}`}
    >
      <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
        Showing <strong className="text-slate-800 dark:text-slate-200">{visibleCount}</strong> of{' '}
        <strong className="text-slate-800 dark:text-slate-200">{totalCount}</strong> {nounPlural}
      </span>

      <button
        type="button"
        data-testid={testId}
        aria-expanded={expanded}
        onClick={onToggle}
        className={`h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${buttonToneClass}`}
      >
        <span>{label}</span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 shrink-0" />
        )}
      </button>
    </div>
  );
};
