/**
 * Pure business logic & security guardrails for Live Binance Spot Bot Setup.
 *
 * Security design:
 * - Zero API keys or secrets are ever accepted from or stored in the browser.
 * - All Binance Spot hosts are validated against a strict HTTPS allowlist (blocks SSRF).
 * - Hard-blocks live execution if Withdrawals are enabled on the API key.
 * - Enforces 1x non-leveraged Spot sizing, 30% USDT Safety Vault floor, and minimum R:R.
 */

export type BinanceExecutionMode = 'paper' | 'binance_test_order' | 'binance_live_spot';

export type BinanceNetworkEnv = 'testnet' | 'live_global' | 'live_us';

export const ALLOWED_BINANCE_TRADE_HOSTS = new Set<string>([
  'testnet.binance.vision',
  'api.binance.com',
  'api.binance.us',
  'api1.binance.com',
  'api2.binance.com',
  'api3.binance.com',
]);

export const BINANCE_ALLOWED_SPOT_PAIRS = new Set<string>([
  'BTCUSDT',
  'ETHUSDT',
  'SOLUSDT',
  'BNBUSDT',
  'ONDOUSDT',
  'XRPUSDT',
  'LINKUSDT',
  'SUIUSDT',
  'AAVEUSDT',
  'DOGEUSDT',
]);

export interface BinanceLiveConnectionStatus {
  configured: boolean;
  connected: boolean;
  status: 'awaiting_secrets' | 'connected' | 'withdrawal_blocked' | 'error';
  environment: BinanceNetworkEnv;
  endpointHost: string;
  serverLiveTradingEnabled: boolean;
  spotTradingEnabled: boolean;
  withdrawalsDisabled: boolean;
  permissionsVerified: boolean;
  freeUsdtBalance: number;
  totalSpotUsdtEstimate: number;
  safetyVaultFloorUsdt: number;
  deployableUsdt: number;
  requiredEnvVars: string[];
  checkedAtIso: string;
  message: string;
  outboundIp?: string | null;
}

export interface BinanceLiveRiskPrefs {
  executionMode: BinanceExecutionMode;
  maxOrderUsdt: number;
  reserveVaultPct: number;
  autoAttachOco: boolean;
}

export const DEFAULT_BINANCE_LIVE_RISK_PREFS: BinanceLiveRiskPrefs = {
  executionMode: 'paper',
  maxOrderUsdt: 10,
  reserveVaultPct: 30,
  autoAttachOco: true,
};

export interface LiveOrderGuardrailInput {
  symbol: string;
  side: 'BUY' | 'SELL';
  executionMode: BinanceExecutionMode;
  quoteOrderUsdt: number;
  entryPrice: number;
  stopLossPrice: number;
  takeProfitPrice: number;
  maxOrderUsdt: number;
  reserveVaultPct: number;
  availableUsdt: number;
  totalUsdtEquity: number;
  serverLiveFlagEnabled: boolean;
  permissionsVerified: boolean;
  withdrawalsEnabled: boolean;
  /** Optional server-verified live Binance Spot USDT pairs (user-added assets) */
  extraAllowedPairs?: Set<string>;
}

export interface LiveOrderGuardrailResult {
  allowed: boolean;
  normalizedPair: string;
  rewardToRiskRatio: number;
  vaultFloorUsdt: number;
  remainingUsdtAfterOrder: number;
  checks: {
    id: string;
    label: string;
    passed: boolean;
    detail: string;
  }[];
  blockingReason?: string;
}

export interface LiveSetupWizardStep {
  stepNumber: number;
  id: 'create_api_key' | 'configure_secrets' | 'verify_permissions' | 'select_mode';
  title: string;
  status: 'complete' | 'active' | 'blocked' | 'pending';
  summary: string;
}

/**
 * Resolves and strictly validates the Binance Spot API origin against our static allowlist.
 * Prevents SSRF and insecure HTTP connections.
 */
export function resolveBinanceTradeEndpoint(
  envRaw?: string,
  customBaseUrl?: string
): {
  environment: BinanceNetworkEnv;
  origin: string;
  host: string;
} {
  const normalizedEnv = String(envRaw || 'testnet').trim().toLowerCase();
  const environment: BinanceNetworkEnv =
    normalizedEnv === 'live' || normalizedEnv === 'live_global'
      ? 'live_global'
      : normalizedEnv === 'live_us' || normalizedEnv === 'us'
        ? 'live_us'
        : 'testnet';

  const defaultOrigin =
    environment === 'live_global'
      ? 'https://api.binance.com'
      : environment === 'live_us'
        ? 'https://api.binance.us'
        : 'https://testnet.binance.vision';

  if (customBaseUrl && customBaseUrl.trim()) {
    try {
      const parsed = new URL(customBaseUrl.trim());
      if (parsed.protocol === 'https:' && ALLOWED_BINANCE_TRADE_HOSTS.has(parsed.hostname)) {
        const resolvedEnv: BinanceNetworkEnv =
          parsed.hostname === 'testnet.binance.vision'
            ? 'testnet'
            : parsed.hostname === 'api.binance.us'
              ? 'live_us'
              : 'live_global';
        return {
          environment: resolvedEnv,
          origin: parsed.origin,
          host: parsed.hostname,
        };
      }
    } catch {
      // Fall through to safe default origin
    }
  }

  const parsedDefault = new URL(defaultOrigin);
  return {
    environment,
    origin: parsedDefault.origin,
    host: parsedDefault.hostname,
  };
}

export interface BinanceEndpointCandidate {
  environment: BinanceNetworkEnv;
  origin: string;
  host: string;
}

/**
 * Returns an ordered, strictly allowlisted list of Binance Spot API origins to probe
 * when auto-detecting whether a server API key belongs to real Binance Global, Binance US,
 * or Spot Testnet. Never returns any host outside ALLOWED_BINANCE_TRADE_HOSTS.
 */
export function getBinanceAutoDetectCandidates(
  envRaw?: string,
  customBaseUrl?: string,
  preferredEnv?: string
): BinanceEndpointCandidate[] {
  const seen = new Set<string>();
  const ordered: BinanceEndpointCandidate[] = [];

  const pushUnique = (cand: BinanceEndpointCandidate) => {
    if (!ALLOWED_BINANCE_TRADE_HOSTS.has(cand.host)) return;
    if (seen.has(cand.origin)) return;
    seen.add(cand.origin);
    ordered.push(cand);
  };

  // 1. Honour explicit allowlisted custom base URL first if set
  if (customBaseUrl && customBaseUrl.trim()) {
    try {
      const parsed = new URL(customBaseUrl.trim());
      if (parsed.protocol === 'https:' && ALLOWED_BINANCE_TRADE_HOSTS.has(parsed.hostname)) {
        const env: BinanceNetworkEnv =
          parsed.hostname === 'testnet.binance.vision'
            ? 'testnet'
            : parsed.hostname === 'api.binance.us'
              ? 'live_us'
              : 'live_global';
        pushUnique({ environment: env, origin: parsed.origin, host: parsed.hostname });
      }
    } catch {
      // Ignore malformed custom URL
    }
  }

  // 2. Honour explicit UI preference or explicit BINANCE_TRADE_ENV first (unless 'auto' / empty)
  const pref = String(preferredEnv || '').trim().toLowerCase();
  const explicitEnv = String(envRaw || '').trim().toLowerCase();
  const primaryHint =
    pref && pref !== 'auto'
      ? pref
      : explicitEnv && explicitEnv !== 'auto'
        ? explicitEnv
        : '';

  if (primaryHint) {
    pushUnique(resolveBinanceTradeEndpoint(primaryHint));
  }

  // 3. Always probe Real Binance Global first (most users supply real Binance Spot keys),
  //    then Binance US, then Spot Testnet as fallback.
  pushUnique({
    environment: 'live_global',
    origin: 'https://api.binance.com',
    host: 'api.binance.com',
  });
  pushUnique({
    environment: 'live_global',
    origin: 'https://api1.binance.com',
    host: 'api1.binance.com',
  });
  pushUnique({
    environment: 'live_us',
    origin: 'https://api.binance.us',
    host: 'api.binance.us',
  });
  pushUnique({
    environment: 'testnet',
    origin: 'https://testnet.binance.vision',
    host: 'testnet.binance.vision',
  });

  return ordered;
}

/**
 * Normalizes a ticker or pair ("SOL" or "SOL/USDT" or "SOLUSDT") to Binance Spot pair format.
 */
export function normalizeBinanceSpotPair(rawSymbol: string): string {
  const cleaned = String(rawSymbol || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  return cleaned.endsWith('USDT') ? cleaned : `${cleaned}USDT`;
}

/**
 * Sanitizes non-secret live execution risk preferences persisted locally.
 */
export function sanitizeLiveRiskPrefs(
  raw: Partial<BinanceLiveRiskPrefs> | null | undefined
): BinanceLiveRiskPrefs {
  const mode: BinanceExecutionMode =
    raw?.executionMode === 'binance_test_order' || raw?.executionMode === 'binance_live_spot'
      ? raw.executionMode
      : 'paper';

  const maxOrderRaw = Number(raw?.maxOrderUsdt);
  const maxOrderUsdt = Number.isFinite(maxOrderRaw)
    ? Math.min(25_000, Math.max(10, Math.round(maxOrderRaw)))
    : DEFAULT_BINANCE_LIVE_RISK_PREFS.maxOrderUsdt;

  const vaultRaw = Number(raw?.reserveVaultPct);
  const reserveVaultPct = Number.isFinite(vaultRaw)
    ? Math.min(80, Math.max(30, Math.round(vaultRaw)))
    : DEFAULT_BINANCE_LIVE_RISK_PREFS.reserveVaultPct;

  return {
    executionMode: mode,
    maxOrderUsdt,
    reserveVaultPct,
    autoAttachOco: raw?.autoAttachOco !== false,
  };
}

/**
 * Enforces all institutional safety & capital protection guardrails before dispatching
 * any Binance Spot Test Order or Live Spot Order.
 */
export function validateLiveOrderGuardrails(
  input: LiveOrderGuardrailInput
): LiveOrderGuardrailResult {
  const normalizedPair = normalizeBinanceSpotPair(input.symbol);
  const pairAllowed =
    BINANCE_ALLOWED_SPOT_PAIRS.has(normalizedPair) ||
    Boolean(normalizedPair && input.extraAllowedPairs?.has(normalizedPair));

  const safeReservePct = Math.min(80, Math.max(30, Number(input.reserveVaultPct) || 30));
  const safeMaxOrder = Math.min(25_000, Math.max(10, Number(input.maxOrderUsdt) || 10));
  const orderAmt = Number(input.quoteOrderUsdt) || 0;
  const totalEq = Math.max(0, Number(input.totalUsdtEquity) || 0);
  const availUsdt = Math.max(0, Number(input.availableUsdt) || 0);

  const vaultFloorUsdt = Number(((totalEq * safeReservePct) / 100).toFixed(2));
  const remainingUsdtAfterOrder = Number((availUsdt - orderAmt).toFixed(2));

  const entry = Number(input.entryPrice) || 0;
  const sl = Number(input.stopLossPrice) || 0;
  const tp = Number(input.takeProfitPrice) || 0;

  let riskPerUnit = 0;
  let rewardPerUnit = 0;
  if (input.side === 'BUY') {
    riskPerUnit = entry > 0 && sl > 0 && sl < entry ? entry - sl : 0;
    rewardPerUnit = entry > 0 && tp > entry ? tp - entry : 0;
  } else {
    riskPerUnit = entry > 0 && sl > entry ? sl - entry : 0;
    rewardPerUnit = entry > 0 && tp > 0 && tp < entry ? entry - tp : 0;
  }

  const rewardToRiskRatio =
    riskPerUnit > 0 && rewardPerUnit > 0
      ? Number((rewardPerUnit / riskPerUnit).toFixed(2))
      : 0;

  const sizeInRange = orderAmt >= 10 && orderAmt <= safeMaxOrder;
  const vaultSafe =
    input.side === 'SELL' ? true : totalEq <= 0 ? false : remainingUsdtAfterOrder >= vaultFloorUsdt;
  const rrSafe = rewardToRiskRatio >= 2.5;
  const zeroWithdrawalsSafe = !input.withdrawalsEnabled;

  const liveGateSafe =
    input.executionMode !== 'binance_live_spot'
      ? true
      : input.serverLiveFlagEnabled && input.permissionsVerified && zeroWithdrawalsSafe;

  const checks: LiveOrderGuardrailResult['checks'] = [
    {
      id: 'pair_allowlist',
      label: 'Liquid Spot USDT Pair Allowlist',
      passed: pairAllowed,
      detail: pairAllowed
        ? `${normalizedPair} is approved for 1x Binance Spot execution.`
        : `${normalizedPair || 'Empty pair'} is outside the approved liquid Spot USDT allowlist.`,
    },
    {
      id: 'order_size_cap',
      label: 'Per-Trade Notional Cap ($10 min)',
      passed: sizeInRange,
      detail: sizeInRange
        ? `$${orderAmt.toFixed(2)} USDT is within the $10 – $${safeMaxOrder.toFixed(0)} per-trade cap.`
        : `Order size $${orderAmt.toFixed(2)} must be between $10 and your $${safeMaxOrder.toFixed(0)} cap.`,
    },
    {
      id: 'safety_vault_floor',
      label: `${safeReservePct}% USDT Safety Vault Lock`,
      passed: vaultSafe,
      detail:
        input.side === 'SELL'
          ? 'SELL order increases USDT reserve balance.'
          : vaultSafe
            ? `Remaining USDT ($${remainingUsdtAfterOrder.toFixed(2)}) stays above the $${vaultFloorUsdt.toFixed(2)} (${safeReservePct}%) vault floor.`
            : `Blocked: order would drop free USDT ($${remainingUsdtAfterOrder.toFixed(2)}) below your ${safeReservePct}% Safety Vault floor ($${vaultFloorUsdt.toFixed(2)}).`,
    },
    {
      id: 'rr_bracket',
      label: 'Stop-Loss & ≥1:2.5 Risk-Reward Bracket',
      passed: rrSafe,
      detail: rrSafe
        ? `Verified 1:${rewardToRiskRatio.toFixed(1)} R:R bracket (SL & TP validated).`
        : `Rejected: valid Stop-Loss and ≥1:2.5 Risk-Reward required (got 1:${rewardToRiskRatio.toFixed(1)}).`,
    },
    {
      id: 'zero_withdrawals',
      label: 'Zero-Withdrawal & Live Arm Gate',
      passed: zeroWithdrawalsSafe && liveGateSafe,
      detail: !zeroWithdrawalsSafe
        ? 'HARD BLOCK: Withdrawals permission is enabled on this API key. Disable Withdrawals in Binance API Management.'
        : !liveGateSafe
          ? 'Live Spot execution requires server secret BINANCE_LIVE_TRADING_ENABLED="true" and a passed connection check.'
          : 'Withdrawals disabled and execution gate verified.',
    },
  ];

  const firstFailure = checks.find((c) => !c.passed);

  return {
    allowed: !firstFailure,
    normalizedPair,
    rewardToRiskRatio,
    vaultFloorUsdt,
    remainingUsdtAfterOrder,
    checks,
    blockingReason: firstFailure?.detail,
  };
}

/**
 * Computes the 4-step guided Live Binance Setup Wizard progress state.
 */
export function buildBinanceSpotChecklistSteps(
  status: BinanceLiveConnectionStatus | null,
  prefs: BinanceLiveRiskPrefs
): LiveSetupWizardStep[] {
  const configured = Boolean(status?.configured);
  const withdrawalBlocked = status?.status === 'withdrawal_blocked';
  const verified = Boolean(status?.connected && status?.permissionsVerified && status?.withdrawalsDisabled);

  return [
    {
      stepNumber: 1,
      id: 'create_api_key',
      title: 'Create Spot-Only Binance API Key',
      status: configured ? 'complete' : 'active',
      summary: configured
        ? 'API key detected on server.'
        : 'Enable Reading + Spot Trading ONLY. Keep Withdrawals OFF and restrict trusted IP.',
    },
    {
      stepNumber: 2,
      id: 'configure_secrets',
      title: 'Store Keys in Server Secrets (Never Browser)',
      status: configured ? 'complete' : 'pending',
      summary: configured
        ? `Server connected to ${status?.endpointHost} (${status?.environment}).`
        : 'Set BINANCE_TRADE_API_KEY & BINANCE_TRADE_API_SECRET in AI Studio Settings → Secrets.',
    },
    {
      stepNumber: 3,
      id: 'verify_permissions',
      title: 'Pass Zero-Withdrawal & Spot Audit',
      status: withdrawalBlocked
        ? 'blocked'
        : verified
          ? 'complete'
          : configured
            ? 'active'
            : 'pending',
      summary: withdrawalBlocked
        ? 'BLOCKED: Withdrawals permission detected! Disable Withdrawals on Binance immediately.'
        : verified
          ? `Verified Spot-only (${status?.freeUsdtBalance.toFixed(2)} USDT free, Withdrawals OFF).`
          : 'Run the live permission check to confirm Spot-only access and Withdrawals OFF.',
    },
    {
      stepNumber: 4,
      id: 'select_mode',
      title: 'Arm Execution Mode & Risk Cap',
      status:
        prefs.executionMode === 'binance_live_spot' && verified
          ? 'complete'
          : verified
            ? 'active'
            : 'pending',
      summary:
        prefs.executionMode === 'binance_live_spot'
          ? `Live Spot 1x armed · Cap $${prefs.maxOrderUsdt} · ${prefs.reserveVaultPct}% Vault locked.`
          : prefs.executionMode === 'binance_test_order'
            ? `Binance Test Order mode · Cap $${prefs.maxOrderUsdt} ($0 real spend).`
            : `Paper Simulation active · Safe $${prefs.maxOrderUsdt} order cap configured.`,
    },
  ];
}

/**
 * Calculates minimum free USDT needed in a Spot wallet to place a BUY order of `orderUsdt`
 * without breaching the configured Safety Vault reserve percentage (30%-80%).
 */
export function calcMinFreeUsdtForOrder(orderUsdt: number, reserveVaultPct: number): number {
  const safeOrder = Math.max(10, Number(orderUsdt) || 10);
  const safeVault = Math.min(80, Math.max(30, Number(reserveVaultPct) || 30));
  const deployableFraction = (100 - safeVault) / 100;
  return Number((Math.ceil((safeOrder / deployableFraction) * 100) / 100).toFixed(2));
}

export interface BinanceApiRestrictionsPayload {
  enableWithdrawals?: boolean;
  enableSpotAndMarginTrading?: boolean;
  enableReading?: boolean;
  ipRestrict?: boolean;
}

export interface BinanceKeyPermissionEvaluation {
  spotTradingEnabled: boolean;
  withdrawalsDisabled: boolean;
  permissionsVerified: boolean;
  ipRestricted: boolean;
  verificationError?: string;
}

/**
 * Evaluates Binance API key permissions accurately across Testnet and Live Spot.
 * On real Binance (live_global / live_us), /api/v3/account.canWithdraw reflects account-level
 * withdrawals (usually true for normal users), so we MUST inspect /sapi/v1/account/apiRestrictions
 * to verify the API key itself has enableWithdrawals === false.
 */
export function evaluateBinanceKeyPermissions(input: {
  environment: BinanceNetworkEnv;
  accountCanTrade: boolean;
  apiRestrictions?: BinanceApiRestrictionsPayload | null;
  apiRestrictionsError?: string | null;
}): BinanceKeyPermissionEvaluation {
  if (input.environment === 'testnet') {
    const spotEnabled = Boolean(input.accountCanTrade);
    return {
      spotTradingEnabled: spotEnabled,
      withdrawalsDisabled: true,
      permissionsVerified: spotEnabled,
      ipRestricted: false,
    };
  }

  if (!input.apiRestrictions || typeof input.apiRestrictions.enableWithdrawals !== 'boolean') {
    return {
      spotTradingEnabled: Boolean(input.accountCanTrade),
      withdrawalsDisabled: false,
      permissionsVerified: false,
      ipRestricted: false,
      verificationError:
        input.apiRestrictionsError ||
        'Could not verify API key withdrawal restrictions via /sapi/v1/account/apiRestrictions. Keep Reading enabled and try again.',
    };
  }

  const withdrawalsDisabled = input.apiRestrictions.enableWithdrawals === false;
  const spotTradingEnabled = Boolean(
    input.accountCanTrade && input.apiRestrictions.enableSpotAndMarginTrading !== false
  );

  return {
    spotTradingEnabled,
    withdrawalsDisabled,
    permissionsVerified: spotTradingEnabled && withdrawalsDisabled,
    ipRestricted: Boolean(input.apiRestrictions.ipRestrict),
  };
}

export interface ServerOutboundIpStatus {
  ok: boolean;
  ip: string | null;
  provider?: string;
  checkedAtIso: string;
  note: string;
  staticProxyEnabled?: boolean;
  staticProxyHost?: string | null;
  staticProxyError?: string | null;
  recentTrustedIps?: string[];
}

/**
 * Validates that a raw IP lookup response is a clean public IPv4 or IPv6 address
 * (rejecting HTML, scripts, loopback, link-local, or RFC1918 private ranges).
 */
export function parseValidPublicIp(raw: unknown): string | null {
  const candidate = String(raw || '').trim();
  if (!candidate || candidate.length > 64) return null;

  // Strict IPv4 check
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(candidate);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map((n) => Number(n));
    if (octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return null;
    const [a, b] = octets;
    // Block loopback, private, unspecified, link-local / metadata
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return null;
    }
    return octets.join('.');
  }

  // Strict IPv6 check (public hex groups only, excluding ::1 loopback)
  if (/^[0-9a-fA-F:]+$/.test(candidate) && candidate.includes(':') && candidate !== '::1' && candidate !== '::') {
    return candidate.toLowerCase();
  }

  return null;
}

