import { parseValidPublicIp } from './binanceLiveSetup.ts';

export const BINANCE_MAX_TRUSTED_IPS = 20;

export const ALLOWED_PROXY_TARGET_HOSTS = new Set<string>([
  'api.binance.com',
  'api1.binance.com',
  'api2.binance.com',
  'api3.binance.com',
  'api4.binance.com',
  'data-api.binance.vision',
  'api.binance.us',
  'testnet.binance.vision',
  'fapi.binance.com',
  'fapi1.binance.com',
  'fapi2.binance.com',
  'testnet.binancefuture.com',
  'api.ipify.org',
  'checkip.amazonaws.com',
  'ifconfig.me',
]);

export interface ParsedStaticProxyConfig {
  protocol: 'http:' | 'https:';
  host: string;
  port: number;
  username: string | null;
  password: string | null;
  /** Safe display string with credentials stripped (never exposes passwords). */
  maskedHost: string;
}

export interface StaticProxyValidationResult {
  configured: boolean;
  valid: boolean;
  config: ParsedStaticProxyConfig | null;
  error?: string;
}

function isBlockedPrivateOrInternalHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host === '::1' ||
    host === '::' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd')
  ) {
    return true;
  }

  // If IPv4 literal, enforce strict public-only validation
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return parseValidPublicIp(host) === null;
  }

  // Block integer/hex/octal obfuscated IPv4 hostnames
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    return true;
  }

  return false;
}

/**
 * Parses and strictly validates the server-side BINANCE_STATIC_PROXY_URL secret.
 * Allows only external HTTP/HTTPS proxy endpoints (never loopback, LAN, or cloud metadata).
 */
export function parseStaticProxyConfig(rawUrl: string | undefined | null): StaticProxyValidationResult {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { configured: false, valid: false, config: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      configured: true,
      valid: false,
      config: null,
      error: 'BINANCE_STATIC_PROXY_URL is not a valid URL. Expected format: http://user:pass@static-host:port',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      configured: true,
      valid: false,
      config: null,
      error: 'BINANCE_STATIC_PROXY_URL must use http:// or https://.',
    };
  }

  const host = parsed.hostname.trim().toLowerCase();
  if (!host || isBlockedPrivateOrInternalHost(host)) {
    return {
      configured: true,
      valid: false,
      config: null,
      error: 'BINANCE_STATIC_PROXY_URL must point to a public external static-IP proxy host (private/loopback/metadata hosts are blocked).',
    };
  }

  const defaultPort = parsed.protocol === 'https:' ? 443 : 80;
  const port = parsed.port ? Number(parsed.port) : defaultPort;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      configured: true,
      valid: false,
      config: null,
      error: 'BINANCE_STATIC_PROXY_URL contains an invalid port number.',
    };
  }

  const username = parsed.username ? decodeURIComponent(parsed.username) : null;
  const password = parsed.password ? decodeURIComponent(parsed.password) : null;

  return {
    configured: true,
    valid: true,
    config: {
      protocol: parsed.protocol,
      host,
      port,
      username,
      password,
      maskedHost: `${host}:${port}`,
    },
  };
}

/**
 * Ensures the static proxy tunnel only ever forwards traffic to allowlisted Binance or IP-check hosts.
 */
export function isAllowedProxyTargetHost(hostname: string): boolean {
  const normalized = String(hostname || '').trim().toLowerCase();
  return ALLOWED_PROXY_TARGET_HOSTS.has(normalized);
}

/**
 * Merges a newly detected public server IP into a deduplicated list (newest first, max 20 —
 * matching Binance API Management's 20-IP Trusted IP limit).
 */
export function mergeRecentTrustedIps(
  existingIps: string[],
  nextIp: string | null | undefined,
  maxCount: number = BINANCE_MAX_TRUSTED_IPS
): string[] {
  const limit = Math.max(1, Math.min(BINANCE_MAX_TRUSTED_IPS, Math.floor(maxCount)));
  const out: string[] = [];
  const seen = new Set<string>();

  const pushIfValid = (candidate: string | null | undefined) => {
    const valid = parseValidPublicIp(candidate);
    if (!valid || seen.has(valid)) return;
    seen.add(valid);
    out.push(valid);
  };

  pushIfValid(nextIp);
  for (const ip of existingIps || []) {
    if (out.length >= limit) break;
    pushIfValid(ip);
  }

  return out.slice(0, limit);
}

/**
 * Formats trusted IPs into Binance's exact space-separated Trusted IP whitelist format.
 */
export function formatBinanceTrustedIpList(ips: string[]): string {
  return mergeRecentTrustedIps(ips, null).join(' ');
}

/**
 * Extracts a validated public IPv4/IPv6 address from a Binance -2015 error string
 * such as "(-2015) Invalid API-key, IP, or permissions for action, request ip: 34.34.244.26".
 */
export function extractBinanceErrorRequestIp(message: string | undefined | null): string | null {
  const text = String(message || '');
  const match = /request\s+ip[:=\s]+([0-9a-fA-F.:]+)/i.exec(text);
  if (!match?.[1]) return null;
  return parseValidPublicIp(match[1].replace(/[.,;)\]]+$/, ''));
}
