import React from 'react';
import * as d3 from 'd3';
import { Activity, AlertTriangle, Newspaper, TrendingDown, TrendingUp } from 'lucide-react';
import type { CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import {
  buildAssetSentimentSeries,
  getSentimentLabel,
  summarizeSentimentCorrelation,
  type SentimentPricePoint,
  type SentimentRange,
} from '../utils/sentiment';
import { BINANCE_REFERRAL_LINK } from '../utils/referral';
import { isBinanceTradeableAsset, resolveAssetTradingVenue } from '../utils/tradingVenue';
import { getSafeSvgPointerX } from '../utils/d3Pointer';

interface Props {
  assets: GlobalMarketAsset[];
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  onSelectAsset?: (asset: GlobalMarketAsset) => void;
}

const FEATURED_SYMBOLS = ['BTC', 'NVDA', 'RELIANCE.NS', 'TCS.NS', 'ETH', 'URA', 'ONDO'];

export const SentimentCorrelationChart: React.FC<Props> = ({
  assets,
  selectedSymbol,
  onSelectSymbol,
  baseCurrency,
  preferredCountry,
  onSelectAsset,
}) => {
  const [range, setRange] = React.useState<SentimentRange>('90D');
  const [showCatalysts, setShowCatalysts] = React.useState(true);
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);
  const [pinnedIndex, setPinnedIndex] = React.useState<number | null>(null);
  const [containerWidth, setContainerWidth] = React.useState<number>(760);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const uniqueId = React.useId().replace(/:/g, '');

  const asset = React.useMemo(
    () => assets.find((a) => a.symbol === selectedSymbol) ?? assets[0],
    [assets, selectedSymbol]
  );

  const series = React.useMemo(
    () => (asset ? buildAssetSentimentSeries(asset, range) : []),
    [asset, range]
  );

  const summary = React.useMemo(
    () => summarizeSentimentCorrelation(series),
    [series]
  );

  const catalysts = React.useMemo(
    () =>
      series
        .map((pt, idx) => ({ pt, idx }))
        .filter((item): item is { pt: SentimentPricePoint & { catalyst: NonNullable<SentimentPricePoint['catalyst']> }; idx: number } =>
          Boolean(item.pt.catalyst)
        ),
    [series]
  );

  // Reset pinned point when asset or timeframe changes
  React.useEffect(() => {
    setPinnedIndex(null);
    setActiveIndex(null);
  }, [selectedSymbol, range]);

  // Measure container responsively via ResizeObserver
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(300, Math.floor(el.getBoundingClientRect().width));
      setContainerWidth(next);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const inspectedIndex = activeIndex ?? pinnedIndex ?? (series.length > 0 ? series.length - 1 : null);
  const inspectedPoint = inspectedIndex !== null ? series[inspectedIndex] : null;

  // Render D3 chart cleanly whenever series, container width, toggles, or inspected point changes
  React.useEffect(() => {
    const svgNode = svgRef.current;
    if (!svgNode || !asset || series.length < 2) return;

    const isCompact = containerWidth < 520;
    const width = containerWidth;
    const height = isCompact ? 270 : 320;
    const margin = {
      top: 18,
      right: isCompact ? 54 : 74,
      bottom: 32,
      left: isCompact ? 38 : 48,
    };
    const innerWidth = Math.max(120, width - margin.left - margin.right);
    const innerHeight = Math.max(120, height - margin.top - margin.bottom);

    const svg = d3.select(svgNode);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

    const parsedDates = series.map((d) => new Date(d.timestamp));
    const xExtent = d3.extent(parsedDates) as [Date, Date];
    const xScale = d3.scaleTime().domain(xExtent).range([0, innerWidth]);

    const ySentiment = d3.scaleLinear().domain([-100, 100]).range([innerHeight, 0]);

    const priceExtent = d3.extent(series, (d) => d.price) as [number, number];
    const priceSpan = Math.max(priceExtent[1] - priceExtent[0], priceExtent[1] * 0.04 || 1);
    const yPrice = d3
      .scaleLinear()
      .domain([Math.max(0, priceExtent[0] - priceSpan * 0.14), priceExtent[1] + priceSpan * 0.14])
      .range([innerHeight, 0]);

    const yNewsVol = d3.scaleLinear().domain([0, 100]).range([0, innerHeight * 0.18]);

    // Defs for diverging sentiment clip paths (above 0 emerald, below 0 crimson)
    const defs = svg.append('defs');
    const zeroY = ySentiment(0);

    defs
      .append('clipPath')
      .attr('id', `pos-clip-${uniqueId}`)
      .append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', innerWidth)
      .attr('height', Math.max(0, zeroY));

    defs
      .append('clipPath')
      .attr('id', `neg-clip-${uniqueId}`)
      .append('rect')
      .attr('x', 0)
      .attr('y', zeroY)
      .attr('width', innerWidth)
      .attr('height', Math.max(0, innerHeight - zeroY));

    const root = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Horizontal reference grid lines aligned with sentiment scale
    const gridTicks = [-100, -50, 0, 50, 100];
    root
      .append('g')
      .selectAll('line')
      .data(gridTicks)
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => ySentiment(d))
      .attr('y2', (d) => ySentiment(d))
      .attr('stroke', (d) => (d === 0 ? '#CBD5E1' : '#F1F5F9'))
      .attr('stroke-width', (d) => (d === 0 ? 1.25 : 1))
      .attr('stroke-dasharray', (d) => (d === 0 ? '4,4' : 'none'));

    // Subtle news volume histogram along bottom edge
    const barW = Math.max(2, Math.min(8, (innerWidth / series.length) * 0.55));
    root
      .append('g')
      .attr('opacity', 0.35)
      .selectAll('rect')
      .data(series)
      .join('rect')
      .attr('x', (d) => xScale(new Date(d.timestamp)) - barW / 2)
      .attr('y', (d) => innerHeight - yNewsVol(d.newsVolume))
      .attr('width', barW)
      .attr('height', (d) => yNewsVol(d.newsVolume))
      .attr('rx', 1.5)
      .attr('fill', (d) =>
        d.catalyst
          ? d.catalyst.impact === 'bullish'
            ? '#0D6E4F'
            : d.catalyst.impact === 'bearish'
              ? '#B91C1C'
              : '#B45309'
          : '#CBD5E1'
      );

    // Diverging Sentiment Area Generator (baseline = 0)
    const sentimentArea = d3
      .area<SentimentPricePoint>()
      .x((d) => xScale(new Date(d.timestamp)))
      .y0(zeroY)
      .y1((d) => ySentiment(d.sentimentScore))
      .curve(d3.curveMonotoneX);

    root
      .append('path')
      .datum(series)
      .attr('clip-path', `url(#pos-clip-${uniqueId})`)
      .attr('fill', '#0D6E4F')
      .attr('fill-opacity', 0.16)
      .attr('d', sentimentArea);

    root
      .append('path')
      .datum(series)
      .attr('clip-path', `url(#neg-clip-${uniqueId})`)
      .attr('fill', '#B91C1C')
      .attr('fill-opacity', 0.13)
      .attr('d', sentimentArea);

    // Sentiment Trend Line (subtle emerald/crimson dashed stroke)
    const sentimentLine = d3
      .line<SentimentPricePoint>()
      .x((d) => xScale(new Date(d.timestamp)))
      .y((d) => ySentiment(d.sentimentScore))
      .curve(d3.curveMonotoneX);

    root
      .append('path')
      .datum(series)
      .attr('fill', 'none')
      .attr('stroke', '#0D6E4F')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '4,3')
      .attr('opacity', 0.85)
      .attr('d', sentimentLine);

    // Price Fluctuation Line (primary foreground stroke)
    const priceLine = d3
      .line<SentimentPricePoint>()
      .x((d) => xScale(new Date(d.timestamp)))
      .y((d) => yPrice(d.price))
      .curve(d3.curveMonotoneX);

    root
      .append('path')
      .datum(series)
      .attr('data-testid', 'd3-price-line')
      .attr('fill', 'none')
      .attr('stroke', '#0F172A')
      .attr('stroke-width', 2.25)
      .attr('d', priceLine);

    // Left Axis: Sentiment (-100 to +100)
    const leftAxis = d3
      .axisLeft(ySentiment)
      .tickValues([-100, -50, 0, 50, 100])
      .tickSize(0)
      .tickPadding(8)
      .tickFormat((d) => (Number(d) > 0 ? `+${d}` : String(d)));

    root
      .append('g')
      .call(leftAxis)
      .call((g) => g.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#64748B')
      .attr('font-size', '10.5px')
      .attr('font-family', 'IBM Plex Mono, ui-monospace, monospace');

    // Right Axis: Price
    const rightAxis = d3
      .axisRight(yPrice)
      .ticks(5)
      .tickSize(0)
      .tickPadding(8)
      .tickFormat((d) => {
        const val = Number(d);
        if (val >= 10000) return `${(val / 1000).toFixed(1)}k`;
        if (val >= 1000) return val.toLocaleString('en-US', { maximumFractionDigits: 0 });
        if (val < 5) return val.toFixed(2);
        return val.toFixed(0);
      });

    root
      .append('g')
      .attr('transform', `translate(${innerWidth},0)`)
      .call(rightAxis)
      .call((g) => g.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#334155')
      .attr('font-size', '10.5px')
      .attr('font-family', 'IBM Plex Mono, ui-monospace, monospace');

    // Bottom Axis: Time (responsive tick count prevents mobile label collisions)
    const responsiveTicks = Math.max(2, Math.min(isCompact ? 3 : 6, Math.floor(innerWidth / 68)));
    const xAxis = d3
      .axisBottom(xScale)
      .ticks(responsiveTicks)
      .tickSize(0)
      .tickPadding(10)
      .tickFormat((d) => {
        const dt = d as Date;
        return range === '1Y'
          ? d3.utcFormat("%b '%y")(dt)
          : d3.utcFormat('%b %d')(dt);
      });

    root
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .call((g) => g.select('.domain').attr('stroke', '#E2E8F0'))
      .selectAll('text')
      .attr('fill', '#64748B')
      .attr('font-size', '10.5px');

    // Axis micro-captions
    root
      .append('text')
      .attr('x', 0)
      .attr('y', -6)
      .attr('fill', '#0D6E4F')
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text(isCompact ? 'Sentiment' : 'Sentiment (-100..+100)');

    root
      .append('text')
      .attr('x', innerWidth)
      .attr('y', -6)
      .attr('text-anchor', 'end')
      .attr('fill', '#0F172A')
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text(`Price (${asset.currency})`);

    // Catalyst Nodes on Price Curve
    if (showCatalysts) {
      const catGroup = root.append('g').attr('data-testid', 'd3-catalyst-nodes');
      catGroup
        .selectAll('circle')
        .data(catalysts)
        .join('circle')
        .attr('cx', (d) => xScale(new Date(d.pt.timestamp)))
        .attr('cy', (d) => yPrice(d.pt.price))
        .attr('r', (d) => (d.idx === inspectedIndex ? 6.5 : 5))
        .attr('fill', (d) =>
          d.pt.catalyst.impact === 'bullish'
            ? '#0D6E4F'
            : d.pt.catalyst.impact === 'bearish'
              ? '#B91C1C'
              : '#B45309'
        )
        .attr('stroke', '#FFFFFF')
        .attr('stroke-width', 2)
        .style('cursor', 'pointer')
        .on('click', (_event, d) => {
          setPinnedIndex(d.idx);
        });
    }

    // Active / Inspected Crosshair & Focus Dots
    if (inspectedIndex !== null && series[inspectedIndex]) {
      const pt = series[inspectedIndex];
      const cx = xScale(new Date(pt.timestamp));
      const cyPrice = yPrice(pt.price);
      const cySent = ySentiment(pt.sentimentScore);

      root
        .append('line')
        .attr('x1', cx)
        .attr('x2', cx)
        .attr('y1', 0)
        .attr('y2', innerHeight)
        .attr('stroke', '#64748B')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '3,3');

      root
        .append('circle')
        .attr('cx', cx)
        .attr('cy', cySent)
        .attr('r', 4.5)
        .attr('fill', pt.sentimentScore >= 0 ? '#0D6E4F' : '#B91C1C')
        .attr('stroke', '#FFFFFF')
        .attr('stroke-width', 1.75);

      root
        .append('circle')
        .attr('cx', cx)
        .attr('cy', cyPrice)
        .attr('r', 5)
        .attr('fill', '#0F172A')
        .attr('stroke', '#FFFFFF')
        .attr('stroke-width', 2);
    }

    // Interactive pointer overlay for D3 bisector hover + click pin
    const bisectDate = d3.bisector<SentimentPricePoint, number>((d) => d.timestamp).center;

    root
      .append('rect')
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove touchstart touchmove', function (event: MouseEvent | TouchEvent) {
        const mx = getSafeSvgPointerX(event, this);
        if (mx === null) return;
        const hoveredTs = xScale.invert(mx).getTime();
        const idx = bisectDate(series, hoveredTs);
        setActiveIndex(Math.max(0, Math.min(series.length - 1, idx)));
      })
      .on('mouseleave', () => {
        setActiveIndex(null);
      })
      .on('click', function (event: MouseEvent) {
        const mx = getSafeSvgPointerX(event, this);
        if (mx === null) return;
        const clickedTs = xScale.invert(mx).getTime();
        const idx = bisectDate(series, clickedTs);
        setPinnedIndex(Math.max(0, Math.min(series.length - 1, idx)));
      });
  }, [asset, series, catalysts, containerWidth, showCatalysts, inspectedIndex, range, uniqueId]);

  if (!asset) return null;

  const quickList = FEATURED_SYMBOLS.map((sym) => assets.find((a) => a.symbol === sym)).filter(
    (a): a is GlobalMarketAsset => Boolean(a)
  );

  return (
    <section
      aria-label="News Sentiment vs Price Correlation"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#0D6E4F]" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              News-Driven Sentiment vs. Price Fluctuations (D3 Analytics)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Visualize how news sentiment swings correlate with {asset.name} ({asset.symbol}) price movements and spot hype-vs-price divergences
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="sentiment-asset-select" className="sr-only">
            Select asset for sentiment correlation chart
          </label>
          <select
            id="sentiment-asset-select"
            value={asset.symbol}
            onChange={(e) => onSelectSymbol(e.target.value)}
            className="h-9 max-w-full min-w-0 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30"
          >
            {assets.map((item) => (
              <option key={item.symbol} value={item.symbol}>
                {item.symbol} — {item.name} ({item.region})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(['30D', '90D', '1Y'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setRange(tf)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  range === tf
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCatalysts((prev) => !prev)}
            className={`h-9 px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
              showCatalysts
                ? 'border-[#0D6E4F]/30 bg-[#0D6E4F]/5 text-[#0D6E4F]'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {showCatalysts ? 'News Nodes: On' : 'News Nodes: Off'}
          </button>
        </div>
      </div>

      {/* Quick Asset Selector Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-3 border-b border-slate-100">
        <span className="text-[11px] font-medium text-slate-500 mr-1 shrink-0">
          Quick Inspect:
        </span>
        {quickList.map((item) => (
          <button
            key={item.symbol}
            type="button"
            onClick={() => onSelectSymbol(item.symbol)}
            className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold transition-colors whitespace-nowrap shrink-0 ${
              item.symbol === asset.symbol
                ? 'bg-[#0D6E4F] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {item.symbol}
          </button>
        ))}
      </div>

      {/* Correlation KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-b border-slate-100">
        <div>
          <p className="text-xs text-slate-500">Sentiment–Price Correlation (r)</p>
          <p
            data-testid="sentiment-correlation-r"
            className="text-lg font-bold font-mono-num text-slate-900 mt-0.5"
          >
            {summary.correlationR >= 0 ? `+${summary.correlationR.toFixed(2)}` : summary.correlationR.toFixed(2)}
          </p>
          <p className="text-xs text-[#0D6E4F] font-medium mt-0.5">
            {summary.regime} · Lag r={summary.leadLagR >= 0 ? `+${summary.leadLagR.toFixed(2)}` : summary.leadLagR.toFixed(2)}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Current News Sentiment</p>
          <p
            className={`text-lg font-bold font-mono-num mt-0.5 ${
              summary.latestSentiment >= 15
                ? 'text-[#15803D]'
                : summary.latestSentiment <= -15
                  ? 'text-[#B91C1C]'
                  : 'text-slate-900'
            }`}
          >
            {summary.latestSentiment > 0 ? `+${summary.latestSentiment}` : summary.latestSentiment} / 100
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            {summary.sentimentLabel} · Avg {summary.averageSentiment > 0 ? `+${summary.averageSentiment}` : summary.averageSentiment}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">{range} Price Move ({asset.symbol})</p>
          <p
            className={`text-lg font-bold font-mono-num mt-0.5 ${
              summary.periodReturnPct >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {summary.periodReturnPct >= 0 ? '+' : ''}
            {summary.periodReturnPct.toFixed(2)}%
          </p>
          <p className="text-xs text-slate-500 font-mono-num mt-0.5">
            Now {formatMoney(asset.price, asset.currency)}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500">Divergence Watch</p>
          <p
            className={`text-sm font-bold mt-1 ${
              summary.divergenceStatus === 'Hype Ahead of Price'
                ? 'text-[#B45309]'
                : summary.divergenceStatus === 'Fear Capitulation'
                  ? 'text-[#0D6E4F]'
                  : 'text-slate-900'
            }`}
          >
            {summary.divergenceStatus}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
            {summary.catalystCount} major catalysts tracked
          </p>
        </div>
      </div>

      {/* Live Inspected Point Readout Bar */}
      {inspectedPoint && (
        <div
          data-testid="sentiment-inspected-bar"
          className="mt-4 p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="font-mono-num font-bold text-slate-900">
              {inspectedPoint.date}
            </span>
            <span className="text-slate-600">
              Price:{' '}
              <strong className="font-mono-num text-slate-900">
                {formatMoney(inspectedPoint.price, asset.currency)}
              </strong>
              {asset.currency !== baseCurrency && (
                <span className="text-slate-500 ml-1">
                  (≈ {formatMoney(convertCurrency(inspectedPoint.price, asset.currency, baseCurrency), baseCurrency)})
                </span>
              )}
            </span>
            <span className="text-slate-600">
              Sentiment:{' '}
              <strong
                className={`font-mono-num ${
                  inspectedPoint.sentimentScore >= 15
                    ? 'text-[#15803D]'
                    : inspectedPoint.sentimentScore <= -15
                      ? 'text-[#B91C1C]'
                      : 'text-slate-900'
                }`}
              >
                {inspectedPoint.sentimentScore > 0
                  ? `+${inspectedPoint.sentimentScore}`
                  : inspectedPoint.sentimentScore}{' '}
                ({getSentimentLabel(inspectedPoint.sentimentScore)})
              </strong>
            </span>
            <span className="text-slate-600">
              News Velocity:{' '}
              <strong className="font-mono-num text-slate-900">
                {inspectedPoint.newsVolume}/100
              </strong>
            </span>
          </div>

          {isBinanceTradeableAsset(asset) ? (
            <a
              href={BINANCE_REFERRAL_LINK}
              target="_blank"
              rel="noopener noreferrer"
              data-external-browser="true"
              className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center whitespace-nowrap self-start md:self-auto"
            >
              Trade {asset.symbol} on Binance
            </a>
          ) : onSelectAsset ? (
            <button
              type="button"
              onClick={() => onSelectAsset(asset)}
              className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center whitespace-nowrap self-start md:self-auto"
            >
              Full Chart &amp; Brokers
            </button>
          ) : (
            <a
              href={resolveAssetTradingVenue(asset, preferredCountry).ctaUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center whitespace-nowrap self-start md:self-auto"
            >
              View {asset.symbol} Quote
            </a>
          )}
        </div>
      )}

      {/* D3 Dual-Axis Synchronized SVG Container */}
      <div ref={containerRef} className="mt-4 w-full overflow-hidden">
        <svg
          ref={svgRef}
          data-testid="d3-sentiment-svg"
          role="img"
          aria-label={`D3 news sentiment and price fluctuation correlation chart for ${asset.symbol}`}
          className="w-full block select-none"
        />
      </div>

      {/* Compact Legend + Divergence Advisory */}
      <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-slate-900 inline-block" />
            Price Curve
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#0D6E4F]/25 border border-[#0D6E4F] inline-block" />
            Bullish Sentiment
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#B91C1C]/20 border border-[#B91C1C] inline-block" />
            Bearish Sentiment
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B45309] inline-block" />
            Unverified / Warning Catalyst
          </span>
        </div>
        <span className="text-[11px] text-slate-500">
          Hover or click timeline to inspect exact day
        </span>
      </div>

      {summary.divergenceStatus !== 'Aligned' && (
        <div className="mt-4 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>{summary.divergenceStatus}:</strong> {summary.divergenceNote}
          </p>
        </div>
      )}

      {/* Key News Catalysts Timeline Cards (Click to Pin Date on D3 Chart) */}
      <div className="mt-5 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-1.5 mb-3">
          <Newspaper className="w-3.5 h-3.5 text-slate-500" />
          <h3 className="text-xs font-semibold text-slate-600">
            News Catalysts Driving {asset.symbol} Fluctuations (Click to Pin on Chart)
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {catalysts.map(({ pt, idx }) => {
            const isSelected = inspectedIndex === idx;
            return (
              <button
                key={`${pt.date}-${pt.catalyst.headline}`}
                type="button"
                onClick={() => setPinnedIndex(idx)}
                className={`text-left p-3.5 rounded-xl border transition-colors ${
                  isSelected
                    ? 'border-[#0D6E4F] bg-[#0D6E4F]/5'
                    : 'border-slate-200/90 bg-[#F7F8FA] hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono-num font-semibold text-slate-900">
                    {pt.date}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono-num font-semibold ${
                      pt.catalyst.priceReactionPct >= 0
                        ? 'text-[#15803D]'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {pt.catalyst.priceReactionPct >= 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {pt.catalyst.priceReactionPct >= 0 ? '+' : ''}
                    {pt.catalyst.priceReactionPct.toFixed(1)}%
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-900 mt-1.5 leading-snug">
                  {pt.catalyst.headline}
                </p>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  {pt.catalyst.summary}
                </p>
                <p className="text-[10px] font-medium text-slate-500 mt-2">
                  Source: {pt.catalyst.source} · Sentiment{' '}
                  {pt.sentimentScore > 0 ? `+${pt.sentimentScore}` : pt.sentimentScore}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
