import React from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  Send,
  Share2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { BotPnlTradeRecord } from '../utils/botPnlAnalytics';
import {
  buildCumulativeProfitSeries,
  buildProfitShareMessages,
  buildSocialShareUrls,
  buildTradePathSeries,
  computeTradePriceMovePct,
  formatSharePrice,
  formatSignedProfitUsdt,
  formatTradeDurationCompact,
  formatTradeTimestampCompact,
  type CumulativeProfitSeries,
  type ProfitShareLanguage,
  type ShareableProfitSnapshot,
  type TradeKlinePoint,
  type TradePathSeries,
} from '../utils/profitShareEngine';
import { detectRallySelectedTradeRemark } from '../utils/rallyHunterEngine';
import {
  buildPresentationPdfBytes,
  downloadPresentationPdf,
} from '../utils/presentationPdfGenerator';
import { ProfitShareTradeGraph } from './ProfitShareTradeGraph';

type ProfitSharePdfAttachment = 'none' | 'hinglish' | 'en';

interface Props {
  open: boolean;
  snapshot: ShareableProfitSnapshot | null;
  historyRecords?: readonly BotPnlTradeRecord[];
  onDismiss: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCanvasGraph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tradePath: TradePathSeries,
  profitHistory: CumulativeProfitSeries,
  activeView: 'trade_path' | 'profit_history',
  isRealMoney: boolean
) {
  const accent = isRealMoney ? '#FBBF24' : '#34D399';
  const fillTop = isRealMoney ? 'rgba(251, 191, 36, 0.28)' : 'rgba(52, 211, 153, 0.28)';

  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = '#040913';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.20)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const padX = 28;
  const padTop = 44;
  const padBot = 34;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px sans-serif';
  if (activeView === 'profit_history' && profitHistory.points.length >= 1) {
    ctx.fillText(
      `${isRealMoney ? 'REAL' : 'PAPER'} CUMULATIVE PROFIT HISTORY  ·  ${profitHistory.totalTrades} TRADES  ·  ${profitHistory.winRatePct}% WIN`,
      x + padX,
      y + 28
    );

    const pts = profitHistory.points;
    const loVal = profitHistory.minY;
    const hiVal = profitHistory.maxY;
    const span = hiVal > loVal ? hiVal - loVal : Math.max(Math.abs(hiVal) * 0.2, 10);
    const lo = loVal - span * 0.14;
    const hi = hiVal + span * 0.14;
    const mapX = (idx: number) =>
      pts.length === 1 ? x + padX + plotW : x + padX + (idx / pts.length) * plotW;
    const mapY = (v: number) => y + padTop + ((hi - v) / (hi - lo)) * plotH;
    const zeroY = mapY(0);

    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + padX, zeroY);
    ctx.lineTo(x + w - padX, zeroY);
    ctx.stroke();
    ctx.restore();

    const coords = [
      { cx: x + padX, cy: zeroY },
      ...pts.map((p, i) => ({ cx: mapX(i + 1), cy: mapY(p.cumulativePnlUsdt) })),
    ];

    const grad = ctx.createLinearGradient(0, y + padTop, 0, y + h - padBot);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, 'rgba(5,10,20,0)');
    ctx.beginPath();
    coords.forEach((c, i) => (i === 0 ? ctx.moveTo(c.cx, c.cy) : ctx.lineTo(c.cx, c.cy)));
    ctx.lineTo(coords[coords.length - 1].cx, zeroY);
    ctx.lineTo(coords[0].cx, zeroY);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    coords.forEach((c, i) => (i === 0 ? ctx.moveTo(c.cx, c.cy) : ctx.lineTo(c.cx, c.cy)));
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    const last = coords[coords.length - 1];
    ctx.beginPath();
    ctx.arc(last.cx, last.cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(
      `Total ${formatSignedProfitUsdt(profitHistory.totalNetPnlUsdt)}`,
      x + padX,
      y + h - 10
    );
    return;
  }

  // Default: Trade Price Path (Entry -> Exit)
  ctx.fillText(
    tradePath.source === 'live_klines'
      ? `LIVE BINANCE ${tradePath.interval.toUpperCase()} PRICE PATH  ·  ENTRY → EXIT`
      : 'VERIFIED ENTRY → EXIT PRICE SPAN',
    x + padX,
    y + 28
  );

  const pts = tradePath.points;
  if (pts.length >= 2) {
    const minP = tradePath.minPrice;
    const maxP = tradePath.maxPrice;
    const span = maxP > minP ? maxP - minP : Math.max(minP * 0.01, 1e-8);
    const lo = minP - span * 0.16;
    const hi = maxP + span * 0.16;
    const mapX = (i: number) => x + padX + (i / (pts.length - 1)) * plotW;
    const mapY = (p: number) => y + padTop + ((hi - p) / (hi - lo)) * plotH;
    const entryY = mapY(tradePath.entryPrice);

    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + padX, entryY);
    ctx.lineTo(x + w - padX, entryY);
    ctx.stroke();
    ctx.restore();

    const coords = pts.map((p, i) => ({ cx: mapX(i), cy: mapY(p.price) }));
    const grad = ctx.createLinearGradient(0, y + padTop, 0, y + h - padBot);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, 'rgba(5,10,20,0)');
    ctx.beginPath();
    coords.forEach((c, i) => (i === 0 ? ctx.moveTo(c.cx, c.cy) : ctx.lineTo(c.cx, c.cy)));
    ctx.lineTo(coords[coords.length - 1].cx, y + h - padBot);
    ctx.lineTo(coords[0].cx, y + h - padBot);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    coords.forEach((c, i) => (i === 0 ? ctx.moveTo(c.cx, c.cy) : ctx.lineTo(c.cx, c.cy)));
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    const first = coords[0];
    const last = coords[coords.length - 1];
    ctx.beginPath();
    ctx.arc(first.cx, first.cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#040913';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(last.cx, last.cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`ENTRY ${formatSharePrice(tradePath.entryPrice)}`, x + padX, y + h - 10);
    ctx.fillStyle = accent;
    const exitLabel = `EXIT ${formatSharePrice(tradePath.exitPrice)}`;
    const tw = ctx.measureText(exitLabel).width;
    ctx.fillText(exitLabel, x + w - padX - tw, y + h - 10);
  }
}

/**
 * Generates a crisp 1080x1920 (9:16) vertical Story / WhatsApp Status PNG card
 * containing the verified automated profit proof, live graph, exit reason,
 * full entry/exit/ROI/move/fee breakdown, Paper-first -> Real Bot message, and App Link.
 */
async function generateProfitStoryCardBlob(params: {
  snapshot: ShareableProfitSnapshot;
  appUrl: string;
  appHostLabel: string;
  language: ProfitShareLanguage;
  tradePath: TradePathSeries;
  profitHistory: CumulativeProfitSeries;
  graphView: 'trade_path' | 'profit_history';
}): Promise<Blob | null> {
  const { snapshot, appUrl, appHostLabel, language, tradePath, profitHistory, graphView } = params;
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const isReal = snapshot.isRealMoney;
  const accentHex = isReal ? '#FBBF24' : '#34D399';
  const heroStroke = isReal ? 'rgba(251, 191, 36, 0.50)' : 'rgba(16, 185, 129, 0.45)';
  const glowColor = isReal ? 'rgba(251, 191, 36, 0.20)' : 'rgba(16, 185, 129, 0.22)';

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#050A14');
  bgGrad.addColorStop(0.45, isReal ? '#171209' : '#091525');
  bgGrad.addColorStop(1, '#050C17');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glowGrad = ctx.createRadialGradient(540, 420, 60, 540, 420, 680);
  glowGrad.addColorStop(0, glowColor);
  glowGrad.addColorStop(0.55, 'rgba(16, 185, 129, 0.04)');
  glowGrad.addColorStop(1, 'rgba(5, 10, 20, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = 90; gx < width; gx += 180) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 160; gy < height; gy += 220) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Top Brand Lockup
  ctx.fillStyle = isReal ? '#F59E0B' : '#10B981';
  drawRoundedRect(ctx, 72, 74, 56, 56, 14);
  ctx.fill();
  ctx.fillStyle = '#050A14';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('SI', 86, 112);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('Smart Investment - AI Research', 148, 102);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 21px sans-serif';
  ctx.fillText(
    `${snapshot.botLabel}  ·  ${isReal ? 'Real Verified Profit' : 'Live-Price Paper Profit'}`,
    148,
    134
  );

  // Main Profit Hero Card with Graph & Complete Metrics
  drawRoundedRect(ctx, 64, 166, width - 128, 916, 34);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.strokeStyle = heroStroke;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.font = '700 23px sans-serif';
  ctx.fillText(
    isReal
      ? 'REAL BOT · VERIFIED PROFIT BOOKED'
      : 'PAPER BOT · PRACTICE PROFIT BOOKED',
    108,
    224
  );

  const profitText = formatSignedProfitUsdt(snapshot.netPnlUsdt);
  ctx.fillStyle = '#10B981';
  ctx.font = 'bold 110px monospace';
  ctx.fillText(profitText, 106, 336);

  const movePct = computeTradePriceMovePct(snapshot.entryPrice, snapshot.exitPrice, snapshot.side);
  const roiLabel = snapshot.roiPct > 0 ? `+${snapshot.roiPct.toFixed(2)}% ROI` : 'Net After Fees';
  const moveLabel = movePct !== null ? `  ·  ${movePct >= 0 ? '+' : ''}${movePct.toFixed(2)}% move` : '';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(
    `${snapshot.pair}  ·  ${snapshot.side} ${snapshot.leverage > 1 ? `${snapshot.leverage}x` : '1x'}  ·  ${roiLabel}${moveLabel}`,
    108,
    392
  );

  // Exit Reason line
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px sans-serif';
  const reasonLine = wrapCanvasText(ctx, `Exit Reason: ${snapshot.exitNote}`, width - 220)[0] || '';
  ctx.fillText(reasonLine, 108, 434);

  // Embedded Graph inside Story Card
  drawCanvasGraph(ctx, 104, 464, width - 208, 250, tradePath, profitHistory, graphView, isReal);

  // 8-Metric Proof Grid inside Hero Card
  const metrics = [
    {
      label: 'ENTRY PRICE',
      value: snapshot.entryPrice > 0 ? formatSharePrice(snapshot.entryPrice) : '—',
    },
    {
      label: 'EXIT PRICE',
      value: snapshot.exitPrice > 0 ? formatSharePrice(snapshot.exitPrice) : '—',
    },
    {
      label: 'PRICE MOVE %',
      value: movePct !== null ? `${movePct >= 0 ? '+' : ''}${movePct.toFixed(2)}%` : '—',
    },
    {
      label: 'ROI %',
      value: snapshot.roiPct > 0 ? `+${snapshot.roiPct.toFixed(2)}%` : '—',
    },
    {
      label: 'DURATION',
      value: snapshot.durationLabel,
    },
    {
      label: 'GROSS / FEES',
      value: `${formatSignedProfitUsdt(snapshot.grossPnlUsdt)} / ${snapshot.feeUsdt > 0 ? `-$${snapshot.feeUsdt.toFixed(snapshot.feeUsdt >= 0.1 ? 2 : 3)}` : '$0'}`,
    },
    {
      label: 'POSITION SIZE',
      value: snapshot.orderUsdt > 0 ? `$${snapshot.orderUsdt.toFixed(2)}` : '—',
    },
    {
      label: 'CLOSED TIME (IST)',
      value: formatTradeTimestampCompact(snapshot.closedAtIso),
    },
  ];

  const colW = (width - 216) / 2;
  metrics.forEach((m, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const mx = 108 + col * colW;
    const my = 758 + row * 78;
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 17px sans-serif';
    ctx.fillText(m.label, mx, my);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(m.value, mx, my + 32);
  });

  // 3-Pillar Value Block
  drawRoundedRect(ctx, 64, 1114, width - 128, 412, 32);
  ctx.fillStyle = 'rgba(11, 18, 33, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FBBF24';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(
    language === 'hinglish'
      ? 'Aap bhi FREE me try karke dekho:'
      : 'Start FREE — Verify Before Investing:',
    108,
    1174
  );

  const pillars =
    language === 'hinglish'
      ? [
          {
            num: '01',
            title: 'FREE Paper Trading Bot ($100–$10M virtual)',
            body: 'Live market me bina ₹1 risk ke bot ki accuracy khud verify karo.',
          },
          {
            num: '02',
            title: 'Sure Ho Jao Tab Real Auto-Bot',
            body: 'Break-Even, Peak Trailing Profit Lock aur 30% Safety Vault ke saath.',
          },
          {
            num: '03',
            title: 'Gems, Best Entries & Full Market Study',
            body: 'Multi-bagger research, top assets aur tax-ready P&L reports ek jagah.',
          },
        ]
      : [
          {
            num: '01',
            title: 'FREE Paper Trading Bot ($100–$10M virtual)',
            body: 'Verify live market accuracy with $0 real risk before committing capital.',
          },
          {
            num: '02',
            title: 'Real Auto-Bot When 100% Ready',
            body: 'Break-Even, Peak Trailing Profit Lock & 30% Safety Vault protection.',
          },
          {
            num: '03',
            title: 'Gems, Best Entries & Full Market Study',
            body: 'Multi-bagger research, top assets & tax-ready P&L reports in one place.',
          },
        ];

  pillars.forEach((p, idx) => {
    const py = 1236 + idx * 96;
    ctx.fillStyle = '#34D399';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(p.num, 108, py);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 27px sans-serif';
    ctx.fillText(p.title, 168, py);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 22px sans-serif';
    ctx.fillText(p.body, 168, py + 32);
  });

  // Bottom App Link CTA Box
  drawRoundedRect(ctx, 64, 1560, width - 128, 224, 30);
  const ctaGrad = ctx.createLinearGradient(64, 1560, width - 64, 1784);
  ctaGrad.addColorStop(0, isReal ? '#92400E' : '#065F46');
  ctaGrad.addColorStop(1, '#0F766E');
  ctx.fillStyle = ctaGrad;
  ctx.fill();

  ctx.fillStyle = '#ECFDF5';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(
    language === 'hinglish'
      ? 'Try FREE Now — Link Status / Bio Me:'
      : 'Try FREE Now — Visit App Link:',
    108,
    1624
  );

  ctx.fillStyle = '#FEF3C7';
  ctx.font = 'bold 28px monospace';
  const urlLines = wrapCanvasText(ctx, appUrl, width - 220);
  urlLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, 108, 1676 + idx * 38);
  });

  ctx.fillStyle = 'rgba(236, 253, 245, 0.85)';
  ctx.font = '500 21px sans-serif';
  ctx.fillText(
    `${appHostLabel}  ·  ${profitHistory.totalTrades > 0 ? `${profitHistory.totalTrades} trades · ${profitHistory.winRatePct}% win rate` : 'Paper & Real AI Trading Research'}`,
    108,
    1756
  );

  ctx.fillStyle = '#64748B';
  ctx.font = '400 19px sans-serif';
  ctx.fillText(
    'Trading involves market risk. Always test on Paper Simulator before trading real capital.',
    108,
    1852
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.95);
  });
}

export const ProfitShareCelebrationModal: React.FC<Props> = ({
  open,
  snapshot,
  historyRecords = [],
  onDismiss,
}) => {
  const [language, setLanguage] = React.useState<ProfitShareLanguage>('english');
  const [pdfAttachment, setPdfAttachment] = React.useState<ProfitSharePdfAttachment>('none');
  const [graphView, setGraphView] = React.useState<'trade_path' | 'profit_history'>('trade_path');
  const [klines, setKlines] = React.useState<TradeKlinePoint[]>([]);
  const [klineInterval, setKlineInterval] = React.useState<string>('5m');
  const [loadingKlines, setLoadingKlines] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<'caption' | 'link' | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const [sharing, setSharing] = React.useState(false);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [enrichedSnapshot, setEnrichedSnapshot] = React.useState<ShareableProfitSnapshot | null>(null);
  const [fetchingDetails, setFetchingDetails] = React.useState(false);

  const displaySnapshot =
    enrichedSnapshot && snapshot && enrichedSnapshot.id === snapshot.id
      ? enrichedSnapshot
      : snapshot;

  // Escape key dismissal
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onDismiss]);

  // Auto-enrich Real Futures income stubs with exact Binance /fapi/v1/userTrades fill details
  React.useEffect(() => {
    if (!open || !snapshot) {
      setEnrichedSnapshot(null);
      setFetchingDetails(false);
      return;
    }
    const needsEnrich =
      snapshot.isRealMoney &&
      snapshot.botType === 'futures' &&
      (snapshot.entryPrice <= 0 || snapshot.exitPrice <= 0 || snapshot.orderUsdt <= 0);

    if (!needsEnrich) {
      setEnrichedSnapshot(null);
      setFetchingDetails(false);
      return;
    }

    let cancelled = false;
    setFetchingDetails(true);
    const idTradeMatch = /bin-fut-trade-[A-Z0-9]+-(\d+)$/i.exec(snapshot.id);
    const tradeId = idTradeMatch?.[1] || '';
    const cleanSymbol = snapshot.pair.replace('/', '').toUpperCase();
    const closedAtMs = Date.parse(snapshot.closedAtIso) || snapshot.timestampMs || 0;
    const params = new URLSearchParams({
      symbol: cleanSymbol,
      recordId: snapshot.id,
      tradeId,
      closedAtMs: String(closedAtMs),
      leverage: String(snapshot.leverage || 1),
      grossPnl: String(snapshot.grossPnlUsdt || 0),
      fee: String(snapshot.feeUsdt || 0),
      netPnl: String(snapshot.netPnlUsdt || 0),
      side: snapshot.side,
    });

    fetch(`/api/binance-futures/trade-details?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            ok?: boolean;
            details?: {
              entryPrice: number;
              exitPrice: number;
              marginUsdt: number;
              notionalUsdt: number;
              side: 'LONG' | 'SHORT';
              feeUsdt: number;
              grossPnlUsdt: number;
              netPnlUsdt: number;
              roiPct: number;
              openedAtIso: string;
              closedAtIso: string;
            } | null;
          } | null
        ) => {
          if (cancelled || !json?.ok || !json.details) return;
          const d = json.details;
          const openedAtIso = d.openedAtIso || snapshot.openedAtIso;
          const closedAtIso = d.closedAtIso || snapshot.closedAtIso;
          const orderUsdt = d.marginUsdt > 0 ? d.marginUsdt : d.notionalUsdt;
          setEnrichedSnapshot({
            ...snapshot,
            side: d.side || snapshot.side,
            entryPrice: d.entryPrice > 0 ? d.entryPrice : snapshot.entryPrice,
            exitPrice: d.exitPrice > 0 ? d.exitPrice : snapshot.exitPrice,
            orderUsdt: orderUsdt > 0 ? orderUsdt : snapshot.orderUsdt,
            grossPnlUsdt: d.grossPnlUsdt !== 0 ? d.grossPnlUsdt : snapshot.grossPnlUsdt,
            feeUsdt: Math.max(snapshot.feeUsdt, d.feeUsdt || 0),
            netPnlUsdt: snapshot.netPnlUsdt > 0 ? snapshot.netPnlUsdt : d.netPnlUsdt,
            roiPct: d.roiPct > 0 ? d.roiPct : snapshot.roiPct,
            openedAtIso,
            closedAtIso,
            durationLabel: formatTradeDurationCompact(openedAtIso, closedAtIso),
          });
        }
      )
      .catch(() => {
        // Non-fatal: honest '—' fallback stays visible
      })
      .finally(() => {
        if (!cancelled) setFetchingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    snapshot?.id,
    snapshot?.isRealMoney,
    snapshot?.botType,
    snapshot?.pair,
    snapshot?.entryPrice,
    snapshot?.exitPrice,
    snapshot?.orderUsdt,
    snapshot?.closedAtIso,
    snapshot?.timestampMs,
    snapshot?.leverage,
    snapshot?.grossPnlUsdt,
    snapshot?.feeUsdt,
    snapshot?.netPnlUsdt,
    snapshot?.side,
  ]);

  // Fetch real Binance candles covering this trade window for the Trade Chart
  React.useEffect(() => {
    if (!open || !displaySnapshot || displaySnapshot.entryPrice <= 0) {
      setKlines([]);
      return;
    }
    let cancelled = false;
    const market = displaySnapshot.botType.includes('spot') ? 'spot' : 'futures';
    const startMs = Date.parse(displaySnapshot.openedAtIso) || displaySnapshot.timestampMs - 3600_000;
    const endMs = Math.max(
      startMs + 60_000,
      Date.parse(displaySnapshot.closedAtIso) || displaySnapshot.timestampMs
    );
    const cleanSymbol = displaySnapshot.pair.replace('/', '').toUpperCase();

    setLoadingKlines(true);
    fetch(
      `/api/binance-bot/trade-history-klines?symbol=${encodeURIComponent(cleanSymbol)}&market=${market}&startMs=${startMs}&endMs=${endMs}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; interval?: string; points?: TradeKlinePoint[] } | null) => {
        if (cancelled) return;
        if (json?.ok && Array.isArray(json.points) && json.points.length >= 2) {
          setKlines(json.points);
          setKlineInterval(json.interval || '5m');
        } else {
          setKlines([]);
        }
      })
      .catch(() => {
        if (!cancelled) setKlines([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingKlines(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    displaySnapshot?.id,
    displaySnapshot?.pair,
    displaySnapshot?.openedAtIso,
    displaySnapshot?.closedAtIso,
    displaySnapshot?.botType,
    displaySnapshot?.entryPrice,
    displaySnapshot?.timestampMs,
  ]);

  const tradePath = React.useMemo(
    () => (displaySnapshot ? buildTradePathSeries(displaySnapshot, klines, klineInterval) : null),
    [displaySnapshot, klines, klineInterval]
  );

  const profitHistory = React.useMemo(
    () =>
      displaySnapshot
        ? buildCumulativeProfitSeries(
            historyRecords,
            displaySnapshot.isRealMoney ? 'real' : 'paper',
            displaySnapshot.id,
            displaySnapshot
          )
        : null,
    [historyRecords, displaySnapshot]
  );

  // Strict guard: never render when closed, missing, or non-profitable
  if (!open || !displaySnapshot || displaySnapshot.netPnlUsdt <= 0 || !tradePath || !profitHistory) {
    return null;
  }

  const activeSnap = displaySnapshot;
  const isReal = activeSnap.isRealMoney;
  const priceMovePct = computeTradePriceMovePct(activeSnap.entryPrice, activeSnap.exitPrice, activeSnap.side);
  const rawOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://smart-investment-ai.app';
  const copyBundle = buildProfitShareMessages(activeSnap, rawOrigin);
  const baseCaption =
    language === 'hinglish' ? copyBundle.hinglishCaption : copyBundle.englishCaption;
  const pdfNoteSuffix =
    pdfAttachment === 'hinglish'
      ? '\n\n📄 Full App Presentation PDF (Hinglish + App & Binance QR Codes) attached!'
      : pdfAttachment === 'en'
        ? '\n\n📄 Full Institutional App Presentation PDF (English Pro + App & Binance QR Codes) attached!'
        : '';
  const activeCaption = `${baseCaption}${pdfNoteSuffix}`;
  const socialUrls = buildSocialShareUrls(activeCaption, copyBundle.appUrl);
  const rallyRemark = detectRallySelectedTradeRemark({
    rallySelected: activeSnap.rallySelected,
    selectionRemark: activeSnap.selectionRemark,
    note: activeSnap.exitNote,
    market: activeSnap.botType.includes('spot') ? 'spot' : 'futures',
    direction: activeSnap.side,
  });

  const handleBackdropDismiss = (
    e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>
  ) => {
    if (e.target === e.currentTarget) {
      onDismiss();
    }
  };

  const handleCopy = async (text: string, key: 'caption' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setStatusMsg(
        key === 'caption'
          ? 'Message + App Link copied! WhatsApp / Instagram / Status me paste kar do.'
          : 'App link copied!'
      );
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setStatusMsg('Copy unavailable in this browser — please select the text directly.');
    }
  };

  const handleDownloadStoryCard = async () => {
    setDownloading(true);
    setStatusMsg(null);
    try {
      const blob = await generateProfitStoryCardBlob({
        snapshot: activeSnap,
        appUrl: copyBundle.appUrl,
        appHostLabel: copyBundle.appHostLabel,
        language,
        tradePath,
        profitHistory,
        graphView,
      });
      if (!blob) {
        setStatusMsg('Could not generate story card PNG.');
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `Smart-Investment-${isReal ? 'Real' : 'Paper'}-Profit-${activeSnap.symbol}-${activeSnap.side}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
      setStatusMsg(
        '9:16 Story / Status Card (with graph & full details) saved!'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleSocialChannelClick = (channelName: string) => {
    if (pdfAttachment === 'none') return;
    void downloadPresentationPdf(pdfAttachment).then(({ filename }) => {
      setStatusMsg(
        `Opening ${channelName} + saved ${filename} so you can attach the Presentation PDF directly!`
      );
    });
  };

  const handleNativeShare = async () => {
    setSharing(true);
    setStatusMsg(null);
    try {
      const blob = await generateProfitStoryCardBlob({
        snapshot: activeSnap,
        appUrl: copyBundle.appUrl,
        appHostLabel: copyBundle.appHostLabel,
        language,
        tradePath,
        profitHistory,
        graphView,
      });

      let pdfFile: File | null = null;
      let pdfFilename: string | null = null;
      if (pdfAttachment !== 'none' && typeof File !== 'undefined') {
        const built = await buildPresentationPdfBytes(pdfAttachment);
        pdfFilename = built.filename;
        const pdfArrayBuffer = built.bytes.buffer.slice(
          built.bytes.byteOffset,
          built.bytes.byteOffset + built.bytes.byteLength
        ) as ArrayBuffer;
        pdfFile = new File([pdfArrayBuffer], built.filename, { type: 'application/pdf' });
      }

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const shareData: ShareData = {
          title: copyBundle.storyHeadline,
          text: activeCaption,
          url: copyBundle.appUrl,
        };
        const candidateFiles: File[] = [];
        if (blob && typeof File !== 'undefined') {
          candidateFiles.push(
            new File([blob], `Smart-Investment-Profit-${activeSnap.symbol}.png`, {
              type: 'image/png',
            })
          );
        }
        if (pdfFile) candidateFiles.push(pdfFile);

        if (candidateFiles.length > 0 && typeof navigator.canShare === 'function') {
          if (navigator.canShare({ files: candidateFiles })) {
            shareData.files = candidateFiles;
          } else if (pdfFile && navigator.canShare({ files: [pdfFile] })) {
            shareData.files = [pdfFile];
          } else if (candidateFiles[0] && navigator.canShare({ files: [candidateFiles[0]] })) {
            shareData.files = [candidateFiles[0]];
            if (pdfAttachment !== 'none') await downloadPresentationPdf(pdfAttachment);
          }
        }
        await navigator.share(shareData);
        setStatusMsg(
          pdfFilename ? `Shared profit details along with ${pdfFilename}!` : 'Shared successfully!'
        );
        return;
      }

      await navigator.clipboard?.writeText(activeCaption).catch(() => null);
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = `Smart-Investment-${isReal ? 'Real' : 'Paper'}-Profit-${activeSnap.symbol}-${activeSnap.side}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(objectUrl);
      }
      if (pdfAttachment !== 'none') {
        const { filename } = await downloadPresentationPdf(pdfAttachment);
        setStatusMsg(
          `Profit Story Card + ${filename} downloaded & caption + App Link copied!`
        );
      } else {
        setStatusMsg('Story card downloaded & caption + App Link copied to clipboard!');
      }
    } catch {
      // User cancelled native share sheet
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      data-testid={isReal ? 'profit-share-modal-backdrop-real' : 'profit-share-modal-backdrop-paper'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="profit-share-modal-title"
      onClick={handleBackdropDismiss}
      onTouchStart={handleBackdropDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
    >
      <div
        data-testid="profit-share-modal-card"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={`relative w-full max-w-2xl my-auto rounded-2xl border bg-white dark:bg-[#0B1221] shadow-2xl overflow-hidden ${
          isReal ? 'border-amber-500/50' : 'border-emerald-500/40'
        }`}
      >
        {/* Top Header with Quick Small Share Icons */}
        <div className="px-3.5 pt-3 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0 flex-1 basis-[200px]">
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] sm:text-xs text-slate-500 dark:text-slate-400">
                <span
                  className={`font-extrabold ${
                    isReal
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {isReal ? 'Real Bot · Verified Profit' : 'Paper Bot · Practice Profit'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeSnap.botLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num tabular-nums">
                  {fetchingDetails && activeSnap.durationLabel === 'Auto-Booked'
                    ? 'Loading…'
                    : activeSnap.durationLabel}
                </span>
              </div>
              <h2
                id="profit-share-modal-title"
                className="font-display text-sm sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight"
              >
                {isReal ? 'Share Verified Real Bot Win' : 'Share Paper Bot Win'}
              </h2>
            </div>

            {/* Compact Top Share Icon Strip + Close */}
            <div className="flex items-center gap-1.5 shrink-0 ml-auto" data-testid="profit-share-top-icons">
              <button
                type="button"
                onClick={() => void handleDownloadStoryCard()}
                disabled={downloading}
                title="Download PNG Card"
                aria-label="Download story PNG card"
                data-testid="profit-share-top-download-btn"
                className="h-8 w-8 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center disabled:opacity-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                disabled={sharing}
                title="Share Card + Link"
                aria-label="Share profit card"
                data-testid="profit-share-top-share-btn"
                className={`h-8 w-8 rounded-lg inline-flex items-center justify-center disabled:opacity-50 transition-colors ${
                  isReal
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
              <a
                href={socialUrls.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleSocialChannelClick('WhatsApp')}
                title="Share on WhatsApp"
                aria-label="Share on WhatsApp"
                className="h-8 w-8 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </a>
              <a
                href={socialUrls.telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleSocialChannelClick('Telegram')}
                title="Share on Telegram"
                aria-label="Share on Telegram"
                className="h-8 w-8 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => void handleCopy(activeCaption, 'caption')}
                title="Copy Caption + Link"
                aria-label="Copy share caption"
                className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center transition-colors"
              >
                {copiedKey === 'caption' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                data-testid="profit-share-modal-close-btn"
                onClick={onDismiss}
                aria-label="Close profit share popup"
                className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-3.5 sm:p-5 space-y-3 sm:space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Verified Profit Proof Showcase */}
          <div
            className={`rounded-xl bg-[#07101F] border p-3 sm:p-4 text-white space-y-3 ${
              isReal ? 'border-amber-500/40' : 'border-emerald-500/35'
            }`}
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p
                  className={`text-[11px] sm:text-xs font-semibold ${
                    isReal ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {activeSnap.pair} · {activeSnap.side}
                  {activeSnap.leverage > 1 ? ` ${activeSnap.leverage}x Isolated` : ' 1x Spot'}
                </p>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                  <span
                    data-testid="profit-share-amount"
                    className="font-mono-num tabular-nums text-2xl sm:text-4xl font-extrabold text-emerald-400"
                  >
                    {formatSignedProfitUsdt(activeSnap.netPnlUsdt)}
                  </span>
                  {activeSnap.roiPct > 0 && (
                    <span className="font-mono-num tabular-nums text-xs sm:text-base font-bold text-amber-300 inline-flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" />
                      +{activeSnap.roiPct.toFixed(2)}% ROI
                    </span>
                  )}
                  {priceMovePct !== null && (
                    <span className="font-mono-num tabular-nums text-[11px] sm:text-xs font-semibold text-slate-300">
                      ({priceMovePct >= 0 ? '+' : ''}
                      {priceMovePct.toFixed(2)}% price move)
                    </span>
                  )}
                </div>
              </div>

              <div className="text-left sm:text-right text-[11px] sm:text-xs">
                <p className="text-slate-400">Exit Reason</p>
                <p
                  data-testid="profit-share-exit-reason"
                  className="font-semibold text-white"
                >
                  {activeSnap.exitNote}
                </p>
                {rallyRemark.isRallySelected && (
                  <p className="text-[11px] font-bold text-amber-300 mt-0.5">
                    {rallyRemark.remarkLine}
                  </p>
                )}
              </div>
            </div>

            {/* Interactive Trade Chart & Profit History Graph */}
            <ProfitShareTradeGraph
              activeView={graphView}
              onChangeView={setGraphView}
              tradePath={tradePath}
              profitHistory={profitHistory}
              loadingKlines={loadingKlines || fetchingDetails}
              isRealMoney={isReal}
            />

            {/* Full Verified Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2.5 border-t border-slate-800 text-[11px] sm:text-xs">
              <div>
                <p className="text-slate-400">Entry Price</p>
                <p className="font-mono-num tabular-nums font-bold text-white">
                  {activeSnap.entryPrice > 0
                    ? formatSharePrice(activeSnap.entryPrice)
                    : fetchingDetails
                      ? 'Loading…'
                      : '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Exit Price</p>
                <p className="font-mono-num tabular-nums font-bold text-white">
                  {activeSnap.exitPrice > 0
                    ? formatSharePrice(activeSnap.exitPrice)
                    : fetchingDetails
                      ? 'Loading…'
                      : '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Gross / Fees</p>
                <p className="font-mono-num tabular-nums font-bold text-white">
                  {formatSignedProfitUsdt(activeSnap.grossPnlUsdt)}
                  <span className="text-slate-400 font-normal">
                    {' '}
                    /{' '}
                    {activeSnap.feeUsdt > 0
                      ? `-$${activeSnap.feeUsdt.toFixed(activeSnap.feeUsdt >= 0.1 ? 2 : 3)}`
                      : '$0'}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-slate-400">Position Size</p>
                <p className="font-mono-num tabular-nums font-bold text-white">
                  {activeSnap.orderUsdt > 0
                    ? `$${activeSnap.orderUsdt.toFixed(2)}`
                    : fetchingDetails
                      ? 'Loading…'
                      : '—'}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Opened → Closed (IST)</p>
                <p className="font-mono-num tabular-nums font-semibold text-slate-200">
                  {formatTradeTimestampCompact(activeSnap.openedAtIso)} →{' '}
                  {formatTradeTimestampCompact(activeSnap.closedAtIso)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Duration</p>
                <p className="font-mono-num tabular-nums font-bold text-white">
                  {fetchingDetails && activeSnap.durationLabel === 'Auto-Booked'
                    ? 'Loading…'
                    : activeSnap.durationLabel}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{isReal ? 'Real' : 'Paper'} History</p>
                <p className="font-mono-num tabular-nums font-bold text-emerald-300">
                  {profitHistory.totalTrades} trades · {profitHistory.winRatePct}% win
                </p>
              </div>
              <div>
                <p className="text-slate-400">App Link</p>
                <p className="font-mono-num font-bold text-amber-300 truncate">
                  {copyBundle.appHostLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Ready-to-Share Caption Selector */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">
                Ready-to-Share Message (WhatsApp Status · Insta Story · Telegram · X)
              </p>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#070C18] border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  data-testid="profit-share-lang-hinglish"
                  onClick={() => setLanguage('hinglish')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    language === 'hinglish'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Hinglish
                </button>
                <button
                  type="button"
                  data-testid="profit-share-lang-english"
                  onClick={() => setLanguage('english')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    language === 'english'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <div
              data-testid="profit-share-caption-preview"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070D1A] p-3 text-[11.5px] sm:text-[13px] text-slate-700 dark:text-slate-200 whitespace-pre-line leading-snug sm:leading-relaxed"
            >
              {activeCaption}
            </div>
          </div>

          {/* Presentation PDF Attachment Question Prompt */}
          <div
            data-testid="profit-share-pdf-prompt"
            className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2"
          >
            <div className="flex items-start gap-2">
              <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
                  {language === 'hinglish'
                    ? 'Kya profit details ke saath App Presentation PDF bhi send karna hai?'
                    : 'Would you like to send the App Presentation PDF along with your profit details?'}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                  {language === 'hinglish'
                    ? 'PDF me App Download Link, Binance Referral Code, QR Codes aur Brand Watermark shamil hai.'
                    : 'Includes App Download Link, Binance Referral Code, scannable QR Codes & brand watermark.'}
                </p>
              </div>
            </div>

            <div
              role="radiogroup"
              aria-label="Include Presentation PDF with profit share"
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <button
                type="button"
                role="radio"
                aria-checked={pdfAttachment === 'none'}
                data-testid="profit-share-pdf-none"
                onClick={() => setPdfAttachment('none')}
                className={`px-3 py-2 rounded-lg border text-left transition-all ${
                  pdfAttachment === 'none'
                    ? 'border-emerald-500 bg-white dark:bg-[#0B1221] text-slate-900 dark:text-white shadow-sm'
                    : 'border-slate-300/80 dark:border-slate-700 bg-white/60 dark:bg-[#070D1A] text-slate-600 dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-bold">
                  {language === 'hinglish' ? 'No · Sirf Profit' : 'No · Profit Only'}
                </p>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  Story Card + Graph
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={pdfAttachment === 'hinglish'}
                data-testid="profit-share-pdf-hinglish"
                onClick={() => setPdfAttachment('hinglish')}
                className={`px-3 py-2 rounded-lg border text-left transition-all ${
                  pdfAttachment === 'hinglish'
                    ? 'border-amber-500 bg-amber-500/20 text-slate-900 dark:text-white shadow-sm'
                    : 'border-slate-300/80 dark:border-slate-700 bg-white/60 dark:bg-[#070D1A] text-slate-600 dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-bold">Yes · Hinglish PDF</p>
                <p className="text-[10.5px] text-slate-600 dark:text-slate-300">
                  Normal Users Deck + QR
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={pdfAttachment === 'en'}
                data-testid="profit-share-pdf-en"
                onClick={() => setPdfAttachment('en')}
                className={`px-3 py-2 rounded-lg border text-left transition-all ${
                  pdfAttachment === 'en'
                    ? 'border-amber-500 bg-amber-500/20 text-slate-900 dark:text-white shadow-sm'
                    : 'border-slate-300/80 dark:border-slate-700 bg-white/60 dark:bg-[#070D1A] text-slate-600 dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-bold">Yes · Pro English PDF</p>
                <p className="text-[10.5px] text-slate-600 dark:text-slate-300">
                  Institutional Deck + QR
                </p>
              </button>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="profit-share-download-story-btn"
              onClick={() => void handleDownloadStoryCard()}
              disabled={downloading}
              className="h-10 sm:h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60 transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>
                {downloading ? 'Creating 9:16 Card...' : 'Download Story / Status Card'}
              </span>
            </button>

            <button
              type="button"
              data-testid="profit-share-native-btn"
              onClick={() => void handleNativeShare()}
              disabled={sharing}
              className={`h-10 sm:h-11 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60 transition-colors ${
                isReal
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950'
              }`}
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>
                {sharing
                  ? 'Preparing Share...'
                  : pdfAttachment === 'hinglish'
                    ? 'Share Profit + Hinglish PDF'
                    : pdfAttachment === 'en'
                      ? 'Share Profit + Pro PDF'
                      : 'Share Story + App Link'}
              </span>
            </button>
          </div>

          {/* Direct Social & Copy Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={socialUrls.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="profit-share-whatsapp-link"
              onClick={() => handleSocialChannelClick('WhatsApp')}
              className="h-10 px-3.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <span>{pdfAttachment !== 'none' ? 'WhatsApp + PDF' : 'WhatsApp'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <a
              href={socialUrls.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleSocialChannelClick('Telegram')}
              className="h-10 px-3.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <span>{pdfAttachment !== 'none' ? 'Telegram + PDF' : 'Telegram'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <a
              href={socialUrls.xUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleSocialChannelClick('X')}
              className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <span>{pdfAttachment !== 'none' ? 'Post on X + PDF' : 'Post on X'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              data-testid="profit-share-copy-btn"
              onClick={() => void handleCopy(activeCaption, 'caption')}
              className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] hover:border-emerald-500/60 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {copiedKey === 'caption' ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'caption' ? 'Copied!' : 'Copy Caption + Link'}</span>
            </button>
          </div>

          {statusMsg && (
            <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {statusMsg}
            </p>
          )}

          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 pt-1">
            Tap or click anywhere outside this card to close immediately
          </p>
        </div>
      </div>
    </div>
  );
};
