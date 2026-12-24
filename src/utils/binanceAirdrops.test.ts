import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BINANCE_AIRDROP_PORTAL_URL_GLOBAL,
  BINANCE_AIRDROP_PORTAL_URL_IN,
  BINANCE_REWARDS_HUB_URL_GLOBAL,
  BINANCE_REWARDS_HUB_URL_IN,
  buildAirdropReferralShareMessage,
  buildBinanceSquarePost,
  buildTelegramChannelPromoMessage,
  classifyBinanceCampaign,
  extractRewardHighlightFromTitle,
  findNewUnseenCampaigns,
  isValidBinanceHttpsUrl,
  parseBinanceCmsAnnouncementsToCampaigns,
  resolveBinanceAnnouncementUrl,
  resolveBinanceAirdropPortalUrl,
  resolveBinanceRewardsHubUrl,
  resolveEffectiveBinanceReferralOffer,
  sanitizeCustomLaunchCampaign,
} from './binanceAirdrops';

test('resolveBinanceAirdropPortalUrl routes India to en-IN/airdrop and others to en/airdrop', () => {
  const india = resolveBinanceAirdropPortalUrl('IN');
  assert.equal(india.url, BINANCE_AIRDROP_PORTAL_URL_IN);
  assert.equal(india.url, 'https://www.binance.com/en-IN/airdrop');
  assert.equal(india.isIndia, true);
  assert.equal(india.locale, 'en-IN');

  for (const code of ['GLOBAL', 'US', 'GB', 'EU', 'JP', 'CH', undefined, null]) {
    const res = resolveBinanceAirdropPortalUrl(code);
    assert.equal(res.url, BINANCE_AIRDROP_PORTAL_URL_GLOBAL);
    assert.equal(res.isIndia, false);
    assert.equal(res.locale, 'en');
  }
});

test('resolveBinanceAnnouncementUrl uses localized base URL', () => {
  assert.equal(
    resolveBinanceAnnouncementUrl('abc123def', 'IN'),
    'https://www.binance.com/en-IN/support/announcement/detail/abc123def'
  );
  assert.equal(
    resolveBinanceAnnouncementUrl('abc123def', 'US'),
    'https://www.binance.com/en/support/announcement/detail/abc123def'
  );
  assert.equal(resolveBinanceAnnouncementUrl('', 'IN'), BINANCE_AIRDROP_PORTAL_URL_IN);
});

test('classifyBinanceCampaign filters out delistings, dividends, and stale 2025 entries', () => {
  const nowMs = Date.parse('2026-12-23T15:00:00.000Z');

  assert.equal(
    classifyBinanceCampaign(
      { code: 'd1', title: 'Binance Will Delist PNUT on 2026-12-26', releaseDate: nowMs - 3600_000 },
      nowMs
    ),
    null
  );
  assert.equal(
    classifyBinanceCampaign(
      {
        code: 'd2',
        title: 'Binance Will Support the Cash Dividend Distribution of QQQ via bStocks',
        releaseDate: nowMs - 3600_000,
      },
      nowMs
    ),
    null
  );
  assert.equal(
    classifyBinanceCampaign(
      {
        code: 'old-airdrop',
        title: 'Solayer (LAYER) Airdrop Continues: Fourth Binance HODLer Airdrops Announced',
        releaseDate: Date.parse('2025-09-19T00:00:00.000Z'),
      },
      nowMs
    ),
    null
  );
});

test('parseBinanceCmsAnnouncementsToCampaigns classifies, deduplicates, extracts real rewards, and sorts upcoming first', () => {
  const nowMs = Date.parse('2026-12-23T15:00:00.000Z');
  const results = parseBinanceCmsAnnouncementsToCampaigns(
    [
      {
        id: 1,
        code: 'comp1',
        title: 'Binance Alpha Trading Competition: Trade Intuition (TRUST) and Share $200K Worth of Rewards (2026-12-23)',
        releaseDate: nowMs - 2 * 60 * 60 * 1000,
      },
      {
        id: 1,
        code: 'comp1',
        title: 'Duplicate Alpha Trading Competition',
        releaseDate: nowMs - 3 * 60 * 60 * 1000,
      },
      {
        id: 2,
        code: 'earn1',
        title: 'Binance Earn Yield Arena: Share 349.8 Million MON With This Week’s New Limited-Time Offers! (2026-12-23)',
        releaseDate: nowMs - 4 * 60 * 60 * 1000,
      },
      {
        id: 3,
        code: 'airdrop-up',
        title: 'Upcoming Binance HODLer Airdrop Event Announced (2026-12-28)',
        releaseDate: nowMs - 1 * 60 * 60 * 1000,
      },
      {
        id: 4,
        code: 'recent1',
        title: 'Spot Trading Tournament Season 18: Trade to Share Up to 2,000,000 KITE Token Vouchers',
        releaseDate: nowMs - 20 * 24 * 60 * 60 * 1000,
      },
    ],
    nowMs
  );

  assert.equal(results.length, 4);
  assert.equal(results[0].code, 'airdrop-up');
  assert.equal(results[0].status, 'upcoming');
  assert.equal(results[0].category, 'airdrop');
  assert.equal(results[0].rewardHighlight, null);

  assert.equal(results[1].code, 'comp1');
  assert.equal(results[1].status, 'ongoing');
  assert.equal(results[1].category, 'competition');
  assert.equal(results[1].rewardHighlight, '$200K Worth of Rewards');

  assert.equal(results[2].code, 'earn1');
  assert.equal(results[2].category, 'earn');
  assert.equal(results[2].rewardHighlight, '349.8 Million MON');

  assert.equal(results[3].code, 'recent1');
  assert.equal(results[3].status, 'recent');
  assert.equal(results[3].rewardHighlight, 'Up to 2,000,000 KITE');
});

test('extractRewardHighlightFromTitle returns null when no reward figure exists', () => {
  assert.equal(extractRewardHighlightFromTitle('Binance Starter Pack: New Year Edition'), null);
});

test('buildAirdropReferralShareMessage includes both referral link/code and localized airdrop link', () => {
  const hiIn = buildAirdropReferralShareMessage({
    lang: 'hi',
    country: 'IN',
    referralUrl: 'https://www.binance.com/activity/referral?ref=18377779',
    referralCode: '18377779',
    featuredCampaignTitle: 'Spot Trading Tournament Season 19',
  });
  assert.ok(hiIn.includes('18377779'));
  assert.ok(hiIn.includes('https://www.binance.com/activity/referral?ref=18377779'));
  assert.ok(hiIn.includes('https://www.binance.com/en-IN/airdrop'));
  assert.ok(hiIn.includes('India'));
  assert.ok(hiIn.includes('Spot Trading Tournament Season 19'));

  const enGlobal = buildAirdropReferralShareMessage({
    lang: 'en',
    country: 'US',
    referralUrl: 'https://www.binance.com/referral?ref=GRO_28502_B1NQZ',
    referralCode: 'GRO_28502_B1NQZ',
  });
  assert.ok(enGlobal.includes('GRO_28502_B1NQZ'));
  assert.ok(enGlobal.includes('https://www.binance.com/en/airdrop'));
  assert.ok(!enGlobal.includes('en-IN/airdrop'));
});

test('resolveBinanceRewardsHubUrl localizes India vs Global', () => {
  assert.equal(resolveBinanceRewardsHubUrl('IN'), BINANCE_REWARDS_HUB_URL_IN);
  assert.equal(resolveBinanceRewardsHubUrl('GLOBAL'), BINANCE_REWARDS_HUB_URL_GLOBAL);
});

test('isValidBinanceHttpsUrl enforces HTTPS and official Binance hostnames', () => {
  assert.equal(isValidBinanceHttpsUrl('https://www.binance.com/en-IN/activity/referral?ref=18377779'), true);
  assert.equal(isValidBinanceHttpsUrl('https://accounts.binance.com/register?ref=GRO_28502_B1NQZ'), true);
  assert.equal(isValidBinanceHttpsUrl('https://evil-binance.com/register?ref=ABC'), false);
  assert.equal(isValidBinanceHttpsUrl('http://www.binance.com/en/airdrop'), false);
  assert.equal(isValidBinanceHttpsUrl('javascript:alert(1)'), false);
});

test('sanitizeCustomLaunchCampaign and resolveEffectiveBinanceReferralOffer handle region scope and expiry', () => {
  const bad = sanitizeCustomLaunchCampaign({
    title: 'Fake Promo',
    referralUrl: 'https://phishing.example.com/?ref=123',
    referralCode: '123',
  });
  assert.equal(bad.valid, false);

  const ok = sanitizeCustomLaunchCampaign(
    {
      title: 'New Year India Launch Campaign',
      referralUrl: 'https://www.binance.com/en-IN/activity/referral?ref=18377779',
      referralCode: '18377779',
      rewardNote: 'Up to 100 USDT Voucher Tasks',
      regionScope: 'IN',
      expiresDateIso: '2027-01-15',
      enabled: true,
    },
    'pshende12@gmail.com'
  );
  assert.equal(ok.valid, true);
  assert.ok(ok.campaign);

  const activeForIn = resolveEffectiveBinanceReferralOffer({
    customCampaign: ok.campaign,
    country: 'IN',
    nowMs: Date.parse('2026-12-25T10:00:00.000Z'),
    defaultUrl: 'https://www.binance.com/referral?ref=DEFAULT',
    defaultCode: 'DEFAULT',
    defaultLabel: 'Default Offer',
  });
  assert.equal(activeForIn.isCustomLaunchCampaign, true);
  assert.equal(activeForIn.code, '18377779');
  assert.equal(activeForIn.label, 'New Year India Launch Campaign');

  // Non-matching region falls back cleanly
  const fallbackForUs = resolveEffectiveBinanceReferralOffer({
    customCampaign: ok.campaign,
    country: 'US',
    nowMs: Date.parse('2026-12-25T10:00:00.000Z'),
    defaultUrl: 'https://www.binance.com/referral?ref=DEFAULT',
    defaultCode: 'DEFAULT',
    defaultLabel: 'Default Offer',
  });
  assert.equal(fallbackForUs.isCustomLaunchCampaign, false);
  assert.equal(fallbackForUs.code, 'DEFAULT');

  // Expired campaign auto-reverts cleanly
  const expiredForIn = resolveEffectiveBinanceReferralOffer({
    customCampaign: ok.campaign,
    country: 'IN',
    nowMs: Date.parse('2027-01-16T01:00:00.000Z'),
    defaultUrl: 'https://www.binance.com/referral?ref=DEFAULT',
    defaultCode: 'DEFAULT',
    defaultLabel: 'Default Offer',
  });
  assert.equal(expiredForIn.isCustomLaunchCampaign, false);
  assert.equal(expiredForIn.code, 'DEFAULT');
});

test('buildBinanceSquarePost produces structured Hinglish & English posts with disclaimer', () => {
  const postHi = buildBinanceSquarePost({
    lang: 'hi',
    country: 'IN',
    referralUrl: 'https://www.binance.com/en-IN/activity/referral?ref=18377779',
    referralCode: '18377779',
    featuredCampaignTitle: 'Spot Trading Tournament Season 19',
    campaignRewardHighlight: 'Up to 200,000 USDC',
  });
  assert.ok(postHi.includes('18377779'));
  assert.ok(postHi.includes('en-IN/airdrop'));
  assert.ok(postHi.includes('Spot Trading Tournament Season 19'));
  assert.ok(postHi.includes('#BinanceIndia'));
  assert.ok(postHi.toLowerCase().includes('financial advice nahi'));

  const postEn = buildBinanceSquarePost({
    lang: 'en',
    country: 'US',
    referralUrl: 'https://www.binance.com/referral?ref=GRO_28502_B1NQZ',
    referralCode: 'GRO_28502_B1NQZ',
  });
  assert.ok(postEn.includes('GRO_28502_B1NQZ'));
  assert.ok(postEn.includes('binance.com/en/airdrop'));
  assert.ok(postEn.includes('Not financial advice'));
});

test('findNewUnseenCampaigns seeds silently on first boot and enforces anti-spam cap afterwards', () => {
  const nowMs = Date.parse('2026-12-23T15:00:00.000Z');
  const parsed = parseBinanceCmsAnnouncementsToCampaigns(
    [
      { code: 'c1', title: 'Upcoming Binance HODLer Airdrop (2026-12-29)', releaseDate: nowMs - 1000 },
      { code: 'c2', title: 'Binance Alpha Trading Competition: Share $100K Rewards', releaseDate: nowMs - 2000 },
      { code: 'c3', title: 'Binance Earn Yield Arena: Share 50,000 USDC', releaseDate: nowMs - 3000 },
      { code: 'c4', title: 'Spot Trading Tournament Season 17: Share 10,000 USDT', releaseDate: nowMs - 25 * 86400_000 },
    ],
    nowMs
  );

  // First boot seeds all silently without sending alerts
  const firstRun = findNewUnseenCampaigns(parsed, [], 2);
  assert.equal(firstRun.shouldSeedSilently, true);
  assert.equal(firstRun.newCampaigns.length, 0);
  assert.equal(firstRun.nextSeenCodes.length, 4);

  // Subsequent run with 1 seen returns at most 2 new ongoing/upcoming (skips 'recent' c4)
  const nextRun = findNewUnseenCampaigns(parsed, ['c2'], 2);
  assert.equal(nextRun.shouldSeedSilently, false);
  assert.deepEqual(
    nextRun.newCampaigns.map((c) => c.code),
    ['c1', 'c3']
  );

  // Telegram formatter includes referral link/code + India & Global airdrop links + disclaimer
  const tgMsg = buildTelegramChannelPromoMessage({
    campaign: nextRun.newCampaigns[0],
    referralUrl: 'https://www.binance.com/activity/referral?ref=18377779',
    referralCode: '18377779',
  });
  assert.ok(tgMsg.includes('UPCOMING'));
  assert.ok(tgMsg.includes('18377779'));
  assert.ok(tgMsg.includes(BINANCE_AIRDROP_PORTAL_URL_IN));
  assert.ok(tgMsg.includes(BINANCE_AIRDROP_PORTAL_URL_GLOBAL));
  assert.ok(tgMsg.includes('not guaranteed'));
});
