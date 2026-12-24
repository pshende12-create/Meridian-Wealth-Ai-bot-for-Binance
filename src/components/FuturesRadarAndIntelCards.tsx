import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Crosshair,
  Flame,
  Radar,
  ShieldAlert,
  Waves,
} from 'lucide-react';
import type {
  FuturesScalpSetup,
  PendingPullbackSniperOrder,
  PumpCrashAlert,
} from '../utils/binanceFuturesScalper';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

function fmtPrice(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '$0.00';
  if (val >= 1000) {
    return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (val >= 10) return `$${val.toFixed(3)}`;
  if (val >= 1) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(5)}`;
}

function fmtUsdCompact(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '$0';
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(0)}k`;
  return `$${val.toFixed(0)}`;
}

export const MarketIntelSummaryBlock: React.FC<{
  setup: FuturesScalpSetup;
  pullbackSniperEnabled: boolean;
  whaleOrderBookFilterEnabled: boolean;
}> = ({ setup, pullbackSniperEnabled, whaleOrderBookFilterEnabled }) => {
  const intel = setup.marketIntel;
  if (!intel) return null;

  const obPositive = intel.orderBookImbalancePct >= 0;
  const hasWallWarning =
    intel.wallAlert === 'SELL_WALL_OVERHEAD' || intel.wallAlert === 'BUY_WALL_BELOW';
  const hasSqueezeWarning = intel.crowdTrap !== 'NONE';

  return (
    <div
      data-testid="futures-market-intel-block"
      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#091020] space-y-2 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
          <Waves className="w-3.5 h-3.5 text-sky-500" />
          <span>Whale, Order Book &amp; Funding Intel</span>
        </span>
        <span className="font-mono-num text-[10px] font-bold text-slate-500 dark:text-slate-400">
          {whaleOrderBookFilterEnabled ? 'Filter ON' : 'Filter OFF'} ·{' '}
          {intel.dataSource === 'live_binance' ? 'Live Depth' : 'Flow Est.'}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono-num text-[11px]">
        <div className="p-2 rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Order Book</p>
          <p
            className={`font-extrabold ${
              obPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {obPositive ? '+' : ''}
            {intel.orderBookImbalancePct}%
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            B {fmtUsdCompact(intel.bidDepthUsdt)} / A {fmtUsdCompact(intel.askDepthUsdt)}
          </p>
        </div>

        <div className="p-2 rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] text-slate-500 dark:text-slate-400">Whales / Public</p>
          <p className="font-extrabold text-slate-900 dark:text-white">
            {intel.whaleLongPct.toFixed(0)}% / {intel.publicLongPct.toFixed(0)}%
          </p>
          <p className="text-[10px] text-sky-600 dark:text-sky-400">
            {intel.whaleBias === 'WHALE_LONG'
              ? 'Whales Bullish'
              : intel.whaleBias === 'WHALE_SHORT'
                ? 'Whales Bearish'
                : 'Whales Neutral'}
          </p>
        </div>

        <div className="p-2 rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] text-slate-500 dark:text-slate-400">8h Funding</p>
          <p
            className={`font-extrabold ${
              Math.abs(intel.fundingRatePct) >= 0.045
                ? 'text-amber-600 dark:text-amber-300'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {intel.fundingRatePct >= 0 ? '+' : ''}
            {intel.fundingRatePct.toFixed(3)}%
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Score {intel.intelScoreDelta >= 0 ? `+${intel.intelScoreDelta}` : intel.intelScoreDelta}
          </p>
        </div>
      </div>

      {(hasWallWarning || hasSqueezeWarning) && (
        <div className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            {hasWallWarning
              ? intel.wallAlert === 'SELL_WALL_OVERHEAD'
                ? 'Heavy Sell Wall detected overhead — LONG trap blocked.'
                : 'Heavy Buy Wall detected below — SHORT trap blocked.'
              : intel.crowdTrap === 'CROWDED_LONG_SQUEEZE_RISK'
                ? 'Crowded Retail LONG + high funding — squeeze shield active.'
                : 'Crowded Retail SHORT + negative funding — squeeze shield active.'}
          </span>
        </div>
      )}

      {pullbackSniperEnabled && setup.recommendedPullbackEntryPrice && (
        <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300">
            <Crosshair className="w-3.5 h-3.5" />
            <span>Pullback Sniper Better Target:</span>
          </span>
          <span className="font-mono-num font-bold text-slate-900 dark:text-white">
            {fmtPrice(setup.recommendedPullbackEntryPrice)} (vs {fmtPrice(setup.markPrice)})
          </span>
        </div>
      )}
    </div>
  );
};

export const ArmedSnipersStrip: React.FC<{
  snipers: PendingPullbackSniperOrder[];
  accent: 'indigo' | 'amber';
}> = ({ snipers, accent }) => {
  const [showAllSnipers, setShowAllSnipers] = React.useState(false);
  if (!snipers || snipers.length === 0) return null;

  const borderClass =
    accent === 'indigo'
      ? 'border-indigo-500/35 bg-indigo-500/8'
      : 'border-amber-500/35 bg-amber-500/8';
  const sniperSlice = slicePreviewItems(snipers, showAllSnipers, 4);

  return (
    <div
      data-testid="futures-armed-snipers-strip"
      className={`p-3 rounded-xl border ${borderClass} space-y-2 text-xs`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-white">
          <Crosshair className="w-3.5 h-3.5 text-indigo-500" />
          <span>Smart Pullback Sniper Queue ({snipers.length} Waiting Better Price)</span>
        </span>
        <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
          Auto-cancels on trend break or runaway
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {sniperSlice.visibleItems.map((s) => (
          <div
            key={s.pair}
            className="p-2.5 rounded-lg bg-white dark:bg-[#0D1627] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <span>{s.pair}</span>
                <span
                  className={
                    s.direction === 'LONG'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }
                >
                  {s.direction}
                </span>
                <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                  Tick {s.ticksWaited}/{s.maxWaitTicks}
                </span>
              </div>
              <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                Signal {fmtPrice(s.signalPrice)} → Target{' '}
                <strong className="text-indigo-600 dark:text-indigo-300">
                  {fmtPrice(s.targetEntryPrice)}
                </strong>{' '}
                · Cancel {fmtPrice(s.invalidationPrice)}
              </p>
            </div>
            <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400">
              {s.touchedTargetZone ? 'Zone Touched · Confirming Bounce' : 'Waiting Dip'}
            </span>
          </div>
        ))}
      </div>
      <ShowMoreAssetsButton
        totalCount={sniperSlice.totalCount}
        visibleCount={sniperSlice.visibleCount}
        defaultLimit={4}
        expanded={showAllSnipers}
        onToggle={() => setShowAllSnipers((v) => !v)}
        nounPlural="snipers"
        accent={accent}
        testId="futures-snipers-show-more-btn"
      />
    </div>
  );
};

export const PumpCrashRadarSection: React.FC<{
  mode: 'paper' | 'real';
  alerts: PumpCrashAlert[];
  radarEnabled: boolean;
  autoTradeEnabled: boolean;
  onToggleRadar: () => void;
  onToggleAutoTrade: () => void;
  onExecuteAlert: (alert: PumpCrashAlert) => void;
}> = ({
  mode,
  alerts,
  radarEnabled,
  autoTradeEnabled,
  onToggleRadar,
  onToggleAutoTrade,
  onExecuteAlert,
}) => {
  const [showAllAlerts, setShowAllAlerts] = React.useState(false);
  const isPaper = mode === 'paper';
  const alertSlice = slicePreviewItems(alerts, showAllAlerts, 3);
  const badgeLabel = (type: PumpCrashAlert['eventType']) => {
    switch (type) {
      case 'EARLY_PUMP_IGNITION':
        return 'Early Pump Ignition';
      case 'EARLY_FLASH_CRASH':
        return 'Early Flash Crash';
      case 'PUMP_EXHAUSTION_SHORT':
        return 'Pump Exhaustion SHORT';
      case 'CRASH_SNAPBACK_LONG':
        return 'Crash Snapback LONG';
    }
  };

  return (
    <div
      data-testid={isPaper ? 'futures-paper-pump-radar' : 'futures-real-pump-radar'}
      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1627] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
            <Radar className="w-3.5 h-3.5" />
            <span>ALL-MARKET USDT-M SPIKE &amp; CRASH DETECTOR · $50M+ LIQUIDITY SHIELD</span>
          </p>
          <h4 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
            Live Pump &amp; Crash Radar ({isPaper ? 'Paper $0 Risk' : 'Real USDT-M · Max 3x Safe'})
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            data-testid={isPaper ? 'paper-radar-toggle-btn' : 'real-radar-toggle-btn'}
            aria-pressed={radarEnabled}
            onClick={onToggleRadar}
            className={`h-8 px-2.5 rounded-lg border font-bold ${
              radarEnabled
                ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            Radar Scan: {radarEnabled ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            data-testid={isPaper ? 'paper-radar-autotrade-btn' : 'real-radar-autotrade-btn'}
            aria-pressed={autoTradeEnabled}
            onClick={onToggleAutoTrade}
            className={`h-8 px-2.5 rounded-lg border font-bold ${
              autoTradeEnabled
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-700 dark:text-rose-200'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            Auto-Trade Spikes: {autoTradeEnabled ? 'ON' : 'OFF (Manual)'}
          </button>
        </div>
      </div>

      {!radarEnabled ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Pump &amp; Crash Radar is paused. Turn ON Radar Scan to monitor all high-volume ($50M+) Binance USDT-M pairs for sudden 1m/3m breakouts and exhaustion reversals.
        </p>
      ) : alerts.length === 0 ? (
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Scanning all $50M+ USDT-M perpetuals — no extreme Pump Ignition (≥0.85% + 2.4x Vol) or Exhaustion Reversal (≥2.2% + wick) active right now.
          </span>
          <span className="font-mono-num text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
            No Forced Entries
          </span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {alertSlice.visibleItems.map((alert) => {
              const isLong = alert.recommendedDirection === 'LONG';
              return (
                <div
                  key={`${alert.pair}-${alert.eventType}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#091020] space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-white">
                        <Flame className="w-3.5 h-3.5 text-amber-500" />
                        <span>{alert.pair}</span>
                        <span
                          className={`inline-flex items-center text-[11px] font-bold ${
                            isLong
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isLong ? (
                            <ArrowUpRight className="w-3 h-3" />
                          ) : (
                            <ArrowDownRight className="w-3 h-3" />
                          )}
                          {alert.recommendedDirection}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        {badgeLabel(alert.eventType)} · Score {alert.radarScore}/100
                      </p>
                    </div>
                    <div className="text-right font-mono-num">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {fmtPrice(alert.markPrice)}
                      </p>
                      <p
                        className={`text-[11px] font-bold ${
                          alert.move3mPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        3m {alert.move3mPct >= 0 ? '+' : ''}
                        {alert.move3mPct}%
                      </p>
                    </div>
                  </div>

                  <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                    Vol {alert.volumeSurgeRatio}x · RSI {alert.rsi1m} · 24h Liq{' '}
                    {fmtUsdCompact(alert.quoteVolume24hUsdt)}
                  </p>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {alert.summary}
                  </p>

                  <button
                    type="button"
                    onClick={() => onExecuteAlert(alert)}
                    className={`w-full h-8 rounded-lg text-[11px] font-bold text-white transition-colors ${
                      isPaper
                        ? 'bg-indigo-600 hover:bg-indigo-700'
                        : 'bg-amber-600 hover:bg-amber-700'
                    }`}
                  >
                    {isPaper
                      ? `Paper ${alert.recommendedDirection} ${alert.pair} ($0 Risk)`
                      : `Load ${alert.pair} into Real Scalp Blueprint`}
                  </button>
                </div>
              );
            })}
          </div>
          <ShowMoreAssetsButton
            totalCount={alertSlice.totalCount}
            visibleCount={alertSlice.visibleCount}
            defaultLimit={3}
            expanded={showAllAlerts}
            onToggle={() => setShowAllAlerts((v) => !v)}
            nounPlural="alerts"
            accent={isPaper ? 'indigo' : 'amber'}
            testId={isPaper ? 'futures-paper-pump-radar-show-more-btn' : 'futures-real-pump-radar-show-more-btn'}
            className="border-t border-slate-200 dark:border-slate-800"
          />
        </>
      )}
    </div>
  );
};
