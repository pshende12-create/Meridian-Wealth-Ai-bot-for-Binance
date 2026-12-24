import type { AssetClass, CountryCode, CurrencyCode, GlobalMarketAsset } from '../types.ts';

export interface CountryConfig {
  code: CountryCode;
  name: string;
  shortLabel: string;
  defaultCurrency: CurrencyCode;
  preferredRegions: GlobalMarketAsset['region'][];
  defaultMarketsRegionFilter: 'ALL' | 'India' | 'US' | 'Europe' | 'Asia';
  localExchangeLabel: string;
  localEquityBrokers: string;
  internationalAccessNote: string;
}

export const COUNTRY_OPTIONS: CountryConfig[] = [
  {
    code: 'GLOBAL',
    name: 'Global (All Markets)',
    shortLabel: 'Global',
    defaultCurrency: 'USD',
    preferredRegions: ['Global', 'US', 'Europe', 'Asia', 'India'],
    defaultMarketsRegionFilter: 'ALL',
    localExchangeLabel: 'Worldwide Exchanges',
    localEquityBrokers:
      'licensed international brokerages such as Interactive Brokers, Fidelity, Charles Schwab, or your local regulated broker',
    internationalAccessNote:
      'Execute trades only through regulated stock brokers licensed in your jurisdiction.',
  },
  {
    code: 'US',
    name: 'United States',
    shortLabel: 'USA',
    defaultCurrency: 'USD',
    preferredRegions: ['US', 'Global', 'Europe', 'Asia', 'India'],
    defaultMarketsRegionFilter: 'US',
    localExchangeLabel: 'NASDAQ / NYSE',
    localEquityBrokers:
      'SEC/FINRA-regulated brokers such as Fidelity, Charles Schwab, Vanguard, or Interactive Brokers',
    internationalAccessNote:
      'For international stocks, use multi-market brokerages such as Interactive Brokers or Fidelity International Trading.',
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    shortLabel: 'UK',
    defaultCurrency: 'GBP',
    preferredRegions: ['Europe', 'Global', 'US', 'Asia', 'India'],
    defaultMarketsRegionFilter: 'Europe',
    localExchangeLabel: 'LSE / European Markets',
    localEquityBrokers:
      'FCA-regulated platforms such as Hargreaves Lansdown, Trading 212, AJ Bell, or Interactive Brokers UK',
    internationalAccessNote:
      'US and global equities are accessible via FCA-regulated ISA/GIA accounts on Interactive Brokers UK or Trading 212.',
  },
  {
    code: 'EU',
    name: 'Europe (Eurozone)',
    shortLabel: 'Europe',
    defaultCurrency: 'EUR',
    preferredRegions: ['Europe', 'Global', 'US', 'Asia', 'India'],
    defaultMarketsRegionFilter: 'Europe',
    localExchangeLabel: 'Euronext / Xetra EU',
    localEquityBrokers:
      'EU-regulated brokers such as DEGIRO, Interactive Brokers Ireland, Trade Republic, or Scalable Capital',
    internationalAccessNote:
      'Global ETFs (UCITS) and US equities are accessible via EU-regulated multi-currency brokerage accounts.',
  },
  {
    code: 'JP',
    name: 'Japan',
    shortLabel: 'Japan',
    defaultCurrency: 'JPY',
    preferredRegions: ['Asia', 'Global', 'US', 'Europe', 'India'],
    defaultMarketsRegionFilter: 'Asia',
    localExchangeLabel: 'Tokyo TSE / Asia',
    localEquityBrokers:
      'FSA-regulated brokers such as SBI Securities, Rakuten Securities, or Interactive Brokers Japan',
    internationalAccessNote:
      'US and global shares are accessible via NISA-compatible accounts on SBI Securities or Rakuten Securities.',
  },
  {
    code: 'CH',
    name: 'Switzerland',
    shortLabel: 'Switzerland',
    defaultCurrency: 'CHF',
    preferredRegions: ['Europe', 'Global', 'US', 'Asia', 'India'],
    defaultMarketsRegionFilter: 'Europe',
    localExchangeLabel: 'SIX Swiss / Europe',
    localEquityBrokers:
      'FINMA-regulated brokers such as Swissquote, Saxo Bank Switzerland, or Interactive Brokers',
    internationalAccessNote:
      'Multi-currency global access is available via Swissquote or Interactive Brokers.',
  },
  {
    code: 'IN',
    name: 'India',
    shortLabel: 'India',
    defaultCurrency: 'INR',
    preferredRegions: ['India', 'Global', 'US', 'Asia', 'Europe'],
    defaultMarketsRegionFilter: 'India',
    localExchangeLabel: 'NSE / BSE India',
    localEquityBrokers:
      'SEBI-registered brokers such as Zerodha, Groww, Upstox, Angel One, or ICICI Direct',
    internationalAccessNote:
      'For US & global stocks from India, use RBI LRS-compliant platforms such as Vested, INDmoney, or Interactive Brokers.',
  },
];

const COUNTRY_MAP = new Map<CountryCode, CountryConfig>(
  COUNTRY_OPTIONS.map((c) => [c.code, c])
);

export function isValidCountryCode(value: unknown): value is CountryCode {
  return typeof value === 'string' && COUNTRY_MAP.has(value as CountryCode);
}

export function getCountryConfig(code: CountryCode | undefined): CountryConfig {
  if (code && COUNTRY_MAP.has(code)) {
    return COUNTRY_MAP.get(code)!;
  }
  return COUNTRY_MAP.get('GLOBAL')!;
}

export function detectDefaultCountry(timezone?: string, locale?: string): CountryCode {
  const tz = (timezone || '').toLowerCase();
  const loc = (locale || '').toLowerCase();

  if (tz.includes('kolkata') || tz.includes('calcutta') || loc.endsWith('-in') || loc === 'hi') {
    return 'IN';
  }
  if (tz.includes('london') || loc.endsWith('-gb')) {
    return 'GB';
  }
  if (tz.includes('tokyo') || loc.endsWith('-jp') || loc === 'ja') {
    return 'JP';
  }
  if (tz.includes('zurich') || loc.endsWith('-ch')) {
    return 'CH';
  }
  if (
    tz.startsWith('europe/') ||
    loc.endsWith('-de') ||
    loc.endsWith('-fr') ||
    loc.endsWith('-nl') ||
    loc.endsWith('-es') ||
    loc.endsWith('-it')
  ) {
    return 'EU';
  }
  if (tz.startsWith('america/') || loc.endsWith('-us')) {
    return 'US';
  }
  return 'GLOBAL';
}

export function prioritizeAssetsForCountry<
  T extends { region: GlobalMarketAsset['region']; assetClass?: AssetClass }
>(items: T[], country: CountryCode): T[] {
  if (country === 'GLOBAL') return items;
  const config = getCountryConfig(country);
  const primaryRegion = config.preferredRegions[0];
  const rankRegion = (region: GlobalMarketAsset['region']): number => {
    if (region === primaryRegion) return 0;
    const idx = config.preferredRegions.indexOf(region);
    return idx === -1 ? 99 : idx;
  };
  return items
    .map((item, idx) => ({ item, idx, rank: rankRegion(item.region) }))
    .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
    .map((entry) => entry.item);
}
