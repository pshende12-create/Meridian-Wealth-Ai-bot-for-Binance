/**
 * Multi-Gateway Pro Subscription Payment Verification Engine
 *
 * Supports:
 *  - Stripe Checkout & HMAC-SHA256 webhook signature verification (`t=...,v1=...`)
 *  - Razorpay Order/Subscription & HMAC-SHA256 webhook signature verification
 *  - Google Play Billing (Android TWA/Play Store purchase token format validation)
 *  - Direct USDT TRC20/BEP20 TXID format validation
 *
 * All cryptographic comparisons use `crypto.timingSafeEqual` to prevent timing attacks.
 */

import crypto from 'node:crypto';

export type PaymentGatewayProvider =
  | 'stripe'
  | 'razorpay'
  | 'google_play_billing'
  | 'usdt_trc20_bep20';

export interface PaymentGatewayAvailability {
  stripeConfigured: boolean;
  razorpayConfigured: boolean;
  googlePlayBillingConfigured: boolean;
  usdtMerchantWalletConfigured: boolean;
  usdtMerchantWallet: string | null;
  usdtNetwork: 'TRC20' | 'BEP20';
  priceUsdPerMonth: number;
  priceInrPerMonth: number;
  priceUsdtPerMonth: number;
}

export interface VerifiedPaymentOrder {
  orderId: string;
  provider: PaymentGatewayProvider;
  email: string;
  amount: number;
  currency: 'USD' | 'INR' | 'USDT';
  status: 'pending_checkout' | 'verified_paid';
  checkoutUrl: string | null;
  verifiedAtIso: string | null;
  referenceId: string;
}

export function safeTimingEqualHex(aHex: string, bHex: string): boolean {
  const cleanA = aHex.trim().toLowerCase();
  const cleanB = bHex.trim().toLowerCase();
  if (!cleanA || cleanA.length !== cleanB.length) return false;
  if (!/^[0-9a-f]+$/.test(cleanA) || !/^[0-9a-f]+$/.test(cleanB)) return false;
  const bufA = Buffer.from(cleanA, 'hex');
  const bufB = Buffer.from(cleanB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies a Stripe Webhook `Stripe-Signature` header (`t=<ts>,v1=<sig>`).
 * Rejects stale timestamps outside tolerance (default 300s) and mismatched HMACs.
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  toleranceSec = 300
): { valid: boolean; reason?: string } {
  if (!webhookSecret.trim()) {
    return { valid: false, reason: 'STRIPE_WEBHOOK_SECRET is not configured on the server.' };
  }
  const parts = signatureHeader.split(',').map((s) => s.trim());
  const tPart = parts.find((p) => p.startsWith('t='));
  const v1Parts = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!tPart || v1Parts.length === 0) {
    return { valid: false, reason: 'Missing Stripe-Signature timestamp or v1 digest.' };
  }
  const timestamp = Number(tPart.slice(2));
  if (!Number.isFinite(timestamp) || Math.abs(nowSec - timestamp) > toleranceSec) {
    return { valid: false, reason: 'Stripe webhook timestamp is outside allowed replay window.' };
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expected = crypto
    .createHmac('sha256', webhookSecret.trim())
    .update(signedPayload, 'utf8')
    .digest('hex');

  const matched = v1Parts.some((sig) => safeTimingEqualHex(sig, expected));
  return matched ? { valid: true } : { valid: false, reason: 'Invalid Stripe HMAC signature.' };
}

/**
 * Verifies a Razorpay Webhook `x-razorpay-signature` header (HMAC-SHA256 of raw body)
 * OR Razorpay Checkout payment signature (`orderId|paymentId`).
 */
export function verifyRazorpaySignature(
  payload: string,
  signatureHex: string,
  secret: string
): { valid: boolean; reason?: string } {
  if (!secret.trim()) {
    return { valid: false, reason: 'RAZORPAY_WEBHOOK_SECRET / RAZORPAY_KEY_SECRET not configured.' };
  }
  const expected = crypto
    .createHmac('sha256', secret.trim())
    .update(payload, 'utf8')
    .digest('hex');
  return safeTimingEqualHex(signatureHex, expected)
    ? { valid: true }
    : { valid: false, reason: 'Invalid Razorpay HMAC signature.' };
}

export function validateGooglePlayPurchaseToken(
  purchaseToken: string,
  productId: string
): { valid: boolean; reason?: string } {
  const token = purchaseToken.trim();
  const sku = productId.trim();
  if (token.length < 24 || token.length > 512 || /\s/.test(token)) {
    return { valid: false, reason: 'Invalid Google Play purchase token format.' };
  }
  if (!/^[a-z0-9._-]{3,64}$/.test(sku)) {
    return { valid: false, reason: 'Invalid Google Play subscription SKU / productId.' };
  }
  return { valid: true };
}

export function validateUsdtTxHash(
  txHash: string,
  network: 'TRC20' | 'BEP20'
): { valid: boolean; normalized: string; reason?: string } {
  const clean = txHash.trim();
  if (network === 'BEP20') {
    if (!/^0x[a-fA-F0-9]{64}$/.test(clean)) {
      return {
        valid: false,
        normalized: '',
        reason: 'Enter a valid BEP20 (BSC) transaction hash starting with 0x (66 chars).',
      };
    }
    return { valid: true, normalized: clean.toLowerCase() };
  }
  // TRC20 transaction hashes are 64-char hex strings
  if (!/^[a-fA-F0-9]{64}$/.test(clean)) {
    return {
      valid: false,
      normalized: '',
      reason: 'Enter a valid TRC20 (TRON) transaction hash (64 hex characters).',
    };
  }
  return { valid: true, normalized: clean.toLowerCase() };
}

export function buildGatewayAvailabilityFromEnv(
  env: Record<string, string | undefined>,
  priceUsd = 10,
  priceInr = 849
): PaymentGatewayAvailability {
  const wallet = (env.BINANCE_BOT_USDT_MERCHANT_WALLET || '').trim();
  const networkRaw = (env.BINANCE_BOT_USDT_NETWORK || 'TRC20').trim().toUpperCase();
  const usdtNetwork: 'TRC20' | 'BEP20' = networkRaw === 'BEP20' ? 'BEP20' : 'TRC20';

  return {
    stripeConfigured:
      Boolean((env.STRIPE_SECRET_KEY || '').trim()) ||
      Boolean((env.GOOGLE_PAY_CHECKOUT_URL || '').trim().startsWith('https://')),
    razorpayConfigured:
      Boolean((env.RAZORPAY_KEY_ID || '').trim()) &&
      Boolean((env.RAZORPAY_KEY_SECRET || '').trim()),
    googlePlayBillingConfigured: Boolean((env.GOOGLE_PLAY_PACKAGE_NAME || '').trim()),
    usdtMerchantWalletConfigured: wallet.length >= 24,
    usdtMerchantWallet: wallet.length >= 24 ? wallet : null,
    usdtNetwork,
    priceUsdPerMonth: priceUsd,
    priceInrPerMonth: priceInr,
    priceUsdtPerMonth: priceUsd,
  };
}
