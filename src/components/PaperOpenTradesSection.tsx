import React from 'react';
import {
  Activity,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Lock,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import type { BotWorkspaceDesk } from '../utils/botWorkspace';
import { BOT_AUTO_REPORT_SYNCED_EVENT } from '../utils/botAutoReportClient';
import { formatTradeDateTime } from '../utils/binanceLiveMonitor';
import {
  closeBinanceBotPositionManual,
  type BinanceBotPosition,
  type BinanceBotState,
} from '../utils/binanceAiBot';
import {
  closePaperFuturesPositionManual,
  createInitialFuturesPaperState,
  type PaperFuturesPosition,
  type PaperFuturesState,
} from '../utils/binanceFuturesPaperEngine';
import {
  computePaperFuturesBreakEvenTarget,
  computePaperSpotBreakEvenTarget,
  lockPaperFuturesBreakEven,
  lockPaperSpotBreakEven,
  PAPER_FUTURES_EXTERNAL_SYNC_EVENT,
  updatePaperFuturesTargets,
  updatePaperSpotTargets,
} from '../utils/paperOpenTradeManage';
import { deskToMarketFilter } from '../utils/realOpenTrades';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface Props {
  onSelectDesk: (desk: BotWorkspaceDesk) => void;
  activeDesk?: BotWorkspaceDesk;
  paperSpotPositions?: BinanceBotPosition[];
  onClosePaperSpotPosition?: (positionId: string) => void;
  onLockPaperSpotBreakEven?: (positionId: string) => { ok: boolean; message: string };
  onUpdatePaperSpotTargets?: (
    positionId: string,
    patch: { stopLossPrice?: number; takeProfitPrice?: number }
  ) => { ok: boolean; message: string };
  onJumpToDeskControls?: (desk: BotWorkspaceDesk) => void;
}

type PaperFilter = 'all' | 'spot' | 'futures';

interface UnifiedPaperOpenTrade {
  id: string;
  rawPositionId: string;
  market: 'spot' | 'futures';
  pair: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  leverage: number;
  quantity: number;
  entryPrice: number;
  livePrice: number;
  capitalDeployedUsdt: number;
  notionalValueUsdt: number;
  unrealizedPnlUsdt: number;
  unrealizedPnlPct: number;
  stopLossPrice: number | null;
  takeProfitPrice: number | null;
  breakEvenTargetPrice: number | null;
  distanceToSlPct: number | null;
  distanceToTpPct: number | null;
  liquidationPrice: number | null;
  peakFavorablePrice: number | null;
  breakEvenLocked: boolean;
  trailingArmed: boolean;
  partialTp1Taken: boolean;
  openedAtIso: string | null;
  slToTpProgressPct: number | null;
  entryMarkerPct: number | null;
}

const FUTURES_PAPER_STORAGE_KEY = 'smart_ai_futures_paper_state_v1';
const SPOT_PAPER_STORAGE_KEY = 'smart_ai_binance_bot_state_v2';

function fmtPrice(val: number | null): string {
  if (val === null || !Number.isFinite(val) || val <= 0) return '—';
  if (val >= 1000) {
    return `$${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (val >= 1) return `$${val.toFixed(3)}`;
  if (val >= 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(6)}`;
}

function fmtSignedUsd(val: number): string {
  if (!Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  const abs = Math.abs(val);
  const digits = abs >= 10 ? 2 : 3;
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

function fmtSignedPct(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${Math.abs(val).toFixed(2)}%`;
}

function fmtQty(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  if (qty >= 1000) return qty.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (qty >= 1) return qty.toFixed(4).replace(/\.?0+$/, '');
  return qty.toFixed(6).replace(/\.?0+$/, '');
}

function computeProgress(
  side: 'LONG' | 'SHORT',
  entry: number,
  live: number,
  sl: number | null,
  tp: number | null
): { progress: number | null; entryMarker: number | null } {
  if (!sl || !tp || sl <= 0 || tp <= 0 || sl === tp) {
    return { progress: null, entryMarker: null };
  }
  const span = side === 'SHORT' ? sl - tp : tp - sl;
  if (Math.abs(span) < 1e-9) return { progress: null, entryMarker: null };
  const raw = side === 'SHORT' ? ((sl - live) / span) * 100 : ((live - sl) / span) * 100;
  const entryRaw = side === 'SHORT' ? ((sl - entry) / span) * 100 : ((entry - sl) / span) * 100;
  return {
    progress: Math.min(100, Math.max(0, raw)),
    entryMarker: Math.min(98, Math.max(2, entryRaw)),
  };
}

function readStoredPaperOpenTrades(liveSpotPositions?: BinanceBotPosition[]): UnifiedPaperOpenTrade[] {
  const out: UnifiedPaperOpenTrade[] = [];

  // 1. Paper Spot open positions
  let spotList: BinanceBotPosition[] = Array.isArray(liveSpotPositions) ? liveSpotPositions : [];
  if (spotList.length === 0 && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(SPOT_PAPER_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as { positions?: BinanceBotPosition[] }) : null;
      if (Array.isArray(parsed?.positions)) spotList = parsed.positions;
    } catch {
      // ignore
    }
  }

  for (const p of spotList) {
    const entry = Number(p.entryPrice) || 0;
    const live = Number(p.currentPrice || p.entryPrice) || 0;
    const cost = Number(p.remainingUsdt || p.allocatedUsdt) || 0;
    const qty = entry > 0 ? cost / entry : 0;
    const notional = live > 0 && qty > 0 ? live * qty : cost;
    const uPnl = Number(p.unrealizedPnlUsdt) || 0;
    const roe = cost > 0 ? (uPnl / cost) * 100 : 0;
    const sl = Number(p.stopLossPrice) > 0 ? Number(p.stopLossPrice) : null;
    const tp = Number(p.tp2Price || p.tp1Price) > 0 ? Number(p.tp2Price || p.tp1Price) : null;
    const side: 'LONG' | 'SHORT' = p.side === 'SHORT_HEDGE' ? 'SHORT' : 'LONG';
    const { progress, entryMarker } = computeProgress(side, entry, live, sl, tp);
    const beTarget =
      entry > 0 ? computePaperSpotBreakEvenTarget({ entryPrice: entry, side: p.side }) : null;

    out.push({
      id: `paper-spot-${p.id}`,
      rawPositionId: p.id,
      market: 'spot',
      pair: p.pair || `${p.symbol}/USDT`,
      symbol: p.symbol,
      side,
      leverage: 1,
      quantity: qty,
      entryPrice: entry,
      livePrice: live,
      capitalDeployedUsdt: cost,
      notionalValueUsdt: notional,
      unrealizedPnlUsdt: uPnl,
      unrealizedPnlPct: roe,
      stopLossPrice: sl,
      takeProfitPrice: tp,
      breakEvenTargetPrice: beTarget,
      distanceToSlPct: sl && live > 0 ? ((sl - live) / live) * 100 : null,
      distanceToTpPct: tp && live > 0 ? ((tp - live) / live) * 100 : null,
      liquidationPrice: null,
      peakFavorablePrice: Number(p.highestPrice) > 0 ? Number(p.highestPrice) : null,
      breakEvenLocked: Boolean(p.breakevenArmed),
      trailingArmed: Boolean(p.zeroLossTrailingArmed),
      partialTp1Taken: Boolean(p.tp1Hit),
      openedAtIso: p.openedAtIso ?? null,
      slToTpProgressPct: progress,
      entryMarkerPct: entryMarker,
    });
  }

  // 2. Paper Futures open positions
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(FUTURES_PAPER_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as { positions?: PaperFuturesPosition[] }) : null;
      const futList = Array.isArray(parsed?.positions) ? parsed.positions : [];
      for (const p of futList) {
        const entry = Number(p.entryPrice) || 0;
        const live = Number(p.markPrice || p.entryPrice) || 0;
        const sl = Number(p.activeStopLossPrice) > 0 ? Number(p.activeStopLossPrice) : null;
        const rawTp = p.activeTakeProfitPrice ?? p.targetTpPrice;
        const tp = Number(rawTp) > 0 ? Number(rawTp) : null;
        const side: 'LONG' | 'SHORT' = p.direction === 'SHORT' ? 'SHORT' : 'LONG';
        const { progress, entryMarker } = computeProgress(side, entry, live, sl, tp);
        const beTarget =
          entry > 0
            ? computePaperFuturesBreakEvenTarget({ entryPrice: entry, direction: p.direction })
            : null;

        out.push({
          id: `paper-fut-${p.id}`,
          rawPositionId: p.id,
          market: 'futures',
          pair: p.pair,
          symbol: p.symbol,
          side,
          leverage: Number(p.leverage) || 3,
          quantity: Number(p.positionAmt) || 0,
          entryPrice: entry,
          livePrice: live,
          capitalDeployedUsdt: Number(p.isolatedMarginUsdt || p.marginUsdt) || 0,
          notionalValueUsdt: Number(p.notionalUsdt) || 0,
          unrealizedPnlUsdt: Number(p.unrealizedPnlUsdt) || 0,
          unrealizedPnlPct: Number(p.roePct) || 0,
          stopLossPrice: sl,
          takeProfitPrice: tp,
          breakEvenTargetPrice: beTarget,
          distanceToSlPct: sl && live > 0 ? ((sl - live) / live) * 100 : null,
          distanceToTpPct: tp && live > 0 ? ((tp - live) / live) * 100 : null,
          liquidationPrice: Number(p.liquidationPrice) > 0 ? Number(p.liquidationPrice) : null,
          peakFavorablePrice:
            Number(p.peakFavorablePrice) > 0 ? Number(p.peakFavorablePrice) : null,
          breakEvenLocked: Boolean(p.breakEvenLocked),
          trailingArmed: Boolean(p.trailingArmed),
          partialTp1Taken: Boolean(p.partialTp1Taken),
          openedAtIso: p.openedAtIso ?? null,
          slToTpProgressPct: progress,
          entryMarkerPct: entryMarker,
        });
      }
    } catch {
      // ignore
    }
  }

  return out;
}

function loadStoredPaperFuturesState(): PaperFuturesState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(FUTURES_PAPER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PaperFuturesState;
    return parsed && Array.isArray(parsed.positions) ? parsed : null;
  } catch {
    return null;
  }
}

function saveAndBroadcastPaperFuturesState(nextState: PaperFuturesState) {
  try {
    window.localStorage.setItem(FUTURES_PAPER_STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Ignore quota
  }
  window.dispatchEvent(
    new CustomEvent(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, { detail: { nextState } })
  );
  window.dispatchEvent(new Event(BOT_AUTO_REPORT_SYNCED_EVENT));
}

export const PaperOpenTradesSection: React.FC<Props> = ({
  onSelectDesk,
  activeDesk,
  paperSpotPositions,
  onClosePaperSpotPosition,
  onLockPaperSpotBreakEven,
  onUpdatePaperSpotTargets,
  onJumpToDeskControls,
}) => {
  const [filter, setFilter] = React.useState<PaperFilter>(() => deskToMarketFilter(activeDesk));
  React.useEffect(() => {
    if (activeDesk) {
      setFilter(deskToMarketFilter(activeDesk));
    }
  }, [activeDesk]);
  const [expanded, setExpanded] = React.useState(true);
  const [showAllTrades, setShowAllTrades] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  React.useEffect(() => {
    setShowAllTrades(false);
  }, [filter]);
  const [trades, setTrades] = React.useState<UnifiedPaperOpenTrade[]>(() =>
    readStoredPaperOpenTrades(paperSpotPositions)
  );
  const [lastSyncedIso, setLastSyncedIso] = React.useState<string>(() => new Date().toISOString());
  const [managedTradeId, setManagedTradeId] = React.useState<string | null>(null);
  const [slInput, setSlInput] = React.useState<string>('');
  const [tpInput, setTpInput] = React.useState<string>('');
  const [manageNotice, setManageNotice] = React.useState<{
    tradeId?: string;
    ok: boolean;
    text: string;
  } | null>(null);

  const reloadPaperTrades = React.useCallback(
    (isManual = false) => {
      if (isManual) setRefreshing(true);
      setTrades(readStoredPaperOpenTrades(paperSpotPositions));
      setLastSyncedIso(new Date().toISOString());
      if (isManual) {
        window.setTimeout(() => setRefreshing(false), 300);
      }
    },
    [paperSpotPositions]
  );

  React.useEffect(() => {
    reloadPaperTrades(false);
    const onSync = () => reloadPaperTrades(false);
    window.addEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSync);
    window.addEventListener(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, onSync);
    window.addEventListener('storage', onSync);
    const interval = window.setInterval(() => reloadPaperTrades(false), 4_000);
    return () => {
      window.removeEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSync);
      window.removeEventListener(PAPER_FUTURES_EXTERNAL_SYNC_EVENT, onSync);
      window.removeEventListener('storage', onSync);
      window.clearInterval(interval);
    };
  }, [reloadPaperTrades]);

  const handleToggleManage = (trade: UnifiedPaperOpenTrade) => {
    if (managedTradeId === trade.id) {
      setManagedTradeId(null);
      setManageNotice(null);
      return;
    }
    setManagedTradeId(trade.id);
    setSlInput(trade.stopLossPrice ? String(trade.stopLossPrice) : '');
    setTpInput(trade.takeProfitPrice ? String(trade.takeProfitPrice) : '');
    setManageNotice(null);
  };

  const handleLockBreakEven = (trade: UnifiedPaperOpenTrade) => {
    if (trade.market === 'spot') {
      if (onLockPaperSpotBreakEven) {
        const res = onLockPaperSpotBreakEven(trade.rawPositionId);
        setManageNotice({ tradeId: trade.id, ok: res.ok, text: res.message });
        reloadPaperTrades(false);
        return;
      }
      // Storage fallback if parent handler omitted
      try {
        const raw = window.localStorage.getItem(SPOT_PAPER_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as BinanceBotState;
        const res = lockPaperSpotBreakEven(parsed, trade.rawPositionId);
        if (res.updated) {
          window.localStorage.setItem(SPOT_PAPER_STORAGE_KEY, JSON.stringify(res.nextState));
          window.dispatchEvent(new Event(BOT_AUTO_REPORT_SYNCED_EVENT));
        }
        setManageNotice({ tradeId: trade.id, ok: res.updated, text: res.message });
        reloadPaperTrades(false);
      } catch {
        setManageNotice({ tradeId: trade.id, ok: false, text: 'Could not update Paper Spot position.' });
      }
      return;
    }

    const futState = loadStoredPaperFuturesState() ?? createInitialFuturesPaperState();
    const res = lockPaperFuturesBreakEven(futState, trade.rawPositionId);
    if (res.updated) {
      saveAndBroadcastPaperFuturesState(res.nextState);
    }
    setManageNotice({ tradeId: trade.id, ok: res.updated, text: res.message });
    reloadPaperTrades(false);
  };

  const handleSaveTargets = (e: React.FormEvent, trade: UnifiedPaperOpenTrade) => {
    e.preventDefault();
    const parsedSl = slInput.trim() ? Number(slInput.trim()) : undefined;
    const parsedTp = tpInput.trim() ? Number(tpInput.trim()) : undefined;

    if (trade.market === 'spot') {
      if (onUpdatePaperSpotTargets) {
        const res = onUpdatePaperSpotTargets(trade.rawPositionId, {
          stopLossPrice: parsedSl,
          takeProfitPrice: parsedTp,
        });
        setManageNotice({ tradeId: trade.id, ok: res.ok, text: res.message });
        reloadPaperTrades(false);
        return;
      }
      try {
        const raw = window.localStorage.getItem(SPOT_PAPER_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as BinanceBotState;
        const res = updatePaperSpotTargets(parsed, trade.rawPositionId, {
          stopLossPrice: parsedSl,
          takeProfitPrice: parsedTp,
        });
        if (res.updated) {
          window.localStorage.setItem(SPOT_PAPER_STORAGE_KEY, JSON.stringify(res.nextState));
          window.dispatchEvent(new Event(BOT_AUTO_REPORT_SYNCED_EVENT));
        }
        setManageNotice({ tradeId: trade.id, ok: res.updated, text: res.message });
        reloadPaperTrades(false);
      } catch {
        setManageNotice({ tradeId: trade.id, ok: false, text: 'Could not save Stop-Loss / Take-Profit.' });
      }
      return;
    }

    const futState = loadStoredPaperFuturesState() ?? createInitialFuturesPaperState();
    const res = updatePaperFuturesTargets(futState, trade.rawPositionId, {
      stopLossPrice: parsedSl,
      takeProfitPrice: parsedTp,
    });
    if (res.updated) {
      saveAndBroadcastPaperFuturesState(res.nextState);
    }
    setManageNotice({ tradeId: trade.id, ok: res.updated, text: res.message });
    reloadPaperTrades(false);
  };

  const handleCloseTrade = (trade: UnifiedPaperOpenTrade) => {
    if (trade.market === 'spot') {
      if (onClosePaperSpotPosition) {
        onClosePaperSpotPosition(trade.rawPositionId);
      } else {
        try {
          const raw = window.localStorage.getItem(SPOT_PAPER_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as BinanceBotState;
            const nextState = closeBinanceBotPositionManual(
              parsed,
              trade.rawPositionId,
              trade.livePrice
            );
            window.localStorage.setItem(SPOT_PAPER_STORAGE_KEY, JSON.stringify(nextState));
            window.dispatchEvent(new Event(BOT_AUTO_REPORT_SYNCED_EVENT));
          }
        } catch {
          // ignore
        }
      }
      setManagedTradeId(null);
      setManageNotice({
        ok: true,
        text: `Closed Paper Spot ${trade.pair} (${fmtSignedUsd(trade.unrealizedPnlUsdt)}) and returned virtual funds to Paper USDT vault.`,
      });
      reloadPaperTrades(false);
      return;
    }

    const futState = loadStoredPaperFuturesState();
    if (futState) {
      const nextState = closePaperFuturesPositionManual(
        futState,
        trade.rawPositionId,
        trade.livePrice
      );
      saveAndBroadcastPaperFuturesState(nextState);
    }
    setManagedTradeId(null);
    setManageNotice({
      ok: true,
      text: `Closed Paper Futures ${trade.pair} (${fmtSignedUsd(trade.unrealizedPnlUsdt)}) and booked P&L to virtual $10k Futures wallet.`,
    });
    reloadPaperTrades(false);
  };

  const handleJumpDesk = (trade: UnifiedPaperOpenTrade) => {
    const targetDesk: BotWorkspaceDesk = trade.market === 'futures' ? 'futures_paper' : 'paper';
    if (onJumpToDeskControls) {
      onJumpToDeskControls(targetDesk);
    } else {
      onSelectDesk(targetDesk);
    }
  };

  const spotCount = trades.filter((t) => t.market === 'spot').length;
  const futuresCount = trades.filter((t) => t.market === 'futures').length;
  const visibleTrades =
    filter === 'all' ? trades : trades.filter((t) => t.market === filter);

  const combinedPnl = visibleTrades.reduce((acc, t) => acc + t.unrealizedPnlUsdt, 0);
  const combinedCapital = visibleTrades.reduce((acc, t) => acc + t.capitalDeployedUsdt, 0);
  const combinedNotional = visibleTrades.reduce((acc, t) => acc + t.notionalValueUsdt, 0);
  const combinedRoe = combinedCapital > 0 ? (combinedPnl / combinedCapital) * 100 : 0;
  const beLockedCount = visibleTrades.filter((t) => t.breakEvenLocked).length;

  const pnlPositive = combinedPnl > 0;
  const pnlNegative = combinedPnl < 0;
  const scopeTitle =
    filter === 'futures'
      ? 'Open Trades — Paper Futures ($10k Sim)'
      : filter === 'spot'
        ? 'Open Trades — Paper Spot ($10k Sim)'
        : 'Open Trades — Paper Spot & Paper Futures';
  const scopeSubtitle =
    filter === 'futures'
      ? 'Paper Futures Only'
      : filter === 'spot'
        ? 'Paper Spot 1x Only'
        : 'Paper Spot 1x + Paper Futures';

  return (
    <section
      id="paper-open-trades-section"
      data-testid="paper-open-trades-section"
      data-active-filter={filter}
      aria-label="Paper Spot and Paper Futures Open Trades"
      className="rounded-xl border border-sky-500/25 dark:border-sky-500/25 bg-white dark:bg-[#091326] p-4 sm:p-5 space-y-4"
    >
      {/* Header Row — 1:1 Mirror of RealOpenTradesSection */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-sky-700 dark:text-sky-400">
              Virtual $10,000 Simulator Only
            </span>
            <span aria-hidden="true">·</span>
            <span>{scopeSubtitle}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num tabular-nums">
              Live Sync{' '}
              {new Date(lastSyncedIso).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
              {scopeTitle}
            </h2>
            <span
              data-testid="paper-open-active-count-badge"
              className="font-mono-num tabular-nums text-xs font-bold text-slate-600 dark:text-slate-300"
            >
              ({visibleTrades.length} active)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Filter paper open trades by market"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070D1B] border border-slate-200 dark:border-slate-800"
          >
            {(
              [
                { id: 'spot', label: `Paper Spot (${spotCount})` },
                { id: 'futures', label: `Paper Futures (${futuresCount})` },
                { id: 'all', label: `All (${trades.length})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`paper-open-filter-${opt.id}`}
                onClick={() => setFilter(opt.id)}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  filter === opt.id
                    ? 'bg-white dark:bg-sky-500/20 text-slate-900 dark:text-sky-200 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="paper-open-trades-refresh-btn"
            onClick={() => reloadPaperTrades(true)}
            disabled={refreshing}
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0A152A] hover:border-sky-500/60 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse paper open trades section' : 'Expand paper open trades section'}
            onClick={() => setExpanded((prev) => !prev)}
            className="h-10 w-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0A152A] text-slate-600 dark:text-slate-300 inline-flex items-center justify-center shrink-0"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 4-Metric KPI Strip — Strictly Scoped to Selected Market Filter */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? 'Active Paper Futures'
              : filter === 'spot'
                ? 'Active Paper Spot'
                : 'Active Paper Positions'}
          </p>
          <p
            data-testid="paper-open-kpi-count"
            className="mt-0.5 font-mono-num tabular-nums text-lg font-extrabold text-slate-900 dark:text-white"
          >
            {visibleTrades.length}
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? `${futuresCount} Paper Futures open`
              : filter === 'spot'
                ? `${spotCount} Paper Spot open`
                : `${spotCount} Spot · ${futuresCount} Futures`}
          </p>
        </div>

        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? 'Futures Unrealized P&L'
              : filter === 'spot'
                ? 'Spot Unrealized P&L'
                : 'Live Unrealized P&L'}
          </p>
          <p
            data-testid="paper-open-kpi-pnl"
            className={`mt-0.5 font-mono-num tabular-nums text-lg font-extrabold inline-flex items-center gap-1 ${
              pnlPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : pnlNegative
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
            }`}
          >
            {pnlPositive ? (
              <TrendingUp className="w-4 h-4 shrink-0" />
            ) : pnlNegative ? (
              <TrendingDown className="w-4 h-4 shrink-0" />
            ) : null}
            <span>{fmtSignedUsd(combinedPnl)}</span>
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            Net ROE {fmtSignedPct(combinedRoe)}
          </p>
        </div>

        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filter === 'futures'
              ? 'Virtual Futures Margin'
              : filter === 'spot'
                ? 'Virtual Spot Capital'
                : 'Virtual Margin Deployed'}
          </p>
          <p
            data-testid="paper-open-kpi-capital"
            className="mt-0.5 font-mono-num tabular-nums text-lg font-extrabold text-slate-900 dark:text-white"
          >
            ${combinedCapital.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            Exposure ${combinedNotional.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>

        <div className="py-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">Simulator Shield Status</p>
          <p
            data-testid="paper-open-kpi-shield"
            className="mt-0.5 font-mono-num tabular-nums text-lg font-extrabold text-slate-900 dark:text-white"
          >
            {visibleTrades.length} / {visibleTrades.length} Guarded
          </p>
          <p className="text-[11px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
            {beLockedCount} Break-Even Locked
          </p>
        </div>
      </div>

      {manageNotice && !manageNotice.tradeId && (
        <div
          data-testid="paper-manage-global-notice"
          className={`px-3 py-2 rounded-lg border text-xs font-semibold ${
            manageNotice.ok
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {manageNotice.text}
        </div>
      )}

      {/* Body */}
      {expanded && (
        <>
          {visibleTrades.length === 0 ? (
            <div
              data-testid="paper-open-trades-empty"
              className="py-6 px-4 rounded-lg border border-dashed border-sky-300/60 dark:border-sky-800/60 bg-sky-50/40 dark:bg-[#071022] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-sm font-display font-bold text-slate-900 dark:text-white">
                  {filter === 'all'
                    ? 'No Paper Spot or Paper Futures trades are currently open'
                    : filter === 'spot'
                      ? 'No Paper Spot positions are currently open'
                      : 'No Paper Futures positions are currently open'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
                  Practice with virtual $10,000 USDT ($0 real risk) using the exact same Entry,
                  Mark Price, P&amp;L, SL/TP, Break-Even, and Trailing controls as Real Bot.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectDesk('paper')}
                  className="h-10 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Open Paper Spot</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectDesk('futures_paper')}
                  className="h-10 px-4 rounded-lg border border-indigo-400/50 bg-white dark:bg-[#0B152A] hover:border-indigo-400 text-slate-800 dark:text-indigo-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <span>Open Paper Futures</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {slicePreviewItems(visibleTrades, showAllTrades, 4).visibleItems.map((trade) => {
                const isUp = trade.unrealizedPnlUsdt > 0;
                const isDown = trade.unrealizedPnlUsdt < 0;
                const isManaging = managedTradeId === trade.id;
                return (
                  <article key={trade.id} className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span
                            className={`font-bold ${
                              trade.market === 'futures'
                                ? 'text-indigo-700 dark:text-indigo-300'
                                : 'text-sky-700 dark:text-sky-400'
                            }`}
                          >
                            {trade.market === 'futures'
                              ? `Paper Futures · ${trade.leverage}x Isolated`
                              : 'Paper Spot · 1x'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-bold ${
                              trade.side === 'SHORT'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {trade.side}
                          </span>
                          {trade.openedAtIso && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num tabular-nums">
                                Opened {formatTradeDateTime(trade.openedAtIso)}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-3">
                          <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                            {trade.pair}
                          </h3>
                          <span className="font-mono-num tabular-nums text-xs text-slate-600 dark:text-slate-300">
                            Qty {fmtQty(trade.quantity)} {trade.symbol}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-left sm:text-right">
                          <p
                            className={`font-mono-num tabular-nums text-base font-extrabold ${
                              isUp
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isDown
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {fmtSignedUsd(trade.unrealizedPnlUsdt)}
                          </p>
                          <p
                            className={`font-mono-num tabular-nums text-xs font-semibold ${
                              isUp
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isDown
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {trade.market === 'futures' ? 'ROE ' : 'P&L '}
                            {fmtSignedPct(trade.unrealizedPnlPct)}
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-expanded={isManaging}
                          aria-label={`Manage ${trade.pair} paper position`}
                          data-testid={`paper-manage-btn-${trade.id}`}
                          onClick={() => handleToggleManage(trade)}
                          className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            isManaging
                              ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-700 hover:border-sky-500/60 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>{isManaging ? 'Hide Manage' : 'Manage'}</span>
                          {isManaging ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2.5 text-xs">
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Entry Price</p>
                        <p className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                          {fmtPrice(trade.entryPrice)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {trade.market === 'futures' ? 'Live Mark Price' : 'Live Spot Price'}
                        </p>
                        <p className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                          {fmtPrice(trade.livePrice)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {trade.market === 'futures' ? 'Virtual Margin / Size' : 'Cost / Value'}
                        </p>
                        <p className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                          ${trade.capitalDeployedUsdt.toFixed(2)} / ${trade.notionalValueUsdt.toFixed(2)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Stop-Loss</p>
                        <p className="font-mono-num tabular-nums font-bold text-rose-600 dark:text-rose-400">
                          {fmtPrice(trade.stopLossPrice)}
                          {trade.distanceToSlPct !== null && (
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              {' '}
                              ({fmtSignedPct(trade.distanceToSlPct)})
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Take-Profit</p>
                        <p className="font-mono-num tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {fmtPrice(trade.takeProfitPrice)}
                          {trade.distanceToTpPct !== null && (
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              {' '}
                              ({fmtSignedPct(trade.distanceToTpPct)})
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {trade.market === 'futures' ? 'Liq Price / Peak' : 'Peak Seen'}
                        </p>
                        <p className="font-mono-num tabular-nums font-bold text-slate-800 dark:text-slate-200">
                          {trade.market === 'futures'
                            ? fmtPrice(trade.liquidationPrice)
                            : fmtPrice(trade.peakFavorablePrice)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          <span>Simulator Guard Active</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            trade.breakEvenLocked
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : ''
                          }
                        >
                          {trade.breakEvenLocked ? 'Break-Even Locked' : 'Break-Even Pending'}
                        </span>
                        {trade.trailingArmed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                              Peak Trailing Active
                            </span>
                          </>
                        )}
                        {trade.partialTp1Taken && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              TP1 Partial Booked
                            </span>
                          </>
                        )}
                      </div>

                      {trade.slToTpProgressPct !== null && (
                        <div className="w-full sm:w-56 space-y-1">
                          <div className="flex justify-between text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
                            <span>SL</span>
                            <span>{trade.slToTpProgressPct.toFixed(0)}% to TP</span>
                            <span>TP</span>
                          </div>
                          <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isUp
                                  ? 'bg-emerald-500'
                                  : isDown
                                    ? 'bg-rose-500'
                                    : 'bg-sky-500'
                              }`}
                              style={{ width: `${trade.slToTpProgressPct}%` }}
                            />
                            {trade.entryMarkerPct !== null && (
                              <span
                                aria-hidden="true"
                                className="absolute top-0 bottom-0 w-0.5 bg-slate-900 dark:bg-white"
                                style={{ left: `${trade.entryMarkerPct}%` }}
                              />
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {isManaging && (
                      <div
                        data-testid={`paper-manage-panel-${trade.id}`}
                        className="mt-2 p-3.5 rounded-xl border border-sky-500/35 bg-sky-50/70 dark:bg-[#071022] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-extrabold text-sky-800 dark:text-sky-300">
                              Manage {trade.pair} ({trade.market === 'futures' ? 'Paper Futures' : 'Paper Spot'})
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400">
                              Break-Even Target:{' '}
                              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                                {fmtPrice(trade.breakEvenTargetPrice)}
                              </span>{' '}
                              · Peak:{' '}
                              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                                {fmtPrice(trade.peakFavorablePrice)}
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            data-testid={`paper-manage-jump-desk-${trade.id}`}
                            onClick={() => handleJumpDesk(trade)}
                            className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B152A] hover:border-sky-500/60 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                          >
                            <span>
                              {trade.market === 'futures'
                                ? 'Open Futures Stress Tab'
                                : 'Open Positions & Stress Tab'}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {manageNotice && manageNotice.tradeId === trade.id && (
                          <div
                            data-testid={`paper-manage-notice-${trade.id}`}
                            className={`px-3 py-2 rounded-lg border text-xs font-semibold ${
                              manageNotice.ok
                                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {manageNotice.text}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => handleSaveTargets(e, trade)}
                          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end"
                        >
                          <label className="block space-y-1">
                            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Stop-Loss Price (USDT)
                            </span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={slInput}
                              onChange={(e) => setSlInput(e.target.value)}
                              data-testid={`paper-manage-sl-input-${trade.id}`}
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A1428] text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Take-Profit Price (USDT)
                            </span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={tpInput}
                              onChange={(e) => setTpInput(e.target.value)}
                              data-testid={`paper-manage-tp-input-${trade.id}`}
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A1428] text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                            />
                          </label>

                          <button
                            type="submit"
                            data-testid={`paper-manage-save-targets-${trade.id}`}
                            className="h-9 px-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap transition-colors"
                          >
                            Update SL / TP
                          </button>
                        </form>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            data-testid={`paper-manage-lock-be-${trade.id}`}
                            disabled={trade.breakEvenLocked}
                            onClick={() => handleLockBreakEven(trade)}
                            className="h-9 px-3 rounded-lg border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-800 dark:text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-55 transition-colors"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {trade.breakEvenLocked
                                ? 'Break-Even Locked'
                                : 'Lock Break-Even SL'}
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid={`paper-manage-close-trade-${trade.id}`}
                            onClick={() => handleCloseTrade(trade)}
                            className={`h-9 px-3.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                              isUp
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'bg-rose-600 hover:bg-rose-700'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>
                              {isUp
                                ? `Book ${fmtSignedUsd(trade.unrealizedPnlUsdt)} & Close`
                                : 'Close Trade at Market'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            <ShowMoreAssetsButton
              totalCount={visibleTrades.length}
              visibleCount={slicePreviewItems(visibleTrades, showAllTrades, 4).visibleCount}
              defaultLimit={4}
              expanded={showAllTrades}
              onToggle={() => setShowAllTrades((v) => !v)}
              nounPlural="open trades"
              accent="indigo"
              testId="paper-open-trades-show-more-btn"
            />
          </>
          )}
        </>
      )}
    </section>
  );
};

