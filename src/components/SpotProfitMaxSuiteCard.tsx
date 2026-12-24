import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Gauge,
  History,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

export interface SpotProfitMaxToggleValues {
  zeroLossTrailingTpEnabled: boolean;
  zeroLossTrailingCallbackPct?: number;
  useHistoricalAutoTpDca: boolean;
  mtfVolumeSpreadGateEnabled: boolean;
  maxSpreadPct?: number;
  smartLimitEntryEnabled: boolean;
  smartLimitPullbackPct?: number;
  correlationGuardEnabled: boolean;
  fearGreedSizingEnabled: boolean;
}

interface PairDiagnosticItem {
  symbol: string;
  pair: string;
  approved: boolean;
  trend15m: 'BULL' | 'NEUTRAL' | 'BEAR';
  trend1h: 'BULL' | 'NEUTRAL' | 'BEAR';
  trend4h: 'BULL' | 'NEUTRAL' | 'BEAR';
  alignedCount: number;
  volumeRatio1h: number;
  spreadPct: number;
  bestBid: number;
  bestAsk: number;
  smartLimitPrice: number;
  calibratedTpPct: number;
  calibratedDcaDipStepPct: number;
  calibrationSource: 'all_time_history' | 'manual_config';
  reason: string;
}

interface ProfitMaxDiagnosticsResponse {
  ok: boolean;
  feeClearedFloorPct: number;
  fearGreed: {
    value: number;
    classification: string;
    source: string;
  };
  sizingDecision: {
    sizeMultiplier: number;
    minScoreBoost: number;
    regimeLabel: string;
    reason: string;
  };
  pairDiagnostics: PairDiagnosticItem[];
  updatedAtIso: string;
}

interface SpotProfitMaxSuiteCardProps {
  modeLabel: 'Real Spot Bot' | 'Paper Spot Bot';
  values: SpotProfitMaxToggleValues;
  disabled?: boolean;
  onChange: (patch: Partial<SpotProfitMaxToggleValues>) => void;
}

function trendBadgeClass(trend: 'BULL' | 'NEUTRAL' | 'BEAR'): string {
  if (trend === 'BULL') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (trend === 'BEAR') {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
  return 'bg-slate-700/60 text-slate-300 border-slate-600/50';
}

function trendShort(trend: 'BULL' | 'NEUTRAL' | 'BEAR'): string {
  return trend === 'NEUTRAL' ? 'NEU' : trend;
}

export const SpotProfitMaxSuiteCard: React.FC<SpotProfitMaxSuiteCardProps> = ({
  modeLabel,
  values,
  disabled = false,
  onChange,
}) => {
  const [diag, setDiag] = useState<ProfitMaxDiagnosticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAllPairs, setShowAllPairs] = useState(false);

  const loadDiagnostics = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const url = forceRefresh
        ? '/api/binance-bot/profit-max-diagnostics?refresh=1'
        : '/api/binance-bot/profit-max-diagnostics';
      const res = await fetch(url);
      if (res.ok) {
        const json = (await res.json()) as ProfitMaxDiagnosticsResponse;
        if (json && json.ok) {
          setDiag(json);
        }
      }
    } catch {
      // Keep previous telemetry on transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDiagnostics(false);
  }, [loadDiagnostics]);

  const activeCount = [
    values.zeroLossTrailingTpEnabled,
    values.useHistoricalAutoTpDca,
    values.mtfVolumeSpreadGateEnabled,
    values.smartLimitEntryEnabled,
    values.correlationGuardEnabled && values.fearGreedSizingEnabled,
  ].filter(Boolean).length;

  const fgVal = diag?.fearGreed?.value ?? 50;
  const fgClass =
    fgVal <= 25
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : fgVal >= 78
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
        : fgVal >= 65
          ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
          : 'bg-sky-500/15 text-sky-300 border-sky-500/40';

  const toggles: Array<{
    key: keyof SpotProfitMaxToggleValues;
    title: string;
    badge: string;
    description: string;
    checked: boolean;
    icon: React.ReactNode;
    testId: string;
  }> = [
    {
      key: 'zeroLossTrailingTpEnabled',
      title: '1. Profit-Only Trailing TP',
      badge: `-${(values.zeroLossTrailingCallbackPct ?? 0.8).toFixed(1)}% Trail · >= +0.30%`,
      description:
        'Rides big pumps past TP (+6% to +12%+) and locks profit on pullback — never exits red.',
      checked: values.zeroLossTrailingTpEnabled,
      icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />,
      testId: 'toggle-profit-trail-tp',
    },
    {
      key: 'useHistoricalAutoTpDca',
      title: '2. Coin-Wise Auto TP & DCA',
      badge: 'All-Time History',
      description:
        'Auto-loads each coin’s calibrated optimal TP % & Dip DCA % from Binance all-time history.',
      checked: values.useHistoricalAutoTpDca,
      icon: <History className="w-3.5 h-3.5 text-cyan-400" />,
      testId: 'toggle-historical-tp-dca',
    },
    {
      key: 'mtfVolumeSpreadGateEnabled',
      title: '3. MTF + Volume & Spread Gate',
      badge: `15m/1h/4h · <= ${(values.maxSpreadPct ?? 0.15).toFixed(2)}%`,
      description:
        'Blocks falling knives, wide order-book spreads, and dead-volume fake breakouts before entry.',
      checked: values.mtfVolumeSpreadGateEnabled,
      icon: <Activity className="w-3.5 h-3.5 text-violet-400" />,
      testId: 'toggle-mtf-spread-gate',
    },
    {
      key: 'smartLimitEntryEnabled',
      title: '4. Fee Floor & Pullback Limit',
      badge: `+0.30% BE · -${(values.smartLimitPullbackPct ?? 0.2).toFixed(2)}% Maker`,
      description:
        'Upgrades Break-Even to +0.30% (clears fees) and places resting Maker Limit-Buy on dips.',
      checked: values.smartLimitEntryEnabled,
      icon: <Sparkles className="w-3.5 h-3.5 text-amber-400" />,
      testId: 'toggle-smart-limit-entry',
    },
    {
      key: 'correlationGuardEnabled',
      title: '5A. Portfolio Correlation Guard',
      badge: 'Max 1 Alt + BTC',
      description:
        'Prevents stacking correlated alts together so one BTC pullback never turns all trades red.',
      checked: values.correlationGuardEnabled,
      icon: <Layers className="w-3.5 h-3.5 text-sky-400" />,
      testId: 'toggle-correlation-guard',
    },
    {
      key: 'fearGreedSizingEnabled',
      title: '5B. Fear & Greed Smart Sizing',
      badge: diag?.sizingDecision
        ? `${diag.sizingDecision.sizeMultiplier.toFixed(2)}x Live`
        : '0.65x–1.15x',
      description:
        'Scales up (1.15x) in Extreme Fear value dips and cuts size (0.65x) during Extreme Greed tops.',
      checked: values.fearGreedSizingEnabled,
      icon: <Gauge className="w-3.5 h-3.5 text-emerald-300" />,
      testId: 'toggle-fear-greed-sizing',
    },
  ];

  return (
    <section
      data-testid={`profit-max-suite-${modeLabel === 'Real Spot Bot' ? 'real' : 'paper'}`}
      className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-emerald-950/25 p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 shrink-0">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                Profit Maximizer &amp; Loss Minimizer Pro Suite
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {activeCount}/5 Engines ON · {modeLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              100% Local Quant Engine ($0 API cost) · Fee-Cleared Floor{' '}
              <span className="text-emerald-300 font-semibold">+0.30%</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {diag && (
            <span
              data-testid="profit-max-fg-badge"
              className={`text-[10px] font-semibold px-2 py-1 rounded-lg border ${fgClass}`}
            >
              Fear &amp; Greed: {diag.fearGreed.value} ({diag.fearGreed.classification}) ·{' '}
              {diag.sizingDecision.sizeMultiplier.toFixed(2)}x
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadDiagnostics(true)}
            disabled={loading}
            aria-label="Refresh Profit Maximizer live diagnostics"
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>
        </div>
      </div>

      {/* Live Blue-Chip MTF, Spread & Coin-Wise Auto TP/DCA Telemetry Strip */}
      {diag && diag.pairDiagnostics.length > 0 && (
        <>
          <div
            data-testid="profit-max-telemetry-strip"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2"
          >
            {slicePreviewItems(diag.pairDiagnostics, showAllPairs, 4).visibleItems.map((item) => (
            <div
              key={item.symbol}
              className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-white truncate">{item.symbol}/USDT</span>
                <span
                  className={`shrink-0 whitespace-nowrap text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                    item.approved
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                  }`}
                >
                  {item.approved ? 'PASS' : 'BLOCK'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[9px] font-semibold">
                <span className={`px-1 py-0.5 rounded border ${trendBadgeClass(item.trend15m)}`}>
                  15m {trendShort(item.trend15m)}
                </span>
                <span className={`px-1 py-0.5 rounded border ${trendBadgeClass(item.trend1h)}`}>
                  1h {trendShort(item.trend1h)}
                </span>
                <span className={`px-1 py-0.5 rounded border ${trendBadgeClass(item.trend4h)}`}>
                  4h {trendShort(item.trend4h)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-slate-400">
                <span className="whitespace-nowrap">
                  Spread{' '}
                  <strong className="text-slate-200">{item.spreadPct.toFixed(3)}%</strong>
                </span>
                <span className="whitespace-nowrap">
                  Vol <strong className="text-slate-200">{item.volumeRatio1h.toFixed(2)}x</strong>
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] pt-0.5 border-t border-slate-800/80">
                <span className="text-emerald-300 font-semibold">
                  Auto TP +{item.calibratedTpPct}%
                </span>
                <span className="text-cyan-300 font-semibold">
                  DCA -{item.calibratedDcaDipStepPct}%
                </span>
              </div>
            </div>
          ))}
          </div>
          <ShowMoreAssetsButton
            totalCount={diag.pairDiagnostics.length}
            visibleCount={slicePreviewItems(diag.pairDiagnostics, showAllPairs, 4).visibleCount}
            defaultLimit={4}
            expanded={showAllPairs}
            onToggle={() => setShowAllPairs((v) => !v)}
            nounPlural="pairs"
            accent="emerald"
            testId="profit-max-pairs-show-more-btn"
          />
        </>
      )}

      {/* 5 Institutional Engine Controls (6 Switches in clean 3x2 grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {toggles.map((item) => (
          <div
            key={item.key}
            className={`rounded-lg border p-2.5 transition-colors flex flex-col justify-between gap-2 ${
              item.checked
                ? 'border-emerald-500/35 bg-emerald-500/5'
                : 'border-slate-800 bg-slate-950/60'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {item.icon}
                  <span className="text-xs font-semibold text-white leading-tight">
                    {item.title}
                  </span>
                </div>
                <span className="inline-block mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-700/70">
                  {item.badge}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.checked}
                aria-label={`${item.title} (${modeLabel})`}
                data-testid={item.testId}
                disabled={disabled}
                onClick={() => onChange({ [item.key]: !item.checked })}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400/60 disabled:opacity-50 ${
                  item.checked
                    ? 'bg-emerald-500 border-emerald-400'
                    : 'bg-slate-700 border-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    item.checked ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">{item.description}</p>
          </div>
        ))}
      </div>

      {/* User-Configurable Sniper BUY Entry Offset % Control (Real Spot & Paper Spot) */}
      <div
        data-testid={`spot-sniper-offset-bar-${modeLabel === 'Real Spot Bot' ? 'real' : 'paper'}`}
        className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-white">
              Sniper Entry Offset (Spot BUY Lower)
            </span>
            <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {values.smartLimitEntryEnabled
                ? `BUY -${(values.smartLimitPullbackPct ?? 0.2).toFixed(2)}% below signal`
                : 'OFF (Market Entry)'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            Whenever the Spot bot picks a BUY rate, it shifts the entry{' '}
            <strong className="text-amber-300">
              -{(values.smartLimitPullbackPct ?? 0.2).toFixed(2)}% lower
            </strong>{' '}
            as a Maker limit order so it never chases sudden green spikes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {[0.2, 0.35, 0.5, 0.75, 1.0, 1.5].map((pct) => {
            const active = Math.abs((values.smartLimitPullbackPct ?? 0.2) - pct) < 0.01;
            return (
              <button
                key={pct}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() =>
                  onChange({
                    smartLimitEntryEnabled: true,
                    smartLimitPullbackPct: pct,
                  })
                }
                className={`h-7 px-2 rounded-md text-[11px] font-mono-num font-bold border transition-colors disabled:opacity-50 ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-amber-500/50'
                }`}
              >
                -{pct.toFixed(2)}%
              </button>
            );
          })}

          <label className="inline-flex items-center gap-1 text-[11px] text-slate-300 font-semibold ml-0.5">
            <span className="sr-only">Custom Spot Sniper Entry Offset %</span>
            <input
              type="number"
              min={0.05}
              max={3.0}
              step={0.05}
              disabled={disabled}
              aria-label={`Custom Spot Sniper Entry Offset % (${modeLabel})`}
              value={values.smartLimitPullbackPct ?? 0.2}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed) && parsed >= 0.05 && parsed <= 3.0) {
                  onChange({
                    smartLimitEntryEnabled: true,
                    smartLimitPullbackPct: Number(parsed.toFixed(2)),
                  });
                }
              }}
              className="w-16 h-7 px-1.5 rounded-md border border-slate-700 bg-slate-950 text-amber-300 font-mono-num text-[11px] font-bold text-right"
            />
            <span className="text-[10px] text-slate-400">%</span>
          </label>
        </div>
      </div>
    </section>
  );
};
