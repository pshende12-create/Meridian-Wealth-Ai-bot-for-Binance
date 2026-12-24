import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  decryptUserVaultCredentials,
  deriveVaultKey,
  encryptUserVaultCredentials,
  evaluateBinanceApiRestrictions,
  maskApiKey,
  toPublicVaultSummary,
  validateBinanceCredentialInput,
} from './userApiKeyVault.ts';

describe('Multi-User AES-256-GCM Binance API Key Vault', () => {
  const key = deriveVaultKey(crypto.randomBytes(32));

  it('encrypts and decrypts user credentials with unique random IVs and masks public summaries', () => {
    const creds = {
      apiKey: 'BinanceKeyExample1234567890ABCDEF',
      apiSecret: 'BinanceSecretExample0987654321ZYXWVU',
      env: 'live_global' as const,
      label: 'Primary Spot Desk',
    };
    const r1 = encryptUserVaultCredentials('uid_alice', creds, key, {
      spotTradingEnabled: true,
      futuresEnabled: false,
      withdrawalsDisabled: true,
      verifiedWithBinance: true,
    });
    const r2 = encryptUserVaultCredentials('uid_alice', creds, key, {
      spotTradingEnabled: true,
      futuresEnabled: false,
      withdrawalsDisabled: true,
      verifiedWithBinance: true,
    });

    assert.notEqual(r1.ivHex, r2.ivHex, 'Each encryption must use a fresh random IV');
    assert.notEqual(r1.ciphertextHex, r2.ciphertextHex);
    assert.ok(!r1.ciphertextHex.includes(creds.apiSecret));

    const decrypted = decryptUserVaultCredentials('uid_alice', r1, key);
    assert.equal(decrypted.apiKey, creds.apiKey);
    assert.equal(decrypted.apiSecret, creds.apiSecret);
    assert.equal(decrypted.env, 'live_global');

    const pub = toPublicVaultSummary('uid_alice', r1, true);
    assert.equal(pub.connected, true);
    assert.equal(pub.apiKeyMasked, maskApiKey(creds.apiKey));
    assert.ok(!JSON.stringify(pub).includes(creds.apiSecret));
  });

  it('blocks cross-user decryption and detects ciphertext tampering via GCM AAD/AuthTag', () => {
    const rec = encryptUserVaultCredentials(
      'uid_alice',
      {
        apiKey: 'AliceApiKey0000111122223333',
        apiSecret: 'AliceSecret9999888877776666',
        env: 'testnet',
      },
      key,
      {
        spotTradingEnabled: true,
        futuresEnabled: false,
        withdrawalsDisabled: true,
        verifiedWithBinance: true,
      }
    );

    assert.throws(() => decryptUserVaultCredentials('uid_bob', rec, key), /UID mismatch/);

    const forged = { ...rec, userId: 'uid_bob' };
    assert.throws(() => decryptUserVaultCredentials('uid_bob', forged, key));

    const tampered = {
      ...rec,
      ciphertextHex: (rec.ciphertextHex.startsWith('ff') ? '00' : 'ff') + rec.ciphertextHex.slice(2),
    };
    assert.throws(() => decryptUserVaultCredentials('uid_alice', tampered, key));
  });

  it('rejects any Binance API key that has withdrawals enabled', () => {
    const blocked = evaluateBinanceApiRestrictions({
      enableWithdrawals: true,
      enableSpotAndMarginTrading: true,
      enableReading: true,
    });
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.withdrawalsDisabled, false);
    assert.match(blocked.reason, /Withdrawals/i);

    const allowed = evaluateBinanceApiRestrictions({
      enableWithdrawals: false,
      enableSpotAndMarginTrading: true,
      enableFutures: true,
      enableReading: true,
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.withdrawalsDisabled, true);

    assert.equal(validateBinanceCredentialInput('short', 'short').valid, false);
    assert.equal(
      validateBinanceCredentialInput('ValidKey1234567890', 'ValidSecret1234567890').valid,
      true
    );
  });
});
