import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBinanceErrorRequestIp,
  formatBinanceTrustedIpList,
  isAllowedProxyTargetHost,
  mergeRecentTrustedIps,
  parseStaticProxyConfig,
} from './binanceStaticProxy';

test('parseStaticProxyConfig accepts valid external HTTP/HTTPS proxies and strips credentials from maskedHost', () => {
  const res = parseStaticProxyConfig('http://myuser:supersecret@static.quotaguard.com:9293');
  assert.equal(res.configured, true);
  assert.equal(res.valid, true);
  assert.ok(res.config);
  assert.equal(res.config.host, 'static.quotaguard.com');
  assert.equal(res.config.port, 9293);
  assert.equal(res.config.username, 'myuser');
  assert.equal(res.config.password, 'supersecret');
  assert.equal(res.config.maskedHost, 'static.quotaguard.com:9293');
  assert.ok(!res.config.maskedHost.includes('supersecret'));

  const empty = parseStaticProxyConfig('');
  assert.equal(empty.configured, false);
  assert.equal(empty.valid, false);
});

test('parseStaticProxyConfig blocks loopback, private RFC1918, metadata, and non-HTTP schemes', () => {
  const blocked = [
    'http://127.0.0.1:8080',
    'http://localhost:3128',
    'http://169.254.169.254:80',
    'http://metadata.google.internal:80',
    'http://10.0.0.5:3128',
    'http://192.168.1.25:3128',
    'http://172.16.0.10:3128',
    'socks5://proxy.example.com:1080',
    'javascript:alert(1)',
  ];
  for (const url of blocked) {
    const res = parseStaticProxyConfig(url);
    assert.equal(res.valid, false, `Expected ${url} to be blocked`);
    assert.equal(res.config, null);
  }
});

test('isAllowedProxyTargetHost permits official Spot/Futures failover and IP lookup hosts only', () => {
  assert.equal(isAllowedProxyTargetHost('api.binance.com'), true);
  assert.equal(isAllowedProxyTargetHost('api1.binance.com'), true);
  assert.equal(isAllowedProxyTargetHost('api2.binance.com'), true);
  assert.equal(isAllowedProxyTargetHost('fapi.binance.com'), true);
  assert.equal(isAllowedProxyTargetHost('fapi1.binance.com'), true);
  assert.equal(isAllowedProxyTargetHost('testnet.binance.vision'), true);
  assert.equal(isAllowedProxyTargetHost('testnet.binancefuture.com'), true);
  assert.equal(isAllowedProxyTargetHost('api.ipify.org'), true);
  assert.equal(isAllowedProxyTargetHost('evil.example.com'), false);
  assert.equal(isAllowedProxyTargetHost('169.254.169.254'), false);
});

test('mergeRecentTrustedIps deduplicates, rejects private IPs, caps at 20, and formats space-separated Binance list', () => {
  const merged = mergeRecentTrustedIps(
    ['34.34.244.11', '127.0.0.1', '192.168.1.1', '34.34.244.149', '35.198.10.22'],
    '34.34.244.149'
  );
  assert.deepEqual(merged, ['34.34.244.149', '34.34.244.11', '35.198.10.22']);
  assert.equal(
    formatBinanceTrustedIpList(merged),
    '34.34.244.149 34.34.244.11 35.198.10.22'
  );

  // Verify 20-IP cap
  const many = Array.from({ length: 25 }, (_, i) => `34.34.244.${i + 1}`);
  const capped = mergeRecentTrustedIps(many, '35.200.1.1');
  assert.equal(capped.length, 20);
  assert.equal(capped[0], '35.200.1.1');
});

test('extractBinanceErrorRequestIp extracts valid public IP from Binance -2015 rejection messages', () => {
  assert.equal(
    extractBinanceErrorRequestIp(
      'fapi.binance.com: (-2015) Invalid API-key, IP, or permissions for action, request ip: 34.34.244.26'
    ),
    '34.34.244.26'
  );
  assert.equal(
    extractBinanceErrorRequestIp('Invalid API-key, request ip: 127.0.0.1'),
    null
  );
  assert.equal(extractBinanceErrorRequestIp('Network timeout'), null);
});
