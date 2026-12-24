import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Play,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import { evaluateAssetScreenerRow } from '../utils/screener';
import {
  DURATION_META,
  DURATION_ORDER,
  PRESET_VALIDATION_STAKES_USD,
  type ValidationDurationBucket,
  type ValidationSignalType,
} from '../utils/tradeValidation';
import {
  DEFAULT_PAPER_STARTING_BALANCE_USD,
  type PaperPortfolioSummary,
  type PaperTradeSide,
} from '../utils/paperTrading';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';
import type { BotPnlTradeRecord } from '../utils/botPnlAnalytics';

interface PaperTradingDeskProps {
  marketAssets: GlobalMarketAsset[];
  baseCurrency: CurrencyCode;
  stakeUsd: number;
  onChangeStakeUsd: (val: number) => void;
  summary: PaperPortfolioSummary;
  compact?: boolean;
  assetFilterSymbol?: string;
  archivedClosedRecords?: BotPnlTradeRecord[];
  onExecuteOrder: (params: {
    asset: GlobalMarketAsset;
    side: PaperTradeSide;
    stakeUsd: number;
    durationBucket: ValidationDurationBucket;
    signalType: ValidationSignalType;
  }) => { ok: boolean; message: string };
  onClosePosition: (tradeId: string) => void;
  onDeleteTrade: (tradeId: string) => void;
  onResetWallet: () => void;
}

function formatUsdPrice(price: number): string {
  if (price < 1) return `$${price.toFixed(4)}`;
  return `$${price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const PaperTradingDesk: React.FC<PaperTradingDeskProps> = ({
  marketAssets,
  baseCurrency,
  stakeUsd,
  onChangeStakeUsd,
  summary,
  compact = false,
  assetFilterSymbol,
  archivedClosedRecords = [],
  onExecuteOrder,
  onClosePosition,
  onDeleteTrade,
  onResetWallet,
}) => {
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    () => assetFilterSymbol ?? marketAssets[0]?.symbol ?? 'BTC'
  );
  const [durationBucket, setDurationBucket] = useState<ValidationDurationBucket>('swing');
  const [sideOverride, setSideOverride] = useState<PaperTradeSide | null>(null);
  const [activeTab, setActiveTab] = useState<'open' | 'closed'>('open');
  const [showResetArchive, setShowResetArchive] = useState<boolean>(false);
  const [showAllOpen, setShowAllOpen] = useState<boolean>(false);
  const [showAllClosed, setShowAllClosed] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    setShowAllOpen(false);
    setShowAllClosed(false);
  }, [assetFilterSymbol, activeTab]);

  useEffect(() => {
    if (assetFilterSymbol) {
      setSelectedSymbol(assetFilterSymbol);
      setSideOverride(null);
    }
  }, [assetFilterSymbol]);

  useEffect(() => {
    if (!marketAssets.some((a) => a.symbol === selectedSymbol) && marketAssets[0]) {
      setSelectedSymbol(marketAssets[0].symbol);
    }
  }, [marketAssets, selectedSymbol]);

  const activeAsset = useMemo(
    () => marketAssets.find((a) => a.symbol === selectedSymbol) ?? marketAssets[0],
    [marketAssets, selectedSymbol]
  );

  const liveAiSignal = useMemo((): {
    signalType: ValidationSignalType;
    recommendedSide: PaperTradeSide;
    livePriceUsd: number;
    bullishPct: number;
  } | null => {
    if (!activeAsset) return null;
    const screener = evaluateAssetScreenerRow(activeAsset, baseCurrency);
    const livePriceUsd = convertCurrency(activeAsset.price, activeAsset.currency, 'USD');

    let signalType: ValidationSignalType = 'BUY';
    if (screener.signal === 'STRONG BUY') {
      signalType = 'STRONG BUY';
    } else if (screener.signal === 'BUY') {
      signalType = 'BUY';
    } else if (screener.longTermDca.isContrarianDipOpportunity) {
      signalType = 'DEEP DIP DCA';
    } else if (screener.signal === 'SELL' || screener.signal === 'STRONG SELL') {
      signalType = 'AVOID / SELL';
    }

    const recommendedSide: PaperTradeSide =
      signalType === 'AVOID / SELL' ? 'SHORT' : 'LONG';

    return {
      signalType,
      recommendedSide,
      livePriceUsd,
      bullishPct: screener.bullishPct,
    };
  }, [activeAsset, baseCurrency]);

  const effectiveSide: PaperTradeSide =
    sideOverride ?? liveAiSignal?.recommendedSide ?? 'LONG';

  const handlePlaceVirtualTrade = () => {
    if (!activeAsset || !liveAiSignal) return;
    const res = onExecuteOrder({
      asset: activeAsset,
      side: effectiveSide,
      stakeUsd,
      durationBucket,
      signalType: liveAiSignal.signalType,
    });
    setFeedback({ kind: res.ok ? 'success' : 'error', text: res.message });
    if (res.ok) {
      setActiveTab('open');
    }
  };

  const visibleOpen = useMemo(
    () =>
      assetFilterSymbol
        ? summary.openPositions.filter((p) => p.trade.symbol === assetFilterSymbol)
        : summary.openPositions,
    [summary.openPositions, assetFilterSymbol]
  );

  const visibleClosed = useMemo(
    () =>
      assetFilterSymbol
        ? summary.closedPositions.filter((p) => p.trade.symbol === assetFilterSymbol)
        : summary.closedPositions,
    [summary.closedPositions, assetFilterSymbol]
  );

  const openPreview = useMemo(
    () => slicePreviewItems(visibleOpen, showAllOpen, 4),
    [visibleOpen, showAllOpen]
  );

  const closedPreview = useMemo(
    () => slicePreviewItems(visibleClosed, showAllClosed, 4),
    [visibleClosed, showAllClosed]
  );

  return (
    <div
      data-testid="paper-trading-desk"
      className="rounded-2xl border-2 border-emerald-500/40 bg-white dark:bg-[#0B1222] overflow-hidden shadow-sm"
    >
      {/* Top Bar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Virtual Paper Trading Simulator (Live Market Prices)
            </h3>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              Virtual Currency · Zero Risk
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Execute dummy trades with virtual funds ({formatMoney(summary.startingBalanceInBase, baseCurrency)} starting wallet) and verify our AI signals live in real time.
          </p>
        </div>

        <button
          type="button"
          data-testid="paper-reset-btn"
          onClick={() => {
            onResetWallet();
            setFeedback({
              kind: 'success',
              text: `Virtual wallet reset to $${DEFAULT_PAPER_STARTING_BALANCE_USD.toLocaleString()} (${formatMoney(summary.startingBalanceInBase, baseCurrency)}).`,
            });
          }}
          className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2E] hover:border-amber-500/50 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset $10K Wallet</span>
        </button>
      </div>

      {/* 4 Virtual Portfolio & AI Validation KPI Cards */}
      <div
        className={`p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 grid gap-3 ${
          compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
        }`}
      >
        <div className="p-3.5 rounded-xl bg-slate-50/85 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Virtual Cash Available</span>
            <Coins className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5D06F]" />
          </div>
          <p
            data-testid="paper-virtual-cash"
            className="text-lg sm:text-xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1"
          >
            {formatMoney(summary.availableCashInBase, baseCurrency)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Invested: {formatMoney(summary.investedCapitalInBase, baseCurrency)} ({summary.openCount} open)
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50/85 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Total Virtual Equity</span>
            <Wallet className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          </div>
          <p
            data-testid="paper-total-equity"
            className="text-lg sm:text-xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1"
          >
            {formatMoney(summary.totalEquityInBase, baseCurrency)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Return: {summary.totalReturnPct >= 0 ? '+' : ''}
            {summary.totalReturnPct.toFixed(2)}% vs start
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50/85 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Live Paper P&amp;L</span>
            {summary.totalPnlUsd >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            )}
          </div>
          <p
            data-testid="paper-total-pnl"
            className={`text-lg sm:text-xl font-extrabold font-mono-num mt-1 ${
              summary.totalPnlUsd >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {summary.totalPnlInBase >= 0 ? '+' : ''}
            {formatMoney(summary.totalPnlInBase, baseCurrency)}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            Open {summary.unrealizedPnlInBase >= 0 ? '+' : ''}
            {formatMoney(summary.unrealizedPnlInBase, baseCurrency, true)} · Realized{' '}
            {summary.realizedPnlInBase >= 0 ? '+' : ''}
            {formatMoney(summary.realizedPnlInBase, baseCurrency, true)}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50/85 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span>Validated AI Signal Rate</span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p
            data-testid="paper-success-rate"
            className="text-lg sm:text-xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1"
          >
            {summary.paperSuccessRatePct !== null
              ? `${summary.paperSuccessRatePct.toFixed(1)}%`
              : '—'}
          </p>
          <p className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
            {summary.totalTrades > 0
              ? `${summary.winningTrades} winning · ${summary.losingTrades} losing (${summary.totalTrades} total)`
              : 'Execute a dummy trade to start validating'}
          </p>
        </div>
      </div>

      {/* Execution Ticket + Positions Grid */}
      <div
        className={`p-4 sm:p-5 grid gap-5 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'
        }`}
      >
        {/* Left: Virtual Order Execution Ticket */}
        <div
          className={`${
            compact ? '' : 'xl:col-span-5'
          } p-4 rounded-xl bg-slate-50/80 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Execute Virtual Trade
            </h4>
            {liveAiSignal && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded border whitespace-nowrap ${
                  liveAiSignal.signalType === 'AVOID / SELL'
                    ? 'text-amber-800 dark:text-amber-300 bg-amber-500/14 border-amber-500/35'
                    : 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/30'
                }`}
              >
                AI Signal: {liveAiSignal.signalType} ({liveAiSignal.bullishPct}% Bullish)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="desk-paper-asset"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Asset (Live Market Feed)
              </label>
              <select
                id="desk-paper-asset"
                data-testid="desk-paper-asset-select"
                value={selectedSymbol}
                disabled={Boolean(assetFilterSymbol)}
                onChange={(e) => {
                  setSelectedSymbol(e.target.value);
                  setSideOverride(null);
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-white disabled:opacity-75"
              >
                {marketAssets.slice(0, 24).map((a) => (
                  <option key={a.symbol} value={a.symbol}>
                    {a.symbol} · {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="desk-paper-horizon"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Target Horizon
              </label>
              <select
                id="desk-paper-horizon"
                data-testid="desk-paper-horizon-select"
                value={durationBucket}
                onChange={(e) => setDurationBucket(e.target.value as ValidationDurationBucket)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs font-semibold text-slate-900 dark:text-white"
              >
                {DURATION_ORDER.map((b) => (
                  <option key={b} value={b}>
                    {DURATION_META[b].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Direction Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="paper-side-long"
              onClick={() => setSideOverride('LONG')}
              className={`h-9 rounded-lg text-xs font-bold border transition-colors ${
                effectiveSide === 'LONG'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
              }`}
            >
              BUY / LONG
            </button>
            <button
              type="button"
              data-testid="paper-side-short"
              onClick={() => setSideOverride('SHORT')}
              className={`h-9 rounded-lg text-xs font-bold border transition-colors ${
                effectiveSide === 'SHORT'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-500/50'
              }`}
            >
              SELL / SHORT
            </button>
          </div>

          {/* Quick Virtual Stake Row */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              <span>Virtual Order Size (USD)</span>
              {liveAiSignal && (
                <span className="font-mono-num text-slate-700 dark:text-slate-200">
                  Live: {formatUsdPrice(liveAiSignal.livePriceUsd)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_VALIDATION_STAKES_USD.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeStakeUsd(preset)}
                  className={`h-8 px-3 rounded-lg text-xs font-bold font-mono-num border transition-colors ${
                    stakeUsd === preset
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-white dark:bg-[#111A2E] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-amber-500/50'
                  }`}
                >
                  ${preset.toLocaleString()}
                </button>
              ))}
              <span className="text-[11px] font-mono-num text-slate-600 dark:text-slate-300 ml-auto">
                ≈ {formatMoney(convertCurrency(stakeUsd, 'USD', baseCurrency), baseCurrency)}
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="execute-paper-trade-btn"
            onClick={handlePlaceVirtualTrade}
            className={`w-full h-10 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors ${
              effectiveSide === 'LONG'
                ? 'bg-[#0D6E4F] hover:bg-[#0A5940]'
                : 'bg-rose-700 hover:bg-rose-800'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              Execute Virtual {effectiveSide === 'LONG' ? 'BUY' : 'SELL'} (${stakeUsd.toLocaleString()}) · {activeAsset?.symbol}
            </span>
          </button>

          {feedback && (
            <p
              data-testid="paper-order-feedback"
              className={`text-[11px] rounded-lg px-3 py-2 border ${
                feedback.kind === 'success'
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/25'
                  : 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/25'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>

        {/* Right: Open Positions & Closed History */}
        <div
          className={`${
            compact ? '' : 'xl:col-span-7'
          } flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-[#0D1528] overflow-hidden`}
        >
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-white dark:bg-[#0F172A]">
            <div role="tablist" aria-label="Paper trading positions tabs" className="flex items-center gap-1.5">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'open'}
                data-testid="paper-tab-open"
                onClick={() => setActiveTab('open')}
                className={`h-7 px-3 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'open'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Open Positions ({visibleOpen.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'closed'}
                data-testid="paper-tab-closed"
                onClick={() => setActiveTab('closed')}
                className={`h-7 px-3 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'closed'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Closed History ({visibleClosed.length})
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {archivedClosedRecords.length > 0 && activeTab === 'closed' && (
                <button
                  type="button"
                  data-testid="manual-paper-toggle-reset-archive-btn"
                  onClick={() => setShowResetArchive((v) => !v)}
                  className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition-colors ${
                    showResetArchive
                      ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {showResetArchive
                    ? `Current Session (${visibleClosed.length})`
                    : `View Reset Archive (${archivedClosedRecords.length})`}
                </button>
              )}
              <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                Marked to Live Feed
              </span>
            </div>
          </div>

          <div className="p-3 space-y-2">
            {activeTab === 'closed' && showResetArchive ? (
              archivedClosedRecords.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    No archived paper trades yet
                  </p>
                </div>
              ) : (
                slicePreviewItems(archivedClosedRecords, showAllClosed, 4).visibleItems.map((r) => (
                  <div
                    key={r.id}
                    data-testid="manual-paper-archived-row"
                    className="p-3 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {r.symbol}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {r.side} · {r.note}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-1">
                        Entry {formatUsdPrice(r.entryPrice)} → Exit {formatUsdPrice(r.exitPrice ?? r.entryPrice)} · Stake ${r.orderUsdt}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-extrabold font-mono-num shrink-0 ${
                        r.netPnlUsdt >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {r.netPnlUsdt >= 0 ? '+' : ''}
                      {formatMoney(convertCurrency(r.netPnlUsdt, 'USD', baseCurrency), baseCurrency)} (
                      {r.roiPct >= 0 ? '+' : ''}
                      {r.roiPct.toFixed(2)}%)
                    </span>
                  </div>
                ))
              )
            ) : activeTab === 'open' ? (
              visibleOpen.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    No open virtual positions yet
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Click &ldquo;Execute Virtual BUY / SELL&rdquo; to open a dummy trade against live prices and verify AI signal accuracy.
                  </p>
                </div>
              ) : (
                openPreview.visibleItems.map((ep) => {
                  const isShort = ep.trade.side === 'SHORT' || (!ep.trade.side && ep.trade.signalType === 'AVOID / SELL');
                  return (
                    <div
                      key={ep.trade.id}
                      data-testid={`desk-open-row-${ep.trade.symbol}`}
                      className="p-3 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {ep.trade.symbol}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                              isShort
                                ? 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/30'
                                : 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
                            }`}
                          >
                            {isShort ? 'SHORT' : 'LONG'}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                            {ep.trade.signalType}
                          </span>
                          <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                            ${ep.trade.stakeUsd} · {ep.elapsedLabel}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-1">
                          Entry {formatUsdPrice(ep.trade.entryPriceUsd)} → Live{' '}
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {formatUsdPrice(ep.currentPriceUsd)}
                          </span>{' '}
                          · T1 {formatUsdPrice(ep.trade.target1PriceUsd)} · SL{' '}
                          {formatUsdPrice(ep.trade.stopLossPriceUsd)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                        <div className="text-left sm:text-right font-mono-num">
                          <p
                            className={`text-xs font-extrabold ${
                              ep.pnlUsd >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {ep.pnlInBase >= 0 ? '+' : ''}
                            {formatMoney(ep.pnlInBase, baseCurrency)} ({ep.pnlPct >= 0 ? '+' : ''}
                            {ep.pnlPct.toFixed(2)}%)
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {ep.status}
                          </p>
                        </div>
                        <button
                          type="button"
                          data-testid={`close-paper-trade-${ep.trade.symbol}`}
                          onClick={() => onClosePosition(ep.trade.id)}
                          className="h-7 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[11px] font-bold text-amber-800 dark:text-[#FDE68A] whitespace-nowrap transition-colors"
                        >
                          Close at Market
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete paper trade ${ep.trade.symbol}`}
                          onClick={() => onDeleteTrade(ep.trade.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )
            ) : visibleClosed.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  No closed paper trades yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Close any open position at market price to lock in realized virtual P&amp;L.
                </p>
              </div>
            ) : (
              closedPreview.visibleItems.map((ep) => {
                const isWin = ep.pnlUsd >= 0;
                return (
                  <div
                    key={ep.trade.id}
                    data-testid={`desk-closed-row-${ep.trade.symbol}`}
                    className="p-3 rounded-xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isWin ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {ep.trade.symbol}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {ep.trade.side ?? 'LONG'} · {ep.trade.signalType}
                        </span>
                        <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                          Stake ${ep.trade.stakeUsd}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-1">
                        Entry {formatUsdPrice(ep.trade.entryPriceUsd)} → Exit{' '}
                        {formatUsdPrice(ep.trade.exitPriceUsd ?? ep.currentPriceUsd)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-extrabold font-mono-num ${
                          isWin
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {ep.pnlInBase >= 0 ? '+' : ''}
                        {formatMoney(ep.pnlInBase, baseCurrency)} ({ep.pnlPct >= 0 ? '+' : ''}
                        {ep.pnlPct.toFixed(2)}%)
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove closed trade ${ep.trade.symbol}`}
                        onClick={() => onDeleteTrade(ep.trade.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="px-3 pb-3">
            {activeTab === 'open' ? (
              <ShowMoreAssetsButton
                totalCount={openPreview.totalCount}
                visibleCount={openPreview.visibleCount}
                defaultLimit={4}
                expanded={openPreview.isExpanded}
                onToggle={() => setShowAllOpen((v) => !v)}
                nounPlural="positions"
                testId="paper-desk-open-show-more-btn"
                accent="emerald"
              />
            ) : (
              <ShowMoreAssetsButton
                totalCount={closedPreview.totalCount}
                visibleCount={closedPreview.visibleCount}
                defaultLimit={4}
                expanded={closedPreview.isExpanded}
                onToggle={() => setShowAllClosed((v) => !v)}
                nounPlural="trades"
                testId="paper-desk-closed-show-more-btn"
                accent="amber"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
