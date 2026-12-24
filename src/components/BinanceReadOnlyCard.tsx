import React from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { BinancePortfolioResponse, CurrencyCode } from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import {
  BINANCE_REFERRAL_CODE,
  BINANCE_REFERRAL_LINK,
} from '../utils/referral';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { getActiveBinanceOnboardingOffer } from '../utils/binanceDecemberPromo';
import { QrCodeSvg } from './QrCodeSvg';

interface Props {
  baseCurrency: CurrencyCode;
}

export const BinanceReadOnlyCard: React.FC<Props> = ({ baseCurrency }) => {
  const [data, setData] = React.useState<BinancePortfolioResponse | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [showGuide, setShowGuide] = React.useState<boolean>(false);
  const [copiedCode, setCopiedCode] = React.useState<boolean>(false);
  const { sort: holdingsSort, onSort: onSortHoldings } = useTableSort<
    'asset' | 'qty' | 'price' | 'change24h' | 'value'
  >('value', 'desc');

  const fetchBinanceHoldings = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/binance/holdings');
      const json = (await res.json()) as BinancePortfolioResponse;
      setData(json);
    } catch {
      setData({
        connected: false,
        status: 'error',
        totalValueUsd: 0,
        assetCount: 0,
        holdings: [],
        syncedAt: new Date().toISOString(),
        message: 'Unable to reach server-side Binance proxy.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchBinanceHoldings();
  }, [fetchBinanceHoldings]);

  const activeOffer = getActiveBinanceOnboardingOffer();

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeOffer.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  const totalConverted = data
    ? convertCurrency(data.totalValueUsd, 'USD', baseCurrency)
    : 0;

  const sortedHoldings = React.useMemo(
    () =>
      sortTableRows(data?.holdings ?? [], holdingsSort, {
        asset: (h) => h.asset,
        qty: (h) => h.total,
        price: (h) => h.priceUsd,
        change24h: (h) => h.change24hPct,
        value: (h) => h.valueUsd,
      }),
    [data?.holdings, holdingsSort]
  );

  return (
    <section
      aria-label="Binance Account Benefits and Read-Only Invested Assets"
      data-testid="binance-readonly-card"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* New Binance Account Referral Benefits Panel (Refer2Earn USDC) */}
      <div
        data-testid="binance-referral-benefits"
        className="p-4 sm:p-5 rounded-2xl bg-[#FAFBFD] border border-slate-200 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            {activeOffer.isDecemberPromo && (
              <QrCodeSvg
                value={activeOffer.url}
                size={76}
                label={`QR code for Binance December Tournament (${activeOffer.code})`}
              />
            )}
            <div>
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#0D6E4F]" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  {activeOffer.titleEn}
                </h2>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Open your Binance account from <strong>Smart Investment- AI Research</strong> using referral code{' '}
                <strong className="font-mono-num text-slate-900">
                  {activeOffer.code}
                </strong>{' '}
                {activeOffer.isDecemberPromo
                  ? 'to join the December Referral Tournament (Ends 31 Dec 2026) and unlock newcomer USDC rewards.'
                  : 'to claim Refer2Earn USDC rewards, global Spot crypto liquidity, and seamless P2P onboarding.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyCode}
              aria-label="Copy Binance referral code"
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-mono-num font-semibold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0D6E4F]" />
                  Copied {activeOffer.code}
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  Code: {activeOffer.code}
                </>
              )}
            </button>

            <a
              href={activeOffer.url}
              target="_blank"
              rel="noopener noreferrer"
              data-external-browser="true"
              data-testid="binance-referral-cta"
              className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {activeOffer.isDecemberPromo ? 'Join December Offer & Claim' : 'Create Account & Claim USDC'}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* 3 Exact Campaign Milestones + Platform Benefits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-white border border-slate-200/90">
            <p className="text-[11px] font-bold text-[#0D6E4F]">Step 1 · Register</p>
            <p className="text-xs font-semibold text-slate-900 mt-1">
              {activeOffer.isDecemberPromo ? 'Sign Up via December Tournament Link' : 'Sign Up via Refer2Earn Link'}
            </p>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              Register your new Binance account using referral code{' '}
              <span className="font-mono-num font-semibold text-slate-900">
                {activeOffer.code}
              </span>{' '}
              and complete identity verification (KYC).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-slate-200/90">
            <p className="text-[11px] font-bold text-[#0D6E4F]">Step 2 · Deposit</p>
            <p className="text-xs font-semibold text-slate-900 mt-1">
              Fund Your Spot Wallet via P2P
            </p>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              Add USDT or USDC via Binance P2P using local payment rails with zero P2P buyer fee to start Spot trading.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-slate-200/90">
            <p className="text-[11px] font-bold text-[#0D6E4F]">Step 3 · Earn Together</p>
            <p className="text-xs font-semibold text-slate-900 mt-1">
              Complete Tasks &amp; Claim USDC
            </p>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              Complete the eligible Refer2Earn Spot trade tasks to unlock USDC rewards for both you and your inviter, then sync your account here.
            </p>
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          Campaign terms &amp; regional KYC eligibility apply on Binance. Crypto assets are volatile — never invest more than you can afford to hold long term.
        </p>
      </div>

      {/* Existing Account Read-Only Portfolio Sync Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0D6E4F]" />
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
              Binance Read-Only Portfolio Sync (Optional — Link Anytime Later)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Displays only your current invested Spot balances from Binance. Zero trading or withdrawal permissions required.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {showGuide ? 'Hide API Setup' : 'API Setup Guide'}
          </button>
          <button
            type="button"
            onClick={fetchBinanceHoldings}
            disabled={loading}
            className="h-9 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Checking...' : 'Sync Binance'}
          </button>
        </div>
      </div>

      {/* Connected State: Show Live Invested Assets Only */}
      {data?.connected ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
            <div>
              <p className="text-xs text-slate-500">
                Live Binance Invested Value ({baseCurrency})
              </p>
              <p className="text-2xl font-bold font-display font-mono-num text-slate-900 mt-0.5">
                {formatMoney(totalConverted, baseCurrency)}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {data.assetCount} active invested assets · Synced via {data.endpointHost}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0D6E4F]">
              <CheckCircle2 className="w-4 h-4" />
              Read-Only Server Proxy Active
            </div>
          </div>

          {data.permissionWarning && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <p>{data.permissionWarning}</p>
            </div>
          )}

          {data.holdings.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Connected successfully, but no Spot balances greater than zero were found on your Binance account.
            </p>
          ) : (
            <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
              <table className="w-full text-left border-collapse min-w-[520px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <SortableTh label="Asset" sortKey="asset" sort={holdingsSort} onSort={onSortHoldings} defaultDir="asc" className="py-2 pr-3" />
                    <SortableTh label="Invested Qty" sortKey="qty" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2 px-3 text-right" />
                    <SortableTh label="Spot Price" sortKey="price" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2 px-3 text-right" />
                    <SortableTh label="24h Move" sortKey="change24h" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2 px-3 text-right" />
                    <SortableTh label={`Current Value (${baseCurrency})`} sortKey="value" sort={holdingsSort} onSort={onSortHoldings} align="right" className="py-2 pl-3 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {sortedHoldings.map((h) => (
                    <tr key={h.asset} className="hover:bg-[#F7F8FA]">
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {h.asset}
                        {h.locked > 0 && (
                          <span className="block text-[11px] font-normal text-slate-500 font-mono-num">
                            Locked: {h.locked}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-slate-800">
                        {h.total.toLocaleString('en-US', { maximumFractionDigits: 6 })}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                        {formatMoney(convertCurrency(h.priceUsd, 'USD', baseCurrency), baseCurrency)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono-num font-semibold ${
                          h.change24hPct >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {h.change24hPct >= 0 ? '+' : ''}
                        {h.change24hPct.toFixed(2)}%
                      </td>
                      <td className="py-3 pl-3 text-right font-mono-num font-bold text-slate-900">
                        {formatMoney(convertCurrency(h.valueUsd, 'USD', baseCurrency), baseCurrency)}
                        <span className="block text-[10px] font-normal text-slate-500">
                          {h.allocationPct.toFixed(1)}% of Binance
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80 flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-[#0D6E4F] shrink-0 mt-0.5" />
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong className="text-slate-900">Read-Only Sync Ready:</strong> Whenever you&apos;re ready, add{' '}
            <span className="font-mono-num">BINANCE_API_KEY</span> and{' '}
            <span className="font-mono-num">BINANCE_API_SECRET</span> (with ONLY &ldquo;Enable Reading&rdquo;) in AI Studio Settings → Secrets, then click <strong>Sync Binance</strong>.
          </p>
        </div>
      )}

      {/* Setup Instructions: Shown on demand when user clicks API Setup Guide */}
      {showGuide && (
        <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
          <p className="text-xs font-bold text-slate-900">
            Exact Binance Credentials Required (Strictly Read-Only — Safest Setup)
          </p>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 leading-relaxed">
            <li>
              Log in to <strong>Binance</strong> → Profile →{' '}
              <strong>API Management</strong> → click <strong>Create API</strong>{' '}
              (choose <em>System Generated</em>).
            </li>
            <li>
              Under API Restrictions, keep{' '}
              <strong className="text-[#0D6E4F]">Enable Reading</strong> checked{' '}
              <strong>ONLY</strong>. Leave <em>Enable Spot &amp; Margin Trading</em>,{' '}
              <em>Enable Futures</em>, and <em>Enable Withdrawals</em> strictly{' '}
              <strong>UNCHECKED</strong>.
            </li>
            <li>
              Copy the two codes Binance generates — <strong>API Key</strong> and{' '}
              <strong>Secret Key</strong> — and add them to{' '}
              <strong>AI Studio Settings → Secrets</strong> as:
              <span className="block mt-1.5 font-mono-num text-[11px] bg-[#F7F8FA] border border-slate-200 rounded-lg px-3 py-2 text-slate-900">
                BINANCE_API_KEY=&lt;your_read_only_api_key&gt;
                <br />
                BINANCE_API_SECRET=&lt;your_read_only_secret_key&gt;
              </span>
            </li>
            <li>
              Never paste your Secret Key in chat or browser forms. Once saved in Secrets, click{' '}
              <strong>Sync Binance</strong> above to view your live invested coins.
            </li>
          </ol>
        </div>
      )}
    </section>
  );
};
