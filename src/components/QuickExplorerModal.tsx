import React from 'react';
import {
  Bot,
  Compass,
  Database,
  Download,
  Globe2,
  LayoutDashboard,
  Moon,
  Search,
  ShieldCheck,
  Star,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import type { CurrencyCode, GlobalMarketAsset, NavTab } from '../types';
import { formatMoney } from '../utils/finance';
import type { AssetScreenerRow } from '../utils/screener';
import type { AppThemeMode } from '../utils/userSettings';

interface Props {
  open: boolean;
  onClose: () => void;
  screenerRows: AssetScreenerRow[];
  baseCurrency: CurrencyCode;
  watchlistSymbols: string[];
  theme: AppThemeMode;
  onToggleTheme: () => void;
  onSelectAsset: (asset: GlobalMarketAsset) => void;
  onSelectTab: (tab: NavTab) => void;
  onOpenExport: () => void;
  onOpenDataSources: () => void;
}

const QUICK_TABS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview & Screener', icon: LayoutDashboard },
  { id: 'real_bot', label: 'Real Bot — Live Binance Pro (Spot & Futures)', icon: ShieldCheck },
  { id: 'paper_bot', label: 'Paper Bot — $10k Practice Simulator ($0 Risk)', icon: Bot },
  { id: 'markets', label: 'Markets, D3 Sentiment & History', icon: Globe2 },
  { id: 'advisor', label: 'AI Advisor & Fake News Shield', icon: Compass },
  { id: 'cashflow', label: 'Cashflow & Budget', icon: Wallet },
  { id: 'security', label: 'Security, Profile & Pro Plan', icon: ShieldCheck },
];

export const QuickExplorerModal: React.FC<Props> = ({
  open,
  onClose,
  screenerRows,
  baseCurrency,
  watchlistSymbols,
  theme,
  onToggleTheme,
  onSelectAsset,
  onSelectTab,
  onOpenExport,
  onOpenDataSources,
}) => {
  const [query, setQuery] = React.useState('');
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const watchSet = React.useMemo(() => new Set(watchlistSymbols), [watchlistSymbols]);

  const matches = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return screenerRows.slice(0, 8);
    return screenerRows
      .filter(
        (r) =>
          r.symbol.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.exchange.toLowerCase().includes(q) ||
          r.signal.toLowerCase().includes(q) ||
          r.bias.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [screenerRows, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Asset Explorer and Command Palette"
      data-testid="quick-explorer-modal"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-start justify-center pt-14 sm:pt-20 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#0B1222] border border-amber-500/35 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-amber-500 shrink-0" />
          <input
            ref={inputRef}
            data-testid="quick-explorer-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any asset, Buy/Sell signal, tab, or export..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none border-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explorer"
            className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[68vh] overflow-y-auto p-3 space-y-4">
          {/* Quick Utility Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenExport();
              }}
              className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-[#FDE68A] flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              CSV / PDF
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDataSources();
              }}
              className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/25 hover:bg-sky-500/20 text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center justify-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5" />
              Data Sources
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#141F36] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#F5D06F]" />
                  Light Mode
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-700" />
                  Dark Mode
                </>
              )}
            </button>
          </div>

          {/* Matching Assets with Buy/Sell & Bullish % */}
          <div>
            <p className="px-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Assets &amp; Live Signals ({matches.length})
            </p>
            <div className="space-y-1">
              {matches.map((r) => (
                <button
                  key={r.symbol}
                  type="button"
                  onClick={() => {
                    onSelectAsset(r.asset);
                    onClose();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#152038] flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {watchSet.has(r.symbol) && (
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {r.symbol}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {r.name}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {r.exchange} · {r.bullishPct}% Bullish / {r.bearishPct}% Bearish
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-[11px] font-extrabold ${
                        r.signal.includes('BUY')
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : r.signal.includes('SELL')
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-[#F5D06F]'
                      }`}
                    >
                      {r.signal}
                    </p>
                    <p className="text-xs font-mono-num text-slate-800 dark:text-slate-200">
                      {formatMoney(r.priceInBase, baseCurrency)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Navigate Sections */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="px-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Navigate App Sections
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {QUICK_TABS.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(t.id);
                      onClose();
                    }}
                    className="px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-[#152038] flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 text-left"
                  >
                    <Icon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
