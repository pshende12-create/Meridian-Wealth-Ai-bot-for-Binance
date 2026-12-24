import React from 'react';
import { Check, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import {
  buildFallbackAssetStats,
  buildFallbackGlobalCryptoStats,
  formatAssetPriceUsd,
  formatAxisUsdLabel,
  formatCompactUsd,
  formatExactUsd,
  GLOBAL_STATS_TIMEFRAMES,
  TRACKED_GLOBAL_ASSETS,
  type AssetWiseStatsPayload,
  type AssetWiseSummaryRow,
  type FearGreedIndexData,
  type GlobalCryptoStatsPayload,
  type GlobalDominanceSlice,
  type GlobalHistoryPoint,
  type GlobalStatsTimeframe,
} from '../utils/globalMarketStats';

interface Props {
  compact?: boolean;
}

type GlobalStatsApiResponse = GlobalCryptoStatsPayload & {
  assetSummaries?: AssetWiseSummaryRow[];
};

function getSentimentAccentColor(classification: FearGreedIndexData['classification']): string {
  switch (classification) {
    case 'Extreme Fear':
      return '#EF4444';
    case 'Fear':
      return '#F97316';
    case 'Neutral':
      return '#EAB308';
    case 'Greed':
      return '#84CC16';
    case 'Extreme Greed':
      return '#10B981';
  }
}

/**
 * Generates a smooth cubic Bezier SVG path through points using Catmull-Rom tangents.
 */
function buildSmoothSplinePath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/**
 * Realistic 3D Sculpted Fear & Greed / Asset Sentiment Semi-Circular Instrument Gauge
 */
const FearGreedGauge3D: React.FC<{
  title: string;
  subtitle?: string;
  data: FearGreedIndexData;
}> = ({ title, subtitle = '0–100 Scale', data }) => {
  const uid = React.useId().replace(/:/g, '');
  const score = Math.max(0, Math.min(100, Math.round(data.value)));
  const accent = getSentimentAccentColor(data.classification);

  const cx = 180;
  const cy = 148;
  const r = 104;
  const startDeg = 195;
  const sweepDeg = 210;

  const degToRad = (deg: number) => (deg * Math.PI) / 180;
  const polar = (deg: number, radius = r, centerY = cy) => ({
    x: cx + radius * Math.cos(degToRad(deg)),
    y: centerY - radius * Math.sin(degToRad(deg)),
  });

  const arcStart = polar(startDeg);
  const arcEnd = polar(startDeg - sweepDeg);
  const arcPath = `M ${arcStart.x.toFixed(2)} ${arcStart.y.toFixed(2)} A ${r} ${r} 0 1 1 ${arcEnd.x.toFixed(2)} ${arcEnd.y.toFixed(2)}`;

  const underStart = polar(startDeg, r, cy + 6);
  const underEnd = polar(startDeg - sweepDeg, r, cy + 6);
  const underArcPath = `M ${underStart.x.toFixed(2)} ${underStart.y.toFixed(2)} A ${r} ${r} 0 1 1 ${underEnd.x.toFixed(2)} ${underEnd.y.toFixed(2)}`;

  const specStart = polar(startDeg, r + 2, cy - 3);
  const specEnd = polar(startDeg - sweepDeg, r + 2, cy - 3);
  const specArcPath = `M ${specStart.x.toFixed(2)} ${specStart.y.toFixed(2)} A ${r + 2} ${r + 2} 0 1 1 ${specEnd.x.toFixed(2)} ${specEnd.y.toFixed(2)}`;

  const markerDeg = startDeg - (score / 100) * sweepDeg;
  const markerPos = polar(markerDeg);

  const ticks = [0, 25, 50, 75, 100].map((val) => {
    const deg = startDeg - (val / 100) * sweepDeg;
    return {
      val,
      inner: polar(deg, r - 21),
      outer: polar(deg, r - 14),
    };
  });

  return (
    <div
      className="relative flex flex-col justify-between rounded-2xl p-5 border border-slate-200/90 dark:border-slate-700/70 bg-gradient-to-b from-white via-slate-50/90 to-slate-100/80 dark:from-[#0E1628] dark:via-[#0B111F] dark:to-[#080C17] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_14px_30px_-16px_rgba(15,23,42,0.28)] dark:shadow-[inset_0_1px_0_rgba(148,163,184,0.16),0_18px_36px_-18px_rgba(0,0,0,0.85)]"
      data-testid="fear-greed-3d-card"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
          {title}
        </h3>
        <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
          {subtitle}
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-[330px] my-1">
        <svg
          viewBox="0 0 360 225"
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label={`${title} score ${score}, ${data.classification}`}
        >
          <defs>
            <linearGradient id={`fg-grad-${uid}`} x1="0%" y1="75%" x2="100%" y2="75%">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="28%" stopColor="#F97316" />
              <stop offset="50%" stopColor="#FACC15" />
              <stop offset="76%" stopColor="#4ADE80" />
              <stop offset="100%" stopColor="#16A34A" />
            </linearGradient>
            <linearGradient id={`fg-under-${uid}`} x1="0%" y1="75%" x2="100%" y2="75%">
              <stop offset="0%" stopColor="#7F1D1D" />
              <stop offset="28%" stopColor="#7C2D12" />
              <stop offset="50%" stopColor="#713F12" />
              <stop offset="76%" stopColor="#14532D" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
            <radialGradient id={`fg-ambient-${uid}`} cx="50%" cy="62%" r="48%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.22" />
              <stop offset="60%" stopColor={accent} stopOpacity="0.06" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`fg-orb-${uid}`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="30%" stopColor="#334155" />
              <stop offset="82%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#020617" />
            </radialGradient>
            <filter id={`fg-drop-${uid}`} x="-25%" y="-25%" width="150%" height="160%">
              <feDropShadow dx="0" dy="10" stdDeviation="7" floodColor="#020617" floodOpacity="0.48" />
            </filter>
            <filter id={`fg-orb-shadow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#020617" floodOpacity="0.65" />
            </filter>
          </defs>

          <ellipse cx={cx} cy={cy - 8} rx="122" ry="84" fill={`url(#fg-ambient-${uid})`} />

          <path
            d={arcPath}
            fill="none"
            stroke="currentColor"
            className="text-slate-200 dark:text-slate-800/90"
            strokeWidth="26"
            strokeLinecap="round"
          />

          {ticks.map((t) => (
            <line
              key={t.val}
              x1={t.inner.x}
              y1={t.inner.y}
              x2={t.outer.x}
              y2={t.outer.y}
              stroke="currentColor"
              className="text-slate-400/60 dark:text-slate-500/60"
              strokeWidth="2"
              strokeLinecap="round"
            />
          ))}

          <path
            d={underArcPath}
            fill="none"
            stroke={`url(#fg-under-${uid})`}
            strokeWidth="18"
            strokeLinecap="round"
            opacity="0.92"
          />

          <path
            d={arcPath}
            fill="none"
            stroke={`url(#fg-grad-${uid})`}
            strokeWidth="17"
            strokeLinecap="round"
            filter={`url(#fg-drop-${uid})`}
          />

          <path
            d={specArcPath}
            fill="none"
            stroke="rgba(255,255,255,0.44)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          <g filter={`url(#fg-orb-shadow-${uid})`}>
            <circle
              cx={markerPos.x}
              cy={markerPos.y}
              r="11.5"
              fill="#F8FAFC"
              stroke={accent}
              strokeWidth="2"
            />
            <circle cx={markerPos.x} cy={markerPos.y} r="8" fill={`url(#fg-orb-${uid})`} />
            <circle
              cx={markerPos.x - 2.6}
              cy={markerPos.y - 2.8}
              r="2.4"
              fill="rgba(255,255,255,0.88)"
            />
          </g>

          <text
            x={cx}
            y={cy - 14}
            textAnchor="middle"
            fill={accent}
            className="font-mono-num font-bold"
            style={{ fontSize: '36px' }}
          >
            {score}
          </text>
          <text
            x={cx}
            y={cy + 24}
            textAnchor="middle"
            fill={accent}
            className="font-display font-semibold"
            style={{ fontSize: '18px' }}
          >
            {data.classification}
          </text>
        </svg>
      </div>

      <p className="text-center text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
        {data.streakCaption}
      </p>
    </div>
  );
};

/**
 * True Mathematically Projected 3D Extruded Perspective Donut Ring
 * Uses outer radial callouts for narrower slices (<15%) to guarantee zero label overlap.
 */
const MarketDominanceDonut3D: React.FC<{
  title: string;
  slices: GlobalDominanceSlice[];
  totalUsd: number;
  headerRightControl?: React.ReactNode;
}> = ({ title, slices, totalUsd, headerRightControl }) => {
  const uid = React.useId().replace(/:/g, '');
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    setSelectedKey(null);
  }, [title, slices.length]);

  const cx = 190;
  const cy = 126;
  const rx = 114;
  const ry = 71;
  const innerRx = 50;
  const innerRy = 31;
  const depth = 24;

  const computedSlices = React.useMemo(() => {
    let cursor = -Math.PI / 2;
    return slices.map((slice, idx) => {
      const span = Math.min(Math.PI * 1.999, (slice.percentage / 100) * Math.PI * 2);
      const startAngle = cursor;
      const endAngle = cursor + span;
      cursor = endAngle;
      const midAngle = (startAngle + endAngle) / 2;
      return {
        ...slice,
        key: `${slice.id}-${idx}`,
        startAngle,
        endAngle,
        midAngle,
      };
    });
  }, [slices]);

  const pt = (angle: number, radX: number, radY: number, offsetY = 0) => ({
    x: cx + radX * Math.cos(angle),
    y: cy + offsetY + radY * Math.sin(angle),
  });

  const buildTopFacePath = (a0: number, a1: number, liftY = 0) => {
    const largeArc = a1 - a0 > Math.PI ? 1 : 0;
    const o0 = pt(a0, rx, ry, liftY);
    const o1 = pt(a1, rx, ry, liftY);
    const i1 = pt(a1, innerRx, innerRy, liftY);
    const i0 = pt(a0, innerRx, innerRy, liftY);
    return [
      `M ${o0.x.toFixed(2)} ${o0.y.toFixed(2)}`,
      `A ${rx} ${ry} 0 ${largeArc} 1 ${o1.x.toFixed(2)} ${o1.y.toFixed(2)}`,
      `L ${i1.x.toFixed(2)} ${i1.y.toFixed(2)}`,
      `A ${innerRx} ${innerRy} 0 ${largeArc} 0 ${i0.x.toFixed(2)} ${i0.y.toFixed(2)}`,
      'Z',
    ].join(' ');
  };

  const intersectAngleIntervals = (
    a0: number,
    a1: number,
    clipMin: number,
    clipMax: number
  ): Array<[number, number]> => {
    const segs: Array<[number, number]> = [];
    for (let k = -1; k <= 1; k += 1) {
      const s = Math.max(a0, clipMin + k * Math.PI * 2);
      const e = Math.min(a1, clipMax + k * Math.PI * 2);
      if (e - s > 0.005) segs.push([s, e]);
    }
    return segs;
  };

  const buildCurvedWallPath = (
    s: number,
    e: number,
    radX: number,
    radY: number,
    liftY = 0
  ) => {
    const largeArc = e - s > Math.PI ? 1 : 0;
    const top0 = pt(s, radX, radY, liftY);
    const top1 = pt(e, radX, radY, liftY);
    const bot1 = pt(e, radX, radY, liftY + depth);
    const bot0 = pt(s, radX, radY, liftY + depth);
    return [
      `M ${top0.x.toFixed(2)} ${top0.y.toFixed(2)}`,
      `A ${radX} ${radY} 0 ${largeArc} 1 ${top1.x.toFixed(2)} ${top1.y.toFixed(2)}`,
      `L ${bot1.x.toFixed(2)} ${bot1.y.toFixed(2)}`,
      `A ${radX} ${radY} 0 ${largeArc} 0 ${bot0.x.toFixed(2)} ${bot0.y.toFixed(2)}`,
      'Z',
    ].join(' ');
  };

  const activeSlice = computedSlices.find((s) => s.key === selectedKey) ?? null;

  return (
    <div
      className="relative flex flex-col justify-between rounded-2xl p-5 border border-slate-200/90 dark:border-slate-700/70 bg-gradient-to-b from-white via-slate-50/90 to-slate-100/80 dark:from-[#0E1628] dark:via-[#0B111F] dark:to-[#080C17] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_14px_30px_-16px_rgba(15,23,42,0.28)] dark:shadow-[inset_0_1px_0_rgba(148,163,184,0.16),0_18px_36px_-18px_rgba(0,0,0,0.85)]"
      data-testid="market-dominance-3d-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
          {title}
        </h3>
        <div className="flex items-center gap-2">
          {headerRightControl}
          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
            {activeSlice
              ? `${activeSlice.label}: ${formatCompactUsd(activeSlice.usdValue)}`
              : `Total: ${formatCompactUsd(totalUsd)}`}
          </span>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[380px] my-1">
        <svg
          viewBox="0 0 380 258"
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label={`${title} 3D donut chart: ${slices
            .map((s) => `${s.label} ${s.percentage}%`)
            .join(', ')}`}
        >
          <defs>
            {computedSlices.map((s) => (
              <React.Fragment key={s.key}>
                <linearGradient id={`dom-top-${uid}-${s.key}`} x1="15%" y1="0%" x2="85%" y2="100%">
                  <stop offset="0%" stopColor={s.topColorLight} />
                  <stop offset="65%" stopColor={s.topColorDark} />
                  <stop offset="100%" stopColor={s.innerSideColor} />
                </linearGradient>
                <linearGradient id={`dom-side-${uid}-${s.key}`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={s.innerSideColor} />
                  <stop offset="100%" stopColor={s.sideColor} />
                </linearGradient>
              </React.Fragment>
            ))}
            <radialGradient id={`dom-shadow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#020617" stopOpacity="0.58" />
              <stop offset="72%" stopColor="#020617" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`dom-gloss-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
              <stop offset="45%" stopColor="rgba(255,255,255,0.06)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.14)" />
            </linearGradient>
          </defs>

          <ellipse
            cx={cx}
            cy={cy + depth + 16}
            rx={rx + 14}
            ry={ry * 0.72}
            fill={`url(#dom-shadow-${uid})`}
          />

          {/* 1. Back-Half Inner Bore Wall */}
          {computedSlices.map((s) => {
            const liftY = selectedKey === s.key ? -7 : 0;
            const segs = intersectAngleIntervals(s.startAngle, s.endAngle, -Math.PI, 0);
            return segs.map(([a, b], idx) => (
              <path
                key={`${s.key}-inner-${idx}`}
                d={buildCurvedWallPath(a, b, innerRx, innerRy, liftY)}
                fill={s.sideColor}
                opacity="0.96"
              />
            ));
          })}

          {/* 2. Front-Half Outer Extruded Side Wall */}
          {computedSlices.map((s) => {
            const liftY = selectedKey === s.key ? -7 : 0;
            const segs = intersectAngleIntervals(s.startAngle, s.endAngle, 0, Math.PI);
            return segs.map(([a, b], idx) => (
              <path
                key={`${s.key}-outer-${idx}`}
                d={buildCurvedWallPath(a, b, rx, ry, liftY)}
                fill={`url(#dom-side-${uid}-${s.key})`}
                stroke="rgba(2,6,23,0.22)"
                strokeWidth="0.6"
              />
            ));
          })}

          {/* 3. Sculpted Top Faces */}
          {computedSlices.map((s) => {
            const isSelected = selectedKey === s.key;
            const liftY = isSelected ? -7 : 0;
            const topPath = buildTopFacePath(s.startAngle, s.endAngle, liftY);
            const labelR = (rx + innerRx) * 0.52;
            const labelRy = (ry + innerRy) * 0.52;
            const lp = pt(s.midAngle, labelR, labelRy, liftY);
            const isWideSlice = s.percentage >= 15;

            return (
              <g
                key={`${s.key}-top`}
                onMouseEnter={() => setSelectedKey(s.key)}
                onMouseLeave={() => setSelectedKey(null)}
                onClick={() => setSelectedKey((prev) => (prev === s.key ? null : s.key))}
                className="cursor-pointer"
              >
                <path
                  d={topPath}
                  fill={`url(#dom-top-${uid}-${s.key})`}
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth={isSelected ? '1.8' : '0.9'}
                />
                <path d={topPath} fill={`url(#dom-gloss-${uid})`} pointerEvents="none" />
                {isWideSlice && (
                  <g pointerEvents="none">
                    <text
                      x={lp.x}
                      y={lp.y - 4}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      className="font-display font-bold"
                      style={{
                        fontSize: '12px',
                        textShadow: '0 1px 3px rgba(2,6,23,0.8)',
                      }}
                    >
                      {s.label}
                    </text>
                    <text
                      x={lp.x}
                      y={lp.y + 11}
                      textAnchor="middle"
                      fill="#F8FAFC"
                      className="font-mono-num font-semibold"
                      style={{
                        fontSize: '11px',
                        textShadow: '0 1px 3px rgba(2,6,23,0.8)',
                      }}
                    >
                      {s.percentage}%
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* 4. Non-overlapping external radial callouts for narrower slices (<15%) */}
          {computedSlices
            .filter((s) => s.percentage < 15 && s.percentage >= 1.5)
            .map((s, idx) => {
              const isSelected = selectedKey === s.key;
              const liftY = isSelected ? -7 : 0;
              const edgePt = pt(s.midAngle, rx + 2, ry + 2, liftY);
              const isLeft = Math.cos(s.midAngle) < 0;
              const outYOffset = Math.sin(s.midAngle) > 0.2 ? 14 + idx * 14 : -8 - idx * 8;
              const elbowPt = {
                x: isLeft ? Math.max(56, edgePt.x - 24) : Math.min(324, edgePt.x + 24),
                y: Math.max(22, Math.min(238, edgePt.y + outYOffset)),
              };
              const textX = isLeft ? elbowPt.x - 6 : elbowPt.x + 6;
              return (
                <g key={`${s.key}-callout`} pointerEvents="none">
                  <polyline
                    points={`${edgePt.x.toFixed(1)},${edgePt.y.toFixed(1)} ${elbowPt.x.toFixed(1)},${elbowPt.y.toFixed(1)}`}
                    fill="none"
                    stroke={s.topColorLight}
                    strokeWidth="1.3"
                    opacity="0.85"
                  />
                  <circle cx={edgePt.x} cy={edgePt.y} r="2.5" fill={s.topColorLight} />
                  <text
                    x={textX}
                    y={elbowPt.y - 2}
                    textAnchor={isLeft ? 'end' : 'start'}
                    className="fill-slate-800 dark:fill-slate-100 font-display font-bold"
                    style={{ fontSize: '11px' }}
                  >
                    {s.label}
                  </text>
                  <text
                    x={textX}
                    y={elbowPt.y + 11}
                    textAnchor={isLeft ? 'end' : 'start'}
                    fill={s.topColorLight}
                    className="font-mono-num font-semibold"
                    style={{ fontSize: '10.5px' }}
                  >
                    {s.percentage}%
                  </text>
                </g>
              );
            })}

          {/* Center Bore Readout */}
          <g pointerEvents="none">
            <text
              x={cx}
              y={cy - 1}
              textAnchor="middle"
              className="fill-slate-900 dark:fill-slate-100 font-display font-bold"
              style={{ fontSize: '12.5px' }}
            >
              {activeSlice ? activeSlice.label : slices[0]?.label ?? 'BTC'}
            </text>
            <text
              x={cx}
              y={cy + 15}
              textAnchor="middle"
              className="fill-slate-600 dark:fill-slate-300 font-mono-num font-semibold"
              style={{ fontSize: '11.5px' }}
            >
              {activeSlice
                ? `${activeSlice.percentage}%`
                : `${slices[0]?.percentage ?? 53.73}%`}
            </text>
          </g>
        </svg>
      </div>

      {/* Interactive Keyboard/Touch Legend Strip */}
      <div
        className={`grid gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80 ${
          computedSlices.length >= 4
            ? 'grid-cols-2 sm:grid-cols-4'
            : computedSlices.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2'
        }`}
      >
        {computedSlices.map((s) => {
          const isSelected = selectedKey === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setSelectedKey((prev) => (prev === s.key ? null : s.key))}
              className={`flex items-center justify-between sm:justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs transition-colors border whitespace-nowrap ${
                isSelected
                  ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white'
                  : 'border-transparent bg-slate-100/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
              }`}
              aria-pressed={isSelected}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${s.topColorLight}, ${s.topColorDark})`,
                  }}
                />
                <span className="font-semibold truncate">{s.label}</span>
              </span>
              <span className="font-mono-num text-[11px] opacity-85 shrink-0">
                {s.percentage}%
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Realistic 3D Depth-Extruded Market Cap & 24H Volume Interactive Ribbon Chart
 */
const GlobalDepthRibbonChart3D: React.FC<{
  headingPrefix: string;
  points: GlobalHistoryPoint[];
  timeframe: GlobalStatsTimeframe;
  onChangeTimeframe: (tf: GlobalStatsTimeframe) => void;
  showMarketCap: boolean;
  showVolume: boolean;
  onToggleMarketCap: () => void;
  onToggleVolume: () => void;
}> = ({
  headingPrefix,
  points,
  timeframe,
  onChangeTimeframe,
  showMarketCap,
  showVolume,
  onToggleMarketCap,
  onToggleVolume,
}) => {
  const uid = React.useId().replace(/:/g, '');
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  const safePoints = points.length >= 2 ? points : [];
  const firstCap = safePoints[0]?.marketCapUsd ?? 1;
  const lastCap = safePoints[safePoints.length - 1]?.marketCapUsd ?? 1;
  const periodDeltaPct = firstCap > 0 ? ((lastCap - firstCap) / firstCap) * 100 : 0;
  const isBearish = periodDeltaPct < 0;

  const mcapLineColor = isBearish ? '#FF453A' : '#10B981';
  const mcapExtrudeColor = isBearish ? '#991B1B' : '#065F46';
  const mcapFillTop = isBearish ? '#EF4444' : '#10B981';
  const volLineColor = '#38BDF8';
  const volExtrudeColor = '#0369A1';

  // Wide native aspect ratio so chart fills 1440px desktop edge-to-edge cleanly
  const W = 960;
  const H = 264;
  const padL = 10;
  const padR = 10;
  const padT = 22;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const caps = safePoints.map((p) => p.marketCapUsd);
  const vols = safePoints.map((p) => p.volume24hUsd);

  const minCapRaw = caps.length ? Math.min(...caps) : 0;
  const maxCapRaw = caps.length ? Math.max(...caps) : 1;
  const capSpan = Math.max(1, maxCapRaw - minCapRaw);
  const minCap = minCapRaw - capSpan * 0.14;
  const maxCap = maxCapRaw + capSpan * 0.14;

  const minVolRaw = vols.length ? Math.min(...vols) : 0;
  const maxVolRaw = vols.length ? Math.max(...vols) : 1;
  const volSpan = Math.max(1, maxVolRaw - minVolRaw);
  const minVol = Math.max(0, minVolRaw - volSpan * 0.18);
  const maxVol = maxVolRaw + volSpan * 0.18;

  const mapX = (idx: number) =>
    safePoints.length <= 1 ? padL : padL + (idx / (safePoints.length - 1)) * plotW;
  const mapCapY = (val: number) => padT + (1 - (val - minCap) / (maxCap - minCap)) * plotH;
  const mapVolY = (val: number) => padT + (1 - (val - minVol) / (maxVol - minVol)) * plotH;

  const capCoords = safePoints.map((p, idx) => ({ x: mapX(idx), y: mapCapY(p.marketCapUsd) }));
  const volCoords = safePoints.map((p, idx) => ({ x: mapX(idx), y: mapVolY(p.volume24hUsd) }));

  const capSpline = buildSmoothSplinePath(capCoords);
  const capExtrudeSpline = buildSmoothSplinePath(
    capCoords.map((p) => ({ x: p.x + 2, y: p.y + 5.5 }))
  );
  const capAreaPath =
    capCoords.length >= 2
      ? `${capSpline} L ${capCoords[capCoords.length - 1].x.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${capCoords[0].x.toFixed(2)} ${(padT + plotH).toFixed(2)} Z`
      : '';

  const volSpline = buildSmoothSplinePath(volCoords);
  const volExtrudeSpline = buildSmoothSplinePath(
    volCoords.map((p) => ({ x: p.x + 1.5, y: p.y + 4.5 }))
  );
  const volAreaPath =
    volCoords.length >= 2
      ? `${volSpline} L ${volCoords[volCoords.length - 1].x.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${volCoords[0].x.toFixed(2)} ${(padT + plotH).toFixed(2)} Z`
      : '';

  const yGridTicks = [0.06, 0.34, 0.62, 0.9].map((ratio) => {
    const y = padT + ratio * plotH;
    const val = showMarketCap
      ? maxCap - ratio * (maxCap - minCap)
      : maxVol - ratio * (maxVol - minVol);
    return { y, val };
  });

  const xTickIndices = React.useMemo(() => {
    if (safePoints.length <= 6) return safePoints.map((_, i) => i);
    const steps = 6;
    const idxs: number[] = [];
    for (let i = 0; i < steps; i += 1) {
      idxs.push(Math.round((i / (steps - 1)) * (safePoints.length - 1)));
    }
    return Array.from(new Set(idxs));
  }, [safePoints]);

  const handlePointerMove = (clientX: number) => {
    if (!svgRef.current || safePoints.length < 2) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * W;
    const ratio = Math.max(0, Math.min(1, (relX - padL) / plotW));
    const idx = Math.round(ratio * (safePoints.length - 1));
    setHoverIdx(idx);
  };

  const activePoint = hoverIdx !== null ? safePoints[hoverIdx] : null;
  const activeCapCoord = hoverIdx !== null ? capCoords[hoverIdx] : null;
  const activeVolCoord = hoverIdx !== null ? volCoords[hoverIdx] : null;

  return (
    <div
      className="relative rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-slate-700/70 bg-gradient-to-b from-white via-slate-50/90 to-slate-100/80 dark:from-[#0E1628] dark:via-[#0A101E] dark:to-[#070B14] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_16px_34px_-18px_rgba(15,23,42,0.28)] dark:shadow-[inset_0_1px_0_rgba(148,163,184,0.16),0_20px_38px_-18px_rgba(0,0,0,0.88)]"
      data-testid="global-history-3d-chart"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-display font-semibold text-slate-900 dark:text-slate-100">
            {timeframe} {headingPrefix} Trajectory
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={`font-mono-num font-semibold ${
              isBearish ? 'text-[#DC2626] dark:text-[#F87171]' : 'text-[#059669] dark:text-[#34D399]'
            }`}
          >
            {periodDeltaPct >= 0 ? '+' : ''}
            {periodDeltaPct.toFixed(2)}%
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num text-slate-600 dark:text-slate-300">
          {activePoint ? (
            <>
              <span className="text-slate-500 dark:text-slate-400">{activePoint.fullLabel}</span>
              {showMarketCap && (
                <span className="font-semibold text-slate-900 dark:text-white">
                  MCap: {formatCompactUsd(activePoint.marketCapUsd)}
                </span>
              )}
              {showVolume && (
                <span className="font-semibold text-sky-600 dark:text-sky-400">
                  Vol: {formatCompactUsd(activePoint.volume24hUsd)}
                </span>
              )}
            </>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              Hover or tap chart to inspect 3D points
            </span>
          )}
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-xl bg-slate-950/[0.025] dark:bg-black/25 border border-slate-200/70 dark:border-slate-800/70">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-[210px] sm:h-[260px] block touch-pan-y cursor-crosshair select-none"
          onMouseMove={(e) => handlePointerMove(e.clientX)}
          onMouseLeave={() => setHoverIdx(null)}
          onTouchStart={(e) => {
            if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
          }}
          role="img"
          aria-label={`3D ${headingPrefix} ${showMarketCap ? 'Market Cap' : ''} ${
            showVolume ? '24H Volume' : ''
          } chart over ${timeframe}`}
        >
          <defs>
            <linearGradient id={`mcap-curtain-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={mcapFillTop} stopOpacity="0.46" />
              <stop offset="52%" stopColor={mcapFillTop} stopOpacity="0.18" />
              <stop offset="100%" stopColor={mcapFillTop} stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={`vol-curtain-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={volLineColor} stopOpacity="0.34" />
              <stop offset="65%" stopColor={volLineColor} stopOpacity="0.1" />
              <stop offset="100%" stopColor={volLineColor} stopOpacity="0.01" />
            </linearGradient>
            <filter id={`line-glow-${uid}`} x="-10%" y="-25%" width="120%" height="160%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor={mcapLineColor} floodOpacity="0.45" />
            </filter>
            <filter id={`vol-glow-${uid}`} x="-10%" y="-25%" width="120%" height="160%">
              <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor={volLineColor} floodOpacity="0.4" />
            </filter>
          </defs>

          {/* Horizontal recessed gridlines */}
          {yGridTicks.map((tick, idx) => (
            <line
              key={`grid-${idx}`}
              x1={padL}
              y1={tick.y}
              x2={W - padR}
              y2={tick.y}
              stroke="currentColor"
              className="text-slate-300/70 dark:text-slate-700/60"
              strokeWidth="1"
            />
          ))}

          <line
            x1={padL}
            y1={padT + plotH}
            x2={W - padR}
            y2={padT + plotH}
            stroke="currentColor"
            className="text-slate-300 dark:text-slate-700"
            strokeWidth="1.2"
          />

          {/* 24H Volume 3D Volumetric Ribbon */}
          {showVolume && volAreaPath && (
            <g>
              <path d={volAreaPath} fill={`url(#vol-curtain-${uid})`} />
              <path
                d={volExtrudeSpline}
                fill="none"
                stroke={volExtrudeColor}
                strokeWidth="4.2"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d={volSpline}
                fill="none"
                stroke={volLineColor}
                strokeWidth="2.8"
                strokeLinecap="round"
                filter={`url(#vol-glow-${uid})`}
              />
            </g>
          )}

          {/* Market Cap 3D Volumetric Ribbon */}
          {showMarketCap && capAreaPath && (
            <g>
              <path d={capAreaPath} fill={`url(#mcap-curtain-${uid})`} />
              <path
                d={capExtrudeSpline}
                fill="none"
                stroke={mcapExtrudeColor}
                strokeWidth="5.2"
                strokeLinecap="round"
                opacity="0.82"
              />
              <path
                d={capSpline}
                fill="none"
                stroke={mcapLineColor}
                strokeWidth="3.2"
                strokeLinecap="round"
                filter={`url(#line-glow-${uid})`}
              />
              <path
                d={capSpline}
                fill="none"
                stroke="rgba(255,255,255,0.42)"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Y-Axis Labels rendered above curves with subtle halo for 100% legibility */}
          {yGridTicks.map((tick, idx) => (
            <text
              key={`ylabel-${idx}`}
              x={padL + 8}
              y={tick.y - 6}
              className="fill-slate-600 dark:fill-slate-300 stroke-white/85 dark:stroke-[#0A101E]/90 font-mono-num"
              style={{
                fontSize: '12.5px',
                paintOrder: 'stroke',
                strokeWidth: '4px',
                strokeLinejoin: 'round',
              }}
            >
              {formatAxisUsdLabel(tick.val)}
            </text>
          ))}

          {/* Interactive 3D Scrubber Beam */}
          {hoverIdx !== null && activeCapCoord && (
            <g pointerEvents="none">
              <line
                x1={activeCapCoord.x}
                y1={padT}
                x2={activeCapCoord.x}
                y2={padT + plotH}
                stroke="currentColor"
                className="text-slate-400/80 dark:text-slate-400/70"
                strokeDasharray="4 4"
                strokeWidth="1.2"
              />
              {showMarketCap && (
                <g>
                  <circle cx={activeCapCoord.x} cy={activeCapCoord.y} r="9" fill={mcapLineColor} opacity="0.24" />
                  <circle
                    cx={activeCapCoord.x}
                    cy={activeCapCoord.y}
                    r="5.5"
                    fill={mcapLineColor}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              )}
              {showVolume && activeVolCoord && (
                <g>
                  <circle cx={activeVolCoord.x} cy={activeVolCoord.y} r="8" fill={volLineColor} opacity="0.24" />
                  <circle
                    cx={activeVolCoord.x}
                    cy={activeVolCoord.y}
                    r="4.8"
                    fill={volLineColor}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              )}
            </g>
          )}

          {/* X-Axis Timestamps */}
          {xTickIndices.map((idx, pos) => {
            const ptItem = safePoints[idx];
            if (!ptItem) return null;
            const x = mapX(idx);
            const anchor = pos === 0 ? 'start' : pos === xTickIndices.length - 1 ? 'end' : 'middle';
            return (
              <text
                key={`${ptItem.timestampMs}-${idx}`}
                x={x}
                y={H - 10}
                textAnchor={anchor}
                className="fill-slate-500 dark:fill-slate-400 font-mono-num"
                style={{ fontSize: '12.5px' }}
              >
                {ptItem.label}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Timeframe Segmented Selector Bar */}
      <div
        role="tablist"
        aria-label="Global market chart timeframe"
        className="mt-4 grid grid-cols-6 gap-1 p-1 rounded-xl bg-slate-200/75 dark:bg-[#131C31] border border-slate-300/60 dark:border-slate-700/60"
      >
        {GLOBAL_STATS_TIMEFRAMES.map((tf) => {
          const active = timeframe === tf;
          return (
            <button
              key={tf}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setHoverIdx(null);
                onChangeTimeframe(tf);
              }}
              className={`h-9 rounded-lg text-xs font-mono-num font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#090F1D] text-slate-900 dark:text-white shadow-[0_2px_8px_rgba(15,23,42,0.14)] dark:shadow-[inset_0_1px_0_rgba(148,163,184,0.22),0_4px_12px_rgba(0,0,0,0.6)]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tf}
            </button>
          );
        })}
      </div>

      {/* Series Checkboxes */}
      <div className="mt-4 flex flex-wrap items-center gap-5">
        <button
          type="button"
          role="checkbox"
          aria-checked={showMarketCap}
          onClick={onToggleMarketCap}
          className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors min-h-[40px]"
        >
          <span
            className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
              showMarketCap
                ? isBearish
                  ? 'border-[#FF453A] bg-[#FF453A]/15 text-[#FF453A]'
                  : 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                : 'border-slate-400 dark:border-slate-500 bg-transparent text-transparent'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[2.8]" />
          </span>
          <span>Market Cap</span>
        </button>

        <button
          type="button"
          role="checkbox"
          aria-checked={showVolume}
          onClick={onToggleVolume}
          className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors min-h-[40px]"
        >
          <span
            className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
              showVolume
                ? 'border-sky-400 bg-sky-400/15 text-sky-500 dark:text-sky-400'
                : 'border-slate-400 dark:border-slate-500 bg-transparent text-transparent'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[2.8]" />
          </span>
          <span>24H Volume</span>
        </button>
      </div>
    </div>
  );
};

export const GlobalCryptoStats3D: React.FC<Props> = () => {
  const [globalStats, setGlobalStats] = React.useState<GlobalCryptoStatsPayload>(() =>
    buildFallbackGlobalCryptoStats()
  );
  const [assetSummaries, setAssetSummaries] = React.useState<AssetWiseSummaryRow[]>(() =>
    TRACKED_GLOBAL_ASSETS.map((a) => {
      const fb = buildFallbackAssetStats(a.symbol);
      return {
        symbol: fb.symbol,
        name: fb.name,
        rank: fb.rank,
        priceUsd: fb.priceUsd,
        change24hPct: fb.change24hPct,
        high24hUsd: fb.high24hUsd,
        low24hUsd: fb.low24hUsd,
        marketCapUsd: fb.marketCapUsd,
        volume24hUsd: fb.volume24hUsd,
        dominancePct: fb.dominancePct,
        sentimentScore: fb.sentiment.value,
        sentimentLabel: fb.sentiment.classification,
      };
    })
  );

  // 'GLOBAL' or an individual asset symbol ('BTC', 'ETH', 'SOL', etc.)
  const [selectedScope, setSelectedScope] = React.useState<string>('GLOBAL');
  const [assetStatsMap, setAssetStatsMap] = React.useState<Record<string, AssetWiseStatsPayload>>({});
  const [assetDonutMode, setAssetDonutMode] = React.useState<'dominance' | 'supply'>('dominance');

  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = React.useState<boolean>(false);
  const [timeframe, setTimeframe] = React.useState<GlobalStatsTimeframe>('24H');
  const [showMarketCap, setShowMarketCap] = React.useState<boolean>(true);
  const [showVolume, setShowVolume] = React.useState<boolean>(false);

  const loadGlobalStats = React.useCallback(async (force = false) => {
    if (force) setIsRefreshing(true);
    try {
      const res = await fetch(`/api/markets/global-stats${force ? '?force=1' : ''}`);
      if (!res.ok) return;
      const data = (await res.json()) as GlobalStatsApiResponse;
      if (data && Number.isFinite(data.globalMarketCapUsd) && Array.isArray(data.dominance)) {
        setGlobalStats(data);
        if (Array.isArray(data.assetSummaries) && data.assetSummaries.length > 0) {
          setAssetSummaries(data.assetSummaries);
        }
      }
    } catch {
      // Keep clean baseline snapshot when offline
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const loadAssetStats = React.useCallback(async (symbol: string, force = false) => {
    if (force) setIsRefreshing(true);
    try {
      const res = await fetch(
        `/api/markets/asset-stats?symbol=${encodeURIComponent(symbol)}${force ? '&force=1' : ''}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as AssetWiseStatsPayload;
      if (data && data.symbol && Number.isFinite(data.marketCapUsd)) {
        setAssetStatsMap((prev) => ({ ...prev, [data.symbol]: data }));
      }
    } catch {
      // Fallback handled seamlessly
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadGlobalStats(false);
  }, [loadGlobalStats]);

  React.useEffect(() => {
    if (selectedScope !== 'GLOBAL' && !assetStatsMap[selectedScope]) {
      void loadAssetStats(selectedScope, false);
    }
  }, [selectedScope, assetStatsMap, loadAssetStats]);

  const handleRefresh = () => {
    void loadGlobalStats(true);
    if (selectedScope !== 'GLOBAL') {
      void loadAssetStats(selectedScope, true);
    }
  };

  const handleToggleMarketCap = () => {
    setShowMarketCap((prev) => {
      if (prev && !showVolume) return prev;
      return !prev;
    });
  };

  const handleToggleVolume = () => {
    setShowVolume((prev) => {
      if (prev && !showMarketCap) return prev;
      return !prev;
    });
  };

  const isGlobal = selectedScope === 'GLOBAL';
  const activeAssetStats: AssetWiseStatsPayload | null = React.useMemo(() => {
    if (isGlobal) return null;
    if (assetStatsMap[selectedScope]) return assetStatsMap[selectedScope];
    return buildFallbackAssetStats(selectedScope, globalStats.globalMarketCapUsd);
  }, [isGlobal, selectedScope, assetStatsMap, globalStats.globalMarketCapUsd]);

  const displayedMcap = isGlobal
    ? globalStats.globalMarketCapUsd
    : activeAssetStats!.marketCapUsd;
  const displayedChangePct = isGlobal
    ? globalStats.marketCapChange24hPct
    : activeAssetStats!.change24hPct;
  const displayedVolume = isGlobal
    ? globalStats.totalVolume24hUsd
    : activeAssetStats!.volume24hUsd;
  const isNegative24h = displayedChangePct < 0;
  const volToMcapRatio =
    displayedMcap > 0 ? ((displayedVolume / displayedMcap) * 100).toFixed(2) : '0.00';

  const activeSeries = isGlobal
    ? globalStats.historyByTimeframe[timeframe] ?? globalStats.historyByTimeframe['24H']
    : activeAssetStats!.historyByTimeframe[timeframe] ?? activeAssetStats!.historyByTimeframe['24H'];

  const assetRangePct =
    activeAssetStats && activeAssetStats.high24hUsd > activeAssetStats.low24hUsd
      ? Math.max(
          4,
          Math.min(
            96,
            ((activeAssetStats.priceUsd - activeAssetStats.low24hUsd) /
              (activeAssetStats.high24hUsd - activeAssetStats.low24hUsd)) *
              100
          )
        )
      : 50;

  return (
    <section
      aria-label="Global and Asset-Wise Crypto Stats"
      data-testid="global-crypto-stats-3d"
      className="gem-sapphire-section rounded-2xl p-4 sm:p-6 space-y-4"
    >
      {/* Header + Scope Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isGlobal
              ? 'Global Stats'
              : `${activeAssetStats!.name} (${activeAssetStats!.symbol}) Stats`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isGlobal ? (
              <>
                <span>Global Crypto Market Cap</span>
                <span aria-hidden="true"> · </span>
                <span>Fear &amp; Greed Index</span>
                <span aria-hidden="true"> · </span>
                <span>{globalStats.activeCryptocurrencies.toLocaleString('en-US')} Active Coins</span>
              </>
            ) : (
              <>
                <span>Rank #{activeAssetStats!.rank}</span>
                <span aria-hidden="true"> · </span>
                <span>Live Price {formatAssetPriceUsd(activeAssetStats!.priceUsd)}</span>
                <span aria-hidden="true"> · </span>
                <span>Global Share {activeAssetStats!.dominancePct}%</span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:bg-slate-50 dark:hover:bg-[#182440] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing || isLoading ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Syncing…' : 'Refresh Stats'}</span>
        </button>
      </div>

      {/* Global + Asset-Wise Quick Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Global or asset-wise stats selector"
        data-testid="asset-wise-scope-tabs"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={isGlobal}
          onClick={() => setSelectedScope('GLOBAL')}
          className={`h-9 px-3.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 border ${
            isGlobal
              ? 'bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 border-slate-900 dark:border-amber-300 shadow-sm'
              : 'bg-white/80 dark:bg-[#0D1629] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500'
          }`}
        >
          Global Market
        </button>

        {TRACKED_GLOBAL_ASSETS.map((asset) => {
          const active = selectedScope === asset.symbol;
          const summary = assetSummaries.find((r) => r.symbol === asset.symbol);
          const up = (summary?.change24hPct ?? 0) >= 0;
          return (
            <button
              key={asset.symbol}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedScope(asset.symbol)}
              className={`h-9 px-3 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 border-slate-900 dark:border-sky-400 shadow-sm'
                  : 'bg-white/80 dark:bg-[#0D1629] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-slate-400 dark:hover:border-slate-500'
              }`}
            >
              <span>{asset.symbol}</span>
              {summary && (
                <span
                  className={`font-mono-num text-[11px] ${
                    active
                      ? 'opacity-90'
                      : up
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#DC2626] dark:text-[#F87171]'
                  }`}
                >
                  {up ? '+' : ''}
                  {summary.change24hPct.toFixed(1)}%
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Row 1: Sculpted 3D Beveled KPI Metric Plates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="rounded-2xl px-5 py-4 border border-slate-200/90 dark:border-slate-700/70 bg-gradient-to-b from-white via-slate-50/90 to-slate-100/80 dark:from-[#0F182D] dark:via-[#0B1222] dark:to-[#080D18] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_24px_-14px_rgba(15,23,42,0.24)] dark:shadow-[inset_0_1px_0_rgba(148,163,184,0.18),0_14px_28px_-14px_rgba(0,0,0,0.85)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isGlobal ? 'Global Market Cap' : `${activeAssetStats!.symbol} Market Cap`}
            </span>
            {!isGlobal && (
              <span className="text-xs font-mono-num font-semibold text-slate-700 dark:text-slate-200">
                {formatAssetPriceUsd(activeAssetStats!.priceUsd)}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
            <span
              className="font-mono-num text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
              data-testid="global-mcap-value"
            >
              {formatExactUsd(displayedMcap)}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono-num text-sm font-semibold ${
                isNegative24h
                  ? 'text-[#DC2626] dark:text-[#FF5A52]'
                  : 'text-[#059669] dark:text-[#34D399]'
              }`}
            >
              {isNegative24h ? (
                <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{Math.abs(displayedChangePct).toFixed(2)}%</span>
            </span>
          </div>
        </div>

        <div className="rounded-2xl px-5 py-4 border border-slate-200/90 dark:border-slate-700/70 bg-gradient-to-b from-white via-slate-50/90 to-slate-100/80 dark:from-[#0F182D] dark:via-[#0B1222] dark:to-[#080D18] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_12px_24px_-14px_rgba(15,23,42,0.24)] dark:shadow-[inset_0_1px_0_rgba(148,163,184,0.18),0_14px_28px_-14px_rgba(0,0,0,0.85)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isGlobal ? '24H Volume' : `${activeAssetStats!.symbol} 24H Volume`}
            </span>
            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              Vol/MCap {volToMcapRatio}%
            </span>
          </div>
          <div
            className="mt-1.5 font-mono-num text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
            data-testid="global-volume-value"
          >
            {formatExactUsd(displayedVolume)}
          </div>
          {!isGlobal && activeAssetStats && (
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mb-1">
                <span>24H Low {formatAssetPriceUsd(activeAssetStats.low24hUsd)}</span>
                <span>24H High {formatAssetPriceUsd(activeAssetStats.high24hUsd)}</span>
              </div>
              <div className="relative h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400"
                  style={{ width: `${assetRangePct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Realistic 3D Fear & Greed / Asset Sentiment Gauge + 3D Extruded Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <FearGreedGauge3D
          title={isGlobal ? 'Fear & Greed Index' : `${activeAssetStats!.symbol} Sentiment & Momentum`}
          subtitle={isGlobal ? '0–100 Scale' : `Rank #${activeAssetStats!.rank}`}
          data={isGlobal ? globalStats.fearGreed : activeAssetStats!.sentiment}
        />

        <MarketDominanceDonut3D
          title={
            isGlobal
              ? 'Market Dominance'
              : assetDonutMode === 'dominance'
                ? `${activeAssetStats!.symbol} Market Share`
                : `${activeAssetStats!.symbol} Supply Split`
          }
          slices={
            isGlobal
              ? globalStats.dominance
              : assetDonutMode === 'dominance'
                ? activeAssetStats!.dominanceSlices
                : activeAssetStats!.supplySlices
          }
          totalUsd={
            isGlobal || assetDonutMode === 'dominance'
              ? globalStats.globalMarketCapUsd
              : activeAssetStats!.marketCapUsd
          }
          headerRightControl={
            !isGlobal ? (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800/90 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAssetDonutMode('dominance')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                    assetDonutMode === 'dominance'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => setAssetDonutMode('supply')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                    assetDonutMode === 'supply'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Supply
                </button>
              </div>
            ) : undefined
          }
        />
      </div>

      {/* Row 3: Realistic 3D Depth-Extruded Market Cap & 24H Volume Chart */}
      <GlobalDepthRibbonChart3D
        headingPrefix={isGlobal ? 'Global' : activeAssetStats!.symbol}
        points={activeSeries}
        timeframe={timeframe}
        onChangeTimeframe={setTimeframe}
        showMarketCap={showMarketCap}
        showVolume={showVolume}
        onToggleMarketCap={handleToggleMarketCap}
        onToggleVolume={handleToggleVolume}
      />

      {/* Row 4: Asset-Wise Live Stats Comparison Strip (Click any asset to inspect in 3D above) */}
      <div
        className="rounded-2xl border border-slate-200/90 dark:border-slate-700/70 bg-gradient-to-b from-white via-slate-50/85 to-slate-100/70 dark:from-[#0D1527] dark:via-[#0A101E] dark:to-[#070B14] overflow-hidden"
        data-testid="asset-wise-stats-table"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-slate-800/80">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Asset-Wise Live Stats Breakdown
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Select any asset below to load its 3D gauge, dominance ring, and multi-timeframe chart above
            </p>
          </div>
          {!isGlobal && (
            <button
              type="button"
              onClick={() => setSelectedScope('GLOBAL')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              Back to Global View
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/70 dark:border-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 whitespace-nowrap">Asset</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Price</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">24H %</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Market Cap</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">24H Vol</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Dom %</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Sentiment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70 text-xs">
              {assetSummaries.map((row) => {
                const isSelected = selectedScope === row.symbol;
                const up = row.change24hPct >= 0;
                const sentColor = getSentimentAccentColor(row.sentimentLabel);
                return (
                  <tr
                    key={row.symbol}
                    onClick={() => setSelectedScope(row.symbol)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-sky-50/90 dark:bg-sky-500/15'
                        : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/45'
                    }`}
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedScope(row.symbol);
                        }}
                        className="text-left inline-flex items-center gap-2 font-semibold text-slate-900 dark:text-white"
                      >
                        <span className="font-mono-num text-[11px] text-slate-400 w-5">
                          #{row.rank}
                        </span>
                        <span>{row.symbol}</span>
                        <span className="font-normal text-slate-500 dark:text-slate-400 hidden sm:inline">
                          {row.name}
                        </span>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatAssetPriceUsd(row.priceUsd)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                        up
                          ? 'text-[#059669] dark:text-[#34D399]'
                          : 'text-[#DC2626] dark:text-[#FF5A52]'
                      }`}
                    >
                      {up ? '+' : ''}
                      {row.change24hPct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatCompactUsd(row.marketCapUsd)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatCompactUsd(row.volume24hUsd)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.dominancePct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num whitespace-nowrap">
                      <span className="font-bold" style={{ color: sentColor }}>
                        {row.sentimentScore}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 ml-1.5 hidden sm:inline">
                        {row.sentimentLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
