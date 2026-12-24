import React, { useEffect } from 'react';
import { AlertTriangle, ShieldAlert, ShieldCheck, X } from 'lucide-react';

export interface SpotStartSlConfirmModalProps {
  open: boolean;
  botLabel: string;
  currentDisableSl: boolean;
  tpOnlyTargetPct: number;
  dcaDipStepPct: number;
  dcaMaxReentries: number;
  blueChipOnlyNoSl: boolean;
  submitting?: boolean;
  onConfirmLongTermNoSl: () => void;
  onConfirmShortTermWithSl: () => void;
  onCancel: () => void;
}

export const SpotStartSlConfirmModal: React.FC<SpotStartSlConfirmModalProps> = ({
  open,
  botLabel,
  currentDisableSl,
  tpOnlyTargetPct,
  dcaDipStepPct,
  dcaMaxReentries,
  blueChipOnlyNoSl,
  submitting = false,
  onConfirmLongTermNoSl,
  onConfirmShortTermWithSl,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="spot-start-sl-confirm-title"
        data-testid="spot-start-sl-confirm-modal"
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] shadow-2xl p-4 sm:p-6 space-y-4"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-500 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Before Starting · {botLabel}
              </p>
              <h3
                id="spot-start-sl-confirm-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug mt-0.5"
              >
                Confirm Holding Horizon &amp; Stop-Loss Mode
              </h3>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Plain-Language Holding Horizon Advisory */}
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed space-y-1.5">
          <p className="font-bold text-amber-800 dark:text-amber-300">
            Disable Stop-Loss ONLY if you are ready to hold for the Long Term!
          </p>
          <p>
            In <strong>Zero-Loss Hold Mode (SL Disabled)</strong>, 1x Spot trades can stay red for
            days or weeks during market dips while waiting for <strong>TP-Only profit</strong> and{' '}
            <strong>Smart Dip DCA</strong> averaging. If you prefer quick short-term trades with a
            strict loss cap, start with <strong>Stop-Loss ON</strong> instead.
          </p>
        </div>

        {/* Current Default Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 px-0.5">
          <span>
            Current Setting:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {currentDisableSl
                ? 'Zero-Loss Hold (SL Disabled · Default)'
                : 'Short-Term OCO (Stop-Loss ON)'}
            </strong>
          </span>
          <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
            1x Spot · No Leverage Liquidation
          </span>
        </div>

        {/* Two Actionable Mode Buttons */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={submitting}
            data-testid="confirm-start-longterm-nosl-btn"
            onClick={onConfirmLongTermNoSl}
            className="w-full text-left rounded-xl border-2 border-emerald-500/60 bg-emerald-500/10 hover:bg-emerald-500/18 transition-all p-3.5 space-y-1 disabled:opacity-60 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-500" />
                Yes, Long-Term Hold — Start with SL Disabled
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-600 text-white shrink-0">
                Zero-Loss Hold
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug pl-6">
              I am ready to hold dips patiently until profit. Enables{' '}
              <strong>TP-Only (+{tpOnlyTargetPct}%)</strong>,{' '}
              <strong>
                Smart Dip DCA (-{dcaDipStepPct}%, max {dcaMaxReentries})
              </strong>
              , and{' '}
              <strong>
                {blueChipOnlyNoSl ? 'Blue-Chip Only (BTC/ETH/BNB/SOL)' : 'Blue-Chip Guard ON'}
              </strong>
              .
            </p>
          </button>

          <button
            type="button"
            disabled={submitting}
            data-testid="confirm-start-shortterm-sl-btn"
            onClick={onConfirmShortTermWithSl}
            className="w-full text-left rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111827] hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all p-3.5 space-y-1 disabled:opacity-60 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                <ShieldAlert className="w-4 h-4 shrink-0 text-indigo-500" />
                Short-Term Mode — Keep Stop-Loss ON
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 shrink-0">
                OCO Protected
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug pl-6">
              For shorter swing trades — attaches automatic Stop-Loss + Take-Profit + Break-Even
              trailing protection on every trade.
            </p>
          </button>
        </div>

        {/* Footer */}
        <div className="pt-1 flex items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Futures bots always keep Stop-Loss ON.
          </span>
          <button
            type="button"
            disabled={submitting}
            data-testid="cancel-spot-start-modal-btn"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
