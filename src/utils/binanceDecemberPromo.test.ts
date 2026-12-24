import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BINANCE_DEC_PROMO_CODE,
  BINANCE_DEC_PROMO_URL,
  buildBinanceDecemberShareMessage,
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  getActiveBinanceOnboardingOffer,
  getBinanceDecemberPromoStatus,
  isBinanceDecemberPromoActive,
} from './binanceDecemberPromo';
import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from './referral';

test('Binance December Referral Tournament is active during Dec 2026 and includes exact link & code', () => {
  const midDec = Date.parse('2026-12-15T12:00:00.000Z');
  assert.equal(isBinanceDecemberPromoActive(midDec, false), true);

  const status = getBinanceDecemberPromoStatus(midDec, false);
  assert.equal(status.active, true);
  assert.equal(status.expiredByDate, false);
  assert.equal(status.code, '18377779');
  assert.equal(
    status.url,
    'https://www.binance.com/activity/trading-competition/dec-referral-tournament-official?ref=18377779&utm_medium=web_share_copy'
  );
  assert.ok(status.remainingDays >= 16);
  assert.match(status.countdownLabel, /16d/);

  const activeOffer = getActiveBinanceOnboardingOffer(midDec, false);
  assert.equal(activeOffer.isDecemberPromo, true);
  assert.equal(activeOffer.code, BINANCE_DEC_PROMO_CODE);
  assert.equal(activeOffer.url, BINANCE_DEC_PROMO_URL);

  const hiMsg = buildBinanceDecemberShareMessage('hi', midDec, false);
  assert.ok(hiMsg && hiMsg.includes('18377779') && hiMsg.includes(BINANCE_DEC_PROMO_URL));
  const enMsg = buildBinanceDecemberShareMessage('en', midDec, false);
  assert.ok(enMsg && enMsg.includes('18377779') && enMsg.includes(BINANCE_DEC_PROMO_URL));

  assert.ok(buildWhatsAppShareUrl(hiMsg!).startsWith('https://wa.me/?text='));
  assert.ok(
    buildTelegramShareUrl(BINANCE_DEC_PROMO_URL, hiMsg!).startsWith('https://t.me/share/url?')
  );
});

test('December promo strictly stops sharing after 31 Dec 2026 23:59:59 UTC or when manually stopped', () => {
  const afterExpiry = Date.parse('2027-01-01T00:00:00.000Z');
  assert.equal(isBinanceDecemberPromoActive(afterExpiry, false), false);

  const expiredStatus = getBinanceDecemberPromoStatus(afterExpiry, false);
  assert.equal(expiredStatus.active, false);
  assert.equal(expiredStatus.expiredByDate, true);
  assert.equal(expiredStatus.remainingMs, 0);
  assert.equal(expiredStatus.countdownLabel, 'Offer Ended');

  // Share message must return null once expired so expired promo is never shared
  assert.equal(buildBinanceDecemberShareMessage('hi', afterExpiry, false), null);
  assert.equal(buildBinanceDecemberShareMessage('en', afterExpiry, false), null);

  // Onboarding offer cleanly falls back to permanent Refer2Earn link after expiry
  const fallbackOffer = getActiveBinanceOnboardingOffer(afterExpiry, false);
  assert.equal(fallbackOffer.isDecemberPromo, false);
  assert.equal(fallbackOffer.code, BINANCE_REFERRAL_CODE);
  assert.equal(fallbackOffer.url, BINANCE_REFERRAL_LINK);

  // Manual Admin stop also immediately disables promo during December
  const midDec = Date.parse('2026-12-15T12:00:00.000Z');
  assert.equal(isBinanceDecemberPromoActive(midDec, true), false);
  assert.equal(buildBinanceDecemberShareMessage('hi', midDec, true), null);
  assert.equal(getActiveBinanceOnboardingOffer(midDec, true).isDecemberPromo, false);
});
