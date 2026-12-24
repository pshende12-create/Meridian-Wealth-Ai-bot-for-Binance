import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveActivePaymentRails,
  sanitizeAdminPaymentRailsInput,
  sanitizeBinancePayMerchantId,
} from './paymentRails.ts';

test('sanitizeBinancePayMerchantId accepts valid IDs and blocks invalid characters', () => {
  assert.deepEqual(sanitizeBinancePayMerchantId(''), { valid: true, value: '' });
  assert.deepEqual(sanitizeBinancePayMerchantId(' 884210955 '), {
    valid: true,
    value: '884210955',
  });
  assert.deepEqual(sanitizeBinancePayMerchantId('BPAY_OWNER-1'), {
    valid: true,
    value: 'BPAY_OWNER-1',
  });
  assert.equal(sanitizeBinancePayMerchantId('ab').valid, false);
  assert.equal(sanitizeBinancePayMerchantId('bad id with spaces').valid, false);
  assert.equal(sanitizeBinancePayMerchantId('<script>alert(1)</script>').valid, false);
});

test('sanitizeAdminPaymentRailsInput enforces https URLs and blocks javascript/http schemes', () => {
  const valid = sanitizeAdminPaymentRailsInput({
    usdCheckoutUrl: 'https://buy.stripe.com/test_live_link',
    usdtAutopayUrl: 'https://app.binance.com/pay/merchant_link',
    binancePayMerchantId: '492817364',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.usdCheckoutUrl, 'https://buy.stripe.com/test_live_link');
  assert.equal(valid.usdtAutopayUrl, 'https://app.binance.com/pay/merchant_link');
  assert.equal(valid.binancePayMerchantId, '492817364');

  const badUsd = sanitizeAdminPaymentRailsInput({
    usdCheckoutUrl: 'javascript:alert(1)',
  });
  assert.equal(badUsd.valid, false);

  const badHttp = sanitizeAdminPaymentRailsInput({
    usdtAutopayUrl: 'http://insecure.example.com/pay',
  });
  assert.equal(badHttp.valid, false);
});

test('resolveActivePaymentRails prefers admin override, falls back to env, and exposes only booleans for secrets', () => {
  const resolved = resolveActivePaymentRails({
    override: {
      usdCheckoutUrl: 'https://buy.stripe.com/admin_override',
      usdtAutopayUrl: '',
      binancePayMerchantId: '777888999',
    },
    envUsdUrl: 'https://buy.stripe.com/env_fallback',
    envUsdtUrl: 'https://pay.binance.com/env_autopay',
    stripeSecretKey: 'sk_test_1234567890abcdef',
    binancePayApiKey: 'bpay_key_1234567890abcdef',
    binancePayApiSecret: 'bpay_secret_1234567890abcdef',
  });

  assert.equal(resolved.usdCheckoutUrl, 'https://buy.stripe.com/admin_override');
  assert.equal(resolved.usdtAutopayUrl, 'https://pay.binance.com/env_autopay');
  assert.equal(resolved.binancePayMerchantId, '777888999');
  assert.equal(resolved.stripeCheckoutApiReady, true);
  assert.equal(resolved.binancePayApiReady, true);
  assert.equal(resolved.paymentRailsSource, 'admin_override');
  assert.equal('stripeSecretKey' in resolved, false);
  assert.equal('binancePayApiSecret' in resolved, false);
});
