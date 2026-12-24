import type { CountryCode, CurrencyCode, GlobalMarketAsset } from '../types';
import { getCountryConfig, prioritizeAssetsForCountry } from './country';
import { ASSET_CLASS_LABELS } from './finance';
import { buildAssetTimeframeChart } from './assetChart';
import { evaluateAssetScreenerRow } from './screener';
import { resolveAssetTradingVenue } from './tradingVenue';

export type SmartBotFocusMode =
  | 'all'
  | 'swing'
  | 'positional'
  | 'long_term'
  | 'local';

export type SmartBotTradeCategory =
  | 'Swing Trade (1–4W)'
  | 'Positional (1–3M)'
  | 'Long-Term Wealth (6–12M)';

export interface SmartBotTradeSetup {
  rank: number;
  asset: GlobalMarketAsset;
  symbol: string;
  name: string;
  exchange: string;
  region: GlobalMarketAsset['region'];
  assetClassLabel: string;
  currency: CurrencyCode;
  currentPriceInBase: number;
  nativePrice: number;
  nativeCurrency: CurrencyCode;
  change24h: number;
  tradeCategory: SmartBotTradeCategory;
  action: 'STRONG BUY' | 'BUY' | 'ACCUMULATE DIP';
  profitScore: number;
  confidenceScore: number;
  winProbabilityPct: number;
  entryLow: number;
  entryHigh: number;
  target1: number;
  target2: number;
  stopLoss: number;
  target1ProfitPct: number;
  expectedProfitPct: number;
  riskPct: number;
  riskRewardRatio: number;
  suggestedAllocationPct: string;
  bullishPct: number;
  bearishPct: number;
  rsi14: number;
  macdState: string;
  trend50vs200: string;
  valuationMetric: string;
  volumeTrend: string;
  botThesis: string;
  catalysts: string[];
  riskNote: string;
  verifiedVenueLabel: string;
  dataSourceLabel: string;
  dataSourceUrl: string;
}

export interface SmartBotExecutiveReport {
  focusMode: SmartBotFocusMode;
  countryName: string;
  baseCurrency: CurrencyCode;
  regime: 'High-Alpha Risk-On' | 'Selective Profit Rotation' | 'Defensive Accumulation';
  totalScannedAssets: number;
  qualifiedSetupsCount: number;
  topPickSymbol: string;
  avgExpectedProfitPct: number;
  avgRiskReward: number;
  avgWinProbabilityPct: number;
  capitalSplitSummary: string;
  generatedAtIso: string;
  picks: SmartBotTradeSetup[];
}

function roundForCurrency(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (val < 1) return Number(val.toFixed(4));
  if (val < 5000) return Number(val.toFixed(2));
  return Math.round(val);
}

function classifyTradeCategory(
  asset: GlobalMarketAsset,
  change24h: number
): SmartBotTradeCategory {
  if (asset.assetClass === 'crypto' || asset.volatility >= 38 || Math.abs(change24h) >= 2.2) {
    return 'Swing Trade (1–4W)';
  }
  if (asset.assetClass === 'stocks' || asset.volatility >= 22) {
    return 'Positional (1–3M)';
  }
  return 'Long-Term Wealth (6–12M)';
}

function buildGenuineCatalysts(
  asset: GlobalMarketAsset,
  rsi14: number,
  macdState: string,
  trend50vs200: string,
  volumeTrend: string,
  valuationMetric: string
): string[] {
  const catalysts: string[] = [];

  catalysts.push(
    `${trend50vs200} alignment with ${macdState} and RSI(14) at ${rsi14} (${
      rsi14 < 45 ? 'oversold mean-reversion zone' : rsi14 <= 66 ? 'healthy trend continuation zone' : 'high-velocity breakout zone'
    }).`
  );

  if (asset.assetClass === 'crypto') {
    catalysts.push(
      `Global spot liquidity (${asset.volumeLabel}) & ${valuationMetric} signal institutional accumulation with ${volumeTrend.toLowerCase()} orderflow.`
    );
  } else if (asset.region === 'India') {
    catalysts.push(
      `India NSE structural growth leader (${asset.marketCapLabel}) trading at ${valuationMetric} with sustained domestic & FII liquidity.`
    );
  } else if (asset.assetClass === 'etf' || asset.assetClass === 'commodities') {
    catalysts.push(
      `Low-drawdown structural vehicle (${asset.volatility}% ann. vol) with ${valuationMetric} and ${volumeTrend.toLowerCase()} institutional inflows.`
    );
  } else {
    catalysts.push(
      `Global franchise moat (${asset.marketCapLabel}) at ${valuationMetric} supported by ${volumeTrend.toLowerCase()} institutional demand.`
    );
  }

  catalysts.push(
    `Asymmetric risk-managed setup: strict stop-loss limits downside while staged Target 1 & Target 2 capture multi-week momentum.`
  );

  return catalysts;
}

export function runSmartAiResearchBot(
  assets: GlobalMarketAsset[],
  preferredCountry: CountryCode,
  baseCurrency: CurrencyCode,
  focusMode: SmartBotFocusMode = 'all',
  limit = 6
): SmartBotExecutiveReport {
  const countryCfg = getCountryConfig(preferredCountry);
  const prioritized = prioritizeAssetsForCountry(assets, preferredCountry);

  const verifiedAssets = prioritized.filter(
    (a) =>
      a.price > 0 &&
      a.hasVerifiedPrice !== false &&
      a.listingStatus !== 'private_subsidiary' &&
      a.listingStatus !== 'unverified'
  );

  const rawSetups: Omit<SmartBotTradeSetup, 'rank'>[] = verifiedAssets.map((asset) => {
    const screener = evaluateAssetScreenerRow(asset, baseCurrency);
    const chart1M = buildAssetTimeframeChart(asset, '1M', baseCurrency);
    const venue = resolveAssetTradingVenue(asset, preferredCountry);

    const price = screener.priceInBase;
    const volRatio = Math.max(0.12, Math.min(0.85, (asset.volatility || 24) / 100));
    const tradeCategory = classifyTradeCategory(asset, asset.change24h);

    // Calibrated Entry Zone, Staged Take-Profits, and Strict Stop-Loss
    const entryLow = roundForCurrency(price * (1 - Math.min(0.032, volRatio * 0.055)));
    const entryHigh = roundForCurrency(price * 1.006);
    const stopLoss = roundForCurrency(
      price * (1 - Math.min(0.11, Math.max(0.032, volRatio * 0.19)))
    );

    const horizonBoost =
      tradeCategory === 'Long-Term Wealth (6–12M)'
        ? 1.12
        : tradeCategory === 'Positional (1–3M)'
          ? 1.04
          : 1.0;

    const target1Mult = 1 + Math.min(0.24, Math.max(0.07, volRatio * 0.36 * horizonBoost));
    const target2Mult = 1 + Math.min(0.46, Math.max(0.14, volRatio * 0.68 * horizonBoost));

    const target1 = roundForCurrency(price * target1Mult);
    const target2 = roundForCurrency(Math.max(target1 * 1.04, price * target2Mult));

    const entryMid = (entryLow + entryHigh) / 2;
    const riskPct = Number(
      Math.max(1.5, ((entryMid - stopLoss) / Math.max(0.0001, entryMid)) * 100).toFixed(1)
    );
    const target1ProfitPct = Number(
      (((target1 - entryMid) / Math.max(0.0001, entryMid)) * 100).toFixed(1)
    );
    const expectedProfitPct = Number(
      (((target2 - entryMid) / Math.max(0.0001, entryMid)) * 100).toFixed(1)
    );
    const riskRewardRatio = Number(
      Math.max(1.3, expectedProfitPct / Math.max(1, riskPct)).toFixed(2)
    );

    // Multi-factor Profit Alpha Score (0–100)
    const isRegionalMatch =
      preferredCountry !== 'GLOBAL' && asset.region === countryCfg.preferredRegions[0];
    const momentumEdge = Math.max(-10, Math.min(18, asset.change24h * 3.2));
    const rsiEdge =
      chart1M.latestRsi14 >= 42 && chart1M.latestRsi14 <= 66
        ? 10
        : chart1M.latestRsi14 < 42
          ? 7
          : 3;
    const macdEdge =
      chart1M.macdState === 'Bullish Crossover'
        ? 10
        : chart1M.macdState === 'Bullish Momentum'
          ? 7
          : 2;
    const volEfficiency = Math.max(0, 14 - Math.max(0, asset.volatility - 20) * 0.16);
    const rrEdge = Math.min(18, riskRewardRatio * 5.2);
    const regionalBonus = isRegionalMatch ? 4 : 0;

    const profitScore = Math.max(
      48,
      Math.min(
        98,
        Math.round(
          screener.bullishPct * 0.42 +
            screener.convictionScore * 0.22 +
            momentumEdge +
            rsiEdge +
            macdEdge +
            volEfficiency * 0.45 +
            rrEdge * 0.45 +
            regionalBonus
        )
      )
    );

    const confidenceScore = Math.max(
      55,
      Math.min(96, Math.round(profitScore * 0.65 + screener.bullishPct * 0.35))
    );
    const winProbabilityPct = Math.max(
      56,
      Math.min(86, Math.round(52 + (confidenceScore - 50) * 0.68))
    );

    const action: SmartBotTradeSetup['action'] =
      profitScore >= 78 && screener.bullishPct >= 68
        ? 'STRONG BUY'
        : asset.change24h < -1.0 && screener.bullishPct >= 55
          ? 'ACCUMULATE DIP'
          : 'BUY';

    const suggestedAllocationPct =
      asset.volatility >= 45
        ? '3% – 5% of capital'
        : asset.volatility >= 26
          ? '6% – 9% of capital'
          : '10% – 14% of capital';

    const botThesis =
      action === 'ACCUMULATE DIP'
        ? `Pullback value opportunity: ${asset.name} holds strong medium-term structure (${screener.trend50vs200}) with +${expectedProfitPct}% target upside and ${riskRewardRatio}x reward-to-risk.`
        : `High-alpha institutional setup: ${asset.name} combines ${screener.bullishPct}% bullish pressure, ${chart1M.macdState.toLowerCase()}, and +${expectedProfitPct}% projected upside (${riskRewardRatio}x R:R) on ${venue.primaryExchangeLabel}.`;

    const catalysts = buildGenuineCatalysts(
      asset,
      chart1M.latestRsi14,
      chart1M.macdState,
      screener.trend50vs200,
      chart1M.volumeTrend,
      screener.valuationMetric
    );

    const riskNote = `Invalidation below stop-loss (-${riskPct}%). ${asset.volatility}% est. annualized volatility — scale entries inside the buy zone rather than chasing spikes.`;

    return {
      asset,
      symbol: asset.symbol,
      name: asset.name,
      exchange: asset.exchange,
      region: asset.region,
      assetClassLabel: ASSET_CLASS_LABELS[asset.assetClass],
      currency: baseCurrency,
      currentPriceInBase: price,
      nativePrice: asset.price,
      nativeCurrency: asset.currency,
      change24h: asset.change24h,
      tradeCategory,
      action,
      profitScore,
      confidenceScore,
      winProbabilityPct,
      entryLow,
      entryHigh,
      target1,
      target2,
      stopLoss,
      target1ProfitPct,
      expectedProfitPct,
      riskPct,
      riskRewardRatio,
      suggestedAllocationPct,
      bullishPct: screener.bullishPct,
      bearishPct: screener.bearishPct,
      rsi14: chart1M.latestRsi14,
      macdState: chart1M.macdState,
      trend50vs200: screener.trend50vs200,
      valuationMetric: screener.valuationMetric,
      volumeTrend: chart1M.volumeTrend,
      botThesis,
      catalysts,
      riskNote,
      verifiedVenueLabel: venue.primaryExchangeLabel,
      dataSourceLabel: screener.dataSourceLabel,
      dataSourceUrl: screener.dataSourceUrl,
    };
  });

  // Filter strictly to actionable bullish/positive-expectancy setups first
  let filtered = rawSetups.filter((s) => s.bullishPct >= 52 && s.riskRewardRatio >= 1.5);
  if (filtered.length < 3) {
    filtered = rawSetups;
  }

  if (focusMode === 'swing') {
    const matches = filtered.filter((s) => s.tradeCategory === 'Swing Trade (1–4W)');
    if (matches.length > 0) filtered = matches;
  } else if (focusMode === 'positional') {
    const matches = filtered.filter((s) => s.tradeCategory === 'Positional (1–3M)');
    if (matches.length > 0) filtered = matches;
  } else if (focusMode === 'long_term') {
    const matches = filtered.filter((s) => s.tradeCategory === 'Long-Term Wealth (6–12M)');
    if (matches.length > 0) filtered = matches;
  } else if (focusMode === 'local' && preferredCountry !== 'GLOBAL') {
    const primaryRegion = countryCfg.preferredRegions[0];
    const matches = filtered.filter((s) => s.region === primaryRegion);
    if (matches.length > 0) filtered = matches;
  }

  const sorted = [...filtered].sort((a, b) => {
    if (b.profitScore !== a.profitScore) return b.profitScore - a.profitScore;
    return b.expectedProfitPct - a.expectedProfitPct;
  });

  const picks: SmartBotTradeSetup[] = sorted.slice(0, limit).map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));

  const avgExpectedProfitPct =
    picks.length > 0
      ? Number(
          (picks.reduce((s, p) => s + p.expectedProfitPct, 0) / picks.length).toFixed(1)
        )
      : 0;
  const avgRiskReward =
    picks.length > 0
      ? Number(
          (picks.reduce((s, p) => s + p.riskRewardRatio, 0) / picks.length).toFixed(2)
        )
      : 0;
  const avgWinProbabilityPct =
    picks.length > 0
      ? Math.round(picks.reduce((s, p) => s + p.winProbabilityPct, 0) / picks.length)
      : 0;

  const strongCount = picks.filter((p) => p.action === 'STRONG BUY').length;
  const regime: SmartBotExecutiveReport['regime'] =
    strongCount >= 3
      ? 'High-Alpha Risk-On'
      : strongCount >= 1
        ? 'Selective Profit Rotation'
        : 'Defensive Accumulation';

  const coreCount = picks.filter((p) => p.tradeCategory === 'Long-Term Wealth (6–12M)').length;
  const swingCount = picks.filter((p) => p.tradeCategory === 'Swing Trade (1–4W)').length;
  const capitalSplitSummary =
    swingCount > 0 && coreCount > 0
      ? 'Suggested Split: 50% Core Compounders · 30% Positional Leaders · 20% High-Alpha Swings (with strict stops)'
      : swingCount > 0
        ? 'Suggested Split: 60% Primary Momentum Leaders · 25% Swing Breakouts · 15% Cash Reserve for dips'
        : 'Suggested Split: 65% Core Index/Blue-Chip Wealth · 25% Positional Growth · 10% Cash Reserve';

  return {
    focusMode,
    countryName: countryCfg.name,
    baseCurrency,
    regime,
    totalScannedAssets: verifiedAssets.length,
    qualifiedSetupsCount: filtered.length,
    topPickSymbol: picks[0]?.symbol ?? '',
    avgExpectedProfitPct,
    avgRiskReward,
    avgWinProbabilityPct,
    capitalSplitSummary,
    generatedAtIso: new Date().toISOString(),
    picks,
  };
}
