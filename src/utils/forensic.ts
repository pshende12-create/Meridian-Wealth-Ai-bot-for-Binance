import type {
  CurrencyCode,
  ForensicAnalysisResult,
  ForensicRedFlag,
  GlobalMarketAsset,
  Holding,
  InvestmentOpportunity,
  NewsSourceType,
  StrategyProfile,
} from '../types';
import { computePortfolioSummary, convertCurrency, STRATEGY_TARGETS } from './finance';

export interface ForensicClaimInput {
  headline: string;
  ticker?: string;
  sourceType: NewsSourceType;
  promoterSelling?: boolean;
  unverifiedFiling?: boolean;
  volumeSpikePct?: number;
}

const GUARANTEED_RETURN_REGEX =
  /\b(guaranteed|risk[\s-]?free|100x|50x|10x|multibagger\s+confirmed|sure[\s-]?shot|double\s+your\s+money|to\s+the\s+moon|can'?t\s+lose)\b/i;

const FOMO_URGENCY_REGEX =
  /\b(urgent|last\s+chance|buy\s+before|breaking\s+leak|insider\s+tip|insider\s+leak|act\s+now|don'?t\s+miss|secret\s+deal|tomorrow\s+explosion)\b/i;

const VAGUE_PROMOTER_PR_REGEX =
  /\b(mou|memorandum\s+of\s+understanding|in\s+talks\s+with|unnamed\s+global\s+partner|historic\s+tie[\s-]?up|evaluating\s+ai|blockchain\s+pivot|massive\s+order\s+pipeline|projected\s+revenue)\b/i;

const AUDITED_FILING_REGEX =
  /\b(audited|10-k|10-q|8-k|sebi|sec\s+filing|exchange\s+filing|quarterly\s+results|operating\s+cash\s+flow|gross\s+margin|board\s+approved)\b/i;

export function analyzeClaimForensics(
  input: ForensicClaimInput
): ForensicAnalysisResult {
  const text = input.headline.trim();
  const redFlags: ForensicRedFlag[] = [];
  let score = 88;

  // 1. Source credibility evaluation
  if (input.sourceType === 'social_forward') {
    score -= 34;
    redFlags.push({
      code: 'UNVERIFIED_CHANNEL',
      severity: 'High',
      tactic: 'Unverified Social / Messaging Tip Channel',
      behindTheNews:
        'Telegram, WhatsApp, and anonymous social tips are primary distribution channels for coordinated pump-and-dump operators offloading illiquid inventory onto retail buyers.',
    });
  } else if (input.sourceType === 'promoter_pr') {
    score -= 18;
    redFlags.push({
      code: 'PROMOTER_PR_BIAS',
      severity: 'Moderate',
      tactic: 'Company Promoter / Paid PR Broadcast',
      behindTheNews:
        'Promoter interviews and paid press releases are designed to attract retail demand and boost valuation multiples—not to disclose balance-sheet stress or execution risk.',
    });
  } else if (input.sourceType === 'tier1_press') {
    score -= 4;
  }

  // 2. Guaranteed / unrealistic return language
  if (GUARANTEED_RETURN_REGEX.test(text)) {
    score -= 30;
    redFlags.push({
      code: 'GUARANTEED_RETURN_BAIT',
      severity: 'High',
      tactic: 'Guaranteed or Hyperbolic Return Promise',
      behindTheNews:
        'No legitimate regulated equity or crypto asset can guarantee returns. Extreme multiplier language (10x/100x/sure-shot) signals retail bait designed to manufacture exit liquidity.',
    });
  }

  // 3. Artificial FOMO / urgency triggers
  if (FOMO_URGENCY_REGEX.test(text)) {
    score -= 22;
    redFlags.push({
      code: 'FOMO_URGENCY_TRAP',
      severity: 'High',
      tactic: 'Artificial Time Pressure / Fake Insider Leak',
      behindTheNews:
        'Urgency tactics prevent investors from checking filings. Operators create sudden buying spikes before dumping shares or tokens into thin order books.',
    });
  }

  // 4. Vague non-binding promoter announcements (MOUs / buzzword pivots)
  if (VAGUE_PROMOTER_PR_REGEX.test(text)) {
    score -= 20;
    redFlags.push({
      code: 'NON_BINDING_PR_HYPE',
      severity: 'Moderate',
      tactic: 'Non-Binding MOU or Buzzword Pivot Language',
      behindTheNews:
        'Non-binding MOUs and "unnamed partner" announcements rarely convert into audited cash flows. Check whether a signed contract value, timeline, and customer name exist in exchange filings.',
    });
  }

  // 5. Promoter stake reduction / pledging divergence
  if (input.promoterSelling) {
    score -= 28;
    redFlags.push({
      code: 'PROMOTER_EXIT_DIVERGENCE',
      severity: 'High',
      tactic: 'Bullish News Paired With Promoter Selling / Pledging',
      behindTheNews:
        'Classic misleading promoter pattern: releasing optimistic headlines right before or during insider stake sales, warrant conversions, or equity dilution so retail absorbs supply.',
    });
  }

  // 6. Missing official regulatory filing
  if (input.unverifiedFiling) {
    score -= 16;
    redFlags.push({
      code: 'NO_EXCHANGE_FILING',
      severity: 'Moderate',
      tactic: 'Claim Not Backed by Official Exchange / Regulatory Filing',
      behindTheNews:
        'Material corporate events legally require disclosure on SEC EDGAR, NSE/BSE, LSE RNS, or audited on-chain smart contracts. Absence of an official filing strongly indicates rumor or spin.',
    });
  }

  // 7. Abnormal volume spike without filing
  if (typeof input.volumeSpikePct === 'number' && input.volumeSpikePct >= 250) {
    score -= 15;
    redFlags.push({
      code: 'OPERATOR_VOLUME_ANOMALY',
      severity: 'High',
      tactic: `Abnormal ${input.volumeSpikePct}% Volume Spike`,
      behindTheNews:
        'Sudden circular trading or wash-volume spikes often precede sharp 30%–70% distribution dumps in small-cap equities and low-float crypto tokens.',
    });
  }

  // Positive signal credit if audited regulatory terms + official source
  if (
    input.sourceType === 'regulatory_filing' &&
    AUDITED_FILING_REGEX.test(text) &&
    !input.promoterSelling &&
    !input.unverifiedFiling
  ) {
    score = Math.min(96, score + 8);
  }

  const credibilityScore = Math.max(4, Math.min(98, Math.round(score)));

  let verdict: ForensicAnalysisResult['verdict'] = 'Verified Signal';
  let manipulationRisk: ForensicAnalysisResult['manipulationRisk'] = 'Low';

  if (credibilityScore < 35) {
    verdict = 'Likely Promoter / Operator Trap';
    manipulationRisk = 'Critical';
  } else if (credibilityScore < 58) {
    verdict = 'High Misinformation Risk';
    manipulationRisk = 'High';
  } else if (credibilityScore < 78) {
    verdict = 'Needs Filing Verification';
    manipulationRisk = 'Moderate';
  }

  const behindTheHeadlineSummary =
    manipulationRisk === 'Critical' || manipulationRisk === 'High'
      ? 'This claim exhibits high-probability manipulation markers. Behind headlines like this, insiders or early holders frequently use retail excitement as exit liquidity while actual audited cash flows remain unproven.'
      : manipulationRisk === 'Moderate'
        ? 'Information comes from a partial or PR-tilted channel. Verify binding contract values, operating cash flows, and recent insider/promoter shareholding changes before acting.'
        : 'Language and source align with verifiable institutional disclosure standards. Still confirm valuation multiples, balance-sheet leverage, and position sizing before committing capital.';

  const verificationChecklist = [
    'Cross-check primary exchange disclosures (SEC EDGAR 8-K/10-Q, NSE/BSE Corporate Filings, or audited on-chain treasury wallets).',
    'Inspect Promoter / Insider Holding trend over the past 4 quarters—exit if promoters are selling or pledging >15% of shares during bullish news.',
    'Compare Operating Cash Flow (OCF) vs Reported Net Profit—sustained divergence exposes aggressive accounting or paper revenues.',
    'Check Bulk/Block Deals and Token Unlock calendars to ensure you are not providing exit liquidity for early insiders.',
    'Wait 48 hours after viral headlines to let emotional spikes settle before evaluating entry price.',
  ];

  const investorWarning =
    manipulationRisk === 'Critical'
      ? 'WARNING: High risk of permanent capital loss. Do NOT buy on unverified tips or promoter hype—verify official filings first and protect your principal.'
      : manipulationRisk === 'High'
        ? 'CAUTION: Unverified or promotional claim detected. Never chase vertical spikes; require audited numbers and strict stop-loss / allocation discipline.'
        : manipulationRisk === 'Moderate'
          ? 'ADVISORY WARNING: Confirm binding financial impact in official quarterly filings before sizing any position.'
          : 'RISK REMINDER: Even verified fundamentals carry market cycle and drawdown risk. Never exceed your single-asset risk cap.';

  return {
    credibilityScore,
    verdict,
    manipulationRisk,
    redFlags,
    behindTheHeadlineSummary,
    verificationChecklist,
    investorWarning,
  };
}

interface AssetQualityMeta {
  moatScore: number;
  convictionTier: InvestmentOpportunity['convictionTier'];
  moatSummary: string;
  allocationCapPct: number;
  entryStrategy: string;
  mandatoryWarning: string;
  promoterIntegrityCheck: string;
}

const ASSET_QUALITY_CATALOG: Record<string, AssetQualityMeta> = {
  VOO: {
    moatScore: 95,
    convictionTier: 'Core Compounder',
    moatSummary:
      'Tracks 500 audited US market leaders at 0.03% expense ratio with 69+ years of ~10% historical nominal compounding.',
    allocationCapPct: 30,
    entryStrategy: 'Automated monthly DCA using recurring cashflow surplus.',
    mandatoryWarning:
      'WARNING: Subject to 18%–35% recession drawdowns; top-10 mega-cap tech weight increases index concentration risk.',
    promoterIntegrityCheck:
      'No single-promoter risk; regulated Vanguard fund structure with daily audited NAV transparency.',
  },
  NVDA: {
    moatScore: 91,
    convictionTier: 'Asymmetric Growth',
    moatSummary:
      'Dominant AI compute hardware + CUDA software ecosystem backed by high audited free cash flow and global hyperscaler demand.',
    allocationCapPct: 12,
    entryStrategy: 'Staggered 3-tranche accumulation on 8%–12% pullbacks.',
    mandatoryWarning:
      'WARNING: High valuation multiple & semiconductor cyclicality (42% volatility). Capex slowdowns can trigger 30%+ drawdowns.',
    promoterIntegrityCheck:
      'SEC-audited GAAP reporting with transparent Form 4 insider schedules; watch routine executive 10b5-1 sales.',
  },
  TSM: {
    moatScore: 90,
    convictionTier: 'Core Compounder',
    moatSummary:
      'Irreplaceable global leading-edge foundry (>60% global share) supplying AI, mobile, and automotive silicon worldwide.',
    allocationCapPct: 12,
    entryStrategy: 'Accumulate steadily on broad semiconductor sector dips.',
    mandatoryWarning:
      'WARNING: Geopolitical tail risk in Taiwan Strait and heavy capital expenditure cycles can compress near-term multiples.',
    promoterIntegrityCheck:
      'Monthly audited revenue disclosures published directly on TWSE/NYSE—among the highest reporting transparencies globally.',
  },
  ASML: {
    moatScore: 92,
    convictionTier: 'Core Compounder',
    moatSummary:
      'Global sole monopoly in Extreme Ultraviolet (EUV) lithography systems with EUR revenue diversification and high service annuity.',
    allocationCapPct: 10,
    entryStrategy: 'Build EUR-denominated core position via quarterly tranches.',
    mandatoryWarning:
      'WARNING: Export control restrictions and lumpy foundry order bookings can cause sudden 15%–25% quarterly swings.',
    promoterIntegrityCheck:
      'Strict Euronext Amsterdam & IFRS audit governance; institutional free float with zero promoter share pledging.',
  },
  BTC: {
    moatScore: 86,
    convictionTier: 'Asymmetric Growth',
    moatSummary:
      'Fixed 21M supply protocol since Jan 3, 2009 with global spot ETF liquidity and highest long-term asymmetric return since Day 1.',
    allocationCapPct: 15,
    entryStrategy: 'Strict multi-year DCA only; never use leverage or margin.',
    mandatoryWarning:
      'HIGH VOLATILITY WARNING: Historically experiences 50%–75% bear-market drawdowns. Only allocate capital you can hold 4+ years.',
    promoterIntegrityCheck:
      'Decentralized protocol with zero corporate promoter or CEO control; verify custody security and avoid high-yield lending scams.',
  },
  GLD: {
    moatScore: 87,
    convictionTier: 'Defensive Hedge',
    moatSummary:
      'Physically backed gold bullion reserve hedging fiat currency debasement, geopolitical shocks, and equity bear markets.',
    allocationCapPct: 12,
    entryStrategy: 'Maintain 8%–12% portfolio ballast and rebalance during stress.',
    mandatoryWarning:
      'WARNING: Produces zero cash yield or dividends; can underperform equities during rising real-interest-rate regimes.',
    promoterIntegrityCheck:
      'Audited London vault bar lists published daily; zero corporate earnings manipulation risk.',
  },
  MSFT: {
    moatScore: 93,
    convictionTier: 'Core Compounder',
    moatSummary:
      'AAA-rated balance sheet with enterprise cloud, productivity lock-in, and recurring subscription cash flows across global economies.',
    allocationCapPct: 12,
    entryStrategy: 'Core buy-and-hold accumulation alongside index ETFs.',
    mandatoryWarning:
      'WARNING: Elevated AI infrastructure capex could pressure short-term free cash flow margins if enterprise adoption lags.',
    promoterIntegrityCheck:
      'Audited SEC filings with strong institutional governance and consistent dividend + buyback capital return.',
  },
  ETH: {
    moatScore: 82,
    convictionTier: 'Asymmetric Growth',
    moatSummary:
      'Leading smart-contract settlement layer for stablecoins, tokenized treasuries, and institutional DeFi since July 2015.',
    allocationCapPct: 10,
    entryStrategy: 'Small satellite allocation paired with BTC core exposure.',
    mandatoryWarning:
      'HIGH VOLATILITY WARNING: Faces Layer-1/Layer-2 fee competition and 60%+ historical drawdowns; avoid unaudited yield protocols.',
    promoterIntegrityCheck:
      'Open-source protocol with public on-chain supply audits; beware fake airdrop or impersonator social links.',
  },
};

export function rankBestOpportunities(
  marketAssets: GlobalMarketAsset[],
  holdings: Holding[],
  strategyProfile: StrategyProfile,
  baseCurrency: CurrencyCode
): InvestmentOpportunity[] {
  const summary = computePortfolioSummary([], holdings, baseCurrency);
  const targets = STRATEGY_TARGETS[strategyProfile].weights;
  const totalInv = Math.max(1, summary.totalInvestments);

  const candidates: InvestmentOpportunity[] = [];

  for (const asset of marketAssets) {
    const meta = ASSET_QUALITY_CATALOG[asset.symbol];
    if (!meta) continue;

    const currentClassSlice = summary.byAssetClass.find(
      (c) => c.assetClass === asset.assetClass
    );
    const currentClassPct = currentClassSlice ? currentClassSlice.weightPct : 0;
    const targetClassPct = targets[asset.assetClass] ?? 0;
    const gapPct = targetClassPct - currentClassPct;

    const existingHolding = holdings.find((h) => h.symbol === asset.symbol);
    const existingWeightPct = existingHolding
      ? (convertCurrency(
          existingHolding.quantity * existingHolding.currentPrice,
          existingHolding.currency,
          baseCurrency
        ) /
          totalInv) *
        100
      : 0;

    // Bonus for filling an underweight strategy gap or introducing a fresh high-moat non-held leader
    let fitBonus = 0;
    let portfolioFit = '';

    if (gapPct >= 2) {
      fitBonus += 6;
      portfolioFit = `Closes your +${gapPct.toFixed(1)}% underweight gap in ${asset.assetClass.toUpperCase()} for the ${STRATEGY_TARGETS[strategyProfile].name} strategy.`;
    } else if (!existingHolding) {
      fitBonus += 4;
      portfolioFit = `Not yet held—adds high-governance ${asset.region} diversification and lowers single-stock concentration.`;
    } else if (existingWeightPct > meta.allocationCapPct) {
      fitBonus -= 8;
      portfolioFit = `Currently ${existingWeightPct.toFixed(1)}% of invested assets (above ${meta.allocationCapPct}% cap)—hold or trim before adding more.`;
    } else {
      fitBonus += 1;
      portfolioFit = `Complements your current ${existingWeightPct.toFixed(1)}% weight while staying inside the ${meta.allocationCapPct}% cap.`;
    }

    // Small dip-buy valuation bonus when quality asset pulls back slightly without collapsing
    const dipBonus = asset.change24h < 0 && asset.change24h > -6 ? 2 : 0;
    const opportunityScore = Math.max(
      55,
      Math.min(98, Math.round(meta.moatScore + fitBonus + dipBonus))
    );

    candidates.push({
      symbol: asset.symbol,
      name: asset.name,
      assetClass: asset.assetClass,
      region: asset.region,
      exchange: asset.exchange,
      currency: asset.currency,
      price: asset.price,
      change24h: asset.change24h,
      convictionTier: meta.convictionTier,
      opportunityScore,
      moatSummary: meta.moatSummary,
      portfolioFit,
      allocationCapPct: meta.allocationCapPct,
      entryStrategy: meta.entryStrategy,
      mandatoryWarning: meta.mandatoryWarning,
      promoterIntegrityCheck: meta.promoterIntegrityCheck,
    });
  }

  return candidates
    .sort((a, b) => b.opportunityScore - a.opportunityScore)
    .slice(0, 6);
}
