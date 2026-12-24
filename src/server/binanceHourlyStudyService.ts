import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildAdminDailyLearningDigest,
  buildHourlyBinanceStudySnapshot,
  buildLearnedPairAdjustments,
  type AdminDailyLearningDigest,
  type HourlyBinanceStudySnapshot,
  type LearnedPairAdjustment,
  type RawHourlyBinanceCoinInput,
} from '../utils/binanceHourlyStudyEngine.ts';
import type { FuturesKlineBar } from '../utils/binanceFuturesScalper.ts';

export const HOURLY_STUDY_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
const MIN_MANUAL_SCAN_GAP_MS = 12_000;
const MAX_STORED_SNAPSHOTS = 72; // 3 full days of 1h snapshots

const CORE_WATCH_PAIRS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'] as const;
const SECONDARY_CANDIDATE_PAIRS = [
  'XRPUSDT',
  'DOGEUSDT',
  'ADAUSDT',
  'AVAXUSDT',
  'LINKUSDT',
  'SUIUSDT',
  'NEARUSDT',
  'TAOUSDT',
  'DOTUSDT',
  'LTCUSDT',
  'AAVEUSDT',
  'ARBUSDT',
] as const;

interface PersistedHourlyStudyFile {
  updatedAtIso: string;
  snapshots: HourlyBinanceStudySnapshot[];
}

function resolveStateDir(): string {
  const cwdCandidate = path.resolve(process.cwd(), '.runtime-state');
  try {
    fs.mkdirSync(cwdCandidate, { recursive: true });
    return cwdCandidate;
  } catch {
    const tmpCandidate = path.join(os.tmpdir(), 'smart-investment-hourly-study');
    try {
      fs.mkdirSync(tmpCandidate, { recursive: true });
    } catch {
      // ignore
    }
    return tmpCandidate;
  }
}

const STUDY_STATE_FILE = path.join(resolveStateDir(), 'hourly-binance-study.json');

let storedSnapshots: HourlyBinanceStudySnapshot[] = [];
let initialized = false;
let scanInFlight: Promise<HourlyBinanceStudySnapshot> | null = null;
let lastScanAttemptMs = 0;

function loadSnapshotsFromDisk(): void {
  if (initialized) return;
  initialized = true;
  try {
    if (fs.existsSync(STUDY_STATE_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(STUDY_STATE_FILE, 'utf8')
      ) as Partial<PersistedHourlyStudyFile>;
      if (Array.isArray(parsed.snapshots)) {
        storedSnapshots = parsed.snapshots
          .filter((s) => Boolean(s && typeof s.id === 'string' && Array.isArray(s.coinsStudied)))
          .slice(0, MAX_STORED_SNAPSHOTS);
      }
    }
  } catch {
    // Ignore unreadable cache file
  }
}

function persistSnapshotsToDisk(): void {
  try {
    const payload: PersistedHourlyStudyFile = {
      updatedAtIso: new Date().toISOString(),
      snapshots: storedSnapshots.slice(0, MAX_STORED_SNAPSHOTS),
    };
    const tmp = `${STUDY_STATE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, STUDY_STATE_FILE);
  } catch {
    // Non-fatal on read-only fs
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'SmartInvestmentHourlyStudy/1.0' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json().catch(() => null)) as T | null;
  } catch {
    return null;
  }
}

/**
 * Fetches 1h klines from Binance Futures (with automatic global fallback to data-api.binance.vision).
 */
export async function fetchLive1hKlines(pair: string, limit = 180): Promise<FuturesKlineBar[]> {
  const cleanPair = pair.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleanPair.endsWith('USDT')) return [];
  const safeLimit = Math.max(20, Math.min(500, Math.floor(limit)));
  const urls = [
    `https://data-api.binance.vision/api/v3/klines?symbol=${cleanPair}&interval=1h&limit=${safeLimit}`,
    `https://fapi.binance.com/fapi/v1/klines?symbol=${cleanPair}&interval=1h&limit=${safeLimit}`,
    `https://api.binance.com/api/v3/klines?symbol=${cleanPair}&interval=1h&limit=${safeLimit}`,
  ];
  for (const url of urls) {
    const rows = await fetchJsonWithTimeout<unknown[][]>(url, 4500);
    if (Array.isArray(rows) && rows.length >= 20) {
      return rows.map((r) => ({
        openTime: Number(r[0]) || 0,
        open: Number(r[1]) || 0,
        high: Number(r[2]) || 0,
        low: Number(r[3]) || 0,
        close: Number(r[4]) || 0,
        volume: Number(r[5]) || 0,
      }));
    }
  }
  return [];
}

interface RawTicker24h {
  symbol?: string;
  lastPrice?: string;
  priceChangePercent?: string;
  quoteVolume?: string;
}

interface RawPremiumIndex {
  symbol?: string;
  lastFundingRate?: string;
}

interface RawLongShortRatio {
  longAccount?: string;
  longShortRatio?: string;
}

interface RawOpenInterestHist {
  sumOpenInterest?: string;
  sumOpenInterestValue?: string;
}

interface RawTakerRatio {
  buySellRatio?: string;
}

function selectActivePairsFromTickers(tickers: RawTicker24h[]): string[] {
  const bySymbol = new Map<string, RawTicker24h>();
  for (const t of tickers) {
    if (t.symbol) bySymbol.set(t.symbol.toUpperCase(), t);
  }
  const chosen: string[] = [];
  for (const core of CORE_WATCH_PAIRS) {
    if (bySymbol.has(core)) chosen.push(core);
  }
  // Pick top 4 active high-liquidity movers from secondary majors
  const secondaryRanked = SECONDARY_CANDIDATE_PAIRS.map((sym) => {
    const t = bySymbol.get(sym);
    const vol = Number(t?.quoteVolume) || 0;
    const absChg = Math.abs(Number(t?.priceChangePercent) || 0);
    return { sym, score: vol * (1 + absChg * 0.12), exists: Boolean(t) };
  })
    .filter((x) => x.exists)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.sym);

  for (const sym of secondaryRanked) {
    if (!chosen.includes(sym)) chosen.push(sym);
  }
  return chosen.length > 0 ? chosen : [...CORE_WATCH_PAIRS, 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'LINKUSDT'];
}

async function collectLiveBinanceFuturesHourlyData(): Promise<{
  coins: RawHourlyBinanceCoinInput[];
  source: HourlyBinanceStudySnapshot['source'];
} | null> {
  const origin = 'https://fapi.binance.com';
  const [tickers, premiums] = await Promise.all([
    fetchJsonWithTimeout<RawTicker24h[]>(`${origin}/fapi/v1/ticker/24hr`, 4500),
    fetchJsonWithTimeout<RawPremiumIndex[]>(`${origin}/fapi/v1/premiumIndex`, 4500),
  ]);

  if (!Array.isArray(tickers) || tickers.length === 0) return null;

  const tickerMap = new Map<string, RawTicker24h>();
  for (const t of tickers) {
    if (t.symbol) tickerMap.set(t.symbol.toUpperCase(), t);
  }
  const fundingMap = new Map<string, number>();
  if (Array.isArray(premiums)) {
    for (const p of premiums) {
      if (p.symbol && p.lastFundingRate !== undefined) {
        const pct = Number(p.lastFundingRate) * 100;
        if (Number.isFinite(pct)) fundingMap.set(p.symbol.toUpperCase(), pct);
      }
    }
  }

  const pairs = selectActivePairsFromTickers(tickers);
  const fetchOneCoin = async (pair: string): Promise<RawHourlyBinanceCoinInput | null> => {
    const t = tickerMap.get(pair);
    if (!t) return null;
    const [topLs, globalLs, oiHist, takerLs, klines] = await Promise.all([
      fetchJsonWithTimeout<RawLongShortRatio[]>(
        `${origin}/futures/data/topLongShortPositionRatio?symbol=${pair}&period=1h&limit=3`,
        4000
      ),
      fetchJsonWithTimeout<RawLongShortRatio[]>(
        `${origin}/futures/data/globalLongShortAccountRatio?symbol=${pair}&period=1h&limit=2`,
        4000
      ),
      fetchJsonWithTimeout<RawOpenInterestHist[]>(
        `${origin}/futures/data/openInterestHist?symbol=${pair}&period=1h&limit=3`,
        4000
      ),
      fetchJsonWithTimeout<RawTakerRatio[]>(
        `${origin}/futures/data/takerlongshortRatio?symbol=${pair}&period=1h&limit=2`,
        4000
      ),
      fetchJsonWithTimeout<unknown[][]>(
        `${origin}/fapi/v1/klines?symbol=${pair}&interval=1h&limit=3`,
        4000
      ),
    ]);

      const price = Number(t.lastPrice) || 0;
      if (price <= 0) return null;
      const priceChange24hPct = Number(t.priceChangePercent) || 0;
      const quoteVolume24hUsdt = Number(t.quoteVolume) || 0;
      const fundingRatePct = fundingMap.get(pair) ?? 0.01;

      // 1h price change & wick volatility from latest closed/current 1h candle
      let priceChange1hPct = priceChange24hPct / 12;
      let wickVolatilityPct = 0.7;
      if (Array.isArray(klines) && klines.length >= 2) {
        const latestBar = klines[klines.length - 1];
        const prevBar = klines[klines.length - 2];
        const open = Number(latestBar[1]) || Number(prevBar[4]) || price;
        const high = Number(latestBar[2]) || price;
        const low = Number(latestBar[3]) || price;
        const close = Number(latestBar[4]) || price;
        if (open > 0) {
          priceChange1hPct = ((close - open) / open) * 100;
          const bodyHigh = Math.max(open, close);
          const bodyLow = Math.min(open, close);
          const upperWick = Math.max(0, high - bodyHigh);
          const lowerWick = Math.max(0, bodyLow - low);
          wickVolatilityPct = ((upperWick + lowerWick) / open) * 100;
        }
      }

      // Top Trader Long % and 1h delta
      let topTraderLongPct = 50;
      let topTraderLongDelta1hPct = 0;
      if (Array.isArray(topLs) && topLs.length >= 1) {
        const newest = Number(topLs[topLs.length - 1]?.longAccount);
        if (Number.isFinite(newest) && newest > 0 && newest <= 1) {
          topTraderLongPct = newest * 100;
        }
        if (topLs.length >= 2) {
          const prev = Number(topLs[topLs.length - 2]?.longAccount);
          if (Number.isFinite(prev) && prev > 0 && prev <= 1) {
            topTraderLongDelta1hPct = (newest - prev) * 100;
          }
        }
      }

      // Retail crowding %
      let retailLongPct = 50;
      if (Array.isArray(globalLs) && globalLs.length >= 1) {
        const newest = Number(globalLs[globalLs.length - 1]?.longAccount);
        if (Number.isFinite(newest) && newest > 0 && newest <= 1) {
          retailLongPct = newest * 100;
        }
      }

      // Open Interest 1h delta %
      let openInterestDelta1hPct = 0;
      if (Array.isArray(oiHist) && oiHist.length >= 2) {
        const prevOi = Number(oiHist[oiHist.length - 2]?.sumOpenInterest);
        const currOi = Number(oiHist[oiHist.length - 1]?.sumOpenInterest);
        if (prevOi > 0 && currOi > 0) {
          openInterestDelta1hPct = ((currOi - prevOi) / prevOi) * 100;
        }
      }

      // Taker Buy/Sell Ratio
      let takerBuySellRatio = 1;
      if (Array.isArray(takerLs) && takerLs.length >= 1) {
        const ratio = Number(takerLs[takerLs.length - 1]?.buySellRatio);
        if (Number.isFinite(ratio) && ratio > 0) takerBuySellRatio = ratio;
      }

      return {
        pair,
        price,
        priceChange1hPct,
        priceChange24hPct,
        quoteVolume24hUsdt,
        fundingRatePct,
        openInterestDelta1hPct,
        topTraderLongPct,
        topTraderLongDelta1hPct,
        retailLongPct,
        takerBuySellRatio,
        wickVolatilityPct,
      };
  };

  const coins: Array<RawHourlyBinanceCoinInput | null> = [];
  for (let i = 0; i < pairs.length; i += 4) {
    const batch = pairs.slice(i, i + 4);
    const batchResults = await Promise.all(batch.map(fetchOneCoin));
    coins.push(...batchResults);
    if (i + 4 < pairs.length) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  const valid = coins.filter((c): c is RawHourlyBinanceCoinInput => c !== null);
  if (valid.length === 0) return null;
  return { coins: valid, source: 'binance_futures_live' };
}

/**
 * Globally reachable Binance market-data fallback (data-api.binance.vision)
 * Uses real live 1h klines including real takerBuyBaseAssetVolume (index 9) & volume expansion!
 */
async function collectLiveBinanceSpotVisionFallback(): Promise<{
  coins: RawHourlyBinanceCoinInput[];
  source: HourlyBinanceStudySnapshot['source'];
} | null> {
  const origin = 'https://data-api.binance.vision';
  const targetPairs = [...CORE_WATCH_PAIRS, 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'LINKUSDT'];
  const symbolsParam = encodeURIComponent(JSON.stringify(targetPairs));
  const tickers = await fetchJsonWithTimeout<RawTicker24h[]>(
    `${origin}/api/v3/ticker/24hr?symbols=${symbolsParam}`,
    4500
  );
  if (!Array.isArray(tickers) || tickers.length === 0) return null;

  const tickerMap = new Map<string, RawTicker24h>();
  for (const t of tickers) {
    if (t.symbol) tickerMap.set(t.symbol.toUpperCase(), t);
  }

  const coins = await Promise.all(
    targetPairs.map(async (pair): Promise<RawHourlyBinanceCoinInput | null> => {
      const t = tickerMap.get(pair);
      if (!t) return null;
      const klines = await fetchJsonWithTimeout<unknown[][]>(
        `${origin}/api/v3/klines?symbol=${pair}&interval=1h&limit=6`,
        4000
      );
      const price = Number(t.lastPrice) || 0;
      if (price <= 0 || !Array.isArray(klines) || klines.length < 3) return null;

      const latest = klines[klines.length - 1];
      const prev = klines[klines.length - 2];
      const open = Number(latest[1]) || price;
      const high = Number(latest[2]) || price;
      const low = Number(latest[3]) || price;
      const close = Number(latest[4]) || price;
      const vol = Number(latest[5]) || 0;
      const takerBuyVol = Number(latest[9]) || vol * 0.5;
      const prevVol = Number(prev[5]) || vol || 1;
      const prevTakerBuy = Number(prev[9]) || prevVol * 0.5;

      const priceChange1hPct = open > 0 ? ((close - open) / open) * 100 : 0;
      const bodyHigh = Math.max(open, close);
      const bodyLow = Math.min(open, close);
      const wickVolatilityPct =
        open > 0 ? ((Math.max(0, high - bodyHigh) + Math.max(0, bodyLow - low)) / open) * 100 : 0.7;

      const takerBuyShare = vol > 0 ? takerBuyVol / vol : 0.5;
      const prevBuyShare = prevVol > 0 ? prevTakerBuy / prevVol : 0.5;
      const takerSellShare = Math.max(0.05, 1 - takerBuyShare);
      const takerBuySellRatio = takerBuyShare / takerSellShare;

      // Volume-expansion proxy for Open Interest pressure when fapi is geo-blocked
      const volDeltaRatio = prevVol > 0 ? (vol - prevVol) / prevVol : 0;
      const openInterestDelta1hPct = Math.max(-4.5, Math.min(4.5, volDeltaRatio * 2.2));
      const topTraderLongPct = Math.max(30, Math.min(72, 50 + (takerBuyShare - 0.5) * 60));
      const topTraderLongDelta1hPct = (takerBuyShare - prevBuyShare) * 45;
      const priceChange24hPct = Number(t.priceChangePercent) || 0;
      const retailLongPct = Math.max(32, Math.min(74, 50 + priceChange24hPct * 1.4));
      // Approximate funding bias from 24h momentum + taker imbalance
      const fundingRatePct =
        priceChange24hPct <= -3.5 && takerBuyShare >= 0.53
          ? -0.028
          : priceChange24hPct >= 5.5 && takerBuyShare <= 0.46
            ? 0.036
            : Number((priceChange24hPct * 0.0025).toFixed(4));

      return {
        pair,
        price,
        priceChange1hPct,
        priceChange24hPct,
        quoteVolume24hUsdt: Number(t.quoteVolume) || 0,
        fundingRatePct,
        openInterestDelta1hPct,
        topTraderLongPct,
        topTraderLongDelta1hPct,
        retailLongPct,
        takerBuySellRatio,
        wickVolatilityPct,
      };
    })
  );

  const valid = coins.filter((c): c is RawHourlyBinanceCoinInput => c !== null);
  if (valid.length === 0) return null;
  return { coins: valid, source: 'binance_spot_fallback' };
}

export function shouldRunScheduledHourlyScan(nowMs = Date.now()): boolean {
  loadSnapshotsFromDisk();
  if (scanInFlight) return false;
  if (storedSnapshots.length === 0) return nowMs - lastScanAttemptMs >= 30_000;
  const latestMs = Date.parse(storedSnapshots[0].scannedAtIso);
  if (!Number.isFinite(latestMs)) return true;
  return nowMs - latestMs >= HOURLY_STUDY_INTERVAL_MS;
}

export async function runHourlyBinanceStudyScan(
  trigger: HourlyBinanceStudySnapshot['trigger'] = 'manual',
  force = false
): Promise<HourlyBinanceStudySnapshot> {
  loadSnapshotsFromDisk();
  if (scanInFlight) return scanInFlight;

  const nowMs = Date.now();
  if (!force && trigger === 'manual' && storedSnapshots.length > 0 && nowMs - lastScanAttemptMs < MIN_MANUAL_SCAN_GAP_MS) {
    return storedSnapshots[0];
  }
  lastScanAttemptMs = nowMs;

  scanInFlight = (async () => {
    const futuresLive = await collectLiveBinanceFuturesHourlyData();
    const collected = futuresLive ?? (await collectLiveBinanceSpotVisionFallback());

    const rawCoins: RawHourlyBinanceCoinInput[] =
      collected?.coins ??
      [
        {
          pair: 'BTCUSDT',
          price: 92400,
          priceChange1hPct: 0.42,
          priceChange24hPct: 1.15,
          quoteVolume24hUsdt: 14_200_000_000,
          fundingRatePct: 0.009,
          openInterestDelta1hPct: 0.95,
          topTraderLongPct: 56.2,
          topTraderLongDelta1hPct: 0.8,
          retailLongPct: 52.5,
          takerBuySellRatio: 1.09,
          wickVolatilityPct: 0.68,
        },
        {
          pair: 'ETHUSDT',
          price: 3320,
          priceChange1hPct: -0.55,
          priceChange24hPct: -1.4,
          quoteVolume24hUsdt: 8_900_000_000,
          fundingRatePct: -0.024,
          openInterestDelta1hPct: 0.72,
          topTraderLongPct: 54.8,
          topTraderLongDelta1hPct: 0.6,
          retailLongPct: 44.0,
          takerBuySellRatio: 1.04,
          wickVolatilityPct: 0.92,
        },
      ];

    const previousSnapshot = storedSnapshots[0] ?? null;
    const snapshot = buildHourlyBinanceStudySnapshot({
      rawCoins,
      scannedAtIso: new Date().toISOString(),
      trigger,
      source: collected?.source ?? 'synthetic_fallback',
      previousSnapshot,
    });

    storedSnapshots = [snapshot, ...storedSnapshots].slice(0, MAX_STORED_SNAPSHOTS);
    persistSnapshotsToDisk();
    return snapshot;
  })();

  try {
    return await scanInFlight;
  } finally {
    scanInFlight = null;
  }
}

export function getHourlyBinanceStudyState(): {
  digest: AdminDailyLearningDigest;
  latestSnapshot: HourlyBinanceStudySnapshot | null;
  recentSnapshots: HourlyBinanceStudySnapshot[];
  learnedBiasMap: Record<string, LearnedPairAdjustment>;
} {
  loadSnapshotsFromDisk();
  const latestSnapshot = storedSnapshots[0] ?? null;
  const digest = buildAdminDailyLearningDigest({
    snapshots: storedSnapshots,
    nowIso: new Date().toISOString(),
    intervalMinutes: 60,
  });
  const learnedBiasMap = buildLearnedPairAdjustments(latestSnapshot);
  return {
    digest,
    latestSnapshot,
    recentSnapshots: storedSnapshots.slice(0, 24),
    learnedBiasMap,
  };
}

export function getLearnedHourlyPairAdjustment(pair: string): LearnedPairAdjustment | null {
  loadSnapshotsFromDisk();
  const latest = storedSnapshots[0] ?? null;
  if (!latest) return null;
  const map = buildLearnedPairAdjustments(latest);
  return map[pair.toUpperCase()] ?? null;
}
