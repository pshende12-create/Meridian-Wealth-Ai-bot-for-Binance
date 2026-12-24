import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBinanceSpotChecklistSteps,
  calcMinFreeUsdtForOrder,
  DEFAULT_BINANCE_LIVE_RISK_PREFS,
  evaluateBinanceKeyPermissions,
  getBinanceAutoDetectCandidates,
  normalizeBinanceSpotPair,
  parseValidPublicIp,
  resolveBinanceTradeEndpoint,
  sanitizeLiveRiskPrefs,
  validateLiveOrderGuardrails,
  type BinanceLiveConnectionStatus,
} from './binanceLiveSetup';

test('resolveBinanceTradeEndpoint strictly enforces Binance HTTPS allowlist and blocks SSRF', () => {
  const testnet = resolveBinanceTradeEndpoint('testnet');
  assert.equal(testnet.origin, 'https://testnet.binance.vision');
  assert.equal(testnet.environment, 'testnet');

  const liveGlobal = resolveBinanceTradeEndpoint('live_global');
  assert.equal(liveGlobal.origin, 'https://api.binance.com');
  assert.equal(liveGlobal.environment, 'live_global');

  const liveUs = resolveBinanceTradeEndpoint('live_us');
  assert.equal(liveUs.origin, 'https://api.binance.us');
  assert.equal(liveUs.environment, 'live_us');

  // SSRF / non-HTTPS / metadata host attempts must safely fall back to allowlisted default
  const ssrfMetadata = resolveBinanceTradeEndpoint('testnet', 'http://169.254.169.254/latest/meta-data');
  assert.equal(ssrfMetadata.origin, 'https://testnet.binance.vision');

  const ssrfLocal = resolveBinanceTradeEndpoint('live_global', 'https://127.0.0.1:8080');
  assert.equal(ssrfLocal.origin, 'https://api.binance.com');

  const ssrfEvil = resolveBinanceTradeEndpoint('testnet', 'https://evil-binance.example.com');
  assert.equal(ssrfEvil.origin, 'https://testnet.binance.vision');

  // Allowlisted custom override works cleanly
  const validOverride = resolveBinanceTradeEndpoint('testnet', 'https://api.binance.us');
  assert.equal(validOverride.origin, 'https://api.binance.us');
  assert.equal(validOverride.environment, 'live_us');
});

test('normalizeBinanceSpotPair normalizes tickers and pair labels cleanly', () => {
  assert.equal(normalizeBinanceSpotPair('BTC'), 'BTCUSDT');
  assert.equal(normalizeBinanceSpotPair('sol/usdt'), 'SOLUSDT');
  assert.equal(normalizeBinanceSpotPair('ETHUSDT'), 'ETHUSDT');
  assert.equal(normalizeBinanceSpotPair(''), '');
});

test('validateLiveOrderGuardrails blocks withdrawals-enabled keys, vault breaches, and weak R:R', () => {
  // 1. Valid Test Order passes all 5 checks
  const valid = validateLiveOrderGuardrails({
    symbol: 'SOL/USDT',
    side: 'BUY',
    executionMode: 'binance_test_order',
    quoteOrderUsdt: 100,
    entryPrice: 200,
    stopLossPrice: 192, // risk = 8
    takeProfitPrice: 224, // reward = 24 -> 3.0 R:R
    maxOrderUsdt: 250,
    reserveVaultPct: 30,
    availableUsdt: 1000,
    totalUsdtEquity: 1000,
    serverLiveFlagEnabled: false,
    permissionsVerified: true,
    withdrawalsEnabled: false,
  });
  assert.equal(valid.allowed, true);
  assert.equal(valid.normalizedPair, 'SOLUSDT');
  assert.equal(valid.rewardToRiskRatio, 3);
  assert.equal(valid.vaultFloorUsdt, 300);

  // 2. Hard block when Withdrawals permission is enabled on the API key
  const withWithdrawals = validateLiveOrderGuardrails({
    symbol: 'BTC/USDT',
    side: 'BUY',
    executionMode: 'binance_live_spot',
    quoteOrderUsdt: 100,
    entryPrice: 100000,
    stopLossPrice: 97000,
    takeProfitPrice: 109000,
    maxOrderUsdt: 500,
    reserveVaultPct: 30,
    availableUsdt: 1000,
    totalUsdtEquity: 1000,
    serverLiveFlagEnabled: true,
    permissionsVerified: true,
    withdrawalsEnabled: true,
  });
  assert.equal(withWithdrawals.allowed, false);
  assert.match(withWithdrawals.blockingReason || '', /Withdrawals/i);

  // 3. Blocks orders that would breach the 30% USDT Safety Vault floor
  const vaultBreach = validateLiveOrderGuardrails({
    symbol: 'ETH',
    side: 'BUY',
    executionMode: 'binance_test_order',
    quoteOrderUsdt: 750,
    entryPrice: 4000,
    stopLossPrice: 3880,
    takeProfitPrice: 4360,
    maxOrderUsdt: 1000,
    reserveVaultPct: 30,
    availableUsdt: 1000,
    totalUsdtEquity: 1000,
    serverLiveFlagEnabled: true,
    permissionsVerified: true,
    withdrawalsEnabled: false,
  });
  assert.equal(vaultBreach.allowed, false);
  assert.match(vaultBreach.blockingReason || '', /Safety Vault/i);

  // 4. Blocks weak R:R (< 2.5) and non-allowlisted pairs
  const weakRr = validateLiveOrderGuardrails({
    symbol: 'BTC',
    side: 'BUY',
    executionMode: 'paper',
    quoteOrderUsdt: 50,
    entryPrice: 100,
    stopLossPrice: 95,
    takeProfitPrice: 105, // 1:1 R:R
    maxOrderUsdt: 100,
    reserveVaultPct: 30,
    availableUsdt: 1000,
    totalUsdtEquity: 1000,
    serverLiveFlagEnabled: false,
    permissionsVerified: false,
    withdrawalsEnabled: false,
  });
  assert.equal(weakRr.allowed, false);
  assert.match(weakRr.blockingReason || '', /Risk-Reward/i);

  const nonAllowlisted = validateLiveOrderGuardrails({
    symbol: 'SCAMCOIN',
    side: 'BUY',
    executionMode: 'paper',
    quoteOrderUsdt: 50,
    entryPrice: 100,
    stopLossPrice: 95,
    takeProfitPrice: 115,
    maxOrderUsdt: 100,
    reserveVaultPct: 30,
    availableUsdt: 1000,
    totalUsdtEquity: 1000,
    serverLiveFlagEnabled: false,
    permissionsVerified: false,
    withdrawalsEnabled: false,
  });
  assert.equal(nonAllowlisted.allowed, false);
  assert.match(nonAllowlisted.blockingReason || '', /allowlist/i);

  // 5. Blocks Live Spot mode unless serverLiveFlagEnabled is true
  const liveUnarmed = validateLiveOrderGuardrails({
    symbol: 'BTC',
    side: 'BUY',
    executionMode: 'binance_live_spot',
    quoteOrderUsdt: 50,
    entryPrice: 100,
    stopLossPrice: 95,
    takeProfitPrice: 115,
    maxOrderUsdt: 100,
    reserveVaultPct: 30,
    availableUsdt: 1000,
    totalUsdtEquity: 1000,
    serverLiveFlagEnabled: false,
    permissionsVerified: true,
    withdrawalsEnabled: false,
  });
  assert.equal(liveUnarmed.allowed, false);
  assert.match(liveUnarmed.blockingReason || '', /BINANCE_LIVE_TRADING_ENABLED/);
});

test('sanitizeLiveRiskPrefs clamps vault floor >= 30% and per-trade cap >= $10', () => {
  const sanitized = sanitizeLiveRiskPrefs({
    executionMode: 'binance_test_order',
    maxOrderUsdt: 2,
    reserveVaultPct: 5,
    autoAttachOco: false,
  });
  assert.equal(sanitized.executionMode, 'binance_test_order');
  assert.equal(sanitized.maxOrderUsdt, 10);
  assert.equal(sanitized.reserveVaultPct, 30);
  assert.equal(sanitized.autoAttachOco, false);
});

test('buildBinanceSpotChecklistSteps reflects awaiting, withdrawal-blocked, and verified states', () => {
  const awaiting = buildBinanceSpotChecklistSteps(null, DEFAULT_BINANCE_LIVE_RISK_PREFS);
  assert.equal(awaiting.length, 4);
  assert.equal(awaiting[0].status, 'active');
  assert.equal(awaiting[2].status, 'pending');

  const blockedStatus: BinanceLiveConnectionStatus = {
    configured: true,
    connected: false,
    status: 'withdrawal_blocked',
    environment: 'live_global',
    endpointHost: 'api.binance.com',
    serverLiveTradingEnabled: false,
    spotTradingEnabled: true,
    withdrawalsDisabled: false,
    permissionsVerified: false,
    freeUsdtBalance: 500,
    totalSpotUsdtEstimate: 500,
    safetyVaultFloorUsdt: 150,
    deployableUsdt: 350,
    requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
    checkedAtIso: '2026-12-06T00:00:00.000Z',
    message: 'Withdrawals enabled',
  };
  const blockedSteps = buildBinanceSpotChecklistSteps(blockedStatus, DEFAULT_BINANCE_LIVE_RISK_PREFS);
  assert.equal(blockedSteps[2].status, 'blocked');

  const verifiedStatus: BinanceLiveConnectionStatus = {
    ...blockedStatus,
    connected: true,
    status: 'connected',
    withdrawalsDisabled: true,
    permissionsVerified: true,
    serverLiveTradingEnabled: true,
  };
  const liveSteps = buildBinanceSpotChecklistSteps(verifiedStatus, {
    ...DEFAULT_BINANCE_LIVE_RISK_PREFS,
    executionMode: 'binance_live_spot',
  });
  assert.equal(liveSteps.every((s) => s.status === 'complete'), true);
});

test('DEFAULT_BINANCE_LIVE_RISK_PREFS starts safely at $10 cap and supports raising limits', () => {
  assert.equal(DEFAULT_BINANCE_LIVE_RISK_PREFS.maxOrderUsdt, 10);
  assert.equal(DEFAULT_BINANCE_LIVE_RISK_PREFS.reserveVaultPct, 30);

  // $10 test trade passes with $15 free USDT at 30% vault lock
  assert.equal(calcMinFreeUsdtForOrder(10, 30), 14.29);
  const tenDollarLive = validateLiveOrderGuardrails({
    symbol: 'BTC/USDT',
    side: 'BUY',
    executionMode: 'binance_live_spot',
    quoteOrderUsdt: 10,
    entryPrice: 100000,
    stopLossPrice: 97000,
    takeProfitPrice: 109000,
    maxOrderUsdt: DEFAULT_BINANCE_LIVE_RISK_PREFS.maxOrderUsdt,
    reserveVaultPct: DEFAULT_BINANCE_LIVE_RISK_PREFS.reserveVaultPct,
    availableUsdt: 15,
    totalUsdtEquity: 15,
    serverLiveFlagEnabled: true,
    permissionsVerified: true,
    withdrawalsEnabled: false,
  });
  assert.equal(tenDollarLive.allowed, true);

  // User can freely raise limit (e.g., to $250) and place larger orders
  const raised = sanitizeLiveRiskPrefs({
    ...DEFAULT_BINANCE_LIVE_RISK_PREFS,
    maxOrderUsdt: 250,
  });
  assert.equal(raised.maxOrderUsdt, 250);
});

test('evaluateBinanceKeyPermissions verifies real Binance API key restrictions accurately', () => {
  // Real Binance account where API key has Withdrawals OFF & Spot ON -> verified!
  const liveSafe = evaluateBinanceKeyPermissions({
    environment: 'live_global',
    accountCanTrade: true,
    apiRestrictions: {
      enableWithdrawals: false,
      enableSpotAndMarginTrading: true,
      enableReading: true,
      ipRestrict: true,
    },
  });
  assert.equal(liveSafe.withdrawalsDisabled, true);
  assert.equal(liveSafe.spotTradingEnabled, true);
  assert.equal(liveSafe.permissionsVerified, true);
  assert.equal(liveSafe.ipRestricted, true);

  // Real Binance API key with Withdrawals ON -> HARD BLOCKED
  const liveUnsafe = evaluateBinanceKeyPermissions({
    environment: 'live_global',
    accountCanTrade: true,
    apiRestrictions: {
      enableWithdrawals: true,
      enableSpotAndMarginTrading: true,
    },
  });
  assert.equal(liveUnsafe.withdrawalsDisabled, false);
  assert.equal(liveUnsafe.permissionsVerified, false);

  // Live SAPI failure -> fails closed safely
  const liveSapiErr = evaluateBinanceKeyPermissions({
    environment: 'live_global',
    accountCanTrade: true,
    apiRestrictions: null,
    apiRestrictionsError: 'HTTP 403',
  });
  assert.equal(liveSapiErr.permissionsVerified, false);
  assert.match(liveSapiErr.verificationError || '', /403/);

  // Testnet does not expose SAPI and has no real withdrawals
  const testnetOk = evaluateBinanceKeyPermissions({
    environment: 'testnet',
    accountCanTrade: true,
  });
  assert.equal(testnetOk.withdrawalsDisabled, true);
  assert.equal(testnetOk.permissionsVerified, true);
});

test('parseValidPublicIp accepts public IPv4/IPv6 and rejects private/loopback/invalid values', () => {
  assert.equal(parseValidPublicIp(' 34.80.12.99 \n'), '34.80.12.99');
  assert.equal(parseValidPublicIp('2600:1900:4000::1'), '2600:1900:4000::1');

  assert.equal(parseValidPublicIp('127.0.0.1'), null);
  assert.equal(parseValidPublicIp('10.0.0.5'), null);
  assert.equal(parseValidPublicIp('169.254.169.254'), null);
  assert.equal(parseValidPublicIp('192.168.1.10'), null);
  assert.equal(parseValidPublicIp('172.16.0.1'), null);
  assert.equal(parseValidPublicIp('999.1.2.3'), null);
  assert.equal(parseValidPublicIp('<html>error</html>'), null);
  assert.equal(parseValidPublicIp('::1'), null);
});

test('getBinanceAutoDetectCandidates probes Real Binance Global first and blocks SSRF hosts', () => {
  const autoList = getBinanceAutoDetectCandidates(undefined, undefined, 'auto');
  assert.equal(autoList[0].host, 'api.binance.com');
  assert.equal(autoList[0].environment, 'live_global');
  assert.equal(autoList.some((c) => c.host === 'api.binance.us'), true);
  assert.equal(autoList.some((c) => c.host === 'testnet.binance.vision'), true);

  // Explicit preferredEnv puts requested host first while keeping safe fallbacks
  const preferTestnet = getBinanceAutoDetectCandidates(undefined, undefined, 'testnet');
  assert.equal(preferTestnet[0].host, 'testnet.binance.vision');
  assert.equal(preferTestnet[1].host, 'api.binance.com');

  // Unapproved SSRF customBaseUrl is strictly ignored
  const ssrfAttempt = getBinanceAutoDetectCandidates(
    undefined,
    'http://169.254.169.254/latest/meta-data',
    'auto'
  );
  assert.equal(ssrfAttempt.every((c) => c.origin.startsWith('https://')), true);
  assert.equal(ssrfAttempt[0].host, 'api.binance.com');
});



