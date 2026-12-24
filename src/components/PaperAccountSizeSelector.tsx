import React from 'react';
import { Wallet } from 'lucide-react';
import {
  formatFullPaperAccount,
  MAX_PAPER_ACCOUNT_USDT,
  MIN_PAPER_ACCOUNT_USDT,
  PAPER_ACCOUNT_PRESETS,
  sanitizePaperAccountSize,
} from '../utils/paperAccountSize';

interface PaperAccountSizeSelectorProps {
  value: number;
  onChangeAmount: (amountUsdt: number) => void;
  testIdPrefix: string;
  accent?: 'sky' | 'indigo';
  compact?: boolean;
}

export const PaperAccountSizeSelector: React.FC<PaperAccountSizeSelectorProps> = ({
  value,
  onChangeAmount,
  testIdPrefix,
  accent = 'sky',
  compact = true,
}) => {
  const safeValue = sanitizePaperAccountSize(value);
  const isPreset = PAPER_ACCOUNT_PRESETS.includes(safeValue);
  const [customMode, setCustomMode] = React.useState(false);
  const [customInput, setCustomInput] = React.useState(String(safeValue));

  React.useEffect(() => {
    setCustomInput(String(safeValue));
  }, [safeValue]);

  const handleSelectChange = (raw: string) => {
    if (raw === 'custom') {
      setCustomMode(true);
      setCustomInput(String(safeValue));
      return;
    }
    setCustomMode(false);
    const next = sanitizePaperAccountSize(Number(raw), safeValue);
    onChangeAmount(next);
  };

  const handleApplyCustom = () => {
    const cleaned = customInput.replace(/[,$\s]/g, '');
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < MIN_PAPER_ACCOUNT_USDT) {
      return;
    }
    const next = sanitizePaperAccountSize(parsed, safeValue);
    setCustomMode(false);
    onChangeAmount(next);
  };

  const focusClass =
    accent === 'indigo'
      ? 'focus:border-indigo-500 focus:ring-indigo-500/20'
      : 'focus:border-sky-500 focus:ring-sky-500/20';

  const applyBtnClass =
    accent === 'indigo'
      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
      : 'bg-sky-600 hover:bg-sky-700 text-white';

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 ${compact ? '' : 'w-full'}`}
      data-testid={`${testIdPrefix}-account-size-control`}
    >
      <label className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs">
        <Wallet className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
          Account:
        </span>
        <select
          aria-label="Paper account size in USDT"
          data-testid={`${testIdPrefix}-account-size-select`}
          value={customMode ? 'custom' : isPreset ? String(safeValue) : 'custom'}
          onChange={(e) => handleSelectChange(e.target.value)}
          className={`bg-transparent font-mono-num font-bold text-slate-900 dark:text-white outline-none cursor-pointer pr-1 ${focusClass}`}
        >
          {PAPER_ACCOUNT_PRESETS.map((amt) => (
            <option
              key={amt}
              value={String(amt)}
              className="bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
            >
              {formatFullPaperAccount(amt)}
            </option>
          ))}
          {!isPreset && !customMode && (
            <option
              value={String(safeValue)}
              className="bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
            >
              {formatFullPaperAccount(safeValue)} (Custom)
            </option>
          )}
          <option
            value="custom"
            className="bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white"
          >
            Custom $ (up to $10M)...
          </option>
        </select>
      </label>

      {customMode && (
        <div className="inline-flex items-center gap-1.5">
          <input
            type="number"
            inputMode="numeric"
            min={MIN_PAPER_ACCOUNT_USDT}
            max={MAX_PAPER_ACCOUNT_USDT}
            step={100}
            aria-label="Custom paper account USDT amount"
            data-testid={`${testIdPrefix}-account-size-custom-input`}
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyCustom();
              } else if (e.key === 'Escape') {
                setCustomMode(false);
              }
            }}
            placeholder="e.g. 50000"
            className={`w-28 h-9 px-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#111A2E] text-xs font-mono-num font-bold text-slate-900 dark:text-white outline-none focus:ring-2 ${focusClass}`}
          />
          <button
            type="button"
            data-testid={`${testIdPrefix}-account-size-custom-apply`}
            onClick={handleApplyCustom}
            className={`h-9 px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${applyBtnClass}`}
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setCustomMode(false)}
            className="h-9 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};
