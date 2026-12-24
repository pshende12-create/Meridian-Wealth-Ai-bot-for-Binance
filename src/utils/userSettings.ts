import type { CountryCode, CurrencyCode, NavTab } from '../types';
import type { AssetChartTimeframe } from './assetChart';
import { getCountryConfig, isValidCountryCode } from './country';

export type OpportunityScopeFilter =
  | 'strong_buy'
  | 'all'
  | 'India'
  | 'stocks_etf'
  | 'commodities'
  | 'crypto';

export type MarketsRegionFilter = 'ALL' | 'India' | 'crypto' | 'US' | 'Europe' | 'Asia';
export type PortfolioRange = '1W' | '1M' | '3M' | '1Y' | 'ALL';
export type ProjectionHorizon = 6 | 12 | 24;
export type AppThemeMode = 'dark' | 'light';

export interface PersistedUserSettings {
  theme: AppThemeMode;
  preferredCountry: CountryCode;
  baseCurrency: CurrencyCode;
  chartTimeframe: AssetChartTimeframe;
  projectionHorizon: ProjectionHorizon;
  opportunityScope: OpportunityScopeFilter;
  marketsRegionFilter: MarketsRegionFilter;
  portfolioRange: PortfolioRange;
  volatilityThresholdPct: number;
  activeTab: NavTab;
  watchlistSymbols: string[];
}

export const USER_SETTINGS_STORAGE_KEY = 'ai_research_user_settings_v1';

const VALID_CURRENCIES = new Set<CurrencyCode>(['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CHF']);
const VALID_TIMEFRAMES = new Set<AssetChartTimeframe>(['1m', '1H', '1D', '1W', '1M', '1Y', 'ALL']);
const VALID_HORIZONS = new Set<ProjectionHorizon>([6, 12, 24]);
const VALID_SCOPES = new Set<OpportunityScopeFilter>([
  'strong_buy',
  'all',
  'India',
  'stocks_etf',
  'commodities',
  'crypto',
]);
const VALID_REGIONS = new Set<MarketsRegionFilter>([
  'ALL',
  'India',
  'crypto',
  'US',
  'Europe',
  'Asia',
]);
const VALID_RANGES = new Set<PortfolioRange>(['1W', '1M', '3M', '1Y', 'ALL']);
const VALID_TABS = new Set<NavTab>([
  'overview',
  'real_bot',
  'paper_bot',
  'markets',
  'validation',
  'advisor',
  'cashflow',
  'security',
]);

export function getOptimizedDefaultSettings(
  _timezone?: string,
  _locale?: string
): PersistedUserSettings {
  return {
    theme: 'dark',
    preferredCountry: 'GLOBAL',
    baseCurrency: 'USD',
    chartTimeframe: '1D',
    projectionHorizon: 12,
    opportunityScope: 'strong_buy',
    marketsRegionFilter: 'ALL',
    portfolioRange: '1Y',
    volatilityThresholdPct: 2.5,
    activeTab: 'overview',
    watchlistSymbols: ['BTC', 'NVDA', 'ETH'],
  };
}

export function sanitizeUserSettings(
  raw: unknown,
  fallback: PersistedUserSettings
): PersistedUserSettings {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const theme: AppThemeMode =
    obj.theme === 'light' || obj.theme === 'dark' ? obj.theme : fallback.theme;

  const preferredCountry = isValidCountryCode(obj.preferredCountry)
    ? obj.preferredCountry
    : fallback.preferredCountry;

  const baseCurrency =
    typeof obj.baseCurrency === 'string' && VALID_CURRENCIES.has(obj.baseCurrency as CurrencyCode)
      ? (obj.baseCurrency as CurrencyCode)
      : getCountryConfig(preferredCountry).defaultCurrency;

  const chartTimeframe =
    typeof obj.chartTimeframe === 'string' &&
    VALID_TIMEFRAMES.has(obj.chartTimeframe as AssetChartTimeframe)
      ? (obj.chartTimeframe as AssetChartTimeframe)
      : fallback.chartTimeframe;

  const projectionHorizon =
    typeof obj.projectionHorizon === 'number' &&
    VALID_HORIZONS.has(obj.projectionHorizon as ProjectionHorizon)
      ? (obj.projectionHorizon as ProjectionHorizon)
      : fallback.projectionHorizon;

  const opportunityScope =
    typeof obj.opportunityScope === 'string' &&
    VALID_SCOPES.has(obj.opportunityScope as OpportunityScopeFilter)
      ? (obj.opportunityScope as OpportunityScopeFilter)
      : fallback.opportunityScope;

  const marketsRegionFilter =
    typeof obj.marketsRegionFilter === 'string' &&
    VALID_REGIONS.has(obj.marketsRegionFilter as MarketsRegionFilter)
      ? (obj.marketsRegionFilter as MarketsRegionFilter)
      : fallback.marketsRegionFilter;

  const portfolioRange =
    typeof obj.portfolioRange === 'string' &&
    VALID_RANGES.has(obj.portfolioRange as PortfolioRange)
      ? (obj.portfolioRange as PortfolioRange)
      : fallback.portfolioRange;

  const vol = Number(obj.volatilityThresholdPct);
  const volatilityThresholdPct =
    Number.isFinite(vol) && vol >= 0.25 && vol <= 50
      ? Number(vol.toFixed(2))
      : fallback.volatilityThresholdPct;

  const rawTab = obj.activeTab === 'bot' ? 'real_bot' : obj.activeTab;
  const activeTab =
    typeof rawTab === 'string' && VALID_TABS.has(rawTab as NavTab)
      ? (rawTab as NavTab)
      : fallback.activeTab;

  const watchlistSymbols = Array.isArray(obj.watchlistSymbols)
    ? Array.from(
        new Set(
          obj.watchlistSymbols
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= 24)
            .map((s) => s.trim().toUpperCase())
        )
      ).slice(0, 40)
    : fallback.watchlistSymbols;

  return {
    theme,
    preferredCountry,
    baseCurrency,
    chartTimeframe,
    projectionHorizon,
    opportunityScope,
    marketsRegionFilter,
    portfolioRange,
    volatilityThresholdPct,
    activeTab,
    watchlistSymbols,
  };
}

export function loadPersistedUserSettings(): PersistedUserSettings {
  const tz =
    typeof Intl !== 'undefined'
      ? (() => {
          try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone;
          } catch {
            return undefined;
          }
        })()
      : undefined;
  const loc = typeof navigator !== 'undefined' ? navigator.language : undefined;
  const defaults = getOptimizedDefaultSettings(tz, loc);

  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(USER_SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    return sanitizeUserSettings(JSON.parse(raw), defaults);
  } catch {
    return defaults;
  }
}

export function savePersistedUserSettings(settings: PersistedUserSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USER_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
