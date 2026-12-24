import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { GlobalMarketAsset } from '../types';
import type { AssetScreenerRow } from '../utils/screener';
import {
  AUDIT_CHAIN_CONFIG,
  buildAssetSecurityAudit,
  evaluateSafetyGatedSignal,
  validateContractAddress,
  type AssetSecurityAuditReport,
  type AuditChainId,
  type AuditCheckItem,
} from '../utils/assetSecurityAudit';

interface AssetSecurityAuditPanelProps {
  asset?: GlobalMarketAsset | null;
  screenerRow?: AssetScreenerRow | null;
  /** When true, opens focused on custom smart-contract scanning (e.g. inside SecurityView) */
  standaloneScanner?: boolean;
  onAuditUpdated?: (report: AssetSecurityAuditReport) => void;
}

const CHAIN_OPTIONS: AuditChainId[] = ['ETH', 'BSC', 'SOL', 'BASE', 'ARB', 'POLY'];

function getCheckIcon(status: AuditCheckItem['status']) {
  if (status === 'risk') {
    return <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />;
  }
  if (status === 'caution') {
    return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
  }
  return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />;
}

export const AssetSecurityAuditPanel: React.FC<AssetSecurityAuditPanelProps> = ({
  asset = null,
  screenerRow = null,
  standaloneScanner = false,
  onAuditUpdated,
}) => {
  const baselineReport = React.useMemo(
    () => (asset ? buildAssetSecurityAudit(asset, screenerRow) : null),
    [asset, screenerRow]
  );

  const [liveReport, setLiveReport] = React.useState<AssetSecurityAuditReport | null>(null);
  const [selectedChainTab, setSelectedChainTab] = React.useState<string>('ALL');
  const [alertsExpanded, setAlertsExpanded] = React.useState<boolean>(true);
  const [scanChain, setScanChain] = React.useState<AuditChainId>('ETH');
  const [contractInput, setContractInput] = React.useState<string>('');
  const [scanLoading, setScanLoading] = React.useState<boolean>(false);
  const [scanError, setScanError] = React.useState<string>('');

  React.useEffect(() => {
    setLiveReport(null);
    setScanError('');
    setAlertsExpanded(true);
    if (baselineReport) {
      setSelectedChainTab(baselineReport.availableChains[0] || 'ALL');
      if (baselineReport.knownContracts) {
        const firstChain = Object.keys(baselineReport.knownContracts)[0] as AuditChainId | undefined;
        if (firstChain) {
          setScanChain(firstChain);
          setContractInput(baselineReport.knownContracts[firstChain] || '');
        }
      } else {
        setContractInput('');
      }
    } else {
      setSelectedChainTab('ETH');
      setContractInput('');
    }
  }, [asset?.symbol, baselineReport]);

  const activeReport = liveReport || baselineReport;

  React.useEffect(() => {
    if (activeReport && onAuditUpdated) {
      onAuditUpdated(activeReport);
    }
  }, [activeReport, onAuditUpdated]);

  const runLiveGoPlusScan = async (chainToScan: AuditChainId, addressToScan: string) => {
    const check = validateContractAddress(chainToScan, addressToScan);
    if (!check.valid) {
      setScanError(check.error || 'Invalid smart contract address.');
      return;
    }

    setScanLoading(true);
    setScanError('');
    try {
      const url = `/api/security/token-audit?chain=${encodeURIComponent(
        chainToScan
      )}&address=${encodeURIComponent(check.normalized)}`;
      const res = await fetch(url);
      const data = (await res.json()) as {
        report?: AssetSecurityAuditReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        throw new Error(
          data.error || 'Could not retrieve live on-chain audit from GoPlus right now.'
        );
      }
      setLiveReport(data.report);
      setSelectedChainTab(data.report.activeChain);
      setAlertsExpanded(true);
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Unable to reach live on-chain scanner. Please try again.'
      );
    } finally {
      setScanLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLiveGoPlusScan(scanChain, contractInput);
  };

  const flaggedChecks = activeReport
    ? activeReport.checks.filter((c) => c.status === 'risk' || c.status === 'caution')
    : [];

  const filteredChecks = activeReport
    ? activeReport.checks.filter((c) => {
        if (selectedChainTab === 'ALL' || activeReport.availableChains.length <= 1) {
          return true;
        }
        return !c.chain || c.chain === selectedChainTab;
      })
    : [];

  const gatedSignal =
    activeReport && screenerRow
      ? evaluateSafetyGatedSignal(screenerRow.signal, activeReport)
      : null;

  return (
    <section
      aria-label="Asset Security Audit Scanner"
      data-testid="asset-security-audit-panel"
      className="space-y-4"
    >
      {/* Disclaimer Header (mirrors Binance Audit clarity) */}
      <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Automated security detection evaluates contract permissions, listing integrity, and investor-trap risks before you trade.
          </span>
        </div>
        {activeReport && (
          <span
            data-testid="audit-safety-score-badge"
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-bold shrink-0 border ${
              activeReport.verdict === 'Verified Low Risk'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                : activeReport.verdict === 'Caution Advised'
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
            }`}
          >
            Safety Score {activeReport.safetyScore}/100 · {activeReport.verdict}
          </span>
        )}
      </div>

      {/* Safety-Gated AI Signal Protection Banner */}
      {gatedSignal && (
        <div
          data-testid="audit-safety-gate-banner"
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
            gatedSignal.bannerTone === 'danger'
              ? 'bg-rose-500/12 border-rose-500/40 text-rose-800 dark:text-rose-200'
              : gatedSignal.bannerTone === 'caution'
                ? 'bg-amber-500/12 border-amber-500/40 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <div className="space-y-0.5">
            <p className="font-bold">{gatedSignal.headline}</p>
            <p className="opacity-90 leading-relaxed">{gatedSignal.detail}</p>
          </div>
          <span className="px-2.5 py-1 rounded-lg font-mono-num text-[11px] font-extrabold bg-white/75 dark:bg-[#091020] border border-current/25 shrink-0">
            Gated Signal: {gatedSignal.effectiveSignal}
          </span>
        </div>
      )}

      {/* Top 3 Severity Counters (Binance Audit inspired: Risk(s) | Caution(s) | Passed) */}
      {activeReport && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div
            data-testid="audit-risk-count-card"
            className={`p-3 sm:p-3.5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 min-w-0 ${
              activeReport.riskCount > 0
                ? 'bg-rose-500/10 border-rose-500/40'
                : 'bg-white dark:bg-[#0D1528] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${
                activeReport.riskCount > 0
                  ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
              }`}
            >
              <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono-num text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-none">
                {activeReport.riskCount}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
                Risk(s)
              </p>
            </div>
          </div>

          <div
            data-testid="audit-caution-count-card"
            className={`p-3 sm:p-3.5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 min-w-0 ${
              activeReport.cautionCount > 0
                ? 'bg-amber-500/10 border-amber-500/40'
                : 'bg-white dark:bg-[#0D1528] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${
                activeReport.cautionCount > 0
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
              }`}
            >
              <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono-num text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-none">
                {activeReport.cautionCount}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
                Caution(s)
              </p>
            </div>
          </div>

          <div
            data-testid="audit-passed-count-card"
            className="p-3 sm:p-3.5 rounded-2xl border bg-white dark:bg-[#0D1528] border-emerald-500/30 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 min-w-0"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono-num text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-none">
                {activeReport.passedCount}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
                Passed
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Flagged Risks & Cautions Summary Card (matches Binance collapsible Caution(s) box) */}
      {activeReport && flaggedChecks.length > 0 && (
        <div
          data-testid="audit-flagged-summary-card"
          className="rounded-2xl bg-slate-50 dark:bg-[#0C1426] border border-amber-500/35 overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setAlertsExpanded((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-amber-500/5 transition-colors"
          >
            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Flagged Risk(s) &amp; Caution(s) ({flaggedChecks.length})
            </span>
            {alertsExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>
          {alertsExpanded && (
            <div className="px-4 pb-3.5 space-y-2 border-t border-slate-200/70 dark:border-slate-800 pt-2.5">
              {flaggedChecks.map((item) => (
                <div
                  key={`flag-${item.id}`}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {getCheckIcon(item.status)}
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {item.label}
                    </span>
                  </div>
                  {item.chain && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-[10px] font-mono-num font-bold text-slate-600 dark:text-slate-300 shrink-0">
                      {item.chain}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Optional Whale Concentration & Tax Telemetry Strip (Goes Beyond Binance) */}
      {activeReport &&
        (typeof activeReport.whaleConcentrationPct === 'number' ||
          typeof activeReport.buyTaxPct === 'number') && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {typeof activeReport.whaleConcentrationPct === 'number' && (
              <div className="p-3 rounded-xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Top-10 Holder Share
                </p>
                <p
                  className={`font-mono-num text-sm font-extrabold mt-0.5 ${
                    activeReport.whaleConcentrationPct >= 50
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {activeReport.whaleConcentrationPct.toFixed(1)}%
                </p>
              </div>
            )}
            {typeof activeReport.buyTaxPct === 'number' && (
              <div className="p-3 rounded-xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Buy / Sell Contract Tax
                </p>
                <p className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {activeReport.buyTaxPct}% / {activeReport.sellTaxPct ?? 0}%
                </p>
              </div>
            )}
            <div className="p-3 rounded-xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Audit Mode
              </p>
              <p className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                {activeReport.source === 'goplus_live'
                  ? 'Live GoPlus On-Chain Scan'
                  : activeReport.mode === 'crypto_onchain'
                    ? 'Multi-Chain Token Audit'
                    : activeReport.mode === 'equity_governance'
                      ? 'Equity Governance Audit'
                      : 'Fund Custodian Audit'}
              </p>
            </div>
          </div>
        )}

      {/* Live On-Chain Smart Contract Scanner (GoPlus Security API) */}
      {(standaloneScanner || !asset || asset.assetClass === 'crypto') && (
        <form
          onSubmit={handleFormSubmit}
          data-testid="live-contract-scanner-form"
          className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1222] border border-amber-500/30 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ScanSearch className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Live On-Chain Contract Scanner (GoPlus Security API)
              </p>
            </div>
            {baselineReport?.knownContracts && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(Object.entries(baselineReport.knownContracts) as Array<[AuditChainId, string]>).map(
                  ([chainKey, addr]) => (
                    <button
                      key={chainKey}
                      type="button"
                      disabled={scanLoading}
                      onClick={() => {
                        setScanChain(chainKey);
                        setContractInput(addr);
                        void runLiveGoPlusScan(chainKey, addr);
                      }}
                      className="h-7 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[11px] font-bold text-amber-800 dark:text-[#FDE68A] inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      Live Scan {asset?.symbol} ({chainKey})
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <label className="sr-only" htmlFor="audit-chain-select">
              Blockchain network
            </label>
            <select
              id="audit-chain-select"
              value={scanChain}
              onChange={(e) => setScanChain(e.target.value as AuditChainId)}
              className="h-10 px-3 rounded-xl bg-white dark:bg-[#0F182E] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white shrink-0"
            >
              {CHAIN_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {AUDIT_CHAIN_CONFIG[c].label}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="audit-contract-input">
              Token contract address
            </label>
            <input
              id="audit-contract-input"
              type="text"
              value={contractInput}
              onChange={(e) => {
                setContractInput(e.target.value);
                if (scanError) setScanError('');
              }}
              placeholder={
                scanChain === 'SOL'
                  ? 'Paste Solana mint address (Base58)...'
                  : `Paste ${scanChain} contract address (0x...)`
              }
              className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-[#0F182E] border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400"
            />

            <button
              type="submit"
              disabled={scanLoading}
              data-testid="run-live-contract-scan-btn"
              className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {scanLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <ScanSearch className="w-3.5 h-3.5" />
                  Scan Contract
                </>
              )}
            </button>
          </div>

          {scanError && (
            <p
              role="alert"
              data-testid="audit-scan-error"
              className="text-xs font-semibold text-rose-600 dark:text-rose-400"
            >
              {scanError}
            </p>
          )}
        </form>
      )}

      {/* Risk Analysis Multi-Chain Checklist (exact Binance Audit readability) */}
      {activeReport && (
        <div className="rounded-2xl bg-white dark:bg-[#0D1528] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                Risk Analysis · {activeReport.subjectLabel}
              </h4>
              {activeReport.contractAddress && (
                <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 break-all mt-0.5">
                  Contract: {activeReport.contractAddress}
                </p>
              )}
            </div>

            {activeReport.availableChains.length > 1 && (
              <div
                role="tablist"
                aria-label="Blockchain audit filter"
                className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#091020]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedChainTab === 'ALL'}
                  onClick={() => setSelectedChainTab('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    selectedChainTab === 'ALL'
                      ? 'bg-[#D4AF37] text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ALL
                </button>
                {activeReport.availableChains.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    role="tab"
                    aria-selected={selectedChainTab === ch}
                    onClick={() => setSelectedChainTab(ch)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      selectedChainTab === ch
                        ? 'bg-[#D4AF37] text-slate-950'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            data-testid="audit-checklist-rows"
            className="divide-y divide-slate-100 dark:divide-slate-800/80"
          >
            {filteredChecks.map((item) => (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                {getCheckIcon(item.status)}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {item.label}
                    </p>
                    {item.chain && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono-num font-semibold text-slate-500 dark:text-slate-400">
                        {item.chain}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Security Providers Attribution Footer */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Powered by {activeReport.providers.join(' · ')}
            </span>
            <span className="font-mono-num">
              {activeReport.checks.length} Checks Verified
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
