import type { GlobalMarketAsset } from '../types';

export type SentimentRange = '30D' | '90D' | '1Y';

export type CatalystImpact = 'bullish' | 'bearish' | 'warning';

export interface NewsCatalyst {
  headline: string;
  source: string;
  impact: CatalystImpact;
  summary: string;
  priceReactionPct: number;
}

export interface SentimentPricePoint {
  date: string; // YYYY-MM-DD
  timestamp: number;
  label: string;
  price: number;
  sentimentScore: number; // -100 to +100
  newsVolume: number; // 10 to 100
  catalyst?: NewsCatalyst;
}

export interface SentimentCorrelationSummary {
  correlationR: number; // Pearson r between sentiment and price level/movement (-1..+1)
  leadLagR: number; // Pearson r between sentiment[t-1] and return[t]
  regime: 'Strong Positive' | 'Moderate Positive' | 'Neutral / Decoupled' | 'Inverse / Contrarian';
  averageSentiment: number;
  latestSentiment: number;
  sentimentLabel: 'Bullish' | 'Constructive' | 'Neutral' | 'Cautious' | 'Bearish';
  periodReturnPct: number;
  divergenceStatus: 'Aligned' | 'Hype Ahead of Price' | 'Fear Capitulation';
  divergenceNote: string;
  catalystCount: number;
}

interface CatalystTemplate {
  progress: number; // 0..1 across window
  sentimentShift: number; // -65..+65
  priceImpulsePct: number; // -12..+14
  volumeSpike: number; // 65..100
  headline: string;
  source: string;
  impact: CatalystImpact;
  summary: string;
}

const ASSET_CATALYSTS: Record<string, CatalystTemplate[]> = {
  BTC: [
    {
      progress: 0.18,
      sentimentShift: 34,
      priceImpulsePct: 5.8,
      volumeSpike: 88,
      headline: 'Spot Bitcoin ETFs record $1.4B 5-day net institutional inflow',
      source: 'Bloomberg ETF Desk',
      impact: 'bullish',
      summary: 'Sustained primary-market creations absorbed spot sell liquidity across major exchanges.',
    },
    {
      progress: 0.44,
      sentimentShift: -38,
      priceImpulsePct: -6.1,
      volumeSpike: 92,
      headline: 'Macro rate repricing triggers $680M leveraged perpetual flush',
      source: 'Reuters Markets',
      impact: 'bearish',
      summary: 'Higher real yields sparked short-term de-risking before spot buyers stepped back in.',
    },
    {
      progress: 0.68,
      sentimentShift: 26,
      priceImpulsePct: 1.4,
      volumeSpike: 78,
      headline: 'Unverified social rumors claim imminent sovereign treasury allocation',
      source: 'Social Media / Unconfirmed',
      impact: 'warning',
      summary: 'Retail sentiment spiked far faster than confirmed on-chain custody inflows — monitor for fade.',
    },
    {
      progress: 0.88,
      sentimentShift: 41,
      priceImpulsePct: 7.4,
      volumeSpike: 95,
      headline: 'Exchange BTC reserves fall to 6-year low amid sovereign custody bids',
      source: 'Glassnode / CoinDesk',
      impact: 'bullish',
      summary: 'Verified cold-wallet withdrawals tightened liquid float and reinforced upward trend.',
    },
  ],
  ETH: [
    {
      progress: 0.2,
      sentimentShift: 28,
      priceImpulsePct: 4.5,
      volumeSpike: 82,
      headline: 'Layer-2 blob throughput hits new daily high as settlement fees stabilize',
      source: 'Ethereum Foundation / L2Beat',
      impact: 'bullish',
      summary: 'Rising rollup settlement demand improved validator fee burn expectations.',
    },
    {
      progress: 0.52,
      sentimentShift: -31,
      priceImpulsePct: -5.2,
      volumeSpike: 86,
      headline: 'ETF staking guidance delayed by securities regulator review',
      source: 'Financial Times',
      impact: 'bearish',
      summary: 'Delayed yield-enabled ETF approval cooled institutional positioning temporarily.',
    },
    {
      progress: 0.84,
      sentimentShift: 36,
      priceImpulsePct: 6.1,
      volumeSpike: 90,
      headline: 'Major asset managers expand tokenized Treasury funds on Ethereum',
      source: 'Wall Street Journal',
      impact: 'bullish',
      summary: 'Institutional RWA issuance drove verified inflows and positive developer sentiment.',
    },
  ],
  SOL: [
    {
      progress: 0.22,
      sentimentShift: 38,
      priceImpulsePct: 7.2,
      volumeSpike: 91,
      headline: 'Firedancer validator client clears mainnet stress benchmark',
      source: 'The Block',
      impact: 'bullish',
      summary: 'Client diversity milestone boosted institutional infrastructure confidence.',
    },
    {
      progress: 0.56,
      sentimentShift: -29,
      priceImpulsePct: -4.9,
      volumeSpike: 85,
      headline: 'High-velocity memecoin promoter churn sparks liquidity warning',
      source: 'On-Chain Forensics Desk',
      impact: 'warning',
      summary: 'Speculative retail volume cooled after insider wallet clusters took profits.',
    },
    {
      progress: 0.85,
      sentimentShift: 32,
      priceImpulsePct: 6.4,
      volumeSpike: 87,
      headline: 'Global payments network expands USDC settlement rails on Solana',
      source: 'Bloomberg',
      impact: 'bullish',
      summary: 'Real-world stablecoin throughput sustained spot demand.',
    },
  ],
  NVDA: [
    {
      progress: 0.19,
      sentimentShift: 44,
      priceImpulsePct: 6.8,
      volumeSpike: 96,
      headline: 'Data-center quarterly revenue beats consensus on hyperscaler capex',
      source: 'SEC 10-Q Filing / Reuters',
      impact: 'bullish',
      summary: 'Audited gross margins and multi-quarter backlog lifted institutional price targets.',
    },
    {
      progress: 0.49,
      sentimentShift: -35,
      priceImpulsePct: -5.4,
      volumeSpike: 93,
      headline: 'Updated semiconductor export licensing curbs weigh on regional sales outlook',
      source: 'Financial Times',
      impact: 'bearish',
      summary: 'Policy headlines triggered sharp sentiment pullback across AI hardware suppliers.',
    },
    {
      progress: 0.72,
      sentimentShift: 22,
      priceImpulsePct: 1.1,
      volumeSpike: 76,
      headline: 'Supply-chain blog rumors next-gen rack yields ahead of schedule',
      source: 'Unverified Trade Channel',
      impact: 'warning',
      summary: 'Channel chatter lifted retail call buying before official management confirmation.',
    },
    {
      progress: 0.89,
      sentimentShift: 39,
      priceImpulsePct: 5.9,
      volumeSpike: 94,
      headline: 'Cloud hyperscalers reaffirm $240B+ annual AI infrastructure spend',
      source: 'Earnings Call Transcripts',
      impact: 'bullish',
      summary: 'Confirmed customer capital budgets re-aligned price with improving sentiment.',
    },
  ],
  AAPL: [
    {
      progress: 0.24,
      sentimentShift: 26,
      priceImpulsePct: 3.1,
      volumeSpike: 80,
      headline: 'Services segment crosses 74% gross margin with $100B buyback update',
      source: 'SEC 10-Q Filing',
      impact: 'bullish',
      summary: 'Recurring ecosystem revenue cushioned cyclical hardware replacement swings.',
    },
    {
      progress: 0.58,
      sentimentShift: -24,
      priceImpulsePct: -2.8,
      volumeSpike: 84,
      headline: 'Supply-chain checks flag softer smartphone sell-through in Asia',
      source: 'Nikkei Asia',
      impact: 'bearish',
      summary: 'Near-term shipment revisions pulled sentiment into cautious territory.',
    },
    {
      progress: 0.86,
      sentimentShift: 29,
      priceImpulsePct: 3.6,
      volumeSpike: 83,
      headline: 'On-device AI upgrade cycle lifts pro-tier hardware mix',
      source: 'Bloomberg',
      impact: 'bullish',
      summary: 'Average selling price expansion restored positive analyst revisions.',
    },
  ],
  MSFT: [
    {
      progress: 0.21,
      sentimentShift: 31,
      priceImpulsePct: 3.9,
      volumeSpike: 85,
      headline: 'Azure cloud revenue accelerates 33% YoY with AI workloads contributing 12 pts',
      source: 'SEC 10-Q Filing',
      impact: 'bullish',
      summary: 'Enterprise Copilot seat expansion validated high-margin recurring growth.',
    },
    {
      progress: 0.55,
      sentimentShift: -19,
      priceImpulsePct: -2.1,
      volumeSpike: 77,
      headline: 'Elevated data-center depreciation outlook prompts short-term margin debate',
      source: 'Wall Street Journal',
      impact: 'bearish',
      summary: 'Investors weighed near-term capex intensity against long-term cloud ROI.',
    },
    {
      progress: 0.87,
      sentimentShift: 27,
      priceImpulsePct: 3.4,
      volumeSpike: 81,
      headline: 'Multi-year enterprise security & cloud contracts expand commercial RPO',
      source: 'Reuters',
      impact: 'bullish',
      summary: 'Remaining performance obligations hit a record high, lifting sentiment steadily.',
    },
  ],
  'RELIANCE.NS': [
    {
      progress: 0.23,
      sentimentShift: 29,
      priceImpulsePct: 3.8,
      volumeSpike: 84,
      headline: 'Jio telecom ARPU climbs 9% alongside retail store expansion',
      source: 'NSE Exchange Filing',
      impact: 'bullish',
      summary: 'Verified quarterly filing confirmed telecom tariff pass-through and margin lift.',
    },
    {
      progress: 0.54,
      sentimentShift: -22,
      priceImpulsePct: -2.9,
      volumeSpike: 79,
      headline: 'Refining GRM spreads soften on regional petrochemical oversupply',
      source: 'Economic Times / Bloomberg',
      impact: 'bearish',
      summary: 'O2C cyclical softness weighed on near-term institutional upgrades.',
    },
    {
      progress: 0.85,
      sentimentShift: 33,
      priceImpulsePct: 4.1,
      volumeSpike: 86,
      headline: 'New-energy solar gigafactory Phase-1 commissioning timeline confirmed',
      source: 'BSE / NSE Disclosure',
      impact: 'bullish',
      summary: 'Capital-allocation clarity and zero promoter pledge supported re-rating.',
    },
  ],
  'ASML.AS': [
    {
      progress: 0.25,
      sentimentShift: -28,
      priceImpulsePct: -4.4,
      volumeSpike: 89,
      headline: 'Foundry order-booking cadence shifts 1 quarter on customer fab timing',
      source: 'Euronext Disclosure',
      impact: 'bearish',
      summary: 'Quarterly bookings volatility drove an immediate sentiment dip despite full backlog.',
    },
    {
      progress: 0.62,
      sentimentShift: 34,
      priceImpulsePct: 5.1,
      volumeSpike: 90,
      headline: 'High-NA EUV lithography deliveries accepted by leading logic foundries',
      source: 'Reuters Europe',
      impact: 'bullish',
      summary: 'Monopoly lithography milestones restored strong institutional conviction.',
    },
    {
      progress: 0.88,
      sentimentShift: 26,
      priceImpulsePct: 3.3,
      volumeSpike: 82,
      headline: 'Annual gross-margin guidance reaffirmed with expanding service revenue',
      source: 'Financial Times',
      impact: 'bullish',
      summary: 'Installed-base upgrade revenue smoothed cyclical semiconductor headlines.',
    },
  ],
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function formatShortDate(date: Date, includeYear: boolean): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = months[date.getUTCMonth()];
  const d = date.getUTCDate();
  if (includeYear) {
    return `${m} ${String(date.getUTCFullYear()).slice(-2)}`;
  }
  return `${m} ${d}`;
}

function getDefaultCatalysts(asset: GlobalMarketAsset): CatalystTemplate[] {
  return [
    {
      progress: 0.22,
      sentimentShift: 26,
      priceImpulsePct: 3.2,
      volumeSpike: 82,
      headline: `${asset.symbol} institutional inflows accelerate on verified liquidity report`,
      source: 'Reuters / Exchange Filing',
      impact: 'bullish',
      summary: `Confirmed fund-flow disclosures boosted market confidence in ${asset.name}.`,
    },
    {
      progress: 0.54,
      sentimentShift: -27,
      priceImpulsePct: -3.5,
      volumeSpike: 85,
      headline: `Macro yield spike & sector rotation pressure ${asset.symbol} short-term multiples`,
      source: 'Bloomberg Markets',
      impact: 'bearish',
      summary: 'Broad cross-asset de-risking weighed on sentiment before value buyers emerged.',
    },
    {
      progress: 0.84,
      sentimentShift: 30,
      priceImpulsePct: 3.9,
      volumeSpike: 86,
      headline: `${asset.name} guidance & balance-sheet quality beat consensus estimates`,
      source: 'Audited Quarterly Filing',
      impact: 'bullish',
      summary: 'Fundamental cash-flow verification reinforced positive price-sentiment alignment.',
    },
  ];
}

export function buildAssetSentimentSeries(
  asset: GlobalMarketAsset,
  range: SentimentRange = '90D',
  referenceDateIso = '2026-11-23'
): SentimentPricePoint[] {
  const pointCount = range === '30D' ? 30 : range === '90D' ? 45 : 52;
  const stepDays = range === '30D' ? 1 : range === '90D' ? 2 : 7;
  const includeYear = range === '1Y';

  const rng = createRng(hashSeed(`${asset.symbol}:${range}:meridian-v1`));
  const templates = ASSET_CATALYSTS[asset.symbol] ?? getDefaultCatalysts(asset);

  // Map each catalyst to a distinct index in [2, pointCount - 2]
  const catalystByIndex = new Map<number, CatalystTemplate>();
  for (const tpl of templates) {
    const idx = Math.max(2, Math.min(pointCount - 2, Math.round(tpl.progress * (pointCount - 1))));
    catalystByIndex.set(idx, tpl);
  }

  // Daily volatility scale calibrated to asset volatility
  const volScale = Math.max(0.45, Math.min(2.6, asset.volatility / 32));
  const stepScale = Math.sqrt(stepDays);

  // Build raw sentiment & unanchored price path with realistic news-driven correlation
  const rawSentiment: number[] = [];
  const rawPrice: number[] = [];
  const rawNewsVol: number[] = [];

  let sentiment = (rng() - 0.45) * 28; // start near neutral
  let price = 100;

  for (let i = 0; i < pointCount; i++) {
    const catalyst = catalystByIndex.get(i);
    const wave = Math.sin((i / pointCount) * Math.PI * 2.8 + (hashSeed(asset.symbol) % 7)) * 12;
    const noise = (rng() - 0.5) * 18;

    // Mean-reverting sentiment dynamics + catalyst shock
    sentiment = sentiment * 0.72 + wave * 0.35 + noise;
    if (catalyst) {
      sentiment += catalyst.sentimentShift;
    }
    // Slight nudge on final point toward current 24h momentum
    if (i === pointCount - 1) {
      sentiment += asset.change24h * 4.5;
    }
    sentiment = Math.max(-95, Math.min(95, Math.round(sentiment)));

    // Price reacts to lagged/contemporaneous sentiment + idiosyncratic noise
    const prevSent = i > 0 ? rawSentiment[i - 1] : sentiment;
    const sentimentReturnPct =
      (sentiment * 0.036 + prevSent * 0.018) * volScale * (stepScale * 0.62);
    const randomReturnPct = (rng() - 0.5) * 1.45 * volScale * (stepScale * 0.55);
    const catalystImpulse = catalyst ? catalyst.priceImpulsePct * (range === '30D' ? 0.75 : 1) : 0;

    const totalReturnPct = sentimentReturnPct + randomReturnPct + catalystImpulse;
    if (i > 0) {
      price = Math.max(10, price * (1 + totalReturnPct / 100));
    }

    const baseVol = 22 + Math.round(Math.abs(sentiment) * 0.38 + rng() * 18);
    const newsVol = catalyst
      ? catalyst.volumeSpike
      : Math.max(12, Math.min(82, baseVol));

    rawSentiment.push(sentiment);
    rawPrice.push(price);
    rawNewsVol.push(newsVol);
  }

  // Anchor final price exactly to live asset.price so it matches Markets table
  const anchorFactor = rawPrice[pointCount - 1] > 0 ? asset.price / rawPrice[pointCount - 1] : 1;
  const endDate = new Date(`${referenceDateIso}T00:00:00Z`);

  const points: SentimentPricePoint[] = [];
  for (let i = 0; i < pointCount; i++) {
    const daysAgo = (pointCount - 1 - i) * stepDays;
    const dt = new Date(endDate.getTime() - daysAgo * 86_400_000);
    const dateIso = dt.toISOString().slice(0, 10);
    const anchoredPrice = Number((rawPrice[i] * anchorFactor).toFixed(asset.price < 10 ? 4 : 2));
    const tpl = catalystByIndex.get(i);

    let catalyst: NewsCatalyst | undefined;
    if (tpl) {
      const prevPrice = i > 0 ? rawPrice[i - 1] * anchorFactor : anchoredPrice;
      const reactionPct = prevPrice > 0 ? Number((((anchoredPrice - prevPrice) / prevPrice) * 100).toFixed(2)) : tpl.priceImpulsePct;
      catalyst = {
        headline: tpl.headline,
        source: tpl.source,
        impact: tpl.impact,
        summary: tpl.summary,
        priceReactionPct: reactionPct,
      };
    }

    points.push({
      date: dateIso,
      timestamp: dt.getTime(),
      label: formatShortDate(dt, includeYear),
      price: anchoredPrice,
      sentimentScore: rawSentiment[i],
      newsVolume: rawNewsVol[i],
      catalyst,
    });
  }

  return points;
}

export function computePearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return 0;
  const r = num / denom;
  return Number(Math.max(-1, Math.min(1, r)).toFixed(2));
}

export function getSentimentLabel(score: number): SentimentCorrelationSummary['sentimentLabel'] {
  if (score >= 40) return 'Bullish';
  if (score >= 15) return 'Constructive';
  if (score > -15) return 'Neutral';
  if (score > -40) return 'Cautious';
  return 'Bearish';
}

export function summarizeSentimentCorrelation(
  series: SentimentPricePoint[]
): SentimentCorrelationSummary {
  if (series.length < 2) {
    return {
      correlationR: 0,
      leadLagR: 0,
      regime: 'Neutral / Decoupled',
      averageSentiment: 0,
      latestSentiment: 0,
      sentimentLabel: 'Neutral',
      periodReturnPct: 0,
      divergenceStatus: 'Aligned',
      divergenceNote: 'Insufficient data points to compute sentiment-price correlation.',
      catalystCount: 0,
    };
  }

  // Contemporaneous correlation between daily sentiment and daily % price change
  const dailyReturns: number[] = [];
  const sameDaySent: number[] = [];
  const laggedSent: number[] = [];
  for (let i = 1; i < series.length; i++) {
    const prev = series[i - 1].price;
    const ret = prev > 0 ? ((series[i].price - prev) / prev) * 100 : 0;
    dailyReturns.push(ret);
    sameDaySent.push(series[i].sentimentScore);
    laggedSent.push(series[i - 1].sentimentScore);
  }

  const correlationR = computePearsonCorrelation(sameDaySent, dailyReturns);
  const leadLagR = computePearsonCorrelation(laggedSent, dailyReturns);

  let regime: SentimentCorrelationSummary['regime'] = 'Neutral / Decoupled';
  if (correlationR >= 0.55) regime = 'Strong Positive';
  else if (correlationR >= 0.25) regime = 'Moderate Positive';
  else if (correlationR <= -0.25) regime = 'Inverse / Contrarian';

  const avgSent = Math.round(
    series.reduce((sum, p) => sum + p.sentimentScore, 0) / series.length
  );
  const latest = series[series.length - 1];
  const first = series[0];
  const periodReturnPct =
    first.price > 0
      ? Number((((latest.price - first.price) / first.price) * 100).toFixed(2))
      : 0;

  // Detect recent divergence over the last 5 points
  const recentWindow = series.slice(-5);
  const recentSentAvg =
    recentWindow.reduce((sum, p) => sum + p.sentimentScore, 0) / recentWindow.length;
  const recentPriceRet =
    recentWindow[0].price > 0
      ? ((recentWindow[recentWindow.length - 1].price - recentWindow[0].price) /
          recentWindow[0].price) *
        100
      : 0;

  let divergenceStatus: SentimentCorrelationSummary['divergenceStatus'] = 'Aligned';
  let divergenceNote =
    'News sentiment and price action are tracking in alignment; verify major catalysts against primary filings.';

  if (recentSentAvg >= 35 && recentPriceRet <= 0.5) {
    divergenceStatus = 'Hype Ahead of Price';
    divergenceNote =
      'Warning: Bullish headline velocity is outrunning price follow-through. Watch for promoter hype or distribution before chasing.';
  } else if (recentSentAvg <= -30 && recentPriceRet >= -0.5) {
    divergenceStatus = 'Fear Capitulation';
    divergenceNote =
      'Bearish headlines persist while price is stabilizing — historically a contrarian accumulation watch zone if fundamentals hold.';
  }

  const catalystCount = series.filter((p) => Boolean(p.catalyst)).length;

  return {
    correlationR,
    leadLagR,
    regime,
    averageSentiment: avgSent,
    latestSentiment: latest.sentimentScore,
    sentimentLabel: getSentimentLabel(latest.sentimentScore),
    periodReturnPct,
    divergenceStatus,
    divergenceNote,
    catalystCount,
  };
}
