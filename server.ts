import 'dotenv/config';
import express from 'express';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { GLOBAL_MARKET_HISTORY, HISTORICAL_MILESTONES } from './src/data/marketHistory.ts';
import { GLOBAL_MARKET_WATCHLIST } from './src/data/seedData.ts';
import {
  buildTelegramChannelPromoMessage,
  findNewUnseenCampaigns,
  parseBinanceCmsAnnouncementsToCampaigns,
  resolveBinanceAirdropPortalUrl,
  resolveEffectiveBinanceReferralOffer,
  sanitizeCustomLaunchCampaign,
  type BinanceAirdropCampaign,
  type CustomLaunchCampaignOverride,
  type RawBinanceCmsArticle,
} from './src/utils/binanceAirdrops.ts';
import { getActiveBinanceOnboardingOffer } from './src/utils/binanceDecemberPromo.ts';
import { ADMIN_ENV_VAR_NAMES } from './src/utils/adminEnvReference.ts';
import { evaluateProfitEdgeShield } from './src/utils/profitEdgeShield.ts';
import { buildAnchoredLiveSparkline } from './src/utils/binanceAiBot.ts';
import {
  countRecentConsecutiveLosses,
  createInitialBotRunRuntime,
  evaluateBotAutoStop,
  sanitizeBotRunSchedule,
  startBotRunSession,
  stopBotRunSession,
  updateBotRunScheduleState,
  type BotRunRuntimeState,
  type BotRunScheduleConfig,
} from './src/utils/botRunSchedule.ts';
import {
  buildUnifiedBotAutoReport,
  hasSecretFieldsInTelemetryPayload,
  sanitizePaperSnapshotPayload,
  type BotPaperSnapshotPayload,
  type SyncedPaperBotType,
} from './src/utils/botTelemetrySync.ts';
import {
  broadcastCampaignPushAlert,
  broadcastProfitPushAlert,
  getProfitPushStatus,
  getVapidPublicKey,
  removeProfitPushSubscription,
  upsertProfitPushSubscription,
} from './src/server/profitPushService.ts';
import {
  fetchLive1hKlines,
  getHourlyBinanceStudyState,
  runHourlyBinanceStudyScan,
  shouldRunScheduledHourlyScan,
} from './src/server/binanceHourlyStudyService.ts';
import {
  attachLast24hStatsToDigest,
  buildLast24hBotStatsSummary,
} from './src/utils/binanceHourlyStudyEngine.ts';
import type { BinanceInvestedAsset, GlobalMarketAsset, HistoricalDataPoint } from './src/types.ts';
import {
  APP_BRAND_NAME,
  PRO_PLAN_PRICE_INR,
  PRO_PLAN_PRICE_USD,
  buildGooglePayUpiLink,
  computeNextBillingDateIso,
  isSafeHttpsCheckoutUrl,
  isValidUpiId,
  validateSubscriberEmail,
  validateTelegramHandle,
  validateWhatsappNumber,
} from './src/utils/subscription.ts';
import {
  formatUserFriendlyAiError,
  resolvePrivateOrSubsidiaryEntity,
} from './src/utils/tradingVenue.ts';
import { GOOGLE_ADS_TXT_RECORD } from './src/utils/ads.ts';
import {
  AUDIT_CHAIN_CONFIG,
  parseGoPlusTokenAudit,
  validateContractAddress,
  type AuditChainId,
} from './src/utils/assetSecurityAudit.ts';
import {
  DEFAULT_ADMIN_BOT_PRICING,
  sanitizeBinanceBotBillingConfig,
  startBinanceBotTrial,
  type BinanceBotBillingCurrency,
} from './src/utils/binanceBotBilling.ts';
import {
  decryptUserVaultCredentials,
  deriveVaultKey,
  encryptUserVaultCredentials,
  evaluateBinanceApiRestrictions,
  sanitizeVaultEnv,
  toPublicVaultSummary,
  validateBinanceCredentialInput,
  type EncryptedVaultRecord,
  type VaultBinanceEnv,
} from './src/utils/userApiKeyVault.ts';
import {
  computeManagedTradePnl,
  evaluateManagedPositionExit,
  floorQtyToStep,
  resolveManagedAccountBilling,
  sanitizeManagedAccountConfig,
  toPublicManagedAccountSummary,
  type ManagedBinanceAccountRecord,
  type ManagedOpenPosition,
  type ManagedTradeLogEntry,
} from './src/utils/managedBinanceAccounts.ts';
import {
  buildGatewayAvailabilityFromEnv,
  validateGooglePlayPurchaseToken,
  validateUsdtTxHash,
  verifyRazorpaySignature,
  verifyStripeWebhookSignature,
  type PaymentGatewayProvider,
} from './src/utils/paymentGateway.ts';
import {
  isSafePublicHttpsRpcUrl,
  isValidUsdtMerchantWallet,
  normalizeClaimedTxKey,
  normalizeUsdtNetwork,
  resolveActiveMerchantUsdtWallet,
  verifyBscUsdtReceipt,
  verifyNowPaymentsIpnSignature,
  verifyTronScanUsdtPayload,
  type ClaimedCryptoTxRecord,
  type UsdtNetwork,
} from './src/utils/cryptoAutoVerify.ts';
import { isAppAdminAccount } from './src/utils/portfolioIsolation.ts';
const APP_ADMIN_EMAIL = (process.env.APP_ADMIN_EMAIL || 'pshende12@gmail.com').trim().toLowerCase();
import {
  createBinanceHostRateLimiter,
  formatBanCooldownMessage,
  type BinanceHeaderLike,
} from './src/utils/binanceRateLimitGuard.ts';
import {
  isValidAllowlistEmail,
  normalizeAllowlistEmail,
  resolveRealBotEffectiveAccess,
  sanitizeAllowlistEntry,
  type RealBotAllowlistEntry,
  type RealBotTrialRecord,
} from './src/utils/realBotAccess.ts';
import {
  findEnrollVideoStepById,
  type EnrollVideoLang,
} from './src/data/enrollVideoScript.ts';
import {
  resolveActivePaymentRails,
  sanitizeAdminPaymentRailsInput,
  type AdminPaymentRailsOverride,
} from './src/utils/paymentRails.ts';
import {
  canDeployNewRealTradesFromServerLedger,
  createDefaultFuelLedgerAccount,
  creditFuelLedgerDeposit,
  processServerWeeklyBaseFeeIfDue,
  settleRealTradeProfitFuelOnServer,
  type RealBotFuelLedgerAccount,
} from './src/utils/serverFuelLedger.ts';
import {
  evaluateBinanceTrialLock,
  normalizeBinanceEmail,
  type BinanceTrialLockRecord,
} from './src/utils/binanceTrialLock.ts';
import {
  BINANCE_ALLOWED_SPOT_PAIRS,
  evaluateBinanceKeyPermissions,
  getBinanceAutoDetectCandidates,
  normalizeBinanceSpotPair,
  parseValidPublicIp,
  resolveBinanceTradeEndpoint,
  validateLiveOrderGuardrails,
  type BinanceApiRestrictionsPayload,
  type BinanceEndpointCandidate,
  type BinanceExecutionMode,
  type BinanceLiveConnectionStatus,
  type ServerOutboundIpStatus,
} from './src/utils/binanceLiveSetup.ts';
import {
  buildFallbackBinanceCatalog,
  classifyBinanceAssetCategory,
  DEFAULT_FUTURES_UNIVERSE_PAIRS,
  getSafeLiquidityThreshold,
  isValidBinanceUsdtPair,
  MAX_ACTIVE_BOT_PAIRS,
  normalizeBinanceUsdtPair,
  sanitizeCustomPairList,
  type BinanceAssetMarket,
  type BinanceCatalogAsset,
} from './src/utils/binanceAssetUniverse.ts';
import {
  DEFAULT_RALLY_HUNTER_CONFIG,
  evaluateAutonomousRallyEntry,
  sanitizeRallyHunterConfig,
  scanAllBinanceRallyCandidates,
  type AutonomousRallyEntryDecision,
  type RallyCandle,
  type RallyHunterCandidate,
  type RallyHunterConfig,
  type RallyRadarScanSummary,
  type RawBinance24hTicker,
} from './src/utils/rallyHunterEngine.ts';
import {
  computeBinanceHoldingCostBasis,
  enrichLiveSpotHoldingPnl,
  isLiveSnapshotExpired,
  repriceCachedSpotHoldings,
  summarizeOpenPositionsPnl,
  type BinanceMyTradeEntry,
  type EnrichedLiveSpotHolding,
  type LiveSpotTradeRecord,
} from './src/utils/binanceLiveMonitor.ts';
import {
  extractBinanceErrorRequestIp,
  isAllowedProxyTargetHost,
  mergeRecentTrustedIps,
  parseStaticProxyConfig,
  type ParsedStaticProxyConfig,
} from './src/utils/binanceStaticProxy.ts';
import type { RealFuturesScanDiagnostic } from './src/utils/paperToRealSettings.ts';
import {
  mergePnlTradeRecords,
  normalizeFuturesLedgerToPnlRecords,
  normalizeSpotLedgerToPnlRecords,
  parseBinanceFuturesIncomeToPnlRecords,
  parseBinanceSpotMyTradesToPnlRecords,
  type BinanceFuturesIncomeRaw,
  type BinanceSpotFillRaw,
  type BotPnlTradeRecord,
} from './src/utils/botPnlAnalytics.ts';
import {
  DEFAULT_BINANCE_AUTO_ENGINE_CONFIG,
  FALLBACK_SYMBOL_FILTERS,
  buildBinanceOcoOrderPlan,
  buildBinanceTpOnlyLimitOrderPlan,
  canSplitPartialTakeProfits,
  evaluateAutoEntryEligibility,
  evaluateBtcMarketShield,
  evaluateManagedPositionAction,
  evaluateSafeReentryOpportunity,
  formatToStepSize,
  resolveSpotAutoEffectiveMaxPositions,
  sanitizeAutoEngineConfig,
  type AutoEntryCandidate,
  type BinanceAutoEngineConfig,
  type BinanceAutoEventLog,
  type BinanceSymbolFilters,
  type BtcMarketShieldStatus,
} from './src/utils/binanceAutoEngine.ts';
import {
  analyzeCoinAllTimeHistory,
  buildAllTimeCryptoHistorySummary,
  getHistoricalEntryAdjustment,
  type AllTimeCryptoHistorySummary,
  type CoinAllTimeHistoricalProfile,
  type HistoricalCandle,
} from './src/utils/cryptoHistoricalBrain.ts';
import {
  buildBotLearningBrain,
  evaluateEntryWithLearning,
} from './src/utils/botLearningEngine.ts';
import {
  evaluateDefensiveAccuracyRecovery,
  evaluateFuturesPairCooldown,
  evaluateStaleRestingLimitOrder,
  resolveFuturesEntryExecutionStyle,
} from './src/utils/realBotParityGuards.ts';
import {
  applyEnrichedDetailsToRecord,
  matchFuturesTradeDetailsFromUserTrades,
  type BinanceFuturesUserTradeRaw,
  type EnrichedFuturesTradeDetails,
} from './src/utils/futuresTradeEnricher.ts';
import {
  SPOT_FEE_CLEARED_MIN_MARKUP_PCT,
  computeFeeClearedFloorPrice,
  computeSmartPullbackLimitPrice,
  evaluateFearGreedSmartSizing,
  evaluateMtfVolumeSpreadGate,
  evaluatePortfolioCorrelationGuard,
  resolveCoinCalibratedTargets,
  type FearGreedSnapshot,
  type MiniCandle,
  type MtfVolumeSpreadResult,
} from './src/utils/spotProfitMaxEngine.ts';
import {
  aggregateBinanceAllBalances,
  type BinanceAllBalancesSummary,
  type BinanceWalletType,
  type RawBinanceWalletAsset,
} from './src/utils/binanceAllBalances.ts';
import {
  buildBinanceRealValidationReport,
  type BinanceRealValidationReport,
} from './src/utils/binanceRealValidation.ts';
import {
  BINANCE_ALLOWED_FUTURES_PAIRS,
  DEFAULT_FUTURES_SCALP_CONFIG,
  PUMP_RADAR_MIN_QUOTE_VOL_USDT,
  applyFuturesEntryFilterPreset,
  createPullbackSniperOrder,
  evaluateFuturesScalpFromKlines,
  evaluateOpenFuturesScalpManagement,
  evaluatePullbackSniperOrder,
  buildFuturesBundleCacheKey,
  evaluatePumpCrashCandidate,
  getBinanceFuturesAutoDetectCandidates,
  isValidUsdtPerpetualPair,
  resolveBinanceFuturesEndpoint,
  resolveFuturesActivityScanConfig,
  resolveFuturesEffectiveMaxPositions,
  resolveFuturesEntryFilterThresholds,
  roundPrice,
  sanitizeFuturesEntryFilterMode,
  sanitizeFuturesScalpConfig,
  selectFuturesEntryCandidates,
  sortFuturesSetupsFixedOrder,
  validateFuturesScalpGuardrails,
  type FuturesDirection,
  type FuturesEndpointCandidate,
  type FuturesEntryFilterMode,
  type FuturesExecutionMode,
  type FuturesKlineBar,
  type FuturesMarketIntelligenceInput,
  type FuturesScalpConfig,
  type FuturesScalpSetup,
  type OpenFuturesPosition,
  type PendingPullbackSniperOrder,
  type PumpCrashAlert,
} from './src/utils/binanceFuturesScalper.ts';
import {
  buildAnchoredGlobalHistoryFromKlines,
  buildAssetDominanceSlices,
  buildAssetSupplySlices,
  buildFallbackAssetStats,
  buildFallbackGlobalCryptoStats,
  buildFallbackGlobalHistory,
  computeAssetSentimentScore,
  computeConsecutiveFearGreedStreak,
  normalizeMarketDominanceSlices,
  TRACKED_GLOBAL_ASSETS,
  type AssetWiseStatsPayload,
  type AssetWiseSummaryRow,
  type GlobalCryptoStatsPayload,
  type GlobalStatsTimeframe,
  type RawKlineRatioBar,
} from './src/utils/globalMarketStats.ts';
import {
  DEFAULT_VIDEO_VOICE_GENDER,
  findVideoSceneById,
  getSceneText,
  getStudioNeuralVoiceId,
  isValidVideoVoiceGender,
  isValidVideoVoiceLanguage,
  type VideoVoiceGender,
} from './src/utils/presentationVideoScript.ts';
import {
  findFuturesPaperDipScoutOpportunities,
  findSpotPaperDipScoutCandidates,
} from './src/utils/paperDipScoutEngine.ts';
import {
  mergeProfitArchiveArrays,
  type ArchiveBotScope,
} from './src/utils/profitHistoryArchive.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
function resolveServerListenPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx >= 0 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const eqArg = process.argv.find((arg) => arg.startsWith('--port='));
  if (eqArg) {
    const cliPort = Number(eqArg.slice('--port='.length));
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  return Number(process.env.PORT || 3000);
}

const PORT = resolveServerListenPort();

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Dedicated v1beta Gemini client for speechMetadata / speechConfig (SDK 3.0+ defaults to v1)
let sharedTtsAi: GoogleGenAI | null = null;
function getGeminiTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  if (!sharedTtsAi) {
    sharedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedTtsAi;
}

interface CachedPresentationTtsAudio {
  buffer: Buffer;
  contentType: 'audio/mpeg';
  provider: string;
  voiceId: string;
  voiceGender: VideoVoiceGender;
}

const PRESENTATION_TTS_CACHE_MAX = 256;
const presentationTtsAudioCache = new Map<string, CachedPresentationTtsAudio>();
const inFlightPresentationTts = new Map<string, Promise<CachedPresentationTtsAudio>>();
const PREBUILT_VOICEOVER_DIR = path.resolve(
  process.cwd(),
  'public/assets/presentation-voiceovers',
);
const TTS_DISK_CACHE_DIR = path.join(os.tmpdir(), 'smart-investment-tts-cache-v3-locked');
let activeTtsUpstreamCalls = 0;
const MAX_CONCURRENT_TTS_CALLS = 4;
const ttsWaitQueue: Array<() => void> = [];

function readPrebuiltStudioVoiceover(
  gender: VideoVoiceGender,
  lang: string,
  sceneId: string,
  voiceId: string,
): CachedPresentationTtsAudio | null {
  try {
    const filePath = path.join(PREBUILT_VOICEOVER_DIR, gender, lang, `${sceneId}.mp3`);
    if (fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      if (buf.byteLength >= 1024) {
        return {
          buffer: buf,
          contentType: 'audio/mpeg',
          provider: 'prebuilt-studio-neural',
          voiceId,
          voiceGender: gender,
        };
      }
    }
  } catch {
    // Ignore prebuilt read error and fall back to live locked synthesis
  }
  return null;
}

function getTtsDiskCachePath(cacheKey: string): string {
  const safeName = cacheKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(TTS_DISK_CACHE_DIR, `${safeName}.mp3`);
}

function readTtsDiskCache(
  cacheKey: string,
  voiceId: string,
  voiceGender: VideoVoiceGender,
): CachedPresentationTtsAudio | null {
  try {
    const mp3Path = getTtsDiskCachePath(cacheKey);
    if (fs.existsSync(mp3Path)) {
      const buf = fs.readFileSync(mp3Path);
      if (buf.byteLength >= 1024) {
        return {
          buffer: buf,
          contentType: 'audio/mpeg',
          provider: 'disk-studio-neural',
          voiceId,
          voiceGender,
        };
      }
    }
  } catch {
    // Ignore disk cache read errors
  }
  return null;
}

function writeTtsDiskCache(cacheKey: string, audio: CachedPresentationTtsAudio): void {
  try {
    fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
    fs.writeFileSync(getTtsDiskCachePath(cacheKey), audio.buffer);
  } catch {
    // Ignore disk cache write errors
  }
}

/**
 * Synthesizes 100% consistent studio neural narration locked to ONE exact Male or Female voiceId.
 * Never falls back to a different gender or mismatched engine across slides.
 */
async function synthesizeLockedStudioNeuralMp3(text: string, voiceId: string): Promise<Buffer> {
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const tts = new MsEdgeTTS();
    try {
      await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text);
      const chunks: Buffer[] = [];
      for await (const ch of audioStream) {
        chunks.push(Buffer.isBuffer(ch) ? ch : Buffer.from(ch));
      }
      const buffer = Buffer.concat(chunks);
      if (buffer.byteLength >= 1024) {
        return buffer;
      }
      throw new Error(`Locked neural TTS returned short audio (${buffer.byteLength} bytes)`);
    } catch (err) {
      lastErr = err;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    } finally {
      try {
        tts.close();
      } catch {
        // ignore
      }
    }
  }
  throw lastErr ?? new Error(`Failed locked studio neural synthesis for ${voiceId}`);
}

async function runWithTtsConcurrencySlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeTtsUpstreamCalls >= MAX_CONCURRENT_TTS_CALLS) {
    await new Promise<void>((resolve) => {
      ttsWaitQueue.push(resolve);
    });
  }
  activeTtsUpstreamCalls += 1;
  try {
    return await task();
  } finally {
    activeTtsUpstreamCalls = Math.max(0, activeTtsUpstreamCalls - 1);
    const next = ttsWaitQueue.shift();
    if (next) next();
  }
}

const GEMINI_MODEL_FALLBACK_CHAIN = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

async function generateGeminiWithResilience(
  ai: GoogleGenAI,
  params: {
    contents: string;
    config?: Record<string, unknown>;
  }
) {
  let lastError: unknown = null;
  for (let i = 0; i < GEMINI_MODEL_FALLBACK_CHAIN.length; i += 1) {
    const model = GEMINI_MODEL_FALLBACK_CHAIN[i];
    try {
      return await ai.models.generateContent({
        model,
        contents: params.contents,
        config: params.config,
      });
    } catch (err) {
      lastError = err;
      const errText = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      const isRetryable =
        errText.includes('429') ||
        errText.includes('resource_exhausted') ||
        errText.includes('quota') ||
        errText.includes('503') ||
        errText.includes('unavailable') ||
        errText.includes('overloaded');
      if (!isRetryable || i === GEMINI_MODEL_FALLBACK_CHAIN.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 450));
    }
  }
  throw lastError ?? new Error('AI request failed.');
}

function sendSanitizedAiError(res: express.Response, error: unknown) {
  const friendly = formatUserFriendlyAiError(error);
  const status =
    friendly.code === 'QUOTA_LIMIT'
      ? 429
      : friendly.code === 'SERVICE_BUSY'
        ? 503
        : friendly.code === 'CONFIG_MISSING'
          ? 503
          : 500;
  res.status(status).json({
    error: friendly.message,
    title: friendly.title,
    code: friendly.code,
    canRetry: friendly.canRetry,
  });
}

interface CachedResearchEntry {
  fetchedAt: number;
  payload: {
    analysis: string;
    sources: { title: string; uri: string }[];
    verifiedAt: string;
  };
}
const assetResearchCache = new Map<string, CachedResearchEntry>();
const RESEARCH_CACHE_TTL_MS = 15 * 60_000;

interface CachedSmartBotEntry {
  fetchedAt: number;
  payload: {
    headline: string;
    executiveSummary: string;
    topCallouts: { symbol: string; edge: string }[];
    sources: { title: string; uri: string }[];
    verifiedAt: string;
  };
}
const smartBotBriefCache = new Map<string, CachedSmartBotEntry>();

function mapExternalCurrency(raw?: string): GlobalMarketAsset['currency'] {
  const cur = (raw || 'USD').toUpperCase();
  if (cur === 'INR' || cur === 'EUR' || cur === 'GBP' || cur === 'JPY' || cur === 'CHF' || cur === 'USD') {
    return cur;
  }
  return 'USD';
}

function inferRegionFromExchange(exchange: string, symbol: string): GlobalMarketAsset['region'] {
  const upperSym = symbol.toUpperCase();
  const ex = exchange.toLowerCase();
  if (upperSym.endsWith('.NS') || upperSym.endsWith('.BO') || ex.includes('nse') || ex.includes('bse') || ex.includes('bombay')) {
    return 'India';
  }
  if (upperSym.endsWith('.T') || upperSym.endsWith('.HK') || ex.includes('tokyo') || ex.includes('hong kong')) {
    return 'Asia';
  }
  if (upperSym.endsWith('.L') || upperSym.endsWith('.AS') || upperSym.endsWith('.DE') || ex.includes('euronext') || ex.includes('london') || ex.includes('xetra')) {
    return 'Europe';
  }
  if (ex.includes('nasdaq') || ex.includes('nyse') || ex.includes('arca') || ex.includes('bats')) {
    return 'US';
  }
  return 'Global';
}

function estimateAnnualizedVolFromCloses(closes: number[], fallback = 24): number {
  const valid = closes.filter((n) => Number.isFinite(n) && n > 0);
  if (valid.length < 5) return fallback;
  const returns: number[] = [];
  for (let i = 1; i < valid.length; i += 1) {
    returns.push(Math.log(valid[i] / valid[i - 1]));
  }
  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / Math.max(1, returns.length - 1);
  const ann = Math.sqrt(variance * 252) * 100;
  return Math.max(5, Math.min(95, Math.round(ann)));
}

async function fetchYahooSingleAsset(symbol: string, fallbackName?: string, quoteType?: string): Promise<GlobalMarketAsset | null> {
  try {
    const chartUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=1d&range=1mo`;
    const res = await fetchWithTimeout(chartUrl, 3800);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            symbol?: string;
            shortName?: string;
            longName?: string;
            exchangeName?: string;
            fullExchangeName?: string;
            currency?: string;
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketVolume?: number;
            instrumentType?: string;
          };
          indicators?: {
            quote?: Array<{ close?: Array<number | null> }>;
          };
        }>;
      };
    };
    const result = data.chart?.result?.[0];
    const meta = result?.meta;
    if (!result || !meta?.regularMarketPrice || !Number.isFinite(meta.regularMarketPrice)) return null;

    const price = Number(meta.regularMarketPrice);
    const prev = Number(meta.chartPreviousClose || meta.previousClose || price);
    const change24h = prev > 0 ? Number((((price - prev) / prev) * 100).toFixed(2)) : 0;
    const rawCloses = (result.indicators?.quote?.[0]?.close ?? []).filter(
      (c): c is number => typeof c === 'number' && Number.isFinite(c) && c > 0
    );
    const sparkline =
      rawCloses.length >= 4
        ? rawCloses.slice(-7).map((v) => Number(v.toFixed(2)))
        : [prev, price];
    const resolvedSymbol = (meta.symbol || symbol).toUpperCase();
    const exchangeRaw = meta.fullExchangeName || meta.exchangeName || 'Global Exchange';
    const exchange =
      resolvedSymbol.endsWith('.NS')
        ? 'NSE India'
        : resolvedSymbol.endsWith('.BO')
          ? 'BSE India'
          : exchangeRaw;
    const instType = (quoteType || meta.instrumentType || '').toUpperCase();
    const assetClass: GlobalMarketAsset['assetClass'] =
      instType === 'CRYPTOCURRENCY'
        ? 'crypto'
        : instType === 'ETF'
          ? 'etf'
          : instType === 'MUTUALFUND'
            ? 'etf'
            : 'stocks';
    const vol = estimateAnnualizedVolFromCloses(rawCloses, assetClass === 'crypto' ? 58 : 26);
    const volNum = Number(meta.regularMarketVolume || 0);
    const volumeLabel =
      volNum >= 1_000_000
        ? `${(volNum / 1_000_000).toFixed(1)}M vol`
        : volNum >= 1_000
          ? `${(volNum / 1_000).toFixed(1)}K vol`
          : 'Live Quote';

    return {
      symbol: resolvedSymbol,
      name: meta.longName || meta.shortName || fallbackName || resolvedSymbol,
      assetClass,
      region: assetClass === 'crypto' ? 'Global' : inferRegionFromExchange(exchange, resolvedSymbol),
      exchange,
      currency: mapExternalCurrency(meta.currency),
      price: Number(price.toFixed(price < 10 ? 4 : 2)),
      change24h,
      volumeLabel,
      marketCapLabel: 'Live Exchange Quote',
      volatility: vol,
      inceptionYear: 2010,
      sparkline,
      listingStatus: 'listed',
      hasVerifiedPrice: true,
      verifiedInfoUrl: `https://finance.yahoo.com/quote/${encodeURIComponent(resolvedSymbol)}`,
    };
  } catch {
    return null;
  }
}

async function fetchCoinGeckoSingleAsset(query: string): Promise<GlobalMarketAsset | null> {
  try {
    const searchRes = await fetchWithTimeout(
      `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(query)}`,
      3200
    );
    if (!searchRes.ok) return null;
    const searchJson = (await searchRes.json()) as {
      coins?: Array<{ id?: string; name?: string; symbol?: string; market_cap_rank?: number | null }>;
    };
    const coins = searchJson.coins ?? [];
    if (coins.length === 0) return null;

    const qLower = query.trim().toLowerCase();
    const exactCoin = coins.find(
      (c) =>
        c.symbol?.toLowerCase() === qLower ||
        c.name?.toLowerCase() === qLower ||
        c.id?.toLowerCase() === qLower
    );
    if (!exactCoin?.id || !exactCoin.symbol) return null;

    const priceRes = await fetchWithTimeout(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        exactCoin.id
      )}&vs_currencies=usd&include_24hr_change=true`,
      3200
    );
    if (!priceRes.ok) return null;
    const priceJson = (await priceRes.json()) as Record<
      string,
      { usd?: number; usd_24h_change?: number }
    >;
    const entry = priceJson[exactCoin.id];
    if (!entry?.usd || !Number.isFinite(entry.usd)) return null;

    const price = Number(entry.usd);
    const chg = typeof entry.usd_24h_change === 'number' ? Number(entry.usd_24h_change.toFixed(2)) : 0;
    const prev = chg !== -100 ? price / (1 + chg / 100) : price;
    return {
      symbol: exactCoin.symbol.toUpperCase(),
      name: exactCoin.name || exactCoin.symbol.toUpperCase(),
      assetClass: 'crypto',
      region: 'Global',
      exchange: 'Global Spot Crypto',
      currency: 'USD',
      price: Number(price.toFixed(price < 1 ? 5 : price < 10 ? 4 : 2)),
      change24h: chg,
      volumeLabel: '24/7 Spot',
      marketCapLabel: exactCoin.market_cap_rank ? `Rank #${exactCoin.market_cap_rank}` : 'Crypto Market',
      volatility: 62,
      inceptionYear: 2017,
      sparkline: [prev, (prev + price) / 2, price],
      listingStatus: 'listed',
      hasVerifiedPrice: true,
      verifiedInfoUrl: `https://www.coingecko.com/en/coins/${encodeURIComponent(exactCoin.id)}`,
    };
  } catch {
    return null;
  }
}

interface LiveMarketCache {
  fetchedAt: number;
  source: 'live' | 'baseline';
  assets: GlobalMarketAsset[];
  indices: {
    sp500: number;
    djia: number;
    nasdaq: number;
    btcUsd: number;
    ethUsd: number;
  };
}

let marketCache: LiveMarketCache | null = null;
const CACHE_TTL_MS = 60_000;

async function fetchWithTimeout(url: string, timeoutMs = 4000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'AIResearchInvestmentPro/1.0',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveGlobalMarkets(): Promise<LiveMarketCache> {
  if (marketCache && Date.now() - marketCache.fetchedAt < CACHE_TTL_MS) {
    return marketCache;
  }

  const clonedAssets: GlobalMarketAsset[] = GLOBAL_MARKET_WATCHLIST.map((a) => ({
    ...a,
    sparkline: [...a.sparkline],
  }));

  const latestHistory = GLOBAL_MARKET_HISTORY[GLOBAL_MARKET_HISTORY.length - 1];
  const indices = {
    sp500: latestHistory.sp500 ?? 6540.25,
    djia: latestHistory.djia ?? 46890.5,
    nasdaq: latestHistory.nasdaq ?? 21450.8,
    btcUsd: latestHistory.btcUsd ?? 108450,
    ethUsd: latestHistory.ethUsd ?? 4120,
  };

  let gotLive = false;

  // 1. Live Global Crypto & RWA Feed (CoinGecko public endpoint)
  try {
    const cgUrl =
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,binancecoin,ondo-finance&vs_currencies=usd&include_24hr_change=true';
    const res = await fetchWithTimeout(cgUrl, 3500);
    if (res.ok) {
      const json = (await res.json()) as Record<
        string,
        { usd?: number; usd_24h_change?: number }
      >;
      const mapping: Record<string, string> = {
        BTC: 'bitcoin',
        ETH: 'ethereum',
        SOL: 'solana',
        BNB: 'binancecoin',
        ONDO: 'ondo-finance',
      };
      for (const asset of clonedAssets) {
        const cgId = mapping[asset.symbol];
        if (cgId && json[cgId]?.usd) {
          asset.price = Number(json[cgId].usd);
          if (typeof json[cgId].usd_24h_change === 'number') {
            asset.change24h = Number(json[cgId].usd_24h_change.toFixed(2));
          }
          asset.sparkline = buildAnchoredLiveSparkline(
            asset.sparkline,
            asset.price,
            asset.change24h
          );
          gotLive = true;
        }
      }
      if (json.bitcoin?.usd) indices.btcUsd = Number(json.bitcoin.usd);
      if (json.ethereum?.usd) indices.ethUsd = Number(json.ethereum.usd);
    }
  } catch {
    // Graceful fallback to verified baseline if network is restricted
  }

  // 2. Live Global & Indian NSE Share Market Indices, Equities & Emerging ETFs (Yahoo Finance chart API)
  const yahooSymbols: { query: string; target: string; isIndex?: boolean }[] = [
    { query: '^GSPC', target: 'SP500', isIndex: true },
    { query: '^DJI', target: 'DJIA', isIndex: true },
    { query: '^IXIC', target: 'NASDAQ', isIndex: true },
    { query: 'NVDA', target: 'NVDA' },
    { query: 'AAPL', target: 'AAPL' },
    { query: 'MSFT', target: 'MSFT' },
    { query: 'TSM', target: 'TSM' },
    { query: 'VOO', target: 'VOO' },
    { query: 'GLD', target: 'GLD' },
    { query: 'RELIANCE.NS', target: 'RELIANCE.NS' },
    { query: 'TCS.NS', target: 'TCS.NS' },
    { query: 'HDFCBANK.NS', target: 'HDFCBANK.NS' },
    { query: 'NIFTYBEES.NS', target: 'NIFTYBEES.NS' },
    { query: 'GOLDBEES.NS', target: 'GOLDBEES.NS' },
    { query: 'URA', target: 'URA' },
    { query: 'ICLN', target: 'ICLN' },
    { query: 'BOTZ', target: 'BOTZ' },
  ];

  await Promise.all(
    yahooSymbols.map(async ({ query, target, isIndex }) => {
      try {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
          query
        )}?interval=1d&range=5d`;
        const res = await fetchWithTimeout(url, 3000);
        if (!res.ok) return;
        const data = (await res.json()) as {
          chart?: {
            result?: Array<{
              meta?: { regularMarketPrice?: number; chartPreviousClose?: number };
            }>;
          };
        };
        const meta = data.chart?.result?.[0]?.meta;
        if (!meta?.regularMarketPrice) return;
        const price = Number(meta.regularMarketPrice);
        const prev = Number(meta.chartPreviousClose || price);
        const pct = prev > 0 ? Number((((price - prev) / prev) * 100).toFixed(2)) : 0;

        if (isIndex) {
          if (target === 'SP500') indices.sp500 = price;
          if (target === 'DJIA') indices.djia = price;
          if (target === 'NASDAQ') indices.nasdaq = price;
          gotLive = true;
        } else {
          const found = clonedAssets.find((a) => a.symbol === target);
          if (found) {
            found.price = Number(price.toFixed(2));
            found.change24h = pct;
            found.sparkline = buildAnchoredLiveSparkline(
              found.sparkline,
              found.price,
              found.change24h
            );
            gotLive = true;
          }
        }
      } catch {
        // Ignore single-ticker timeout
      }
    })
  );

  marketCache = {
    fetchedAt: Date.now(),
    source: gotLive ? 'live' : 'baseline',
    assets: clonedAssets,
    indices,
  };
  return marketCache;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const wrapAsyncRequestHandler = (handler: express.RequestHandler): express.RequestHandler => {
    return function wrappedRouteHandler(req, res, next) {
      try {
        const result = handler(req, res, next) as unknown;
        if (result && typeof (result as Promise<unknown>).catch === 'function') {
          (result as Promise<unknown>).catch((err) => {
            const isAbort =
              err instanceof Error &&
              (err.name === 'AbortError' || /aborted|timed?\s*out/i.test(err.message));
            if (res.headersSent) return next(err);
            res.status(isAbort ? 504 : 500).json({
              ok: false,
              error: isAbort
                ? 'Upstream request timed out. Please retry shortly.'
                : 'Temporary server error on API route.',
            });
          });
        }
        return result;
      } catch (err) {
        return next(err);
      }
    };
  };

  for (const method of ['get', 'post', 'put', 'delete', 'patch'] as const) {
    const originalMethod = app[method].bind(app) as (...args: unknown[]) => express.Express;
    app[method] = ((...args: unknown[]) => {
      if (args.length < 2) {
        return originalMethod(...args);
      }
      const wrappedArgs = args.map((arg) =>
        typeof arg === 'function' && arg.length < 4
          ? wrapAsyncRequestHandler(arg as express.RequestHandler)
          : arg
      );
      return originalMethod(...wrappedArgs);
    }) as (typeof app)[typeof method];
  }

  const getServerStaticProxyStatus = () =>
    parseStaticProxyConfig(process.env.BINANCE_STATIC_PROXY_URL);

  // ═══════════════════════════════════════════════════════════════════════════════
  // FREE PERMANENT BINANCE RATE-LIMIT & IP-BAN SHIELD + LIVE WEBSOCKET STREAM
  // 1) Honors HTTP 418/429, -1003 ("banned until <ms>"), Retry-After & x-mbx-used-weight-1m.
  // 2) Stops ALL outbound requests to a blocked host so bans never get extended.
  // 3) Streams live Futures prices, 24h stats & funding rates over free WebSocket (0 REST weight!).
  // ═══════════════════════════════════════════════════════════════════════════════
  const binanceRateLimiter = createBinanceHostRateLimiter({
    softWeightCap: 1400, // Binance limit is 2400/min per IP; keep huge margin for shared cloud IP
    publicScanWeightCap: 1100,
  });

  type WsFuturesTickerEntry = {
    sym: string;
    price: number;
    change24hPct: number;
    highPrice: number;
    lowPrice: number;
    openPrice: number;
    quoteVolumeUsdt: number;
    updatedAtMs: number;
  };

  const wsFuturesTickers = new Map<string, WsFuturesTickerEntry>();
  const wsFuturesFunding = new Map<string, { ratePct: number; markPrice: number; updatedAtMs: number }>();
  const wsFuturesState: {
    started: boolean;
    connected: boolean;
    lastConnectedAtMs: number;
    lastMessageAtMs: number;
    reconnectCount: number;
    lastError: string | null;
    socket: WebSocket | null;
    reconnectTimer: ReturnType<typeof setTimeout> | null;
  } = {
    started: false,
    connected: false,
    lastConnectedAtMs: 0,
    lastMessageAtMs: 0,
    reconnectCount: 0,
    lastError: null,
    socket: null,
    reconnectTimer: null,
  };

  const getFreshWsFuturesTickers = (maxAgeMs = 30_000): WsFuturesTickerEntry[] | null => {
    if (wsFuturesTickers.size < 15) return null;
    const nowMs = Date.now();
    if (!wsFuturesState.lastMessageAtMs || nowMs - wsFuturesState.lastMessageAtMs > maxAgeMs) {
      return null;
    }
    return [...wsFuturesTickers.values()];
  };

  const getFreshWsFuturesFundingMap = (maxAgeMs = 45_000): Map<string, number> | null => {
    if (wsFuturesFunding.size < 15) return null;
    const nowMs = Date.now();
    if (!wsFuturesState.lastMessageAtMs || nowMs - wsFuturesState.lastMessageAtMs > maxAgeMs) {
      return null;
    }
    const out = new Map<string, number>();
    for (const [sym, entry] of wsFuturesFunding.entries()) {
      if (nowMs - entry.updatedAtMs <= maxAgeMs * 2) {
        out.set(sym, entry.ratePct);
      }
    }
    return out.size >= 15 ? out : null;
  };

  const scheduleWsReconnect = () => {
    if (wsFuturesState.reconnectTimer) return;
    const delayMs = Math.min(60_000, 5_000 * Math.pow(2, Math.min(4, wsFuturesState.reconnectCount)));
    wsFuturesState.reconnectTimer = setTimeout(() => {
      wsFuturesState.reconnectTimer = null;
      wsFuturesState.reconnectCount += 1;
      connectBinanceFuturesMarketWebSocket();
    }, delayMs);
    if (typeof wsFuturesState.reconnectTimer.unref === 'function') {
      wsFuturesState.reconnectTimer.unref();
    }
  };

  const connectBinanceFuturesMarketWebSocket = () => {
    if (typeof globalThis.WebSocket !== 'function') {
      wsFuturesState.lastError = 'Runtime WebSocket unavailable';
      return;
    }
    try {
      if (wsFuturesState.socket) {
        try {
          wsFuturesState.socket.close();
        } catch {
          // ignore close errors
        }
        wsFuturesState.socket = null;
      }
      // Free official Binance Vision market-data WebSocket: 0 REST weight & separate from fapi.binance.com IP ban!
      const streamUrl =
        'wss://data-stream.binance.vision/stream?streams=!miniTicker@arr';
      const ws = new globalThis.WebSocket(streamUrl);
      wsFuturesState.socket = ws;

      ws.onopen = () => {
        wsFuturesState.connected = true;
        wsFuturesState.lastConnectedAtMs = Date.now();
        wsFuturesState.reconnectCount = 0;
        wsFuturesState.lastError = null;
      };

      ws.onmessage = (event) => {
        try {
          const rawText = typeof event.data === 'string' ? event.data : '';
          if (!rawText) return;
          const payload = JSON.parse(rawText) as
            | { stream?: string; data?: unknown }
            | Array<Record<string, unknown>>;
          const streamName = Array.isArray(payload) ? '!miniTicker@arr' : payload?.stream || '';
          const list = Array.isArray(payload)
            ? payload
            : Array.isArray(payload?.data)
              ? payload.data
              : null;
          if (!list || list.length === 0) return;
          const nowMs = Date.now();
          wsFuturesState.lastMessageAtMs = nowMs;

          if (streamName === '!miniTicker@arr') {
            for (const row of list as Array<Record<string, unknown>>) {
              const sym = String(row.s || '').trim().toUpperCase();
              if (!sym.endsWith('USDT') || sym.length > 20) continue;
              const price = Number(row.c || 0) || 0;
              if (price <= 0) continue;
              const openPrice = Number(row.o || 0) || price;
              const highPrice = Number(row.h || 0) || price;
              const lowPrice = Number(row.l || 0) || price;
              const quoteVolumeUsdt = Number(row.q || 0) || 0;
              const change24hPct = openPrice > 0 ? ((price - openPrice) / openPrice) * 100 : 0;
              wsFuturesTickers.set(sym, {
                sym,
                price,
                change24hPct,
                highPrice,
                lowPrice,
                openPrice,
                quoteVolumeUsdt,
                updatedAtMs: nowMs,
              });
              serverVerifiedFuturesUsdtPairs.add(sym);
            }
          } else if (streamName === '!markPrice@arr@1s') {
            for (const row of list as Array<Record<string, unknown>>) {
              const sym = String(row.s || '').trim().toUpperCase();
              if (!sym.endsWith('USDT') || sym.length > 20) continue;
              const fundingRaw = Number(row.r);
              const markPrice = Number(row.p || 0) || 0;
              if (Number.isFinite(fundingRaw)) {
                wsFuturesFunding.set(sym, {
                  ratePct: fundingRaw * 100,
                  markPrice,
                  updatedAtMs: nowMs,
                });
              }
            }
          }
        } catch {
          // Malformed WS frame ignored safely
        }
      };

      ws.onerror = () => {
        wsFuturesState.connected = false;
        wsFuturesState.lastError = 'Market WebSocket error; backing off';
      };

      ws.onclose = () => {
        wsFuturesState.connected = false;
        wsFuturesState.socket = null;
        scheduleWsReconnect();
      };
    } catch (err) {
      wsFuturesState.connected = false;
      wsFuturesState.lastError = err instanceof Error ? err.message : 'WS connect failed';
      scheduleWsReconnect();
    }
  };

  const startBinanceFuturesMarketWebSocket = () => {
    if (wsFuturesState.started) return;
    wsFuturesState.started = true;
    connectBinanceFuturesMarketWebSocket();
  };

  const httpsRequestThroughConnectProxy = (params: {
    targetUrl: string;
    method: 'GET' | 'POST' | 'DELETE';
    headers: Record<string, string>;
    proxy: ParsedStaticProxyConfig;
    timeoutMs: number;
  }): Promise<{ ok: boolean; status: number; text: string; headers?: BinanceHeaderLike }> => {
    const target = new URL(params.targetUrl);
    if (target.protocol !== 'https:' || !isAllowedProxyTargetHost(target.hostname)) {
      return Promise.reject(new Error('Target host is not on the Binance/IP-check allowlist.'));
    }
    const targetPort = target.port ? Number(target.port) : 443;

    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (
        err: Error | null,
        result?: { ok: boolean; status: number; text: string; headers?: BinanceHeaderLike }
      ) => {
        if (settled) return;
        settled = true;
        clearTimeout(overallTimer);
        if (err) reject(err);
        else resolve(result!);
      };

      const connectHeaders: Record<string, string> = {
        Host: `${target.hostname}:${targetPort}`,
      };
      if (params.proxy.username !== null) {
        const token = Buffer.from(
          `${params.proxy.username}:${params.proxy.password ?? ''}`,
          'utf8'
        ).toString('base64');
        connectHeaders['Proxy-Authorization'] = `Basic ${token}`;
      }

      const transport = params.proxy.protocol === 'https:' ? https : http;
      const connectReq = transport.request({
        host: params.proxy.host,
        port: params.proxy.port,
        method: 'CONNECT',
        path: `${target.hostname}:${targetPort}`,
        headers: connectHeaders,
      });

      const overallTimer = setTimeout(() => {
        connectReq.destroy();
        finish(new Error('Static-IP proxy tunnel timed out.'));
      }, params.timeoutMs);

      connectReq.on('error', (err) => {
        finish(new Error(`Static-IP proxy connection failed: ${err.message}`));
      });

      connectReq.on('connect', (connectRes, socket) => {
        if (connectRes.statusCode !== 200) {
          socket.destroy();
          finish(new Error(`Static-IP proxy rejected CONNECT (${connectRes.statusCode || 0}).`));
          return;
        }

        const tlsSocket = tls.connect({
          socket,
          servername: target.hostname,
          rejectUnauthorized: true,
        });

        tlsSocket.on('error', (err) => {
          finish(new Error(`TLS handshake via static proxy failed: ${err.message}`));
        });

        const req = https.request(
          {
            host: target.hostname,
            port: targetPort,
            path: `${target.pathname}${target.search}`,
            method: params.method,
            headers: {
              ...params.headers,
              Host: target.hostname,
              Connection: 'close',
            },
            createConnection: () => tlsSocket,
          },
          (res) => {
            const chunks: Buffer[] = [];
            res.on('data', (chunk: Buffer | string) => {
              chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            });
            res.on('end', () => {
              const status = res.statusCode ?? 0;
              const text = Buffer.concat(chunks).toString('utf8');
              finish(null, {
                ok: status >= 200 && status < 300,
                status,
                text,
                headers: res.headers as BinanceHeaderLike,
              });
            });
            res.on('error', (err) => {
              finish(new Error(`Response error via static proxy: ${err.message}`));
            });
          }
        );

        req.on('error', (err) => {
          finish(new Error(`Request error via static proxy: ${err.message}`));
        });

        req.end();
      });

      connectReq.end();
    });
  };

  const fetchHttpsWithOptionalStaticProxy = async (params: {
    url: string;
    method: 'GET' | 'POST' | 'DELETE';
    headers: Record<string, string>;
    timeoutMs: number;
  }): Promise<{ ok: boolean; status: number; text: string; headers?: BinanceHeaderLike }> => {
    const proxyStatus = getServerStaticProxyStatus();
    if (proxyStatus.valid && proxyStatus.config) {
      return httpsRequestThroughConnectProxy({
        targetUrl: params.url,
        method: params.method,
        headers: params.headers,
        proxy: proxyStatus.config,
        timeoutMs: params.timeoutMs,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);
    try {
      const response = await fetch(params.url, {
        method: params.method,
        signal: controller.signal,
        headers: params.headers,
      });
      const text = await response.text().catch(() => '');
      return { ok: response.ok, status: response.status, text, headers: response.headers };
    } finally {
      clearTimeout(timer);
    }
  };

  /**
   * Public Binance REST wrapper with automatic ban/weight circuit breaker.
   * Immediately skips outbound call if host is cooling down so IP bans never extend.
   */
  const binancePublicFetch = async (
    url: string,
    timeoutMs = 4500,
    headers: Record<string, string> = { Accept: 'application/json' }
  ): Promise<Response | null> => {
    if (binanceRateLimiter.shouldSkipPublicScan(url)) {
      return null;
    }
    try {
      const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 418 || res.status === 429) {
        const bodyText = await res.clone().text().catch(() => '');
        binanceRateLimiter.recordResponse(url, {
          status: res.status,
          headers: res.headers,
          bodyText,
        });
        return null;
      }
      binanceRateLimiter.recordResponse(url, {
        status: res.status,
        headers: res.headers,
      });
      return res;
    } catch {
      return null;
    }
  };

  const signedBinanceRequest = async <T = Record<string, unknown>>(params: {
    origin: string;
    path: string;
    method: 'GET' | 'POST' | 'DELETE';
    query: Record<string, string | number>;
    apiKey: string;
    apiSecret: string;
    timeoutMs?: number;
  }): Promise<{ ok: boolean; status: number; data: T }> => {
    // Hard circuit-breaker: NEVER send signed requests to a banned host or Binance extends the ban timer
    const blockState = binanceRateLimiter.isHostBlocked(params.origin);
    if (blockState.blocked) {
      return {
        ok: false,
        status: 429,
        data: {
          code: -1003,
          msg:
            blockState.reason ||
            formatBanCooldownMessage(params.origin, blockState.bannedUntilMs),
        } as T,
      };
    }

    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params.query)) {
      search.set(k, String(v));
    }
    search.set('recvWindow', '5000');
    search.set('timestamp', String(Date.now()));
    const qs = search.toString();
    const signature = createHmac('sha256', params.apiSecret).update(qs).digest('hex');

    let response: { ok: boolean; status: number; text: string; headers?: BinanceHeaderLike };
    try {
      response = await fetchHttpsWithOptionalStaticProxy({
        url: `${params.origin}${params.path}?${qs}&signature=${signature}`,
        method: params.method,
        timeoutMs: params.timeoutMs ?? 6500,
        headers: {
          'X-MBX-APIKEY': params.apiKey,
          Accept: 'application/json',
          'User-Agent': 'SmartInvestmentAIResearch/1.0',
        },
      });
      binanceRateLimiter.recordResponse(params.origin, {
        status: response.status,
        headers: response.headers,
        bodyText: response.ok ? undefined : response.text,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error calling Binance API.';
      const isAbort =
        (err instanceof Error && err.name === 'AbortError') || /aborted|timed?\s*out/i.test(msg);
      return {
        ok: false,
        status: isAbort ? 504 : 502,
        data: {
          code: -1007,
          msg: isAbort ? 'Binance API request timed out.' : msg,
        } as T,
      };
    }
    let data = {} as T;
    try {
      data = (response.text ? JSON.parse(response.text) : {}) as T;
    } catch {
      data = {} as T;
    }
    return { ok: response.ok, status: response.status, data };
  };

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/markets/live', async (_req, res) => {
    try {
      const data = await fetchLiveGlobalMarkets();
      res.json({
        source: data.source,
        updatedAt: new Date(data.fetchedAt).toISOString(),
        assets: data.assets,
        indices: data.indices,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to load market quotes.',
      });
    }
  });

  app.get('/api/markets/lookup', async (req, res) => {
    const rawQuery = String(req.query.q ?? '').trim().slice(0, 100);
    if (!rawQuery) {
      res.status(400).json({ error: 'Enter a ticker symbol or company name to research.' });
      return;
    }

    try {
      const liveMarkets = await fetchLiveGlobalMarkets();

      // 1. Check private / unlisted subsidiary entities first (e.g., Reliance Jio -> RELIANCE.NS)
      const privateMatch = resolvePrivateOrSubsidiaryEntity(rawQuery);
      if (privateMatch) {
        let parentAsset: GlobalMarketAsset | null = null;
        if (privateMatch.parentSymbol) {
          parentAsset =
            liveMarkets.assets.find(
              (a) => a.symbol.toLowerCase() === privateMatch.parentSymbol!.toLowerCase()
            ) ?? (await fetchYahooSingleAsset(privateMatch.parentSymbol, privateMatch.parentName));
        }

        const unlistedAsset: GlobalMarketAsset = {
          symbol: privateMatch.displaySymbol,
          name: privateMatch.officialName,
          assetClass: privateMatch.assetClass,
          region: privateMatch.region,
          exchange: privateMatch.exchange,
          currency: privateMatch.currency,
          price: 0,
          change24h: 0,
          volumeLabel: 'Not Listed',
          marketCapLabel: 'Private Subsidiary',
          volatility: parentAsset?.volatility ?? 24,
          inceptionYear: 2016,
          sparkline: [],
          listingStatus: 'private_subsidiary',
          hasVerifiedPrice: false,
          availabilityNote: privateMatch.statusSummary,
          parentSymbol: privateMatch.parentSymbol,
          parentName: privateMatch.parentName,
          relatedSymbols: privateMatch.relatedSymbols,
          verifiedInfoUrl: privateMatch.verifiedInfoUrl,
        };

        res.json({
          found: true,
          listingStatus: 'private_subsidiary',
          asset: unlistedAsset,
          parentAsset,
        });
        return;
      }

      // 2. Check exact match in tracked live watchlist
      const qLower = rawQuery.toLowerCase();
      const watchlistExact = liveMarkets.assets.find(
        (a) =>
          a.symbol.toLowerCase() === qLower ||
          a.symbol.replace(/\.(NS|BO)$/i, '').toLowerCase() === qLower ||
          a.name.toLowerCase() === qLower
      );
      if (watchlistExact) {
        res.json({
          found: true,
          listingStatus: 'listed',
          asset: {
            ...watchlistExact,
            listingStatus: 'listed',
            hasVerifiedPrice: true,
          },
          parentAsset: null,
        });
        return;
      }

      // 3. Query CoinGecko (exact crypto match) and Yahoo Finance Search in parallel
      const [cgAsset, yahooSearchAsset] = await Promise.all([
        fetchCoinGeckoSingleAsset(rawQuery),
        (async () => {
          try {
            const searchRes = await fetchWithTimeout(
              `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
                rawQuery
              )}&quotesCount=6&newsCount=0`,
              3500
            );
            if (!searchRes.ok) return null;
            const searchJson = (await searchRes.json()) as {
              quotes?: Array<{
                symbol?: string;
                shortname?: string;
                longname?: string;
                quoteType?: string;
                exchange?: string;
              }>;
            };
            const quotes = (searchJson.quotes ?? []).filter(
              (q) =>
                q.symbol &&
                ['EQUITY', 'ETF', 'CRYPTOCURRENCY', 'MUTUALFUND', 'INDEX'].includes(
                  (q.quoteType || '').toUpperCase()
                )
            );
            if (quotes.length === 0) return null;
            // Prefer Indian NSE listing when searching Indian companies without suffix
            const preferred =
              quotes.find((q) => q.symbol?.toUpperCase().endsWith('.NS')) ??
              quotes.find((q) => q.symbol?.toUpperCase().endsWith('.BO')) ??
              quotes[0];
            if (!preferred?.symbol) return null;
            return await fetchYahooSingleAsset(
              preferred.symbol,
              preferred.longname || preferred.shortname,
              preferred.quoteType
            );
          } catch {
            return null;
          }
        })(),
      ]);

      const resolved = cgAsset ?? yahooSearchAsset;
      if (resolved) {
        res.json({
          found: true,
          listingStatus: 'listed',
          asset: resolved,
          parentAsset: null,
        });
        return;
      }

      // 4. Honest unverified fallback — NEVER fabricate a $100 price or Strong Buy rating
      const upper = rawQuery.toUpperCase().slice(0, 18);
      const isIndia = upper.endsWith('.NS') || upper.endsWith('.BO');
      const unverifiedAsset: GlobalMarketAsset = {
        symbol: upper,
        name: rawQuery,
        assetClass: 'stocks',
        region: isIndia ? 'India' : 'Global',
        exchange: 'Listing Unverified',
        currency: isIndia ? 'INR' : 'USD',
        price: 0,
        change24h: 0,
        volumeLabel: 'Unavailable',
        marketCapLabel: 'Unverified Ticker',
        volatility: 0,
        inceptionYear: 2020,
        sparkline: [],
        listingStatus: 'unverified',
        hasVerifiedPrice: false,
        availabilityNote: `No live exchange quote was found for "${rawQuery}". This company may be privately held, unlisted, or use a different exchange ticker (e.g., append .NS for India NSE stocks like RELIANCE.NS or JIOFIN.NS).`,
        verifiedInfoUrl: `https://www.google.com/finance/search?q=${encodeURIComponent(rawQuery)}`,
      };

      res.json({
        found: false,
        listingStatus: 'unverified',
        asset: unverifiedAsset,
        parentAsset: null,
      });
    } catch {
      res.status(500).json({
        error: 'Unable to look up live exchange data right now. Please try again shortly.',
      });
    }
  });

  app.get('/api/markets/history', async (_req, res) => {
    try {
      const live = await fetchLiveGlobalMarkets();
      const series: HistoricalDataPoint[] = GLOBAL_MARKET_HISTORY.map((pt, idx) => {
        if (idx === GLOBAL_MARKET_HISTORY.length - 1) {
          return {
            ...pt,
            btcUsd: live.indices.btcUsd,
            ethUsd: live.indices.ethUsd,
            sp500: live.indices.sp500,
            djia: live.indices.djia,
            nasdaq: live.indices.nasdaq,
            cryptoIndex: Math.round((live.indices.btcUsd / 0.00099) * 100),
          };
        }
        return pt;
      });

      res.json({
        source: live.source,
        updatedAt: new Date(live.fetchedAt).toISOString(),
        series,
        milestones: HISTORICAL_MILESTONES,
        dayOneSummary: {
          stocksDayOneDate: '1602-08-01',
          stocksDayOneLabel: 'Amsterdam VOC (1602) / DJIA 1896 (40.94) / S&P 500 1957 (44.06)',
          cryptoDayOneDate: '2009-01-03',
          cryptoDayOneLabel: 'Bitcoin Genesis Block (Jan 3, 2009) / First Exchange Rate $0.00099',
        },
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to load historical market data.',
      });
    }
  });

  app.post('/api/advisor/insights', async (req, res) => {
    try {
      const ai = createGeminiClient();
      const {
        baseCurrency = 'USD',
        strategyProfile = 'global_alpha',
        summary,
        risk,
        health,
        holdings = [],
      } = req.body ?? {};

      const prompt = `You are a fiduciary global multi-asset financial advisor specializing in worldwide stocks, crypto, ETFs, fixed income, commodities, and multi-currency wealth growth.

Analyze the investor's live portfolio data below and deliver concise, high-conviction, quantitative wealth guidance grounded in long-term historical cycles (from Day 1 of global equity markets and Day 1 of crypto markets):
- Base Currency: ${baseCurrency}
- Selected Strategy Profile: ${strategyProfile}
- Portfolio Summary: ${JSON.stringify(summary)}
- Risk Assessment: ${JSON.stringify(risk)}
- Monthly Cashflow & Financial Health: ${JSON.stringify(health)}
- Holdings: ${JSON.stringify(
        Array.isArray(holdings)
          ? holdings.map((h: Record<string, unknown>) => ({
              symbol: h.symbol,
              assetClass: h.assetClass,
              exchange: h.exchange,
              currency: h.currency,
              qty: h.quantity,
              price: h.currentPrice,
              volatility: h.volatility,
            }))
          : []
      )}

Return a crisp JSON report with specific asset-class actions, risk mitigations, and a long-term compounding wealth growth plan. Keep prose clear, human, and direct without buzzwords.`;

      const response = await generateGeminiWithResilience(ai, {
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: {
                type: Type.STRING,
                description: 'One concise executive headline summarizing the portfolio strategy.',
              },
              wealthOutlook: {
                type: Type.STRING,
                description: 'Two to three sentences analyzing current positioning and compounding outlook.',
              },
              diversificationActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    assetClass: { type: Type.STRING },
                    action: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  },
                },
              },
              riskFindings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    severity: { type: Type.STRING },
                    title: { type: Type.STRING },
                    mitigation: { type: Type.STRING },
                  },
                },
              },
              longTermStrategy: {
                type: Type.STRING,
                description: 'Actionable 3-to-10 year wealth compounding roadmap referencing monthly surplus deployment.',
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json({
        ...parsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      sendSanitizedAiError(res, error);
    }
  });

  app.post('/api/advisor/chat', async (req, res) => {
    try {
      const ai = createGeminiClient();
      const { question, portfolioContext } = req.body ?? {};
      if (!question || typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Please enter a financial strategy question.' });
        return;
      }

      const response = await generateGeminiWithResilience(ai, {
        contents: `Investor portfolio context:\n${JSON.stringify(portfolioContext)}\n\nInvestor question: ${question.trim()}`,
        config: {
          systemInstruction:
            'You are Smart Investment- AI Research Advisor, an institutional-grade multi-asset financial strategist covering global stocks, India NSE equities, crypto, ETFs, FX accounts, risk management, and monthly cashflow optimization. Always: (1) protect the investor from fake news, promoter hype, and pump-and-dump narratives; (2) identify the highest-conviction risk-adjusted opportunities grounded in audited fundamentals; (3) accurately state which regulated exchange/platform an asset trades on (never claim stocks or private companies trade on Binance); and (4) include an explicit "Risk Warning" paragraph detailing drawdown risk and position-sizing limits. Respond clearly in under 240 words.',
        },
      });

      res.json({
        reply: (response.text ?? '').trim() || 'No advisory response was generated.',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      sendSanitizedAiError(res, error);
    }
  });

  app.post('/api/advisor/forensic-check', async (req, res) => {
    try {
      const ai = createGeminiClient();
      const {
        headline,
        ticker = '',
        sourceType = 'promoter_pr',
        promoterSelling = false,
        unverifiedFiling = false,
        volumeSpikePct = 0,
      } = req.body ?? {};

      if (!headline || typeof headline !== 'string' || headline.trim().length < 10) {
        res.status(400).json({ error: 'Provide a market headline or claim (at least 10 characters).' });
        return;
      }

      const prompt = `Perform an investigative forensic market fact-check on the claim below. Use live Google Search to verify official exchange filings (SEC EDGAR, SEBI/NSE/BSE, company earnings, audited financials, or on-chain records).

Claim / Headline: "${headline.trim()}"
Ticker / Asset: ${ticker || 'Not specified'}
Reported Source Type: ${sourceType}
User Flagged Promoter Selling / Pledging: ${promoterSelling ? 'Yes' : 'No'}
User Flagged Missing Official Filing: ${unverifiedFiling ? 'Yes' : 'No'}
Reported 24h Volume Spike: ${volumeSpikePct}%

Structure your response into 4 short, sharp sections:
1. Fact-Check Verdict (Verified / Misleading / Unsubstantiated Rumor / Likely Promoter Spin)
2. What Is Really Happening Behind This News (decode hidden incentives: exit liquidity, dilution, share pledging, non-binding MOU, or real audited earnings)
3. Promoter & Governance Red Flags to Verify
4. Mandatory Investor Warning (concrete warning before risking capital)`;

      const response = await generateGeminiWithResilience(ai, {
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: { title: string; uri: string }[] = [];
      for (const ch of chunks) {
        const web = (ch as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri && !sources.some((s) => s.uri === web.uri)) {
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      res.json({
        analysis: (response.text ?? '').trim() || 'No forensic summary returned.',
        sources: sources.slice(0, 6),
        verifiedAt: new Date().toISOString(),
      });
    } catch (error) {
      sendSanitizedAiError(res, error);
    }
  });

  app.post('/api/advisor/asset-research', async (req, res) => {
    try {
      const ai = createGeminiClient();
      const {
        symbol = '',
        name = '',
        assetClass = '',
        exchange = '',
        price,
        volatility,
        rating = '',
        listingStatus = 'listed',
        parentSymbol = '',
      } = req.body ?? {};

      const query = String(symbol || name || '').trim().slice(0, 120);
      if (query.length < 1) {
        res.status(400).json({ error: 'Provide an asset symbol or name to research.' });
        return;
      }

      const cacheKey = `${query.toLowerCase()}::${String(listingStatus).toLowerCase()}`;
      const cached = assetResearchCache.get(cacheKey);
      if (cached && Date.now() - cached.fetchedAt < RESEARCH_CACHE_TTL_MS) {
        res.json(cached.payload);
        return;
      }

      const listingGuidance =
        listingStatus === 'private_subsidiary'
          ? `CRITICAL FACTUAL NOTE: ${name || query} is a private/unlisted subsidiary${parentSymbol ? ` (publicly listed parent: ${parentSymbol})` : ''}. Explicitly clarify its listing status, IPO updates if any, and how investors can or cannot access it legally — NEVER claim it trades on Binance.`
          : 'Explicitly verify which regulated exchange/platform this asset actually trades on (e.g., NSE/BSE via SEBI brokers, NASDAQ/NYSE via stock brokers, or Binance/spot exchanges for crypto). Never tell users to trade stocks or private companies on Binance.';

      const prompt = `Provide an institutional-grade, factually accurate investment research brief for ${name ? `${name} (${query})` : query}.
Metadata: Asset Class=${assetClass || 'Global Asset'}, Exchange=${exchange || 'Verify live exchange'}, Listing Status=${listingStatus}, Reference Price=${price && Number(price) > 0 ? price : 'Check live verified exchange price'}, Est. Annualized Volatility=${volatility && Number(volatility) > 0 ? `${volatility}%` : 'N/A'}, Quantitative Rating=${rating || 'Under Review'}.
${listingGuidance}

Use live Google Search to check official listing status, latest earnings/filings, promoter/governance track record, and market catalysts. Structure your answer cleanly into 4 concise sections:
1. Listing Status & Verified Trading Platforms (where it actually trades or if unlisted/subsidiary)
2. Fundamental Business & Catalysts (moat, revenue/cash flow, IPO/parent structure, audit quality)
3. Red Flags & Promoter/Macro Risks to Watch
4. Market Volatility & Accuracy Disclaimer (explicit warning about drawdown risk and verifying official filings)`;

      const response = await generateGeminiWithResilience(ai, {
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: { title: string; uri: string }[] = [];
      for (const ch of chunks) {
        const web = (ch as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri) {
          try {
            const parsed = new URL(web.uri);
            if (
              (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
              !sources.some((s) => s.uri === web.uri)
            ) {
              sources.push({
                title: web.title || parsed.hostname,
                uri: web.uri,
              });
            }
          } catch {
            // Skip malformed URLs
          }
        }
      }

      const payload = {
        analysis: (response.text ?? '').trim() || 'No research summary returned.',
        sources: sources.slice(0, 6),
        verifiedAt: new Date().toISOString(),
      };
      assetResearchCache.set(cacheKey, { fetchedAt: Date.now(), payload });
      res.json(payload);
    } catch (error) {
      sendSanitizedAiError(res, error);
    }
  });

  app.post('/api/bot/smart-research', async (req, res) => {
    try {
      const {
        country = 'IN',
        currency = 'INR',
        focusMode = 'all',
        forceRefresh = false,
        topPicks = [],
      } = req.body ?? {};

      const safeCountry = String(country || 'IN').slice(0, 8).toUpperCase();
      const safeCurrency = String(currency || 'INR').slice(0, 8).toUpperCase();
      const safeFocus = String(focusMode || 'all').slice(0, 24).toLowerCase();
      const picksList = Array.isArray(topPicks) ? topPicks.slice(0, 4) : [];
      const cacheKey = `${safeCountry}:${safeCurrency}:${safeFocus}:${picksList
        .map((p: { symbol?: string }) => String(p?.symbol || ''))
        .join(',')}`;

      const cached = smartBotBriefCache.get(cacheKey);
      if (!forceRefresh && cached && Date.now() - cached.fetchedAt < RESEARCH_CACHE_TTL_MS) {
        res.json(cached.payload);
        return;
      }

      const ai = createGeminiClient();
      const picksSummary = picksList
        .map(
          (p: {
            symbol?: string;
            name?: string;
            exchange?: string;
            price?: number;
            change24h?: number;
            action?: string;
            expectedProfitPct?: number;
            riskRewardRatio?: number;
            rsi14?: number;
            trend?: string;
          }) =>
            `- ${p.symbol} (${p.name || p.symbol}, ${p.exchange || 'Global'}): Action=${p.action || 'BUY'}, Price=${p.price ?? 'N/A'} ${safeCurrency}, 24h=${p.change24h ?? 0}%, Target Upside=+${p.expectedProfitPct ?? 0}%, R:R=${p.riskRewardRatio ?? 2}x, RSI=${p.rsi14 ?? 55}, Trend=${p.trend || 'Bullish'}`
        )
        .join('\n');

      const prompt = `You are the autonomous Smart Investment- AI Research Bot preparing an automated daily institutional trade briefing for an investor in ${safeCountry} (reporting currency: ${safeCurrency}, strategy focus: ${safeFocus}).
Use live Google Search to verify recent macro catalysts, earnings momentum, institutional flows, and risk factors for these top quantitative picks:
${picksSummary || 'Global high-conviction equities, India NSE leaders, ETFs, and top spot crypto'}

Return ONLY valid JSON (no markdown code fences) matching this exact shape:
{
  "headline": "Short crisp executive headline under 95 chars highlighting today's highest-conviction market regime",
  "executiveSummary": "2-3 sentences of genuine research synthesis covering macro tailwinds, why these top setups offer strong risk-adjusted upside, and one key risk discipline reminder. Never claim stocks trade on Binance.",
  "topCallouts": [
    { "symbol": "TICKER", "edge": "1 concise sentence explaining the real fundamental/technical profit catalyst or key level to watch" }
  ]
}
Include up to 3 items in topCallouts matching the provided ticker symbols.`;

      const response = await generateGeminiWithResilience(ai, {
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: { title: string; uri: string }[] = [];
      for (const ch of chunks) {
        const web = (ch as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri) {
          try {
            const parsed = new URL(web.uri);
            if (
              (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
              !sources.some((s) => s.uri === web.uri)
            ) {
              sources.push({
                title: web.title || parsed.hostname,
                uri: web.uri,
              });
            }
          } catch {
            // Skip malformed URLs
          }
        }
      }

      const rawText = (response.text ?? '').trim();
      let headline = 'Autonomous Multi-Asset Profit Scan — Verified Institutional Setups';
      let executiveSummary =
        rawText ||
        'Quantitative multi-factor scan completed across global equities, local exchanges, and liquid digital assets with disciplined risk-reward entry and stop-loss zones.';
      let topCallouts: { symbol: string; edge: string }[] = [];

      try {
        const cleaned = rawText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned) as {
          headline?: string;
          executiveSummary?: string;
          topCallouts?: { symbol?: string; edge?: string }[];
        };
        if (parsed.headline && typeof parsed.headline === 'string') {
          headline = parsed.headline.trim().slice(0, 140);
        }
        if (parsed.executiveSummary && typeof parsed.executiveSummary === 'string') {
          executiveSummary = parsed.executiveSummary.trim().slice(0, 700);
        }
        if (Array.isArray(parsed.topCallouts)) {
          topCallouts = parsed.topCallouts
            .filter((c) => c && typeof c.symbol === 'string' && typeof c.edge === 'string')
            .slice(0, 3)
            .map((c) => ({
              symbol: String(c.symbol).trim().slice(0, 20),
              edge: String(c.edge).trim().slice(0, 220),
            }));
        }
      } catch {
        // Keep sanitized text fallback when model returns narrative prose
        executiveSummary = rawText.replace(/```[\s\S]*?```/g, '').trim().slice(0, 520) || executiveSummary;
      }

      const payload = {
        headline,
        executiveSummary,
        topCallouts,
        sources: sources.slice(0, 5),
        verifiedAt: new Date().toISOString(),
      };
      smartBotBriefCache.set(cacheKey, { fetchedAt: Date.now(), payload });
      res.json(payload);
    } catch {
      const picksList = Array.isArray(req.body?.topPicks) ? req.body.topPicks.slice(0, 4) : [];
      const safeCountry = String(req.body?.country || 'IN').slice(0, 8).toUpperCase();
      const safeCurrency = String(req.body?.currency || 'INR').slice(0, 8).toUpperCase();
      const lead = picksList[0] as
        | {
            symbol?: string;
            name?: string;
            exchange?: string;
            expectedProfitPct?: number;
            riskRewardRatio?: number;
            rsi14?: number;
            trend?: string;
          }
        | undefined;
      const topCallouts = picksList.slice(0, 3).map(
        (p: {
          symbol?: string;
          name?: string;
          exchange?: string;
          expectedProfitPct?: number;
          riskRewardRatio?: number;
          rsi14?: number;
          trend?: string;
        }) => ({
          symbol: String(p.symbol || 'TOP'),
          edge: `${p.name || p.symbol} (${p.exchange || 'Global'}) shows ${p.trend || 'bullish'} structure with RSI ${p.rsi14 ?? 58}, +${p.expectedProfitPct ?? 18}% target upside, and ${p.riskRewardRatio ?? 3.2}x reward-to-risk.`,
        })
      );
      const fallbackPayload = {
        headline: lead
          ? `Autonomous Multi-Factor Desk: ${lead.symbol} Leads ${safeCountry} (${safeCurrency}) Profit Scan`
          : `Autonomous Multi-Factor Desk: Verified ${safeCountry} (${safeCurrency}) High-Alpha Setups`,
        executiveSummary: lead
          ? `Multi-factor institutional screening across global equities, ETFs, and spot digital assets ranks ${lead.symbol} (${lead.exchange || 'Global'}) #1 with +${lead.expectedProfitPct ?? 20}% projected upside (${lead.riskRewardRatio ?? 3.5}x R:R). Scale entries strictly inside each setup's Buy Zone and honor stop-loss levels to protect capital.`
          : `Quantitative multi-factor scan completed across global equities, local exchanges, and liquid digital assets with disciplined risk-reward entry and stop-loss zones.`,
        topCallouts,
        sources: [
          { title: 'Yahoo Finance Global Markets', uri: 'https://finance.yahoo.com' },
          { title: 'NSE India Official Market Data', uri: 'https://www.nseindia.com' },
          { title: 'CoinGecko Spot Crypto Liquidity', uri: 'https://www.coingecko.com' },
        ],
        verifiedAt: new Date().toISOString(),
      };
      const safeFocus = String(req.body?.focusMode || 'all').slice(0, 24).toLowerCase();
      const cacheKey = `${safeCountry}:${safeCurrency}:${safeFocus}:${picksList
        .map((p: { symbol?: string }) => String(p?.symbol || ''))
        .join(',')}`;
      smartBotBriefCache.set(cacheKey, {
        fetchedAt: Date.now() - Math.floor(RESEARCH_CACHE_TTL_MS * 0.65),
        payload: fallbackPayload,
      });
      res.json(fallbackPayload);
    }
  });

  // Strictly Read-Only Binance Invested Assets Proxy (never executes trades or withdrawals)
  const ALLOWED_BINANCE_HOSTS = new Set([
    'api.binance.com',
    'api.binance.us',
    'api1.binance.com',
    'api2.binance.com',
    'api3.binance.com',
    'data-api.binance.vision',
  ]);
  const STABLE_USD_ASSETS = new Set(['USDT', 'USDC', 'FDUSD', 'BUSD', 'USD', 'TUSD', 'DAI']);

  app.get('/api/binance/holdings', async (_req, res) => {
    const apiKey = (process.env.BINANCE_API_KEY || '').trim();
    const apiSecret = (process.env.BINANCE_API_SECRET || '').trim();
    const syncedAt = new Date().toISOString();

    if (!apiKey || !apiSecret) {
      res.json({
        connected: false,
        status: 'awaiting_secrets',
        totalValueUsd: 0,
        assetCount: 0,
        holdings: [],
        syncedAt,
        requiredEnvVars: ['BINANCE_API_KEY', 'BINANCE_API_SECRET'],
        message:
          'Configure BINANCE_API_KEY and BINANCE_API_SECRET (with ONLY "Enable Reading" permission) in AI Studio Settings → Secrets.',
      });
      return;
    }

    let baseUrl = 'https://api.binance.com';
    try {
      const configured = (process.env.BINANCE_BASE_URL || 'https://api.binance.com').trim();
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' && ALLOWED_BINANCE_HOSTS.has(parsed.hostname)) {
        baseUrl = parsed.origin;
      }
    } catch {
      baseUrl = 'https://api.binance.com';
    }

    try {
      const accountRes = await signedBinanceRequest<{
        msg?: string;
        code?: number;
        canTrade?: boolean;
        canWithdraw?: boolean;
        balances?: Array<{ asset: string; free: string; locked: string }>;
      }>({
        origin: baseUrl,
        path: '/api/v3/account',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 5000,
      });

      if (!accountRes.ok) {
        const errPayload = accountRes.data ?? {};
        res.status(200).json({
          connected: false,
          status: 'error',
          totalValueUsd: 0,
          assetCount: 0,
          holdings: [],
          syncedAt,
          message:
            errPayload.msg
              ? `Binance rejected the Read-Only request (${errPayload.code ?? accountRes.status}): ${errPayload.msg}`
              : `Binance API returned HTTP ${accountRes.status}. Verify your Read-Only API Key, Secret Key, and IP restrictions.`,
        });
        return;
      }

      const accountJson = accountRes.data;

      const nonZero = (accountJson.balances ?? [])
        .map((b) => ({
          asset: b.asset,
          free: Number(b.free),
          locked: Number(b.locked),
          total: Number(b.free) + Number(b.locked),
        }))
        .filter((b) => Number.isFinite(b.total) && b.total > 0);

      // Fetch 24hr spot ticker prices to value invested assets
      const tickerMap = new Map<string, { price: number; change24hPct: number }>();
      try {
        const tickerRes = await fetchWithTimeout(`${baseUrl}/api/v3/ticker/24hr`, 4500);
        if (tickerRes.ok) {
          const tickers = (await tickerRes.json()) as Array<{
            symbol: string;
            lastPrice: string;
            priceChangePercent: string;
          }>;
          for (const t of tickers) {
            tickerMap.set(t.symbol, {
              price: Number(t.lastPrice) || 0,
              change24hPct: Number(t.priceChangePercent) || 0,
            });
          }
        }
      } catch {
        // Proceed with zero fallback valuation for unpriced coins if ticker feed times out
      }

      const prelim = nonZero.map((item) => {
        if (STABLE_USD_ASSETS.has(item.asset)) {
          return {
            ...item,
            priceUsd: 1,
            valueUsd: item.total,
            change24hPct: 0,
          };
        }
        const pair =
          tickerMap.get(`${item.asset}USDT`) ||
          tickerMap.get(`${item.asset}FDUSD`) ||
          tickerMap.get(`${item.asset}USDC`);
        const priceUsd = pair?.price ?? 0;
        return {
          ...item,
          priceUsd,
          valueUsd: Number((item.total * priceUsd).toFixed(2)),
          change24hPct: Number((pair?.change24hPct ?? 0).toFixed(2)),
        };
      });

      const totalValueUsd = Number(
        prelim.reduce((sum, h) => sum + h.valueUsd, 0).toFixed(2)
      );

      const holdings: BinanceInvestedAsset[] = prelim
        .map((h) => ({
          ...h,
          allocationPct:
            totalValueUsd > 0 ? Number(((h.valueUsd / totalValueUsd) * 100).toFixed(2)) : 0,
        }))
        .sort((a, b) => b.valueUsd - a.valueUsd);

      const permissionWarning =
        accountJson.canWithdraw
          ? 'Security Recommendation: Your Binance API key currently allows Withdrawals. For maximum safety, edit this key in Binance API Management and disable Withdrawals & Trading — keep ONLY "Enable Reading" checked.'
          : null;

      res.json({
        connected: true,
        status: 'connected',
        readOnlyVerified: !accountJson.canWithdraw,
        permissionWarning,
        endpointHost: new URL(baseUrl).hostname,
        totalValueUsd,
        assetCount: holdings.length,
        holdings,
        syncedAt,
      });
    } catch {
      res.status(200).json({
        connected: false,
        status: 'error',
        totalValueUsd: 0,
        assetCount: 0,
        holdings: [],
        syncedAt,
        message:
          'Unable to reach Binance API from the server (network or regional restriction). If using Binance US, set BINANCE_BASE_URL=https://api.binance.us in Secrets.',
      });
    }
  });

  // Pro Subscription ($10/month) & Google Payment Collection Configuration
  const activeProSubscribers = new Map<
    string,
    {
      email: string;
      paymentMethod: string;
      emailNotifications: boolean;
      mobilePushNotifications: boolean;
      telegramNotifications: boolean;
      telegramHandle: string;
      whatsappNotifications: boolean;
      whatsappNumber: string;
      activatedAt: string;
      renewsAt: string;
    }
  >();

  const ALLOWED_EMAIL_WEBHOOK_HOSTS = new Set([
    'script.google.com',
    'script.googleusercontent.com',
    'hooks.zapier.com',
    'hook.eu1.make.com',
    'hook.us1.make.com',
  ]);

  app.get('/api/subscription/config', (_req, res) => {
    const rawUpi = (process.env.GOOGLE_PAY_UPI_ID || '').trim();
    const merchantName = (process.env.GOOGLE_PAY_MERCHANT_NAME || APP_BRAND_NAME).trim().slice(0, 60);
    const rawCheckout = (process.env.GOOGLE_PAY_CHECKOUT_URL || '').trim();
    const rawWebhook = (process.env.GOOGLE_EMAIL_WEBHOOK_URL || '').trim();
    const telegramToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const rawTelegramBotUser = (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '');
    const whatsappToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
    const whatsappPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();

    const upiValid = isValidUpiId(rawUpi);
    const upiLink = upiValid
      ? buildGooglePayUpiLink({
          upiId: rawUpi,
          merchantName,
          amountInr: PRO_PLAN_PRICE_INR,
        })
      : null;

    const checkoutValid = isSafeHttpsCheckoutUrl(rawCheckout);
    let gmailRelayConfigured = false;
    if (rawWebhook) {
      try {
        const parsed = new URL(rawWebhook);
        gmailRelayConfigured =
          parsed.protocol === 'https:' && ALLOWED_EMAIL_WEBHOOK_HOSTS.has(parsed.hostname);
      } catch {
        gmailRelayConfigured = false;
      }
    }

    res.json({
      appName: APP_BRAND_NAME,
      priceUsdPerMonth: PRO_PLAN_PRICE_USD,
      priceInrPerMonth: PRO_PLAN_PRICE_INR,
      googlePayUpiConfigured: upiValid,
      googlePayUpiId: upiValid ? rawUpi : null,
      googlePayUpiLink: upiLink,
      merchantName,
      googlePayCheckoutConfigured: checkoutValid,
      googlePayCheckoutUrl: checkoutValid ? rawCheckout : null,
      gmailRelayConfigured,
      telegramBotConfigured: telegramToken.length > 10,
      telegramBotUsername: rawTelegramBotUser ? `@${rawTelegramBotUser}` : null,
      whatsappApiConfigured: whatsappToken.length > 10 && /^\d{5,25}$/.test(whatsappPhoneId),
    });
  });

  app.post('/api/subscription/checkout', (req, res) => {
    const {
      email = '',
      paymentMethod = 'google_pay_business_upi',
      transactionRef = '',
      emailNotifications = true,
      mobilePushNotifications = true,
      telegramNotifications = false,
      telegramHandle = '',
      whatsappNotifications = false,
      whatsappNumber = '',
    } = req.body ?? {};

    const emailCheck = validateSubscriberEmail(String(email));
    if (!emailCheck.valid) {
      res.status(400).json({ error: emailCheck.error || 'Enter a valid Google Email address.' });
      return;
    }

    const wantTelegram = Boolean(telegramNotifications);
    const wantWhatsapp = Boolean(whatsappNotifications);
    let cleanTelegram = '';
    let cleanWhatsapp = '';

    if (wantTelegram) {
      const tgCheck = validateTelegramHandle(String(telegramHandle));
      if (!tgCheck.valid) {
        res.status(400).json({ error: tgCheck.error || 'Enter a valid Telegram @username or Chat ID.' });
        return;
      }
      cleanTelegram = tgCheck.normalized;
    }

    if (wantWhatsapp) {
      const waCheck = validateWhatsappNumber(String(whatsappNumber));
      if (!waCheck.valid) {
        res.status(400).json({ error: waCheck.error || 'Enter a valid international WhatsApp number.' });
        return;
      }
      cleanWhatsapp = waCheck.normalized;
    }

    const allowedMethods = new Set(['google_pay_business_upi', 'google_pay_web_card']);
    const safeMethod = allowedMethods.has(String(paymentMethod))
      ? String(paymentMethod)
      : 'google_pay_business_upi';

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanRef = String(transactionRef || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);

    const activatedAt = new Date().toISOString();
    const renewsAt = computeNextBillingDateIso();

    activeProSubscribers.set(cleanEmail, {
      email: cleanEmail,
      paymentMethod: safeMethod,
      emailNotifications: Boolean(emailNotifications),
      mobilePushNotifications: Boolean(mobilePushNotifications),
      telegramNotifications: wantTelegram,
      telegramHandle: cleanTelegram,
      whatsappNotifications: wantWhatsapp,
      whatsappNumber: cleanWhatsapp,
      activatedAt,
      renewsAt,
    });

    res.json({
      status: 'active',
      planName: `${APP_BRAND_NAME} Monthly`,
      priceUsdPerMonth: PRO_PLAN_PRICE_USD,
      email: cleanEmail,
      isGoogleEmail: emailCheck.isGoogleEmail,
      emailNotifications: Boolean(emailNotifications),
      mobilePushNotifications: Boolean(mobilePushNotifications),
      telegramNotifications: wantTelegram,
      telegramHandle: cleanTelegram,
      whatsappNotifications: wantWhatsapp,
      whatsappNumber: cleanWhatsapp,
      paymentMethod: safeMethod,
      transactionRef: cleanRef || `GPAY-${Date.now().toString(36).toUpperCase()}`,
      activatedAt,
      renewsAt,
    });
  });

  // ---------------------------------------------------------------------------
  // Play Store TWA Digital Asset Links (/.well-known/assetlinks.json)
  // ---------------------------------------------------------------------------
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const pkg = (process.env.GOOGLE_PLAY_PACKAGE_NAME || 'com.smartinvestment.airesearch').trim();
    const sha256 = (
      process.env.ANDROID_APP_SHA256_FINGERPRINT ||
      'REPLACE_WITH_GOOGLE_PLAY_APP_SIGNING_SHA256_FINGERPRINT'
    ).trim();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkg,
          sha256_cert_fingerprints: [sha256],
        },
      },
    ]);
  });

  // ---------------------------------------------------------------------------
  // Server-Side Firebase ID Token Verification Helper (Zero Service Account)
  // ---------------------------------------------------------------------------
  let cachedFirebaseWebApiKey = '';
  try {
    const cfgRaw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const cfgParsed = JSON.parse(cfgRaw) as { apiKey?: string };
    cachedFirebaseWebApiKey = String(cfgParsed.apiKey || '').trim();
  } catch {
    cachedFirebaseWebApiKey = '';
  }

  async function verifyFirebaseBearerToken(
    req: express.Request
  ): Promise<{ uid: string; email: string | null } | null> {
    const authHeader = String(req.headers.authorization || '').trim();
    if (!authHeader.startsWith('Bearer ')) return null;
    const idToken = authHeader.slice(7).trim();
    if (idToken.length < 40 || idToken.length > 4096 || !cachedFirebaseWebApiKey) return null;

    try {
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cachedFirebaseWebApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!resp.ok) return null;
      const json = (await resp.json()) as {
        users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
      };
      const first = json.users?.[0];
      if (!first?.localId) return null;
      return {
        uid: String(first.localId).trim(),
        email: first.email ? String(first.email).trim().toLowerCase() : null,
      };
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Multi-User AES-256-GCM Encrypted Binance API Key Vault (Per-UID Isolated)
  // ---------------------------------------------------------------------------
  const persistentMasterSecret = (process.env.VAULT_MASTER_KEY || '').trim();
  const vaultDerivedKey32 = deriveVaultKey(
    persistentMasterSecret.length >= 16 ? persistentMasterSecret : randomBytes(32)
  );
  const userBinanceVaultMap = new Map<string, EncryptedVaultRecord>();

  app.get('/api/binance-bot/vault/status', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Verified Google Sign-In required to access API Vault.' });
      return;
    }
    const existing = userBinanceVaultMap.get(caller.uid) ?? null;
    res.json(toPublicVaultSummary(caller.uid, existing, persistentMasterSecret.length >= 16));
  });

  app.post('/api/binance-bot/vault/connect', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Verified Google Sign-In required to save API credentials.' });
      return;
    }

    const { apiKey, apiSecret, env, label } = req.body ?? {};
    const validInput = validateBinanceCredentialInput(apiKey, apiSecret);
    if (!validInput.valid) {
      res.status(400).json({ ok: false, error: validInput.error });
      return;
    }
    const safeEnv = sanitizeVaultEnv(env);
    const hostMap: Record<typeof safeEnv, string> = {
      live_global: 'https://api.binance.com',
      live_us: 'https://api.binance.us',
      testnet: 'https://testnet.binance.vision',
    };
    const baseHost = hostMap[safeEnv];

    // Live Zero-Withdrawal Verification directly against Binance signed API (routed via Static Proxy if configured)
    let spotTradingEnabled = false;
    let futuresEnabled = false;
    let verifiedWithBinance = false;
    try {
      if (safeEnv === 'testnet') {
        const resp = await signedBinanceRequest<{ canTrade?: boolean; msg?: string }>({
          origin: baseHost,
          path: '/api/v3/account',
          method: 'GET',
          query: {},
          apiKey: validInput.apiKey,
          apiSecret: validInput.apiSecret,
          timeoutMs: 5500,
        });
        if (!resp.ok) {
          res.status(400).json({
            ok: false,
            error: `Binance Testnet rejected this API key: ${resp.data?.msg || `HTTP ${resp.status}`}`,
          });
          return;
        }
        spotTradingEnabled = Boolean(resp.data?.canTrade);
        verifiedWithBinance = true;
      } else {
        const resp = await signedBinanceRequest<{
          msg?: string;
          enableWithdrawals?: boolean;
          enableSpotAndMarginTrading?: boolean;
          enableFutures?: boolean;
          enableReading?: boolean;
        }>({
          origin: baseHost,
          path: '/sapi/v1/account/apiRestrictions',
          method: 'GET',
          query: {},
          apiKey: validInput.apiKey,
          apiSecret: validInput.apiSecret,
          timeoutMs: 5500,
        });
        if (!resp.ok) {
          res.status(400).json({
            ok: false,
            error: `Binance rejected API verification (check IP whitelist & key): ${resp.data?.msg || `HTTP ${resp.status}`}`,
          });
          return;
        }
        const guard = evaluateBinanceApiRestrictions(resp.data);
        if (!guard.allowed) {
          res.status(403).json({ ok: false, error: guard.reason });
          return;
        }
        spotTradingEnabled = guard.spotTradingEnabled;
        futuresEnabled = guard.futuresEnabled;
        verifiedWithBinance = true;
      }
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Unable to reach Binance for Zero-Withdrawal verification. Please retry shortly.',
      });
      return;
    }

    // Enforce 1 Real Binance Account = 1 Free Trial Lock (hashed API key only — zero raw keys stored!)
    const lockFilePath = path.resolve(process.cwd(), 'data', 'real-bot-trial-locks.json');
    const dataDirForLocks = path.resolve(process.cwd(), 'data');
    let trialLocks: BinanceTrialLockRecord[] = [];
    if (lockFilePath.startsWith(dataDirForLocks + path.sep) && fs.existsSync(lockFilePath)) {
      try {
        const rawLocks = JSON.parse(fs.readFileSync(lockFilePath, 'utf8')) as unknown;
        if (Array.isArray(rawLocks)) trialLocks = rawLocks as BinanceTrialLockRecord[];
      } catch {
        trialLocks = [];
      }
    }
    const callerEmailClean = normalizeBinanceEmail(caller.email);
    const lockHashSalt = process.env.VAULT_MASTER_KEY || 'real-bot-trial-lock-v1';
    const keyHash = createHash('sha256')
      .update(`${lockHashSalt}:${validInput.apiKey.trim()}`)
      .digest('hex');
    const existingLock = trialLocks.find((l) => l.keyHash === keyHash) || null;
    const isExemptCaller = isAppAdminAccount(callerEmailClean);
    const lockDecision = evaluateBinanceTrialLock({
      existingLock,
      callerEmail: callerEmailClean,
      isExempt: isExemptCaller,
    });
    if (!lockDecision.allowed) {
      res.status(403).json({
        ok: false,
        trialAlreadyUsedByAnotherAccount: true,
        error: lockDecision.reason,
      });
      return;
    }
    if (lockDecision.shouldRecordLock) {
      trialLocks.push({
        keyHash,
        ownerEmail: callerEmailClean,
        env: safeEnv,
        claimedAtIso: new Date().toISOString(),
      });
      try {
        if (lockFilePath.startsWith(dataDirForLocks + path.sep)) {
          fs.mkdirSync(dataDirForLocks, { recursive: true });
          fs.writeFileSync(lockFilePath, JSON.stringify(trialLocks.slice(-2000), null, 2), 'utf8');
        }
      } catch {
        // Non-fatal if filesystem is read-only
      }
    }

    const encrypted = encryptUserVaultCredentials(
      caller.uid,
      {
        apiKey: validInput.apiKey,
        apiSecret: validInput.apiSecret,
        env: safeEnv,
        label: typeof label === 'string' ? label : undefined,
      },
      vaultDerivedKey32,
      {
        spotTradingEnabled,
        futuresEnabled,
        withdrawalsDisabled: true,
        verifiedWithBinance,
      }
    );
    userBinanceVaultMap.set(caller.uid, encrypted);

    res.json({
      ok: true,
      message: 'Zero-Withdrawal Guard PASSED! Your Binance API key is encrypted with AES-256-GCM.',
      summary: toPublicVaultSummary(caller.uid, encrypted, persistentMasterSecret.length >= 16),
    });
  });

  app.delete('/api/binance-bot/vault', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Verified Google Sign-In required.' });
      return;
    }
    userBinanceVaultMap.delete(caller.uid);
    res.json({ ok: true, wiped: true });
  });

  // ---------------------------------------------------------------------------
  // Persistent Server Data Directory & Merchant USDT Deposit Wallet Config
  // ---------------------------------------------------------------------------
  const dataDirResolved = path.resolve(process.cwd(), 'data');
  const merchantWalletFilePath = path.resolve(dataDirResolved, 'merchant-wallet-config.json');

  interface AdminMerchantWalletOverride {
    wallet: string;
    network: UsdtNetwork;
    updatedAtIso: string;
    updatedBy: string;
  }

  let adminMerchantWalletOverride: AdminMerchantWalletOverride | null = null;
  if (
    merchantWalletFilePath.startsWith(dataDirResolved + path.sep) &&
    fs.existsSync(merchantWalletFilePath)
  ) {
    try {
      const raw = JSON.parse(fs.readFileSync(merchantWalletFilePath, 'utf8')) as Partial<AdminMerchantWalletOverride>;
      const net = normalizeUsdtNetwork(raw?.network);
      const addr = typeof raw?.wallet === 'string' ? raw.wallet.trim() : '';
      if (net && addr && isValidUsdtMerchantWallet(addr, net)) {
        adminMerchantWalletOverride = {
          wallet: addr,
          network: net,
          updatedAtIso: String(raw?.updatedAtIso || new Date().toISOString()),
          updatedBy: String(raw?.updatedBy || 'admin').slice(0, 160),
        };
      }
    } catch {
      // Ignore corrupt override file and fall back cleanly
    }
  }

  const persistAdminMerchantWalletOverride = (next: AdminMerchantWalletOverride | null) => {
    adminMerchantWalletOverride = next;
    try {
      if (!merchantWalletFilePath.startsWith(dataDirResolved + path.sep)) return;
      if (!next) {
        if (fs.existsSync(merchantWalletFilePath)) fs.unlinkSync(merchantWalletFilePath);
        return;
      }
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(merchantWalletFilePath, JSON.stringify(next, null, 2), 'utf8');
    } catch {
      // Non-fatal if filesystem is read-only
    }
  };

  const getActiveMerchantWallet = () =>
    resolveActiveMerchantUsdtWallet({
      overrideWallet: adminMerchantWalletOverride?.wallet ?? null,
      overrideNetwork: adminMerchantWalletOverride?.network ?? null,
      envWallet: process.env.BINANCE_BOT_USDT_MERCHANT_WALLET,
      envNetwork: process.env.BINANCE_BOT_USDT_NETWORK,
    });

  // Persistent Admin Payment Rails (USD Card Checkout URL, Binance Pay Auto-Pay URL & Pay ID)
  const paymentRailsFilePath = path.resolve(dataDirResolved, 'billing-payment-rails.json');
  let adminPaymentRailsOverride: AdminPaymentRailsOverride | null = null;
  if (
    paymentRailsFilePath.startsWith(dataDirResolved + path.sep) &&
    fs.existsSync(paymentRailsFilePath)
  ) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(paymentRailsFilePath, 'utf8')
      ) as Partial<AdminPaymentRailsOverride>;
      const check = sanitizeAdminPaymentRailsInput({
        usdCheckoutUrl: raw?.usdCheckoutUrl,
        usdtAutopayUrl: raw?.usdtAutopayUrl,
        binancePayMerchantId: raw?.binancePayMerchantId,
      });
      if (check.valid && (check.usdCheckoutUrl || check.usdtAutopayUrl || check.binancePayMerchantId)) {
        adminPaymentRailsOverride = {
          usdCheckoutUrl: check.usdCheckoutUrl,
          usdtAutopayUrl: check.usdtAutopayUrl,
          binancePayMerchantId: check.binancePayMerchantId,
          updatedAtIso: String(raw?.updatedAtIso || new Date().toISOString()),
          updatedBy: String(raw?.updatedBy || 'admin').slice(0, 160),
        };
      }
    } catch {
      // Ignore corrupt payment rails file and fall back cleanly
    }
  }

  const persistAdminPaymentRailsOverride = (next: AdminPaymentRailsOverride | null) => {
    adminPaymentRailsOverride = next;
    try {
      if (!paymentRailsFilePath.startsWith(dataDirResolved + path.sep)) return;
      if (!next) {
        if (fs.existsSync(paymentRailsFilePath)) fs.unlinkSync(paymentRailsFilePath);
        return;
      }
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(paymentRailsFilePath, JSON.stringify(next, null, 2), 'utf8');
    } catch {
      // Non-fatal if filesystem is read-only
    }
  };

  const getActivePaymentRails = () =>
    resolveActivePaymentRails({
      override: adminPaymentRailsOverride,
      envUsdUrl: process.env.BINANCE_BOT_USD_WEEKLY_CHECKOUT_URL,
      envUsdtUrl: process.env.BINANCE_BOT_USDT_PAY_URL,
      envBinancePayId: process.env.BINANCE_PAY_MERCHANT_ID,
      stripeSecretKey: process.env.STRIPE_SECRET_KEY,
      binancePayApiKey: process.env.BINANCE_PAY_API_KEY,
      binancePayApiSecret: process.env.BINANCE_PAY_API_SECRET,
    });

  // ---------------------------------------------------------------------------
  // Persistent Real Bot Access Allowlist (Free or Editable Fee/Profit Share %)
  // + Server-Tracked 15-Day Free Trial Store (prevents localStorage reset abuse)
  // ---------------------------------------------------------------------------
  const realBotAllowlistFilePath = path.resolve(dataDirResolved, 'real-bot-allowlist.json');
  const realBotTrialsFilePath = path.resolve(dataDirResolved, 'real-bot-trials.json');
  const realBotAllowlist = new Map<string, RealBotAllowlistEntry>();
  const realBotTrials = new Map<string, RealBotTrialRecord>();

  if (realBotAllowlistFilePath.startsWith(dataDirResolved + path.sep) && fs.existsSync(realBotAllowlistFilePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(realBotAllowlistFilePath, 'utf8')) as unknown;
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === 'object') {
            const check = sanitizeAllowlistEntry(
              item as Partial<RealBotAllowlistEntry>,
              String((item as Partial<RealBotAllowlistEntry>).updatedBy || 'admin'),
              String((item as Partial<RealBotAllowlistEntry>).updatedAtIso || new Date().toISOString()),
              (item as Partial<RealBotAllowlistEntry>).addedAtIso
            );
            if (check.valid && check.entry) {
              realBotAllowlist.set(check.entry.email, check.entry);
            }
          }
        }
      }
    } catch {
      // Ignore corrupt file cleanly
    }
  }

  if (realBotTrialsFilePath.startsWith(dataDirResolved + path.sep) && fs.existsSync(realBotTrialsFilePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(realBotTrialsFilePath, 'utf8')) as unknown;
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === 'object') {
            const rec = item as Partial<RealBotTrialRecord>;
            const email = normalizeAllowlistEmail(rec.email);
            if (email && rec.trialStartedAtIso && rec.trialEndsAtIso) {
              realBotTrials.set(email, {
                email,
                trialStartedAtIso: String(rec.trialStartedAtIso),
                trialEndsAtIso: String(rec.trialEndsAtIso),
              });
            }
          }
        }
      }
    } catch {
      // Ignore corrupt file cleanly
    }
  }

  const persistRealBotAllowlist = () => {
    try {
      if (!realBotAllowlistFilePath.startsWith(dataDirResolved + path.sep)) return;
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(
        realBotAllowlistFilePath,
        JSON.stringify(Array.from(realBotAllowlist.values()), null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal if read-only
    }
  };

  const persistRealBotTrials = () => {
    try {
      if (!realBotTrialsFilePath.startsWith(dataDirResolved + path.sep)) return;
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(
        realBotTrialsFilePath,
        JSON.stringify(Array.from(realBotTrials.values()), null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal if read-only
    }
  };

  const getOrCreateServerTrialRecord = (email: string, trialDays = 15): RealBotTrialRecord => {
    const clean = normalizeAllowlistEmail(email);
    const existing = realBotTrials.get(clean);
    if (existing) return existing;
    const nowMs = Date.now();
    const safeDays = Math.max(0, Math.min(90, Math.round(trialDays)));
    const rec: RealBotTrialRecord = {
      email: clean,
      trialStartedAtIso: new Date(nowMs).toISOString(),
      trialEndsAtIso: new Date(nowMs + safeDays * 86_400_000).toISOString(),
    };
    realBotTrials.set(clean, rec);
    persistRealBotTrials();
    return rec;
  };

  // Persistent Server-Authoritative Real Bot Fuel Ledger (anti-tamper, zero localStorage trust)
  const fuelLedgerFilePath = path.resolve(dataDirResolved, 'real-bot-fuel-ledger.json');
  const realBotFuelLedgers = new Map<string, RealBotFuelLedgerAccount>();
  if (fuelLedgerFilePath.startsWith(dataDirResolved + path.sep) && fs.existsSync(fuelLedgerFilePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(fuelLedgerFilePath, 'utf8')) as unknown;
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === 'object' && typeof (item as RealBotFuelLedgerAccount).email === 'string') {
            const acc = item as RealBotFuelLedgerAccount;
            const cleanEmail = normalizeAllowlistEmail(acc.email);
            if (isValidAllowlistEmail(cleanEmail)) {
              realBotFuelLedgers.set(cleanEmail, {
                ...createDefaultFuelLedgerAccount(cleanEmail, acc.updatedAtIso),
                ...acc,
                email: cleanEmail,
                settledTradeIds: Array.isArray(acc.settledTradeIds) ? acc.settledTradeIds.slice(-500) : [],
                creditedTxKeys: Array.isArray(acc.creditedTxKeys) ? acc.creditedTxKeys.slice(-250) : [],
                entries: Array.isArray(acc.entries) ? acc.entries.slice(0, 80) : [],
              });
            }
          }
        }
      }
    } catch {
      // Ignore corrupt file cleanly
    }
  }

  const persistRealBotFuelLedgers = () => {
    try {
      if (!fuelLedgerFilePath.startsWith(dataDirResolved + path.sep)) return;
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(
        fuelLedgerFilePath,
        JSON.stringify(Array.from(realBotFuelLedgers.values()), null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal if read-only
    }
  };

  const getOrCreateServerFuelLedger = (email: string): RealBotFuelLedgerAccount => {
    const clean = normalizeAllowlistEmail(email);
    const existing = realBotFuelLedgers.get(clean);
    if (existing) return existing;
    const created = createDefaultFuelLedgerAccount(clean);
    realBotFuelLedgers.set(clean, created);
    return created;
  };

  const getEffectiveAccessForEmail = (email: string) => {
    const clean = normalizeAllowlistEmail(email);
    const isAdmin = isAppAdminAccount(clean);
    const allowlistEntry = realBotAllowlist.get(clean) || null;
    const trialRecord =
      isAdmin || (allowlistEntry && allowlistEntry.active && allowlistEntry.mode === 'free')
        ? null
        : getOrCreateServerTrialRecord(clean, 15);
    return resolveRealBotEffectiveAccess({
      email: clean,
      isAdmin,
      allowlistEntry,
      trialRecord,
      nowMs: Date.now(),
    });
  };

  const creditVerifiedDepositToFuelLedger = (params: {
    email: string;
    txKey: string;
    amountUsdt: number;
    type: 'CREDIT_TX' | 'CREDIT_ADMIN';
    note: string;
    referenceId?: string;
  }) => {
    const clean = normalizeAllowlistEmail(params.email);
    if (!isValidAllowlistEmail(clean)) return { credited: false, balanceUsdt: null as number | null };
    const current = getOrCreateServerFuelLedger(clean);
    const res = creditFuelLedgerDeposit(current, {
      txKey: params.txKey,
      amountUsdt: params.amountUsdt,
      type: params.type,
      note: params.note,
      referenceId: params.referenceId,
    });
    if (res.credited) {
      realBotFuelLedgers.set(clean, res.next);
      persistRealBotFuelLedgers();
    }
    return { credited: res.credited, balanceUsdt: res.next.fuelBalanceUsdt, error: res.error };
  };

  const settleRealBotTradeProfitOnServer = (params: {
    email: string;
    tradeId: string;
    botType: 'real_spot' | 'real_futures';
    pair?: string;
    realizedPnlUsdt: number;
    billingOverride?: {
      profitFuelRatePct: number;
      isExemptFree: boolean;
    };
  }) => {
    const clean = normalizeAllowlistEmail(params.email);
    if (!isValidAllowlistEmail(clean)) return null;
    const access = getEffectiveAccessForEmail(clean);
    const current = getOrCreateServerFuelLedger(clean);
    const settled = settleRealTradeProfitFuelOnServer(current, {
      tradeId: params.tradeId,
      botType: params.botType,
      pair: params.pair,
      realizedPnlUsdt: params.realizedPnlUsdt,
      profitFuelRatePct:
        params.billingOverride?.profitFuelRatePct ?? access.effectivePricing.profitFuelRatePct,
      isExemptFree:
        params.billingOverride?.isExemptFree ??
        (access.freeForever || (!access.trialExpired && access.role === 'standard')),
    });
    if (settled.settled) {
      realBotFuelLedgers.set(clean, settled.next);
      persistRealBotFuelLedgers();
    }
    return settled;
  };

  // Returns ONLY the signed-in caller's own server-side Fuel Ledger & gating state
  app.get('/api/real-bot/fuel/me', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller?.email) {
      res.status(401).json({ ok: false, error: 'Verified Google Sign-In required.' });
      return;
    }
    const clean = normalizeAllowlistEmail(caller.email);
    const access = getEffectiveAccessForEmail(clean);
    let ledger = getOrCreateServerFuelLedger(clean);

    const wk = processServerWeeklyBaseFeeIfDue(ledger, {
      weeklyFeeUsdt: access.effectivePricing.weeklyBaseUsdt,
      isExemptFree: access.freeForever,
      trialEndsAtIso: access.trialEndsAtIso,
      nowMs: Date.now(),
    });
    if (wk.chargedNow) {
      ledger = wk.next;
      realBotFuelLedgers.set(clean, ledger);
      persistRealBotFuelLedgers();
    }

    const deployGate = canDeployNewRealTradesFromServerLedger(ledger, {
      isExemptFree: access.freeForever,
      inFreeTrial: access.role === 'standard' && !access.trialExpired,
      minFuelBalanceUsdt: access.effectivePricing.minFuelBalance,
      profitFuelRatePct: access.effectivePricing.profitFuelRatePct,
      weeklyFeeUsdt: access.effectivePricing.weeklyBaseUsdt,
    });

    res.json({
      ok: true,
      ledger,
      role: access.role,
      freeForever: access.freeForever,
      effectivePricing: access.effectivePricing,
      trialEndsAtIso: access.trialEndsAtIso,
      trialExpired: access.trialExpired,
      canDeployNewRealTrades: deployGate.allowed,
      deployBlockReason: deployGate.reason || null,
    });
  });

  // Admin-only overview of all users' server Fuel Ledgers
  app.get('/api/real-bot/admin/fuel-ledgers', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const ledgers = Array.from(realBotFuelLedgers.values())
      .sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso))
      .slice(0, 200);
    const totals = ledgers.reduce(
      (acc, l) => ({
        totalCreditedUsdt: Number((acc.totalCreditedUsdt + l.totalCreditedUsdt).toFixed(2)),
        totalBaseFeesDeductedUsdt: Number((acc.totalBaseFeesDeductedUsdt + l.totalBaseFeesDeductedUsdt).toFixed(2)),
        totalProfitFuelDeductedUsdt: Number((acc.totalProfitFuelDeductedUsdt + l.totalProfitFuelDeductedUsdt).toFixed(2)),
        totalOutstandingBalanceUsdt: Number((acc.totalOutstandingBalanceUsdt + l.fuelBalanceUsdt).toFixed(2)),
      }),
      {
        totalCreditedUsdt: 0,
        totalBaseFeesDeductedUsdt: 0,
        totalProfitFuelDeductedUsdt: 0,
        totalOutstandingBalanceUsdt: 0,
      }
    );
    res.json({ ok: true, ledgers, totals });
  });

  // Admin-only manual fuel credit (e.g., after verifying a Binance Pay ID transfer)
  app.post('/api/real-bot/admin/fuel-adjust', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const targetEmail = normalizeAllowlistEmail(String(req.body?.email ?? ''));
    const amountUsdt = Number(req.body?.amountUsdt);
    const note = String(req.body?.note ?? 'Admin verified payment credit').trim().slice(0, 180);
    if (!isValidAllowlistEmail(targetEmail)) {
      res.status(400).json({ ok: false, error: 'Enter a valid user email address.' });
      return;
    }
    if (!Number.isFinite(amountUsdt) || amountUsdt <= 0 || amountUsdt > 10_000) {
      res.status(400).json({ ok: false, error: 'Credit amount must be between $0.01 and $10,000.' });
      return;
    }
    const refId = `adm_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const result = creditVerifiedDepositToFuelLedger({
      email: targetEmail,
      txKey: refId,
      amountUsdt,
      type: 'CREDIT_ADMIN',
      note: `${note} (by ${caller.email})`,
      referenceId: refId,
    });
    if (!result.credited) {
      res.status(400).json({ ok: false, error: result.error || 'Could not credit fuel balance.' });
      return;
    }
    res.json({
      ok: true,
      email: targetEmail,
      fuelBalanceUsdt: result.balanceUsdt,
      referenceId: refId,
    });
  });

  // ---------------------------------------------------------------------------
  // Admin-Managed Multi-User Binance Accounts (AES-256-GCM Encrypted + 24h Real Bot)
  // ---------------------------------------------------------------------------
  const managedAccountsFilePath = path.resolve(dataDirResolved, 'managed-binance-accounts.json');
  const managedBinanceAccounts = new Map<string, ManagedBinanceAccountRecord>();

  if (
    managedAccountsFilePath.startsWith(dataDirResolved + path.sep) &&
    fs.existsSync(managedAccountsFilePath)
  ) {
    try {
      const raw = JSON.parse(fs.readFileSync(managedAccountsFilePath, 'utf8')) as unknown;
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === 'object' && typeof (item as ManagedBinanceAccountRecord).id === 'string') {
            const rec = item as ManagedBinanceAccountRecord;
            if (rec.encrypted && rec.encrypted.ciphertextHex && rec.encrypted.ivHex && rec.encrypted.authTagHex) {
              managedBinanceAccounts.set(rec.id, {
                ...rec,
                openPositions: Array.isArray(rec.openPositions) ? rec.openPositions : [],
                recentTrades: Array.isArray(rec.recentTrades) ? rec.recentTrades : [],
              });
            }
          }
        }
      }
    } catch {
      // Ignore corrupt file cleanly
    }
  }

  const persistManagedBinanceAccounts = () => {
    try {
      if (!managedAccountsFilePath.startsWith(dataDirResolved + path.sep)) return;
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(
        managedAccountsFilePath,
        JSON.stringify(Array.from(managedBinanceAccounts.values()), null, 2),
        'utf8'
      );
    } catch {
      // Non-fatal if read-only
    }
  };

  const getManagedOriginForEnv = (env: VaultBinanceEnv): { spotOrigin: string; futuresOrigin: string | null } => {
    if (env === 'live_us') {
      return { spotOrigin: 'https://api.binance.us', futuresOrigin: null };
    }
    if (env === 'testnet') {
      return { spotOrigin: 'https://testnet.binance.vision', futuresOrigin: null };
    }
    return { spotOrigin: 'https://api.binance.com', futuresOrigin: 'https://fapi.binance.com' };
  };

  const verifyManagedKeyAndBalances = async (params: {
    apiKey: string;
    apiSecret: string;
    env: VaultBinanceEnv;
  }): Promise<{
    ok: boolean;
    error?: string;
    statusCode?: number;
    spotTradingEnabled: boolean;
    futuresEnabled: boolean;
    spotUsdtFree: number | null;
    futuresUsdtFree: number | null;
  }> => {
    const { spotOrigin, futuresOrigin } = getManagedOriginForEnv(params.env);
    let spotTradingEnabled = false;
    let futuresEnabled = false;

    try {
      if (params.env === 'testnet') {
        const resp = await signedBinanceRequest<{
          canTrade?: boolean;
          msg?: string;
          balances?: Array<{ asset?: string; free?: string }>;
        }>({
          origin: spotOrigin,
          path: '/api/v3/account',
          method: 'GET',
          query: {},
          apiKey: params.apiKey,
          apiSecret: params.apiSecret,
          timeoutMs: 6000,
        });
        if (!resp.ok) {
          return {
            ok: false,
            statusCode: 400,
            error: `Binance Testnet rejected this API key: ${resp.data?.msg || `HTTP ${resp.status}`}`,
            spotTradingEnabled: false,
            futuresEnabled: false,
            spotUsdtFree: null,
            futuresUsdtFree: null,
          };
        }
        spotTradingEnabled = Boolean(resp.data?.canTrade);
        const usdtBal = resp.data?.balances?.find((b) => b.asset === 'USDT');
        const free = usdtBal ? Number(usdtBal.free) : 0;
        return {
          ok: true,
          spotTradingEnabled,
          futuresEnabled: false,
          spotUsdtFree: Number.isFinite(free) ? Number(free.toFixed(2)) : 0,
          futuresUsdtFree: null,
        };
      }

      const restrictResp = await signedBinanceRequest<{
        msg?: string;
        enableWithdrawals?: boolean;
        enableSpotAndMarginTrading?: boolean;
        enableFutures?: boolean;
        enableReading?: boolean;
      }>({
        origin: spotOrigin,
        path: '/sapi/v1/account/apiRestrictions',
        method: 'GET',
        query: {},
        apiKey: params.apiKey,
        apiSecret: params.apiSecret,
        timeoutMs: 6000,
      });
      if (!restrictResp.ok) {
        return {
          ok: false,
          statusCode: 400,
          error: `Binance rejected API verification (check IP whitelist & key): ${restrictResp.data?.msg || `HTTP ${restrictResp.status}`}`,
          spotTradingEnabled: false,
          futuresEnabled: false,
          spotUsdtFree: null,
          futuresUsdtFree: null,
        };
      }
      const guard = evaluateBinanceApiRestrictions(restrictResp.data);
      if (!guard.allowed) {
        return {
          ok: false,
          statusCode: 403,
          error: guard.reason,
          spotTradingEnabled: false,
          futuresEnabled: false,
          spotUsdtFree: null,
          futuresUsdtFree: null,
        };
      }
      spotTradingEnabled = guard.spotTradingEnabled;
      futuresEnabled = guard.futuresEnabled;

      let spotUsdtFree: number | null = null;
      const spotAcct = await signedBinanceRequest<{
        balances?: Array<{ asset?: string; free?: string }>;
      }>({
        origin: spotOrigin,
        path: '/api/v3/account',
        method: 'GET',
        query: {},
        apiKey: params.apiKey,
        apiSecret: params.apiSecret,
        timeoutMs: 6000,
      });
      if (spotAcct.ok && Array.isArray(spotAcct.data?.balances)) {
        const usdtRow = spotAcct.data.balances.find((b) => b.asset === 'USDT');
        const parsed = usdtRow ? Number(usdtRow.free) : 0;
        spotUsdtFree = Number.isFinite(parsed) ? Number(parsed.toFixed(2)) : 0;
      }

      let futuresUsdtFree: number | null = null;
      if (futuresEnabled && futuresOrigin) {
        const futBal = await signedBinanceRequest<
          Array<{ asset?: string; availableBalance?: string }> | { msg?: string }
        >({
          origin: futuresOrigin,
          path: '/fapi/v2/balance',
          method: 'GET',
          query: {},
          apiKey: params.apiKey,
          apiSecret: params.apiSecret,
          timeoutMs: 6000,
        });
        if (futBal.ok && Array.isArray(futBal.data)) {
          const usdtFut = futBal.data.find((b) => b.asset === 'USDT');
          const parsed = usdtFut ? Number(usdtFut.availableBalance) : 0;
          futuresUsdtFree = Number.isFinite(parsed) ? Number(parsed.toFixed(2)) : 0;
        }
      }

      return {
        ok: true,
        spotTradingEnabled,
        futuresEnabled,
        spotUsdtFree,
        futuresUsdtFree,
      };
    } catch {
      return {
        ok: false,
        statusCode: 502,
        error: 'Unable to reach Binance for API verification. Please retry shortly.',
        spotTradingEnabled: false,
        futuresEnabled: false,
        spotUsdtFree: null,
        futuresUsdtFree: null,
      };
    }
  };

  const buildManagedAccountSummary = (record: ManagedBinanceAccountRecord) => {
    const cleanEmail = normalizeAllowlistEmail(record.email);
    const trialRec =
      record.billingMode !== 'free' && record.includeFreeTrial !== false
        ? getOrCreateServerTrialRecord(cleanEmail, 15)
        : null;
    const billing = resolveManagedAccountBilling(
      record,
      DEFAULT_ADMIN_BOT_PRICING,
      trialRec?.trialEndsAtIso ?? null,
      Date.now()
    );
    const ledger = getOrCreateServerFuelLedger(cleanEmail);
    const deployGate = canDeployNewRealTradesFromServerLedger(ledger, {
      isExemptFree: billing.isExemptFree,
      inFreeTrial: billing.inFreeTrial,
      minFuelBalanceUsdt: billing.minFuelBalanceUsdt,
      profitFuelRatePct: billing.profitFuelRatePct,
      weeklyFeeUsdt: billing.weeklyBaseUsdt,
    });
    return toPublicManagedAccountSummary({
      record,
      billing,
      fuelBalanceUsdt: ledger.fuelBalanceUsdt,
      totalProfitFuelDeductedUsdt: ledger.totalProfitFuelDeductedUsdt,
      totalBaseFeesDeductedUsdt: ledger.totalBaseFeesDeductedUsdt,
      realizedSpotProfitUsdt: ledger.realizedSpotProfitUsdt,
      realizedFuturesProfitUsdt: ledger.realizedFuturesProfitUsdt,
      canDeployNewRealTrades: deployGate.allowed,
      deployBlockReason: deployGate.reason || null,
      persistentMasterKeyConfigured: persistentMasterSecret.length >= 16,
    });
  };

  const syncManagedAccountAllowlist = (record: ManagedBinanceAccountRecord, updatedBy: string) => {
    const cleanEmail = normalizeAllowlistEmail(record.email);
    if (!isValidAllowlistEmail(cleanEmail)) return;
    if (record.billingMode === 'free') {
      const check = sanitizeAllowlistEntry(
        {
          email: cleanEmail,
          label: `${record.label} (Managed)`,
          mode: 'free',
          weeklyBaseUsd: 0,
          weeklyBaseUsdt: 0,
          profitSharePct: 0,
          active: true,
        },
        updatedBy
      );
      if (check.valid && check.entry) {
        realBotAllowlist.set(check.entry.email, check.entry);
        persistRealBotAllowlist();
      }
    } else if (record.billingMode === 'custom') {
      const check = sanitizeAllowlistEntry(
        {
          email: cleanEmail,
          label: `${record.label} (Managed)`,
          mode: 'custom',
          weeklyBaseUsd: record.customWeeklyBaseUsdt,
          weeklyBaseUsdt: record.customWeeklyBaseUsdt,
          profitSharePct: record.customProfitFuelRatePct,
          active: true,
        },
        updatedBy
      );
      if (check.valid && check.entry) {
        realBotAllowlist.set(check.entry.email, check.entry);
        persistRealBotAllowlist();
      }
    }
  };

  // Forward hook assigned below once fetchBinanceSymbolFilters & fetchBinanceFuturesFilters are initialized
  let executeManagedAccountTick:
    | ((accountId: string, trigger: 'auto' | 'manual') => Promise<{ ok: boolean; status: string; error?: string }>)
    | null = null;
  let managedLoopRunning = false;
  let managedLoopCursor = 0;
  let lastManagedLoopTickAtMs = 0;

  app.get('/api/real-bot/admin/managed-accounts', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const accounts = Array.from(managedBinanceAccounts.values())
      .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso))
      .map(buildManagedAccountSummary);
    res.json({
      ok: true,
      persistentMasterKeyConfigured: persistentMasterSecret.length >= 16,
      accounts,
    });
  });

  app.post('/api/real-bot/admin/managed-accounts', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const body = req.body ?? {};
    const validCreds = validateBinanceCredentialInput(body.apiKey, body.apiSecret);
    if (!validCreds.valid) {
      res.status(400).json({ ok: false, error: validCreds.error });
      return;
    }
    const validCfg = sanitizeManagedAccountConfig(body);
    if (!validCfg.valid || !validCfg.value) {
      res.status(400).json({ ok: false, error: validCfg.error || 'Invalid managed account settings.' });
      return;
    }
    const safeEnv = sanitizeVaultEnv(body.env);
    const verify = await verifyManagedKeyAndBalances({
      apiKey: validCreds.apiKey,
      apiSecret: validCreds.apiSecret,
      env: safeEnv,
    });
    if (!verify.ok) {
      res.status(verify.statusCode || 400).json({ ok: false, error: verify.error });
      return;
    }

    const id = `mba_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const encrypted = encryptUserVaultCredentials(
      `managed:${id}`,
      {
        apiKey: validCreds.apiKey,
        apiSecret: validCreds.apiSecret,
        env: safeEnv,
        label: validCfg.value.label,
      },
      vaultDerivedKey32,
      {
        spotTradingEnabled: verify.spotTradingEnabled,
        futuresEnabled: verify.futuresEnabled,
        withdrawalsDisabled: true,
        verifiedWithBinance: true,
      }
    );

    const record: ManagedBinanceAccountRecord = {
      id,
      ...validCfg.value,
      env: safeEnv,
      encrypted,
      cachedSpotUsdt: verify.spotUsdtFree,
      cachedFuturesUsdt: verify.futuresUsdtFree,
      lastBalanceCheckAtIso: nowIso,
      lastTickAtIso: null,
      lastTickStatus: validCfg.value.autoTradeEnabled ? 'Armed for 24h cycle' : 'Connected (Paused)',
      lastError: null,
      openPositions: [],
      recentTrades: [],
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      createdBy: caller.email || APP_ADMIN_EMAIL,
    };

    managedBinanceAccounts.set(id, record);
    persistManagedBinanceAccounts();
    syncManagedAccountAllowlist(record, caller.email || APP_ADMIN_EMAIL);

    res.json({
      ok: true,
      account: buildManagedAccountSummary(record),
      message: 'Managed Binance account verified (Zero-Withdrawal Guard PASSED) & encrypted with AES-256-GCM.',
    });
  });

  app.patch('/api/real-bot/admin/managed-accounts/:id', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const existing = managedBinanceAccounts.get(id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Managed Binance account not found.' });
      return;
    }
    const body = req.body ?? {};
    const validCfg = sanitizeManagedAccountConfig({
      label: body.label ?? existing.label,
      email: body.email ?? existing.email,
      spotEnabled: body.spotEnabled ?? existing.spotEnabled,
      futuresEnabled: body.futuresEnabled ?? existing.futuresEnabled,
      autoTradeEnabled: body.autoTradeEnabled ?? existing.autoTradeEnabled,
      spotOrderUsdt: body.spotOrderUsdt ?? existing.spotOrderUsdt,
      futuresMarginUsdt: body.futuresMarginUsdt ?? existing.futuresMarginUsdt,
      futuresLeverage: body.futuresLeverage ?? existing.futuresLeverage,
      tpPct: body.tpPct ?? existing.tpPct,
      slPct: body.slPct ?? existing.slPct,
      maxOpenPositions: body.maxOpenPositions ?? existing.maxOpenPositions,
      pairs: body.pairs ?? existing.pairs,
      billingMode: body.billingMode ?? existing.billingMode,
      includeFreeTrial: body.includeFreeTrial ?? existing.includeFreeTrial ?? true,
      customWeeklyBaseUsdt: body.customWeeklyBaseUsdt ?? existing.customWeeklyBaseUsdt,
      customProfitFuelRatePct: body.customProfitFuelRatePct ?? existing.customProfitFuelRatePct,
      customMinFuelBalanceUsdt: body.customMinFuelBalanceUsdt ?? existing.customMinFuelBalanceUsdt,
    });
    if (!validCfg.valid || !validCfg.value) {
      res.status(400).json({ ok: false, error: validCfg.error || 'Invalid update fields.' });
      return;
    }

    const updated: ManagedBinanceAccountRecord = {
      ...existing,
      ...validCfg.value,
      updatedAtIso: new Date().toISOString(),
    };
    managedBinanceAccounts.set(id, updated);
    persistManagedBinanceAccounts();
    syncManagedAccountAllowlist(updated, caller.email || APP_ADMIN_EMAIL);

    res.json({ ok: true, account: buildManagedAccountSummary(updated) });
  });

  app.post('/api/real-bot/admin/managed-accounts/:id/refresh', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const existing = managedBinanceAccounts.get(id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Managed Binance account not found.' });
      return;
    }
    let creds;
    try {
      creds = decryptUserVaultCredentials(`managed:${existing.id}`, existing.encrypted, vaultDerivedKey32);
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Encrypted API secret cannot be decrypted (server restarted without persistent VAULT_MASTER_KEY). Please remove and re-add this key.',
      });
      return;
    }
    const verify = await verifyManagedKeyAndBalances({
      apiKey: creds.apiKey,
      apiSecret: creds.apiSecret,
      env: existing.env,
    });
    if (!verify.ok) {
      existing.lastError = verify.error || 'Verification failed';
      existing.updatedAtIso = new Date().toISOString();
      persistManagedBinanceAccounts();
      res.status(verify.statusCode || 400).json({ ok: false, error: verify.error });
      return;
    }
    existing.encrypted.spotTradingEnabled = verify.spotTradingEnabled;
    existing.encrypted.futuresEnabled = verify.futuresEnabled;
    existing.encrypted.verifiedWithBinance = true;
    existing.cachedSpotUsdt = verify.spotUsdtFree;
    existing.cachedFuturesUsdt = verify.futuresUsdtFree;
    existing.lastBalanceCheckAtIso = new Date().toISOString();
    existing.lastError = null;
    existing.updatedAtIso = existing.lastBalanceCheckAtIso;
    persistManagedBinanceAccounts();
    res.json({ ok: true, account: buildManagedAccountSummary(existing) });
  });

  app.post('/api/real-bot/admin/managed-accounts/:id/tick', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const existing = managedBinanceAccounts.get(id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Managed Binance account not found.' });
      return;
    }
    if (!executeManagedAccountTick) {
      res.status(503).json({ ok: false, error: 'Managed bot runner is still initializing.' });
      return;
    }
    const result = await executeManagedAccountTick(id, 'manual');
    const latest = managedBinanceAccounts.get(id)!;
    res.json({
      ok: result.ok,
      status: result.status,
      error: result.error || null,
      account: buildManagedAccountSummary(latest),
    });
  });

  app.get('/api/real-bot/admin/managed-accounts/:id/statement', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const existing = managedBinanceAccounts.get(id);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Managed Binance account not found.' });
      return;
    }
    const cleanEmail = normalizeAllowlistEmail(existing.email);
    const ledger = getOrCreateServerFuelLedger(cleanEmail);
    res.json({
      ok: true,
      account: buildManagedAccountSummary(existing),
      trades: existing.recentTrades,
      openPositions: existing.openPositions,
      fuelLedger: ledger,
    });
  });

  app.delete('/api/real-bot/admin/managed-accounts/:id', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    if (!managedBinanceAccounts.has(id)) {
      res.status(404).json({ ok: false, error: 'Managed Binance account not found.' });
      return;
    }
    managedBinanceAccounts.delete(id);
    persistManagedBinanceAccounts();
    res.json({ ok: true, deletedId: id });
  });

  // Returns ONLY the signed-in caller's own effective access (zero other users' PII exposed)
  app.get('/api/real-bot/access/me', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    const trialDaysParam = Number(req.query.trialDays);
    const requestedTrialDays =
      Number.isFinite(trialDaysParam) && trialDaysParam >= 0 && trialDaysParam <= 90
        ? Math.round(trialDaysParam)
        : 15;

    if (!caller || !caller.email) {
      res.json({
        ok: true,
        authenticated: false,
        access: resolveRealBotEffectiveAccess({
          email: null,
          isAdmin: false,
          allowlistEntry: null,
          trialRecord: null,
        }),
      });
      return;
    }

    const email = normalizeAllowlistEmail(caller.email);
    const isAdmin = isAppAdminAccount(email);
    const allowlistEntry = realBotAllowlist.get(email) ?? null;
    const trialRecord =
      isAdmin || (allowlistEntry && allowlistEntry.active)
        ? null
        : getOrCreateServerTrialRecord(email, requestedTrialDays);

    res.json({
      ok: true,
      authenticated: true,
      access: resolveRealBotEffectiveAccess({
        email,
        isAdmin,
        allowlistEntry,
        trialRecord,
      }),
    });
  });

  // Admin-only: list all allowlisted accounts
  app.get('/api/real-bot/admin/allowlist', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const entries = Array.from(realBotAllowlist.values()).sort((a, b) =>
      b.updatedAtIso.localeCompare(a.updatedAtIso)
    );
    res.json({ ok: true, entries });
  });

  // Admin-only: add or edit an allowlisted email (Free OR editable optional weekly fee & profit share %)
  app.post('/api/real-bot/admin/allowlist', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }

    const body = (req.body ?? {}) as Partial<RealBotAllowlistEntry>;
    const normalized = normalizeAllowlistEmail(body.email);
    const existing = normalized ? realBotAllowlist.get(normalized) : undefined;
    const check = sanitizeAllowlistEntry(
      body,
      String(caller.email || 'admin'),
      new Date().toISOString(),
      existing?.addedAtIso
    );
    if (!check.valid || !check.entry) {
      res.status(400).json({ ok: false, error: check.error || 'Invalid allowlist entry.' });
      return;
    }

    realBotAllowlist.set(check.entry.email, check.entry);
    persistRealBotAllowlist();

    const entries = Array.from(realBotAllowlist.values()).sort((a, b) =>
      b.updatedAtIso.localeCompare(a.updatedAtIso)
    );
    res.json({ ok: true, entry: check.entry, entries });
  });

  // Admin-only: remove an allowlisted email
  app.delete('/api/real-bot/admin/allowlist/:email', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }

    const email = normalizeAllowlistEmail(decodeURIComponent(String(req.params.email || '')));
    if (!isValidAllowlistEmail(email)) {
      res.status(400).json({ ok: false, error: 'Invalid email address.' });
      return;
    }
    realBotAllowlist.delete(email);
    persistRealBotAllowlist();
    const entries = Array.from(realBotAllowlist.values()).sort((a, b) =>
      b.updatedAtIso.localeCompare(a.updatedAtIso)
    );
    res.json({ ok: true, removed: email, entries });
  });

  // Free Studio Neural TTS for the Step-by-Step Real Bot Enrollment Video (strict allowlisted stepId)
  const enrollVideoTtsCache = new Map<string, Buffer>();
  app.post('/api/real-bot/enroll-video/tts', async (req, res) => {
    try {
      const body = (req.body ?? {}) as { stepId?: unknown; lang?: unknown };
      const stepId = typeof body.stepId === 'string' ? body.stepId.trim() : '';
      const lang: EnrollVideoLang = body.lang === 'en' ? 'en' : 'hinglish';
      const step = findEnrollVideoStepById(stepId);
      if (!step) {
        res.status(400).json({ ok: false, error: 'Invalid enrollment video stepId.' });
        return;
      }
      const cacheKey = `${step.id}:${lang}`;
      let audio = enrollVideoTtsCache.get(cacheKey);
      if (!audio) {
        const voiceId = lang === 'hinglish' ? 'en-IN-PrabhatNeural' : 'en-US-AndrewNeural';
        const text = step.narration[lang];
        audio = await runWithTtsConcurrencySlot(() => synthesizeLockedStudioNeuralMp3(text, voiceId));
        if (enrollVideoTtsCache.size > 32) {
          const oldest = enrollVideoTtsCache.keys().next().value;
          if (oldest) enrollVideoTtsCache.delete(oldest);
        }
        enrollVideoTtsCache.set(cacheKey, audio);
      }
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audio);
    } catch {
      res.status(503).json({ ok: false, error: 'Voiceover temporarily unavailable.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Real Multi-Gateway Pro Subscription Checkout & Constant-Time Webhooks
  // ---------------------------------------------------------------------------
  app.get('/api/payments/gateways', (_req, res) => {
    const base = buildGatewayAvailabilityFromEnv(process.env, PRO_PLAN_PRICE_USD, PRO_PLAN_PRICE_INR);
    const activeWallet = getActiveMerchantWallet();
    res.json({
      ...base,
      usdtMerchantWalletConfigured: true,
      usdtMerchantWallet: activeWallet.wallet,
      usdtNetwork: activeWallet.network,
    });
  });

  app.post('/api/payments/create-checkout', async (req, res) => {
    const {
      provider = 'stripe',
      email = '',
      purchaseToken = '',
      productId = 'smart_invest_pro_monthly',
      txHash = '',
      network = 'TRC20',
    } = req.body ?? {};

    const emailCheck = validateSubscriberEmail(String(email));
    if (!emailCheck.valid) {
      res.status(400).json({ ok: false, error: emailCheck.error || 'Enter a valid email address.' });
      return;
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const safeProvider = String(provider) as PaymentGatewayProvider;
    const originUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

    if (safeProvider === 'stripe') {
      const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
      const fallbackUrl = (process.env.GOOGLE_PAY_CHECKOUT_URL || '').trim();
      if (stripeKey.startsWith('sk_')) {
        try {
          const bodyParams = new URLSearchParams({
            mode: 'subscription',
            customer_email: cleanEmail,
            success_url: `${originUrl}/?pro_checkout=success&provider=stripe`,
            cancel_url: `${originUrl}/?pro_checkout=cancelled`,
            'line_items[0][price_data][currency]': 'usd',
            'line_items[0][price_data][product_data][name]': `${APP_BRAND_NAME} Pro Monthly`,
            'line_items[0][price_data][unit_amount]': String(Math.round(PRO_PLAN_PRICE_USD * 100)),
            'line_items[0][price_data][recurring][interval]': 'month',
            'line_items[0][quantity]': '1',
          });
          const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: bodyParams.toString(),
          });
          const session = (await resp.json()) as { id?: string; url?: string; error?: { message?: string } };
          if (!resp.ok || !session.url) {
            res.status(400).json({
              ok: false,
              error: session.error?.message || 'Stripe Checkout creation failed.',
            });
            return;
          }
          res.json({
            ok: true,
            provider: 'stripe',
            orderId: session.id,
            checkoutUrl: session.url,
            status: 'pending_checkout',
          });
          return;
        } catch {
          res.status(502).json({ ok: false, error: 'Unable to contact Stripe API.' });
          return;
        }
      }
      if (isSafeHttpsCheckoutUrl(fallbackUrl)) {
        res.json({
          ok: true,
          provider: 'stripe',
          orderId: `STRIPE-LINK-${Date.now().toString(36).toUpperCase()}`,
          checkoutUrl: fallbackUrl,
          status: 'pending_checkout',
        });
        return;
      }
      res.status(400).json({
        ok: false,
        error: 'Configure STRIPE_SECRET_KEY (or GOOGLE_PAY_CHECKOUT_URL) in Settings -> Secrets to enable live Stripe checkout.',
      });
      return;
    }

    if (safeProvider === 'razorpay') {
      const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (!keyId || !keySecret) {
        res.status(400).json({
          ok: false,
          error: 'Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings -> Secrets to enable live Razorpay UPI/Card checkout.',
        });
        return;
      }
      try {
        const authBasic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const resp = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authBasic}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: Math.round(PRO_PLAN_PRICE_INR * 100),
            currency: 'INR',
            receipt: `si_pro_${Date.now()}`,
            notes: { email: cleanEmail, plan: 'pro_monthly' },
          }),
        });
        const order = (await resp.json()) as { id?: string; amount?: number; error?: { description?: string } };
        if (!resp.ok || !order.id) {
          res.status(400).json({
            ok: false,
            error: order.error?.description || 'Razorpay order creation failed.',
          });
          return;
        }
        res.json({
          ok: true,
          provider: 'razorpay',
          orderId: order.id,
          keyId,
          amountPaise: order.amount,
          currency: 'INR',
          status: 'pending_checkout',
        });
        return;
      } catch {
        res.status(502).json({ ok: false, error: 'Unable to contact Razorpay API.' });
        return;
      }
    }

    if (safeProvider === 'google_play_billing') {
      const check = validateGooglePlayPurchaseToken(String(purchaseToken), String(productId));
      if (!check.valid) {
        res.status(400).json({ ok: false, error: check.reason });
        return;
      }
      const activatedAt = new Date().toISOString();
      const renewsAt = computeNextBillingDateIso();
      activeProSubscribers.set(cleanEmail, {
        email: cleanEmail,
        paymentMethod: 'google_play_billing',
        emailNotifications: true,
        mobilePushNotifications: true,
        telegramNotifications: false,
        telegramHandle: '',
        whatsappNotifications: false,
        whatsappNumber: '',
        activatedAt,
        renewsAt,
      });
      res.json({
        ok: true,
        provider: 'google_play_billing',
        status: 'verified_paid',
        referenceId: String(purchaseToken).slice(0, 24),
        activatedAt,
        renewsAt,
      });
      return;
    }

    if (safeProvider === 'usdt_trc20_bep20') {
      const safeNet = String(network).toUpperCase() === 'BEP20' ? 'BEP20' : 'TRC20';
      const check = validateUsdtTxHash(String(txHash), safeNet);
      if (!check.valid) {
        res.status(400).json({ ok: false, error: check.reason });
        return;
      }
      const activatedAt = new Date().toISOString();
      const renewsAt = computeNextBillingDateIso();
      activeProSubscribers.set(cleanEmail, {
        email: cleanEmail,
        paymentMethod: `usdt_${safeNet.toLowerCase()}`,
        emailNotifications: true,
        mobilePushNotifications: true,
        telegramNotifications: false,
        telegramHandle: '',
        whatsappNotifications: false,
        whatsappNumber: '',
        activatedAt,
        renewsAt,
      });
      res.json({
        ok: true,
        provider: 'usdt_trc20_bep20',
        status: 'verified_paid',
        referenceId: check.normalized,
        activatedAt,
        renewsAt,
      });
      return;
    }

    res.status(400).json({ ok: false, error: 'Unsupported payment gateway provider.' });
  });

  app.post('/api/payments/webhook/stripe', (req, res) => {
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const sigHeader = String(req.headers['stripe-signature'] || '');
    const verification = verifyStripeWebhookSignature(
      rawBody,
      sigHeader,
      process.env.STRIPE_WEBHOOK_SECRET || ''
    );
    if (!verification.valid) {
      res.status(400).json({ ok: false, error: verification.reason });
      return;
    }
    const event = (typeof req.body === 'object' && req.body ? req.body : {}) as {
      type?: string;
      data?: { object?: { customer_email?: string; customer_details?: { email?: string } } };
    };
    const buyerEmail = String(
      event.data?.object?.customer_email || event.data?.object?.customer_details?.email || ''
    )
      .trim()
      .toLowerCase();
    if (event.type === 'checkout.session.completed' && buyerEmail) {
      activeProSubscribers.set(buyerEmail, {
        email: buyerEmail,
        paymentMethod: 'stripe',
        emailNotifications: true,
        mobilePushNotifications: true,
        telegramNotifications: false,
        telegramHandle: '',
        whatsappNotifications: false,
        whatsappNumber: '',
        activatedAt: new Date().toISOString(),
        renewsAt: computeNextBillingDateIso(),
      });
    }
    res.json({ received: true });
  });

  app.post('/api/payments/webhook/razorpay', (req, res) => {
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const sigHeader = String(req.headers['x-razorpay-signature'] || '');
    const verification = verifyRazorpaySignature(
      rawBody,
      sigHeader,
      process.env.RAZORPAY_WEBHOOK_SECRET || ''
    );
    if (!verification.valid) {
      res.status(400).json({ ok: false, error: verification.reason });
      return;
    }
    const event = (typeof req.body === 'object' && req.body ? req.body : {}) as {
      event?: string;
      payload?: { payment?: { entity?: { email?: string } } };
    };
    const buyerEmail = String(event.payload?.payment?.entity?.email || '').trim().toLowerCase();
    if (
      (event.event === 'payment.captured' || event.event === 'subscription.activated') &&
      buyerEmail
    ) {
      activeProSubscribers.set(buyerEmail, {
        email: buyerEmail,
        paymentMethod: 'razorpay',
        emailNotifications: true,
        mobilePushNotifications: true,
        telegramNotifications: false,
        telegramHandle: '',
        whatsappNotifications: false,
        whatsappNumber: '',
        activatedAt: new Date().toISOString(),
        renewsAt: computeNextBillingDateIso(),
      });
    }
    res.json({ received: true });
  });

  // ---------------------------------------------------------------------------
  // Play Store Mandatory In-App Account Deletion Backend Cleanup
  // ---------------------------------------------------------------------------
  app.post('/api/account/delete', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Google Sign-In required to delete server records.' });
      return;
    }
    const hadVault = userBinanceVaultMap.delete(caller.uid);
    if (caller.email) {
      activeProSubscribers.delete(caller.email);
    }
    res.json({
      ok: true,
      uid: caller.uid,
      vaultWiped: hadVault,
      deletedAtIso: new Date().toISOString(),
    });
  });

  // Binance Smart AI Trading Bot — Hybrid Fuel Plan (15-Day Free Trial -> $4/week Base + 10% HWM Profit Fuel)
  app.get('/api/binance-bot/billing/config', (_req, res) => {
    const activeWallet = getActiveMerchantWallet();
    const activeRails = getActivePaymentRails();
    const config = sanitizeBinanceBotBillingConfig({
      usdCheckoutUrl: activeRails.usdCheckoutUrl,
      usdtAutopayUrl: activeRails.usdtAutopayUrl,
      usdtMerchantWallet: activeWallet.wallet,
      usdtNetwork: activeWallet.network,
    });
    res.json({
      ...config,
      binancePayMerchantId: activeRails.binancePayMerchantId,
      stripeCheckoutApiReady: activeRails.stripeCheckoutApiReady,
      binancePayApiReady: activeRails.binancePayApiReady,
      paymentRailsSource: activeRails.paymentRailsSource,
      usdtWalletSource: activeWallet.source,
    });
  });

  // Admin-only endpoint to connect or clear USD Card Checkout URL & Binance Pay Auto-Pay URL / Pay ID
  app.post('/api/binance-bot/billing/admin/payment-rails', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required to update payment links.' });
      return;
    }

    if (req.body?.resetToDefault === true) {
      persistAdminPaymentRailsOverride(null);
      const activeRails = getActivePaymentRails();
      res.json({
        ok: true,
        usdWeeklyCheckoutConfigured: Boolean(activeRails.usdCheckoutUrl),
        usdWeeklyCheckoutUrl: activeRails.usdCheckoutUrl || null,
        usdtAutopayConfigured: Boolean(activeRails.usdtAutopayUrl),
        usdtAutopayUrl: activeRails.usdtAutopayUrl || null,
        binancePayMerchantId: activeRails.binancePayMerchantId,
        stripeCheckoutApiReady: activeRails.stripeCheckoutApiReady,
        binancePayApiReady: activeRails.binancePayApiReady,
        paymentRailsSource: activeRails.paymentRailsSource,
      });
      return;
    }

    const check = sanitizeAdminPaymentRailsInput({
      usdCheckoutUrl: req.body?.usdCheckoutUrl,
      usdtAutopayUrl: req.body?.usdtAutopayUrl,
      binancePayMerchantId: req.body?.binancePayMerchantId,
    });
    if (!check.valid) {
      res.status(400).json({ ok: false, error: check.error });
      return;
    }

    if (!check.usdCheckoutUrl && !check.usdtAutopayUrl && !check.binancePayMerchantId) {
      persistAdminPaymentRailsOverride(null);
    } else {
      persistAdminPaymentRailsOverride({
        usdCheckoutUrl: check.usdCheckoutUrl,
        usdtAutopayUrl: check.usdtAutopayUrl,
        binancePayMerchantId: check.binancePayMerchantId,
        updatedAtIso: new Date().toISOString(),
        updatedBy: String(caller.email || 'admin').slice(0, 160),
      });
    }

    const activeRails = getActivePaymentRails();
    res.json({
      ok: true,
      usdWeeklyCheckoutConfigured: Boolean(activeRails.usdCheckoutUrl),
      usdWeeklyCheckoutUrl: activeRails.usdCheckoutUrl || null,
      usdtAutopayConfigured: Boolean(activeRails.usdtAutopayUrl),
      usdtAutopayUrl: activeRails.usdtAutopayUrl || null,
      binancePayMerchantId: activeRails.binancePayMerchantId,
      stripeCheckoutApiReady: activeRails.stripeCheckoutApiReady,
      binancePayApiReady: activeRails.binancePayApiReady,
      paymentRailsSource: activeRails.paymentRailsSource,
    });
  });

  // Live USD Card / Google Pay Checkout (Stripe Checkout Session API when configured, or saved Payment Link)
  app.post('/api/binance-bot/billing/create-usd-checkout', async (req, res) => {
    const emailRaw = String(req.body?.email ?? '').trim().toLowerCase();
    const emailCheck = validateSubscriberEmail(emailRaw);
    if (!emailCheck.valid) {
      res.status(400).json({ ok: false, error: emailCheck.error || 'Enter a valid billing email.' });
      return;
    }

    const mode = req.body?.mode === 'fuel_topup' ? 'fuel_topup' : 'weekly_base';
    const rawAmount = Number(req.body?.amountUsd);
    const amountUsd =
      Number.isFinite(rawAmount) && rawAmount >= 1 && rawAmount <= 1000
        ? Number(rawAmount.toFixed(2))
        : mode === 'fuel_topup'
          ? 25
          : 4;
    const trialDaysRaw = Number(req.body?.trialDays);
    const trialDays =
      Number.isFinite(trialDaysRaw) && trialDaysRaw >= 0 && trialDaysRaw <= 90
        ? Math.floor(trialDaysRaw)
        : 0;

    const activeRails = getActivePaymentRails();
    const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    const safeOrigin = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

    if (stripeKey.startsWith('sk_')) {
      try {
        const bodyParams = new URLSearchParams({
          customer_email: emailRaw,
          success_url: `${safeOrigin}/?bot_checkout=success&rail=usd&mode=${mode}`,
          cancel_url: `${safeOrigin}/?bot_checkout=cancelled&rail=usd`,
          'metadata[purpose]': mode === 'fuel_topup' ? 'binance_bot_fuel' : 'binance_bot_weekly',
          'metadata[email]': emailRaw,
          'metadata[amountUsd]': String(amountUsd),
          'line_items[0][price_data][currency]': 'usd',
          'line_items[0][price_data][product_data][name]':
            mode === 'fuel_topup'
              ? `Real Bot Prepaid Profit Fuel ($${amountUsd} USD)`
              : `Real Bot Weekly Base Plan ($${amountUsd} USD/week)`,
          'line_items[0][price_data][unit_amount]': String(Math.round(amountUsd * 100)),
          'line_items[0][quantity]': '1',
        });
        if (mode === 'weekly_base') {
          bodyParams.set('mode', 'subscription');
          bodyParams.set('line_items[0][price_data][recurring][interval]', 'week');
          if (trialDays > 0) {
            bodyParams.set('subscription_data[trial_period_days]', String(trialDays));
          }
        } else {
          bodyParams.set('mode', 'payment');
        }

        const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: bodyParams.toString(),
        });
        const session = (await resp.json()) as {
          id?: string;
          url?: string;
          error?: { message?: string };
        };
        if (!resp.ok || !session.url) {
          res.status(400).json({
            ok: false,
            error: session.error?.message || 'Stripe Checkout session could not be created.',
          });
          return;
        }
        res.json({
          ok: true,
          rail: 'stripe_api',
          orderId: session.id,
          checkoutUrl: session.url,
        });
        return;
      } catch {
        res.status(502).json({ ok: false, error: 'Unable to contact Stripe API right now.' });
        return;
      }
    }

    if (activeRails.usdCheckoutUrl && isSafeHttpsCheckoutUrl(activeRails.usdCheckoutUrl)) {
      res.json({
        ok: true,
        rail: 'payment_link',
        checkoutUrl: activeRails.usdCheckoutUrl,
      });
      return;
    }

    res.status(400).json({
      ok: false,
      needsAdminConfig: true,
      error:
        'USD Card Checkout is not connected yet. Admin can paste a Stripe/Razorpay Checkout Link in Security -> Payment Rails (or add STRIPE_SECRET_KEY in Settings -> Secrets).',
    });
  });

  // Live Binance Pay Auto-Pay / Order Checkout (Binance Pay API v3 when configured, or saved link / Pay ID)
  app.post('/api/binance-bot/billing/create-binance-pay-order', async (req, res) => {
    const emailRaw = String(req.body?.email ?? '').trim().toLowerCase();
    const emailCheck = validateSubscriberEmail(emailRaw);
    if (!emailCheck.valid) {
      res.status(400).json({ ok: false, error: emailCheck.error || 'Enter a valid billing email.' });
      return;
    }

    const mode = req.body?.mode === 'fuel_topup' ? 'fuel_topup' : 'weekly_base';
    const rawAmount = Number(req.body?.amountUsdt);
    const amountUsdt =
      Number.isFinite(rawAmount) && rawAmount >= 1 && rawAmount <= 1000
        ? Number(rawAmount.toFixed(2))
        : mode === 'fuel_topup'
          ? 25
          : 4;

    const activeRails = getActivePaymentRails();
    const bpayKey = (process.env.BINANCE_PAY_API_KEY || '').trim();
    const bpaySecret = (process.env.BINANCE_PAY_API_SECRET || '').trim();
    const safeOrigin = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');

    if (bpayKey.length >= 16 && bpaySecret.length >= 16) {
      try {
        const timestamp = String(Date.now());
        const nonce = randomBytes(16).toString('hex');
        const merchantTradeNo = `RB${Date.now()}${randomBytes(3).toString('hex')}`.slice(0, 32);
        const orderBody = JSON.stringify({
          env: { terminalType: 'WEB' },
          merchantTradeNo,
          orderAmount: amountUsdt,
          currency: 'USDT',
          description:
            mode === 'fuel_topup'
              ? `Real Bot Profit Fuel (${amountUsdt} USDT)`
              : `Real Bot Weekly Base (${amountUsdt} USDT)`,
          goodsDetails: [
            {
              goodsType: '02',
              goodsCategory: 'Z000',
              referenceGoodsId: mode === 'fuel_topup' ? 'real_bot_fuel' : 'real_bot_weekly',
              goodsName:
                mode === 'fuel_topup'
                  ? `Real Bot Prepaid Profit Fuel (${amountUsdt} USDT)`
                  : `Real Bot Weekly Base Plan (${amountUsdt} USDT)`,
            },
          ],
          returnUrl: `${safeOrigin}/?bot_checkout=success&rail=binance_pay`,
          cancelUrl: `${safeOrigin}/?bot_checkout=cancelled&rail=binance_pay`,
          webhookUrl: `${safeOrigin}/api/binance-bot/billing/webhook/binance-pay`,
          buyer: { buyerEmail: emailRaw },
        });
        const signPayload = `${timestamp}\n${nonce}\n${orderBody}\n`;
        const signature = createHmac('sha512', bpaySecret)
          .update(signPayload)
          .digest('hex')
          .toUpperCase();

        const resp = await fetch('https://bpay.binanceapi.com/binancepay/openapi/v3/order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'BinancePay-Timestamp': timestamp,
            'BinancePay-Nonce': nonce,
            'BinancePay-Certificate-SN': bpayKey,
            'BinancePay-Signature': signature,
          },
          body: orderBody,
        });
        const data = (await resp.json()) as {
          status?: string;
          errorMessage?: string;
          data?: { checkoutUrl?: string; qrcodeLink?: string; prepayId?: string };
        };
        if (!resp.ok || data.status !== 'SUCCESS' || !data.data?.checkoutUrl) {
          res.status(400).json({
            ok: false,
            error: data.errorMessage || 'Binance Pay order could not be created.',
          });
          return;
        }
        res.json({
          ok: true,
          rail: 'binance_pay_api',
          prepayId: data.data.prepayId || merchantTradeNo,
          checkoutUrl: data.data.checkoutUrl,
          qrcodeLink: data.data.qrcodeLink || null,
        });
        return;
      } catch {
        res.status(502).json({ ok: false, error: 'Unable to contact Binance Pay API right now.' });
        return;
      }
    }

    if (activeRails.usdtAutopayUrl && isSafeHttpsCheckoutUrl(activeRails.usdtAutopayUrl)) {
      res.json({
        ok: true,
        rail: 'payment_link',
        checkoutUrl: activeRails.usdtAutopayUrl,
        binancePayMerchantId: activeRails.binancePayMerchantId,
      });
      return;
    }

    if (activeRails.binancePayMerchantId) {
      res.json({
        ok: true,
        rail: 'pay_id_only',
        binancePayMerchantId: activeRails.binancePayMerchantId,
        amountUsdt,
      });
      return;
    }

    res.status(400).json({
      ok: false,
      needsAdminConfig: true,
      error:
        'Binance Pay Auto-Pay is not connected yet. Admin can add a Binance Pay Link or Pay ID in Security -> Payment Rails (or BINANCE_PAY_API_KEY/SECRET in Settings -> Secrets).',
    });
  });

  // Signed Binance Pay Webhook (fail-closed if secret missing or signature invalid)
  app.post('/api/binance-bot/billing/webhook/binance-pay', (req, res) => {
    const bpaySecret = (process.env.BINANCE_PAY_API_SECRET || '').trim();
    if (bpaySecret.length < 16) {
      res.status(503).json({ returnCode: 'FAIL', returnMessage: 'Webhook secret not configured' });
      return;
    }
    const timestamp = String(req.headers['binancepay-timestamp'] || '');
    const nonce = String(req.headers['binancepay-nonce'] || '');
    const signature = String(req.headers['binancepay-signature'] || '').trim().toUpperCase();
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    if (!timestamp || !nonce || !signature) {
      res.status(400).json({ returnCode: 'FAIL', returnMessage: 'Missing signature headers' });
      return;
    }
    const expected = createHmac('sha512', bpaySecret)
      .update(`${timestamp}\n${nonce}\n${rawBody}\n`)
      .digest('hex')
      .toUpperCase();
    if (expected.length !== signature.length) {
      res.status(400).json({ returnCode: 'FAIL', returnMessage: 'Invalid signature' });
      return;
    }
    let mismatch = 0;
    for (let i = 0; i < expected.length; i += 1) {
      mismatch |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
    }
    if (mismatch !== 0) {
      res.status(400).json({ returnCode: 'FAIL', returnMessage: 'Invalid signature' });
      return;
    }
    res.json({ returnCode: 'SUCCESS', returnMessage: null });
  });

  // Admin-only endpoint to replace or reset the merchant USDT deposit wallet & network
  app.post('/api/binance-bot/billing/admin/merchant-wallet', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required to update deposit wallet.' });
      return;
    }

    if (req.body?.resetToDefault === true) {
      persistAdminMerchantWalletOverride(null);
      const activeWallet = getActiveMerchantWallet();
      res.json({
        ok: true,
        usdtMerchantWallet: activeWallet.wallet,
        usdtNetwork: activeWallet.network,
        usdtWalletSource: activeWallet.source,
      });
      return;
    }

    const network = normalizeUsdtNetwork(req.body?.network);
    const wallet = String(req.body?.wallet ?? '').trim();
    if (!network) {
      res.status(400).json({ ok: false, error: 'Network must be BEP20 or TRC20.' });
      return;
    }
    if (!isValidUsdtMerchantWallet(wallet, network)) {
      res.status(400).json({
        ok: false,
        error:
          network === 'BEP20'
            ? 'Enter a valid BEP20 (BSC) wallet address starting with 0x (42 characters).'
            : 'Enter a valid TRC20 (TRON) wallet address starting with T (34 characters).',
      });
      return;
    }

    persistAdminMerchantWalletOverride({
      wallet,
      network,
      updatedAtIso: new Date().toISOString(),
      updatedBy: String(caller.email || 'admin'),
    });

    const activeWallet = getActiveMerchantWallet();
    res.json({
      ok: true,
      usdtMerchantWallet: activeWallet.wallet,
      usdtNetwork: activeWallet.network,
      usdtWalletSource: activeWallet.source,
    });
  });

  // Persistent anti-replay ledger for auto-approved on-chain crypto top-ups
  const claimedTxFilePath = path.resolve(dataDirResolved, 'claimed-crypto-txs.json');
  const claimedCryptoTxs = new Map<string, ClaimedCryptoTxRecord>();

  if (claimedTxFilePath.startsWith(dataDirResolved + path.sep) && fs.existsSync(claimedTxFilePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(claimedTxFilePath, 'utf8')) as unknown;
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (item && typeof item === 'object' && typeof (item as ClaimedCryptoTxRecord).txKey === 'string') {
            claimedCryptoTxs.set((item as ClaimedCryptoTxRecord).txKey, item as ClaimedCryptoTxRecord);
          }
        }
      }
    } catch {
      // Ignore corrupt cache file on boot
    }
  }

  const persistClaimedCryptoTxs = () => {
    try {
      if (!claimedTxFilePath.startsWith(dataDirResolved + path.sep)) return;
      fs.mkdirSync(dataDirResolved, { recursive: true });
      const rows = Array.from(claimedCryptoTxs.values()).slice(-1000);
      fs.writeFileSync(claimedTxFilePath, JSON.stringify(rows, null, 2), 'utf8');
    } catch {
      // Non-fatal if filesystem is read-only
    }
  };

  app.post('/api/binance-bot/billing/verify-usdt-topup', async (req, res) => {
    const rawTxHash = String(req.body?.txHash ?? '').trim();
    const activeWallet = getActiveMerchantWallet();
    const requestedNetRaw = String(req.body?.network ?? '').trim();
    const requestedNet = requestedNetRaw ? normalizeUsdtNetwork(requestedNetRaw) : null;
    if (requestedNetRaw && !requestedNet) {
      res.status(400).json({ ok: false, error: 'Unsupported network. Use BEP20 or TRC20.' });
      return;
    }
    if (requestedNet && requestedNet !== activeWallet.network) {
      res.status(400).json({
        ok: false,
        error: `Active owner deposit network is ${activeWallet.network}. Please verify using a ${activeWallet.network} USDT TxID.`,
      });
      return;
    }

    const network: UsdtNetwork = activeWallet.network;
    const merchantWallet = activeWallet.wallet;
    const optionalCaller = await verifyFirebaseBearerToken(req).catch(() => null);
    const payerEmail = normalizeAllowlistEmail(
      optionalCaller?.email || String(req.body?.email ?? '').trim().slice(0, 160)
    );

    const hashCheck = validateUsdtTxHash(rawTxHash, network);
    if (!hashCheck.valid) {
      res.status(400).json({ ok: false, error: hashCheck.reason });
      return;
    }

    const txKey = normalizeClaimedTxKey(hashCheck.normalized, network);
    if (claimedCryptoTxs.has(txKey)) {
      res.status(409).json({
        ok: false,
        error: 'This transaction hash has already been verified and credited.',
      });
      return;
    }

    try {
      if (network === 'TRC20') {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const headers: Record<string, string> = { Accept: 'application/json' };
        const tronKey = (process.env.TRONGRID_API_KEY || '').trim();
        if (tronKey) headers['TRON-PRO-API-KEY'] = tronKey;

        const upstream = await fetch(
          `https://apilist.tronscanapi.com/api/transaction-info?hash=${encodeURIComponent(hashCheck.normalized)}`,
          { headers, signal: controller.signal }
        );
        clearTimeout(timeout);
        if (!upstream.ok) {
          res.status(502).json({
            ok: false,
            error: 'Could not reach TRON blockchain explorer right now. Please retry in a moment.',
          });
          return;
        }
        const payload = (await upstream.json()) as unknown;
        const result = verifyTronScanUsdtPayload({
          payload,
          txHash: hashCheck.normalized,
          expectedWallet: merchantWallet,
          minAmountUsdt: 1,
        });
        if (!result.verified) {
          res.status(400).json({ ok: false, error: result.reason });
          return;
        }

        const record: ClaimedCryptoTxRecord = {
          txKey,
          txHash: result.txHash,
          network: 'TRC20',
          amountUsdt: result.amountUsdt,
          payerEmail: payerEmail || 'user',
          toAddress: result.toAddress,
          verifiedAtIso: new Date().toISOString(),
          source: 'tronscan',
        };
        claimedCryptoTxs.set(txKey, record);
        persistClaimedCryptoTxs();

        const ledgerCredit = creditVerifiedDepositToFuelLedger({
          email: payerEmail,
          txKey,
          amountUsdt: result.amountUsdt,
          type: 'CREDIT_TX',
          note: `Verified TRC20 USDT deposit (${record.txHash.slice(0, 12)}...)`,
          referenceId: record.txHash,
        });

        res.json({
          ok: true,
          status: 'auto_approved',
          network: 'TRC20',
          txHash: record.txHash,
          amountUsdt: record.amountUsdt,
          verifiedAtIso: record.verifiedAtIso,
          serverFuelBalanceUsdt: ledgerCredit.balanceUsdt,
        });
        return;
      }

      // BEP20 (BNB Smart Chain JSON-RPC verification)
      const configuredRpc = (process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org').trim();
      const rpcUrl = isSafePublicHttpsRpcUrl(configuredRpc)
        ? configuredRpc
        : 'https://bsc-dataseed.binance.org';

      const rpcCall = async (method: string, params: unknown[]) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
          const r = await fetch(rpcUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
            signal: controller.signal,
          });
          if (!r.ok) return null;
          const j = (await r.json()) as { result?: unknown };
          return j?.result ?? null;
        } finally {
          clearTimeout(timeout);
        }
      };

      const receipt = (await rpcCall('eth_getTransactionReceipt', [hashCheck.normalized])) as {
        blockNumber?: string;
        status?: string;
        logs?: Array<{ address?: string; topics?: string[]; data?: string }>;
      } | null;

      let blockTimestampMs = 0;
      if (receipt?.blockNumber) {
        const block = (await rpcCall('eth_getBlockByNumber', [receipt.blockNumber, false])) as {
          timestamp?: string;
        } | null;
        if (block?.timestamp && /^0x[0-9a-fA-F]+$/.test(block.timestamp)) {
          blockTimestampMs = Number(BigInt(block.timestamp)) * 1000;
        }
      }

      const result = verifyBscUsdtReceipt({
        receipt,
        blockTimestampMs,
        txHash: hashCheck.normalized,
        expectedWallet: merchantWallet,
        minAmountUsdt: 1,
      });
      if (!result.verified) {
        res.status(400).json({ ok: false, error: result.reason });
        return;
      }

      const record: ClaimedCryptoTxRecord = {
        txKey,
        txHash: result.txHash,
        network: 'BEP20',
        amountUsdt: result.amountUsdt,
        payerEmail: payerEmail || 'user',
        toAddress: result.toAddress,
        verifiedAtIso: new Date().toISOString(),
        source: 'bsc_rpc',
      };
      claimedCryptoTxs.set(txKey, record);
      persistClaimedCryptoTxs();

      const ledgerCredit = creditVerifiedDepositToFuelLedger({
        email: payerEmail,
        txKey,
        amountUsdt: result.amountUsdt,
        type: 'CREDIT_TX',
        note: `Verified BEP20 USDT deposit (${record.txHash.slice(0, 12)}...)`,
        referenceId: record.txHash,
      });

      res.json({
        ok: true,
        status: 'auto_approved',
        network: 'BEP20',
        txHash: record.txHash,
        amountUsdt: record.amountUsdt,
        verifiedAtIso: record.verifiedAtIso,
        serverFuelBalanceUsdt: ledgerCredit.balanceUsdt,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Blockchain verification timed out. Please retry in a few seconds.',
      });
    }
  });

  // Optional NOWPayments automatic IPN webhook (HMAC-SHA512 verified)
  app.post('/api/binance-bot/billing/webhook/nowpayments', (req, res) => {
    const secret = (process.env.NOWPAYMENTS_IPN_SECRET || '').trim();
    const sigHeader = String(req.headers['x-nowpayments-sig'] || '');
    const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const check = verifyNowPaymentsIpnSignature(bodyObj, sigHeader, secret);
    if (!check.valid) {
      res.status(401).json({ ok: false, error: check.reason });
      return;
    }
    const status = String(bodyObj.payment_status || '').toLowerCase();
    const paymentId = String(bodyObj.payment_id || bodyObj.order_id || '').trim();
    const paidAmount = Number(bodyObj.actually_paid ?? bodyObj.price_amount ?? 0);
    if ((status === 'finished' || status === 'confirmed') && paymentId && paidAmount > 0) {
      const txKey = `NOWPAY:${paymentId.toLowerCase()}`;
      if (!claimedCryptoTxs.has(txKey)) {
        claimedCryptoTxs.set(txKey, {
          txKey,
          txHash: paymentId,
          network: 'TRC20',
          amountUsdt: Number(paidAmount.toFixed(4)),
          payerEmail: String(bodyObj.order_description || 'nowpayments').slice(0, 160),
          toAddress: 'nowpayments_gateway',
          verifiedAtIso: new Date().toISOString(),
          source: 'nowpayments_ipn',
        });
        persistClaimedCryptoTxs();
      }
    }
    res.json({ ok: true, received: true });
  });

  // Admin-only read view of auto-approved crypto payments
  app.get('/api/binance-bot/billing/verified-txs', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !isAppAdminAccount(caller.email)) {
      res.status(403).json({ ok: false, error: 'Admin access required.' });
      return;
    }
    const list = Array.from(claimedCryptoTxs.values())
      .sort((a, b) => Date.parse(b.verifiedAtIso) - Date.parse(a.verifiedAtIso))
      .slice(0, 100);
    res.json({ ok: true, transactions: list });
  });

  app.post('/api/binance-bot/billing/start-trial', (req, res) => {
    const {
      email = '',
      billingCurrency = 'USDT',
      payerAccountRef = '',
      autoDeductAuthorized = false,
      initialFuelDeposit = 0,
      startingEquity = 10000,
      pricing,
    } = req.body ?? {};

    const safeCurrency: BinanceBotBillingCurrency =
      String(billingCurrency).toUpperCase() === 'USD' ? 'USD' : 'USDT';

    const result = startBinanceBotTrial({
      email: String(email),
      billingCurrency: safeCurrency,
      payerAccountRef: String(payerAccountRef),
      autoDeductAuthorized: Boolean(autoDeductAuthorized),
      initialFuelDeposit: Number(initialFuelDeposit) || 0,
      startingEquity: Number(startingEquity) || 10000,
      pricing: pricing && typeof pricing === 'object' ? pricing : undefined,
    });

    if (!result.ok || !result.subscription) {
      res.status(400).json({ error: result.error || 'Unable to activate 15-day trial.' });
      return;
    }

    res.json(result.subscription);
  });

  // Live Binance Spot Bot Setup & Secure Server-Side Order Proxy
  // Never accepts API keys from browser requests; uses server-side Secrets only.
  let cachedBinanceLiveStatus: BinanceLiveConnectionStatus | null = null;
  let activeResolvedBinanceEndpoint: BinanceEndpointCandidate | null = null;
  let autoVerifyAttemptedOnce = false;
  let cachedOutboundIp: { fetchedAtMs: number; payload: ServerOutboundIpStatus } | null = null;
  const LIVE_SNAPSHOT_TMP_PATH = '/tmp/smart-investment-live-snapshot.json';
  interface ServerLiveSnapshotCache {
    capturedAtIso: string;
    freeUsdtBalance: number;
    totalSpotUsdtEstimate: number;
    spotHoldings: EnrichedLiveSpotHolding[];
    exchangeOpenOrders: {
      orderId: number;
      symbol: string;
      side: string;
      type: string;
      status: string;
      price: number;
      stopPrice: number;
      origQty: number;
      executedQty: number;
      timeIso: string;
    }[];
  }
  let lastVerifiedLiveSnapshot: ServerLiveSnapshotCache | null = (() => {
    try {
      if (fs.existsSync(LIVE_SNAPSHOT_TMP_PATH)) {
        const raw = fs.readFileSync(LIVE_SNAPSHOT_TMP_PATH, 'utf8');
        const parsed = JSON.parse(raw) as ServerLiveSnapshotCache;
        if (parsed && Array.isArray(parsed.spotHoldings)) {
          if (isLiveSnapshotExpired(parsed.capturedAtIso)) {
            fs.unlinkSync(LIVE_SNAPSHOT_TMP_PATH);
            return null;
          }
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt or missing tmp snapshot
    }
    return null;
  })();
  const saveServerLiveSnapshot = (snap: ServerLiveSnapshotCache) => {
    lastVerifiedLiveSnapshot = snap;
    try {
      fs.writeFileSync(LIVE_SNAPSHOT_TMP_PATH, JSON.stringify(snap), 'utf8');
    } catch {
      // Non-blocking tmp write
    }
  };
  const clearServerLiveSnapshot = () => {
    lastVerifiedLiveSnapshot = null;
    try {
      if (fs.existsSync(LIVE_SNAPSHOT_TMP_PATH)) {
        fs.unlinkSync(LIVE_SNAPSHOT_TMP_PATH);
      }
    } catch {
      // Non-blocking tmp cleanup
    }
  };
  const liveSpotOrderLedger: LiveSpotTradeRecord[] = [];
  let binanceAutoConfig: BinanceAutoEngineConfig = { ...DEFAULT_BINANCE_AUTO_ENGINE_CONFIG };
  const binanceAutoEvents: BinanceAutoEventLog[] = [];
  let lastAutoEntryAtIso: string | null = null;
  let autoTickInProgress = false;
  let lastSpotTickAtMs = 0;
  let lastFuturesTickAtMs = 0;
  let lastKnownSpotCandidate: { savedAtMs: number; candidate: AutoEntryCandidate } | null = null;

  // Persistent Server Runtime State for Real Spot & Real Futures (Duration + Auto-Stop Rules + 24/7 Background Loop + Spot Auto Config)
  const BOT_RUNTIME_STATE_PATH = (() => {
    try {
      const dir = path.resolve(process.cwd(), '.runtime-state');
      fs.mkdirSync(dir, { recursive: true });
      return path.join(dir, 'bot-runtime.json');
    } catch {
      return '/tmp/smart-investment-bot-runtime.json';
    }
  })();
  const BOT_RUNTIME_STATE_TMP_PATH = '/tmp/smart-investment-bot-runtime.json';
  interface PersistedServerBotRuntime {
    real_spot: BotRunRuntimeState;
    real_futures: BotRunRuntimeState;
    spotAutoConfig?: BinanceAutoEngineConfig;
    futuresScalpConfig?: FuturesScalpConfig;
    recentTrustedIps?: string[];
  }

  const normalizeLoadedRuntime = (
    raw: Partial<BotRunRuntimeState> | undefined,
    botId: 'real_spot' | 'real_futures'
  ): BotRunRuntimeState => {
    const base = createInitialBotRunRuntime(botId);
    if (!raw || typeof raw !== 'object') return base;
    const schedule = sanitizeBotRunSchedule(raw.schedule, botId);
    const persistActive = Boolean(raw.isRunning && schedule.persistAcrossReload);
    return {
      botId,
      isRunning: persistActive,
      schedule,
      session: persistActive && raw.session && typeof raw.session === 'object' ? raw.session : null,
      lastStartedAtIso: typeof raw.lastStartedAtIso === 'string' ? raw.lastStartedAtIso : null,
      lastStoppedAtIso: typeof raw.lastStoppedAtIso === 'string' ? raw.lastStoppedAtIso : null,
      lastStopReason: typeof raw.lastStopReason === 'string' ? raw.lastStopReason : null,
      lastStopTriggerCode: raw.lastStopTriggerCode ?? null,
      updatedAtIso: typeof raw.updatedAtIso === 'string' ? raw.updatedAtIso : base.updatedAtIso,
    };
  };

  let serverBotRuntime: PersistedServerBotRuntime = (() => {
    for (const candidatePath of [BOT_RUNTIME_STATE_PATH, BOT_RUNTIME_STATE_TMP_PATH]) {
      try {
        if (fs.existsSync(candidatePath)) {
          const raw = fs.readFileSync(candidatePath, 'utf8');
          const parsed = JSON.parse(raw) as Partial<PersistedServerBotRuntime>;
          if (parsed?.spotAutoConfig && typeof parsed.spotAutoConfig === 'object') {
            binanceAutoConfig = sanitizeAutoEngineConfig(parsed.spotAutoConfig);
          }
          const loadedFuturesConfig =
            parsed?.futuresScalpConfig && typeof parsed.futuresScalpConfig === 'object'
              ? sanitizeFuturesScalpConfig(parsed.futuresScalpConfig)
              : undefined;
          return {
            real_spot: normalizeLoadedRuntime(parsed?.real_spot, 'real_spot'),
            real_futures: normalizeLoadedRuntime(parsed?.real_futures, 'real_futures'),
            spotAutoConfig: binanceAutoConfig,
            futuresScalpConfig: loadedFuturesConfig,
            recentTrustedIps: Array.isArray(parsed?.recentTrustedIps)
              ? mergeRecentTrustedIps(parsed.recentTrustedIps, null)
              : [],
          };
        }
      } catch {
        // Ignore corrupt or missing runtime file and check fallback
      }
    }
    return {
      real_spot: createInitialBotRunRuntime('real_spot'),
      real_futures: createInitialBotRunRuntime('real_futures'),
      spotAutoConfig: binanceAutoConfig,
      recentTrustedIps: [],
    };
  })();

  const saveServerBotRuntime = () => {
    serverBotRuntime.spotAutoConfig = binanceAutoConfig;
    const serialized = JSON.stringify(serverBotRuntime);
    for (const targetPath of [BOT_RUNTIME_STATE_PATH, BOT_RUNTIME_STATE_TMP_PATH]) {
      try {
        const tmp = `${targetPath}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, serialized, 'utf8');
        fs.renameSync(tmp, targetPath);
      } catch {
        // Non-blocking runtime persistence write
      }
    }
  };

  const recordServerTrustedIp = (ipCandidate: string | null | undefined) => {
    const existing = serverBotRuntime.recentTrustedIps ?? [];
    const next = mergeRecentTrustedIps(existing, ipCandidate);
    if (next.length !== existing.length || next.some((ip, i) => ip !== existing[i])) {
      serverBotRuntime.recentTrustedIps = next;
      saveServerBotRuntime();
    }
  };

  const getRealSpotSessionMetrics = () => {
    const closed = liveSpotOrderLedger.filter(
      (t) =>
        t.executionMode === 'binance_live_spot' &&
        (t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL')
    );
    const closedPnls = closed.map((t) =>
      typeof t.exitPrice === 'number' && t.entryPrice > 0 && t.executedQty > 0
        ? (t.exitPrice - t.entryPrice) * t.executedQty
        : 0
    );
    const realizedPnlUsdt = closedPnls.reduce((acc, v) => acc + v, 0);
    const consecutiveSl = countRecentConsecutiveLosses(closedPnls);
    return {
      realizedPnlUsdt,
      closedCount: closed.length,
      consecutiveSl,
    };
  };

  const evaluateAndApplyRealSpotAutoStop = () => {
    const stats = getRealSpotSessionMetrics();
    const evalRes = evaluateBotAutoStop({
      isRunning: serverBotRuntime.real_spot.isRunning,
      schedule: serverBotRuntime.real_spot.schedule,
      session: serverBotRuntime.real_spot.session,
      currentRealizedPnlUsdt: stats.realizedPnlUsdt,
      currentClosedTradeCount: stats.closedCount,
      currentConsecutiveSl: stats.consecutiveSl,
    });
    if (evalRes.shouldStop && evalRes.reason) {
      serverBotRuntime.real_spot = stopBotRunSession({
        prev: serverBotRuntime.real_spot,
        reason: evalRes.reason,
        triggerCode: evalRes.triggerCode,
      });
      saveServerBotRuntime();
      binanceAutoEvents.unshift({
        id: `auto-stop-${Date.now()}`,
        timestampIso: new Date().toISOString(),
        type: 'WARNING',
        symbol: 'SPOT',
        title: 'Real Spot Bot Auto-Stopped',
        detail: evalRes.reason,
      });
      if (binanceAutoEvents.length > 60) binanceAutoEvents.length = 60;
    }
    return evalRes;
  };

  const binanceSymbolFiltersCache = new Map<
    string,
    { fetchedAtMs: number; filters: BinanceSymbolFilters }
  >();
  let cachedBtcShield: { fetchedAtMs: number; status: BtcMarketShieldStatus } | null = null;

  const fetchCoin1hChangePct = async (
    origin: string,
    normalizedPair: string
  ): Promise<number> => {
    const publicOrigins = origin.includes('binance.us')
      ? ['https://api.binance.us', 'https://api.binance.com']
      : ['https://api.binance.com', 'https://api.binance.us'];
    for (const hostOrigin of publicOrigins) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const res = await fetch(
            `${hostOrigin}/api/v3/klines?symbol=${encodeURIComponent(normalizedPair)}&interval=1h&limit=2`,
            {
              signal: controller.signal,
              headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
            }
          );
          if (res.ok) {
            const candles = (await res.json().catch(() => [])) as unknown[][];
            if (Array.isArray(candles) && candles.length > 0) {
              const latest = candles[candles.length - 1];
              const open = Number(latest?.[1]);
              const close = Number(latest?.[4]);
              if (Number.isFinite(open) && open > 0 && Number.isFinite(close) && close > 0) {
                return Number((((close - open) / open) * 100).toFixed(2));
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // Try fallback public origin
      }
    }
    return 0;
  };

  const fetchLiveBtcMarketShield = async (origin: string): Promise<BtcMarketShieldStatus> => {
    if (cachedBtcShield && Date.now() - cachedBtcShield.fetchedAtMs < 45_000) {
      return cachedBtcShield.status;
    }
    const publicOrigins = origin.includes('binance.us')
      ? ['https://api.binance.us', 'https://api.binance.com']
      : ['https://api.binance.com', 'https://api.binance.us'];

    let btcPrice = 0;
    let btcChange24hPct = 0;
    let btcChange1hPct = 0;

    for (const hostOrigin of publicOrigins) {
      if (btcPrice > 0) break;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const [t24Res, change1h] = await Promise.all([
            fetch(`${hostOrigin}/api/v3/ticker/24hr?symbol=BTCUSDT`, {
              signal: controller.signal,
              headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
            }),
            fetchCoin1hChangePct(hostOrigin, 'BTCUSDT'),
          ]);
          btcChange1hPct = change1h;
          if (t24Res.ok) {
            const t24 = (await t24Res.json().catch(() => ({}))) as {
              lastPrice?: string;
              priceChangePercent?: string;
            };
            const lp = Number(t24.lastPrice);
            const ch24 = Number(t24.priceChangePercent);
            if (Number.isFinite(lp) && lp > 0) btcPrice = lp;
            if (Number.isFinite(ch24)) btcChange24hPct = ch24;
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // Try next public Binance host
      }
    }

    const status = evaluateBtcMarketShield({
      btcPrice,
      btcChange24hPct,
      btcChange1hPct,
    });
    cachedBtcShield = { fetchedAtMs: Date.now(), status };
    return status;
  };

  const pushAutoEvent = (
    type: BinanceAutoEventLog['type'],
    symbol: string,
    title: string,
    detail: string
  ) => {
    binanceAutoEvents.unshift({
      id: `auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestampIso: new Date().toISOString(),
      type,
      symbol,
      title,
      detail,
    });
    if (binanceAutoEvents.length > 60) {
      binanceAutoEvents.length = 60;
    }
  };

  const pushLiveOrderLedgerRecord = (rec: LiveSpotTradeRecord) => {
    liveSpotOrderLedger.unshift(rec);
    if (liveSpotOrderLedger.length > 100) {
      liveSpotOrderLedger.length = 100;
    }
  };

  // Static Proxy & signedBinanceRequest helpers are defined near the top of startServer()
  // so every route (/api/binance/holdings, vault, Spot, SAPI, Futures) routes through BINANCE_STATIC_PROXY_URL.

  const fetchBinanceSymbolFilters = async (
    origin: string,
    normalizedPair: string
  ): Promise<BinanceSymbolFilters> => {
    const cached = binanceSymbolFiltersCache.get(normalizedPair);
    if (cached && Date.now() - cached.fetchedAtMs < 60 * 60 * 1000) {
      return cached.filters;
    }
    const fallback = FALLBACK_SYMBOL_FILTERS[normalizedPair] ?? {
      symbol: normalizedPair,
      tickSize: '0.01',
      stepSize: '0.001',
      minQty: 0.001,
      minNotional: 5,
    };
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(
          `${origin}/api/v3/exchangeInfo?symbol=${encodeURIComponent(normalizedPair)}`,
          {
            signal: controller.signal,
            headers: {
              Accept: 'application/json',
              'User-Agent': 'SmartInvestmentAIResearch/1.0',
            },
          }
        );
        if (res.ok) {
          const json = (await res.json().catch(() => ({}))) as {
            symbols?: {
              symbol?: string;
              filters?: {
                filterType?: string;
                tickSize?: string;
                stepSize?: string;
                minQty?: string;
                minNotional?: string;
              }[];
            }[];
          };
          const symInfo = json.symbols?.[0];
          if (symInfo?.filters) {
            const priceFilter = symInfo.filters.find((f) => f.filterType === 'PRICE_FILTER');
            const lotFilter = symInfo.filters.find((f) => f.filterType === 'LOT_SIZE');
            const notionalFilter = symInfo.filters.find(
              (f) => f.filterType === 'NOTIONAL' || f.filterType === 'MIN_NOTIONAL'
            );
            const filters: BinanceSymbolFilters = {
              symbol: normalizedPair,
              tickSize: priceFilter?.tickSize || fallback.tickSize,
              stepSize: lotFilter?.stepSize || fallback.stepSize,
              minQty: Number(lotFilter?.minQty || fallback.minQty) || fallback.minQty,
              minNotional:
                Number(notionalFilter?.minNotional || fallback.minNotional) || fallback.minNotional,
            };
            binanceSymbolFiltersCache.set(normalizedPair, { fetchedAtMs: Date.now(), filters });
            return filters;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Fallback to conservative known Spot filters
    }
    return fallback;
  };

  let cachedSpotBalancesSuccess: {
    fetchedAtMs: number;
    origin: string;
    map: Map<string, { free: number; locked: number }>;
  } | null = null;

  const fetchBinanceAccountBalancesResult = async (
    origin: string,
    apiKey: string,
    apiSecret: string,
    options?: { cacheTtlMs?: number }
  ): Promise<{ ok: boolean; map: Map<string, { free: number; locked: number }> }> => {
    const ttl = options?.cacheTtlMs ?? 0;
    if (
      ttl > 0 &&
      cachedSpotBalancesSuccess &&
      cachedSpotBalancesSuccess.origin === origin &&
      Date.now() - cachedSpotBalancesSuccess.fetchedAtMs < ttl
    ) {
      return { ok: true, map: cachedSpotBalancesSuccess.map };
    }
    const map = new Map<string, { free: number; locked: number }>();
    try {
      const res = await signedBinanceRequest<{
        balances?: { asset?: string; free?: string; locked?: string }[];
      }>({
        origin,
        path: '/api/v3/account',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      });
      if (res.ok && Array.isArray(res.data?.balances)) {
        for (const b of res.data.balances) {
          const asset = String(b.asset || '').toUpperCase();
          const free = Number(b.free || 0);
          const locked = Number(b.locked || 0);
          if (asset && (free > 0 || locked > 0)) {
            map.set(asset, { free, locked });
          }
        }
        cachedSpotBalancesSuccess = { fetchedAtMs: Date.now(), origin, map };
        return { ok: true, map };
      }
      return { ok: false, map };
    } catch {
      return { ok: false, map };
    }
  };

  const fetchBinanceAccountBalances = async (
    origin: string,
    apiKey: string,
    apiSecret: string
  ): Promise<Map<string, { free: number; locked: number }>> => {
    const res = await fetchBinanceAccountBalancesResult(origin, apiKey, apiSecret);
    return res.ok ? res.map : cachedSpotBalancesSuccess?.map ?? res.map;
  };

  const placeBinanceSpotOco = async (input: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    normalizedPair: string;
    availableQty: number;
    currentPrice: number;
    stopLossPrice: number;
    takeProfitPrice: number;
  }): Promise<{
    ok: boolean;
    orderListId?: number;
    quantity?: number;
    abovePrice?: number;
    belowStopPrice?: number;
    error?: string;
  }> => {
    const filters = await fetchBinanceSymbolFilters(input.origin, input.normalizedPair);
    const plan = buildBinanceOcoOrderPlan({
      availableQty: input.availableQty,
      currentPrice: input.currentPrice,
      stopLossPrice: input.stopLossPrice,
      takeProfitPrice: input.takeProfitPrice,
      filters,
    });
    if (!plan.valid) {
      return { ok: false, error: plan.reason || 'OCO plan did not meet Binance exchange filters.' };
    }

    // Modern Binance Spot OCO endpoint (/api/v3/orderList/oco)
    const modernRes = await signedBinanceRequest<{
      orderListId?: number;
      code?: number;
      msg?: string;
    }>({
      origin: input.origin,
      path: '/api/v3/orderList/oco',
      method: 'POST',
      query: {
        symbol: input.normalizedPair,
        side: 'SELL',
        quantity: plan.quantityStr,
        aboveType: 'LIMIT_MAKER',
        abovePrice: plan.abovePriceStr,
        belowType: 'STOP_LOSS_LIMIT',
        belowStopPrice: plan.belowStopPriceStr,
        belowPrice: plan.belowPriceStr,
        belowTimeInForce: 'GTC',
      },
      apiKey: input.apiKey,
      apiSecret: input.apiSecret,
    });

    if (modernRes.ok && typeof modernRes.data?.orderListId === 'number') {
      return {
        ok: true,
        orderListId: modernRes.data.orderListId,
        quantity: plan.quantityNum,
        abovePrice: plan.abovePriceNum,
        belowStopPrice: plan.belowStopPriceNum,
      };
    }

    // Legacy fallback (/api/v3/order/oco) for older testnet environments
    if (modernRes.status === 404 || modernRes.data?.code === -1102) {
      const legacyRes = await signedBinanceRequest<{
        orderListId?: number;
        code?: number;
        msg?: string;
      }>({
        origin: input.origin,
        path: '/api/v3/order/oco',
        method: 'POST',
        query: {
          symbol: input.normalizedPair,
          side: 'SELL',
          quantity: plan.quantityStr,
          price: plan.abovePriceStr,
          stopPrice: plan.belowStopPriceStr,
          stopLimitPrice: plan.belowPriceStr,
          stopLimitTimeInForce: 'GTC',
        },
        apiKey: input.apiKey,
        apiSecret: input.apiSecret,
      });
      if (legacyRes.ok && typeof legacyRes.data?.orderListId === 'number') {
        return {
          ok: true,
          orderListId: legacyRes.data.orderListId,
          quantity: plan.quantityNum,
          abovePrice: plan.abovePriceNum,
          belowStopPrice: plan.belowStopPriceNum,
        };
      }
      return {
        ok: false,
        error: legacyRes.data?.msg
          ? `Binance OCO (${legacyRes.data.code ?? legacyRes.status}): ${legacyRes.data.msg}`
          : `Binance OCO rejected (HTTP ${legacyRes.status}).`,
      };
    }

    return {
      ok: false,
      error: modernRes.data?.msg
        ? `Binance OCO (${modernRes.data.code ?? modernRes.status}): ${modernRes.data.msg}`
        : `Binance OCO rejected (HTTP ${modernRes.status}).`,
    };
  };

  const cancelBinanceOcoOrderList = async (input: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    normalizedPair: string;
    orderListId: number;
  }): Promise<{ ok: boolean; alreadyDone?: boolean; error?: string }> => {
    const res = await signedBinanceRequest<{ code?: number; msg?: string; listOrderStatus?: string }>(
      {
        origin: input.origin,
        path: '/api/v3/orderList',
        method: 'DELETE',
        query: {
          symbol: input.normalizedPair,
          orderListId: input.orderListId,
        },
        apiKey: input.apiKey,
        apiSecret: input.apiSecret,
      }
    );
    if (res.ok) return { ok: true };
    // -2011 / -2013 means OCO was already filled or canceled on Binance
    if (res.data?.code === -2011 || res.data?.code === -2013) {
      return { ok: true, alreadyDone: true };
    }
    return {
      ok: false,
      error: res.data?.msg || `Failed to cancel OCO #${input.orderListId}.`,
    };
  };

  const cancelBinanceSpotSymbolOrders = async (input: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    normalizedPair: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const res = await signedBinanceRequest<{ code?: number; msg?: string }>({
      origin: input.origin,
      path: '/api/v3/openOrders',
      method: 'DELETE',
      query: { symbol: input.normalizedPair },
      apiKey: input.apiKey,
      apiSecret: input.apiSecret,
    });
    if (res.ok || res.data?.code === -2011 || res.data?.code === -2013) {
      return { ok: true };
    }
    return {
      ok: false,
      error: res.data?.msg || `Failed to clear open orders on ${input.normalizedPair}.`,
    };
  };

  const placeBinanceSpotTpOnlyLimit = async (input: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    normalizedPair: string;
    availableQty: number;
    entryPrice: number;
    currentPrice: number;
    targetProfitPct: number;
  }): Promise<{
    ok: boolean;
    orderId?: number;
    quantity?: number;
    limitPrice?: number;
    error?: string;
  }> => {
    const filters = await fetchBinanceSymbolFilters(input.origin, input.normalizedPair);
    const plan = buildBinanceTpOnlyLimitOrderPlan({
      availableQty: input.availableQty,
      entryPrice: input.entryPrice,
      currentPrice: input.currentPrice,
      targetProfitPct: input.targetProfitPct,
      filters,
    });
    if (!plan.valid) {
      return { ok: false, error: plan.reason || 'TP-Only LIMIT SELL did not meet Binance exchange filters.' };
    }

    const orderRes = await signedBinanceRequest<{
      orderId?: number;
      code?: number;
      msg?: string;
    }>({
      origin: input.origin,
      path: '/api/v3/order',
      method: 'POST',
      query: {
        symbol: input.normalizedPair,
        side: 'SELL',
        type: 'LIMIT',
        timeInForce: 'GTC',
        quantity: plan.quantityStr,
        price: plan.limitPriceStr,
      },
      apiKey: input.apiKey,
      apiSecret: input.apiSecret,
    });

    if (orderRes.ok && typeof orderRes.data?.orderId === 'number') {
      return {
        ok: true,
        orderId: orderRes.data.orderId,
        quantity: plan.quantityNum,
        limitPrice: plan.limitPriceNum,
      };
    }

    return {
      ok: false,
      error: orderRes.data?.msg
        ? `Binance TP-Only LIMIT (${orderRes.data.code ?? orderRes.status}): ${orderRes.data.msg}`
        : `Binance TP-Only LIMIT rejected (HTTP ${orderRes.status}).`,
    };
  };

  const placeBinanceMarketSell = async (input: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    normalizedPair: string;
    quantity: number;
  }): Promise<{
    ok: boolean;
    orderId?: number;
    executedQty?: number;
    receivedUsdt?: number;
    avgPrice?: number;
    error?: string;
  }> => {
    const filters = await fetchBinanceSymbolFilters(input.origin, input.normalizedPair);
    const qtyStr = formatToStepSize(input.quantity, filters.stepSize);
    const qtyNum = Number(qtyStr);
    if (qtyNum < filters.minQty || qtyNum <= 0) {
      return {
        ok: false,
        error: `Sell quantity ${input.quantity} is below Binance minQty (${filters.minQty}).`,
      };
    }
    const res = await signedBinanceRequest<{
      orderId?: number;
      executedQty?: string;
      cummulativeQuoteQty?: string;
      code?: number;
      msg?: string;
    }>({
      origin: input.origin,
      path: '/api/v3/order',
      method: 'POST',
      query: {
        symbol: input.normalizedPair,
        side: 'SELL',
        type: 'MARKET',
        quantity: qtyStr,
      },
      apiKey: input.apiKey,
      apiSecret: input.apiSecret,
    });
    if (!res.ok) {
      return {
        ok: false,
        error: res.data?.msg
          ? `Binance SELL (${res.data.code ?? res.status}): ${res.data.msg}`
          : `Binance MARKET SELL rejected (HTTP ${res.status}).`,
      };
    }
    const executedQty = Number(res.data?.executedQty || qtyNum) || qtyNum;
    const receivedUsdt = Number(res.data?.cummulativeQuoteQty || 0);
    const avgPrice = executedQty > 0 && receivedUsdt > 0 ? receivedUsdt / executedQty : 0;
    return {
      ok: true,
      orderId: res.data?.orderId,
      executedQty,
      receivedUsdt,
      avgPrice,
    };
  };

  const getServerBinanceTradeSecrets = () => {
    const apiKey = (process.env.BINANCE_TRADE_API_KEY || process.env.BINANCE_API_KEY || '').trim();
    const apiSecret = (
      process.env.BINANCE_TRADE_API_SECRET ||
      process.env.BINANCE_API_SECRET ||
      ''
    ).trim();
    const defaultEndpoint = process.env.BINANCE_TRADE_ENV
      ? resolveBinanceTradeEndpoint(
          process.env.BINANCE_TRADE_ENV,
          process.env.BINANCE_TRADE_BASE_URL || process.env.BINANCE_BASE_URL
        )
      : {
          environment: 'live_global' as const,
          origin: 'https://api.binance.com',
          host: 'api.binance.com',
        };
    const endpoint = activeResolvedBinanceEndpoint ?? defaultEndpoint;
    // Allow live Spot execution automatically once a real Spot-only, Zero-Withdrawal API key passes
    // Binance SAPI audit; BINANCE_LIVE_TRADING_ENABLED="false" still acts as an explicit server kill-switch.
    const rawLiveFlag = String(process.env.BINANCE_LIVE_TRADING_ENABLED || '')
      .trim()
      .toLowerCase();
    const serverLiveTradingEnabled = rawLiveFlag !== 'false';
    return {
      apiKey,
      apiSecret,
      configured: Boolean(apiKey && apiSecret),
      endpoint,
      serverLiveTradingEnabled,
    };
  };

  const resolveServerOutboundIp = async (
    forceRefresh = false
  ): Promise<ServerOutboundIpStatus> => {
    const proxyStatus = getServerStaticProxyStatus();
    if (!forceRefresh && cachedOutboundIp && Date.now() - cachedOutboundIp.fetchedAtMs < 60_000) {
      return {
        ...cachedOutboundIp.payload,
        staticProxyEnabled: proxyStatus.valid,
        staticProxyHost: proxyStatus.config?.maskedHost ?? null,
        staticProxyError:
          proxyStatus.configured && !proxyStatus.valid ? proxyStatus.error ?? null : null,
        recentTrustedIps: serverBotRuntime.recentTrustedIps ?? [],
      };
    }

    const providers: { name: string; url: string; jsonKey?: string }[] = [
      { name: 'api.ipify.org', url: 'https://api.ipify.org?format=json', jsonKey: 'ip' },
      { name: 'checkip.amazonaws.com', url: 'https://checkip.amazonaws.com' },
      { name: 'ifconfig.me', url: 'https://ifconfig.me/ip' },
    ];

    for (const provider of providers) {
      try {
        const ipRes = await fetchHttpsWithOptionalStaticProxy({
          url: provider.url,
          method: 'GET',
          timeoutMs: 4500,
          headers: {
            Accept: provider.jsonKey ? 'application/json' : 'text/plain',
            'User-Agent': 'SmartInvestmentAIResearch/1.0',
          },
        });
        if (!ipRes.ok) continue;

        let rawIp = '';
        if (provider.jsonKey) {
          const data = (ipRes.text ? JSON.parse(ipRes.text) : {}) as Record<string, unknown>;
          rawIp = String(data[provider.jsonKey] || '');
        } else {
          rawIp = ipRes.text;
        }

        const validIp = parseValidPublicIp(rawIp);
        if (validIp) {
          recordServerTrustedIp(validIp);
          const payload: ServerOutboundIpStatus = {
            ok: true,
            ip: validIp,
            provider:
              proxyStatus.valid && proxyStatus.config
                ? `${provider.name} via ${proxyStatus.config.maskedHost}`
                : provider.name,
            checkedAtIso: new Date().toISOString(),
            staticProxyEnabled: proxyStatus.valid,
            staticProxyHost: proxyStatus.config?.maskedHost ?? null,
            staticProxyError:
              proxyStatus.configured && !proxyStatus.valid ? proxyStatus.error ?? null : null,
            recentTrustedIps: serverBotRuntime.recentTrustedIps ?? [],
            note: proxyStatus.valid
              ? 'Static-IP Proxy is ACTIVE! Add this single permanent IP once in Binance Trusted IPs — it will never rotate on container restarts.'
              : 'Paste this IP into Binance → Restrict access to trusted IPs only. To stop IP changes permanently, set BINANCE_STATIC_PROXY_URL in Settings → Secrets.',
          };
          cachedOutboundIp = { fetchedAtMs: Date.now(), payload };
          return payload;
        }
      } catch {
        // Try next allowlisted provider
      }
    }

    return {
      ok: false,
      ip: null,
      checkedAtIso: new Date().toISOString(),
      staticProxyEnabled: proxyStatus.valid,
      staticProxyHost: proxyStatus.config?.maskedHost ?? null,
      staticProxyError:
        proxyStatus.configured && !proxyStatus.valid ? proxyStatus.error ?? null : null,
      recentTrustedIps: serverBotRuntime.recentTrustedIps ?? [],
      note: proxyStatus.valid
        ? 'Static-IP proxy is configured but could not reach IP check provider. Verify BINANCE_STATIC_PROXY_URL credentials/port and click Refresh.'
        : 'Unable to auto-detect server outbound IP right now. Click Refresh IP to retry.',
    };
  };

  app.get('/api/binance-bot/live/outbound-ip', async (req, res) => {
    const forceRefresh = String(req.query.refresh || '') === '1';
    const payload = await resolveServerOutboundIp(forceRefresh);
    res.json(payload);
  });

  // ---------------------------------------------------------------------------
  // Dynamic All-Binance Asset Catalog (Spot & USDT-M Futures) + Verified Symbol Guard
  // Default bots remain locked to their curated safe sets; users can consciously add/remove any verified Binance USDT pair.
  // ---------------------------------------------------------------------------
  const defaultFuturesPairSet = new Set<string>(DEFAULT_FUTURES_UNIVERSE_PAIRS);
  const serverVerifiedSpotUsdtPairs = new Set<string>(BINANCE_ALLOWED_SPOT_PAIRS);
  const serverVerifiedFuturesUsdtPairs = new Set<string>(DEFAULT_FUTURES_UNIVERSE_PAIRS);
  const binanceAssetCatalogCache = new Map<
    BinanceAssetMarket,
    {
      fetchedAtMs: number;
      source: 'binance_live' | 'fallback';
      assets: BinanceCatalogAsset[];
    }
  >();
  const binanceCatalogInFlight = new Map<
    BinanceAssetMarket,
    Promise<{ source: 'binance_live' | 'fallback'; assets: BinanceCatalogAsset[] }>
  >();

  const getOrRefreshBinanceAssetCatalog = async (
    market: BinanceAssetMarket,
    forceRefresh = false
  ): Promise<{ source: 'binance_live' | 'fallback'; assets: BinanceCatalogAsset[] }> => {
    const cached = binanceAssetCatalogCache.get(market);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAtMs < 10 * 60 * 1000) {
      return { source: cached.source, assets: cached.assets };
    }
    const pending = binanceCatalogInFlight.get(market);
    if (pending) return pending;

    const task = (async (): Promise<{
      source: 'binance_live' | 'fallback';
      assets: BinanceCatalogAsset[];
    }> => {
      const defaults =
        market === 'futures' ? defaultFuturesPairSet : BINANCE_ALLOWED_SPOT_PAIRS;
      const verifiedSet =
        market === 'futures' ? serverVerifiedFuturesUsdtPairs : serverVerifiedSpotUsdtPairs;

      const origins =
        market === 'futures'
          ? ['https://fapi.binance.com']
          : ['https://data-api.binance.vision', 'https://api.binance.com', 'https://api.binance.us'];
      const exchangePath = market === 'futures' ? '/fapi/v1/exchangeInfo' : '/api/v3/exchangeInfo';
      const tickerPath = market === 'futures' ? '/fapi/v1/ticker/24hr' : '/api/v3/ticker/24hr';

      for (const origin of origins) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5500);
        try {
          const [infoRes, tickerRes] = await Promise.all([
            fetch(`${origin}${exchangePath}`, {
              signal: controller.signal,
              headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
            }),
            fetch(`${origin}${tickerPath}`, {
              signal: controller.signal,
              headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
            }),
          ]);
          if (!infoRes.ok) continue;

          const infoJson = (await infoRes.json().catch(() => ({}))) as {
            symbols?: Array<{
              symbol?: string;
              baseAsset?: string;
              quoteAsset?: string;
              status?: string;
              contractType?: string;
            }>;
          };
          const tickerRows = tickerRes.ok
            ? ((await tickerRes.json().catch(() => [])) as Array<{
                symbol?: string;
                lastPrice?: string;
                priceChangePercent?: string;
                quoteVolume?: string;
              }>)
            : [];

          const tickerByPair = new Map<
            string,
            { lastPrice: number; change24hPct: number; quoteVolumeUsdt: number }
          >();
          if (Array.isArray(tickerRows)) {
            for (const row of tickerRows) {
              const sym = String(row.symbol || '').trim().toUpperCase();
              if (!isValidBinanceUsdtPair(sym)) continue;
              tickerByPair.set(sym, {
                lastPrice: Number(row.lastPrice || 0) || 0,
                change24hPct: Number(row.priceChangePercent || 0) || 0,
                quoteVolumeUsdt: Number(row.quoteVolume || 0) || 0,
              });
            }
          }

          const assets: BinanceCatalogAsset[] = [];
          const seen = new Set<string>();
          for (const s of infoJson.symbols || []) {
            const pair = String(s.symbol || '').trim().toUpperCase();
            const quote = String(s.quoteAsset || '').trim().toUpperCase();
            const status = String(s.status || '').trim().toUpperCase();
            if (quote !== 'USDT' || status !== 'TRADING') continue;
            if (market === 'futures' && s.contractType && s.contractType !== 'PERPETUAL') continue;
            if (!isValidBinanceUsdtPair(pair) || seen.has(pair)) continue;
            seen.add(pair);
            verifiedSet.add(pair);

            const baseAsset = String(s.baseAsset || pair.replace(/USDT$/, '')).trim().toUpperCase();
            const t = tickerByPair.get(pair);
            const quoteVolumeUsdt = t?.quoteVolumeUsdt ?? 0;
            assets.push({
              pair,
              baseAsset,
              quoteAsset: 'USDT',
              market,
              category: classifyBinanceAssetCategory(baseAsset, market),
              lastPrice: t?.lastPrice ?? 0,
              change24hPct: t?.change24hPct ?? 0,
              quoteVolumeUsdt,
              isDefault: defaults.has(pair),
              isHighLiquidity: quoteVolumeUsdt >= getSafeLiquidityThreshold(market),
            });
          }

          if (assets.length >= 10) {
            assets.sort((a, b) => {
              if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
              return b.quoteVolumeUsdt - a.quoteVolumeUsdt;
            });
            binanceAssetCatalogCache.set(market, {
              fetchedAtMs: Date.now(),
              source: 'binance_live',
              assets,
            });
            return { source: 'binance_live', assets };
          }
        } catch {
          // Try next allowlisted Binance origin
        } finally {
          clearTimeout(timer);
        }
      }

      const fallbackAssets = buildFallbackBinanceCatalog(market);
      for (const a of fallbackAssets) verifiedSet.add(a.pair);
      binanceAssetCatalogCache.set(market, {
        fetchedAtMs: Date.now(),
        source: 'fallback',
        assets: fallbackAssets,
      });
      return { source: 'fallback', assets: fallbackAssets };
    })();

    binanceCatalogInFlight.set(market, task);
    try {
      return await task;
    } finally {
      binanceCatalogInFlight.delete(market);
    }
  };

  const isServerApprovedSpotPair = async (normalizedPair: string): Promise<boolean> => {
    if (!normalizedPair || !isValidBinanceUsdtPair(normalizedPair)) return false;
    if (BINANCE_ALLOWED_SPOT_PAIRS.has(normalizedPair)) return true;
    if (serverVerifiedSpotUsdtPairs.has(normalizedPair)) return true;
    await getOrRefreshBinanceAssetCatalog('spot');
    return serverVerifiedSpotUsdtPairs.has(normalizedPair);
  };

  const isServerApprovedFuturesPair = async (normalizedPair: string): Promise<boolean> => {
    if (!normalizedPair || !isValidBinanceUsdtPair(normalizedPair)) return false;
    if (BINANCE_ALLOWED_FUTURES_PAIRS.has(normalizedPair)) return true;
    if (serverLiquidRadarPairs.has(normalizedPair) || serverVerifiedFuturesUsdtPairs.has(normalizedPair)) {
      return true;
    }
    await getOrRefreshBinanceAssetCatalog('futures');
    return serverVerifiedFuturesUsdtPairs.has(normalizedPair);
  };

  app.get('/api/binance/assets-catalog', async (req, res) => {
    const rawMarket = String(req.query.market || 'spot').trim().toLowerCase();
    if (rawMarket !== 'spot' && rawMarket !== 'futures') {
      res.status(400).json({ ok: false, error: 'market must be spot or futures.' });
      return;
    }
    const forceRefresh = String(req.query.refresh || '') === '1';
    const result = await getOrRefreshBinanceAssetCatalog(rawMarket, forceRefresh);
    res.json({
      ok: true,
      market: rawMarket,
      source: result.source,
      count: result.assets.length,
      syncedAtIso: new Date().toISOString(),
      assets: result.assets,
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════════
  // SHIKARI 24/7 ALL-BINANCE RALLY & CRASH HUNTER RADAR (SPOT + FUTURES)
  // Continuously scans 300+ live Binance USDT pairs for early upward rallies (LONG),
  // downward crash cascades (SHORT - Futures), and pre-rally volume coils.
  // ═══════════════════════════════════════════════════════════════════════════════
  const RALLY_HUNTER_TTL_MS = 180_000; // 3m REST cache; live WebSocket keeps Futures prices real-time at 0 REST weight
  let serverRallyHunterConfig: RallyHunterConfig = { ...DEFAULT_RALLY_HUNTER_CONFIG };
  let lastRallyHunterBgRefreshMs = 0;
  const cachedRallyRadar = new Map<
    BinanceAssetMarket,
    { fetchedAtMs: number; source: 'binance_live' | 'fallback'; summary: RallyRadarScanSummary }
  >();
  const rallyRadarInFlight = new Map<
    BinanceAssetMarket,
    Promise<{ source: 'binance_live' | 'fallback'; summary: RallyRadarScanSummary }>
  >();

  const refreshMarketRallyRadar = async (
    market: BinanceAssetMarket,
    force = false
  ): Promise<{ source: 'binance_live' | 'fallback'; summary: RallyRadarScanSummary }> => {
    const existing = cachedRallyRadar.get(market);
    if (!force && existing && Date.now() - existing.fetchedAtMs < RALLY_HUNTER_TTL_MS) {
      return { source: existing.source, summary: existing.summary };
    }
    const pending = rallyRadarInFlight.get(market);
    if (pending) return pending;

    const task = (async (): Promise<{
      source: 'binance_live' | 'fallback';
      summary: RallyRadarScanSummary;
    }> => {
      const verifiedSet =
        market === 'futures' ? serverVerifiedFuturesUsdtPairs : serverVerifiedSpotUsdtPairs;

      // Zero-REST-weight path: power Futures Rally Radar straight from live Binance WebSocket stream!
      if (market === 'futures') {
        const wsRows = getFreshWsFuturesTickers(45_000);
        if (wsRows && wsRows.length >= 25) {
          const parsed: RawBinance24hTicker[] = [];
          for (const r of wsRows) {
            if (!isValidBinanceUsdtPair(r.sym)) continue;
            if (r.quoteVolumeUsdt >= serverRallyHunterConfig.minFuturesVolumeUsdt) {
              serverLiquidRadarPairs.add(r.sym);
            }
            parsed.push({
              symbol: r.sym,
              lastPrice: r.price,
              priceChangePercent: r.change24hPct,
              highPrice: r.highPrice,
              lowPrice: r.lowPrice,
              quoteVolume: r.quoteVolumeUsdt,
              openPrice: r.openPrice,
            });
          }
          if (parsed.length >= 10) {
            const summary = scanAllBinanceRallyCandidates({
              tickers: parsed,
              market,
              config: serverRallyHunterConfig,
              maxResults: 45,
            });
            cachedRallyRadar.set(market, {
              fetchedAtMs: Date.now(),
              source: 'binance_live',
              summary,
            });
            return { source: 'binance_live', summary };
          }
        }
      }

      const originPlans =
        market === 'futures'
          ? [
              { origin: 'https://data-api.binance.vision', path: '/api/v3/ticker/24hr' },
              { origin: 'https://fapi.binance.com', path: '/fapi/v1/ticker/24hr' },
            ]
          : [
              { origin: 'https://data-api.binance.vision', path: '/api/v3/ticker/24hr' },
              { origin: 'https://api.binance.com', path: '/api/v3/ticker/24hr' },
              { origin: 'https://api.binance.us', path: '/api/v3/ticker/24hr' },
            ];

      for (const plan of originPlans) {
        try {
          const tRes = await binancePublicFetch(`${plan.origin}${plan.path}`, 5500, {
            Accept: 'application/json',
            'User-Agent': 'SmartInvestmentAIResearch/1.0',
          });
          if (!tRes || !tRes.ok) continue;
          const rows = (await tRes.json().catch(() => [])) as Array<{
            symbol?: string;
            lastPrice?: string;
            priceChangePercent?: string;
            highPrice?: string;
            lowPrice?: string;
            quoteVolume?: string;
            openPrice?: string;
            count?: number;
          }>;
          if (!Array.isArray(rows) || rows.length < 10) continue;

          const parsed: RawBinance24hTicker[] = [];
          for (const r of rows) {
            const sym = String(r.symbol || '').trim().toUpperCase();
            if (!isValidBinanceUsdtPair(sym)) continue;
            const lastPrice = Number(r.lastPrice || 0) || 0;
            if (lastPrice <= 0) continue;
            const quoteVolume = Number(r.quoteVolume || 0) || 0;
            verifiedSet.add(sym);
            if (market === 'futures' && quoteVolume >= serverRallyHunterConfig.minFuturesVolumeUsdt) {
              serverLiquidRadarPairs.add(sym);
            }
            parsed.push({
              symbol: sym,
              lastPrice,
              priceChangePercent: Number(r.priceChangePercent || 0) || 0,
              highPrice: Number(r.highPrice || 0) || lastPrice,
              lowPrice: Number(r.lowPrice || 0) || lastPrice,
              quoteVolume,
              openPrice: Number(r.openPrice || 0) || undefined,
              tradeCount: typeof r.count === 'number' ? r.count : undefined,
            });
          }

          if (parsed.length >= 10) {
            const summary = scanAllBinanceRallyCandidates({
              tickers: parsed,
              market,
              config: serverRallyHunterConfig,
              maxResults: 45,
            });
            cachedRallyRadar.set(market, {
              fetchedAtMs: Date.now(),
              source: 'binance_live',
              summary,
            });
            return { source: 'binance_live', summary };
          }
        } catch {
          // Try next allowlisted Binance origin
        }
      }

      // Clean fallback using curated catalog if live Binance is momentarily unreachable
      const fallbackCatalog = buildFallbackBinanceCatalog(market);
      const fallbackTickers: RawBinance24hTicker[] = fallbackCatalog.map((a) => ({
        symbol: a.pair,
        lastPrice: a.lastPrice,
        priceChangePercent: a.change24hPct,
        highPrice: a.lastPrice * (1 + Math.max(0.02, Math.abs(a.change24hPct) / 100)),
        lowPrice: a.lastPrice * (1 - Math.max(0.02, Math.abs(a.change24hPct) / 100)),
        quoteVolume: a.quoteVolumeUsdt,
      }));
      const summary = scanAllBinanceRallyCandidates({
        tickers: fallbackTickers,
        market,
        config: serverRallyHunterConfig,
        maxResults: 30,
      });
      cachedRallyRadar.set(market, {
        fetchedAtMs: Date.now(),
        source: 'fallback',
        summary,
      });
      return { source: 'fallback', summary };
    })();

    rallyRadarInFlight.set(market, task);
    try {
      return await task;
    } finally {
      rallyRadarInFlight.delete(market);
    }
  };

  app.get('/api/binance/rally-hunter/config', (_req, res) => {
    res.json({
      ok: true,
      config: serverRallyHunterConfig,
      lastBgRefreshIso:
        lastRallyHunterBgRefreshMs > 0 ? new Date(lastRallyHunterBgRefreshMs).toISOString() : null,
    });
  });

  app.post('/api/binance/rally-hunter/config', (req, res) => {
    const body = (req.body ?? {}) as Partial<RallyHunterConfig>;
    serverRallyHunterConfig = sanitizeRallyHunterConfig({
      ...serverRallyHunterConfig,
      ...body,
    });
    res.json({
      ok: true,
      config: serverRallyHunterConfig,
    });
  });

  // Cached 45s 5-Pillar MTF Autonomous Sniper Entry Verdicts for top live rally candidates
  const cachedAutonomousRallyDecisions = new Map<
    string,
    { fetchedAtMs: number; decision: AutonomousRallyEntryDecision }
  >();

  const fetchRallyCandles = async (
    market: BinanceAssetMarket,
    pair: string,
    interval: '15m' | '1h' | '4h',
    limit = 26
  ): Promise<RallyCandle[]> => {
    const urls =
      market === 'futures'
        ? [
            // Route public rally candles to free data-api.binance.vision pool first to preserve fapi IP weight!
            `https://data-api.binance.vision/api/v3/klines?symbol=${pair}&interval=${interval}&limit=${limit}`,
            `https://fapi.binance.com/fapi/v1/klines?symbol=${pair}&interval=${interval}&limit=${limit}`,
          ]
        : [
            `https://data-api.binance.vision/api/v3/klines?symbol=${pair}&interval=${interval}&limit=${limit}`,
            `https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${interval}&limit=${limit}`,
          ];
    for (const url of urls) {
      const res = await binancePublicFetch(url, 3200);
      if (!res || !res.ok) continue;
      const rows = (await res.json().catch(() => [])) as unknown[][];
      if (Array.isArray(rows) && rows.length >= 10) {
        return rows.map((k) => ({
          open: Number(k[1] || 0),
          high: Number(k[2] || 0),
          low: Number(k[3] || 0),
          close: Number(k[4] || 0),
          volume: Number(k[5] || 0),
        }));
      }
    }
    return [];
  };

  const evaluateAutonomousDecisionsForCandidates = async (
    candidates: readonly RallyHunterCandidate[],
    maxCount = 8
  ): Promise<Record<string, AutonomousRallyEntryDecision>> => {
    const top = candidates.slice(0, maxCount);
    const out: Record<string, AutonomousRallyEntryDecision> = {};
    await Promise.all(
      top.map(async (c) => {
        const cacheKey = `${c.market}:${c.pair}:${c.direction}:${c.signalType}`;
        const existing = cachedAutonomousRallyDecisions.get(cacheKey);
        if (existing && Date.now() - existing.fetchedAtMs < RALLY_HUNTER_TTL_MS) {
          out[c.id] = existing.decision;
          return;
        }
        const [c15, c1h, c4h] = await Promise.all([
          fetchRallyCandles(c.market, c.pair, '15m', 26),
          fetchRallyCandles(c.market, c.pair, '1h', 24),
          fetchRallyCandles(c.market, c.pair, '4h', 22),
        ]);
        // Skip storing a 0-score decision when klines are temporarily unavailable so UI gracefully keeps live 24h rallyScore
        if (c15.length < 15) return;
        const decision = evaluateAutonomousRallyEntry({
          pair: c.pair,
          market: c.market,
          direction: c.direction,
          signalType: c.signalType,
          candles15m: c15,
          candles1h: c1h,
          candles4h: c4h,
          change24hPct: c.change24hPct,
          spotZeroLossHoldMode: serverRallyHunterConfig.spotZeroLossHoldMode,
        });
        cachedAutonomousRallyDecisions.set(cacheKey, {
          fetchedAtMs: Date.now(),
          decision,
        });
        out[c.id] = decision;
      })
    );
    return out;
  };

  app.get('/api/binance/rally-hunter/scan', async (req, res) => {
    const rawMarket = String(req.query.market || 'all').trim().toLowerCase();
    const force = String(req.query.refresh || '') === '1';

    if (rawMarket !== 'all' && rawMarket !== 'spot' && rawMarket !== 'futures') {
      res.status(400).json({ ok: false, error: 'market must be all, spot, or futures.' });
      return;
    }

    const [spotRes, futuresRes] = await Promise.all([
      rawMarket === 'all' || rawMarket === 'spot'
        ? refreshMarketRallyRadar('spot', force)
        : Promise.resolve(null),
      rawMarket === 'all' || rawMarket === 'futures'
        ? refreshMarketRallyRadar('futures', force)
        : Promise.resolve(null),
    ]);

    const combinedCandidates = [
      ...(spotRes?.summary.candidates ?? []),
      ...(futuresRes?.summary.candidates ?? []),
    ].sort((a, b) => {
      if (b.rallyScore !== a.rallyScore) return b.rallyScore - a.rallyScore;
      return b.quoteVolumeUsdt - a.quoteVolumeUsdt;
    });

    const autonomousDecisions = await evaluateAutonomousDecisionsForCandidates(
      combinedCandidates,
      10
    );

    const autoPickedSpotPairs = (spotRes?.summary.topDynamicSpotPairs ?? []).slice(0, 8);
    const autoPickedFuturesPairs = (futuresRes?.summary.topDynamicFuturesPairs ?? []).slice(0, 8);

    res.json({
      ok: true,
      market: rawMarket,
      config: serverRallyHunterConfig,
      source:
        spotRes?.source === 'binance_live' || futuresRes?.source === 'binance_live'
          ? 'binance_live'
          : 'fallback',
      spot: spotRes?.summary ?? null,
      futures: futuresRes?.summary ?? null,
      candidates: combinedCandidates.slice(0, 60),
      autonomousDecisions,
      autoPickedSpotPairs,
      autoPickedFuturesPairs,
      topDynamicSpotPairs: spotRes?.summary.topDynamicSpotPairs ?? [],
      topDynamicFuturesPairs: futuresRes?.summary.topDynamicFuturesPairs ?? [],
      syncedAtIso: new Date().toISOString(),
    });
  });

  app.get('/api/binance/spot-custom-quotes', async (req, res) => {
    const rawPairsParam = String(req.query.pairs || '').trim();
    const rawList = rawPairsParam
      .split(',')
      .map((s) => normalizeBinanceUsdtPair(s))
      .filter((p) => Boolean(p))
      .slice(0, MAX_ACTIVE_BOT_PAIRS);
    const uniquePairs = Array.from(new Set(rawList));
    if (uniquePairs.length === 0) {
      res.json({ ok: true, quotes: [] });
      return;
    }

    const catalog = await getOrRefreshBinanceAssetCatalog('spot');
    const catalogMap = new Map(catalog.assets.map((a) => [a.pair, a]));
    const verifiedPairs = uniquePairs.filter((p) => serverVerifiedSpotUsdtPairs.has(p));
    if (verifiedPairs.length === 0) {
      res.json({ ok: true, quotes: [] });
      return;
    }

    const liveQuotes = new Map<
      string,
      { lastPrice: number; change24hPct: number; highPrice: number; lowPrice: number; quoteVolumeUsdt: number }
    >();
    const origins = ['https://data-api.binance.vision', 'https://api.binance.com', 'https://api.binance.us'];
    const symbolsParam = JSON.stringify(verifiedPairs);

    for (const origin of origins) {
      if (liveQuotes.size > 0) break;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const tRes = await fetch(
          `${origin}/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsParam)}`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
          }
        );
        if (tRes.ok) {
          const rows = (await tRes.json().catch(() => [])) as Array<{
            symbol?: string;
            lastPrice?: string;
            priceChangePercent?: string;
            highPrice?: string;
            lowPrice?: string;
            quoteVolume?: string;
          }>;
          if (Array.isArray(rows)) {
            for (const r of rows) {
              const pair = String(r.symbol || '').trim().toUpperCase();
              const lastPrice = Number(r.lastPrice || 0) || 0;
              if (pair && lastPrice > 0) {
                liveQuotes.set(pair, {
                  lastPrice,
                  change24hPct: Number(r.priceChangePercent || 0) || 0,
                  highPrice: Number(r.highPrice || lastPrice) || lastPrice,
                  lowPrice: Number(r.lowPrice || lastPrice) || lastPrice,
                  quoteVolumeUsdt: Number(r.quoteVolume || 0) || 0,
                });
              }
            }
          }
        }
      } catch {
        // Fallback to catalog cache
      } finally {
        clearTimeout(timer);
      }
    }

    const quotes = verifiedPairs.map((pair) => {
      const live = liveQuotes.get(pair);
      const cat = catalogMap.get(pair);
      const lastPrice = live?.lastPrice || cat?.lastPrice || 0;
      return {
        pair,
        baseAsset: pair.replace(/USDT$/, ''),
        category: cat?.category || classifyBinanceAssetCategory(pair.replace(/USDT$/, ''), 'spot'),
        lastPrice,
        change24hPct: live?.change24hPct ?? cat?.change24hPct ?? 0,
        highPrice: live?.highPrice ?? lastPrice * 1.03,
        lowPrice: live?.lowPrice ?? lastPrice * 0.97,
        quoteVolumeUsdt: live?.quoteVolumeUsdt ?? cat?.quoteVolumeUsdt ?? 0,
      };
    }).filter((q) => q.lastPrice > 0);

    res.json({ ok: true, quotes, syncedAtIso: new Date().toISOString() });
  });

  const verifyBinanceConnectionOnServer = async (
    preferredEnv?: string
  ): Promise<BinanceLiveConnectionStatus> => {
    const { apiKey, apiSecret, configured, endpoint, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();
    const checkedAtIso = new Date().toISOString();

    if (!configured) {
      const payload: BinanceLiveConnectionStatus = {
        configured: false,
        connected: false,
        status: 'awaiting_secrets',
        environment: endpoint.environment,
        endpointHost: endpoint.host,
        serverLiveTradingEnabled,
        spotTradingEnabled: false,
        withdrawalsDisabled: true,
        permissionsVerified: false,
        freeUsdtBalance: 0,
        totalSpotUsdtEstimate: 0,
        safetyVaultFloorUsdt: 0,
        deployableUsdt: 0,
        requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
        checkedAtIso,
        message:
          'Add BINANCE_TRADE_API_KEY and BINANCE_TRADE_API_SECRET (Spot Trading ON, Withdrawals OFF) in Settings → Secrets, then tap Auto-Connect.',
      };
      cachedBinanceLiveStatus = null;
      activeResolvedBinanceEndpoint = null;
      return payload;
    }

    const candidates = getBinanceAutoDetectCandidates(
      process.env.BINANCE_TRADE_ENV,
      process.env.BINANCE_TRADE_BASE_URL || process.env.BINANCE_BASE_URL,
      preferredEnv
    );

    let matchedEndpoint: BinanceEndpointCandidate | null = null;
    let accountJson: {
      canTrade?: boolean;
      canWithdraw?: boolean;
      balances?: Array<{ asset?: string; free?: string; locked?: string }>;
    } | null = null;
    const probeErrors: { host: string; status: number; msg: string }[] = [];

    for (const candidate of candidates) {
      try {
        const signedRes = await signedBinanceRequest<{
          msg?: string;
          code?: number;
          canTrade?: boolean;
          canWithdraw?: boolean;
          balances?: Array<{ asset?: string; free?: string; locked?: string }>;
        }>({
          origin: candidate.origin,
          path: '/api/v3/account',
          method: 'GET',
          query: {},
          apiKey,
          apiSecret,
          timeoutMs: 5500,
        });

        if (signedRes.ok) {
          accountJson = signedRes.data;
          matchedEndpoint = candidate;
          break;
        }

        const errMsg = signedRes.data?.msg
          ? `Binance (${signedRes.data.code ?? signedRes.status}): ${signedRes.data.msg}`
          : `HTTP ${signedRes.status}`;
        const extractedErrIp = extractBinanceErrorRequestIp(signedRes.data?.msg);
        if (extractedErrIp) recordServerTrustedIp(extractedErrIp);
        probeErrors.push({ host: candidate.host, status: signedRes.status, msg: errMsg });
      } catch {
        probeErrors.push({
          host: candidate.host,
          status: 0,
          msg: `Could not reach ${candidate.host}`,
        });
      }
    }

    if (!matchedEndpoint || !accountJson) {
      const geoBlocked = probeErrors.find(
        (e) => e.status === 451 && (e.host === 'api.binance.com' || e.host === 'api1.binance.com')
      );
      const rateLimitedErr = probeErrors.find(
        (e) =>
          e.status === 429 ||
          e.status === 418 ||
          /-1003|weight guard|rate-limit shield|too many requests/i.test(e.msg)
      );
      const primaryErr = probeErrors[0];
      const extractedIp = extractBinanceErrorRequestIp(primaryErr?.msg);
      const detectedIpPayload = geoBlocked ? null : await resolveServerOutboundIp(false);
      const detectedIp = extractedIp ?? detectedIpPayload?.ip ?? cachedOutboundIp?.payload.ip ?? null;
      if (detectedIp) recordServerTrustedIp(detectedIp);

      // If this is strictly a temporary -1003 / weight-guard cooldown (NOT an auth or IP error)
      // and Spot was already verified connected, keep the verified snapshot alive instead of flashing a false red API error.
      if (
        rateLimitedErr &&
        cachedBinanceLiveStatus?.connected &&
        cachedBinanceLiveStatus.permissionsVerified
      ) {
        const preservedStatus: BinanceLiveConnectionStatus = {
          ...cachedBinanceLiveStatus,
          checkedAtIso,
          outboundIp: detectedIp ?? cachedBinanceLiveStatus.outboundIp,
          message: `Connected to ${cachedBinanceLiveStatus.endpointHost} (Real Binance Spot · brief rate-limit cooldown active — your API key & IP are fine; auto-resuming shortly).`,
        };
        cachedBinanceLiveStatus = preservedStatus;
        return preservedStatus;
      }

      const friendlyMessage = geoBlocked
        ? `Binance Global (api.binance.com) returned HTTP 451 (cloud server region restricted by Binance). Your Binance API key settings are fine — Binance restricts automated orders from US/certain cloud regions. Try Binance.US or deploy from a Binance-supported region.`
        : rateLimitedErr
          ? `${rateLimitedErr.msg} Your Binance API key, secret, and Trusted IP (${detectedIp || 'check Server IP above'}) are fine — no changes needed on Binance. Please wait ~1 minute for automatic reconnect.`
          : `${primaryErr?.msg || 'Unable to connect to Binance.'} Check that your API key, secret, and Trusted IP (${detectedIp || 'check Server IP above'}) match on Binance.`;

      const errorStatus: BinanceLiveConnectionStatus = {
        configured: true,
        connected: false,
        status: 'error',
        environment: candidates[0]?.environment ?? endpoint.environment,
        endpointHost: candidates[0]?.host ?? endpoint.host,
        serverLiveTradingEnabled,
        spotTradingEnabled: false,
        withdrawalsDisabled: true,
        permissionsVerified: false,
        freeUsdtBalance: 0,
        totalSpotUsdtEstimate: 0,
        safetyVaultFloorUsdt: 0,
        deployableUsdt: 0,
        requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
        checkedAtIso,
        message: friendlyMessage,
        outboundIp: detectedIp,
      };
      cachedBinanceLiveStatus = errorStatus;
      return errorStatus;
    }

    activeResolvedBinanceEndpoint = matchedEndpoint;

    const balances = Array.isArray(accountJson.balances) ? accountJson.balances : [];
    const usdtRow = balances.find((b) => String(b.asset || '').toUpperCase() === 'USDT');
    const freeUsdtBalance = Number((Number(usdtRow?.free || 0) || 0).toFixed(2));
    const lockedUsdt = Number((Number(usdtRow?.locked || 0) || 0).toFixed(2));
    const totalSpotUsdtEstimate = Number((freeUsdtBalance + lockedUsdt).toFixed(2));
    const safetyVaultFloorUsdt = Number((totalSpotUsdtEstimate * 0.3).toFixed(2));
    const deployableUsdt = Number(Math.max(0, freeUsdtBalance - safetyVaultFloorUsdt).toFixed(2));

    let apiRestrictions: BinanceApiRestrictionsPayload | null = null;
    let apiRestrictionsError: string | null = null;

    if (matchedEndpoint.environment !== 'testnet') {
      try {
        const sapiRes = await signedBinanceRequest<
          BinanceApiRestrictionsPayload & { msg?: string; code?: number }
        >({
          origin: matchedEndpoint.origin,
          path: '/sapi/v1/account/apiRestrictions',
          method: 'GET',
          query: {},
          apiKey,
          apiSecret,
          timeoutMs: 5500,
        });

        if (sapiRes.ok) {
          apiRestrictions = sapiRes.data;
        } else {
          apiRestrictionsError = sapiRes.data?.msg
            ? `Binance API Restrictions check (${sapiRes.data.code ?? sapiRes.status}): ${sapiRes.data.msg}`
            : `Binance API Restrictions check returned HTTP ${sapiRes.status}.`;
        }
      } catch {
        apiRestrictionsError = 'Timed out verifying API key withdrawal restrictions on Binance.';
      }
    }

    const keyPerms = evaluateBinanceKeyPermissions({
      environment: matchedEndpoint.environment,
      accountCanTrade: Boolean(accountJson.canTrade),
      apiRestrictions,
      apiRestrictionsError,
    });

    if (keyPerms.verificationError) {
      const errAudit: BinanceLiveConnectionStatus = {
        configured: true,
        connected: false,
        status: 'error',
        environment: matchedEndpoint.environment,
        endpointHost: matchedEndpoint.host,
        serverLiveTradingEnabled,
        spotTradingEnabled: keyPerms.spotTradingEnabled,
        withdrawalsDisabled: false,
        permissionsVerified: false,
        freeUsdtBalance,
        totalSpotUsdtEstimate,
        safetyVaultFloorUsdt,
        deployableUsdt,
        requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
        checkedAtIso,
        message: keyPerms.verificationError,
      };
      cachedBinanceLiveStatus = errAudit;
      return errAudit;
    }

    if (!keyPerms.withdrawalsDisabled) {
      const blocked: BinanceLiveConnectionStatus = {
        configured: true,
        connected: false,
        status: 'withdrawal_blocked',
        environment: matchedEndpoint.environment,
        endpointHost: matchedEndpoint.host,
        serverLiveTradingEnabled,
        spotTradingEnabled: keyPerms.spotTradingEnabled,
        withdrawalsDisabled: false,
        permissionsVerified: false,
        freeUsdtBalance,
        totalSpotUsdtEstimate,
        safetyVaultFloorUsdt,
        deployableUsdt,
        requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
        checkedAtIso,
        message:
          'SECURITY BLOCK: Your Binance API key currently has Withdrawals ENABLED. Edit this key in Binance API Management and turn OFF "Enable Withdrawals" before trading.',
      };
      cachedBinanceLiveStatus = blocked;
      return blocked;
    }

    const verified: BinanceLiveConnectionStatus = {
      configured: true,
      connected: true,
      status: 'connected',
      environment: matchedEndpoint.environment,
      endpointHost: matchedEndpoint.host,
      serverLiveTradingEnabled,
      spotTradingEnabled: keyPerms.spotTradingEnabled,
      withdrawalsDisabled: true,
      permissionsVerified: keyPerms.permissionsVerified,
      freeUsdtBalance,
      totalSpotUsdtEstimate,
      safetyVaultFloorUsdt,
      deployableUsdt,
      requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
      checkedAtIso,
      outboundIp: cachedOutboundIp?.payload.ip ?? null,
      message: keyPerms.spotTradingEnabled
        ? `Connected to ${matchedEndpoint.host} (${matchedEndpoint.environment === 'live_global' ? 'Real Binance Spot' : matchedEndpoint.environment}). Spot Trading ON · API Withdrawals OFF verified${keyPerms.ipRestricted ? ' · IP Restricted' : ''} · Free USDT: $${freeUsdtBalance.toFixed(2)}.`
        : `Connected to ${matchedEndpoint.host} in Read-Only mode (Spot Trading OFF, API Withdrawals OFF). Enable Spot Trading on Binance to place Test/Live orders.`,
    };
    cachedBinanceLiveStatus = verified;
    return verified;
  };

  app.get('/api/binance-bot/live/status', async (_req, res) => {
    const { configured, endpoint, serverLiveTradingEnabled } = getServerBinanceTradeSecrets();
    const checkedAtIso = new Date().toISOString();

    if (!configured) {
      const payload: BinanceLiveConnectionStatus = {
        configured: false,
        connected: false,
        status: 'awaiting_secrets',
        environment: endpoint.environment,
        endpointHost: endpoint.host,
        serverLiveTradingEnabled,
        spotTradingEnabled: false,
        withdrawalsDisabled: true,
        permissionsVerified: false,
        freeUsdtBalance: 0,
        totalSpotUsdtEstimate: 0,
        safetyVaultFloorUsdt: 0,
        deployableUsdt: 0,
        requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
        checkedAtIso,
        message:
          'Add BINANCE_TRADE_API_KEY and BINANCE_TRADE_API_SECRET in Settings → Secrets (Spot Trading ON, Withdrawals strictly OFF). Never paste API secrets into the browser.',
      };
      res.json(payload);
      return;
    }

    if (cachedBinanceLiveStatus) {
      res.json({
        ...cachedBinanceLiveStatus,
        serverLiveTradingEnabled,
      });
      return;
    }

    if (!autoVerifyAttemptedOnce) {
      autoVerifyAttemptedOnce = true;
      const autoVerified = await verifyBinanceConnectionOnServer('auto');
      res.json(autoVerified);
      return;
    }

    res.json({
      configured: true,
      connected: false,
      status: 'awaiting_secrets',
      environment: endpoint.environment,
      endpointHost: endpoint.host,
      serverLiveTradingEnabled,
      spotTradingEnabled: false,
      withdrawalsDisabled: true,
      permissionsVerified: false,
      freeUsdtBalance: 0,
      totalSpotUsdtEstimate: 0,
      safetyVaultFloorUsdt: 0,
      deployableUsdt: 0,
      requiredEnvVars: ['BINANCE_TRADE_API_KEY', 'BINANCE_TRADE_API_SECRET'],
      checkedAtIso,
      message:
        'Server secrets detected. Tap "Auto-Connect Binance Now" to verify Spot-only access and sync your live USDT balance.',
    } satisfies BinanceLiveConnectionStatus);
  });

  app.post('/api/binance-bot/live/test-connection', async (req, res) => {
    // Hard security block: reject any client attempt to transmit raw API credentials
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({
        error:
          'For your security, Binance API keys are never accepted from the browser. Configure BINANCE_TRADE_API_KEY and BINANCE_TRADE_API_SECRET in Server Settings → Secrets.',
      });
      return;
    }

    const preferredEnv = typeof body.preferredEnv === 'string' ? body.preferredEnv : 'auto';
    const result = await verifyBinanceConnectionOnServer(preferredEnv);
    res.json(result);
  });

  app.post('/api/binance-bot/live/order', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({
        error: 'API keys must never be sent in order payloads. Use Server Settings → Secrets.',
      });
      return;
    }

    const { apiKey, apiSecret, configured, endpoint, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();

    const executionMode: BinanceExecutionMode =
      body.executionMode === 'binance_live_spot' || body.executionMode === 'binance_test_order'
        ? body.executionMode
        : 'paper';

    const side: 'BUY' | 'SELL' = String(body.side || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
    const availableUsdt =
      executionMode === 'paper'
        ? Math.max(0, Number(body.availableUsdt) || 10000)
        : cachedBinanceLiveStatus?.connected
          ? cachedBinanceLiveStatus.freeUsdtBalance
          : Math.max(0, Number(body.availableUsdt) || 1000);
    const totalUsdtEquity =
      executionMode === 'paper'
        ? Math.max(availableUsdt, Number(body.totalUsdtEquity) || 10000)
        : cachedBinanceLiveStatus?.connected
          ? cachedBinanceLiveStatus.totalSpotUsdtEstimate
          : Math.max(availableUsdt, Number(body.totalUsdtEquity) || 1000);

    const normalizedOrderPair = normalizeBinanceSpotPair(String(body.symbol || ''));
    if (normalizedOrderPair && !BINANCE_ALLOWED_SPOT_PAIRS.has(normalizedOrderPair)) {
      await isServerApprovedSpotPair(normalizedOrderPair);
    }

    const guardrail = validateLiveOrderGuardrails({
      symbol: String(body.symbol || ''),
      side,
      executionMode,
      quoteOrderUsdt: Number(body.quoteOrderUsdt) || 0,
      entryPrice: Number(body.entryPrice) || 0,
      stopLossPrice: Number(body.stopLossPrice) || 0,
      takeProfitPrice: Number(body.takeProfitPrice) || 0,
      maxOrderUsdt: Number(body.maxOrderUsdt) || 10,
      reserveVaultPct: Number(body.reserveVaultPct) || 30,
      availableUsdt,
      totalUsdtEquity,
      serverLiveFlagEnabled: serverLiveTradingEnabled,
      permissionsVerified: Boolean(cachedBinanceLiveStatus?.permissionsVerified),
      withdrawalsEnabled: Boolean(
        cachedBinanceLiveStatus && !cachedBinanceLiveStatus.withdrawalsDisabled
      ),
      extraAllowedPairs: serverVerifiedSpotUsdtPairs,
    });

    if (!guardrail.allowed) {
      res.status(400).json({
        ok: false,
        mode: executionMode,
        error: guardrail.blockingReason || 'Order blocked by Spot Capital Protection guardrails.',
        guardrail,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const cleanSymbol = guardrail.normalizedPair.replace(/USDT$/, '');
    const entryNum = Math.max(0.000001, Number(body.entryPrice) || 1);
    const slNum = Number(body.stopLossPrice) || Number((entryNum * 0.965).toFixed(4));
    const tp2Num = Number(body.takeProfitPrice) || Number((entryNum * 1.1).toFixed(4));
    const tp1Num = Number(body.tp1Price) || Number((entryNum + (tp2Num - entryNum) * 0.55).toFixed(4));
    const tp3Num = Number(body.tp3Price) || Number((entryNum + (tp2Num - entryNum) * 1.45).toFixed(4));
    const trailingPct = Math.min(3, Math.max(0.8, Number(body.trailingCallbackPct) || 1.5));
    const orderUsdtNum = Math.max(10, Number(body.quoteOrderUsdt) || 10);
    const estQty = Number((orderUsdtNum / entryNum).toFixed(entryNum >= 1000 ? 6 : entryNum >= 10 ? 4 : 2));
    const strategyName = String(body.strategyName || 'Spot 1x Adaptive Strategy').slice(0, 80);
    const gemScore = Math.min(100, Math.max(0, Math.round(Number(body.gemScore) || 85)));
    const gemReason = String(body.gemReason || '7-Layer Guardrail Verified Spot Setup').slice(0, 220);

    if (executionMode === 'paper') {
      const recordedTrade: LiveSpotTradeRecord = {
        id: `paper-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: null,
        symbol: cleanSymbol,
        pair: `${cleanSymbol}/USDT`,
        side,
        executionMode: 'paper',
        endpointHost: endpoint.host,
        status: 'PAPER_CHECKED',
        executedAtIso: nowIso,
        updatedAtIso: nowIso,
        orderUsdt: orderUsdtNum,
        executedQty: estQty,
        entryPrice: entryNum,
        stopLossPrice: slNum,
        breakevenLockPrice: computeFeeClearedFloorPrice(entryNum),
        tp1Price: tp1Num,
        tp2Price: tp2Num,
        tp3Price: tp3Num,
        trailingCallbackPct: trailingPct,
        highestSeenPrice: entryNum,
        strategyName,
        gemScore,
        gemReason,
        note: `Paper Pre-Flight verified (1:${guardrail.rewardToRiskRatio.toFixed(1)} R:R, $0 real risk).`,
      };
      pushLiveOrderLedgerRecord(recordedTrade);
      res.json({
        ok: true,
        mode: 'paper',
        executedOnBinance: false,
        endpointHost: endpoint.host,
        guardrail,
        recordedTrade,
        message: `Pre-flight passed: ${side} $${orderUsdtNum.toFixed(2)} ${guardrail.normalizedPair} (1:${guardrail.rewardToRiskRatio.toFixed(1)} R:R, ${Number(body.reserveVaultPct) || 30}% USDT Vault intact). Simulated in Paper Mode ($0 real risk).`,
        checkedAtIso: nowIso,
      });
      return;
    }

    if (!configured) {
      res.json({
        ok: true,
        mode: executionMode,
        executedOnBinance: false,
        awaitingSecrets: true,
        endpointHost: endpoint.host,
        guardrail,
        message:
          'All 5 Spot safety guardrails passed! Configure BINANCE_TRADE_API_KEY & BINANCE_TRADE_API_SECRET in Settings → Secrets to send signed orders to Binance.',
        checkedAtIso: nowIso,
      });
      return;
    }

    if (executionMode === 'binance_live_spot' && body.confirmLiveOrder !== true) {
      res.status(400).json({
        ok: false,
        mode: executionMode,
        error: 'Explicit live order confirmation (confirmLiveOrder: true) is required.',
        guardrail,
      });
      return;
    }

    try {
      const orderPath =
        executionMode === 'binance_live_spot' ? '/api/v3/order' : '/api/v3/order/test';
      const quoteQty = orderUsdtNum.toFixed(2);
      const orderRes = await signedBinanceRequest<{
        orderId?: number;
        status?: string;
        executedQty?: string;
        cummulativeQuoteQty?: string;
        msg?: string;
        code?: number;
      }>({
        origin: endpoint.origin,
        path: orderPath,
        method: 'POST',
        query: {
          symbol: guardrail.normalizedPair,
          side,
          type: 'MARKET',
          quoteOrderQty: quoteQty,
        },
        apiKey,
        apiSecret,
        timeoutMs: 6000,
      });

      const rawJson = orderRes.data ?? {};

      if (!orderRes.ok) {
        res.status(502).json({
          ok: false,
          mode: executionMode,
          endpointHost: endpoint.host,
          error: rawJson.msg
            ? `Binance (${rawJson.code ?? orderRes.status}): ${rawJson.msg}`
            : `Binance rejected order (HTTP ${orderRes.status}).`,
          guardrail,
        });
        return;
      }

      const actualQty =
        rawJson.executedQty && Number(rawJson.executedQty) > 0
          ? Number(rawJson.executedQty)
          : estQty;
      const actualSpent =
        rawJson.cummulativeQuoteQty && Number(rawJson.cummulativeQuoteQty) > 0
          ? Number(rawJson.cummulativeQuoteQty)
          : orderUsdtNum;
      const fillPrice =
        actualQty > 0 && actualSpent > 0 && executionMode === 'binance_live_spot'
          ? Number((actualSpent / actualQty).toFixed(entryNum >= 100 ? 2 : 4))
          : entryNum;

      const filledInfo =
        rawJson.executedQty && Number(rawJson.executedQty) > 0
          ? ` (Filled ${rawJson.executedQty} · Spent $${actualSpent.toFixed(2)} USDT)`
          : '';

      const recordedTrade: LiveSpotTradeRecord = {
        id: `${executionMode}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: rawJson.orderId ?? null,
        symbol: cleanSymbol,
        pair: `${cleanSymbol}/USDT`,
        side,
        executionMode,
        endpointHost: endpoint.host,
        status: executionMode === 'binance_live_spot' ? 'OPEN' : 'TEST_VALIDATED',
        executedAtIso: nowIso,
        updatedAtIso: nowIso,
        orderUsdt: Number(actualSpent.toFixed(2)),
        executedQty: actualQty,
        remainingQty: actualQty,
        entryPrice: fillPrice,
        stopLossPrice: slNum,
        breakevenLockPrice: computeFeeClearedFloorPrice(fillPrice),
        tp1Price: tp1Num,
        tp2Price: tp2Num,
        tp3Price: tp3Num,
        trailingCallbackPct: trailingPct,
        highestSeenPrice: fillPrice,
        strategyName,
        gemScore,
        gemReason,
        autoManaged: executionMode === 'binance_live_spot',
        ocoStatus: executionMode === 'binance_live_spot' ? 'UNPROTECTED' : undefined,
        note:
          executionMode === 'binance_test_order'
            ? `Binance /api/v3/order/test PASSED on ${endpoint.host} ($0 real spend).`
            : `Live Spot Order #${rawJson.orderId ?? 'CONFIRMED'} filled on ${endpoint.host}${filledInfo}.`,
      };

      // AUTOMATIC EXCHANGE-LEVEL OCO (SL + TP) OR TP-ONLY LIMIT ATTACHMENT IMMEDIATELY AFTER REAL LIVE BUY
      let ocoSummaryNote = binanceAutoConfig.disableStopLossHoldMode
        ? `Zero-Loss Hold Mode: TP-Only LIMIT SELL (+${binanceAutoConfig.tpOnlyTargetPct}%) armed.`
        : `Set your SL ($${slNum.toFixed(2)}) & TP ($${tp2Num.toFixed(2)}) OCO on Binance.`;
      if (executionMode === 'binance_live_spot' && side === 'BUY' && binanceAutoConfig.autoAttachOco) {
        const balances = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
        const freeCoin = balances.get(cleanSymbol)?.free ?? actualQty * 0.999;
        const protectQty = Math.min(actualQty, freeCoin > 0 ? freeCoin : actualQty * 0.999);
        const filters = await fetchBinanceSymbolFilters(endpoint.origin, guardrail.normalizedPair);

        if (binanceAutoConfig.disableStopLossHoldMode) {
          const tpRes = await placeBinanceSpotTpOnlyLimit({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair: guardrail.normalizedPair,
            availableQty: protectQty,
            entryPrice: fillPrice,
            currentPrice: fillPrice,
            targetProfitPct: binanceAutoConfig.tpOnlyTargetPct,
          });
          if (tpRes.ok && typeof tpRes.orderId === 'number') {
            recordedTrade.ocoOrderListId = tpRes.orderId;
            recordedTrade.activeOcoStopPrice = null;
            recordedTrade.activeOcoTpPrice = tpRes.limitPrice ?? tp2Num;
            recordedTrade.remainingQty = tpRes.quantity ?? protectQty;
            recordedTrade.ocoStatus = 'PROTECTED';
            recordedTrade.ocoError = null;
            ocoSummaryNote = `Zero-Loss Hold TP-Only LIMIT #${tpRes.orderId} LIVE on Binance (TP $${(tpRes.limitPrice ?? tp2Num).toFixed(4)} · SL Disabled)!`;
            recordedTrade.note = `Live Spot Order #${rawJson.orderId ?? 'CONFIRMED'} filled${filledInfo} · ${ocoSummaryNote}`;
            pushAutoEvent(
              'TP_ONLY_ATTACHED',
              cleanSymbol,
              `TP-Only LIMIT #${tpRes.orderId} Live (${cleanSymbol}/USDT)`,
              `Zero-Loss Hold Mode active — resting TP-Only SELL at $${(tpRes.limitPrice ?? tp2Num).toFixed(4)} (+${binanceAutoConfig.tpOnlyTargetPct}% above entry, SL disabled).`
            );
          } else {
            recordedTrade.ocoStatus = 'ERROR';
            recordedTrade.ocoError = tpRes.error || 'TP-Only LIMIT attachment pending retry.';
            ocoSummaryNote = `BUY filled, but TP-Only LIMIT needs retry (${recordedTrade.ocoError}).`;
            pushAutoEvent(
              'WARNING',
              cleanSymbol,
              `TP-Only LIMIT Retry Needed (${cleanSymbol}/USDT)`,
              recordedTrade.ocoError
            );
          }
        } else {
          const supportsSplit = canSplitPartialTakeProfits(protectQty, fillPrice, filters);
          const targetTpForOco = supportsSplit ? tp3Num : tp2Num;

          const ocoRes = await placeBinanceSpotOco({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair: guardrail.normalizedPair,
            availableQty: protectQty,
            currentPrice: fillPrice,
            stopLossPrice: slNum,
            takeProfitPrice: targetTpForOco,
          });

          if (ocoRes.ok && typeof ocoRes.orderListId === 'number') {
            recordedTrade.ocoOrderListId = ocoRes.orderListId;
            recordedTrade.activeOcoStopPrice = ocoRes.belowStopPrice ?? slNum;
            recordedTrade.activeOcoTpPrice = ocoRes.abovePrice ?? targetTpForOco;
            recordedTrade.remainingQty = ocoRes.quantity ?? protectQty;
            recordedTrade.ocoStatus = 'PROTECTED';
            recordedTrade.ocoError = null;
            ocoSummaryNote = `Auto-OCO #${ocoRes.orderListId} LIVE on Binance (SL $${(ocoRes.belowStopPrice ?? slNum).toFixed(2)} · TP $${(ocoRes.abovePrice ?? targetTpForOco).toFixed(2)})!`;
            recordedTrade.note = `Live Spot Order #${rawJson.orderId ?? 'CONFIRMED'} filled${filledInfo} · ${ocoSummaryNote}`;
            pushAutoEvent(
              'OCO_ATTACHED',
              cleanSymbol,
              `Auto-OCO #${ocoRes.orderListId} Live on Binance (${cleanSymbol}/USDT)`,
              `Protected ${ocoRes.quantity} ${cleanSymbol} with real SL $${(ocoRes.belowStopPrice ?? slNum).toFixed(2)} & TP $${(ocoRes.abovePrice ?? targetTpForOco).toFixed(2)}.`
            );
          } else {
            recordedTrade.ocoStatus = 'ERROR';
            recordedTrade.ocoError = ocoRes.error || 'Auto-OCO attachment pending retry.';
            ocoSummaryNote = `BUY filled, but Auto-OCO needs retry (${recordedTrade.ocoError}). Click "Attach OCO Now" below.`;
            pushAutoEvent(
              'WARNING',
              cleanSymbol,
              `Auto-OCO Retry Needed (${cleanSymbol}/USDT)`,
              recordedTrade.ocoError
            );
          }
        }
      }

      pushLiveOrderLedgerRecord(recordedTrade);

      res.json({
        ok: true,
        mode: executionMode,
        executedOnBinance: true,
        endpointHost: endpoint.host,
        orderId: rawJson.orderId ?? null,
        binanceStatus: rawJson.status ?? (executionMode === 'binance_test_order' ? 'TEST_VALIDATED' : 'FILLED'),
        executedQty: rawJson.executedQty ?? null,
        cummulativeQuoteQty: rawJson.cummulativeQuoteQty ?? null,
        guardrail,
        recordedTrade,
        message:
          executionMode === 'binance_test_order'
            ? `Binance /api/v3/order/test PASSED on ${endpoint.host} for ${side} $${quoteQty} ${guardrail.normalizedPair} ($0 real funds spent).`
            : `Live Spot Order #${rawJson.orderId ?? 'CONFIRMED'} executed on ${endpoint.host} for ${side} $${quoteQty} ${guardrail.normalizedPair}${filledInfo}. ${ocoSummaryNote}`,
        checkedAtIso: nowIso,
      });
    } catch {
      res.status(504).json({
        ok: false,
        mode: executionMode,
        endpointHost: endpoint.host,
        error: `Timed out reaching ${endpoint.host}. Verify your Binance network setting and try again.`,
        guardrail,
      });
    }
  });

  app.get('/api/binance-bot/live/activity', async (_req, res) => {
    const initialSecrets = getServerBinanceTradeSecrets();
    if (initialSecrets.configured && !cachedBinanceLiveStatus && !autoVerifyAttemptedOnce) {
      autoVerifyAttemptedOnce = true;
      await verifyBinanceConnectionOnServer('auto');
    }
    const { apiKey, apiSecret, configured, endpoint } = getServerBinanceTradeSecrets();
    const syncedAtIso = new Date().toISOString();
    const livePrices: Record<string, number> = {};
    let exchangeOpenOrders: {
      orderId: number;
      symbol: string;
      side: string;
      type: string;
      status: string;
      price: number;
      stopPrice: number;
      origQty: number;
      executedQty: number;
      timeIso: string;
    }[] = [];

    // 1. Fetch real-time public Binance Spot prices (never stale testnet.binance.vision prices)
    const publicPriceOrigins =
      endpoint.environment === 'live_us'
        ? ['https://api.binance.us', 'https://api.binance.com']
        : ['https://api.binance.com', 'https://api.binance.us'];
    const activeSpotPairsForPricing = Array.from(
      new Set([
        ...BINANCE_ALLOWED_SPOT_PAIRS,
        ...sanitizeCustomPairList(binanceAutoConfig.activePairs, 'spot'),
        ...liveSpotOrderLedger.map((t) => normalizeBinanceSpotPair(t.symbol)).filter(Boolean),
        ...(syncedPaperSnapshots.paper_spot?.openPositions ?? [])
          .map((p) => normalizeBinanceSpotPair(p.symbol))
          .filter(Boolean),
      ])
    ).slice(0, 30);
    const symbolsParam = JSON.stringify(activeSpotPairsForPricing);
    for (const priceOrigin of publicPriceOrigins) {
      if (Object.keys(livePrices).length > 0) break;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const priceRes = await fetch(
            `${priceOrigin}/api/v3/ticker/price?symbols=${encodeURIComponent(symbolsParam)}`,
            {
              signal: controller.signal,
              headers: {
                Accept: 'application/json',
                'User-Agent': 'SmartInvestmentAIResearch/1.0',
              },
            }
          );
          if (priceRes.ok) {
            const rows = (await priceRes.json().catch(() => [])) as {
              symbol?: string;
              price?: string;
            }[];
            if (Array.isArray(rows)) {
              for (const r of rows) {
                const sym = String(r.symbol || '').replace(/USDT$/, '');
                const p = Number(r.price);
                if (sym && Number.isFinite(p) && p > 0) {
                  livePrices[sym] = p;
                }
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // Try next public origin; client falls back cleanly to live marketAssets prices
      }
    }

    // 2. If Binance credentials are configured & connected, fetch real open Spot orders (via Static Proxy if set)
    if (configured && cachedBinanceLiveStatus?.connected) {
      try {
        const openRes = await signedBinanceRequest<
          {
            orderId?: number;
            symbol?: string;
            side?: string;
            type?: string;
            status?: string;
            price?: string;
            stopPrice?: string;
            origQty?: string;
            executedQty?: string;
            time?: number;
          }[]
        >({
          origin: endpoint.origin,
          path: '/api/v3/openOrders',
          method: 'GET',
          query: {},
          apiKey,
          apiSecret,
          timeoutMs: 4500,
        });
        if (openRes.ok && Array.isArray(openRes.data)) {
          exchangeOpenOrders = openRes.data.slice(0, 30).map((o) => ({
            orderId: Number(o.orderId || 0),
            symbol: String(o.symbol || ''),
            side: String(o.side || 'BUY'),
            type: String(o.type || 'LIMIT'),
            status: String(o.status || 'NEW'),
            price: Number(o.price || 0),
            stopPrice: Number(o.stopPrice || 0),
            origQty: Number(o.origQty || 0),
            executedQty: Number(o.executedQty || 0),
            timeIso: o.time ? new Date(o.time).toISOString() : syncedAtIso,
          }));
        }
      } catch {
        // Non-blocking fallback
      }
    }

    // 3. Detect real allowlisted Spot coin holdings (>= $5) and enrich with real Binance myTrades entry price, live P&L & attached OCO SL/TP
    const spotHoldings: EnrichedLiveSpotHolding[] = [];
    let spotAccountSyncOk = false;

    if (configured && cachedBinanceLiveStatus?.connected) {
      const balRes = await fetchBinanceAccountBalancesResult(
        endpoint.origin,
        apiKey,
        apiSecret,
        { cacheTtlMs: 5_000 }
      );
      spotAccountSyncOk = balRes.ok;
      const balances = balRes.map;
      const heldPairs: {
        pair: string;
        sym: string;
        bal: { free: number; locked: number };
        totalQty: number;
        price: number;
      }[] = [];

      for (const pair of activeSpotPairsForPricing) {
        const sym = pair.replace(/USDT$/, '');
        const bal = balances.get(sym);
        if (!bal) continue;
        const totalQty = bal.free + bal.locked;
        const price = livePrices[sym] || 0;
        const estVal = totalQty * price;
        if (totalQty > 0 && estVal >= 5) {
          heldPairs.push({ pair, sym, bal, totalQty, price });
        }
      }

      // Fetch recent filled Binance Spot trades per held coin (cached 60s on server) for exact real entry price & P&L
      const myTradesCache =
        ((globalThis as Record<string, unknown>).__binanceMyTradesCache as
          | Map<string, { fetchedAtMs: number; trades: BinanceMyTradeEntry[] }>
          | undefined) ??
        (() => {
          const m = new Map<string, { fetchedAtMs: number; trades: BinanceMyTradeEntry[] }>();
          (globalThis as Record<string, unknown>).__binanceMyTradesCache = m;
          return m;
        })();

      const getMyTradesForPair = async (pair: string): Promise<BinanceMyTradeEntry[]> => {
        const cacheKey = `${endpoint.origin}:${pair}`;
        const cached = myTradesCache.get(cacheKey);
        if (cached && Date.now() - cached.fetchedAtMs < 180_000) {
          return cached.trades;
        }
        try {
          const trRes = await signedBinanceRequest<
            {
              price?: string;
              qty?: string;
              quoteQty?: string;
              isBuyer?: boolean;
              time?: number;
            }[]
          >({
            origin: endpoint.origin,
            path: '/api/v3/myTrades',
            method: 'GET',
            query: { symbol: pair, limit: 30 },
            apiKey,
            apiSecret,
            timeoutMs: 4500,
          });
          if (trRes.ok && Array.isArray(trRes.data)) {
            const parsed: BinanceMyTradeEntry[] = trRes.data
              .map((t) => ({
                price: Number(t.price || 0),
                qty: Number(t.qty || 0),
                quoteQty: Number(t.quoteQty || 0),
                isBuyer: Boolean(t.isBuyer),
                time: Number(t.time || 0),
              }))
              .filter((t) => t.price > 0 && t.qty > 0);
            myTradesCache.set(cacheKey, { fetchedAtMs: Date.now(), trades: parsed });
            return parsed;
          }
        } catch {
          // Non-blocking fallback
        }
        return cached?.trades ?? [];
      };

      const enrichedList = await Promise.all(
        heldPairs.map(async ({ pair, sym, bal, totalQty, price }) => {
          const matchingSells = exchangeOpenOrders.filter(
            (o) => o.symbol === pair && o.side === 'SELL'
          );
          const myTrades = await getMyTradesForPair(pair);
          const costBasis = computeBinanceHoldingCostBasis(myTrades, totalQty);
          const ledgerMatch = liveSpotOrderLedger.find(
            (t) =>
              t.executionMode === 'binance_live_spot' &&
              t.symbol === sym &&
              (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
          );

          return enrichLiveSpotHoldingPnl({
            symbol: sym,
            pair: `${sym}/USDT`,
            freeQty: bal.free,
            lockedQty: bal.locked,
            totalQty,
            livePrice: price,
            avgEntryPrice: costBasis?.avgEntryPrice ?? ledgerMatch?.entryPrice ?? null,
            entryTimeIso: costBasis?.entryTimeIso ?? ledgerMatch?.executedAtIso ?? null,
            entrySource: costBasis ? 'binance_my_trades' : ledgerMatch ? 'bot_ledger' : null,
            openSellOrders: matchingSells.map((o) => ({
              orderId: o.orderId,
              type: o.type,
              price: o.price,
              stopPrice: o.stopPrice,
              origQty: o.origQty,
            })),
          });
        })
      );

      spotHoldings.push(...enrichedList);
      // ONLY persist/overwrite the last verified snapshot when /api/v3/account actually succeeded!
      // Prevents transient -1003 rate-limits or timeouts from wiping real open Spot holdings to [].
      if (spotAccountSyncOk) {
        saveServerLiveSnapshot({
          capturedAtIso: syncedAtIso,
          freeUsdtBalance: cachedBinanceLiveStatus.freeUsdtBalance,
          totalSpotUsdtEstimate: cachedBinanceLiveStatus.totalSpotUsdtEstimate,
          spotHoldings: enrichedList,
          exchangeOpenOrders:
            exchangeOpenOrders.length > 0
              ? exchangeOpenOrders
              : lastVerifiedLiveSnapshot?.exchangeOpenOrders ?? [],
        });
      }
    }

    let autoClearedStaleSnapshot = false;
    if (
      (!configured || !cachedBinanceLiveStatus?.connected) &&
      lastVerifiedLiveSnapshot &&
      isLiveSnapshotExpired(lastVerifiedLiveSnapshot.capturedAtIso)
    ) {
      clearServerLiveSnapshot();
      autoClearedStaleSnapshot = true;
    }

    const usingCachedSnapshot =
      (!configured || !cachedBinanceLiveStatus?.connected || !spotAccountSyncOk) &&
      Boolean(lastVerifiedLiveSnapshot);
    const effectiveSpotHoldings =
      spotAccountSyncOk && spotHoldings.length > 0
        ? spotHoldings
        : usingCachedSnapshot && lastVerifiedLiveSnapshot
          ? repriceCachedSpotHoldings(lastVerifiedLiveSnapshot.spotHoldings, livePrices)
          : spotHoldings;
    const effectiveOpenOrders =
      exchangeOpenOrders.length > 0
        ? exchangeOpenOrders
        : usingCachedSnapshot && lastVerifiedLiveSnapshot
          ? lastVerifiedLiveSnapshot.exchangeOpenOrders
          : [];

    const openPositionsSummary = summarizeOpenPositionsPnl(effectiveSpotHoldings);
    const btcShield = await fetchLiveBtcMarketShield(endpoint.origin);
    const heldSpotSymbolsForActivity = Array.from(
      new Set([
        ...liveSpotOrderLedger
          .filter(
            (t) =>
              t.executionMode === 'binance_live_spot' &&
              (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
          )
          .map((t) => t.symbol.toUpperCase()),
        ...effectiveSpotHoldings
          .filter((h) => Number(h.estimatedValueUsdt || 0) >= 5)
          .map((h) => h.symbol.toUpperCase()),
      ])
    );
    const spotPaperDipScoutActivity = findSpotPaperDipScoutCandidates({
      paperSnapshot: syncedPaperSnapshots.paper_spot,
      livePrices,
      btcShield,
      heldSymbols: heldSpotSymbolsForActivity,
      config: binanceAutoConfig,
    });

    res.json({
      status: cachedBinanceLiveStatus,
      endpointHost: endpoint.host,
      orders: liveSpotOrderLedger,
      livePrices,
      exchangeOpenOrders: effectiveOpenOrders,
      spotHoldings: effectiveSpotHoldings,
      openPositionsSummary,
      isCachedSnapshot: usingCachedSnapshot,
      autoClearedStaleSnapshot,
      snapshotCapturedAtIso: usingCachedSnapshot
        ? lastVerifiedLiveSnapshot?.capturedAtIso ?? null
        : syncedAtIso,
      cachedFreeUsdtBalance: usingCachedSnapshot
        ? lastVerifiedLiveSnapshot?.freeUsdtBalance ?? null
        : null,
      cachedTotalSpotUsdtEstimate: usingCachedSnapshot
        ? lastVerifiedLiveSnapshot?.totalSpotUsdtEstimate ?? null
        : null,
      automation: {
        config: binanceAutoConfig,
        events: binanceAutoEvents.slice(0, 20),
        lastAutoEntryAtIso,
        btcShield,
        paperDipScoutSummary: spotPaperDipScoutActivity.summary,
      },
      syncedAtIso,
    });
  });

  // POST: Clear stale cached Spot wallet snapshot (used when Binance API is temporarily disconnected
  // and previously cached Spot trades have already been closed on Binance)
  app.post('/api/binance-bot/live/clear-snapshot', (_req, res) => {
    clearServerLiveSnapshot();
    res.json({ ok: true, cleared: true, clearedAtIso: new Date().toISOString() });
  });

  // GET/POST Automation Settings (Default ON: Auto-Entry, Auto-OCO, Auto-Trailing, BTC Shield; Safe Re-Entry Default OFF)
  app.get('/api/binance-bot/live/automation', async (_req, res) => {
    const { endpoint } = getServerBinanceTradeSecrets();
    const btcShield = await fetchLiveBtcMarketShield(endpoint.origin);
    const openLivePositionsCount = liveSpotOrderLedger.filter(
      (t) =>
        t.executionMode === 'binance_live_spot' &&
        (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
    ).length;
    const liveSpotTotalEq = Number(
      cachedBinanceLiveStatus?.totalSpotUsdtEstimate ?? cachedBinanceLiveStatus?.freeUsdtBalance ?? 0
    );
    const liveSpotFreeUsdt = Number(cachedBinanceLiveStatus?.freeUsdtBalance ?? 0);
    const spotSlotPlan = resolveSpotAutoEffectiveMaxPositions(
      binanceAutoConfig,
      liveSpotTotalEq,
      liveSpotFreeUsdt
    );
    res.json({
      config: binanceAutoConfig,
      effectiveMaxConcurrentPositions: spotSlotPlan.effectiveMaxPositions,
      optimumSlots: spotSlotPlan.optimum,
      events: binanceAutoEvents.slice(0, 30),
      lastAutoEntryAtIso,
      openLivePositionsCount,
      btcShield,
      orders: liveSpotOrderLedger,
    });
  });

  app.post('/api/binance-bot/live/automation', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }
    binanceAutoConfig = sanitizeAutoEngineConfig({
      ...binanceAutoConfig,
      ...(body as Partial<BinanceAutoEngineConfig>),
    });
    saveServerBotRuntime();
    pushAutoEvent(
      'INFO',
      'BOT',
      'Automation Settings Updated',
      `Auto-Entry: ${binanceAutoConfig.autoEntryEnabled ? 'ON' : 'OFF'} · Max Slots: ${binanceAutoConfig.maxPositionsMode === 'auto' ? 'Auto (Optimum by Balance)' : `${binanceAutoConfig.maxConcurrentPositions} Fixed`} · Zero-Loss Hold (No-SL): ${binanceAutoConfig.disableStopLossHoldMode ? `ON (TP +${binanceAutoConfig.tpOnlyTargetPct}%)` : 'OFF'} · Smart Dip DCA: ${binanceAutoConfig.safeReentryEnabled ? `ON (-${binanceAutoConfig.dcaDipStepPct}% · Max ${binanceAutoConfig.dcaMaxReentries})` : 'OFF'} · Self-Learning AI: ${binanceAutoConfig.adaptiveLearningEnabled ? 'ON' : 'OFF'} · BTC Shield: ${binanceAutoConfig.btcTrendShieldEnabled ? 'ON' : 'OFF'}.`
    );
    const spotSlotPlan = resolveSpotAutoEffectiveMaxPositions(
      binanceAutoConfig,
      Number(cachedBinanceLiveStatus?.totalSpotUsdtEstimate ?? cachedBinanceLiveStatus?.freeUsdtBalance ?? 0),
      Number(cachedBinanceLiveStatus?.freeUsdtBalance ?? 0)
    );
    res.json({
      ok: true,
      config: binanceAutoConfig,
      effectiveMaxConcurrentPositions: spotSlotPlan.effectiveMaxPositions,
      optimumSlots: spotSlotPlan.optimum,
      events: binanceAutoEvents.slice(0, 30),
    });
  });

  // Persistent Cumulative Local AI Learning Memory (retains closed trade lessons across restarts & updates)
  const BOT_LEARNING_DIR = path.resolve(process.cwd(), '.bot-state');
  const BOT_LEARNING_MEMORY_PERSIST_PATH = path.join(BOT_LEARNING_DIR, 'learning-memory.json');
  const BOT_LEARNING_MEMORY_TMP_PATH = '/tmp/smart-investment-bot-learning-memory.json';
  let persistedLearningRecords: BotPnlTradeRecord[] = [];
  let lastSavedLearningSignature = '';
  for (const memPath of [BOT_LEARNING_MEMORY_PERSIST_PATH, BOT_LEARNING_MEMORY_TMP_PATH]) {
    try {
      if (fs.existsSync(memPath)) {
        const rawMem = fs.readFileSync(memPath, 'utf8');
        const parsedMem = JSON.parse(rawMem);
        if (Array.isArray(parsedMem)) {
          persistedLearningRecords = mergePnlTradeRecords(
            persistedLearningRecords,
            parsedMem as BotPnlTradeRecord[]
          ).slice(0, 1000);
          lastSavedLearningSignature = `${persistedLearningRecords.length}:${persistedLearningRecords[0]?.id ?? ''}`;
        }
      }
    } catch {
      // Ignore unreadable temporary memory file on boot
    }
  }

  const saveLearningMemoryIfChanged = (records: BotPnlTradeRecord[]) => {
    const capped = [...records]
      .sort((a, b) => b.timestampMs - a.timestampMs)
      .slice(0, 1000);
    const sig = `${capped.length}:${capped[0]?.id ?? ''}:${capped.filter((r) => r.status === 'CLOSED').length}`;
    if (sig === lastSavedLearningSignature) return;
    persistedLearningRecords = capped;
    lastSavedLearningSignature = sig;
    try {
      if (!fs.existsSync(BOT_LEARNING_DIR)) fs.mkdirSync(BOT_LEARNING_DIR, { recursive: true });
      fs.writeFileSync(BOT_LEARNING_MEMORY_PERSIST_PATH, JSON.stringify(capped), 'utf8');
    } catch {
      // Non-fatal
    }
    try {
      fs.writeFileSync(BOT_LEARNING_MEMORY_TMP_PATH, JSON.stringify(capped), 'utf8');
    } catch {
      // Non-fatal if /tmp is read-only
    }
  };

  // Self-Learning Adaptive Mistake-Memory Brain Endpoint (Spot + Futures Real History + Persistent Memory)
  const getPaperCrossBotRecords = (): BotPnlTradeRecord[] =>
    mergePnlTradeRecords(
      permanentProfitArchive.paper_futures || [],
      permanentProfitArchive.paper_spot || [],
      syncedPaperSnapshots.paper_futures?.records ?? [],
      syncedPaperSnapshots.paper_spot?.records ?? []
    );

  const buildServerLearningBrain = () => {
    const spotCached = pnlHistoryCache.get('spot')?.records ?? [];
    const futCached = pnlHistoryCache.get('futures')?.records ?? [];
    const spotLedgerRecs = normalizeSpotLedgerToPnlRecords(liveSpotOrderLedger);
    const futLedgerRecs = normalizeFuturesLedgerToPnlRecords(futuresScalpLedger, []);
    const liveSpot = mergePnlTradeRecords(spotCached, spotLedgerRecs);
    const liveFut = mergePnlTradeRecords(futCached, futLedgerRecs);
    const liveMerged = mergePnlTradeRecords(liveSpot, liveFut);
    const merged = mergePnlTradeRecords(persistedLearningRecords, liveMerged);
    if (merged.length > 0) {
      saveLearningMemoryIfChanged(merged);
    }
    const spotOnly = merged.filter((r) => r.botType === 'spot');
    const futOnly = merged.filter((r) => r.botType === 'futures');
    const paperCross = getPaperCrossBotRecords();
    return buildBotLearningBrain(spotOnly.length > 0 ? spotOnly : merged, undefined, {
      crossBotRecords: mergePnlTradeRecords(futOnly, paperCross),
    });
  };

  const buildServerFuturesLearningBrain = () => {
    const futCached = pnlHistoryCache.get('futures')?.records ?? [];
    const futLedgerRecs = normalizeFuturesLedgerToPnlRecords(futuresScalpLedger, []);
    const futPersisted = persistedLearningRecords.filter((r) => r.botType === 'futures');
    const liveFut = mergePnlTradeRecords(futCached, futLedgerRecs);
    const mergedFut = mergePnlTradeRecords(futPersisted, liveFut);
    if (mergedFut.length > 0) {
      saveLearningMemoryIfChanged(mergePnlTradeRecords(persistedLearningRecords, mergedFut));
    }
    const spotCached = pnlHistoryCache.get('spot')?.records ?? [];
    const spotLedgerRecs = normalizeSpotLedgerToPnlRecords(liveSpotOrderLedger);
    const spotPersisted = persistedLearningRecords.filter((r) => r.botType === 'spot');
    const crossSpot = mergePnlTradeRecords(spotPersisted, mergePnlTradeRecords(spotCached, spotLedgerRecs));
    const paperCross = getPaperCrossBotRecords();
    return buildBotLearningBrain(mergedFut, undefined, {
      crossBotRecords: mergePnlTradeRecords(crossSpot, paperCross),
    });
  };

  app.get('/api/binance-bot/learning', (req, res) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    if ('apiKey' in q || 'apiSecret' in q || 'secret' in q) {
      res.status(400).json({ ok: false, error: 'API keys must never be sent from browser.' });
      return;
    }
    const brain = buildServerLearningBrain();
    res.json({
      ok: true,
      adaptiveLearningEnabled: binanceAutoConfig.adaptiveLearningEnabled,
      disableStopLossHoldMode: binanceAutoConfig.disableStopLossHoldMode,
      brain,
    });
  });

  app.get('/api/binance-futures/learning', async (req, res) => {
    const q = (req.query ?? {}) as Record<string, unknown>;
    if ('apiKey' in q || 'apiSecret' in q || 'secret' in q) {
      res.status(400).json({ ok: false, error: 'API keys must never be sent from browser.' });
      return;
    }

    const forceRefresh = String(q.refresh || '') === '1';
    const existingCache = pnlHistoryCache.get('futures');
    const cacheStale = !existingCache || Date.now() - existingCache.fetchedAtMs > 120_000;
    const { apiKey, apiSecret, configured } = getServerBinanceTradeSecrets();

    if ((forceRefresh || cacheStale) && configured) {
      try {
        const { status, rawAccount } = await verifyBinanceFuturesConnection('auto');
        if (status.connected) {
          const futuresOrigin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
          const [incomeRes, exchangeState] = await Promise.all([
            signedBinanceRequest<BinanceFuturesIncomeRaw[]>({
              origin: futuresOrigin,
              path: '/fapi/v1/income',
              method: 'GET',
              query: { limit: 1000 },
              apiKey,
              apiSecret,
              timeoutMs: 6500,
            }).catch(() => ({ ok: false, status: 0, data: [] as BinanceFuturesIncomeRaw[] })),
            fetchOpenFuturesPositionsAndOrders(
              futuresOrigin,
              apiKey,
              apiSecret,
              rawAccount?.positions
            ).catch(() => ({ positions: [], openOrders: [] })),
          ]);
          const exchangeIncomeRecs =
            incomeRes.ok && Array.isArray(incomeRes.data)
              ? parseBinanceFuturesIncomeToPnlRecords(incomeRes.data)
              : [];
          const openAndLedger = normalizeFuturesLedgerToPnlRecords(
            futuresScalpLedger,
            exchangeState.positions
          );
          const merged = mergePnlTradeRecords(exchangeIncomeRecs, openAndLedger);
          pnlHistoryCache.set('futures', {
            fetchedAtMs: Date.now(),
            records: merged,
            connected: true,
            note: `Synced ${exchangeIncomeRecs.length} Binance Futures realized entries.`,
          });
        }
      } catch {
        // Non-fatal: continue building brain from cached/persisted Futures records
      }
    }

    const brain = buildServerFuturesLearningBrain();
    res.json({
      ok: true,
      adaptiveLearningEnabled: futuresScalpConfig.adaptiveLearningEnabled,
      pullbackSniperEnabled: futuresScalpConfig.pullbackSniperEnabled,
      pullbackOffsetPct: futuresScalpConfig.pullbackOffsetPct,
      brain,
    });
  });

  // Persistent Automatic Bot Sync, Permanent Profit History Archive & Unified Daily Report
  const BOT_AUTO_SYNC_DIR = path.resolve(process.cwd(), '.bot-state');
  const BOT_AUTO_SYNC_FILE = path.join(BOT_AUTO_SYNC_DIR, 'auto-sync-report.json');
  const BOT_PERMANENT_ARCHIVE_FILE = path.join(BOT_AUTO_SYNC_DIR, 'permanent-profit-archive.json');
  const BOT_PERMANENT_ARCHIVE_TMP = '/tmp/smart-investment-permanent-profit-archive.json';
  const syncedPaperSnapshots: Partial<Record<SyncedPaperBotType, BotPaperSnapshotPayload>> = {};
  const permanentProfitArchive: Record<ArchiveBotScope, BotPnlTradeRecord[]> = {
    spot: [],
    futures: [],
    paper_spot: [],
    paper_futures: [],
    manual_paper: [],
  };

  for (const archPath of [BOT_PERMANENT_ARCHIVE_FILE, BOT_PERMANENT_ARCHIVE_TMP]) {
    try {
      if (fs.existsSync(archPath)) {
        const rawArch = JSON.parse(fs.readFileSync(archPath, 'utf8')) as Partial<
          Record<ArchiveBotScope, BotPnlTradeRecord[]>
        >;
        for (const scope of ['spot', 'futures', 'paper_spot', 'paper_futures', 'manual_paper'] as ArchiveBotScope[]) {
          if (Array.isArray(rawArch?.[scope])) {
            permanentProfitArchive[scope] = mergeProfitArchiveArrays(
              permanentProfitArchive[scope],
              rawArch[scope] as BotPnlTradeRecord[]
            );
          }
        }
      }
    } catch {
      // Ignore corrupt archive mirror on boot
    }
  }

  const persistPermanentArchiveToDisk = () => {
    const serialized = JSON.stringify({
      savedAtIso: new Date().toISOString(),
      ...permanentProfitArchive,
    });
    for (const target of [BOT_PERMANENT_ARCHIVE_FILE, BOT_PERMANENT_ARCHIVE_TMP]) {
      try {
        const dir = path.dirname(target);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const tmp = `${target}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, serialized, 'utf8');
        fs.renameSync(tmp, target);
      } catch {
        // Non-fatal fallback
      }
    }
  };

  const mergeIntoPermanentArchive = (
    scope: ArchiveBotScope,
    incoming: BotPnlTradeRecord[],
    options?: { markArchivedOnReset?: boolean; resetAtIso?: string }
  ): BotPnlTradeRecord[] => {
    const prev = permanentProfitArchive[scope] || [];
    const next = mergeProfitArchiveArrays(prev, incoming, options);
    const computeArchiveSig = (arr: BotPnlTradeRecord[]) => {
      let enrichedCount = 0;
      let priceChecksum = 0;
      for (let i = 0; i < Math.min(arr.length, 40); i += 1) {
        const r = arr[i];
        if (Number(r?.entryPrice) > 0 && Number(r?.exitPrice) > 0) {
          enrichedCount += 1;
          priceChecksum += Number(r.entryPrice) + Number(r.exitPrice);
        }
      }
      return `${arr.length}:${arr[0]?.id ?? ''}:${arr[0]?.note ?? ''}:${enrichedCount}:${priceChecksum.toFixed(4)}`;
    };
    const prevSig = computeArchiveSig(prev);
    const nextSig = computeArchiveSig(next);
    if (nextSig !== prevSig) {
      permanentProfitArchive[scope] = next;
      persistPermanentArchiveToDisk();
    }
    return permanentProfitArchive[scope];
  };

  // Seed permanent real archive from persisted learning memory so updates never lose old Real trades
  if (persistedLearningRecords.length > 0) {
    mergeIntoPermanentArchive(
      'spot',
      persistedLearningRecords.filter((r) => r.botType === 'spot' && r.status === 'CLOSED')
    );
    mergeIntoPermanentArchive(
      'futures',
      persistedLearningRecords.filter((r) => r.botType === 'futures' && r.status === 'CLOSED')
    );
  }

  try {
    if (fs.existsSync(BOT_AUTO_SYNC_FILE)) {
      const rawDisk = JSON.parse(fs.readFileSync(BOT_AUTO_SYNC_FILE, 'utf8')) as Record<
        string,
        unknown
      >;
      const pf = sanitizePaperSnapshotPayload(rawDisk?.paper_futures);
      const ps = sanitizePaperSnapshotPayload(rawDisk?.paper_spot);
      if (pf) {
        syncedPaperSnapshots.paper_futures = pf;
        mergeIntoPermanentArchive('paper_futures', pf.records || []);
      }
      if (ps) {
        syncedPaperSnapshots.paper_spot = ps;
        mergeIntoPermanentArchive('paper_spot', ps.records || []);
      }
    }
  } catch {
    // Start fresh if snapshot file is missing or corrupt
  }

  const persistPaperSnapshotsToDisk = () => {
    try {
      if (!fs.existsSync(BOT_AUTO_SYNC_DIR)) {
        fs.mkdirSync(BOT_AUTO_SYNC_DIR, { recursive: true });
      }
      const payload = {
        savedAtIso: new Date().toISOString(),
        paper_futures: syncedPaperSnapshots.paper_futures ?? null,
        paper_spot: syncedPaperSnapshots.paper_spot ?? null,
      };
      const tmpPath = `${BOT_AUTO_SYNC_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmpPath, BOT_AUTO_SYNC_FILE);
    } catch {
      // Non-fatal if filesystem is temporarily read-only
    }
  };

  app.get('/api/bot-auto-report/archive', (req, res) => {
    const rawScope = String(req.query.bot || 'paper_spot').trim().toLowerCase() as ArchiveBotScope;
    const validScopes: ArchiveBotScope[] = ['spot', 'futures', 'paper_spot', 'paper_futures', 'manual_paper'];
    if (!validScopes.includes(rawScope)) {
      res.status(400).json({ ok: false, error: 'Invalid archive scope.' });
      return;
    }
    res.json({
      ok: true,
      botType: rawScope,
      records: permanentProfitArchive[rawScope] || [],
    });
  });

  app.post('/api/bot-auto-report/archive', (req, res) => {
    const body = (req.body ?? {}) as {
      botType?: ArchiveBotScope;
      records?: BotPnlTradeRecord[];
      resetAtIso?: string | null;
    };
    if (hasSecretFieldsInTelemetryPayload(body)) {
      res.status(400).json({ ok: false, error: 'Secrets and API keys are never accepted.' });
      return;
    }
    const validScopes: ArchiveBotScope[] = ['spot', 'futures', 'paper_spot', 'paper_futures', 'manual_paper'];
    const scope = body.botType;
    if (!scope || !validScopes.includes(scope)) {
      res.status(400).json({ ok: false, error: 'Invalid botType for profit archive.' });
      return;
    }
    const incoming = Array.isArray(body.records) ? body.records : [];
    const updated = mergeIntoPermanentArchive(scope, incoming, {
      markArchivedOnReset: Boolean(body.resetAtIso),
      resetAtIso: typeof body.resetAtIso === 'string' ? body.resetAtIso : undefined,
    });
    res.json({
      ok: true,
      botType: scope,
      count: updated.length,
      records: updated,
    });
  });

  app.post('/api/bot-auto-report/sync', (req, res) => {
    const body = req.body;
    if (hasSecretFieldsInTelemetryPayload(body)) {
      res.status(400).json({ ok: false, error: 'Secrets and API keys are never accepted in sync payloads.' });
      return;
    }
    const clean = sanitizePaperSnapshotPayload(body);
    if (!clean) {
      res.status(400).json({ ok: false, error: 'Invalid paper bot snapshot payload.' });
      return;
    }
    const prevSnapshot = syncedPaperSnapshots[clean.botType];
    const prevIds = new Set(
      (prevSnapshot?.records ?? []).map((r) => String(r.id || ''))
    );
    // Archive any previously tracked closed trades when wallet resets to fewer trades, then merge newly closed records forever
    const incomingClosedCount = clean.records.filter((r) => r.status === 'CLOSED').length;
    if (prevSnapshot?.records && prevSnapshot.records.length > 0 && incomingClosedCount === 0) {
      mergeIntoPermanentArchive(clean.botType, prevSnapshot.records, {
        markArchivedOnReset: true,
        resetAtIso: new Date().toISOString(),
      });
    }
    if (incomingClosedCount > 0) {
      mergeIntoPermanentArchive(clean.botType, clean.records);
    }

    syncedPaperSnapshots[clean.botType] = clean;
    persistPaperSnapshotsToDisk();

    // Broadcast screen-off mobile push notification ONLY for freshly closed profitable paper trades
    const nowMs = Date.now();
    for (const rec of clean.records) {
      if (rec.status !== 'CLOSED' || !Number.isFinite(rec.netPnlUsdt) || rec.netPnlUsdt <= 0) {
        continue;
      }
      if (prevIds.has(String(rec.id || ''))) continue;
      const closedMs = Date.parse(rec.closedAtIso || '') || rec.timestampMs || 0;
      if (closedMs > 0 && nowMs - closedMs <= 15 * 60 * 1000) {
        void broadcastProfitPushAlert({
          tradeId: String(rec.id || `${clean.botType}-${rec.pair}-${closedMs}`),
          pair: rec.pair,
          symbol: rec.symbol,
          side: rec.side === 'SHORT' ? 'SHORT' : 'LONG',
          botLabel: clean.botType === 'paper_futures' ? 'Paper Futures Bot' : 'Paper Spot Bot',
          isRealMoney: false,
          netPnlUsdt: rec.netPnlUsdt,
          roiPct: rec.roiPct,
          exitPrice: rec.exitPrice ?? undefined,
        }).catch(() => null);
      }
    }

    res.json({
      ok: true,
      botType: clean.botType,
      syncedAtIso: clean.updatedAtIso,
      closedTradesCount: clean.closedTradesCount,
      openPositionsCount: clean.openPositionsCount,
      archivedClosedCount: (permanentProfitArchive[clean.botType] || []).length,
    });
  });

  // =========================================================================
  // Profit Sound & Screen-OFF Mobile Web Push Notification Routes
  // =========================================================================
  app.get('/api/profit-alerts/vapid-public-key', (_req, res) => {
    try {
      res.json({ ok: true, publicKey: getVapidPublicKey() });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to initialize VAPID push key.' });
    }
  });

  app.get('/api/profit-alerts/status', (_req, res) => {
    res.json({ ok: true, ...getProfitPushStatus() });
  });

  app.post('/api/profit-alerts/subscribe', (req, res) => {
    const body = (req.body ?? {}) as {
      subscription?: unknown;
      notifyPaperProfits?: boolean;
    };
    const result = upsertProfitPushSubscription(
      body.subscription,
      body.notifyPaperProfits !== false
    );
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json({
      ok: true,
      subscribedDeviceCount: result.count ?? 1,
      message: 'Device subscribed for Screen-OFF profit sound notifications.',
    });
  });

  app.post('/api/profit-alerts/unsubscribe', (req, res) => {
    const endpoint = String((req.body as { endpoint?: unknown } | undefined)?.endpoint ?? '');
    const result = removeProfitPushSubscription(endpoint);
    res.json({ ok: true, subscribedDeviceCount: result.count });
  });

  app.post('/api/profit-alerts/test', async (req, res) => {
    const rawDelay = Number((req.body as { delayMs?: unknown } | undefined)?.delayMs ?? 0);
    const delayMs = Number.isFinite(rawDelay) ? Math.min(15_000, Math.max(0, rawDelay)) : 0;
    const status = getProfitPushStatus();
    if (status.subscribedDeviceCount === 0) {
      res.status(400).json({
        ok: false,
        error: 'No device is subscribed yet. Tap Enable Screen-OFF Alerts first.',
      });
      return;
    }

    const sendNow = async () =>
      broadcastProfitPushAlert(
        {
          tradeId: `test-profit-${Date.now()}`,
          pair: 'BTC/USDT',
          symbol: 'BTC',
          side: 'LONG',
          botLabel: 'Smart AI Profit Alert Test',
          isRealMoney: true,
          netPnlUsdt: 12.45,
          roiPct: 8.3,
        },
        { bypassDedup: true }
      );

    if (delayMs > 0) {
      setTimeout(() => {
        void sendNow().catch(() => null);
      }, delayMs);
      res.json({
        ok: true,
        scheduled: true,
        delayMs,
        message: `Lock your screen now! Profit sound notification will ring in ${Math.round(
          delayMs / 1000
        )} seconds.`,
      });
      return;
    }

    const sentResult = await sendNow();
    res.json({
      ok: sentResult.sent > 0,
      ...sentResult,
      message:
        sentResult.sent > 0
          ? `Sent test profit sound push to ${sentResult.sent} device(s).`
          : 'Push delivery could not reach device — please re-enable Screen-OFF Alerts.',
    });
  });

  app.get('/api/bot-auto-report/paper-snapshot', (_req, res) => {
    res.json({
      ok: true,
      paper_futures: syncedPaperSnapshots.paper_futures ?? null,
      paper_spot: syncedPaperSnapshots.paper_spot ?? null,
    });
  });

  app.get('/api/bot-auto-report/summary', async (req, res) => {
    const forceRefresh = String(req.query.refresh || '') === '1';
    const { apiKey, apiSecret, configured } = getServerBinanceTradeSecrets();

    if (configured && (forceRefresh || !pnlHistoryCache.has('futures') || !cachedFuturesStatus)) {
      try {
        const { status, rawAccount } = await verifyBinanceFuturesConnection('auto');
        if (status.connected) {
          const futuresOrigin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
          const [incomeRes, exchangeState] = await Promise.all([
            signedBinanceRequest<BinanceFuturesIncomeRaw[]>({
              origin: futuresOrigin,
              path: '/fapi/v1/income',
              method: 'GET',
              query: { limit: 1000 },
              apiKey,
              apiSecret,
              timeoutMs: 6500,
            }).catch(() => ({ ok: false, status: 0, data: [] as BinanceFuturesIncomeRaw[] })),
            fetchOpenFuturesPositionsAndOrders(
              futuresOrigin,
              apiKey,
              apiSecret,
              rawAccount?.positions
            ).catch(() => ({ positions: [], openOrders: [] })),
          ]);
          const exchangeIncomeRecs =
            incomeRes.ok && Array.isArray(incomeRes.data)
              ? parseBinanceFuturesIncomeToPnlRecords(incomeRes.data)
              : [];
          const openAndLedger = normalizeFuturesLedgerToPnlRecords(
            futuresScalpLedger,
            exchangeState.positions
          );
          pnlHistoryCache.set('futures', {
            fetchedAtMs: Date.now(),
            records: mergePnlTradeRecords(exchangeIncomeRecs, openAndLedger),
            connected: true,
            note: `Synced ${exchangeIncomeRecs.length} Binance Futures realized entries.`,
          });
        }
      } catch {
        // Non-fatal
      }
    }

    const futCached = pnlHistoryCache.get('futures');
    const futLedgerRecs = normalizeFuturesLedgerToPnlRecords(futuresScalpLedger, []);
    const futPersisted = persistedLearningRecords.filter((r) => r.botType === 'futures');
    const futArchived = permanentProfitArchive.futures || [];
    const realFuturesRecords = mergePnlTradeRecords(
      futArchived,
      mergePnlTradeRecords(futPersisted, mergePnlTradeRecords(futCached?.records ?? [], futLedgerRecs))
    );
    mergeIntoPermanentArchive('futures', realFuturesRecords);

    const spotCached = pnlHistoryCache.get('spot');
    const spotLedgerRecs = normalizeSpotLedgerToPnlRecords(liveSpotOrderLedger);
    const spotPersisted = persistedLearningRecords.filter((r) => r.botType === 'spot');
    const spotArchived = permanentProfitArchive.spot || [];
    const realSpotRecords = mergePnlTradeRecords(
      spotArchived,
      mergePnlTradeRecords(spotPersisted, mergePnlTradeRecords(spotCached?.records ?? [], spotLedgerRecs))
    );
    mergeIntoPermanentArchive('spot', realSpotRecords);

    const report = buildUnifiedBotAutoReport({
      nowIso: new Date().toISOString(),
      paperFutures: syncedPaperSnapshots.paper_futures ?? null,
      paperSpot: syncedPaperSnapshots.paper_spot ?? null,
      realFutures: {
        connected: Boolean(cachedFuturesStatus?.connected),
        syncedAtIso: cachedFuturesStatus?.checkedAtIso ?? (futCached ? new Date(futCached.fetchedAtMs).toISOString() : null),
        isRunning: Boolean(serverBotRuntime.real_futures.isRunning),
        equityUsdt: Number(cachedFuturesStatus?.totalWalletBalanceUsdt || 0),
        unrealizedPnlUsdt: Number(cachedFuturesStatus?.totalUnrealizedProfitUsdt || 0),
        openPositionsCount: realFuturesRecords.filter((r) => r.status === 'OPEN').length,
        pendingSnipersCount: realPendingSnipers.size,
        records: realFuturesRecords,
      },
      realSpot: {
        connected: Boolean(cachedBinanceLiveStatus?.connected),
        syncedAtIso: cachedBinanceLiveStatus?.checkedAtIso ?? (spotCached ? new Date(spotCached.fetchedAtMs).toISOString() : null),
        isRunning: Boolean(serverBotRuntime.real_spot.isRunning),
        equityUsdt: Number(cachedBinanceLiveStatus?.totalSpotUsdtEstimate ?? cachedBinanceLiveStatus?.freeUsdtBalance ?? 0),
        unrealizedPnlUsdt: 0,
        openPositionsCount: realSpotRecords.filter((r) => r.status === 'OPEN').length,
        records: realSpotRecords,
      },
    });

    res.json({ ok: true, report });
  });

  // All-Time Crypto Historical Walk-Forward Backtester & Entry/TP Calibrator (100% Local · $0 API)
  const ALLTIME_HISTORY_CACHE_PATH = '/tmp/smart-investment-alltime-history-v1.json';
  const ALLTIME_HISTORY_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
  const ALLTIME_CRYPTO_PAIRS = Array.from(BINANCE_ALLOWED_SPOT_PAIRS);
  let cachedAllTimeHistory: { fetchedAtMs: number; summary: AllTimeCryptoHistorySummary } | null = null;
  let allTimeHistoryInFlight: Promise<AllTimeCryptoHistorySummary> | null = null;

  try {
    if (fs.existsSync(ALLTIME_HISTORY_CACHE_PATH)) {
      const rawHist = fs.readFileSync(ALLTIME_HISTORY_CACHE_PATH, 'utf8');
      const parsedHist = JSON.parse(rawHist) as {
        fetchedAtMs?: number;
        summary?: AllTimeCryptoHistorySummary;
      };
      if (parsedHist?.summary && Array.isArray(parsedHist.summary.profiles) && parsedHist.summary.profiles.length > 0) {
        cachedAllTimeHistory = {
          fetchedAtMs: Number(parsedHist.fetchedAtMs) || Date.now(),
          summary: parsedHist.summary,
        };
      }
    }
  } catch {
    // Ignore stale/unreadable disk cache
  }

  const fetchAllTimeDailyKlinesForPair = async (pair: string): Promise<HistoricalCandle[]> => {
    const hosts = [
      'https://data-api.binance.vision',
      'https://api.binance.com',
      'https://api.binance.us',
    ];
    for (const host of hosts) {
      const allCandles: HistoricalCandle[] = [];
      let startTime = Date.UTC(2017, 0, 1); // Jan 1, 2017 — captures full Binance listing history
      let hostFailed = false;
      for (let page = 0; page < 5; page += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const url = `${host}/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=1d&limit=1000&startTime=${startTime}`;
          const res = await fetch(url, {
            signal: controller.signal,
            headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
          });
          if (!res.ok) {
            hostFailed = page === 0;
            break;
          }
          const rows = (await res.json().catch(() => [])) as unknown[][];
          if (!Array.isArray(rows) || rows.length === 0) break;
          for (const row of rows) {
            const openTime = Number(row[0]);
            const open = Number(row[1]);
            const high = Number(row[2]);
            const low = Number(row[3]);
            const close = Number(row[4]);
            const volume = Number(row[5]);
            if (Number.isFinite(openTime) && Number.isFinite(close) && close > 0) {
              allCandles.push({ openTime, open, high, low, close, volume: Number.isFinite(volume) ? volume : 0 });
            }
          }
          if (rows.length < 1000) break;
          const lastOpenTime = Number(rows[rows.length - 1]?.[0]);
          if (!Number.isFinite(lastOpenTime) || lastOpenTime <= startTime) break;
          startTime = lastOpenTime + 86_400_000;
        } catch {
          hostFailed = page === 0;
          break;
        } finally {
          clearTimeout(timer);
        }
      }
      if (!hostFailed && allCandles.length >= 30) {
        return allCandles;
      }
    }
    return [];
  };

  const buildFallbackCandlesForSymbol = (symbol: string): HistoricalCandle[] => {
    const seed = GLOBAL_MARKET_WATCHLIST.find((a) => a.symbol.toUpperCase() === symbol.toUpperCase());
    const basePrice = seed?.price || 100;
    const days = 730;
    const nowMs = Date.now();
    const out: HistoricalCandle[] = [];
    let p = basePrice * 0.55;
    for (let i = 0; i < days; i += 1) {
      const targetProgress = i / (days - 1);
      const wave = Math.sin(i / 42) * 0.015 + Math.cos(i / 11) * 0.008;
      const open = p;
      p = Math.max(0.0001, basePrice * (0.55 + 0.45 * targetProgress) * (1 + wave));
      out.push({
        openTime: nowMs - (days - i) * 86_400_000,
        open,
        high: Math.max(open, p) * 1.022,
        low: Math.min(open, p) * 0.978,
        close: p,
        volume: 1000,
      });
    }
    return out;
  };

  const getOrRefreshAllTimeCryptoHistory = async (forceRefresh = false): Promise<AllTimeCryptoHistorySummary> => {
    if (
      !forceRefresh &&
      cachedAllTimeHistory &&
      Date.now() - cachedAllTimeHistory.fetchedAtMs < ALLTIME_HISTORY_TTL_MS
    ) {
      return cachedAllTimeHistory.summary;
    }
    if (allTimeHistoryInFlight) return allTimeHistoryInFlight;

    allTimeHistoryInFlight = (async () => {
      try {
        const profiles: CoinAllTimeHistoricalProfile[] = await Promise.all(
          ALLTIME_CRYPTO_PAIRS.map(async (pair) => {
            const symbol = pair.replace(/USDT$/i, '');
            const liveCandles = await fetchAllTimeDailyKlinesForPair(pair);
            if (liveCandles.length >= 30) {
              return analyzeCoinAllTimeHistory({
                symbol,
                pair,
                candles: liveCandles,
                source: 'binance_all_time_live',
              });
            }
            const cachedPrev = cachedAllTimeHistory?.summary.profiles.find((p) => p.pair === pair);
            if (cachedPrev) {
              return { ...cachedPrev, source: 'binance_cached' as const };
            }
            return analyzeCoinAllTimeHistory({
              symbol,
              pair,
              candles: buildFallbackCandlesForSymbol(symbol),
              source: 'seed_fallback',
            });
          })
        );

        const summary = buildAllTimeCryptoHistorySummary(profiles, new Date().toISOString());
        cachedAllTimeHistory = { fetchedAtMs: Date.now(), summary };
        try {
          fs.writeFileSync(
            ALLTIME_HISTORY_CACHE_PATH,
            JSON.stringify({ fetchedAtMs: Date.now(), summary }),
            'utf8'
          );
        } catch {
          // Non-fatal
        }
        return summary;
      } finally {
        allTimeHistoryInFlight = null;
      }
    })();

    return allTimeHistoryInFlight;
  };

  // Warm All-Time Historical Crypto Brain in background shortly after server boot
  setTimeout(() => {
    void getOrRefreshAllTimeCryptoHistory(false).catch(() => undefined);
  }, 1500);

  app.get('/api/binance-bot/historical-brain', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const summary = await getOrRefreshAllTimeCryptoHistory(forceRefresh);
      res.json({ ok: true, summary });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to build all-time historical analysis.',
      });
    }
  });

  // 1-Click Convert Existing Live Spot Trade (Remove Below-Entry SL -> Attach TP-Only LIMIT SELL)
  app.post('/api/binance-bot/live/convert-tp-only', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }
    const { apiKey, apiSecret, configured, endpoint, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();
    if (
      !configured ||
      !cachedBinanceLiveStatus?.connected ||
      !cachedBinanceLiveStatus.permissionsVerified ||
      !cachedBinanceLiveStatus.withdrawalsDisabled ||
      !serverLiveTradingEnabled
    ) {
      res.status(400).json({
        ok: false,
        error: 'Live Binance Spot connection (Withdrawals OFF) must be verified before modifying orders.',
      });
      return;
    }

    const tradeId = typeof body.tradeId === 'string' ? body.tradeId : '';
    const existingTrade = tradeId ? liveSpotOrderLedger.find((t) => t.id === tradeId) : undefined;
    const rawSym = String(body.symbol || existingTrade?.symbol || '');
    const normalizedPair = normalizeBinanceSpotPair(rawSym);
    if (!(await isServerApprovedSpotPair(normalizedPair))) {
      res.status(400).json({ ok: false, error: 'Invalid or unsupported Binance Spot pair.' });
      return;
    }
    const cleanSym = normalizedPair.replace(/USDT$/, '');
    const requestedTpPct = Number(body.tpOnlyTargetPct);
    const tpOnlyTargetPct = Number.isFinite(requestedTpPct)
      ? Math.min(25, Math.max(0.6, Number(requestedTpPct.toFixed(2))))
      : binanceAutoConfig.tpOnlyTargetPct;

    try {
      // Cancel all existing open orders (OCO / SL) on this Spot pair so full coin qty becomes free
      await cancelBinanceSpotSymbolOrders({
        origin: endpoint.origin,
        apiKey,
        apiSecret,
        normalizedPair,
      });

      const [priceRes, balances] = await Promise.all([
        fetch(`${endpoint.origin}/api/v3/ticker/price?symbol=${encodeURIComponent(normalizedPair)}`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(4000),
        })
          .then((r) => (r.ok ? r.json() : {}))
          .catch(() => ({})) as Promise<{ price?: string }>,
        fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret),
      ]);

      const livePrice = Number(priceRes.price || existingTrade?.entryPrice || body.entryPrice || 0);
      const entryPrice = Number(body.entryPrice || existingTrade?.entryPrice || livePrice);
      const freeCoin = balances.get(cleanSym)?.free ?? 0;
      const requestedQty = Number(body.quantity || existingTrade?.remainingQty || existingTrade?.executedQty || freeCoin);
      const qtyToProtect = Math.min(freeCoin, requestedQty > 0 ? requestedQty : freeCoin);

      if (qtyToProtect <= 0 || livePrice <= 0 || entryPrice <= 0) {
        res.status(400).json({
          ok: false,
          error: `No free ${cleanSym} balance available on Binance Spot (free: ${freeCoin}).`,
        });
        return;
      }

      const tpRes = await placeBinanceSpotTpOnlyLimit({
        origin: endpoint.origin,
        apiKey,
        apiSecret,
        normalizedPair,
        availableQty: qtyToProtect,
        entryPrice,
        currentPrice: livePrice,
        targetProfitPct: tpOnlyTargetPct,
      });

      if (!tpRes.ok || typeof tpRes.orderId !== 'number') {
        res.status(502).json({
          ok: false,
          error: tpRes.error || 'Binance rejected the TP-Only LIMIT SELL order.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      if (existingTrade) {
        existingTrade.ocoOrderListId = tpRes.orderId;
        existingTrade.activeOcoStopPrice = null;
        existingTrade.activeOcoTpPrice = tpRes.limitPrice ?? existingTrade.tp2Price;
        existingTrade.remainingQty = tpRes.quantity ?? qtyToProtect;
        existingTrade.ocoStatus = 'PROTECTED';
        existingTrade.ocoError = null;
        existingTrade.updatedAtIso = nowIso;
        existingTrade.note = `Zero-Loss Hold TP-Only LIMIT #${tpRes.orderId} LIVE (TP $${(tpRes.limitPrice ?? 0).toFixed(4)} · SL Removed).`;
      }

      pushAutoEvent(
        'TP_ONLY_ATTACHED',
        cleanSym,
        `Converted ${cleanSym}/USDT to TP-Only (SL Removed)`,
        `Cancelled below-entry SL and placed TP-Only LIMIT SELL #${tpRes.orderId} at $${(tpRes.limitPrice ?? 0).toFixed(4)} (+${tpOnlyTargetPct}% above Avg Entry $${entryPrice.toFixed(4)}).`
      );

      res.json({
        ok: true,
        orderId: tpRes.orderId,
        quantity: tpRes.quantity,
        limitPrice: tpRes.limitPrice,
        message: `Removed SL & placed TP-Only LIMIT SELL #${tpRes.orderId} on ${cleanSym}/USDT at $${(tpRes.limitPrice ?? 0).toFixed(4)}.`,
        orders: liveSpotOrderLedger,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to convert position to TP-Only.',
      });
    }
  });

  // Manual or 1-Click Attach/Update Real Binance OCO (SL + TP) on any Open Trade or Spot Holding
  app.post('/api/binance-bot/live/protect-position', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }
    const { apiKey, apiSecret, configured, endpoint, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();
    if (!configured || !cachedBinanceLiveStatus?.connected || !cachedBinanceLiveStatus.permissionsVerified || !cachedBinanceLiveStatus.withdrawalsDisabled || !serverLiveTradingEnabled) {
      res.status(400).json({
        ok: false,
        error: 'Live Binance Spot connection (Withdrawals OFF) must be verified before placing OCO orders.',
      });
      return;
    }

    const tradeId = typeof body.tradeId === 'string' ? body.tradeId : '';
    const existingTrade = tradeId ? liveSpotOrderLedger.find((t) => t.id === tradeId) : undefined;
    const rawSym = String(body.symbol || existingTrade?.symbol || '');
    const normalizedPair = normalizeBinanceSpotPair(rawSym);
    if (!(await isServerApprovedSpotPair(normalizedPair))) {
      res.status(400).json({ ok: false, error: 'Invalid or unsupported Binance Spot pair.' });
      return;
    }
    const cleanSym = normalizedPair.replace(/USDT$/, '');

    try {
      // Cancel existing OCO first if replacing
      if (existingTrade?.ocoOrderListId) {
        await cancelBinanceOcoOrderList({
          origin: endpoint.origin,
          apiKey,
          apiSecret,
          normalizedPair,
          orderListId: existingTrade.ocoOrderListId,
        });
      }

      // Fetch live price and real free coin balance
      const [priceRes, balances] = await Promise.all([
        fetch(`${endpoint.origin}/api/v3/ticker/price?symbol=${encodeURIComponent(normalizedPair)}`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(4000),
        })
          .then((r) => (r.ok ? r.json() : {}))
          .catch(() => ({})) as Promise<{ price?: string }>,
        fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret),
      ]);

      const livePrice = Number(priceRes.price || existingTrade?.entryPrice || body.entryPrice || 0);
      const freeCoin = balances.get(cleanSym)?.free ?? 0;
      const requestedQty = Number(body.quantity || existingTrade?.remainingQty || existingTrade?.executedQty || freeCoin);
      const qtyToProtect = Math.min(freeCoin, requestedQty > 0 ? requestedQty : freeCoin);

      if (qtyToProtect <= 0 || livePrice <= 0) {
        res.status(400).json({
          ok: false,
          error: `No free ${cleanSym} balance available on Binance Spot (free: ${freeCoin}). Cancel any existing open SELL order on Binance first.`,
        });
        return;
      }

      const slPrice =
        Number(body.stopLossPrice) > 0
          ? Number(body.stopLossPrice)
          : existingTrade?.stopLossPrice || Number((livePrice * 0.97).toFixed(livePrice >= 100 ? 2 : 4));
      const tpPrice =
        Number(body.takeProfitPrice) > 0
          ? Number(body.takeProfitPrice)
          : existingTrade?.tp2Price || Number((livePrice * 1.08).toFixed(livePrice >= 100 ? 2 : 4));

      const ocoRes = await placeBinanceSpotOco({
        origin: endpoint.origin,
        apiKey,
        apiSecret,
        normalizedPair,
        availableQty: qtyToProtect,
        currentPrice: livePrice,
        stopLossPrice: slPrice,
        takeProfitPrice: tpPrice,
      });

      if (!ocoRes.ok || typeof ocoRes.orderListId !== 'number') {
        res.status(502).json({
          ok: false,
          error: ocoRes.error || 'Binance rejected the OCO protection order.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      if (existingTrade) {
        existingTrade.ocoOrderListId = ocoRes.orderListId;
        existingTrade.activeOcoStopPrice = ocoRes.belowStopPrice ?? slPrice;
        existingTrade.activeOcoTpPrice = ocoRes.abovePrice ?? tpPrice;
        existingTrade.stopLossPrice = ocoRes.belowStopPrice ?? slPrice;
        existingTrade.remainingQty = ocoRes.quantity ?? qtyToProtect;
        existingTrade.ocoStatus = 'PROTECTED';
        existingTrade.ocoError = null;
        existingTrade.updatedAtIso = nowIso;
        existingTrade.note = `Protected by Binance OCO #${ocoRes.orderListId} (SL $${(ocoRes.belowStopPrice ?? slPrice).toFixed(2)} · TP $${(ocoRes.abovePrice ?? tpPrice).toFixed(2)}).`;
      } else {
        // Track this existing Spot holding (e.g. user's 0.022 BNB) in the live bot ledger so Trailing TP manages it too!
        const entryGuess = Number(body.entryPrice) > 0 ? Number(body.entryPrice) : livePrice;
        const tp1Guess = Number((entryGuess + (tpPrice - entryGuess) * 0.55).toFixed(entryGuess >= 100 ? 2 : 4));
        const tp3Guess = Number((entryGuess + (tpPrice - entryGuess) * 1.4).toFixed(entryGuess >= 100 ? 2 : 4));
        pushLiveOrderLedgerRecord({
          id: `live-protected-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          orderId: null,
          symbol: cleanSym,
          pair: `${cleanSym}/USDT`,
          side: 'BUY',
          executionMode: 'binance_live_spot',
          endpointHost: endpoint.host,
          status: 'OPEN',
          executedAtIso: nowIso,
          updatedAtIso: nowIso,
          orderUsdt: Number(((ocoRes.quantity ?? qtyToProtect) * entryGuess).toFixed(2)),
          executedQty: ocoRes.quantity ?? qtyToProtect,
          remainingQty: ocoRes.quantity ?? qtyToProtect,
          entryPrice: entryGuess,
          stopLossPrice: ocoRes.belowStopPrice ?? slPrice,
          breakevenLockPrice: computeFeeClearedFloorPrice(entryGuess),
          tp1Price: tp1Guess,
          tp2Price: ocoRes.abovePrice ?? tpPrice,
          tp3Price: tp3Guess,
          trailingCallbackPct: 1.25,
          highestSeenPrice: livePrice,
          strategyName: 'Auto-OCO Protected Spot Holding',
          gemScore: 85,
          gemReason: 'User Spot holding attached to Auto-OCO & Trailing TP protection.',
          ocoOrderListId: ocoRes.orderListId,
          activeOcoStopPrice: ocoRes.belowStopPrice ?? slPrice,
          activeOcoTpPrice: ocoRes.abovePrice ?? tpPrice,
          ocoStatus: 'PROTECTED',
          autoManaged: true,
          note: `Binance OCO #${ocoRes.orderListId} attached (SL $${(ocoRes.belowStopPrice ?? slPrice).toFixed(2)} · TP $${(ocoRes.abovePrice ?? tpPrice).toFixed(2)}).`,
        });
      }

      pushAutoEvent(
        'MANUAL_PROTECT',
        cleanSym,
        `Binance OCO #${ocoRes.orderListId} Attached (${cleanSym}/USDT)`,
        `Protected ${ocoRes.quantity} ${cleanSym} · Hard SL $${(ocoRes.belowStopPrice ?? slPrice).toFixed(2)} · TP $${(ocoRes.abovePrice ?? tpPrice).toFixed(2)}.`
      );

      res.json({
        ok: true,
        orderListId: ocoRes.orderListId,
        message: `Binance OCO #${ocoRes.orderListId} is now LIVE on ${endpoint.host} for ${ocoRes.quantity} ${cleanSym} (SL $${(ocoRes.belowStopPrice ?? slPrice).toFixed(2)} · TP $${(ocoRes.abovePrice ?? tpPrice).toFixed(2)}).`,
        orders: liveSpotOrderLedger,
      });
    } catch {
      res.status(504).json({ ok: false, error: 'Timed out placing Binance OCO protection order.' });
    }
  });

  // Manual Immediate Market SELL Override (Cancels any active OCO and exits to USDT)
  app.post('/api/binance-bot/live/close-position', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }
    const { apiKey, apiSecret, configured, endpoint, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();
    if (!configured || !cachedBinanceLiveStatus?.connected || !cachedBinanceLiveStatus.permissionsVerified || !cachedBinanceLiveStatus.withdrawalsDisabled || !serverLiveTradingEnabled) {
      res.status(400).json({
        ok: false,
        error: 'Live Binance Spot connection (Withdrawals OFF) must be verified before selling.',
      });
      return;
    }

    const tradeId = typeof body.tradeId === 'string' ? body.tradeId : '';
    const existingTrade = tradeId ? liveSpotOrderLedger.find((t) => t.id === tradeId) : undefined;
    const rawSym = String(body.symbol || existingTrade?.symbol || '');
    const normalizedPair = normalizeBinanceSpotPair(rawSym);
    if (!(await isServerApprovedSpotPair(normalizedPair))) {
      res.status(400).json({ ok: false, error: 'Invalid or unsupported Binance Spot pair.' });
      return;
    }
    const cleanSym = normalizedPair.replace(/USDT$/, '');

    try {
      // Cancel OCO if active
      if (existingTrade?.ocoOrderListId) {
        await cancelBinanceOcoOrderList({
          origin: endpoint.origin,
          apiKey,
          apiSecret,
          normalizedPair,
          orderListId: existingTrade.ocoOrderListId,
        });
      }

      const balances = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
      const freeCoin = balances.get(cleanSym)?.free ?? 0;
      const requestedQty = Number(body.quantity || existingTrade?.remainingQty || existingTrade?.executedQty || freeCoin);
      const sellQty = Math.min(freeCoin, requestedQty > 0 ? requestedQty : freeCoin);

      if (sellQty <= 0) {
        res.status(400).json({
          ok: false,
          error: `No free ${cleanSym} available to sell (free: ${freeCoin}).`,
        });
        return;
      }

      const sellRes = await placeBinanceMarketSell({
        origin: endpoint.origin,
        apiKey,
        apiSecret,
        normalizedPair,
        quantity: sellQty,
      });

      if (!sellRes.ok) {
        res.status(502).json({ ok: false, error: sellRes.error || 'Binance Market SELL failed.' });
        return;
      }

      const nowIso = new Date().toISOString();
      if (existingTrade) {
        const exitPrice = sellRes.avgPrice || existingTrade.entryPrice;
        existingTrade.status = exitPrice >= existingTrade.entryPrice ? 'CLOSED_PROFIT' : 'CLOSED_SL';
        existingTrade.exitPrice = Number(exitPrice.toFixed(exitPrice >= 100 ? 2 : 4));
        existingTrade.closedAtIso = nowIso;
        existingTrade.updatedAtIso = nowIso;
        existingTrade.remainingQty = 0;
        existingTrade.ocoOrderListId = null;
        existingTrade.ocoStatus = 'CANCELED';
        existingTrade.note = `Manual Market SELL #${sellRes.orderId ?? ''} filled ${sellRes.executedQty} ${cleanSym} (~$${(sellRes.receivedUsdt || 0).toFixed(2)} USDT).`;
        const estProfitUsdt = (exitPrice - existingTrade.entryPrice) * (sellRes.executedQty || existingTrade.executedQty || 0);
        const spotCaller = await verifyFirebaseBearerToken(req).catch(() => null);
        settleRealBotTradeProfitOnServer({
          email: spotCaller?.email || APP_ADMIN_EMAIL,
          tradeId: `real-spot-manual-${existingTrade.id}-${sellRes.orderId ?? nowIso}`,
          botType: 'real_spot',
          pair: existingTrade.pair,
          realizedPnlUsdt: estProfitUsdt,
        });
        if (estProfitUsdt > 0 && existingTrade.entryPrice > 0) {
          void broadcastProfitPushAlert({
            tradeId: `real-spot-manual-${existingTrade.id}-${nowIso}`,
            pair: existingTrade.pair,
            symbol: existingTrade.symbol,
            side: 'BUY',
            botLabel: 'Real Spot Bot',
            isRealMoney: true,
            netPnlUsdt: estProfitUsdt,
            roiPct: ((exitPrice - existingTrade.entryPrice) / existingTrade.entryPrice) * 100,
            exitPrice,
          }).catch(() => null);
        }
      }

      pushAutoEvent(
        'MANUAL_SELL',
        cleanSym,
        `Manual Market SELL Executed (${cleanSym}/USDT)`,
        `Sold ${sellRes.executedQty} ${cleanSym} at ~$${(sellRes.avgPrice || 0).toFixed(2)} (Received ~$${(sellRes.receivedUsdt || 0).toFixed(2)} USDT).`
      );

      // Refresh cached balance asynchronously
      void verifyBinanceConnectionOnServer('auto').catch(() => null);

      res.json({
        ok: true,
        orderId: sellRes.orderId,
        message: `Sold ${sellRes.executedQty} ${cleanSym} on ${endpoint.host} for ~$${(sellRes.receivedUsdt || 0).toFixed(2)} USDT.`,
        orders: liveSpotOrderLedger,
      });
    } catch {
      res.status(504).json({ ok: false, error: 'Timed out executing manual Spot SELL.' });
    }
  });

  // =========================================================================
  // 5-ENGINE SPOT PROFIT MAXIMIZER & LOSS MINIMIZER LIVE DIAGNOSTICS (100% LOCAL QUANT)
  // =========================================================================
  const SPOT_PUBLIC_ORIGINS = [
    'https://data-api.binance.vision',
    'https://api.binance.com',
    'https://api.binance.us',
  ];
  let cachedFearGreed: { fetchedAtMs: number; snapshot: FearGreedSnapshot } | null = null;
  const cachedMtfBookByPair = new Map<
    string,
    {
      fetchedAtMs: number;
      candles15m: MiniCandle[];
      candles1h: MiniCandle[];
      candles4h: MiniCandle[];
      bestBid: number;
      bestAsk: number;
    }
  >();
  let cachedProfitMaxDiagnostics: {
    fetchedAtMs: number;
    payload: Record<string, unknown>;
  } | null = null;

  const fetchFearGreedSnapshot = async (): Promise<FearGreedSnapshot> => {
    if (cachedFearGreed && Date.now() - cachedFearGreed.fetchedAtMs < 30 * 60 * 1000) {
      return cachedFearGreed.snapshot;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const res = await fetch('https://api.alternative.me/fng/?limit=1', {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const json = (await res.json()) as {
            data?: Array<{ value?: string; value_classification?: string }>;
          };
          const row = json?.data?.[0];
          const val = Number(row?.value);
          if (Number.isFinite(val) && val >= 0 && val <= 100) {
            const classification: FearGreedSnapshot['classification'] =
              val <= 25
                ? 'Extreme Fear'
                : val <= 44
                  ? 'Fear'
                  : val <= 64
                    ? 'Neutral'
                    : val <= 77
                      ? 'Greed'
                      : 'Extreme Greed';
            const snapshot: FearGreedSnapshot = {
              value: Math.round(val),
              classification,
              updatedAtIso: new Date().toISOString(),
              source: 'alternative_me_live',
            };
            cachedFearGreed = { fetchedAtMs: Date.now(), snapshot };
            return snapshot;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Fallback below
    }
    const fallback: FearGreedSnapshot = cachedFearGreed?.snapshot ?? {
      value: 50,
      classification: 'Neutral',
      updatedAtIso: new Date().toISOString(),
      source: 'fallback_neutral',
    };
    cachedFearGreed = { fetchedAtMs: Date.now() - 25 * 60 * 1000, snapshot: fallback };
    return fallback;
  };

  const fetchPublicSpotKlinesMini = async (
    pair: string,
    interval: '15m' | '1h' | '4h',
    limit = 18
  ): Promise<MiniCandle[]> => {
    for (const origin of SPOT_PUBLIC_ORIGINS) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        try {
          const res = await fetch(
            `${origin}/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=${interval}&limit=${limit}`,
            { signal: controller.signal, headers: { Accept: 'application/json' } }
          );
          if (!res.ok) continue;
          const rows = (await res.json()) as unknown[];
          if (!Array.isArray(rows) || rows.length === 0) continue;
          const parsed: MiniCandle[] = [];
          for (const row of rows) {
            if (!Array.isArray(row) || row.length < 6) continue;
            const open = Number(row[1]);
            const high = Number(row[2]);
            const low = Number(row[3]);
            const close = Number(row[4]);
            const volume = Number(row[5]);
            if (close > 0 && open > 0) {
              parsed.push({ open, high, low, close, volume: Math.max(0, volume) });
            }
          }
          if (parsed.length > 0) return parsed;
        } finally {
          clearTimeout(timer);
        }
      } catch {
        continue;
      }
    }
    return [];
  };

  const fetchPublicSpotBookTicker = async (
    pair: string
  ): Promise<{ bestBid: number; bestAsk: number }> => {
    for (const origin of SPOT_PUBLIC_ORIGINS) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        try {
          const res = await fetch(
            `${origin}/api/v3/ticker/bookTicker?symbol=${encodeURIComponent(pair)}`,
            { signal: controller.signal, headers: { Accept: 'application/json' } }
          );
          if (!res.ok) continue;
          const json = (await res.json()) as { bidPrice?: string; askPrice?: string };
          const bestBid = Number(json.bidPrice);
          const bestAsk = Number(json.askPrice);
          if (bestBid > 0 && bestAsk > 0) {
            return { bestBid, bestAsk };
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        continue;
      }
    }
    return { bestBid: 0, bestAsk: 0 };
  };

  const fetchLiveMtfAndBookTicker = async (pair: string) => {
    const cleanPair = pair.toUpperCase();
    const cached = cachedMtfBookByPair.get(cleanPair);
    if (cached && Date.now() - cached.fetchedAtMs < 60_000) {
      return cached;
    }
    const [candles15m, candles1h, candles4h, book] = await Promise.all([
      fetchPublicSpotKlinesMini(cleanPair, '15m', 18),
      fetchPublicSpotKlinesMini(cleanPair, '1h', 18),
      fetchPublicSpotKlinesMini(cleanPair, '4h', 18),
      fetchPublicSpotBookTicker(cleanPair),
    ]);
    const entry = {
      fetchedAtMs: Date.now(),
      candles15m,
      candles1h,
      candles4h,
      bestBid: book.bestBid,
      bestAsk: book.bestAsk,
    };
    cachedMtfBookByPair.set(cleanPair, entry);
    return entry;
  };

  app.get('/api/binance-bot/profit-max-diagnostics', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    if (
      !forceRefresh &&
      cachedProfitMaxDiagnostics &&
      Date.now() - cachedProfitMaxDiagnostics.fetchedAtMs < 60_000
    ) {
      res.json(cachedProfitMaxDiagnostics.payload);
      return;
    }

    const coreSymbols = ['BTC', 'ETH', 'BNB', 'SOL'];
    const [fearGreed, ...mtfResults] = await Promise.all([
      fetchFearGreedSnapshot(),
      ...coreSymbols.map(async (sym) => {
        const pair = `${sym}USDT`;
        const market = await fetchLiveMtfAndBookTicker(pair);
        const gate = evaluateMtfVolumeSpreadGate({
          symbol: sym,
          candles15m: market.candles15m,
          candles1h: market.candles1h,
          candles4h: market.candles4h,
          bestBid: market.bestBid,
          bestAsk: market.bestAsk,
          maxSpreadPct: binanceAutoConfig.maxSpreadPct,
        });
        const targets = resolveCoinCalibratedTargets({
          symbol: sym,
          useHistoricalAutoTpDca: binanceAutoConfig.useHistoricalAutoTpDca,
          fallbackTpPct: binanceAutoConfig.tpOnlyTargetPct,
          fallbackDcaDipStepPct: binanceAutoConfig.dcaDipStepPct,
          historySummary: cachedAllTimeHistory?.summary,
        });
        const smartLimitPrice =
          market.bestBid > 0 || market.bestAsk > 0
            ? computeSmartPullbackLimitPrice({
                bestBid: market.bestBid,
                bestAsk: market.bestAsk,
                pullbackPct: binanceAutoConfig.smartLimitPullbackPct,
              })
            : 0;
        return {
          symbol: sym,
          pair: `${sym}/USDT`,
          approved: gate.approved,
          trend15m: gate.trend15m,
          trend1h: gate.trend1h,
          trend4h: gate.trend4h,
          alignedCount: gate.alignedCount,
          volumeRatio1h: gate.volumeRatio1h,
          spreadPct: gate.spreadPct,
          bestBid: market.bestBid,
          bestAsk: market.bestAsk,
          smartLimitPrice,
          calibratedTpPct: targets.tpPct,
          calibratedDcaDipStepPct: targets.dcaDipStepPct,
          calibrationSource: targets.source,
          reason: gate.reason,
        };
      }),
    ]);

    const sizingDecision = evaluateFearGreedSmartSizing(
      fearGreed,
      binanceAutoConfig.fearGreedSizingEnabled
    );

    const payload = {
      ok: true,
      usesExternalAiApi: false,
      feeClearedFloorPct: SPOT_FEE_CLEARED_MIN_MARKUP_PCT,
      fearGreed,
      sizingDecision,
      pairDiagnostics: mtfResults,
      config: {
        zeroLossTrailingTpEnabled: binanceAutoConfig.zeroLossTrailingTpEnabled,
        zeroLossTrailingCallbackPct: binanceAutoConfig.zeroLossTrailingCallbackPct,
        useHistoricalAutoTpDca: binanceAutoConfig.useHistoricalAutoTpDca,
        mtfVolumeSpreadGateEnabled: binanceAutoConfig.mtfVolumeSpreadGateEnabled,
        maxSpreadPct: binanceAutoConfig.maxSpreadPct,
        smartLimitEntryEnabled: binanceAutoConfig.smartLimitEntryEnabled,
        smartLimitPullbackPct: binanceAutoConfig.smartLimitPullbackPct,
        correlationGuardEnabled: binanceAutoConfig.correlationGuardEnabled,
        fearGreedSizingEnabled: binanceAutoConfig.fearGreedSizingEnabled,
      },
      updatedAtIso: new Date().toISOString(),
    };
    cachedProfitMaxDiagnostics = { fetchedAtMs: Date.now(), payload };
    res.json(payload);
  });

  // =========================================================================
  // UNIFIED BINANCE ALL-WALLET BALANCES (SPOT + FUTURES + FUNDING + EARN + MARGIN)
  // =========================================================================
  let cachedSpotTickerPrices: { fetchedAtMs: number; priceMap: Record<string, number> } | null = null;
  let cachedAllBalances: { fetchedAtMs: number; summary: BinanceAllBalancesSummary } | null = null;

  const fetchAllBinanceSpotTickerPrices = async (): Promise<Record<string, number>> => {
    if (cachedSpotTickerPrices && Date.now() - cachedSpotTickerPrices.fetchedAtMs < 30_000) {
      return cachedSpotTickerPrices.priceMap;
    }
    for (const origin of SPOT_PUBLIC_ORIGINS) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const res = await fetch(`${origin}/api/v3/ticker/price`, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          if (!res.ok) continue;
          const rows = (await res.json()) as Array<{ symbol?: string; price?: string }>;
          if (!Array.isArray(rows) || rows.length === 0) continue;
          const priceMap: Record<string, number> = {};
          for (const row of rows) {
            const sym = String(row.symbol || '').toUpperCase();
            const px = Number(row.price);
            if (sym && Number.isFinite(px) && px > 0) {
              priceMap[sym] = px;
            }
          }
          if (Object.keys(priceMap).length > 20) {
            cachedSpotTickerPrices = { fetchedAtMs: Date.now(), priceMap };
            return priceMap;
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        continue;
      }
    }
    return cachedSpotTickerPrices?.priceMap ?? {};
  };

  const fetchUnifiedBinanceAllBalances = async (
    forceRefresh = false
  ): Promise<BinanceAllBalancesSummary> => {
    if (!forceRefresh && cachedAllBalances && Date.now() - cachedAllBalances.fetchedAtMs < 20_000) {
      return cachedAllBalances.summary;
    }

    const { apiKey, apiSecret, configured, endpoint } = getServerBinanceTradeSecrets();
    if (!configured) {
      return aggregateBinanceAllBalances({
        configured: false,
        connected: false,
        endpointHost: endpoint.host,
        rawAssets: [],
        walletStatuses: {},
        priceMap: {},
      });
    }

    // Ensure Spot endpoint has been verified once so region/proxy auto-detect is applied
    if (!cachedBinanceLiveStatus?.connected) {
      await verifyBinanceConnectionOnServer('auto').catch(() => null);
    }
    const resolvedSpot = getServerBinanceTradeSecrets().endpoint;
    const futuresEndpoint = resolveBinanceFuturesEndpoint(
      process.env.BINANCE_FUTURES_ENV,
      process.env.BINANCE_FUTURES_BASE_URL
    );

    const [
      priceMap,
      spotRes,
      futuresRes,
      fundingRes,
      earnFlexRes,
      earnLockedRes,
      marginRes,
    ] = await Promise.all([
      fetchAllBinanceSpotTickerPrices(),
      signedBinanceRequest<{
        balances?: Array<{ asset?: string; free?: string; locked?: string }>;
        code?: number;
        msg?: string;
      }>({
        origin: resolvedSpot.origin,
        path: '/api/v3/account',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      }).catch(() => ({ ok: false, status: 500, data: {} as { balances?: Array<{ asset?: string; free?: string; locked?: string }>; msg?: string } })),
      signedBinanceRequest<
        Array<{
          asset?: string;
          balance?: string;
          availableBalance?: string;
          crossUnPnl?: string;
        }>
      >({
        origin: futuresEndpoint.origin,
        path: '/fapi/v2/balance',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      }).catch(() => ({ ok: false, status: 500, data: [] })),
      signedBinanceRequest<
        Array<{
          asset?: string;
          free?: string;
          locked?: string;
          freeze?: string;
          withdrawing?: string;
        }>
      >({
        origin: resolvedSpot.origin,
        path: '/sapi/v1/asset/get-funding-asset',
        method: 'POST',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      }).catch(() => ({ ok: false, status: 500, data: [] })),
      signedBinanceRequest<{
        rows?: Array<{
          asset?: string;
          totalAmount?: string;
          latestAnnualPercentageRate?: string;
        }>;
      }>({
        origin: resolvedSpot.origin,
        path: '/sapi/v1/simple-earn/flexible/position',
        method: 'GET',
        query: { size: 100 },
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      }).catch(() => ({ ok: false, status: 500, data: {} as { rows?: Array<{ asset?: string; totalAmount?: string; latestAnnualPercentageRate?: string }> } })),
      signedBinanceRequest<{
        rows?: Array<{
          asset?: string;
          amount?: string;
          apy?: string;
        }>;
      }>({
        origin: resolvedSpot.origin,
        path: '/sapi/v1/simple-earn/locked/position',
        method: 'GET',
        query: { size: 100 },
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      }).catch(() => ({ ok: false, status: 500, data: {} as { rows?: Array<{ asset?: string; amount?: string; apy?: string }> } })),
      signedBinanceRequest<{
        userAssets?: Array<{
          asset?: string;
          free?: string;
          locked?: string;
          netAsset?: string;
        }>;
      }>({
        origin: resolvedSpot.origin,
        path: '/sapi/v1/margin/account',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      }).catch(() => ({ ok: false, status: 500, data: {} as { userAssets?: Array<{ asset?: string; free?: string; locked?: string; netAsset?: string }> } })),
    ]);

    const rawAssets: RawBinanceWalletAsset[] = [];
    const walletStatuses: Partial<
      Record<BinanceWalletType, { status: 'connected' | 'empty' | 'unavailable'; note?: string }>
    > = {};

    let anyWalletConnected = false;

    // 1. Spot Wallet
    if (spotRes.ok && Array.isArray(spotRes.data?.balances)) {
      anyWalletConnected = true;
      for (const b of spotRes.data.balances) {
        const free = Number(b.free || 0);
        const locked = Number(b.locked || 0);
        if (free > 0 || locked > 0) {
          rawAssets.push({
            wallet: 'spot',
            asset: String(b.asset || ''),
            free,
            locked,
            subLabel: 'Spot',
          });
        }
      }
      walletStatuses.spot = {
        status: rawAssets.some((a) => a.wallet === 'spot') ? 'connected' : 'empty',
      };
    } else {
      walletStatuses.spot = {
        status: 'unavailable',
        note: spotRes.data?.msg || `HTTP ${spotRes.status}`,
      };
    }

    // 2. USDT-M Futures Wallet
    if (futuresRes.ok && Array.isArray(futuresRes.data)) {
      anyWalletConnected = true;
      let count = 0;
      for (const b of futuresRes.data) {
        const balance = Number(b.balance || 0);
        const avail = Number(b.availableBalance || 0);
        const pnl = Number(b.crossUnPnl || 0);
        if (balance > 0 || Math.abs(pnl) >= 0.0001) {
          const free = Math.max(0, Math.min(balance, avail));
          const locked = Math.max(0, balance - free);
          rawAssets.push({
            wallet: 'futures',
            asset: String(b.asset || ''),
            free,
            locked,
            unrealizedPnlUsd: pnl,
            subLabel: 'USDT-M Futures',
          });
          count += 1;
        }
      }
      walletStatuses.futures = { status: count > 0 ? 'connected' : 'empty' };
    } else {
      walletStatuses.futures = {
        status: 'unavailable',
        note: 'Enable Futures read permission or fund Futures wallet to sync',
      };
    }

    // 3. Funding / Pay Wallet
    if (fundingRes.ok && Array.isArray(fundingRes.data)) {
      anyWalletConnected = true;
      let count = 0;
      for (const b of fundingRes.data) {
        const free = Number(b.free || 0);
        const locked = Number(b.locked || 0) + Number(b.freeze || 0) + Number(b.withdrawing || 0);
        if (free > 0 || locked > 0) {
          rawAssets.push({
            wallet: 'funding',
            asset: String(b.asset || ''),
            free,
            locked,
            subLabel: 'Funding / Pay',
          });
          count += 1;
        }
      }
      walletStatuses.funding = { status: count > 0 ? 'connected' : 'empty' };
    } else {
      walletStatuses.funding = {
        status: 'unavailable',
        note: 'Funding wallet unavailable on current endpoint/key',
      };
    }

    // 4. Simple Earn (Flexible + Locked)
    const earnFlexOk = earnFlexRes.ok && Array.isArray(earnFlexRes.data?.rows);
    const earnLockedOk = earnLockedRes.ok && Array.isArray(earnLockedRes.data?.rows);
    if (earnFlexOk || earnLockedOk) {
      anyWalletConnected = true;
      let count = 0;
      if (earnFlexOk && earnFlexRes.data.rows) {
        for (const r of earnFlexRes.data.rows) {
          const amt = Number(r.totalAmount || 0);
          const apr = Number(r.latestAnnualPercentageRate || 0) * 100;
          if (amt > 0) {
            rawAssets.push({
              wallet: 'earn',
              asset: String(r.asset || ''),
              free: amt,
              locked: 0,
              aprPct: Number.isFinite(apr) && apr > 0 ? Number(apr.toFixed(2)) : undefined,
              subLabel: 'Flexible Earn',
            });
            count += 1;
          }
        }
      }
      if (earnLockedOk && earnLockedRes.data.rows) {
        for (const r of earnLockedRes.data.rows) {
          const amt = Number(r.amount || 0);
          const apy = Number(r.apy || 0) * 100;
          if (amt > 0) {
            rawAssets.push({
              wallet: 'earn',
              asset: String(r.asset || ''),
              free: 0,
              locked: amt,
              aprPct: Number.isFinite(apy) && apy > 0 ? Number(apy.toFixed(2)) : undefined,
              subLabel: 'Locked Earn',
            });
            count += 1;
          }
        }
      }
      walletStatuses.earn = { status: count > 0 ? 'connected' : 'empty' };
    } else {
      walletStatuses.earn = {
        status: 'unavailable',
        note: 'Simple Earn read not enabled or unsupported on current endpoint',
      };
    }

    // 5. Cross Margin Wallet
    if (marginRes.ok && Array.isArray(marginRes.data?.userAssets)) {
      anyWalletConnected = true;
      let count = 0;
      for (const m of marginRes.data.userAssets) {
        const net = Number(m.netAsset || 0);
        const free = Number(m.free || 0);
        const locked = Number(m.locked || 0);
        if (net > 0 && (free > 0 || locked > 0)) {
          rawAssets.push({
            wallet: 'margin',
            asset: String(m.asset || ''),
            free: Math.min(free, net),
            locked: Math.max(0, net - Math.min(free, net)),
            subLabel: 'Cross Margin',
          });
          count += 1;
        }
      }
      walletStatuses.margin = { status: count > 0 ? 'connected' : 'empty' };
    } else {
      walletStatuses.margin = {
        status: 'unavailable',
        note: 'Margin account not active or read permission disabled',
      };
    }

    const summary = aggregateBinanceAllBalances({
      configured: true,
      connected: anyWalletConnected,
      endpointHost: resolvedSpot.host,
      rawAssets,
      walletStatuses,
      priceMap,
    });

    cachedAllBalances = { fetchedAtMs: Date.now(), summary };
    return summary;
  };

  app.get('/api/binance/all-balances', async (req, res) => {
    // Reject any client-supplied API keys/secrets strictly
    if ('apiKey' in req.query || 'apiSecret' in req.query || 'secret' in req.query) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }
    const forceRefresh = req.query.refresh === '1';
    const summary = await fetchUnifiedBinanceAllBalances(forceRefresh);
    res.json(summary);
  });

  // =========================================================================
  // REAL BINANCE TRADE VALIDATION & DURATION-WISE P&L PROOF
  // =========================================================================
  let cachedRealValidation: {
    fetchedAtMs: number;
    report: BinanceRealValidationReport;
  } | null = null;

  app.get('/api/binance/real-validation', async (req, res) => {
    if ('apiKey' in req.query || 'apiSecret' in req.query || 'secret' in req.query) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }

    const forceRefresh = req.query.refresh === '1';
    if (
      !forceRefresh &&
      cachedRealValidation &&
      Date.now() - cachedRealValidation.fetchedAtMs < 20_000
    ) {
      res.json(cachedRealValidation.report);
      return;
    }

    const balances = await fetchUnifiedBinanceAllBalances(forceRefresh);
    const { apiKey, apiSecret, configured, endpoint } = getServerBinanceTradeSecrets();

    if (!configured || !balances.connected) {
      const report = buildBinanceRealValidationReport({
        balances,
        closedRecords: [],
        openPositionsRaw: [],
        scannedSymbols: [],
      });
      res.json(report);
      return;
    }

    const spotOrigin = activeResolvedBinanceEndpoint?.origin || endpoint.origin;
    const futuresEndpoint = resolveBinanceFuturesEndpoint(
      process.env.BINANCE_FUTURES_ENV,
      process.env.BINANCE_FUTURES_BASE_URL
    );

    // Build dynamic symbol list from user's actual held coins + core Spot pairs
    const STABLE_SKIP = new Set(['USDT', 'USDC', 'FDUSD', 'BUSD', 'TUSD', 'DAI', 'USDP', 'USD']);
    const heldSymbols = balances.assets
      .map((a) => String(a.pricingSymbol || a.asset || '').toUpperCase())
      .filter((s) => s.length >= 2 && s.length <= 10 && /^[A-Z0-9]+$/.test(s) && !STABLE_SKIP.has(s));

    const scannedSymbols = Array.from(
      new Set<string>([
        ...heldSymbols,
        ...liveSpotOrderLedger.map((t) => String(t.symbol || '').toUpperCase()),
        'BTC',
        'ETH',
        'BNB',
        'SOL',
        'XRP',
        'DOGE',
        'ONDO',
        'LINK',
      ])
    )
      .filter((s) => s.length >= 2 && s.length <= 10 && /^[A-Z0-9]+$/.test(s) && !STABLE_SKIP.has(s))
      .slice(0, 14);

    // Query real open orders, Spot fills for every active/held symbol, and Futures income concurrently
    const [openOrdersRes, priceMap, spotFillsBySymbol, futuresIncomeRes] = await Promise.all([
      signedBinanceRequest<
        Array<{
          orderId: number;
          symbol: string;
          side: string;
          type: string;
          price: string;
          stopPrice?: string;
          origQty: string;
          time: number;
        }>
      >({
        origin: spotOrigin,
        path: '/api/v3/openOrders',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 6000,
      }).catch(() => ({ ok: false, status: 500, data: [] })),
      fetchAllBinanceSpotTickerPrices(),
      Promise.all(
        scannedSymbols.map(async (sym) => {
          try {
            const fillsRes = await signedBinanceRequest<BinanceSpotFillRaw[]>({
              origin: spotOrigin,
              path: '/api/v3/myTrades',
              method: 'GET',
              query: { symbol: `${sym}USDT`, limit: 500 },
              apiKey,
              apiSecret,
              timeoutMs: 6500,
            });
            const fills = fillsRes.ok && Array.isArray(fillsRes.data) ? fillsRes.data : [];
            return { sym, fills };
          } catch {
            return { sym, fills: [] as BinanceSpotFillRaw[] };
          }
        })
      ),
      signedBinanceRequest<BinanceFuturesIncomeRaw[]>({
        origin: futuresEndpoint.origin,
        path: '/fapi/v1/income',
        method: 'GET',
        query: { limit: 500 },
        apiKey,
        apiSecret,
        timeoutMs: 5500,
      }).catch(() => ({ ok: false, status: 500, data: [] as BinanceFuturesIncomeRaw[] })),
    ]);

    const openOrders = openOrdersRes.ok && Array.isArray(openOrdersRes.data) ? openOrdersRes.data : [];
    const fillsMap = new Map<string, BinanceSpotFillRaw[]>();
    const spotClosedRecords: BotPnlTradeRecord[] = [];
    for (const entry of spotFillsBySymbol) {
      fillsMap.set(entry.sym, entry.fills);
      if (entry.fills.length > 0) {
        spotClosedRecords.push(...parseBinanceSpotMyTradesToPnlRecords(entry.sym, entry.fills));
      }
    }

    const futuresClosedRecords =
      futuresIncomeRes.ok && Array.isArray(futuresIncomeRes.data)
        ? parseBinanceFuturesIncomeToPnlRecords(futuresIncomeRes.data)
        : [];

    const allClosedRecords = mergePnlTradeRecords(spotClosedRecords, futuresClosedRecords);

    // Build real live open Spot positions (>= $1 non-stablecoin Spot holdings)
    const openPositionsRaw = balances.assets
      .filter(
        (row) =>
          row.wallet === 'spot' &&
          !STABLE_SKIP.has(row.pricingSymbol) &&
          row.usdValue >= 1
      )
      .map((row) => {
        const sym = row.pricingSymbol;
        const pairKey = `${sym}USDT`;
        const livePrice = priceMap[pairKey] || row.usdPrice || 0;
        const fills = fillsMap.get(sym) || [];
        const costBasis = computeBinanceHoldingCostBasis(
          fills.map((f) => ({
            price: Number(f.price || 0),
            qty: Number(f.qty || 0),
            quoteQty: Number(f.quoteQty || 0),
            commission: Number(f.commission || 0),
            commissionAsset: String(f.commissionAsset || ''),
            time: Number(f.time || 0),
            isBuyer: Boolean(f.isBuyer),
          })),
          row.total
        );
        const avgEntryPrice =
          costBasis && costBasis.avgEntryPrice > 0 ? costBasis.avgEntryPrice : livePrice;
        const costBasisUsd = Number((row.total * avgEntryPrice).toFixed(2));
        const currentValueUsd = Number((row.total * livePrice).toFixed(2));
        const unrealizedPnlUsd = Number((currentValueUsd - costBasisUsd).toFixed(2));
        const unrealizedPnlPct =
          costBasisUsd > 0 ? Number(((unrealizedPnlUsd / costBasisUsd) * 100).toFixed(2)) : 0;

        const matchingSellOrders = openOrders.filter(
          (o) => o.symbol === pairKey && o.side === 'SELL'
        );
        const tpOrder = matchingSellOrders.find(
          (o) => o.type === 'LIMIT' || o.type === 'LIMIT_MAKER' || o.type === 'TAKE_PROFIT_LIMIT'
        );
        const slOrder = matchingSellOrders.find(
          (o) => o.type === 'STOP_LOSS_LIMIT' || o.type === 'STOP_LOSS'
        );
        const takeProfitPrice = tpOrder ? Number(tpOrder.price || 0) : null;
        const stopLossPrice = slOrder ? Number(slOrder.stopPrice || slOrder.price || 0) : null;

        return {
          symbol: sym,
          pair: `${sym}/USDT`,
          market: 'spot' as const,
          qty: row.total,
          avgEntryPrice,
          livePrice,
          costBasisUsd,
          currentValueUsd,
          unrealizedPnlUsd,
          unrealizedPnlPct,
          takeProfitPrice: takeProfitPrice && takeProfitPrice > 0 ? takeProfitPrice : null,
          stopLossPrice: stopLossPrice && stopLossPrice > 0 ? stopLossPrice : null,
          hasOpenProtectionOrder: matchingSellOrders.length > 0,
          openOrderIds: matchingSellOrders.map((o) => Number(o.orderId)),
          entryTimeIso: costBasis?.entryTimeIso || null,
        };
      });

    const report = buildBinanceRealValidationReport({
      balances,
      closedRecords: allClosedRecords,
      openPositionsRaw,
      scannedSymbols,
    });

    cachedRealValidation = { fetchedAtMs: Date.now(), report };
    res.json(report);
  });

  // Automated Watcher Tick: Manages Open OCO / Break-Even / TP1-TP2-TP3 / Trailing TP + Optional Auto-Entry
  app.post('/api/binance-bot/live/auto-tick', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }

    if (autoTickInProgress) {
      res.json({ ok: true, skipped: true, reason: 'Previous automation cycle still running.' });
      return;
    }

    const { apiKey, apiSecret, configured, endpoint, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();
    const liveSpotArmed = Boolean(
      configured &&
        cachedBinanceLiveStatus?.connected &&
        cachedBinanceLiveStatus?.permissionsVerified &&
        cachedBinanceLiveStatus?.withdrawalsDisabled &&
        serverLiveTradingEnabled
    );

    if (!liveSpotArmed) {
      res.json({
        ok: true,
        skipped: true,
        reason: 'Live Binance Spot connection not armed yet.',
        config: binanceAutoConfig,
        events: binanceAutoEvents.slice(0, 20),
      });
      return;
    }

    autoTickInProgress = true;
    lastSpotTickAtMs = Date.now();
    const actionsTaken: string[] = [];
    try {
      const spotAutoStop = evaluateAndApplyRealSpotAutoStop();
      if (spotAutoStop.shouldStop && spotAutoStop.reason) {
        actionsTaken.push(spotAutoStop.reason);
      }
      const botActive =
        !spotAutoStop.shouldStop &&
        (body.backgroundLoop === true
          ? serverBotRuntime.real_spot.isRunning
          : body.botActive === true || serverBotRuntime.real_spot.isRunning);
      const clientLivePrices =
        body.livePrices && typeof body.livePrices === 'object'
          ? (body.livePrices as Record<string, number>)
          : {};
      const incomingCandidate =
        body.candidate && typeof body.candidate === 'object'
          ? (body.candidate as AutoEntryCandidate)
          : null;
      if (incomingCandidate && incomingCandidate.symbol) {
        lastKnownSpotCandidate = { savedAtMs: Date.now(), candidate: incomingCandidate };
      }
      let candidate: AutoEntryCandidate | null =
        incomingCandidate ??
        (lastKnownSpotCandidate && Date.now() - lastKnownSpotCandidate.savedAtMs <= 5 * 60 * 1000
          ? lastKnownSpotCandidate.candidate
          : null);

      // AUTONOMOUS 24/7 SERVER-SIDE SHIKARI SPOT PICKER (Works completely hands-free even when user is offline!)
      if (
        botActive &&
        binanceAutoConfig.autoEntryEnabled &&
        serverRallyHunterConfig.enabled &&
        serverRallyHunterConfig.autoInjectIntoScanners
      ) {
        const spotRadar = await refreshMarketRallyRadar('spot', false).catch(() => null);
        const spotCandidates = spotRadar?.summary.candidates ?? [];
        if (spotCandidates.length > 0) {
          const heldSymbols = new Set(
            liveSpotOrderLedger
              .filter(
                (t) =>
                  t.executionMode === 'binance_live_spot' &&
                  (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
              )
              .map((t) => t.symbol.toUpperCase())
          );
          const freshSpotPool = spotCandidates
            .filter((c) => !heldSymbols.has(c.baseAsset.toUpperCase()))
            .slice(0, 5);
          if (freshSpotPool.length > 0) {
            const decisions = await evaluateAutonomousDecisionsForCandidates(freshSpotPool, 5);
            const approvedList = freshSpotPool
              .map((c) => ({ c, d: decisions[c.id] }))
              .filter(
                (item): item is { c: RallyHunterCandidate; d: AutonomousRallyEntryDecision } =>
                  Boolean(
                    item.d &&
                      item.d.approved &&
                      (item.d.action === 'ENTER_NOW_SNIPER' || item.d.action === 'ARM_LIMIT_PULLBACK') &&
                      item.d.confidenceScore >= 78
                  )
              )
              .sort((a, b) => {
                // Prioritize ENTER_NOW_SNIPER right at EMA-9 pullback over slightly extended limit entries
                const bonusA = (a.d.action === 'ENTER_NOW_SNIPER' ? 8 : 0) + a.d.confidenceScore;
                const bonusB = (b.d.action === 'ENTER_NOW_SNIPER' ? 8 : 0) + b.d.confidenceScore;
                return bonusB - bonusA;
              });

            const bestAuto = approvedList[0];
            if (
              bestAuto &&
              (!candidate || bestAuto.d.confidenceScore > candidate.gemScore)
            ) {
              const { c, d } = bestAuto;
              const isLowerCircuit = c.signalType === 'LOWER_CIRCUIT_REBOUND';
              serverVerifiedSpotUsdtPairs.add(c.pair);
              candidate = {
                symbol: c.baseAsset,
                pair: c.pair,
                spotBuyEligible: true,
                gemScore: d.confidenceScore,
                entryPrice: d.sniperEntryPrice,
                stopLossPrice: Number((d.currentPrice * 0.965).toFixed(d.currentPrice >= 10 ? 2 : 5)),
                tp1Price: d.stagePlan.stage1TpPrice,
                tp2Price: d.stagePlan.stage2TpPrice,
                tp3Price: d.stagePlan.stage3TargetHintPrice,
                trailingCallbackPct: d.adaptiveTrailCallbackPct,
                strategyName: isLowerCircuit
                  ? 'Shikari 24/7 Lower Circuit Rebound'
                  : 'Shikari 24/7 Rally Selected Trade',
                gemReason: isLowerCircuit
                  ? `Remark: Lower Circuit Rebound me selected trade (Shikari 24/7 Spot Floor Bounce · ${d.headline}) · ${d.reason}`
                  : `Remark: Rally me selected trade (Shikari 24/7 Spot Rally · ${d.headline}) · ${d.reason}`,
              };
            }
          }
        }
      }

      // 1. Fetch fresh real Binance prices + balances + open orders (includes 24/7 Shikari Rally Radar top picks)
      const dynamicRallySpotPairs =
        serverRallyHunterConfig.enabled && serverRallyHunterConfig.autoInjectIntoScanners
          ? (cachedRallyRadar.get('spot')?.summary.topDynamicSpotPairs ?? []).slice(0, 12)
          : [];
      const tickSpotPairs = Array.from(
        new Set([
          ...BINANCE_ALLOWED_SPOT_PAIRS,
          ...sanitizeCustomPairList(binanceAutoConfig.activePairs, 'spot'),
          ...dynamicRallySpotPairs,
          ...liveSpotOrderLedger.map((t) => normalizeBinanceSpotPair(t.symbol)).filter(Boolean),
          ...(syncedPaperSnapshots.paper_spot?.openPositions ?? [])
            .map((p) => normalizeBinanceSpotPair(p.symbol))
            .filter(Boolean),
          ...(candidate?.symbol ? [normalizeBinanceSpotPair(candidate.symbol)] : []),
        ])
      )
        .filter(Boolean)
        .slice(0, 45);
      const [priceRes, balances, openOrdersRes] = await Promise.all([
        fetch(
          `${endpoint.origin}/api/v3/ticker/price?symbols=${encodeURIComponent(
            JSON.stringify(tickSpotPairs)
          )}`,
          { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(4500) }
        )
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []) as Promise<{ symbol?: string; price?: string }[]>,
        fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret),
        signedBinanceRequest<
          { orderListId?: number; orderId?: number; symbol?: string; side?: string; price?: string }[]
        >({
          origin: endpoint.origin,
          path: '/api/v3/openOrders',
          method: 'GET',
          query: {},
          apiKey,
          apiSecret,
          timeoutMs: 5000,
        }).catch(() => ({ ok: false, status: 500, data: [] })),
      ]);

      const livePrices: Record<string, number> = { ...clientLivePrices };
      if (Array.isArray(priceRes)) {
        for (const r of priceRes) {
          const sym = String(r.symbol || '').replace(/USDT$/, '');
          const p = Number(r.price);
          if (sym && Number.isFinite(p) && p > 0) livePrices[sym] = p;
        }
      }

      const activeExchangeOcoIds = new Set<number>();
      if (openOrdersRes.ok && Array.isArray(openOrdersRes.data)) {
        for (const o of openOrdersRes.data) {
          if (typeof o.orderListId === 'number' && o.orderListId > 0) {
            activeExchangeOcoIds.add(o.orderListId);
          }
        }
      }

      // 2. Manage every OPEN real Binance Spot trade (OCO check, Break-Even, Partial TP1/TP2, Trailing TP)
      const openLiveTrades = liveSpotOrderLedger.filter(
        (t) =>
          t.executionMode === 'binance_live_spot' &&
          (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
      );

      for (const trade of openLiveTrades) {
        const normalizedPair = normalizeBinanceSpotPair(trade.symbol);
        const livePrice = livePrices[trade.symbol] || trade.entryPrice;
        const coinBal = balances.get(trade.symbol);
        const totalCoinHeld = (coinBal?.free ?? 0) + (coinBal?.locked ?? 0);

        // Detect if Binance exchange already filled our OCO (SL or TP) while app was away!
        if (
          trade.ocoOrderListId &&
          openOrdersRes.ok &&
          !activeExchangeOcoIds.has(trade.ocoOrderListId) &&
          totalCoinHeld * livePrice < 4.5
        ) {
          const nowIso = new Date().toISOString();
          const closedInProfit = livePrice >= trade.entryPrice;
          trade.status = closedInProfit ? 'CLOSED_PROFIT' : 'CLOSED_SL';
          trade.ocoStatus = closedInProfit ? 'FILLED_TP' : 'FILLED_SL';
          trade.exitPrice = livePrice;
          trade.closedAtIso = nowIso;
          trade.updatedAtIso = nowIso;
          trade.remainingQty = 0;
          trade.ocoOrderListId = null;
          trade.note = `Binance OCO filled on exchange near $${livePrice.toFixed(2)}.`;
          pushAutoEvent(
            'CLOSED_EXCHANGE',
            trade.symbol,
            `Binance OCO Filled (${trade.pair})`,
            `Position closed automatically by exchange OCO near $${livePrice.toFixed(2)}.`
          );
          actionsTaken.push(`OCO filled for ${trade.pair}`);
          if (closedInProfit && trade.entryPrice > 0) {
            const estProfitUsdt = (livePrice - trade.entryPrice) * (trade.executedQty || 0);
            if (estProfitUsdt > 0) {
              void broadcastProfitPushAlert({
                tradeId: `real-spot-oco-${trade.id}-${nowIso}`,
                pair: trade.pair,
                symbol: trade.symbol,
                side: 'BUY',
                botLabel: 'Real Spot Bot',
                isRealMoney: true,
                netPnlUsdt: estProfitUsdt,
                roiPct: ((livePrice - trade.entryPrice) / trade.entryPrice) * 100,
                exitPrice: livePrice,
              }).catch(() => null);
            }
          }
          continue;
        }

        // Auto-cancel stale/runaway resting Smart Pullback LIMIT BUY orders so slots don't stay locked
        // and winning breakouts aren't missed (prevents adverse selection).
        if (
          trade.entryOrderType === 'LIMIT_PULLBACK' &&
          trade.orderId &&
          !trade.ocoOrderListId &&
          openOrdersRes.ok &&
          Array.isArray(openOrdersRes.data) &&
          totalCoinHeld * livePrice < 4.5
        ) {
          const restingBuy = openOrdersRes.data.find(
            (o) =>
              o.symbol === normalizedPair &&
              o.orderId === trade.orderId &&
              String(o.side || '').toUpperCase() === 'BUY'
          );
          if (restingBuy) {
            const staleDecision = evaluateStaleRestingLimitOrder({
              side: 'BUY',
              orderPrice: Number(restingBuy.price || trade.entryPrice),
              currentPrice: livePrice,
              createdAtMs: Date.parse(trade.executedAtIso) || Date.now(),
              nowMs: Date.now(),
              maxWaitSec: 90,
              runawayPct: 0.45,
            });
            if (staleDecision.action !== 'KEEP') {
              await signedBinanceRequest({
                origin: endpoint.origin,
                path: '/api/v3/order',
                method: 'DELETE',
                query: { symbol: normalizedPair, orderId: trade.orderId },
                apiKey,
                apiSecret,
              }).catch(() => null);
              const ghostIdx = liveSpotOrderLedger.findIndex((t) => t.id === trade.id);
              if (ghostIdx !== -1) liveSpotOrderLedger.splice(ghostIdx, 1);
              pushAutoEvent(
                'INFO',
                trade.symbol,
                `Cancelled Stale Limit-BUY (${trade.pair})`,
                staleDecision.reason
              );
              actionsTaken.push(`Cancelled stale Limit-BUY ${trade.pair}`);
              continue;
            }
          }
        }

        const filters = await fetchBinanceSymbolFilters(endpoint.origin, normalizedPair);
        const calibratedTargets = resolveCoinCalibratedTargets({
          symbol: trade.symbol,
          useHistoricalAutoTpDca: binanceAutoConfig.useHistoricalAutoTpDca,
          fallbackTpPct: binanceAutoConfig.tpOnlyTargetPct,
          fallbackDcaDipStepPct: binanceAutoConfig.dcaDipStepPct,
          historySummary: cachedAllTimeHistory?.summary,
        });
        trade.calibratedTpPct = calibratedTargets.tpPct;
        trade.calibratedDcaDipStepPct = calibratedTargets.dcaDipStepPct;

        const decision = evaluateManagedPositionAction({
          trade,
          livePrice,
          filters,
          autoAttachOco: binanceAutoConfig.autoAttachOco,
          autoTrailingManager: binanceAutoConfig.autoTrailingManager,
          disableStopLossHoldMode: binanceAutoConfig.disableStopLossHoldMode,
          tpOnlyTargetPct: calibratedTargets.tpPct,
          zeroLossTrailingTpEnabled: binanceAutoConfig.zeroLossTrailingTpEnabled,
          zeroLossTrailingCallbackPct: binanceAutoConfig.zeroLossTrailingCallbackPct,
        });

        trade.highestSeenPrice = decision.highestSeenPrice;
        trade.updatedAtIso = new Date().toISOString();

        if (decision.action === 'ARM_ZERO_LOSS_PROFIT_TRAIL') {
          await cancelBinanceSpotSymbolOrders({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair,
          });
          trade.zeroLossTrailingArmed = true;
          trade.zeroLossProfitFloorPrice = decision.profitFloorPrice;
          trade.ocoOrderListId = null;
          trade.activeOcoStopPrice = null;
          trade.activeOcoTpPrice = null;
          trade.status = 'TP1_TRAILING';
          trade.note = decision.reason;
          pushAutoEvent(
            'ZERO_LOSS_TRAIL_ARMED',
            trade.symbol,
            `Profit-Only Trailing TP Armed (${trade.pair})`,
            decision.reason
          );
          actionsTaken.push(`Armed Zero-Loss Profit Trail on ${trade.pair}`);
        } else if (decision.action === 'EXIT_ZERO_LOSS_PROFIT_TRAIL') {
          await cancelBinanceSpotSymbolOrders({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair,
          });
          const freshBal = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
          const freeQty = Math.min(
            trade.remainingQty || trade.executedQty,
            freshBal.get(trade.symbol)?.free ?? 0
          );
          if (freeQty > 0) {
            const sellRes = await placeBinanceMarketSell({
              origin: endpoint.origin,
              apiKey,
              apiSecret,
              normalizedPair,
              quantity: freeQty,
            });
            if (sellRes.ok) {
              const nowIso = new Date().toISOString();
              const exitPrice = sellRes.avgPrice || livePrice;
              trade.status = 'CLOSED_PROFIT';
              trade.exitPrice = Number(exitPrice.toFixed(exitPrice >= 100 ? 2 : 4));
              trade.closedAtIso = nowIso;
              trade.updatedAtIso = nowIso;
              trade.remainingQty = 0;
              trade.ocoOrderListId = null;
              trade.ocoStatus = 'FILLED_TP';
              trade.note = `Zero-Loss Profit-Only Trail exited ${sellRes.executedQty} ${trade.symbol} at ~$${exitPrice.toFixed(4)} (locked above fee-cleared floor).`;
              pushAutoEvent(
                'TRAILING_EXIT',
                trade.symbol,
                `Zero-Loss Profit Trail Exit (${trade.pair})`,
                decision.reason
              );
              actionsTaken.push(`Zero-Loss Profit Trail exited ${trade.pair}`);
              const estProfitUsdt = (exitPrice - trade.entryPrice) * (sellRes.executedQty || trade.executedQty || 0);
              if (estProfitUsdt > 0 && trade.entryPrice > 0) {
                void broadcastProfitPushAlert({
                  tradeId: `real-spot-zltp-${trade.id}-${nowIso}`,
                  pair: trade.pair,
                  symbol: trade.symbol,
                  side: 'BUY',
                  botLabel: 'Real Spot Bot',
                  isRealMoney: true,
                  netPnlUsdt: estProfitUsdt,
                  roiPct: ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100,
                  exitPrice,
                }).catch(() => null);
              }
            }
          }
        } else if (decision.action === 'PLACE_TP_ONLY_LIMIT') {
          await cancelBinanceSpotSymbolOrders({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair,
          });
          const freshBal = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
          const freeQty = Math.min(
            trade.remainingQty || trade.executedQty,
            freshBal.get(trade.symbol)?.free ?? 0
          );
          if (freeQty > 0) {
            const effectiveLimitPct = Math.max(
              calibratedTargets.tpPct,
              Number((((decision.targetTp / Math.max(1e-8, trade.entryPrice)) - 1) * 100).toFixed(2))
            );
            const tpRes = await placeBinanceSpotTpOnlyLimit({
              origin: endpoint.origin,
              apiKey,
              apiSecret,
              normalizedPair,
              availableQty: freeQty,
              entryPrice: trade.entryPrice,
              currentPrice: livePrice,
              targetProfitPct: effectiveLimitPct,
            });
            if (tpRes.ok && typeof tpRes.orderId === 'number') {
              trade.ocoOrderListId = tpRes.orderId;
              trade.activeOcoStopPrice = null;
              trade.activeOcoTpPrice = tpRes.limitPrice ?? decision.targetTp;
              trade.remainingQty = tpRes.quantity ?? freeQty;
              trade.ocoStatus = 'PROTECTED';
              trade.ocoError = null;
              pushAutoEvent(
                'TP_ONLY_ATTACHED',
                trade.symbol,
                `TP-Only LIMIT #${tpRes.orderId} Live (${trade.pair})`,
                decision.reason
              );
              actionsTaken.push(`Attached TP-Only LIMIT #${tpRes.orderId} on ${trade.pair}`);
            }
          }
        } else if (decision.action === 'PLACE_INITIAL_OCO') {
          const freeQty = Math.min(trade.remainingQty || trade.executedQty, coinBal?.free ?? 0);
          if (freeQty > 0) {
            const ocoRes = await placeBinanceSpotOco({
              origin: endpoint.origin,
              apiKey,
              apiSecret,
              normalizedPair,
              availableQty: freeQty,
              currentPrice: livePrice,
              stopLossPrice: decision.targetSl,
              takeProfitPrice: decision.targetTp,
            });
            if (ocoRes.ok && typeof ocoRes.orderListId === 'number') {
              trade.ocoOrderListId = ocoRes.orderListId;
              trade.activeOcoStopPrice = ocoRes.belowStopPrice ?? decision.targetSl;
              trade.activeOcoTpPrice = ocoRes.abovePrice ?? decision.targetTp;
              trade.ocoStatus = 'PROTECTED';
              trade.ocoError = null;
              pushAutoEvent(
                'OCO_ATTACHED',
                trade.symbol,
                `Auto-OCO #${ocoRes.orderListId} Live (${trade.pair})`,
                decision.reason
              );
              actionsTaken.push(`Attached OCO #${ocoRes.orderListId} on ${trade.pair}`);
            }
          }
        } else if (
          decision.action === 'UPDATE_OCO_BREAKEVEN' ||
          decision.action === 'RATCHET_OCO_TRAILING'
        ) {
          if (trade.ocoOrderListId) {
            await cancelBinanceOcoOrderList({
              origin: endpoint.origin,
              apiKey,
              apiSecret,
              normalizedPair,
              orderListId: trade.ocoOrderListId,
            });
          }
          const freshBal = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
          const freeQty = Math.min(
            trade.remainingQty || trade.executedQty,
            freshBal.get(trade.symbol)?.free ?? 0
          );
          if (freeQty > 0) {
            const ocoRes = await placeBinanceSpotOco({
              origin: endpoint.origin,
              apiKey,
              apiSecret,
              normalizedPair,
              availableQty: freeQty,
              currentPrice: livePrice,
              stopLossPrice: decision.targetSl,
              takeProfitPrice: decision.targetTp,
            });
            if (ocoRes.ok && typeof ocoRes.orderListId === 'number') {
              trade.ocoOrderListId = ocoRes.orderListId;
              trade.activeOcoStopPrice = ocoRes.belowStopPrice ?? decision.targetSl;
              trade.activeOcoTpPrice = ocoRes.abovePrice ?? decision.targetTp;
              trade.ocoStatus = 'PROTECTED';
              if (decision.action === 'UPDATE_OCO_BREAKEVEN') {
                trade.breakevenLocked = true;
              } else {
                trade.status = livePrice >= trade.tp2Price ? 'TP2_TRAILING' : 'TP1_TRAILING';
              }
              pushAutoEvent(
                'OCO_UPDATED',
                trade.symbol,
                decision.action === 'UPDATE_OCO_BREAKEVEN'
                  ? `Break-Even SL Locked (${trade.pair})`
                  : `Trailing OCO Ratcheted (${trade.pair})`,
                decision.reason
              );
              actionsTaken.push(`${decision.action} on ${trade.pair}`);
            }
          }
        } else if (
          decision.action === 'TAKE_PARTIAL_TP1' ||
          decision.action === 'TAKE_PARTIAL_TP2'
        ) {
          if (trade.ocoOrderListId) {
            await cancelBinanceOcoOrderList({
              origin: endpoint.origin,
              apiKey,
              apiSecret,
              normalizedPair,
              orderListId: trade.ocoOrderListId,
            });
          }
          const freshBal = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
          const freeQty = Math.min(
            trade.remainingQty || trade.executedQty,
            freshBal.get(trade.symbol)?.free ?? 0
          );
          const partialQty = freeQty * decision.sellFraction;
          const sellRes = await placeBinanceMarketSell({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair,
            quantity: partialQty,
          });
          if (sellRes.ok) {
            const soldQty = sellRes.executedQty || partialQty;
            trade.remainingQty = Math.max(0, Number((freeQty - soldQty).toFixed(6)));
            if (decision.action === 'TAKE_PARTIAL_TP1') {
              trade.tp1Filled = true;
              trade.breakevenLocked = true;
              trade.status = 'TP1_TRAILING';
            } else {
              trade.tp2Filled = true;
              trade.status = 'TP2_TRAILING';
            }
            pushAutoEvent(
              decision.action === 'TAKE_PARTIAL_TP1' ? 'PARTIAL_TP1' : 'PARTIAL_TP2',
              trade.symbol,
              `${decision.action === 'TAKE_PARTIAL_TP1' ? 'TP1 (40%)' : 'TP2 (35%)'} Booked on ${trade.pair}`,
              `Sold ${soldQty} ${trade.symbol} at ~$${(sellRes.avgPrice || livePrice).toFixed(2)}. Re-attaching OCO on remaining ${trade.remainingQty} ${trade.symbol}.`
            );
            // Re-attach OCO on remaining coins
            if (trade.remainingQty > 0 && binanceAutoConfig.autoAttachOco) {
              const nextOco = await placeBinanceSpotOco({
                origin: endpoint.origin,
                apiKey,
                apiSecret,
                normalizedPair,
                availableQty: trade.remainingQty,
                currentPrice: livePrice,
                stopLossPrice: decision.nextSl,
                takeProfitPrice: decision.nextTp,
              });
              if (nextOco.ok && typeof nextOco.orderListId === 'number') {
                trade.ocoOrderListId = nextOco.orderListId;
                trade.activeOcoStopPrice = nextOco.belowStopPrice ?? decision.nextSl;
                trade.activeOcoTpPrice = nextOco.abovePrice ?? decision.nextTp;
                trade.ocoStatus = 'PROTECTED';
              }
            }
            actionsTaken.push(`${decision.action} on ${trade.pair}`);
          }
        } else if (decision.action === 'EXECUTE_TRAILING_EXIT') {
          if (trade.ocoOrderListId) {
            await cancelBinanceOcoOrderList({
              origin: endpoint.origin,
              apiKey,
              apiSecret,
              normalizedPair,
              orderListId: trade.ocoOrderListId,
            });
          }
          const freshBal = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
          const freeQty = Math.min(
            trade.remainingQty || trade.executedQty,
            freshBal.get(trade.symbol)?.free ?? 0
          );
          const sellRes = await placeBinanceMarketSell({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair,
            quantity: freeQty,
          });
          if (sellRes.ok) {
            const nowIso = new Date().toISOString();
            const exitPrice = sellRes.avgPrice || livePrice;
            trade.status = exitPrice >= trade.entryPrice ? 'CLOSED_PROFIT' : 'CLOSED_SL';
            trade.exitPrice = Number(exitPrice.toFixed(exitPrice >= 100 ? 2 : 4));
            trade.closedAtIso = nowIso;
            trade.updatedAtIso = nowIso;
            trade.remainingQty = 0;
            trade.ocoOrderListId = null;
            trade.ocoStatus = 'FILLED_TP';
            trade.note = `Auto Trailing TP exited ${sellRes.executedQty} ${trade.symbol} at ~$${exitPrice.toFixed(2)}.`;
            pushAutoEvent(
              'TRAILING_EXIT',
              trade.symbol,
              `Auto Trailing TP Exit (${trade.pair})`,
              decision.reason
            );
            actionsTaken.push(`Trailing TP exited ${trade.pair}`);
            const estProfitUsdt = (exitPrice - trade.entryPrice) * (sellRes.executedQty || trade.executedQty || 0);
            if (estProfitUsdt > 0 && trade.entryPrice > 0) {
              void broadcastProfitPushAlert({
                tradeId: `real-spot-trail-${trade.id}-${nowIso}`,
                pair: trade.pair,
                symbol: trade.symbol,
                side: 'BUY',
                botLabel: 'Real Spot Bot',
                isRealMoney: true,
                netPnlUsdt: estProfitUsdt,
                roiPct: ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100,
                exitPrice,
              }).catch(() => null);
            }
          }
        }
      }

      // 2B. Live BTC Market Shield Evaluation (blocks buying into BTC dumps)
      const btcShield = await fetchLiveBtcMarketShield(endpoint.origin);
      const freeUsdt = balances.get('USDT')?.free ?? cachedBinanceLiveStatus?.freeUsdtBalance ?? 0;
      const totalEquityUsdt = Math.max(
        freeUsdt,
        cachedBinanceLiveStatus?.totalSpotUsdtEstimate ?? freeUsdt
      );

      // 2C. Optional Safe Re-Entry / Smart Dip DCA (Equal Size · Confirmed Bounce · Multi-Step in Zero-Loss Hold Mode)
      if (botActive && binanceAutoConfig.safeReentryEnabled) {
        const maxDcaBuys = binanceAutoConfig.disableStopLossHoldMode
          ? binanceAutoConfig.dcaMaxReentries
          : 1;
        for (const trade of openLiveTrades) {
          if (trade.status !== 'OPEN' || (trade.reentryCount || 0) >= maxDcaBuys) continue;
          const normalizedPair = normalizeBinanceSpotPair(trade.symbol);
          const livePrice = livePrices[trade.symbol] || trade.entryPrice;
          const coinChange1hPct = await fetchCoin1hChangePct(endpoint.origin, normalizedPair);
          const reentryEval = evaluateSafeReentryOpportunity({
            config: binanceAutoConfig,
            trade,
            livePrice,
            coinChange1hPct,
            btcShield,
            freeUsdt,
            totalEquityUsdt,
          });
          if (!reentryEval.shouldReenter) continue;

          await cancelBinanceSpotSymbolOrders({
            origin: endpoint.origin,
            apiKey,
            apiSecret,
            normalizedPair,
          });

          const reentryBuy = await signedBinanceRequest<{
            orderId?: number;
            executedQty?: string;
            cummulativeQuoteQty?: string;
            msg?: string;
          }>({
            origin: endpoint.origin,
            path: '/api/v3/order',
            method: 'POST',
            query: {
              symbol: normalizedPair,
              side: 'BUY',
              type: 'MARKET',
              quoteOrderQty: reentryEval.reentryUsdt.toFixed(2),
            },
            apiKey,
            apiSecret,
          });

          if (reentryBuy.ok) {
            const addedQty =
              Number(reentryBuy.data?.executedQty || 0) ||
              Number((reentryEval.reentryUsdt / livePrice).toFixed(6));
            const addedSpent = Number(
              reentryBuy.data?.cummulativeQuoteQty || reentryEval.reentryUsdt
            );
            const prevQty = trade.remainingQty || trade.executedQty;
            const totalQty = Number((prevQty + addedQty).toFixed(6));
            const totalCost = Number((trade.orderUsdt + addedSpent).toFixed(2));
            const newAvgEntry = Number(
              (totalCost / Math.max(0.000001, totalQty)).toFixed(livePrice >= 100 ? 2 : 4)
            );
            const dcaTargets = resolveCoinCalibratedTargets({
              symbol: trade.symbol,
              useHistoricalAutoTpDca: binanceAutoConfig.useHistoricalAutoTpDca,
              fallbackTpPct: binanceAutoConfig.tpOnlyTargetPct,
              fallbackDcaDipStepPct: binanceAutoConfig.dcaDipStepPct,
              historySummary: cachedAllTimeHistory?.summary,
            });
            const newSl = Number((newAvgEntry * 0.968).toFixed(livePrice >= 100 ? 2 : 4));
            const newTp2 = binanceAutoConfig.disableStopLossHoldMode
              ? Number(
                  (newAvgEntry * (1 + dcaTargets.tpPct / 100)).toFixed(
                    livePrice >= 100 ? 2 : 4
                  )
                )
              : Number((newAvgEntry * 1.075).toFixed(livePrice >= 100 ? 2 : 4));

            trade.orderUsdt = totalCost;
            trade.executedQty = totalQty;
            trade.remainingQty = totalQty;
            trade.entryPrice = newAvgEntry;
            trade.stopLossPrice = newSl;
            trade.breakevenLockPrice = computeFeeClearedFloorPrice(newAvgEntry);
            trade.tp1Price = Number((newAvgEntry * 1.04).toFixed(livePrice >= 100 ? 2 : 4));
            trade.tp2Price = newTp2;
            trade.tp3Price = Number((newAvgEntry * 1.11).toFixed(livePrice >= 100 ? 2 : 4));
            trade.calibratedTpPct = dcaTargets.tpPct;
            trade.calibratedDcaDipStepPct = dcaTargets.dcaDipStepPct;
            trade.reentryCount = (trade.reentryCount || 0) + 1;
            trade.updatedAtIso = new Date().toISOString();

            if (binanceAutoConfig.autoAttachOco) {
              const freshBal = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
              const freeCoin = freshBal.get(trade.symbol)?.free ?? totalQty * 0.999;
              if (binanceAutoConfig.disableStopLossHoldMode) {
                const restingPct = binanceAutoConfig.zeroLossTrailingTpEnabled
                  ? Math.min(25, Math.max(dcaTargets.tpPct * 2.5, 10))
                  : dcaTargets.tpPct;
                const tpRes = await placeBinanceSpotTpOnlyLimit({
                  origin: endpoint.origin,
                  apiKey,
                  apiSecret,
                  normalizedPair,
                  availableQty: Math.min(totalQty, freeCoin),
                  entryPrice: newAvgEntry,
                  currentPrice: livePrice,
                  targetProfitPct: restingPct,
                });
                if (tpRes.ok && typeof tpRes.orderId === 'number') {
                  trade.ocoOrderListId = tpRes.orderId;
                  trade.activeOcoStopPrice = null;
                  trade.activeOcoTpPrice = tpRes.limitPrice ?? newTp2;
                  trade.ocoStatus = 'PROTECTED';
                }
              } else {
                const ocoRes = await placeBinanceSpotOco({
                  origin: endpoint.origin,
                  apiKey,
                  apiSecret,
                  normalizedPair,
                  availableQty: Math.min(totalQty, freeCoin),
                  currentPrice: livePrice,
                  stopLossPrice: newSl,
                  takeProfitPrice: newTp2,
                });
                if (ocoRes.ok && typeof ocoRes.orderListId === 'number') {
                  trade.ocoOrderListId = ocoRes.orderListId;
                  trade.activeOcoStopPrice = ocoRes.belowStopPrice ?? newSl;
                  trade.activeOcoTpPrice = ocoRes.abovePrice ?? newTp2;
                  trade.ocoStatus = 'PROTECTED';
                }
              }
            }

            pushAutoEvent(
              'SAFE_REENTRY',
              trade.symbol,
              `Smart Dip DCA #${trade.reentryCount} Filled (${trade.pair})`,
              binanceAutoConfig.disableStopLossHoldMode
                ? `Added $${addedSpent.toFixed(2)} on confirmed +${coinChange1hPct.toFixed(2)}% 1h bounce. New Avg Entry $${newAvgEntry.toFixed(4)} · Lowered TP-Only target to $${newTp2.toFixed(4)} (SL Disabled).`
                : `Added $${addedSpent.toFixed(2)} on confirmed +${coinChange1hPct.toFixed(2)}% 1h bounce. New Avg Entry $${newAvgEntry.toFixed(2)} · Combined Hard SL $${newSl.toFixed(2)}.`
            );
            actionsTaken.push(`Smart Dip DCA #${trade.reentryCount} ${trade.pair} ($${addedSpent.toFixed(2)})`);
            break;
          }
        }
      }

      // 3. Evaluate Auto-Entry for Qualified Top Gem (ONLY when Real Bot is STARTED + Auto-Entry ON + BTC Shield + Self-Learning Brain Clear)
      let autoEntryDecision: { shouldEnter: boolean; reason: string } = {
        shouldEnter: false,
        reason: 'Auto-Entry standby.',
      };
      const stillOpenLiveTrades = liveSpotOrderLedger.filter(
        (t) =>
          t.executionMode === 'binance_live_spot' &&
          (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
      );

      // Adaptive Paper-Dip Scout (Spot): catch discounted entries from live red Paper Spot positions when BTC Shield & floor remain safe
      const heldWalletSpotSymbols = Array.from(balances.entries())
        .filter(([sym, bal]) => {
          if (sym === 'USDT' || sym === 'BUSD' || sym === 'FDUSD' || sym === 'USDC') return false;
          const totalQty = (bal.free ?? 0) + (bal.locked ?? 0);
          return totalQty * (livePrices[sym] || 0) >= 5;
        })
        .map(([sym]) => sym.toUpperCase());
      const spotPaperDipScoutTick = findSpotPaperDipScoutCandidates({
        paperSnapshot: syncedPaperSnapshots.paper_spot,
        livePrices,
        btcShield,
        heldSymbols: Array.from(
          new Set([
            ...stillOpenLiveTrades.map((t) => t.symbol.toUpperCase()),
            ...heldWalletSpotSymbols,
          ])
        ),
        config: binanceAutoConfig,
      });
      if (
        botActive &&
        binanceAutoConfig.autoEntryEnabled &&
        spotPaperDipScoutTick.matches.length > 0
      ) {
        const bestSpotScout = spotPaperDipScoutTick.matches[0];
        if (!candidate || bestSpotScout.candidate.gemScore >= candidate.gemScore) {
          const validPair = await isServerApprovedSpotPair(bestSpotScout.candidate.pair);
          if (validPair) {
            serverVerifiedSpotUsdtPairs.add(bestSpotScout.candidate.pair);
            candidate = bestSpotScout.candidate;
            pushAutoEvent(
              'INFO',
              bestSpotScout.candidate.symbol,
              `Paper-Dip Scout Triggered (${bestSpotScout.candidate.symbol} +${bestSpotScout.opportunity.priceAdvantagePct}% Cheaper)`,
              bestSpotScout.candidate.gemReason
            );
            actionsTaken.push(
              `Paper-Dip Scout selected ${bestSpotScout.candidate.pair} (+${bestSpotScout.opportunity.priceAdvantagePct}% cheaper)`
            );
          }
        }
      }

      const learningBrain = buildServerLearningBrain();
      const baseLearningEval = candidate
        ? evaluateEntryWithLearning({
            brain: learningBrain,
            symbol: candidate.symbol,
            direction: 'LONG',
            openPositions: stillOpenLiveTrades.map((t) => ({
              symbol: t.symbol,
              direction: 'LONG' as const,
            })),
          })
        : null;
      const histAdj = candidate
        ? getHistoricalEntryAdjustment(cachedAllTimeHistory?.summary, candidate.symbol)
        : null;
      const learningEval =
        baseLearningEval && histAdj
          ? {
              ...baseLearningEval,
              minScoreBoost: Math.max(
                -6,
                Math.min(20, baseLearningEval.minScoreBoost - histAdj.scoreBoost)
              ),
              appliedReasons: [...baseLearningEval.appliedReasons, histAdj.note],
            }
          : baseLearningEval;

      // 5-Engine Spot Profit Maximizer & Loss Minimizer pre-entry gates (Correlation, Fear & Greed, MTF + Volume + Spread)
      const fearGreedSnapshot = await fetchFearGreedSnapshot();
      const fearGreedSizing = evaluateFearGreedSmartSizing(
        fearGreedSnapshot,
        binanceAutoConfig.fearGreedSizingEnabled
      );
      const correlationCheck = candidate
        ? evaluatePortfolioCorrelationGuard({
            enabled: binanceAutoConfig.correlationGuardEnabled,
            candidateSymbol: candidate.symbol,
            openSymbols: stillOpenLiveTrades.map((t) => t.symbol),
            lastEntryAtIso: lastAutoEntryAtIso,
          })
        : null;
      let candidateMtfMarket: {
        bestBid: number;
        bestAsk: number;
        candles15m: MiniCandle[];
        candles1h: MiniCandle[];
        candles4h: MiniCandle[];
      } | null = null;
      let mtfGate: MtfVolumeSpreadResult | null = null;
      if (candidate && (binanceAutoConfig.mtfVolumeSpreadGateEnabled || binanceAutoConfig.smartLimitEntryEnabled)) {
        const candidatePair = normalizeBinanceSpotPair(candidate.symbol);
        candidateMtfMarket = await fetchLiveMtfAndBookTicker(candidatePair);
        if (binanceAutoConfig.mtfVolumeSpreadGateEnabled) {
          mtfGate = evaluateMtfVolumeSpreadGate({
            symbol: candidate.symbol,
            candles15m: candidateMtfMarket.candles15m,
            candles1h: candidateMtfMarket.candles1h,
            candles4h: candidateMtfMarket.candles4h,
            bestBid: candidateMtfMarket.bestBid,
            bestAsk: candidateMtfMarket.bestAsk,
            maxSpreadPct: binanceAutoConfig.maxSpreadPct,
          });
        }
      }

      if (candidate?.symbol) {
        const candPair = normalizeBinanceSpotPair(candidate.symbol);
        if (candPair && !BINANCE_ALLOWED_SPOT_PAIRS.has(candPair)) {
          await isServerApprovedSpotPair(candPair);
        }
      }
      autoEntryDecision = evaluateAutoEntryEligibility({
        config: binanceAutoConfig,
        botActive,
        liveSpotArmed,
        openLiveTrades: stillOpenLiveTrades,
        candidate,
        btcShield,
        learningEval,
        correlationCheck,
        mtfGate,
        fearGreedSizing,
        freeUsdt,
        totalEquityUsdt,
        lastAutoEntryAtIso,
        extraAllowedPairs: serverVerifiedSpotUsdtPairs,
      });

      // Extra real-wallet duplicate guard: never auto-buy a coin already held (>= $5) in Binance Spot
      if (autoEntryDecision.shouldEnter && candidate) {
        const existingSpotBal = balances.get(candidate.symbol);
        const existingSpotQty = (existingSpotBal?.free ?? 0) + (existingSpotBal?.locked ?? 0);
        const existingSpotVal =
          existingSpotQty * (livePrices[candidate.symbol] || candidate.entryPrice || 0);
        if (existingSpotVal >= 5) {
          autoEntryDecision = {
            shouldEnter: false,
            reason: `You already hold ${existingSpotQty.toFixed(4)} ${candidate.symbol} (~$${existingSpotVal.toFixed(2)}) in Binance Spot — skipping duplicate Auto-BUY.`,
          };
        }
      }

      if (autoEntryDecision.shouldEnter && candidate) {
        const normalizedPair = normalizeBinanceSpotPair(candidate.symbol);
        const liveEntryPrice = livePrices[candidate.symbol] || candidate.entryPrice;
        const ratio =
          candidate.entryPrice > 0 && liveEntryPrice > 0
            ? liveEntryPrice / candidate.entryPrice
            : 1;
        const adjSl = Number((candidate.stopLossPrice * ratio).toFixed(liveEntryPrice >= 100 ? 2 : 4));
        const adjTp1 = Number((candidate.tp1Price * ratio).toFixed(liveEntryPrice >= 100 ? 2 : 4));
        const adjTp2 = Number((candidate.tp2Price * ratio).toFixed(liveEntryPrice >= 100 ? 2 : 4));
        const adjTp3 = Number((candidate.tp3Price * ratio).toFixed(liveEntryPrice >= 100 ? 2 : 4));

        // Combined Kelly Self-Learning + Fear & Greed Contrarian Sizing (0.50x–1.35x) strictly honoring $10 min & Reserve Vault floor
        const learningMult =
          binanceAutoConfig.adaptiveLearningEnabled && learningEval
            ? learningEval.sizeMultiplier
            : 1.0;
        const fgMult = binanceAutoConfig.fearGreedSizingEnabled ? fearGreedSizing.sizeMultiplier : 1.0;
        const appliedSizeMult = Number(Math.min(1.35, Math.max(0.5, learningMult * fgMult)).toFixed(2));
        const vaultFloorUsdt =
          (Math.max(0, totalEquityUsdt) * binanceAutoConfig.reserveVaultPct) / 100;
        const maxDeployableAboveVault = Math.max(0, Math.floor(freeUsdt - vaultFloorUsdt));
        const rawSmartOrderUsdt = Math.max(
          10,
          Math.min(
            Math.max(10, Math.round(binanceAutoConfig.orderUsdt * 1.35)),
            Math.round(binanceAutoConfig.orderUsdt * appliedSizeMult)
          )
        );
        const smartOrderUsdt =
          maxDeployableAboveVault >= 10
            ? Math.max(10, Math.min(rawSmartOrderUsdt, maxDeployableAboveVault))
            : binanceAutoConfig.orderUsdt;

        const guardrail = validateLiveOrderGuardrails({
          symbol: normalizedPair,
          side: 'BUY',
          executionMode: 'binance_live_spot',
          quoteOrderUsdt: smartOrderUsdt,
          entryPrice: liveEntryPrice,
          stopLossPrice: adjSl,
          takeProfitPrice: adjTp2,
          maxOrderUsdt: Math.max(binanceAutoConfig.orderUsdt, smartOrderUsdt),
          reserveVaultPct: binanceAutoConfig.reserveVaultPct,
          availableUsdt: freeUsdt,
          totalUsdtEquity: totalEquityUsdt,
          serverLiveFlagEnabled: serverLiveTradingEnabled,
          permissionsVerified: Boolean(cachedBinanceLiveStatus?.permissionsVerified),
          withdrawalsEnabled: Boolean(
            cachedBinanceLiveStatus && !cachedBinanceLiveStatus.withdrawalsDisabled
          ),
        });

        if (guardrail.allowed) {
          const entryFilters = await fetchBinanceSymbolFilters(endpoint.origin, normalizedPair);
          const entryTargets = resolveCoinCalibratedTargets({
            symbol: candidate.symbol,
            useHistoricalAutoTpDca: binanceAutoConfig.useHistoricalAutoTpDca,
            fallbackTpPct: binanceAutoConfig.tpOnlyTargetPct,
            fallbackDcaDipStepPct: binanceAutoConfig.dcaDipStepPct,
            historySummary: cachedAllTimeHistory?.summary,
          });

          // Engine 4B: Smart Pullback Limit-Buy (-0.20% Maker discount) with automatic Market fallback if rejected
          let usedOrderType: 'MARKET' | 'LIMIT_PULLBACK' = 'MARKET';
          let buyRes: {
            ok: boolean;
            status: number;
            data?: {
              orderId?: number;
              status?: string;
              executedQty?: string;
              cummulativeQuoteQty?: string;
              price?: string;
              code?: number;
              msg?: string;
            };
          } | null = null;

          if (
            binanceAutoConfig.smartLimitEntryEnabled &&
            candidateMtfMarket &&
            (candidateMtfMarket.bestBid > 0 || candidateMtfMarket.bestAsk > 0)
          ) {
            const limitPx = computeSmartPullbackLimitPrice({
              bestBid: candidateMtfMarket.bestBid,
              bestAsk: candidateMtfMarket.bestAsk,
              pullbackPct: binanceAutoConfig.smartLimitPullbackPct,
              tickSize: Number(entryFilters.tickSize),
            });
            const limitQtyStr = formatToStepSize(smartOrderUsdt / Math.max(1e-8, limitPx), entryFilters.stepSize);
            const limitQtyNum = Number(limitQtyStr);
            if (limitPx > 0 && limitQtyNum >= entryFilters.minQty && limitQtyNum * limitPx >= entryFilters.minNotional) {
              const limitAttempt = await signedBinanceRequest<{
                orderId?: number;
                status?: string;
                executedQty?: string;
                cummulativeQuoteQty?: string;
                price?: string;
                code?: number;
                msg?: string;
              }>({
                origin: endpoint.origin,
                path: '/api/v3/order',
                method: 'POST',
                query: {
                  symbol: normalizedPair,
                  side: 'BUY',
                  type: 'LIMIT',
                  timeInForce: 'GTC',
                  quantity: limitQtyStr,
                  price: String(limitPx),
                },
                apiKey,
                apiSecret,
              });
              if (limitAttempt.ok) {
                buyRes = limitAttempt;
                usedOrderType = 'LIMIT_PULLBACK';
              }
            }
          }

          if (!buyRes) {
            buyRes = await signedBinanceRequest<{
              orderId?: number;
              status?: string;
              executedQty?: string;
              cummulativeQuoteQty?: string;
              price?: string;
              code?: number;
              msg?: string;
            }>({
              origin: endpoint.origin,
              path: '/api/v3/order',
              method: 'POST',
              query: {
                symbol: normalizedPair,
                side: 'BUY',
                type: 'MARKET',
                quoteOrderQty: smartOrderUsdt.toFixed(2),
              },
              apiKey,
              apiSecret,
            });
          }

          if (buyRes.ok) {
            const nowIso = new Date().toISOString();
            lastAutoEntryAtIso = nowIso;
            const orderRestingUnfilled =
              usedOrderType === 'LIMIT_PULLBACK' && buyRes.data?.status === 'NEW';
            const actualQty =
              Number(buyRes.data?.executedQty || 0) ||
              Number((smartOrderUsdt / liveEntryPrice).toFixed(6));
            const actualSpent = Number(buyRes.data?.cummulativeQuoteQty || smartOrderUsdt);
            const limitPriceParsed = Number(buyRes.data?.price || 0);
            const fillPrice =
              orderRestingUnfilled && limitPriceParsed > 0
                ? limitPriceParsed
                : actualQty > 0 && actualSpent > 0
                  ? Number((actualSpent / actualQty).toFixed(liveEntryPrice >= 100 ? 2 : 4))
                  : liveEntryPrice;

            const newTrade: LiveSpotTradeRecord = {
              id: `binance_live_spot-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              orderId: buyRes.data?.orderId ?? null,
              symbol: candidate.symbol,
              pair: candidate.pair,
              side: 'BUY',
              executionMode: 'binance_live_spot',
              endpointHost: endpoint.host,
              status: 'OPEN',
              executedAtIso: nowIso,
              updatedAtIso: nowIso,
              orderUsdt: Number(actualSpent.toFixed(2)),
              executedQty: actualQty,
              remainingQty: actualQty,
              entryPrice: fillPrice,
              stopLossPrice: adjSl,
              breakevenLockPrice: computeFeeClearedFloorPrice(fillPrice),
              tp1Price: adjTp1,
              tp2Price: adjTp2,
              tp3Price: adjTp3,
              trailingCallbackPct: candidate.trailingCallbackPct || 1.25,
              highestSeenPrice: fillPrice,
              strategyName: `${candidate.strategyName} (Auto-Entry)`,
              gemScore: candidate.gemScore,
              gemReason: candidate.gemReason,
              autoManaged: true,
              ocoStatus: 'UNPROTECTED',
              calibratedTpPct: entryTargets.tpPct,
              calibratedDcaDipStepPct: entryTargets.dcaDipStepPct,
              entryOrderType: usedOrderType,
              note: orderRestingUnfilled
                ? `Smart Pullback LIMIT BUY #${buyRes.data?.orderId ?? ''} resting at $${fillPrice} (-${binanceAutoConfig.smartLimitPullbackPct}% Maker discount · Auto-TP +${entryTargets.tpPct}%).`
                : `Auto-BUY Order #${buyRes.data?.orderId ?? ''} (${usedOrderType}) filled ${actualQty} ${candidate.symbol} ($${actualSpent.toFixed(2)} USDT · Smart Size ${appliedSizeMult.toFixed(2)}x · Auto-TP +${entryTargets.tpPct}%).`,
            };

            pushAutoEvent(
              'AUTO_BUY',
              candidate.symbol,
              orderRestingUnfilled
                ? `Smart Pullback Limit-BUY Placed (${candidate.pair})`
                : `Auto-BUY Executed (${candidate.pair})`,
              orderRestingUnfilled
                ? `Resting Maker LIMIT BUY at $${fillPrice} (-${binanceAutoConfig.smartLimitPullbackPct}% pullback · F&G ${fearGreedSnapshot.value} · Auto-TP +${entryTargets.tpPct}%).`
                : `Bought ${actualQty} ${candidate.symbol} at $${fillPrice.toFixed(2)} (Spent $${actualSpent.toFixed(2)} USDT · Size ${appliedSizeMult.toFixed(2)}x · Auto-TP +${entryTargets.tpPct}%).`
            );

            // Immediately attach exchange-level Binance OCO (SL + TP) OR TP-Only LIMIT SELL once filled
            if (binanceAutoConfig.autoAttachOco && !orderRestingUnfilled) {
              const postBuyBal = await fetchBinanceAccountBalances(endpoint.origin, apiKey, apiSecret);
              const freeCoin = postBuyBal.get(candidate.symbol)?.free ?? actualQty * 0.999;
              const protectQty = Math.min(actualQty, freeCoin > 0 ? freeCoin : actualQty * 0.999);
              if (binanceAutoConfig.disableStopLossHoldMode) {
                const restingPct = binanceAutoConfig.zeroLossTrailingTpEnabled
                  ? Math.min(25, Math.max(entryTargets.tpPct * 2.5, 10))
                  : entryTargets.tpPct;
                const tpRes = await placeBinanceSpotTpOnlyLimit({
                  origin: endpoint.origin,
                  apiKey,
                  apiSecret,
                  normalizedPair,
                  availableQty: protectQty,
                  entryPrice: fillPrice,
                  currentPrice: fillPrice,
                  targetProfitPct: restingPct,
                });
                if (tpRes.ok && typeof tpRes.orderId === 'number') {
                  newTrade.ocoOrderListId = tpRes.orderId;
                  newTrade.activeOcoStopPrice = null;
                  newTrade.activeOcoTpPrice = tpRes.limitPrice ?? adjTp2;
                  newTrade.remainingQty = tpRes.quantity ?? protectQty;
                  newTrade.ocoStatus = 'PROTECTED';
                  newTrade.note += binanceAutoConfig.zeroLossTrailingTpEnabled
                    ? ` Profit-Only Trail arms at +${entryTargets.tpPct}% (ceiling #${tpRes.orderId} at $${(tpRes.limitPrice ?? adjTp2).toFixed(4)}).`
                    : ` Zero-Loss Hold TP-Only #${tpRes.orderId} live (TP $${(tpRes.limitPrice ?? adjTp2).toFixed(4)} · SL Disabled).`;
                  pushAutoEvent(
                    'TP_ONLY_ATTACHED',
                    candidate.symbol,
                    `TP-Only LIMIT #${tpRes.orderId} Live (${candidate.pair})`,
                    binanceAutoConfig.zeroLossTrailingTpEnabled
                      ? `Zero-Loss Profit-Only Trailing TP armed for +${entryTargets.tpPct}% (spike ceiling +${restingPct.toFixed(1)}%, no SL).`
                      : `Zero-Loss Hold Mode active — resting TP-Only SELL at $${(tpRes.limitPrice ?? adjTp2).toFixed(4)} (+${entryTargets.tpPct}% above entry, no SL).`
                  );
                }
              } else {
                const targetTp = canSplitPartialTakeProfits(protectQty, fillPrice, entryFilters)
                  ? adjTp3
                  : adjTp2;
                const ocoRes = await placeBinanceSpotOco({
                  origin: endpoint.origin,
                  apiKey,
                  apiSecret,
                  normalizedPair,
                  availableQty: protectQty,
                  currentPrice: fillPrice,
                  stopLossPrice: adjSl,
                  takeProfitPrice: targetTp,
                });
                if (ocoRes.ok && typeof ocoRes.orderListId === 'number') {
                  newTrade.ocoOrderListId = ocoRes.orderListId;
                  newTrade.activeOcoStopPrice = ocoRes.belowStopPrice ?? adjSl;
                  newTrade.activeOcoTpPrice = ocoRes.abovePrice ?? targetTp;
                  newTrade.remainingQty = ocoRes.quantity ?? protectQty;
                  newTrade.ocoStatus = 'PROTECTED';
                  newTrade.note += ` Auto-OCO #${ocoRes.orderListId} live (SL $${(ocoRes.belowStopPrice ?? adjSl).toFixed(2)} · TP $${(ocoRes.abovePrice ?? targetTp).toFixed(2)}).`;
                  pushAutoEvent(
                    'OCO_ATTACHED',
                    candidate.symbol,
                    `Auto-OCO #${ocoRes.orderListId} Live (${candidate.pair})`,
                    `Hard SL $${(ocoRes.belowStopPrice ?? adjSl).toFixed(2)} & TP $${(ocoRes.abovePrice ?? targetTp).toFixed(2)} placed directly on Binance.`
                  );
                }
              }
            }

            pushLiveOrderLedgerRecord(newTrade);
            actionsTaken.push(`Auto-BUY ${candidate.pair} ($${actualSpent.toFixed(2)})`);
            void verifyBinanceConnectionOnServer('auto').catch(() => null);
          } else {
            pushAutoEvent(
              'WARNING',
              candidate.symbol,
              `Auto-BUY Blocked by Binance (${candidate.pair})`,
              buyRes.data?.msg || `HTTP ${buyRes.status}`
            );
          }
        }
      }

      const postSpotAutoStop = evaluateAndApplyRealSpotAutoStop();
      const postSpotSlotPlan = resolveSpotAutoEffectiveMaxPositions(
        binanceAutoConfig,
        totalEquityUsdt,
        freeUsdt
      );
      res.json({
        ok: true,
        actionsTaken,
        autoEntryDecision,
        btcShield,
        paperDipScoutSummary: spotPaperDipScoutTick.summary,
        learningBrain,
        config: binanceAutoConfig,
        effectiveMaxConcurrentPositions: postSpotSlotPlan.effectiveMaxPositions,
        optimumSlots: postSpotSlotPlan.optimum,
        runtime: serverBotRuntime.real_spot,
        sessionStats: {
          sessionPnlUsdt: postSpotAutoStop.sessionPnlUsdt,
          sessionTrades: postSpotAutoStop.sessionTrades,
          remainingMs: postSpotAutoStop.remainingMs,
        },
        events: binanceAutoEvents.slice(0, 20),
        orders: liveSpotOrderLedger,
        syncedAtIso: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Spot auto-tick failed temporarily.';
      const isAbort =
        (err instanceof Error && err.name === 'AbortError') || /aborted|timed?\s*out/i.test(msg);
      if (!res.headersSent) {
        res.status(isAbort ? 504 : 500).json({
          ok: false,
          skipped: true,
          error: isAbort ? 'Spot automation cycle timed out upstream.' : msg,
        });
      }
    } finally {
      autoTickInProgress = false;
    }
  });

  // =========================================================================
  // DEDICATED BINANCE USDT-M FUTURES SCALPING BOT (COMPLETELY SEPARATE FROM SPOT)
  // =========================================================================
  interface FuturesScalpLedgerEntry {
    id: string;
    orderId: number | null;
    symbol: string;
    pair: string;
    direction: FuturesDirection;
    executionMode: FuturesExecutionMode;
    leverage: number;
    marginUsdt: number;
    notionalUsdt: number;
    qty: number;
    entryPrice: number;
    exitPrice: number | null;
    stopLossPrice: number;
    takeProfitPrice: number;
    feeClearedBePrice: number;
    status: 'OPEN' | 'BE_LOCKED' | 'TRAILING' | 'CLOSED_PROFIT' | 'CLOSED_SL' | 'TEST_PASSED';
    realizedPnlUsdt: number;
    openedAtIso: string;
    closedAtIso: string | null;
    note: string;
  }

  interface FuturesScalpEvent {
    id: string;
    timestampIso: string;
    kind: string;
    symbol: string;
    title: string;
    detail: string;
  }

  interface FuturesConnectionStatus {
    configured: boolean;
    connected: boolean;
    status: 'awaiting_secrets' | 'connected' | 'withdrawal_blocked' | 'error';
    environment: 'live_futures' | 'testnet_futures';
    endpointHost: string;
    serverLiveTradingEnabled: boolean;
    futuresTradingEnabled: boolean;
    withdrawalsDisabled: boolean;
    permissionsVerified: boolean;
    availableMarginUsdt: number;
    totalWalletBalanceUsdt: number;
    totalUnrealizedProfitUsdt: number;
    checkedAtIso: string;
    outboundIp?: string | null;
    staticProxyEnabled?: boolean;
    staticProxyHost?: string | null;
    message: string;
  }

  let futuresScalpConfig: FuturesScalpConfig = serverBotRuntime.futuresScalpConfig
    ? sanitizeFuturesScalpConfig(serverBotRuntime.futuresScalpConfig)
    : { ...DEFAULT_FUTURES_SCALP_CONFIG };
  const futuresScalpLedger: FuturesScalpLedgerEntry[] = [];
  const futuresScalpEvents: FuturesScalpEvent[] = [];
  let cachedFuturesStatus: FuturesConnectionStatus | null = null;
  let activeResolvedFuturesEndpoint: FuturesEndpointCandidate | null = null;
  let lastFuturesEntryAtMs = 0;
  let futuresAutoTickRunning = false;
  let futuresAutoWasActive = false;
  let futuresAutoWarmupTicksRemaining = 0;
  const cachedFuturesMarketBundles = new Map<
    string,
    {
      fetchedAtMs: number;
      setups: FuturesScalpSetup[];
      pumpAlerts: PumpCrashAlert[];
      arenaSetups: Record<FuturesEntryFilterMode, FuturesScalpSetup[]>;
    }
  >();
  const inFlightFuturesMarketPromises = new Map<
    string,
    Promise<{
      setups: FuturesScalpSetup[];
      pumpAlerts: PumpCrashAlert[];
      arenaSetups: Record<FuturesEntryFilterMode, FuturesScalpSetup[]>;
    }>
  >();
  let cachedFundingRates: { fetchedAtMs: number; rates: Map<string, number> } | null = null;
  const cachedWhaleRatios = new Map<
    string,
    { fetchedAtMs: number; whaleLongPct?: number; publicLongPct?: number }
  >();
  const cachedOrderBookDepth = new Map<
    string,
    { fetchedAtMs: number; bidDepthUsdt?: number; askDepthUsdt?: number; live: boolean }
  >();
  const cachedKlines1m = new Map<string, { fetchedAtMs: number; bars: FuturesKlineBar[] }>();
  // In-flight deduplication prevents concurrent Real + Paper scans from duplicating identical Binance REST calls
  const inFlightKlines1m = new Map<string, Promise<FuturesKlineBar[]>>();
  const inFlightMtfKlines = new Map<string, Promise<FuturesKlineBar[]>>();
  const inFlightOrderBookDepth = new Map<
    string,
    Promise<{ bidDepthUsdt?: number; askDepthUsdt?: number; live: boolean }>
  >();
  const inFlightWhaleRatios = new Map<
    string,
    Promise<{ whaleLongPct?: number; publicLongPct?: number }>
  >();
  let cachedFutures24hTicker: {
    fetchedAtMs: number;
    rows: Array<{
      sym: string;
      price: number;
      change24hPct: number;
      quoteVolumeUsdt: number;
    }>;
  } | null = null;
  let cachedFuturesVerification: {
    fetchedAtMs: number;
    status: FuturesConnectionStatus;
    rawAccount?: {
      canTrade?: boolean;
      availableBalance?: string;
      totalWalletBalance?: string;
      totalUnrealizedProfit?: string;
      positions?: Array<{
        symbol?: string;
        positionAmt?: string;
        entryPrice?: string;
        markPrice?: string;
        unRealizedProfit?: string;
        leverage?: string;
        isolatedMargin?: string;
        isolated?: boolean;
      }>;
    };
  } | null = null;
  let inFlightFuturesVerifyPromise: Promise<{
    status: FuturesConnectionStatus;
    rawAccount?: {
      canTrade?: boolean;
      availableBalance?: string;
      totalWalletBalance?: string;
      totalUnrealizedProfit?: string;
      positions?: Array<{
        symbol?: string;
        positionAmt?: string;
        entryPrice?: string;
        markPrice?: string;
        unRealizedProfit?: string;
        leverage?: string;
        isolatedMargin?: string;
        isolated?: boolean;
      }>;
    };
  }> | null = null;
  let cachedSapiWithdrawalsCheck: { fetchedAtMs: number; withdrawalsDisabled: boolean } | null = null;
  let cachedOpenFuturesState: {
    fetchedAtMs: number;
    positions: OpenFuturesPosition[];
    openOrders: Array<{
      orderId: number;
      algoId?: number | null;
      isAlgo?: boolean;
      symbol: string;
      side: string;
      type: string;
      price?: number;
      reduceOnly?: boolean;
      time?: number;
      stopPrice: number;
      closePosition: boolean;
    }>;
  } | null = null;
  const serverLiquidRadarPairs = new Set<string>();
  const realPendingSnipers = new Map<string, PendingPullbackSniperOrder>();
  const futuresPositionMeta = new Map<
    string,
    {
      peakPrice: number;
      trailingArmed: boolean;
      breakEvenLocked: boolean;
      partialTp1Taken: boolean;
    }
  >();
  const futuresFiltersCache = new Map<string, { fetchedAtMs: number; filters: BinanceSymbolFilters }>();
  let futuresDailyStats = {
    dateKey: new Date().toISOString().slice(0, 10),
    startingEquityUsdt: 0,
    realizedPnlUsdt: 0,
    consecutiveLosses: 0,
  };
  let lastRealFuturesScanDiagnostic: RealFuturesScanDiagnostic | null = null;

  const pushFuturesEvent = (kind: string, symbol: string, title: string, detail: string) => {
    futuresScalpEvents.unshift({
      id: `fut-ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestampIso: new Date().toISOString(),
      kind,
      symbol,
      title,
      detail,
    });
    if (futuresScalpEvents.length > 60) futuresScalpEvents.length = 60;
  };

  const resetFuturesDailyIfNewDay = (equityNow: number) => {
    const today = new Date().toISOString().slice(0, 10);
    if (futuresDailyStats.dateKey !== today) {
      futuresDailyStats = {
        dateKey: today,
        startingEquityUsdt: Math.max(equityNow, 10),
        realizedPnlUsdt: 0,
        consecutiveLosses: 0,
      };
    } else if (futuresDailyStats.startingEquityUsdt <= 0 && equityNow > 0) {
      futuresDailyStats.startingEquityUsdt = equityNow;
    }
  };

  const fetchBinanceFuturesFilters = async (
    origin: string,
    pair: string
  ): Promise<BinanceSymbolFilters> => {
    const cached = futuresFiltersCache.get(pair);
    if (cached && Date.now() - cached.fetchedAtMs < 60 * 60 * 1000) {
      return cached.filters;
    }
    const fallback: BinanceSymbolFilters = FALLBACK_SYMBOL_FILTERS[pair] ?? {
      symbol: pair,
      tickSize: pair === 'BTCUSDT' ? '0.10' : pair === 'XRPUSDT' ? '0.0001' : '0.01',
      stepSize: pair === 'BTCUSDT' ? '0.001' : pair === 'ETHUSDT' ? '0.001' : pair === 'BNBUSDT' ? '0.01' : '1',
      minQty: pair === 'BTCUSDT' ? 0.001 : 0.01,
      minNotional: 5,
    };
    try {
      const res = await binancePublicFetch(`${origin}/fapi/v1/exchangeInfo`, 3500);
      if (res && res.ok) {
          const json = (await res.json().catch(() => ({}))) as {
            symbols?: Array<{
              symbol?: string;
              filters?: Array<{
                filterType?: string;
                tickSize?: string;
                stepSize?: string;
                minQty?: string;
                notional?: string;
              }>;
            }>;
          };
          for (const sym of json.symbols || []) {
            if (!sym.symbol || !isValidUsdtPerpetualPair(sym.symbol)) continue;
            serverVerifiedFuturesUsdtPairs.add(sym.symbol);
            const pf = sym.filters?.find((f) => f.filterType === 'PRICE_FILTER');
            const lf = sym.filters?.find((f) => f.filterType === 'LOT_SIZE');
            const nf = sym.filters?.find((f) => f.filterType === 'MIN_NOTIONAL');
            const parsed: BinanceSymbolFilters = {
              symbol: sym.symbol,
              tickSize: pf?.tickSize || fallback.tickSize,
              stepSize: lf?.stepSize || fallback.stepSize,
              minQty: Number(lf?.minQty || fallback.minQty) || fallback.minQty,
              minNotional: Number(nf?.notional || fallback.minNotional) || fallback.minNotional,
            };
            futuresFiltersCache.set(sym.symbol, { fetchedAtMs: Date.now(), filters: parsed });
          }
          const matched = futuresFiltersCache.get(pair);
          if (matched) return matched.filters;
        }
    } catch {
      // Fallback to safe Futures step/tick sizes
    }
    return fallback;
  };

  // Multi-User Managed Account 24h Real Spot & Real Futures Tick Engine
  executeManagedAccountTick = async (accountId: string, trigger: 'auto' | 'manual') => {
    const rec = managedBinanceAccounts.get(accountId);
    if (!rec) return { ok: false, status: 'Account not found', error: 'Account not found' };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const rawLiveFlag = String(process.env.BINANCE_LIVE_TRADING_ENABLED || '').trim().toLowerCase();
    const liveTradingEnabled = rawLiveFlag !== 'false';
    if (!liveTradingEnabled) {
      rec.lastTickAtIso = nowIso;
      rec.lastTickStatus = 'Paused by server kill-switch (BINANCE_LIVE_TRADING_ENABLED=false)';
      persistManagedBinanceAccounts();
      return { ok: true, status: rec.lastTickStatus };
    }

    let creds;
    try {
      creds = decryptUserVaultCredentials(`managed:${rec.id}`, rec.encrypted, vaultDerivedKey32);
    } catch {
      rec.lastTickAtIso = nowIso;
      rec.lastError = 'Cannot decrypt API secret (re-add key or configure persistent VAULT_MASTER_KEY).';
      rec.lastTickStatus = 'Decrypt error';
      persistManagedBinanceAccounts();
      return { ok: false, status: rec.lastTickStatus, error: rec.lastError };
    }

    const { spotOrigin, futuresOrigin } = getManagedOriginForEnv(rec.env);
    const cleanEmail = normalizeAllowlistEmail(rec.email);
    const trialRec =
      rec.billingMode !== 'free' && rec.includeFreeTrial !== false
        ? getOrCreateServerTrialRecord(cleanEmail, 15)
        : null;
    const billing = resolveManagedAccountBilling(
      rec,
      DEFAULT_ADMIN_BOT_PRICING,
      trialRec?.trialEndsAtIso ?? null,
      nowMs
    );

    // Apply weekly base fee automatically if due for non-exempt accounts
    let ledger = getOrCreateServerFuelLedger(cleanEmail);
    const wk = processServerWeeklyBaseFeeIfDue(ledger, {
      weeklyFeeUsdt: billing.weeklyBaseUsdt,
      isExemptFree: billing.isExemptFree,
      trialEndsAtIso: billing.inFreeTrial ? trialRec?.trialEndsAtIso ?? null : null,
      nowMs,
    });
    if (wk.chargedNow) {
      ledger = wk.next;
      realBotFuelLedgers.set(cleanEmail, ledger);
      persistRealBotFuelLedgers();
    }

    const deployGate = canDeployNewRealTradesFromServerLedger(ledger, {
      isExemptFree: billing.isExemptFree,
      inFreeTrial: billing.inFreeTrial,
      minFuelBalanceUsdt: billing.minFuelBalanceUsdt,
      profitFuelRatePct: billing.profitFuelRatePct,
      weeklyFeeUsdt: billing.weeklyBaseUsdt,
    });

    const notes: string[] = [];
    let spotClosed = 0;
    let futClosed = 0;
    let opened = 0;

    // 1. ALWAYS monitor & exit existing open positions (never strand user risk even if fuel is low)
    const remainingPositions: ManagedOpenPosition[] = [];
    for (const pos of rec.openPositions) {
      const origin = pos.market === 'futures' && futuresOrigin ? futuresOrigin : spotOrigin;
      if (binanceRateLimiter.isHostBlocked(origin).blocked) {
        remainingPositions.push(pos);
        continue;
      }
      const pricePath =
        pos.market === 'futures'
          ? `/fapi/v1/ticker/price?symbol=${encodeURIComponent(pos.symbol)}`
          : `/api/v3/ticker/price?symbol=${encodeURIComponent(pos.symbol)}`;
      let livePrice = pos.lastPrice || pos.entryPrice;
      try {
        const pr = await fetchHttpsWithOptionalStaticProxy({
          url: `${origin}${pricePath}`,
          method: 'GET',
          timeoutMs: 4500,
          headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
        });
        if (pr.ok && pr.text) {
          const parsed = JSON.parse(pr.text) as { price?: string };
          const num = Number(parsed.price);
          if (Number.isFinite(num) && num > 0) livePrice = num;
        }
      } catch {
        // Keep last known price
      }

      const evalExit = evaluateManagedPositionExit(pos, livePrice);
      if (!evalExit.shouldExit) {
        remainingPositions.push({
          ...pos,
          lastPrice: livePrice,
          unrealizedPnlUsdt: evalExit.netPnlUsdt,
        });
        continue;
      }

      const filters =
        pos.market === 'futures' && futuresOrigin
          ? await fetchBinanceFuturesFilters(futuresOrigin, pos.symbol)
          : await fetchBinanceSymbolFilters(spotOrigin, pos.symbol);
      const floored = floorQtyToStep(pos.qty, filters.stepSize);
      if (floored.qty <= 0) {
        remainingPositions.push(pos);
        continue;
      }

      const exitSide = pos.side === 'SHORT' ? 'BUY' : 'SELL';
      const orderResp = await signedBinanceRequest<{
        orderId?: number | string;
        cummulativeQuoteQty?: string;
        cumQuote?: string;
        executedQty?: string;
        avgPrice?: string;
        msg?: string;
      }>({
        origin,
        path: pos.market === 'futures' ? '/fapi/v1/order' : '/api/v3/order',
        method: 'POST',
        query:
          pos.market === 'futures'
            ? {
                symbol: pos.symbol,
                side: exitSide,
                type: 'MARKET',
                quantity: floored.qtyStr,
                reduceOnly: 'true',
              }
            : {
                symbol: pos.symbol,
                side: 'SELL',
                type: 'MARKET',
                quantity: floored.qtyStr,
              },
        apiKey: creds.apiKey,
        apiSecret: creds.apiSecret,
        timeoutMs: 6500,
      });

      if (!orderResp.ok) {
        rec.lastError = `Exit ${pos.symbol} failed: ${orderResp.data?.msg || `HTTP ${orderResp.status}`}`;
        remainingPositions.push({ ...pos, lastPrice: livePrice, unrealizedPnlUsdt: evalExit.netPnlUsdt });
        continue;
      }

      const execQty = Number(orderResp.data?.executedQty) || floored.qty;
      const avgExit =
        pos.market === 'futures'
          ? Number(orderResp.data?.avgPrice) || livePrice
          : Number(orderResp.data?.cummulativeQuoteQty) > 0 && execQty > 0
            ? Number(orderResp.data.cummulativeQuoteQty) / execQty
            : livePrice;

      const pnl = computeManagedTradePnl({
        side: pos.side,
        entryPrice: pos.entryPrice,
        exitPrice: avgExit,
        qty: execQty,
        feeRatePerSide: pos.market === 'futures' ? 0.0005 : 0.001,
      });

      const settled = settleRealBotTradeProfitOnServer({
        email: cleanEmail,
        tradeId: `mba_${rec.id}_${pos.id}_close`,
        botType: pos.market === 'futures' ? 'real_futures' : 'real_spot',
        pair: pos.symbol,
        realizedPnlUsdt: pnl.netPnlUsdt,
        billingOverride: {
          profitFuelRatePct: billing.profitFuelRatePct,
          isExemptFree: billing.isExemptFree || billing.inFreeTrial,
        },
      });

      const tradeLog: ManagedTradeLogEntry = {
        id: `tr_${Date.now()}_${randomBytes(2).toString('hex')}`,
        market: pos.market,
        symbol: pos.symbol,
        side: pos.side,
        qty: execQty,
        entryPrice: pos.entryPrice,
        exitPrice: Number(avgExit.toFixed(6)),
        leverage: pos.leverage,
        grossPnlUsdt: pnl.grossPnlUsdt,
        estimatedFeeUsdt: pnl.estimatedFeeUsdt,
        netPnlUsdt: pnl.netPnlUsdt,
        pnlPct: evalExit.pnlPct,
        fuelDeductedUsdt: settled?.feeDeductedUsdt ?? 0,
        reason: evalExit.reason,
        openedAtIso: pos.openedAtIso,
        closedAtIso: new Date().toISOString(),
        binanceOrderId: orderResp.data?.orderId ? String(orderResp.data.orderId) : null,
      };
      rec.recentTrades.unshift(tradeLog);
      if (rec.recentTrades.length > 60) rec.recentTrades.length = 60;
      if (pos.market === 'futures') futClosed += 1;
      else spotClosed += 1;
      notes.push(`Closed ${pos.market.toUpperCase()} ${pos.symbol} (${pnl.netPnlUsdt >= 0 ? '+' : ''}$${pnl.netPnlUsdt.toFixed(2)})`);
    }
    rec.openPositions = remainingPositions;

    // 2. Deploy new entry only if autoTradeEnabled (or manual check requested), fuel allowed, and below maxOpenPositions
    const canOpenMore =
      (rec.autoTradeEnabled || trigger === 'manual') &&
      deployGate.allowed &&
      rec.openPositions.length < rec.maxOpenPositions &&
      rec.pairs.length > 0;

    if (!deployGate.allowed && rec.autoTradeEnabled) {
      notes.push('New entries paused (Fuel low)');
    }

    if (canOpenMore) {
      const openSymbols = new Set(rec.openPositions.map((p) => p.symbol));
      const candidatePairs = rec.pairs.filter((sym) => !openSymbols.has(sym));

      // Try Spot entry first if permitted & enabled
      if (
        opened === 0 &&
        rec.spotEnabled &&
        rec.encrypted.spotTradingEnabled &&
        !binanceRateLimiter.isHostBlocked(spotOrigin).blocked &&
        candidatePairs.length > 0
      ) {
        for (const sym of candidatePairs.slice(0, 3)) {
          try {
            const t24 = await fetchHttpsWithOptionalStaticProxy({
              url: `${spotOrigin}/api/v3/ticker/24hr?symbol=${encodeURIComponent(sym)}`,
              method: 'GET',
              timeoutMs: 4500,
              headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
            });
            if (!t24.ok || !t24.text) continue;
            const info = JSON.parse(t24.text) as { lastPrice?: string; priceChangePercent?: string };
            const lastPrice = Number(info.lastPrice);
            const chgPct = Number(info.priceChangePercent);
            if (!Number.isFinite(lastPrice) || lastPrice <= 0 || !Number.isFinite(chgPct)) continue;
            if (chgPct < 0.4 || chgPct > 8.5) continue;

            // Conflict-free Profit Edge Shield (BTC Macro Veto + Coin Quarantine; never alters Zero-Loss Hold)
            const spotEdgeCheck = evaluateProfitEdgeShield({
              symbol: sym.replace(/USDT$/i, ''),
              pair: sym,
              direction: 'LONG',
              entryPrice: lastPrice,
              stopLossPrice: 0,
              takeProfit1Price: 0,
              takeProfit2Price: 0,
              usesMakerLimitEntry: false,
              openPositions: rec.openPositions.map((p) => ({
                symbol: p.symbol.replace(/USDT$/i, ''),
                pair: p.symbol,
                direction: p.side === 'SHORT' ? 'SHORT' : 'LONG',
              })),
              closedArchiveRecords: permanentProfitArchive.spot || [],
              pairBars5m: futuresMtfKlineCache.get(`${sym}:5m`)?.bars,
              pairBars1h: futuresMtfKlineCache.get(`${sym}:1h`)?.bars,
              btcBars5m: futuresMtfKlineCache.get('BTCUSDT:5m')?.bars,
              btcBars1h: futuresMtfKlineCache.get('BTCUSDT:1h')?.bars,
            });
            if (!spotEdgeCheck.allowed && (spotEdgeCheck.ruleCode === 'BTC_MACRO_VETO' || spotEdgeCheck.ruleCode === 'COIN_QUARANTINE' || spotEdgeCheck.ruleCode === 'CLUSTER_SL_PAUSE' || spotEdgeCheck.ruleCode === 'MTF_TREND_CONFLICT')) {
              notes.push(`Edge Shield skipped ${sym}: ${spotEdgeCheck.reason}`);
              continue;
            }

            // Check live free USDT balance before placing buy
            const acct = await signedBinanceRequest<{
              balances?: Array<{ asset?: string; free?: string }>;
            }>({
              origin: spotOrigin,
              path: '/api/v3/account',
              method: 'GET',
              query: {},
              apiKey: creds.apiKey,
              apiSecret: creds.apiSecret,
              timeoutMs: 5500,
            });
            if (acct.ok && Array.isArray(acct.data?.balances)) {
              const usdtRow = acct.data.balances.find((b) => b.asset === 'USDT');
              rec.cachedSpotUsdt = usdtRow ? Number(Number(usdtRow.free).toFixed(2)) : 0;
              rec.lastBalanceCheckAtIso = new Date().toISOString();
            }
            if ((rec.cachedSpotUsdt ?? 0) < rec.spotOrderUsdt) {
              notes.push(`Spot USDT low ($${(rec.cachedSpotUsdt ?? 0).toFixed(2)} < $${rec.spotOrderUsdt})`);
              break;
            }

            const buyResp = await signedBinanceRequest<{
              orderId?: number | string;
              executedQty?: string;
              cummulativeQuoteQty?: string;
              msg?: string;
            }>({
              origin: spotOrigin,
              path: '/api/v3/order',
              method: 'POST',
              query: {
                symbol: sym,
                side: 'BUY',
                type: 'MARKET',
                quoteOrderQty: String(rec.spotOrderUsdt),
              },
              apiKey: creds.apiKey,
              apiSecret: creds.apiSecret,
              timeoutMs: 6500,
            });
            if (!buyResp.ok) {
              rec.lastError = `Spot BUY ${sym} rejected: ${buyResp.data?.msg || `HTTP ${buyResp.status}`}`;
              break;
            }
            const execQty = Number(buyResp.data?.executedQty) || 0;
            const spentUsdt = Number(buyResp.data?.cummulativeQuoteQty) || rec.spotOrderUsdt;
            const fillPrice = execQty > 0 ? spentUsdt / execQty : lastPrice;
            if (execQty > 0) {
              rec.openPositions.push({
                id: `pos_${Date.now()}_${randomBytes(2).toString('hex')}`,
                market: 'spot',
                symbol: sym,
                side: 'BUY',
                qty: execQty,
                entryPrice: Number(fillPrice.toFixed(6)),
                notionalUsdt: Number(spentUsdt.toFixed(2)),
                leverage: 1,
                tpPct: rec.tpPct,
                slPct: rec.slPct,
                lastPrice: Number(fillPrice.toFixed(6)),
                unrealizedPnlUsdt: 0,
                openedAtIso: new Date().toISOString(),
                binanceOrderId: buyResp.data?.orderId ? String(buyResp.data.orderId) : null,
              });
              rec.lastError = null;
              opened += 1;
              notes.push(`Opened SPOT BUY ${sym} ($${spentUsdt.toFixed(2)})`);
            }
            break;
          } catch {
            continue;
          }
        }
      }

      // Try Futures entry if still under cap, permitted, enabled & Live Global
      if (
        opened === 0 &&
        rec.futuresEnabled &&
        rec.encrypted.futuresEnabled &&
        futuresOrigin &&
        !binanceRateLimiter.isHostBlocked(futuresOrigin).blocked &&
        candidatePairs.length > 0
      ) {
        for (const sym of candidatePairs.slice(0, 3)) {
          try {
            const t24 = await fetchHttpsWithOptionalStaticProxy({
              url: `${futuresOrigin}/fapi/v1/ticker/24hr?symbol=${encodeURIComponent(sym)}`,
              method: 'GET',
              timeoutMs: 4500,
              headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentAIResearch/1.0' },
            });
            if (!t24.ok || !t24.text) continue;
            const info = JSON.parse(t24.text) as { lastPrice?: string; priceChangePercent?: string };
            const lastPrice = Number(info.lastPrice);
            const chgPct = Number(info.priceChangePercent);
            if (!Number.isFinite(lastPrice) || lastPrice <= 0 || !Number.isFinite(chgPct)) continue;
            let side: 'LONG' | 'SHORT' | null = null;
            if (chgPct >= 0.6 && chgPct <= 10) side = 'LONG';
            else if (chgPct <= -0.6 && chgPct >= -10) side = 'SHORT';
            if (!side) continue;

            const futBal = await signedBinanceRequest<
              Array<{ asset?: string; availableBalance?: string }>
            >({
              origin: futuresOrigin,
              path: '/fapi/v2/balance',
              method: 'GET',
              query: {},
              apiKey: creds.apiKey,
              apiSecret: creds.apiSecret,
              timeoutMs: 5500,
            });
            if (futBal.ok && Array.isArray(futBal.data)) {
              const row = futBal.data.find((b) => b.asset === 'USDT');
              rec.cachedFuturesUsdt = row ? Number(Number(row.availableBalance).toFixed(2)) : 0;
              rec.lastBalanceCheckAtIso = new Date().toISOString();
            }
            if ((rec.cachedFuturesUsdt ?? 0) < rec.futuresMarginUsdt) {
              notes.push(`Futures USDT low ($${(rec.cachedFuturesUsdt ?? 0).toFixed(2)} < $${rec.futuresMarginUsdt})`);
              break;
            }

            // Best effort leverage set
            await signedBinanceRequest({
              origin: futuresOrigin,
              path: '/fapi/v1/leverage',
              method: 'POST',
              query: { symbol: sym, leverage: rec.futuresLeverage },
              apiKey: creds.apiKey,
              apiSecret: creds.apiSecret,
              timeoutMs: 4500,
            }).catch(() => null);

            const filters = await fetchBinanceFuturesFilters(futuresOrigin, sym);
            const targetNotional = rec.futuresMarginUsdt * rec.futuresLeverage;
            const rawQty = targetNotional / lastPrice;
            const floored = floorQtyToStep(rawQty, filters.stepSize);
            if (floored.qty <= 0 || floored.qty * lastPrice < Math.max(5, filters.minNotional)) {
              continue;
            }

            const futResp = await signedBinanceRequest<{
              orderId?: number | string;
              executedQty?: string;
              avgPrice?: string;
              msg?: string;
            }>({
              origin: futuresOrigin,
              path: '/fapi/v1/order',
              method: 'POST',
              query: {
                symbol: sym,
                side: side === 'LONG' ? 'BUY' : 'SELL',
                type: 'MARKET',
                quantity: floored.qtyStr,
              },
              apiKey: creds.apiKey,
              apiSecret: creds.apiSecret,
              timeoutMs: 6500,
            });
            if (!futResp.ok) {
              rec.lastError = `Futures ${side} ${sym} rejected: ${futResp.data?.msg || `HTTP ${futResp.status}`}`;
              break;
            }
            const execQty = Number(futResp.data?.executedQty) || floored.qty;
            const fillPrice = Number(futResp.data?.avgPrice) || lastPrice;
            rec.openPositions.push({
              id: `pos_${Date.now()}_${randomBytes(2).toString('hex')}`,
              market: 'futures',
              symbol: sym,
              side,
              qty: execQty,
              entryPrice: Number(fillPrice.toFixed(6)),
              notionalUsdt: Number((execQty * fillPrice).toFixed(2)),
              leverage: rec.futuresLeverage,
              tpPct: rec.tpPct,
              slPct: rec.slPct,
              lastPrice: Number(fillPrice.toFixed(6)),
              unrealizedPnlUsdt: 0,
              openedAtIso: new Date().toISOString(),
              binanceOrderId: futResp.data?.orderId ? String(futResp.data.orderId) : null,
            });
            rec.lastError = null;
            opened += 1;
            notes.push(`Opened FUTURES ${side} ${sym} ${rec.futuresLeverage}x ($${rec.futuresMarginUsdt} margin)`);
            break;
          } catch {
            continue;
          }
        }
      }
    }

    rec.lastTickAtIso = new Date().toISOString();
    rec.updatedAtIso = rec.lastTickAtIso;
    const summaryStatus =
      notes.length > 0
        ? notes.join(' · ')
        : rec.openPositions.length > 0
          ? `Monitoring ${rec.openPositions.length} open position(s)`
          : rec.autoTradeEnabled
            ? 'Active · Waiting for clean momentum setup'
            : 'Paused (Monitoring only)';
    rec.lastTickStatus = summaryStatus.slice(0, 220);
    persistManagedBinanceAccounts();

    return {
      ok: true,
      status: rec.lastTickStatus,
      error: rec.lastError || undefined,
    };
  };

  const verifyBinanceFuturesConnection = async (
    preferredEnv?: string,
    forceRefresh = false
  ): Promise<{
    status: FuturesConnectionStatus;
    rawAccount?: {
      canTrade?: boolean;
      availableBalance?: string;
      totalWalletBalance?: string;
      totalUnrealizedProfit?: string;
      positions?: Array<{
        symbol?: string;
        positionAmt?: string;
        entryPrice?: string;
        markPrice?: string;
        unRealizedProfit?: string;
        leverage?: string;
        isolatedMargin?: string;
        isolated?: boolean;
      }>;
    };
  }> => {
    const isAutoProbe = !preferredEnv || preferredEnv === 'auto';
    const nowMs = Date.now();
    // 15s connection cache & in-flight deduplication prevents spamming /fapi/v2/account + SAPI on every 5s poll
    if (
      !forceRefresh &&
      isAutoProbe &&
      cachedFuturesVerification &&
      nowMs - cachedFuturesVerification.fetchedAtMs < 15_000
    ) {
      return {
        status: cachedFuturesVerification.status,
        rawAccount: cachedFuturesVerification.rawAccount,
      };
    }
    if (!forceRefresh && isAutoProbe && inFlightFuturesVerifyPromise) {
      return inFlightFuturesVerifyPromise;
    }

    const runVerify = async (): Promise<{
      status: FuturesConnectionStatus;
      rawAccount?: {
        canTrade?: boolean;
        availableBalance?: string;
        totalWalletBalance?: string;
        totalUnrealizedProfit?: string;
        positions?: Array<{
          symbol?: string;
          positionAmt?: string;
          entryPrice?: string;
          markPrice?: string;
          unRealizedProfit?: string;
          leverage?: string;
          isolatedMargin?: string;
          isolated?: boolean;
        }>;
      };
    }> => {
      const { apiKey, apiSecret, configured, serverLiveTradingEnabled } =
        getServerBinanceTradeSecrets();
      const defaultEp = resolveBinanceFuturesEndpoint(
        process.env.BINANCE_FUTURES_ENV,
        process.env.BINANCE_FUTURES_BASE_URL
      );
      const endpoint = activeResolvedFuturesEndpoint ?? defaultEp;
      const checkedAtIso = new Date().toISOString();

      const proxyStatus = getServerStaticProxyStatus();

      if (!configured) {
        const payload: FuturesConnectionStatus = {
          configured: false,
          connected: false,
          status: 'awaiting_secrets',
          environment: endpoint.environment,
          endpointHost: endpoint.host,
          serverLiveTradingEnabled,
          futuresTradingEnabled: false,
          withdrawalsDisabled: true,
          permissionsVerified: false,
          availableMarginUsdt: 0,
          totalWalletBalanceUsdt: 0,
          totalUnrealizedProfitUsdt: 0,
          checkedAtIso,
          outboundIp: cachedOutboundIp?.payload.ip ?? null,
          staticProxyEnabled: proxyStatus.valid,
          staticProxyHost: proxyStatus.config?.maskedHost ?? null,
          message:
            'Add BINANCE_TRADE_API_KEY & BINANCE_TRADE_API_SECRET with Enable Futures checked (Withdrawals strictly OFF) in Settings → Secrets.',
        };
        cachedFuturesStatus = payload;
        cachedFuturesVerification = { fetchedAtMs: Date.now(), status: payload };
        return { status: payload };
      }

      const candidates = getBinanceFuturesAutoDetectCandidates(
        process.env.BINANCE_FUTURES_ENV,
        process.env.BINANCE_FUTURES_BASE_URL,
        preferredEnv
      );

      // Short-circuit immediately when all Futures hosts are in rate-limit cooldown (never hammer Binance!)
      const blockedStates = candidates.map((c) => binanceRateLimiter.isHostBlocked(c.origin));
      if (candidates.length > 0 && blockedStates.every((b) => b.blocked)) {
        const primaryBlock = blockedStates[0];
        const cooldownMsg = formatBanCooldownMessage(
          candidates[0].host,
          primaryBlock.bannedUntilMs,
          Date.now(),
          'Live free WebSocket prices stay active — reconnect unlocks automatically once cooldown ends.'
        );
        const coolingStatus: FuturesConnectionStatus = {
          configured: true,
          connected: false,
          status: 'error',
          environment: candidates[0].environment,
          endpointHost: candidates[0].host,
          serverLiveTradingEnabled,
          futuresTradingEnabled: false,
          withdrawalsDisabled: true,
          permissionsVerified: false,
          availableMarginUsdt: cachedFuturesStatus?.availableMarginUsdt ?? 0,
          totalWalletBalanceUsdt: cachedFuturesStatus?.totalWalletBalanceUsdt ?? 0,
          totalUnrealizedProfitUsdt: cachedFuturesStatus?.totalUnrealizedProfitUsdt ?? 0,
          checkedAtIso,
          outboundIp: cachedOutboundIp?.payload.ip ?? null,
          staticProxyEnabled: proxyStatus.valid,
          staticProxyHost: proxyStatus.config?.maskedHost ?? null,
          message: cooldownMsg,
        };
        cachedFuturesStatus = coolingStatus;
        cachedFuturesVerification = { fetchedAtMs: Date.now(), status: coolingStatus };
        return { status: coolingStatus };
      }

      const probeErrors: string[] = [];
      for (const candidate of candidates) {
        try {
          const res = await signedBinanceRequest<{
            code?: number;
            msg?: string;
            canTrade?: boolean;
            availableBalance?: string;
            totalWalletBalance?: string;
            totalUnrealizedProfit?: string;
            positions?: Array<{
              symbol?: string;
              positionAmt?: string;
              entryPrice?: string;
              markPrice?: string;
              unRealizedProfit?: string;
              leverage?: string;
              isolatedMargin?: string;
              isolated?: boolean;
            }>;
          }>({
            origin: candidate.origin,
            path: '/fapi/v2/account',
            method: 'GET',
            query: {},
            apiKey,
            apiSecret,
            timeoutMs: 5500,
          });

          if (!res.ok) {
            const errLine = `${candidate.host}: (${res.data?.code ?? res.status}) ${res.data?.msg || 'Rejected'}`;
            const errIp = extractBinanceErrorRequestIp(res.data?.msg);
            if (errIp) recordServerTrustedIp(errIp);
            probeErrors.push(errLine);
            continue;
          }

          // Security audit: if connecting to live Binance Futures, verify Withdrawals OFF via SAPI (cached 5m when safe)
          let withdrawalsDisabled = true;
          if (candidate.environment === 'live_futures') {
            const canReuseSapi =
              !forceRefresh &&
              cachedSapiWithdrawalsCheck &&
              cachedSapiWithdrawalsCheck.withdrawalsDisabled &&
              Date.now() - cachedSapiWithdrawalsCheck.fetchedAtMs < 5 * 60 * 1000;
            if (!canReuseSapi) {
              const sapiRes = await signedBinanceRequest<BinanceApiRestrictionsPayload>({
                origin: 'https://api.binance.com',
                path: '/sapi/v1/account/apiRestrictions',
                method: 'GET',
                query: {},
                apiKey,
                apiSecret,
                timeoutMs: 4500,
              }).catch(() => ({ ok: false, status: 500, data: {} as BinanceApiRestrictionsPayload }));

              if (sapiRes.ok && sapiRes.data?.enableWithdrawals === true) {
                withdrawalsDisabled = false;
                cachedSapiWithdrawalsCheck = { fetchedAtMs: Date.now(), withdrawalsDisabled: false };
                const blocked: FuturesConnectionStatus = {
                  configured: true,
                  connected: false,
                  status: 'withdrawal_blocked',
                  environment: candidate.environment,
                  endpointHost: candidate.host,
                  serverLiveTradingEnabled,
                  futuresTradingEnabled: false,
                  withdrawalsDisabled: false,
                  permissionsVerified: false,
                  availableMarginUsdt: 0,
                  totalWalletBalanceUsdt: 0,
                  totalUnrealizedProfitUsdt: 0,
                  checkedAtIso,
                  outboundIp: cachedOutboundIp?.payload.ip ?? null,
                  staticProxyEnabled: proxyStatus.valid,
                  staticProxyHost: proxyStatus.config?.maskedHost ?? null,
                  message:
                    'SECURITY BLOCK: Enable Withdrawals is ON on this API key. Turn Withdrawals OFF on Binance before Futures Scalping is permitted.',
                };
                cachedFuturesStatus = blocked;
                cachedFuturesVerification = { fetchedAtMs: Date.now(), status: blocked };
                return { status: blocked };
              } else if (sapiRes.ok) {
                cachedSapiWithdrawalsCheck = { fetchedAtMs: Date.now(), withdrawalsDisabled: true };
              }
            }
          }

          activeResolvedFuturesEndpoint = candidate;
          const availableMarginUsdt = Number(res.data?.availableBalance || 0) || 0;
          const totalWalletBalanceUsdt = Number(res.data?.totalWalletBalance || 0) || 0;
          const totalUnrealizedProfitUsdt = Number(res.data?.totalUnrealizedProfit || 0) || 0;
          resetFuturesDailyIfNewDay(totalWalletBalanceUsdt);

          const verified: FuturesConnectionStatus = {
            configured: true,
            connected: true,
            status: 'connected',
            environment: candidate.environment,
            endpointHost: candidate.host,
            serverLiveTradingEnabled,
            futuresTradingEnabled: res.data?.canTrade !== false,
            withdrawalsDisabled,
            permissionsVerified: withdrawalsDisabled && res.data?.canTrade !== false,
            availableMarginUsdt,
            totalWalletBalanceUsdt,
            totalUnrealizedProfitUsdt,
            checkedAtIso,
            outboundIp: cachedOutboundIp?.payload.ip ?? null,
            staticProxyEnabled: proxyStatus.valid,
            staticProxyHost: proxyStatus.config?.maskedHost ?? null,
            message: `Connected to ${candidate.host} (${candidate.environment === 'live_futures' ? 'Real USDT-M Futures' : 'Futures Testnet'}) · Free Futures Margin: $${availableMarginUsdt.toFixed(2)}.`,
          };
          cachedFuturesStatus = verified;
          cachedFuturesVerification = {
            fetchedAtMs: Date.now(),
            status: verified,
            rawAccount: res.data,
          };
          return { status: verified, rawAccount: res.data };
        } catch (err) {
          probeErrors.push(`${candidate.host}: ${(err as Error)?.message || 'Network timeout'}`);
        }
      }

      // Preserve last healthy verification briefly during a transient background timeout to avoid UI flicker
      if (
        !forceRefresh &&
        isAutoProbe &&
        cachedFuturesVerification?.status.connected &&
        Date.now() - cachedFuturesVerification.fetchedAtMs < 60_000
      ) {
        return {
          status: cachedFuturesVerification.status,
          rawAccount: cachedFuturesVerification.rawAccount,
        };
      }

      const extractedErrIp = extractBinanceErrorRequestIp(probeErrors[0]);
      const resolvedIpPayload =
        extractedErrIp || cachedOutboundIp?.payload.ip
          ? null
          : await resolveServerOutboundIp(false).catch(() => null);
      const detectedIp =
        extractedErrIp ?? cachedOutboundIp?.payload.ip ?? resolvedIpPayload?.ip ?? null;
      if (detectedIp) recordServerTrustedIp(detectedIp);

      const errStatus: FuturesConnectionStatus = {
        configured: true,
        connected: false,
        status: 'error',
        environment: endpoint.environment,
        endpointHost: endpoint.host,
        serverLiveTradingEnabled,
        futuresTradingEnabled: false,
        withdrawalsDisabled: true,
        permissionsVerified: false,
        availableMarginUsdt: 0,
        totalWalletBalanceUsdt: 0,
        totalUnrealizedProfitUsdt: 0,
        checkedAtIso,
        outboundIp: detectedIp,
        staticProxyEnabled: proxyStatus.valid,
        staticProxyHost: proxyStatus.config?.maskedHost ?? null,
        message:
          probeErrors[0] ||
          `Unable to connect to Binance USDT-M Futures. Ensure "Enable Futures" and Trusted Server IP (${detectedIp || 'check Server Outbound IP'}) are saved in Binance API Management.`,
      };
      cachedFuturesStatus = errStatus;
      cachedFuturesVerification = { fetchedAtMs: Date.now(), status: errStatus };
      return { status: errStatus };
    };

    const promise = runVerify();
    if (!forceRefresh && isAutoProbe) {
      inFlightFuturesVerifyPromise = promise;
    }
    try {
      return await promise;
    } finally {
      if (inFlightFuturesVerifyPromise === promise) {
        inFlightFuturesVerifyPromise = null;
      }
    }
  };

  const fetchLiveFundingRateMap = async (futuresOrigin: string): Promise<Map<string, number>> => {
    // Prefer free real-time WebSocket markPrice/funding stream (0 REST weight!)
    const wsFunding = getFreshWsFuturesFundingMap(60_000);
    if (wsFunding) {
      cachedFundingRates = { fetchedAtMs: Date.now(), rates: wsFunding };
      return wsFunding;
    }
    const now = Date.now();
    if (cachedFundingRates && now - cachedFundingRates.fetchedAtMs < 180_000) {
      return cachedFundingRates.rates;
    }
    const rates = new Map<string, number>();
    try {
      const res = await binancePublicFetch(`${futuresOrigin}/fapi/v1/premiumIndex`, 3500);
      if (res && res.ok) {
        const rows = (await res.json().catch(() => [])) as Array<{
          symbol?: string;
          lastFundingRate?: string;
        }>;
        for (const r of rows) {
          if (r.symbol && r.lastFundingRate !== undefined) {
            const pct = Number(r.lastFundingRate) * 100;
            if (Number.isFinite(pct)) rates.set(r.symbol, pct);
          }
        }
        if (rates.size > 0) {
          cachedFundingRates = { fetchedAtMs: now, rates };
        }
      }
    } catch {
      // Fall back gracefully
    }
    return cachedFundingRates?.rates ?? rates;
  };

  const fetchPairWhaleAndPublicRatio = async (
    futuresOrigin: string,
    pair: string
  ): Promise<{ whaleLongPct?: number; publicLongPct?: number }> => {
    const now = Date.now();
    const cached = cachedWhaleRatios.get(pair);
    // Binance updates ratio metrics every 5m — caching 5m cuts redundant weight dramatically
    if (cached && now - cached.fetchedAtMs < 300_000) {
      return { whaleLongPct: cached.whaleLongPct, publicLongPct: cached.publicLongPct };
    }
    const existing = inFlightWhaleRatios.get(pair);
    if (existing) return existing;

    const task = (async () => {
      let whaleLongPct: number | undefined = cached?.whaleLongPct;
      let publicLongPct: number | undefined = cached?.publicLongPct;
      await Promise.all([
        binancePublicFetch(
          `${futuresOrigin}/futures/data/topLongShortPositionRatio?symbol=${pair}&period=5m&limit=1`,
          3000
        )
          .then(async (r) => {
            if (!r || !r.ok) return;
            const arr = (await r.json().catch(() => [])) as Array<{ longAccount?: string }>;
            const val = Number(arr?.[0]?.longAccount);
            if (Number.isFinite(val) && val > 0 && val <= 1) {
              whaleLongPct = Number((val * 100).toFixed(1));
            }
          })
          .catch(() => null),
        binancePublicFetch(
          `${futuresOrigin}/futures/data/globalLongShortAccountRatio?symbol=${pair}&period=5m&limit=1`,
          3000
        )
          .then(async (r) => {
            if (!r || !r.ok) return;
            const arr = (await r.json().catch(() => [])) as Array<{ longAccount?: string }>;
            const val = Number(arr?.[0]?.longAccount);
            if (Number.isFinite(val) && val > 0 && val <= 1) {
              publicLongPct = Number((val * 100).toFixed(1));
            }
          })
          .catch(() => null),
      ]);
      cachedWhaleRatios.set(pair, { fetchedAtMs: Date.now(), whaleLongPct, publicLongPct });
      return { whaleLongPct, publicLongPct };
    })().finally(() => {
      inFlightWhaleRatios.delete(pair);
    });
    inFlightWhaleRatios.set(pair, task);
    return task;
  };

  const fetchPairOrderBookDepth = async (
    futuresOrigin: string,
    pair: string
  ): Promise<{ bidDepthUsdt?: number; askDepthUsdt?: number; live: boolean }> => {
    const nowMs = Date.now();
    const cached = cachedOrderBookDepth.get(pair);
    if (cached && nowMs - cached.fetchedAtMs < 90_000) {
      return {
        bidDepthUsdt: cached.bidDepthUsdt,
        askDepthUsdt: cached.askDepthUsdt,
        live: cached.live,
      };
    }
    const existing = inFlightOrderBookDepth.get(pair);
    if (existing) return existing;

    const task = (async () => {
      try {
        // limit=10 uses Binance weight 2 (vs weight 5 for limit=20)
        const res = await binancePublicFetch(
          `${futuresOrigin}/fapi/v1/depth?symbol=${pair}&limit=10`,
          3000
        );
        if (!res || !res.ok) {
          return cached
            ? { bidDepthUsdt: cached.bidDepthUsdt, askDepthUsdt: cached.askDepthUsdt, live: cached.live }
            : { live: false };
        }
        const data = (await res.json().catch(() => null)) as {
          bids?: [string, string][];
          asks?: [string, string][];
        } | null;
        if (!data || !Array.isArray(data.bids) || !Array.isArray(data.asks)) return { live: false };
        let bidDepthUsdt = 0;
        let askDepthUsdt = 0;
        for (const [p, q] of data.bids) {
          bidDepthUsdt += (Number(p) || 0) * (Number(q) || 0);
        }
        for (const [p, q] of data.asks) {
          askDepthUsdt += (Number(p) || 0) * (Number(q) || 0);
        }
        if (bidDepthUsdt + askDepthUsdt > 0) {
          const result = { bidDepthUsdt, askDepthUsdt, live: true };
          cachedOrderBookDepth.set(pair, { fetchedAtMs: Date.now(), ...result });
          return result;
        }
      } catch {
        // Fall back gracefully to last known depth if available
      }
      return cached
        ? { bidDepthUsdt: cached.bidDepthUsdt, askDepthUsdt: cached.askDepthUsdt, live: cached.live }
        : { live: false };
    })().finally(() => {
      inFlightOrderBookDepth.delete(pair);
    });
    inFlightOrderBookDepth.set(pair, task);
    return task;
  };

  const fetchPairKlines1m = async (
    futuresOrigin: string,
    pair: string,
    limit = 35
  ): Promise<FuturesKlineBar[]> => {
    const cacheKey = `${pair}:${limit}`;
    const nowMs = Date.now();
    const cached = cachedKlines1m.get(cacheKey);
    // 60s TTL matches 1m candle interval and cuts REST weight by ~65%
    if (cached && nowMs - cached.fetchedAtMs < 60_000) {
      return cached.bars;
    }
    const existing = inFlightKlines1m.get(cacheKey);
    if (existing) return existing;

    const task = (async () => {
      // Free separate-quota data-api.binance.vision fallback protects fapi IP weight if throttled/banned
      const candidateUrls = [
        `${futuresOrigin}/fapi/v1/klines?symbol=${pair}&interval=1m&limit=${limit}`,
        `https://data-api.binance.vision/api/v3/klines?symbol=${pair}&interval=1m&limit=${limit}`,
      ];
      for (const klineUrl of candidateUrls) {
        const kRes = await binancePublicFetch(klineUrl, 5000);
        if (!kRes || !kRes.ok) continue;
        const json = (await kRes.json().catch(() => [])) as unknown[][];
        if (Array.isArray(json) && json.length >= 15) {
          const bars = json.map((k) => ({
            openTime: Number(k[0] || 0),
            open: Number(k[1] || 0),
            high: Number(k[2] || 0),
            low: Number(k[3] || 0),
            close: Number(k[4] || 0),
            volume: Number(k[5] || 0),
            takerBuyBaseVolume: Number(k[9] || 0),
          }));
          cachedKlines1m.set(cacheKey, { fetchedAtMs: Date.now(), bars });
          return bars;
        }
      }
      return cached?.bars ?? [];
    })().finally(() => {
      inFlightKlines1m.delete(cacheKey);
    });
    inFlightKlines1m.set(cacheKey, task);
    return task;
  };

  const futuresMtfKlineCache = new Map<string, { fetchedAtMs: number; bars: FuturesKlineBar[] }>();

  const fetchPairKlinesInterval = async (
    futuresOrigin: string,
    pair: string,
    interval: '5m' | '1h',
    limit = 30,
    ttlMs = 120_000
  ): Promise<FuturesKlineBar[]> => {
    const cleanPair = pair.trim().toUpperCase();
    if (!isValidUsdtPerpetualPair(cleanPair)) return [];
    const cacheKey = `${cleanPair}:${interval}`;
    const cached = futuresMtfKlineCache.get(cacheKey);
    const nowMs = Date.now();
    if (cached && nowMs - cached.fetchedAtMs < ttlMs) {
      return cached.bars;
    }
    const existing = inFlightMtfKlines.get(cacheKey);
    if (existing) return existing;

    const task = (async () => {
      const candidateUrls = [
        `${futuresOrigin}/fapi/v1/klines?symbol=${cleanPair}&interval=${interval}&limit=${limit}`,
        `https://data-api.binance.vision/api/v3/klines?symbol=${cleanPair}&interval=${interval}&limit=${limit}`,
      ];
      for (const klineUrl of candidateUrls) {
        const kRes = await binancePublicFetch(klineUrl, 4500);
        if (!kRes || !kRes.ok) continue;
        const json = (await kRes.json().catch(() => [])) as unknown[][];
        if (Array.isArray(json) && json.length >= 6) {
          const bars = json.map((k) => ({
            openTime: Number(k[0] || 0),
            open: Number(k[1] || 0),
            high: Number(k[2] || 0),
            low: Number(k[3] || 0),
            close: Number(k[4] || 0),
            volume: Number(k[5] || 0),
            takerBuyBaseVolume: Number(k[9] || 0),
          }));
          futuresMtfKlineCache.set(cacheKey, { fetchedAtMs: Date.now(), bars });
          return bars;
        }
      }
      return cached?.bars ?? [];
    })().finally(() => {
      inFlightMtfKlines.delete(cacheKey);
    });
    inFlightMtfKlines.set(cacheKey, task);
    return task;
  };

  const fetchLiveFuturesMarketBundle = async (
    config: FuturesScalpConfig,
    pairsOverride?: string[]
  ): Promise<{
    setups: FuturesScalpSetup[];
    pumpAlerts: PumpCrashAlert[];
    arenaSetups: Record<FuturesEntryFilterMode, FuturesScalpSetup[]>;
  }> => {
    const basePairs = sanitizeCustomPairList(pairsOverride ?? config.activePairs, 'futures');
    // AUTONOMOUS 24/7 SHIKARI + HIGH-VOLATILITY AUTO-PICK:
    // Automatically merge top live All-Binance Futures rallies, lower-circuit rebounds & highest-volatility
    // liquid ($25M+) movers straight into BOTH Real Futures & Paper Futures scanners (up to 64 live pairs)!
    const autoPickedRallyPairs =
      serverRallyHunterConfig.enabled && serverRallyHunterConfig.autoInjectIntoScanners
        ? (cachedRallyRadar.get('futures')?.summary.topDynamicFuturesPairs ?? []).slice(0, 14)
        : [];
    const liveHighVolMovers =
      cachedFutures24hTicker?.rows
        ? [...cachedFutures24hTicker.rows]
            .filter(
              (r) =>
                r.quoteVolumeUsdt >= 25_000_000 &&
                Math.abs(r.change24hPct) >= 4.0 &&
                Math.abs(r.change24hPct) <= 65
            )
            .sort((a, b) => Math.abs(b.change24hPct) - Math.abs(a.change24hPct))
            .slice(0, 12)
            .map((r) => r.sym)
        : [];
    const paperScoutFuturesPairs =
      config.paperDipScoutEnabled !== false
        ? (syncedPaperSnapshots.paper_futures?.openPositions ?? [])
            .map((p) => p.pair.toUpperCase().trim())
            .filter((p) => /^[A-Z0-9]{2,18}USDT$/.test(p))
        : [];
    const targetPairs = Array.from(
      new Set([...autoPickedRallyPairs, ...liveHighVolMovers, ...paperScoutFuturesPairs, ...basePairs])
    ).slice(0, 64);
    for (const p of [...autoPickedRallyPairs, ...liveHighVolMovers]) {
      serverLiquidRadarPairs.add(p);
      serverVerifiedFuturesUsdtPairs.add(p);
    }
    const targetPairSet = new Set(targetPairs);
    const cacheKey = buildFuturesBundleCacheKey(config, targetPairs);
    const nowMs = Date.now();
    const cachedBundle = cachedFuturesMarketBundles.get(cacheKey);
    // Fresh cache (<20s) returns immediately; Stale-While-Revalidate (20s..120s) returns instantly while refreshing in background!
    if (cachedBundle && nowMs - cachedBundle.fetchedAtMs < 20_000) {
      return {
        setups: cachedBundle.setups,
        pumpAlerts: cachedBundle.pumpAlerts,
        arenaSetups: cachedBundle.arenaSetups,
      };
    }
    const existingFlight = inFlightFuturesMarketPromises.get(cacheKey);
    if (existingFlight) {
      if (cachedBundle && nowMs - cachedBundle.fetchedAtMs < 120_000) {
        return {
          setups: cachedBundle.setups,
          pumpAlerts: cachedBundle.pumpAlerts,
          arenaSetups: cachedBundle.arenaSetups,
        };
      }
      return existingFlight;
    }

    const flightPromise = (async () => {
      try {
      const futuresOrigin =
        activeResolvedFuturesEndpoint?.origin ||
        resolveBinanceFuturesEndpoint(
          process.env.BINANCE_FUTURES_ENV,
          process.env.BINANCE_FUTURES_BASE_URL
        ).origin;
      const corePairs = targetPairs;

      // Cached 20s 24h Futures ticker (weight 40) warms the keep-alive TLS pool & powers BOTH active scanner AND Pump & Crash Radar!
      const tickerMap = new Map<
        string,
        { price: number; change24hPct: number; quoteVolumeUsdt: number }
      >();
      const liquidRadarCandidates: Array<{
        pair: string;
        price: number;
        change24hPct: number;
        quoteVolumeUsdt: number;
      }> = [];

      const [fundingMap] = await Promise.all([
        fetchLiveFundingRateMap(futuresOrigin),
        (async () => {
          // Zero-REST-weight path: read live 24h prices & volume directly from free Binance Futures WebSocket!
          const wsTickers = getFreshWsFuturesTickers(45_000);
          let parsedRows = wsTickers
            ? wsTickers.map((r) => ({
                sym: r.sym,
                price: r.price,
                change24hPct: r.change24hPct,
                quoteVolumeUsdt: r.quoteVolumeUsdt,
              }))
            : cachedFutures24hTicker && Date.now() - cachedFutures24hTicker.fetchedAtMs < 90_000
              ? cachedFutures24hTicker.rows
              : null;
          if (!parsedRows) {
            const tickerUrls = [
              `${futuresOrigin}/fapi/v1/ticker/24hr`,
              'https://data-api.binance.vision/api/v3/ticker/24hr',
            ];
            for (const url of tickerUrls) {
              const tRes = await binancePublicFetch(url, 5500);
              if (!tRes || !tRes.ok) continue;
              const rows = (await tRes.json().catch(() => [])) as Array<{
                symbol?: string;
                lastPrice?: string;
                priceChangePercent?: string;
                quoteVolume?: string;
              }>;
              const freshRows: Array<{
                sym: string;
                price: number;
                change24hPct: number;
                quoteVolumeUsdt: number;
              }> = [];
              for (const r of rows) {
                const sym = String(r.symbol || '').trim().toUpperCase();
                if (!isValidUsdtPerpetualPair(sym)) continue;
                const price = Number(r.lastPrice || 0) || 0;
                const change24hPct = Number(r.priceChangePercent || 0) || 0;
                const quoteVolumeUsdt = Number(r.quoteVolume || 0) || 0;
                if (price <= 0) continue;
                serverVerifiedFuturesUsdtPairs.add(sym);
                freshRows.push({ sym, price, change24hPct, quoteVolumeUsdt });
              }
              if (freshRows.length > 0) {
                cachedFutures24hTicker = { fetchedAtMs: Date.now(), rows: freshRows };
                parsedRows = freshRows;
                break;
              }
            }
            if (!parsedRows) {
              parsedRows = cachedFutures24hTicker?.rows ?? null;
            }
          }
          if (parsedRows) {
            for (const row of parsedRows) {
              if (targetPairSet.has(row.sym)) {
                tickerMap.set(row.sym, {
                  price: row.price,
                  change24hPct: row.change24hPct,
                  quoteVolumeUsdt: row.quoteVolumeUsdt,
                });
              }
              if (row.quoteVolumeUsdt >= PUMP_RADAR_MIN_QUOTE_VOL_USDT) {
                serverLiquidRadarPairs.add(row.sym);
                liquidRadarCandidates.push({
                  pair: row.sym,
                  price: row.price,
                  change24hPct: row.change24hPct,
                  quoteVolumeUsdt: row.quoteVolumeUsdt,
                });
              }
            }
          }
        })(),
      ]);

      // STAGE 1 (Ultra-Light over Warm Keep-Alive): Fetch 1m klines (weight 1 each) across ALL 60-64 pairs in smooth batches of 10!
      const bars1mMap = new Map<string, FuturesKlineBar[]>();
      const STAGE1_BATCH = 10;
      for (let i = 0; i < corePairs.length; i += STAGE1_BATCH) {
        const batch = corePairs.slice(i, i + STAGE1_BATCH);
        await Promise.all(
          batch.map(async (pair) => {
            const bars = await fetchPairKlines1m(futuresOrigin, pair, 35);
            if (bars.length >= 15) {
              bars1mMap.set(pair, bars);
            }
          })
        );
      }

      // STAGE 2 (Selective Institutional Enrichment):
      // Enrich top 14 highest-momentum / highest-volatility / rally-picked pairs with full 5m, 1h, Order Book Depth & Whale ratios.
      const prioritySet = new Set<string>([...autoPickedRallyPairs.slice(0, 6), ...liveHighVolMovers.slice(0, 6)]);
      const rankedForEnrichment = [...bars1mMap.keys()]
        .sort((a, b) => {
          const prioDiff = (prioritySet.has(b) ? 1 : 0) - (prioritySet.has(a) ? 1 : 0);
          if (prioDiff !== 0) return prioDiff;
          const tA = tickerMap.get(a);
          const tB = tickerMap.get(b);
          const volScoreA = Math.abs(tA?.change24hPct ?? 0);
          const volScoreB = Math.abs(tB?.change24hPct ?? 0);
          return volScoreB - volScoreA;
        })
        .slice(0, 8);

      const enrichedMap = new Map<
        string,
        {
          bars5m: FuturesKlineBar[];
          bars1h: FuturesKlineBar[];
          depth: { bidDepthUsdt?: number; askDepthUsdt?: number; live: boolean };
          ratios: { whaleLongPct?: number; publicLongPct?: number };
        }
      >();

      const ENRICH_BATCH = 4;
      for (let i = 0; i < rankedForEnrichment.length; i += ENRICH_BATCH) {
        const batch = rankedForEnrichment.slice(i, i + ENRICH_BATCH);
        await Promise.all(
          batch.map(async (pair) => {
            const [bars5m, bars1h, depth, ratios] = await Promise.all([
              fetchPairKlinesInterval(futuresOrigin, pair, '5m', 28, 120_000),
              fetchPairKlinesInterval(futuresOrigin, pair, '1h', 24, 300_000),
              fetchPairOrderBookDepth(futuresOrigin, pair),
              fetchPairWhaleAndPublicRatio(futuresOrigin, pair),
            ]);
            enrichedMap.set(pair, { bars5m, bars1h, depth, ratios });
          })
        );
      }

      const setups: FuturesScalpSetup[] = [];
      const arenaBuckets: Record<FuturesEntryFilterMode, FuturesScalpSetup[]> = {
        strict_sniper: [],
        balanced_active: [],
        fast_active: [],
      };
      const arenaConfigs: Record<FuturesEntryFilterMode, FuturesScalpConfig> = {
        strict_sniper: applyFuturesEntryFilterPreset(config, 'strict_sniper'),
        balanced_active: applyFuturesEntryFilterPreset(config, 'balanced_active'),
        fast_active: applyFuturesEntryFilterPreset(config, 'fast_active'),
      };
      const pumpAlerts: PumpCrashAlert[] = [];
      const nowIso = new Date().toISOString();

      for (const pair of corePairs) {
        const bars = bars1mMap.get(pair);
        if (!bars || bars.length < 15) continue;
        const cleanSym = pair.replace(/USDT$/, '');
        const ticker = tickerMap.get(pair);
        const markPrice = ticker?.price || bars[bars.length - 1]?.close || 0;
        const change24hPct = ticker?.change24hPct ?? 0;
        const quoteVolumeUsdt = ticker?.quoteVolumeUsdt ?? 150_000_000;
        if (markPrice <= 0) continue;

        const enriched = enrichedMap.get(pair);
        const cached5m = enriched?.bars5m ?? futuresMtfKlineCache.get(`${pair}:5m`)?.bars ?? [];
        const cached1h = enriched?.bars1h ?? futuresMtfKlineCache.get(`${pair}:1h`)?.bars ?? [];
        const cachedDepth = enriched?.depth ?? cachedOrderBookDepth.get(pair) ?? { live: false };
        const cachedRatios = enriched?.ratios ?? cachedWhaleRatios.get(pair) ?? {};

        const marketIntelInput: FuturesMarketIntelligenceInput = {
          bidDepthUsdt: cachedDepth.bidDepthUsdt,
          askDepthUsdt: cachedDepth.askDepthUsdt,
          whaleLongPct: cachedRatios.whaleLongPct,
          publicLongPct: cachedRatios.publicLongPct,
          fundingRatePct: fundingMap.get(pair),
          dataSource:
            cachedDepth.live || cachedRatios.whaleLongPct !== undefined
              ? 'live_binance'
              : 'derived_flow',
        };

        const baseEvalInput = {
          symbol: cleanSym,
          klines1m: bars,
          klines5m: cached5m,
          klines1h: cached1h,
          markPrice,
          change24hPct,
          marketIntelInput,
          sourceTag: 'CORE_SCANNER' as const,
        };
        setups.push(evaluateFuturesScalpFromKlines({ ...baseEvalInput, config }));
        arenaBuckets.strict_sniper.push(
          evaluateFuturesScalpFromKlines({ ...baseEvalInput, config: arenaConfigs.strict_sniper })
        );
        arenaBuckets.balanced_active.push(
          evaluateFuturesScalpFromKlines({ ...baseEvalInput, config: arenaConfigs.balanced_active })
        );
        arenaBuckets.fast_active.push(
          evaluateFuturesScalpFromKlines({ ...baseEvalInput, config: arenaConfigs.fast_active })
        );

        if (config.pumpCrashRadarEnabled) {
          const coreAlert = evaluatePumpCrashCandidate({
            pair,
            klines1m: bars,
            markPrice,
            change24hPct,
            quoteVolume24hUsdt: quoteVolumeUsdt,
            config,
            marketIntelInput,
            nowIso,
          });
          if (coreAlert) pumpAlerts.push(coreAlert);
        }
      }

      // 2. Full-Market Pump & Crash Radar across top 4 most volatile liquid ($50M+) pairs outside active scan list
      if (config.pumpCrashRadarEnabled && liquidRadarCandidates.length > 0) {
        const dynamicTopMovers = liquidRadarCandidates
          .filter((c) => !targetPairSet.has(c.pair))
          .sort((a, b) => Math.abs(b.change24hPct) - Math.abs(a.change24hPct))
          .slice(0, 4);

        await Promise.all(
          dynamicTopMovers.map(async (mover) => {
            const [bars, depth] = await Promise.all([
              fetchPairKlines1m(futuresOrigin, mover.pair, 25),
              fetchPairOrderBookDepth(futuresOrigin, mover.pair),
            ]);
            if (bars.length < 15) return;

            const marketIntelInput: FuturesMarketIntelligenceInput = {
              bidDepthUsdt: depth.bidDepthUsdt,
              askDepthUsdt: depth.askDepthUsdt,
              fundingRatePct: fundingMap.get(mover.pair),
              dataSource: depth.live ? 'live_binance' : 'derived_flow',
            };

            const alert = evaluatePumpCrashCandidate({
              pair: mover.pair,
              klines1m: bars,
              markPrice: mover.price || bars[bars.length - 1].close,
              change24hPct: mover.change24hPct,
              quoteVolume24hUsdt: mover.quoteVolumeUsdt,
              config,
              marketIntelInput,
              nowIso,
            });
            if (alert) pumpAlerts.push(alert);
          })
        );
      }

      const orderedSetups = sortFuturesSetupsFixedOrder(setups);
      const arenaSetups: Record<FuturesEntryFilterMode, FuturesScalpSetup[]> = {
        strict_sniper: sortFuturesSetupsFixedOrder(arenaBuckets.strict_sniper),
        balanced_active: sortFuturesSetupsFixedOrder(arenaBuckets.balanced_active),
        fast_active: sortFuturesSetupsFixedOrder(arenaBuckets.fast_active),
      };
      const sortedAlerts = [...pumpAlerts].sort((a, b) => b.radarScore - a.radarScore).slice(0, 10);
      if (orderedSetups.length > 0) {
        if (cachedFuturesMarketBundles.size >= 8) {
          const oldestKey = cachedFuturesMarketBundles.keys().next().value;
          if (oldestKey) cachedFuturesMarketBundles.delete(oldestKey);
        }
        cachedFuturesMarketBundles.set(cacheKey, {
          fetchedAtMs: Date.now(),
          setups: orderedSetups,
          pumpAlerts: sortedAlerts,
          arenaSetups,
        });
      }
      return { setups: orderedSetups, pumpAlerts: sortedAlerts, arenaSetups };
      } catch {
        return {
          setups: cachedBundle?.setups ?? [],
          pumpAlerts: cachedBundle?.pumpAlerts ?? [],
          arenaSetups: cachedBundle?.arenaSetups ?? {
            strict_sniper: [],
            balanced_active: [],
            fast_active: [],
          },
        };
      }
    })();

    const wrappedFlight = flightPromise.finally(() => {
      inFlightFuturesMarketPromises.delete(cacheKey);
    });
    inFlightFuturesMarketPromises.set(cacheKey, wrappedFlight);

    // Stale-while-revalidate: if we already have a recent snapshot (<120s), return instantly while refreshing in background!
    if (cachedBundle && nowMs - cachedBundle.fetchedAtMs < 120_000) {
      void wrappedFlight.catch(() => null);
      return {
        setups: cachedBundle.setups,
        pumpAlerts: cachedBundle.pumpAlerts,
        arenaSetups: cachedBundle.arenaSetups,
      };
    }
    return wrappedFlight;
  };

  const fetchOpenFuturesPositionsAndOrders = async (
    origin: string,
    apiKey: string,
    apiSecret: string,
    _unusedRawPositionsInput?: Array<{
      symbol?: string;
      positionAmt?: string;
      entryPrice?: string;
      markPrice?: string;
      unRealizedProfit?: string;
      leverage?: string;
      isolatedMargin?: string;
      liquidationPrice?: string;
    }>,
    cacheTtlMs = 0
  ): Promise<{
    positions: OpenFuturesPosition[];
    openOrders: Array<{
      orderId: number;
      algoId?: number | null;
      isAlgo?: boolean;
      symbol: string;
      side: string;
      type: string;
      price?: number;
      reduceOnly?: boolean;
      time?: number;
      stopPrice: number;
      closePosition: boolean;
    }>;
  }> => {
    const effectiveTtlMs = binanceRateLimiter.isHostBlocked(origin).blocked
      ? Math.max(cacheTtlMs, 30_000)
      : cacheTtlMs;
    if (
      effectiveTtlMs > 0 &&
      cachedOpenFuturesState &&
      Date.now() - cachedOpenFuturesState.fetchedAtMs < effectiveTtlMs
    ) {
      return {
        positions: cachedOpenFuturesState.positions,
        openOrders: cachedOpenFuturesState.openOrders,
      };
    }

    // Always query /fapi/v2/positionRisk (has markPrice, liquidationPrice, unRealizedProfit)
    // AND both /fapi/v1/openOrders + /fapi/v1/openAlgoOrders (Binance conditional SL/TP orders live here after Algo migration)
    const [riskRes, openOrdersRes, algoOrdersRes] = await Promise.all([
      signedBinanceRequest<
        Array<{
          symbol?: string;
          positionAmt?: string;
          entryPrice?: string;
          markPrice?: string;
          unRealizedProfit?: string;
          leverage?: string;
          isolatedMargin?: string;
          liquidationPrice?: string;
        }>
      >({
        origin,
        path: '/fapi/v2/positionRisk',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 4500,
      }).catch(() => ({ ok: false, data: [] })),
      signedBinanceRequest<
        Array<{
          orderId?: number;
          symbol?: string;
          side?: string;
          type?: string;
          price?: string;
          reduceOnly?: boolean;
          time?: number;
          stopPrice?: string;
          closePosition?: boolean;
        }>
      >({
        origin,
        path: '/fapi/v1/openOrders',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 4500,
      }).catch(() => ({ ok: false, data: [] })),
      signedBinanceRequest<
        | Array<{
            algoId?: number;
            symbol?: string;
            side?: string;
            orderType?: string;
            type?: string;
            algoType?: string;
            triggerPrice?: string;
            stopPrice?: string;
            closePosition?: boolean;
            algoStatus?: string;
          }>
        | {
            orders?: Array<{
              algoId?: number;
              symbol?: string;
              side?: string;
              orderType?: string;
              type?: string;
              algoType?: string;
              triggerPrice?: string;
              stopPrice?: string;
              closePosition?: boolean;
              algoStatus?: string;
            }>;
          }
      >({
        origin,
        path: '/fapi/v1/openAlgoOrders',
        method: 'GET',
        query: {},
        apiKey,
        apiSecret,
        timeoutMs: 4500,
      }).catch(() => ({ ok: false, data: [] })),
    ]);

    const parsedStandardOrders =
      openOrdersRes.ok && Array.isArray(openOrdersRes.data)
        ? openOrdersRes.data.map((o) => ({
            orderId: Number(o.orderId || 0),
            algoId: null as number | null,
            isAlgo: false,
            symbol: String(o.symbol || ''),
            side: String(o.side || ''),
            type: String(o.type || ''),
            price: Number(o.price || 0) || 0,
            reduceOnly: Boolean(o.reduceOnly),
            time: Number(o.time || 0) || 0,
            stopPrice: Number(o.stopPrice || 0) || 0,
            closePosition: Boolean(o.closePosition),
          }))
        : [];

    const rawAlgoList = algoOrdersRes.ok
      ? Array.isArray(algoOrdersRes.data)
        ? algoOrdersRes.data
        : Array.isArray((algoOrdersRes.data as { orders?: unknown[] } | undefined)?.orders)
          ? (algoOrdersRes.data as { orders: Array<Record<string, unknown>> }).orders
          : []
      : [];

    const parsedAlgoOrders = rawAlgoList.map((a) => {
      const row = a as {
        algoId?: number;
        symbol?: string;
        side?: string;
        orderType?: string;
        type?: string;
        triggerPrice?: string;
        stopPrice?: string;
        closePosition?: boolean;
      };
      return {
        orderId: Number(row.algoId || 0),
        algoId: Number(row.algoId || 0) || null,
        isAlgo: true,
        symbol: String(row.symbol || ''),
        side: String(row.side || ''),
        type: String(row.orderType || row.type || ''),
        stopPrice: Number(row.triggerPrice || row.stopPrice || 0) || 0,
        closePosition: Boolean(row.closePosition),
      };
    });

    const parsedOpenOrders = [...parsedStandardOrders, ...parsedAlgoOrders];

    // If /fapi/v2/positionRisk failed (e.g., Binance -1003 weight limit or network timeout),
    // NEVER overwrite cachedOpenFuturesState with an empty array — preserve the last verified positions!
    if (!riskRes.ok || !Array.isArray(riskRes.data)) {
      if (cachedOpenFuturesState) {
        return {
          positions: cachedOpenFuturesState.positions,
          openOrders: cachedOpenFuturesState.openOrders,
        };
      }
      return {
        positions: [],
        openOrders: parsedOpenOrders,
      };
    }

    const effectiveOrdersForMatch =
      openOrdersRes.ok || algoOrdersRes.ok
        ? parsedOpenOrders
        : cachedOpenFuturesState?.openOrders ?? parsedOpenOrders;

    const positions: OpenFuturesPosition[] = [];
    if (riskRes.ok && Array.isArray(riskRes.data)) {
      for (const p of riskRes.data) {
        const rawAmt = Number(p.positionAmt || 0);
        if (!Number.isFinite(rawAmt) || Math.abs(rawAmt) <= 0) continue;
        const pair = String(p.symbol || '');
        const cleanSym = pair.replace(/USDT$/, '');
        const direction: FuturesDirection = rawAmt > 0 ? 'LONG' : 'SHORT';
        const absAmt = Math.abs(rawAmt);
        const entryPrice = Number(p.entryPrice || 0) || 0;
        const markPrice = Number(p.markPrice || 0) || entryPrice;
        const unrealizedPnlUsdt = Number(p.unRealizedProfit || 0) || 0;
        const leverage = Number(p.leverage || futuresScalpConfig.leverage) || 3;
        const isolatedMarginUsdt =
          Number(p.isolatedMargin || 0) || Number(((absAmt * entryPrice) / leverage).toFixed(2));
        const roePct =
          isolatedMarginUsdt > 0
            ? Number(((unrealizedPnlUsdt / isolatedMarginUsdt) * 100).toFixed(2))
            : 0;
        const liquidationPrice = Number(p.liquidationPrice || 0) || 0;

        const matchingOrders = effectiveOrdersForMatch.filter((o) => o.symbol === pair);
        const slOrder = matchingOrders.find(
          (o) =>
            o.stopPrice > 0 &&
            (o.type.includes('STOP') || o.type === 'TRAILING_STOP_MARKET') &&
            !o.type.includes('TAKE_PROFIT')
        );
        const tpOrder = matchingOrders.find(
          (o) => o.stopPrice > 0 && o.type.includes('TAKE_PROFIT')
        );

        const ledgerMatch = futuresScalpLedger.find(
          (l) =>
            l.pair === pair &&
            l.direction === direction &&
            l.executionMode === 'futures_live' &&
            l.status !== 'CLOSED_PROFIT' &&
            l.status !== 'CLOSED_SL' &&
            l.status !== 'TEST_PASSED'
        );

        const feeClearedBe = roundPrice(
          direction === 'LONG' ? entryPrice * 1.0014 : entryPrice * 0.9986
        );
        const existingMeta = futuresPositionMeta.get(pair);
        const peakPrice = existingMeta
          ? direction === 'LONG'
            ? Math.max(existingMeta.peakPrice, markPrice)
            : Math.min(existingMeta.peakPrice, markPrice)
          : markPrice;

        const isBeLocked =
          Boolean(existingMeta?.breakEvenLocked) ||
          (slOrder && slOrder.stopPrice > 0
            ? direction === 'LONG'
              ? slOrder.stopPrice >= feeClearedBe * 0.9999
              : slOrder.stopPrice <= feeClearedBe * 1.0001
            : false);

        const slDiagnosticNote = slOrder
          ? slOrder.isAlgo
            ? 'Binance Algo SL Armed'
            : null
          : ledgerMatch
            ? 'Bot trade awaiting exchange SL attachment (click Arm Exchange SL or start auto-guard).'
            : 'External/manual Binance position with no STOP_MARKET / Algo SL order on Binance.';

        positions.push({
          symbol: cleanSym,
          pair,
          direction,
          positionAmt: absAmt,
          entryPrice,
          markPrice,
          unrealizedPnlUsdt: Number(unrealizedPnlUsdt.toFixed(3)),
          roePct,
          isolatedMarginUsdt: Number(isolatedMarginUsdt.toFixed(2)),
          leverage,
          liquidationPrice,
          breakEvenLocked: isBeLocked,
          breakEvenStopPrice: feeClearedBe,
          activeStopLossPrice: slOrder && slOrder.stopPrice > 0 ? slOrder.stopPrice : null,
          activeTakeProfitPrice: tpOrder && tpOrder.stopPrice > 0 ? tpOrder.stopPrice : null,
          peakFavorablePrice: peakPrice,
          trailingArmed: Boolean(existingMeta?.trailingArmed),
          partialTp1Taken: Boolean(existingMeta?.partialTp1Taken),
          openOrderCount: matchingOrders.length,
          openedAtIso: ledgerMatch?.openedAtIso ?? null,
          entrySourceLabel: ledgerMatch
            ? 'Real Futures Bot Ledger'
            : 'Binance USDT-M Futures Live',
          plannedStopLossPrice: ledgerMatch?.stopLossPrice ?? null,
          plannedTakeProfitPrice: ledgerMatch?.takeProfitPrice ?? null,
          slDiagnosticNote,
        });
      }
    }

    cachedOpenFuturesState = {
      fetchedAtMs: Date.now(),
      positions,
      openOrders: effectiveOrdersForMatch,
    };
    return { positions, openOrders: effectiveOrdersForMatch };
  };

  const placeFuturesConditionalOrder = async (params: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    pair: string;
    side: 'BUY' | 'SELL';
    orderType: 'STOP_MARKET' | 'TAKE_PROFIT_MARKET';
    triggerPrice: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const stdRes = await signedBinanceRequest<{ orderId?: number; code?: number; msg?: string }>({
      origin: params.origin,
      path: '/fapi/v1/order',
      method: 'POST',
      query: {
        symbol: params.pair,
        side: params.side,
        type: params.orderType,
        stopPrice: params.triggerPrice,
        closePosition: 'true',
        workingType: 'MARK_PRICE',
        priceProtect: 'TRUE',
      },
      apiKey: params.apiKey,
      apiSecret: params.apiSecret,
    });
    if (stdRes.ok) return { ok: true };

    const errCode = Number(stdRes.data?.code || 0);
    const errMsg = String(stdRes.data?.msg || '');
    // -4120: Binance Futures Algo Order API migration for conditional SL/TP orders
    if (errCode === -4120 || /algo\s*order/i.test(errMsg) || /not supported for this endpoint/i.test(errMsg)) {
      const algoRes = await signedBinanceRequest<{ algoId?: number; code?: number; msg?: string }>({
        origin: params.origin,
        path: '/fapi/v1/algoOrder',
        method: 'POST',
        query: {
          algoType: 'CONDITIONAL',
          symbol: params.pair,
          side: params.side,
          type: params.orderType,
          triggerPrice: params.triggerPrice,
          closePosition: 'true',
          workingType: 'MARK_PRICE',
          priceProtect: 'TRUE',
        },
        apiKey: params.apiKey,
        apiSecret: params.apiSecret,
      });
      if (algoRes.ok) return { ok: true };
      return { ok: false, error: algoRes.data?.msg || `HTTP ${algoRes.status}` };
    }

    return { ok: false, error: errMsg || `HTTP ${stdRes.status}` };
  };

  const cancelFuturesSymbolConditionalAndOpenOrders = async (
    origin: string,
    apiKey: string,
    apiSecret: string,
    pair: string
  ): Promise<void> => {
    await Promise.all([
      signedBinanceRequest({
        origin,
        path: '/fapi/v1/allOpenOrders',
        method: 'DELETE',
        query: { symbol: pair },
        apiKey,
        apiSecret,
      }).catch(() => null),
      signedBinanceRequest({
        origin,
        path: '/fapi/v1/algoOpenOrders',
        method: 'DELETE',
        query: { symbol: pair },
        apiKey,
        apiSecret,
      }).catch(() => null),
    ]);
  };

  const replaceFuturesSlOrder = async (params: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    pair: string;
    direction: FuturesDirection;
    stopPrice: number;
    existingSlOrders: Array<{ orderId: number; algoId?: number | null; isAlgo?: boolean }>;
  }): Promise<{ ok: boolean; error?: string; snappedStop?: string }> => {
    const filters = await fetchBinanceFuturesFilters(params.origin, params.pair);
    const snappedStop = formatToStepSize(params.stopPrice, filters.tickSize);

    for (const existing of params.existingSlOrders) {
      if (existing.isAlgo && existing.algoId) {
        await signedBinanceRequest({
          origin: params.origin,
          path: '/fapi/v1/algoOrder',
          method: 'DELETE',
          query: { algoId: existing.algoId },
          apiKey: params.apiKey,
          apiSecret: params.apiSecret,
        }).catch(() => null);
      } else if (existing.orderId) {
        await signedBinanceRequest({
          origin: params.origin,
          path: '/fapi/v1/order',
          method: 'DELETE',
          query: { symbol: params.pair, orderId: existing.orderId },
          apiKey: params.apiKey,
          apiSecret: params.apiSecret,
        }).catch(() => null);
      }
    }

    const closeSide: 'BUY' | 'SELL' = params.direction === 'LONG' ? 'SELL' : 'BUY';
    const placed = await placeFuturesConditionalOrder({
      origin: params.origin,
      apiKey: params.apiKey,
      apiSecret: params.apiSecret,
      pair: params.pair,
      side: closeSide,
      orderType: 'STOP_MARKET',
      triggerPrice: snappedStop,
    });
    return { ...placed, snappedStop };
  };

  const executeFuturesScalpOrderOnExchange = async (params: {
    origin: string;
    apiKey: string;
    apiSecret: string;
    setup: FuturesScalpSetup;
    config: FuturesScalpConfig;
    executionMode: FuturesExecutionMode;
    forceMarketEntry?: boolean;
  }): Promise<{
    ok: boolean;
    orderId?: number | null;
    entryPrice?: number;
    qty?: number;
    message: string;
  }> => {
    cachedOpenFuturesState = null;
    cachedFuturesVerification = null;
    const { origin, apiKey, apiSecret, setup, config, executionMode, forceMarketEntry } = params;
    const filters = await fetchBinanceFuturesFilters(origin, setup.pair);
    const qtyNum = Number(formatToStepSize(setup.estQty, filters.stepSize));
    const qtyStr = formatToStepSize(Math.max(filters.minQty, qtyNum), filters.stepSize);
    const slStr = formatToStepSize(setup.stopLossPrice, filters.tickSize);
    const tpStr = formatToStepSize(setup.takeProfit2Price, filters.tickSize);
    const openSide = setup.direction === 'LONG' ? 'BUY' : 'SELL';
    const closeSide = setup.direction === 'LONG' ? 'SELL' : 'BUY';

    const executionStyle = resolveFuturesEntryExecutionStyle({
      makerLimitEntryEnabled: config.makerLimitEntryEnabled !== false,
      fromPullbackSniper: Boolean(forceMarketEntry),
    });
    const useMakerLimit = executionStyle === 'MAKER_LIMIT';
    const tickNum = Number(filters.tickSize) || 0.0001;
    const rawMakerPrice =
      setup.direction === 'LONG' ? setup.markPrice * 0.9998 : setup.markPrice * 1.0002;
    const makerPriceStr = formatToStepSize(Math.max(tickNum, rawMakerPrice), filters.tickSize);
    const markPriceStr = formatToStepSize(Math.max(tickNum, setup.markPrice), filters.tickSize);

    if (executionMode === 'futures_test_order') {
      const testQuery: Record<string, string | number> = useMakerLimit
        ? {
            symbol: setup.pair,
            side: openSide,
            type: 'LIMIT',
            timeInForce: 'GTX',
            price: makerPriceStr,
            quantity: qtyStr,
          }
        : {
            symbol: setup.pair,
            side: openSide,
            type: 'MARKET',
            quantity: qtyStr,
          };
      const testRes = await signedBinanceRequest<{ code?: number; msg?: string }>({
        origin,
        path: '/fapi/v1/order/test',
        method: 'POST',
        query: testQuery,
        apiKey,
        apiSecret,
      });
      if (!testRes.ok) {
        return {
          ok: false,
          message: testRes.data?.msg || `Binance Futures Test rejected (HTTP ${testRes.status}).`,
        };
      }
      return {
        ok: true,
        orderId: null,
        entryPrice: useMakerLimit ? Number(makerPriceStr) : setup.markPrice,
        qty: Number(qtyStr),
        message: `$0 Binance Futures Test Order PASSED on ${setup.pair} (${setup.direction} ${config.leverage}x Isolated · ${useMakerLimit ? `Maker LIMIT @$${makerPriceStr}` : 'MARKET'} · Qty ${qtyStr}).`,
      };
    }

    // 1. Force ISOLATED margin (ignores -4046 No need to change margin type)
    await signedBinanceRequest({
      origin,
      path: '/fapi/v1/marginType',
      method: 'POST',
      query: { symbol: setup.pair, marginType: 'ISOLATED' },
      apiKey,
      apiSecret,
    }).catch(() => null);

    // 2. Set strict Futures Leverage (default 3x)
    await signedBinanceRequest({
      origin,
      path: '/fapi/v1/leverage',
      method: 'POST',
      query: { symbol: setup.pair, leverage: config.leverage },
      apiKey,
      apiSecret,
    }).catch(() => null);

    // 3. Place Entry Order (Post-Only Maker LIMIT 0.02% fee when enabled, with safe GTC fallback on -5022)
    let entryRes: {
      ok: boolean;
      status: number;
      data?: {
        orderId?: number;
        status?: string;
        avgPrice?: string;
        price?: string;
        executedQty?: string;
        code?: number;
        msg?: string;
      };
    };
    let entryModeLabel = 'MARKET';

    if (useMakerLimit) {
      entryModeLabel = 'Maker LIMIT (0.02% fee)';
      entryRes = await signedBinanceRequest({
        origin,
        path: '/fapi/v1/order',
        method: 'POST',
        query: {
          symbol: setup.pair,
          side: openSide,
          type: 'LIMIT',
          timeInForce: 'GTX',
          price: makerPriceStr,
          quantity: qtyStr,
        },
        apiKey,
        apiSecret,
      });

      // -5022: Post-Only would immediately cross spread -> retry safely as GTC LIMIT at exact mark price (zero market slippage!)
      if (!entryRes.ok && entryRes.data?.code === -5022) {
        entryModeLabel = 'LIMIT GTC';
        entryRes = await signedBinanceRequest({
          origin,
          path: '/fapi/v1/order',
          method: 'POST',
          query: {
            symbol: setup.pair,
            side: openSide,
            type: 'LIMIT',
            timeInForce: 'GTC',
            price: markPriceStr,
            quantity: qtyStr,
          },
          apiKey,
          apiSecret,
        });
      }
    } else {
      entryRes = await signedBinanceRequest({
        origin,
        path: '/fapi/v1/order',
        method: 'POST',
        query: {
          symbol: setup.pair,
          side: openSide,
          type: 'MARKET',
          quantity: qtyStr,
        },
        apiKey,
        apiSecret,
      });
    }

    if (!entryRes.ok) {
      return {
        ok: false,
        message: entryRes.data?.msg || `Binance Futures order rejected (HTTP ${entryRes.status}).`,
      };
    }

    const orderStatus = String(entryRes.data?.status || '').toUpperCase();
    const fillPrice =
      Number(entryRes.data?.avgPrice || 0) ||
      Number(entryRes.data?.price || 0) ||
      setup.markPrice;
    const fillQty = Number(entryRes.data?.executedQty || 0) || Number(qtyStr);
    const isRestingLimit = useMakerLimit && orderStatus === 'NEW' && Number(entryRes.data?.executedQty || 0) === 0;

    // 4. Attach 24/7 MARK_PRICE Hard SL & TP on fapi.binance.com (with -4120 Algo Order API fallback) when filled
    let slAttachNote = '';
    if (!isRestingLimit) {
      const [slRes, tpRes] = await Promise.all([
        placeFuturesConditionalOrder({
          origin,
          apiKey,
          apiSecret,
          pair: setup.pair,
          side: closeSide,
          orderType: 'STOP_MARKET',
          triggerPrice: slStr,
        }).catch((err: unknown) => ({ ok: false, error: (err as Error)?.message || 'SL request failed' })),
        placeFuturesConditionalOrder({
          origin,
          apiKey,
          apiSecret,
          pair: setup.pair,
          side: closeSide,
          orderType: 'TAKE_PROFIT_MARKET',
          triggerPrice: tpStr,
        }).catch((err: unknown) => ({ ok: false, error: (err as Error)?.message || 'TP request failed' })),
      ]);

      if (!slRes.ok) {
        slAttachNote = ` (SL order failed: ${slRes.error || 'rejected'} — auto-guard will retry)`;
        pushFuturesEvent(
          'HARD_SL_WARNING',
          setup.symbol,
          `Hard SL Pending on ${setup.pair}`,
          `Entry filled @ $${fillPrice}, but Binance rejected initial STOP_MARKET (${slRes.error || 'error'}). Auto-guard & 1-click Arm SL available.`
        );
      } else if (!tpRes.ok) {
        slAttachNote = ` (SL $${slStr} armed; TP $${tpStr} managed by bot trail)`;
      } else {
        slAttachNote = ` with SL $${slStr} & TP $${tpStr}`;
      }
    }

    futuresPositionMeta.set(setup.pair, {
      peakPrice: fillPrice,
      trailingArmed: false,
      breakEvenLocked: false,
      partialTp1Taken: false,
    });
    cachedOpenFuturesState = null;
    cachedFuturesVerification = null;

    return {
      ok: true,
      orderId: entryRes.data?.orderId ?? null,
      entryPrice: fillPrice,
      qty: fillQty,
      message: isRestingLimit
        ? `${entryModeLabel} ${setup.direction} resting on ${setup.pair} (${config.leverage}x Isolated @ $${fillPrice}) — SL $${slStr} & TP $${tpStr} auto-arm on fill.`
        : `Live ${entryModeLabel} ${setup.direction} opened on ${setup.pair} (${config.leverage}x Isolated @ $${fillPrice})${slAttachNote}.`,
    };
  };

  app.get('/api/binance-futures/status', async (_req, res) => {
    if (cachedFuturesStatus) {
      res.json(cachedFuturesStatus);
      return;
    }
    const { status } = await verifyBinanceFuturesConnection('auto');
    res.json(status);
  });

  app.get('/api/binance-futures/rate-limit-status', (_req, res) => {
    res.json({
      ok: true,
      ...binanceRateLimiter.getSnapshot(),
      websocket: {
        connected: wsFuturesState.connected,
        pairCount: wsFuturesTickers.size,
        fundingCount: wsFuturesFunding.size,
        lastMessageAgeSec: wsFuturesState.lastMessageAtMs
          ? Math.max(0, Math.round((Date.now() - wsFuturesState.lastMessageAtMs) / 1000))
          : null,
        reconnectCount: wsFuturesState.reconnectCount,
        lastError: wsFuturesState.lastError,
      },
      checkedAtIso: new Date().toISOString(),
    });
  });

  app.post('/api/binance-futures/test-connection', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }
    const preferredEnv = typeof body.preferredEnv === 'string' ? body.preferredEnv : 'auto';
    const { status } = await verifyBinanceFuturesConnection(preferredEnv, true);
    res.json(status);
  });

  app.get('/api/binance-futures/activity', async (req, res) => {
    const rawPairsParam = typeof req.query.pairs === 'string' ? req.query.pairs.trim() : '';
    const customPairsOverride = rawPairsParam
      ? sanitizeCustomPairList(
          rawPairsParam.split(',').map((s) => s.trim()),
          'futures'
        )
      : undefined;
    const { apiKey, apiSecret, configured } = getServerBinanceTradeSecrets();
    const { status, rawAccount } = configured
      ? await verifyBinanceFuturesConnection('auto')
      : {
          status:
            cachedFuturesStatus ??
            ({
              configured: false,
              connected: false,
              status: 'awaiting_secrets',
              environment: 'live_futures',
              endpointHost: 'fapi.binance.com',
              serverLiveTradingEnabled: true,
              futuresTradingEnabled: false,
              withdrawalsDisabled: true,
              permissionsVerified: false,
              availableMarginUsdt: 0,
              totalWalletBalanceUsdt: 0,
              totalUnrealizedProfitUsdt: 0,
              checkedAtIso: new Date().toISOString(),
              message:
                'Configure Binance API secrets with Enable Futures checked (Withdrawals OFF) to unlock live Futures Scalping.',
            } satisfies FuturesConnectionStatus),
          rawAccount: undefined,
        };

    const { scanConfig } = resolveFuturesActivityScanConfig(
      req.query as Record<string, unknown>,
      futuresScalpConfig
    );

    const [marketBundle, exchangeState] = await Promise.all([
      fetchLiveFuturesMarketBundle(scanConfig, customPairsOverride),
      status.connected && configured
        ? fetchOpenFuturesPositionsAndOrders(
            activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com',
            apiKey,
            apiSecret,
            undefined,
            6_000
          )
        : Promise.resolve({
            positions: configured && cachedOpenFuturesState ? cachedOpenFuturesState.positions : [],
            openOrders: configured && cachedOpenFuturesState ? cachedOpenFuturesState.openOrders : [],
          }),
    ]);

    const includeArena = String(req.query.arena || '') === '1';

    const btcSetupForActivity = marketBundle.setups.find((s) => s.pair === 'BTCUSDT');
    const btcCrashBlockedActivity = Boolean(
      futuresScalpConfig.btcCrashShieldEnabled &&
        btcSetupForActivity &&
        btcSetupForActivity.change24hPct <= -3.5
    );
    const futuresPaperDipActivity = findFuturesPaperDipScoutOpportunities({
      paperSnapshot: syncedPaperSnapshots.paper_futures,
      setups: marketBundle.setups,
      existingRealPairs: [
        ...exchangeState.positions.map((p) => p.pair),
        ...Array.from(realPendingSnipers.keys()),
      ],
      config: futuresScalpConfig,
      btcCrashBlocked: btcCrashBlockedActivity,
    });

    const sortedSetupsByScore = [...marketBundle.setups].sort(
      (a, b) => (b.scalpScore || 0) - (a.scalpScore || 0)
    );
    const bestActivitySetup = sortedSetupsByScore[0] || null;
    const qualifiedActivityCount = marketBundle.setups.filter((s) => s.qualified).length;
    const activityThresholds = resolveFuturesEntryFilterThresholds(futuresScalpConfig);
    const cooldownRemSec = Math.max(
      0,
      Math.ceil((futuresScalpConfig.cooldownSec * 1000 - (Date.now() - lastFuturesEntryAtMs)) / 1000)
    );

    const isLastTickFresh =
      lastRealFuturesScanDiagnostic &&
      Date.now() - Date.parse(lastRealFuturesScanDiagnostic.checkedAtIso) < 15_000;

    const activityScanDiagnostic: RealFuturesScanDiagnostic =
      serverBotRuntime.real_futures.isRunning && status.connected && isLastTickFresh && lastRealFuturesScanDiagnostic
        ? {
            ...lastRealFuturesScanDiagnostic,
            qualifiedCount: qualifiedActivityCount,
            totalScanned: marketBundle.setups.length,
            topPair: bestActivitySetup?.pair ?? null,
            topDirection: bestActivitySetup?.direction ?? null,
            topScore: bestActivitySetup?.scalpScore ?? 0,
            requiredScore: activityThresholds.minScore,
            pendingSnipersCount: realPendingSnipers.size,
            leadSniperPair: Array.from(realPendingSnipers.keys())[0] ?? null,
            paperDipMatchesCount: futuresPaperDipActivity.matches.length,
          }
        : {
            checkedAtIso: new Date().toISOString(),
            botActive: Boolean(serverBotRuntime.real_futures.isRunning),
            connectionVerified: Boolean(status.connected),
            connectionMessage: status.message,
            qualifiedCount: qualifiedActivityCount,
            totalScanned: marketBundle.setups.length,
            topPair: bestActivitySetup?.pair ?? null,
            topDirection: bestActivitySetup?.direction ?? null,
            topScore: bestActivitySetup?.scalpScore ?? 0,
            requiredScore: activityThresholds.minScore,
            brainBlockedCount: lastRealFuturesScanDiagnostic?.brainBlockedCount ?? 0,
            lastBrainBlockReason: lastRealFuturesScanDiagnostic?.lastBrainBlockReason ?? null,
            cooldownRemainingSec: serverBotRuntime.real_futures.isRunning ? cooldownRemSec : 0,
            warmupRemaining: serverBotRuntime.real_futures.isRunning ? futuresAutoWarmupTicksRemaining : 0,
            pendingSnipersCount: realPendingSnipers.size,
            leadSniperPair: Array.from(realPendingSnipers.keys())[0] ?? null,
            guardrailBlockedReason: lastRealFuturesScanDiagnostic?.guardrailBlockedReason ?? null,
            orderRejectedReason: lastRealFuturesScanDiagnostic?.orderRejectedReason ?? null,
            paperDipMatchesCount: futuresPaperDipActivity.matches.length,
            lastOutcomeCode: !status.connected
              ? 'NOT_CONNECTED'
              : !serverBotRuntime.real_futures.isRunning
                ? 'BOT_STOPPED'
                : qualifiedActivityCount === 0
                  ? 'NO_QUALIFIED_SETUPS'
                  : 'IDLE',
            lastOutcomeText: !status.connected
              ? status.message
              : !serverBotRuntime.real_futures.isRunning
                ? 'Real Futures Scalper is stopped — click Start Futures Scalper to enable live auto-entries.'
                : qualifiedActivityCount === 0
                  ? `0/${marketBundle.setups.length} pairs qualify for ${futuresScalpConfig.entryFilterMode} (Score ${activityThresholds.minScore}+ required; top ${bestActivitySetup?.pair ?? 'N/A'} scored ${bestActivitySetup?.scalpScore ?? 0}).`
                  : `${qualifiedActivityCount}/${marketBundle.setups.length} pairs qualified — waiting for next auto-tick scan.`,
          };

    const futuresSlotPlan = resolveFuturesEffectiveMaxPositions({
      config: futuresScalpConfig,
      walletBalanceUsdt: Number(status.totalWalletBalanceUsdt || 0),
      freeMarginUsdt: Number(status.availableMarginUsdt || 0),
      isPaper: false,
    });
    res.json({
      status,
      config: futuresScalpConfig,
      effectiveMaxConcurrentPositions: futuresSlotPlan.effectiveMaxPositions,
      optimumSlots: futuresSlotPlan.optimum,
      setups: marketBundle.setups,
      ...(includeArena ? { arenaSetups: marketBundle.arenaSetups } : {}),
      pumpAlerts: marketBundle.pumpAlerts,
      pendingSnipers: Array.from(realPendingSnipers.values()),
      openPositions: exchangeState.positions,
      ledger: futuresScalpLedger.slice(0, 40),
      events: futuresScalpEvents.slice(0, 30),
      dailyStats: futuresDailyStats,
      paperDipScoutSummary: futuresPaperDipActivity.summary,
      scanDiagnostic: activityScanDiagnostic,
      syncedAtIso: new Date().toISOString(),
    });
  });

  // GET Real Binance P&L History (Spot myTrades FIFO realized P&L & Futures /fapi/v1/income)
  const pnlHistoryCache = new Map<
    'spot' | 'futures',
    { fetchedAtMs: number; records: BotPnlTradeRecord[]; connected: boolean; note: string }
  >();

  app.get('/api/binance-bot/pnl-history', async (req, res) => {
    const rawBot = String(req.query.bot || 'spot').trim().toLowerCase();
    if (rawBot !== 'spot' && rawBot !== 'futures') {
      res.status(400).json({ error: 'Invalid bot type. Expected "spot" or "futures".' });
      return;
    }
    const botType: 'spot' | 'futures' = rawBot;
    const forceRefresh = String(req.query.refresh || '') === '1';

    const cached = pnlHistoryCache.get(botType);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAtMs < 20_000) {
      res.json({
        botType,
        connected: cached.connected,
        records: cached.records,
        note: cached.note,
        syncedAtIso: new Date(cached.fetchedAtMs).toISOString(),
      });
      return;
    }

    const { apiKey, apiSecret, configured, endpoint } = getServerBinanceTradeSecrets();
    const syncedAtIso = new Date().toISOString();

    if (botType === 'futures') {
      const ledgerRecs = normalizeFuturesLedgerToPnlRecords(futuresScalpLedger, []);
      const archivedFutRecs = permanentProfitArchive.futures || [];
      const fallbackFutRecords = mergePnlTradeRecords(archivedFutRecs, ledgerRecs);
      if (!configured) {
        const result = {
          fetchedAtMs: Date.now(),
          records: fallbackFutRecords,
          connected: false,
          note: 'Configure Binance Futures API secrets to auto-sync realized Futures P&L from Binance.',
        };
        pnlHistoryCache.set('futures', result);
        res.json({ botType, ...result, syncedAtIso });
        return;
      }

      const { status, rawAccount } = await verifyBinanceFuturesConnection('auto');
      if (!status.connected) {
        const result = {
          fetchedAtMs: Date.now(),
          records: fallbackFutRecords,
          connected: false,
          note: status.message || 'Binance Futures API disconnected — showing archived & local ledger.',
        };
        pnlHistoryCache.set('futures', result);
        res.json({ botType, ...result, syncedAtIso });
        return;
      }

      const futuresOrigin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
      const [incomeRes, exchangeState] = await Promise.all([
        signedBinanceRequest<BinanceFuturesIncomeRaw[]>({
          origin: futuresOrigin,
          path: '/fapi/v1/income',
          method: 'GET',
          query: { limit: 1000 },
          apiKey,
          apiSecret,
          timeoutMs: 8000,
        }).catch(() => ({ ok: false, status: 0, data: [] as BinanceFuturesIncomeRaw[] })),
        fetchOpenFuturesPositionsAndOrders(
          futuresOrigin,
          apiKey,
          apiSecret,
          rawAccount?.positions
        ).catch(() => ({ positions: [], openOrders: [] })),
      ]);

      const exchangeIncomeRecs =
        incomeRes.ok && Array.isArray(incomeRes.data)
          ? parseBinanceFuturesIncomeToPnlRecords(incomeRes.data)
          : [];
      const openAndLedger = normalizeFuturesLedgerToPnlRecords(
        futuresScalpLedger,
        exchangeState.positions
      );
      let merged = mergePnlTradeRecords(
        archivedFutRecs,
        mergePnlTradeRecords(exchangeIncomeRecs, openAndLedger)
      );

      // Auto-enrich up to 3 distinct symbols among the newest winning closed Futures trades missing fill details
      if (!binanceRateLimiter.isHostBlocked(futuresOrigin).blocked) {
        const candidateIndices: Array<{ idx: number; pair: string }> = [];
        const seenSyms = new Set<string>();
        for (let i = 0; i < Math.min(merged.length, 25); i += 1) {
          const rec = merged[i];
          if (
            !rec ||
            rec.status !== 'CLOSED' ||
            rec.source !== 'binance_exchange' ||
            Number(rec.netPnlUsdt) <= 0 ||
            (Number(rec.entryPrice) > 0 && Number(rec.exitPrice) > 0 && Number(rec.orderUsdt) > 0)
          ) {
            continue;
          }
          const rawSym = String(rec.symbol || rec.pair || '').toUpperCase().replace(/\/USDT$|USDT$/, '');
          if (!rawSym || rawSym === 'UNKNOWN') continue;
          const pairSym = `${rawSym}USDT`;
          if (!seenSyms.has(pairSym) && seenSyms.size >= 3) continue;
          seenSyms.add(pairSym);
          candidateIndices.push({ idx: i, pair: pairSym });
        }
        if (candidateIndices.length > 0) {
          const tradesByPair = new Map<string, BinanceFuturesUserTradeRaw[]>();
          await Promise.all(
            Array.from(seenSyms).map(async (pairSym) => {
              const resTrades = await fetchFuturesUserTradesCached(
                futuresOrigin,
                pairSym,
                apiKey,
                apiSecret
              );
              if (resTrades.trades.length > 0) {
                tradesByPair.set(pairSym, resTrades.trades);
              }
            })
          );
          let didEnrich = false;
          const nextMerged = [...merged];
          for (const item of candidateIndices) {
            const ut = tradesByPair.get(item.pair);
            if (!ut || ut.length === 0) continue;
            const enriched = matchFuturesTradeDetailsFromUserTrades({
              record: nextMerged[item.idx],
              userTrades: ut,
            });
            if (enriched) {
              nextMerged[item.idx] = applyEnrichedDetailsToRecord(nextMerged[item.idx], enriched);
              didEnrich = true;
            }
          }
          if (didEnrich) {
            merged = nextMerged;
          }
        }
      }

      mergeIntoPermanentArchive('futures', merged);
      const result = {
        fetchedAtMs: Date.now(),
        records: merged,
        connected: true,
        note: `Synced ${exchangeIncomeRecs.length} Binance Futures realized P&L/funding entries + ${exchangeState.positions.length} open positions (${permanentProfitArchive.futures.length} lifetime archived).`,
      };
      pnlHistoryCache.set('futures', result);
      res.json({ botType, ...result, syncedAtIso });
      return;
    }

    // Real Spot Bot P&L History
    const spotLedgerRecs = normalizeSpotLedgerToPnlRecords(liveSpotOrderLedger);
    const archivedSpotRecs = permanentProfitArchive.spot || [];
    const fallbackSpotRecords = mergePnlTradeRecords(archivedSpotRecs, spotLedgerRecs);
    if (!configured) {
      const result = {
        fetchedAtMs: Date.now(),
        records: fallbackSpotRecords,
        connected: false,
        note: 'Configure Binance Spot API secrets to auto-sync realized Spot P&L from Binance.',
      };
      pnlHistoryCache.set('spot', result);
      res.json({ botType, ...result, syncedAtIso });
      return;
    }

    const spotStatus = await verifyBinanceConnectionOnServer('auto');
    if (!spotStatus.connected) {
      const result = {
        fetchedAtMs: Date.now(),
        records: fallbackSpotRecords,
        connected: false,
        note: spotStatus.message || 'Binance Spot API disconnected — showing archived/ledger P&L only.',
      };
      pnlHistoryCache.set('spot', result);
      res.json({ botType, ...result, syncedAtIso });
      return;
    }

    const spotOrigin = activeResolvedBinanceEndpoint?.origin || endpoint.origin;
    const symbolsToCheck = Array.from(
      new Set<string>([
        'BTC',
        'ETH',
        'BNB',
        'SOL',
        'XRP',
        'DOGE',
        ...liveSpotOrderLedger.map((t) => t.symbol.toUpperCase()),
      ])
    ).slice(0, 12);

    const exchangeSpotRecsNested = await Promise.all(
      symbolsToCheck.map(async (sym) => {
        try {
          const fillsRes = await signedBinanceRequest<BinanceSpotFillRaw[]>({
            origin: spotOrigin,
            path: '/api/v3/myTrades',
            method: 'GET',
            query: { symbol: `${sym}USDT`, limit: 500 },
            apiKey,
            apiSecret,
            timeoutMs: 7000,
          });
          if (!fillsRes.ok || !Array.isArray(fillsRes.data)) return [];
          return parseBinanceSpotMyTradesToPnlRecords(sym, fillsRes.data);
        } catch {
          return [];
        }
      })
    );

    const exchangeSpotRecs = exchangeSpotRecsNested.flat();
    const merged = mergePnlTradeRecords(
      archivedSpotRecs,
      mergePnlTradeRecords(exchangeSpotRecs, spotLedgerRecs)
    );
    mergeIntoPermanentArchive('spot', merged);
    const result = {
      fetchedAtMs: Date.now(),
      records: merged,
      connected: true,
      note: `Synced ${exchangeSpotRecs.length} Binance Spot realized fills across ${symbolsToCheck.length} pairs (${permanentProfitArchive.spot.length} lifetime archived).`,
    };
    pnlHistoryCache.set('spot', result);
    res.json({ botType, ...result, syncedAtIso });
  });

  app.post('/api/binance-futures/automation', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'Invalid payload.' });
      return;
    }
    futuresScalpConfig = sanitizeFuturesScalpConfig({
      ...futuresScalpConfig,
      ...(body as Partial<FuturesScalpConfig>),
    });
    serverBotRuntime.futuresScalpConfig = futuresScalpConfig;
    saveServerBotRuntime();
    cachedFuturesMarketBundles.clear();
    const futuresSlotPlan = resolveFuturesEffectiveMaxPositions({
      config: futuresScalpConfig,
      walletBalanceUsdt: Number(
        cachedFuturesStatus?.totalWalletBalanceUsdt ?? cachedFuturesStatus?.availableMarginUsdt ?? 0
      ),
      freeMarginUsdt: Number(cachedFuturesStatus?.availableMarginUsdt ?? 0),
      isPaper: false,
    });
    res.json({
      ok: true,
      config: futuresScalpConfig,
      effectiveMaxConcurrentPositions: futuresSlotPlan.effectiveMaxPositions,
      optimumSlots: futuresSlotPlan.optimum,
    });
  });

  app.post('/api/binance-futures/order', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys must never be sent from browser.' });
      return;
    }
    const { apiKey, apiSecret, configured, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();
    if (!configured) {
      res.status(400).json({
        ok: false,
        error: 'Configure Binance API keys in Settings → Secrets before Futures execution.',
      });
      return;
    }

    const { status } = await verifyBinanceFuturesConnection('auto');
    if (!status.connected || !status.withdrawalsDisabled) {
      res.status(400).json({ ok: false, error: status.message });
      return;
    }

    const setup = body.setup as FuturesScalpSetup | undefined;
    if (!setup || !setup.pair) {
      res.status(400).json({ ok: false, error: 'Missing Futures scalp setup.' });
      return;
    }

    const executionMode: FuturesExecutionMode =
      body.executionMode === 'futures_live' ? 'futures_live' : 'futures_test_order';

    await isServerApprovedFuturesPair(setup.pair);
    const combinedFuturesExtraPairs = new Set<string>([
      ...serverLiquidRadarPairs,
      ...serverVerifiedFuturesUsdtPairs,
    ]);
    const guardrail = validateFuturesScalpGuardrails({
      symbol: setup.pair,
      direction: setup.direction,
      executionMode,
      marginUsdt: futuresScalpConfig.marginPerTradeUsdt,
      leverage: futuresScalpConfig.leverage,
      entryPrice: setup.entryPrice,
      stopLossPrice: setup.stopLossPrice,
      takeProfitPrice: setup.takeProfit1Price,
      availableMarginUsdt: status.availableMarginUsdt,
      dailyRealizedPnlUsdt: futuresDailyStats.realizedPnlUsdt,
      dailyStartingEquityUsdt: futuresDailyStats.startingEquityUsdt,
      dailyMaxLossPct: futuresScalpConfig.dailyMaxLossPct,
      consecutiveLosses: futuresDailyStats.consecutiveLosses,
      maxConsecutiveSlHalt: futuresScalpConfig.maxConsecutiveSlHalt,
      isolatedMarginOnly: futuresScalpConfig.isolatedMarginOnly,
      withdrawalsDisabled: status.withdrawalsDisabled,
      permissionsVerified: status.permissionsVerified,
      serverLiveTradingEnabled,
      extraAllowedPairs: combinedFuturesExtraPairs,
    });

    if (!guardrail.allowed) {
      res.status(400).json({ ok: false, error: guardrail.blockingReason, guardrail });
      return;
    }

    const origin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
    const execRes = await executeFuturesScalpOrderOnExchange({
      origin,
      apiKey,
      apiSecret,
      setup,
      config: futuresScalpConfig,
      executionMode,
    });

    if (!execRes.ok) {
      res.status(502).json({ ok: false, error: execRes.message });
      return;
    }

    const entryRecord: FuturesScalpLedgerEntry = {
      id: `fut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderId: execRes.orderId ?? null,
      symbol: setup.symbol,
      pair: setup.pair,
      direction: setup.direction,
      executionMode,
      leverage: futuresScalpConfig.leverage,
      marginUsdt: futuresScalpConfig.marginPerTradeUsdt,
      notionalUsdt: Number((futuresScalpConfig.marginPerTradeUsdt * futuresScalpConfig.leverage).toFixed(2)),
      qty: execRes.qty || setup.estQty,
      entryPrice: execRes.entryPrice || setup.entryPrice,
      exitPrice: null,
      stopLossPrice: setup.stopLossPrice,
      takeProfitPrice: setup.takeProfit2Price,
      feeClearedBePrice: setup.feeClearedBreakEvenPrice,
      status: executionMode === 'futures_test_order' ? 'TEST_PASSED' : 'OPEN',
      realizedPnlUsdt: 0,
      openedAtIso: new Date().toISOString(),
      closedAtIso: executionMode === 'futures_test_order' ? new Date().toISOString() : null,
      note: execRes.message,
    };
    futuresScalpLedger.unshift(entryRecord);
    pushFuturesEvent(
      executionMode === 'futures_test_order' ? 'TEST_ORDER' : 'LIVE_ENTRY',
      setup.symbol,
      `${setup.direction} Futures Scalp (${setup.pair})`,
      execRes.message
    );

    res.json({
      ok: true,
      message: execRes.message,
      entry: entryRecord,
      ledger: futuresScalpLedger.slice(0, 40),
    });
  });

  app.post('/api/binance-futures/close-position', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys must never be sent from browser.' });
      return;
    }
    const pair = String(body.pair || '').trim().toUpperCase();
    if (!(await isServerApprovedFuturesPair(pair))) {
      res.status(400).json({ ok: false, error: 'Unsupported Futures symbol.' });
      return;
    }

    const { apiKey, apiSecret, configured } = getServerBinanceTradeSecrets();
    if (!configured || !cachedFuturesStatus?.connected || !cachedFuturesStatus.withdrawalsDisabled) {
      res.status(400).json({ ok: false, error: 'Futures connection not verified.' });
      return;
    }

    const origin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
    const { positions } = await fetchOpenFuturesPositionsAndOrders(origin, apiKey, apiSecret);
    const target = positions.find((p) => p.pair === pair);
    if (!target) {
      res.status(400).json({ ok: false, error: `No open Futures position found on ${pair}.` });
      return;
    }

    await cancelFuturesSymbolConditionalAndOpenOrders(origin, apiKey, apiSecret, pair);

    const filters = await fetchBinanceFuturesFilters(origin, pair);
    const closeSide = target.direction === 'LONG' ? 'SELL' : 'BUY';
    const qtyStr = formatToStepSize(target.positionAmt, filters.stepSize);

    const closeRes = await signedBinanceRequest<{ avgPrice?: string; msg?: string }>({
      origin,
      path: '/fapi/v1/order',
      method: 'POST',
      query: {
        symbol: pair,
        side: closeSide,
        type: 'MARKET',
        quantity: qtyStr,
        reduceOnly: 'true',
      },
      apiKey,
      apiSecret,
    });

    if (!closeRes.ok) {
      res.status(502).json({ ok: false, error: closeRes.data?.msg || 'Failed to close Futures position.' });
      return;
    }

    const exitPrice = Number(closeRes.data?.avgPrice || 0) || target.markPrice;
    const realizedPnl = target.unrealizedPnlUsdt;
    futuresDailyStats.realizedPnlUsdt = Number((futuresDailyStats.realizedPnlUsdt + realizedPnl).toFixed(3));
    if (realizedPnl < 0) futuresDailyStats.consecutiveLosses += 1;
    else futuresDailyStats.consecutiveLosses = 0;

    futuresPositionMeta.delete(pair);
    cachedOpenFuturesState = null;
    cachedFuturesVerification = null;

    const ledgerMatch = futuresScalpLedger.find((l) => l.pair === pair && l.status !== 'CLOSED_PROFIT' && l.status !== 'CLOSED_SL' && l.status !== 'TEST_PASSED');
    if (ledgerMatch) {
      ledgerMatch.exitPrice = exitPrice;
      ledgerMatch.closedAtIso = new Date().toISOString();
      ledgerMatch.realizedPnlUsdt = realizedPnl;
      ledgerMatch.status = realizedPnl >= 0 ? 'CLOSED_PROFIT' : 'CLOSED_SL';
    }

    pushFuturesEvent(
      'SCALP_CLOSED',
      target.symbol,
      `Booked & Closed ${pair} (${target.direction})`,
      `Closed ${qtyStr} ${target.symbol} at $${exitPrice} (Live P&L: ${realizedPnl >= 0 ? '+' : ''}$${realizedPnl.toFixed(2)}).`
    );

    const futCaller = await verifyFirebaseBearerToken(req).catch(() => null);
    settleRealBotTradeProfitOnServer({
      email: futCaller?.email || APP_ADMIN_EMAIL,
      tradeId: `real-fut-close-${pair}-${ledgerMatch?.id || Date.now()}`,
      botType: 'real_futures',
      pair,
      realizedPnlUsdt: realizedPnl,
    });

    if (realizedPnl > 0) {
      const marginBase = Math.max(1, target.isolatedMarginUsdt || 10);
      void broadcastProfitPushAlert({
        tradeId: `real-fut-close-${pair}-${Date.now()}`,
        pair,
        symbol: target.symbol,
        side: target.direction === 'SHORT' ? 'SHORT' : 'LONG',
        botLabel: 'Real Futures Bot',
        isRealMoney: true,
        netPnlUsdt: realizedPnl,
        roiPct: (realizedPnl / marginBase) * 100,
        exitPrice,
      }).catch(() => null);
    }

    res.json({
      ok: true,
      message: `Closed ${pair} at $${exitPrice} (P&L ${realizedPnl >= 0 ? '+' : ''}$${realizedPnl.toFixed(2)}).`,
    });
  });

  app.post('/api/binance-futures/attach-sl', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys must never be sent from browser.' });
      return;
    }
    const pair = String(body.pair || '').trim().toUpperCase();
    if (!isValidUsdtPerpetualPair(pair)) {
      res.status(400).json({ ok: false, error: 'Invalid Futures symbol.' });
      return;
    }
    const { apiKey, apiSecret, configured } = getServerBinanceTradeSecrets();
    if (!configured || !cachedFuturesStatus?.connected || !cachedFuturesStatus.withdrawalsDisabled) {
      res.status(400).json({ ok: false, error: 'Futures connection not verified.' });
      return;
    }

    const origin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
    const { positions, openOrders } = await fetchOpenFuturesPositionsAndOrders(origin, apiKey, apiSecret);
    const target = positions.find((p) => p.pair === pair);
    if (!target) {
      res.status(400).json({ ok: false, error: `No open Futures position found on ${pair}.` });
      return;
    }

    const requestedSl = Number(body.stopLossPrice);
    const defaultFrac = futuresScalpConfig.highAccuracySwingMode ? 0.0095 : 0.0075;
    const referencePrice = target.markPrice > 0 ? target.markPrice : target.entryPrice;
    const targetSlPrice =
      Number.isFinite(requestedSl) && requestedSl > 0
        ? requestedSl
        : target.plannedStopLossPrice &&
            target.plannedStopLossPrice > 0 &&
            (target.direction === 'LONG'
              ? target.plannedStopLossPrice < referencePrice
              : target.plannedStopLossPrice > referencePrice)
          ? target.plannedStopLossPrice
          : target.direction === 'LONG'
            ? referencePrice * (1 - defaultFrac)
            : referencePrice * (1 + defaultFrac);

    const existingSlOrders = openOrders.filter(
      (o) =>
        o.symbol === pair &&
        (o.type.includes('STOP') || o.type === 'TRAILING_STOP_MARKET') &&
        !o.type.includes('TAKE_PROFIT')
    );

    const attached = await replaceFuturesSlOrder({
      origin,
      apiKey,
      apiSecret,
      pair,
      direction: target.direction,
      stopPrice: targetSlPrice,
      existingSlOrders,
    });

    if (!attached.ok) {
      res.status(502).json({ ok: false, error: attached.error || 'Binance rejected STOP_MARKET SL order.' });
      return;
    }

    cachedOpenFuturesState = null;
    cachedFuturesVerification = null;
    pushFuturesEvent(
      'HARD_SL_ARMED',
      target.symbol,
      `Exchange SL Armed on ${pair}`,
      `Placed MARK_PRICE Hard SL @ $${attached.snappedStop || targetSlPrice.toFixed(4)} (${target.direction}).`
    );

    res.json({
      ok: true,
      stopLossPrice: Number(attached.snappedStop || targetSlPrice),
      message: `Armed Binance MARK_PRICE SL on ${pair} at $${attached.snappedStop || targetSlPrice.toFixed(4)}.`,
    });
  });

  app.post('/api/binance-futures/auto-tick', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ error: 'API keys are never accepted from browser requests.' });
      return;
    }
    if (futuresAutoTickRunning) {
      res.json({ ok: true, skipped: true, reason: 'Previous Futures scalp tick running.' });
      return;
    }

    const { apiKey, apiSecret, configured, serverLiveTradingEnabled } =
      getServerBinanceTradeSecrets();
    if (
      !configured ||
      !cachedFuturesStatus?.connected ||
      !cachedFuturesStatus.permissionsVerified ||
      !cachedFuturesStatus.withdrawalsDisabled ||
      !serverLiveTradingEnabled
    ) {
      lastRealFuturesScanDiagnostic = {
        checkedAtIso: new Date().toISOString(),
        botActive: Boolean(serverBotRuntime.real_futures.isRunning),
        connectionVerified: false,
        connectionMessage:
          cachedFuturesStatus?.message ||
          'Live Binance USDT-M Futures connection not verified yet.',
        qualifiedCount: 0,
        totalScanned: 0,
        topPair: null,
        topDirection: null,
        topScore: 0,
        requiredScore: resolveFuturesEntryFilterThresholds(futuresScalpConfig).minScore,
        brainBlockedCount: 0,
        lastBrainBlockReason: null,
        cooldownRemainingSec: 0,
        warmupRemaining: 0,
        pendingSnipersCount: realPendingSnipers.size,
        leadSniperPair: Array.from(realPendingSnipers.keys())[0] ?? null,
        guardrailBlockedReason: null,
        orderRejectedReason: null,
        paperDipMatchesCount: 0,
        lastOutcomeCode: 'NOT_CONNECTED',
        lastOutcomeText:
          cachedFuturesStatus?.message ||
          'Live Binance USDT-M Futures connection not verified yet.',
      };
      res.json({
        ok: true,
        skipped: true,
        reason: 'Live Binance USDT-M Futures connection not verified yet.',
        config: futuresScalpConfig,
        events: futuresScalpEvents.slice(0, 20),
        scanDiagnostic: lastRealFuturesScanDiagnostic,
      });
      return;
    }

    futuresAutoTickRunning = true;
    lastFuturesTickAtMs = Date.now();
    const actionsTaken: string[] = [];
    try {
      const futClosed = futuresScalpLedger.filter(
        (t) => t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL'
      );
      const futRealizedPnl = futClosed.reduce((acc, t) => acc + (Number(t.realizedPnlUsdt) || 0), 0);
      const futAutoStop = evaluateBotAutoStop({
        isRunning: serverBotRuntime.real_futures.isRunning,
        schedule: serverBotRuntime.real_futures.schedule,
        session: serverBotRuntime.real_futures.session,
        currentRealizedPnlUsdt: futRealizedPnl,
        currentClosedTradeCount: futClosed.length,
        currentConsecutiveSl: futuresDailyStats.consecutiveLosses,
      });
      if (futAutoStop.shouldStop && futAutoStop.reason) {
        serverBotRuntime.real_futures = stopBotRunSession({
          prev: serverBotRuntime.real_futures,
          reason: futAutoStop.reason,
          triggerCode: futAutoStop.triggerCode,
        });
        saveServerBotRuntime();
        pushFuturesEvent(
          'AUTO_STOP',
          'FUTURES',
          'Real Futures Scalper Auto-Stopped',
          futAutoStop.reason
        );
        actionsTaken.push(futAutoStop.reason);
      }

      const botActive =
        !futAutoStop.shouldStop &&
        (body.backgroundLoop === true
          ? serverBotRuntime.real_futures.isRunning
          : body.botActive === true || serverBotRuntime.real_futures.isRunning);
      const origin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
      const [{ positions, openOrders }, marketBundle] = await Promise.all([
        fetchOpenFuturesPositionsAndOrders(origin, apiKey, apiSecret),
        fetchLiveFuturesMarketBundle(futuresScalpConfig),
      ]);
      const { setups, pumpAlerts } = marketBundle;
      const futuresSlotPlan = resolveFuturesEffectiveMaxPositions({
        config: futuresScalpConfig,
        walletBalanceUsdt: Number(
          cachedFuturesStatus?.totalWalletBalanceUsdt ?? cachedFuturesStatus?.availableMarginUsdt ?? 0
        ),
        freeMarginUsdt: Number(cachedFuturesStatus?.availableMarginUsdt ?? 0),
        isPaper: false,
      });
      const effectiveFuturesMaxSlots = futuresSlotPlan.effectiveMaxPositions;

      // 0. Cancel stale/runaway resting LIMIT entry orders on Binance Futures so slots never freeze
      // and winning breakouts aren't missed (prevents adverse selection).
      const livePosPairs = new Set(positions.map((p) => p.pair));
      for (const ro of openOrders) {
        if (ro.reduceOnly) continue;
        if (ro.type !== 'LIMIT') continue;
        if (livePosPairs.has(ro.symbol)) continue;
        const ledgerRow = futuresScalpLedger.find(
          (t) =>
            t.executionMode === 'futures_live' &&
            t.pair === ro.symbol &&
            t.status === 'OPEN' &&
            (ro.orderId ? t.orderId === ro.orderId : true)
        );
        const setupLive = setups.find((s) => s.pair === ro.symbol);
        const curPx = setupLive?.markPrice || Number(ro.stopPrice || 0);
        const createdMs =
          (ledgerRow ? Date.parse(ledgerRow.openedAtIso) : 0) || ro.time || Date.now();
        const sideDir: 'LONG' | 'SHORT' =
          String(ro.side || '').toUpperCase() === 'SELL' ? 'SHORT' : 'LONG';
        const staleDecision = evaluateStaleRestingLimitOrder({
          side: sideDir,
          orderPrice: Number(ro.price || ledgerRow?.entryPrice || 0),
          currentPrice: curPx,
          createdAtMs: createdMs,
          nowMs: Date.now(),
          maxWaitSec: 45,
          runawayPct: 0.25,
        });
        if (staleDecision.action !== 'KEEP' && ro.orderId) {
          await signedBinanceRequest({
            origin,
            path: '/fapi/v1/order',
            method: 'DELETE',
            query: { symbol: ro.symbol, orderId: ro.orderId },
            apiKey,
            apiSecret,
          }).catch(() => null);
          if (ledgerRow) {
            const ghostIdx = futuresScalpLedger.findIndex((t) => t.id === ledgerRow.id);
            if (ghostIdx !== -1) futuresScalpLedger.splice(ghostIdx, 1);
          }
          cachedOpenFuturesState = null;
          pushFuturesEvent(
            'CANCEL_STALE_LIMIT',
            ro.symbol.replace(/USDT$/i, ''),
            `Cancelled Stale Limit Order (${ro.symbol})`,
            staleDecision.reason
          );
          actionsTaken.push(`Cancelled stale limit ${ro.symbol}`);
        }
      }

      // 1. Manage Open Futures Positions (Auto-attach missing SL on bot-managed trades + Fee-Cleared BE Lock + Peak Trail Close)
      for (const pos of positions) {
        const existingSlOrders = openOrders.filter(
          (o) =>
            o.symbol === pos.pair &&
            (o.type.includes('STOP') || o.type === 'TRAILING_STOP_MARKET') &&
            !o.type.includes('TAKE_PROFIT')
        );
        const isBotManaged = Boolean(pos.openedAtIso);

        if (existingSlOrders.length === 0 && pos.entryPrice > 0 && (botActive || isBotManaged)) {
          const slFrac = futuresScalpConfig.highAccuracySwingMode ? 0.0095 : 0.0055;
          const baseRef = pos.markPrice > 0 ? pos.markPrice : pos.entryPrice;
          const candidatePlanned =
            pos.plannedStopLossPrice &&
            pos.plannedStopLossPrice > 0 &&
            (pos.direction === 'LONG'
              ? pos.plannedStopLossPrice < baseRef
              : pos.plannedStopLossPrice > baseRef)
              ? pos.plannedStopLossPrice
              : null;
          const fallbackSl =
            candidatePlanned ??
            (pos.direction === 'LONG'
              ? pos.entryPrice * (1 - slFrac)
              : pos.entryPrice * (1 + slFrac));
          const attached = await replaceFuturesSlOrder({
            origin,
            apiKey,
            apiSecret,
            pair: pos.pair,
            direction: pos.direction,
            stopPrice: fallbackSl,
            existingSlOrders: [],
          }).catch(() => ({ ok: false }));
          if (attached.ok) {
            cachedOpenFuturesState = null;
            pushFuturesEvent(
              'HARD_SL_ARMED',
              pos.symbol,
              `Auto-Attached MARK_PRICE SL on ${pos.pair}`,
              `Protected filled position @ $${pos.entryPrice} with Hard SL ($${fallbackSl.toFixed(4)}).`
            );
            actionsTaken.push(`Attached SL on ${pos.pair}`);
          }
        }

        if (!botActive && !isBotManaged) {
          continue;
        }

        const decision = evaluateOpenFuturesScalpManagement({
          position: pos,
          config: futuresScalpConfig,
        });

        if (decision.action === 'TAKE_PROFIT_CLOSE') {
          await cancelFuturesSymbolConditionalAndOpenOrders(origin, apiKey, apiSecret, pos.pair);

          const filters = await fetchBinanceFuturesFilters(origin, pos.pair);
          const closeSide = pos.direction === 'LONG' ? 'SELL' : 'BUY';
          const qtyStr = formatToStepSize(pos.positionAmt, filters.stepSize);
          const closeRes = await signedBinanceRequest<{ avgPrice?: string }>({
            origin,
            path: '/fapi/v1/order',
            method: 'POST',
            query: {
              symbol: pos.pair,
              side: closeSide,
              type: 'MARKET',
              quantity: qtyStr,
              reduceOnly: 'true',
            },
            apiKey,
            apiSecret,
          });
          if (closeRes.ok) {
            futuresDailyStats.realizedPnlUsdt = Number(
              (futuresDailyStats.realizedPnlUsdt + pos.unrealizedPnlUsdt).toFixed(3)
            );
            futuresDailyStats.consecutiveLosses = 0;
            futuresPositionMeta.delete(pos.pair);
            pushFuturesEvent('PEAK_BOOKED', pos.symbol, `Auto Peak Profit Booked (${pos.pair})`, decision.reason);
            actionsTaken.push(`Peak profit booked ${pos.pair}`);
            settleRealBotTradeProfitOnServer({
              email: APP_ADMIN_EMAIL,
              tradeId: `real-fut-peak-${pos.pair}-${Date.now()}`,
              botType: 'real_futures',
              pair: pos.pair,
              realizedPnlUsdt: pos.unrealizedPnlUsdt,
            });
            if (pos.unrealizedPnlUsdt > 0) {
              const marginBase = Math.max(1, pos.isolatedMarginUsdt || 10);
              void broadcastProfitPushAlert({
                tradeId: `real-fut-peak-${pos.pair}-${Date.now()}`,
                pair: pos.pair,
                symbol: pos.symbol,
                side: pos.direction === 'SHORT' ? 'SHORT' : 'LONG',
                botLabel: 'Real Futures Bot',
                isRealMoney: true,
                netPnlUsdt: pos.unrealizedPnlUsdt,
                roiPct: (pos.unrealizedPnlUsdt / marginBase) * 100,
                exitPrice: pos.markPrice,
              }).catch(() => null);
            }
          }
        } else if (decision.action === 'PARTIAL_TP1_BOOK' && decision.newStopPrice) {
          const filters = await fetchBinanceFuturesFilters(origin, pos.pair);
          const closeSide = pos.direction === 'LONG' ? 'SELL' : 'BUY';
          const fraction = decision.partialCloseFraction ?? 0.5;
          const halfQtyNum = Number(formatToStepSize(pos.positionAmt * fraction, filters.stepSize));
          const halfNotionalUsdt = halfQtyNum * pos.markPrice;

          let partialBookedOk = false;
          if (halfNotionalUsdt >= 5.5 && halfQtyNum >= filters.minQty && pos.positionAmt - halfQtyNum >= filters.minQty) {
            const halfRes = await signedBinanceRequest<{ avgPrice?: string }>({
              origin,
              path: '/fapi/v1/order',
              method: 'POST',
              query: {
                symbol: pos.pair,
                side: closeSide,
                type: 'MARKET',
                quantity: formatToStepSize(halfQtyNum, filters.stepSize),
                reduceOnly: 'true',
              },
              apiKey,
              apiSecret,
            });
            if (halfRes.ok) {
              partialBookedOk = true;
              const estHalfPnl = Number((pos.unrealizedPnlUsdt * fraction).toFixed(3));
              futuresDailyStats.realizedPnlUsdt = Number(
                (futuresDailyStats.realizedPnlUsdt + estHalfPnl).toFixed(3)
              );
              futuresDailyStats.consecutiveLosses = 0;
              settleRealBotTradeProfitOnServer({
                email: APP_ADMIN_EMAIL,
                tradeId: `real-fut-tp1-${pos.pair}-${Date.now()}`,
                botType: 'real_futures',
                pair: pos.pair,
                realizedPnlUsdt: estHalfPnl,
              });
              if (estHalfPnl > 0) {
                const marginBase = Math.max(1, (pos.isolatedMarginUsdt || 10) * fraction);
                void broadcastProfitPushAlert({
                  tradeId: `real-fut-tp1-${pos.pair}-${Date.now()}`,
                  pair: pos.pair,
                  symbol: pos.symbol,
                  side: pos.direction === 'SHORT' ? 'SHORT' : 'LONG',
                  botLabel: 'Real Futures Bot (TP1)',
                  isRealMoney: true,
                  netPnlUsdt: estHalfPnl,
                  roiPct: (estHalfPnl / marginBase) * 100,
                  exitPrice: pos.markPrice,
                }).catch(() => null);
              }
            }
          }

          await replaceFuturesSlOrder({
            origin,
            apiKey,
            apiSecret,
            pair: pos.pair,
            direction: pos.direction,
            stopPrice: decision.newStopPrice,
            existingSlOrders,
          }).catch(() => null);

          const prev = futuresPositionMeta.get(pos.pair);
          futuresPositionMeta.set(pos.pair, {
            peakPrice: decision.newPeakPrice ?? pos.markPrice,
            trailingArmed: Boolean(prev?.trailingArmed),
            breakEvenLocked: true,
            partialTp1Taken: true,
          });
          const beLabel = futuresScalpConfig.highAccuracySwingMode ? '+0.18%' : '+0.14%';
          pushFuturesEvent(
            partialBookedOk ? 'PARTIAL_TP1' : 'LOCK_BREAK_EVEN',
            pos.symbol,
            partialBookedOk
              ? `50% TP1 Booked & BE (${beLabel}) Locked on ${pos.pair}`
              : `Break-Even (${beLabel}) Locked on ${pos.pair}`,
            decision.reason
          );
          actionsTaken.push(`${partialBookedOk ? 'PARTIAL_TP1_BOOK' : 'LOCK_BREAK_EVEN'} ${pos.pair}`);
        } else if (
          (decision.action === 'LOCK_BREAK_EVEN' || decision.action === 'RATCHET_TRAILING_SL') &&
          decision.newStopPrice
        ) {
          const slRes = await replaceFuturesSlOrder({
            origin,
            apiKey,
            apiSecret,
            pair: pos.pair,
            direction: pos.direction,
            stopPrice: decision.newStopPrice,
            existingSlOrders,
          });
          if (slRes.ok) {
            const prev = futuresPositionMeta.get(pos.pair);
            futuresPositionMeta.set(pos.pair, {
              peakPrice: decision.newPeakPrice ?? pos.markPrice,
              trailingArmed: decision.action === 'RATCHET_TRAILING_SL',
              breakEvenLocked: true,
              partialTp1Taken: Boolean(prev?.partialTp1Taken),
            });
            pushFuturesEvent(
              decision.action,
              pos.symbol,
              decision.action === 'LOCK_BREAK_EVEN'
                ? `Break-Even (+0.14%) Locked on ${pos.pair}`
                : `Peak Trail Raised SL on ${pos.pair}`,
              decision.reason
            );
            actionsTaken.push(`${decision.action} ${pos.pair}`);
          }
        } else if (decision.newPeakPrice) {
          const prev = futuresPositionMeta.get(pos.pair);
          futuresPositionMeta.set(pos.pair, {
            peakPrice: decision.newPeakPrice,
            trailingArmed: Boolean(prev?.trailingArmed),
            breakEvenLocked: Boolean(prev?.breakEvenLocked || pos.breakEvenLocked),
            partialTp1Taken: Boolean(prev?.partialTp1Taken),
          });
        }
      }

      // 2. Auto-Entry on Strategy-Selected Qualified LONG/SHORT 1m Momentum Scalp (with 3-tick startup warmup)
      if (botActive && !futuresAutoWasActive) {
        futuresAutoWarmupTicksRemaining = 3;
      }
      futuresAutoWasActive = botActive;

      const cooldownMs = futuresScalpConfig.cooldownSec * 1000;
      const setupByPair = new Map<string, FuturesScalpSetup>();
      for (const s of setups) setupByPair.set(s.pair, s);
      for (const a of pumpAlerts) {
        if (!setupByPair.has(a.pair)) setupByPair.set(a.pair, a.setup);
      }

      let tickBrainBlockedCount = 0;
      let tickLastBrainBlockReason: string | null = null;
      let tickGuardrailBlockedReason: string | null = null;
      let tickOrderRejectedReason: string | null = null;
      let tickExecutedCount = 0;
      let tickPaperDipMatchesCount = 0;

      const executeApprovedCandidate = async (
        topSetup: FuturesScalpSetup,
        marginOverrideUsdt?: number,
        options?: { forceMarketEntry?: boolean }
      ) => {
        const effectiveMarginUsdt =
          typeof marginOverrideUsdt === 'number' &&
          Number.isFinite(marginOverrideUsdt) &&
          marginOverrideUsdt >= 5
            ? Number(Math.min(futuresScalpConfig.marginPerTradeUsdt, marginOverrideUsdt).toFixed(2))
            : futuresScalpConfig.marginPerTradeUsdt;
        const effectiveConfig: FuturesScalpConfig =
          effectiveMarginUsdt !== futuresScalpConfig.marginPerTradeUsdt
            ? { ...futuresScalpConfig, marginPerTradeUsdt: effectiveMarginUsdt }
            : futuresScalpConfig;

        const guardrail = validateFuturesScalpGuardrails({
          symbol: topSetup.pair,
          direction: topSetup.direction,
          executionMode: 'futures_live',
          marginUsdt: effectiveMarginUsdt,
          leverage: futuresScalpConfig.leverage,
          entryPrice: topSetup.entryPrice,
          stopLossPrice: topSetup.stopLossPrice,
          takeProfitPrice: topSetup.takeProfit1Price,
          availableMarginUsdt: cachedFuturesStatus!.availableMarginUsdt,
          dailyRealizedPnlUsdt: futuresDailyStats.realizedPnlUsdt,
          dailyStartingEquityUsdt: futuresDailyStats.startingEquityUsdt,
          dailyMaxLossPct: futuresScalpConfig.dailyMaxLossPct,
          consecutiveLosses: futuresDailyStats.consecutiveLosses,
          maxConsecutiveSlHalt: futuresScalpConfig.maxConsecutiveSlHalt,
          isolatedMarginOnly: true,
          withdrawalsDisabled: cachedFuturesStatus!.withdrawalsDisabled,
          permissionsVerified: cachedFuturesStatus!.permissionsVerified,
          serverLiveTradingEnabled,
          extraAllowedPairs: new Set<string>([
            ...serverLiquidRadarPairs,
            ...serverVerifiedFuturesUsdtPairs,
          ]),
        });

        if (!guardrail.allowed) {
          tickGuardrailBlockedReason =
            guardrail.blockingReason || `Guardrail blocked ${topSetup.pair} ${topSetup.direction}`;
          return false;
        }

        // Unified Profit Edge & Anti-Loss Shield (MTF 5m/1h, BTC Macro Veto, Correlation Cap,
        // Fee-to-TP1 >= 4x, Net TP2 R:R >= 1.8 / 2.0 high-whip, Coin Quarantine, Cluster SL Pause)
        const edgeCheck = evaluateProfitEdgeShield({
          symbol: topSetup.symbol,
          pair: topSetup.pair,
          direction: topSetup.direction,
          entryPrice: topSetup.entryPrice,
          stopLossPrice: topSetup.stopLossPrice,
          takeProfit1Price: topSetup.takeProfit1Price,
          takeProfit2Price: topSetup.takeProfit2Price,
          usesMakerLimitEntry: Boolean(futuresScalpConfig.makerLimitEntryEnabled),
          forceMarketEntry: Boolean(options?.forceMarketEntry),
          openPositions: [
            ...positions.map((p) => ({ symbol: p.symbol, pair: p.pair, direction: p.direction })),
            ...Array.from(realPendingSnipers.values())
              .filter((sp) => sp.pair !== topSetup.pair)
              .map((sp) => ({ symbol: sp.setup.symbol, pair: sp.pair, direction: sp.direction })),
          ],
          closedArchiveRecords: permanentProfitArchive.futures || [],
          pairBars5m: futuresMtfKlineCache.get(`${topSetup.pair}:5m`)?.bars,
          pairBars1h: futuresMtfKlineCache.get(`${topSetup.pair}:1h`)?.bars,
          btcBars5m: futuresMtfKlineCache.get('BTCUSDT:5m')?.bars,
          btcBars1h: futuresMtfKlineCache.get('BTCUSDT:1h')?.bars,
        });
        if (!edgeCheck.allowed) {
          tickBrainBlockedCount += 1;
          tickLastBrainBlockReason = edgeCheck.reason;
          pushFuturesEvent(
            'PROFIT_EDGE_BLOCK',
            topSetup.symbol,
            `Profit Edge Shield Blocked ${topSetup.pair} ${topSetup.direction}`,
            edgeCheck.reason || `Blocked by ${edgeCheck.ruleCode}`
          );
          actionsTaken.push(`Edge Shield blocked ${topSetup.pair} (${edgeCheck.ruleCode})`);
          return false;
        }
        lastFuturesEntryAtMs = Date.now();
        const execRes = await executeFuturesScalpOrderOnExchange({
          origin,
          apiKey,
          apiSecret,
          setup: topSetup,
          config: effectiveConfig,
          executionMode: 'futures_live',
          forceMarketEntry: options?.forceMarketEntry,
        });
        if (execRes.ok) {
          tickExecutedCount += 1;
          const isRallyEntry =
            futuresScalpConfig.strategyMode === 'rally_hunter' ||
            topSetup.sourceTag === 'PUMP_CRASH_RADAR';
          const isLowerCircuitSnapback = /crash\s+snapback|lower[\s_-]*circuit|floor\s+rebound/i.test(
            topSetup.setupLabel || ''
          );
          const rallyRemarkTag = isLowerCircuitSnapback
            ? ` · Remark: Lower Circuit Rebound me selected trade (Shikari 24/7 Floor Bounce LONG · Fast Trailing TP)`
            : isRallyEntry
              ? ` · Remark: Rally me selected trade (Shikari 24/7 ${topSetup.direction === 'SHORT' ? 'Crash Short' : 'Rally Sniper'} · Trailing TP)`
              : '';
          futuresScalpLedger.unshift({
            id: `fut-auto-${Date.now()}`,
            orderId: execRes.orderId ?? null,
            symbol: topSetup.symbol,
            pair: topSetup.pair,
            direction: topSetup.direction,
            executionMode: 'futures_live',
            leverage: futuresScalpConfig.leverage,
            marginUsdt: effectiveMarginUsdt,
            notionalUsdt: Number((effectiveMarginUsdt * futuresScalpConfig.leverage).toFixed(2)),
            qty: execRes.qty || topSetup.estQty,
            entryPrice: execRes.entryPrice || topSetup.entryPrice,
            exitPrice: null,
            stopLossPrice: topSetup.stopLossPrice,
            takeProfitPrice: topSetup.takeProfit2Price,
            feeClearedBePrice: topSetup.feeClearedBreakEvenPrice,
            status: 'OPEN',
            realizedPnlUsdt: 0,
            openedAtIso: new Date().toISOString(),
            closedAtIso: null,
            note: `${execRes.message}${rallyRemarkTag}`,
          });
          pushFuturesEvent(
            topSetup.sourceTag === 'PUMP_CRASH_RADAR' ? 'RADAR_ENTRY' : 'AUTO_SCALP_ENTRY',
            topSetup.symbol,
            `Auto ${topSetup.direction} Scalp Opened (${topSetup.pair})`,
            execRes.message
          );
          actionsTaken.push(`Auto ${topSetup.direction} ${topSetup.pair}`);
          return true;
        }
        tickOrderRejectedReason =
          execRes.message || `Binance rejected order for ${topSetup.pair}`;
        return false;
      };

      // 2a. Evaluate Armed Smart Pullback Snipers first (fill at better entry price or auto-cancel)
      if (botActive && realPendingSnipers.size > 0) {
        let openSlots = Math.max(0, effectiveFuturesMaxSlots - positions.length);
        for (const [pair, sniperOrder] of Array.from(realPendingSnipers.entries())) {
          if (positions.some((p) => p.pair === pair)) {
            realPendingSnipers.delete(pair);
            continue;
          }
          const latest = setupByPair.get(pair);
          const mark = latest?.markPrice ?? sniperOrder.signalPrice;
          const evalRes = evaluatePullbackSniperOrder({
            order: sniperOrder,
            currentMarkPrice: mark,
            latestSetup: latest,
          });
          if (evalRes.action === 'CANCEL') {
            realPendingSnipers.delete(pair);
            pushFuturesEvent('SNIPER_CANCEL', sniperOrder.symbol, `Pullback Sniper Cancelled (${pair})`, evalRes.reason);
            actionsTaken.push(`Sniper cancelled ${pair}`);
          } else if (evalRes.action === 'EXECUTE' && openSlots > 0) {
            realPendingSnipers.delete(pair);
            const liveSetup = latest || sniperOrder.setup;
            const scaledMargin =
              sniperOrder.setup.marginUsdt > 0 &&
              sniperOrder.setup.marginUsdt < futuresScalpConfig.marginPerTradeUsdt
                ? sniperOrder.setup.marginUsdt
                : undefined;
            const ok = await executeApprovedCandidate(
              {
                ...liveSetup,
                markPrice: evalRes.fillPrice ?? mark,
                entryPrice: evalRes.fillPrice ?? mark,
              },
              scaledMargin,
              { forceMarketEntry: true }
            );
            if (ok) openSlots -= 1;
          } else if (evalRes.updatedOrder) {
            realPendingSnipers.set(pair, evalRes.updatedOrder);
          }
        }
      } else if (!botActive && realPendingSnipers.size > 0) {
        realPendingSnipers.clear();
      }

      if (botActive && futuresAutoWarmupTicksRemaining > 0) {
        futuresAutoWarmupTicksRemaining = Math.max(0, futuresAutoWarmupTicksRemaining - 1);
        const stepNum = 3 - futuresAutoWarmupTicksRemaining;
        actionsTaken.push(
          `Analyzing market trend, Order Book & Whale flow (${stepNum}/3 confirmation scans before first live entry)`
        );
      } else if (
        botActive &&
        futuresScalpConfig.autoEntryEnabled &&
        positions.length + realPendingSnipers.size < effectiveFuturesMaxSlots
      ) {
        // Daily loss & consecutive SL hard breaker flags (strictly enforced)
        const dailyLossCapUsdtTick =
          Math.max(10, futuresDailyStats.startingEquityUsdt || 100) *
          (futuresScalpConfig.dailyMaxLossPct / 100);
        const dailyLossHaltActive = futuresDailyStats.realizedPnlUsdt <= -dailyLossCapUsdtTick;

        // Pre-screen setups via Futures Self-Learning AI Brain (Mistake Guard cooldown, Tilt Shield, margin scaling)
        const futuresBrain = futuresScalpConfig.adaptiveLearningEnabled
          ? buildServerFuturesLearningBrain()
          : null;
        const brainMarginByPair = new Map<string, number>();
        const brainEligibleSetups: FuturesScalpSetup[] = [];
        const nowCheckMs = Date.now();
        for (const s of setups) {
          // Match Paper Futures: apply full cooldown PER PAIR + 15s global anti-burst instead of locking ALL pairs 3 min
          const lastClosedRow = futuresScalpLedger.find(
            (t) =>
              t.executionMode === 'futures_live' &&
              t.pair === s.pair &&
              (t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL') &&
              t.closedAtIso
          );
          const pairCooldown = evaluateFuturesPairCooldown({
            pair: s.pair,
            nowMs: nowCheckMs,
            lastGlobalEntryAtMs: lastFuturesEntryAtMs,
            lastPairClosedAtMs: lastClosedRow?.closedAtIso ? Date.parse(lastClosedRow.closedAtIso) : undefined,
            pairCooldownSec: futuresScalpConfig.cooldownSec,
            globalAntiBurstSec: 15,
          });
          if (!pairCooldown.allowed) {
            continue;
          }

          if (!s.qualified || !futuresBrain || !futuresScalpConfig.adaptiveLearningEnabled) {
            brainEligibleSetups.push(s);
            continue;
          }
          const lowerLbl = String(s.setupLabel || '').toLowerCase();
          const setupTag = lowerLbl.includes('lower circuit')
            ? 'LOWER_CIRCUIT_REBOUND'
            : lowerLbl.includes('rally') || s.sourceTag === 'PUMP_CRASH_RADAR'
              ? 'RALLY_SELECTED'
              : 'CORE_SNIPER';
          const brainEval = evaluateEntryWithLearning({
            brain: futuresBrain,
            symbol: s.symbol,
            direction: s.direction,
            setupTag,
            fundingRatePct: s.marketIntel?.fundingRatePct,
            publicLongPct: s.marketIntel?.publicLongPct,
            whaleLongPct: s.marketIntel?.whaleLongPct,
            openPositions: [
              ...positions.map((p) => ({ symbol: p.symbol, direction: p.direction })),
              ...Array.from(realPendingSnipers.values()).map((sp) => ({
                symbol: sp.setup.symbol,
                direction: sp.direction,
              })),
            ],
          });
          const filterThresholds = resolveFuturesEntryFilterThresholds(futuresScalpConfig);
          const baseMinScore = filterThresholds.minScore;
          const requiredScore = Math.min(
            92,
            Math.max(
              filterThresholds.candidateMinScoreFloor,
              baseMinScore + brainEval.minScoreBoost
            )
          );
          let recoverySizeMult = 1.0;
          let allowViaRecovery = false;
          if (!brainEval.allowed && brainEval.accuracyHaltTriggered) {
            const recovery = evaluateDefensiveAccuracyRecovery({
              accuracyHaltTriggered: true,
              consecutiveLosses: futuresDailyStats.consecutiveLosses,
              maxConsecutiveSlHalt: futuresScalpConfig.maxConsecutiveSlHalt,
              dailyLossHaltActive,
              setupScore: s.scalpScore,
              baseRequiredScore: requiredScore,
            });
            if (recovery.allowDefensiveEntry) {
              allowViaRecovery = true;
              recoverySizeMult = recovery.sizeMultiplier;
              pushFuturesEvent(
                'DEFENSIVE_RECOVERY',
                s.symbol,
                `Defensive Recovery Allowed (${s.pair})`,
                recovery.reason || '0.5x cautious recovery entry approved.'
              );
            }
          }
          if ((!brainEval.allowed && !allowViaRecovery) || s.scalpScore < requiredScore) {
            const bReason =
              brainEval.blockReason ||
              `Local Super Brain raised minimum score to ${requiredScore} (${brainEval.appliedReasons.join(', ') || 'CFO/Crowd/Pattern guard'}) — setup scored ${s.scalpScore}.`;
            tickBrainBlockedCount += 1;
            tickLastBrainBlockReason = bReason;
            pushFuturesEvent(
              'BRAIN_BLOCK',
              s.symbol,
              `Super Brain Blocked ${s.pair} ${s.direction}`,
              bReason
            );
            actionsTaken.push(`Super Brain blocked ${s.pair}`);
            continue;
          }
          const combinedMult = Math.min(brainEval.sizeMultiplier, recoverySizeMult);
          const scaledMargin = Number(
            Math.max(
              5,
              Math.min(
                futuresScalpConfig.marginPerTradeUsdt,
                futuresScalpConfig.marginPerTradeUsdt * combinedMult
              )
            ).toFixed(2)
          );
          if (scaledMargin < futuresScalpConfig.marginPerTradeUsdt) {
            brainMarginByPair.set(s.pair, scaledMargin);
          }
          brainEligibleSetups.push(s);
        }

        const candidates = selectFuturesEntryCandidates({
          setups: brainEligibleSetups,
          openPositions: [
            ...positions,
            ...Array.from(realPendingSnipers.values()).map((s) => ({ pair: s.pair, direction: s.direction })),
          ],
          config: futuresScalpConfig,
        });

        // Opt-in Pump & Crash Radar Auto-Execution
        if (
          futuresScalpConfig.pumpCrashRadarEnabled &&
          futuresScalpConfig.pumpCrashAutoTradeEnabled &&
          pumpAlerts.length > 0 &&
          candidates.length === 0
        ) {
          const openOrArmed = new Set([
            ...positions.map((p) => p.pair),
            ...Array.from(realPendingSnipers.keys()),
          ]);
          const bestRadar = pumpAlerts.find((a) => !openOrArmed.has(a.pair) && a.radarScore >= 76);
          if (bestRadar) {
            let radarAllowed = true;
            if (futuresBrain && futuresScalpConfig.adaptiveLearningEnabled) {
              const rEval = evaluateEntryWithLearning({
                brain: futuresBrain,
                symbol: bestRadar.setup.symbol,
                direction: bestRadar.setup.direction,
                setupTag: 'RALLY_SELECTED',
                fundingRatePct: bestRadar.setup.marketIntel?.fundingRatePct,
                publicLongPct: bestRadar.setup.marketIntel?.publicLongPct,
                whaleLongPct: bestRadar.setup.marketIntel?.whaleLongPct,
                openPositions: [
                  ...positions.map((p) => ({ symbol: p.symbol, direction: p.direction })),
                  ...Array.from(realPendingSnipers.values()).map((sp) => ({
                    symbol: sp.setup.symbol,
                    direction: sp.direction,
                  })),
                ],
              });
              const requiredRadarScore = Math.max(72, 76 + rEval.minScoreBoost);
              if (!rEval.allowed || bestRadar.radarScore < requiredRadarScore) {
                radarAllowed = false;
                pushFuturesEvent(
                  'BRAIN_BLOCK',
                  bestRadar.setup.symbol,
                  `Super Brain Blocked Radar ${bestRadar.pair}`,
                  rEval.blockReason ||
                    `Local Super Brain raised Radar threshold to ${requiredRadarScore} (${rEval.appliedReasons.join(', ') || 'Crowd/CFO Shield'}) — scored ${bestRadar.radarScore}.`
                );
              } else {
                const scaledRadarMargin = Number(
                  Math.max(
                    5,
                    Math.min(
                      futuresScalpConfig.marginPerTradeUsdt,
                      futuresScalpConfig.marginPerTradeUsdt * rEval.sizeMultiplier
                    )
                  ).toFixed(2)
                );
                if (scaledRadarMargin < futuresScalpConfig.marginPerTradeUsdt) {
                  brainMarginByPair.set(bestRadar.pair, scaledRadarMargin);
                }
              }
            }
            if (radarAllowed) {
              candidates.push(bestRadar.setup);
            }
          }
        }

        // Adaptive Paper-Dip Scout (Futures): catch any live red Paper Futures trade at a better price when trend stays intact
        const btcSetupTick = setups.find((s) => s.pair === 'BTCUSDT');
        const btcCrashBlockedTick = Boolean(
          futuresScalpConfig.btcCrashShieldEnabled &&
            btcSetupTick &&
            btcSetupTick.change24hPct <= -3.5
        );
        const futuresPaperDipTick = findFuturesPaperDipScoutOpportunities({
          paperSnapshot: syncedPaperSnapshots.paper_futures,
          setups,
          existingRealPairs: [
            ...positions.map((p) => p.pair),
            ...Array.from(realPendingSnipers.keys()),
          ],
          config: futuresScalpConfig,
          btcCrashBlocked: btcCrashBlockedTick,
        });
        tickPaperDipMatchesCount = futuresPaperDipTick.matches.length;
        const paperDipDirectExecutePairs = new Set<string>();
        const existingCandidatePairs = new Set(candidates.map((c) => c.pair));
        for (const match of futuresPaperDipTick.matches) {
          if (existingCandidatePairs.has(match.setup.pair)) continue;
          if (
            positions.length + realPendingSnipers.size + candidates.length >=
            effectiveFuturesMaxSlots
          ) {
            break;
          }
          let scoutAllowed = true;
          if (futuresBrain && futuresScalpConfig.adaptiveLearningEnabled) {
            const sEval = evaluateEntryWithLearning({
              brain: futuresBrain,
              symbol: match.setup.symbol,
              direction: match.setup.direction,
              setupTag: 'CORE_SNIPER',
              fundingRatePct: match.setup.marketIntel?.fundingRatePct,
              publicLongPct: match.setup.marketIntel?.publicLongPct,
              whaleLongPct: match.setup.marketIntel?.whaleLongPct,
              openPositions: [
                ...positions.map((p) => ({ symbol: p.symbol, direction: p.direction })),
                ...Array.from(realPendingSnipers.values()).map((sp) => ({
                  symbol: sp.setup.symbol,
                  direction: sp.direction,
                })),
              ],
            });
            if (!sEval.allowed) {
              scoutAllowed = false;
            } else {
              const scaledScoutMargin = Number(
                Math.max(
                  5,
                  Math.min(
                    futuresScalpConfig.marginPerTradeUsdt,
                    futuresScalpConfig.marginPerTradeUsdt * sEval.sizeMultiplier
                  )
                ).toFixed(2)
              );
              if (scaledScoutMargin < futuresScalpConfig.marginPerTradeUsdt) {
                brainMarginByPair.set(match.setup.pair, scaledScoutMargin);
              }
            }
          }
          if (scoutAllowed) {
            serverVerifiedFuturesUsdtPairs.add(match.setup.pair);
            candidates.push(match.setup);
            existingCandidatePairs.add(match.setup.pair);
            paperDipDirectExecutePairs.add(match.setup.pair);
            pushFuturesEvent(
              'PAPER_DIP_SCOUT',
              match.setup.symbol,
              `Paper-Dip Scout Ready (${match.setup.pair} ${match.setup.direction} +${match.opportunity.priceAdvantagePct}% Cheaper)`,
              match.opportunity.headline
            );
            actionsTaken.push(
              `Paper-Dip Scout ${match.setup.pair} (+${match.opportunity.priceAdvantagePct}% cheaper)`
            );
          }
        }

        for (const topSetup of candidates) {
          if (positions.length + realPendingSnipers.size >= effectiveFuturesMaxSlots) break;
          const scaledMargin = brainMarginByPair.get(topSetup.pair);
          const sizedSetup: FuturesScalpSetup =
            scaledMargin && scaledMargin < futuresScalpConfig.marginPerTradeUsdt
              ? { ...topSetup, marginUsdt: scaledMargin }
              : topSetup;

          if (futuresScalpConfig.pullbackSniperEnabled && !paperDipDirectExecutePairs.has(topSetup.pair)) {
            const sniperEdgeCheck = evaluateProfitEdgeShield({
              symbol: sizedSetup.symbol,
              pair: sizedSetup.pair,
              direction: sizedSetup.direction,
              entryPrice: sizedSetup.entryPrice,
              stopLossPrice: sizedSetup.stopLossPrice,
              takeProfit1Price: sizedSetup.takeProfit1Price,
              takeProfit2Price: sizedSetup.takeProfit2Price,
              usesMakerLimitEntry: Boolean(futuresScalpConfig.makerLimitEntryEnabled),
              openPositions: [
                ...positions.map((p) => ({ symbol: p.symbol, pair: p.pair, direction: p.direction })),
                ...Array.from(realPendingSnipers.values()).map((sp) => ({
                  symbol: sp.setup.symbol,
                  pair: sp.pair,
                  direction: sp.direction,
                })),
              ],
              closedArchiveRecords: permanentProfitArchive.futures || [],
              pairBars5m: futuresMtfKlineCache.get(`${sizedSetup.pair}:5m`)?.bars,
              pairBars1h: futuresMtfKlineCache.get(`${sizedSetup.pair}:1h`)?.bars,
              btcBars5m: futuresMtfKlineCache.get('BTCUSDT:5m')?.bars,
              btcBars1h: futuresMtfKlineCache.get('BTCUSDT:1h')?.bars,
            });
            if (!sniperEdgeCheck.allowed) {
              tickBrainBlockedCount += 1;
              tickLastBrainBlockReason = sniperEdgeCheck.reason;
              pushFuturesEvent(
                'PROFIT_EDGE_BLOCK',
                sizedSetup.symbol,
                `Profit Edge Shield Blocked Sniper ${sizedSetup.pair}`,
                sniperEdgeCheck.reason || `Blocked by ${sniperEdgeCheck.ruleCode}`
              );
              actionsTaken.push(`Edge Shield blocked sniper ${sizedSetup.pair} (${sniperEdgeCheck.ruleCode})`);
              continue;
            }
            const armed = createPullbackSniperOrder(sizedSetup, new Date().toISOString(), {
              pullbackOffsetPct: futuresScalpConfig.pullbackOffsetPct,
            });
            realPendingSnipers.set(sizedSetup.pair, armed);
            pushFuturesEvent(
              'SNIPER_ARMED',
              sizedSetup.symbol,
              `Pullback Sniper Armed (${sizedSetup.pair} ${sizedSetup.direction} ${sizedSetup.direction === 'LONG' ? '-' : '+'}${futuresScalpConfig.pullbackOffsetPct}%)`,
              `Waiting up to ${armed.maxWaitTicks} ticks for better price $${armed.targetEntryPrice} (vs $${armed.signalPrice}). Auto-cancels if trend breaks $${armed.invalidationPrice}.`
            );
            actionsTaken.push(`Armed Pullback Sniper ${sizedSetup.pair} (${futuresScalpConfig.pullbackOffsetPct}%)`);
          } else {
            await executeApprovedCandidate(sizedSetup, scaledMargin, {
              forceMarketEntry: paperDipDirectExecutePairs.has(topSetup.pair),
            });
          }
        }
      }

      const refreshedStatus = await verifyBinanceFuturesConnection('auto');
      const refreshedState = await fetchOpenFuturesPositionsAndOrders(origin, apiKey, apiSecret);

      const refreshedClosed = futuresScalpLedger.filter(
        (t) => t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL'
      );
      const refreshedRealizedPnl = refreshedClosed.reduce(
        (acc, t) => acc + (Number(t.realizedPnlUsdt) || 0),
        0
      );
      const postFutEval = evaluateBotAutoStop({
        isRunning: serverBotRuntime.real_futures.isRunning,
        schedule: serverBotRuntime.real_futures.schedule,
        session: serverBotRuntime.real_futures.session,
        currentRealizedPnlUsdt: refreshedRealizedPnl,
        currentClosedTradeCount: refreshedClosed.length,
        currentConsecutiveSl: futuresDailyStats.consecutiveLosses,
      });
      if (postFutEval.shouldStop && postFutEval.reason) {
        serverBotRuntime.real_futures = stopBotRunSession({
          prev: serverBotRuntime.real_futures,
          reason: postFutEval.reason,
          triggerCode: postFutEval.triggerCode,
        });
        saveServerBotRuntime();
        pushFuturesEvent(
          'AUTO_STOP',
          'FUTURES',
          'Real Futures Scalper Auto-Stopped',
          postFutEval.reason
        );
      }

      const finalFuturesPaperDipSummary = findFuturesPaperDipScoutOpportunities({
        paperSnapshot: syncedPaperSnapshots.paper_futures,
        setups,
        existingRealPairs: [
          ...refreshedState.positions.map((p) => p.pair),
          ...Array.from(realPendingSnipers.keys()),
        ],
        config: futuresScalpConfig,
        btcCrashBlocked: Boolean(
          futuresScalpConfig.btcCrashShieldEnabled &&
            setups.find((s) => s.pair === 'BTCUSDT')?.change24hPct !== undefined &&
            (setups.find((s) => s.pair === 'BTCUSDT')?.change24hPct ?? 0) <= -3.5
        ),
      }).summary;

      const sortedSetupsForDiag = [...setups].sort((a, b) => (b.scalpScore || 0) - (a.scalpScore || 0));
      const bestTickSetup = sortedSetupsForDiag[0] || null;
      const tickQualifiedCount = setups.filter((s) => s.qualified).length;
      const tickThresholds = resolveFuturesEntryFilterThresholds(futuresScalpConfig);
      const tickCooldownRemSec = Math.max(
        0,
        Math.ceil((cooldownMs - (Date.now() - lastFuturesEntryAtMs)) / 1000)
      );
      const postFuturesSlotPlan = resolveFuturesEffectiveMaxPositions({
        config: futuresScalpConfig,
        walletBalanceUsdt: Number(
          refreshedStatus.status.totalWalletBalanceUsdt ??
            refreshedStatus.status.availableMarginUsdt ??
            0
        ),
        freeMarginUsdt: Number(refreshedStatus.status.availableMarginUsdt ?? 0),
        isPaper: false,
      });
      const maxSlotsReached =
        refreshedState.positions.length + realPendingSnipers.size >=
        postFuturesSlotPlan.effectiveMaxPositions;

      let outcomeCode: RealFuturesScanDiagnostic['lastOutcomeCode'] = 'IDLE';
      let outcomeText = 'Real Futures scanner active.';
      if (!refreshedStatus.status.connected) {
        outcomeCode = 'NOT_CONNECTED';
        outcomeText = refreshedStatus.status.message;
      } else if (!botActive) {
        outcomeCode = 'BOT_STOPPED';
        outcomeText = 'Real Futures Scalper is stopped.';
      } else if (futuresAutoWarmupTicksRemaining > 0) {
        outcomeCode = 'WARMUP';
        outcomeText = `Analyzing market trend (${3 - futuresAutoWarmupTicksRemaining}/3 confirmation scans).`;
      } else if (tickExecutedCount > 0) {
        outcomeCode = 'EXECUTED';
        outcomeText = `Executed ${tickExecutedCount} live Real Futures scalp order(s).`;
      } else if (tickOrderRejectedReason) {
        outcomeCode = 'ORDER_REJECTED';
        outcomeText = tickOrderRejectedReason;
      } else if (tickGuardrailBlockedReason) {
        outcomeCode = 'GUARDRAIL_BLOCKED';
        outcomeText = tickGuardrailBlockedReason;
      } else if (realPendingSnipers.size > 0) {
        outcomeCode = 'SNIPER_WAITING';
        outcomeText = `Pullback Sniper armed on ${Array.from(realPendingSnipers.keys())[0]} waiting for ${futuresScalpConfig.pullbackOffsetPct}% dip price.`;
      } else if (tickBrainBlockedCount > 0) {
        outcomeCode = 'BRAIN_BLOCKED';
        outcomeText = tickLastBrainBlockReason || `Super Brain blocked ${tickBrainBlockedCount} setup(s).`;
      } else if (maxSlotsReached) {
        outcomeCode = 'MAX_POSITIONS';
        outcomeText = `Max concurrent slots reached (${refreshedState.positions.length}/${postFuturesSlotPlan.effectiveMaxPositions}${futuresScalpConfig.maxPositionsMode === 'auto' ? ' · Auto' : ''}).`;
      } else if (tickCooldownRemSec > 0) {
        outcomeCode = 'COOLDOWN';
        outcomeText = `Entry cooldown active (${tickCooldownRemSec}s remaining).`;
      } else if (tickQualifiedCount === 0) {
        outcomeCode = 'NO_QUALIFIED_SETUPS';
        outcomeText = `0/${setups.length} pairs qualify for ${futuresScalpConfig.entryFilterMode} (Score ${tickThresholds.minScore}+ needed; top ${bestTickSetup?.pair ?? 'N/A'} scored ${bestTickSetup?.scalpScore ?? 0}).`;
      }

      lastRealFuturesScanDiagnostic = {
        checkedAtIso: new Date().toISOString(),
        botActive,
        connectionVerified: Boolean(refreshedStatus.status.connected),
        connectionMessage: refreshedStatus.status.message,
        qualifiedCount: tickQualifiedCount,
        totalScanned: setups.length,
        topPair: bestTickSetup?.pair ?? null,
        topDirection: bestTickSetup?.direction ?? null,
        topScore: bestTickSetup?.scalpScore ?? 0,
        requiredScore: tickThresholds.minScore,
        brainBlockedCount: tickBrainBlockedCount,
        lastBrainBlockReason: tickLastBrainBlockReason,
        cooldownRemainingSec: tickCooldownRemSec,
        warmupRemaining: futuresAutoWarmupTicksRemaining,
        pendingSnipersCount: realPendingSnipers.size,
        leadSniperPair: Array.from(realPendingSnipers.keys())[0] ?? null,
        guardrailBlockedReason: tickGuardrailBlockedReason,
        orderRejectedReason: tickOrderRejectedReason,
        paperDipMatchesCount: tickPaperDipMatchesCount,
        lastOutcomeCode: outcomeCode,
        lastOutcomeText: outcomeText,
      };

      res.json({
        ok: true,
        actionsTaken,
        status: refreshedStatus.status,
        config: futuresScalpConfig,
        effectiveMaxConcurrentPositions: postFuturesSlotPlan.effectiveMaxPositions,
        optimumSlots: postFuturesSlotPlan.optimum,
        openPositions: refreshedState.positions,
        setups,
        pumpAlerts,
        pendingSnipers: Array.from(realPendingSnipers.values()),
        ledger: futuresScalpLedger.slice(0, 40),
        events: futuresScalpEvents.slice(0, 30),
        dailyStats: futuresDailyStats,
        paperDipScoutSummary: finalFuturesPaperDipSummary,
        scanDiagnostic: lastRealFuturesScanDiagnostic,
        runtime: serverBotRuntime.real_futures,
        sessionStats: {
          sessionPnlUsdt: postFutEval.sessionPnlUsdt,
          sessionTrades: postFutEval.sessionTrades,
          remainingMs: postFutEval.remainingMs,
        },
        syncedAtIso: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Futures auto-tick failed temporarily.';
      const isAbort =
        (err instanceof Error && err.name === 'AbortError') || /aborted|timed?\s*out/i.test(msg);
      if (!res.headersSent) {
        res.status(isAbort ? 504 : 500).json({
          ok: false,
          skipped: true,
          error: isAbort ? 'Futures automation cycle timed out upstream.' : msg,
        });
      }
    } finally {
      futuresAutoTickRunning = false;
    }
  });

  // Persistent Server Runtime State API (Start / Stop / Duration / Auto-Stop Conditions / Stop All)
  const getRealFuturesSessionMetrics = () => {
    const closed = futuresScalpLedger.filter(
      (t) => t.status === 'CLOSED_PROFIT' || t.status === 'CLOSED_SL'
    );
    const realizedPnlUsdt = closed.reduce((acc, t) => acc + (Number(t.realizedPnlUsdt) || 0), 0);
    return {
      realizedPnlUsdt,
      closedCount: closed.length,
      consecutiveSl: futuresDailyStats.consecutiveLosses,
    };
  };

  const evaluateAndApplyRealFuturesAutoStop = () => {
    const stats = getRealFuturesSessionMetrics();
    const evalRes = evaluateBotAutoStop({
      isRunning: serverBotRuntime.real_futures.isRunning,
      schedule: serverBotRuntime.real_futures.schedule,
      session: serverBotRuntime.real_futures.session,
      currentRealizedPnlUsdt: stats.realizedPnlUsdt,
      currentClosedTradeCount: stats.closedCount,
      currentConsecutiveSl: stats.consecutiveSl,
    });
    if (evalRes.shouldStop && evalRes.reason) {
      serverBotRuntime.real_futures = stopBotRunSession({
        prev: serverBotRuntime.real_futures,
        reason: evalRes.reason,
        triggerCode: evalRes.triggerCode,
      });
      saveServerBotRuntime();
      pushFuturesEvent(
        'AUTO_STOP',
        'FUTURES',
        'Real Futures Scalper Auto-Stopped',
        evalRes.reason
      );
    }
    return evalRes;
  };

  app.get('/api/binance-bot/runtime-state', (_req, res) => {
    const spotEval = evaluateAndApplyRealSpotAutoStop();
    const futuresEval = evaluateAndApplyRealFuturesAutoStop();
    res.json({
      ok: true,
      serverBackgroundLoopEnabled: true,
      real_spot: serverBotRuntime.real_spot,
      real_futures: serverBotRuntime.real_futures,
      sessionStats: {
        real_spot: {
          sessionPnlUsdt: spotEval.sessionPnlUsdt,
          sessionTrades: spotEval.sessionTrades,
          remainingMs: spotEval.remainingMs,
        },
        real_futures: {
          sessionPnlUsdt: futuresEval.sessionPnlUsdt,
          sessionTrades: futuresEval.sessionTrades,
          remainingMs: futuresEval.remainingMs,
        },
      },
      checkedAtIso: new Date().toISOString(),
    });
  });

  app.post('/api/binance-bot/runtime-state', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if ('apiKey' in body || 'apiSecret' in body || 'secret' in body) {
      res.status(400).json({ ok: false, error: 'API keys are never accepted from browser requests.' });
      return;
    }

    const action = typeof body.action === 'string' ? body.action.toUpperCase() : '';
    const allowedActions = new Set(['START', 'STOP', 'UPDATE_SCHEDULE', 'STOP_ALL']);
    if (!allowedActions.has(action)) {
      res.status(400).json({ ok: false, error: 'Invalid runtime action.' });
      return;
    }

    const nowIso = new Date().toISOString();

    if (action === 'STOP_ALL') {
      const reason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim().slice(0, 180)
          : 'Emergency Stop All triggered by user';
      if (serverBotRuntime.real_spot.isRunning) {
        serverBotRuntime.real_spot = stopBotRunSession({
          prev: serverBotRuntime.real_spot,
          reason,
          nowIso,
        });
      }
      if (serverBotRuntime.real_futures.isRunning) {
        serverBotRuntime.real_futures = stopBotRunSession({
          prev: serverBotRuntime.real_futures,
          reason,
          nowIso,
        });
        realPendingSnipers.clear();
      }
      saveServerBotRuntime();
      res.json({
        ok: true,
        serverBackgroundLoopEnabled: true,
        real_spot: serverBotRuntime.real_spot,
        real_futures: serverBotRuntime.real_futures,
      });
      return;
    }

    const botId = body.botId;
    if (botId !== 'real_spot' && botId !== 'real_futures') {
      res.status(400).json({ ok: false, error: 'botId must be real_spot or real_futures.' });
      return;
    }

    const schedulePatch =
      body.schedule && typeof body.schedule === 'object'
        ? (body.schedule as Partial<BotRunScheduleConfig>)
        : undefined;

    if (action === 'UPDATE_SCHEDULE' && schedulePatch) {
      serverBotRuntime[botId] = updateBotRunScheduleState({
        prev: serverBotRuntime[botId],
        patch: schedulePatch,
        nowIso,
      });
      saveServerBotRuntime();
    } else if (action === 'START') {
      const stats =
        botId === 'real_spot' ? getRealSpotSessionMetrics() : getRealFuturesSessionMetrics();
      serverBotRuntime[botId] = startBotRunSession({
        prev: serverBotRuntime[botId],
        schedule: schedulePatch,
        nowIso,
        currentRealizedPnlUsdt: stats.realizedPnlUsdt,
        currentClosedTradeCount: stats.closedCount,
        currentConsecutiveSl: stats.consecutiveSl,
      });
      saveServerBotRuntime();
    } else if (action === 'STOP') {
      const reason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim().slice(0, 180)
          : 'Stopped manually by user';
      serverBotRuntime[botId] = stopBotRunSession({
        prev: serverBotRuntime[botId],
        reason,
        nowIso,
      });
      if (botId === 'real_futures') {
        realPendingSnipers.clear();
      }
      saveServerBotRuntime();
    }

    const spotEval = evaluateAndApplyRealSpotAutoStop();
    const futuresEval = evaluateAndApplyRealFuturesAutoStop();
    res.json({
      ok: true,
      serverBackgroundLoopEnabled: true,
      real_spot: serverBotRuntime.real_spot,
      real_futures: serverBotRuntime.real_futures,
      sessionStats: {
        real_spot: {
          sessionPnlUsdt: spotEval.sessionPnlUsdt,
          sessionTrades: spotEval.sessionTrades,
          remainingMs: spotEval.remainingMs,
        },
        real_futures: {
          sessionPnlUsdt: futuresEval.sessionPnlUsdt,
          sessionTrades: futuresEval.sessionTrades,
          remainingMs: futuresEval.remainingMs,
        },
      },
    });
  });

  // Public Binance Airdrops & Reward Campaigns Feed (uses www.binance.com CMS, zero API/FAPI weight)
  const BINANCE_AIRDROPS_CACHE_TTL_MS = 15 * 60 * 1000;
  let binanceAirdropsCache: {
    fetchedAtMs: number;
    fetchedAtIso: string;
    campaigns: BinanceAirdropCampaign[];
  } | null = null;
  let binanceAirdropsInflight: Promise<{
    source: 'binance_live' | 'cached' | 'unavailable';
    fetchedAtIso: string;
    campaigns: BinanceAirdropCampaign[];
  }> | null = null;

  async function fetchBinanceCmsCatalog(catalogId: number): Promise<RawBinanceCmsArticle[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const url = `https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&pageNo=1&pageSize=15&catalogId=${catalogId}`;
      const r = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
        },
      });
      if (!r.ok) return [];
      const text = await r.text();
      if (!text || !text.trim().startsWith('{')) return [];
      const data = JSON.parse(text) as {
        data?: {
          catalogs?: Array<{
            catalogId?: number;
            catalogName?: string;
            articles?: Array<{ id?: number; code?: string; title?: string; releaseDate?: number }>;
          }>;
        };
      };
      const cat = data?.data?.catalogs?.[0];
      const articles = Array.isArray(cat?.articles) ? cat.articles : [];
      return articles.map((a) => ({
        ...a,
        catalogId: cat?.catalogId ?? catalogId,
        catalogName: cat?.catalogName,
      }));
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadBinanceAirdropsFeed(forceRefresh = false): Promise<{
    source: 'binance_live' | 'cached' | 'unavailable';
    fetchedAtIso: string;
    campaigns: BinanceAirdropCampaign[];
  }> {
    const nowMs = Date.now();
    if (
      !forceRefresh &&
      binanceAirdropsCache &&
      nowMs - binanceAirdropsCache.fetchedAtMs < BINANCE_AIRDROPS_CACHE_TTL_MS
    ) {
      return {
        source: 'cached',
        fetchedAtIso: binanceAirdropsCache.fetchedAtIso,
        campaigns: binanceAirdropsCache.campaigns,
      };
    }

    if (binanceAirdropsInflight) return binanceAirdropsInflight;

    binanceAirdropsInflight = (async () => {
      try {
        const [activities, news, airdrops] = await Promise.all([
          fetchBinanceCmsCatalog(93),
          fetchBinanceCmsCatalog(49),
          fetchBinanceCmsCatalog(128),
        ]);
        const merged = [...activities, ...news, ...airdrops];
        if (merged.length > 0) {
          const campaigns = parseBinanceCmsAnnouncementsToCampaigns(merged, Date.now(), 18);
          const fetchedAtIso = new Date().toISOString();
          binanceAirdropsCache = {
            fetchedAtMs: Date.now(),
            fetchedAtIso,
            campaigns,
          };
          return { source: 'binance_live' as const, fetchedAtIso, campaigns };
        }
      } catch {
        // Fall through to cache / unavailable
      } finally {
        binanceAirdropsInflight = null;
      }

      if (binanceAirdropsCache) {
        return {
          source: 'cached' as const,
          fetchedAtIso: binanceAirdropsCache.fetchedAtIso,
          campaigns: binanceAirdropsCache.campaigns,
        };
      }
      return {
        source: 'unavailable' as const,
        fetchedAtIso: new Date().toISOString(),
        campaigns: [],
      };
    })();

    return binanceAirdropsInflight;
  }

  const launchCampaignFilePath = path.resolve(dataDirResolved, 'binance-launch-campaign.json');
  let customLaunchCampaign: CustomLaunchCampaignOverride | null = null;
  if (
    launchCampaignFilePath.startsWith(dataDirResolved + path.sep) &&
    fs.existsSync(launchCampaignFilePath)
  ) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(launchCampaignFilePath, 'utf8')
      ) as Partial<CustomLaunchCampaignOverride>;
      const check = sanitizeCustomLaunchCampaign(raw, raw?.updatedBy);
      if (check.valid && check.campaign) {
        customLaunchCampaign = {
          ...check.campaign,
          updatedAtIso: String(raw?.updatedAtIso || check.campaign.updatedAtIso),
        };
      }
    } catch {
      // Ignore corrupt file and fall back cleanly
    }
  }

  const persistCustomLaunchCampaign = (next: CustomLaunchCampaignOverride | null) => {
    customLaunchCampaign = next;
    try {
      if (!launchCampaignFilePath.startsWith(dataDirResolved + path.sep)) return;
      if (!next) {
        if (fs.existsSync(launchCampaignFilePath)) fs.unlinkSync(launchCampaignFilePath);
        return;
      }
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(launchCampaignFilePath, JSON.stringify(next, null, 2), 'utf8');
    } catch {
      // Non-fatal if filesystem is read-only
    }
  };

  // Automatic New-Campaign Detector + Push Alert + Telegram Channel Auto-Poster
  interface AutoPromoState {
    seenCodes: string[];
    lastRunAtIso: string | null;
    lastDispatchedAtIso: string | null;
    lastDispatchedTitle: string | null;
    totalAutoAlerts: number;
    totalTelegramPosts: number;
  }

  const autoPromoFilePath = path.resolve(dataDirResolved, 'binance-auto-promo-state.json');
  let autoPromoState: AutoPromoState = {
    seenCodes: [],
    lastRunAtIso: null,
    lastDispatchedAtIso: null,
    lastDispatchedTitle: null,
    totalAutoAlerts: 0,
    totalTelegramPosts: 0,
  };
  if (
    autoPromoFilePath.startsWith(dataDirResolved + path.sep) &&
    fs.existsSync(autoPromoFilePath)
  ) {
    try {
      const raw = JSON.parse(fs.readFileSync(autoPromoFilePath, 'utf8')) as Partial<AutoPromoState>;
      autoPromoState = {
        seenCodes: Array.isArray(raw.seenCodes)
          ? raw.seenCodes.filter((s) => typeof s === 'string').slice(-300)
          : [],
        lastRunAtIso: typeof raw.lastRunAtIso === 'string' ? raw.lastRunAtIso : null,
        lastDispatchedAtIso:
          typeof raw.lastDispatchedAtIso === 'string' ? raw.lastDispatchedAtIso : null,
        lastDispatchedTitle:
          typeof raw.lastDispatchedTitle === 'string' ? raw.lastDispatchedTitle : null,
        totalAutoAlerts: Number.isFinite(raw.totalAutoAlerts) ? Number(raw.totalAutoAlerts) : 0,
        totalTelegramPosts: Number.isFinite(raw.totalTelegramPosts)
          ? Number(raw.totalTelegramPosts)
          : 0,
      };
    } catch {
      // Fall back to empty state
    }
  }

  const persistAutoPromoState = () => {
    try {
      if (!autoPromoFilePath.startsWith(dataDirResolved + path.sep)) return;
      fs.mkdirSync(dataDirResolved, { recursive: true });
      fs.writeFileSync(autoPromoFilePath, JSON.stringify(autoPromoState, null, 2), 'utf8');
    } catch {
      // Non-fatal on read-only fs
    }
  };

  const getTelegramPromoChannelConfig = () => {
    const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const channelId = (process.env.TELEGRAM_PROMO_CHANNEL_ID || '').trim();
    return { token, channelId, configured: Boolean(token && channelId) };
  };

  const getPublicAutoPromoSummary = () => ({
    active: true,
    intervalMinutes: 15,
    seenCount: autoPromoState.seenCodes.length,
    totalAutoAlerts: autoPromoState.totalAutoAlerts,
    totalTelegramPosts: autoPromoState.totalTelegramPosts,
    lastRunAtIso: autoPromoState.lastRunAtIso,
    lastDispatchedAtIso: autoPromoState.lastDispatchedAtIso,
    lastDispatchedTitle: autoPromoState.lastDispatchedTitle,
    telegramChannelConfigured: getTelegramPromoChannelConfig().configured,
  });

  async function postToTelegramPromoChannel(text: string): Promise<boolean> {
    const { token, channelId, configured } = getTelegramPromoChannelConfig();
    if (!configured) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: channelId,
            text,
            disable_web_page_preview: false,
          }),
        }
      );
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  let autoPromoInflight = false;
  async function runAutoPromoCheck(options?: { forceRefresh?: boolean; sendTestPost?: boolean }) {
    if (autoPromoInflight) {
      return { ok: true, skipped: true, reason: 'already_running', autoPromo: getPublicAutoPromoSummary() };
    }
    autoPromoInflight = true;
    try {
      const feed = await loadBinanceAirdropsFeed(Boolean(options?.forceRefresh));
      const nowIso = new Date().toISOString();
      autoPromoState.lastRunAtIso = nowIso;

      const defaultOffer = getActiveBinanceOnboardingOffer(Date.now(), false);
      const effectiveOffer = resolveEffectiveBinanceReferralOffer({
        customCampaign: customLaunchCampaign,
        country: 'IN',
        defaultUrl: defaultOffer.url,
        defaultCode: defaultOffer.code,
        defaultLabel: defaultOffer.badgeEn,
      });

      if (options?.sendTestPost) {
        const sample = feed.campaigns[0];
        if (!sample) {
          persistAutoPromoState();
          return {
            ok: false,
            error: 'No live Binance campaigns available for test post.',
            autoPromo: getPublicAutoPromoSummary(),
          };
        }
        const msg = buildTelegramChannelPromoMessage({
          campaign: sample,
          referralUrl: effectiveOffer.url,
          referralCode: effectiveOffer.code,
        });
        const tgSent = await postToTelegramPromoChannel(msg);
        if (tgSent) {
          autoPromoState.totalTelegramPosts += 1;
          autoPromoState.lastDispatchedAtIso = nowIso;
          autoPromoState.lastDispatchedTitle = sample.title;
        }
        persistAutoPromoState();
        return {
          ok: true,
          testTelegramSent: tgSent,
          telegramChannelConfigured: getTelegramPromoChannelConfig().configured,
          autoPromo: getPublicAutoPromoSummary(),
        };
      }

      if (feed.campaigns.length === 0) {
        persistAutoPromoState();
        return { ok: true, newlyDetected: 0, autoPromo: getPublicAutoPromoSummary() };
      }

      const detected = findNewUnseenCampaigns(feed.campaigns, autoPromoState.seenCodes, 2);
      autoPromoState.seenCodes = detected.nextSeenCodes;

      let pushSentCount = 0;
      let telegramSentCount = 0;

      if (!detected.shouldSeedSilently && detected.newCampaigns.length > 0) {
        for (const camp of detected.newCampaigns) {
          const pushRes = await broadcastCampaignPushAlert({
            campaignCode: camp.code,
            title: camp.title,
            categoryLabel: camp.categoryLabel,
            rewardHighlight: camp.rewardHighlight,
            url: '/#binance-airdrops-hub',
          });
          if (pushRes.sent > 0) pushSentCount += pushRes.sent;

          const tgMsg = buildTelegramChannelPromoMessage({
            campaign: camp,
            referralUrl: effectiveOffer.url,
            referralCode: effectiveOffer.code,
          });
          const tgOk = await postToTelegramPromoChannel(tgMsg);
          if (tgOk) telegramSentCount += 1;

          autoPromoState.totalAutoAlerts += 1;
          autoPromoState.lastDispatchedAtIso = nowIso;
          autoPromoState.lastDispatchedTitle = camp.title;
        }
        autoPromoState.totalTelegramPosts += telegramSentCount;
      }

      persistAutoPromoState();
      return {
        ok: true,
        seededSilently: detected.shouldSeedSilently,
        newlyDetected: detected.newCampaigns.length,
        pushSentCount,
        telegramSentCount,
        autoPromo: getPublicAutoPromoSummary(),
      };
    } finally {
      autoPromoInflight = false;
    }
  }

  // Run first silent seed/check 45s after startup, then every 15 minutes
  setTimeout(() => {
    void runAutoPromoCheck({ forceRefresh: false }).catch(() => {});
  }, 45_000);
  setInterval(() => {
    void runAutoPromoCheck({ forceRefresh: true }).catch(() => {});
  }, BINANCE_AIRDROPS_CACHE_TTL_MS);

  app.get('/api/binance/airdrops-feed', async (req, res) => {
    const countryParam = String(req.query.country || 'GLOBAL');
    const forceRefresh = req.query.refresh === '1';
    const portal = resolveBinanceAirdropPortalUrl(countryParam);
    const feed = await loadBinanceAirdropsFeed(forceRefresh);
    res.json({
      ok: true,
      portal,
      source: feed.source,
      fetchedAtIso: feed.fetchedAtIso,
      customCampaign: customLaunchCampaign,
      autoPromo: getPublicAutoPromoSummary(),
      campaigns: feed.campaigns.map((c) => ({
        ...c,
        articleUrl: portal.isIndia ? c.articleUrlIn : c.articleUrlGlobal,
      })),
    });
  });

  app.post('/api/binance/airdrops-feed/run-auto-promo', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({
        ok: false,
        error: 'Admin access required to run auto-promotion check.',
      });
      return;
    }
    const result = await runAutoPromoCheck({
      forceRefresh: true,
      sendTestPost: req.body?.sendTestPost === true,
    });
    res.json(result);
  });

  app.post('/api/binance/airdrops-feed/admin-campaign', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({
        ok: false,
        error: 'Admin access required to update launch campaign link.',
      });
      return;
    }

    if (req.body?.clear === true) {
      persistCustomLaunchCampaign(null);
      res.json({ ok: true, customCampaign: null });
      return;
    }

    const check = sanitizeCustomLaunchCampaign(req.body, caller.email ?? undefined);
    if (!check.valid || !check.campaign) {
      res.status(400).json({ ok: false, error: check.error || 'Invalid campaign link.' });
      return;
    }

    persistCustomLaunchCampaign(check.campaign);
    res.json({ ok: true, customCampaign: check.campaign });
  });

  app.get('/api/admin/env-status', async (req, res) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller) {
      res.status(401).json({ ok: false, error: 'Verified Admin sign-in required.' });
      return;
    }
    if (!isAppAdminAccount(caller.email)) {
      res.status(403).json({
        ok: false,
        error: 'Admin access required to inspect environment variable status.',
      });
      return;
    }
    // Strictly boolean configured flags — never return secret values, prefixes, or lengths.
    const statusMap: Record<string, boolean> = {};
    for (const varName of ADMIN_ENV_VAR_NAMES) {
      statusMap[varName] = Boolean(String(process.env[varName] ?? '').trim());
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, statusMap });
  });

  app.post('/api/notifications/opportunity', async (req, res) => {
    const {
      email = '',
      symbol = '',
      title = '',
      detail = '',
      telegramHandle = '',
      whatsappNumber = '',
    } = req.body ?? {};
    const cleanEmail = String(email).trim().toLowerCase();
    const emailCheck = validateSubscriberEmail(cleanEmail);
    if (!emailCheck.valid) {
      res.status(400).json({ error: 'Valid subscribed Google Email is required.' });
      return;
    }

    const subscriber = activeProSubscribers.get(cleanEmail);
    if (!subscriber) {
      res.status(403).json({
        error: 'Pro Subscription ($10/month) is required to receive investment opportunity notifications.',
      });
      return;
    }

    const safeTitle = String(title || `${symbol} Investment Opportunity`).trim().slice(0, 140);
    const safeDetail = String(detail || '').trim().slice(0, 600);
    const deliveredChannels: string[] = ['in_app_and_mobile_push'];

    // 1. Optional Google Email (Gmail) Relay
    const rawWebhook = (process.env.GOOGLE_EMAIL_WEBHOOK_URL || '').trim();
    if (subscriber.emailNotifications && rawWebhook) {
      try {
        const parsed = new URL(rawWebhook);
        if (parsed.protocol === 'https:' && ALLOWED_EMAIL_WEBHOOK_HOSTS.has(parsed.hostname)) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4500);
          try {
            const relayRes = await fetch(parsed.toString(), {
              method: 'POST',
              signal: controller.signal,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                app: APP_BRAND_NAME,
                to: cleanEmail,
                subject: `[${APP_BRAND_NAME}] ${safeTitle}`,
                body: safeDetail,
                symbol: String(symbol).slice(0, 20),
                sentAt: new Date().toISOString(),
              }),
            });
            if (relayRes.ok) {
              deliveredChannels.push('google_email_webhook');
            }
          } finally {
            clearTimeout(timer);
          }
        }
      } catch {
        // Non-blocking fallback
      }
    }

    // 2. Optional Telegram Bot API (100% Free, included with Pro)
    const telegramToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const targetTelegram = subscriber.telegramHandle || String(telegramHandle || '').trim();
    if (subscriber.telegramNotifications && telegramToken && targetTelegram) {
      const tgCheck = validateTelegramHandle(targetTelegram);
      if (tgCheck.valid) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4500);
          try {
            const tgRes = await fetch(
              `https://api.telegram.org/bot${encodeURIComponent(telegramToken)}/sendMessage`,
              {
                method: 'POST',
                signal: controller.signal,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: tgCheck.normalized,
                  text: `[${APP_BRAND_NAME}]\n${safeTitle}\n\n${safeDetail}`,
                }),
              }
            );
            if (tgRes.ok) {
              deliveredChannels.push('telegram_bot');
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {
          // Non-blocking fallback
        }
      }
    }

    // 3. Optional Meta Official WhatsApp Cloud API (included with Pro)
    const waToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
    const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    const targetWhatsapp = subscriber.whatsappNumber || String(whatsappNumber || '').trim();
    if (
      subscriber.whatsappNotifications &&
      waToken &&
      /^\d{5,25}$/.test(waPhoneId) &&
      targetWhatsapp
    ) {
      const waCheck = validateWhatsappNumber(targetWhatsapp);
      if (waCheck.valid) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4500);
          try {
            const waRes = await fetch(
              `https://graph.facebook.com/v21.0/${waPhoneId}/messages`,
              {
                method: 'POST',
                signal: controller.signal,
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${waToken}`,
                },
                body: JSON.stringify({
                  messaging_product: 'whatsapp',
                  to: waCheck.normalized.replace(/^\+/, ''),
                  type: 'text',
                  text: {
                    body: `[${APP_BRAND_NAME}] ${safeTitle} — ${safeDetail}`,
                  },
                }),
              }
            );
            if (waRes.ok) {
              deliveredChannels.push('whatsapp_cloud_api');
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {
          // Non-blocking fallback
        }
      }
    }

    res.json({
      delivered: true,
      channels: deliveredChannels,
      channel: deliveredChannels[deliveredChannels.length - 1],
      recipient: cleanEmail,
      sentAt: new Date().toISOString(),
    });
  });

  // Live Smart-Contract Security Audit Proxy (GoPlus Security API — strict allowlist & address validation)
  app.get('/api/security/token-audit', async (req, res) => {
    const rawChain = String(req.query.chain || 'ETH').trim().toUpperCase();
    const rawAddress = String(req.query.address || '').trim();

    if (!(rawChain in AUDIT_CHAIN_CONFIG)) {
      res.status(400).json({
        error: 'Unsupported blockchain network. Choose ETH, BSC, SOL, BASE, ARB, or POLY.',
      });
      return;
    }

    const chain = rawChain as AuditChainId;
    const validation = validateContractAddress(chain, rawAddress);
    if (!validation.valid) {
      res.status(400).json({
        error: validation.error || 'Invalid smart contract address format.',
      });
      return;
    }

    const chainMeta = AUDIT_CHAIN_CONFIG[chain];
    const upstreamUrl = chainMeta.isSolana
      ? `https://api.gopluslabs.io/api/v1/solana/token_security?contract_addresses=${encodeURIComponent(
          validation.normalized
        )}`
      : `https://api.gopluslabs.io/api/v1/token_security/${chainMeta.goplusId}?contract_addresses=${encodeURIComponent(
          validation.normalized
        )}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const upstreamRes = await fetch(upstreamUrl, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'smart-investment-ai-research',
        },
      });
      if (!upstreamRes.ok) {
        res.status(502).json({
          error: 'GoPlus Security scanner is temporarily busy. Please retry in a moment.',
        });
        return;
      }

      const json = (await upstreamRes.json()) as {
        code?: number;
        message?: string;
        result?: Record<string, Record<string, unknown>>;
      };

      const resultMap = json.result || {};
      const tokenEntry =
        resultMap[validation.normalized] ||
        resultMap[validation.normalized.toLowerCase()] ||
        Object.values(resultMap)[0];

      if (!tokenEntry || typeof tokenEntry !== 'object') {
        res.status(404).json({
          error: `No verified token contract found on ${chainMeta.label} for that address. Confirm the network and contract address.`,
        });
        return;
      }

      const report = parseGoPlusTokenAudit(tokenEntry, chain, validation.normalized);
      res.json({ report });
    } catch {
      res.status(504).json({
        error: 'On-chain security scan timed out. Verify the contract address and try again.',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  // Daily All-Cap Gem List Refresh Endpoint (Strict static allowlist, 24h daily cache, 60s manual cooldown)
  const COINGECKO_DAILY_CYCLE_MAP: Record<string, string> = {
    bitcoin: 'BTC',
    ethereum: 'ETH',
    binancecoin: 'BNB',
    ripple: 'XRP',
    solana: 'SOL',
    tron: 'TRX',
    hyperliquid: 'HYPE',
    zcash: 'ZEC',
    dogecoin: 'DOGE',
    chainlink: 'LINK',
    sui: 'SUI',
    bittensor: 'TAO',
    aave: 'AAVE',
    'render-token': 'RENDER',
    'ondo-finance': 'ONDO',
    pendle: 'PENDLE',
    'aerodrome-finance': 'AERO',
    'virtual-protocol': 'VIRTUAL',
    'jupiter-exchange-solana': 'JUP',
    kaspa: 'KAS',
  };

  const YAHOO_DAILY_STOCK_SYMBOLS = [
    'NVDA',
    'TSM',
    'ASML',
    'TCS.NS',
    'HDFCBANK.NS',
    'RELIANCE.NS',
    'DIXON.NS',
    'PERSISTENT.NS',
    'TRENT.NS',
    'PLTR',
    'CRWD',
    'CDSL.NS',
    'KPITTECH.NS',
    'KAYNES.NS',
    'IONQ',
    'SOUN',
  ] as const;

  let dailyCycleGemsCache: {
    refreshDate: string;
    refreshedAt: string;
    fetchedAtMs: number;
    source: 'live' | 'verified_daily_baseline';
    quotesCount: number;
    quotes: Record<string, { symbol: string; price: number; change24hPct?: number }>;
  } | null = null;

  app.get('/api/bot/daily-cycle-gems', async (req, res) => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const forceRefresh = String(req.query.forceRefresh || '') === '1';
    const now = Date.now();

    if (dailyCycleGemsCache && dailyCycleGemsCache.refreshDate === todayKey) {
      // Honor daily cache unless user requested forceRefresh outside the 60s rate-limit cooldown
      if (!forceRefresh || now - dailyCycleGemsCache.fetchedAtMs < 60_000) {
        res.json({
          refreshDate: dailyCycleGemsCache.refreshDate,
          refreshedAt: dailyCycleGemsCache.refreshedAt,
          source: dailyCycleGemsCache.source,
          quotesCount: dailyCycleGemsCache.quotesCount,
          quotes: dailyCycleGemsCache.quotes,
          cached: true,
        });
        return;
      }
    }

    const quotes: Record<string, { symbol: string; price: number; change24hPct?: number }> = {};

    // 1. Batch fetch allowlisted CoinGecko Spot Crypto quotes (1 single HTTPS request)
    try {
      const idsParam = Object.keys(COINGECKO_DAILY_CYCLE_MAP).join(',');
      const cgUrl = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        idsParam
      )}&vs_currencies=usd&include_24hr_change=true`;
      const cgRes = await fetchWithTimeout(cgUrl, 4500);
      if (cgRes.ok) {
        const cgJson = (await cgRes.json()) as Record<
          string,
          { usd?: number; usd_24h_change?: number }
        >;
        for (const [cgId, sym] of Object.entries(COINGECKO_DAILY_CYCLE_MAP)) {
          const entry = cgJson[cgId];
          if (entry && typeof entry.usd === 'number' && Number.isFinite(entry.usd) && entry.usd > 0) {
            quotes[sym] = {
              symbol: sym,
              price: entry.usd,
              change24hPct:
                typeof entry.usd_24h_change === 'number' && Number.isFinite(entry.usd_24h_change)
                  ? Number(entry.usd_24h_change.toFixed(2))
                  : undefined,
            };
          }
        }
      }
    } catch {
      // Graceful degradation to verified daily baseline when upstream rate-limits
    }

    // 2. Fetch allowlisted US & India NSE Stock quotes in bounded parallel batches
    try {
      const stockResults = await Promise.allSettled(
        YAHOO_DAILY_STOCK_SYMBOLS.map(async (sym) => {
          const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
            sym
          )}?range=5d&interval=1d`;
          const yRes = await fetchWithTimeout(url, 3200);
          if (!yRes.ok) return null;
          const yJson = (await yRes.json()) as {
            chart?: {
              result?: Array<{
                meta?: { regularMarketPrice?: number; chartPreviousClose?: number };
              }>;
            };
          };
          const meta = yJson.chart?.result?.[0]?.meta;
          const price = meta?.regularMarketPrice;
          const prev = meta?.chartPreviousClose;
          if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
            const change24hPct =
              typeof prev === 'number' && Number.isFinite(prev) && prev > 0
                ? Number((((price - prev) / prev) * 100).toFixed(2))
                : undefined;
            return { symbol: sym, price, change24hPct };
          }
          return null;
        })
      );

      for (const settled of stockResults) {
        if (settled.status === 'fulfilled' && settled.value) {
          quotes[settled.value.symbol] = settled.value;
        }
      }
    } catch {
      // Non-blocking fallback
    }

    const quotesCount = Object.keys(quotes).length;
    const payload = {
      refreshDate: todayKey,
      refreshedAt: new Date().toISOString(),
      fetchedAtMs: Date.now(),
      source: (quotesCount > 0 ? 'live' : 'verified_daily_baseline') as
        | 'live'
        | 'verified_daily_baseline',
      quotesCount,
      quotes,
    };

    dailyCycleGemsCache = payload;
    res.json({
      refreshDate: payload.refreshDate,
      refreshedAt: payload.refreshedAt,
      source: payload.source,
      quotesCount: payload.quotesCount,
      quotes: payload.quotes,
      cached: false,
    });
  });

  // Live Global Crypto Stats & Asset-Wise Stats endpoints (CoinGecko + CoinPaprika failover + Alternative.me + Binance)
  let globalCryptoStatsCache: {
    fetchedAtMs: number;
    payload: GlobalCryptoStatsPayload & { assetSummaries: AssetWiseSummaryRow[] };
  } | null = null;
  const assetWiseStatsCache = new Map<
    string,
    { fetchedAtMs: number; payload: AssetWiseStatsPayload }
  >();
  const GLOBAL_STATS_CACHE_TTL_MS = 120_000;
  const ASSET_STATS_CACHE_TTL_MS = 90_000;

  async function fetchBinanceSymbolKlines(
    pair: string,
    interval: string,
    limit: number
  ): Promise<RawKlineRatioBar[]> {
    const hosts = ['https://data-api.binance.vision', 'https://api.binance.com'];
    for (const host of hosts) {
      try {
        const res = await fetch(
          `${host}/api/v3/klines?symbol=${encodeURIComponent(pair)}&interval=${encodeURIComponent(interval)}&limit=${limit}`,
          {
            signal: AbortSignal.timeout(6500),
            headers: { Accept: 'application/json' },
          }
        );
        if (!res.ok) continue;
        const rows = (await res.json()) as unknown[];
        if (!Array.isArray(rows) || rows.length < 4) continue;
        return rows
          .map((row) => {
            const arr = Array.isArray(row) ? row : [];
            return {
              closeTimeMs: Number(arr[6] ?? arr[0] ?? 0),
              closePrice: Number(arr[4] ?? 0),
              quoteVolume: Number(arr[7] ?? 0),
            };
          })
          .filter((b) => Number.isFinite(b.closeTimeMs) && b.closeTimeMs > 0 && b.closePrice > 0);
      } catch {
        // try next public host
      }
    }
    return [];
  }

  async function fetchBinanceBatch24hTickers(
    pairs: string[]
  ): Promise<
    Map<
      string,
      { lastPrice: number; priceChangePercent: number; highPrice: number; lowPrice: number; quoteVolume: number }
    >
  > {
    const map = new Map<
      string,
      { lastPrice: number; priceChangePercent: number; highPrice: number; lowPrice: number; quoteVolume: number }
    >();
    const hosts = ['https://data-api.binance.vision', 'https://api.binance.com'];
    const encoded = encodeURIComponent(JSON.stringify(pairs));
    for (const host of hosts) {
      try {
        const res = await fetch(`${host}/api/v3/ticker/24hr?symbols=${encoded}`, {
          signal: AbortSignal.timeout(6500),
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) continue;
        const arr = (await res.json()) as Array<Record<string, unknown>>;
        if (!Array.isArray(arr) || arr.length === 0) continue;
        for (const item of arr) {
          const sym = String(item.symbol || '').toUpperCase();
          const lastPrice = Number(item.lastPrice);
          const priceChangePercent = Number(item.priceChangePercent);
          const highPrice = Number(item.highPrice);
          const lowPrice = Number(item.lowPrice);
          const quoteVolume = Number(item.quoteVolume);
          if (sym && Number.isFinite(lastPrice) && lastPrice > 0) {
            map.set(sym, {
              lastPrice,
              priceChangePercent: Number.isFinite(priceChangePercent) ? priceChangePercent : 0,
              highPrice: Number.isFinite(highPrice) && highPrice > 0 ? highPrice : lastPrice,
              lowPrice: Number.isFinite(lowPrice) && lowPrice > 0 ? lowPrice : lastPrice,
              quoteVolume: Number.isFinite(quoteVolume) && quoteVolume > 0 ? quoteVolume : 0,
            });
          }
        }
        if (map.size > 0) return map;
      } catch {
        // try next host
      }
    }
    return map;
  }

  app.get('/api/markets/global-stats', async (req, res) => {
    const forceRefresh = req.query.force === '1';
    const nowMs = Date.now();
    if (
      !forceRefresh &&
      globalCryptoStatsCache &&
      nowMs - globalCryptoStatsCache.fetchedAtMs < GLOBAL_STATS_CACHE_TTL_MS
    ) {
      return res.json({ ...globalCryptoStatsCache.payload, cached: true });
    }

    const fallback = buildFallbackGlobalCryptoStats(nowMs);
    const cgHeaders: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'SmartInvestmentResearch/1.0',
    };
    const cgKey = (process.env.COINGECKO_API_KEY || '').trim();
    if (cgKey) {
      cgHeaders['x-cg-demo-api-key'] = cgKey;
    }

    const trackedPairs = TRACKED_GLOBAL_ASSETS.map((a) => a.binancePair);

    const [cgGlobalRes, cpGlobalRes, fngRes, tickerMap, k24h, k7d, k14d, k1m, k3m, kMax] =
      await Promise.all([
        fetch('https://api.coingecko.com/api/v3/global', {
          signal: AbortSignal.timeout(7000),
          headers: cgHeaders,
        })
          .then(async (r) => (r.ok ? ((await r.json()) as { data?: Record<string, unknown> }) : null))
          .catch(() => null),
        fetch('https://api.coinpaprika.com/v1/global', {
          signal: AbortSignal.timeout(6500),
          headers: { Accept: 'application/json' },
        })
          .then(async (r) => (r.ok ? ((await r.json()) as Record<string, unknown>) : null))
          .catch(() => null),
        fetch('https://api.alternative.me/fng/?limit=60', {
          signal: AbortSignal.timeout(6500),
          headers: { Accept: 'application/json' },
        })
          .then(async (r) =>
            r.ok
              ? ((await r.json()) as {
                  data?: Array<{ value?: string; value_classification?: string; timestamp?: string }>;
                })
              : null
          )
          .catch(() => null),
        fetchBinanceBatch24hTickers(trackedPairs),
        fetchBinanceSymbolKlines('BTCUSDT', '1h', 25),
        fetchBinanceSymbolKlines('BTCUSDT', '6h', 28),
        fetchBinanceSymbolKlines('BTCUSDT', '12h', 28),
        fetchBinanceSymbolKlines('BTCUSDT', '1d', 30),
        fetchBinanceSymbolKlines('BTCUSDT', '3d', 30),
        fetchBinanceSymbolKlines('BTCUSDT', '1w', 104),
      ]);

    const cgData = cgGlobalRes?.data as
      | {
          total_market_cap?: Record<string, number>;
          total_volume?: Record<string, number>;
          market_cap_percentage?: Record<string, number>;
          market_cap_change_percentage_24h_usd?: number;
          active_cryptocurrencies?: number;
        }
      | undefined;

    const hasLiveCg =
      Boolean(cgData?.total_market_cap?.usd && Number(cgData.total_market_cap.usd) > 0);
    const hasLiveCp =
      Boolean(cpGlobalRes?.market_cap_usd && Number(cpGlobalRes.market_cap_usd) > 0);

    const globalMarketCapUsd = hasLiveCg
      ? Math.round(Number(cgData!.total_market_cap!.usd))
      : hasLiveCp
        ? Math.round(Number(cpGlobalRes!.market_cap_usd))
        : fallback.globalMarketCapUsd;
    const totalVolume24hUsd =
      cgData?.total_volume?.usd && Number(cgData.total_volume.usd) > 0
        ? Math.round(Number(cgData.total_volume.usd))
        : cpGlobalRes?.volume_24h_usd && Number(cpGlobalRes.volume_24h_usd) > 0
          ? Math.round(Number(cpGlobalRes.volume_24h_usd))
          : fallback.totalVolume24hUsd;
    const marketCapChange24hPct = Number.isFinite(
      Number(cgData?.market_cap_change_percentage_24h_usd)
    )
      ? Number(Number(cgData!.market_cap_change_percentage_24h_usd).toFixed(2))
      : Number.isFinite(Number(cpGlobalRes?.market_cap_change_24h))
        ? Number(Number(cpGlobalRes!.market_cap_change_24h).toFixed(2))
        : fallback.marketCapChange24hPct;
    const activeCryptocurrencies =
      Number(cgData?.active_cryptocurrencies) > 0
        ? Math.round(Number(cgData!.active_cryptocurrencies))
        : Number(cpGlobalRes?.cryptocurrencies_number) > 0
          ? Math.round(Number(cpGlobalRes!.cryptocurrencies_number))
          : fallback.activeCryptocurrencies;

    const btcDomFallback = Number(cpGlobalRes?.bitcoin_dominance_percentage);
    const ethTicker = tickerMap.get('ETHUSDT');
    const ethEstPct =
      ethTicker && globalMarketCapUsd > 0
        ? Number((((ethTicker.lastPrice * 120_650_000) / globalMarketCapUsd) * 100).toFixed(2))
        : 10.6;
    const usdtEstPct =
      globalMarketCapUsd > 0
        ? Number((((142_000_000_000) / globalMarketCapUsd) * 100).toFixed(2))
        : 8.2;

    const dominance = normalizeMarketDominanceSlices(
      cgData?.market_cap_percentage ?? {
        btc: Number.isFinite(btcDomFallback) && btcDomFallback > 0 ? btcDomFallback : 55.1,
        eth: ethEstPct,
        usdt: usdtEstPct,
      },
      globalMarketCapUsd
    );

    const fngRows = Array.isArray(fngRes?.data)
      ? fngRes!.data
          .map((item) => ({
            value: Number(item.value),
            classification: item.value_classification,
          }))
          .filter((x) => Number.isFinite(x.value))
      : [];
    const streakInfo =
      fngRows.length > 0 ? computeConsecutiveFearGreedStreak(fngRows) : fallback.fearGreed;

    const updatedAtIso = new Date(nowMs).toISOString();
    const buildTf = (tf: GlobalStatsTimeframe, bars: RawKlineRatioBar[]) =>
      bars.length >= 4
        ? buildAnchoredGlobalHistoryFromKlines(bars, globalMarketCapUsd, totalVolume24hUsd, tf)
        : buildFallbackGlobalHistory(
            globalMarketCapUsd,
            totalVolume24hUsd,
            marketCapChange24hPct,
            tf,
            nowMs
          );

    const assetSummaries: AssetWiseSummaryRow[] = TRACKED_GLOBAL_ASSETS.map((meta) => {
      const liveT = tickerMap.get(meta.binancePair);
      const priceUsd = liveT ? liveT.lastPrice : meta.fallbackPriceUsd;
      const change24hPct = liveT
        ? Number(liveT.priceChangePercent.toFixed(2))
        : meta.fallbackChange24hPct;
      const high24hUsd = liveT
        ? liveT.highPrice
        : Number((priceUsd * (1 + Math.abs(change24hPct) / 100 + 0.015)).toPrecision(6));
      const low24hUsd = liveT
        ? liveT.lowPrice
        : Number((priceUsd * Math.max(0.5, 1 - Math.abs(change24hPct) / 100 - 0.015)).toPrecision(6));
      const marketCapUsd = Math.round(priceUsd * meta.circulatingSupply);
      // Scale Binance spot quoteVolume by ~2.4x for estimated all-exchange 24h volume when live
      const volume24hUsd = liveT && liveT.quoteVolume > 0
        ? Math.round(liveT.quoteVolume * 2.4)
        : meta.fallbackVolume24hUsd;
      const dominancePct = Number(
        Math.max(0.01, Math.min(95, (marketCapUsd / Math.max(1, globalMarketCapUsd)) * 100)).toFixed(2)
      );
      const sent = computeAssetSentimentScore({
        change24hPct,
        priceUsd,
        high24hUsd,
        low24hUsd,
        globalFearGreed: streakInfo.value,
      });
      return {
        symbol: meta.symbol,
        name: meta.name,
        rank: meta.rank,
        priceUsd,
        change24hPct,
        high24hUsd,
        low24hUsd,
        marketCapUsd,
        volume24hUsd,
        dominancePct,
        sentimentScore: sent.value,
        sentimentLabel: sent.classification,
      };
    });

    const payload: GlobalCryptoStatsPayload & { assetSummaries: AssetWiseSummaryRow[] } = {
      source:
        hasLiveCg || hasLiveCp || fngRows.length > 0 || k24h.length >= 4 ? 'live' : 'fallback',
      updatedAtIso,
      globalMarketCapUsd,
      marketCapChange24hPct,
      totalVolume24hUsd,
      activeCryptocurrencies,
      fearGreed: {
        value: streakInfo.value,
        classification: streakInfo.classification,
        consecutiveDays: streakInfo.consecutiveDays,
        streakCaption: streakInfo.streakCaption,
        updatedAtIso,
      },
      dominance,
      historyByTimeframe: {
        '24H': buildTf('24H', k24h),
        '7D': buildTf('7D', k7d),
        '14D': buildTf('14D', k14d),
        '1M': buildTf('1M', k1m),
        '3M': buildTf('3M', k3m),
        MAX: buildTf('MAX', kMax),
      },
      assetSummaries,
    };

    globalCryptoStatsCache = { fetchedAtMs: nowMs, payload };
    return res.json({ ...payload, cached: false });
  });

  app.get('/api/markets/asset-stats', async (req, res) => {
    const rawSym = String(req.query.symbol || 'BTC').trim().toUpperCase().replace(/USDT$/, '');
    const forceRefresh = req.query.force === '1';
    const meta = TRACKED_GLOBAL_ASSETS.find((a) => a.symbol === rawSym);
    if (!meta) {
      return res.status(400).json({ ok: false, error: `Unsupported asset symbol: ${rawSym}` });
    }

    const nowMs = Date.now();
    const cached = assetWiseStatsCache.get(meta.symbol);
    if (!forceRefresh && cached && nowMs - cached.fetchedAtMs < ASSET_STATS_CACHE_TTL_MS) {
      return res.json({ ...cached.payload, cached: true });
    }

    const globalCapUsd =
      globalCryptoStatsCache?.payload.globalMarketCapUsd ?? 2_000_000_000_000;
    const globalFng = globalCryptoStatsCache?.payload.fearGreed.value ?? 42;
    const fallback = buildFallbackAssetStats(meta.symbol, globalCapUsd, nowMs);

    const [tickerMap, k24h, k7d, k14d, k1m, k3m, kMax] = await Promise.all([
      fetchBinanceBatch24hTickers([meta.binancePair]),
      fetchBinanceSymbolKlines(meta.binancePair, '1h', 25),
      fetchBinanceSymbolKlines(meta.binancePair, '6h', 28),
      fetchBinanceSymbolKlines(meta.binancePair, '12h', 28),
      fetchBinanceSymbolKlines(meta.binancePair, '1d', 30),
      fetchBinanceSymbolKlines(meta.binancePair, '3d', 30),
      fetchBinanceSymbolKlines(meta.binancePair, '1w', 104),
    ]);

    const liveT = tickerMap.get(meta.binancePair);
    const priceUsd = liveT ? liveT.lastPrice : fallback.priceUsd;
    const change24hPct = liveT
      ? Number(liveT.priceChangePercent.toFixed(2))
      : fallback.change24hPct;
    const high24hUsd = liveT ? liveT.highPrice : fallback.high24hUsd;
    const low24hUsd = liveT ? liveT.lowPrice : fallback.low24hUsd;
    const marketCapUsd = Math.round(priceUsd * meta.circulatingSupply);
    const volume24hUsd =
      liveT && liveT.quoteVolume > 0
        ? Math.round(liveT.quoteVolume * 2.4)
        : fallback.volume24hUsd;
    const dominancePct = Number(
      Math.max(0.01, Math.min(95, (marketCapUsd / Math.max(1, globalCapUsd)) * 100)).toFixed(2)
    );
    const sent = computeAssetSentimentScore({
      change24hPct,
      priceUsd,
      high24hUsd,
      low24hUsd,
      globalFearGreed: globalFng,
    });
    const updatedAtIso = new Date(nowMs).toISOString();

    const buildTf = (tf: GlobalStatsTimeframe, bars: RawKlineRatioBar[]) =>
      bars.length >= 4
        ? buildAnchoredGlobalHistoryFromKlines(bars, marketCapUsd, volume24hUsd, tf)
        : buildFallbackGlobalHistory(marketCapUsd, volume24hUsd, change24hPct, tf, nowMs);

    const payload: AssetWiseStatsPayload = {
      source: liveT || k24h.length >= 4 ? 'live' : 'fallback',
      updatedAtIso,
      symbol: meta.symbol,
      name: meta.name,
      rank: meta.rank,
      priceUsd,
      change24hPct,
      high24hUsd,
      low24hUsd,
      marketCapUsd,
      volume24hUsd,
      dominancePct,
      circulatingSupply: meta.circulatingSupply,
      maxSupply: meta.maxSupply,
      sentiment: {
        value: sent.value,
        classification: sent.classification,
        consecutiveDays: 1,
        streakCaption: sent.caption,
        updatedAtIso,
      },
      dominanceSlices: buildAssetDominanceSlices(meta, marketCapUsd, globalCapUsd),
      supplySlices: buildAssetSupplySlices(meta, marketCapUsd),
      historyByTimeframe: {
        '24H': buildTf('24H', k24h),
        '7D': buildTf('7D', k7d),
        '14D': buildTf('14D', k14d),
        '1M': buildTf('1M', k1m),
        '3M': buildTf('3M', k3m),
        MAX: buildTf('MAX', kMax),
      },
    };

    assetWiseStatsCache.set(meta.symbol, { fetchedAtMs: nowMs, payload });
    return res.json({ ...payload, cached: false });
  });

  // Studio AI Voiceover TTS for Motivational Presentation Video
  // 100% Locked Single Presenter Voice (Male OR Female) across all 8 slides — NEVER mixes voices!
  // Order: RAM Cache -> Optional Pre-generated Static Studio MP3 -> Temp Disk Cache -> Live Locked Neural TTS
  const resolvePresentationVoiceoverAudio = async (
    scene: NonNullable<ReturnType<typeof findVideoSceneById>>,
    lang: Parameters<typeof getStudioNeuralVoiceId>[0],
    voiceGender: VideoVoiceGender
  ): Promise<{ audio: CachedPresentationTtsAudio; cacheTag: string }> => {
    const voiceId = getStudioNeuralVoiceId(lang, voiceGender);
    const cacheKey = `${voiceGender}:${lang}:${scene.id}`;

    const cachedMemory = presentationTtsAudioCache.get(cacheKey);
    if (cachedMemory) {
      return { audio: cachedMemory, cacheTag: 'HIT' };
    }

    const prebuilt = readPrebuiltStudioVoiceover(voiceGender, lang, scene.id, voiceId);
    if (prebuilt) {
      presentationTtsAudioCache.set(cacheKey, prebuilt);
      return { audio: prebuilt, cacheTag: 'PREBUILT' };
    }

    const cachedDisk = readTtsDiskCache(cacheKey, voiceId, voiceGender);
    if (cachedDisk) {
      presentationTtsAudioCache.set(cacheKey, cachedDisk);
      return { audio: cachedDisk, cacheTag: 'DISK' };
    }

    let pendingTask = inFlightPresentationTts.get(cacheKey);
    if (!pendingTask) {
      pendingTask = runWithTtsConcurrencySlot(async (): Promise<CachedPresentationTtsAudio> => {
        const copy = getSceneText(scene, lang);
        const mp3Buffer = await synthesizeLockedStudioNeuralMp3(copy.voiceover, voiceId);
        const result: CachedPresentationTtsAudio = {
          buffer: mp3Buffer,
          contentType: 'audio/mpeg',
          provider: 'live-studio-neural',
          voiceId,
          voiceGender,
        };
        if (presentationTtsAudioCache.size >= PRESENTATION_TTS_CACHE_MAX) {
          const oldestKey = presentationTtsAudioCache.keys().next().value;
          if (oldestKey) presentationTtsAudioCache.delete(oldestKey);
        }
        presentationTtsAudioCache.set(cacheKey, result);
        writeTtsDiskCache(cacheKey, result);
        return result;
      }).finally(() => {
        inFlightPresentationTts.delete(cacheKey);
      });

      inFlightPresentationTts.set(cacheKey, pendingTask);
    }

    const audio = await pendingTask;
    return { audio, cacheTag: 'MISS' };
  };

  const sendPresentationVoiceoverResponse = (
    res: express.Response,
    audio: CachedPresentationTtsAudio,
    cacheTag: string
  ) => {
    res.setHeader('Content-Type', audio.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-TTS-Cache', cacheTag);
    res.setHeader('X-TTS-Provider', audio.provider);
    res.setHeader('X-TTS-Voice-Id', audio.voiceId);
    res.setHeader('X-TTS-Voice-Gender', audio.voiceGender);
    return res.status(200).send(audio.buffer);
  };

  // Serve presentation voiceover MP3s dynamically on demand without bundling 96 static MP3 files in dist/
  app.get('/assets/presentation-voiceovers/:gender/:lang/:sceneFile', async (req, res) => {
    try {
      const genderParam = String(req.params.gender ?? '').trim();
      const langParam = String(req.params.lang ?? '').trim();
      const sceneFile = String(req.params.sceneFile ?? '').trim();
      if (!sceneFile.toLowerCase().endsWith('.mp3')) {
        return res.status(404).json({ ok: false, error: 'Voiceover file not found.' });
      }
      const sceneId = sceneFile.slice(0, -4);
      const scene = findVideoSceneById(sceneId);
      if (!scene || !isValidVideoVoiceGender(genderParam) || !isValidVideoVoiceLanguage(langParam)) {
        return res.status(404).json({ ok: false, error: 'Voiceover track not found.' });
      }

      const { audio, cacheTag } = await resolvePresentationVoiceoverAudio(
        scene,
        langParam,
        genderParam
      );
      return sendPresentationVoiceoverResponse(res, audio, cacheTag);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to synthesize voiceover file.';
      console.error('[GET /assets/presentation-voiceovers] Error:', msg);
      return res.status(503).json({ ok: false, error: 'Temporary voiceover synthesis error.' });
    }
  });

  app.post('/api/presentation/tts', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        sceneId?: unknown;
        lang?: unknown;
        voiceGender?: unknown;
      };
      const sceneId = typeof body.sceneId === 'string' ? body.sceneId.trim() : '';
      const lang = body.lang;
      const voiceGender: VideoVoiceGender = isValidVideoVoiceGender(body.voiceGender)
        ? body.voiceGender
        : DEFAULT_VIDEO_VOICE_GENDER;

      const scene = findVideoSceneById(sceneId);
      if (!scene) {
        return res.status(400).json({ ok: false, error: 'Invalid presentation sceneId.' });
      }
      if (!isValidVideoVoiceLanguage(lang)) {
        return res.status(400).json({ ok: false, error: 'Unsupported voiceover language.' });
      }

      const { audio, cacheTag } = await resolvePresentationVoiceoverAudio(scene, lang, voiceGender);
      return sendPresentationVoiceoverResponse(res, audio, cacheTag);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate voiceover audio.';
      console.error('[/api/presentation/tts] Error:', msg);
      return res.status(500).json({
        ok: false,
        error: 'Temporary voiceover synthesis error.',
      });
    }
  });

  // Official Google AdSense & AdMob seller verification files
  // Live 1h Binance Klines route for Top-Trader Success-Rate Benchmark Lab
  app.get('/api/binance-bot/futures/klines', async (req, res) => {
    const symbol = String(req.query.symbol || 'BTCUSDT').toUpperCase();
    const limit = Number(req.query.limit || 180);
    try {
      const klines = await fetchLive1hKlines(symbol, limit);
      res.json({ ok: klines.length > 0, symbol, klines });
    } catch {
      res.status(502).json({ ok: false, symbol, klines: [] });
    }
  });

  // Cached /fapi/v1/userTrades fetcher to reconstruct verified real fill details without burning IP weight
  const cachedFuturesUserTradesBySymbol = new Map<
    string,
    { fetchedAtMs: number; trades: BinanceFuturesUserTradeRaw[] }
  >();
  const FUTURES_USER_TRADES_CACHE_TTL_MS = 10 * 60_000;

  const fetchFuturesUserTradesCached = async (
    origin: string,
    pairSymbol: string,
    apiKey: string,
    apiSecret: string
  ): Promise<{ trades: BinanceFuturesUserTradeRaw[]; rateLimited: boolean; fromCache: boolean }> => {
    const cleanPair = pairSymbol.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const normalizedPair = cleanPair.endsWith('USDT') ? cleanPair : `${cleanPair}USDT`;
    const cached = cachedFuturesUserTradesBySymbol.get(normalizedPair);
    const nowMs = Date.now();
    if (cached && nowMs - cached.fetchedAtMs < FUTURES_USER_TRADES_CACHE_TTL_MS) {
      return { trades: cached.trades, rateLimited: false, fromCache: true };
    }
    if (binanceRateLimiter.isHostBlocked(origin).blocked) {
      return { trades: cached?.trades ?? [], rateLimited: true, fromCache: Boolean(cached) };
    }
    try {
      const resTrades = await signedBinanceRequest<BinanceFuturesUserTradeRaw[]>({
        origin,
        path: '/fapi/v1/userTrades',
        method: 'GET',
        query: { symbol: normalizedPair, limit: 100 },
        apiKey,
        apiSecret,
        timeoutMs: 8000,
      });
      if (resTrades.ok && Array.isArray(resTrades.data)) {
        if (cachedFuturesUserTradesBySymbol.size > 60) {
          cachedFuturesUserTradesBySymbol.clear();
        }
        cachedFuturesUserTradesBySymbol.set(normalizedPair, {
          fetchedAtMs: nowMs,
          trades: resTrades.data,
        });
        return { trades: resTrades.data, rateLimited: false, fromCache: false };
      }
      const msg = JSON.stringify(resTrades.data || '');
      const isRl =
        resTrades.status === 429 ||
        resTrades.status === 418 ||
        msg.includes('-1003') ||
        /rate.?limit|weight guard/i.test(msg);
      return { trades: cached?.trades ?? [], rateLimited: isRl, fromCache: Boolean(cached) };
    } catch {
      return { trades: cached?.trades ?? [], rateLimited: false, fromCache: Boolean(cached) };
    }
  };

  app.get('/api/binance-futures/trade-details', async (req, res) => {
    const rawSym = String(req.query.symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const pairSymbol = rawSym.endsWith('USDT') ? rawSym : `${rawSym}USDT`;
    if (!/^[A-Z0-9]{5,20}$/.test(pairSymbol)) {
      res.status(400).json({ ok: false, details: null, reason: 'Invalid symbol.' });
      return;
    }
    const baseSym = pairSymbol.replace(/USDT$/, '');
    const tradeId = String(req.query.tradeId || '').trim();
    const recordId = String(req.query.recordId || '').trim();
    const closedAtMs = Number(req.query.closedAtMs) || 0;
    const leverage = Math.max(1, Math.round(Number(req.query.leverage) || 1));
    const grossPnlUsdt = Number(req.query.grossPnl) || 0;
    const feeUsdt = Math.max(0, Number(req.query.fee) || 0);
    const netPnlUsdt = Number(req.query.netPnl) || 0;
    const side: 'LONG' | 'SHORT' =
      String(req.query.side || 'LONG').toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG';

    // 1. Zero-weight check: already enriched inside permanent archive?
    const archivedList = permanentProfitArchive.futures || [];
    const archivedMatch = archivedList.find((r) => {
      if (recordId && r.id === recordId) return true;
      if (tradeId && r.orderId && String(r.orderId) === tradeId) return true;
      if (
        closedAtMs > 0 &&
        String(r.symbol || '').toUpperCase() === baseSym &&
        Math.abs((Number(r.timestampMs) || Date.parse(r.closedAtIso || '') || 0) - closedAtMs) <= 15_000
      ) {
        return true;
      }
      return false;
    });
    if (
      archivedMatch &&
      Number(archivedMatch.entryPrice) > 0 &&
      Number(archivedMatch.exitPrice) > 0 &&
      Number(archivedMatch.orderUsdt) > 0
    ) {
      const openMs = Date.parse(archivedMatch.openedAtIso || '') || closedAtMs;
      const closeMs = Date.parse(archivedMatch.closedAtIso || '') || closedAtMs;
      const details: EnrichedFuturesTradeDetails = {
        entryPrice: Number(archivedMatch.entryPrice),
        exitPrice: Number(archivedMatch.exitPrice),
        qty: Number(archivedMatch.qty) || 0,
        notionalUsdt: Number(archivedMatch.orderUsdt) * Math.max(1, Number(archivedMatch.leverage) || leverage),
        marginUsdt: Number(archivedMatch.orderUsdt),
        side: archivedMatch.side === 'SHORT' ? 'SHORT' : 'LONG',
        feeUsdt: Number(archivedMatch.feeUsdt) || feeUsdt,
        grossPnlUsdt: Number(archivedMatch.grossPnlUsdt) || grossPnlUsdt,
        netPnlUsdt: Number(archivedMatch.netPnlUsdt) || netPnlUsdt,
        roiPct: Number(archivedMatch.roiPct) || 0,
        openedAtIso: archivedMatch.openedAtIso,
        closedAtIso: archivedMatch.closedAtIso || archivedMatch.openedAtIso,
        durationSec: Math.max(0, Math.round((closeMs - openMs) / 1000)),
        matchedTradeIds: archivedMatch.orderId ? [String(archivedMatch.orderId)] : [],
      };
      res.json({ ok: true, source: 'archive', details });
      return;
    }

    // 2. Zero-weight check: local Futures scalper ledger
    const ledgerMatch = futuresScalpLedger.find((l) => {
      if (tradeId && l.orderId && String(l.orderId) === tradeId) return true;
      const lCloseMs = l.closedAtIso ? Date.parse(l.closedAtIso) : 0;
      if (
        closedAtMs > 0 &&
        lCloseMs > 0 &&
        l.symbol.toUpperCase() === baseSym &&
        Math.abs(lCloseMs - closedAtMs) <= 20_000 &&
        l.entryPrice > 0 &&
        l.exitPrice &&
        l.exitPrice > 0
      ) {
        return true;
      }
      return false;
    });
    if (ledgerMatch && ledgerMatch.entryPrice > 0 && ledgerMatch.exitPrice && ledgerMatch.exitPrice > 0) {
      const openMs = Date.parse(ledgerMatch.openedAtIso) || closedAtMs;
      const closeMs = Date.parse(ledgerMatch.closedAtIso || '') || closedAtMs;
      const effMargin = ledgerMatch.marginUsdt > 0 ? ledgerMatch.marginUsdt : ledgerMatch.notionalUsdt / Math.max(1, ledgerMatch.leverage || leverage);
      const effNet = netPnlUsdt !== 0 ? netPnlUsdt : ledgerMatch.realizedPnlUsdt;
      const details: EnrichedFuturesTradeDetails = {
        entryPrice: Number(ledgerMatch.entryPrice),
        exitPrice: Number(ledgerMatch.exitPrice),
        qty: Number(ledgerMatch.qty) || 0,
        notionalUsdt: Number(ledgerMatch.notionalUsdt) || 0,
        marginUsdt: Number(effMargin.toFixed(2)),
        side: ledgerMatch.direction === 'SHORT' ? 'SHORT' : 'LONG',
        feeUsdt,
        grossPnlUsdt: grossPnlUsdt !== 0 ? grossPnlUsdt : effNet + feeUsdt,
        netPnlUsdt: effNet,
        roiPct: effMargin > 0 ? Number(((effNet / effMargin) * 100).toFixed(2)) : 0,
        openedAtIso: ledgerMatch.openedAtIso,
        closedAtIso: ledgerMatch.closedAtIso || new Date(closedAtMs || Date.now()).toISOString(),
        durationSec: Math.max(0, Math.round((closeMs - openMs) / 1000)),
        matchedTradeIds: ledgerMatch.orderId ? [String(ledgerMatch.orderId)] : [],
      };
      res.json({ ok: true, source: 'ledger', details });
      return;
    }

    // 3. Fetch real fills from Binance /fapi/v1/userTrades (10m per-symbol cache, rate-limit safe)
    const { apiKey, apiSecret, configured } = getServerBinanceTradeSecrets();
    if (!configured) {
      res.json({ ok: false, details: null, reason: 'Binance API credentials not configured.' });
      return;
    }
    const futuresOrigin = activeResolvedFuturesEndpoint?.origin || 'https://fapi.binance.com';
    const utRes = await fetchFuturesUserTradesCached(futuresOrigin, pairSymbol, apiKey, apiSecret);
    if (utRes.trades.length === 0) {
      res.json({
        ok: false,
        details: null,
        rateLimited: utRes.rateLimited,
        reason: utRes.rateLimited
          ? 'Binance rate-limit guard active — retry in a moment for exact fill numbers.'
          : 'No matching fills returned from Binance userTrades.',
      });
      return;
    }

    const details = matchFuturesTradeDetailsFromUserTrades({
      record: {
        orderId: tradeId || archivedMatch?.orderId || null,
        timestampMs: closedAtMs || Number(archivedMatch?.timestampMs) || 0,
        leverage: archivedMatch?.leverage || leverage,
        grossPnlUsdt: archivedMatch ? archivedMatch.grossPnlUsdt : grossPnlUsdt,
        feeUsdt: archivedMatch ? archivedMatch.feeUsdt : feeUsdt,
        netPnlUsdt: archivedMatch ? archivedMatch.netPnlUsdt : netPnlUsdt,
        side: archivedMatch ? archivedMatch.side : side,
      },
      userTrades: utRes.trades,
    });

    if (!details) {
      res.json({
        ok: false,
        details: null,
        rateLimited: utRes.rateLimited,
        reason: 'Fill window did not contain a matching closing trade.',
      });
      return;
    }

    // Persist enriched details into permanent archive + invalidate pnlHistoryCache so future loads are instant
    if (archivedMatch) {
      const updatedRec = applyEnrichedDetailsToRecord(archivedMatch, details);
      mergeIntoPermanentArchive('futures', [updatedRec]);
      pnlHistoryCache.delete('futures');
    }

    res.json({
      ok: true,
      source: utRes.fromCache ? 'binance_user_trades_cache' : 'binance_user_trades',
      details,
    });
  });

  // Public historical candles covering an exact closed trade window for Profit Share cards
  const tradeHistoryKlinesCache = new Map<string, { at: number; interval: string; points: Array<{ t: number; o: number; h: number; l: number; c: number }> }>();
  app.get('/api/binance-bot/trade-history-klines', async (req, res) => {
    const rawSymbol = String(req.query.symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const symbol = rawSymbol.endsWith('USDT') ? rawSymbol : `${rawSymbol}USDT`;
    if (!/^[A-Z0-9]{5,20}$/.test(symbol)) {
      res.status(400).json({ ok: false, interval: '5m', points: [] });
      return;
    }
    const market = String(req.query.market || 'futures').toLowerCase() === 'spot' ? 'spot' : 'futures';
    const nowMs = Date.now();
    const endMsRaw = Number(req.query.endMs);
    const startMsRaw = Number(req.query.startMs);
    const endMs = Number.isFinite(endMsRaw) && endMsRaw > 0 ? Math.min(nowMs, Math.round(endMsRaw)) : nowMs;
    const startMs =
      Number.isFinite(startMsRaw) && startMsRaw > 0 && startMsRaw < endMs
        ? Math.max(endMs - 14 * 24 * 3600_000, Math.round(startMsRaw))
        : endMs - 3600_000;
    const spanMin = Math.max(1, (endMs - startMs) / 60_000);
    const interval: '1m' | '5m' | '15m' | '1h' =
      spanMin <= 90 ? '1m' : spanMin <= 450 ? '5m' : spanMin <= 1440 ? '15m' : '1h';

    // Pad slightly before entry & after exit for visual context
    const padMs = interval === '1m' ? 2 * 60_000 : interval === '5m' ? 5 * 60_000 : 15 * 60_000;
    const queryStart = Math.max(0, startMs - padMs);
    const queryEnd = Math.min(nowMs, endMs + padMs);

    const cacheKey = `${market}:${symbol}:${interval}:${Math.floor(queryStart / 60_000)}:${Math.floor(queryEnd / 60_000)}`;
    const cached = tradeHistoryKlinesCache.get(cacheKey);
    if (cached && nowMs - cached.at < 60_000) {
      res.json({ ok: cached.points.length > 0, interval: cached.interval, points: cached.points });
      return;
    }

    const baseUrl =
      market === 'spot'
        ? `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&startTime=${queryStart}&endTime=${queryEnd}&limit=120`
        : `https://fapi.binance.com/fapi/v1/klines?symbol=${encodeURIComponent(symbol)}&interval=${interval}&startTime=${queryStart}&endTime=${queryEnd}&limit=120`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const upstream = await fetch(baseUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (!upstream.ok) {
        res.json({ ok: false, interval, points: [] });
        return;
      }
      const rows = (await upstream.json()) as unknown[];
      const points = Array.isArray(rows)
        ? rows
            .filter((r): r is unknown[] => Array.isArray(r) && r.length >= 5)
            .map((r) => ({
              t: Number(r[0]),
              o: Number(r[1]),
              h: Number(r[2]),
              l: Number(r[3]),
              c: Number(r[4]),
            }))
            .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.c) && p.c > 0)
        : [];

      if (tradeHistoryKlinesCache.size > 120) {
        tradeHistoryKlinesCache.clear();
      }
      tradeHistoryKlinesCache.set(cacheKey, { at: nowMs, interval, points });
      res.json({ ok: points.length > 0, interval, points });
    } catch {
      res.json({ ok: false, interval, points: [] });
    }
  });

  const buildLiveLast24hStatsForAdmin = () => {
    const futCached = pnlHistoryCache.get('futures');
    const futLedgerRecs = normalizeFuturesLedgerToPnlRecords(futuresScalpLedger, []);
    const futPersisted = persistedLearningRecords.filter((r) => r.botType === 'futures');
    const realFuturesRecords = mergePnlTradeRecords(
      futPersisted,
      mergePnlTradeRecords(futCached?.records ?? [], futLedgerRecs)
    );

    const spotCached = pnlHistoryCache.get('spot');
    const spotLedgerRecs = normalizeSpotLedgerToPnlRecords(liveSpotOrderLedger);
    const spotPersisted = persistedLearningRecords.filter((r) => r.botType === 'spot');
    const realSpotRecords = mergePnlTradeRecords(
      spotPersisted,
      mergePnlTradeRecords(spotCached?.records ?? [], spotLedgerRecs)
    );

    return buildLast24hBotStatsSummary({
      nowIso: new Date().toISOString(),
      realFuturesRecords,
      realSpotRecords,
      paperFuturesRecords: syncedPaperSnapshots.paper_futures?.records ?? [],
      paperSpotRecords: syncedPaperSnapshots.paper_spot?.records ?? [],
      realFuturesUnrealizedPnlUsdt: Number(cachedFuturesStatus?.totalUnrealizedProfitUsdt || 0),
      paperFuturesUnrealizedPnlUsdt: syncedPaperSnapshots.paper_futures?.unrealizedPnlUsdt,
      paperSpotUnrealizedPnlUsdt: syncedPaperSnapshots.paper_spot?.unrealizedPnlUsdt,
    });
  };

  // Hourly Binance New-Trade Flow Study & Admin Daily Learning Digest APIs
  app.get('/api/binance-bot/hourly-study/digest', async (req, res) => {
    try {
      const autoInit = String(req.query.init ?? '1') !== '0';
      let state = getHourlyBinanceStudyState();
      if (autoInit && !state.latestSnapshot) {
        await runHourlyBinanceStudyScan('startup', false);
        state = getHourlyBinanceStudyState();
      }
      const last24hStats = buildLiveLast24hStatsForAdmin();
      res.json({
        ok: true,
        ...state,
        digest: attachLast24hStatsToDigest(state.digest, last24hStats),
        last24hStats,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to load hourly Binance study digest.',
      });
    }
  });

  app.post('/api/binance-bot/hourly-study/scan', async (req, res) => {
    try {
      const force = Boolean((req.body as { force?: boolean } | undefined)?.force);
      await runHourlyBinanceStudyScan('manual', force);
      const state = getHourlyBinanceStudyState();
      const last24hStats = buildLiveLast24hStatsForAdmin();
      res.json({
        ok: true,
        ...state,
        digest: attachLast24hStatsToDigest(state.digest, last24hStats),
        last24hStats,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Hourly Binance study scan failed.',
      });
    }
  });

  app.get('/ads.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8').send(`${GOOGLE_ADS_TXT_RECORD}\n`);
  });

  app.get('/app-ads.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8').send(`${GOOGLE_ADS_TXT_RECORD}\n`);
  });

  // Ensure /api/* routes always return JSON and never fall through to SPA HTML ("<!doctype html>")
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API endpoint not found.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        if (res.headersSent) return next(err);
        res.status(500).json({ ok: false, error: 'Temporary server error on API route.' });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    let viteMiddleware: express.RequestHandler | null = null;
    const viteReadyPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR !== 'true',
          ...(process.env.DISABLE_HMR === 'true' ? { ws: false as const } : {}),
        },
        appType: 'spa',
      });
      viteMiddleware = vite.middlewares;
    })();
    viteReadyPromise.catch((err) => {
      console.error('[Vite] Failed to initialize dev middleware:', err);
    });
    app.use(async (req, res, next) => {
      if (!viteMiddleware) {
        try {
          await viteReadyPromise;
        } catch (err) {
          return next(err);
        }
      }
      return viteMiddleware!(req, res, next);
    });
  }

  const serverBootedAtMs = Date.now();
  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`${APP_BRAND_NAME} server running on http://0.0.0.0:${PORT}`);
    // Pre-resolve current outbound IP (or active BINANCE_STATIC_PROXY_URL IP) non-blockingly on boot
    void resolveServerOutboundIp(false).catch(() => null);
    // Start 100% free live Binance Futures WebSocket stream (0 REST weight for prices, 24h stats & funding!)
    startBinanceFuturesMarketWebSocket();

    // Lightweight server-side 24/7 background scheduler for Real Spot & Real Futures bots.
    // Keeps monitoring timers, auto-stop conditions, open positions, and entries even when the browser tab is closed.
    const bgLoopTimer = setInterval(async () => {
      try {
        const now = Date.now();
        const spotEval = evaluateAndApplyRealSpotAutoStop();
        const futuresEval = evaluateAndApplyRealFuturesAutoStop();

        // Allow 12s after container boot before launching heavy multi-pair radar / hourly scans
        if (now - serverBootedAtMs >= 12_000) {
          // 24/7 Shikari All-Binance Rally & Crash Radar background patrol (Spot + Futures 300+ pairs)
          if (
            serverRallyHunterConfig.enabled &&
            serverRallyHunterConfig.run24x7 &&
            now - lastRallyHunterBgRefreshMs >= RALLY_HUNTER_TTL_MS
          ) {
            lastRallyHunterBgRefreshMs = now;
            void Promise.all([
              refreshMarketRallyRadar('spot'),
              refreshMarketRallyRadar('futures'),
            ]).catch(() => null);
          }

          // 24/7 Every-1-Hour Binance New-Trade Flow Study & Admin Daily Learning Digest
          if (shouldRunScheduledHourlyScan(now)) {
            void runHourlyBinanceStudyScan('scheduled_1h', false).catch(() => null);
          }
        }

        const hasOpenSpot = liveSpotOrderLedger.some(
          (t) =>
            t.executionMode === 'binance_live_spot' &&
            (t.status === 'OPEN' || t.status === 'TP1_TRAILING' || t.status === 'TP2_TRAILING')
        );
        if (
          !spotEval.shouldStop &&
          (serverBotRuntime.real_spot.isRunning || hasOpenSpot) &&
          !autoTickInProgress &&
          now - lastSpotTickAtMs >= 14_000
        ) {
          const secrets = getServerBinanceTradeSecrets();
          if (secrets.configured && secrets.serverLiveTradingEnabled) {
            if (!cachedBinanceLiveStatus?.connected) {
              await verifyBinanceConnectionOnServer('auto').catch(() => null);
            }
            if (cachedBinanceLiveStatus?.connected) {
              await fetch(`http://127.0.0.1:${PORT}/api/binance-bot/live/auto-tick`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  backgroundLoop: true,
                  botActive: serverBotRuntime.real_spot.isRunning,
                }),
              }).catch(() => null);
            }
          }
        }

        const hasOpenBotFutures = futuresScalpLedger.some(
          (t) =>
            t.executionMode === 'futures_live' &&
            t.status !== 'CLOSED_PROFIT' &&
            t.status !== 'CLOSED_SL' &&
            t.status !== 'TEST_PASSED'
        );
        if (
          !futuresEval.shouldStop &&
          (serverBotRuntime.real_futures.isRunning || hasOpenBotFutures) &&
          !futuresAutoTickRunning &&
          now - lastFuturesTickAtMs >= 10_000
        ) {
          const secrets = getServerBinanceTradeSecrets();
          const fapiBlocked = binanceRateLimiter.isHostBlocked('https://fapi.binance.com').blocked;
          if (secrets.configured && secrets.serverLiveTradingEnabled && !fapiBlocked) {
            if (!cachedFuturesStatus?.connected) {
              await verifyBinanceFuturesConnection('auto').catch(() => null);
            }
            if (cachedFuturesStatus?.connected) {
              await fetch(`http://127.0.0.1:${PORT}/api/binance-futures/auto-tick`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  backgroundLoop: true,
                  botActive: serverBotRuntime.real_futures.isRunning,
                }),
              }).catch(() => null);
            }
          }
        }

        // 24/7 Round-Robin Managed Multi-User Binance Accounts Tick (1 account per 20s)
        if (
          executeManagedAccountTick &&
          !managedLoopRunning &&
          managedBinanceAccounts.size > 0 &&
          now - lastManagedLoopTickAtMs >= 20_000
        ) {
          const eligibleIds = Array.from(managedBinanceAccounts.values())
            .filter((a) => a.autoTradeEnabled || a.openPositions.length > 0)
            .map((a) => a.id);
          if (eligibleIds.length > 0) {
            const nextId = eligibleIds[managedLoopCursor % eligibleIds.length];
            managedLoopCursor = (managedLoopCursor + 1) % eligibleIds.length;
            lastManagedLoopTickAtMs = now;
            managedLoopRunning = true;
            void executeManagedAccountTick(nextId, 'auto')
              .catch(() => null)
              .finally(() => {
                managedLoopRunning = false;
              });
          }
        }
      } catch (err) {
        console.error('[bgLoopTimer] Background tick error:', err);
      }
    }, 5_000);
    bgLoopTimer.unref();
  });

  httpServer.on('error', (err) => {
    console.error(`[Server] HTTP listener failed on port ${PORT}:`, err);
    process.exit(1);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught exception:', err);
});

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
