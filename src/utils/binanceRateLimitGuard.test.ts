import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBinanceHostRateLimiter,
  formatBanCooldownMessage,
  parseBinanceBanUntilMs,
} from './binanceRateLimitGuard';

test('parseBinanceBanUntilMs extracts exact epoch ms from Binance -1003 ban message', () => {
  const nowMs = 1797873800000;
  const msg = 'fapi.binance.com: (-1003) Way too many requests; IP(34.34.244.3) banned until 1797874739853. Please use the websocket for live updates to avoid bans.';
  const until = parseBinanceBanUntilMs(msg, null, 418, nowMs);
  assert.equal(until, 1797874739853);
});

test('parseBinanceBanUntilMs honors Retry-After seconds header when message lacks epoch', () => {
  const nowMs = 1_700_000_000_000;
  const until = parseBinanceBanUntilMs('Too many requests', '90', 429, nowMs);
  assert.equal(until, nowMs + 90_000);
});

test('createBinanceHostRateLimiter blocks banned host until cooldown expires and never shortens ban', () => {
  const limiter = createBinanceHostRateLimiter({ softWeightCap: 1400, publicScanWeightCap: 1100 });
  const nowMs = 1797873800000;
  const banUntil = nowMs + 10 * 60_000;

  limiter.recordResponse('fapi.binance.com', {
    status: 418,
    bodyText: `{"code":-1003,"msg":"Way too many requests; IP(1.2.3.4) banned until ${banUntil}."}`,
    nowMs,
  });

  // Shorter 429 must not shorten an active longer ban
  limiter.recordResponse('fapi.binance.com', {
    status: 429,
    headers: { 'retry-after': '15' },
    bodyText: 'rate limited',
    nowMs: nowMs + 1000,
  });

  const blocked = limiter.isHostBlocked('fapi.binance.com', nowMs + 5_000);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.bannedUntilMs, banUntil);
  assert.ok(blocked.remainingSec >= 590);
  assert.equal(limiter.shouldSkipPublicScan('fapi.binance.com', nowMs + 5_000), true);

  // Separate host (data-api.binance.vision) stays completely open
  assert.equal(limiter.isHostBlocked('data-api.binance.vision', nowMs + 5_000).blocked, false);

  // After cooldown passes, host unlocks automatically
  const after = limiter.isHostBlocked('fapi.binance.com', banUntil + 1_000);
  assert.equal(after.blocked, false);
});

test('createBinanceHostRateLimiter pauses background public scans before Binance weight limit', () => {
  const limiter = createBinanceHostRateLimiter({ softWeightCap: 1400, publicScanWeightCap: 1100 });
  const nowMs = 1_700_000_000_000;

  limiter.recordResponse('https://fapi.binance.com/fapi/v1/ticker/24hr', {
    status: 200,
    headers: { 'x-mbx-used-weight-1m': '1250' },
    nowMs,
  });

  assert.equal(limiter.shouldSkipPublicScan('fapi.binance.com', nowMs + 2_000), true);
  assert.equal(limiter.isHostBlocked('fapi.binance.com', nowMs + 2_000).blocked, false);

  limiter.recordResponse('fapi.binance.com', {
    status: 200,
    headers: { 'x-mbx-used-weight-1m': '1550' },
    nowMs: nowMs + 3_000,
  });

  assert.equal(limiter.isHostBlocked('fapi.binance.com', nowMs + 4_000).blocked, true);
  // After 65s weight window expires, resets smoothly
  assert.equal(limiter.isHostBlocked('fapi.binance.com', nowMs + 70_000).blocked, false);
});

test('formatBanCooldownMessage formats clean human-readable countdown', () => {
  const nowMs = 1_700_000_000_000;
  const msg = formatBanCooldownMessage('fapi.binance.com', nowMs + 860_000, nowMs);
  assert.ok(msg.includes('fapi.binance.com'));
  assert.ok(msg.includes('14m 20s'));
  assert.ok(msg.includes('extend the IP ban'));
});
