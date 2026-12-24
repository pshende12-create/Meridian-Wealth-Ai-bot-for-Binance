/**
 * Pure Paper-to-Real Trading Settings Copy & Safety Mapper
 *
 * Lets traders test strategies & risk parameters in Paper Futures / Paper Spot
 * and apply those exact winning settings to Real Futures / Real Spot with 1 click:
 * - Zero DOM dependencies inside pure mappers (100% unit-testable in node:test)
 * - Enforces Isolated Margin on Real Futures and preserves Real Spot orderUsdt cap
 * - Never auto-starts live Real trading (user explicitly clicks Start after reviewing)
 */

import {
  DEFAULT_BINANCE_BOT_CONFIG,
  type BinanceBotConfig,
} from './binanceAiBot.ts';
import {
  DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
  sanitizeAutoEngineConfig,
  type BinanceAutoEngineConfig,
} from './binanceAutoEngine.ts';
import { sanitizeCustomPairList } from './binanceAssetUniverse.ts';
import {
  DEFAULT_FUTURES_SCALP_CONFIG,
  FUTURES_ENTRY_FILTER_PRESETS,
  sanitizeFuturesEntryFilterMode,
  sanitizeFuturesScalpConfig,
  type FuturesScalpConfig,
} from './binanceFuturesScalper.ts';
import {
  loadLocalAccountBotSettings,
  mergeAndSaveRealFuturesSettings,
  mergeAndSaveRealSpotSettings,
  type AccountBotSettingsRecord,
} from './accountBotSettings.ts';

export const FUTURES_PAPER_STORAGE_KEY = 'smart_ai_futures_paper_state_v1';
export const FUTURES_PAPER_ARENA_STORAGE_KEY_CONST = 'smart_ai_futures_paper_arena_v1';
export const PAPER_SPOT_STORAGE_KEY = 'smart_ai_binance_bot_state_v2';
export const REAL_FUTURES_COPIED_META_STORAGE_KEY = 'smart_ai_real_futures_copied_meta_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem?(key: string, value: string): void;
}

export interface PaperFuturesReadResult {
  found: boolean;
  config: FuturesScalpConfig;
}

export interface PaperSpotReadResult {
  found: boolean;
  config: BinanceBotConfig;
}

export interface MappedFuturesApplyResult {
  nextConfig: FuturesScalpConfig;
  summaryLines: string[];
  summaryText: string;
}

export interface MappedSpotApplyResult {
  nextConfig: BinanceAutoEngineConfig;
  summaryLines: string[];
  summaryText: string;
}

export interface CopiedPaperFuturesMeta {
  copiedAtIso: string;
  source: 'paper_main' | 'paper_arena' | 'paper_default';
  sourceLabel: string;
  strategyMode: FuturesScalpConfig['strategyMode'];
  strategyLabel: string;
  entryFilterMode: FuturesScalpConfig['entryFilterMode'];
  entryFilterLabel: string;
  entryFilterShortLabel: string;
  minScoreTarget: number;
  highAccuracySwingMode: boolean;
  pullbackSniperEnabled: boolean;
  pullbackOffsetPct: number;
  leverage: number;
  marginPerTradeUsdt: number;
  maxConcurrentPositions: number;
  biasLabel: string;
  whaleOrderBookFilterEnabled: boolean;
  adaptiveLearningEnabled: boolean;
  summaryLines: string[];
  summaryText: string;
}

export interface PaperFuturesRuntimeSnapshot {
  found: boolean;
  isRunning: boolean;
  config: FuturesScalpConfig;
  openPositionsCount: number;
  openPositions: {
    pair: string;
    direction: 'LONG' | 'SHORT';
    unrealizedPnlUsdt: number;
  }[];
  closedTradesCount: number;
  pendingSnipersCount: number;
  warmupTicksRemaining: number;
  arenaRunning: boolean;
  arenaOpenTradesTotal: number;
  arenaClosedTradesTotal: number;
  arenaActiveLaneCounts: Record<'strict_sniper' | 'balanced_active' | 'fast_active', number>;
}

export interface ModeDifferenceItem {
  key: string;
  label: string;
  paperValue: string;
  realValue: string;
}

export interface PaperVsRealModeComparison {
  isExactModeMatch: boolean;
  paperStrategyLabel: string;
  paperFilterLabel: string;
  paperFilterShortLabel: string;
  paperMinScore: number;
  paperBiasLabel: string;
  paperAccuracyLabel: string;
  paperSniperLabel: string;
  paperSizingLabel: string;
  realStrategyLabel: string;
  realFilterLabel: string;
  realFilterShortLabel: string;
  realMinScore: number;
  realBiasLabel: string;
  realAccuracyLabel: string;
  realSniperLabel: string;
  realSizingLabel: string;
  differences: ModeDifferenceItem[];
  parityHeadline: string;
}

export type RealFuturesScanOutcomeCode =
  | 'NOT_CONNECTED'
  | 'BOT_STOPPED'
  | 'WARMUP'
  | 'MAX_POSITIONS'
  | 'COOLDOWN'
  | 'NO_QUALIFIED_SETUPS'
  | 'BRAIN_BLOCKED'
  | 'GUARDRAIL_BLOCKED'
  | 'SNIPER_WAITING'
  | 'ORDER_REJECTED'
  | 'EXECUTED'
  | 'IDLE';

export interface RealFuturesScanDiagnostic {
  checkedAtIso: string;
  botActive: boolean;
  connectionVerified: boolean;
  connectionMessage: string;
  qualifiedCount: number;
  totalScanned: number;
  topPair: string | null;
  topDirection: 'LONG' | 'SHORT' | null;
  topScore: number;
  requiredScore: number;
  brainBlockedCount: number;
  lastBrainBlockReason: string | null;
  cooldownRemainingSec: number;
  warmupRemaining: number;
  pendingSnipersCount: number;
  leadSniperPair: string | null;
  guardrailBlockedReason: string | null;
  orderRejectedReason: string | null;
  paperDipMatchesCount: number;
  lastOutcomeCode: RealFuturesScanOutcomeCode;
  lastOutcomeText: string;
}

export type FuturesGapFixAction =
  | 'connect_api'
  | 'start_real'
  | 'sync_paper_mode'
  | 'switch_balanced'
  | 'check_brain'
  | 'none';

export interface FuturesGapBlockerItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  fixAction: FuturesGapFixAction;
  fixLabel?: string;
}

export interface RealVsPaperGapDiagnosis {
  isPaperAhead: boolean;
  headline: string;
  blockers: FuturesGapBlockerItem[];
  modeComparison: PaperVsRealModeComparison;
}

export const FUTURES_STRATEGY_LABELS: Record<FuturesScalpConfig['strategyMode'], string> = {
  rally_hunter: 'Shikari Rally Hunter',
  top_trader_swing: 'Top-Trader 4x Swing',
  trend_sniper: 'Trend Sniper',
  volatility_hunter: 'Volatility Hunter',
  pair_hedge: 'Pair Hedge',
};

function getEntryMinScoreForDisplay(cfg: Pick<FuturesScalpConfig, 'entryFilterMode' | 'strategyMode'>): number {
  const mode = sanitizeFuturesEntryFilterMode(cfg.entryFilterMode);
  const isSwing = cfg.strategyMode === 'top_trader_swing';
  if (mode === 'fast_active') return isSwing ? 64 : 60;
  if (mode === 'balanced_active') return isSwing ? 72 : 70;
  return isSwing ? 78 : 82;
}

function getBiasLabel(cfg: Pick<FuturesScalpConfig, 'allowLongScalps' | 'allowShortScalps'>): string {
  if (cfg.allowLongScalps && cfg.allowShortScalps) return 'LONG+SHORT';
  if (cfg.allowLongScalps) return 'LONG ONLY';
  return 'SHORT ONLY';
}

function getSafeStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadPaperFuturesConfigFromStorage(
  storage?: StorageLike | null
): PaperFuturesReadResult {
  const store = getSafeStorage(storage);
  if (!store) {
    return { found: false, config: sanitizeFuturesScalpConfig(DEFAULT_FUTURES_SCALP_CONFIG) };
  }
  try {
    const raw = store.getItem(FUTURES_PAPER_STORAGE_KEY);
    if (!raw) {
      return { found: false, config: sanitizeFuturesScalpConfig(DEFAULT_FUTURES_SCALP_CONFIG) };
    }
    const parsed = JSON.parse(raw) as { config?: Partial<FuturesScalpConfig> } | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.config) {
      return { found: false, config: sanitizeFuturesScalpConfig(DEFAULT_FUTURES_SCALP_CONFIG) };
    }
    return {
      found: true,
      config: sanitizeFuturesScalpConfig(parsed.config),
    };
  } catch {
    return { found: false, config: sanitizeFuturesScalpConfig(DEFAULT_FUTURES_SCALP_CONFIG) };
  }
}

export function loadPaperFuturesRuntimeSnapshot(
  storage?: StorageLike | null
): PaperFuturesRuntimeSnapshot {
  const store = getSafeStorage(storage);
  const fallbackConfig = sanitizeFuturesScalpConfig(DEFAULT_FUTURES_SCALP_CONFIG);
  const emptyCounts = { strict_sniper: 0, balanced_active: 0, fast_active: 0 };
  if (!store) {
    return {
      found: false,
      isRunning: false,
      config: fallbackConfig,
      openPositionsCount: 0,
      openPositions: [],
      closedTradesCount: 0,
      pendingSnipersCount: 0,
      warmupTicksRemaining: 0,
      arenaRunning: false,
      arenaOpenTradesTotal: 0,
      arenaClosedTradesTotal: 0,
      arenaActiveLaneCounts: emptyCounts,
    };
  }

  let found = false;
  let isRunning = false;
  let config = fallbackConfig;
  let openPositions: PaperFuturesRuntimeSnapshot['openPositions'] = [];
  let closedTradesCount = 0;
  let pendingSnipersCount = 0;
  let warmupTicksRemaining = 0;

  try {
    const raw = store.getItem(FUTURES_PAPER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        isRunning?: boolean;
        config?: Partial<FuturesScalpConfig>;
        positions?: Array<{ pair?: string; direction?: string; unrealizedPnlUsdt?: number }>;
        closedTrades?: unknown[];
        pendingSnipers?: unknown[];
        warmupTicksRemaining?: number;
      } | null;
      if (parsed && typeof parsed === 'object') {
        found = Boolean(parsed.config);
        isRunning = Boolean(parsed.isRunning);
        if (parsed.config) {
          config = sanitizeFuturesScalpConfig(parsed.config);
        }
        if (Array.isArray(parsed.positions)) {
          openPositions = parsed.positions.map((p) => ({
            pair: String(p.pair || 'UNKNOWN'),
            direction: p.direction === 'SHORT' ? 'SHORT' : 'LONG',
            unrealizedPnlUsdt: Number(p.unrealizedPnlUsdt) || 0,
          }));
        }
        if (Array.isArray(parsed.closedTrades)) {
          closedTradesCount = parsed.closedTrades.length;
        }
        if (Array.isArray(parsed.pendingSnipers)) {
          pendingSnipersCount = parsed.pendingSnipers.length;
        }
        if (typeof parsed.warmupTicksRemaining === 'number' && Number.isFinite(parsed.warmupTicksRemaining)) {
          warmupTicksRemaining = Math.max(0, parsed.warmupTicksRemaining);
        }
      }
    }
  } catch {
    // Ignore malformed Paper state
  }

  let arenaRunning = false;
  let arenaOpenTradesTotal = 0;
  let arenaClosedTradesTotal = 0;
  const arenaActiveLaneCounts = { ...emptyCounts };

  try {
    const rawArena = store.getItem(FUTURES_PAPER_ARENA_STORAGE_KEY_CONST);
    if (rawArena) {
      const parsedArena = JSON.parse(rawArena) as {
        isRunning?: boolean;
        lanes?: Record<
          string,
          { positions?: unknown[]; closedTrades?: unknown[] }
        >;
      } | null;
      if (parsedArena && typeof parsedArena === 'object') {
        arenaRunning = Boolean(parsedArena.isRunning);
        const lanes = parsedArena.lanes || {};
        for (const modeKey of ['strict_sniper', 'balanced_active', 'fast_active'] as const) {
          const lane = lanes[modeKey];
          const openLen = Array.isArray(lane?.positions) ? lane.positions.length : 0;
          const closedLen = Array.isArray(lane?.closedTrades) ? lane.closedTrades.length : 0;
          arenaActiveLaneCounts[modeKey] = openLen + closedLen;
          arenaOpenTradesTotal += openLen;
          arenaClosedTradesTotal += closedLen;
        }
      }
    }
  } catch {
    // Ignore malformed Arena state
  }

  return {
    found,
    isRunning,
    config,
    openPositionsCount: openPositions.length,
    openPositions,
    closedTradesCount,
    pendingSnipersCount,
    warmupTicksRemaining,
    arenaRunning,
    arenaOpenTradesTotal,
    arenaClosedTradesTotal,
    arenaActiveLaneCounts,
  };
}

export function loadPaperSpotConfigFromStorage(
  storage?: StorageLike | null
): PaperSpotReadResult {
  const store = getSafeStorage(storage);
  if (!store) {
    return { found: false, config: { ...DEFAULT_BINANCE_BOT_CONFIG } };
  }
  try {
    const raw = store.getItem(PAPER_SPOT_STORAGE_KEY);
    if (!raw) {
      return { found: false, config: { ...DEFAULT_BINANCE_BOT_CONFIG } };
    }
    const parsed = JSON.parse(raw) as { config?: Partial<BinanceBotConfig> } | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.config) {
      return { found: false, config: { ...DEFAULT_BINANCE_BOT_CONFIG } };
    }
    return {
      found: true,
      config: {
        ...DEFAULT_BINANCE_BOT_CONFIG,
        ...parsed.config,
      },
    };
  } catch {
    return { found: false, config: { ...DEFAULT_BINANCE_BOT_CONFIG } };
  }
}

export function mapPaperFuturesToRealFutures(
  paperConfig: Partial<FuturesScalpConfig> | null | undefined,
  currentRealConfig: FuturesScalpConfig = DEFAULT_FUTURES_SCALP_CONFIG
): MappedFuturesApplyResult {
  const cleanPaper = sanitizeFuturesScalpConfig(paperConfig);
  const cleanReal = sanitizeFuturesScalpConfig(currentRealConfig);

  const nextConfig = sanitizeFuturesScalpConfig({
    ...cleanReal,
    strategyMode: cleanPaper.strategyMode,
    entryFilterMode: cleanPaper.entryFilterMode,
    leverage: cleanPaper.leverage,
    marginPerTradeUsdt: cleanPaper.marginPerTradeUsdt,
    maxPositionsMode: cleanPaper.maxPositionsMode ?? cleanReal.maxPositionsMode ?? 'manual',
    maxConcurrentPositions: cleanPaper.maxConcurrentPositions,
    cooldownSec: cleanPaper.cooldownSec,
    loopIntervalSec: cleanPaper.loopIntervalSec,
    autoEntryEnabled: cleanPaper.autoEntryEnabled,
    autoBreakEvenZeroLoss: cleanPaper.autoBreakEvenZeroLoss,
    autoPeakTrailingExit: cleanPaper.autoPeakTrailingExit,
    btcCrashShieldEnabled: cleanPaper.btcCrashShieldEnabled,
    isolatedMarginOnly: true,
    dailyMaxLossPct: cleanPaper.dailyMaxLossPct,
    maxConsecutiveSlHalt: cleanPaper.maxConsecutiveSlHalt,
    allowLongScalps: cleanPaper.allowLongScalps,
    allowShortScalps: cleanPaper.allowShortScalps,
    whaleOrderBookFilterEnabled: cleanPaper.whaleOrderBookFilterEnabled,
    pullbackSniperEnabled: cleanPaper.pullbackSniperEnabled,
    pullbackOffsetPct: cleanPaper.pullbackOffsetPct,
    adaptiveLearningEnabled: cleanPaper.adaptiveLearningEnabled,
    highAccuracySwingMode: cleanPaper.highAccuracySwingMode,
    makerLimitEntryEnabled: cleanPaper.makerLimitEntryEnabled,
    pumpCrashRadarEnabled: cleanPaper.pumpCrashRadarEnabled,
    pumpCrashAutoTradeEnabled: cleanPaper.pumpCrashAutoTradeEnabled,
    activePairs: sanitizeCustomPairList(cleanPaper.activePairs, 'futures'),
  });

  const filterMeta =
    FUTURES_ENTRY_FILTER_PRESETS[sanitizeFuturesEntryFilterMode(nextConfig.entryFilterMode)];
  const bias = getBiasLabel(nextConfig);
  const minScore = getEntryMinScoreForDisplay(nextConfig);

  const summaryLines = [
    `Strategy: ${FUTURES_STRATEGY_LABELS[nextConfig.strategyMode]} (${filterMeta.label} · Score ${minScore}+)`,
    `Sizing: $${nextConfig.marginPerTradeUsdt} × ${nextConfig.leverage}x Isolated (${bias})`,
    `Max Open: ${nextConfig.maxPositionsMode === 'auto' ? 'Auto (Optimum by Balance)' : nextConfig.maxConcurrentPositions} · Sniper: ${
      nextConfig.pullbackSniperEnabled ? `${nextConfig.pullbackOffsetPct}%` : 'OFF'
    }`,
    `Accuracy: ${nextConfig.highAccuracySwingMode ? '5m/15m High-Acc 1:2 R:R' : 'Fast 1m'} · Maker: ${
      nextConfig.makerLimitEntryEnabled ? 'ON' : 'OFF'
    }`,
    `Pairs: ${(nextConfig.activePairs || []).length} Futures pairs synced`,
  ];

  return {
    nextConfig,
    summaryLines,
    summaryText: `Paper Futures mode applied to Real Futures: ${FUTURES_STRATEGY_LABELS[nextConfig.strategyMode]} · ${filterMeta.label} (Score ${minScore}+) · $${nextConfig.marginPerTradeUsdt} × ${nextConfig.leverage}x Isolated · Sniper ${
      nextConfig.pullbackSniperEnabled ? `${nextConfig.pullbackOffsetPct}%` : 'OFF'
    }. Isolated Margin & Safety Stops active — click Start Futures Scalper when ready.`,
  };
}

export function buildCopiedPaperFuturesMeta(
  nextConfig: FuturesScalpConfig,
  opts?: {
    source?: CopiedPaperFuturesMeta['source'];
    copiedAtIso?: string;
    summaryLines?: string[];
    summaryText?: string;
  }
): CopiedPaperFuturesMeta {
  const clean = sanitizeFuturesScalpConfig(nextConfig);
  const filterMode = sanitizeFuturesEntryFilterMode(clean.entryFilterMode);
  const filterMeta = FUTURES_ENTRY_FILTER_PRESETS[filterMode];
  const minScore = getEntryMinScoreForDisplay(clean);
  const biasLabel = getBiasLabel(clean);
  const source = opts?.source ?? 'paper_main';
  const sourceLabel =
    source === 'paper_arena'
      ? 'Paper 3-Mode Arena'
      : source === 'paper_default'
        ? 'Paper Futures Default Preset'
        : 'Paper Futures Bot';

  const summaryLines = opts?.summaryLines ?? [
    `Strategy: ${FUTURES_STRATEGY_LABELS[clean.strategyMode]} (${filterMeta.label} · Score ${minScore}+)`,
    `Sizing: $${clean.marginPerTradeUsdt} × ${clean.leverage}x Isolated (${biasLabel})`,
    `Sniper: ${clean.pullbackSniperEnabled ? `${clean.pullbackOffsetPct}%` : 'OFF'} · Accuracy: ${
      clean.highAccuracySwingMode ? '5m/15m High-Acc' : 'Fast 1m'
    }`,
  ];

  return {
    copiedAtIso: opts?.copiedAtIso || new Date().toISOString(),
    source,
    sourceLabel,
    strategyMode: clean.strategyMode,
    strategyLabel: FUTURES_STRATEGY_LABELS[clean.strategyMode],
    entryFilterMode: filterMode,
    entryFilterLabel: filterMeta.label,
    entryFilterShortLabel: filterMeta.shortLabel,
    minScoreTarget: minScore,
    highAccuracySwingMode: clean.highAccuracySwingMode !== false,
    pullbackSniperEnabled: Boolean(clean.pullbackSniperEnabled),
    pullbackOffsetPct: clean.pullbackOffsetPct,
    leverage: clean.leverage,
    marginPerTradeUsdt: clean.marginPerTradeUsdt,
    maxConcurrentPositions: clean.maxConcurrentPositions,
    biasLabel,
    whaleOrderBookFilterEnabled: Boolean(clean.whaleOrderBookFilterEnabled),
    adaptiveLearningEnabled: Boolean(clean.adaptiveLearningEnabled),
    summaryLines,
    summaryText:
      opts?.summaryText ??
      `${sourceLabel} → ${FUTURES_STRATEGY_LABELS[clean.strategyMode]} · ${filterMeta.label} (Score ${minScore}+) · ${clean.leverage}x $${clean.marginPerTradeUsdt}`,
  };
}

export function saveCopiedPaperFuturesMeta(
  meta: CopiedPaperFuturesMeta,
  storage?: StorageLike | null
): void {
  const store = getSafeStorage(storage);
  if (!store || typeof store.setItem !== 'function') return;
  try {
    store.setItem(REAL_FUTURES_COPIED_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadCopiedPaperFuturesMeta(
  storage?: StorageLike | null
): CopiedPaperFuturesMeta | null {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(REAL_FUTURES_COPIED_META_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CopiedPaperFuturesMeta> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.strategyMode || !parsed.copiedAtIso) {
      return null;
    }
    const filterMode = sanitizeFuturesEntryFilterMode(parsed.entryFilterMode);
    const filterMeta = FUTURES_ENTRY_FILTER_PRESETS[filterMode];
    const strategyMode = parsed.strategyMode in FUTURES_STRATEGY_LABELS
      ? parsed.strategyMode
      : DEFAULT_FUTURES_SCALP_CONFIG.strategyMode;
    return {
      copiedAtIso: String(parsed.copiedAtIso),
      source:
        parsed.source === 'paper_arena' || parsed.source === 'paper_default'
          ? parsed.source
          : 'paper_main',
      sourceLabel: String(parsed.sourceLabel || 'Paper Futures Bot'),
      strategyMode,
      strategyLabel: String(parsed.strategyLabel || FUTURES_STRATEGY_LABELS[strategyMode]),
      entryFilterMode: filterMode,
      entryFilterLabel: String(parsed.entryFilterLabel || filterMeta.label),
      entryFilterShortLabel: String(parsed.entryFilterShortLabel || filterMeta.shortLabel),
      minScoreTarget: Number(parsed.minScoreTarget) || getEntryMinScoreForDisplay({ entryFilterMode: filterMode, strategyMode }),
      highAccuracySwingMode: parsed.highAccuracySwingMode !== false,
      pullbackSniperEnabled: Boolean(parsed.pullbackSniperEnabled),
      pullbackOffsetPct: Number(parsed.pullbackOffsetPct) || 0.5,
      leverage: Number(parsed.leverage) || 3,
      marginPerTradeUsdt: Number(parsed.marginPerTradeUsdt) || 10,
      maxConcurrentPositions: Number(parsed.maxConcurrentPositions) || 2,
      biasLabel: String(parsed.biasLabel || 'LONG+SHORT'),
      whaleOrderBookFilterEnabled: Boolean(parsed.whaleOrderBookFilterEnabled),
      adaptiveLearningEnabled: Boolean(parsed.adaptiveLearningEnabled),
      summaryLines: Array.isArray(parsed.summaryLines) ? parsed.summaryLines.map(String) : [],
      summaryText: String(parsed.summaryText || ''),
    };
  } catch {
    return null;
  }
}

export function comparePaperVsRealFuturesMode(
  paperConfig: Partial<FuturesScalpConfig> | null | undefined,
  realConfig: Partial<FuturesScalpConfig> | null | undefined
): PaperVsRealModeComparison {
  const cleanPaper = sanitizeFuturesScalpConfig(paperConfig);
  const cleanReal = sanitizeFuturesScalpConfig(realConfig);

  const paperFilterMode = sanitizeFuturesEntryFilterMode(cleanPaper.entryFilterMode);
  const realFilterMode = sanitizeFuturesEntryFilterMode(cleanReal.entryFilterMode);
  const paperFilterMeta = FUTURES_ENTRY_FILTER_PRESETS[paperFilterMode];
  const realFilterMeta = FUTURES_ENTRY_FILTER_PRESETS[realFilterMode];
  const paperMinScore = getEntryMinScoreForDisplay(cleanPaper);
  const realMinScore = getEntryMinScoreForDisplay(cleanReal);

  const paperStrategyLabel = FUTURES_STRATEGY_LABELS[cleanPaper.strategyMode];
  const realStrategyLabel = FUTURES_STRATEGY_LABELS[cleanReal.strategyMode];
  const paperBiasLabel = getBiasLabel(cleanPaper);
  const realBiasLabel = getBiasLabel(cleanReal);
  const paperAccuracyLabel = cleanPaper.highAccuracySwingMode ? '5m/15m High-Acc' : 'Fast 1m';
  const realAccuracyLabel = cleanReal.highAccuracySwingMode ? '5m/15m High-Acc' : 'Fast 1m';
  const paperSniperLabel = cleanPaper.pullbackSniperEnabled
    ? `${cleanPaper.pullbackOffsetPct.toFixed(2)}% Dip Wait`
    : 'OFF (Instant)';
  const realSniperLabel = cleanReal.pullbackSniperEnabled
    ? `${cleanReal.pullbackOffsetPct.toFixed(2)}% Dip Wait`
    : 'OFF (Instant)';
  const paperSizingLabel = `$${cleanPaper.marginPerTradeUsdt} × ${cleanPaper.leverage}x`;
  const realSizingLabel = `$${cleanReal.marginPerTradeUsdt} × ${cleanReal.leverage}x`;

  const differences: ModeDifferenceItem[] = [];
  if (cleanPaper.strategyMode !== cleanReal.strategyMode) {
    differences.push({
      key: 'strategyMode',
      label: 'Strategy',
      paperValue: paperStrategyLabel,
      realValue: realStrategyLabel,
    });
  }
  if (paperFilterMode !== realFilterMode) {
    differences.push({
      key: 'entryFilterMode',
      label: 'Entry Filter',
      paperValue: `${paperFilterMeta.label} (${paperMinScore}+)`,
      realValue: `${realFilterMeta.label} (${realMinScore}+)`,
    });
  }
  if (Boolean(cleanPaper.highAccuracySwingMode) !== Boolean(cleanReal.highAccuracySwingMode)) {
    differences.push({
      key: 'highAccuracySwingMode',
      label: 'Timeframe Accuracy',
      paperValue: paperAccuracyLabel,
      realValue: realAccuracyLabel,
    });
  }
  if (
    Boolean(cleanPaper.pullbackSniperEnabled) !== Boolean(cleanReal.pullbackSniperEnabled) ||
    (cleanPaper.pullbackSniperEnabled &&
      Math.abs(cleanPaper.pullbackOffsetPct - cleanReal.pullbackOffsetPct) >= 0.01)
  ) {
    differences.push({
      key: 'pullbackSniper',
      label: 'Pullback Sniper',
      paperValue: paperSniperLabel,
      realValue: realSniperLabel,
    });
  }
  if (paperBiasLabel !== realBiasLabel) {
    differences.push({
      key: 'bias',
      label: 'Direction Bias',
      paperValue: paperBiasLabel,
      realValue: realBiasLabel,
    });
  }
  if (
    cleanPaper.leverage !== cleanReal.leverage ||
    cleanPaper.marginPerTradeUsdt !== cleanReal.marginPerTradeUsdt
  ) {
    differences.push({
      key: 'sizing',
      label: 'Margin & Leverage',
      paperValue: paperSizingLabel,
      realValue: realSizingLabel,
    });
  }
  if (Boolean(cleanPaper.whaleOrderBookFilterEnabled) !== Boolean(cleanReal.whaleOrderBookFilterEnabled)) {
    differences.push({
      key: 'whaleOrderBookFilterEnabled',
      label: 'Whale & OB Filter',
      paperValue: cleanPaper.whaleOrderBookFilterEnabled ? 'ON' : 'OFF',
      realValue: cleanReal.whaleOrderBookFilterEnabled ? 'ON' : 'OFF',
    });
  }
  if (Boolean(cleanPaper.adaptiveLearningEnabled) !== Boolean(cleanReal.adaptiveLearningEnabled)) {
    differences.push({
      key: 'adaptiveLearningEnabled',
      label: 'AI Brain Guard',
      paperValue: cleanPaper.adaptiveLearningEnabled ? 'ON' : 'OFF',
      realValue: cleanReal.adaptiveLearningEnabled ? 'ON' : 'OFF',
    });
  }

  const isExactModeMatch = differences.length === 0;
  const parityHeadline = isExactModeMatch
    ? `1:1 Mode Synced — Both bots running ${realStrategyLabel} · ${realFilterMeta.label} (${realMinScore}+) · ${realSizingLabel}`
    : `${differences.length} Setting Difference${differences.length === 1 ? '' : 's'} — Paper (${paperStrategyLabel} · ${paperFilterMeta.shortLabel} ${paperMinScore}+) vs Real (${realStrategyLabel} · ${realFilterMeta.shortLabel} ${realMinScore}+)`;

  return {
    isExactModeMatch,
    paperStrategyLabel,
    paperFilterLabel: `${paperFilterMeta.label} (Score ${paperMinScore}+)`,
    paperFilterShortLabel: paperFilterMeta.shortLabel,
    paperMinScore,
    paperBiasLabel,
    paperAccuracyLabel,
    paperSniperLabel,
    paperSizingLabel,
    realStrategyLabel,
    realFilterLabel: `${realFilterMeta.label} (Score ${realMinScore}+)`,
    realFilterShortLabel: realFilterMeta.shortLabel,
    realMinScore,
    realBiasLabel,
    realAccuracyLabel,
    realSniperLabel,
    realSizingLabel,
    differences,
    parityHeadline,
  };
}

export function diagnoseRealVsPaperFuturesGap(input: {
  realConnected: boolean;
  realIsRunning: boolean;
  realStatusMessage?: string;
  realConfig: FuturesScalpConfig;
  realOpenPositionsCount: number;
  realPendingSnipersCount: number;
  qualifiedCount: number;
  totalScanned: number;
  topSetupPair?: string | null;
  topSetupScore?: number;
  availableMarginUsdt: number;
  dailyRealizedPnlUsdt?: number;
  dailyStartingEquityUsdt?: number;
  consecutiveLosses?: number;
  scanDiagnostic?: RealFuturesScanDiagnostic | null;
  paperSnapshot: PaperFuturesRuntimeSnapshot;
  copiedMeta?: CopiedPaperFuturesMeta | null;
}): RealVsPaperGapDiagnosis {
  const modeComparison = comparePaperVsRealFuturesMode(
    input.paperSnapshot.config,
    input.realConfig
  );
  const paperTotalOpen =
    input.paperSnapshot.openPositionsCount + input.paperSnapshot.arenaOpenTradesTotal;
  const isPaperAhead =
    paperTotalOpen > 0 && input.realOpenPositionsCount === 0;

  const blockers: FuturesGapBlockerItem[] = [];

  if (!input.realConnected) {
    blockers.push({
      id: 'api_disconnected',
      severity: 'critical',
      title: 'Binance Futures API / IP Connected Nahi Hai',
      detail:
        input.realStatusMessage ||
        'Real Futures bot server-verified API connection ke bina order nahi dal sakta. Paper Futures public candles par chalta hai isliye wo trade leta rahta hai.',
      fixAction: 'connect_api',
      fixLabel: 'Fix Futures API / IP',
    });
  }

  if (!input.realIsRunning) {
    blockers.push({
      id: 'real_bot_stopped',
      severity: 'critical',
      title: 'Real Futures Bot Abhi Stopped Hai',
      detail:
        'Paper Futures (ya 3-Mode Arena) alag chal raha hai jabki Real Futures Scalper Start nahi hai. Real me auto-entry ke liye Start Futures Scalper ON hona zaroori hai.',
      fixAction: 'start_real',
      fixLabel: 'Start Real Futures Bot',
    });
  }

  if (!input.realConfig.autoEntryEnabled) {
    blockers.push({
      id: 'auto_entry_off',
      severity: 'warning',
      title: 'Real Auto Entry Toggle OFF Hai',
      detail: 'Section 1 me "1. Auto Entry" OFF hai — bot sirf open positions manage karega, naya trade nahi lega.',
      fixAction: 'sync_paper_mode',
      fixLabel: 'Sync Paper Settings',
    });
  }

  if (!modeComparison.isExactModeMatch) {
    const diffText = modeComparison.differences
      .map((d) => `${d.label}: Paper=${d.paperValue} vs Real=${d.realValue}`)
      .join(' · ');
    blockers.push({
      id: 'mode_mismatch',
      severity: 'warning',
      title: 'Paper aur Real ka Mode / Filter Alag Hai',
      detail: `${diffText}. Agar Paper Balanced/Fast (60-70+) me trade le raha hai aur Real Strict Sniper (82+) me hai, to Real kam ya 0 trades lega.`,
      fixAction: 'sync_paper_mode',
      fixLabel: 'Sync Paper Mode → Real',
    });
  }

  if (
    input.paperSnapshot.arenaRunning &&
    input.paperSnapshot.arenaOpenTradesTotal > 0 &&
    input.realConfig.entryFilterMode === 'strict_sniper'
  ) {
    blockers.push({
      id: 'arena_vs_real_split',
      severity: 'info',
      title: 'Paper 3-Mode Arena Balanced/Fast Lanes Bhi Chal Rahe Hain',
      detail: `3-Mode Arena me Balanced (${input.paperSnapshot.arenaActiveLaneCounts.balanced_active} trades) aur Fast (${input.paperSnapshot.arenaActiveLaneCounts.fast_active} trades) ek saath chalte hain, jabki Real abhi Ultra-Strict Sniper (Score 82+) par hai.`,
      fixAction: 'switch_balanced',
      fixLabel: 'Real ko Balanced (70+) Karein',
    });
  }

  if (
    input.realConnected &&
    input.realIsRunning &&
    input.availableMarginUsdt > 0 &&
    input.availableMarginUsdt < Math.max(5, input.realConfig.marginPerTradeUsdt)
  ) {
    blockers.push({
      id: 'insufficient_margin',
      severity: 'critical',
      title: `Free Futures Margin ($${input.availableMarginUsdt.toFixed(2)}) Trade Size ($${input.realConfig.marginPerTradeUsdt}) Se Kam Hai`,
      detail: `Binance USDT-M Futures me $${input.realConfig.marginPerTradeUsdt} margin ke liye free balance kam hai (Paper me $10,000 virtual margin hota hai). Margin $5 ya $10 karein ya Futures wallet me USDT transfer karein.`,
      fixAction: 'none',
    });
  }

  if (
    input.realConnected &&
    input.availableMarginUsdt <= 0 &&
    input.realOpenPositionsCount === 0
  ) {
    blockers.push({
      id: 'zero_futures_balance',
      severity: 'critical',
      title: 'Binance USDT-M Futures Wallet me $0.00 Available Margin',
      detail:
        'Binance Spot vs Futures wallet alag hote hain. Real Futures trade ke liye Futures wallet me kam se kam $10-$20 USDT hona zaroori hai.',
      fixAction: 'none',
    });
  }

  const dailyLossPct =
    input.dailyStartingEquityUsdt && input.dailyStartingEquityUsdt > 0 && (input.dailyRealizedPnlUsdt ?? 0) < 0
      ? Math.abs((input.dailyRealizedPnlUsdt ?? 0) / input.dailyStartingEquityUsdt) * 100
      : 0;
  if (dailyLossPct >= input.realConfig.dailyMaxLossPct) {
    blockers.push({
      id: 'daily_loss_halt',
      severity: 'critical',
      title: `Daily Max Loss Halt Active (-${dailyLossPct.toFixed(2)}%)`,
      detail: `Aaj ka realized loss -${input.realConfig.dailyMaxLossPct}% limit par pahunch gaya hai, isliye Real bot safety ke liye naye trades rok raha hai.`,
      fixAction: 'none',
    });
  }

  if ((input.consecutiveLosses ?? 0) >= input.realConfig.maxConsecutiveSlHalt) {
    blockers.push({
      id: 'consecutive_sl_halt',
      severity: 'critical',
      title: `${input.consecutiveLosses}/${input.realConfig.maxConsecutiveSlHalt} Consecutive Stop-Loss Halt`,
      detail: 'Lagatar Stop-Loss hit hone ke baad Real Futures circuit breaker ne naye real entries rok rakhe hain.',
      fixAction: 'none',
    });
  }

  const diag = input.scanDiagnostic;
  if (diag) {
    if (diag.warmupRemaining > 0 && input.realIsRunning) {
      blockers.push({
        id: 'warmup_scans',
        severity: 'info',
        title: `Startup Warmup Scans (${3 - diag.warmupRemaining}/3)`,
        detail: `Start karne ke baad Real bot pehle 3 market scans me trend & Whale orderbook verify karta hai (${diag.warmupRemaining} tick baaki).`,
        fixAction: 'none',
      });
    }
    if (diag.brainBlockedCount > 0 && diag.lastBrainBlockReason) {
      blockers.push({
        id: 'brain_blocked',
        severity: 'warning',
        title: `Real Super AI Brain Ne ${diag.brainBlockedCount} Setup Block Kiye`,
        detail: `${diag.lastBrainBlockReason} — Note: Paper bot practice ke liye Accuracy Auto-Halt skip karta hai (enforceAccuracyHalt=false), par Real bot aapka asli paisa bachane ke liye tight guard lagata hai.`,
        fixAction: 'check_brain',
        fixLabel: 'Check AI Brain / Mode',
      });
    }
    if (diag.pendingSnipersCount > 0 && diag.leadSniperPair) {
      blockers.push({
        id: 'sniper_waiting',
        severity: 'info',
        title: `Pullback Sniper Armed (${diag.leadSniperPair}) — Better Dip Price Ka Wait`,
        detail: `Real bot ne ${diag.leadSniperPair} select kar liya hai aur ${input.realConfig.pullbackOffsetPct.toFixed(2)}% saste pullback price ka wait kar raha hai.`,
        fixAction: 'none',
      });
    }
    if (diag.guardrailBlockedReason) {
      blockers.push({
        id: 'guardrail_blocked',
        severity: 'critical',
        title: 'Real Safety Guardrail Ne Entry Roki',
        detail: diag.guardrailBlockedReason,
        fixAction: 'none',
      });
    }
    if (diag.orderRejectedReason) {
      blockers.push({
        id: 'order_rejected',
        severity: 'critical',
        title: 'Binance Futures Exchange Ne Order Reject Kiya',
        detail: diag.orderRejectedReason,
        fixAction: 'none',
      });
    }
  }

  if (
    input.qualifiedCount === 0 &&
    input.realConnected &&
    input.realIsRunning
  ) {
    blockers.push({
      id: 'no_qualified_setups',
      severity: 'info',
      title: `Abhi 0/${input.totalScanned || 6} Pairs ${modeComparison.realFilterShortLabel} Gate Pass Kar Rahe Hain`,
      detail: `Best pair ${input.topSetupPair || 'BTCUSDT'} ka score abhi ${Math.round(input.topSetupScore || 0)}/${modeComparison.realMinScore} hai. Jaise hi market momentum threshold cross karega (ya Paper-Dip Scout red Paper trade par sasta dip pakdega), Real entry le lega.`,
      fixAction:
        input.realConfig.entryFilterMode === 'strict_sniper' ? 'switch_balanced' : 'none',
      fixLabel:
        input.realConfig.entryFilterMode === 'strict_sniper'
          ? 'Switch Real to Balanced (70+)'
          : undefined,
    });
  }

  if (paperTotalOpen > 0 && input.realOpenPositionsCount === 0) {
    blockers.push({
      id: 'copy_settings_vs_mirror_note',
      severity: 'info',
      title: '"Copy Paper Settings" Mode Copy Karta Hai — Open Paper Trade Blind Clone Nahi Karta',
      detail: `Paper me abhi ${paperTotalOpen} open trade(s) hain, par Real bot un purane entries ko blind copy nahi karta. Real tabhi trade lega jab (1) naya signal Real ke ${modeComparison.realFilterShortLabel} gate ko pass kare, ya (2) Paper-Dip Scout us open red Paper trade par aur sasta (+0.12% to -6.5%) entry price pakde.`,
      fixAction: 'none',
    });
  }

  const headline = !input.realConnected
    ? 'Real Futures API disconnected hai — pehle Futures API / Static IP verify karein.'
    : !input.realIsRunning
      ? 'Real Futures bot abhi Stopped hai — "Start Futures Scalper" ON karein.'
      : isPaperAhead && blockers.length > 0
        ? `Paper me ${paperTotalOpen} open trade hain aur Real me 0 — mukhya wajah: ${blockers[0].title}`
        : blockers.length > 0
          ? blockers[0].title
          : `Real Futures Bot live market scan kar raha hai (${input.qualifiedCount}/${input.totalScanned} pairs ready).`;

  return {
    isPaperAhead,
    headline,
    blockers,
    modeComparison,
  };
}

export function mapPaperSpotToRealSpot(
  paperConfig: Partial<BinanceBotConfig> | null | undefined,
  currentRealConfig: BinanceAutoEngineConfig = DEFAULT_BINANCE_AUTO_ENGINE_CONFIG
): MappedSpotApplyResult {
  const cleanPaper: BinanceBotConfig = {
    ...DEFAULT_BINANCE_BOT_CONFIG,
    ...(paperConfig || {}),
  };
  const cleanReal = sanitizeAutoEngineConfig(currentRealConfig);

  const nextConfig = sanitizeAutoEngineConfig({
    ...cleanReal,
    disableStopLossHoldMode: Boolean(cleanPaper.disableStopLossHoldMode),
    tpOnlyTargetPct: cleanPaper.tpOnlyTargetPct ?? cleanReal.tpOnlyTargetPct,
    safeReentryEnabled:
      cleanPaper.dcaEnabled !== undefined
        ? Boolean(cleanPaper.dcaEnabled)
        : cleanReal.safeReentryEnabled,
    dcaDipStepPct: cleanPaper.dcaDipStepPct ?? cleanReal.dcaDipStepPct,
    dcaMaxReentries: cleanPaper.dcaMaxReentries ?? cleanReal.dcaMaxReentries,
    blueChipOnlyNoSl:
      cleanPaper.blueChipOnlyNoSl !== undefined
        ? Boolean(cleanPaper.blueChipOnlyNoSl)
        : cleanReal.blueChipOnlyNoSl,
    zeroLossTrailingTpEnabled:
      cleanPaper.zeroLossTrailingTpEnabled !== undefined
        ? Boolean(cleanPaper.zeroLossTrailingTpEnabled)
        : cleanReal.zeroLossTrailingTpEnabled,
    zeroLossTrailingCallbackPct:
      cleanPaper.zeroLossTrailingCallbackPct ?? cleanReal.zeroLossTrailingCallbackPct,
    useHistoricalAutoTpDca:
      cleanPaper.useHistoricalAutoTpDca !== undefined
        ? Boolean(cleanPaper.useHistoricalAutoTpDca)
        : cleanReal.useHistoricalAutoTpDca,
    mtfVolumeSpreadGateEnabled:
      cleanPaper.mtfVolumeSpreadGateEnabled !== undefined
        ? Boolean(cleanPaper.mtfVolumeSpreadGateEnabled)
        : cleanReal.mtfVolumeSpreadGateEnabled,
    smartLimitEntryEnabled:
      cleanPaper.smartLimitEntryEnabled !== undefined
        ? Boolean(cleanPaper.smartLimitEntryEnabled)
        : cleanReal.smartLimitEntryEnabled,
    smartLimitPullbackPct:
      cleanPaper.smartLimitPullbackPct ?? cleanReal.smartLimitPullbackPct,
    correlationGuardEnabled:
      cleanPaper.correlationGuardEnabled !== undefined
        ? Boolean(cleanPaper.correlationGuardEnabled)
        : cleanReal.correlationGuardEnabled,
    fearGreedSizingEnabled:
      cleanPaper.fearGreedSizingEnabled !== undefined
        ? Boolean(cleanPaper.fearGreedSizingEnabled)
        : cleanReal.fearGreedSizingEnabled,
    reserveVaultPct: cleanPaper.usdtSafetyVaultPct ?? cleanReal.reserveVaultPct,
    maxPositionsMode: cleanPaper.maxPositionsMode ?? cleanReal.maxPositionsMode ?? 'manual',
    maxConcurrentPositions: cleanPaper.maxOpenPositions ?? cleanReal.maxConcurrentPositions,
    autoTrailingManager:
      cleanPaper.autoBreakevenEnabled !== undefined
        ? Boolean(cleanPaper.autoBreakevenEnabled)
        : cleanReal.autoTrailingManager,
    btcTrendShieldEnabled:
      cleanPaper.preemptiveShieldEnabled !== undefined
        ? Boolean(cleanPaper.preemptiveShieldEnabled)
        : cleanReal.btcTrendShieldEnabled,
    // Keep real money order size intact so $10k paper equity ratios never inflate real USDT trades
    orderUsdt: cleanReal.orderUsdt,
  });

  const summaryLines = [
    nextConfig.disableStopLossHoldMode
      ? `Zero-Loss Hold ON (TP +${nextConfig.tpOnlyTargetPct}%)`
      : 'Standard SL + OCO Mode',
    `Dip DCA: ${
      nextConfig.safeReentryEnabled
        ? `ON (-${nextConfig.dcaDipStepPct}%, max ${nextConfig.dcaMaxReentries}x)`
        : 'OFF'
    }`,
    `Sniper Limit: ${
      nextConfig.smartLimitEntryEnabled ? `${nextConfig.smartLimitPullbackPct}%` : 'OFF'
    } · Trail CB: ${nextConfig.zeroLossTrailingCallbackPct}%`,
    `Vault: ${nextConfig.reserveVaultPct}% · Max Open: ${nextConfig.maxPositionsMode === 'auto' ? 'Auto (Optimum by Balance)' : nextConfig.maxConcurrentPositions} · Real Size kept $${nextConfig.orderUsdt}`,
  ];

  return {
    nextConfig,
    summaryLines,
    summaryText: `Paper Spot settings applied to Real Spot (${summaryLines.join(' · ')}). Real Order Size $${nextConfig.orderUsdt} USDT safely preserved.`,
  };
}

export function persistPaperFuturesToRealAccountSettings(
  paperConfig: Partial<FuturesScalpConfig>,
  userId?: string | null
): MappedFuturesApplyResult & { savedRecord: AccountBotSettingsRecord; copiedMeta: CopiedPaperFuturesMeta } {
  const existing = loadLocalAccountBotSettings(userId);
  const mapped = mapPaperFuturesToRealFutures(paperConfig, existing.realFutures);
  const savedRecord = mergeAndSaveRealFuturesSettings(userId, mapped.nextConfig);
  const copiedMeta = buildCopiedPaperFuturesMeta(mapped.nextConfig, {
    source: 'paper_main',
    summaryLines: mapped.summaryLines,
    summaryText: mapped.summaryText,
  });
  saveCopiedPaperFuturesMeta(copiedMeta);
  return {
    ...mapped,
    savedRecord,
    copiedMeta,
  };
}

export function persistPaperSpotToRealAccountSettings(
  paperConfig: Partial<BinanceBotConfig>,
  userId?: string | null
): MappedSpotApplyResult & { savedRecord: AccountBotSettingsRecord } {
  const existing = loadLocalAccountBotSettings(userId);
  const mapped = mapPaperSpotToRealSpot(paperConfig, existing.realSpot);
  const savedRecord = mergeAndSaveRealSpotSettings(userId, mapped.nextConfig);
  return {
    ...mapped,
    savedRecord,
  };
}
