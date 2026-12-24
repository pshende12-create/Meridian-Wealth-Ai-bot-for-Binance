import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_BRAND_NAME,
  PRO_PLAN_PRICE_USD,
  buildGooglePayUpiLink,
  calculateProUnitEconomics,
  canReceiveOpportunityNotifications,
  formatCampaignLeadsCsv,
  isSafeHttpsCheckoutUrl,
  isValidAdSenseClientId,
  isValidUpiId,
  validateSubscriberEmail,
  validateTelegramHandle,
  validateWhatsappNumber,
} from './subscription';

test('app branding and monthly Pro fee match user specification', () => {
  assert.equal(APP_BRAND_NAME, 'Smart Investment- AI Research');
  assert.equal(PRO_PLAN_PRICE_USD, 10);
});

test('canReceiveOpportunityNotifications restricts alerts strictly to active Pro subscribers', () => {
  assert.equal(canReceiveOpportunityNotifications({ status: 'free' }), false);
  assert.equal(canReceiveOpportunityNotifications({ status: 'active' }), true);
});

test('validateSubscriberEmail validates format and recognizes Gmail addresses', () => {
  const gmail = validateSubscriberEmail('investor.pro@gmail.com');
  assert.equal(gmail.valid, true);
  assert.equal(gmail.isGoogleEmail, true);

  const corp = validateSubscriberEmail('desk@company.com');
  assert.equal(corp.valid, true);
  assert.equal(corp.isGoogleEmail, false);

  const bad = validateSubscriberEmail('not-an-email');
  assert.equal(bad.valid, false);
  assert.ok(bad.error);
});

test('validateTelegramHandle accepts @username and numeric chat IDs and rejects invalid values', () => {
  const user = validateTelegramHandle('investor_alpha');
  assert.equal(user.valid, true);
  assert.equal(user.normalized, '@investor_alpha');
  assert.equal(user.isChatId, false);

  const chat = validateTelegramHandle('987654321');
  assert.equal(chat.valid, true);
  assert.equal(chat.normalized, '987654321');
  assert.equal(chat.isChatId, true);

  const bad = validateTelegramHandle('ab');
  assert.equal(bad.valid, false);
  assert.ok(bad.error);
});

test('validateWhatsappNumber validates E.164 international format', () => {
  const india = validateWhatsappNumber('+91 98765-43210');
  assert.equal(india.valid, true);
  assert.equal(india.normalized, '+919876543210');

  const us = validateWhatsappNumber('14155550199');
  assert.equal(us.valid, true);
  assert.equal(us.normalized, '+14155550199');

  const bad = validateWhatsappNumber('12345');
  assert.equal(bad.valid, false);
  assert.ok(bad.error);
});

test('isValidAdSenseClientId strictly matches ca-pub numeric publisher IDs', () => {
  assert.equal(isValidAdSenseClientId('ca-pub-1234567890123456'), true);
  assert.equal(isValidAdSenseClientId('javascript:alert(1)'), false);
  assert.equal(isValidAdSenseClientId('ca-pub-abc'), false);
  assert.equal(isValidAdSenseClientId(''), false);
});

test('calculateProUnitEconomics computes accurate net profit and margin for $10/mo Pro', () => {
  const econ = calculateProUnitEconomics({
    monthlyPriceUsd: 10,
    whatsappAlertsPerMonth: 30,
    whatsappCostPerAlertUsd: 0.015,
    paymentFeePct: 3,
  });
  assert.equal(econ.telegramApiCostUsd, 0);
  assert.equal(econ.whatsappApiCostUsd, 0.45);
  assert.equal(econ.paymentGatewayFeeUsd, 0.3);
  assert.equal(econ.totalDirectCostUsd, 0.75);
  assert.equal(econ.netProfitPerUserUsd, 9.25);
  assert.equal(econ.netMarginPct, 92.5);
});

test('formatCampaignLeadsCsv formats leads and neutralizes CSV formula injection', () => {
  const csv = formatCampaignLeadsCsv([
    {
      email: 'investor@gmail.com',
      displayName: '=CMD|calc',
      locale: 'en-IN',
      timezone: 'Asia/Kolkata',
      marketingOptIn: true,
      subscriptionStatus: 'active',
      telegramOptIn: true,
      whatsappOptIn: false,
      campaignTag: 'pro_10usd_launch',
      createdAt: '2026-11-24',
    },
  ]);
  assert.ok(csv.startsWith('Email,Name,Locale,Timezone,MarketingOptIn'));
  assert.ok(csv.includes("investor@gmail.com,'=CMD|calc,en-IN,Asia/Kolkata,YES,active,YES,NO,pro_10usd_launch,2026-11-24"));
});

test('buildGooglePayUpiLink builds safe UPI payment URL and rejects invalid UPI IDs', () => {
  assert.equal(isValidUpiId('merchant.pro@okhdfcbank'), true);
  assert.equal(isValidUpiId('javascript:alert(1)'), false);

  const validLink = buildGooglePayUpiLink({
    upiId: 'merchant.pro@okhdfcbank',
    merchantName: APP_BRAND_NAME,
    amountInr: 840,
  });
  assert.ok(validLink?.startsWith('upi://pay?'));
  assert.ok(validLink?.includes('pa=merchant.pro%40okhdfcbank'));
  assert.ok(validLink?.includes('am=840.00'));
  assert.ok(validLink?.includes('cu=INR'));

  const rejected = buildGooglePayUpiLink({
    upiId: 'invalid upi id',
    merchantName: APP_BRAND_NAME,
  });
  assert.equal(rejected, null);
});

test('isSafeHttpsCheckoutUrl blocks non-https schemes including javascript:', () => {
  assert.equal(isSafeHttpsCheckoutUrl('https://buy.stripe.com/test_123'), true);
  assert.equal(isSafeHttpsCheckoutUrl('http://insecure.example.com'), false);
  assert.equal(isSafeHttpsCheckoutUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpsCheckoutUrl(''), false);
});
