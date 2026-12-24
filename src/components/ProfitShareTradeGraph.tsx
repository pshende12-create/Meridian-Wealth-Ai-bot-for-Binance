import React from 'react';
import {
  formatSharePrice,
  formatSignedProfitUsdt,
  type CumulativeProfitSeries,
  type TradePathSeries,
} from '../utils/profitShareEngine';

interface Props {
  activeView: 'trade_path' | 'profit_history';
  onChangeView: (view: 'trade_path' | 'profit_history') => void;
  tradePath: TradePathSeries;
  profitHistory: CumulativeProfitSeries;
  loadingKlines: boolean;
  isRealMoney: boolean;
}

export const ProfitShareTradeGraph: React.FC<Props> = ({
  activeView,
  onChangeView,
  tradePath,
  profitHistory,
  loadingKlines,
  isRealMoney,
}) => {
  const accentColor = isRealMoney ? '#FBBF24' : '#34D399';
  const accentFillTop = isRealMoney ? 'rgba(251, 191, 36, 0.28)' : 'rgba(52, 211, 153, 0.28)';
  const accentFillBottom = isRealMoney ? 'rgba(251, 191, 36, 0.0)' : 'rgba(52, 211, 153, 0.0)';

  const svgW = 560;
  const svgH = 148;
  const padL = 12;
  const padR = 12;
  const padT = 18;
  const padB = 22;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const renderTradePathSvg = () => {
    const pts = tradePath.points;
    if (pts.length < 2) {
      return (
        <div className="h-[132px] flex items-center justify-center text-[11px] text-slate-400">
          Price path unavailable for this trade
        </div>
      );
    }

    const minP = tradePath.minPrice;
    const maxP = tradePath.maxPrice;
    const span = maxP > minP ? maxP - minP : Math.max(minP * 0.01, 1e-8);
    const yPad = span * 0.14;
    const lo = minP - yPad;
    const hi = maxP + yPad;
    const mapX = (i: number) => padL + (i / (pts.length - 1)) * plotW;
    const mapY = (p: number) => padT + ((hi - p) / (hi - lo)) * plotH;

    const coords = pts.map((p, i) => ({ x: mapX(i), y: mapY(p.price), p }));
    const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
    const entryY = mapY(tradePath.entryPrice);
    const first = coords[0];
    const last = coords[coords.length - 1];

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        role="img"
        aria-label={`Trade price path from entry ${formatSharePrice(tradePath.entryPrice)} to exit ${formatSharePrice(tradePath.exitPrice)}`}
        className="w-full h-[138px] sm:h-[148px] block"
        data-testid="profit-share-trade-path-svg"
      >
        <defs>
          <linearGradient id={`ps-path-${isRealMoney ? 'real' : 'paper'}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentFillTop} />
            <stop offset="100%" stopColor={accentFillBottom} />
          </linearGradient>
        </defs>

        {/* Subtle horizontal guides */}
        <line x1={padL} y1={padT} x2={svgW - padR} y2={padT} stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
        <line x1={padL} y1={padT + plotH / 2} x2={svgW - padR} y2={padT + plotH / 2} stroke="rgba(148,163,184,0.10)" strokeWidth="1" />
        <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke="rgba(148,163,184,0.16)" strokeWidth="1" />

        {/* Dashed Entry baseline */}
        <line
          x1={padL}
          y1={entryY}
          x2={svgW - padR}
          y2={entryY}
          stroke="rgba(148,163,184,0.55)"
          strokeDasharray="4 4"
          strokeWidth="1.2"
        />

        {/* Shaded profit trajectory */}
        <path d={areaD} fill={`url(#ps-path-${isRealMoney ? 'real' : 'paper'})`} />
        <path d={lineD} fill="none" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

        {/* Entry Marker */}
        <circle cx={first.x} cy={first.y} r="5" fill="#07101F" stroke="#94A3B8" strokeWidth="2" />
        <text
          x={first.x + 8}
          y={Math.max(12, first.y - 8)}
          fill="#CBD5E1"
          fontSize="10"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          ENTRY {formatSharePrice(tradePath.entryPrice)}
        </text>

        {/* Exit Marker */}
        <circle cx={last.x} cy={last.y} r="8" fill={isRealMoney ? 'rgba(251,191,36,0.22)' : 'rgba(52,211,153,0.22)'} />
        <circle cx={last.x} cy={last.y} r="4.8" fill={accentColor} stroke="#07101F" strokeWidth="1.5" />
        <text
          x={last.x - 8}
          y={Math.min(svgH - 6, Math.max(12, last.y + (last.y < padT + plotH * 0.45 ? 16 : -9)))}
          fill={accentColor}
          fontSize="10"
          fontWeight="800"
          textAnchor="end"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          EXIT {formatSharePrice(tradePath.exitPrice)}
        </text>

        {/* Bottom Range Caption */}
        <text x={padL} y={svgH - 4} fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, SFMono-Regular, monospace">
          Low {formatSharePrice(minP)}
        </text>
        <text x={svgW - padR} y={svgH - 4} fill="#64748B" fontSize="9.5" textAnchor="end" fontFamily="ui-monospace, SFMono-Regular, monospace">
          High {formatSharePrice(maxP)}
        </text>
      </svg>
    );
  };

  const renderProfitHistorySvg = () => {
    const pts = profitHistory.points;
    if (pts.length === 0) {
      return (
        <div className="h-[132px] flex items-center justify-center text-[11px] text-slate-400">
          No closed trade history yet
        </div>
      );
    }

    const loVal = profitHistory.minY;
    const hiVal = profitHistory.maxY;
    const span = hiVal > loVal ? hiVal - loVal : Math.max(Math.abs(hiVal) * 0.2, 10);
    const yPad = span * 0.16;
    const lo = loVal - yPad;
    const hi = hiVal + yPad;

    const totalSteps = pts.length;
    const mapX = (idx: number) =>
      totalSteps === 1 ? padL + plotW : padL + (idx / totalSteps) * plotW;
    const mapY = (v: number) => padT + ((hi - v) / (hi - lo)) * plotH;

    // Anchor curve at (0, $0) before first closed trade
    const zeroY = mapY(0);
    const coords = [
      { x: padL, y: zeroY, isZero: true, p: null as (typeof pts)[number] | null },
      ...pts.map((p, i) => ({ x: mapX(i + 1), y: mapY(p.cumulativePnlUsdt), isZero: false, p })),
    ];

    const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${padL} ${zeroY.toFixed(1)} Z`;

    const positiveOverall = profitHistory.totalNetPnlUsdt >= 0;
    const strokeCol = positiveOverall ? accentColor : '#FB7185';

    return (
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        role="img"
        aria-label={`${profitHistory.scope === 'real' ? 'Real' : 'Paper'} cumulative profit history across ${profitHistory.totalTrades} trades totaling ${formatSignedProfitUsdt(profitHistory.totalNetPnlUsdt)}`}
        className="w-full h-[138px] sm:h-[148px] block"
        data-testid="profit-share-history-svg"
      >
        <defs>
          <linearGradient id={`ps-hist-${isRealMoney ? 'real' : 'paper'}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={positiveOverall ? accentFillTop : 'rgba(251,113,133,0.25)'} />
            <stop offset="100%" stopColor={accentFillBottom} />
          </linearGradient>
        </defs>

        {/* Zero baseline */}
        <line
          x1={padL}
          y1={zeroY}
          x2={svgW - padR}
          y2={zeroY}
          stroke="rgba(148,163,184,0.4)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <text x={padL + 2} y={Math.max(11, zeroY - 4)} fill="#64748B" fontSize="9" fontFamily="ui-monospace, SFMono-Regular, monospace">
          $0
        </text>

        <path d={areaD} fill={`url(#ps-hist-${isRealMoney ? 'real' : 'paper'})`} />
        <path d={lineD} fill="none" stroke={strokeCol} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />

        {coords.slice(1).map((c) => {
          const item = c.p;
          if (!item) return null;
          if (item.isFocus) {
            return (
              <g key={item.id}>
                <circle cx={c.x} cy={c.y} r="8" fill={isRealMoney ? 'rgba(251,191,36,0.26)' : 'rgba(52,211,153,0.26)'} />
                <circle cx={c.x} cy={c.y} r="4.5" fill={accentColor} stroke="#07101F" strokeWidth="1.5" />
              </g>
            );
          }
          if (pts.length > 35) return null;
          return (
            <circle
              key={item.id}
              cx={c.x}
              cy={c.y}
              r="2.4"
              fill={item.netPnlUsdt >= 0 ? '#34D399' : '#FB7185'}
            />
          );
        })}

        {/* Bottom Summary Labels */}
        <text x={padL} y={svgH - 4} fill="#64748B" fontSize="9.5" fontFamily="ui-monospace, SFMono-Regular, monospace">
          {profitHistory.totalTrades} closed · {profitHistory.winRatePct}% win rate
        </text>
        <text
          x={svgW - padR}
          y={svgH - 4}
          fill={positiveOverall ? accentColor : '#FB7185'}
          fontSize="10"
          fontWeight="800"
          textAnchor="end"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          Total {formatSignedProfitUsdt(profitHistory.totalNetPnlUsdt)}
        </text>
      </svg>
    );
  };

  return (
    <div className="rounded-lg bg-[#040913] border border-slate-800/90 p-2.5 sm:p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-slate-900 border border-slate-800">
          <button
            type="button"
            data-testid="profit-share-graph-tab-path"
            onClick={() => onChangeView('trade_path')}
            className={`px-2 py-1 rounded text-[10.5px] font-bold transition-colors ${
              activeView === 'trade_path'
                ? isRealMoney
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Trade Chart
          </button>
          <button
            type="button"
            data-testid="profit-share-graph-tab-history"
            onClick={() => onChangeView('profit_history')}
            className={`px-2 py-1 rounded text-[10.5px] font-bold transition-colors ${
              activeView === 'profit_history'
                ? isRealMoney
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Profit History ({profitHistory.totalTrades})
          </button>
        </div>

        <span className="text-[10px] font-mono-num text-slate-400">
          {activeView === 'trade_path'
            ? loadingKlines
              ? 'Loading Binance candles...'
              : tradePath.source === 'live_klines'
                ? `Live ${tradePath.interval} candles`
                : 'Entry → Exit verified span'
            : `${isRealMoney ? 'Real' : 'Paper'} cumulative P&L`}
        </span>
      </div>

      {activeView === 'trade_path' ? renderTradePathSvg() : renderProfitHistorySvg()}
    </div>
  );
};
