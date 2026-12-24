import React from 'react';
import {
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_BOT_PRICING,
  formatAdminPricingSummary,
  validateAdminBotPricing,
  type AdminBotPricingConfig,
} from '../utils/binanceBotBilling';

interface Props {
  pricing: AdminBotPricingConfig;
  onSavePricing: (config: AdminBotPricingConfig) => Promise<void> | void;
  onResetPricing: () => Promise<void> | void;
}

const ADMIN_PRICING_PRESETS: {
  id: string;
  label: string;
  config: AdminBotPricingConfig;
}[] = [
  {
    id: 'hybrid_default',
    label: 'Hybrid ($4/wk + 10%)',
    config: { ...DEFAULT_ADMIN_BOT_PRICING },
  },
  {
    id: 'low_base_high_share',
    label: 'Low Base ($2/wk + 15%)',
    config: {
      trialDays: 15,
      weeklyBaseUsd: 2,
      weeklyBaseUsdt: 2,
      profitFuelRatePct: 15,
      minFuelBalance: 5,
    },
  },
  {
    id: 'pure_profit_share',
    label: 'Pure Profit % ($0 + 20%)',
    config: {
      trialDays: 15,
      weeklyBaseUsd: 0,
      weeklyBaseUsdt: 0,
      profitFuelRatePct: 20,
      minFuelBalance: 10,
    },
  },
  {
    id: 'pure_fixed_weekly',
    label: 'Fixed Weekly ($10 + 0%)',
    config: {
      trialDays: 15,
      weeklyBaseUsd: 10,
      weeklyBaseUsdt: 10,
      profitFuelRatePct: 0,
      minFuelBalance: 0,
    },
  },
];

export const OwnerBotPricingCard: React.FC<Props> = ({
  pricing,
  onSavePricing,
  onResetPricing,
}) => {
  const [draft, setDraft] = React.useState<AdminBotPricingConfig>(pricing);
  const [syncUsdUsdt, setSyncUsdUsdt] = React.useState<boolean>(
    pricing.weeklyBaseUsd === pricing.weeklyBaseUsdt
  );
  const [saving, setSaving] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [errors, setErrors] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState('');

  React.useEffect(() => {
    setDraft(pricing);
  }, [pricing]);

  const adjustField = (
    field: keyof Pick<
      AdminBotPricingConfig,
      'trialDays' | 'weeklyBaseUsd' | 'weeklyBaseUsdt' | 'profitFuelRatePct' | 'minFuelBalance'
    >,
    delta: number,
    min: number,
    max: number,
    decimals = 2
  ) => {
    setDraft((prev) => {
      const nextVal = Number(
        Math.min(max, Math.max(min, Number(prev[field]) + delta)).toFixed(decimals)
      );
      if (field === 'weeklyBaseUsd' && syncUsdUsdt) {
        return { ...prev, weeklyBaseUsd: nextVal, weeklyBaseUsdt: nextVal };
      }
      if (field === 'weeklyBaseUsdt' && syncUsdUsdt) {
        return { ...prev, weeklyBaseUsd: nextVal, weeklyBaseUsdt: nextVal };
      }
      return { ...prev, [field]: nextVal };
    });
  };

  const setNumericField = (
    field: keyof Pick<
      AdminBotPricingConfig,
      'trialDays' | 'weeklyBaseUsd' | 'weeklyBaseUsdt' | 'profitFuelRatePct' | 'minFuelBalance'
    >,
    rawValue: string
  ) => {
    const parsed = rawValue === '' ? 0 : Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    setDraft((prev) => {
      if (field === 'weeklyBaseUsd' && syncUsdUsdt) {
        return { ...prev, weeklyBaseUsd: parsed, weeklyBaseUsdt: parsed };
      }
      if (field === 'weeklyBaseUsdt' && syncUsdUsdt) {
        return { ...prev, weeklyBaseUsd: parsed, weeklyBaseUsdt: parsed };
      }
      return { ...prev, [field]: parsed };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setFeedback('');

    const check = validateAdminBotPricing(draft);
    if (!check.valid || !check.sanitized) {
      setErrors(check.errors);
      return;
    }

    setSaving(true);
    try {
      await onSavePricing(check.sanitized);
      setFeedback(
        `Live Binance AI Bot pricing updated: ${formatAdminPricingSummary(
          check.sanitized,
          'USD'
        )} (${check.sanitized.trialDays}d free trial).`
      );
    } catch (err) {
      setErrors([
        err instanceof Error ? err.message : 'Unable to save Binance Bot pricing.',
      ]);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setErrors([]);
    setFeedback('');
    setResetting(true);
    try {
      await onResetPricing();
      setDraft(DEFAULT_ADMIN_BOT_PRICING);
      setSyncUsdUsdt(true);
      setFeedback('Reset Binance AI Bot rates to default ($4/wk + 10% HWM Fuel, 15d trial).');
    } catch (err) {
      setErrors([
        err instanceof Error ? err.message : 'Unable to reset Binance Bot pricing.',
      ]);
    } finally {
      setResetting(false);
    }
  };

  // Live preview calculation on a +$500 profitable week vs -$100 drawdown week
  const sampleProfitFee = Number(((500 * Math.max(0, draft.profitFuelRatePct)) / 100).toFixed(2));
  const sampleTotalProfitWeek = Number(
    (Math.max(0, draft.weeklyBaseUsd) + sampleProfitFee).toFixed(2)
  );
  const sampleLossWeek = Number(Math.max(0, draft.weeklyBaseUsd).toFixed(2));

  return (
    <section
      data-testid="owner-bot-pricing-card"
      aria-label="App Owner Binance AI Bot Dynamic Pricing Controls"
      className="bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            <span>App Owner Admin Control · Live Dynamic Rates</span>
          </p>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Binance AI Bot Billing Rate Manager ($ Base &amp; Profit %)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
            Increase or decrease the weekly USD/USDT base fee, High-Water Mark Profit Fuel %, and free trial duration anytime without code changes. Setting Base to $0 switches to Pure Profit %; setting Profit % to 0% switches to Fixed Weekly.
          </p>
        </div>

        <div className="text-right text-xs">
          <p className="text-slate-500 dark:text-slate-400">Active Live Mode</p>
          <p
            data-testid="admin-pricing-live-summary"
            className="font-mono-num font-bold text-[#0D6E4F] dark:text-emerald-400 mt-0.5"
          >
            {formatAdminPricingSummary(draft, 'USD')}
          </p>
          {pricing.updatedAt && (
            <p className="text-[11px] text-slate-400 mt-0.5">
              Updated {pricing.updatedAt}
            </p>
          )}
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
          Quick Presets:
        </span>
        {ADMIN_PRICING_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            data-testid={`admin-preset-${preset.id}`}
            onClick={() => {
              setDraft(preset.config);
              setSyncUsdUsdt(preset.config.weeklyBaseUsd === preset.config.weeklyBaseUsdt);
              setFeedback('');
              setErrors([]);
            }}
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:border-[#0D6E4F] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Weekly Base Fee (USD) */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-weekly-base-usd"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 block"
            >
              Weekly Base Fee ($ USD)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease USD weekly base fee"
                data-testid="admin-dec-usd"
                onClick={() => adjustField('weeklyBaseUsd', -1, 0, 500, 2)}
                className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="admin-weekly-base-usd"
                data-testid="admin-input-usd"
                type="number"
                min={0}
                max={500}
                step="0.5"
                value={draft.weeklyBaseUsd}
                onChange={(e) => setNumericField('weeklyBaseUsd', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-bold text-center text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
              />
              <button
                type="button"
                aria-label="Increase USD weekly base fee"
                data-testid="admin-inc-usd"
                onClick={() => adjustField('weeklyBaseUsd', 1, 0, 500, 2)}
                className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Range: $0 – $500 ($0 = Pure Profit %)
            </p>
          </div>

          {/* Weekly Base Fee (USDT) */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-weekly-base-usdt"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 block"
            >
              Weekly Base Fee (USDT)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease USDT weekly base fee"
                data-testid="admin-dec-usdt"
                onClick={() => adjustField('weeklyBaseUsdt', -1, 0, 500, 2)}
                className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="admin-weekly-base-usdt"
                data-testid="admin-input-usdt"
                type="number"
                min={0}
                max={500}
                step="0.5"
                value={draft.weeklyBaseUsdt}
                onChange={(e) => setNumericField('weeklyBaseUsdt', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-bold text-center text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
              />
              <button
                type="button"
                aria-label="Increase USDT weekly base fee"
                data-testid="admin-inc-usdt"
                onClick={() => adjustField('weeklyBaseUsdt', 1, 0, 500, 2)}
                className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={syncUsdUsdt}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSyncUsdUsdt(checked);
                  if (checked) {
                    setDraft((p) => ({ ...p, weeklyBaseUsdt: p.weeklyBaseUsd }));
                  }
                }}
                className="rounded border-slate-300 text-[#0D6E4F]"
              />
              <span>Keep USD &amp; USDT equal</span>
            </label>
          </div>

          {/* Profit Fuel % (High-Water Mark) */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-profit-fuel-pct"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 block"
            >
              Profit Fuel % (High-Water Mark)
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease Profit Fuel percentage"
                data-testid="admin-dec-pct"
                onClick={() => adjustField('profitFuelRatePct', -1, 0, 50, 1)}
                className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="admin-profit-fuel-pct"
                data-testid="admin-input-pct"
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={draft.profitFuelRatePct}
                onChange={(e) => setNumericField('profitFuelRatePct', e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-bold text-center text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
              />
              <button
                type="button"
                aria-label="Increase Profit Fuel percentage"
                data-testid="admin-inc-pct"
                onClick={() => adjustField('profitFuelRatePct', 1, 0, 50, 1)}
                className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Range: 0% – 50% (0% = Fixed Fee only)
            </p>
          </div>

          {/* Free Trial Days & Min Fuel */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-trial-days"
              className="text-xs font-semibold text-slate-700 dark:text-slate-200 block"
            >
              Free Trial Days / Min Fuel ($)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                id="admin-trial-days"
                data-testid="admin-input-trial-days"
                type="number"
                min={0}
                max={90}
                step={1}
                aria-label="Free trial days"
                value={draft.trialDays}
                onChange={(e) => setNumericField('trialDays', e.target.value)}
                className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-bold text-center text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
              />
              <input
                id="admin-min-fuel"
                data-testid="admin-input-min-fuel"
                type="number"
                min={0}
                max={100}
                step="1"
                aria-label="Minimum prepaid fuel balance"
                value={draft.minFuelBalance}
                onChange={(e) => setNumericField('minFuelBalance', e.target.value)}
                className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2E] font-mono-num font-bold text-center text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Trial: 0–90d · Min Fuel: $0–$100
            </p>
          </div>
        </div>

        {/* Live Impact Preview */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">
              Sample Profitable Week (+$500 above HWM)
            </p>
            <p className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              User pays ${draft.weeklyBaseUsd.toFixed(2)} base + ${sampleProfitFee.toFixed(2)} ({draft.profitFuelRatePct}% fuel) = ${sampleTotalProfitWeek.toFixed(2)}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">
              Sample Loss / Flat Week (-$100 drawdown)
            </p>
            <p className="font-mono-num font-bold text-slate-900 dark:text-white mt-0.5">
              User pays ${sampleLossWeek.toFixed(2)} base + $0.00 profit fuel (HWM protected)
            </p>
          </div>
        </div>

        {errors.length > 0 && (
          <div role="alert" className="space-y-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
            {errors.map((err) => (
              <p key={err}>{err}</p>
            ))}
          </div>
        )}

        {feedback && (
          <p
            role="status"
            data-testid="admin-pricing-status"
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            disabled={saving}
            data-testid="admin-save-bot-pricing"
            className="h-10 px-5 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Live Bot Rates</span>
          </button>

          <button
            type="button"
            disabled={resetting}
            data-testid="admin-reset-bot-pricing"
            onClick={handleReset}
            className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Default ($4 + 10%)</span>
          </button>
        </div>
      </form>
    </section>
  );
};
