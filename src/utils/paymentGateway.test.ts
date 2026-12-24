import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildGatewayAvailabilityFromEnv,
  validateGooglePlayPurchaseToken,
  validateUsdtTxHash,
  verifyRazorpaySignature,
  verifyStripeWebhookSignature,
} from './paymentGateway.ts';

describe('Multi-Gateway Payment Verification Engine', () => {
  it('verifies valid Stripe webhook signatures and blocks tampered or replayed payloads', () => {
    const secret = 'whsec_test_secret_12345';
    const rawBody = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
    const nowSec = 1_750_000_000;
    const sig = crypto
      .createHmac('sha256', secret)
      .update(`${nowSec}.${rawBody}`, 'utf8')
      .digest('hex');

    assert.equal(
      verifyStripeWebhookSignature(rawBody, `t=${nowSec},v1=${sig}`, secret, nowSec).valid,
      true
    );
    assert.equal(
      verifyStripeWebhookSignature(rawBody + ' ', `t=${nowSec},v1=${sig}`, secret, nowSec).valid,
      false
    );
    assert.equal(
      verifyStripeWebhookSignature(rawBody, `t=${nowSec - 600},v1=${sig}`, secret, nowSec).valid,
      false
    );
  });

  it('verifies Razorpay HMAC-SHA256 signatures accurately', () => {
    const secret = 'rzp_webhook_secret_xyz';
    const payload = 'order_abc123|pay_def456';
    const sig = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');

    assert.equal(verifyRazorpaySignature(payload, sig, secret).valid, true);
    assert.equal(verifyRazorpaySignature(payload, '0'.repeat(64), secret).valid, false);
  });

  it('validates Google Play purchase tokens and TRC20/BEP20 USDT hashes', () => {
    assert.equal(
      validateGooglePlayPurchaseToken('gpa.token.1234567890abcdefghijklmnop', 'smart_invest_pro_monthly').valid,
      true
    );
    assert.equal(validateGooglePlayPurchaseToken('short', 'smart_invest_pro_monthly').valid, false);

    assert.equal(validateUsdtTxHash('a'.repeat(64), 'TRC20').valid, true);
    assert.equal(validateUsdtTxHash('0x' + 'a'.repeat(64), 'TRC20').valid, false);
    assert.equal(validateUsdtTxHash('0x' + 'b'.repeat(64), 'BEP20').valid, true);
    assert.equal(validateUsdtTxHash('b'.repeat(64), 'BEP20').valid, false);
  });

  it('derives gateway availability safely from env vars without leaking secrets', () => {
    const avail = buildGatewayAvailabilityFromEnv({
      STRIPE_SECRET_KEY: 'sk_test_dummy',
      RAZORPAY_KEY_ID: 'rzp_test_123',
      RAZORPAY_KEY_SECRET: 'rzp_sec_456',
      GOOGLE_PLAY_PACKAGE_NAME: 'com.smartinvestment.airesearch',
      BINANCE_BOT_USDT_MERCHANT_WALLET: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
      BINANCE_BOT_USDT_NETWORK: 'TRC20',
    });
    assert.equal(avail.stripeConfigured, true);
    assert.equal(avail.razorpayConfigured, true);
    assert.equal(avail.googlePlayBillingConfigured, true);
    assert.equal(avail.usdtMerchantWalletConfigured, true);
    assert.equal(avail.usdtNetwork, 'TRC20');
  });
});
