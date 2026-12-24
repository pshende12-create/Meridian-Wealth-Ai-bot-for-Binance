export type BinanceHeaderLike =
  | { get(name: string): string | null | undefined }
  | Record<string, unknown>;

export interface BinanceHostRateState {
  host: string;
  bannedUntilMs: number;
  usedWeight1m: number;
  usedWeightUpdatedAtMs: number;
  consecutiveLimitHits: number;
  lastStatus: number | null;
  lastErrorMessage: string | null;
  lastUpdatedAtMs: number;
  blockedRequestsSaved: number;
}

export interface BinanceHostBlockStatus {
  blocked: boolean;
  remainingSec: number;
  bannedUntilMs: number;
  reason: string | null;
  usedWeight1m: number;
}

export interface BinanceRateLimitSnapshot {
  hosts: Record<string, BinanceHostRateState & { blocked: boolean; remainingSec: number }>;
  totalBlockedRequestsSaved: number;
}

const DEFAULT_SOFT_WEIGHT_CAP = 1400; // Binance limit is 2400/min per IP; leave huge headroom for shared cloud IP
const DEFAULT_PUBLIC_SCAN_WEIGHT_CAP = 1100;
const WEIGHT_WINDOW_MS = 65_000;
const FALLBACK_418_COOLDOWN_MS = 5 * 60_000;
const FALLBACK_429_COOLDOWN_MS = 60_000;
const FALLBACK_MINUS_1003_COOLDOWN_MS = 2 * 60_000;
const MAX_COOLDOWN_MS = 24 * 60 * 60_000; // cap sanity at 24h

export function normalizeBinanceHost(input: string): string {
  const trimmed = String(input || '').trim().toLowerCase();
  if (!trimmed) return 'unknown';
  try {
    if (trimmed.includes('://')) {
      return new URL(trimmed).hostname.toLowerCase();
    }
  } catch {
    // fall through
  }
  return trimmed.split('/')[0].split(':')[0] || 'unknown';
}

export function readHeaderCaseInsensitive(
  headers: BinanceHeaderLike | null | undefined,
  headerName: string
): string | null {
  if (!headers) return null;
  const target = headerName.toLowerCase();
  if (typeof headers.get === 'function') {
    const val = headers.get(headerName) ?? headers.get(target);
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (Array.isArray(v) && typeof v[0] === 'string' && v[0].trim()) return v[0].trim();
      if (typeof v === 'number' && Number.isFinite(v)) return String(v);
    }
  }
  return null;
}

/**
 * Extracts Binance's ban/retry-until epoch milliseconds from error body,
 * HTTP status (418/429), Binance code (-1003), and Retry-After header.
 */
export function parseBinanceBanUntilMs(
  message: string,
  retryAfterHeader?: string | null,
  status?: number | null,
  nowMs = Date.now()
): number | null {
  const text = String(message || '');

  // Primary: exact Binance epoch ms inside "banned until 1797874739853"
  const bannedMatch = text.match(/banned\s+until\s+(\d{10,16})/i);
  if (bannedMatch?.[1]) {
    const parsed = Number(bannedMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      // Handle rare 10-digit seconds timestamps safely
      const epochMs = parsed < 10_000_000_000 ? parsed * 1000 : parsed;
      if (epochMs > nowMs) {
        return Math.min(epochMs, nowMs + MAX_COOLDOWN_MS);
      }
      // Timestamp already in the past — still wait 2s jitter
      return nowMs + 2_000;
    }
  }

  // Secondary: Retry-After header (seconds or HTTP date)
  if (retryAfterHeader && retryAfterHeader.trim()) {
    const raw = retryAfterHeader.trim();
    const asSeconds = Number(raw);
    if (Number.isFinite(asSeconds) && asSeconds > 0) {
      return Math.min(nowMs + Math.ceil(asSeconds * 1000), nowMs + MAX_COOLDOWN_MS);
    }
    const asDate = Date.parse(raw);
    if (Number.isFinite(asDate) && asDate > nowMs) {
      return Math.min(asDate, nowMs + MAX_COOLDOWN_MS);
    }
  }

  const isMinus1003 = /-1003/.test(text) || /way too many requests/i.test(text) || /too much request weight/i.test(text);
  if (status === 418) return nowMs + FALLBACK_418_COOLDOWN_MS;
  if (status === 429) return nowMs + FALLBACK_429_COOLDOWN_MS;
  if (isMinus1003) return nowMs + FALLBACK_MINUS_1003_COOLDOWN_MS;
  return null;
}

export function formatRemainingDuration(remainingSec: number): string {
  const sec = Math.max(0, Math.ceil(remainingSec));
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}h ${m}m`;
  }
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}s`;
  }
  return `${sec}s`;
}

export function formatBanCooldownMessage(
  host: string,
  bannedUntilMs: number,
  nowMs = Date.now(),
  extraHint?: string
): string {
  const remainingSec = Math.max(0, Math.ceil((bannedUntilMs - nowMs) / 1000));
  const waitText = formatRemainingDuration(remainingSec);
  const cleanHost = normalizeBinanceHost(host);
  const hint = extraHint ? ` ${extraHint}` : '';
  return `${cleanHost} rate-limit shield active (~${waitText} cooldown left). REST polling paused automatically so Binance does not extend the IP ban.${hint}`;
}

export interface CreateBinanceHostRateLimiterOptions {
  softWeightCap?: number;
  publicScanWeightCap?: number;
}

export function createBinanceHostRateLimiter(options: CreateBinanceHostRateLimiterOptions = {}) {
  const softWeightCap = options.softWeightCap ?? DEFAULT_SOFT_WEIGHT_CAP;
  const publicScanWeightCap = options.publicScanWeightCap ?? DEFAULT_PUBLIC_SCAN_WEIGHT_CAP;
  const states = new Map<string, BinanceHostRateState>();

  function getOrCreate(hostInput: string, nowMs = Date.now()): BinanceHostRateState {
    const host = normalizeBinanceHost(hostInput);
    let state = states.get(host);
    if (!state) {
      state = {
        host,
        bannedUntilMs: 0,
        usedWeight1m: 0,
        usedWeightUpdatedAtMs: 0,
        consecutiveLimitHits: 0,
        lastStatus: null,
        lastErrorMessage: null,
        lastUpdatedAtMs: nowMs,
        blockedRequestsSaved: 0,
      };
      states.set(host, state);
    }
    return state;
  }

  function getFreshUsedWeight(state: BinanceHostRateState, nowMs: number): number {
    if (!state.usedWeightUpdatedAtMs || nowMs - state.usedWeightUpdatedAtMs > WEIGHT_WINDOW_MS) {
      return 0;
    }
    return state.usedWeight1m;
  }

  function isHostBlocked(hostInput: string, nowMs = Date.now()): BinanceHostBlockStatus {
    const state = getOrCreate(hostInput, nowMs);
    const usedWeight1m = getFreshUsedWeight(state, nowMs);

    if (state.bannedUntilMs > nowMs) {
      state.blockedRequestsSaved += 1;
      const remainingSec = Math.ceil((state.bannedUntilMs - nowMs) / 1000);
      return {
        blocked: true,
        remainingSec,
        bannedUntilMs: state.bannedUntilMs,
        usedWeight1m,
        reason: formatBanCooldownMessage(state.host, state.bannedUntilMs, nowMs),
      };
    }

    if (usedWeight1m >= softWeightCap) {
      state.blockedRequestsSaved += 1;
      const approxResetMs = state.usedWeightUpdatedAtMs + WEIGHT_WINDOW_MS;
      const remainingSec = Math.max(5, Math.ceil((approxResetMs - nowMs) / 1000));
      return {
        blocked: true,
        remainingSec,
        bannedUntilMs: approxResetMs,
        usedWeight1m,
        reason: `${state.host} weight guard paused requests (${usedWeight1m}/2400 weight this minute; cooling ~${formatRemainingDuration(remainingSec)}).`,
      };
    }

    return {
      blocked: false,
      remainingSec: 0,
      bannedUntilMs: 0,
      usedWeight1m,
      reason: null,
    };
  }

  function shouldSkipPublicScan(hostInput: string, nowMs = Date.now()): boolean {
    const state = getOrCreate(hostInput, nowMs);
    if (state.bannedUntilMs > nowMs) {
      state.blockedRequestsSaved += 1;
      return true;
    }
    const usedWeight1m = getFreshUsedWeight(state, nowMs);
    if (usedWeight1m >= publicScanWeightCap) {
      state.blockedRequestsSaved += 1;
      return true;
    }
    return false;
  }

  function recordResponse(
    hostInput: string,
    info: {
      status?: number | null;
      headers?: BinanceHeaderLike | null;
      bodyText?: string | null;
      nowMs?: number;
    }
  ): { triggeredBan: boolean; bannedUntilMs: number; usedWeight1m: number } {
    const nowMs = info.nowMs ?? Date.now();
    const state = getOrCreate(hostInput, nowMs);
    const status = info.status ?? null;
    const bodyText = String(info.bodyText || '');

    state.lastStatus = status;
    state.lastUpdatedAtMs = nowMs;

    const weightRaw =
      readHeaderCaseInsensitive(info.headers, 'x-mbx-used-weight-1m') ??
      readHeaderCaseInsensitive(info.headers, 'x-mbx-used-weight');
    if (weightRaw) {
      const parsedWeight = Number(weightRaw);
      if (Number.isFinite(parsedWeight) && parsedWeight >= 0) {
        state.usedWeight1m = parsedWeight;
        state.usedWeightUpdatedAtMs = nowMs;
      }
    }

    const retryAfter = readHeaderCaseInsensitive(info.headers, 'retry-after');
    const isRateHit =
      status === 418 ||
      status === 429 ||
      /-1003/.test(bodyText) ||
      /way too many requests/i.test(bodyText) ||
      /too much request weight/i.test(bodyText) ||
      /banned\s+until\s+\d{10,16}/i.test(bodyText);

    if (isRateHit) {
      const parsedUntil = parseBinanceBanUntilMs(bodyText, retryAfter, status, nowMs);
      if (parsedUntil && parsedUntil > state.bannedUntilMs) {
        state.bannedUntilMs = parsedUntil;
      } else if (state.bannedUntilMs <= nowMs) {
        state.bannedUntilMs = nowMs + FALLBACK_429_COOLDOWN_MS;
      }
      state.consecutiveLimitHits += 1;
      state.lastErrorMessage = bodyText.slice(0, 260) || `HTTP ${status ?? 'rate-limit'}`;
      return {
        triggeredBan: true,
        bannedUntilMs: state.bannedUntilMs,
        usedWeight1m: getFreshUsedWeight(state, nowMs),
      };
    }

    if (status && status >= 200 && status < 300) {
      state.consecutiveLimitHits = 0;
      if (state.bannedUntilMs <= nowMs) {
        state.bannedUntilMs = 0;
        state.lastErrorMessage = null;
      }
    }

    return {
      triggeredBan: false,
      bannedUntilMs: state.bannedUntilMs > nowMs ? state.bannedUntilMs : 0,
      usedWeight1m: getFreshUsedWeight(state, nowMs),
    };
  }

  function clearHost(hostInput: string): void {
    states.delete(normalizeBinanceHost(hostInput));
  }

  function getSnapshot(nowMs = Date.now()): BinanceRateLimitSnapshot {
    const hosts: BinanceRateLimitSnapshot['hosts'] = {};
    let totalBlockedRequestsSaved = 0;
    for (const [host, state] of states.entries()) {
      const blocked = state.bannedUntilMs > nowMs || getFreshUsedWeight(state, nowMs) >= softWeightCap;
      const remainingSec = state.bannedUntilMs > nowMs ? Math.ceil((state.bannedUntilMs - nowMs) / 1000) : 0;
      totalBlockedRequestsSaved += state.blockedRequestsSaved;
      hosts[host] = {
        ...state,
        usedWeight1m: getFreshUsedWeight(state, nowMs),
        blocked,
        remainingSec,
      };
    }
    return { hosts, totalBlockedRequestsSaved };
  }

  return {
    isHostBlocked,
    shouldSkipPublicScan,
    recordResponse,
    clearHost,
    getSnapshot,
  };
}
