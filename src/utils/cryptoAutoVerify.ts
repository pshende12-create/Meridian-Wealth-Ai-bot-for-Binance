import crypto from 'node:crypto';

export type UsdtNetwork = 'TRC20' | 'BEP20';

// Official Tether USDT contract addresses (strict allowlist to block fake/spoofed tokens)
export const OFFICIAL_USDT_TRC20_CONTRACT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
export const OFFICIAL_USDT_BEP20_CONTRACT = '0x55d398326f99059ff775485246999027b3197955';
export const ERC20_TRANSFER_TOPIC0 =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

export interface OnChainVerifyResult {
  verified: boolean;
  network: UsdtNetwork;
  txHash: string;
  amountUsdt: number;
  toAddress: string;
  fromAddress: string;
  timestampMs: number;
  reason?: string;
}

export interface ClaimedCryptoTxRecord {
  txKey: string;
  txHash: string;
  network: UsdtNetwork;
  amountUsdt: number;
  payerEmail: string;
  toAddress: string;
  verifiedAtIso: string;
  source: 'trongrid' | 'tronscan' | 'bsc_rpc' | 'nowpayments_ipn';
}

export const DEFAULT_MERCHANT_USDT_WALLET = '0xb6c4271d78dffd60c13061af893d2fa5a15e9416';
export const DEFAULT_MERCHANT_USDT_NETWORK: UsdtNetwork = 'BEP20';
export type MerchantWalletSource = 'admin_override' | 'env' | 'default';

export function isValidUsdtMerchantWallet(address: string, network: UsdtNetwork): boolean {
  const clean = address.trim();
  if (network === 'BEP20') {
    return /^0x[a-fA-F0-9]{40}$/.test(clean);
  }
  return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(clean);
}

export function normalizeUsdtNetwork(raw?: string | null): UsdtNetwork | null {
  const clean = String(raw || '').trim().toUpperCase();
  if (clean === 'BEP20' || clean === 'BSC') return 'BEP20';
  if (clean === 'TRC20' || clean === 'TRON') return 'TRC20';
  return null;
}

export function resolveActiveMerchantUsdtWallet(params: {
  overrideWallet?: string | null;
  overrideNetwork?: string | null;
  envWallet?: string | null;
  envNetwork?: string | null;
}): { wallet: string; network: UsdtNetwork; source: MerchantWalletSource } {
  const tryCandidate = (
    rawWallet?: string | null,
    rawNetwork?: string | null
  ): { wallet: string; network: UsdtNetwork } | null => {
    const wallet = String(rawWallet || '').trim();
    if (!wallet) return null;
    const explicitNet = normalizeUsdtNetwork(rawNetwork);
    if (explicitNet) {
      return isValidUsdtMerchantWallet(wallet, explicitNet)
        ? { wallet, network: explicitNet }
        : null;
    }
    if (isValidUsdtMerchantWallet(wallet, 'BEP20')) {
      return { wallet, network: 'BEP20' };
    }
    if (isValidUsdtMerchantWallet(wallet, 'TRC20')) {
      return { wallet, network: 'TRC20' };
    }
    return null;
  };

  const fromOverride = tryCandidate(params.overrideWallet, params.overrideNetwork);
  if (fromOverride) {
    return { ...fromOverride, source: 'admin_override' };
  }

  const fromEnv = tryCandidate(params.envWallet, params.envNetwork);
  if (fromEnv) {
    return { ...fromEnv, source: 'env' };
  }

  return {
    wallet: DEFAULT_MERCHANT_USDT_WALLET,
    network: DEFAULT_MERCHANT_USDT_NETWORK,
    source: 'default',
  };
}

export function normalizeClaimedTxKey(txHash: string, network: UsdtNetwork): string {
  return `${network}:${txHash.trim().toLowerCase()}`;
}

export function isSafePublicHttpsRpcUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Verifies a TRC20 USDT transfer from TronScan `/api/transaction-info?hash=...` JSON payload.
 * Strictly enforces: confirmed tx, SUCCESS execution, official USDT TRC20 contract,
 * exact recipient wallet match, recent timestamp, and minimum amount.
 */
export function verifyTronScanUsdtPayload(params: {
  payload: unknown;
  txHash: string;
  expectedWallet: string;
  minAmountUsdt?: number;
  maxAgeMs?: number;
  nowMs?: number;
}): OnChainVerifyResult {
  const txHash = params.txHash.trim().toLowerCase();
  const expectedWallet = params.expectedWallet.trim();
  const minAmount = params.minAmountUsdt ?? 1;
  const maxAgeMs = params.maxAgeMs ?? 7 * 24 * 3600_000;
  const nowMs = params.nowMs ?? Date.now();

  const fail = (reason: string): OnChainVerifyResult => ({
    verified: false,
    network: 'TRC20',
    txHash,
    amountUsdt: 0,
    toAddress: '',
    fromAddress: '',
    timestampMs: 0,
    reason,
  });

  if (!isValidUsdtMerchantWallet(expectedWallet, 'TRC20')) {
    return fail('Merchant TRC20 wallet address is invalid or not configured.');
  }
  if (!params.payload || typeof params.payload !== 'object') {
    return fail('Transaction not found on TRON network yet. Wait 1–2 minutes and retry.');
  }
  const tx = params.payload as {
    hash?: string;
    confirmed?: boolean;
    contractRet?: string;
    timestamp?: number;
    trc20TransferInfo?: Array<{
      contract_address?: string;
      to_address?: string;
      from_address?: string;
      amount_str?: string;
      decimals?: number;
      symbol?: string;
    }>;
  };

  if (!tx.hash) {
    return fail('Transaction not found on TRON network yet. Wait 1–2 minutes and retry.');
  }
  if (tx.confirmed !== true) {
    return fail('Transaction is still pending blockchain confirmation. Please retry in ~1 minute.');
  }
  if (tx.contractRet && String(tx.contractRet).toUpperCase() !== 'SUCCESS') {
    return fail(`On-chain transaction failed (${tx.contractRet}). No credit issued.`);
  }
  const timestampMs = Number(tx.timestamp || 0);
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) {
    return fail('Transaction timestamp unavailable for verification.');
  }
  if (nowMs - timestampMs > maxAgeMs) {
    return fail('Transaction is older than the 7-day auto-approval window.');
  }

  const transfers = Array.isArray(tx.trc20TransferInfo) ? tx.trc20TransferInfo : [];
  const matching = transfers.find(
    (tr) =>
      String(tr.contract_address || '').trim() === OFFICIAL_USDT_TRC20_CONTRACT &&
      String(tr.to_address || '').trim() === expectedWallet
  );

  if (!matching) {
    return fail(
      'No official USDT (TRC20) transfer to the app owner wallet was found in this transaction.'
    );
  }

  const decimals = Number.isFinite(Number(matching.decimals)) ? Number(matching.decimals) : 6;
  const rawStr = String(matching.amount_str || '').trim();
  if (!/^\d+$/.test(rawStr)) {
    return fail('Invalid transfer amount encoding on chain.');
  }
  const divisor = 10 ** decimals;
  const amountUsdt = Number((Number(BigInt(rawStr)) / divisor).toFixed(4));
  if (!Number.isFinite(amountUsdt) || amountUsdt < minAmount) {
    return fail(`Received ${amountUsdt.toFixed(2)} USDT, which is below the minimum ${minAmount} USDT.`);
  }

  return {
    verified: true,
    network: 'TRC20',
    txHash,
    amountUsdt,
    toAddress: expectedWallet,
    fromAddress: String(matching.from_address || '').trim(),
    timestampMs,
  };
}

/**
 * Verifies a BEP20 USDT transfer from BSC JSON-RPC `eth_getTransactionReceipt` + block timestamp.
 * Strictly enforces: receipt status 0x1, official USDT BEP20 contract address,
 * ERC-20 Transfer topic0, exact recipient wallet match, recent timestamp, and minimum amount.
 */
export function verifyBscUsdtReceipt(params: {
  receipt: unknown;
  blockTimestampMs: number;
  txHash: string;
  expectedWallet: string;
  minAmountUsdt?: number;
  maxAgeMs?: number;
  nowMs?: number;
}): OnChainVerifyResult {
  const txHash = params.txHash.trim().toLowerCase();
  const expectedWallet = params.expectedWallet.trim().toLowerCase();
  const minAmount = params.minAmountUsdt ?? 1;
  const maxAgeMs = params.maxAgeMs ?? 7 * 24 * 3600_000;
  const nowMs = params.nowMs ?? Date.now();

  const fail = (reason: string): OnChainVerifyResult => ({
    verified: false,
    network: 'BEP20',
    txHash,
    amountUsdt: 0,
    toAddress: '',
    fromAddress: '',
    timestampMs: 0,
    reason,
  });

  if (!isValidUsdtMerchantWallet(expectedWallet, 'BEP20')) {
    return fail('Merchant BEP20 wallet address is invalid or not configured.');
  }
  if (!params.receipt || typeof params.receipt !== 'object') {
    return fail('Transaction not mined on BNB Smart Chain yet. Please retry in ~30 seconds.');
  }
  const receipt = params.receipt as {
    status?: string;
    logs?: Array<{ address?: string; topics?: string[]; data?: string }>;
  };

  if (String(receipt.status || '').toLowerCase() !== '0x1') {
    return fail('On-chain BEP20 transaction failed or reverted.');
  }

  const tsMs = Number(params.blockTimestampMs || 0);
  if (!Number.isFinite(tsMs) || tsMs <= 0) {
    return fail('Unable to confirm block timestamp for this transaction.');
  }
  if (nowMs - tsMs > maxAgeMs) {
    return fail('Transaction is older than the 7-day auto-approval window.');
  }

  const targetPadded = `0x${'0'.repeat(24)}${expectedWallet.slice(2)}`;
  const logs = Array.isArray(receipt.logs) ? receipt.logs : [];
  let totalRaw = 0n;
  let fromAddr = '';

  for (const log of logs) {
    const addr = String(log.address || '').toLowerCase();
    const topics = Array.isArray(log.topics) ? log.topics.map((t) => String(t).toLowerCase()) : [];
    if (
      addr === OFFICIAL_USDT_BEP20_CONTRACT &&
      topics.length >= 3 &&
      topics[0] === ERC20_TRANSFER_TOPIC0 &&
      topics[2] === targetPadded
    ) {
      const dataHex = String(log.data || '0x0');
      if (/^0x[0-9a-fA-F]+$/.test(dataHex)) {
        totalRaw += BigInt(dataHex);
        if (!fromAddr && topics[1]?.length === 66) {
          fromAddr = `0x${topics[1].slice(26)}`;
        }
      }
    }
  }

  if (totalRaw <= 0n) {
    return fail(
      'No official USDT (BEP20) transfer to the app owner wallet was found in this transaction.'
    );
  }

  // BSC-USD (USDT BEP20) uses 18 decimals
  const whole = totalRaw / 10n ** 18n;
  const frac = (totalRaw % 10n ** 18n) / 10n ** 14n; // 4 decimals
  const amountUsdt = Number(`${whole.toString()}.${frac.toString().padStart(4, '0')}`);

  if (!Number.isFinite(amountUsdt) || amountUsdt < minAmount) {
    return fail(`Received ${amountUsdt.toFixed(2)} USDT, which is below the minimum ${minAmount} USDT.`);
  }

  return {
    verified: true,
    network: 'BEP20',
    txHash,
    amountUsdt,
    toAddress: expectedWallet,
    fromAddress: fromAddr,
    timestampMs: tsMs,
  };
}

/**
 * Verifies NOWPayments IPN webhook signature (`x-nowpayments-sig` HMAC-SHA512 of sorted JSON keys)
 * using constant-time comparison.
 */
export function verifyNowPaymentsIpnSignature(
  payloadObj: Record<string, unknown>,
  signatureHex: string,
  ipnSecret: string
): { valid: boolean; reason?: string } {
  const secret = ipnSecret.trim();
  const cleanSig = signatureHex.trim().toLowerCase();
  if (!secret) {
    return { valid: false, reason: 'NOWPAYMENTS_IPN_SECRET is not configured on the server.' };
  }
  if (!/^[0-9a-f]{128}$/.test(cleanSig)) {
    return { valid: false, reason: 'Invalid NOWPayments HMAC-SHA512 signature format.' };
  }
  const sortRecursive = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(sortRecursive);
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      return Object.keys(obj)
        .sort()
        .reduce<Record<string, unknown>>((acc, k) => {
          acc[k] = sortRecursive(obj[k]);
          return acc;
        }, {});
    }
    return val;
  };
  const canonicalJson = JSON.stringify(sortRecursive(payloadObj));
  const expected = crypto.createHmac('sha512', secret).update(canonicalJson, 'utf8').digest('hex');
  const bufA = Buffer.from(cleanSig, 'hex');
  const bufB = Buffer.from(expected, 'hex');
  if (bufA.length !== bufB.length) {
    return { valid: false, reason: 'Signature length mismatch.' };
  }
  return crypto.timingSafeEqual(bufA, bufB)
    ? { valid: true }
    : { valid: false, reason: 'NOWPayments IPN signature verification failed.' };
}
