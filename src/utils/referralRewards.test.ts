import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyReferralCodeToRecord,
  buildPersonalReferralLink,
  computeRewardProDays,
  createDefaultReferralRecord,
  deriveUserReferralCode,
  extractReferralCodeFromSearch,
  getReferralTier,
  isValidReferralCode,
  MAX_REWARD_DAYS_PER_YEAR,
} from './referralRewards.ts';

describe('User Referral & Rewards Engine', () => {
  it('derives deterministic valid SI-XXXXXX codes unique across users', () => {
    const a1 = deriveUserReferralCode('user_alpha_1');
    const a2 = deriveUserReferralCode('user_alpha_1');
    const b1 = deriveUserReferralCode('user_beta_2');
    assert.equal(a1, a2);
    assert.notEqual(a1, b1);
    assert.equal(isValidReferralCode(a1), true);
    assert.equal(isValidReferralCode(b1), true);
  });

  it('blocks self-referral and awards +3 welcome Pro days for valid friend code', () => {
    const rec = createDefaultReferralRecord('uid_new_user');
    const selfAttempt = applyReferralCodeToRecord(rec, rec.referralCode);
    assert.equal(selfAttempt.ok, false);

    const friendCode = deriveUserReferralCode('uid_inviter_99');
    const applied = applyReferralCodeToRecord(rec, friendCode);
    assert.equal(applied.ok, true);
    assert.equal(applied.record.referredByCode, friendCode);
    assert.equal(applied.record.rewardProDaysEarned, 3);

    const duplicate = applyReferralCodeToRecord(applied.record, deriveUserReferralCode('uid_other'));
    assert.equal(duplicate.ok, false);
  });

  it('calculates tiers, caps annual reward Pro days, and parses ?ref= links', () => {
    assert.equal(getReferralTier(0).id, 'starter');
    assert.equal(getReferralTier(3).id, 'ambassador');
    assert.equal(getReferralTier(10).id, 'vip_partner');
    assert.equal(getReferralTier(30).id, 'legend');

    assert.equal(computeRewardProDays(5, false), 35);
    assert.equal(computeRewardProDays(100, true), MAX_REWARD_DAYS_PER_YEAR);

    const link = buildPersonalReferralLink('https://smartinvest.app/', 'SI-ABCD23');
    assert.equal(link, 'https://smartinvest.app/?ref=SI-ABCD23');
    assert.equal(extractReferralCodeFromSearch('?ref=si-abcd23&utm=wa'), 'SI-ABCD23');
    assert.equal(extractReferralCodeFromSearch('?ref=bad'), null);
  });
});
