export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'JPY' | 'INR' | 'CHF';

export type CountryCode = 'IN' | 'US' | 'GB' | 'EU' | 'JP' | 'CH' | 'GLOBAL';

export type AssetClass = 'crypto' | 'stocks' | 'etf' | 'bonds' | 'commodities' | 'reit';

export type StrategyProfile = 'conservative' | 'balanced' | 'global_alpha' | 'crypto_growth';

export type ExpenseCategory =
  | 'Housing'
  | 'Groceries'
  | 'Transport'
  | 'Dining'
  | 'Utilities'
  | 'Subscriptions'
  | 'Travel'
  | 'Health'
  | 'Income'
  | 'Other';

export type NavTab =
  | 'overview'
  | 'real_bot'
  | 'paper_bot'
  | 'markets'
  | 'validation'
  | 'advisor'
  | 'cashflow'
  | 'security';

export interface UserProfile {
  userId: string;
  displayName: string;
  baseCurrency: CurrencyCode;
  preferredCountry: CountryCode;
  strategyProfile: StrategyProfile;
  mfaEnabled: boolean;
  mfaThresholdUsd: number;
  biometricEnabled: boolean;
}

export interface CurrencyAccount {
  id: string;
  currency: CurrencyCode;
  label: string;
  institution: string;
  balance: number;
  apy: number;
}

export interface Holding {
  id: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  exchange: string;
  currency: CurrencyCode;
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
  change24h: number;
  volatility: number; // Annualized % volatility
}

export interface Expense {
  id: string;
  merchant: string;
  category: ExpenseCategory;
  type: 'expense' | 'income';
  amount: number;
  currency: CurrencyCode;
  date: string; // YYYY-MM-DD
  automated: boolean;
  notes?: string;
}

export interface MarketAlert {
  id: string;
  symbol: string;
  assetName: string;
  condition: 'above' | 'below' | 'pct_move';
  targetPrice: number;
  currentPrice: number;
  active: boolean;
  triggered: boolean;
}

export interface AuditLog {
  id: string;
  action: string;
  summary: string;
  mfaVerified: boolean;
  status: 'verified' | 'blocked' | 'completed';
  timestamp: string;
}

export interface GlobalMarketAsset {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  region: 'India' | 'US' | 'Europe' | 'Asia' | 'Global';
  exchange: string;
  currency: CurrencyCode;
  price: number;
  change24h: number;
  volumeLabel: string;
  marketCapLabel: string;
  volatility: number;
  inceptionYear: number;
  sparkline: number[];
  listingStatus?: 'listed' | 'private_subsidiary' | 'unverified';
  hasVerifiedPrice?: boolean;
  availabilityNote?: string;
  parentSymbol?: string;
  parentName?: string;
  relatedSymbols?: string[];
  verifiedInfoUrl?: string;
}

export interface MarketNotification {
  id: string;
  title: string;
  detail: string;
  symbol: string;
  severity: 'info' | 'warning' | 'alert';
  timestamp: string;
  read: boolean;
  actionBotDesk?: 'live' | 'futures_scalp' | 'paper' | 'futures_paper';
  actionTargetId?: string;
  actionLabel?: string;
}

export interface HistoricalDataPoint {
  date: string;
  year: number;
  label: string;
  btcUsd: number | null;
  ethUsd: number | null;
  cryptoCapBillions: number | null;
  sp500: number | null;
  djia: number | null;
  nasdaq: number | null;
  globalEquityIndex: number; // Base 100 in 1602 (Amsterdam VOC) / linked modern global index
  cryptoIndex: number | null; // Base 100 in Oct 2009 (First BTC exchange rate)
  event?: string;
}

export interface HistoricalMilestone {
  date: string;
  year: number;
  market: 'crypto' | 'stocks';
  title: string;
  metric: string;
  summary: string;
}

export interface AIInsightReport {
  headline: string;
  wealthOutlook: string;
  diversificationActions: {
    assetClass: string;
    action: string;
    rationale: string;
  }[];
  riskFindings: {
    severity: 'Low' | 'Moderate' | 'Elevated';
    title: string;
    mitigation: string;
  }[];
  longTermStrategy: string;
  generatedAt: string;
}

export interface AdvisorChatMessage {
  id: string;
  role: 'user' | 'advisor';
  content: string;
  timestamp: string;
}

export type NewsSourceType =
  | 'regulatory_filing'
  | 'tier1_press'
  | 'promoter_pr'
  | 'social_forward';

export interface ForensicRedFlag {
  code: string;
  severity: 'High' | 'Moderate' | 'Low';
  tactic: string;
  behindTheNews: string;
}

export interface ForensicAnalysisResult {
  credibilityScore: number; // 0-100
  verdict:
    | 'Verified Signal'
    | 'Needs Filing Verification'
    | 'High Misinformation Risk'
    | 'Likely Promoter / Operator Trap';
  manipulationRisk: 'Low' | 'Moderate' | 'High' | 'Critical';
  redFlags: ForensicRedFlag[];
  behindTheHeadlineSummary: string;
  verificationChecklist: string[];
  investorWarning: string;
}

export interface LiveForensicResponse {
  analysis: string;
  sources: { title: string; uri: string }[];
  verifiedAt: string;
}

export interface InvestmentOpportunity {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  region: 'India' | 'US' | 'Europe' | 'Asia' | 'Global';
  exchange: string;
  currency: CurrencyCode;
  price: number;
  change24h: number;
  convictionTier: 'Core Compounder' | 'Asymmetric Growth' | 'Defensive Hedge';
  opportunityScore: number; // 0-100
  moatSummary: string;
  portfolioFit: string;
  allocationCapPct: number;
  entryStrategy: string;
  mandatoryWarning: string;
  promoterIntegrityCheck: string;
}

export interface BinanceInvestedAsset {
  asset: string;
  free: number;
  locked: number;
  total: number;
  priceUsd: number;
  valueUsd: number;
  change24hPct: number;
  allocationPct: number;
}

export interface BinancePortfolioResponse {
  connected: boolean;
  status: 'connected' | 'awaiting_secrets' | 'error';
  readOnlyVerified?: boolean;
  permissionWarning?: string | null;
  endpointHost?: string;
  totalValueUsd: number;
  assetCount: number;
  holdings: BinanceInvestedAsset[];
  syncedAt: string;
  message?: string;
  requiredEnvVars?: string[];
}

export interface PaymentConfigResponse {
  appName: string;
  priceUsdPerMonth: number;
  priceInrPerMonth: number;
  googlePayUpiConfigured: boolean;
  googlePayUpiId: string | null;
  googlePayUpiLink: string | null;
  merchantName: string;
  googlePayCheckoutConfigured: boolean;
  googlePayCheckoutUrl: string | null;
  gmailRelayConfigured: boolean;
  telegramBotConfigured: boolean;
  telegramBotUsername: string | null;
  whatsappApiConfigured: boolean;
}

export interface CampaignLeadRecord {
  userId: string;
  email: string;
  displayName: string;
  locale: string;
  timezone: string;
  marketingOptIn: boolean;
  consentVersion: string;
  campaignTag: string;
  subscriptionStatus: 'free' | 'active';
  telegramOptIn: boolean;
  whatsappOptIn: boolean;
  createdAt?: string;
  updatedAt?: string;
}




