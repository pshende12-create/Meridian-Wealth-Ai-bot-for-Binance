import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FUTURES_SCALP_CONFIG,
  type FuturesScalpConfig,
} from './binanceFuturesScalper.ts';
import { DEFAULT_BINANCE_BOT_CONFIG } from './binanceAiBot.ts';
import { DEFAULT_BINANCE_AUTO_ENGINE_CONFIG } from './binanceAutoEngine.ts';
import {
  FUTURES_PAPER_ARENA_STORAGE_KEY_CONST,
  FUTURES_PAPER_STORAGE_KEY,
  PAPER_SPOT_STORAGE_KEY,
  buildCopiedPaperFuturesMeta,
  comparePaperVsRealFuturesMode,
  diagnoseRealVsPaperFuturesGap,
  loadCopiedPaperFuturesMeta,
  loadPaperFuturesConfigFromStorage,
  loadPaperFuturesRuntimeSnapshot,
  loadPaperSpotConfigFromStorage,
  mapPaperFuturesToRealFutures,
  mapPaperSpotToRealSpot,
  saveCopiedPaperFuturesMeta,
} from './paperToRealSettings.ts';

test('mapPaperFuturesToRealFutures copies strategy, filter, leverage, sniper & pairs while enforcing isolated margin', () => {
  const paperConfig: FuturesScalpConfig = {
    ...DEFAULT_FUTURES_SCALP_CONFIG,
    strategyMode: 'top_trader_swing',
    entryFilterMode: 'balanced_active',
    leverage: 4,
    marginPerTradeUsdt: 25,
    maxConcurrentPositions: 3,
    cooldownSec: 90,
    loopIntervalSec: 10,
    pullbackSniperEnabled: true,
    pullbackOffsetPct: 0.35,
    highAccuracySwingMode: false,
    makerLimitEntryEnabled: false,
    whaleOrderBookFilterEnabled: false,
    adaptiveLearningEnabled: false,
    allowLongScalps: true,
    allowShortScalps: false,
    activePairs: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'],
  };

  const result = mapPaperFuturesToRealFutures(paperConfig, DEFAULT_FUTURES_SCALP_CONFIG);
  assert.equal(result.nextConfig.strategyMode, 'top_trader_swing');
  assert.equal(result.nextConfig.entryFilterMode, 'balanced_active');
  assert.equal(result.nextConfig.leverage, 4);
  assert.equal(result.nextConfig.marginPerTradeUsdt, 25);
  assert.equal(result.nextConfig.maxConcurrentPositions, 3);
  assert.equal(result.nextConfig.cooldownSec, 90);
  assert.equal(result.nextConfig.loopIntervalSec, 10);
  assert.equal(result.nextConfig.pullbackOffsetPct, 0.35);
  assert.equal(result.nextConfig.highAccuracySwingMode, false);
  assert.equal(result.nextConfig.makerLimitEntryEnabled, false);
  assert.equal(result.nextConfig.whaleOrderBookFilterEnabled, false);
  assert.equal(result.nextConfig.adaptiveLearningEnabled, false);
  assert.equal(result.nextConfig.allowLongScalps, true);
  assert.equal(result.nextConfig.allowShortScalps, false);
  assert.equal(result.nextConfig.isolatedMarginOnly, true);
  assert.deepEqual(result.nextConfig.activePairs, ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
  assert.ok(result.summaryText.includes('Top-Trader 4x Swing'));
  assert.ok(result.summaryText.includes('Balanced Active'));
});

test('mapPaperSpotToRealSpot copies Profit Max, Zero-Loss Hold, DCA & Vault while preserving Real orderUsdt', () => {
  const paperConfig = {
    ...DEFAULT_BINANCE_BOT_CONFIG,
    disableStopLossHoldMode: false,
    tpOnlyTargetPct: 3.5,
    dcaEnabled: true,
    dcaDipStepPct: 6.0,
    dcaMaxReentries: 4,
    blueChipOnlyNoSl: false,
    zeroLossTrailingTpEnabled: true,
    zeroLossTrailingCallbackPct: 1.2,
    useHistoricalAutoTpDca: false,
    mtfVolumeSpreadGateEnabled: false,
    smartLimitEntryEnabled: true,
    smartLimitPullbackPct: 0.45,
    correlationGuardEnabled: false,
    fearGreedSizingEnabled: false,
    usdtSafetyVaultPct: 40,
    maxOpenPositions: 4,
    autoBreakevenEnabled: true,
    preemptiveShieldEnabled: false,
  };

  const currentReal = {
    ...DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
    orderUsdt: 35,
  };

  const result = mapPaperSpotToRealSpot(paperConfig, currentReal);
  assert.equal(result.nextConfig.disableStopLossHoldMode, false);
  assert.equal(result.nextConfig.tpOnlyTargetPct, 3.5);
  assert.equal(result.nextConfig.safeReentryEnabled, true);
  assert.equal(result.nextConfig.dcaDipStepPct, 6.0);
  assert.equal(result.nextConfig.dcaMaxReentries, 4);
  assert.equal(result.nextConfig.blueChipOnlyNoSl, false);
  assert.equal(result.nextConfig.zeroLossTrailingCallbackPct, 1.2);
  assert.equal(result.nextConfig.useHistoricalAutoTpDca, false);
  assert.equal(result.nextConfig.mtfVolumeSpreadGateEnabled, false);
  assert.equal(result.nextConfig.smartLimitPullbackPct, 0.45);
  assert.equal(result.nextConfig.correlationGuardEnabled, false);
  assert.equal(result.nextConfig.fearGreedSizingEnabled, false);
  assert.equal(result.nextConfig.reserveVaultPct, 40);
  assert.equal(result.nextConfig.maxConcurrentPositions, 4);
  assert.equal(result.nextConfig.btcTrendShieldEnabled, false);
  // Real Spot order size must stay protected
  assert.equal(result.nextConfig.orderUsdt, 35);
});

test('storage loaders read valid saved configs and safely fallback on missing or corrupt JSON', () => {
  const memStore = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
  };

  assert.equal(loadPaperFuturesConfigFromStorage(mockStorage).found, false);
  assert.equal(loadPaperSpotConfigFromStorage(mockStorage).found, false);

  memStore.set(FUTURES_PAPER_STORAGE_KEY, '{bad-json');
  assert.equal(loadPaperFuturesConfigFromStorage(mockStorage).found, false);

  memStore.set(
    FUTURES_PAPER_STORAGE_KEY,
    JSON.stringify({ config: { ...DEFAULT_FUTURES_SCALP_CONFIG, leverage: 5, marginPerTradeUsdt: 50 } })
  );
  const futLoaded = loadPaperFuturesConfigFromStorage(mockStorage);
  assert.equal(futLoaded.found, true);
  assert.equal(futLoaded.config.leverage, 5);
  assert.equal(futLoaded.config.marginPerTradeUsdt, 50);

  memStore.set(
    PAPER_SPOT_STORAGE_KEY,
    JSON.stringify({ config: { ...DEFAULT_BINANCE_BOT_CONFIG, tpOnlyTargetPct: 5.0, usdtSafetyVaultPct: 50 } })
  );
  const spotLoaded = loadPaperSpotConfigFromStorage(mockStorage);
  assert.equal(spotLoaded.found, true);
  assert.equal(spotLoaded.config.tpOnlyTargetPct, 5.0);
  assert.equal(spotLoaded.config.usdtSafetyVaultPct, 50);
});

test('copied Paper Futures meta persistence & Paper-vs-Real mode comparison reflect exact synced mode or mismatches', () => {
  const memStore = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
  };

  const paperCfg: FuturesScalpConfig = {
    ...DEFAULT_FUTURES_SCALP_CONFIG,
    strategyMode: 'top_trader_swing',
    entryFilterMode: 'balanced_active',
    leverage: 4,
    marginPerTradeUsdt: 25,
    pullbackOffsetPct: 0.18,
  };

  const meta = buildCopiedPaperFuturesMeta(paperCfg, {
    source: 'paper_main',
    copiedAtIso: '2026-12-18T00:10:00.000Z',
  });
  saveCopiedPaperFuturesMeta(meta, mockStorage);
  const loadedMeta = loadCopiedPaperFuturesMeta(mockStorage);
  assert.ok(loadedMeta);
  assert.equal(loadedMeta.strategyLabel, 'Top-Trader 4x Swing');
  assert.equal(loadedMeta.entryFilterLabel, 'Balanced Active');
  assert.equal(loadedMeta.minScoreTarget, 72);
  assert.equal(loadedMeta.leverage, 4);

  const syncedComparison = comparePaperVsRealFuturesMode(paperCfg, paperCfg);
  assert.equal(syncedComparison.isExactModeMatch, true);
  assert.equal(syncedComparison.differences.length, 0);
  assert.ok(syncedComparison.parityHeadline.includes('1:1 Mode Synced'));

  const mismatchedComparison = comparePaperVsRealFuturesMode(paperCfg, DEFAULT_FUTURES_SCALP_CONFIG);
  assert.equal(mismatchedComparison.isExactModeMatch, false);
  assert.ok(mismatchedComparison.differences.some((d) => d.key === 'strategyMode'));
  assert.ok(mismatchedComparison.differences.some((d) => d.key === 'entryFilterMode'));
});

test('diagnoseRealVsPaperFuturesGap flags API disconnect, stopped bot, mode mismatch, Arena split, Brain guard & copy clarification', () => {
  const memStore = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
  };

  memStore.set(
    FUTURES_PAPER_STORAGE_KEY,
    JSON.stringify({
      isRunning: true,
      config: {
        ...DEFAULT_FUTURES_SCALP_CONFIG,
        entryFilterMode: 'balanced_active',
        pullbackOffsetPct: 0.18,
      },
      positions: [{ pair: 'BTCUSDT', direction: 'LONG', unrealizedPnlUsdt: -1.4 }],
      closedTrades: [{ id: '1' }],
      pendingSnipers: [],
      warmupTicksRemaining: 0,
    })
  );
  memStore.set(
    FUTURES_PAPER_ARENA_STORAGE_KEY_CONST,
    JSON.stringify({
      isRunning: true,
      lanes: {
        strict_sniper: { positions: [], closedTrades: [] },
        balanced_active: { positions: [{ pair: 'ETHUSDT' }], closedTrades: [{ id: 'a' }] },
        fast_active: { positions: [{ pair: 'SOLUSDT' }], closedTrades: [{ id: 'b' }] },
      },
    })
  );

  const paperSnapshot = loadPaperFuturesRuntimeSnapshot(mockStorage);
  assert.equal(paperSnapshot.openPositionsCount, 1);
  assert.equal(paperSnapshot.arenaRunning, true);
  assert.equal(paperSnapshot.arenaOpenTradesTotal, 2);

  const diagnosis = diagnoseRealVsPaperFuturesGap({
    realConnected: false,
    realIsRunning: false,
    realStatusMessage: 'Binance error -2015: Invalid API-key, IP, or permissions',
    realConfig: DEFAULT_FUTURES_SCALP_CONFIG,
    realOpenPositionsCount: 0,
    realPendingSnipersCount: 0,
    qualifiedCount: 0,
    totalScanned: 20,
    topSetupPair: 'BTCUSDT',
    topSetupScore: 73,
    availableMarginUsdt: 0,
    scanDiagnostic: {
      checkedAtIso: '2026-12-18T00:10:00.000Z',
      botActive: true,
      connectionVerified: true,
      connectionMessage: 'OK',
      qualifiedCount: 1,
      totalScanned: 20,
      topPair: 'ETHUSDT',
      topDirection: 'LONG',
      topScore: 76,
      requiredScore: 82,
      brainBlockedCount: 1,
      lastBrainBlockReason: 'Accuracy-Decay Auto-Halt ACTIVE: PF 0.45',
      cooldownRemainingSec: 0,
      warmupRemaining: 0,
      pendingSnipersCount: 1,
      leadSniperPair: 'SOLUSDT',
      guardrailBlockedReason: null,
      orderRejectedReason: null,
      paperDipMatchesCount: 0,
      lastOutcomeCode: 'BRAIN_BLOCKED',
      lastOutcomeText: 'Blocked by Super Brain',
    },
    paperSnapshot,
  });

  assert.equal(diagnosis.isPaperAhead, true);
  const ids = diagnosis.blockers.map((b) => b.id);
  assert.ok(ids.includes('api_disconnected'));
  assert.ok(ids.includes('real_bot_stopped'));
  assert.ok(ids.includes('mode_mismatch'));
  assert.ok(ids.includes('arena_vs_real_split'));
  assert.ok(ids.includes('brain_blocked'));
  assert.ok(ids.includes('sniper_waiting'));
  assert.ok(ids.includes('copy_settings_vs_mirror_note'));
});

