import React from 'react';
import * as d3 from 'd3';
import {
  Flame,
  GitCompareArrows,
  HeartHandshake,
  MessageSquareHeart,
  Plus,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset } from '../types';
import { ASSET_CLASS_LABELS, formatMoney } from '../utils/finance';
import {
  buildHistoricalComparisonDataset,
  pickDefaultComparisonPeers,
  type ComparisonHorizon,
} from '../utils/historicalComparison';
import { getSafeSvgPointerX } from '../utils/d3Pointer';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';

interface Props {
  asset: GlobalMarketAsset;
  allAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
}

const HORIZONS: { key: ComparisonHorizon; label: string }[] = [
  { key: '1Y', label: '1Y' },
  { key: '3Y', label: '3Y' },
  { key: '5Y', label: '5Y' },
  { key: 'MAX', label: 'MAX' },
];

export const HistoricalComparisonD3Chart: React.FC<Props> = ({
  asset,
  allAssets,
  baseCurrency,
}) => {
  const [horizon, setHorizon] = React.useState<ComparisonHorizon>('3Y');
  const [scaleMode, setScaleMode] = React.useState<'pct' | 'indexed'>('pct');
  const [showSocialHopeWave, setShowSocialHopeWave] = React.useState<boolean>(true);
  const [peerSymbols, setPeerSymbols] = React.useState<string[]>(() =>
    pickDefaultComparisonPeers(asset, allAssets, 2).map((p) => p.symbol)
  );
  const [addPeerSelect, setAddPeerSelect] = React.useState<string>('');
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const [containerWidth, setContainerWidth] = React.useState<number>(680);

  const chartHostRef = React.useRef<HTMLDivElement | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  // Reset smart default peers whenever the modal switches to a different primary asset
  React.useEffect(() => {
    setPeerSymbols(
      pickDefaultComparisonPeers(asset, allAssets, 2).map((p) => p.symbol)
    );
    setHoveredIdx(null);
    setAddPeerSelect('');
  }, [asset.symbol, allAssets]);

  // Measure responsive SVG width
  React.useEffect(() => {
    const el = chartHostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 240) setContainerWidth(w);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const selectedPeers = React.useMemo(
    () =>
      peerSymbols
        .map((sym) => allAssets.find((a) => a.symbol === sym))
        .filter(
          (a): a is GlobalMarketAsset =>
            Boolean(a) && a!.symbol !== asset.symbol && a!.price > 0
        ),
    [peerSymbols, allAssets, asset.symbol]
  );

  const availablePeersToAdd = React.useMemo(
    () =>
      allAssets.filter(
        (a) =>
          a.price > 0 &&
          a.symbol !== asset.symbol &&
          !peerSymbols.includes(a.symbol)
      ),
    [allAssets, asset.symbol, peerSymbols]
  );

  const dataset = React.useMemo(
    () => buildHistoricalComparisonDataset(asset, selectedPeers, horizon, baseCurrency),
    [asset, selectedPeers, horizon, baseCurrency]
  );

  const { sort: seriesSort, onSort: onSortSeries } = useTableSort<
    'asset' | 'return' | 'cagr' | 'drawdown' | 'price' | 'hope'
  >();

  const sortedSeries = React.useMemo(
    () =>
      sortTableRows(dataset.series, seriesSort, {
        asset: (s) => s.symbol,
        return: (s) => s.totalReturnPct,
        cagr: (s) => s.cagrPct,
        drawdown: (s) => s.maxDrawdownPct,
        price: (s) => s.currentPriceInBase,
        hope: (s) => s.social.hopeIndex,
      }),
    [dataset.series, seriesSort]
  );

  const primarySeries = dataset.series[0];
  const pointCount = primarySeries?.points.length ?? 0;
  const activeIdx =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < pointCount
      ? hoveredIdx
      : Math.max(0, pointCount - 1);

  const handleAddPeer = (symbol: string) => {
    if (!symbol) return;
    setPeerSymbols((prev) => {
      if (prev.includes(symbol)) return prev;
      if (prev.length >= 3) return [...prev.slice(1), symbol];
      return [...prev, symbol];
    });
    setAddPeerSelect('');
  };

  const handleRemovePeer = (symbol: string) => {
    setPeerSymbols((prev) => prev.filter((s) => s !== symbol));
  };

  // Render D3 multi-asset historical comparison + optional Social Hope wave
  React.useEffect(() => {
    const svgNode = svgRef.current;
    if (!svgNode || dataset.series.length === 0 || pointCount < 2) return;

    const svg = d3.select(svgNode);
    svg.selectAll('*').remove();

    const isDark =
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark');

    const height = 270;
    const width = Math.max(320, containerWidth);
    const margin = {
      top: 16,
      right: showSocialHopeWave ? 46 : 18,
      bottom: 30,
      left: 52,
    };
    const innerW = Math.max(120, width - margin.left - margin.right);
    const innerH = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleLinear()
      .domain([0, pointCount - 1])
      .range([0, innerW]);

    const allYValues = dataset.series.flatMap((s) =>
      s.points.map((p) => (scaleMode === 'pct' ? p.normalizedPct : p.indexedValue))
    );
    const minY = d3.min(allYValues) ?? 0;
    const maxY = d3.max(allYValues) ?? 100;
    const padY = Math.max(scaleMode === 'pct' ? 6 : 8, (maxY - minY) * 0.14);

    const yScale = d3
      .scaleLinear()
      .domain([minY - padY, maxY + padY])
      .range([innerH, 0]);

    const yHopeScale = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

    const gridColor = isDark ? '#1E293B' : '#E2E8F0';
    const axisTextColor = isDark ? '#94A3B8' : '#64748B';
    const baselineColor = isDark ? '#475569' : '#94A3B8';

    // Horizontal grid lines
    g.append('g')
      .attr('class', 'd3-grid')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(5)
          .tickSize(-innerW)
          .tickFormat(() => '')
      )
      .call((sel) => sel.select('.domain').remove())
      .call((sel) =>
        sel
          .selectAll('line')
          .attr('stroke', gridColor)
          .attr('stroke-dasharray', '3,3')
          .attr('stroke-opacity', 0.85)
      );

    // Zero / 100 starting baseline
    const baselineVal = scaleMode === 'pct' ? 0 : 100;
    if (baselineVal >= yScale.domain()[0] && baselineVal <= yScale.domain()[1]) {
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', yScale(baselineVal))
        .attr('y2', yScale(baselineVal))
        .attr('stroke', baselineColor)
        .attr('stroke-width', 1.1)
        .attr('stroke-dasharray', '4,4');
    }

    // Optional D3 Social Media Hope translucent area + dashed wave (Right Axis 0..100)
    if (showSocialHopeWave && primarySeries) {
      const defs = svg.append('defs');
      const hopeGrad = defs
        .append('linearGradient')
        .attr('id', `social-hope-grad-${asset.symbol.replace(/[^a-zA-Z0-9]/g, '')}`)
        .attr('x1', '0%')
        .attr('y1', '0%')
        .attr('x2', '0%')
        .attr('y2', '100%');
      hopeGrad
        .append('stop')
        .attr('offset', '0%')
        .attr('stop-color', '#EC4899')
        .attr('stop-opacity', isDark ? 0.22 : 0.16);
      hopeGrad
        .append('stop')
        .attr('offset', '100%')
        .attr('stop-color', '#EC4899')
        .attr('stop-opacity', 0.01);

      const hopeArea = d3
        .area<(typeof primarySeries.points)[number]>()
        .x((d) => xScale(d.index))
        .y0(innerH)
        .y1((d) => yHopeScale(d.socialHopeScore))
        .curve(d3.curveMonotoneX);

      const hopeLine = d3
        .line<(typeof primarySeries.points)[number]>()
        .x((d) => xScale(d.index))
        .y((d) => yHopeScale(d.socialHopeScore))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(primarySeries.points)
        .attr('fill', `url(#social-hope-grad-${asset.symbol.replace(/[^a-zA-Z0-9]/g, '')})`)
        .attr('d', hopeArea);

      g.append('path')
        .datum(primarySeries.points)
        .attr('fill', 'none')
        .attr('stroke', '#EC4899')
        .attr('stroke-width', 1.4)
        .attr('stroke-dasharray', '4,3')
        .attr('stroke-opacity', 0.85)
        .attr('d', hopeLine);

      // Right axis for Social Hope (0–100)
      g.append('g')
        .attr('transform', `translate(${innerW},0)`)
        .call(
          d3
            .axisRight(yHopeScale)
            .tickValues([0, 50, 100])
            .tickFormat((d) => `${Number(d)}`)
        )
        .call((sel) => sel.select('.domain').remove())
        .call((sel) => sel.selectAll('line').remove())
        .call((sel) =>
          sel
            .selectAll('text')
            .attr('fill', '#EC4899')
            .attr('font-size', '10px')
            .attr('font-family', 'var(--font-mono)')
        );
    }

    // Draw each selected asset's D3 performance curve
    const lineGen = d3
      .line<(typeof primarySeries.points)[number]>()
      .x((d) => xScale(d.index))
      .y((d) => yScale(scaleMode === 'pct' ? d.normalizedPct : d.indexedValue))
      .curve(d3.curveMonotoneX);

    // Subtle glow area under primary series
    if (primarySeries) {
      const defs = svg.select('defs').empty() ? svg.append('defs') : svg.select('defs');
      const primGradId = `primary-comp-grad-${asset.symbol.replace(/[^a-zA-Z0-9]/g, '')}`;
      const primGrad = defs
        .append('linearGradient')
        .attr('id', primGradId)
        .attr('x1', '0%')
        .attr('y1', '0%')
        .attr('x2', '0%')
        .attr('y2', '100%');
      primGrad
        .append('stop')
        .attr('offset', '0%')
        .attr('stop-color', primarySeries.color)
        .attr('stop-opacity', isDark ? 0.2 : 0.14);
      primGrad
        .append('stop')
        .attr('offset', '100%')
        .attr('stop-color', primarySeries.color)
        .attr('stop-opacity', 0);

      const primArea = d3
        .area<(typeof primarySeries.points)[number]>()
        .x((d) => xScale(d.index))
        .y0(innerH)
        .y1((d) => yScale(scaleMode === 'pct' ? d.normalizedPct : d.indexedValue))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(primarySeries.points)
        .attr('fill', `url(#${primGradId})`)
        .attr('d', primArea);
    }

    // Draw peer curves first, then primary curve on top
    const orderedForPaint = [...dataset.series].reverse();
    for (const s of orderedForPaint) {
      g.append('path')
        .datum(s.points)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', s.isPrimary ? 2.6 : 1.9)
        .attr('stroke-linejoin', 'round')
        .attr('stroke-linecap', 'round')
        .attr('d', lineGen);
    }

    // Left Y Axis (% return or indexed 100)
    g.append('g')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(5)
          .tickFormat((d) => {
            const num = Number(d);
            if (scaleMode === 'pct') {
              return `${num >= 0 ? '+' : ''}${Math.round(num)}%`;
            }
            return `${Math.round(num)}`;
          })
      )
      .call((sel) => sel.select('.domain').remove())
      .call((sel) => sel.selectAll('line').remove())
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', axisTextColor)
          .attr('font-size', '10px')
          .attr('font-family', 'var(--font-mono)')
      );

    // Bottom X Axis (clean evenly spaced date labels responsive to chart width)
    const maxTicksForWidth = Math.max(2, Math.floor(innerW / 76));
    const tickCount = Math.min(maxTicksForWidth, 6, pointCount);
    const tickIndices = Array.from({ length: tickCount }, (_, i) =>
      Math.round((i * (pointCount - 1)) / Math.max(1, tickCount - 1))
    );
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickValues(tickIndices)
          .tickFormat((d) => primarySeries.points[Math.round(Number(d))]?.dateLabel ?? '')
      )
      .call((sel) => sel.select('.domain').attr('stroke', gridColor))
      .call((sel) => sel.selectAll('line').remove())
      .call((sel) =>
        sel
          .selectAll('text')
          .attr('fill', axisTextColor)
          .attr('font-size', '10px')
          .attr('font-family', 'var(--font-mono)')
      );

    // Active Crosshair & Markers
    const activeX = xScale(activeIdx);
    g.append('line')
      .attr('x1', activeX)
      .attr('x2', activeX)
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', isDark ? '#F5C34B' : '#0F172A')
      .attr('stroke-opacity', 0.45)
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3');

    for (const s of dataset.series) {
      const pt = s.points[activeIdx];
      if (!pt) continue;
      const cy = yScale(scaleMode === 'pct' ? pt.normalizedPct : pt.indexedValue);
      g.append('circle')
        .attr('cx', activeX)
        .attr('cy', cy)
        .attr('r', s.isPrimary ? 5 : 4)
        .attr('fill', s.color)
        .attr('stroke', isDark ? '#0B1222' : '#FFFFFF')
        .attr('stroke-width', 1.8);
    }

    if (showSocialHopeWave && primarySeries?.points[activeIdx]) {
      const hopeCy = yHopeScale(primarySeries.points[activeIdx].socialHopeScore);
      g.append('circle')
        .attr('cx', activeX)
        .attr('cy', hopeCy)
        .attr('r', 3.5)
        .attr('fill', '#EC4899')
        .attr('stroke', isDark ? '#0B1222' : '#FFFFFF')
        .attr('stroke-width', 1.5);
    }

    // Transparent hover/touch overlay for smooth D3 bisection scrubbing
    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove touchstart touchmove', function (event: MouseEvent | TouchEvent) {
        const mx = getSafeSvgPointerX(event, this);
        if (mx === null) return;
        const idx = Math.round(xScale.invert(mx));
        const clamped = Math.max(0, Math.min(pointCount - 1, idx));
        setHoveredIdx(clamped);
      })
      .on('mouseleave', () => {
        setHoveredIdx(null);
      });
  }, [
    dataset,
    pointCount,
    containerWidth,
    scaleMode,
    showSocialHopeWave,
    activeIdx,
    primarySeries,
    asset.symbol,
  ]);

  const activePointDate = primarySeries?.points[activeIdx]?.dateLabel ?? '';
  const activeSocialHope = primarySeries?.points[activeIdx]?.socialHopeScore ?? 50;
  const primarySocial = primarySeries?.social;

  return (
    <section
      aria-label="D3 Multi-Asset Historical Performance Comparison and Social Hope Pulse"
      data-testid="asset-historical-comparison-d3"
      className="gem-sapphire-section rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Header + Horizon & Scale Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitCompareArrows className="w-4 h-4 text-amber-500 dark:text-[#F5D06F]" />
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Historical Performance Comparison (D3) &amp; Social Media Hope
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Compare long-term trends against peers across all categories and overlay community hope momentum
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#111A30] rounded-xl">
            {HORIZONS.map((h) => (
              <button
                key={h.key}
                type="button"
                data-testid={`d3-compare-horizon-${h.key}`}
                onClick={() => setHorizon(h.key)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                  horizon === h.key
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#111A30] rounded-xl">
            <button
              type="button"
              onClick={() => setScaleMode('pct')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                scaleMode === 'pct'
                  ? 'bg-white dark:bg-[#223050] text-slate-900 dark:text-[#FDE68A]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              % Return
            </button>
            <button
              type="button"
              onClick={() => setScaleMode('indexed')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                scaleMode === 'indexed'
                  ? 'bg-white dark:bg-[#223050] text-slate-900 dark:text-[#FDE68A]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Base 100
            </button>
          </div>

          <button
            type="button"
            data-testid="toggle-social-hope-wave"
            onClick={() => setShowSocialHopeWave((v) => !v)}
            className={`h-8 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
              showSocialHopeWave
                ? 'border-pink-500/50 bg-pink-500/15 text-pink-700 dark:text-pink-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            Social Hope Wave
          </button>
        </div>
      </div>

      {/* Selected Assets Bar + Add Comparison Peer Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          {dataset.series.map((s) => (
            <div
              key={s.symbol}
              data-testid={`compare-series-chip-${s.symbol}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/85 dark:bg-[#0B1222] border border-slate-200 dark:border-slate-700 text-xs"
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                {s.symbol}
              </span>
              <span
                className={`font-mono-num text-[11px] font-semibold ${
                  s.totalReturnPct >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {s.totalReturnPct >= 0 ? '+' : ''}
                {s.totalReturnPct.toFixed(1)}%
              </span>
              {!s.isPrimary && (
                <button
                  type="button"
                  onClick={() => handleRemovePeer(s.symbol)}
                  aria-label={`Remove ${s.symbol} from comparison`}
                  className="text-slate-400 hover:text-rose-500 ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            aria-label="Add asset to historical comparison"
            data-testid="d3-add-peer-select"
            value={addPeerSelect}
            onChange={(e) => handleAddPeer(e.target.value)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <option value="">Compare with asset ({peerSymbols.length}/3)...</option>
            {availablePeersToAdd.map((cand) => (
              <option key={cand.symbol} value={cand.symbol}>
                {cand.symbol} — {cand.name} ({ASSET_CLASS_LABELS[cand.assetClass]})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Live D3 Scrubber Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-[#0B1222]/90 border border-slate-200/80 dark:border-slate-800 text-xs">
        <span className="font-mono-num font-bold text-slate-900 dark:text-[#FDE68A]">
          {activePointDate} · {horizon} Window
        </span>
        <div className="flex flex-wrap items-center gap-3 font-mono-num">
          {dataset.series.map((s) => {
            const pt = s.points[activeIdx];
            if (!pt) return null;
            return (
              <span key={s.symbol} className="inline-flex items-center gap-1">
                <span
                  className="w-2 h-2 rounded-xs"
                  style={{ backgroundColor: s.color }}
                />
                <strong className="text-slate-900 dark:text-white">{s.symbol}</strong>
                <span
                  className={
                    pt.normalizedPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }
                >
                  {scaleMode === 'pct'
                    ? `${pt.normalizedPct >= 0 ? '+' : ''}${pt.normalizedPct.toFixed(1)}%`
                    : `${pt.indexedValue.toFixed(1)}`}
                </span>
              </span>
            );
          })}
          {showSocialHopeWave && (
            <span className="text-pink-600 dark:text-pink-400 font-semibold">
              Hope: {activeSocialHope}/100
            </span>
          )}
        </div>
      </div>

      {/* D3 Multi-Line SVG Canvas */}
      <div
        ref={chartHostRef}
        className="w-full rounded-xl bg-white/70 dark:bg-[#070C18] border border-slate-200/80 dark:border-slate-800 p-2 overflow-hidden"
      >
        <svg
          ref={svgRef}
          data-testid="d3-comparison-svg"
          role="img"
          aria-label={`D3 historical comparison chart for ${dataset.series
            .map((s) => s.symbol)
            .join(', ')} over ${horizon}`}
          className="w-full block select-none"
        />
      </div>

      {/* Side-by-Side Long-Term Performance Summary Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[540px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              <SortableTh label="Asset" sortKey="asset" sort={seriesSort} onSort={onSortSeries} defaultDir="asc" className="py-2 pr-2" />
              <SortableTh label={`${horizon} Return`} sortKey="return" sort={seriesSort} onSort={onSortSeries} align="right" className="py-2 px-2 text-right" />
              <SortableTh label="Est. CAGR" sortKey="cagr" sort={seriesSort} onSort={onSortSeries} align="right" className="py-2 px-2 text-right" />
              <SortableTh label="Max Drawdown" sortKey="drawdown" sort={seriesSort} onSort={onSortSeries} align="right" className="py-2 px-2 text-right" />
              <SortableTh label={`Current (${baseCurrency})`} sortKey="price" sort={seriesSort} onSort={onSortSeries} align="right" className="py-2 px-2 text-right" />
              <SortableTh label="Social Hope" sortKey="hope" sort={seriesSort} onSort={onSortSeries} align="right" className="py-2 pl-2 text-right" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono-num">
            {sortedSeries.map((s) => (
              <tr key={s.symbol}>
                <td className="py-2 pr-2 font-sans">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="font-bold text-slate-900 dark:text-white">
                      {s.symbol}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {s.assetClassLabel}
                    </span>
                  </div>
                </td>
                <td
                  className={`py-2 px-2 text-right font-bold ${
                    s.totalReturnPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {s.totalReturnPct >= 0 ? '+' : ''}
                  {s.totalReturnPct.toFixed(1)}%
                </td>
                <td className="py-2 px-2 text-right text-slate-800 dark:text-slate-200">
                  {s.cagrPct >= 0 ? '+' : ''}
                  {s.cagrPct.toFixed(1)}%/yr
                </td>
                <td className="py-2 px-2 text-right text-rose-700 dark:text-rose-400">
                  {s.maxDrawdownPct.toFixed(1)}%
                </td>
                <td className="py-2 px-2 text-right text-slate-900 dark:text-white font-semibold">
                  {formatMoney(s.currentPriceInBase, baseCurrency)}
                </td>
                <td className="py-2 pl-2 text-right">
                  <span className="font-bold text-pink-600 dark:text-pink-400">
                    {s.social.hopeIndex}/100
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Social Media Hope, Hype & Community Sentiment Panel */}
      {primarySocial && (
        <div
          data-testid="social-media-hope-panel"
          className="rounded-xl bg-white/85 dark:bg-[#0B1222]/90 border border-slate-200 dark:border-slate-800 p-4 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="w-4 h-4 text-pink-500 shrink-0" />
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Social Media Hope, Hype &amp; Community Pulse ({asset.symbol})
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Crowd Mood: <strong className="text-slate-900 dark:text-white">{primarySocial.crowdMood}</strong> ·{' '}
                  {primarySocial.socialVsTrendAlignment}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-amber-700 dark:text-[#F5D06F]">
              {primarySocial.hypeRiskFlag}
            </span>
          </div>

          {/* Hope vs Fear Bar + Hype Velocity */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-8 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono-num">
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  Community Hope: {primarySocial.hopeIndex}%
                </span>
                <span className="font-bold text-rose-700 dark:text-rose-400">
                  Fear / Doubt: {primarySocial.fearIndex}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                <div
                  style={{ width: `${primarySocial.hopeIndex}%` }}
                  className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-pink-400"
                />
                <div
                  style={{ width: `${primarySocial.fearIndex}%` }}
                  className="h-full bg-gradient-to-r from-rose-500 to-red-600"
                />
              </div>
            </div>

            <div className="md:col-span-4 flex items-center justify-between p-2.5 rounded-xl bg-slate-100/80 dark:bg-[#111A30] border border-slate-200/70 dark:border-slate-800 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                Hype Velocity
              </span>
              <span className="font-mono-num font-extrabold text-slate-900 dark:text-[#FDE68A]">
                {primarySocial.hypeVelocity} / 100
              </span>
            </div>
          </div>

          {/* 4-Channel Social Hope Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {primarySocial.channels.map((ch) => (
              <div
                key={ch.channel}
                className="p-3 rounded-xl bg-[#F7F8FA] dark:bg-[#10192E] border border-slate-200/80 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {ch.channel}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {ch.mentionSharePct}% share
                  </span>
                </div>
                <div className="flex items-baseline justify-between font-mono-num">
                  <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                    {ch.hopePct}% Hope
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      ch.trendDeltaPct >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {ch.trendDeltaPct >= 0 ? '+' : ''}
                    {ch.trendDeltaPct}% 7d
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${ch.hopePct}%` }}
                    className="h-full bg-gradient-to-r from-emerald-500 to-pink-400"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Trending Community Narratives */}
          <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Top Social Narratives Driving {asset.symbol} Hope &amp; Sentiment
            </p>
            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {primarySocial.trendingNarratives.map((theme) => (
                <li key={theme} className="flex items-start gap-2">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{theme}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};
