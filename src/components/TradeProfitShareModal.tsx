import React from 'react';
import {
  Check,
  Copy,
  Download,
  Share2,
  Trophy,
  X,
  TrendingUp,
} from 'lucide-react';
import type { BotPnlTradeRecord } from '../utils/botPnlAnalytics';
import {
  buildConsolidated24hShareText,
  buildIndividualTradeShareText,
  formatSharePrice,
  formatSignedPct,
  formatSignedUsd,
  getShareDisclaimer,
  getShareModeBadge,
  selectTopWinningTrades,
  type Consolidated24hShareData,
} from '../utils/tradeShareCard';

export interface TradeProfitShareModalProps {
  open: boolean;
  initialMode: 'individual' | 'consolidated_24h';
  botName: string;
  isPaper: boolean;
  trade?: BotPnlTradeRecord | null;
  consolidated: Consolidated24hShareData;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function renderShareCardCanvas(params: {
  mode: 'individual' | 'consolidated_24h';
  botName: string;
  isPaper: boolean;
  trade: BotPnlTradeRecord | null;
  consolidated: Consolidated24hShareData;
}): HTMLCanvasElement {
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const badgeText = getShareModeBadge(params.isPaper);
  const disclaimer = getShareDisclaimer(params.isPaper);

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#07111E');
  bg.addColorStop(0.5, '#0B1B2B');
  bg.addColorStop(1, '#082019');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle ambient radial glows
  const glow1 = ctx.createRadialGradient(180, 160, 20, 180, 160, 480);
  glow1.addColorStop(0, params.isPaper ? 'rgba(56, 189, 248, 0.16)' : 'rgba(16, 185, 129, 0.22)');
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, size, size);

  const glow2 = ctx.createRadialGradient(900, 920, 20, 900, 920, 500);
  glow2.addColorStop(0, 'rgba(217, 173, 74, 0.16)');
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, size, size);

  // Outer frame
  drawRoundedRect(ctx, 48, 48, size - 96, size - 96, 36);
  ctx.fillStyle = 'rgba(9, 17, 30, 0.72)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = params.isPaper ? 'rgba(56, 189, 248, 0.35)' : 'rgba(16, 185, 129, 0.42)';
  ctx.stroke();

  // Brand top row
  ctx.fillStyle = '#EAB308';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('SMART INVESTMENT · AI RESEARCH', 96, 122);

  // Honest mode badge
  ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 44;
  drawRoundedRect(ctx, size - 96 - badgeW, 88, badgeW, 46, 12);
  ctx.fillStyle = params.isPaper ? 'rgba(14, 165, 233, 0.18)' : 'rgba(16, 185, 129, 0.2)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = params.isPaper ? 'rgba(56, 189, 248, 0.6)' : 'rgba(52, 211, 153, 0.65)';
  ctx.stroke();
  ctx.fillStyle = params.isPaper ? '#7DD3FC' : '#6EE7B7';
  ctx.fillText(badgeText, size - 96 - badgeW + 22, 118);

  // Bot name subtitle
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(truncateText(ctx, params.botName, size - 192), 96, 176);

  // Divider line
  ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.fillRect(96, 206, size - 192, 1.5);

  if (params.mode === 'individual' && params.trade) {
    const t = params.trade;
    const isPos = t.netPnlUsdt >= 0;
    const lev = t.leverage > 1 ? `${t.leverage}x` : '1x Spot';

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('TOP INDIVIDUAL TRADE', 96, 276);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 74px system-ui, -apple-system, sans-serif';
    ctx.fillText(t.pair, 96, 364);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${t.side}  ·  ${lev}`, 96, 418);

    // Highlight profit box
    drawRoundedRect(ctx, 96, 466, size - 192, 210, 26);
    ctx.fillStyle = isPos ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isPos ? 'rgba(52, 211, 153, 0.45)' : 'rgba(251, 113, 133, 0.45)';
    ctx.stroke();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('NET REALIZED P&L', 136, 520);

    ctx.fillStyle = isPos ? '#34D399' : '#FB7185';
    ctx.font = 'bold 90px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatSignedUsd(t.netPnlUsdt), 136, 618);

    if (t.roiPct !== 0) {
      ctx.fillStyle = isPos ? '#6EE7B7' : '#FDA4AF';
      ctx.font = 'bold 32px system-ui, -apple-system, sans-serif';
      ctx.fillText(`ROI  ${formatSignedPct(t.roiPct)}`, 136, 660);
    }

    // Trade details grid
    const detailY = 724;
    const colW = (size - 192 - 24) / 2;

    drawRoundedRect(ctx, 96, detailY, colW, 132, 20);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 21px system-ui, -apple-system, sans-serif';
    ctx.fillText('ENTRY → EXIT', 128, detailY + 46);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      truncateText(ctx, `${formatSharePrice(t.entryPrice)} → ${formatSharePrice(t.exitPrice)}`, colW - 64),
      128,
      detailY + 96
    );

    drawRoundedRect(ctx, 96 + colW + 24, detailY, colW, 132, 20);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 21px system-ui, -apple-system, sans-serif';
    ctx.fillText('POSITION SIZE', 96 + colW + 56, detailY + 46);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(`$${t.orderUsdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 96 + colW + 56, detailY + 96);
  } else {
    const c = params.consolidated;
    const isPos = c.netPnl24hUsdt >= 0;
    const topTrades = selectTopWinningTrades(c.topTrades, 5);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('24-HOUR CONSOLIDATED PROFIT SUMMARY', 96, 268);

    ctx.fillStyle = isPos ? '#34D399' : '#FB7185';
    ctx.font = 'bold 88px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatSignedUsd(c.netPnl24hUsdt), 96, 360);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `Closed: ${c.totalClosed24h}   ·   Wins: ${c.wins24h}   ·   Win Rate: ${c.winRatePct.toFixed(1)}%`,
      96,
      408
    );

    // Top trades section
    ctx.fillStyle = '#EAB308';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(`TOP ${topTrades.length || 0} WINNING TRADES (LAST 24H)`, 96, 474);

    if (topTrades.length === 0) {
      drawRoundedRect(ctx, 96, 504, size - 192, 160, 22);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 28px system-ui, -apple-system, sans-serif';
      ctx.fillText('No closed winning trades in the last 24 hours.', 136, 594);
    } else {
      topTrades.forEach((t, idx) => {
        const rowY = 500 + idx * 78;
        drawRoundedRect(ctx, 96, rowY, size - 192, 64, 16);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
        ctx.stroke();

        ctx.fillStyle = '#EAB308';
        ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
        ctx.fillText(`#${idx + 1}`, 124, rowY + 41);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
        ctx.fillText(t.pair, 186, rowY + 41);

        const lev = t.leverage > 1 ? `${t.leverage}x` : 'Spot';
        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 22px system-ui, -apple-system, sans-serif';
        ctx.fillText(`${t.side} · ${lev}`, 390, rowY + 41);

        const profitStr = `${formatSignedUsd(t.netPnlUsdt)}  (${formatSignedPct(t.roiPct)})`;
        ctx.fillStyle = '#34D399';
        ctx.font = 'bold 25px system-ui, -apple-system, sans-serif';
        const pw = ctx.measureText(profitStr).width;
        ctx.fillText(profitStr, size - 124 - pw, rowY + 41);
      });
    }
  }

  // Footer disclaimer bar
  ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.fillRect(96, 916, size - 192, 1.5);

  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 23px system-ui, -apple-system, sans-serif';
  ctx.fillText(disclaimer, 96, 964);

  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  const sw = ctx.measureText(stamp).width;
  ctx.fillText(stamp, size - 96 - sw, 964);

  return canvas;
}

export const TradeProfitShareModal: React.FC<TradeProfitShareModalProps> = ({
  open,
  initialMode,
  botName,
  isPaper,
  trade = null,
  consolidated,
  onClose,
}) => {
  const [mode, setMode] = React.useState<'individual' | 'consolidated_24h'>(initialMode);
  const [selectedTrade, setSelectedTrade] = React.useState<BotPnlTradeRecord | null>(trade);
  const [copied, setCopied] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [busyPng, setBusyPng] = React.useState(false);

  const topTrades = React.useMemo(
    () => selectTopWinningTrades(consolidated.topTrades, 5),
    [consolidated.topTrades]
  );

  React.useEffect(() => {
    if (!open) return;
    setMode(initialMode === 'individual' && trade ? 'individual' : 'consolidated_24h');
    setSelectedTrade(trade || topTrades[0] || null);
    setCopied(false);
    setStatusMsg(null);
  }, [open, initialMode, trade, topTrades]);

  const activeTrade = selectedTrade || trade || topTrades[0] || null;
  const effectiveMode: 'individual' | 'consolidated_24h' =
    mode === 'individual' && activeTrade ? 'individual' : 'consolidated_24h';

  const shareText = React.useMemo(() => {
    if (effectiveMode === 'individual' && activeTrade) {
      return buildIndividualTradeShareText(activeTrade, botName, isPaper);
    }
    return buildConsolidated24hShareText({
      botName,
      isPaper,
      netPnl24hUsdt: consolidated.netPnl24hUsdt,
      wins24h: consolidated.wins24h,
      totalClosed24h: consolidated.totalClosed24h,
      winRatePct: consolidated.winRatePct,
      topTrades,
    });
  }, [effectiveMode, activeTrade, botName, isPaper, consolidated, topTrades]);

  if (!open) return null;

  const badgeText = getShareModeBadge(isPaper);
  const disclaimer = getShareDisclaimer(isPaper);

  const buildFileName = () => {
    const scope = isPaper ? 'paper' : 'real';
    if (effectiveMode === 'individual' && activeTrade) {
      const pairSlug = activeTrade.symbol.toLowerCase().replace(/[^a-z0-9]/g, '');
      return `smart-investment-${scope}-${pairSlug}-profit.png`;
    }
    return `smart-investment-${scope}-24h-top-trades.png`;
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setStatusMsg('Share text copied!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMsg('Clipboard access blocked. Please select and copy manually.');
    }
  };

  const handleDownloadPng = () => {
    setBusyPng(true);
    try {
      const canvas = renderShareCardCanvas({
        mode: effectiveMode,
        botName,
        isPaper,
        trade: activeTrade,
        consolidated,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = buildFileName();
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setStatusMsg('1080×1080 PNG card downloaded!');
    } catch {
      setStatusMsg('Could not generate PNG card on this browser.');
    } finally {
      setBusyPng(false);
    }
  };

  const handleNativeShare = async () => {
    const nav = navigator as Navigator & {
      share?: (data: ShareData) => Promise<void>;
      canShare?: (data: ShareData) => boolean;
    };
    if (typeof nav.share !== 'function') {
      await handleCopyText();
      return;
    }

    setBusyPng(true);
    try {
      const canvas = renderShareCardCanvas({
        mode: effectiveMode,
        botName,
        isPaper,
        trade: activeTrade,
        consolidated,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob) {
        const file = new File([blob], buildFileName(), { type: 'image/png' });
        const payloadWithFile: ShareData = {
          title: `${badgeText} · ${botName}`,
          text: shareText,
          files: [file],
        };
        if (typeof nav.canShare === 'function' && nav.canShare(payloadWithFile)) {
          await nav.share(payloadWithFile);
          setStatusMsg('Shared successfully!');
          return;
        }
      }
      await nav.share({
        title: `${badgeText} · ${botName}`,
        text: shareText,
      });
      setStatusMsg('Shared successfully!');
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        await handleCopyText();
      }
    } finally {
      setBusyPng(false);
    }
  };

  return (
    <div
      data-testid="trade-share-modal"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-700/80 bg-[#091220] text-slate-100 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <h3 className="text-sm font-extrabold text-white truncate">
              Share Winning Trades
            </h3>
          </div>
          <button
            type="button"
            data-testid="trade-share-close-btn"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-700/80 bg-slate-900 hover:bg-slate-800 inline-flex items-center justify-center text-slate-300"
            aria-label="Close share dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="px-4 pt-3 flex items-center gap-2">
          <button
            type="button"
            data-testid="trade-share-mode-24h"
            onClick={() => setMode('consolidated_24h')}
            className={`flex-1 h-9 rounded-xl text-xs font-bold border transition ${
              effectiveMode === 'consolidated_24h'
                ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200'
                : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            24h Top Trades ({topTrades.length})
          </button>
          <button
            type="button"
            disabled={!activeTrade}
            data-testid="trade-share-mode-individual"
            onClick={() => setMode('individual')}
            className={`flex-1 h-9 rounded-xl text-xs font-bold border transition disabled:opacity-40 ${
              effectiveMode === 'individual'
                ? 'bg-sky-600/25 border-sky-400/60 text-sky-200'
                : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            Individual Best Trade
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 space-y-3 overflow-y-auto">
          {/* Preview Card */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 bg-gradient-to-br ${
              isPaper
                ? 'from-[#071424] via-[#0B1C30] to-[#081F26] border-sky-500/35'
                : 'from-[#07161B] via-[#0B1F23] to-[#0A251B] border-emerald-500/40'
            }`}
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-700/60">
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold tracking-wider text-amber-400">
                  SMART INVESTMENT · AI RESEARCH
                </div>
                <div className="text-xs font-semibold text-slate-300 truncate mt-0.5">
                  {botName}
                </div>
              </div>
              <span
                className={`shrink-0 text-[10px] font-extrabold px-2 py-1 rounded-md border ${
                  isPaper
                    ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                    : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                }`}
              >
                {badgeText}
              </span>
            </div>

            {effectiveMode === 'individual' && activeTrade ? (
              <div className="pt-3 space-y-3">
                <div>
                  <div className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                    Top Individual Trade
                  </div>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <div className="text-2xl font-extrabold text-white">{activeTrade.pair}</div>
                    <div className="text-xs font-bold text-sky-300">
                      {activeTrade.side} · {activeTrade.leverage > 1 ? `${activeTrade.leverage}x` : '1x Spot'}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/35 p-3">
                  <div className="text-[10px] font-semibold text-slate-300 uppercase">
                    Net Realized Profit
                  </div>
                  <div className="text-3xl font-extrabold font-mono-num text-emerald-400 mt-0.5 flex items-center gap-1.5">
                    <TrendingUp className="w-6 h-6 shrink-0" />
                    <span>{formatSignedUsd(activeTrade.netPnlUsdt)}</span>
                  </div>
                  {activeTrade.roiPct !== 0 && (
                    <div className="text-xs font-bold font-mono-num text-emerald-300 mt-1">
                      ROI {formatSignedPct(activeTrade.roiPct)}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/60 p-2.5">
                    <div className="text-[10px] font-sans text-slate-400">Entry → Exit</div>
                    <div className="font-bold text-slate-100 mt-0.5 truncate">
                      {formatSharePrice(activeTrade.entryPrice)} → {formatSharePrice(activeTrade.exitPrice)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/60 p-2.5">
                    <div className="text-[10px] font-sans text-slate-400">Position Size</div>
                    <div className="font-bold text-slate-100 mt-0.5">
                      ${activeTrade.orderUsdt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-3 space-y-3">
                <div>
                  <div className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                    24-Hour Consolidated Profit Summary
                  </div>
                  <div
                    className={`text-3xl font-extrabold font-mono-num mt-0.5 ${
                      consolidated.netPnl24hUsdt >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatSignedUsd(consolidated.netPnl24hUsdt)}
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-300 mt-1">
                    Closed: {consolidated.totalClosed24h} · Wins: {consolidated.wins24h} ·{' '}
                    {consolidated.winRatePct.toFixed(1)}% Win Rate
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold tracking-wide text-amber-400 uppercase">
                    Top {topTrades.length} Winning Trades (Tap any to share individually)
                  </div>
                  {topTrades.length === 0 ? (
                    <div className="rounded-xl bg-slate-900/60 border border-slate-700/60 p-3 text-xs text-slate-400">
                      No closed winning trades in the last 24 hours.
                    </div>
                  ) : (
                    topTrades.map((t, idx) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTrade(t);
                          setMode('individual');
                        }}
                        className="w-full flex items-center justify-between gap-2 rounded-lg bg-slate-900/75 hover:bg-slate-800/80 border border-emerald-500/25 px-2.5 py-2 text-left transition"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-extrabold text-amber-400 w-5 shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{t.pair}</div>
                            <div className="text-[10px] text-slate-400">
                              {t.side} · {t.leverage > 1 ? `${t.leverage}x` : 'Spot'}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="text-xs font-extrabold text-emerald-400">
                            {formatSignedUsd(t.netPnlUsdt)}
                          </div>
                          {t.roiPct !== 0 && (
                            <div className="text-[10px] text-emerald-300">
                              {formatSignedPct(t.roiPct)}
                            </div>
                          )}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="mt-3 pt-2.5 border-t border-slate-700/60 text-[10px] font-semibold text-amber-300">
              {disclaimer}
            </div>
          </div>

          {/* Status feedback */}
          {statusMsg && (
            <div className="text-[11px] font-semibold text-emerald-300 text-center">
              {statusMsg}
            </div>
          )}

          {/* Action buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busyPng}
              data-testid="trade-share-download-png-btn"
              onClick={handleDownloadPng}
              className="h-10 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              disabled={busyPng}
              data-testid="trade-share-native-btn"
              onClick={() => void handleNativeShare()}
              className="h-10 px-3 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Now</span>
            </button>
            <button
              type="button"
              data-testid="trade-share-copy-btn"
              onClick={() => void handleCopyText()}
              className="h-10 px-3 rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Text'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
