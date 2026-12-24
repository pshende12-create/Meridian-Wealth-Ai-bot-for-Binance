import React from 'react';
import { ExternalLink, Gift, Lock, ShieldCheck, X } from 'lucide-react';
import type {
  CurrencyAccount,
  CurrencyCode,
  GlobalMarketAsset,
  Holding,
} from '../types';
import { convertCurrency, formatMoney } from '../utils/finance';
import {
  DEFAULT_TOTP_SECRET,
  generateTotpCode,
  getTotpRemainingSeconds,
  verifyTotpCode,
} from '../utils/mfa';
import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from '../utils/referral';
import { resolveAssetTradingVenue } from '../utils/tradingVenue';

export type TransactionMode = 'buy' | 'sell' | 'fx_convert' | 'deposit';

export interface TransactionSubmitPayload {
  mode: TransactionMode;
  symbol?: string;
  quantity?: number;
  sourceCurrency: CurrencyCode;
  targetCurrency?: CurrencyCode;
  amount: number;
  mfaVerified: boolean;
}

interface Props {
  open: boolean;
  initialMode?: TransactionMode;
  initialSymbol?: string;
  onClose: () => void;
  accounts: CurrencyAccount[];
  holdings: Holding[];
  marketAssets: GlobalMarketAsset[];
  mfaEnabled: boolean;
  mfaThresholdUsd: number;
  onExecute: (payload: TransactionSubmitPayload) => void;
  onLogBlockedAttempt: (summary: string) => void;
}

export const TransactionModal: React.FC<Props> = ({
  open,
  initialMode = 'buy',
  initialSymbol = 'BTC',
  onClose,
  accounts,
  holdings,
  marketAssets,
  mfaEnabled,
  mfaThresholdUsd,
  onExecute,
  onLogBlockedAttempt,
}) => {
  const [mode, setMode] = React.useState<TransactionMode>(initialMode);
  const [symbol, setSymbol] = React.useState<string>(initialSymbol);
  const [quantity, setQuantity] = React.useState<string>('0.5');
  const [sourceCurrency, setSourceCurrency] = React.useState<CurrencyCode>('USD');
  const [targetCurrency, setTargetCurrency] = React.useState<CurrencyCode>('EUR');
  const [amount, setAmount] = React.useState<string>('1000');
  const [mfaCode, setMfaCode] = React.useState<string>('');
  const [error, setError] = React.useState<string>('');
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());

  React.useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    if (initialSymbol) setSymbol(initialSymbol);
    setError('');
    setMfaCode('');
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [open, initialMode, initialSymbol]);

  if (!open) return null;

  const selectedAsset =
    marketAssets.find((m) => m.symbol === symbol) || marketAssets[0];
  const existingHolding = holdings.find((h) => h.symbol === symbol);
  const parsedQty = Number(quantity);
  const parsedAmount = Number(amount);

  const estimatedUsdValue =
    mode === 'buy' || mode === 'sell'
      ? Number.isFinite(parsedQty) && parsedQty > 0
        ? convertCurrency(
            parsedQty * selectedAsset.price,
            selectedAsset.currency,
            'USD'
          )
        : 0
      : Number.isFinite(parsedAmount) && parsedAmount > 0
        ? convertCurrency(parsedAmount, sourceCurrency, 'USD')
        : 0;

  const requiresMfa = mfaEnabled && estimatedUsdValue >= mfaThresholdUsd;
  const liveCodeHint = generateTotpCode(DEFAULT_TOTP_SECRET, nowMs);
  const remainingSec = getTotpRemainingSeconds(nowMs);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'buy' || mode === 'sell') {
      if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
        setError('Enter a valid quantity greater than 0.');
        return;
      }
      if (mode === 'sell') {
        if (!existingHolding || existingHolding.quantity < parsedQty) {
          setError(
            `Insufficient ${symbol} balance. Available: ${existingHolding?.quantity ?? 0}.`
          );
          return;
        }
      } else {
        const srcAcc = accounts.find((a) => a.currency === sourceCurrency);
        const costInSource = convertCurrency(
          parsedQty * selectedAsset.price,
          selectedAsset.currency,
          sourceCurrency
        );
        if (!srcAcc || srcAcc.balance < costInSource) {
          setError(
            `Insufficient ${sourceCurrency} cash. Required: ${formatMoney(
              costInSource,
              sourceCurrency
            )}.`
          );
          return;
        }
      }
    } else if (mode === 'fx_convert') {
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setError('Enter a valid conversion amount greater than 0.');
        return;
      }
      if (sourceCurrency === targetCurrency) {
        setError('Choose two different currencies for FX conversion.');
        return;
      }
      const srcAcc = accounts.find((a) => a.currency === sourceCurrency);
      if (!srcAcc || srcAcc.balance < parsedAmount) {
        setError(`Insufficient ${sourceCurrency} funds for conversion.`);
        return;
      }
    } else if (mode === 'deposit') {
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setError('Enter a deposit amount greater than 0.');
        return;
      }
    }

    if (requiresMfa) {
      if (!verifyTotpCode(mfaCode, DEFAULT_TOTP_SECRET, Date.now())) {
        const msg =
          'Invalid 6-digit authenticator code. Transaction was blocked by MFA policy.';
        setError(msg);
        onLogBlockedAttempt(
          `Blocked ${mode.toUpperCase()} (${symbol || sourceCurrency}) due to invalid MFA code.`
        );
        return;
      }
    }

    onExecute({
      mode,
      symbol: mode === 'buy' || mode === 'sell' ? selectedAsset.symbol : undefined,
      quantity: mode === 'buy' || mode === 'sell' ? parsedQty : undefined,
      sourceCurrency,
      targetCurrency: mode === 'fx_convert' ? targetCurrency : undefined,
      amount:
        mode === 'buy' || mode === 'sell'
          ? parsedQty * selectedAsset.price
          : parsedAmount,
      mfaVerified: requiresMfa,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Execute MFA-protected financial transaction"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sm:hidden w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-3" />
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Secure Transaction Desk
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Trade global stocks & crypto or convert multi-currency reserves
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction dialog"
            className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                ['buy', 'Buy'],
                ['sell', 'Sell'],
                ['fx_convert', 'FX Convert'],
                ['deposit', 'Deposit'],
              ] as [TransactionMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError('');
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {(mode === 'buy' || mode === 'sell') && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="tx-asset-select"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Global Asset
                </label>
                <select
                  id="tx-asset-select"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
                >
                  {marketAssets.map((a) => (
                    <option key={a.symbol} value={a.symbol}>
                      {a.symbol} — {a.name} ({formatMoney(a.price, a.currency)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tx-quantity-input"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Quantity ({selectedAsset.symbol})
                  </label>
                  <input
                    id="tx-quantity-input"
                    type="number"
                    step="any"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="0.50"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 font-mono-num text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
                  />
                  {mode === 'sell' && (
                    <p className="text-xs text-slate-500 mt-1 font-mono-num">
                      Owned: {existingHolding?.quantity ?? 0} {selectedAsset.symbol}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="tx-settlement-account"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {mode === 'buy' ? 'Pay From Account' : 'Settle To Account'}
                  </label>
                  <select
                    id="tx-settlement-account"
                    value={sourceCurrency}
                    onChange={(e) =>
                      setSourceCurrency(e.target.value as CurrencyCode)
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.currency}>
                        {acc.currency} ({formatMoney(acc.balance, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {(mode === 'fx_convert' || mode === 'deposit') && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tx-source-currency"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {mode === 'fx_convert' ? 'From Currency' : 'Account Currency'}
                  </label>
                  <select
                    id="tx-source-currency"
                    value={sourceCurrency}
                    onChange={(e) =>
                      setSourceCurrency(e.target.value as CurrencyCode)
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.currency}>
                        {acc.currency} ({formatMoney(acc.balance, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>

                {mode === 'fx_convert' && (
                  <div>
                    <label
                      htmlFor="tx-target-currency"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      To Currency
                    </label>
                    <select
                      id="tx-target-currency"
                      value={targetCurrency}
                      onChange={(e) =>
                        setTargetCurrency(e.target.value as CurrencyCode)
                      }
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.currency}>
                          {acc.currency} ({acc.label})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={mode === 'deposit' ? '' : 'sm:col-span-2'}>
                  <label
                    htmlFor="tx-amount-input"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Amount ({sourceCurrency})
                  </label>
                  <input
                    id="tx-amount-input"
                    type="number"
                    step="any"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 font-mono-num text-sm text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Estimated Settlement</p>
              <p className="text-base font-semibold font-mono-num text-slate-900 mt-0.5">
                {mode === 'fx_convert' && Number.isFinite(parsedAmount) && parsedAmount > 0
                  ? `${formatMoney(parsedAmount, sourceCurrency)} → ${formatMoney(
                      convertCurrency(parsedAmount, sourceCurrency, targetCurrency),
                      targetCurrency
                    )}`
                  : formatMoney(estimatedUsdValue, 'USD')}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Auth Protocol</p>
              <p className="text-xs font-semibold text-[#0D6E4F] mt-0.5 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {requiresMfa ? 'MFA Required' : 'Standard Auth'}
              </p>
            </div>
          </div>

          {requiresMfa && (
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="tx-mfa-code"
                  className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-[#0D6E4F]" />
                  Multi-Factor Authenticator Code (6 digits)
                </label>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-num">
                  <span>
                    TOTP:{' '}
                    <strong data-testid="active-totp-code" className="text-slate-900">
                      {liveCodeHint}
                    </strong>{' '}
                    ({remainingSec}s)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMfaCode(liveCodeHint);
                      setError('');
                    }}
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-sans text-[11px] font-semibold"
                  >
                    Use Code
                  </button>
                </div>
              </div>
              <input
                id="tx-mfa-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit code"
                className="w-full h-11 px-3 rounded-xl border border-slate-300 font-mono-num text-base tracking-[0.25em] text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
              />
              <p className="text-xs text-slate-500">
                Required for transactions at or above {formatMoney(mfaThresholdUsd, 'USD')}.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          {(mode === 'buy' || mode === 'sell') && selectedAsset && (() => {
            const venue = resolveAssetTradingVenue(selectedAsset);
            if (venue.availableOnBinance) {
              return (
                <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2 text-xs">
                    <Gift className="w-4 h-4 text-[#0D6E4F] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">
                        Trade {selectedAsset.symbol} Live on Binance &amp; Claim Refer2Earn USDC
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Referral code <strong className="font-mono-num text-slate-900">{BINANCE_REFERRAL_CODE}</strong> · Earn USDC rewards together
                      </p>
                    </div>
                  </div>
                  <a
                    href={BINANCE_REFERRAL_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-external-browser="true"
                    className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto shrink-0"
                  >
                    Open Binance
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              );
            }
            return (
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  Verified Exchange: {venue.primaryExchangeLabel}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  {venue.brokerGuidance} Confirming below records this position inside your portfolio ledger.
                </p>
              </div>
            );
          })()}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-sm font-medium transition-colors"
            >
              {requiresMfa ? 'Verify & Execute' : 'Confirm Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
