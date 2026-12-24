import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TOTP_SECRET,
  generateRecoveryCodes,
  generateTotpCode,
  getTotpRemainingSeconds,
  verifyTotpCode,
} from './mfa';

test('generateTotpCode returns a deterministic 6-digit numeric string', () => {
  const fixedTime = 1795481200000;
  const code1 = generateTotpCode(DEFAULT_TOTP_SECRET, fixedTime);
  const code2 = generateTotpCode(DEFAULT_TOTP_SECRET, fixedTime);
  assert.match(code1, /^\d{6}$/);
  assert.equal(code1, code2);
});

test('verifyTotpCode accepts current and adjacent window codes and rejects invalid inputs', () => {
  const fixedTime = 1795481200000;
  const validCode = generateTotpCode(DEFAULT_TOTP_SECRET, fixedTime);
  const prevStepCode = generateTotpCode(DEFAULT_TOTP_SECRET, fixedTime - 30_000);
  const staleCode = generateTotpCode(DEFAULT_TOTP_SECRET, fixedTime - 180_000);

  assert.equal(verifyTotpCode(validCode, DEFAULT_TOTP_SECRET, fixedTime), true);
  assert.equal(verifyTotpCode(prevStepCode, DEFAULT_TOTP_SECRET, fixedTime), true);
  assert.equal(verifyTotpCode(staleCode, DEFAULT_TOTP_SECRET, fixedTime), false);
  assert.equal(verifyTotpCode('', DEFAULT_TOTP_SECRET, fixedTime), false);
  assert.equal(verifyTotpCode('12345', DEFAULT_TOTP_SECRET, fixedTime), false);
  assert.equal(verifyTotpCode('abcdef', DEFAULT_TOTP_SECRET, fixedTime), false);
});

test('getTotpRemainingSeconds stays within 1..30 range', () => {
  const rem = getTotpRemainingSeconds(1795481200000);
  assert.ok(rem >= 1 && rem <= 30);
});

test('generateRecoveryCodes produces 6 formatted recovery codes', () => {
  const codes = generateRecoveryCodes('USER1');
  assert.equal(codes.length, 6);
  for (const code of codes) {
    assert.match(code, /^[0-9A-F]{4}-[0-9A-F]{4}$/);
  }
});
