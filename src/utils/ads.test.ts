import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APP_SHARE_URL,
  GOOGLE_ADSENSE_CLIENT_ID,
  GOOGLE_ADS_TXT_RECORD,
  GOOGLE_PUBLISHER_ID,
  buildCommunityShareLinks,
  resolveAdDisplayMode,
  shouldLoadGoogleAdSenseScript,
  validateOwnerPaidBanner,
  type OwnerPaidBannerConfig,
} from './ads';

const VALID_OWNER_BANNER: OwnerPaidBannerConfig = {
  enabled: true,
  badge: 'Pro Partner Offer',
  headline: 'Exclusive Institutional Research Desk Access for Pro Members',
  message: 'Claim zero-commission onboarding with our verified partner brokerage.',
  ctaLabel: 'Claim Pro Partner Access',
  ctaUrl: 'https://example.com/pro-partner',
  imageUrl: '',
};

test('AdSense publisher constants match owner account pub-6979541537429632', () => {
  assert.equal(GOOGLE_PUBLISHER_ID, 'pub-6979541537429632');
  assert.equal(GOOGLE_ADSENSE_CLIENT_ID, 'ca-pub-6979541537429632');
  assert.equal(
    GOOGLE_ADS_TXT_RECORD,
    'google.com, pub-6979541537429632, DIRECT, f08c47fec0942fa0'
  );
});

test('free users ALWAYS see only Google AdSense even when an owner paid banner is active', () => {
  const res = resolveAdDisplayMode({
    isPro: false,
    ownerBanner: VALID_OWNER_BANNER,
  });
  assert.equal(res.mode, 'google_adsense');
  if (res.mode === 'google_adsense') {
    assert.equal(res.clientId, 'ca-pub-6979541537429632');
    assert.equal(res.publisherId, 'pub-6979541537429632');
  }
});

test('paid users see default motivational community share ad when owner has not set a banner', () => {
  const resNone = resolveAdDisplayMode({ isPro: true, ownerBanner: null });
  assert.equal(resNone.mode, 'default_community_share');
  if (resNone.mode === 'default_community_share') {
    assert.ok(resNone.ad.motivationalQuote.length > 20);
    assert.ok(resNone.ad.headline.toLowerCase().includes('investor'));
  }

  const resDisabled = resolveAdDisplayMode({
    isPro: true,
    ownerBanner: { ...VALID_OWNER_BANNER, enabled: false },
  });
  assert.equal(resDisabled.mode, 'default_community_share');
});

test('paid users see ONLY owner custom paid banner when set and enabled (never Google AdSense)', () => {
  const res = resolveAdDisplayMode({
    isPro: true,
    ownerBanner: VALID_OWNER_BANNER,
  });
  assert.equal(res.mode, 'owner_paid_banner');
  if (res.mode === 'owner_paid_banner') {
    assert.equal(res.banner.headline, VALID_OWNER_BANNER.headline);
    assert.equal(res.banner.ctaUrl, VALID_OWNER_BANNER.ctaUrl);
  }
});

test('validateOwnerPaidBanner rejects unsafe URLs, empty fields, and oversized payloads', () => {
  const badUrl = validateOwnerPaidBanner({
    ...VALID_OWNER_BANNER,
    ctaUrl: 'javascript:alert(1)',
  });
  assert.equal(badUrl.valid, false);

  const httpUrl = validateOwnerPaidBanner({
    ...VALID_OWNER_BANNER,
    ctaUrl: 'http://insecure.example.com',
  });
  assert.equal(httpUrl.valid, false);

  const emptyHeadline = validateOwnerPaidBanner({
    ...VALID_OWNER_BANNER,
    headline: '   ',
  });
  assert.equal(emptyHeadline.valid, false);

  const ok = validateOwnerPaidBanner(VALID_OWNER_BANNER);
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized?.ctaUrl, 'https://example.com/pro-partner');
});

test('buildCommunityShareLinks generates valid WhatsApp and Telegram share links with motivational copy', () => {
  const links = buildCommunityShareLinks();
  assert.equal(links.appUrl, DEFAULT_APP_SHARE_URL);
  assert.ok(links.whatsappUrl.startsWith('https://wa.me/?text='));
  assert.ok(links.telegramUrl.startsWith('https://t.me/share/url?url='));
  assert.ok(links.copyMessage.includes('Smart Investment- AI Research'));
  assert.ok(links.copyMessage.includes(DEFAULT_APP_SHARE_URL));
});

test('shouldLoadGoogleAdSenseScript enforces strict free-only AdSense script loading', () => {
  assert.equal(shouldLoadGoogleAdSenseScript(false), true);
  assert.equal(shouldLoadGoogleAdSenseScript(true), false);
});
