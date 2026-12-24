import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from './referral.ts';
import {
  DEFAULT_PARTNER_REFERRALS_CONFIG,
  isSafePartnerHttpsUrl,
  MAX_PARTNER_REFERRAL_LINKS,
  resolveActiveBinanceReferral,
  sanitizePartnerReferralsConfig,
  validateNewPartnerLinkDraft,
} from './partnerReferrals.ts';

describe('Owner Partner & Exchange Referral Links Registry', () => {
  it('always includes the owner Binance referral link by default for all users', () => {
    const resolved = resolveActiveBinanceReferral(DEFAULT_PARTNER_REFERRALS_CONFIG);
    assert.equal(resolved.url, BINANCE_REFERRAL_LINK);
    assert.equal(resolved.code, BINANCE_REFERRAL_CODE);

    // Even if empty/corrupt config is passed, Binance primary link is restored
    const sanitized = sanitizePartnerReferralsConfig({ links: [] });
    assert.equal(sanitized.links.length, 1);
    assert.equal(sanitized.links[0].referralUrl, BINANCE_REFERRAL_LINK);
    assert.equal(sanitized.links[0].referralCode, BINANCE_REFERRAL_CODE);
  });

  it('supports adding future exchange & broker referral links while blocking unsafe URLs', () => {
    assert.equal(isSafePartnerHttpsUrl('javascript:alert(1)'), false);
    assert.equal(isSafePartnerHttpsUrl('http://insecure.example.com/ref'), false);
    assert.equal(isSafePartnerHttpsUrl('https://partner.bybit.com/b/smartinvest'), true);

    assert.equal(
      validateNewPartnerLinkDraft({
        platformName: 'Bybit Global',
        referralUrl: 'https://partner.bybit.com/b/smartinvest',
      }).valid,
      true
    );
    assert.equal(
      validateNewPartnerLinkDraft({
        platformName: 'Bad',
        referralUrl: 'javascript:void(0)',
      }).valid,
      false
    );

    const cfg = sanitizePartnerReferralsConfig({
      links: [
        ...DEFAULT_PARTNER_REFERRALS_CONFIG.links,
        {
          id: 'bybit-global',
          platformName: 'Bybit Global',
          category: 'crypto_exchange',
          referralUrl: 'https://partner.bybit.com/b/smartinvest',
          referralCode: 'SMARTBYBIT',
          rewardBadge: 'Up to $5,000 Bonus',
          description: 'Official Bybit partner signup link',
          enabled: true,
        },
        {
          id: 'delta-india',
          platformName: 'Delta Exchange India',
          category: 'futures_desk',
          referralUrl: 'https://www.delta.exchange/?code=SMARTDELTA',
          referralCode: 'SMARTDELTA',
          rewardBadge: '10% Fee Discount',
          description: 'FIU-registered India Crypto F&O',
          enabled: true,
        },
      ],
    });
    assert.equal(cfg.links.length, 3);
    assert.equal(cfg.links[0].referralCode, BINANCE_REFERRAL_CODE);
    assert.equal(cfg.links[1].platformName, 'Bybit Global');
    assert.equal(cfg.links[2].platformName, 'Delta Exchange India');
  });

  it('enforces max 20 partner referral links cap', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      id: `ex-${i}`,
      platformName: `Exchange ${i}`,
      category: 'crypto_exchange' as const,
      referralUrl: `https://exchange${i}.com/signup?ref=CODE${i}`,
      referralCode: `CODE${i}`,
      rewardBadge: 'Partner',
      description: 'Desc',
      enabled: true,
    }));
    const cfg = sanitizePartnerReferralsConfig({ links: many });
    assert.equal(cfg.links.length, MAX_PARTNER_REFERRAL_LINKS);
  });
});
