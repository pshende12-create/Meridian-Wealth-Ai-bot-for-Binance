import React from 'react';
import { Clock, ArrowRight, DollarSign, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import type { TradePostMortemRecord } from '../utils/botLearningEngine';
import {
  buildTradeAutopsyChartModel,
  formatAutopsyPrice,
} from '../utils/tradeAutopsyChart';

interface Props {
  postMortem: TradePostMortemRecord;
}

function fmtUsdSigned(val: number): string {
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  const digits = abs >= 10 ? 2 : 3;
  return `${sign}$${abs.toFixed(digits)}`;
}

function fmtQtyCompact(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return '—';
  if (qty >= 1000) return qty.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (qty >= 1) return qty.toFixed(3).replace(/\.?0+$/, '');
  return qty.toFixed(5).replace(/\.?0+$/, '');
}

export const TradeAutopsyReplayChart: React.FC<Props> = ({ postMortem }) => {
  const model = React.useMemo(() => buildTradeAutopsyChartModel(postMortem), [postMortem]);
  const [activeIdx, setActiveIdx] = React.useState<number | null>(null);

  const isLoss = postMortem.outcomeType === 'LOSS_AUTOPSY';
  const strokeColor = isLoss ? '#f43f5e' : '#10b981';
  const fillColor = isLoss ? 'rgba(244, 63, 94, 0.14)' : 'rgba(16, 185, 129, 0.14)';

  // SVG logical coordinate system (responsive viewBox, zero clipping)
  const W = 520;
  const H = 194;
  const padL = 78;
  const padR = 16;
  const padT = 26;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const ySpan = Math.max(1e-12, model.yMax - model.yMin);
  const xForIdx = (idx: number) =>
    padL + (idx / Math.max(1, model.points.length - 1)) * plotW;
  const yForPrice = (p: number) =>
    padT + (1 - (p - model.yMin) / ySpan) * plotH;

  const linePath = model.points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForIdx(pt.idx).toFixed(1)} ${yForPrice(pt.price).toFixed(1)}`)
    .join(' ');

  const entryX = xForIdx(model.entryPoint.idx);
  const entryY = yForPrice(model.entryPoint.price);
  const exitX = xForIdx(model.exitPoint.idx);
  const exitY = yForPrice(model.exitPoint.price);
  const slY = yForPrice(model.referenceSlPrice);
  const tpY = yForPrice(model.referenceTpPrice);

  // Shaded area strictly across the active trade window [ENTRY..EXIT]
  const tradePoints = model.points.slice(model.entryPoint.idx, model.exitPoint.idx + 1);
  const tradeAreaPath =
    tradePoints.length >= 2
      ? [
          `M ${xForIdx(tradePoints[0].idx).toFixed(1)} ${entryY.toFixed(1)}`,
          ...tradePoints.map(
            (pt) => `L ${xForIdx(pt.idx).toFixed(1)} ${yForPrice(pt.price).toFixed(1)}`
          ),
          `L ${xForIdx(tradePoints[tradePoints.length - 1].idx).toFixed(1)} ${entryY.toFixed(1)}`,
          'Z',
        ].join(' ')
      : '';

  const hoveredPoint =
    activeIdx !== null && model.points[activeIdx] ? model.points[activeIdx] : null;

  const yTicks = [model.yMax, (model.yMax + model.yMin) / 2, model.yMin];

  return (
    <div
      data-testid={`trade-autopsy-replay-${postMortem.tradeId}`}
      className="space-y-2.5 pt-1"
    >
      {/* Graphical Price & Timing Replay Chart */}
      <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#080E1C] p-2.5 sm:p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px] sm:text-[11px]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-slate-700 dark:text-slate-200">
            <span className="inline-flex items-center gap-1">
              {isLoss ? (
                <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              )}
              <span>Trade Price &amp; Timing Replay</span>
            </span>
            <span className="font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
              {model.entryDateText} · {model.entryClockText} → {model.exitClockText}
              {model.holdDurationText !== '—' ? ` (${model.holdDurationText})` : ''}
            </span>
          </div>
          {hoveredPoint ? (
            <span className="font-mono-num tabular-nums font-bold text-indigo-600 dark:text-indigo-300">
              {hoveredPoint.phase} {hoveredPoint.timeLabel} · {formatAutopsyPrice(hoveredPoint.price)} (
              {hoveredPoint.pctFromEntry >= 0 ? '+' : ''}
              {hoveredPoint.pctFromEntry.toFixed(2)}%)
            </span>
          ) : (
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {model.isZeroPriceMove
                ? 'Flat 0.00% price move · Instant SL collision'
                : `Price move: ${model.directionalMovePct >= 0 ? '+' : ''}${model.directionalMovePct.toFixed(2)}%`}
            </span>
          )}
        </div>

        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`${postMortem.pair} ${postMortem.side} trade replay from ${formatAutopsyPrice(model.entryPrice)} at ${model.entryClockText} to ${formatAutopsyPrice(model.exitPrice)} at ${model.exitClockText}`}
            onMouseLeave={() => setActiveIdx(null)}
          >
            {/* Active hold window backdrop */}
            <rect
              x={entryX}
              y={padT}
              width={Math.max(4, exitX - entryX)}
              height={plotH}
              fill={isLoss ? 'rgba(244,63,94,0.06)' : 'rgba(16,185,129,0.06)'}
              rx={3}
            />

            {/* Horizontal Y gridlines & price ticks */}
            {yTicks.map((val, idx) => {
              const y = yForPrice(val);
              return (
                <g key={`ytick-${idx}`}>
                  <line
                    x1={padL}
                    x2={W - padR}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeDasharray="2 3"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 font-mono"
                    fontSize={10.5}
                  >
                    {formatAutopsyPrice(val)}
                  </text>
                </g>
              );
            })}

            {/* TP Reference Line */}
            {Math.abs(tpY - entryY) > 6 && (
              <g>
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={tpY}
                  y2={tpY}
                  stroke="#10b981"
                  strokeOpacity={0.55}
                  strokeDasharray="4 4"
                  strokeWidth={1.1}
                />
                <text
                  x={W - padR - 2}
                  y={Math.max(padT + 10, tpY - 5)}
                  textAnchor="end"
                  fill="#10b981"
                  fontSize={10}
                  fontWeight={700}
                >
                  TP {formatAutopsyPrice(model.referenceTpPrice)}
                </text>
              </g>
            )}

            {/* SL Reference Line */}
            <g>
              <line
                x1={padL}
                x2={W - padR}
                y1={slY}
                y2={slY}
                stroke="#f43f5e"
                strokeOpacity={0.65}
                strokeDasharray="4 3"
                strokeWidth={1.2}
              />
              <text
                x={W - padR - 2}
                y={Math.min(padT + plotH - 6, slY + (model.isZeroPriceMove ? 18 : -5))}
                textAnchor="end"
                fill="#f43f5e"
                fontSize={10}
                fontWeight={700}
              >
                {model.isZeroPriceMove
                  ? `SL = Entry (${formatAutopsyPrice(model.referenceSlPrice)})`
                  : `SL ${formatAutopsyPrice(model.referenceSlPrice)}`}
              </text>
            </g>

            {/* Entry Reference Line */}
            <line
              x1={padL}
              x2={W - padR}
              y1={entryY}
              y2={entryY}
              stroke="#38bdf8"
              strokeOpacity={0.7}
              strokeDasharray="3 3"
              strokeWidth={1.1}
            />

            {/* Trade window filled delta area */}
            {tradeAreaPath && <path d={tradeAreaPath} fill={fillColor} />}

            {/* Full price trajectory */}
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Vertical Entry & Exit timing stems */}
            <line
              x1={entryX}
              x2={entryX}
              y1={padT}
              y2={padT + plotH}
              stroke="#38bdf8"
              strokeOpacity={0.45}
              strokeDasharray="2 2"
              strokeWidth={1}
            />
            <line
              x1={exitX}
              x2={exitX}
              y1={padT}
              y2={padT + plotH}
              stroke={strokeColor}
              strokeOpacity={0.5}
              strokeDasharray="2 2"
              strokeWidth={1}
            />

            {/* Entry Marker & Callout */}
            <circle cx={entryX} cy={entryY} r={5} fill="#0ea5e9" stroke="#ffffff" strokeWidth={1.8} />
            <rect
              x={entryX - 38}
              y={Math.max(2, entryY - 22)}
              width={76}
              height={15}
              rx={4}
              fill="#0284c7"
            />
            <text
              x={entryX}
              y={Math.max(12.5, entryY - 11.5)}
              textAnchor="middle"
              fill="#ffffff"
              fontSize={9}
              fontWeight={700}
            >
              ENTRY {formatAutopsyPrice(model.entryPrice)}
            </text>

            {/* Exit Marker & Callout */}
            <circle
              cx={exitX}
              cy={exitY}
              r={5}
              fill={strokeColor}
              stroke="#ffffff"
              strokeWidth={1.8}
            />
            <rect
              x={Math.min(W - padR - 78, exitX - 38)}
              y={
                model.isZeroPriceMove
                  ? Math.max(2, exitY - 22)
                  : exitY < padT + 26
                    ? exitY + 8
                    : exitY - 22
              }
              width={78}
              height={15}
              rx={4}
              fill={isLoss ? '#e11d48' : '#059669'}
            />
            <text
              x={Math.min(W - padR - 39, exitX + 1)}
              y={
                model.isZeroPriceMove
                  ? Math.max(12.5, exitY - 11.5)
                  : exitY < padT + 26
                    ? exitY + 18.5
                    : exitY - 11.5
              }
              textAnchor="middle"
              fill="#ffffff"
              fontSize={9}
              fontWeight={700}
            >
              EXIT {formatAutopsyPrice(model.exitPrice)}
            </text>

            {/* Interactive hit targets for every point */}
            {model.points.map((pt) => {
              const cx = xForIdx(pt.idx);
              const cy = yForPrice(pt.price);
              const isSelected = activeIdx === pt.idx;
              return (
                <g
                  key={`pt-${pt.idx}`}
                  onMouseEnter={() => setActiveIdx(pt.idx)}
                  onClick={() => setActiveIdx(isSelected ? null : pt.idx)}
                  className="cursor-pointer"
                >
                  <circle cx={cx} cy={cy} r={12} fill="transparent" />
                  {isSelected && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill="#6366f1"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  )}
                </g>
              );
            })}

            {/* Clean non-overlapping X-axis timing labels (Entry, Hold Duration, Exit) */}
            <text
              x={entryX}
              y={H - 15}
              textAnchor="middle"
              className="fill-sky-600 dark:fill-sky-400 font-mono"
              fontSize={9.5}
              fontWeight={700}
            >
              {model.entryClockText}
            </text>
            <text
              x={entryX}
              y={H - 4}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500"
              fontSize={8.5}
            >
              Opened
            </text>

            <text
              x={(entryX + exitX) / 2}
              y={H - 9}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 font-mono"
              fontSize={9}
              fontWeight={600}
            >
              ⏱ {model.holdDurationText}
            </text>

            <text
              x={exitX}
              y={H - 15}
              textAnchor="middle"
              fill={strokeColor}
              className="font-mono"
              fontSize={9.5}
              fontWeight={700}
            >
              {model.exitClockText}
            </text>
            <text
              x={exitX}
              y={H - 4}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500"
              fontSize={8.5}
            >
              Closed
            </text>
          </svg>
        </div>

        {/* Compact Legend Row */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 pt-1.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-500" />
            Entry ({formatAutopsyPrice(model.entryPrice)})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${isLoss ? 'bg-rose-500' : 'bg-emerald-500'}`} />
            Exit ({formatAutopsyPrice(model.exitPrice)})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 border-t border-dashed border-rose-500" />
            SL Guard
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 border-t border-dashed border-emerald-500" />
            TP Target
          </span>
          {model.effectiveEntryPrice !== model.entryPrice && (
            <span className="font-mono-num text-amber-600 dark:text-amber-300">
              Exact Fill ≈ {formatAutopsyPrice(model.effectiveEntryPrice)}
            </span>
          )}
        </div>
      </div>

      {/* 4-Tile Timing, Price, Size & Fee Breakdown Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        <div className="rounded-lg bg-white/85 dark:bg-[#0B1221] border border-slate-200/70 dark:border-slate-800 p-2">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <Clock className="w-3 h-3 text-sky-500 shrink-0" />
            <span>Entry Time &amp; Price</span>
          </div>
          <div className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white mt-0.5">
            {formatAutopsyPrice(model.entryPrice)}
          </div>
          <div className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            {model.entryDateText} · {model.entryClockText}
          </div>
        </div>

        <div className="rounded-lg bg-white/85 dark:bg-[#0B1221] border border-slate-200/70 dark:border-slate-800 p-2">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <ArrowRight className={`w-3 h-3 shrink-0 ${isLoss ? 'text-rose-500' : 'text-emerald-500'}`} />
            <span>Exit Time &amp; Price</span>
          </div>
          <div
            className={`font-mono-num tabular-nums font-bold mt-0.5 ${
              isLoss ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatAutopsyPrice(model.exitPrice)}
          </div>
          <div className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            {model.exitDateText} · {model.exitClockText}
            {model.holdDurationText !== '—' ? ` · ${model.holdDurationText}` : ''}
          </div>
        </div>

        <div className="rounded-lg bg-white/85 dark:bg-[#0B1221] border border-slate-200/70 dark:border-slate-800 p-2">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-3 h-3 text-amber-500 shrink-0" />
            <span>Position &amp; Size</span>
          </div>
          <div className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white mt-0.5">
            {postMortem.side} {postMortem.leverage}x · ${postMortem.orderUsdt.toFixed(2)}
          </div>
          <div className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            Notional ${postMortem.notionalUsdt.toFixed(0)} · Qty {fmtQtyCompact(postMortem.qty)}
          </div>
        </div>

        <div className="rounded-lg bg-white/85 dark:bg-[#0B1221] border border-slate-200/70 dark:border-slate-800 p-2">
          <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <DollarSign className="w-3 h-3 text-indigo-500 shrink-0" />
            <span>P&amp;L vs Fees Split</span>
          </div>
          <div className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white mt-0.5">
            Gross {fmtUsdSigned(postMortem.grossPnlUsdt)}
          </div>
          <div className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            Fees -${postMortem.feeUsdt.toFixed(3)} · Net {fmtUsdSigned(postMortem.netPnlUsdt)}
          </div>
        </div>
      </div>

      {/* Explicit Why Entry & Why Exit Forensics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] leading-relaxed">
        <div className="rounded-lg bg-sky-500/[0.06] dark:bg-sky-500/[0.08] border border-sky-500/25 p-2.5">
          <div className="font-bold text-sky-800 dark:text-sky-300 mb-0.5">
            Why Entry Was Taken
          </div>
          <p className="text-slate-700 dark:text-slate-300">{postMortem.entryReasonSummary}</p>
        </div>
        <div
          className={`rounded-lg border p-2.5 ${
            isLoss
              ? 'bg-rose-500/[0.06] dark:bg-rose-500/[0.08] border-rose-500/25'
              : 'bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] border-emerald-500/25'
          }`}
        >
          <div
            className={`font-bold mb-0.5 ${
              isLoss ? 'text-rose-800 dark:text-rose-300' : 'text-emerald-800 dark:text-emerald-300'
            }`}
          >
            Why Exit Triggered
          </div>
          <p className="text-slate-700 dark:text-slate-300">{postMortem.exitReasonSummary}</p>
        </div>
      </div>
    </div>
  );
};
