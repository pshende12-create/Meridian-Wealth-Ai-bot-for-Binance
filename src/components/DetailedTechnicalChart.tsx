import React from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  Layers,
  ShieldAlert,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset } from '../types';
import {
  ASSET_CHART_TIMEFRAMES,
  buildAssetTimeframeChart,
  type AssetChartPoint,
  type AssetChartTimeframe,
} from '../utils/assetChart';
import { formatMoney } from '../utils/finance';

export interface TradeOverlayLevels {
  entryLow: number;
  entryHigh: number;
  target1: number;
  target2: number;
  stopLoss: number;
}

interface Props {
  asset: GlobalMarketAsset;
  baseCurrency: CurrencyCode;
  chartTimeframe: AssetChartTimeframe;
  onChangeChartTimeframe: (tf: AssetChartTimeframe) => void;
  tradeLevels?: TradeOverlayLevels;
  compactHeader?: boolean;
  quickSwitchAssets?: GlobalMarketAsset[];
  onQuickSwitchAsset?: (asset: GlobalMarketAsset) => void;
  onOpenFullModal?: (asset: GlobalMarketAsset) => void;
}

export const DetailedTechnicalChart: React.FC<Props> = ({
  asset,
  baseCurrency,
  chartTimeframe,
  onChangeChartTimeframe,
  tradeLevels,
  compactHeader = false,
  quickSwitchAssets,
  onQuickSwitchAsset,
  onOpenFullModal,
}) => {
  const [showEma, setShowEma] = React.useState(true);
  const [showBollinger, setShowBollinger] = React.useState(true);
  const [showVwap, setShowVwap] = React.useState(true);
  const [showTradeZones, setShowTradeZones] = React.useState(true);
  const [oscillatorMode, setOscillatorMode] = React.useState<'rsi' | 'macd'>('rsi');

  const chart = React.useMemo(
    () => buildAssetTimeframeChart(asset, chartTimeframe, baseCurrency),
    [asset, chartTimeframe, baseCurrency]
  );

  if (chart.points.length === 0) return null;

  const entryLow = tradeLevels?.entryLow ?? chart.recommendedEntryLow;
  const entryHigh = tradeLevels?.entryHigh ?? chart.recommendedEntryHigh;
  const target1 = tradeLevels?.target1 ?? chart.recommendedTarget;
  const target2 = tradeLevels?.target2 ?? chart.recommendedTarget2;
  const stopLoss = tradeLevels?.stopLoss ?? chart.recommendedStopLoss;

  const isPositive = chart.changePct >= 0;
  const syncId = `detailed-tech-${asset.symbol.replace(/[^a-zA-Z0-9]/g, '')}-${compactHeader ? 'modal' : 'home'}`;

  const renderPriceTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: Array<{ payload?: AssetChartPoint }>;
  }) => {
    if (!active || !payload || !payload[0]?.payload) return null;
    const pt = payload[0].payload;
    return (
      <div className="rounded-xl border border-amber-500/35 bg-[#0A1020]/95 text-slate-100 p-3 shadow-xl text-[11px] font-mono-num min-w-[200px] space-y-1.5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-700/80 pb-1">
          <span className="font-bold text-[#FDE68A]">
            {asset.symbol} · {pt.label}
          </span>
          <span className={pt.isUp ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
            {pt.isUp ? 'BULL BAR' : 'BEAR BAR'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
          <span className="text-slate-400">Open:</span>
          <span className="text-right font-semibold">{formatMoney(pt.open, baseCurrency)}</span>
          <span className="text-slate-400">High:</span>
          <span className="text-right text-emerald-300 font-semibold">{formatMoney(pt.high, baseCurrency)}</span>
          <span className="text-slate-400">Low:</span>
          <span className="text-right text-rose-300 font-semibold">{formatMoney(pt.low, baseCurrency)}</span>
          <span className="text-slate-400">Close:</span>
          <span className="text-right font-bold text-white">{formatMoney(pt.close, baseCurrency)}</span>
        </div>
        <div className="border-t border-slate-700/80 pt-1 grid grid-cols-2 gap-x-3 gap-y-0.5">
          <span className="text-amber-300">EMA 9 / 21:</span>
          <span className="text-right">
            {formatMoney(pt.ema9, baseCurrency, true)} / {formatMoney(pt.ema21, baseCurrency, true)}
          </span>
          <span className="text-violet-300">VWAP:</span>
          <span className="text-right">{formatMoney(pt.vwap, baseCurrency)}</span>
          <span className="text-sky-300">BB Band:</span>
          <span className="text-right">
            {formatMoney(pt.bbLower, baseCurrency, true)}–{formatMoney(pt.bbUpper, baseCurrency, true)}
          </span>
          <span className="text-slate-400">RSI(14) / MACD:</span>
          <span className="text-right">
            {pt.rsi14} / {pt.macd >= 0 ? '+' : ''}{pt.macd.toFixed(2)}
          </span>
          <span className="text-slate-400">Vol Index:</span>
          <span className="text-right">{pt.volumeIndex}</span>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label={`Detailed Technical Chart for ${asset.symbol}`}
      data-testid="detailed-technical-chart"
      className="gem-sapphire-section rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Quick-Switch Asset Strip (when rendered directly on Home Screen) */}
      {quickSwitchAssets && quickSwitchAssets.length > 0 && onQuickSwitchAsset && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-sky-500/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 shrink-0 mr-1">
            Bot Chart Desk:
          </span>
          {quickSwitchAssets.map((item) => {
            const active = item.symbol === asset.symbol;
            return (
              <button
                key={item.symbol}
                type="button"
                data-testid={`chart-quick-asset-${item.symbol}`}
                onClick={() => onQuickSwitchAsset(item)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-bold transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-900 dark:text-[#FDE68A]'
                    : 'bg-white/70 dark:bg-[#0D1529] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-400/50'
                }`}
              >
                {item.symbol}{' '}
                <span className={item.change24h >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                  {item.change24h >= 0 ? '+' : ''}
                  {item.change24h.toFixed(1)}%
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Header Row: Asset Identity, Price, Trend & Timeframes */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
            <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              {asset.symbol} · {asset.name}
            </h3>
            <span className="font-mono-num text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#FDE68A]">
              {formatMoney(chart.currentPrice, baseCurrency)}
            </span>
            <span
              data-testid="timeframe-change-pct"
              className={`px-2 py-0.5 rounded-md text-xs font-mono-num font-bold ${
                isPositive
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
              }`}
            >
              {isPositive ? '+' : ''}
              {chart.changePct.toFixed(2)}% ({chartTimeframe})
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>
              Trend: <strong className="text-slate-900 dark:text-white">{chart.trendSignal}</strong>
            </span>
            <span>·</span>
            <span>
              MACD: <strong className="text-emerald-700 dark:text-emerald-300">{chart.macdState}</strong>
            </span>
            <span>·</span>
            <span>
              RSI(14): <strong className="font-mono-num text-slate-900 dark:text-white">{chart.latestRsi14}</strong>
            </span>
            <span>·</span>
            <span>
              Orderflow: <strong className="text-sky-700 dark:text-sky-300">{chart.volumeTrend}</strong>
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 7-Timeframe Selector */}
          <div
            role="group"
            aria-label="Chart timeframe"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0A1124] border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-x-auto"
          >
            {ASSET_CHART_TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                type="button"
                data-testid={`tf-btn-${tf.id}`}
                aria-pressed={chartTimeframe === tf.id}
                onClick={() => onChangeChartTimeframe(tf.id)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  chartTimeframe === tf.id
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {onOpenFullModal && (
            <button
              type="button"
              onClick={() => onOpenFullModal(asset)}
              className="h-8 px-3 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-[#FDE68A] text-xs font-bold whitespace-nowrap"
            >
              Full Dossier
            </button>
          )}
        </div>
      </div>

      {/* Interactive Technical Indicator Overlay Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
            <Layers className="w-3.5 h-3.5" />
            Overlays:
          </span>
          <button
            type="button"
            data-testid="toggle-overlay-ema"
            aria-pressed={showEma}
            onClick={() => setShowEma((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              showEma
                ? 'bg-amber-500/15 border-amber-400/60 text-amber-800 dark:text-[#FDE68A]'
                : 'bg-transparent border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            EMA 9 / 21
          </button>
          <button
            type="button"
            data-testid="toggle-overlay-bb"
            aria-pressed={showBollinger}
            onClick={() => setShowBollinger((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              showBollinger
                ? 'bg-sky-500/15 border-sky-400/60 text-sky-800 dark:text-sky-300'
                : 'bg-transparent border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            Bollinger Bands
          </button>
          <button
            type="button"
            data-testid="toggle-overlay-vwap"
            aria-pressed={showVwap}
            onClick={() => setShowVwap((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              showVwap
                ? 'bg-violet-500/15 border-violet-400/60 text-violet-800 dark:text-violet-300'
                : 'bg-transparent border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            VWAP
          </button>
          <button
            type="button"
            data-testid="toggle-overlay-zones"
            aria-pressed={showTradeZones}
            onClick={() => setShowTradeZones((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
              showTradeZones
                ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-transparent border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            Entry / Target / SL Zones
          </button>
        </div>

        {/* Lower Oscillator Selector */}
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#0A1124] border border-slate-200 dark:border-slate-700 rounded-lg">
          <button
            type="button"
            data-testid="oscillator-rsi-btn"
            onClick={() => setOscillatorMode('rsi')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
              oscillatorMode === 'rsi'
                ? 'bg-white dark:bg-[#192543] text-slate-900 dark:text-[#FDE68A]'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            RSI (14)
          </button>
          <button
            type="button"
            data-testid="oscillator-macd-btn"
            onClick={() => setOscillatorMode('macd')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
              oscillatorMode === 'macd'
                ? 'bg-white dark:bg-[#192543] text-slate-900 dark:text-[#FDE68A]'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            MACD (12,26,9)
          </button>
        </div>
      </div>

      {/* Trade Levels Strip: Buy Zone, Target 1, Target 2, Strict Stop-Loss */}
      <div
        data-testid="asset-recommended-levels"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs"
      >
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            Buy Entry Zone
          </p>
          <p className="font-mono-num font-extrabold text-slate-900 dark:text-white mt-0.5">
            {formatMoney(entryLow, baseCurrency, true)} – {formatMoney(entryHigh, baseCurrency, true)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-[#FDE68A] flex items-center gap-1">
            <Target className="w-3 h-3" />
            Target 1 / Target 2
          </p>
          <p className="font-mono-num font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">
            {formatMoney(target1, baseCurrency, true)} / {formatMoney(target2, baseCurrency, true)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 flex items-center gap-1">
            <ShieldAlert className="w-3 h-3" />
            Strict Stop-Loss
          </p>
          <p className="font-mono-num font-extrabold text-rose-700 dark:text-rose-300 mt-0.5">
            {formatMoney(stopLoss, baseCurrency, true)}
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30">
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 flex items-center gap-1">
            <Activity className="w-3 h-3" />
            {chartTimeframe} Range · ATR
          </p>
          <p className="font-mono-num font-extrabold text-slate-900 dark:text-white mt-0.5">
            {formatMoney(chart.lowPrice, baseCurrency, true)} – {formatMoney(chart.highPrice, baseCurrency, true)}{' '}
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              ({chart.atrPct}%)
            </span>
          </p>
        </div>
      </div>

      {/* Panel 1: Main Price + Overlays + Trade Zone Reference Lines */}
      <div className="h-64 sm:h-72 w-full rounded-xl bg-white/80 dark:bg-[#080E1E] border border-slate-200/80 dark:border-slate-800 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chart.points}
            syncId={syncId}
            margin={{ top: 10, right: 16, left: 2, bottom: 0 }}
          >
            <defs>
              <linearGradient id={`priceArea-${syncId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={isPositive ? '#10B981' : '#F43F5E'} stopOpacity={0.28} />
                <stop offset="95%" stopColor={isPositive ? '#10B981' : '#F43F5E'} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
            <XAxis
              dataKey="label"
              interval="preserveStartEnd"
              tick={{ fontSize: 10, fill: '#94A3B8' }}
              minTickGap={40}
              tickMargin={5}
            />
            <YAxis
              width={56}
              domain={['auto', 'auto']}
              tick={{ fontSize: 10, fill: '#94A3B8' }}
              tickFormatter={(v) => formatMoney(Number(v), baseCurrency, true)}
            />
            <Tooltip content={renderPriceTooltip as never} />

            {/* Bollinger Upper & Lower Band Lines */}
            {showBollinger && (
              <>
                <Line
                  type="monotone"
                  dataKey="bbUpper"
                  stroke="#38BDF8"
                  strokeWidth={1.1}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="bbLower"
                  stroke="#38BDF8"
                  strokeWidth={1.1}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                />
              </>
            )}

            {/* Main Price Curve */}
            <Area
              type="monotone"
              dataKey="close"
              stroke={isPositive ? '#10B981' : '#F43F5E'}
              strokeWidth={2.4}
              fill={`url(#priceArea-${syncId})`}
              isAnimationActive={false}
            />

            {/* EMA 9 & EMA 21 */}
            {showEma && (
              <>
                <Line
                  type="monotone"
                  dataKey="ema9"
                  stroke="#F5D06F"
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="ema21"
                  stroke="#06B6D4"
                  strokeWidth={1.4}
                  dot={false}
                  isAnimationActive={false}
                />
              </>
            )}

            {/* Institutional VWAP */}
            {showVwap && (
              <Line
                type="monotone"
                dataKey="vwap"
                stroke="#A78BFA"
                strokeWidth={1.35}
                strokeDasharray="5 3"
                dot={false}
                isAnimationActive={false}
              />
            )}

            {/* Trade Setup Horizontal Reference Lines (Target, Entry, Stop-Loss) */}
            {showTradeZones && (
              <>
                <ReferenceLine
                  y={target1}
                  stroke="#10B981"
                  strokeDasharray="4 4"
                  strokeWidth={1.25}
                  label={{
                    value: `T1 ${formatMoney(target1, baseCurrency, true)}`,
                    position: 'insideTopRight',
                    fill: '#10B981',
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={entryLow}
                  stroke="#F59E0B"
                  strokeDasharray="3 3"
                  strokeWidth={1.1}
                  label={{
                    value: `Buy ${formatMoney(entryLow, baseCurrency, true)}`,
                    position: 'insideBottomRight',
                    fill: '#F59E0B',
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={stopLoss}
                  stroke="#F43F5E"
                  strokeDasharray="4 3"
                  strokeWidth={1.25}
                  label={{
                    value: `SL ${formatMoney(stopLoss, baseCurrency, true)}`,
                    position: 'insideBottomLeft',
                    fill: '#F43F5E',
                    fontSize: 10,
                  }}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Panel 2 & Panel 3: Synchronized Volume Histogram + RSI(14) / MACD Oscillator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Volume / Orderflow Histogram */}
        <div className="rounded-xl bg-white/80 dark:bg-[#080E1E] border border-slate-200/80 dark:border-slate-800 p-3">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Volume &amp; Orderflow Pulse
            </span>
            <span className="font-mono-num text-sky-700 dark:text-sky-300 font-semibold">
              {chart.volumeTrend}
            </span>
          </div>
          <div className="h-24 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart.points} syncId={syncId} margin={{ top: 4, right: 8, left: 0, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="label" interval="preserveStartEnd" tick={{ fontSize: 9, fill: '#94A3B8' }} minTickGap={40} tickMargin={4} />
                <YAxis width={34} tick={{ fontSize: 9, fill: '#94A3B8' }} />
                <Tooltip
                  formatter={(v) => [`${v} idx`, 'Volume Intensity']}
                  itemStyle={{ color: '#F8FAFC' }}
                  labelStyle={{ color: '#FDE68A', fontWeight: 700 }}
                  contentStyle={{
                    borderRadius: '10px',
                    backgroundColor: '#0A1020',
                    borderColor: 'rgba(212,175,55,0.35)',
                    fontSize: '11px',
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="volumeIndex" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {chart.points.map((entry, idx) => (
                    <Cell
                      key={`vol-${idx}`}
                      fill={entry.isUp ? 'rgba(16,185,129,0.72)' : 'rgba(244,63,94,0.72)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* RSI(14) or MACD(12,26,9) Momentum Sub-Chart */}
        <div className="rounded-xl bg-white/80 dark:bg-[#080E1E] border border-slate-200/80 dark:border-slate-800 p-3">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {oscillatorMode === 'rsi' ? 'RSI (14) Momentum Oscillator' : 'MACD (12, 26, 9) Histogram'}
            </span>
            <span className="font-mono-num font-semibold text-amber-700 dark:text-[#FDE68A]">
              {oscillatorMode === 'rsi'
                ? `RSI ${chart.latestRsi14} · BB %B ${chart.bollingerPctB}%`
                : `MACD ${chart.latestMacd >= 0 ? '+' : ''}${chart.latestMacd.toFixed(2)} (${chart.macdState})`}
            </span>
          </div>
          <div className="h-24 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {oscillatorMode === 'rsi' ? (
                <ComposedChart data={chart.points} syncId={syncId} margin={{ top: 4, right: 8, left: 0, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" interval="preserveStartEnd" tick={{ fontSize: 9, fill: '#94A3B8' }} minTickGap={40} tickMargin={4} />
                  <YAxis width={34} domain={[0, 100]} ticks={[30, 50, 70]} tick={{ fontSize: 9, fill: '#94A3B8' }} />
                  <Tooltip
                    formatter={(v) => [Number(v).toFixed(1), 'RSI (14)']}
                    itemStyle={{ color: '#F8FAFC' }}
                    labelStyle={{ color: '#FDE68A', fontWeight: 700 }}
                    contentStyle={{
                      borderRadius: '10px',
                      backgroundColor: '#0A1020',
                      borderColor: 'rgba(212,175,55,0.35)',
                      fontSize: '11px',
                      color: '#F8FAFC',
                    }}
                  />
                  <ReferenceLine y={70} stroke="#F43F5E" strokeDasharray="3 3" strokeWidth={1} />
                  <ReferenceLine y={30} stroke="#10B981" strokeDasharray="3 3" strokeWidth={1} />
                  <Line
                    type="monotone"
                    dataKey="rsi14"
                    stroke="#F5D06F"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              ) : (
                <ComposedChart data={chart.points} syncId={syncId} margin={{ top: 4, right: 8, left: 0, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" interval="preserveStartEnd" tick={{ fontSize: 9, fill: '#94A3B8' }} minTickGap={40} tickMargin={4} />
                  <YAxis width={34} tick={{ fontSize: 9, fill: '#94A3B8' }} />
                  <Tooltip
                    itemStyle={{ color: '#F8FAFC' }}
                    labelStyle={{ color: '#FDE68A', fontWeight: 700 }}
                    contentStyle={{
                      borderRadius: '10px',
                      backgroundColor: '#0A1020',
                      borderColor: 'rgba(212,175,55,0.35)',
                      fontSize: '11px',
                      color: '#F8FAFC',
                    }}
                  />
                  <ReferenceLine y={0} stroke="#64748B" strokeWidth={1} />
                  <Bar dataKey="macdHist" name="Histogram" isAnimationActive={false}>
                    {chart.points.map((entry, idx) => (
                      <Cell
                        key={`mh-${idx}`}
                        fill={entry.macdHist >= 0 ? 'rgba(16,185,129,0.75)' : 'rgba(244,63,94,0.75)'}
                      />
                    ))}
                  </Bar>
                  <Line type="monotone" dataKey="macd" name="MACD" stroke="#38BDF8" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="macdSignal" name="Signal" stroke="#F59E0B" strokeWidth={1.3} dot={false} isAnimationActive={false} />
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Institutional Pivot Points & Fibonacci Retracement Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] font-mono-num">
        <div className="p-3 rounded-xl bg-white/70 dark:bg-[#0A1124] border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span className="font-sans font-bold text-slate-600 dark:text-slate-400">
            Floor Pivots:
          </span>
          <span className="text-emerald-700 dark:text-emerald-300">R2 {formatMoney(chart.pivots.r2, baseCurrency, true)}</span>
          <span className="text-emerald-600 dark:text-emerald-400">R1 {formatMoney(chart.pivots.r1, baseCurrency, true)}</span>
          <span className="text-amber-700 dark:text-[#FDE68A] font-bold">P {formatMoney(chart.pivots.pivot, baseCurrency, true)}</span>
          <span className="text-rose-600 dark:text-rose-400">S1 {formatMoney(chart.pivots.s1, baseCurrency, true)}</span>
          <span className="text-rose-700 dark:text-rose-300">S2 {formatMoney(chart.pivots.s2, baseCurrency, true)}</span>
        </div>
        <div className="p-3 rounded-xl bg-white/70 dark:bg-[#0A1124] border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span className="font-sans font-bold text-slate-600 dark:text-slate-400">
            Fibonacci Zones:
          </span>
          <span className="text-slate-700 dark:text-slate-200">23.6% {formatMoney(chart.fibonacci.fib236, baseCurrency, true)}</span>
          <span className="text-sky-700 dark:text-sky-300">38.2% {formatMoney(chart.fibonacci.fib382, baseCurrency, true)}</span>
          <span className="text-amber-700 dark:text-[#FDE68A] font-bold">50% {formatMoney(chart.fibonacci.fib500, baseCurrency, true)}</span>
          <span className="text-emerald-700 dark:text-emerald-300">61.8% {formatMoney(chart.fibonacci.fib618, baseCurrency, true)}</span>
        </div>
      </div>
    </section>
  );
};
