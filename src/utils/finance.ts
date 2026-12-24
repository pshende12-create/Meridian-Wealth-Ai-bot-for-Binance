import type {
  AssetClass,
  CurrencyAccount,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  Holding,
  MarketAlert,
  StrategyProfile,
} from '../types.ts';

export const FX_RATES_PER_USD: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 151.4,
  INR: 84.15,
  CHF: 0.88,
};

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; name: string; decimals: number }
> = {
  USD: { symbol: '$', name: 'US Dollar', decimals: 2 },
  EUR: { symbol: '€', name: 'Euro', decimals: 2 },
  GBP: { symbol: '£', name: 'British Pound', decimals: 2 },
  JPY: { symbol: '¥', name: 'Japanese Yen', decimals: 0 },
  INR: { symbol: '₹', name: 'Indian Rupee', decimals: 0 },
  CHF: { symbol: 'CHF ', name: 'Swiss Franc', decimals: 2 },
};

export const ASSET_CLASS_LABELS: Record<AssetClass, string> = {
  crypto: 'Crypto',
  stocks: 'Global Stocks',
  etf: 'Index ETFs',
  bonds: 'Fixed Income',
  commodities: 'Commodities',
  reit: 'Real Estate',
};

export const STRATEGY_TARGETS: Record<
  StrategyProfile,
  {
    name: string;
    subtitle: string;
    expectedReturnPct: number;
    targetVolatilityPct: number;
    weights: Record<AssetClass, number>;
  }
> = {
  conservative: {
    name: 'Capital Preservation',
    subtitle: 'Income focus with low drawdown exposure',
    expectedReturnPct: 6.4,
    targetVolatilityPct: 9.5,
    weights: {
      bonds: 40,
      etf: 25,
      stocks: 15,
      commodities: 10,
      reit: 7,
      crypto: 3,
    },
  },
  balanced: {
    name: 'Balanced Growth',
    subtitle: 'Diversified core across global equities, bonds, and digital assets',
    expectedReturnPct: 10.2,
    targetVolatilityPct: 16.5,
    weights: {
      stocks: 35,
      etf: 25,
      bonds: 15,
      crypto: 12,
      commodities: 8,
      reit: 5,
    },
  },
  global_alpha: {
    name: 'Global Alpha',
    subtitle: 'Growth tilt toward global semiconductors, tech, and leading crypto',
    expectedReturnPct: 14.8,
    targetVolatilityPct: 24.0,
    weights: {
      stocks: 42,
      crypto: 25,
      etf: 15,
      commodities: 8,
      bonds: 5,
      reit: 5,
    },
  },
  crypto_growth: {
    name: 'High-Conviction Digital + Tech',
    subtitle: 'Maximum long-term growth horizon with elevated volatility tolerance',
    expectedReturnPct: 19.5,
    targetVolatilityPct: 36.0,
    weights: {
      crypto: 45,
      stocks: 35,
      etf: 10,
      commodities: 5,
      bonds: 3,
      reit: 2,
    },
  },
};

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  const usdValue = amount / FX_RATES_PER_USD[from];
  return usdValue * FX_RATES_PER_USD[to];
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  compact = false
): string {
  const meta = CURRENCY_META[currency];
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (compact) {
    if (abs >= 1_000_000_000) {
      return `${sign}${meta.symbol}${(abs / 1_000_000_000).toFixed(2)}B`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${meta.symbol}${(abs / 1_000_000).toFixed(2)}M`;
    }
    if (abs >= 10_000) {
      return `${sign}${meta.symbol}${(abs / 1_000).toFixed(1)}K`;
    }
  }

  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  return `${sign}${meta.symbol}${formatted}`;
}

export interface PortfolioSummary {
  totalNetWorth: number;
  totalInvestments: number;
  totalCash: number;
  totalCostBasis: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  change24hValue: number;
  change24hPct: number;
  byAssetClass: {
    assetClass: AssetClass;
    label: string;
    value: number;
    weightPct: number;
  }[];
  byCurrency: {
    currency: CurrencyCode;
    value: number;
    weightPct: number;
  }[];
}

export function computePortfolioSummary(
  accounts: CurrencyAccount[],
  holdings: Holding[],
  baseCurrency: CurrencyCode
): PortfolioSummary {
  const totalCash = accounts.reduce(
    (sum, acc) => sum + convertCurrency(acc.balance, acc.currency, baseCurrency),
    0
  );

  let totalInvestments = 0;
  let totalCostBasis = 0;
  let change24hValue = 0;

  const classTotals: Record<AssetClass, number> = {
    crypto: 0,
    stocks: 0,
    etf: 0,
    bonds: 0,
    commodities: 0,
    reit: 0,
  };

  const currencyTotals: Record<CurrencyCode, number> = {
    USD: 0,
    EUR: 0,
    GBP: 0,
    JPY: 0,
    INR: 0,
    CHF: 0,
  };

  for (const acc of accounts) {
    currencyTotals[acc.currency] += convertCurrency(acc.balance, acc.currency, baseCurrency);
  }

  for (const h of holdings) {
    const val = convertCurrency(h.quantity * h.currentPrice, h.currency, baseCurrency);
    const cost = convertCurrency(h.quantity * h.avgBuyPrice, h.currency, baseCurrency);
    const prevVal = val / (1 + h.change24h / 100);
    const delta24h = val - prevVal;

    totalInvestments += val;
    totalCostBasis += cost;
    change24hValue += delta24h;
    classTotals[h.assetClass] += val;
    currencyTotals[h.currency] += val;
  }

  const totalNetWorth = totalCash + totalInvestments;
  const unrealizedPnl = totalInvestments - totalCostBasis;
  const unrealizedPnlPct = totalCostBasis > 0 ? (unrealizedPnl / totalCostBasis) * 100 : 0;
  const prevNetWorth = totalNetWorth - change24hValue;
  const change24hPct = prevNetWorth > 0 ? (change24hValue / prevNetWorth) * 100 : 0;

  const byAssetClass = (Object.keys(classTotals) as AssetClass[])
    .map((assetClass) => ({
      assetClass,
      label: ASSET_CLASS_LABELS[assetClass],
      value: classTotals[assetClass],
      weightPct: totalInvestments > 0 ? (classTotals[assetClass] / totalInvestments) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const byCurrency = (Object.keys(currencyTotals) as CurrencyCode[])
    .filter((c) => currencyTotals[c] > 0)
    .map((currency) => ({
      currency,
      value: currencyTotals[currency],
      weightPct: totalNetWorth > 0 ? (currencyTotals[currency] / totalNetWorth) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    totalNetWorth,
    totalInvestments,
    totalCash,
    totalCostBasis,
    unrealizedPnl,
    unrealizedPnlPct,
    change24hValue,
    change24hPct,
    byAssetClass,
    byCurrency,
  };
}

export interface RiskAssessment {
  diversificationScore: number; // 0-100 based on inverse Herfindahl-Hirschman Index
  weightedVolatilityPct: number;
  sharpeProxy: number;
  riskTier: 'Conservative' | 'Moderate' | 'Growth' | 'Aggressive';
  maxSinglePositionSymbol: string;
  maxSinglePositionPct: number;
  cryptoExposurePct: number;
  warnings: {
    severity: 'High' | 'Moderate' | 'Low';
    title: string;
    detail: string;
  }[];
  stressTests: {
    scenario: string;
    impactValue: number;
    impactPct: number;
  }[];
}

export function computeRiskAssessment(
  accounts: CurrencyAccount[],
  holdings: Holding[],
  baseCurrency: CurrencyCode
): RiskAssessment {
  const summary = computePortfolioSummary(accounts, holdings, baseCurrency);
  const totalInv = summary.totalInvestments;

  if (totalInv <= 0 || holdings.length === 0) {
    return {
      diversificationScore: 0,
      weightedVolatilityPct: 0,
      sharpeProxy: 0,
      riskTier: 'Conservative',
      maxSinglePositionSymbol: 'N/A',
      maxSinglePositionPct: 0,
      cryptoExposurePct: 0,
      warnings: [
        {
          severity: 'Low',
          title: 'Uninvested Capital',
          detail: 'All funds are currently held in liquid currency accounts with inflation drag.',
        },
      ],
      stressTests: [],
    };
  }

  let hhi = 0;
  let weightedVol = 0;
  let maxSymbol = holdings[0].symbol;
  let maxWeight = 0;

  for (const h of holdings) {
    const val = convertCurrency(h.quantity * h.currentPrice, h.currency, baseCurrency);
    const weight = val / totalInv;
    hhi += weight * weight;
    weightedVol += weight * h.volatility;
    if (weight > maxWeight) {
      maxWeight = weight;
      maxSymbol = h.symbol;
    }
  }

  // Normalize HHI (1/N -> 1.0) into a 0-100 diversification index
  const effectivePositions = hhi > 0 ? 1 / hhi : 0;
  const diversificationScore = Math.min(100, Math.round((effectivePositions / 10) * 100));

  const cryptoSlice = summary.byAssetClass.find((x) => x.assetClass === 'crypto');
  const cryptoExposurePct = cryptoSlice ? cryptoSlice.weightPct : 0;

  // Risk-free rate ~4.2%, estimated return based on unrealized + baseline expected drift
  const expectedAnnualReturn = Math.max(5.5, Math.min(24, 6 + weightedVol * 0.34));
  const sharpeProxy =
    weightedVol > 0 ? Number(((expectedAnnualReturn - 4.2) / weightedVol).toFixed(2)) : 0;

  let riskTier: RiskAssessment['riskTier'] = 'Moderate';
  if (weightedVol < 13) riskTier = 'Conservative';
  else if (weightedVol < 22) riskTier = 'Moderate';
  else if (weightedVol < 34) riskTier = 'Growth';
  else riskTier = 'Aggressive';

  const warnings: RiskAssessment['warnings'] = [];
  if (maxWeight * 100 > 28) {
    warnings.push({
      severity: 'High',
      title: `Single-Asset Concentration (${maxSymbol})`,
      detail: `${maxSymbol} represents ${(maxWeight * 100).toFixed(1)}% of invested capital. Trimming below 25% lowers idiosyncratic drawdown risk.`,
    });
  }
  if (cryptoExposurePct > 35) {
    warnings.push({
      severity: 'Moderate',
      title: 'Elevated Digital Asset Volatility',
      detail: `Crypto accounts for ${cryptoExposurePct.toFixed(1)}% of investments. Pair with Treasury ETFs or Gold to cushion 30%+ crypto cycles.`,
    });
  }
  const usdSlice = summary.byCurrency.find((c) => c.currency === 'USD');
  if (usdSlice && usdSlice.weightPct > 75) {
    warnings.push({
      severity: 'Low',
      title: 'USD Currency Concentration',
      detail: `${usdSlice.weightPct.toFixed(1)}% of total wealth is USD-denominated. Expanding EUR, CHF, or JPY assets hedges FX Purchasing Power risk.`,
    });
  }
  if (warnings.length === 0) {
    warnings.push({
      severity: 'Low',
      title: 'Well-Balanced Risk Posture',
      detail: 'Position sizing and multi-currency exposure stay within institutional concentration guardrails.',
    });
  }

  // Stress test impacts across total net worth
  const cryptoVal = summary.byAssetClass.find((c) => c.assetClass === 'crypto')?.value ?? 0;
  const equityVal =
    (summary.byAssetClass.find((c) => c.assetClass === 'stocks')?.value ?? 0) +
    (summary.byAssetClass.find((c) => c.assetClass === 'etf')?.value ?? 0);
  const reitVal = summary.byAssetClass.find((c) => c.assetClass === 'reit')?.value ?? 0;
  const bondVal = summary.byAssetClass.find((c) => c.assetClass === 'bonds')?.value ?? 0;
  const commodityVal = summary.byAssetClass.find((c) => c.assetClass === 'commodities')?.value ?? 0;
  const usdVal = summary.byCurrency.find((c) => c.currency === 'USD')?.value ?? 0;

  const cryptoCrashImpact = -cryptoVal * 0.35 - equityVal * 0.05 + commodityVal * 0.04;
  const equityCorrectionImpact = -equityVal * 0.18 - reitVal * 0.12 - cryptoVal * 0.15 + bondVal * 0.05;
  const usdShockImpact = -usdVal * 0.1 + commodityVal * 0.09 + cryptoVal * 0.06;

  const stressTests = [
    {
      scenario: 'Crypto Drawdown (-35%)',
      impactValue: cryptoCrashImpact,
      impactPct: summary.totalNetWorth > 0 ? (cryptoCrashImpact / summary.totalNetWorth) * 100 : 0,
    },
    {
      scenario: 'Global Equity Correction (-18%)',
      impactValue: equityCorrectionImpact,
      impactPct:
        summary.totalNetWorth > 0 ? (equityCorrectionImpact / summary.totalNetWorth) * 100 : 0,
    },
    {
      scenario: 'USD Currency Devaluation (-10%)',
      impactValue: usdShockImpact,
      impactPct: summary.totalNetWorth > 0 ? (usdShockImpact / summary.totalNetWorth) * 100 : 0,
    },
  ];

  return {
    diversificationScore,
    weightedVolatilityPct: Number(weightedVol.toFixed(1)),
    sharpeProxy,
    riskTier,
    maxSinglePositionSymbol: maxSymbol,
    maxSinglePositionPct: Number((maxWeight * 100).toFixed(1)),
    cryptoExposurePct: Number(cryptoExposurePct.toFixed(1)),
    warnings,
    stressTests,
  };
}

export interface RebalanceItem {
  assetClass: AssetClass;
  label: string;
  currentPct: number;
  targetPct: number;
  diffPct: number;
  deltaAmount: number;
  action: 'Buy' | 'Trim' | 'Hold';
}

export function computeRebalancePlan(
  holdings: Holding[],
  strategy: StrategyProfile,
  baseCurrency: CurrencyCode
): RebalanceItem[] {
  const summary = computePortfolioSummary([], holdings, baseCurrency);
  const totalInv = summary.totalInvestments;
  const targets = STRATEGY_TARGETS[strategy].weights;

  return (Object.keys(targets) as AssetClass[]).map((assetClass) => {
    const current = summary.byAssetClass.find((x) => x.assetClass === assetClass);
    const currentPct = current ? current.weightPct : 0;
    const targetPct = targets[assetClass];
    const diffPct = Number((targetPct - currentPct).toFixed(1));
    const deltaAmount = (diffPct / 100) * totalInv;

    let action: RebalanceItem['action'] = 'Hold';
    if (diffPct >= 1.5) action = 'Buy';
    else if (diffPct <= -1.5) action = 'Trim';

    return {
      assetClass,
      label: ASSET_CLASS_LABELS[assetClass],
      currentPct: Number(currentPct.toFixed(1)),
      targetPct,
      diffPct,
      deltaAmount,
      action,
    };
  });
}

const MERCHANT_RULES: { pattern: RegExp; category: ExpenseCategory }[] = [
  { pattern: /whole foods|trader joe|kroger|costco|aldi|tesco|carrefour|market|grocery|supermarket/i, category: 'Groceries' },
  { pattern: /uber|lyft|shell|chevron|metro|rail|transit|grab|ola|parking|fuel/i, category: 'Transport' },
  { pattern: /rent|mortgage|hoa|property|apartment|lease/i, category: 'Housing' },
  { pattern: /netflix|spotify|icloud|aws|openai|adobe|github|prime|youtube|subscription/i, category: 'Subscriptions' },
  { pattern: /starbucks|cafe|coffee|restaurant|bistro|sushi|pizza|dining|grill|doordash/i, category: 'Dining' },
  { pattern: /electric|water|gas bill|internet|comcast|verizon|att|vodafone|utility|coned/i, category: 'Utilities' },
  { pattern: /delta|united|emirates|airbnb|marriott|hilton|hotel|flight|airline/i, category: 'Travel' },
  { pattern: /pharmacy|cvs|walgreens|clinic|hospital|gym|equinox|dental|health|medical/i, category: 'Health' },
  { pattern: /payroll|salary|dividend|staking|interest|bonus|consulting|invoice/i, category: 'Income' },
];

export function classifyExpenseCategory(
  merchant: string,
  type: 'expense' | 'income' = 'expense'
): ExpenseCategory {
  if (type === 'income') return 'Income';
  for (const rule of MERCHANT_RULES) {
    if (rule.pattern.test(merchant)) {
      return rule.category;
    }
  }
  return 'Other';
}

export interface FinancialHealthSummary {
  monthlyIncome: number;
  monthlyExpenses: number;
  netMonthlySavings: number;
  savingsRatePct: number;
  emergencyRunwayMonths: number;
  fixedExpenseRatioPct: number;
  investableSurplus: number;
  healthRating: 'Strong' | 'Healthy' | 'Tight';
  byCategory: {
    category: ExpenseCategory;
    amount: number;
    sharePct: number;
  }[];
}

export function computeFinancialHealth(
  expenses: Expense[],
  accounts: CurrencyAccount[],
  baseCurrency: CurrencyCode
): FinancialHealthSummary {
  let monthlyIncome = 0;
  let monthlyExpenses = 0;
  const catMap = new Map<ExpenseCategory, number>();

  for (const item of expenses) {
    const val = convertCurrency(item.amount, item.currency, baseCurrency);
    if (item.type === 'income') {
      monthlyIncome += val;
    } else {
      monthlyExpenses += val;
      catMap.set(item.category, (catMap.get(item.category) ?? 0) + val);
    }
  }

  const netMonthlySavings = monthlyIncome - monthlyExpenses;
  const savingsRatePct =
    monthlyIncome > 0 ? Number(((netMonthlySavings / monthlyIncome) * 100).toFixed(1)) : 0;

  const liquidCash = accounts.reduce(
    (sum, acc) => sum + convertCurrency(acc.balance, acc.currency, baseCurrency),
    0
  );
  const emergencyRunwayMonths =
    monthlyExpenses > 0 ? Number((liquidCash / monthlyExpenses).toFixed(1)) : 0;

  const fixedCategories: ExpenseCategory[] = ['Housing', 'Utilities', 'Health', 'Subscriptions'];
  const fixedTotal = fixedCategories.reduce((sum, c) => sum + (catMap.get(c) ?? 0), 0);
  const fixedExpenseRatioPct =
    monthlyExpenses > 0 ? Number(((fixedTotal / monthlyExpenses) * 100).toFixed(1)) : 0;

  const investableSurplus = Math.max(0, netMonthlySavings * 0.75);

  let healthRating: FinancialHealthSummary['healthRating'] = 'Healthy';
  if (savingsRatePct >= 30 && emergencyRunwayMonths >= 6) healthRating = 'Strong';
  else if (savingsRatePct < 15 || emergencyRunwayMonths < 3) healthRating = 'Tight';

  const byCategory = Array.from(catMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      sharePct: monthlyExpenses > 0 ? Number(((amount / monthlyExpenses) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    monthlyIncome,
    monthlyExpenses,
    netMonthlySavings,
    savingsRatePct,
    emergencyRunwayMonths,
    fixedExpenseRatioPct,
    investableSurplus,
    healthRating,
    byCategory,
  };
}

export function evaluateMarketAlerts(
  alerts: MarketAlert[],
  priceMap: Record<string, { price: number; change24h: number }>
): { updatedAlerts: MarketAlert[]; newlyTriggered: MarketAlert[] } {
  const newlyTriggered: MarketAlert[] = [];

  const updatedAlerts = alerts.map((alert) => {
    const quote = priceMap[alert.symbol];
    if (!quote) return alert;

    let hit = false;
    if (alert.active) {
      if (alert.condition === 'above' && quote.price >= alert.targetPrice) hit = true;
      if (alert.condition === 'below' && quote.price <= alert.targetPrice) hit = true;
      if (alert.condition === 'pct_move' && Math.abs(quote.change24h) >= alert.targetPrice) {
        hit = true;
      }
    }

    const updated: MarketAlert = {
      ...alert,
      currentPrice: quote.price,
      triggered: alert.triggered || hit,
    };

    if (hit && !alert.triggered) {
      newlyTriggered.push(updated);
    }
    return updated;
  });

  return { updatedAlerts, newlyTriggered };
}

export function computeCagr(startValue: number, endValue: number, years: number): number {
  if (startValue <= 0 || endValue <= 0 || years <= 0) return 0;
  return Number(((Math.pow(endValue / startValue, 1 / years) - 1) * 100).toFixed(2));
}
