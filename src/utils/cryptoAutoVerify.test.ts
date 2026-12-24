import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  DEFAULT_MERCHANT_USDT_NETWORK,
  DEFAULT_MERCHANT_USDT_WALLET,
  ERC20_TRANSFER_TOPIC0,
  OFFICIAL_USDT_BEP20_CONTRACT,
  OFFICIAL_USDT_TRC20_CONTRACT,
  isSafePublicHttpsRpcUrl,
  normalizeClaimedTxKey,
  resolveActiveMerchantUsdtWallet,
  verifyBscUsdtReceipt,
  verifyNowPaymentsIpnSignature,
  verifyTronScanUsdtPayload,
} from './cryptoAutoVerify';

const TEST_TRON_WALLET = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE';
const TEST_BSC_WALLET = '0x1234567890abcdef1234567890abcdef12345678';
const NOW = Date.parse('2026-12-20T12:00:00.000Z');

test('verifyTronScanUsdtPayload approves confirmed official USDT TRC20 transfer to exact wallet', () => {
  const res = verifyTronScanUsdtPayload({
    txHash: 'a'.repeat(64),
    expectedWallet: TEST_TRON_WALLET,
    nowMs: NOW,
    payload: {
      hash: 'a'.repeat(64),
      confirmed: true,
      contractRet: 'SUCCESS',
      timestamp: NOW - 60_000,
      trc20TransferInfo: [
        {
          contract_address: OFFICIAL_USDT_TRC20_CONTRACT,
          to_address: TEST_TRON_WALLET,
          from_address: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL',
          amount_str: '50000000', // 50 USDT (6 decimals)
          decimals: 6,
        },
      ],
    },
  });
  assert.equal(res.verified, true);
  assert.equal(res.amountUsdt, 50);
  assert.equal(res.network, 'TRC20');
});

test('verifyTronScanUsdtPayload rejects spoofed token, wrong recipient, unconfirmed, and stale tx', () => {
  const spoofed = verifyTronScanUsdtPayload({
    txHash: 'b'.repeat(64),
    expectedWallet: TEST_TRON_WALLET,
    nowMs: NOW,
    payload: {
      hash: 'b'.repeat(64),
      confirmed: true,
      contractRet: 'SUCCESS',
      timestamp: NOW - 60_000,
      trc20TransferInfo: [
        {
          contract_address: 'TFAKE11111111111111111111111111111',
          to_address: TEST_TRON_WALLET,
          amount_str: '50000000',
          decimals: 6,
        },
      ],
    },
  });
  assert.equal(spoofed.verified, false);

  const pending = verifyTronScanUsdtPayload({
    txHash: 'c'.repeat(64),
    expectedWallet: TEST_TRON_WALLET,
    nowMs: NOW,
    payload: {
      hash: 'c'.repeat(64),
      confirmed: false,
      contractRet: 'SUCCESS',
      timestamp: NOW - 30_000,
      trc20TransferInfo: [],
    },
  });
  assert.equal(pending.verified, false);
  assert.match(pending.reason || '', /pending/i);

  const stale = verifyTronScanUsdtPayload({
    txHash: 'd'.repeat(64),
    expectedWallet: TEST_TRON_WALLET,
    nowMs: NOW,
    payload: {
      hash: 'd'.repeat(64),
      confirmed: true,
      contractRet: 'SUCCESS',
      timestamp: NOW - 10 * 24 * 3600_000,
      trc20TransferInfo: [
        {
          contract_address: OFFICIAL_USDT_TRC20_CONTRACT,
          to_address: TEST_TRON_WALLET,
          amount_str: '25000000',
          decimals: 6,
        },
      ],
    },
  });
  assert.equal(stale.verified, false);
  assert.match(stale.reason || '', /7-day/i);
});

test('verifyBscUsdtReceipt approves confirmed official USDT BEP20 transfer and blocks spoofed contract', () => {
  const paddedTo = `0x${'0'.repeat(24)}${TEST_BSC_WALLET.slice(2)}`;
  const paddedFrom = `0x${'0'.repeat(24)}${'a'.repeat(40)}`;
  const amountHex = `0x${(25n * 10n ** 18n).toString(16)}`; // 25 USDT (18 decimals)

  const ok = verifyBscUsdtReceipt({
    txHash: `0x${'e'.repeat(64)}`,
    expectedWallet: TEST_BSC_WALLET,
    blockTimestampMs: NOW - 120_000,
    nowMs: NOW,
    receipt: {
      status: '0x1',
      logs: [
        {
          address: OFFICIAL_USDT_BEP20_CONTRACT,
          topics: [ERC20_TRANSFER_TOPIC0, paddedFrom, paddedTo],
          data: amountHex,
        },
      ],
    },
  });
  assert.equal(ok.verified, true);
  assert.equal(ok.amountUsdt, 25);

  const fake = verifyBscUsdtReceipt({
    txHash: `0x${'f'.repeat(64)}`,
    expectedWallet: TEST_BSC_WALLET,
    blockTimestampMs: NOW - 120_000,
    nowMs: NOW,
    receipt: {
      status: '0x1',
      logs: [
        {
          address: '0x000000000000000000000000000000000000dead',
          topics: [ERC20_TRANSFER_TOPIC0, paddedFrom, paddedTo],
          data: amountHex,
        },
      ],
    },
  });
  assert.equal(fake.verified, false);
});

test('verifyNowPaymentsIpnSignature validates canonical sorted HMAC-SHA512 signatures', () => {
  const secret = 'test_ipn_secret_12345';
  const payload = { price_amount: 50, payment_status: 'finished', order_id: 'fuel_1' };
  const canonical = JSON.stringify({ order_id: 'fuel_1', payment_status: 'finished', price_amount: 50 });
  const validSig = crypto.createHmac('sha512', secret).update(canonical, 'utf8').digest('hex');

  assert.equal(verifyNowPaymentsIpnSignature(payload, validSig, secret).valid, true);
  assert.equal(verifyNowPaymentsIpnSignature(payload, '0'.repeat(128), secret).valid, false);
  assert.equal(normalizeClaimedTxKey('0xABC', 'BEP20'), 'BEP20:0xabc');
});

test('isSafePublicHttpsRpcUrl blocks private/loopback/http SSRF endpoints', () => {
  assert.equal(isSafePublicHttpsRpcUrl('https://bsc-dataseed.binance.org'), true);
  assert.equal(isSafePublicHttpsRpcUrl('http://bsc-dataseed.binance.org'), false);
  assert.equal(isSafePublicHttpsRpcUrl('https://127.0.0.1/rpc'), false);
  assert.equal(isSafePublicHttpsRpcUrl('https://169.254.169.254/latest/meta-data'), false);
});

test('resolveActiveMerchantUsdtWallet enforces admin override > env > default BEP20 wallet', () => {
  const def = resolveActiveMerchantUsdtWallet({});
  assert.equal(def.wallet, DEFAULT_MERCHANT_USDT_WALLET);
  assert.equal(def.network, DEFAULT_MERCHANT_USDT_NETWORK);
  assert.equal(def.source, 'default');

  const fromEnv = resolveActiveMerchantUsdtWallet({
    envWallet: TEST_TRON_WALLET,
    envNetwork: 'TRC20',
  });
  assert.equal(fromEnv.wallet, TEST_TRON_WALLET);
  assert.equal(fromEnv.network, 'TRC20');
  assert.equal(fromEnv.source, 'env');

  const fromOverride = resolveActiveMerchantUsdtWallet({
    overrideWallet: TEST_BSC_WALLET,
    overrideNetwork: 'BEP20',
    envWallet: TEST_TRON_WALLET,
    envNetwork: 'TRC20',
  });
  assert.equal(fromOverride.wallet, TEST_BSC_WALLET);
  assert.equal(fromOverride.network, 'BEP20');
  assert.equal(fromOverride.source, 'admin_override');

  // Invalid override (network mismatch) safely falls back to env, then default
  const fallbackToDefault = resolveActiveMerchantUsdtWallet({
    overrideWallet: 'not-a-wallet',
    overrideNetwork: 'BEP20',
    envWallet: TEST_BSC_WALLET,
    envNetwork: 'TRC20', // mismatched network
  });
  assert.equal(fallbackToDefault.wallet, DEFAULT_MERCHANT_USDT_WALLET);
  assert.equal(fallbackToDefault.network, 'BEP20');
  assert.equal(fallbackToDefault.source, 'default');
});
