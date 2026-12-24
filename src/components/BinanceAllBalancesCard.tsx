import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Layers,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import type { CurrencyCode } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import type {
  BinanceAllBalancesSummary,
  BinanceWalletType,
} from '../utils/binanceAllBalances';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface BinanceAllBalancesCardProps {
  baseCurrency: CurrencyCode;
  onOpenBinanceSetup?: () => void;
}

function formatCryptoQty(qty: number): string {
  if (!Number.isFinite(qty) || qty === 0) return '0';
  if (qty >= 1000) return qty.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (qty >= 1) return qty.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (qty >= 0.001) return qty.toLocaleString('en-US', { maximumFractionDigits: 6 });
  return qty.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
}

function walletBadgeTone(wallet: BinanceWalletType): string {
  switch (wallet) {
    case 'spot':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'futures':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'funding':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'earn':
      return 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30';
    case 'margin':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  }
}

export const BinanceAllBalancesCard: React.FC<BinanceAllBalancesCardProps> = ({
  baseCurrency,
  onOpenBinanceSetup,
}) => {
  const [data, setData] = useState<BinanceAllBalancesSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedWallet, setSelectedWallet] = useState<'all' | BinanceWalletType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideDust, setHideDust] = useState(true);
  const [showAllBalances, setShowAllBalances] = useState(false);

  const fetchBalances = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const url = forceRefresh
        ? '/api/binance/all-balances?refresh=1'
        : '/api/binance/all-balances';
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as BinanceAllBalancesSummary;
      setData(json);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Could not sync Binance balances (${err.message}).`
          : 'Could not sync Binance balances right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBalances(false);
  }, [fetchBalances]);

  const filteredAssets = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toUpperCase();
    return data.assets.filter((row) => {
      if (selectedWallet !== 'all' && row.wallet !== selectedWallet) return false;
      if (hideDust && row.usdValue < 0.01 && row.usdPrice > 0) return false;
      if (q && !row.asset.includes(q) && !row.pricingSymbol.includes(q) && !row.walletLabel.toUpperCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data, selectedWallet, searchQuery, hideDust]);

  const dustHiddenCount = useMemo(() => {
    if (!data || !hideDust) return 0;
    return data.assets.filter((row) => {
      if (selectedWallet !== 'all' && row.wallet !== selectedWallet) return false;
      return row.usdValue < 0.01 && row.usdPrice > 0;
    }).length;
  }, [data, selectedWallet, hideDust]);

  const fmtBase = (usdVal: number) =>
    formatMoney(convertCurrency(usdVal, 'USD', baseCurrency), baseCurrency);

  return (
    <section
      data-testid="binance-all-balances-panel"
      aria-label="Live Binance Account Balances Across All Wallets"
      className="bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 shrink-0">
            <Wallet className="w-5 h-5 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Binance Account Balances
              </h2>
              {data?.connected ? (
                <span
                  data-testid="binance-balances-status-badge"
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  Live API · {data.endpointHost}
                </span>
              ) : (
                <span
                  data-testid="binance-balances-status-badge"
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                >
                  <AlertCircle className="w-3 h-3" />
                  {loading ? 'Syncing Binance...' : data?.configured ? 'Connection Needed' : 'API Key Not Connected'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Direct live balances across Spot, USDT-M Futures, Funding / Pay, Simple Earn &amp; Cross Margin (keys stay strictly on server)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="toggle-hide-dust-btn"
            aria-pressed={hideDust}
            onClick={() => setHideDust((v) => !v)}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {hideDust ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {hideDust ? 'Hide Dust' : 'Showing All'}
          </button>
          <button
            type="button"
            data-testid="refresh-binance-balances-btn"
            onClick={() => void fetchBalances(true)}
            disabled={loading}
            className="h-9 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync Live
          </button>
          {onOpenBinanceSetup && (!data?.connected) && (
            <button
              type="button"
              onClick={onOpenBinanceSetup}
              className="h-9 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap hover:bg-amber-500/20"
            >
              Binance Setup
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Error / Setup notice */}
      {(errorMsg || (data && !data.connected)) && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>{errorMsg || data?.message}</span>
        </div>
      )}

      {/* Grand Total KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Binance Equity</p>
          <p
            data-testid="binance-grand-total-usd"
            className="text-xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1"
          >
            ${(data?.grandTotalUsd ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          {baseCurrency !== 'USD' && (
            <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
              ≈ {fmtBase(data?.grandTotalUsd ?? 0)}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Available (Free)</p>
          <p className="text-lg font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            ${(data?.totalAvailableUsd ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Ready to trade / withdraw</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Locked / Staked / Margin</p>
          <p className="text-lg font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            ${(data?.totalLockedUsd ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Open orders, Earn &amp; margin</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Futures Unrealized PnL</p>
          <p
            className={`text-lg font-bold font-mono-num mt-1 ${
              (data?.totalUnrealizedPnlUsd ?? 0) >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {(data?.totalUnrealizedPnlUsd ?? 0) >= 0 ? '+' : ''}
            ${(data?.totalUnrealizedPnlUsd ?? 0).toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {data?.uniqueAssetsCount ?? 0} unique coins tracked
          </p>
        </div>
      </div>

      {/* 5 Wallet Bucket Cards (Interactive Filter) */}
      <div
        data-testid="binance-wallet-buckets"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
      >
        {(data?.wallets ?? [
          { wallet: 'spot' as const, label: 'Spot Wallet', status: 'empty' as const, totalUsdValue: 0, availableUsdValue: 0, lockedUsdValue: 0, unrealizedPnlUsd: 0, assetCount: 0 },
          { wallet: 'futures' as const, label: 'USDT-M Futures', status: 'empty' as const, totalUsdValue: 0, availableUsdValue: 0, lockedUsdValue: 0, unrealizedPnlUsd: 0, assetCount: 0 },
          { wallet: 'funding' as const, label: 'Funding / Pay', status: 'empty' as const, totalUsdValue: 0, availableUsdValue: 0, lockedUsdValue: 0, unrealizedPnlUsd: 0, assetCount: 0 },
          { wallet: 'earn' as const, label: 'Simple Earn', status: 'empty' as const, totalUsdValue: 0, availableUsdValue: 0, lockedUsdValue: 0, unrealizedPnlUsd: 0, assetCount: 0 },
          { wallet: 'margin' as const, label: 'Cross Margin', status: 'empty' as const, totalUsdValue: 0, availableUsdValue: 0, lockedUsdValue: 0, unrealizedPnlUsd: 0, assetCount: 0 },
        ]).map((bucket) => {
          const isSelected = selectedWallet === bucket.wallet;
          return (
            <button
              key={bucket.wallet}
              type="button"
              data-testid={`wallet-filter-${bucket.wallet}`}
              aria-pressed={isSelected}
              onClick={() =>
                setSelectedWallet((prev) => (prev === bucket.wallet ? 'all' : bucket.wallet))
              }
              className={`rounded-xl border p-3 text-left transition-all ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {bucket.label}
                </span>
                <span
                  className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                    bucket.status === 'connected'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : bucket.status === 'empty'
                        ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                  }`}
                >
                  {bucket.status === 'connected'
                    ? `${bucket.assetCount}`
                    : bucket.status === 'empty'
                      ? '0'
                      : 'N/A'}
                </span>
              </div>
              <p className="text-sm font-bold font-mono-num text-slate-900 dark:text-white mt-1.5">
                ${bucket.totalUsdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {bucket.status === 'unavailable'
                  ? bucket.note || 'Not enabled'
                  : bucket.assetCount > 0
                    ? `${bucket.assetCount} asset${bucket.assetCount === 1 ? '' : 's'}`
                    : 'No balance'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter Bar + Coin-by-Coin Balances List */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {selectedWallet === 'all'
                ? 'All Wallet Coin Balances'
                : `${data?.wallets.find((w) => w.wallet === selectedWallet)?.label ?? selectedWallet} Balances`}
            </h3>
            {selectedWallet !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedWallet('all')}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Show All Wallets
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search coin (USDT, BTC, BNB...)"
              aria-label="Search Binance coin balance"
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
        </div>

        {loading && !data ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Fetching live balances from Binance Spot, Futures, Funding, Earn &amp; Margin...
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center space-y-1.5">
            <Coins className="w-5 h-5 text-slate-400 mx-auto" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {data?.connected
                ? 'No non-zero balances match this filter.'
                : 'Connect your Binance API key to view all live coin balances here.'}
            </p>
            {dustHiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setHideDust(false)}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Show {dustHiddenCount} small dust balance{dustHiddenCount === 1 ? '' : 's'} (&lt; $0.01)
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              data-testid="binance-balances-list"
              className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              {slicePreviewItems(filteredAssets, showAllBalances, 5).visibleItems.map((row) => (
                <div
                  key={row.id}
                  className="px-3.5 py-3 flex items-center justify-between gap-3 bg-white dark:bg-slate-950/40 hover:bg-slate-50/80 dark:hover:bg-slate-900/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {row.asset}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${walletBadgeTone(row.wallet)}`}
                      >
                        {row.subLabel || row.walletLabel}
                      </span>
                      {typeof row.aprPct === 'number' && row.aprPct > 0 && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/25 whitespace-nowrap">
                          {row.aprPct}% APR
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                      Total <strong className="text-slate-700 dark:text-slate-200">{formatCryptoQty(row.total)}</strong>
                      {' · '}Free {formatCryptoQty(row.free)}
                      {row.locked > 0 ? ` · Locked ${formatCryptoQty(row.locked)}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0 font-mono-num">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      ${row.usdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {row.allocationPct.toFixed(1)}%
                      {row.usdPrice > 0 && row.pricingSymbol !== 'USDT'
                        ? ` · @ $${row.usdPrice >= 1 ? row.usdPrice.toFixed(2) : row.usdPrice.toFixed(5)}`
                        : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <ShowMoreAssetsButton
              totalCount={filteredAssets.length}
              visibleCount={slicePreviewItems(filteredAssets, showAllBalances, 5).visibleCount}
              defaultLimit={5}
              expanded={showAllBalances}
              onToggle={() => setShowAllBalances((v) => !v)}
              nounPlural="balances"
              accent="amber"
              testId="all-balances-show-more-btn"
            />
          </>
        )}

        {data?.syncedAtIso && (
          <p className="text-[11px] text-slate-400 text-right">
            Last synced: {new Date(data.syncedAtIso).toLocaleTimeString()}
            {dustHiddenCount > 0 ? ` · ${dustHiddenCount} dust item${dustHiddenCount === 1 ? '' : 's'} hidden` : ''}
          </p>
        )}
      </div>
    </section>
  );
};
