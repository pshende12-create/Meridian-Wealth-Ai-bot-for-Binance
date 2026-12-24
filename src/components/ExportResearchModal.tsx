import React from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import type {
  CountryCode,
  CurrencyAccount,
  CurrencyCode,
  Holding,
  MarketAlert,
} from '../types';
import { formatMoney, type PortfolioSummary, type RiskAssessment } from '../utils/finance';
import type { AssetScreenerRow } from '../utils/screener';
import {
  downloadInstitutionalCsv,
  downloadInstitutionalPdf,
  filterScreenerRowsForExport,
  type ExportDatasetKind,
} from '../utils/exportData';

interface Props {
  open: boolean;
  initialSearch?: string;
  onClose: () => void;
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  screenerRows: AssetScreenerRow[];
  holdings: Holding[];
  accounts: CurrencyAccount[];
  alerts: MarketAlert[];
  summary: PortfolioSummary;
  risk: RiskAssessment;
  onExportComplete: (message: string) => void;
}

const DATASET_OPTIONS: {
  id: ExportDatasetKind;
  title: string;
  subtitle: string;
  columns: string;
}[] = [
  {
    id: 'screener',
    title: 'Screener Buy / Sell & Bullish vs. Bearish',
    subtitle: 'Full searchable signal matrix used by institutional desks',
    columns: 'Signal, Bull/Bear %, RSI(14), MA Trend, Support/Target, R:R, Valuation, Source',
  },
  {
    id: 'opportunities',
    title: 'High-Conviction Buy Opportunities Matrix',
    subtitle: 'Ranked Strong Buy & Buy setups with entry/target bands',
    columns: 'Rank, Conviction, Bullish %, Support, Target, Risk/Reward, Rationale',
  },
  {
    id: 'portfolio',
    title: 'Portfolio Holdings & P&L Tear-Sheet',
    subtitle: 'Position weights, cost basis, unrealized P&L & live signals',
    columns: 'Qty, Avg Cost, Market Value, Weight %, P&L %, Volatility, Live Signal',
  },
  {
    id: 'complete',
    title: 'Complete Institutional Master Dossier',
    subtitle: 'Executive KPIs + Screener + Holdings + Cash Accounts + Alerts',
    columns: 'All sections consolidated in one audit-ready spreadsheet or PDF',
  },
];

export const ExportResearchModal: React.FC<Props> = ({
  open,
  initialSearch = '',
  onClose,
  baseCurrency,
  preferredCountry,
  screenerRows,
  holdings,
  accounts,
  alerts,
  summary,
  risk,
  onExportComplete,
}) => {
  const [kind, setKind] = React.useState<ExportDatasetKind>('screener');
  const [searchQuery, setSearchQuery] = React.useState(initialSearch);
  const [exportingPdf, setExportingPdf] = React.useState(false);
  const [lastExported, setLastExported] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setSearchQuery(initialSearch);
      setLastExported('');
    }
  }, [open, initialSearch]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const previewRows = React.useMemo(
    () => filterScreenerRowsForExport(screenerRows, searchQuery),
    [screenerRows, searchQuery]
  );

  if (!open) return null;

  const buildPayload = () => ({
    kind,
    baseCurrency,
    preferredCountry,
    searchQuery,
    screenerRows,
    holdings,
    accounts,
    alerts,
    summary,
    risk,
  });

  const handleCsv = () => {
    const res = downloadInstitutionalCsv(buildPayload());
    const msg = `Exported ${res.filename} (${res.rowCount} rows).`;
    setLastExported(msg);
    onExportComplete(msg);
  };

  const handlePdf = async () => {
    setExportingPdf(true);
    try {
      const res = await downloadInstitutionalPdf(buildPayload());
      const msg = `Exported institutional PDF ${res.filename} (${res.rowCount} rows).`;
      setLastExported(msg);
      onExportComplete(msg);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Institutional Research Data"
      data-testid="export-research-modal"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0C1324] border border-amber-500/35 shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
              <Download className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Export Institutional Research (CSV &amp; PDF)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Searchable data formatted in {baseCurrency} for Excel, Sheets, and client tear-sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Format Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DATASET_OPTIONS.map((opt) => {
              const active = kind === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`export-kind-${opt.id}`}
                  onClick={() => setKind(opt.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-amber-500/60 bg-amber-500/10 dark:bg-amber-500/15'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#131D35]'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {opt.title}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                    {opt.subtitle}
                  </p>
                  <p className="text-[10px] text-amber-700 dark:text-[#F5D06F] mt-1.5 leading-snug">
                    {opt.columns}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Searchable Filter before Export */}
          {kind !== 'portfolio' && (
            <div className="space-y-2">
              <label
                htmlFor="export-search-filter"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Search / Filter Export Rows (Optional)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="export-search-filter"
                  data-testid="export-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by ticker, Strong Buy, Bullish, India, Crypto..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090F1E] text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111A2E] border border-slate-200/80 dark:border-slate-800 text-[11px]">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 mb-2">
                  <span>
                    Matching records ready to export:{' '}
                    <strong className="font-mono-num text-slate-900 dark:text-[#FDE68A]">
                      {previewRows.length}
                    </strong>
                  </span>
                  <span className="font-mono-num">Currency: {baseCurrency}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {previewRows.slice(0, 6).map((r) => (
                    <span
                      key={r.symbol}
                      className="text-[11px] font-mono-num text-slate-700 dark:text-slate-200"
                    >
                      {r.symbol} ({r.signal} · {formatMoney(r.priceInBase, baseCurrency)})
                    </span>
                  ))}
                  {previewRows.length > 6 && (
                    <span className="text-slate-500">+{previewRows.length - 6} more</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {lastExported && (
            <div
              role="status"
              data-testid="export-success-status"
              className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{lastExported}</span>
            </div>
          )}

          {/* Export Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              data-testid="modal-download-csv"
              onClick={handleCsv}
              className="h-11 px-4 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-[#FDE68A] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Download CSV (Excel / Sheets)
            </button>
            <button
              type="button"
              data-testid="modal-download-pdf"
              disabled={exportingPdf}
              onClick={() => void handlePdf()}
              className="h-11 px-4 rounded-xl gem-gold-cta text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all disabled:opacity-60"
            >
              {exportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              {exportingPdf ? 'Building PDF...' : 'Download Institutional PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
