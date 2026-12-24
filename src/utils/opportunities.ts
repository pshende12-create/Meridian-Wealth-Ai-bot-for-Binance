import type { AssetClass, CurrencyCode, GlobalMarketAsset } from '../types';

export type VolatilitySignalType =
  | 'Dip Buy Zone'
  | 'Breakout Momentum'
  | 'Profit-Booking Watch'
  | 'Range Accumulation';

export interface VolatilityOpportunity {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  region: GlobalMarketAsset['region'];
  exchange: string;
  currency: CurrencyCode;
  price: number;
  change24h: number;
  volatility: number;
  drawdownFromHighPct: number; // <= 0
  rallyFromLowPct: number; // >= 0
  swingRangePct: number;
  signalType: VolatilitySignalType;
  urgency: 'High' | 'Medium' | 'Watch';
  opportunityScore: number; // 0..100
  downMomentEntry: number;
  upMomentTarget: number;
  suggestedAlert: {
    condition: 'below' | 'above' | 'pct_move';
    targetPrice: number;
    label: string;
  };
  actionNote: string;
  riskWarning: string;
}

export interface EmergingAssetClassIdea {
  id: string;
  title: string;
  category: string;
  marketAccess: string;
  representativeTicker: string;
  expectedYieldOrGrowth: string;
  volatilityProfile: 'Low' | 'Moderate' | 'High';
  suggestedAllocationPct: string;
  whyNow: string;
  opportunityMechanism: string;
  mandatoryWarning: string;
}

function roundPrice(value: number, refPrice: number): number {
  if (refPrice < 2) return Number(value.toFixed(4));
  if (refPrice < 50) return Number(value.toFixed(2));
  if (refPrice < 1000) return Number(value.toFixed(2));
  return Math.round(value);
}

/**
 * Evaluates every tracked asset's up/down swings and annualized volatility
 * so investors can catch both dip entries (down moments) and breakouts/profit zones (up moments).
 */
export function scanVolatilityOpportunities(
  assets: GlobalMarketAsset[]
): VolatilityOpportunity[] {
  return assets
    .map((asset) => {
      const series = asset.sparkline.length > 0 ? [...asset.sparkline, asset.price] : [asset.price];
      const periodHigh = Math.max(...series);
      const periodLow = Math.min(...series);
      const drawdownFromHighPct =
        periodHigh > 0 ? Number((((asset.price - periodHigh) / periodHigh) * 100).toFixed(2)) : 0;
      const rallyFromLowPct =
        periodLow > 0 ? Number((((asset.price - periodLow) / periodLow) * 100).toFixed(2)) : 0;
      const swingRangePct =
        periodLow > 0 ? Number((((periodHigh - periodLow) / periodLow) * 100).toFixed(2)) : 0;

      // Dynamic volatility-calibrated entry (down moment) & target (up moment)
      const volBand = Math.max(0.03, Math.min(0.14, asset.volatility / 450));
      const downMomentEntry = roundPrice(asset.price * (1 - volBand), asset.price);
      const upMomentTarget = roundPrice(asset.price * (1 + volBand * 1.45), asset.price);

      let signalType: VolatilitySignalType = 'Range Accumulation';
      let urgency: VolatilityOpportunity['urgency'] = 'Watch';
      let actionNote = '';
      let suggestedAlert: VolatilityOpportunity['suggestedAlert'] = {
        condition: 'below',
        targetPrice: downMomentEntry,
        label: `Catch Dip Below ${downMomentEntry}`,
      };
      let score = 62;

      if (drawdownFromHighPct <= -2.0 || asset.change24h <= -1.2) {
        signalType = 'Dip Buy Zone';
        urgency = drawdownFromHighPct <= -4.5 || asset.change24h <= -2.5 ? 'High' : 'Medium';
        score = Math.min(96, Math.round(78 + Math.abs(drawdownFromHighPct) * 2.5 + asset.volatility * 0.14));
        actionNote = `Down-moment pullback (${drawdownFromHighPct.toFixed(1)}% off recent high). Deploy staggered limit tranches near ${downMomentEntry} rather than all-in market orders.`;
        suggestedAlert = {
          condition: 'below',
          targetPrice: downMomentEntry,
          label: `Dip Trigger ≤ ${downMomentEntry}`,
        };
      } else if (asset.change24h >= 2.5 || rallyFromLowPct >= 9.0) {
        signalType = 'Profit-Booking Watch';
        urgency = asset.change24h >= 4.0 || rallyFromLowPct >= 14 ? 'High' : 'Medium';
        score = Math.min(94, Math.round(74 + rallyFromLowPct * 1.1 + Math.abs(asset.change24h) * 1.5));
        actionNote = `Strong up-moment surge (+${rallyFromLowPct.toFixed(1)}% off period low). Avoid FOMO chasing; trail stop or book partial gains toward ${upMomentTarget}.`;
        suggestedAlert = {
          condition: 'above',
          targetPrice: upMomentTarget,
          label: `Take-Profit Alert ≥ ${upMomentTarget}`,
        };
      } else if (asset.change24h >= 1.1 && drawdownFromHighPct >= -0.8) {
        signalType = 'Breakout Momentum';
        urgency = asset.volatility >= 35 ? 'High' : 'Medium';
        score = Math.min(92, Math.round(74 + asset.change24h * 3 + swingRangePct * 0.8));
        actionNote = `Up-moment breakout pressing recent highs (${swingRangePct.toFixed(1)}% swing range). Confirm with volume before adding; keep dip alert at ${downMomentEntry}.`;
        suggestedAlert = {
          condition: 'above',
          targetPrice: upMomentTarget,
          label: `Breakout Alert ≥ ${upMomentTarget}`,
        };
      } else {
        signalType = 'Range Accumulation';
        urgency = 'Watch';
        score = Math.min(84, Math.round(64 + swingRangePct * 1.4));
        actionNote = `Tight consolidation (${swingRangePct.toFixed(1)}% band). Ideal for disciplined SIP / DCA accumulation with automated volatility alerts on both sides.`;
        suggestedAlert = {
          condition: 'below',
          targetPrice: downMomentEntry,
          label: `Dip Alert ≤ ${downMomentEntry}`,
        };
      }

      const riskWarning =
        asset.assetClass === 'crypto'
          ? `High Volatility Warning (${asset.volatility}% ann.): Crypto swings can exceed 20% in a week. Never use leverage; cap single-coin exposure.`
          : `Market Risk Warning (${asset.volatility}% ann.): Verify exchange filings and macro liquidity before acting on short-term volatility spikes.`;

      return {
        symbol: asset.symbol,
        name: asset.name,
        assetClass: asset.assetClass,
        region: asset.region,
        exchange: asset.exchange,
        currency: asset.currency,
        price: asset.price,
        change24h: asset.change24h,
        volatility: asset.volatility,
        drawdownFromHighPct,
        rallyFromLowPct,
        swingRangePct,
        signalType,
        urgency,
        opportunityScore: score,
        downMomentEntry,
        upMomentTarget,
        suggestedAlert,
        actionNote,
        riskWarning,
      };
    })
    .sort((a, b) => b.opportunityScore - a.opportunityScore);
}

export type StrongBuyRating = 'Strong Buy' | 'Accumulate' | 'Watchlist';

export interface StrongBuyCandidate {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  region: GlobalMarketAsset['region'];
  exchange: string;
  currency: CurrencyCode;
  price: number;
  change24h: number;
  volatility: number;
  sparklineReturnPct: number;
  relativeStrengthScore: number; // 0..100 (higher = stronger relative momentum)
  volatilityStabilityScore: number; // 0..100 (higher = lower volatility)
  growthScore: number; // 0..100 composite high-growth + low-vol score
  riskAdjustedRatio: number; // RS / volatility efficiency metric
  rating: StrongBuyRating;
  signalHeadline: string;
  mandatoryWarning: string;
}

export interface VolatilityBreach {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  region: GlobalMarketAsset['region'];
  exchange: string;
  currency: CurrencyCode;
  price: number;
  change24h: number;
  absChange24h: number;
  thresholdPct: number;
  direction: 'surge' | 'drop';
  severity: 'Critical' | 'Elevated';
  warningMessage: string;
}

/**
 * Scans all tracked marketAssets for high-growth potential based on the combination
 * of LOW volatility and HIGH relative strength, classifying top risk-adjusted leaders
 * as "Strong Buy".
 */
export function scanStrongBuyOpportunities(
  assets: GlobalMarketAsset[]
): StrongBuyCandidate[] {
  if (assets.length === 0) return [];

  // Compute raw multi-period sparkline return + directional consistency for each asset
  const rawMetrics = assets.map((asset) => {
    const pts = asset.sparkline.length >= 2 ? asset.sparkline : [asset.price, asset.price];
    const start = pts[0] > 0 ? pts[0] : asset.price;
    const end = asset.price > 0 ? asset.price : pts[pts.length - 1];
    const sparklineReturnPct = start > 0 ? ((end - start) / start) * 100 : 0;

    let upSteps = 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i] >= pts[i - 1]) upSteps++;
    }
    const consistencyRatio = pts.length > 1 ? upSteps / (pts.length - 1) : 0.5;

    // Raw momentum combines multi-day trend, 24h velocity, and smooth upward consistency
    const rawMomentum =
      sparklineReturnPct * 0.65 + asset.change24h * 1.6 + (consistencyRatio - 0.5) * 8;

    return {
      asset,
      sparklineReturnPct: Number(sparklineReturnPct.toFixed(2)),
      consistencyRatio,
      rawMomentum,
    };
  });

  const avgMomentum =
    rawMetrics.reduce((sum, item) => sum + item.rawMomentum, 0) / rawMetrics.length;

  return rawMetrics
    .map(({ asset, sparklineReturnPct, consistencyRatio, rawMomentum }) => {
      // Relative strength vs cross-asset universe mean (mapped smoothly to 0..100)
      const relativeDelta = rawMomentum - avgMomentum;
      const relativeStrengthScore = Math.max(
        5,
        Math.min(99, Math.round(56 + relativeDelta * 4.2 + sparklineReturnPct * 1.4))
      );

      // Low-volatility stability score (annualized vol 12% -> ~96, vol 82% -> ~18)
      const volatilityStabilityScore = Math.max(
        10,
        Math.min(98, Math.round(112 - asset.volatility * 1.15))
      );

      // Risk-adjusted efficiency ratio (higher RS per unit of volatility)
      const riskAdjustedRatio = Number(
        (relativeStrengthScore / Math.max(12, asset.volatility)).toFixed(2)
      );

      // Composite Strong Buy growth potential: rewards high RS + low volatility + smooth consistency
      const efficiencyBonus = Math.min(12, riskAdjustedRatio * 2.1);
      const consistencyBonus = consistencyRatio >= 0.7 ? 5 : 0;
      const growthScore = Math.max(
        10,
        Math.min(
          99,
          Math.round(
            relativeStrengthScore * 0.5 +
              volatilityStabilityScore * 0.42 +
              efficiencyBonus +
              consistencyBonus
          )
        )
      );

      let rating: StrongBuyRating = 'Watchlist';
      if (
        relativeStrengthScore >= 62 &&
        asset.volatility <= 45 &&
        growthScore >= 72
      ) {
        rating = 'Strong Buy';
      } else if (growthScore >= 60 || relativeStrengthScore >= 68) {
        rating = 'Accumulate';
      }

      const signalHeadline =
        rating === 'Strong Buy'
          ? `Low-volatility (${asset.volatility}% ann.) trend leader with ${relativeStrengthScore}/100 relative strength (${sparklineReturnPct >= 0 ? '+' : ''}${sparklineReturnPct.toFixed(1)}% trend).`
          : rating === 'Accumulate'
            ? `Constructive ${relativeStrengthScore}/100 relative strength with ${asset.volatility}% volatility — stagger entries via limit tranches.`
            : `Elevated swing profile (${asset.volatility}% vol) or consolidating momentum — monitor alerts before scaling in.`;

      const mandatoryWarning =
        asset.assetClass === 'crypto'
          ? `Volatility Warning: Digital assets (${asset.volatility}% ann. vol) can reverse rapidly; cap position size and never use leverage.`
          : `Risk Warning: Past relative strength does not guarantee future gains; verify official earnings/filings and diversify across asset classes.`;

      return {
        symbol: asset.symbol,
        name: asset.name,
        assetClass: asset.assetClass,
        region: asset.region,
        exchange: asset.exchange,
        currency: asset.currency,
        price: asset.price,
        change24h: asset.change24h,
        volatility: asset.volatility,
        sparklineReturnPct,
        relativeStrengthScore,
        volatilityStabilityScore,
        growthScore,
        riskAdjustedRatio,
        rating,
        signalHeadline,
        mandatoryWarning,
      };
    })
    .sort((a, b) => {
      const rankWeight = (r: StrongBuyRating) =>
        r === 'Strong Buy' ? 3 : r === 'Accumulate' ? 2 : 1;
      const diff = rankWeight(b.rating) - rankWeight(a.rating);
      if (diff !== 0) return diff;
      return b.growthScore - a.growthScore;
    });
}

/**
 * Evaluates all marketAssets against a user-defined 24-hour volatility threshold (%).
 * Any asset whose |24h change %| meets or exceeds thresholdPct triggers an automatic breach alert.
 */
export function evaluateGlobalVolatilityBreaches(
  assets: GlobalMarketAsset[],
  thresholdPct: number
): VolatilityBreach[] {
  const safeThreshold = Number.isFinite(thresholdPct) && thresholdPct > 0 ? thresholdPct : 2.5;

  return assets
    .filter((asset) => Math.abs(asset.change24h) >= safeThreshold)
    .map((asset) => {
      const absChange24h = Number(Math.abs(asset.change24h).toFixed(2));
      const direction: 'surge' | 'drop' = asset.change24h >= 0 ? 'surge' : 'drop';
      const severity: 'Critical' | 'Elevated' =
        absChange24h >= safeThreshold * 1.6 ? 'Critical' : 'Elevated';

      const warningMessage =
        direction === 'drop'
          ? `${asset.symbol} dropped -${absChange24h.toFixed(2)}% in 24h (breaching ±${safeThreshold}% limit). Check news catalysts before dip-buying.`
          : `${asset.symbol} surged +${absChange24h.toFixed(2)}% in 24h (breaching ±${safeThreshold}% limit). Avoid FOMO chasing; check profit-booking zones.`;

      return {
        symbol: asset.symbol,
        name: asset.name,
        assetClass: asset.assetClass,
        region: asset.region,
        exchange: asset.exchange,
        currency: asset.currency,
        price: asset.price,
        change24h: asset.change24h,
        absChange24h,
        thresholdPct: safeThreshold,
        direction,
        severity,
        warningMessage,
      };
    })
    .sort((a, b) => b.absChange24h - a.absChange24h);
}

export interface PriceProjectionPoint {
  month: number;
  label: string;
  bear: number;
  base: number;
  bull: number;
}

export interface AssetInvestmentRationale {
  rating: StrongBuyRating;
  growthScore: number;
  relativeStrengthScore: number;
  volatilityStabilityScore: number;
  riskAdjustedRatio: number;
  summaryReason: string;
  technicalReasons: string[];
  fundamentalReasons: string[];
  projected12mBasePct: number;
  projected12mBullPct: number;
  projected12mBearPct: number;
  volatilityDisclaimer: string;
}

/**
 * Generates deterministic multi-horizon Bear / Base / Bull price projection curves
 * anchored to the asset's current live price, relative momentum drift, and annualized volatility cone.
 */
export function buildPriceProjectionSeries(
  asset: GlobalMarketAsset,
  horizonMonths: 6 | 12 | 24 = 12,
  candidate?: StrongBuyCandidate
): PriceProjectionPoint[] {
  const startPrice = Math.max(0.0001, asset.price);
  const annualVol = Math.max(0.08, Math.min(1.1, asset.volatility / 100));

  // Derive realistic annualized base drift from asset class + relative strength efficiency
  const classBaseDrift: Record<AssetClass, number> = {
    crypto: 0.22,
    stocks: 0.14,
    etf: 0.11,
    commodities: 0.09,
    bonds: 0.055,
    reit: 0.085,
  };
  const rsBoost = candidate
    ? ((candidate.relativeStrengthScore - 55) / 100) * 0.14
    : (asset.change24h / 100) * 1.2;
  const baseAnnualDrift = Math.max(
    0.03,
    Math.min(0.38, classBaseDrift[asset.assetClass] + rsBoost)
  );

  // Volatility-adjusted bull & bear annual growth bounds
  const bullAnnualDrift = Math.min(0.75, baseAnnualDrift + annualVol * 0.62);
  const bearAnnualDrift = Math.max(-0.48, baseAnnualDrift - annualVol * 0.72);

  const steps = horizonMonths === 6 ? 6 : horizonMonths === 12 ? 12 : 12;
  const monthsPerStep = horizonMonths / steps;

  const points: PriceProjectionPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const m = Math.round(i * monthsPerStep);
    const t = m / 12; // years
    const label = m === 0 ? 'Now' : `${m}M`;

    if (m === 0) {
      points.push({
        month: 0,
        label,
        bear: roundPrice(startPrice, startPrice),
        base: roundPrice(startPrice, startPrice),
        bull: roundPrice(startPrice, startPrice),
      });
      continue;
    }

    const baseVal = startPrice * Math.pow(1 + baseAnnualDrift, t);
    const bullVal = startPrice * Math.pow(1 + bullAnnualDrift, t);
    const bearVal = Math.max(startPrice * 0.25, startPrice * Math.pow(1 + bearAnnualDrift, t));

    points.push({
      month: m,
      label,
      bear: roundPrice(Math.min(bearVal, baseVal), startPrice),
      base: roundPrice(baseVal, startPrice),
      bull: roundPrice(Math.max(bullVal, baseVal), startPrice),
    });
  }

  return points;
}

const FUNDAMENTAL_MOAT_NOTES: Record<string, string[]> = {
  BTC: [
    'Fixed 21M supply schedule with verified spot ETF custody inflows and institutional balance-sheet adoption.',
    'Deepest global 24/7 digital-asset liquidity ($2T+ cap) with transparent on-chain settlement auditability.',
  ],
  ETH: [
    'Dominant programmable settlement network hosting institutional tokenized Treasuries (RWA) and Layer-2 rollups.',
    'Fee-burn tokenomics and staking yield align validator security with rising institutional transaction volume.',
  ],
  SOL: [
    'High-throughput, low-fee execution rails capturing consumer payments, stablecoin settlement, and DeFi velocity.',
    'Validator client diversity (Firedancer) reduces single-client outage risk while expanding institutional utility.',
  ],
  NVDA: [
    'Full-stack CUDA software ecosystem + data-center GPU leadership backed by multi-year hyperscaler AI budgets.',
    'Audited SEC 10-Q gross margins and strong free-cash-flow conversion validate earnings durability.',
  ],
  AAPL: [
    'High-margin recurring Services ecosystem (70%+ gross margin) paired with disciplined share buybacks.',
    'Fortress balance sheet and global consumer switching costs cushion cyclical hardware upgrades.',
  ],
  MSFT: [
    'Enterprise cloud (Azure) + mission-critical productivity software create sticky multi-year commercial backlog.',
    'AAA-grade balance sheet and expanding AI enterprise seat monetization support compounding cash flows.',
  ],
  ASML: [
    'Sole global manufacturer of EUV lithography systems required for cutting-edge sub-5nm semiconductors.',
    'Multi-year order backlog and recurring installed-base servicing insulate long-term cash generation.',
  ],
  TSM: [
    'Controls the majority of global advanced-node foundry capacity serving leading AI, mobile, and auto designers.',
    'High capital efficiency and verified monthly revenue disclosures provide superior earnings transparency.',
  ],
  'RELIANCE.NS': [
    'Diversified Indian powerhouse spanning Jio digital telecom, nationwide retail, and new-energy solar/battery capex.',
    'Zero promoter share pledging and NSE/SEBI-audited disclosures anchor institutional India growth exposure.',
  ],
  'NIFTYBEES.NS': [
    'Instant low-cost diversification across India’s top 50 NSE blue-chip leaders with automatic index rebalancing.',
    'Eliminates single-promoter corporate governance risk while capturing structural Indian GDP compounding.',
  ],
  'TCS.NS': [
    'Debt-free Tata Group flagship delivering industry-leading operating margins, ROE, and consistent shareholder payouts.',
    'Global enterprise cloud & AI modernization contracts provide USD/EUR revenue diversification for INR investors.',
  ],
  'HDFCBANK.NS': [
    'India’s premier private banking franchise with conservative credit underwriting and nationwide deposit granularity.',
    'Post-merger loan-to-deposit normalization positions ROE for steady multi-year recovery.',
  ],
  'GOLDBEES.NS': [
    'SEBI-regulated, physically backed NSE gold ETF providing effortless INR depreciation and inflation protection.',
    'Low-volatility portfolio stabilizer that historically cushions equity and crypto market drawdowns.',
  ],
  ONDO: [
    'Leading Real-World Asset (RWA) protocol bridging institutional US Treasuries onto 24/7 on-chain rails.',
    'Positioned at the intersection of traditional fixed-income yield and programmable institutional finance.',
  ],
  URA: [
    'Diversified global uranium & nuclear energy basket benefiting from 24/7 carbon-free AI data-center power demand.',
    'Structural multi-year mined supply deficit supports long-term utility contracting prices.',
  ],
  ICLN: [
    'Global clean-energy & grid-storage diversification capturing falling utility-scale solar and BESS deployment costs.',
    'Multi-region regulatory decarbonization tailwinds across India, Europe, and North America.',
  ],
  BOTZ: [
    'Pure-play global basket spanning surgical, industrial, and warehouse physical AI robotics innovators.',
    'Secular automation demand driven by aging workforces and reshoring manufacturing across US, Japan & Europe.',
  ],
  VOO: [
    'Ultra-low 0.03% expense ratio tracking 500 audited US large-cap leaders with decades of ~10% annualized compounding.',
    'Zero single-company governance exposure — ideal core anchor for multi-currency portfolios.',
  ],
  GLD: [
    'Physically vaulted global gold bullion liquidity supported by sovereign central-bank reserve accumulation.',
    'Low correlation to equities and crypto reduces portfolio tail drawdown during macro shocks.',
  ],
};

/**
 * Generates an explicit Technical + Fundamental 'AI Investment Rationale' for any asset,
 * explaining why it achieved its Strong Buy / Accumulate / Watchlist classification
 * along with a mandatory market volatility disclaimer.
 */
export function buildAssetInvestmentRationale(
  asset: GlobalMarketAsset,
  allAssets: GlobalMarketAsset[]
): AssetInvestmentRationale {
  const universe = allAssets.some((a) => a.symbol === asset.symbol)
    ? allAssets
    : [...allAssets, asset];
  const ranked = scanStrongBuyOpportunities(universe);
  const candidate =
    ranked.find((r) => r.symbol === asset.symbol) ??
    scanStrongBuyOpportunities([asset])[0];

  const projection12m = buildPriceProjectionSeries(asset, 12, candidate);
  const endPt = projection12m[projection12m.length - 1];
  const projected12mBasePct = Number(
    (((endPt.base - asset.price) / Math.max(0.0001, asset.price)) * 100).toFixed(1)
  );
  const projected12mBullPct = Number(
    (((endPt.bull - asset.price) / Math.max(0.0001, asset.price)) * 100).toFixed(1)
  );
  const projected12mBearPct = Number(
    (((endPt.bear - asset.price) / Math.max(0.0001, asset.price)) * 100).toFixed(1)
  );

  const volBand = Math.max(0.03, Math.min(0.14, asset.volatility / 450));
  const supportLevel = roundPrice(asset.price * (1 - volBand), asset.price);
  const breakoutLevel = roundPrice(asset.price * (1 + volBand * 1.4), asset.price);

  const technicalReasons: string[] = [
    `Relative Strength Score of ${candidate.relativeStrengthScore}/100 (${candidate.sparklineReturnPct >= 0 ? '+' : ''}${candidate.sparklineReturnPct.toFixed(1)}% recent trend) outperforming peer median momentum.`,
    `Controlled historical volatility of ${asset.volatility}% annualized (Stability Score ${candidate.volatilityStabilityScore}/100), delivering a ${candidate.riskAdjustedRatio}x risk-adjusted efficiency ratio.`,
    `Key volatility-calibrated levels: accumulation support near ${supportLevel.toLocaleString('en-US')} and upside breakout target near ${breakoutLevel.toLocaleString('en-US')} (${asset.currency}).`,
  ];

  const defaultFundamentals = [
    `Listed on ${asset.exchange} (${asset.region}) with ${asset.marketCapLabel} market capitalization and ${asset.volumeLabel} daily liquidity.`,
    `Provides cross-asset ${asset.assetClass.toUpperCase()} exposure denominated in ${asset.currency}, improving multi-currency portfolio diversification.`,
  ];

  const fundamentalReasons = [
    ...(FUNDAMENTAL_MOAT_NOTES[asset.symbol] ?? defaultFundamentals),
    `Primary market listing (${asset.exchange}) enables direct verification against official exchange disclosures and institutional liquidity metrics.`,
  ];

  const summaryReason =
    candidate.rating === 'Strong Buy'
      ? `${asset.symbol} qualifies as a Strong Buy (${candidate.growthScore}/100) because it pairs top-quartile relative strength (${candidate.relativeStrengthScore}/100) with disciplined historical volatility (${asset.volatility}% ann.), offering attractive risk-adjusted compounding.`
      : candidate.rating === 'Accumulate'
        ? `${asset.symbol} scores ${candidate.growthScore}/100 (Accumulate): constructive trend momentum with moderate-to-elevated volatility (${asset.volatility}% ann.) best entered in staggered tranches.`
        : `${asset.symbol} is currently on Watchlist (${candidate.growthScore}/100): high short-term volatility (${asset.volatility}% ann.) or consolidating trend — set a Target Price alert below before committing capital.`;

  const volatilityDisclaimer = `Market Volatility Disclaimer: ${asset.name} (${asset.symbol}) carries an estimated ${asset.volatility}% annualized volatility. Modeled 12-month projections (${projected12mBearPct}% bear to +${projected12mBullPct}% bull) are quantitative estimates based on historical volatility and momentum—not guaranteed returns. Asset prices can decline sharply due to macro shocks, earnings misses, liquidity shifts, or regulatory changes. Never invest emergency funds or use leverage; verify official filings before trading.`;

  return {
    rating: candidate.rating,
    growthScore: candidate.growthScore,
    relativeStrengthScore: candidate.relativeStrengthScore,
    volatilityStabilityScore: candidate.volatilityStabilityScore,
    riskAdjustedRatio: candidate.riskAdjustedRatio,
    summaryReason,
    technicalReasons,
    fundamentalReasons,
    projected12mBasePct,
    projected12mBullPct,
    projected12mBearPct,
    volatilityDisclaimer,
  };
}

export const EMERGING_ASSET_CLASSES: EmergingAssetClassIdea[] = [
  {
    id: 'rwa-treasuries',
    title: 'Tokenized Real-World Assets (RWA) & On-Chain Treasuries',
    category: 'New Digital Fixed Income',
    marketAccess: 'Global Crypto / Institutional DeFi',
    representativeTicker: 'ONDO',
    expectedYieldOrGrowth: '4.5%–5.3% Treasury Yield + Protocol Growth',
    volatilityProfile: 'High',
    suggestedAllocationPct: '2% – 5%',
    whyNow:
      'Bridges traditional US Treasury yields onto 24/7 programmable settlement rails backed by tier-1 asset managers.',
    opportunityMechanism:
      'Accumulate protocol leaders during broad crypto down-moments while holding tokenized T-bills as dry powder.',
    mandatoryWarning:
      'Smart-contract, regulatory jurisdiction, and token unlock dilution risks apply; verify custody audits.',
  },
  {
    id: 'india-invits-reits',
    title: 'Indian Infrastructure Trusts (InvITs) & Grade-A REITs',
    category: 'India Yield & Real Assets',
    marketAccess: 'NSE / BSE India (INR)',
    representativeTicker: 'NIFTYBEES.NS',
    expectedYieldOrGrowth: '7%–10% Cash Distribution + Inflation Upside',
    volatilityProfile: 'Low',
    suggestedAllocationPct: '5% – 10%',
    whyNow:
      'India highway, power-grid, and Grade-A tech-park occupancy are compounding with SEBI-regulated 90% cash-flow payout mandates.',
    opportunityMechanism:
      'Catch down-moments when RBI rate-cut expectations stall; lock in higher tax-efficient distribution yields.',
    mandatoryWarning:
      'Interest-rate sensitivity and occupancy downturns can reduce quarterly payouts; inspect debt-to-AUM ratios.',
  },
  {
    id: 'ai-power-uranium',
    title: 'AI Power-Grid, Nuclear Uranium & Critical Minerals',
    category: 'Thematic Energy Transition',
    marketAccess: 'NYSE Arca / Global ETFs (USD)',
    representativeTicker: 'URA',
    expectedYieldOrGrowth: '12%–22% Structural Cycle Potential',
    volatilityProfile: 'High',
    suggestedAllocationPct: '3% – 6%',
    whyNow:
      'Hyperscale AI data centers require 24/7 baseload carbon-free electricity, creating multi-year uranium supply deficits.',
    opportunityMechanism:
      'Use wide 10%–15% volatility pullbacks to scale in gradually; book partial profits during euphoric spikes.',
    mandatoryWarning:
      'Commodity cycles experience 30%–45% drawdowns; never size above satellite allocation limits.',
  },
  {
    id: 'clean-energy-carbon',
    title: 'Global Clean Energy, Battery Storage & Carbon Transition',
    category: 'Climate & Green Infrastructure',
    marketAccess: 'NASDAQ / Global ETFs (USD)',
    representativeTicker: 'ICLN',
    expectedYieldOrGrowth: '9%–15% Multi-Year Recovery Potential',
    volatilityProfile: 'Moderate',
    suggestedAllocationPct: '3% – 6%',
    whyNow:
      'Utility-scale solar + BESS grid storage costs have fallen sharply across India, Europe, and North America.',
    opportunityMechanism:
      'Contrarian accumulation during high-rate dips when clean-tech multiples compress below replacement value.',
    mandatoryWarning:
      'Policy subsidy changes and supply-chain tariffs create sharp earnings volatility.',
  },
  {
    id: 'india-digital-gold',
    title: 'Indian Sovereign / Exchange-Traded Gold & Silver Allocation',
    category: 'INR Currency & Crisis Hedge',
    marketAccess: 'NSE India ETFs (INR) / Global (GLD)',
    representativeTicker: 'GOLDBEES.NS',
    expectedYieldOrGrowth: '8%–11% Long-Term INR Hedge',
    volatilityProfile: 'Low',
    suggestedAllocationPct: '8% – 12%',
    whyNow:
      'Central bank gold accumulation plus INR-USD depreciation protection makes gold a core shock absorber during equity crashes.',
    opportunityMechanism:
      'Rebalance automatically: sell excess gold spikes into equity/crypto down-moments to buy cheap assets.',
    mandatoryWarning:
      'Gold produces no compounding cash flow; avoid over-allocating beyond defensive hedge targets.',
  },
  {
    id: 'physical-ai-robotics',
    title: 'Physical AI, Industrial Robotics & Autonomous Systems',
    category: 'Next-Wave Automation Equity',
    marketAccess: 'NASDAQ / Tokyo / Global ETFs',
    representativeTicker: 'BOTZ',
    expectedYieldOrGrowth: '14%–20% Secular Growth Potential',
    volatilityProfile: 'Moderate',
    suggestedAllocationPct: '4% – 8%',
    whyNow:
      'AI models are moving from software screens into surgical, warehouse, defense, and factory robotics worldwide.',
    opportunityMechanism:
      'Pair US/Japan robotics leaders with Indian manufacturing & semiconductor supply-chain dips.',
    mandatoryWarning:
      'High valuation multiples compress sharply during macro slowdowns; stagger entries via DCA.',
  },
];
