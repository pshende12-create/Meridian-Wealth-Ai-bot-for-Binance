/**
 * Multi-User AES-256-GCM Encrypted Binance API Key Vault (Server-Side Only)
 *
 * Security invariants:
 *  - API keys & secrets are encrypted with AES-256-GCM using a 32-byte key
 *    derived via scrypt from `process.env.VAULT_MASTER_KEY` (with an ephemeral
 *    per-boot randomBytes(32) fallback when unset in preview).
 *  - Each record uses a unique 12-byte random IV + 16-byte GCM auth tag +
 *    userId bound as Additional Authenticated Data (AAD) so ciphertext from
 *    User A can NEVER be decrypted under User B's UID.
 *  - Plaintext secrets are NEVER returned to the browser after save; only
 *    masked last-4 hints (`****ABCD`) and permission metadata are returned.
 *  - Keys with Binance withdrawal permission (`enableWithdrawals: true`) are
 *    strictly rejected before activation.
 */

import crypto from 'node:crypto';

export type VaultBinanceEnv = 'live_global' | 'live_us' | 'testnet';

export interface VaultPlaintextCredentials {
  apiKey: string;
  apiSecret: string;
  env: VaultBinanceEnv;
  label?: string;
}

export interface EncryptedVaultRecord {
  userId: string;
  env: VaultBinanceEnv;
  label: string;
  apiKeyMasked: string;
  ivHex: string;
  authTagHex: string;
  ciphertextHex: string;
  spotTradingEnabled: boolean;
  futuresEnabled: boolean;
  withdrawalsDisabled: boolean;
  verifiedWithBinance: boolean;
  updatedAtIso: string;
}

export interface PublicVaultSummary {
  connected: boolean;
  userId: string;
  env: VaultBinanceEnv;
  label: string;
  apiKeyMasked: string;
  spotTradingEnabled: boolean;
  futuresEnabled: boolean;
  withdrawalsDisabled: boolean;
  verifiedWithBinance: boolean;
  encryptionCipher: 'AES-256-GCM';
  persistentMasterKeyConfigured: boolean;
  updatedAtIso: string | null;
}

export interface BinanceApiRestrictionCheckInput {
  enableWithdrawals?: boolean;
  enableSpotAndMarginTrading?: boolean;
  enableFutures?: boolean;
  enableReading?: boolean;
}

export interface BinanceApiRestrictionCheckResult {
  allowed: boolean;
  withdrawalsDisabled: boolean;
  spotTradingEnabled: boolean;
  futuresEnabled: boolean;
  reason: string;
}

const VALID_ENVS = new Set<VaultBinanceEnv>(['live_global', 'live_us', 'testnet']);
const KEY_SALT = 'smart-investment-ai-vault-v1-salt';

export function deriveVaultKey(masterSecret: string | Buffer): Buffer {
  if (Buffer.isBuffer(masterSecret) && masterSecret.length === 32) {
    return masterSecret;
  }
  const secretStr = typeof masterSecret === 'string' ? masterSecret : masterSecret.toString('hex');
  return crypto.scryptSync(secretStr, KEY_SALT, 32);
}

export function sanitizeVaultEnv(raw: unknown): VaultBinanceEnv {
  const s = String(raw || '').trim() as VaultBinanceEnv;
  return VALID_ENVS.has(s) ? s : 'live_global';
}

export function validateBinanceCredentialInput(
  apiKey: unknown,
  apiSecret: unknown
): { valid: boolean; apiKey: string; apiSecret: string; error?: string } {
  const cleanKey = String(apiKey || '').trim();
  const cleanSecret = String(apiSecret || '').trim();
  if (cleanKey.length < 16 || cleanKey.length > 128 || /\s/.test(cleanKey)) {
    return {
      valid: false,
      apiKey: '',
      apiSecret: '',
      error: 'Enter a valid Binance API Key (16–128 characters, no spaces).',
    };
  }
  if (cleanSecret.length < 16 || cleanSecret.length > 128 || /\s/.test(cleanSecret)) {
    return {
      valid: false,
      apiKey: '',
      apiSecret: '',
      error: 'Enter a valid Binance API Secret (16–128 characters, no spaces).',
    };
  }
  return { valid: true, apiKey: cleanKey, apiSecret: cleanSecret };
}

export function maskApiKey(apiKey: string): string {
  const clean = apiKey.trim();
  if (clean.length <= 8) return '****';
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
}

export function evaluateBinanceApiRestrictions(
  restrictions: BinanceApiRestrictionCheckInput
): BinanceApiRestrictionCheckResult {
  if (restrictions.enableWithdrawals === true) {
    return {
      allowed: false,
      withdrawalsDisabled: false,
      spotTradingEnabled: Boolean(restrictions.enableSpotAndMarginTrading),
      futuresEnabled: Boolean(restrictions.enableFutures),
      reason:
        'SECURITY BLOCK: Withdrawals are enabled on this Binance API key. Disable "Enable Withdrawals" in Binance API Management and retry.',
    };
  }
  if (restrictions.enableReading === false) {
    return {
      allowed: false,
      withdrawalsDisabled: true,
      spotTradingEnabled: Boolean(restrictions.enableSpotAndMarginTrading),
      futuresEnabled: Boolean(restrictions.enableFutures),
      reason: 'Binance API key must have "Enable Reading" enabled.',
    };
  }
  return {
    allowed: true,
    withdrawalsDisabled: true,
    spotTradingEnabled: Boolean(restrictions.enableSpotAndMarginTrading),
    futuresEnabled: Boolean(restrictions.enableFutures),
    reason: 'Zero-withdrawal guard passed.',
  };
}

export function encryptUserVaultCredentials(
  userId: string,
  creds: VaultPlaintextCredentials,
  derivedKey32: Buffer,
  meta: {
    spotTradingEnabled: boolean;
    futuresEnabled: boolean;
    withdrawalsDisabled: boolean;
    verifiedWithBinance: boolean;
  }
): EncryptedVaultRecord {
  const cleanUid = userId.trim();
  if (!cleanUid || cleanUid.length > 128) {
    throw new Error('Invalid userId for vault encryption');
  }
  if (derivedKey32.length !== 32) {
    throw new Error('Vault key must be exactly 32 bytes');
  }
  if (!meta.withdrawalsDisabled) {
    throw new Error('Cannot store credentials with withdrawals enabled');
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', derivedKey32, iv);
  cipher.setAAD(Buffer.from(`uid:${cleanUid}`, 'utf8'));

  const payload = JSON.stringify({
    apiKey: creds.apiKey,
    apiSecret: creds.apiSecret,
    env: sanitizeVaultEnv(creds.env),
  });
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    userId: cleanUid,
    env: sanitizeVaultEnv(creds.env),
    label: (creds.label || 'My Binance Account').trim().slice(0, 48) || 'My Binance Account',
    apiKeyMasked: maskApiKey(creds.apiKey),
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    ciphertextHex: encrypted.toString('hex'),
    spotTradingEnabled: Boolean(meta.spotTradingEnabled),
    futuresEnabled: Boolean(meta.futuresEnabled),
    withdrawalsDisabled: true,
    verifiedWithBinance: Boolean(meta.verifiedWithBinance),
    updatedAtIso: new Date().toISOString(),
  };
}

export function decryptUserVaultCredentials(
  userId: string,
  record: EncryptedVaultRecord,
  derivedKey32: Buffer
): VaultPlaintextCredentials {
  const cleanUid = userId.trim();
  if (record.userId !== cleanUid) {
    throw new Error('Vault UID mismatch');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    derivedKey32,
    Buffer.from(record.ivHex, 'hex')
  );
  decipher.setAAD(Buffer.from(`uid:${cleanUid}`, 'utf8'));
  decipher.setAuthTag(Buffer.from(record.authTagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(record.ciphertextHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');

  const parsed = JSON.parse(decrypted) as {
    apiKey: string;
    apiSecret: string;
    env: VaultBinanceEnv;
  };
  return {
    apiKey: parsed.apiKey,
    apiSecret: parsed.apiSecret,
    env: sanitizeVaultEnv(parsed.env),
    label: record.label,
  };
}

export function toPublicVaultSummary(
  userId: string,
  record: EncryptedVaultRecord | null,
  persistentMasterKeyConfigured: boolean
): PublicVaultSummary {
  if (!record) {
    return {
      connected: false,
      userId,
      env: 'live_global',
      label: '',
      apiKeyMasked: '',
      spotTradingEnabled: false,
      futuresEnabled: false,
      withdrawalsDisabled: true,
      verifiedWithBinance: false,
      encryptionCipher: 'AES-256-GCM',
      persistentMasterKeyConfigured,
      updatedAtIso: null,
    };
  }
  return {
    connected: true,
    userId: record.userId,
    env: record.env,
    label: record.label,
    apiKeyMasked: record.apiKeyMasked,
    spotTradingEnabled: record.spotTradingEnabled,
    futuresEnabled: record.futuresEnabled,
    withdrawalsDisabled: record.withdrawalsDisabled,
    verifiedWithBinance: record.verifiedWithBinance,
    encryptionCipher: 'AES-256-GCM',
    persistentMasterKeyConfigured,
    updatedAtIso: record.updatedAtIso,
  };
}
