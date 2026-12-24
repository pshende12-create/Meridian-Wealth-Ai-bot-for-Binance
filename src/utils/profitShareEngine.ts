import type { BotPnlKind, BotPnlTradeRecord } from './botPnlAnalytics';
import type { UnifiedBotAutoReport, BotPaperSnapshotPayload } from './botTelemetrySync';

export type ProfitShareLanguage = 'hinglish' | 'english';

export interface ShareableProfitSnapshot {
  id: string;
  botType: BotPnlKind;
  botLabel: string;
  isRealMoney: boolean;
  symbol: string;
  pair: string;
  side: 'LONG' | 'SHORT';
  leverage: number;
  entryPrice: number;
  exitPrice: number;
  orderUsdt: number;
  grossPnlUsdt: number;
  feeUsdt: number;
  netPnlUsdt: number;
  roiPct: number;
  openedAtIso: string;
  closedAtIso: string;
  timestampMs: number;
  durationLabel: string;
  exitNote: string;
  rallySelected?: boolean;
  selectionRemark?: string;
}

export interface ProfitShareCandidateInput {
  unifiedReport?: UnifiedBotAutoReport | null;
  paperFuturesSnapshot?: BotPaperSnapshotPayload | null;
  paperSpotSnapshot?: BotPaperSnapshotPayload | null;
  extraRecords?: BotPnlTradeRecord[];
}

export interface ProfitShareCopyBundle {
  hinglishCaption: string;
  englishCaption: string;
  storyHeadline: string;
  storySubline: string;
  appUrl: string;
  appHostLabel: string;
}

export const DISMISSED_PROFIT_SHARES_STORAGE_KEY = 'smart_ai_dismissed_profit_shares_v1';
const MIN_SHAREABLE_NET_PROFIT_USDT = 0.01;

const BOT_LABELS: Record<BotPnlKind, { label: string; isRealMoney: boolean }> = {
  futures: { label: 'Real Futures AI Bot', isRealMoney: true },
  spot: { label: 'Real Spot AI Bot', isRealMoney: true },
  paper_futures: { label: 'Paper Futures AI Bot', isRealMoney: false },
  paper_spot: { label: 'Paper Spot AI Bot', isRealMoney: false },
};

export function formatTradeDurationCompact(
  openedAtIso?: string | null,
  closedAtIso?: string | null
): string {
  const startMs = openedAtIso ? Date.parse(openedAtIso) : NaN;
  const endMs = closedAtIso ? Date.parse(closedAtIso) : NaN;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return 'Auto-Booked';
  }
  const totalSec = Math.max(1, Math.round((endMs - startMs) / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
}

export function formatSharePrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '$0.00';
  if (price >= 1000) {
    return `$${price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (price >= 1) return `$${price.toFixed(3)}`;
  if (price >= 0.01) return `$${price.toFixed(4)}`;
  if (price >= 0.001) return `$${price.toFixed(6)}`;
  if (price >= 0.0001) return `$${price.toFixed(7)}`;
  return `$${price.toFixed(8)}`;
}

export function formatSignedProfitUsdt(val: number): string {
  if (!Number.isFinite(val)) return '$0.00';
  const abs = Math.abs(val);
  const decimals = abs >= 100 ? 2 : abs >= 1 ? 2 : 3;
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function sanitizeShareAppUrl(rawUrl?: string | null): {
  appUrl: string;
  appHostLabel: string;
} {
  const fallback = 'https://smart-investment-ai.app';
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { appUrl: fallback, appHostLabel: 'smart-investment-ai.app' };
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { appUrl: fallback, appHostLabel: 'smart-investment-ai.app' };
    }
    const cleanOrigin = `${parsed.protocol}//${parsed.host}`;
    return {
      appUrl: cleanOrigin,
      appHostLabel: parsed.host,
    };
  } catch {
    return { appUrl: fallback, appHostLabel: 'smart-investment-ai.app' };
  }
}

function recordToShareableProfit(rec: BotPnlTradeRecord): ShareableProfitSnapshot | null {
  if (!rec || rec.status !== 'CLOSED') return null;
  const net = Number(rec.netPnlUsdt);
  // STRICT RULE: Never show or celebrate losses or break-even zero trades
  if (!Number.isFinite(net) || net < MIN_SHAREABLE_NET_PROFIT_USDT) return null;

  const entryPrice = Number(rec.entryPrice) || 0;
  const exitPrice = Number(rec.exitPrice) || 0;
  const orderUsdt = Number(rec.orderUsdt) || 0;
  const grossPnlUsdt = Number.isFinite(Number(rec.grossPnlUsdt)) ? Number(rec.grossPnlUsdt) : net;
  const feeUsdt = Math.max(0, Number(rec.feeUsdt) || 0);
  const leverage = Math.max(1, Math.round(Number(rec.leverage) || 1));

  const computedRoi =
    Number.isFinite(Number(rec.roiPct)) && Number(rec.roiPct) > 0
      ? Number(rec.roiPct)
      : orderUsdt > 0
        ? Number(((net / orderUsdt) * 100).toFixed(2))
        : 0;

  const closedAtIso =
    typeof rec.closedAtIso === 'string' && rec.closedAtIso.trim()
      ? rec.closedAtIso
      : typeof rec.openedAtIso === 'string' && rec.openedAtIso.trim()
        ? rec.openedAtIso
        : new Date(rec.timestampMs || Date.now()).toISOString();
  const openedAtIso =
    typeof rec.openedAtIso === 'string' && rec.openedAtIso.trim()
      ? rec.openedAtIso
      : closedAtIso;
  const timestampMs =
    Number.isFinite(Number(rec.timestampMs)) && Number(rec.timestampMs) > 0
      ? Number(rec.timestampMs)
      : Date.parse(closedAtIso) || Date.now();

  const meta = BOT_LABELS[rec.botType] ?? {
    label: 'AI Trading Bot',
    isRealMoney: false,
  };

  const cleanSymbol = String(rec.symbol || '')
    .trim()
    .toUpperCase()
    .replace(/\/USDT$|USDT$/, '');
  const cleanPair =
    typeof rec.pair === 'string' && rec.pair.includes('/')
      ? rec.pair.toUpperCase()
      : `${cleanSymbol || 'BTC'}/USDT`;

  return {
    id: String(rec.id || `${rec.botType}-${cleanPair}-${timestampMs}`),
    botType: rec.botType,
    botLabel: meta.label,
    isRealMoney: meta.isRealMoney,
    symbol: cleanSymbol || cleanPair.split('/')[0] || 'ASSET',
    pair: cleanPair,
    side: rec.side === 'SHORT' ? 'SHORT' : 'LONG',
    leverage,
    entryPrice,
    exitPrice,
    orderUsdt,
    grossPnlUsdt: Number(grossPnlUsdt.toFixed(4)),
    feeUsdt: Number(feeUsdt.toFixed(4)),
    netPnlUsdt: Number(net.toFixed(4)),
    roiPct: Number(computedRoi.toFixed(2)),
    openedAtIso,
    closedAtIso,
    timestampMs,
    durationLabel: formatTradeDurationCompact(openedAtIso, closedAtIso),
    exitNote:
      typeof rec.note === 'string' && rec.note.trim()
        ? rec.note.trim()
        : 'Automated Profit Target Locked',
    rallySelected: Boolean(rec.rallySelected),
    selectionRemark: rec.selectionRemark,
  };
}

/**
 * Extracts ALL verified PROFITABLE closed trades across all 4 bots, deduplicated and
 * sorted newest-first. Losses (netPnlUsdt <= 0) and open trades are strictly excluded.
 */
export function extractAllShareableProfits(
  input: ProfitShareCandidateInput
): ShareableProfitSnapshot[] {
  const candidates: BotPnlTradeRecord[] = [];

  if (Array.isArray(input.paperFuturesSnapshot?.records)) {
    candidates.push(...input.paperFuturesSnapshot.records);
  }
  if (Array.isArray(input.paperSpotSnapshot?.records)) {
    candidates.push(...input.paperSpotSnapshot.records);
  }
  if (Array.isArray(input.extraRecords)) {
    candidates.push(...input.extraRecords);
  }

  // Also check unified report bestTodayTrade snapshots (covers Real Spot & Real Futures synced wins)
  const reportBots = input.unifiedReport?.bots;
  if (reportBots) {
    const botList = [
      reportBots.futures,
      reportBots.spot,
      reportBots.paper_futures,
      reportBots.paper_spot,
    ];
    for (const bot of botList) {
      const best = bot?.bestTodayTrade;
      if (best && Number(best.netPnlUsdt) >= MIN_SHAREABLE_NET_PROFIT_USDT) {
        candidates.push({
          id: `report-best-${bot.botType}-${best.pair}-${best.closedAtIso}`,
          botType: bot.botType,
          source: bot.botType === 'futures' || bot.botType === 'spot' ? 'binance_exchange' : 'paper_sim',
          symbol: best.symbol,
          pair: best.pair,
          side: best.side === 'SHORT' ? 'SHORT' : 'LONG',
          status: 'CLOSED',
          orderId: null,
          leverage: bot.botType === 'futures' || bot.botType === 'paper_futures' ? 3 : 1,
          qty: 0,
          entryPrice: 0,
          exitPrice: 0,
          orderUsdt: best.roiPct > 0 ? Number(((best.netPnlUsdt / best.roiPct) * 100).toFixed(2)) : 0,
          grossPnlUsdt: best.netPnlUsdt,
          feeUsdt: 0,
          fundingUsdt: 0,
          netPnlUsdt: best.netPnlUsdt,
          roiPct: best.roiPct,
          openedAtIso: best.closedAtIso,
          closedAtIso: best.closedAtIso,
          timestampMs: Date.parse(best.closedAtIso) || Date.now(),
          note: 'Auto-Synced AI Bot Profit',
        });
      }
    }
  }

  // Deduplicate by trade signature (prefer rich record with entry/exit prices over summary fallback)
  const deduped = new Map<string, ShareableProfitSnapshot>();
  for (const rec of candidates) {
    const parsed = recordToShareableProfit(rec);
    if (!parsed) continue;
    const dedupKey = `${parsed.botType}:${parsed.pair}:${Math.floor(parsed.timestampMs / 10_000)}:${parsed.netPnlUsdt.toFixed(2)}`;
    const existing = deduped.get(dedupKey);
    if (!existing) {
      deduped.set(dedupKey, parsed);
    } else if (existing.entryPrice <= 0 && parsed.entryPrice > 0) {
      deduped.set(dedupKey, parsed);
    }
  }

  return Array.from(deduped.values()).sort((a, b) => {
    if (b.timestampMs !== a.timestampMs) return b.timestampMs - a.timestampMs;
    if (a.isRealMoney !== b.isRealMoney) return a.isRealMoney ? -1 : 1;
    return b.netPnlUsdt - a.netPnlUsdt;
  });
}

/**
 * Finds the single latest verified PROFITABLE closed trade across all 4 bots.
 * Losses (netPnlUsdt <= 0) and open/floating trades are strictly excluded.
 */
export function extractLatestShareableProfit(
  input: ProfitShareCandidateInput
): ShareableProfitSnapshot | null {
  return extractAllShareableProfits(input)[0] ?? null;
}

export function shouldAutoOpenProfitPopup(
  snapshot: ShareableProfitSnapshot | null,
  dismissedIds: readonly string[]
): boolean {
  if (!snapshot) return false;
  if (!Number.isFinite(snapshot.netPnlUsdt) || snapshot.netPnlUsdt < MIN_SHAREABLE_NET_PROFIT_USDT) {
    return false;
  }
  return !dismissedIds.includes(snapshot.id);
}

export function loadDismissedProfitShareIds(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_PROFIT_SHARES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === 'string').slice(0, 60);
  } catch {
    return [];
  }
}

export function markProfitShareIdDismissed(id: string): string[] {
  const existing = loadDismissedProfitShareIds();
  const next = [id, ...existing.filter((x) => x !== id)].slice(0, 60);
  try {
    window.localStorage.setItem(DISMISSED_PROFIT_SHARES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function buildProfitShareMessages(
  snapshot: ShareableProfitSnapshot,
  rawAppUrl?: string | null
): ProfitShareCopyBundle {
  const { appUrl, appHostLabel } = sanitizeShareAppUrl(rawAppUrl);
  const profitStr = formatSignedProfitUsdt(snapshot.netPnlUsdt);
  const roiStr = snapshot.roiPct > 0 ? ` (+${snapshot.roiPct.toFixed(2)}% ROI)` : '';
  const levStr = snapshot.leverage > 1 ? ` · ${snapshot.leverage}x` : ' · 1x Spot';
  const priceMovePct = computeTradePriceMovePct(
    snapshot.entryPrice,
    snapshot.exitPrice,
    snapshot.side
  );
  const noteText =
    typeof snapshot.exitNote === 'string' && snapshot.exitNote.trim()
      ? snapshot.exitNote.trim()
      : 'Automated Profit Target Locked';

  const durationStr =
    snapshot.durationLabel && snapshot.durationLabel !== 'Auto-Booked'
      ? ` sirf ${snapshot.durationLabel} me`
      : '';
  const durationEn =
    snapshot.durationLabel && snapshot.durationLabel !== 'Auto-Booked'
      ? ` in ${snapshot.durationLabel}`
      : '';
  const modeTagHi = snapshot.isRealMoney ? 'Real Auto-Bot' : 'AI Paper Bot';
  const modeTagEn = snapshot.isRealMoney ? 'Real Auto-Bot' : 'AI Paper Bot';
  const priceLine =
    snapshot.entryPrice > 0 && snapshot.exitPrice > 0
      ? `Entry: ${formatSharePrice(snapshot.entryPrice)} → Exit: ${formatSharePrice(snapshot.exitPrice)}${priceMovePct !== null ? ` (${priceMovePct >= 0 ? '+' : ''}${priceMovePct.toFixed(2)}% move)` : ''}`
      : null;

  const hinglishCaption = [
    `Smart Investment AI Bot ne abhi automatic ${profitStr}${roiStr} profit book kiya — ${snapshot.pair} ${snapshot.side}${levStr}${durationStr} (${modeTagHi}).`,
    ...(priceLine ? [priceLine] : []),
    `Exit Reason: ${noteText}`,
    ``,
    `• Pehle FREE $10,000 Paper Trading Bot par live market me khud jaanch-padtal karo ($0 risk).`,
    `• Jab 100% sure ho jao, tab Real Auto-Bot se automatic profit lock & trailing chalao.`,
    `• Khud multi-bagger Gems, Best Entry Points, Top Assets aur Market Study sab FREE me check karo:`,
    `Try Free: ${appUrl}`,
  ].join('\n');

  const englishCaption = [
    `My Smart Investment AI Bot just booked ${profitStr}${roiStr} automatically on ${snapshot.pair} ${snapshot.side}${levStr}${durationEn} (${modeTagEn}).`,
    ...(priceLine ? [priceLine] : []),
    `Exit Reason: ${noteText}`,
    ``,
    `• Verify first on the FREE $10,000 Paper Trading Bot with live prices ($0 risk).`,
    `• Switch to the Real Auto-Bot only when you are 100% confident.`,
    `• Discover Gems, best entry zones, top assets & full market research — try it FREE:`,
    `Try Free: ${appUrl}`,
  ].join('\n');

  return {
    hinglishCaption,
    englishCaption,
    storyHeadline: `${profitStr} Automatic Bot Profit`,
    storySubline: `${snapshot.pair} · ${snapshot.side}${levStr} · ${snapshot.roiPct > 0 ? `+${snapshot.roiPct.toFixed(2)}% ROI` : snapshot.botLabel}`,
    appUrl,
    appHostLabel,
  };
}

export function buildSocialShareUrls(caption: string, rawAppUrl?: string | null): {
  whatsappUrl: string;
  telegramUrl: string;
  xUrl: string;
} {
  const { appUrl } = sanitizeShareAppUrl(rawAppUrl);
  const encodedText = encodeURIComponent(caption);
  const encodedUrl = encodeURIComponent(appUrl);
  return {
    whatsappUrl: `https://wa.me/?text=${encodedText}`,
    telegramUrl: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    xUrl: `https://twitter.com/intent/tweet?text=${encodedText}`,
  };
}

export type ProfitShareScope = 'real' | 'paper';
export type ProfitShareActiveSection = 'real' | 'paper' | 'other';

export interface TradeKlinePoint {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
}

export interface TradePathPoint {
  t: number;
  price: number;
  label: string;
  marker?: 'entry' | 'exit';
}

export interface TradePathSeries {
  source: 'live_klines' | 'entry_exit_span';
  interval: string;
  points: TradePathPoint[];
  entryPrice: number;
  exitPrice: number;
  minPrice: number;
  maxPrice: number;
  movePct: number | null;
}

export interface CumulativeProfitPoint {
  index: number;
  id: string;
  pair: string;
  side: 'LONG' | 'SHORT';
  netPnlUsdt: number;
  cumulativePnlUsdt: number;
  roiPct: number;
  closedAtIso: string;
  isFocus: boolean;
}

export interface CumulativeProfitSeries {
  scope: ProfitShareScope;
  points: CumulativeProfitPoint[];
  totalTrades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  totalNetPnlUsdt: number;
  bestWinUsdt: number;
  avgRoiPct: number;
  minY: number;
  maxY: number;
}

/**
 * Computes favorable directional price move % between entry and exit.
 * LONG: (exit - entry) / entry * 100
 * SHORT: (entry - exit) / entry * 100
 */
export function computeTradePriceMovePct(
  entryPrice: number,
  exitPrice: number,
  side: 'LONG' | 'SHORT'
): number | null {
  if (!Number.isFinite(entryPrice) || !Number.isFinite(exitPrice) || entryPrice <= 0 || exitPrice <= 0) {
    return null;
  }
  const raw =
    side === 'SHORT'
      ? ((entryPrice - exitPrice) / entryPrice) * 100
      : ((exitPrice - entryPrice) / entryPrice) * 100;
  return Number(raw.toFixed(2));
}

export function formatTradeTimestampCompact(iso?: string | null): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(5, 16).replace('T', ' ');
  }
}

export function filterShareableProfitsByScope(
  profits: readonly ShareableProfitSnapshot[],
  scope: ProfitShareScope
): ShareableProfitSnapshot[] {
  return profits.filter((p) => (scope === 'real' ? p.isRealMoney : !p.isRealMoney));
}

export function shouldAutoOpenProfitForSection(
  activeSection: ProfitShareActiveSection,
  snapshot: ShareableProfitSnapshot | null,
  dismissedIds: readonly string[]
): boolean {
  if (!shouldAutoOpenProfitPopup(snapshot, dismissedIds) || !snapshot) {
    return false;
  }
  if (activeSection === 'real') return snapshot.isRealMoney;
  if (activeSection === 'paper') return !snapshot.isRealMoney;
  return true;
}

export function chooseBinanceKlineInterval(startMs: number, endMs: number): '1m' | '5m' | '15m' | '1h' {
  const spanMin = Math.max(1, (endMs - startMs) / 60_000);
  if (spanMin <= 90) return '1m';
  if (spanMin <= 450) return '5m';
  if (spanMin <= 1440) return '15m';
  return '1h';
}

export function buildTradePathSeries(
  snapshot: ShareableProfitSnapshot,
  klines?: readonly TradeKlinePoint[] | null,
  interval = '5m'
): TradePathSeries {
  const entry = Number(snapshot.entryPrice) || 0;
  const exit = Number(snapshot.exitPrice) || 0;
  const startMs = Date.parse(snapshot.openedAtIso) || snapshot.timestampMs - 300_000;
  const endMs = Math.max(startMs + 60_000, Date.parse(snapshot.closedAtIso) || snapshot.timestampMs);
  const movePct = computeTradePriceMovePct(entry, exit, snapshot.side);

  const validKlines = Array.isArray(klines)
    ? klines
        .filter((k) => Number.isFinite(k.t) && Number.isFinite(k.c) && k.c > 0)
        .sort((a, b) => a.t - b.t)
    : [];

  if (validKlines.length >= 2 && entry > 0 && exit > 0) {
    const midPoints: TradePathPoint[] = validKlines.slice(1, -1).map((k) => ({
      t: k.t,
      price: k.c,
      label: formatTradeTimestampCompact(new Date(k.t).toISOString()),
    }));
    const points: TradePathPoint[] = [
      { t: startMs, price: entry, label: 'Entry', marker: 'entry' },
      ...midPoints,
      { t: endMs, price: exit, label: 'Exit', marker: 'exit' },
    ];
    const prices = points.map((p) => p.price);
    return {
      source: 'live_klines',
      interval,
      points,
      entryPrice: entry,
      exitPrice: exit,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      movePct,
    };
  }

  // Honest minimal fallback: real verified entry -> exit endpoints only (no fabricated candles)
  const fallbackPoints: TradePathPoint[] =
    entry > 0 && exit > 0
      ? [
          { t: startMs, price: entry, label: 'Entry', marker: 'entry' },
          { t: endMs, price: exit, label: 'Exit', marker: 'exit' },
        ]
      : [];
  const prices = fallbackPoints.map((p) => p.price);
  return {
    source: 'entry_exit_span',
    interval: 'Direct',
    points: fallbackPoints,
    entryPrice: entry,
    exitPrice: exit,
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    movePct,
  };
}

export function buildCumulativeProfitSeries(
  records: readonly BotPnlTradeRecord[],
  scope: ProfitShareScope,
  focusTradeId?: string | null,
  focusSnapshot?: ShareableProfitSnapshot | null
): CumulativeProfitSeries {
  const isScopeMatch = (botType: BotPnlKind) =>
    scope === 'real'
      ? botType === 'spot' || botType === 'futures'
      : botType === 'paper_spot' || botType === 'paper_futures';

  const closed = records
    .filter((r) => r && r.status === 'CLOSED' && isScopeMatch(r.botType) && Number.isFinite(Number(r.netPnlUsdt)))
    .map((r) => ({
      id: String(r.id),
      pair: String(r.pair || `${r.symbol || 'ASSET'}/USDT`).toUpperCase(),
      side: (r.side === 'SHORT' ? 'SHORT' : 'LONG') as 'LONG' | 'SHORT',
      netPnlUsdt: Number(r.netPnlUsdt),
      roiPct: Number.isFinite(Number(r.roiPct)) ? Number(r.roiPct) : 0,
      closedAtIso: String(r.closedAtIso || r.openedAtIso || new Date(r.timestampMs || Date.now()).toISOString()),
      timestampMs: Number(r.timestampMs) || Date.parse(r.closedAtIso || '') || 0,
    }));

  // Ensure the focused winning trade is always present in the series
  if (
    focusSnapshot &&
    ((scope === 'real' && focusSnapshot.isRealMoney) ||
      (scope === 'paper' && !focusSnapshot.isRealMoney))
  ) {
    const alreadyPresent = closed.some(
      (c) =>
        c.id === focusSnapshot.id ||
        (c.pair === focusSnapshot.pair &&
          Math.abs(c.timestampMs - focusSnapshot.timestampMs) < 15_000 &&
          Math.abs(c.netPnlUsdt - focusSnapshot.netPnlUsdt) < 0.02)
    );
    if (!alreadyPresent) {
      closed.push({
        id: focusSnapshot.id,
        pair: focusSnapshot.pair,
        side: focusSnapshot.side,
        netPnlUsdt: focusSnapshot.netPnlUsdt,
        roiPct: focusSnapshot.roiPct,
        closedAtIso: focusSnapshot.closedAtIso,
        timestampMs: focusSnapshot.timestampMs,
      });
    }
  }

  // Deduplicate by signature & keep oldest-first chronological order (cap at last 80 trades for crisp charts)
  const dedupMap = new Map<string, (typeof closed)[number]>();
  for (const item of closed) {
    const key = `${item.pair}:${Math.floor(item.timestampMs / 10_000)}:${item.netPnlUsdt.toFixed(2)}`;
    if (!dedupMap.has(key)) dedupMap.set(key, item);
  }
  const ordered = Array.from(dedupMap.values())
    .sort((a, b) => a.timestampMs - b.timestampMs)
    .slice(-80);

  let cumulative = 0;
  let wins = 0;
  let losses = 0;
  let bestWinUsdt = 0;
  let roiSum = 0;

  const points: CumulativeProfitPoint[] = ordered.map((t, idx) => {
    cumulative = Number((cumulative + t.netPnlUsdt).toFixed(2));
    if (t.netPnlUsdt > 0) {
      wins += 1;
      if (t.netPnlUsdt > bestWinUsdt) bestWinUsdt = t.netPnlUsdt;
    } else if (t.netPnlUsdt < 0) {
      losses += 1;
    }
    roiSum += t.roiPct;
    const isFocus = Boolean(
      focusTradeId &&
        (t.id === focusTradeId ||
          (focusSnapshot &&
            t.pair === focusSnapshot.pair &&
            Math.abs(t.timestampMs - focusSnapshot.timestampMs) < 15_000 &&
            Math.abs(t.netPnlUsdt - focusSnapshot.netPnlUsdt) < 0.02))
    );
    return {
      index: idx + 1,
      id: t.id,
      pair: t.pair,
      side: t.side,
      netPnlUsdt: Number(t.netPnlUsdt.toFixed(2)),
      cumulativePnlUsdt: cumulative,
      roiPct: Number(t.roiPct.toFixed(2)),
      closedAtIso: t.closedAtIso,
      isFocus,
    };
  });

  const totalTrades = points.length;
  const winRatePct = totalTrades > 0 ? Number(((wins / totalTrades) * 100).toFixed(1)) : 0;
  const avgRoiPct = totalTrades > 0 ? Number((roiSum / totalTrades).toFixed(2)) : 0;
  const ys = [0, ...points.map((p) => p.cumulativePnlUsdt)];
  return {
    scope,
    points,
    totalTrades,
    wins,
    losses,
    winRatePct,
    totalNetPnlUsdt: cumulative,
    bestWinUsdt: Number(bestWinUsdt.toFixed(2)),
    avgRoiPct,
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}
