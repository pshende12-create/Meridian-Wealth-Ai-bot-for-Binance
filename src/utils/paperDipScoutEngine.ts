/**
 * Adaptive Paper-Dip Scout Engine (Dynamic Better-Price Real Entry).
 *
 * Uses live Paper Bot positions as zero-risk scouts:
 * When a Paper trade enters first and temporarily dips into unrealized loss
 * (without any fixed % lock — any live improvement >= +0.12% up to safe -6.5% cap),
 * AND the underlying trend/momentum conditions remain valid (direction unchanged,
 * not a falling knife, BTC Shield clear), the Real Bot catches that exact same setup
 * at a discounted entry price — achieving faster Break-Even and higher net profit %.
 */

import type { AutoEntryCandidate, BinanceAutoEngineConfig, BtcMarketShieldStatus } from './binanceAutoEngine.ts';
import type { FuturesScalpConfig, FuturesScalpSetup } from './binanceFuturesScalper.ts';
import { roundPrice } from './binanceFuturesScalper.ts';
import { normalizeBinanceSpotPair } from './binanceLiveSetup.ts';
import type { BotPaperSnapshotPayload, SyncedOpenPositionSummary } from './botTelemetrySync.ts';

export const DEFAULT_MIN_PAPER_ADVANTAGE_PCT = 0.12;
export const DEFAULT_MAX_PAPER_DIP_CAP_PCT = 6.5;
export const DEFAULT_MAX_PAPER_SNAPSHOT_AGE_MS = 45 * 60 * 1000;

export interface PaperDipScoutOpportunity {
  pair: string;
  symbol: string;
  direction: 'LONG' | 'SHORT' | 'BUY';
  paperEntryPrice: number;
  currentPrice: number;
  priceAdvantagePct: number;
  paperRoePct: number;
  paperUnrealizedPnlUsdt: number;
  eligible: boolean;
  skipReason?: string;
  headline: string;
}

export interface PaperDipScoutSummary {
  enabled: boolean;
  snapshotFresh: boolean;
  snapshotUpdatedAtIso: string | null;
  redPaperPositionsCount: number;
  eligibleCount: number;
  opportunities: PaperDipScoutOpportunity[];
  headline: string;
}

export interface FuturesPaperDipMatch {
  setup: FuturesScalpSetup;
  opportunity: PaperDipScoutOpportunity;
}

export interface SpotPaperDipMatch {
  candidate: AutoEntryCandidate;
  opportunity: PaperDipScoutOpportunity;
}

export function isPaperSnapshotFresh(
  snapshot: BotPaperSnapshotPayload | null | undefined,
  nowMs: number = Date.now(),
  maxAgeMs: number = DEFAULT_MAX_PAPER_SNAPSHOT_AGE_MS
): boolean {
  if (!snapshot || !snapshot.updatedAtIso) return false;
  const ts = Date.parse(snapshot.updatedAtIso);
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts <= maxAgeMs && ts <= nowMs + 5 * 60 * 1000;
}

export function computePriceAdvantagePct(params: {
  direction: 'LONG' | 'SHORT' | 'BUY';
  paperEntryPrice: number;
  currentPrice: number;
}): number {
  const { direction, paperEntryPrice, currentPrice } = params;
  if (!Number.isFinite(paperEntryPrice) || paperEntryPrice <= 0) return 0;
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) return 0;
  if (direction === 'SHORT') {
    return ((currentPrice - paperEntryPrice) / paperEntryPrice) * 100;
  }
  return ((paperEntryPrice - currentPrice) / paperEntryPrice) * 100;
}

function isPaperPositionInRed(pos: SyncedOpenPositionSummary, advantagePct: number): boolean {
  return pos.unrealizedPnlUsdt < 0 || pos.roePct < 0 || advantagePct >= DEFAULT_MIN_PAPER_ADVANTAGE_PCT;
}

export function findFuturesPaperDipScoutOpportunities(params: {
  paperSnapshot: BotPaperSnapshotPayload | null | undefined;
  setups: readonly FuturesScalpSetup[];
  existingRealPairs: readonly string[];
  config: Pick<
    FuturesScalpConfig,
    | 'paperDipScoutEnabled'
    | 'allowLongScalps'
    | 'allowShortScalps'
    | 'btcCrashShieldEnabled'
    | 'marginPerTradeUsdt'
    | 'leverage'
  >;
  btcCrashBlocked?: boolean;
  nowMs?: number;
  minAdvantagePct?: number;
  maxDipCapPct?: number;
}): {
  matches: FuturesPaperDipMatch[];
  summary: PaperDipScoutSummary;
} {
  const {
    paperSnapshot,
    setups,
    existingRealPairs,
    config,
    btcCrashBlocked = false,
    nowMs = Date.now(),
    minAdvantagePct = DEFAULT_MIN_PAPER_ADVANTAGE_PCT,
    maxDipCapPct = DEFAULT_MAX_PAPER_DIP_CAP_PCT,
  } = params;

  const enabled = config.paperDipScoutEnabled !== false;
  const fresh = isPaperSnapshotFresh(paperSnapshot, nowMs);
  const setupByPair = new Map<string, FuturesScalpSetup>();
  for (const s of setups) {
    setupByPair.set(s.pair.toUpperCase(), s);
  }
  const heldSet = new Set(existingRealPairs.map((p) => p.toUpperCase()));

  if (!enabled || !fresh || !paperSnapshot || paperSnapshot.openPositions.length === 0) {
    return {
      matches: [],
      summary: {
        enabled,
        snapshotFresh: fresh,
        snapshotUpdatedAtIso: paperSnapshot?.updatedAtIso ?? null,
        redPaperPositionsCount: 0,
        eligibleCount: 0,
        opportunities: [],
        headline: !enabled
          ? 'Paper-Dip Scout OFF — enable to capture discounted Real entries from red Paper trades.'
          : !fresh
            ? 'Waiting for live Paper Futures positions to sync for dip-discount scanning.'
            : 'No open Paper Futures positions yet — Scout standing by.',
      },
    };
  }

  const opportunities: PaperDipScoutOpportunity[] = [];
  const matches: FuturesPaperDipMatch[] = [];
  let redCount = 0;

  for (const pos of paperSnapshot.openPositions) {
    const pair = pos.pair.toUpperCase();
    const dir = pos.direction === 'SHORT' ? 'SHORT' : 'LONG';
    const liveSetup = setupByPair.get(pair);
    const currentPrice =
      liveSetup && liveSetup.markPrice > 0
        ? liveSetup.markPrice
        : liveSetup && liveSetup.entryPrice > 0
          ? liveSetup.entryPrice
          : pos.markPrice;

    const advantagePct = Number(
      computePriceAdvantagePct({
        direction: dir,
        paperEntryPrice: pos.entryPrice,
        currentPrice,
      }).toFixed(2)
    );

    if (!isPaperPositionInRed(pos, advantagePct)) {
      continue;
    }
    redCount += 1;

    const baseOpp: PaperDipScoutOpportunity = {
      pair,
      symbol: pos.symbol.toUpperCase(),
      direction: dir,
      paperEntryPrice: pos.entryPrice,
      currentPrice,
      priceAdvantagePct: advantagePct,
      paperRoePct: pos.roePct,
      paperUnrealizedPnlUsdt: pos.unrealizedPnlUsdt,
      eligible: false,
      headline: `${pair} ${dir}: Paper $${pos.entryPrice} -> Live $${currentPrice} (${advantagePct >= 0 ? `+${advantagePct}%` : `${advantagePct}%`} edge)`,
    };

    if (btcCrashBlocked && config.btcCrashShieldEnabled) {
      opportunities.push({
        ...baseOpp,
        skipReason: 'BTC Crash Shield active — waiting for BTC stability.',
      });
      continue;
    }

    if (heldSet.has(pair)) {
      opportunities.push({
        ...baseOpp,
        skipReason: 'Already holding or armed in Real Futures.',
      });
      continue;
    }

    if ((dir === 'LONG' && !config.allowLongScalps) || (dir === 'SHORT' && !config.allowShortScalps)) {
      opportunities.push({
        ...baseOpp,
        skipReason: `${dir} direction disabled in Real Futures settings.`,
      });
      continue;
    }

    if (advantagePct < minAdvantagePct) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Discount ${advantagePct}% below ${minAdvantagePct}% min fee-advantage threshold.`,
      });
      continue;
    }

    if (advantagePct > maxDipCapPct) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Move ${advantagePct}% exceeded safe ${maxDipCapPct}% dip cap (falling knife guard).`,
      });
      continue;
    }

    if (!liveSetup) {
      opportunities.push({
        ...baseOpp,
        skipReason: 'Waiting for live 1m/5m Binance candle scan on this pair.',
      });
      continue;
    }

    if (liveSetup.direction !== dir) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Live trend flipped ${liveSetup.direction} — trend not aligned with Paper ${dir}.`,
      });
      continue;
    }

    if (liveSetup.scalpScore < 64) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Live setup score ${liveSetup.scalpScore} < 64 minimum trend strength.`,
      });
      continue;
    }

    if (typeof liveSetup.chopEfficiencyPct === 'number' && liveSetup.chopEfficiencyPct < 22) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Extreme choppy market (${liveSetup.chopEfficiencyPct.toFixed(0)}% efficiency) — paused.`,
      });
      continue;
    }

    // Bounce / flow check so we avoid vertical knife-catching while remaining adaptive
    const flowHealthy =
      dir === 'LONG'
        ? liveSetup.takerBuyRatio >= 0.42 || liveSetup.rsi1m <= 42
        : liveSetup.takerBuyRatio <= 0.58 || liveSetup.rsi1m >= 58;

    if (!flowHealthy) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Waiting for selling/buying pressure to stabilize before ${dir} dip entry.`,
      });
      continue;
    }

    const eligibleOpp: PaperDipScoutOpportunity = {
      ...baseOpp,
      eligible: true,
      headline: `READY: ${pair} ${dir} @ $${currentPrice} (+${advantagePct}% cheaper than Paper $${pos.entryPrice})`,
    };
    opportunities.push(eligibleOpp);

    const effectiveEntry = roundPrice(currentPrice);
    const boostedSetup: FuturesScalpSetup = {
      ...liveSetup,
      qualified: true,
      entryPrice: effectiveEntry,
      markPrice: effectiveEntry,
      scalpScore: Math.min(96, Math.max(liveSetup.scalpScore, 78)),
      setupLabel: `Paper-Dip Scout (+${advantagePct}% Better Price)`,
      reasonSummary: `Paper Scout ${dir} @ $${pos.entryPrice} dipped ${advantagePct}% while trend stayed ${dir} (Score ${liveSetup.scalpScore}) — Real enters discounted at $${effectiveEntry}.`,
      sourceTag: 'CORE_SCANNER',
    };
    matches.push({ setup: boostedSetup, opportunity: eligibleOpp });
  }

  matches.sort((a, b) => b.opportunity.priceAdvantagePct - a.opportunity.priceAdvantagePct);

  const summary: PaperDipScoutSummary = {
    enabled: true,
    snapshotFresh: true,
    snapshotUpdatedAtIso: paperSnapshot.updatedAtIso,
    redPaperPositionsCount: redCount,
    eligibleCount: matches.length,
    opportunities,
    headline:
      matches.length > 0
        ? `${matches.length} Paper-Dip Discount${matches.length > 1 ? 's' : ''} ready (${matches[0].opportunity.pair} +${matches[0].opportunity.priceAdvantagePct}% cheaper entry).`
        : redCount > 0
          ? `${redCount} red Paper trade${redCount > 1 ? 's' : ''} tracked — waiting for trend/stabilization confirmation.`
          : 'All synced Paper Futures trades are green — Scout standing by.',
  };

  return { matches, summary };
}

export function findSpotPaperDipScoutCandidates(params: {
  paperSnapshot: BotPaperSnapshotPayload | null | undefined;
  livePrices: Record<string, number>;
  btcShield: Pick<BtcMarketShieldStatus, 'entriesAllowed' | 'regime'>;
  heldSymbols: readonly string[];
  config: Pick<
    BinanceAutoEngineConfig,
    'paperDipScoutEnabled' | 'minGemScoreForAutoEntry' | 'tpOnlyTargetPct'
  >;
  change1hBySymbol?: Record<string, number>;
  nowMs?: number;
  minAdvantagePct?: number;
  maxDipCapPct?: number;
}): {
  matches: SpotPaperDipMatch[];
  summary: PaperDipScoutSummary;
} {
  const {
    paperSnapshot,
    livePrices,
    btcShield,
    heldSymbols,
    config,
    change1hBySymbol = {},
    nowMs = Date.now(),
    minAdvantagePct = DEFAULT_MIN_PAPER_ADVANTAGE_PCT,
    maxDipCapPct = DEFAULT_MAX_PAPER_DIP_CAP_PCT,
  } = params;

  const enabled = config.paperDipScoutEnabled !== false;
  const fresh = isPaperSnapshotFresh(paperSnapshot, nowMs);
  const heldSet = new Set(heldSymbols.map((s) => s.toUpperCase()));

  if (!enabled || !fresh || !paperSnapshot || paperSnapshot.openPositions.length === 0) {
    return {
      matches: [],
      summary: {
        enabled,
        snapshotFresh: fresh,
        snapshotUpdatedAtIso: paperSnapshot?.updatedAtIso ?? null,
        redPaperPositionsCount: 0,
        eligibleCount: 0,
        opportunities: [],
        headline: !enabled
          ? 'Paper-Dip Scout OFF — enable to capture discounted Real Spot buys from red Paper trades.'
          : !fresh
            ? 'Waiting for live Paper Spot positions to sync for dip-discount scanning.'
            : 'No open Paper Spot positions yet — Scout standing by.',
      },
    };
  }

  const opportunities: PaperDipScoutOpportunity[] = [];
  const matches: SpotPaperDipMatch[] = [];
  let redCount = 0;

  for (const pos of paperSnapshot.openPositions) {
    const symbol = pos.symbol.toUpperCase();
    const pair = normalizeBinanceSpotPair(pos.pair || symbol);
    const livePrice = Number(livePrices[symbol] || pos.markPrice || 0);
    const advantagePct = Number(
      computePriceAdvantagePct({
        direction: 'BUY',
        paperEntryPrice: pos.entryPrice,
        currentPrice: livePrice,
      }).toFixed(2)
    );

    if (!isPaperPositionInRed(pos, advantagePct)) {
      continue;
    }
    redCount += 1;

    const baseOpp: PaperDipScoutOpportunity = {
      pair,
      symbol,
      direction: 'BUY',
      paperEntryPrice: pos.entryPrice,
      currentPrice: livePrice,
      priceAdvantagePct: advantagePct,
      paperRoePct: pos.roePct,
      paperUnrealizedPnlUsdt: pos.unrealizedPnlUsdt,
      eligible: false,
      headline: `${symbol}/USDT BUY: Paper $${pos.entryPrice} -> Live $${livePrice} (${advantagePct >= 0 ? `+${advantagePct}%` : `${advantagePct}%`} cheaper)`,
    };

    if (!btcShield.entriesAllowed) {
      opportunities.push({
        ...baseOpp,
        skipReason: `BTC Shield (${btcShield.regime}) paused new Spot buys.`,
      });
      continue;
    }

    if (heldSet.has(symbol)) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Already holding ${symbol} in Real Spot.`,
      });
      continue;
    }

    if (livePrice <= 0) {
      opportunities.push({
        ...baseOpp,
        skipReason: 'Waiting for live Binance Spot ticker price.',
      });
      continue;
    }

    if (advantagePct < minAdvantagePct) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Discount ${advantagePct}% below ${minAdvantagePct}% min fee-advantage threshold.`,
      });
      continue;
    }

    if (advantagePct > maxDipCapPct) {
      opportunities.push({
        ...baseOpp,
        skipReason: `Dip ${advantagePct}% exceeded safe ${maxDipCapPct}% cap (falling knife guard).`,
      });
      continue;
    }

    const chg1h = change1hBySymbol[symbol];
    if (typeof chg1h === 'number' && chg1h < -3.2) {
      opportunities.push({
        ...baseOpp,
        skipReason: `1h momentum dumping (${chg1h.toFixed(2)}%) — waiting for floor stabilization.`,
      });
      continue;
    }

    const eligibleOpp: PaperDipScoutOpportunity = {
      ...baseOpp,
      eligible: true,
      headline: `READY: ${symbol} BUY @ $${livePrice} (+${advantagePct}% cheaper than Paper $${pos.entryPrice})`,
    };
    opportunities.push(eligibleOpp);

    const decimals = livePrice >= 100 ? 2 : livePrice >= 1 ? 4 : 6;
    const tpPct = Math.max(1.5, Number(config.tpOnlyTargetPct || 2.5));
    const candidate: AutoEntryCandidate = {
      symbol,
      pair,
      spotBuyEligible: true,
      gemScore: Math.min(94, Math.max(config.minGemScoreForAutoEntry, 82)),
      entryPrice: Number(livePrice.toFixed(decimals)),
      stopLossPrice: Number((livePrice * 0.968).toFixed(decimals)),
      tp1Price: Number((livePrice * (1 + Math.max(0.015, tpPct / 100))).toFixed(decimals)),
      tp2Price: Number((livePrice * (1 + Math.max(0.035, (tpPct * 1.8) / 100))).toFixed(decimals)),
      tp3Price: Number((livePrice * (1 + Math.max(0.065, (tpPct * 2.8) / 100))).toFixed(decimals)),
      trailingCallbackPct: 0.75,
      strategyName: `Paper-Dip Scout (+${advantagePct}% Better Price)`,
      gemReason: `Paper Spot BUY @ $${pos.entryPrice} dipped ${advantagePct}% while BTC Shield stayed safe — Real buys discounted at $${livePrice.toFixed(decimals)} for faster TP.`,
    };
    matches.push({ candidate, opportunity: eligibleOpp });
  }

  matches.sort((a, b) => b.opportunity.priceAdvantagePct - a.opportunity.priceAdvantagePct);

  const summary: PaperDipScoutSummary = {
    enabled: true,
    snapshotFresh: true,
    snapshotUpdatedAtIso: paperSnapshot.updatedAtIso,
    redPaperPositionsCount: redCount,
    eligibleCount: matches.length,
    opportunities,
    headline:
      matches.length > 0
        ? `${matches.length} Paper-Dip Spot Discount${matches.length > 1 ? 's' : ''} ready (${matches[0].opportunity.symbol} +${matches[0].opportunity.priceAdvantagePct}% cheaper).`
        : redCount > 0
          ? `${redCount} red Paper Spot trade${redCount > 1 ? 's' : ''} tracked — waiting for safe floor stabilization.`
          : 'All synced Paper Spot trades are green — Scout standing by.',
  };

  return { matches, summary };
}
