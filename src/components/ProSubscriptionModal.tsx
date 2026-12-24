import React from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { PaymentConfigResponse } from '../types';
import {
  APP_BRAND_NAME,
  GOOGLE_PAY_BUSINESS_SIGNUP_URL,
  GOOGLE_PAY_CONSOLE_URL,
  PRO_PLAN_PRICE_INR,
  PRO_PLAN_PRICE_USD,
  type ProPaymentMethod,
  type ProSubscriptionState,
  validateSubscriberEmail,
  validateTelegramHandle,
  validateWhatsappNumber,
} from '../utils/subscription';
import { BRAND_VISUAL_ASSETS } from '../utils/brandAssets';
import { BrandLogoMark } from './BrandLogoMark';

interface Props {
  open: boolean;
  onClose: () => void;
  subscription: ProSubscriptionState;
  defaultEmail?: string;
  onSubscriptionActivated: (next: ProSubscriptionState) => void;
  onCancelSubscription: () => void;
  onSendTestNotification: () => Promise<void>;
}

export const ProSubscriptionModal: React.FC<Props> = ({
  open,
  onClose,
  subscription,
  defaultEmail = '',
  onSubscriptionActivated,
  onCancelSubscription,
  onSendTestNotification,
}) => {
  const [config, setConfig] = React.useState<PaymentConfigResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = React.useState<ProPaymentMethod>(
    subscription.paymentMethod || 'google_pay_business_upi'
  );
  const [email, setEmail] = React.useState<string>(
    subscription.email || defaultEmail || ''
  );
  const [emailNotifications, setEmailNotifications] = React.useState<boolean>(
    subscription.emailNotifications
  );
  const [mobilePushNotifications, setMobilePushNotifications] = React.useState<boolean>(
    subscription.mobilePushNotifications
  );
  const [telegramNotifications, setTelegramNotifications] = React.useState<boolean>(
    subscription.telegramNotifications
  );
  const [telegramHandle, setTelegramHandle] = React.useState<string>(
    subscription.telegramHandle || ''
  );
  const [whatsappNotifications, setWhatsappNotifications] = React.useState<boolean>(
    subscription.whatsappNotifications
  );
  const [whatsappNumber, setWhatsappNumber] = React.useState<string>(
    subscription.whatsappNumber || ''
  );
  const [transactionRef, setTransactionRef] = React.useState<string>(
    subscription.transactionRef || ''
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [testingAlert, setTestingAlert] = React.useState(false);
  const [copiedUpi, setCopiedUpi] = React.useState(false);
  const [error, setError] = React.useState('');
  const [statusMsg, setStatusMsg] = React.useState('');
  const [gatewayAvailability, setGatewayAvailability] = React.useState<{
    stripeConfigured: boolean;
    razorpayConfigured: boolean;
    googlePlayBillingConfigured: boolean;
    usdtMerchantWalletConfigured: boolean;
    usdtMerchantWallet: string | null;
    usdtNetwork: 'TRC20' | 'BEP20';
  } | null>(null);
  const [selectedGateway, setSelectedGateway] = React.useState<
    'stripe' | 'razorpay' | 'google_play_billing' | 'usdt_trc20_bep20'
  >('stripe');
  const [gatewayTokenOrTx, setGatewayTokenOrTx] = React.useState('');
  const [gatewayBusy, setGatewayBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setError('');
    setStatusMsg('');
    fetch('/api/subscription/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: PaymentConfigResponse | null) => {
        if (json) setConfig(json);
      })
      .catch(() => {});
    fetch('/api/payments/gateways')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) setGatewayAvailability(json);
      })
      .catch(() => {});
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    if (!email && (subscription.email || defaultEmail)) {
      setEmail(subscription.email || defaultEmail);
    }
  }, [open, email, subscription.email, defaultEmail]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isPro = subscription.status === 'active';
  const priceUsd = config?.priceUsdPerMonth ?? PRO_PLAN_PRICE_USD;
  const priceInr = config?.priceInrPerMonth ?? PRO_PLAN_PRICE_INR;

  const handleCopyUpi = async () => {
    if (!config?.googlePayUpiId) return;
    try {
      await navigator.clipboard.writeText(config.googlePayUpiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const handleActivatePro = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');

    const check = validateSubscriberEmail(email);
    if (!check.valid) {
      setError(check.error || 'Enter a valid Google Email (Gmail) address.');
      return;
    }

    if (
      !emailNotifications &&
      !mobilePushNotifications &&
      !telegramNotifications &&
      !whatsappNotifications
    ) {
      setError('Enable at least one alert channel (Gmail, Mobile Push, Telegram, or WhatsApp).');
      return;
    }

    let normalizedTelegram = '';
    if (telegramNotifications) {
      const tgCheck = validateTelegramHandle(telegramHandle);
      if (!tgCheck.valid) {
        setError(tgCheck.error || 'Enter a valid Telegram @username or Chat ID.');
        return;
      }
      normalizedTelegram = tgCheck.normalized;
    }

    let normalizedWhatsapp = '';
    if (whatsappNotifications) {
      const waCheck = validateWhatsappNumber(whatsappNumber);
      if (!waCheck.valid) {
        setError(waCheck.error || 'Enter a valid international WhatsApp phone number.');
        return;
      }
      normalizedWhatsapp = waCheck.normalized;
    }

    setSubmitting(true);
    try {
      if (
        mobilePushNotifications &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'default'
      ) {
        void window.Notification.requestPermission().catch(() => {});
      }

      const res = await fetch('/api/subscription/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          paymentMethod,
          transactionRef: transactionRef.trim(),
          emailNotifications,
          mobilePushNotifications,
          telegramNotifications,
          telegramHandle: normalizedTelegram,
          whatsappNotifications,
          whatsappNumber: normalizedWhatsapp,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Could not activate Pro subscription.');
      }

      onSubscriptionActivated({
        status: 'active',
        planName: json.planName || `${APP_BRAND_NAME} Monthly`,
        priceUsdPerMonth: json.priceUsdPerMonth ?? PRO_PLAN_PRICE_USD,
        email: json.email,
        emailNotifications: Boolean(json.emailNotifications),
        mobilePushNotifications: Boolean(json.mobilePushNotifications),
        telegramNotifications: Boolean(json.telegramNotifications),
        telegramHandle: String(json.telegramHandle || ''),
        whatsappNotifications: Boolean(json.whatsappNotifications),
        whatsappNumber: String(json.whatsappNumber || ''),
        paymentMethod: json.paymentMethod as ProPaymentMethod,
        transactionRef: json.transactionRef,
        activatedAt: json.activatedAt,
        renewsAt: json.renewsAt,
      });

      const activeChannels = [
        json.emailNotifications ? 'Gmail' : null,
        json.mobilePushNotifications ? 'Mobile Push' : null,
        json.telegramNotifications ? `Telegram (${json.telegramHandle})` : null,
        json.whatsappNotifications ? `WhatsApp (${json.whatsappNumber})` : null,
      ].filter(Boolean);

      setStatusMsg(
        `Pro Version activated ($${priceUsd}/mo). Alerts enabled via ${activeChannels.join(', ')}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription activation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestNotification = async () => {
    setTestingAlert(true);
    setError('');
    try {
      await onSendTestNotification();
      setStatusMsg(
        `Test investment opportunity alert dispatched to ${subscription.email} & Notification Center.`
      );
    } catch {
      setError('Could not dispatch test notification.');
    } finally {
      setTestingAlert(false);
    }
  };

  const handleLaunchLiveGatewayCheckout = async () => {
    setError('');
    setStatusMsg('');
    const check = validateSubscriberEmail(email);
    if (!check.valid) {
      setError(check.error || 'Enter your Google Email below before starting gateway checkout.');
      return;
    }
    setGatewayBusy(true);
    try {
      const res = await fetch('/api/payments/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedGateway,
          email: email.trim(),
          purchaseToken: selectedGateway === 'google_play_billing' ? gatewayTokenOrTx.trim() : '',
          txHash: selectedGateway === 'usdt_trc20_bep20' ? gatewayTokenOrTx.trim() : '',
          network: gatewayAvailability?.usdtNetwork || 'TRC20',
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        checkoutUrl?: string;
        orderId?: string;
        status?: string;
        referenceId?: string;
        activatedAt?: string;
        renewsAt?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error || 'Payment gateway checkout could not be initialized.');
        return;
      }
      if (json.checkoutUrl) {
        setStatusMsg(`Checkout session ready (${json.orderId}). Opening secure payment page...`);
        const a = document.createElement('a');
        a.href = json.checkoutUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }
      if (json.status === 'verified_paid') {
        onSubscriptionActivated({
          status: 'active',
          planName: `${APP_BRAND_NAME} Monthly`,
          priceUsdPerMonth: priceUsd,
          email: email.trim().toLowerCase(),
          emailNotifications,
          mobilePushNotifications,
          telegramNotifications,
          telegramHandle,
          whatsappNotifications,
          whatsappNumber,
          paymentMethod: 'google_pay_web_card',
          transactionRef: json.referenceId || json.orderId || 'VERIFIED-GATEWAY',
          activatedAt: json.activatedAt || new Date().toISOString(),
          renewsAt: json.renewsAt || new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
        });
        setStatusMsg(`Payment verified via ${selectedGateway}! Pro Version is now active.`);
      } else if (json.orderId) {
        setStatusMsg(`Razorpay Order ${json.orderId} created (INR ${priceInr}). Ready for payment capture.`);
      }
    } catch {
      setError('Unable to reach payment checkout server. Please retry.');
    } finally {
      setGatewayBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
      data-testid="pro-subscription-modal"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto flex flex-col">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-white dark:bg-[#0B1222] border-b border-slate-100 dark:border-slate-800 px-5 sm:px-6 py-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <BrandLogoMark size="md" className="mt-0.5" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0D6E4F] dark:text-[#F5D06F]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{APP_BRAND_NAME}</span>
              </div>
              <h2
                id="pro-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-0.5"
              >
                {isPro ? 'Pro Subscription Active' : `Buy Pro Version — $${priceUsd} / month`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Unlock real-time Investment Opportunity Alerts via Google Email (Gmail) &amp; Mobile Push Notifications
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro subscription dialog"
            className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Private Wealth Vault Hero Strip */}
          <div className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-[#090E1C] min-h-[124px] flex items-end p-4 sm:p-5">
            <img
              src={BRAND_VISUAL_ASSETS.proVaultBanner}
              alt="Smart Investment Pro Wealth Institutional Vault"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#070B16]/92 via-[#091224]/75 to-transparent pointer-events-none"
            />
            <div className="relative z-10 max-w-md space-y-1">
              <p className="text-[11px] font-bold tracking-wide text-[#F5D06F]">
                INSTITUTIONAL PRO INTELLIGENCE
              </p>
              <p className="font-display text-sm sm:text-base font-bold text-white leading-snug">
                Zero Ads · Real-Time Strong Buy &amp; Deep Dip DCA Alerts across Gmail, Push, Telegram &amp; WhatsApp
              </p>
            </div>
          </div>

          {/* Pricing & Pro Notification Benefits */}
          <div className="p-4 rounded-2xl bg-[#FAFBFD] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0D6E4F]">
                Monthly Pro Membership
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span
                  data-testid="pro-price-display"
                  className="font-display text-3xl font-bold font-mono-num text-slate-900"
                >
                  ${priceUsd}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  / month (≈ ₹{priceInr}/mo via Google Pay UPI)
                </span>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0" />
                  <span>Instant Strong Buy &amp; 24h Volatility Opportunity Alerts</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0" />
                  <span>Direct Google Email (Gmail) Notification alerts for subscribed users</span>
                </li>
                <li className="flex items-center gap-2">
                  <Smartphone className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0" />
                  <span>Mobile &amp; Browser Push Notifications for Target Price breakouts &amp; dips</span>
                </li>
                <li className="flex items-center gap-2">
                  <Send className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0" />
                  <span>
                    <strong>Free Included:</strong> Instant Investment Tips Alerts on Telegram &amp; WhatsApp + 100% Ad-Free Workspace
                  </span>
                </li>
              </ul>
            </div>

            {isPro && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1.5 shrink-0">
                <p className="font-bold text-[#0D6E4F] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Active Subscriber
                </p>
                <p className="text-slate-700 font-mono-num">{subscription.email}</p>
                {subscription.renewsAt && (
                  <p className="text-[11px] text-slate-500">
                    Next cycle: {subscription.renewsAt.slice(0, 10)}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Google Payment Collection & Direct-to-Bank Payout Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-[#0D6E4F]" />
                Google Payment Collection (Direct Bank Account Payout)
              </h3>
              <span className="text-[11px] font-medium text-[#0D6E4F]">
                0% Monthly Platform Fee
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('google_pay_business_upi')}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  paymentMethod === 'google_pay_business_upi'
                    ? 'border-[#0D6E4F] bg-[#0D6E4F]/5'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-bold text-slate-900">
                  Google Pay for Business (UPI AutoPay)
                </p>
                <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                  Free Google merchant app (0% UPI fee in India). Credits ₹{priceInr}/mo ($10) payouts directly into your linked bank account.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('google_pay_web_card')}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  paymentMethod === 'google_pay_web_card'
                    ? 'border-[#0D6E4F] bg-[#0D6E4F]/5'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#0D6E4F]" />
                  Google Pay Web (Global $10/mo)
                </p>
                <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                  Accept global USD $10/mo via Google Pay + Cards using Stripe / Razorpay ($0 fixed monthly fee) with automatic bank settlement.
                </p>
              </button>
            </div>

            {/* Live Merchant Payment Action Box */}
            {paymentMethod === 'google_pay_business_upi' ? (
              <div
                data-testid="gpay-upi-payout-panel"
                className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5 text-xs"
              >
                {config?.googlePayUpiConfigured && config.googlePayUpiLink ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Pay ₹{priceInr} ($10/mo) via Google Pay UPI
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 font-mono-num">
                        Merchant UPI ID: <strong>{config.googlePayUpiId}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                      >
                        {copiedUpi ? (
                          <Check className="w-3.5 h-3.5 text-[#0D6E4F]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedUpi ? 'Copied' : 'Copy UPI'}
                      </button>
                      <a
                        href={config.googlePayUpiLink}
                        className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        Open Google Pay
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Google Pay for Business — Free Direct-to-Bank Collection
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                        Create your free merchant UPI ID in the{' '}
                        <strong>Google Pay for Business</strong> app (links straight to your bank account with 0% UPI fee), then set{' '}
                        <span className="font-mono-num text-slate-900">GOOGLE_PAY_UPI_ID</span> in AI Studio Settings → Secrets.
                      </p>
                    </div>
                    <a
                      href={GOOGLE_PAY_BUSINESS_SIGNUP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto shrink-0"
                    >
                      Google Pay for Business
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div
                data-testid="gpay-web-payout-panel"
                className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    Google Pay Business Console + Stripe / Razorpay Checkout
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    {config?.googlePayCheckoutConfigured
                      ? 'Live Google Pay & Card subscription checkout is linked for automatic bank payouts.'
                      : 'Create a free $10/month recurring payment link (Google Pay enabled) in Stripe or Razorpay, then set GOOGLE_PAY_CHECKOUT_URL in AI Studio Settings → Secrets.'}
                  </p>
                </div>
                <a
                  href={config?.googlePayCheckoutUrl || GOOGLE_PAY_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto shrink-0"
                >
                  {config?.googlePayCheckoutConfigured
                    ? `Pay $${priceUsd}/mo via Google Pay`
                    : 'Google Pay Console'}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* Real Multi-Gateway Checkout (Stripe · Razorpay · Google Play · USDT) */}
            <div
              data-testid="pro-live-gateway-checkout"
              className="p-4 rounded-xl bg-slate-900 text-slate-100 border border-slate-700 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" />
                  Live Payment Gateways (Stripe · Razorpay · Play Billing · USDT)
                </span>
                <span className="text-[10px] font-mono-num text-emerald-300">
                  HMAC-SHA256 Webhook Verified
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    {
                      id: 'stripe',
                      label: 'Stripe ($10)',
                      ready: gatewayAvailability?.stripeConfigured,
                    },
                    {
                      id: 'razorpay',
                      label: `Razorpay (₹${priceInr})`,
                      ready: gatewayAvailability?.razorpayConfigured,
                    },
                    {
                      id: 'google_play_billing',
                      label: 'Google Play',
                      ready: gatewayAvailability?.googlePlayBillingConfigured,
                    },
                    {
                      id: 'usdt_trc20_bep20',
                      label: `USDT ${gatewayAvailability?.usdtNetwork || 'TRC20'}`,
                      ready: gatewayAvailability?.usdtMerchantWalletConfigured,
                    },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    data-testid={`gateway-option-${g.id}`}
                    onClick={() => setSelectedGateway(g.id)}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                      selectedGateway === g.id
                        ? 'bg-emerald-600/25 border-emerald-400 text-white'
                        : 'bg-slate-950/60 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{g.label}</div>
                    <div className="text-[10px] text-slate-400">
                      {g.ready ? 'Live Ready' : 'API Ready'}
                    </div>
                  </button>
                ))}
              </div>
              {(selectedGateway === 'google_play_billing' ||
                selectedGateway === 'usdt_trc20_bep20') && (
                <input
                  type="text"
                  data-testid="gateway-token-or-tx-input"
                  value={gatewayTokenOrTx}
                  onChange={(e) => setGatewayTokenOrTx(e.target.value)}
                  placeholder={
                    selectedGateway === 'google_play_billing'
                      ? 'Paste Google Play Purchase Token (24+ chars)'
                      : `Paste ${gatewayAvailability?.usdtNetwork || 'TRC20'} USDT TXID (64 hex chars)`
                  }
                  className="w-full h-9 px-3 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono-num text-white placeholder:text-slate-500"
                />
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  {selectedGateway === 'stripe' && 'Redirects to hosted Stripe Checkout ($10/mo).'}
                  {selectedGateway === 'razorpay' && `Creates live Razorpay UPI/Card order (₹${priceInr}/mo).`}
                  {selectedGateway === 'google_play_billing' && 'Verifies Android Play Store subscription token.'}
                  {selectedGateway === 'usdt_trc20_bep20' &&
                    (gatewayAvailability?.usdtMerchantWallet
                      ? `Send $${priceUsd} USDT to ${gatewayAvailability.usdtMerchantWallet}`
                      : `Verifies direct ${gatewayAvailability?.usdtNetwork || 'TRC20'} USDT TXID.`)}
                </span>
                <button
                  type="button"
                  data-testid="gateway-launch-checkout-btn"
                  disabled={gatewayBusy}
                  onClick={() => void handleLaunchLiveGatewayCheckout()}
                  className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {gatewayBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {selectedGateway === 'stripe'
                    ? 'Checkout with Stripe'
                    : selectedGateway === 'razorpay'
                      ? 'Create Razorpay Order'
                      : selectedGateway === 'google_play_billing'
                        ? 'Verify Play Token'
                        : 'Verify USDT TXID'}
                </button>
              </div>
            </div>
          </div>

          {/* Subscriber Google Email & Mobile Push Activation Form */}
          <form onSubmit={handleActivatePro} noValidate className="space-y-4 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pro-gmail-input"
                  className="block text-xs font-semibold text-slate-800 mb-1"
                >
                  Google Email (Gmail) for Opportunity Alerts
                </label>
                <input
                  id="pro-gmail-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
                />
              </div>

              <div>
                <label
                  htmlFor="pro-tx-ref-input"
                  className="block text-xs font-semibold text-slate-800 mb-1"
                >
                  Google Pay / UPI Ref ID (Optional)
                </label>
                <input
                  id="pro-tx-ref-input"
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder="e.g. UPI4298123456"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono-num text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
                />
              </div>
            </div>

            {/* Notification Channel Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#FAFBFD] border border-slate-200 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Google Email (Gmail) Alerts</p>
                  <p className="text-[11px] text-slate-500">Strong Buy &amp; volatility digest</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={emailNotifications}
                  aria-label="Toggle Google Email notifications"
                  onClick={() => setEmailNotifications((v) => !v)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                    emailNotifications ? 'bg-[#0D6E4F]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      emailNotifications ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#FAFBFD] border border-slate-200 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-semibold text-slate-900">Mobile / Browser Push</p>
                  <p className="text-[11px] text-slate-500">Instant Target Price triggers</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={mobilePushNotifications}
                  aria-label="Toggle Mobile Push notifications"
                  onClick={() => setMobilePushNotifications((v) => !v)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                    mobilePushNotifications ? 'bg-[#0D6E4F]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      mobilePushNotifications ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Included Free with Pro: Telegram & WhatsApp Investment Tips Alerts */}
            <div className="p-4 rounded-xl bg-[#FAFBFD] border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Included Free with Pro: Telegram &amp; WhatsApp Investment Tips Alerts
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Opt in at $0 extra cost when you activate your ${priceUsd}/mo Pro subscription
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#0D6E4F] shrink-0">
                  Included Free
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Telegram Option */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Send className="w-3.5 h-3.5 text-[#0D6E4F]" />
                      <span>Telegram Tips Alerts</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={telegramNotifications}
                      aria-label="Toggle Telegram Investment Tips Alerts"
                      data-testid="pro-telegram-toggle"
                      onClick={() => setTelegramNotifications((v) => !v)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                        telegramNotifications ? 'bg-[#0D6E4F]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          telegramNotifications ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Unlimited real-time Strong Buy &amp; dip alerts via Telegram Bot API
                    {config?.telegramBotUsername ? ` (${config.telegramBotUsername})` : ''}.
                  </p>
                  {telegramNotifications && (
                    <div>
                      <label htmlFor="pro-telegram-input" className="sr-only">
                        Telegram username or chat ID
                      </label>
                      <input
                        id="pro-telegram-input"
                        type="text"
                        value={telegramHandle}
                        onChange={(e) => setTelegramHandle(e.target.value)}
                        placeholder="@your_telegram or Chat ID"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 font-mono-num text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
                      />
                    </div>
                  )}
                </div>

                {/* WhatsApp Option */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <MessageCircle className="w-3.5 h-3.5 text-[#0D6E4F]" />
                      <span>WhatsApp Tips Alerts</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={whatsappNotifications}
                      aria-label="Toggle WhatsApp Investment Tips Alerts"
                      data-testid="pro-whatsapp-toggle"
                      onClick={() => setWhatsappNotifications((v) => !v)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
                        whatsappNotifications ? 'bg-[#0D6E4F]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          whatsappNotifications ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    High-conviction Strong Buy alerts sent directly to your WhatsApp via official Meta Cloud API.
                  </p>
                  {whatsappNotifications && (
                    <div>
                      <label htmlFor="pro-whatsapp-input" className="sr-only">
                        WhatsApp number with country code
                      </label>
                      <input
                        id="pro-whatsapp-input"
                        type="tel"
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="+919876543210"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 font-mono-num text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {error}
              </p>
            )}
            {statusMsg && (
              <p role="status" className="text-xs font-medium text-[#0D6E4F]">
                {statusMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {isPro ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTestNotification}
                    disabled={testingAlert}
                    className="h-10 px-3.5 rounded-xl border border-[#0D6E4F]/30 bg-[#0D6E4F]/5 hover:bg-[#0D6E4F]/10 text-[#0D6E4F] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {testingAlert ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <BellRing className="w-3.5 h-3.5" />
                    )}
                    Send Test Pro Alert
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCancelSubscription();
                      setStatusMsg('Switched back to Free tier. Opportunity notifications are now locked.');
                    }}
                    className="h-10 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600"
                  >
                    Cancel Pro
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  Cancel anytime · Billed at ${priceUsd}/month
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="confirm-pro-subscribe-btn"
                className="h-10 px-5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                {isPro
                  ? 'Update Pro Notification Settings'
                  : `Buy Pro Version — $${priceUsd}/month`}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
