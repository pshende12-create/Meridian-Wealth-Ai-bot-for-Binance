import React from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';

interface InfoGuideButtonProps {
  title: string;
  summary: string;
  bullets?: string[];
  points?: string[];
  align?: 'left' | 'right';
  size?: 'sm' | 'md';
  testId?: string;
}

/**
 * Concise, royal "i" guide popover that keeps the main dashboard uncluttered
 * while giving users instant institutional guidance on tap or click.
 * Uses a document.body portal with viewport-clamped coordinates so it can never
 * be clipped by overflow-hidden cards or cause horizontal overflow.
 */
export const InfoGuideButton: React.FC<InfoGuideButtonProps> = ({
  title,
  summary,
  bullets,
  points,
  align = 'right',
  size = 'sm',
  testId,
}) => {
  const [open, setOpen] = React.useState(false);
  const buttonRef = React.useRef<HTMLButtonElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);
  const [desktopPos, setDesktopPos] = React.useState<{ top: number; left: number } | null>(null);

  const items = bullets && bullets.length > 0 ? bullets : points;

  const updatePosition = React.useCallback(() => {
    if (!buttonRef.current || typeof window === 'undefined') return;
    if (window.innerWidth < 640) {
      setDesktopPos(null);
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const popWidth = 320;
    const margin = 16;
    let left = align === 'left' ? rect.left : rect.right - popWidth;
    left = Math.max(margin, Math.min(window.innerWidth - popWidth - margin, left));
    const estimatedHeight = 200;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight
        ? rect.bottom + 8
        : Math.max(margin, rect.top - estimatedHeight - 8);
    setDesktopPos({ top, left });
  }, [align]);

  React.useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, updatePosition]);

  const portalContent =
    open && typeof document !== 'undefined'
      ? createPortal(
          <>
            {/* Mobile backdrop for clean centered sheet presentation */}
            <div
              aria-hidden="true"
              onClick={() => setOpen(false)}
              className="sm:hidden fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-[2px] animate-royal-fade"
            />

            <div
              ref={popoverRef}
              role="dialog"
              aria-label={title}
              data-testid="info-guide-popover"
              onClick={(e) => e.stopPropagation()}
              style={
                desktopPos
                  ? { top: `${desktopPos.top}px`, left: `${desktopPos.left}px`, width: '320px' }
                  : undefined
              }
              className={`fixed z-[95] rounded-2xl border border-amber-400/45 bg-white/98 dark:bg-[#0D1528]/98 backdrop-blur-xl p-4 shadow-[0_18px_45px_-14px_rgba(0,0,0,0.65)] text-left animate-royal-pop ${
                desktopPos
                  ? 'max-w-[calc(100vw-2rem)]'
                  : 'left-4 right-4 bottom-24 max-w-[calc(100vw-2rem)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-amber-500/20">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                    <Info className="w-3 h-3 text-amber-600 dark:text-[#F5D06F]" />
                  </span>
                  <p className="text-xs font-bold text-slate-900 dark:text-[#FDE68A] leading-snug">
                    {title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close guide"
                  className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {summary}
              </p>

              {items && items.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  {items.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-snug">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>,
          document.body
        )
      : null;

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        ref={buttonRef}
        type="button"
        data-testid={testId || 'info-guide-btn'}
        aria-label={`Guide: ${title}`}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`royal-press inline-flex items-center justify-center rounded-full border transition-all shrink-0 ${
          size === 'md' ? 'w-7 h-7' : 'w-6 h-6'
        } ${
          open
            ? 'border-amber-400 bg-amber-500/20 text-amber-700 dark:text-[#FDE68A] shadow-[0_0_12px_rgba(212,175,55,0.35)]'
            : 'border-slate-300/80 dark:border-amber-500/35 bg-white/80 dark:bg-[#111A2E] text-slate-600 dark:text-[#F5D06F] hover:border-amber-400 hover:bg-amber-500/10'
        }`}
      >
        <Info className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
      </button>
      {portalContent}
    </span>
  );
};
