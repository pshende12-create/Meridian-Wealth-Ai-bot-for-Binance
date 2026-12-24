import type { CountryCode } from '../types.ts';
import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from './referral.ts';

export const BINANCE_AIRDROP_PORTAL_URL_IN = 'https://www.binance.com/en-IN/airdrop';
export const BINANCE_AIRDROP_PORTAL_URL_GLOBAL = 'https://www.binance.com/en/airdrop';

export const BINANCE_REWARDS_HUB_URL_IN = 'https://www.binance.com/en-IN/rewards-hub';
export const BINANCE_REWARDS_HUB_URL_GLOBAL = 'https://www.binance.com/en/rewards-hub';
export const BINANCE_LEARN_AND_EARN_URL = 'https://academy.binance.com/en/learn-and-earn';

export const BINANCE_ANNOUNCEMENT_DETAIL_BASE_IN =
  'https://www.binance.com/en-IN/support/announcement/detail/';
export const BINANCE_ANNOUNCEMENT_DETAIL_BASE_GLOBAL =
  'https://www.binance.com/en/support/announcement/detail/';

export type BinanceAirdropCategory = 'airdrop' | 'competition' | 'earn' | 'campaign';
export type BinanceAirdropStatus = 'upcoming' | 'ongoing' | 'recent';

export interface RawBinanceCmsArticle {
  id?: number;
  code?: string;
  title?: string;
  releaseDate?: number;
  catalogId?: number;
  catalogName?: string;
}

export interface BinanceAirdropCampaign {
  id: string;
  code: string;
  title: string;
  category: BinanceAirdropCategory;
  categoryLabel: string;
  status: BinanceAirdropStatus;
  releaseDateMs: number;
  releaseDateIso: string;
  eventDateIso: string | null;
  rewardHighlight: string | null;
  sourceCatalog: string;
  articleUrlIn: string;
  articleUrlGlobal: string;
}

export interface BinanceAirdropPortalResolution {
  url: string;
  locale: 'en-IN' | 'en';
  regionLabel: string;
  isIndia: boolean;
}

const EXCLUDE_TITLE_PATTERNS = [
  /\bdelist(?:ing)?\b/i,
  /\bremoval of\b/i,
  /\bmaintenance\b/i,
  /\bscheduled upgrade\b/i,
  /\bdiscontinue support\b/i,
  /\bcease support\b/i,
  /\bceased support\b/i,
  /\btick size\b/i,
  /\bmargin tiers?\b/i,
  /\bpostponed\b/i,
  /\bcash dividend distribution\b/i,
  /\bcapital gains distribution\b/i,
  /\bbstocks\b/i,
  /\bdelivery contracts?\b/i,
  /\blast price protected\b/i,
  /\bimportant:\s*transactions with certain\b/i,
  /\bgolf experience\b/i,
  /\blite loan\b/i,
  /\bborrow simply\b/i,
];

const INCLUDE_AIRDROP_PATTERNS = [
  /\bairdrops?\b/i,
  /\bhodler\b/i,
  /\blaunchpool\b/i,
  /\bmegadrop\b/i,
  /\blaunchpad\b/i,
];

const INCLUDE_COMPETITION_PATTERNS = [
  /\btrading competition\b/i,
  /\btrading tournament\b/i,
  /\balpha trading\b/i,
  /\bbell rush\b/i,
];

const INCLUDE_EARN_PATTERNS = [
  /\byield arena\b/i,
  /\blocked products?\b/i,
  /\bsimple earn\b/i,
  /\bbase apr\b/i,
  /\bapr rewards?\b/i,
];

const INCLUDE_CAMPAIGN_PATTERNS = [
  /\bprize pool\b/i,
  /\brewards?\b/i,
  /\bmystery box(?:es)?\b/i,
  /\bstarter pack\b/i,
  /\bword of the day\b/i,
  /\btoken vouchers?\b/i,
  /\bgift box(?:es)?\b/i,
  /\bshare\s+[\d.,$]+\s*(?:k|m|million|usdt|usdc|bnb|[a-z]{2,8})/i,
];

const CATEGORY_LABELS: Record<BinanceAirdropCategory, string> = {
  airdrop: 'Airdrop & Launch',
  competition: 'Trading Reward',
  earn: 'Earn & Yield',
  campaign: 'Bonus Campaign',
};

const MAX_RECENT_AGE_MS = 45 * 24 * 60 * 60 * 1000;
const ONGOING_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Resolves the official Binance Airdrop Portal URL by country.
 * Uses the India-specific link (`en-IN/airdrop`) for India users and
 * the global English portal (`en/airdrop`) for all other regions.
 */
export function resolveBinanceAirdropPortalUrl(
  country?: CountryCode | string | null
): BinanceAirdropPortalResolution {
  const normalized = String(country || '').trim().toUpperCase();
  if (normalized === 'IN' || normalized === 'INDIA' || normalized === 'EN-IN') {
    return {
      url: BINANCE_AIRDROP_PORTAL_URL_IN,
      locale: 'en-IN',
      regionLabel: 'India',
      isIndia: true,
    };
  }
  return {
    url: BINANCE_AIRDROP_PORTAL_URL_GLOBAL,
    locale: 'en',
    regionLabel: 'Global',
    isIndia: false,
  };
}

/**
 * Builds the localized official Binance announcement detail URL for an article code.
 */
export function resolveBinanceAnnouncementUrl(
  articleCode: string,
  country?: CountryCode | string | null
): string {
  const cleanCode = String(articleCode || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const portal = resolveBinanceAirdropPortalUrl(country);
  if (!cleanCode) return portal.url;
  const base = portal.isIndia
    ? BINANCE_ANNOUNCEMENT_DETAIL_BASE_IN
    : BINANCE_ANNOUNCEMENT_DETAIL_BASE_GLOBAL;
  return `${base}${cleanCode}`;
}

/**
 * Extracts a real, explicitly stated reward phrase from a Binance announcement title.
 * Returns null if no concrete reward figure appears in the title (never fabricates rewards).
 */
export function extractRewardHighlightFromTitle(title: string): string | null {
  const text = String(title || '').trim();
  if (!text) return null;

  const patterns: RegExp[] = [
    /\$[\d.,]+\s*(?:[KMB]|Million|Billion)?(?:\s+Worth\s+of\s+Rewards)?/i,
    /(?:Up to\s+)?[\d.,]+\s*(?:Million|Billion|K|M)?\s*(?:USDT|USDC|BNB|FDUSD|MON|KITE|LAYER|AVNT|SHELL|BTC|ETH)\b/i,
    /Up to\s+\d+(?:\.\d+)?x\s+the\s+Base\s+APR/i,
    /Up to\s+\d+(?:\.\d+)?%\s+APR/i,
  ];

  for (const rx of patterns) {
    const m = text.match(rx);
    if (m && m[0]) {
      return m[0].replace(/\s+/g, ' ').trim();
    }
  }
  return null;
}

/**
 * Extracts an explicit ISO date (YYYY-MM-DD) from an announcement title if present.
 */
export function extractEventDateFromTitle(title: string): number | null {
  const m = String(title || '').match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T00:00:00.000Z`;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : null;
}

/**
 * Classifies an official Binance CMS announcement into an Airdrop / Reward campaign.
 * Returns null for irrelevant notices (delistings, maintenance, dividends) or stale entries (>45d).
 */
export function classifyBinanceCampaign(
  raw: RawBinanceCmsArticle,
  nowMs: number = Date.now()
): BinanceAirdropCampaign | null {
  const code = String(raw.code || '').trim();
  const title = String(raw.title || '').replace(/\s+/g, ' ').trim();
  const releaseDateMs = Number(raw.releaseDate || 0);

  if (!code || !title || !Number.isFinite(releaseDateMs) || releaseDateMs <= 0) {
    return null;
  }

  // Exclude unrelated operational/delisting notices
  if (EXCLUDE_TITLE_PATTERNS.some((rx) => rx.test(title))) {
    return null;
  }

  // Skip stale announcements older than 45 days so 2025 airdrops never look live
  const ageMs = nowMs - releaseDateMs;
  if (ageMs > MAX_RECENT_AGE_MS) {
    return null;
  }

  let category: BinanceAirdropCategory | null = null;
  if (INCLUDE_AIRDROP_PATTERNS.some((rx) => rx.test(title))) {
    category = 'airdrop';
  } else if (INCLUDE_COMPETITION_PATTERNS.some((rx) => rx.test(title))) {
    category = 'competition';
  } else if (INCLUDE_EARN_PATTERNS.some((rx) => rx.test(title))) {
    category = 'earn';
  } else if (INCLUDE_CAMPAIGN_PATTERNS.some((rx) => rx.test(title))) {
    category = 'campaign';
  }

  if (!category) return null;

  const eventDateMs = extractEventDateFromTitle(title);
  const startOfTodayUtc = new Date(nowMs);
  startOfTodayUtc.setUTCHours(0, 0, 0, 0);
  const todayUtcMs = startOfTodayUtc.getTime();

  let status: BinanceAirdropStatus;
  if (
    (eventDateMs !== null && eventDateMs > todayUtcMs + 24 * 60 * 60 * 1000) ||
    releaseDateMs > nowMs + 60 * 60 * 1000 ||
    /\bupcoming\b|\bwill launch\b|\bcoming soon\b/i.test(title)
  ) {
    status = 'upcoming';
  } else if (ageMs <= ONGOING_WINDOW_MS) {
    status = 'ongoing';
  } else {
    status = 'recent';
  }

  const catalogLabel = String(raw.catalogName || '').trim();
  const sourceCatalog =
    catalogLabel ||
    (raw.catalogId === 128
      ? 'Crypto Airdrop'
      : raw.catalogId === 93
        ? 'Latest Activities'
        : raw.catalogId === 49
          ? 'Latest Binance News'
          : 'Binance Official');

  return {
    id: String(raw.id ?? code),
    code,
    title,
    category,
    categoryLabel: CATEGORY_LABELS[category],
    status,
    releaseDateMs,
    releaseDateIso: new Date(releaseDateMs).toISOString(),
    eventDateIso: eventDateMs ? new Date(eventDateMs).toISOString().slice(0, 10) : null,
    rewardHighlight: extractRewardHighlightFromTitle(title),
    sourceCatalog,
    articleUrlIn: `${BINANCE_ANNOUNCEMENT_DETAIL_BASE_IN}${encodeURIComponent(code)}`,
    articleUrlGlobal: `${BINANCE_ANNOUNCEMENT_DETAIL_BASE_GLOBAL}${encodeURIComponent(code)}`,
  };
}

const STATUS_SORT_RANK: Record<BinanceAirdropStatus, number> = {
  upcoming: 0,
  ongoing: 1,
  recent: 2,
};

/**
 * Filters, deduplicates, classifies, and sorts raw Binance CMS announcements.
 */
export function parseBinanceCmsAnnouncementsToCampaigns(
  rawArticles: RawBinanceCmsArticle[],
  nowMs: number = Date.now(),
  maxItems = 18
): BinanceAirdropCampaign[] {
  const byCode = new Map<string, BinanceAirdropCampaign>();

  for (const raw of rawArticles) {
    const parsed = classifyBinanceCampaign(raw, nowMs);
    if (!parsed) continue;
    if (!byCode.has(parsed.code)) {
      byCode.set(parsed.code, parsed);
    }
  }

  return Array.from(byCode.values())
    .sort((a, b) => {
      const rankDiff = STATUS_SORT_RANK[a.status] - STATUS_SORT_RANK[b.status];
      if (rankDiff !== 0) return rankDiff;
      return b.releaseDateMs - a.releaseDateMs;
    })
    .slice(0, Math.max(1, maxItems));
}

export interface AirdropShareMessageInput {
  lang?: 'hi' | 'en';
  country?: CountryCode | string | null;
  referralUrl?: string;
  referralCode?: string;
  featuredCampaignTitle?: string | null;
}

/**
 * Builds a ready-to-share motivational invite message that drives new users to
 * create their Binance account via the owner's referral link FIRST, then open
 * the country-appropriate Binance Airdrop Portal (`en-IN` for India, `en` globally).
 */
export function buildAirdropReferralShareMessage(input: AirdropShareMessageInput): string {
  const lang = input.lang === 'en' ? 'en' : 'hi';
  const portal = resolveBinanceAirdropPortalUrl(input.country);
  const referralUrl = (input.referralUrl || BINANCE_REFERRAL_LINK).trim();
  const referralCode = (input.referralCode || BINANCE_REFERRAL_CODE).trim();
  const featured = String(input.featuredCampaignTitle || '').trim();

  if (lang === 'en') {
    const lines = [
      `Don't miss live Binance Airdrops & Token Reward Campaigns${portal.isIndia ? ' (India)' : ''}!`,
    ];
    if (featured) {
      lines.push('', `Featured now: ${featured}`);
    }
    lines.push(
      '',
      'How to participate in 3 simple steps:',
      `1) Create your new Binance account via my referral link: ${referralUrl}`,
      `   Referral Code: ${referralCode}`,
      '2) Complete quick KYC verification (2-5 mins).',
      `3) Open the official Binance Airdrop Portal (${portal.regionLabel}): ${portal.url}`,
      '',
      'Tip: Always verify official eligibility & campaign rules on Binance. Free to register — start early!'
    );
    return lines.join('\n');
  }

  const lines = [
    `Binance ke Upcoming & Ongoing Airdrops miss mat karo${portal.isIndia ? ' (India Users)' : ''}!`,
  ];
  if (featured) {
    lines.push('', `Abhi LIVE: ${featured}`);
  }
  lines.push(
    '',
    'Airdrop me participate karne ke 3 easy steps:',
    `1) Mere referral link se apna NAYA Binance account banayein: ${referralUrl}`,
    `   Referral Code: ${referralCode}`,
    '2) Apna KYC verification complete karein (2-5 min).',
    `3) Official Binance Airdrop Page (${portal.regionLabel}) khol kar ongoing & upcoming rewards check karein: ${portal.url}`,
    '',
    'Account free me banta hai — sahi time par register karke rewards ke liye eligible rahein!'
  );
  return lines.join('\n');
}

export type LaunchCampaignRegionScope = 'ALL' | 'IN' | 'GLOBAL';

export interface CustomLaunchCampaignOverride {
  enabled: boolean;
  title: string;
  referralUrl: string;
  referralCode: string;
  rewardNote: string;
  regionScope: LaunchCampaignRegionScope;
  expiresDateIso: string | null;
  updatedAtIso: string;
  updatedBy?: string;
}

/**
 * Resolves the localized Binance Rewards Hub URL for India vs Global users.
 */
export function resolveBinanceRewardsHubUrl(country?: CountryCode | string | null): string {
  return resolveBinanceAirdropPortalUrl(country).isIndia
    ? BINANCE_REWARDS_HUB_URL_IN
    : BINANCE_REWARDS_HUB_URL_GLOBAL;
}

/**
 * Strictly allows only official HTTPS Binance URLs (`binance.com` or `*.binance.com`)
 * to prevent phishing or unsafe javascript: / data: links.
 */
export function isValidBinanceHttpsUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (trimmed.length < 12 || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'binance.com' || host.endsWith('.binance.com');
  } catch {
    return false;
  }
}

export interface SanitizeCustomCampaignResult {
  valid: boolean;
  error?: string;
  campaign?: CustomLaunchCampaignOverride;
}

/**
 * Validates and sanitizes an owner-submitted custom Binance launch campaign link.
 */
export function sanitizeCustomLaunchCampaign(
  raw: Partial<CustomLaunchCampaignOverride> | null | undefined,
  updatedBy?: string
): SanitizeCustomCampaignResult {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Campaign details are required.' };
  }

  const title = String(raw.title || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const referralUrl = String(raw.referralUrl || '').trim().slice(0, 500);
  const referralCode = String(raw.referralCode || '').trim().slice(0, 48);
  const rewardNote = String(raw.rewardNote || '').replace(/\s+/g, ' ').trim().slice(0, 120);

  if (title.length < 3) {
    return { valid: false, error: 'Enter a short campaign title (at least 3 characters).' };
  }
  if (!isValidBinanceHttpsUrl(referralUrl)) {
    return {
      valid: false,
      error: 'Campaign URL must be a valid https://www.binance.com/... link.',
    };
  }
  if (referralCode.length < 2) {
    return { valid: false, error: 'Enter your Binance referral code for this campaign.' };
  }

  const rawScope = String(raw.regionScope || 'ALL').trim().toUpperCase();
  const regionScope: LaunchCampaignRegionScope =
    rawScope === 'IN' || rawScope === 'GLOBAL' ? rawScope : 'ALL';

  let expiresDateIso: string | null = null;
  const rawExpiry = String(raw.expiresDateIso || '').trim();
  if (rawExpiry) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawExpiry)) {
      return { valid: false, error: 'Expiry date must use YYYY-MM-DD format.' };
    }
    const parsedTs = Date.parse(`${rawExpiry}T23:59:59.999Z`);
    if (!Number.isFinite(parsedTs)) {
      return { valid: false, error: 'Invalid expiry date.' };
    }
    expiresDateIso = rawExpiry;
  }

  return {
    valid: true,
    campaign: {
      enabled: raw.enabled !== false,
      title,
      referralUrl,
      referralCode,
      rewardNote,
      regionScope,
      expiresDateIso,
      updatedAtIso: new Date().toISOString(),
      ...(updatedBy ? { updatedBy: updatedBy.slice(0, 160) } : {}),
    },
  };
}

export interface EffectiveBinanceOffer {
  url: string;
  code: string;
  label: string;
  rewardNote: string;
  isCustomLaunchCampaign: boolean;
  expiresDateIso: string | null;
}

/**
 * Picks the highest-priority active referral link for the user's region:
 *   1. Owner's custom Binance launch campaign (if enabled, region matches, not expired)
 *   2. Default active onboarding offer (December Tournament -> permanent Refer2Earn)
 */
export function resolveEffectiveBinanceReferralOffer(input: {
  customCampaign?: CustomLaunchCampaignOverride | null;
  country?: CountryCode | string | null;
  nowMs?: number;
  defaultUrl: string;
  defaultCode: string;
  defaultLabel: string;
}): EffectiveBinanceOffer {
  const nowMs = input.nowMs ?? Date.now();
  const custom = input.customCampaign;
  const isIndia = resolveBinanceAirdropPortalUrl(input.country).isIndia;

  if (custom && custom.enabled && isValidBinanceHttpsUrl(custom.referralUrl)) {
    const regionMatches =
      custom.regionScope === 'ALL' ||
      (custom.regionScope === 'IN' && isIndia) ||
      (custom.regionScope === 'GLOBAL' && !isIndia);

    const notExpired =
      !custom.expiresDateIso ||
      Date.parse(`${custom.expiresDateIso}T23:59:59.999Z`) >= nowMs;

    if (regionMatches && notExpired) {
      return {
        url: custom.referralUrl,
        code: custom.referralCode,
        label: custom.title,
        rewardNote: custom.rewardNote,
        isCustomLaunchCampaign: true,
        expiresDateIso: custom.expiresDateIso,
      };
    }
  }

  return {
    url: input.defaultUrl,
    code: input.defaultCode,
    label: input.defaultLabel,
    rewardNote: '',
    isCustomLaunchCampaign: false,
    expiresDateIso: null,
  };
}

export interface BinanceSquarePostInput {
  lang?: 'hi' | 'en';
  country?: CountryCode | string | null;
  referralUrl?: string;
  referralCode?: string;
  featuredCampaignTitle?: string | null;
  campaignRewardHighlight?: string | null;
}

/**
 * Generates an honest, engagement-ready Binance Square (Write2Earn) / social launch post
 * featuring live campaign context, onboarding steps, referral code, and compliance note.
 */
export function buildBinanceSquarePost(input: BinanceSquarePostInput): string {
  const lang = input.lang === 'en' ? 'en' : 'hi';
  const portal = resolveBinanceAirdropPortalUrl(input.country);
  const referralUrl = (input.referralUrl || BINANCE_REFERRAL_LINK).trim();
  const referralCode = (input.referralCode || BINANCE_REFERRAL_CODE).trim();
  const featured = String(input.featuredCampaignTitle || '').trim();
  const reward = String(input.campaignRewardHighlight || '').trim();

  if (lang === 'en') {
    const lines = [
      featured
        ? `Live on Binance right now: ${featured}${reward ? ` (${reward})` : ''}`
        : `New to Binance? Here is the cleanest checklist to catch Airdrops & Rewards${portal.isIndia ? ' in India' : ''}:`,
      '',
      'Before jumping into any airdrop or Launchpool, make sure these 4 basics are done:',
      `1. Open a verified Binance account (Referral Code: ${referralCode})`,
      `   Link: ${referralUrl}`,
      '2. Complete KYC verification so your account qualifies for reward pools.',
      '3. Check Rewards Hub & Learn & Earn for starter vouchers before your first Spot trade.',
      `4. Bookmark the official Airdrop Portal: ${portal.url}`,
      '',
      'Always verify official eligibility, dates, and region terms directly on Binance. Not financial advice — crypto rewards are not guaranteed.',
      '',
      `#Binance #Airdrop #CryptoRewards #LearnAndEarn${portal.isIndia ? ' #BinanceIndia' : ''}`,
    ];
    return lines.join('\n');
  }

  const lines = [
    featured
      ? `Binance par abhi LIVE: ${featured}${reward ? ` (${reward})` : ''}`
      : `Binance par naye ho? Airdrops & Rewards miss na karne ke liye yeh 4 simple steps follow karein${portal.isIndia ? ' (India)' : ''}:`,
    '',
    `1. Free Binance account create karein (Referral Code: ${referralCode})`,
    `   Link: ${referralUrl}`,
    '2. KYC complete karein — official rewards & Launchpool ke liye zaroori hai.',
    '3. First trade se pehle Rewards Hub aur Learn & Earn vouchers zaroor check karein.',
    `4. Official Airdrop Portal (${portal.regionLabel}): ${portal.url}`,
    '',
    'Campaign dates, region rules aur eligibility hamesha Binance par verify karein. Yeh financial advice nahi hai; rewards guaranteed nahi hain.',
    '',
    `#Binance #CryptoAirdrop #LearnAndEarn #CryptoRewards${portal.isIndia ? ' #BinanceIndia' : ''}`,
  ];
  return lines.join('\n');
}

export interface AutoPromoDetectionResult {
  shouldSeedSilently: boolean;
  newCampaigns: BinanceAirdropCampaign[];
  nextSeenCodes: string[];
}

/**
 * Identifies genuinely new Upcoming/Ongoing Binance campaigns for automatic promotion.
 * - On first run (`seenCodes.length === 0`), silently seeds all current codes to prevent
 *   spamming users/channels with old existing announcements.
 * - Caps alerts per cycle (`maxPerCycle`) and retains at most 300 seen codes.
 */
export function findNewUnseenCampaigns(
  campaigns: BinanceAirdropCampaign[],
  seenCodes: string[],
  maxPerCycle = 2
): AutoPromoDetectionResult {
  const seenSet = new Set(seenCodes.filter(Boolean));
  const allCurrentCodes = campaigns.map((c) => c.code).filter(Boolean);

  if (seenSet.size === 0) {
    return {
      shouldSeedSilently: true,
      newCampaigns: [],
      nextSeenCodes: Array.from(new Set(allCurrentCodes)).slice(-300),
    };
  }

  const fresh = campaigns
    .filter(
      (c) =>
        (c.status === 'upcoming' || c.status === 'ongoing') &&
        Boolean(c.code) &&
        !seenSet.has(c.code)
    )
    .slice(0, Math.max(1, maxPerCycle));

  for (const code of allCurrentCodes) {
    seenSet.add(code);
  }

  return {
    shouldSeedSilently: false,
    newCampaigns: fresh,
    nextSeenCodes: Array.from(seenSet).slice(-300),
  };
}

/**
 * Formats a concise, spam-free Telegram Channel announcement for a newly detected
 * Binance airdrop/reward campaign containing BOTH the owner's referral signup link
 * and the official India + Global airdrop portal links.
 */
export function buildTelegramChannelPromoMessage(input: {
  campaign: BinanceAirdropCampaign;
  referralUrl: string;
  referralCode: string;
}): string {
  const { campaign, referralUrl, referralCode } = input;
  const statusTag = campaign.status === 'upcoming' ? 'UPCOMING' : 'LIVE NOW';
  const lines = [
    `${statusTag}: ${campaign.categoryLabel}`,
    campaign.title,
  ];
  if (campaign.rewardHighlight) {
    lines.push(`Reward Pool: ${campaign.rewardHighlight}`);
  }
  lines.push(
    '',
    'Participate in 3 steps:',
    `1) Create new Binance account: ${referralUrl}`,
    `   Referral Code: ${referralCode}`,
    '2) Complete KYC & check Rewards Hub',
    `3) India Airdrop Page: ${BINANCE_AIRDROP_PORTAL_URL_IN}`,
    `   Global Airdrop Page: ${BINANCE_AIRDROP_PORTAL_URL_GLOBAL}`,
    '',
    `Official Details: ${campaign.articleUrlIn}`,
    'Note: Eligibility depends on Binance KYC & region rules. Rewards are not guaranteed.'
  );
  return lines.join('\n');
}
