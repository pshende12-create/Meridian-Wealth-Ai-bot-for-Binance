/**
 * Google Play Store Legal, Data Safety & Account Deletion Compliance Pack
 *
 * Covers mandatory Google Play Store policy disclosures:
 *  - Privacy Policy (collection, non-custodial guarantee, encryption, retention)
 *  - Terms of Service & High-Risk Trading Disclaimer
 *  - Google Play Data Safety Matrix
 *  - In-App Account & Data Deletion validation + local purge helper
 */

export const COMPLIANCE_POLICY_VERSION = '2026-12-v2.1';
export const COMPLIANCE_SUPPORT_EMAIL = 'pshende12@gmail.com';
export const COMPLIANCE_APP_NAME = 'Smart Investment — AI Research';
export const COMPLIANCE_PACKAGE_NAME = 'com.smartinvestment.airesearch';
export const DELETE_ACCOUNT_CONFIRM_PHRASE = 'DELETE';

export interface PolicySection {
  id: string;
  title: string;
  summary: string;
  bullets: string[];
}

export interface DataSafetyRow {
  category: string;
  collected: boolean;
  sharedWithThirdParties: boolean;
  encryptedInTransit: boolean;
  userCanDelete: boolean;
  purpose: string;
}

export const PRIVACY_POLICY_SECTIONS: PolicySection[] = [
  {
    id: 'data-collected',
    title: '1. Information We Collect',
    summary:
      'We collect only the minimum account data required to sync your portfolio, bot preferences, and optional alert channels.',
    bullets: [
      'Google Account Identity: Display name, verified email address, and Firebase User ID (UID) when you sign in with Google.',
      'Bot & Portfolio Preferences: Custom Spot/Futures bot settings, watchlists, paper trading stats, and currency/country preferences.',
      'Optional Alert Channels: Telegram username/Chat ID or WhatsApp number only if you explicitly enable Pro notifications.',
      'Zero Custodial Funds Access: We never collect bank passwords, exchange login passwords, or withdrawal-enabled API keys.',
    ],
  },
  {
    id: 'api-key-security',
    title: '2. Binance API Key Encryption & Zero-Withdrawal Rule',
    summary:
      'Optional user-connected Binance API keys are encrypted on our backend using AES-256-GCM and strictly verified to disallow withdrawals.',
    bullets: [
      'API Secrets are never stored in browser localStorage, never written to Firestore, and never sent back to the frontend after saving.',
      'Every submitted API key is verified against Binance permissions; keys with Withdrawals enabled are automatically rejected.',
      'You can revoke or wipe your vaulted API key in 1 click at any time from Real Bot -> API Vault or Security -> Delete Account.',
    ],
  },
  {
    id: 'data-sharing',
    title: '3. Third-Party Services & Zero Data Sale',
    summary:
      'We never sell your personal data. External calls are strictly limited to live market feeds, user-authorized exchange execution, and Firebase cloud sync.',
    bullets: [
      'Firebase Authentication & Cloud Firestore (Google Cloud): Secure sign-in and owner-isolated cloud data sync.',
      'Public Market Feeds (Binance, CoinGecko, Yahoo Finance, GoPlus Security): Live prices and smart-contract safety checks.',
      'Advertising (Free Tier Only): Google AdSense / AdMob may display contextual ads to non-Pro users; Pro subscribers see zero third-party ad networks.',
    ],
  },
  {
    id: 'deletion-rights',
    title: '4. Your Rights & Permanent Account Deletion',
    summary:
      'You have full control to export your research data or permanently delete your account and all cloud/local records directly inside the app.',
    bullets: [
      'Open Security -> Legal & Account Deletion -> Delete My Account & Data at any time.',
      'Deletion removes your Firestore user profile, saved bot settings, holdings, alerts, referrals, campaign lead consent, encrypted API vault slot, and local browser state.',
      `For additional privacy requests, contact ${COMPLIANCE_SUPPORT_EMAIL}.`,
    ],
  },
];

export const TERMS_AND_RISK_SECTIONS: PolicySection[] = [
  {
    id: 'non-advisory',
    title: '1. Educational & Automated Software Tool — Not Financial Advice',
    summary:
      'Smart Investment — AI Research is a market research and user-configured automation platform, not a registered broker, investment advisor, or fund manager.',
    bullets: [
      'All AI Gem Scores, Technical Signals, Volatility Radars, and Spot/Futures bot presets are algorithmic research tools.',
      'You retain 100% control over enabling/disabling automated bots, order sizes, Stop-Loss / Zero-Loss Hold rules, and leverage.',
      'We recommend testing every strategy in the free $10,000 Paper Trading Simulator before connecting real exchange funds.',
    ],
  },
  {
    id: 'market-risk',
    title: '2. Cryptocurrency & Leveraged Futures Risk Disclosure',
    summary:
      'Digital assets and leveraged perpetual futures carry substantial risk of capital loss due to rapid market volatility and liquidity gaps.',
    bullets: [
      'Past paper or live bot performance does not guarantee future profits.',
      'Leveraged Futures trading can liquidate margin quickly during extreme volatility spikes; always enforce strict daily loss caps.',
      'Exchange outages, API rate limits, or IP whitelist mismatches may delay or prevent automated order execution.',
    ],
  },
  {
    id: 'subscriptions',
    title: '3. Pro Subscriptions, Trials & Cancellations',
    summary:
      'Core research, Paper Trading Bots, and Gem Scanners are free. Optional Pro plans unlock live bot automation and instant multi-channel alerts.',
    bullets: [
      'Subscriptions renew according to the billing method selected (Google Play Billing, Stripe, Razorpay, UPI, or USDT).',
      'You may cancel auto-renewal at any time; active benefits continue through the end of the paid period.',
      'Referral reward Pro days are credited automatically when invited users complete verified sign-up and cannot be exchanged for cash.',
    ],
  },
];

export const GOOGLE_PLAY_DATA_SAFETY_ROWS: DataSafetyRow[] = [
  {
    category: 'Personal Info (Name, Email, User ID)',
    collected: true,
    sharedWithThirdParties: false,
    encryptedInTransit: true,
    userCanDelete: true,
    purpose: 'Account authentication, cloud settings sync, and optional Pro alerts',
  },
  {
    category: 'Financial & Portfolio Preferences (Watchlists, Bot Config)',
    collected: true,
    sharedWithThirdParties: false,
    encryptedInTransit: true,
    userCanDelete: true,
    purpose: 'Permanent account-level bot defaults and portfolio analytics',
  },
  {
    category: 'Exchange Trade-Only API Credentials (Optional)',
    collected: true,
    sharedWithThirdParties: false,
    encryptedInTransit: true,
    userCanDelete: true,
    purpose: 'AES-256-GCM server-side vaulted execution with withdrawals blocked',
  },
  {
    category: 'Precise Location, Contacts, SMS, Call Logs, Photos',
    collected: false,
    sharedWithThirdParties: false,
    encryptedInTransit: true,
    userCanDelete: true,
    purpose: 'Never requested or collected',
  },
];

export function isValidDeleteConfirmation(input: string): boolean {
  return input.trim().toUpperCase() === DELETE_ACCOUNT_CONFIRM_PHRASE;
}

/**
 * Purges all app-owned localStorage keys on account deletion so no stale
 * settings, watchlists, referrals, or paper trades remain on the device.
 */
export function purgeLocalAppStorage(storage?: Pick<Storage, 'length' | 'key' | 'removeItem'>): number {
  const target =
    storage ?? (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!target) return 0;

  const keysToRemove: string[] = [];
  for (let i = 0; i < target.length; i += 1) {
    const k = target.key(i);
    if (!k) continue;
    if (
      k.startsWith('smart_ai_') ||
      k.startsWith('meridian_') ||
      k.startsWith('ai_research_')
    ) {
      keysToRemove.push(k);
    }
  }
  for (const k of keysToRemove) {
    try {
      target.removeItem(k);
    } catch {
      // Ignore locked storage key
    }
  }
  return keysToRemove.length;
}
