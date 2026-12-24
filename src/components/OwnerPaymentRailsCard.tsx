import React from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { auth } from '../firebase';
import type { BinanceBotBillingConfigResponse } from '../utils/binanceBotBilling';

interface Props {
  isCloudSignedIn: boolean;
  onPaymentRailsChanged?: () => void;
}

export const OwnerPaymentRailsCard: React.FC<Props> = ({
  isCloudSignedIn,
  onPaymentRailsChanged,
}) => {
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [usdCheckoutUrl, setUsdCheckoutUrl] = React.useState('');
  const [usdtAutopayUrl, setUsdtAutopayUrl] = React.useState('');
  const [binancePayMerchantId, setBinancePayMerchantId] = React.useState('');
  const [stripeApiReady, setStripeApiReady] = React.useState(false);
  const [binancePayApiReady, setBinancePayApiReady] = React.useState(false);
  const [source, setSource] = React.useState<'admin_override' | 'env' | 'none'>('none');
  const [error, setError] = React.useState('');
  const [feedback, setFeedback] = React.useState('');

  const loadConfig = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/binance-bot/billing/config');
      const data = (await res.json().catch(() => null)) as BinanceBotBillingConfigResponse | null;
      if (res.ok && data) {
        setUsdCheckoutUrl(data.usdWeeklyCheckoutUrl || '');
        setUsdtAutopayUrl(data.usdtAutopayUrl || '');
        setBinancePayMerchantId(data.binancePayMerchantId || '');
        setStripeApiReady(Boolean(data.stripeCheckoutApiReady));
        setBinancePayApiReady(Boolean(data.binancePayApiReady));
        setSource(data.paymentRailsSource || 'none');
      }
    } catch {
      setError('Unable to load payment rails status right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const getBearerHeader = async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    return token
      ? {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      : { 'Content-Type': 'application/json' };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCloudSignedIn) {
      setError('Sign in with your Admin Google account first.');
      return;
    }
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const headers = await getBearerHeader();
      const res = await fetch('/api/binance-bot/billing/admin/payment-rails', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          usdCheckoutUrl: usdCheckoutUrl.trim(),
          usdtAutopayUrl: usdtAutopayUrl.trim(),
          binancePayMerchantId: binancePayMerchantId.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        usdWeeklyCheckoutUrl?: string | null;
        usdtAutopayUrl?: string | null;
        binancePayMerchantId?: string | null;
        stripeCheckoutApiReady?: boolean;
        binancePayApiReady?: boolean;
        paymentRailsSource?: 'admin_override' | 'env' | 'none';
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not save payment rails.');
        return;
      }
      setUsdCheckoutUrl(data.usdWeeklyCheckoutUrl || '');
      setUsdtAutopayUrl(data.usdtAutopayUrl || '');
      setBinancePayMerchantId(data.binancePayMerchantId || '');
      setStripeApiReady(Boolean(data.stripeCheckoutApiReady));
      setBinancePayApiReady(Boolean(data.binancePayApiReady));
      setSource(data.paymentRailsSource || 'none');
      setFeedback('Payment rails saved and active for all Real Bot users.');
      onPaymentRailsChanged?.();
    } catch {
      setError('Unable to reach server to save payment rails.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!isCloudSignedIn) {
      setError('Sign in with your Admin Google account first.');
      return;
    }
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const headers = await getBearerHeader();
      const res = await fetch('/api/binance-bot/billing/admin/payment-rails', {
        method: 'POST',
        headers,
        body: JSON.stringify({ resetToDefault: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        usdWeeklyCheckoutUrl?: string | null;
        usdtAutopayUrl?: string | null;
        binancePayMerchantId?: string | null;
        paymentRailsSource?: 'admin_override' | 'env' | 'none';
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not clear saved links.');
        return;
      }
      setUsdCheckoutUrl(data.usdWeeklyCheckoutUrl || '');
      setUsdtAutopayUrl(data.usdtAutopayUrl || '');
      setBinancePayMerchantId(data.binancePayMerchantId || '');
      setSource(data.paymentRailsSource || 'none');
      setFeedback('Cleared custom links — reverted to server environment defaults.');
      onPaymentRailsChanged?.();
    } catch {
      setError('Unable to reset payment rails right now.');
    } finally {
      setSaving(false);
    }
  };

  const usdReady = stripeApiReady || Boolean(usdCheckoutUrl.trim());
  const usdtPayReady =
    binancePayApiReady || Boolean(usdtAutopayUrl.trim()) || Boolean(binancePayMerchantId.trim());

  return (
    <section
      data-testid="owner-payment-rails-card"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#0D6E4F]" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Admin Only: USD Card Checkout &amp; Binance Pay Auto-Pay
            </h2>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Connect your official <strong>Stripe / Razorpay Checkout Link</strong> for USD card
            payments and your <strong>Binance Pay Auto-Pay Link or Pay ID</strong> for 0-gas USDT
            transfers. For full server-side automatic order creation, add{' '}
            <code className="text-[11px] bg-slate-100 px-1 py-0.5 rounded">STRIPE_SECRET_KEY</code>{' '}
            or{' '}
            <code className="text-[11px] bg-slate-100 px-1 py-0.5 rounded">
              BINANCE_PAY_API_KEY
            </code>{' '}
            / <code className="text-[11px] bg-slate-100 px-1 py-0.5 rounded">SECRET</code> inside{' '}
            <strong>Settings → Secrets</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span
            className={`px-2.5 py-1 rounded-md border ${
              usdReady
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            USD Card: {stripeApiReady ? 'Stripe API Live' : usdReady ? 'Link Active' : 'Needs Link/Key'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border ${
              usdtPayReady
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            Binance Pay:{' '}
            {binancePayApiReady
              ? 'Merchant API Live'
              : usdtAutopayUrl.trim()
                ? 'Link Active'
                : binancePayMerchantId.trim()
                  ? 'Pay ID Active'
                  : 'Needs Link/ID'}
          </span>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-slate-500" />
              USD Card / Google Pay Checkout Link (HTTPS)
            </span>
            <input
              type="url"
              data-testid="admin-usd-checkout-url-input"
              value={usdCheckoutUrl}
              onChange={(e) => setUsdCheckoutUrl(e.target.value)}
              placeholder="https://buy.stripe.com/your_weekly_plan_link"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-slate-50 text-slate-900 text-xs focus:outline-none focus:border-[#0D6E4F]"
            />
            <span className="text-[11px] text-slate-500 block">
              Stripe Payment Link or Razorpay subscription URL where users pay by Card / Google Pay.
            </span>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-slate-500" />
              Binance Pay Auto-Pay / Checkout Link (HTTPS)
            </span>
            <input
              type="url"
              data-testid="admin-usdt-autopay-url-input"
              value={usdtAutopayUrl}
              onChange={(e) => setUsdtAutopayUrl(e.target.value)}
              placeholder="https://app.binance.com/uni-qr/..."
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-slate-50 text-slate-900 text-xs focus:outline-none focus:border-[#0D6E4F]"
            />
            <span className="text-[11px] text-slate-500 block">
              Official Binance Pay merchant/collection link for instant USDT weekly or fuel payments.
            </span>
          </label>
        </div>

        <label className="space-y-1.5 text-xs block max-w-md">
          <span className="font-semibold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
            Binance Pay ID (Optional — Public Merchant ID)
          </span>
          <input
            type="text"
            data-testid="admin-binance-pay-id-input"
            value={binancePayMerchantId}
            onChange={(e) => setBinancePayMerchantId(e.target.value)}
            placeholder="e.g. 492817364"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-slate-50 font-mono-num text-slate-900 text-xs focus:outline-none focus:border-[#0D6E4F]"
          />
          <span className="text-[11px] text-slate-500 block">
            Shown inside the Real Bot Fuel panel so users can send USDT directly via Binance Pay with
            $0 gas fee.
          </span>
        </label>

        {error && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {error}
          </p>
        )}
        {feedback && (
          <p className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{feedback}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            disabled={saving || loading}
            data-testid="admin-save-payment-rails-btn"
            className="h-9 px-4 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Payment Rails</span>
          </button>

          {source === 'admin_override' && (
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Saved Links</span>
            </button>
          )}

          {usdCheckoutUrl.trim() && (
            <a
              href={usdCheckoutUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-[#0D6E4F] hover:underline inline-flex items-center gap-1 ml-1"
            >
              <span>Test USD Link</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {usdtAutopayUrl.trim() && (
            <a
              href={usdtAutopayUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-[#0D6E4F] hover:underline inline-flex items-center gap-1 ml-1"
            >
              <span>Test Binance Pay Link</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </form>
    </section>
  );
};
