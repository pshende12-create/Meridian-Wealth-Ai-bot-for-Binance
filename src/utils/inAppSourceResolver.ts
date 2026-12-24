import type { GlobalMarketAsset } from '../types';

/**
 * Financial exchanges, market-data portals, brokerages, and regulatory domains
 * that enforce strict anti-clickjacking headers (`X-Frame-Options: DENY/SAMEORIGIN`
 * or `Content-Security-Policy: frame-ancestors 'none'`).
 *
 * Attempting to render these inside a third-party <iframe> reliably produces
 * the browser's grey broken-page error icon. We detect them ahead of time so the
 * In-App Viewer shows a live verified market snapshot + direct browser handoff
 * instead of a broken iframe.
 */
const IFRAME_RESTRICTED_DOMAINS: readonly string[] = [
  'coingecko.com',
  'coinmarketcap.com',
  'binance.com',
  'binance.us',
  'coinbase.com',
  'kraken.com',
  'bybit.com',
  'okx.com',
  'finance.yahoo.com',
  'yahoo.com',
  'nseindia.com',
  'bseindia.com',
  'tradingview.com',
  'google.com',
  'fred.stlouisfed.org',
  'sec.gov',
  'sebi.gov.in',
  'rbi.org.in',
  'reuters.com',
  'bloomberg.com',
  'wsj.com',
  'ft.com',
  'cnbc.com',
  'marketwatch.com',
  'investing.com',
  'moneycontrol.com',
  'screener.in',
  'tickertape.in',
  'trendlyne.com',
  'nasdaq.com',
  'nyse.com',
  'londonstockexchange.com',
  'jpx.co.jp',
  'zerodha.com',
  'groww.in',
  'upstox.com',
  'angelone.in',
  'interactivebrokers.com',
  'fidelity.com',
  'schwab.com',
  'vanguard.com',
  'morningstar.com',
  'seekingalpha.com',
  'economictimes.indiatimes.com',
  'livemint.com',
];

export interface ResolvedInAppSource {
  host: string;
  iframeRestricted: boolean;
  providerLabel: string;
  restrictionReason: string | null;
  matchedAsset: GlobalMarketAsset | null;
}

export function extractSourceHost(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return 'external-source';
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return 'external-source';
  }
}

export function isIframeRestrictedHost(rawHostOrUrl: string): boolean {
  const host = rawHostOrUrl.includes('://')
    ? extractSourceHost(rawHostOrUrl)
    : rawHostOrUrl.toLowerCase().replace(/^www\./, '').trim();

  if (!host || host === 'external-source') return false;

  return IFRAME_RESTRICTED_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
}

function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Matches an external source URL (e.g. CoinGecko coin page, Yahoo Finance quote,
 * NSE India equity quote, Binance trading pair) or modal title back to a live
 * tracked asset in `marketAssets` so the modal can show live verified pricing
 * directly inside the app.
 */
export function matchAssetFromSourceTarget(
  rawUrl: string,
  title: string | undefined,
  marketAssets: GlobalMarketAsset[]
): GlobalMarketAsset | null {
  if (!marketAssets || marketAssets.length === 0) return null;

  const bySymbol = new Map<string, GlobalMarketAsset>();
  const byCleanSymbol = new Map<string, GlobalMarketAsset>();
  const byNameSlug = new Map<string, GlobalMarketAsset>();

  for (const asset of marketAssets) {
    const symUpper = asset.symbol.toUpperCase();
    bySymbol.set(symUpper, asset);
    const cleanSym = symUpper.replace(/\.(NS|BO|L|AS|DE|T|HK)$/i, '');
    if (!byCleanSymbol.has(cleanSym)) {
      byCleanSymbol.set(cleanSym, asset);
    }
    const slug = normalizeSlug(asset.name);
    if (slug && !byNameSlug.has(slug)) {
      byNameSlug.set(slug, asset);
    }
  }

  // 1. Check title prefix pattern like "BTC · CoinGecko Spot & Binance Markets"
  if (title) {
    const prefix = title.split(/[·|—–-]/)[0]?.trim().toUpperCase();
    if (prefix) {
      if (bySymbol.has(prefix)) return bySymbol.get(prefix)!;
      if (byCleanSymbol.has(prefix)) return byCleanSymbol.get(prefix)!;
    }
  }

  // 2. Parse URL patterns (CoinGecko, Yahoo Finance, NSE India, Google Finance, Binance)
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname;

    // CoinGecko: /en/coins/bitcoin or ?query=BTC
    if (host.includes('coingecko.com')) {
      const coinMatch = path.match(/\/coins\/([^/?#]+)/i);
      if (coinMatch?.[1]) {
        const slug = decodeURIComponent(coinMatch[1]).toLowerCase();
        if (byNameSlug.has(slug)) return byNameSlug.get(slug)!;
        const upperSlug = slug.toUpperCase();
        if (bySymbol.has(upperSlug)) return bySymbol.get(upperSlug)!;
      }
      const query = parsed.searchParams.get('query')?.trim().toUpperCase();
      if (query) {
        if (bySymbol.has(query)) return bySymbol.get(query)!;
        if (byCleanSymbol.has(query)) return byCleanSymbol.get(query)!;
      }
    }

    // Yahoo Finance: /quote/NVDA or /quote/RELIANCE.NS
    if (host.includes('yahoo.com')) {
      const quoteMatch = path.match(/\/quote\/([^/?#]+)/i);
      if (quoteMatch?.[1]) {
        const sym = decodeURIComponent(quoteMatch[1]).toUpperCase();
        if (bySymbol.has(sym)) return bySymbol.get(sym)!;
        if (byCleanSymbol.has(sym)) return byCleanSymbol.get(sym)!;
      }
    }

    // NSE India: ?symbol=RELIANCE
    if (host.includes('nseindia.com')) {
      const sym = parsed.searchParams.get('symbol')?.trim().toUpperCase();
      if (sym) {
        if (bySymbol.has(`${sym}.NS`)) return bySymbol.get(`${sym}.NS`)!;
        if (bySymbol.has(sym)) return bySymbol.get(sym)!;
        if (byCleanSymbol.has(sym)) return byCleanSymbol.get(sym)!;
      }
    }

    // Google Finance: /finance/quote/RELIANCE:NSE or /finance/quote/AAPL:NASDAQ
    if (host.includes('google.com') && path.includes('/finance/quote/')) {
      const gfMatch = path.match(/\/finance\/quote\/([^/?#:]+)/i);
      if (gfMatch?.[1]) {
        const sym = decodeURIComponent(gfMatch[1]).toUpperCase();
        if (bySymbol.has(`${sym}.NS`)) return bySymbol.get(`${sym}.NS`)!;
        if (bySymbol.has(sym)) return bySymbol.get(sym)!;
        if (byCleanSymbol.has(sym)) return byCleanSymbol.get(sym)!;
      }
    }

    // Binance: /en/trade/BTC_USDT
    if (host.includes('binance.com')) {
      const pairMatch = path.match(/\/trade\/([A-Za-z0-9]+)_/i);
      if (pairMatch?.[1]) {
        const base = pairMatch[1].toUpperCase();
        if (bySymbol.has(base)) return bySymbol.get(base)!;
      }
    }
  } catch {
    // Malformed or internal URL — already handled cleanly
  }

  return null;
}

export function resolveProviderLabel(host: string): string {
  if (host.includes('coingecko.com')) return 'CoinGecko';
  if (host.includes('coinmarketcap.com')) return 'CoinMarketCap';
  if (host.includes('binance.com')) return 'Binance';
  if (host.includes('yahoo.com')) return 'Yahoo Finance';
  if (host.includes('nseindia.com')) return 'NSE India';
  if (host.includes('bseindia.com')) return 'BSE India';
  if (host.includes('tradingview.com')) return 'TradingView';
  if (host.includes('fred.stlouisfed.org')) return 'Federal Reserve (FRED)';
  if (host.includes('sec.gov')) return 'SEC EDGAR';
  if (host.includes('sebi.gov.in')) return 'SEBI India';
  if (host.includes('google.com')) return 'Google Finance';
  return host;
}

export function resolveInAppSourceMetadata(
  rawUrl: string,
  title: string | undefined,
  marketAssets: GlobalMarketAsset[] = []
): ResolvedInAppSource {
  const host = extractSourceHost(rawUrl);
  const iframeRestricted = isIframeRestrictedHost(host);
  const providerLabel = resolveProviderLabel(host);
  const matchedAsset = matchAssetFromSourceTarget(rawUrl, title, marketAssets);

  const restrictionReason = iframeRestricted
    ? `${providerLabel} (${host}) blocks third-party iframe embedding (X-Frame-Options / CSP security policy) to prevent clickjacking. We show your live verified data directly inside the app below, or you can open the official page in your browser.`
    : null;

  return {
    host,
    iframeRestricted,
    providerLabel,
    restrictionReason,
    matchedAsset,
  };
}
