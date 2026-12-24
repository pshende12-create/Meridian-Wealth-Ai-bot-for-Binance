import type { AssetClass, CountryCode, CurrencyCode, GlobalMarketAsset } from '../types.ts';
import { getCountryConfig } from './country.ts';
import { BINANCE_REFERRAL_LINK } from './referral.ts';

export interface PrivateEntityMatch {
  officialName: string;
  displaySymbol: string;
  region: GlobalMarketAsset['region'];
  exchange: string;
  currency: CurrencyCode;
  assetClass: AssetClass;
  statusSummary: string;
  parentSymbol?: string;
  parentName?: string;
  relatedSymbols?: string[];
  verifiedInfoUrl: string;
}

export interface AssetTradingVenue {
  availableOnBinance: boolean;
  venueType:
    | 'binance_crypto'
    | 'india_nse_bse'
    | 'us_global_equities'
    | 'private_unlisted'
    | 'unverified';
  primaryExchangeLabel: string;
  brokerGuidance: string;
  ctaLabel: string;
  ctaUrl: string | null;
  researchLinks: { label: string; url: string }[];
  availabilityNotice?: string;
}

export interface FriendlyAiError {
  title: string;
  message: string;
  code: 'QUOTA_LIMIT' | 'SERVICE_BUSY' | 'CONFIG_MISSING' | 'NETWORK' | 'GENERAL';
  canRetry: boolean;
}

export const KNOWN_BINANCE_CRYPTO_SYMBOLS = new Set([
  'BTC',
  'ETH',
  'SOL',
  'BNB',
  'XRP',
  'ADA',
  'DOGE',
  'AVAX',
  'LINK',
  'DOT',
  'MATIC',
  'POL',
  'LTC',
  'UNI',
  'ATOM',
  'NEAR',
  'APT',
  'ARB',
  'OP',
  'SUI',
  'TON',
  'SHIB',
  'PEPE',
  'ONDO',
  'TRX',
  'BCH',
  'XLM',
  'HBAR',
  'FIL',
  'ICP',
  'INJ',
  'RENDER',
  'FET',
  'AAVE',
  'MKR',
  'ALGO',
  'VET',
  'SEI',
  'TIA',
  'WLD',
  'USDT',
  'USDC',
]);

interface PrivateEntityRule {
  match: (normalized: string) => boolean;
  entity: PrivateEntityMatch;
}

const PRIVATE_OR_SUBSIDIARY_RULES: PrivateEntityRule[] = [
  {
    // Match Reliance Jio / Jio Platforms / Jio Infocomm, but NOT Jio Financial Services (which is listed as JIOFIN.NS)
    match: (q) =>
      !q.includes('financial') &&
      !q.includes('jiofin') &&
      !q.includes('jfsl') &&
      (q === 'jio' ||
        q.includes('reliance jio') ||
        q.includes('jio platforms') ||
        q.includes('jio infocomm') ||
        q.includes('jio telecom') ||
        q === 'rjio'),
    entity: {
      officialName: 'Reliance Jio (Jio Platforms Ltd.)',
      displaySymbol: 'RELIANCE JIO',
      region: 'India',
      exchange: 'Unlisted Subsidiary (Parent: NSE/BSE India)',
      currency: 'INR',
      assetClass: 'stocks',
      statusSummary:
        'Reliance Jio (Jio Platforms Ltd.) is a private subsidiary — it is NOT independently listed on NSE, BSE, or Binance. Investors gain public market exposure via its parent company Reliance Industries Ltd. (RELIANCE.NS on NSE / 500325 on BSE) through SEBI-registered Indian stock brokers. Note: Jio Financial Services (JIOFIN.NS) is a separately listed demerged NBFC.',
      parentSymbol: 'RELIANCE.NS',
      parentName: 'Reliance Industries Ltd.',
      relatedSymbols: ['RELIANCE.NS', 'JIOFIN.NS'],
      verifiedInfoUrl: 'https://finance.yahoo.com/quote/RELIANCE.NS',
    },
  },
  {
    match: (q) => q.includes('reliance retail'),
    entity: {
      officialName: 'Reliance Retail Ventures Ltd.',
      displaySymbol: 'RELIANCE RETAIL',
      region: 'India',
      exchange: 'Unlisted Subsidiary (Parent: NSE/BSE India)',
      currency: 'INR',
      assetClass: 'stocks',
      statusSummary:
        'Reliance Retail Ventures Ltd. is an unlisted subsidiary of Reliance Industries Ltd. and is NOT traded on Binance or directly on public stock exchanges. Public exposure is available through parent company Reliance Industries Ltd. (RELIANCE.NS) via SEBI-registered brokers.',
      parentSymbol: 'RELIANCE.NS',
      parentName: 'Reliance Industries Ltd.',
      relatedSymbols: ['RELIANCE.NS'],
      verifiedInfoUrl: 'https://finance.yahoo.com/quote/RELIANCE.NS',
    },
  },
  {
    match: (q) => q === 'tata sons' || q.includes('tata sons'),
    entity: {
      officialName: 'Tata Sons Private Ltd.',
      displaySymbol: 'TATA SONS',
      region: 'India',
      exchange: 'Private Holding Company (India)',
      currency: 'INR',
      assetClass: 'stocks',
      statusSummary:
        'Tata Sons is a privately held holding company and is not traded on public exchanges or Binance. Investors typically evaluate listed Tata Group operating companies such as TCS (TCS.NS), Tata Motors (TATAMOTORS.NS), or Titan (TITAN.NS) on NSE/BSE India.',
      parentSymbol: 'TCS.NS',
      parentName: 'Tata Consultancy Services',
      relatedSymbols: ['TCS.NS'],
      verifiedInfoUrl: 'https://www.nseindia.com',
    },
  },
  {
    match: (q) => q === 'spacex' || q.includes('space x') || q === 'starlink',
    entity: {
      officialName: 'SpaceX (Space Exploration Technologies Corp.)',
      displaySymbol: 'SPACEX',
      region: 'US',
      exchange: 'Private Company (Not Publicly Listed)',
      currency: 'USD',
      assetClass: 'stocks',
      statusSummary:
        'SpaceX / Starlink is a privately held company — it is NOT publicly traded on NASDAQ, NYSE, or Binance. Retail investors cannot buy SpaceX shares directly on standard exchanges; access is restricted to accredited secondary markets or select closed-end funds.',
      verifiedInfoUrl: 'https://www.google.com/finance/',
    },
  },
  {
    match: (q) => q === 'openai' || q === 'open ai' || q === 'chatgpt',
    entity: {
      officialName: 'OpenAI',
      displaySymbol: 'OPENAI',
      region: 'US',
      exchange: 'Private Company (Not Publicly Listed)',
      currency: 'USD',
      assetClass: 'stocks',
      statusSummary:
        'OpenAI is a private company and is NOT traded on stock exchanges or Binance. Investors looking for public ecosystem exposure often research strategic partner Microsoft (MSFT) or AI infrastructure leader NVIDIA (NVDA) on NASDAQ.',
      parentSymbol: 'MSFT',
      parentName: 'Microsoft Corporation',
      relatedSymbols: ['MSFT', 'NVDA'],
      verifiedInfoUrl: 'https://finance.yahoo.com/quote/MSFT',
    },
  },
  {
    match: (q) => q === 'stripe' || q === 'stripe inc',
    entity: {
      officialName: 'Stripe, Inc.',
      displaySymbol: 'STRIPE',
      region: 'US',
      exchange: 'Private Company (Not Publicly Listed)',
      currency: 'USD',
      assetClass: 'stocks',
      statusSummary:
        'Stripe is a privately held fintech company and is not currently listed on public stock exchanges or Binance.',
      verifiedInfoUrl: 'https://www.google.com/finance/',
    },
  },
  {
    match: (q) => q === 'flipkart' || q === 'phonepe' || q === 'phone pe',
    entity: {
      officialName: 'Flipkart / PhonePe Group',
      displaySymbol: 'FLIPKART',
      region: 'India',
      exchange: 'Private Subsidiary (Majority Owner: NYSE)',
      currency: 'INR',
      assetClass: 'stocks',
      statusSummary:
        'Flipkart and PhonePe are currently privately held and not traded on NSE, BSE, or Binance. Majority parent exposure is publicly listed via Walmart Inc. (WMT) on NYSE.',
      parentSymbol: 'WMT',
      parentName: 'Walmart Inc.',
      relatedSymbols: ['WMT'],
      verifiedInfoUrl: 'https://finance.yahoo.com/quote/WMT',
    },
  },
  {
    match: (q) => q === 'zerodha' || q === 'razorpay' || q === 'zepto' || q === 'dream11',
    entity: {
      officialName: 'Private Unlisted Company (India)',
      displaySymbol: 'PRIVATE',
      region: 'India',
      exchange: 'Private Company (Not Publicly Listed)',
      currency: 'INR',
      assetClass: 'stocks',
      statusSummary:
        'This company is privately held and is NOT listed on NSE, BSE, or Binance. Avoid any unofficial token or unverified pre-IPO forward claiming to trade it on crypto exchanges.',
      verifiedInfoUrl: 'https://www.nseindia.com',
    },
  },
];

export function resolvePrivateOrSubsidiaryEntity(query: string): PrivateEntityMatch | null {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return null;
  for (const rule of PRIVATE_OR_SUBSIDIARY_RULES) {
    if (rule.match(normalized)) {
      if (rule.entity.displaySymbol === 'PRIVATE') {
        const cleanTitle = query.trim();
        return {
          ...rule.entity,
          officialName: cleanTitle,
          displaySymbol: cleanTitle.toUpperCase().slice(0, 16),
        };
      }
      return rule.entity;
    }
  }
  return null;
}

export function isBinanceTradeableAsset(
  asset: Pick<GlobalMarketAsset, 'symbol' | 'assetClass' | 'exchange' | 'listingStatus'>
): boolean {
  if (asset.listingStatus === 'private_subsidiary' || asset.listingStatus === 'unverified') {
    return false;
  }
  if (asset.assetClass !== 'crypto') {
    return false;
  }
  const sym = asset.symbol.trim().toUpperCase();
  if (!sym || sym.includes('.') || sym.includes(' ')) {
    return false;
  }
  const ex = (asset.exchange || '').toLowerCase();
  if (ex.includes('nse') || ex.includes('bse') || ex.includes('nasdaq') || ex.includes('nyse')) {
    return false;
  }
  return KNOWN_BINANCE_CRYPTO_SYMBOLS.has(sym) || ex.includes('binance') || ex.includes('crypto');
}

export function buildVerifiedResearchLinks(
  asset: Pick<
    GlobalMarketAsset,
    'symbol' | 'name' | 'assetClass' | 'region' | 'exchange' | 'listingStatus' | 'parentSymbol' | 'verifiedInfoUrl'
  >
): { label: string; url: string }[] {
  const links: { label: string; url: string }[] = [];
  const sym = asset.symbol.trim();
  const targetSym = asset.parentSymbol || sym;
  const encodedQuery = encodeURIComponent(asset.name || sym);

  if (asset.listingStatus === 'private_subsidiary') {
    if (asset.parentSymbol) {
      links.push({
        label: `Yahoo Finance (${asset.parentSymbol})`,
        url: `https://finance.yahoo.com/quote/${encodeURIComponent(asset.parentSymbol)}`,
      });
    }
    if (asset.region === 'India') {
      links.push({
        label: 'NSE India Official Filings',
        url: `https://www.nseindia.com/search?q=${encodeURIComponent(asset.parentSymbol?.replace(/\.NS$/i, '') || asset.name)}`,
      });
    }
    links.push({
      label: 'Google Finance Search',
      url: `https://www.google.com/finance/search?q=${encodedQuery}`,
    });
    return links;
  }

  if (asset.assetClass === 'crypto' && asset.listingStatus !== 'unverified') {
    links.push({
      label: `CoinGecko (${sym})`,
      url: `https://www.coingecko.com/en/search?query=${encodeURIComponent(sym)}`,
    });
    links.push({
      label: `Binance Spot (${sym})`,
      url: `https://www.binance.com/en/trade/${encodeURIComponent(sym)}_USDT`,
    });
    return links;
  }

  const isIndia =
    asset.region === 'India' ||
    targetSym.toUpperCase().endsWith('.NS') ||
    targetSym.toUpperCase().endsWith('.BO') ||
    (asset.exchange || '').toLowerCase().includes('nse') ||
    (asset.exchange || '').toLowerCase().includes('bse');

  if (isIndia) {
    const bareIndiaTicker = targetSym.replace(/\.(NS|BO)$/i, '');
    links.push({
      label: `NSE India (${bareIndiaTicker})`,
      url: `https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(bareIndiaTicker)}`,
    });
    links.push({
      label: `Yahoo Finance (${targetSym})`,
      url: `https://finance.yahoo.com/quote/${encodeURIComponent(targetSym)}`,
    });
    links.push({
      label: 'Google Finance',
      url: `https://www.google.com/finance/quote/${encodeURIComponent(bareIndiaTicker)}:NSE`,
    });
    return links;
  }

  links.push({
    label: `Yahoo Finance (${targetSym})`,
    url: `https://finance.yahoo.com/quote/${encodeURIComponent(targetSym)}`,
  });
  links.push({
    label: 'Google Finance',
    url: `https://www.google.com/finance/search?q=${encodedQuery}`,
  });
  return links;
}

export function resolveAssetTradingVenue(
  asset: Pick<
    GlobalMarketAsset,
    | 'symbol'
    | 'name'
    | 'assetClass'
    | 'region'
    | 'exchange'
    | 'currency'
    | 'listingStatus'
    | 'parentSymbol'
    | 'parentName'
    | 'availabilityNote'
    | 'verifiedInfoUrl'
  >,
  preferredCountry: CountryCode = 'GLOBAL'
): AssetTradingVenue {
  const researchLinks = buildVerifiedResearchLinks(asset);
  const countryConfig = getCountryConfig(preferredCountry);

  if (asset.listingStatus === 'private_subsidiary') {
    return {
      availableOnBinance: false,
      venueType: 'private_unlisted',
      primaryExchangeLabel: asset.exchange || 'Private / Unlisted Entity',
      brokerGuidance: asset.parentSymbol
        ? `Not directly listed or available on Binance. For regulated public exposure, evaluate parent company ${asset.parentName || asset.parentSymbol} (${asset.parentSymbol}) via ${countryConfig.localEquityBrokers}.`
        : 'Privately held company — not traded on public stock exchanges or Binance.',
      ctaLabel: asset.parentSymbol
        ? `View Parent (${asset.parentSymbol}) on Exchange`
        : 'Search Verified Market Info',
      ctaUrl: asset.verifiedInfoUrl || researchLinks[0]?.url || null,
      researchLinks,
      availabilityNotice:
        asset.availabilityNote ||
        `${asset.name} is not independently listed on public stock exchanges and is NOT traded on Binance.`,
    };
  }

  if (asset.listingStatus === 'unverified') {
    return {
      availableOnBinance: false,
      venueType: 'unverified',
      primaryExchangeLabel: 'Exchange Listing Unverified',
      brokerGuidance:
        'Could not verify a live exchange quote for this query. Confirm the exact ticker symbol on NSE/BSE, NASDAQ/NYSE, or CoinGecko before placing any order.',
      ctaLabel: 'Verify Ticker on Google Finance',
      ctaUrl: `https://www.google.com/finance/search?q=${encodeURIComponent(asset.name || asset.symbol)}`,
      researchLinks,
      availabilityNotice:
        asset.availabilityNote ||
        `No verified live quote was found for "${asset.name}". Confirm the official exchange listing before investing — do not rely on unofficial tokens or placeholder prices.`,
    };
  }

  if (isBinanceTradeableAsset(asset)) {
    return {
      availableOnBinance: true,
      venueType: 'binance_crypto',
      primaryExchangeLabel: asset.exchange || 'Binance / Global Spot Crypto',
      brokerGuidance:
        'Listed digital asset traded 24/7 on major crypto exchanges including Binance Spot (research-only inside this app; execute directly on Binance).',
      ctaLabel: `Trade ${asset.symbol} on Binance`,
      ctaUrl: BINANCE_REFERRAL_LINK,
      researchLinks,
    };
  }

  const isIndia =
    asset.region === 'India' ||
    asset.currency === 'INR' ||
    asset.symbol.toUpperCase().endsWith('.NS') ||
    asset.symbol.toUpperCase().endsWith('.BO') ||
    (asset.exchange || '').toLowerCase().includes('nse') ||
    (asset.exchange || '').toLowerCase().includes('bse');

  if (isIndia) {
    return {
      availableOnBinance: false,
      venueType: 'india_nse_bse',
      primaryExchangeLabel: asset.exchange || 'NSE / BSE India',
      brokerGuidance:
        preferredCountry === 'IN'
          ? 'Indian equity / ETF listed on NSE & BSE (research-only in this app, NOT on Binance). To buy or sell, use SEBI-registered brokers such as Zerodha, Groww, Upstox, Angel One, or ICICI Direct.'
          : `Indian equity / ETF listed on NSE & BSE (NOT on Binance). Indian residents trade via SEBI-registered brokers (Zerodha, Groww, Upstox); international investors in ${countryConfig.name} typically access Indian equities via India ETFs or NRI/FPI brokerage accounts.`,
      ctaLabel: `Verify ${asset.symbol} on NSE / Yahoo`,
      ctaUrl: researchLinks[0]?.url || `https://finance.yahoo.com/quote/${encodeURIComponent(asset.symbol)}`,
      researchLinks,
    };
  }

  const globalBrokerCopy =
    preferredCountry === 'US'
      ? `Regulated stock, ETF, or commodity (research-only in this app, NOT on Binance). Execute via ${countryConfig.localEquityBrokers}.`
      : preferredCountry === 'GLOBAL'
        ? 'Regulated global stock, ETF, bond, or commodity (research-only in this app, NOT on Binance). Execute via licensed brokerage platforms such as Interactive Brokers, Fidelity, Charles Schwab, Vanguard, or Vested/INDmoney (for international investors).'
        : `Regulated global stock, ETF, or commodity (research-only in this app, NOT on Binance). For investors in ${countryConfig.name}: ${countryConfig.internationalAccessNote}`;

  return {
    availableOnBinance: false,
    venueType: 'us_global_equities',
    primaryExchangeLabel: asset.exchange || 'Regulated Global Stock Exchange',
    brokerGuidance: globalBrokerCopy,
    ctaLabel: `View ${asset.symbol} Quote on Yahoo Finance`,
    ctaUrl: researchLinks[0]?.url || `https://finance.yahoo.com/quote/${encodeURIComponent(asset.symbol)}`,
    researchLinks,
  };
}

export function formatUserFriendlyAiError(rawError: unknown): FriendlyAiError {
  const rawString =
    rawError instanceof Error
      ? rawError.message
      : typeof rawError === 'string'
        ? rawError
        : JSON.stringify(rawError ?? '');

  const lower = rawString.toLowerCase();

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('rate-limit')
  ) {
    return {
      title: 'Live AI Research Temporarily Busy',
      message:
        'Our live AI research engine reached its current request quota and is cooling down. Please retry in a minute — verified market quotes, platform availability, and official exchange links below remain ready to use.',
      code: 'QUOTA_LIMIT',
      canRetry: true,
    };
  }

  if (
    lower.includes('api_key') ||
    lower.includes('api key') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('not configured')
  ) {
    return {
      title: 'AI Research Configuration Needed',
      message:
        'Live AI research is currently unavailable while service credentials are being refreshed. Verified exchange data and official links remain accessible.',
      code: 'CONFIG_MISSING',
      canRetry: false,
    };
  }

  if (
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('504') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('timeout') ||
    lower.includes('abort')
  ) {
    return {
      title: 'Live AI Service High Traffic',
      message:
        'The AI research service is experiencing heavy traffic right now. Tap Retry in a few seconds for a fresh web-grounded brief.',
      code: 'SERVICE_BUSY',
      canRetry: true,
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network') ||
    lower.includes('econnrefused')
  ) {
    return {
      title: 'Connection Interrupted',
      message:
        'Could not reach the research server right now. Check your internet connection and tap Retry.',
      code: 'NETWORK',
      canRetry: true,
    };
  }

  // Never leak raw JSON braces, stack traces, or technical internal error URLs to end users
  const looksLikeRawJsonOrTech =
    rawString.includes('{') ||
    rawString.includes('googleapis.com') ||
    rawString.includes('aistudio.google.com') ||
    rawString.includes('Error:') ||
    rawString.length > 220;

  return {
    title: 'Live AI Research Unavailable',
    message: looksLikeRawJsonOrTech
      ? 'Live web research could not be completed at this moment. Please retry shortly or use the verified exchange links below.'
      : rawString.trim() || 'Live web research could not be completed right now. Please retry shortly.',
    code: 'GENERAL',
    canRetry: true,
  };
}
