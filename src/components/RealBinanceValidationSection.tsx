import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import {
  formatHoldDurationCompact,
  type BinanceRealValidationReport,
  type RealDurationBucket,
} from '../utils/binanceRealValidation';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface RealBinanceValidationSectionProps {
  report: BinanceRealValidationReport | null;
  loading: boolean;
  errorMsg: string | null;
  baseCurrency: CurrencyCode;
  compact?: boolean;
  onRefresh: () => void;
  onSwitchToPaperSimulator?: () => void;
}

function fmtPrice(px: number): string {
  if (!Number.isFinite(px) || px <= 0) return '$0.00';
  if (px >= 1000) return `$${px.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (px >= 1) return `$${px.toFixed(2)}`;
  if (px >= 0.01) return `$${px.toFixed(4)}`;
  return `$${px.toFixed(6)}`;
}

function fmtQty(qty: number): string {
  if (!Number.isFinite(qty) || qty === 0) return '0';
  if (qty >= 100) return qty.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (qty >= 1) return qty.toLocaleString('en-US', { maximumFractionDigits: 4 });
  return qty.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
}

export const RealBinanceValidationSection: React.FC<RealBinanceValidationSectionProps> = ({
  report,
  loading,
  errorMsg,
  baseCurrency,
  compact = false,
  onRefresh,
  onSwitchToPaperSimulator,
}) => {
  const [durationFilter, setDurationFilter] = useState<'all' | RealDurationBucket>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllOpenPositions, setShowAllOpenPositions] = useState(false);
  const [showAllClosedTrades, setShowAllClosedTrades] = useState(false);

  React.useEffect(() => {
    setShowAllClosedTrades(false);
  }, [durationFilter, searchQuery]);

  const toBase = (usd: number) => convertCurrency(usd, 'USD', baseCurrency);
  const fmtBase = (usd: number, compactNum = false) =>
    formatMoney(toBase(usd), baseCurrency, compactNum);
  const fmtSignedBase = (usd: number) =>
    `${usd >= 0 ? '+' : '-'}${formatMoney(Math.abs(toBase(usd)), baseCurrency)}`;

  const filteredClosedTrades = useMemo(() => {
    if (!report) return [];
    const q = searchQuery.trim().toUpperCase();
    return report.closedTrades.filter((t) => {
      if (durationFilter !== 'all' && t.durationBucket !== durationFilter) return false;
      if (
        q &&
        !t.symbol.includes(q) &&
        !t.pair.toUpperCase().includes(q) &&
        !(t.orderId || '').includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [report, durationFilter, searchQuery]);

  const openPositionsPreview = useMemo(
    () => slicePreviewItems(report?.openPositions ?? [], showAllOpenPositions, 4),
    [report?.openPositions, showAllOpenPositions]
  );

  const closedTradesPreview = useMemo(
    () => slicePreviewItems(filteredClosedTrades, showAllClosedTrades, 5),
    [filteredClosedTrades, showAllClosedTrades]
  );

  const chartData = useMemo(() => {
    if (!report) return [];
    return report.equityCurve.map((pt) => ({
      ...pt,
      cumulativePnlBase: Number(toBase(pt.cumulativePnlUsd).toFixed(2)),
    }));
  }, [report, baseCurrency]);

  if (loading && !report) {
    return (
      <div
        data-testid="real-binance-validation-section"
        className="p-6 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 text-center space-y-2"
      >
        <RefreshCw className="w-5 h-5 text-emerald-500 animate-spin mx-auto" />
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          Syncing Real Binance Account Performance &amp; Trade Proof...
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Fetching live wallets, open positions, active exchange orders &amp; executed trade fills directly from Binance
        </p>
      </div>
    );
  }

  return (
    <div data-testid="real-binance-validation-section" className="space-y-5">
      {/* 1. Real Binance Live Account Summary (Replaces Dummy $10,000 Virtual Paper Wallet) */}
      <div className="rounded-2xl border border-emerald-500/30 bg-white dark:bg-[#0B1222] overflow-hidden">
        <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-500/10 via-transparent to-amber-500/10 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-500 shrink-0" />
              <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Real Binance Account Wallet (Live Funds)
              </h3>
              {report?.connected ? (
                <span
                  data-testid="real-validation-status-badge"
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  Live API · {report.endpointHost}
                </span>
              ) : (
                <span
                  data-testid="real-validation-status-badge"
                  className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                >
                  <AlertCircle className="w-3 h-3" />
                  Binance Not Connected
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              100% real balances, open exchange orders &amp; FIFO-matched trade P&amp;L fetched directly from your Binance account (zero dummy/simulated numbers).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="refresh-real-validation-btn"
              onClick={onRefresh}
              disabled={loading}
              className="h-9 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync Live
            </button>
          </div>
        </div>

        {(errorMsg || (report && !report.connected)) && (
          <div
            role="status"
            className="mx-4 sm:mx-5 mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>{errorMsg || report?.message}</span>
          </div>
        )}

        {/* Real Account Equity KPI Grid */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Real Available Cash / Free</span>
                <Wallet className="w-4 h-4 text-amber-500" />
              </div>
              <p
                data-testid="real-wallet-available"
                className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1.5"
              >
                {fmtBase(report?.account.availableUsd ?? 0)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono-num">
                Locked / In Orders: {fmtBase(report?.account.lockedUsd ?? 0)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Total Real Binance Equity</span>
                <Layers className="w-4 h-4 text-sky-500" />
              </div>
              <p
                data-testid="real-wallet-total-equity"
                className="text-2xl font-extrabold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1.5"
              >
                {fmtBase(report?.account.grandTotalUsd ?? 0)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono-num">
                {report?.account.uniqueAssetsCount ?? 0} unique coins across all wallets
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Live Real Account P&amp;L</span>
                {(report?.kpis.combinedNetPnlUsd ?? 0) >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-500" />
                )}
              </div>
              <p
                data-testid="real-combined-pnl"
                className={`text-2xl font-extrabold font-mono-num mt-1.5 ${
                  (report?.kpis.combinedNetPnlUsd ?? 0) >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {fmtSignedBase(report?.kpis.combinedNetPnlUsd ?? 0)}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono-num">
                Open {fmtSignedBase(report?.kpis.unrealizedPnlUsd ?? 0)} · Realized{' '}
                {fmtSignedBase(report?.kpis.realizedNetPnlUsd ?? 0)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Active Open Positions</span>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1.5">
                {report?.kpis.openPositionsCount ?? 0}{' '}
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  ({fmtBase(report?.kpis.openCurrentValueUsd ?? 0)})
                </span>
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono-num">
                {report?.kpis.protectedOpenCount ?? 0}/{report?.kpis.openPositionsCount ?? 0} with live exchange TP/SL
              </p>
            </div>
          </div>

          {/* 5-Wallet Live Breakdown Strip */}
          {report && report.account.wallets.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {report.account.wallets.map((w) => (
                <div
                  key={w.wallet}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                      {w.label}
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                      {w.assetCount}
                    </span>
                  </div>
                  <p className="text-sm font-bold font-mono-num text-slate-900 dark:text-white mt-1">
                    {fmtBase(w.totalUsdValue)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Four Real Performance Proof KPI Cards (Replaces Dummy Simulated Backtest KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Real Binance Win Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p
            data-testid="real-validation-win-rate"
            className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1.5"
          >
            {report?.kpis.winRatePct !== null && report?.kpis.winRatePct !== undefined
              ? `${report.kpis.winRatePct.toFixed(1)}%`
              : '—'}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
            {report?.kpis.wins ?? 0} wins · {report?.kpis.losses ?? 0} losses ·{' '}
            {report?.kpis.openPositionsCount ?? 0} open
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Real Executed Net P&amp;L</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p
            data-testid="real-validation-net-pnl"
            className={`text-2xl font-extrabold font-mono-num mt-1.5 ${
              (report?.kpis.realizedNetPnlUsd ?? 0) >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {fmtSignedBase(report?.kpis.realizedNetPnlUsd ?? 0)}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
            Across {report?.kpis.closedTradesCount ?? 0} real closed fill
            {(report?.kpis.closedTradesCount ?? 0) === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Real Profit Factor</span>
            <Award className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
          </div>
          <p className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white mt-1.5">
            {report?.kpis.profitFactor !== null && report?.kpis.profitFactor !== undefined
              ? `${report.kpis.profitFactor.toFixed(2)}x`
              : '—'}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
            Avg win{' '}
            {report?.kpis.avgWinPct !== null && report?.kpis.avgWinPct !== undefined
              ? `+${report.kpis.avgWinPct.toFixed(1)}%`
              : '—'}{' '}
            vs Avg loss{' '}
            {report?.kpis.avgLossPct !== null && report?.kpis.avgLossPct !== undefined
              ? `${report.kpis.avgLossPct.toFixed(1)}%`
              : '—'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Real Binance Fees Paid</span>
            <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono-num text-sky-700 dark:text-sky-300 mt-1.5">
            ${(report?.kpis.totalFeesUsd ?? 0).toFixed(4)}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-mono-num">
            Volume traded: {fmtBase(report?.kpis.totalClosedVolumeUsd ?? 0)}
          </p>
        </div>
      </div>

      {/* 3. Real Duration-Wise Profit / Loss Breakdown */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Real Duration-Wise Profit / Loss Breakdown
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Grouped by your actual Binance buy-to-sell hold time · Click any horizon to filter real trades below
            </p>
          </div>
          {durationFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setDurationFilter('all')}
              className="text-xs font-semibold text-amber-700 dark:text-[#FDE68A] hover:underline self-start sm:self-auto"
            >
              Show All 4 Durations
            </button>
          )}
        </div>

        <div
          data-testid="real-duration-grid"
          className={
            compact
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'
          }
        >
          {(report?.byDuration ?? []).map((d) => {
            const selected = durationFilter === d.bucket;
            return (
              <button
                key={d.bucket}
                type="button"
                data-testid={`real-duration-card-${d.bucket}`}
                aria-pressed={selected}
                onClick={() =>
                  setDurationFilter((prev) => (prev === d.bucket ? 'all' : d.bucket))
                }
                className={`text-left p-3.5 rounded-xl border transition-all ${
                  selected
                    ? 'bg-emerald-500/12 border-emerald-500/60 ring-1 ring-emerald-500/35'
                    : 'bg-slate-50/70 dark:bg-[#10192D] border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {d.label}
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    {d.avgHoldLabel}
                  </span>
                </div>

                <p
                  className={`text-lg font-extrabold font-mono-num mt-2 ${
                    d.tradeCount === 0
                      ? 'text-slate-400 dark:text-slate-500'
                      : d.netPnlUsd >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {d.tradeCount === 0 ? fmtBase(0) : fmtSignedBase(d.netPnlUsd)}
                </p>

                <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                  <span>{d.tradeCount} trade{d.tradeCount === 1 ? '' : 's'}</span>
                  <span>Win {d.tradeCount > 0 ? `${d.winRatePct.toFixed(0)}%` : '—'}</span>
                  <span>
                    Avg {d.tradeCount > 0 ? `${d.avgRoiPct >= 0 ? '+' : ''}${d.avgRoiPct.toFixed(1)}%` : '—'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Real Cumulative P&L Curve + Live Real Binance Open Positions */}
      {!compact && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Cumulative Real P&L Chart */}
          <div className="xl:col-span-7 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Real Binance Cumulative P&amp;L Curve
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chronological net realized fills + live open position mark-to-market ({baseCurrency})
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                Real Account P&amp;L
              </span>
            </div>

            {chartData.length >= 2 ? (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="realBinancePnlGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                    <XAxis
                      dataKey="label"
                      interval="preserveStartEnd"
                      tick={{ fontSize: 10, fill: '#94A3B8' }}
                      minTickGap={40}
                      tickMargin={6}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#94A3B8' }}
                      width={72}
                      tickFormatter={(v: number) => formatMoney(v, baseCurrency, true)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#334155',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(val: unknown) => [
                        formatMoney(Number(val ?? 0), baseCurrency),
                        'Cumulative Real P&L',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativePnlBase"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      fill="url(#realBinancePnlGrad)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-60 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center p-4 text-center">
                <Activity className="w-5 h-5 text-slate-400 mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No closed Binance trades yet for curve plotting
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Once your real Spot or Futures trades close on Binance, your real P&amp;L curve plots here automatically.
                </p>
              </div>
            )}
          </div>

          {/* Live Real Binance Open Positions & Active Orders */}
          <div className="xl:col-span-5 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Live Real Open Positions
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Active Binance Spot holdings with FIFO entry cost &amp; live TP/SL orders
                </p>
              </div>
            </div>

            <div
              data-testid="real-open-positions-list"
              className="flex-1 space-y-2.5"
            >
              {!report || report.openPositions.length === 0 ? (
                <div className="p-5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-1">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    No active non-stablecoin Spot positions open
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    When your Binance account opens a Spot or Futures position, live entry cost, current price &amp; TP/SL orders appear here.
                  </p>
                </div>
              ) : (
                openPositionsPreview.visibleItems.map((pos) => (
                  <div
                    key={pos.pair}
                    data-testid={`real-open-pos-${pos.symbol}`}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#10192D] border border-slate-200 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {pos.pair}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                            pos.hasOpenProtectionOrder
                              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {pos.takeProfitPrice && !pos.stopLossPrice
                            ? 'TP-Only Hold'
                            : pos.hasOpenProtectionOrder
                              ? 'Protected'
                              : 'Unprotected'}
                        </span>
                        {pos.holdDurationMs > 0 && (
                          <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                            {formatHoldDurationCompact(pos.holdDurationMs)}
                          </span>
                        )}
                      </div>

                      <div className="text-right font-mono-num shrink-0">
                        <span
                          className={`text-xs font-bold ${
                            pos.unrealizedPnlUsd >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {fmtSignedBase(pos.unrealizedPnlUsd)} ({pos.unrealizedPnlPct >= 0 ? '+' : ''}
                          {pos.unrealizedPnlPct.toFixed(2)}%)
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                      <span>
                        Qty {fmtQty(pos.qty)} · Value {fmtBase(pos.currentValueUsd)}
                      </span>
                      <span>
                        Entry {fmtPrice(pos.avgEntryPrice)} → Now {fmtPrice(pos.livePrice)}
                      </span>
                    </div>

                    {(pos.takeProfitPrice || pos.stopLossPrice || pos.openOrderIds.length > 0) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono-num text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
                        {pos.takeProfitPrice && (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Live TP {fmtPrice(pos.takeProfitPrice)}
                          </span>
                        )}
                        {pos.stopLossPrice && (
                          <span className="text-rose-600 dark:text-rose-400">
                            Live SL {fmtPrice(pos.stopLossPrice)}
                          </span>
                        )}
                        {pos.openOrderIds.length > 0 && (
                          <span>Order #{pos.openOrderIds[0]}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <ShowMoreAssetsButton
              totalCount={openPositionsPreview.totalCount}
              visibleCount={openPositionsPreview.visibleCount}
              defaultLimit={4}
              expanded={openPositionsPreview.isExpanded}
              onToggle={() => setShowAllOpenPositions((v) => !v)}
              nounPlural="positions"
              testId="validation-open-show-more-btn"
              accent="emerald"
            />
          </div>
        </div>
      )}

      {/* 5. Real Executed Binance Trade Ledger */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Real Executed Binance Trade Proof Ledger ({filteredClosedTrades.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Verified FIFO-matched closed fills directly from Binance exchange history
              {report?.scannedSymbols.length
                ? ` · Scanned ${report.scannedSymbols.length} pairs`
                : ''}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter pair or order ID..."
              aria-label="Filter real Binance trades"
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#10192D] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
        </div>

        {filteredClosedTrades.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {durationFilter !== 'all'
                ? 'No real Binance trades closed in this holding horizon yet.'
                : 'No closed Binance trades found for scanned pairs yet.'}
            </p>
            {onSwitchToPaperSimulator && (
              <button
                type="button"
                onClick={onSwitchToPaperSimulator}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Want to practice strategies with virtual funds? Switch to Paper / Backtest Simulator →
              </button>
            )}
          </div>
        ) : (
          <>
          <div
            data-testid="real-executed-trades-list"
            className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
          >
            {closedTradesPreview.visibleItems.map((t) => (
              <div
                key={t.id}
                className="p-3.5 bg-white dark:bg-[#0D1629] hover:bg-slate-50/80 dark:hover:bg-[#111C34] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {t.pair}
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {t.market}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                        t.outcome === 'WIN'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : t.outcome === 'LOSS'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30'
                      }`}
                    >
                      {t.outcome}
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                      Held {t.holdDurationLabel}
                    </span>
                    {t.orderId && (
                      <span className="text-[10px] font-mono-num text-slate-400 dark:text-slate-500">
                        #{t.orderId}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                    Entry {fmtPrice(t.entryPrice)} → Exit {fmtPrice(t.exitPrice)} · Qty {fmtQty(t.qty)} · Size {fmtBase(t.orderUsd)} · Fee ${t.feeUsd.toFixed(4)}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-num">
                    Closed: {new Date(t.closedAtIso).toLocaleString()}
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0 font-mono-num">
                  <p
                    className={`text-sm font-extrabold ${
                      t.netPnlUsd >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {fmtSignedBase(t.netPnlUsd)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.roiPct >= 0 ? '+' : ''}
                    {t.roiPct.toFixed(2)}% ROI
                  </p>
                </div>
              </div>
            ))}
          </div>
          <ShowMoreAssetsButton
            totalCount={closedTradesPreview.totalCount}
            visibleCount={closedTradesPreview.visibleCount}
            defaultLimit={5}
            expanded={closedTradesPreview.isExpanded}
            onToggle={() => setShowAllClosedTrades((v) => !v)}
            nounPlural="trades"
            testId="validation-closed-show-more-btn"
            accent="emerald"
          />
          </>
        )}
      </div>
    </div>
  );
};
