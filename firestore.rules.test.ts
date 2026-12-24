import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8'));

test('firestore.rules declares rules_version 2 and default-deny catch-all first', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('all blueprint collections are explicitly matched and secured', () => {
  const expectedMatches = [
    'match /appConfig/{configId}',
    'match /campaignLeads/{userId}',
    'match /users/{userId}',
    'match /accounts/{accountId}',
    'match /holdings/{holdingId}',
    'match /expenses/{expenseId}',
    'match /alerts/{alertId}',
    'match /auditLogs/{logId}',
    'match /liveSignals/{signalId}',
    'match /botSettings/{settingId}',
    'match /referrals/{docId}',
  ];
  for (const m of expectedMatches) {
    assert.ok(rulesContent.includes(m), `Missing match block: ${m}`);
  }
  assert.equal(Object.keys(blueprint.firestore).length, 11);
});

test('enforces verified email, owner checks, admin lead & paid banner isolation, strict keys, liveSignals terminal lock, botSettings & referrals schema, and immutable audit logs', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /function isAppAdmin\(\)/);
  assert.match(rulesContent, /function isValidPaidBannerConfig\(data\)/);
  assert.match(rulesContent, /function isValidBotPricingConfig\(data\)/);
  assert.match(rulesContent, /function isValidPartnerReferralsConfig\(data\)/);
  assert.match(rulesContent, /function isValidLiveSignal\(data, userId\)/);
  assert.match(rulesContent, /function isValidBotSettings\(data, userId\)/);
  assert.match(rulesContent, /function isValidReferralProfile\(data, userId\)/);
  assert.match(rulesContent, /existing\(\)\.status == 'OPEN'/);
  assert.match(rulesContent, /configId == 'paidBanner'/);
  assert.match(rulesContent, /configId == 'botPricing'/);
  assert.match(rulesContent, /configId == 'partnerReferrals'/);
  assert.match(rulesContent, /data\.ctaUrl\.matches\('\^https:\/\/\.\*\$'\)/);
  assert.match(rulesContent, /data\.email == request\.auth\.token\.email/);
  assert.match(rulesContent, /resource\.data\.userId == request\.auth\.uid/);
  assert.match(rulesContent, /parentUserExists\(userId\)/);
  assert.match(rulesContent, /function isValidCountry\(val\)/);
  assert.match(rulesContent, /match \/auditLogs\/\{logId\}[\s\S]*allow update: if false;[\s\S]*allow delete: if false;/);
});
