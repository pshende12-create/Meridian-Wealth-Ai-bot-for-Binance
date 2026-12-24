/**
 * Account-Bound Permanent Default Bot Settings Persistence
 *
 * Ensures that whenever a user adjusts any Spot or Futures bot setting
 * (Sniper Entry Offset, Auto Size, Max Open, Cooldown, Zero-Loss Hold,
 * Blue-Chip Guard, Profit Maximizer switches, Leverage, Anti-Crowding, etc.),
 * those preferences are saved permanently by default for their account:
 *  1. Immediately persisted in account-scoped localStorage (survives reload & offline).
 *  2. Automatically synced to Firebase Firestore at `users/{uid}/botSettings/default`
 *     using strictly bounded native Maps (zero JSON strings) when signed in.
 */

import {
  DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
  sanitizeAutoEngineConfig,
  type BinanceAutoEngineConfig,
} from './binanceAutoEngine.ts';
import {
  DEFAULT_FUTURES_SCALP_CONFIG,
  sanitizeFuturesScalpConfig,
  type FuturesScalpConfig,
} from './binanceFuturesScalper.ts';

export const ACCOUNT_BOT_SETTINGS_STORAGE_PREFIX = 'smart_ai_account_bot_settings_v1:';
const LEGACY_FUTURES_CONFIG_KEY = 'smart_ai_binance_futures_scalp_config_v1';

export interface AccountBotSettingsRecord {
  realSpot: BinanceAutoEngineConfig;
  realFutures: FuturesScalpConfig;
  paperSpotPullbackPct: number;
  paperSpotOrderUsdt: number;
  paperFuturesPullbackPct: number;
  paperFuturesLeverage: number;
  updatedAtIso: string;
  hasCustomSavedRealSpot: boolean;
  hasCustomSavedRealFutures: boolean;
}

export interface FirestoreRealSpotMap {
  autoEntryEnabled: boolean;
  autoAttachOco: boolean;
  autoTrailingManager: boolean;
  btcTrendShieldEnabled: boolean;
  safeReentryEnabled: boolean;
  disableStopLossHoldMode: boolean;
  tpOnlyTargetPct: number;
  blueChipOnlyNoSl: boolean;
  dcaMaxReentries: number;
  dcaDipStepPct: number;
  adaptiveLearningEnabled: boolean;
  zeroLossTrailingTpEnabled: boolean;
  zeroLossTrailingCallbackPct: number;
  useHistoricalAutoTpDca: boolean;
  mtfVolumeSpreadGateEnabled: boolean;
  maxSpreadPct: number;
  smartLimitEntryEnabled: boolean;
  smartLimitPullbackPct: number;
  correlationGuardEnabled: boolean;
  fearGreedSizingEnabled: boolean;
  orderUsdt: number;
  maxConcurrentPositions: number;
  entryCooldownMinutes: number;
  reserveVaultPct: number;
  minGemScoreForAutoEntry: number;
  antiCrowdingEnabled: boolean;
}

export interface FirestoreRealFuturesMap {
  leverage: number;
  marginPerTradeUsdt: number;
  maxConcurrentPositions: number;
  cooldownSec: number;
  autoEntryEnabled: boolean;
  autoBreakEvenZeroLoss: boolean;
  autoPeakTrailingExit: boolean;
  btcCrashShieldEnabled: boolean;
  dailyMaxLossPct: number;
  maxConsecutiveSlHalt: number;
  allowShortScalps: boolean;
  allowLongScalps: boolean;
  loopIntervalSec: 5 | 10 | 15;
  strategyMode: FuturesScalpConfig['strategyMode'];
  pullbackSniperEnabled: boolean;
  pullbackOffsetPct: number;
  adaptiveLearningEnabled: boolean;
  highAccuracySwingMode: boolean;
  makerLimitEntryEnabled: boolean;
  whaleOrderBookFilterEnabled: boolean;
  pumpCrashRadarEnabled: boolean;
  pumpCrashAutoTradeEnabled: boolean;
}

export interface FirestoreBotSettingsPayload {
  userId: string;
  realSpot: FirestoreRealSpotMap;
  realFutures: FirestoreRealFuturesMap;
  paperSpotPullbackPct: number;
  paperSpotOrderUsdt: number;
  paperFuturesPullbackPct: number;
  paperFuturesLeverage: number;
}

export function resolveAccountSettingsKey(uid?: string | null): string {
  const clean = (uid || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return clean || 'guest';
}

export function createDefaultAccountBotSettings(): AccountBotSettingsRecord {
  return {
    realSpot: { ...DEFAULT_BINANCE_AUTO_ENGINE_CONFIG },
    realFutures: { ...DEFAULT_FUTURES_SCALP_CONFIG },
    paperSpotPullbackPct: DEFAULT_BINANCE_AUTO_ENGINE_CONFIG.smartLimitPullbackPct,
    paperSpotOrderUsdt: 100,
    paperFuturesPullbackPct: DEFAULT_FUTURES_SCALP_CONFIG.pullbackOffsetPct,
    paperFuturesLeverage: DEFAULT_FUTURES_SCALP_CONFIG.leverage,
    updatedAtIso: new Date().toISOString(),
    hasCustomSavedRealSpot: false,
    hasCustomSavedRealFutures: false,
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number, decimals = 2): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return decimals === 0 ? Math.round(clamped) : Number(clamped.toFixed(decimals));
}

export function sanitizeAccountBotSettings(
  raw: Partial<AccountBotSettingsRecord> | null | undefined
): AccountBotSettingsRecord {
  const base = createDefaultAccountBotSettings();
  if (!raw || typeof raw !== 'object') return base;
  return {
    realSpot: sanitizeAutoEngineConfig(raw.realSpot),
    realFutures: sanitizeFuturesScalpConfig(raw.realFutures),
    paperSpotPullbackPct: clampNum(raw.paperSpotPullbackPct, 0.05, 3.0, base.paperSpotPullbackPct, 2),
    paperSpotOrderUsdt: clampNum(raw.paperSpotOrderUsdt, 10, 25000, base.paperSpotOrderUsdt, 0),
    paperFuturesPullbackPct: clampNum(
      raw.paperFuturesPullbackPct,
      0.05,
      3.0,
      base.paperFuturesPullbackPct,
      2
    ),
    paperFuturesLeverage: clampNum(raw.paperFuturesLeverage, 1, 10, base.paperFuturesLeverage, 0),
    updatedAtIso:
      typeof raw.updatedAtIso === 'string' && raw.updatedAtIso.length >= 10
        ? raw.updatedAtIso
        : new Date().toISOString(),
    hasCustomSavedRealSpot: Boolean(raw.hasCustomSavedRealSpot),
    hasCustomSavedRealFutures: Boolean(raw.hasCustomSavedRealFutures),
  };
}

/**
 * Extracts strictly schema-valid native Firestore Maps matching `firebase-blueprint.json`
 * and `firestore.rules` (`isValidBotSettings`).
 */
export function toFirestoreBotSettingsPayload(
  uid: string,
  record: AccountBotSettingsRecord
): FirestoreBotSettingsPayload {
  const s = sanitizeAutoEngineConfig(record.realSpot);
  const f = sanitizeFuturesScalpConfig(record.realFutures);
  return {
    userId: uid,
    realSpot: {
      autoEntryEnabled: Boolean(s.autoEntryEnabled),
      autoAttachOco: Boolean(s.autoAttachOco),
      autoTrailingManager: Boolean(s.autoTrailingManager),
      btcTrendShieldEnabled: Boolean(s.btcTrendShieldEnabled),
      safeReentryEnabled: Boolean(s.safeReentryEnabled),
      disableStopLossHoldMode: Boolean(s.disableStopLossHoldMode),
      tpOnlyTargetPct: s.tpOnlyTargetPct,
      blueChipOnlyNoSl: Boolean(s.blueChipOnlyNoSl),
      dcaMaxReentries: s.dcaMaxReentries,
      dcaDipStepPct: s.dcaDipStepPct,
      adaptiveLearningEnabled: Boolean(s.adaptiveLearningEnabled),
      zeroLossTrailingTpEnabled: Boolean(s.zeroLossTrailingTpEnabled),
      zeroLossTrailingCallbackPct: s.zeroLossTrailingCallbackPct,
      useHistoricalAutoTpDca: Boolean(s.useHistoricalAutoTpDca),
      mtfVolumeSpreadGateEnabled: Boolean(s.mtfVolumeSpreadGateEnabled),
      maxSpreadPct: s.maxSpreadPct,
      smartLimitEntryEnabled: Boolean(s.smartLimitEntryEnabled),
      smartLimitPullbackPct: s.smartLimitPullbackPct,
      correlationGuardEnabled: Boolean(s.correlationGuardEnabled),
      fearGreedSizingEnabled: Boolean(s.fearGreedSizingEnabled),
      orderUsdt: s.orderUsdt,
      maxConcurrentPositions: s.maxConcurrentPositions,
      entryCooldownMinutes: s.entryCooldownMinutes,
      reserveVaultPct: s.reserveVaultPct,
      minGemScoreForAutoEntry: s.minGemScoreForAutoEntry,
      antiCrowdingEnabled: s.antiCrowdingEnabled !== false,
    },
    realFutures: {
      leverage: f.leverage,
      marginPerTradeUsdt: f.marginPerTradeUsdt,
      maxConcurrentPositions: f.maxConcurrentPositions,
      cooldownSec: f.cooldownSec,
      autoEntryEnabled: Boolean(f.autoEntryEnabled),
      autoBreakEvenZeroLoss: Boolean(f.autoBreakEvenZeroLoss),
      autoPeakTrailingExit: Boolean(f.autoPeakTrailingExit),
      btcCrashShieldEnabled: Boolean(f.btcCrashShieldEnabled),
      dailyMaxLossPct: f.dailyMaxLossPct,
      maxConsecutiveSlHalt: f.maxConsecutiveSlHalt,
      allowShortScalps: Boolean(f.allowShortScalps),
      allowLongScalps: Boolean(f.allowLongScalps),
      loopIntervalSec: f.loopIntervalSec,
      strategyMode: f.strategyMode,
      pullbackSniperEnabled: Boolean(f.pullbackSniperEnabled),
      pullbackOffsetPct: f.pullbackOffsetPct,
      adaptiveLearningEnabled: Boolean(f.adaptiveLearningEnabled),
      highAccuracySwingMode: Boolean(f.highAccuracySwingMode),
      makerLimitEntryEnabled: Boolean(f.makerLimitEntryEnabled),
      whaleOrderBookFilterEnabled: Boolean(f.whaleOrderBookFilterEnabled),
      pumpCrashRadarEnabled: Boolean(f.pumpCrashRadarEnabled),
      pumpCrashAutoTradeEnabled: Boolean(f.pumpCrashAutoTradeEnabled),
    },
    paperSpotPullbackPct: clampNum(record.paperSpotPullbackPct, 0.05, 3.0, 0.2, 2),
    paperSpotOrderUsdt: clampNum(record.paperSpotOrderUsdt, 10, 25000, 100, 0),
    paperFuturesPullbackPct: clampNum(record.paperFuturesPullbackPct, 0.05, 3.0, 0.5, 2),
    paperFuturesLeverage: clampNum(record.paperFuturesLeverage, 1, 10, 3, 0),
  };
}

export function fromFirestoreBotSettingsDoc(
  data: Record<string, unknown> | null | undefined
): AccountBotSettingsRecord | null {
  if (!data || typeof data !== 'object') return null;
  const realSpotRaw =
    data.realSpot && typeof data.realSpot === 'object'
      ? (data.realSpot as Partial<BinanceAutoEngineConfig>)
      : undefined;
  const realFuturesRaw =
    data.realFutures && typeof data.realFutures === 'object'
      ? (data.realFutures as Partial<FuturesScalpConfig>)
      : undefined;

  return sanitizeAccountBotSettings({
    realSpot: realSpotRaw ? sanitizeAutoEngineConfig(realSpotRaw) : undefined,
    realFutures: realFuturesRaw ? sanitizeFuturesScalpConfig(realFuturesRaw) : undefined,
    paperSpotPullbackPct: Number(data.paperSpotPullbackPct),
    paperSpotOrderUsdt: Number(data.paperSpotOrderUsdt),
    paperFuturesPullbackPct: Number(data.paperFuturesPullbackPct),
    paperFuturesLeverage: Number(data.paperFuturesLeverage),
    hasCustomSavedRealSpot: Boolean(realSpotRaw),
    hasCustomSavedRealFutures: Boolean(realFuturesRaw),
    updatedAtIso: new Date().toISOString(),
  });
}

export function loadLocalAccountBotSettings(uid?: string | null): AccountBotSettingsRecord {
  if (typeof window === 'undefined') return createDefaultAccountBotSettings();
  const key = resolveAccountSettingsKey(uid);
  const storageKey = `${ACCOUNT_BOT_SETTINGS_STORAGE_PREFIX}${key}`;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      return sanitizeAccountBotSettings(JSON.parse(raw) as Partial<AccountBotSettingsRecord>);
    }
    // If signed-in account has no local record yet, inherit any guest custom settings or legacy futures config
    if (key !== 'guest') {
      const guestRaw = window.localStorage.getItem(`${ACCOUNT_BOT_SETTINGS_STORAGE_PREFIX}guest`);
      if (guestRaw) {
        return sanitizeAccountBotSettings(JSON.parse(guestRaw) as Partial<AccountBotSettingsRecord>);
      }
    }
    const legacyFuturesRaw = window.localStorage.getItem(LEGACY_FUTURES_CONFIG_KEY);
    if (legacyFuturesRaw) {
      const parsedFutures = JSON.parse(legacyFuturesRaw) as Partial<FuturesScalpConfig>;
      return sanitizeAccountBotSettings({
        realFutures: sanitizeFuturesScalpConfig(parsedFutures),
        hasCustomSavedRealFutures: true,
      });
    }
  } catch {
    // Ignore storage read errors
  }
  return createDefaultAccountBotSettings();
}

export function saveLocalAccountBotSettings(
  uid: string | null | undefined,
  record: AccountBotSettingsRecord
): AccountBotSettingsRecord {
  const clean = sanitizeAccountBotSettings({
    ...record,
    updatedAtIso: new Date().toISOString(),
  });
  if (typeof window === 'undefined') return clean;
  const key = resolveAccountSettingsKey(uid);
  try {
    window.localStorage.setItem(
      `${ACCOUNT_BOT_SETTINGS_STORAGE_PREFIX}${key}`,
      JSON.stringify(clean)
    );
    // Keep legacy futures key mirrored so older components stay in sync
    window.localStorage.setItem(LEGACY_FUTURES_CONFIG_KEY, JSON.stringify(clean.realFutures));
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}

export function mergeAndSaveRealSpotSettings(
  uid: string | null | undefined,
  patch: Partial<BinanceAutoEngineConfig>
): AccountBotSettingsRecord {
  const current = loadLocalAccountBotSettings(uid);
  const nextRealSpot = sanitizeAutoEngineConfig({
    ...current.realSpot,
    ...patch,
  });
  return saveLocalAccountBotSettings(uid, {
    ...current,
    realSpot: nextRealSpot,
    hasCustomSavedRealSpot: true,
  });
}

export function mergeAndSaveRealFuturesSettings(
  uid: string | null | undefined,
  patch: Partial<FuturesScalpConfig>
): AccountBotSettingsRecord {
  const current = loadLocalAccountBotSettings(uid);
  const nextRealFutures = sanitizeFuturesScalpConfig({
    ...current.realFutures,
    ...patch,
  });
  return saveLocalAccountBotSettings(uid, {
    ...current,
    realFutures: nextRealFutures,
    hasCustomSavedRealFutures: true,
  });
}

export function mergeAndSavePaperBotSettings(
  uid: string | null | undefined,
  patch: Partial<
    Pick<
      AccountBotSettingsRecord,
      'paperSpotPullbackPct' | 'paperSpotOrderUsdt' | 'paperFuturesPullbackPct' | 'paperFuturesLeverage'
    >
  >
): AccountBotSettingsRecord {
  const current = loadLocalAccountBotSettings(uid);
  return saveLocalAccountBotSettings(uid, {
    ...current,
    ...patch,
  });
}

/**
 * Generates a compact fingerprint string to skip no-op Firestore writes (Quota Efficiency).
 */
export function buildBotSettingsFingerprint(uid: string, record: AccountBotSettingsRecord): string {
  return JSON.stringify(toFirestoreBotSettingsPayload(uid, record));
}
