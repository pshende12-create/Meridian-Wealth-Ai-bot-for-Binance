export type EnvVarGroup =
  | 'Core AI & App'
  | 'Binance Trading & Proxy'
  | 'Telegram & Alerts'
  | 'Payments & Billing'
  | 'WhatsApp & Email'
  | 'Ads & Play Store'
  | 'Security & External APIs';

export interface AdminEnvVarSpec {
  name: string;
  group: EnvVarGroup;
  importance: 'Required' | 'Recommended' | 'Optional';
  formatHint: string;
  whereToGet: string;
}

/**
 * Full, unabbreviated reference catalog of every environment variable used by this app.
 * Note: strictly metadata only — secret values are never stored or sent to the browser.
 */
export const ADMIN_ENV_VAR_SPECS: AdminEnvVarSpec[] = [
  // Core AI & App
  {
    name: 'GEMINI_API_KEY',
    group: 'Core AI & App',
    importance: 'Required',
    formatHint: 'AIza... (Google Gemini API key)',
    whereToGet: 'Auto-injected by AI Studio Secrets or created in Google AI Studio.',
  },
  {
    name: 'APP_URL',
    group: 'Core AI & App',
    importance: 'Required',
    formatHint: 'https://your-app.run.app',
    whereToGet: 'Auto-injected by AI Studio Cloud Run runtime.',
  },

  // Binance Trading & Proxy
  {
    name: 'BINANCE_API_KEY',
    group: 'Binance Trading & Proxy',
    importance: 'Optional',
    formatHint: '64-char alphanumeric key',
    whereToGet: 'Binance → API Management (Read-Only key with ONLY Enable Reading).',
  },
  {
    name: 'BINANCE_API_SECRET',
    group: 'Binance Trading & Proxy',
    importance: 'Optional',
    formatHint: '64-char alphanumeric secret',
    whereToGet: 'Shown once when creating the Read-Only Binance API key.',
  },
  {
    name: 'BINANCE_BASE_URL',
    group: 'Binance Trading & Proxy',
    importance: 'Optional',
    formatHint: 'https://api.binance.com',
    whereToGet: 'Default global Binance Spot REST endpoint (usually leave as default).',
  },
  {
    name: 'BINANCE_TRADE_API_KEY',
    group: 'Binance Trading & Proxy',
    importance: 'Recommended',
    formatHint: '64-char alphanumeric key',
    whereToGet: 'Binance → API Management (Enable Reading + Spot & Futures; Withdrawals OFF).',
  },
  {
    name: 'BINANCE_TRADE_API_SECRET',
    group: 'Binance Trading & Proxy',
    importance: 'Recommended',
    formatHint: '64-char alphanumeric secret',
    whereToGet: 'Shown once when creating your Binance Trading API key.',
  },
  {
    name: 'BINANCE_TRADE_ENV',
    group: 'Binance Trading & Proxy',
    importance: 'Optional',
    formatHint: 'live_global | testnet | live_us',
    whereToGet: 'Use live_global for real Binance Spot, testnet for testing.',
  },
  {
    name: 'BINANCE_LIVE_TRADING_ENABLED',
    group: 'Binance Trading & Proxy',
    importance: 'Optional',
    formatHint: 'true | false',
    whereToGet: 'Master switch for Real Spot bot order execution.',
  },
  {
    name: 'BINANCE_FUTURES_ENV',
    group: 'Binance Trading & Proxy',
    importance: 'Optional',
    formatHint: 'live_futures | testnet_futures',
    whereToGet: 'Use live_futures for real Binance USDT-M Futures.',
  },
  {
    name: 'BINANCE_FUTURES_BASE_URL',
    group: 'Binance Trading & Proxy',
    importance: 'Optional',
    formatHint: 'https://fapi.binance.com',
    whereToGet: 'Default Binance USDT-M Futures REST endpoint.',
  },
  {
    name: 'BINANCE_STATIC_PROXY_URL',
    group: 'Binance Trading & Proxy',
    importance: 'Recommended',
    formatHint: 'http://user:pass@IP:PORT or https://...',
    whereToGet: 'Static-IP proxy (e.g., Oracle Cloud VM, QuotaGuard Static, or Fixie) to prevent IP rotation & -1003 limits.',
  },

  // Telegram & Alerts
  {
    name: 'TELEGRAM_BOT_TOKEN',
    group: 'Telegram & Alerts',
    importance: 'Recommended',
    formatHint: '123456789:AAH... (from @BotFather)',
    whereToGet: 'Telegram → @BotFather → /newbot → copy HTTP API token.',
  },
  {
    name: 'TELEGRAM_BOT_USERNAME',
    group: 'Telegram & Alerts',
    importance: 'Optional',
    formatHint: 'my_smart_bot (without @)',
    whereToGet: 'Your Telegram bot username chosen during /newbot in @BotFather.',
  },
  {
    name: 'TELEGRAM_PROMO_CHANNEL_ID',
    group: 'Telegram & Alerts',
    importance: 'Recommended',
    formatHint: '@your_channel or -1001234567890',
    whereToGet: 'Create a Telegram Channel, add your bot as Admin, then paste channel @username or numeric -100... ID.',
  },

  // WhatsApp & Email
  {
    name: 'WHATSAPP_ACCESS_TOKEN',
    group: 'WhatsApp & Email',
    importance: 'Optional',
    formatHint: 'EAA... (Meta Cloud API token)',
    whereToGet: 'Meta for Developers → WhatsApp → API Setup (permanent system user token).',
  },
  {
    name: 'WHATSAPP_PHONE_NUMBER_ID',
    group: 'WhatsApp & Email',
    importance: 'Optional',
    formatHint: '15-digit numeric ID',
    whereToGet: 'Meta for Developers → WhatsApp → API Setup → Phone number ID.',
  },
  {
    name: 'GOOGLE_EMAIL_WEBHOOK_URL',
    group: 'WhatsApp & Email',
    importance: 'Optional',
    formatHint: 'https://script.google.com/macros/s/.../exec',
    whereToGet: 'Optional Google Apps Script Web App URL to send Gmail alerts.',
  },

  // Payments & Billing
  {
    name: 'GOOGLE_PAY_UPI_ID',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'merchant@okaxis (valid UPI ID)',
    whereToGet: 'Google Pay for Business app (India 0% fee UPI collection).',
  },
  {
    name: 'GOOGLE_PAY_MERCHANT_NAME',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'AI RESEARCH & INVESTMENT PRO',
    whereToGet: 'Business display name shown on UPI checkout prompt.',
  },
  {
    name: 'GOOGLE_PAY_CHECKOUT_URL',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'https://buy.stripe.com/... or Razorpay link',
    whereToGet: 'Stripe or Razorpay $10/month recurring payment link.',
  },
  {
    name: 'BINANCE_BOT_USD_WEEKLY_CHECKOUT_URL',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'https://buy.stripe.com/...',
    whereToGet: 'Stripe/Razorpay weekly base plan checkout URL.',
  },
  {
    name: 'BINANCE_BOT_USDT_PAY_URL',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'https://...',
    whereToGet: 'Binance Pay / crypto checkout URL for USDT fuel top-ups.',
  },
  {
    name: 'BINANCE_PAY_MERCHANT_ID',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'Numeric Binance Pay ID',
    whereToGet: 'Binance Pay Merchant Dashboard.',
  },
  {
    name: 'BINANCE_PAY_API_KEY',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'Merchant API Key',
    whereToGet: 'Binance Pay Merchant Portal → API Keys.',
  },
  {
    name: 'BINANCE_PAY_API_SECRET',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'Merchant API Secret',
    whereToGet: 'Binance Pay Merchant Portal → API Keys.',
  },
  {
    name: 'BINANCE_BOT_USDT_MERCHANT_WALLET',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'T... (TRC20) or 0x... (BEP20)',
    whereToGet: 'Your USDT deposit address for fuel top-ups.',
  },
  {
    name: 'BINANCE_BOT_USDT_NETWORK',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'TRC20 | BEP20',
    whereToGet: 'Must match the network of BINANCE_BOT_USDT_MERCHANT_WALLET.',
  },
  {
    name: 'STRIPE_SECRET_KEY',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'sk_live_... or sk_test_...',
    whereToGet: 'Stripe Dashboard → Developers → API Keys.',
  },
  {
    name: 'STRIPE_WEBHOOK_SECRET',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'whsec_...',
    whereToGet: 'Stripe Dashboard → Webhooks → Signing secret.',
  },
  {
    name: 'RAZORPAY_KEY_ID',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'rzp_live_... or rzp_test_...',
    whereToGet: 'Razorpay Dashboard → Settings → API Keys.',
  },
  {
    name: 'RAZORPAY_KEY_SECRET',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'Secret string',
    whereToGet: 'Razorpay Dashboard → Settings → API Keys.',
  },
  {
    name: 'RAZORPAY_WEBHOOK_SECRET',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'Webhook secret string',
    whereToGet: 'Razorpay Dashboard → Webhooks.',
  },
  {
    name: 'NOWPAYMENTS_IPN_SECRET',
    group: 'Payments & Billing',
    importance: 'Optional',
    formatHint: 'IPN secret string',
    whereToGet: 'NOWPayments Dashboard → Store Settings → IPN.',
  },

  // Ads & Play Store
  {
    name: 'VITE_GOOGLE_ADSENSE_CLIENT',
    group: 'Ads & Play Store',
    importance: 'Optional',
    formatHint: 'ca-pub-6979541537429632',
    whereToGet: 'Google AdSense → Account → Account information → Publisher ID.',
  },
  {
    name: 'VITE_GOOGLE_ADSENSE_FINANCE_SLOT',
    group: 'Ads & Play Store',
    importance: 'Optional',
    formatHint: '10-digit ad slot ID',
    whereToGet: 'Google AdSense → Ads → By ad unit → data-ad-slot.',
  },
  {
    name: 'GOOGLE_PLAY_PACKAGE_NAME',
    group: 'Ads & Play Store',
    importance: 'Optional',
    formatHint: 'com.smartinvestment.airesearch',
    whereToGet: 'Google Play Console → App Dashboard.',
  },
  {
    name: 'ANDROID_APP_SHA256_FINGERPRINT',
    group: 'Ads & Play Store',
    importance: 'Optional',
    formatHint: 'AA:BB:CC:... (SHA-256 hex)',
    whereToGet: 'Play Console → Setup → App integrity → App signing key certificate.',
  },

  // Security & External APIs
  {
    name: 'VAULT_MASTER_KEY',
    group: 'Security & External APIs',
    importance: 'Recommended',
    formatHint: '32+ random characters',
    whereToGet: 'Generate once (e.g., openssl rand -hex 32) so encrypted multi-user API keys persist across restarts.',
  },
  {
    name: 'COINGECKO_API_KEY',
    group: 'Security & External APIs',
    importance: 'Optional',
    formatHint: 'CG-...',
    whereToGet: 'coingecko.com/en/api (free Demo API key raises rate limits).',
  },
  {
    name: 'TRONGRID_API_KEY',
    group: 'Security & External APIs',
    importance: 'Optional',
    formatHint: 'UUID key',
    whereToGet: 'trongrid.io (optional TRC20 payment verification key).',
  },
  {
    name: 'BSC_RPC_URL',
    group: 'Security & External APIs',
    importance: 'Optional',
    formatHint: 'https://bsc-dataseed.binance.org',
    whereToGet: 'Default public BSC RPC for BEP20 receipt checks.',
  },
];

export const ADMIN_ENV_VAR_NAMES = ADMIN_ENV_VAR_SPECS.map((spec) => spec.name);
