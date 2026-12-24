import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  addPairToUniverse,
  formatCompactUsdtVolume,
  loadSavedAssetUniverse,
  PAPER_FUTURES_UNIVERSE_STORAGE_KEY,
  saveAssetUniverse,
  type BinanceAssetMarket,
} from '../utils/binanceAssetUniverse';
import {
  DEFAULT_RALLY_HUNTER_CONFIG,
  type AutonomousRallyEntryDecision,
  type RallyHunterCandidate,
  type RallyHunterConfig,
  type RallyRadarScanSummary,
  type RallySignalType,
} from '../utils/rallyHunterEngine';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

type SignalFilter = 'ALL' | RallySignalType;
type MarketFilter = 'all' | BinanceAssetMarket;

interface RallyScanApiResponse {
  ok?: boolean;
  source?: 'binance_live' | 'fallback';
  config?: RallyHunterConfig;
  spot?: RallyRadarScanSummary | null;
  futures?: RallyRadarScanSummary | null;
  candidates?: RallyHunterCandidate[];
  autonomousDecisions?: Record<string, AutonomousRallyEntryDecision>;
  autoPickedSpotPairs?: string[];
  autoPickedFuturesPairs?: string[];
  topDynamicSpotPairs?: string[];
  topDynamicFuturesPairs?: string[];
  syncedAtIso?: string;
}

interface RallyHunterRadarCardProps {
  mode: 'real' | 'paper';
  onSelectDesk?: (desk: 'live' | 'futures_scalp' | 'paper' | 'futures_paper') => void;
}

function formatPriceSmart(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '$0.00';
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 10) return `$${price.toFixed(3)}`;
  if (price >= 1) return `$${price.toFixed(4)}`;
  if (price >= 0.01) return `$${price.toFixed(5)}`;
  return `$${price.toFixed(6)}`;
}

function getDecisionStatusBadge(
  decision: AutonomousRallyEntryDecision | undefined,
  isAutoPicked: boolean
): { label: string; subtext: string; toneClass: string } {
  if (decision?.action === 'ENTER_NOW_SNIPER') {
    return {
      label: 'Sniper Ready',
      subtext: `Auto-Entry @ ${formatPriceSmart(decision.sniperEntryPrice)} · ${decision.volumeSurgeRatio}x Vol`,
      toneClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
    };
  }
  if (decision?.action === 'ARM_LIMIT_PULLBACK') {
    return {
      label: 'Limit Pullback Armed',
      subtext: `Dip Sniper @ ${formatPriceSmart(decision.sniperEntryPrice)} · RSI ${decision.rsi15m}`,
      toneClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30',
    };
  }
  if (decision?.action === 'WAIT_COOLOFF') {
    return {
      label: 'Anti-FOMO Wait',
      subtext: `Pullback zone ${formatPriceSmart(decision.sniperEntryPrice)} · RSI ${decision.rsi15m}`,
      toneClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
    };
  }
  if (decision?.action === 'REJECT_WEAK' && /falling-knife/i.test(decision.headline)) {
    return {
      label: 'Falling-Knife Shield',
      subtext: `Waiting reversal wick near ${formatPriceSmart(decision.sniperEntryPrice)}`,
      toneClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/30',
    };
  }
  if (isAutoPicked) {
    return {
      label: 'Auto-Hunting 24x7',
      subtext: 'Bot tracking live MTF pullback & volume',
      toneClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25',
    };
  }
  return {
    label: '24x7 Radar Watch',
    subtext: 'Auto-promotes when MTF sniper aligns',
    toneClass: 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-slate-700',
  };
}

export const RallyHunterRadarCard: React.FC<RallyHunterRadarCardProps> = ({
  mode,
  onSelectDesk,
}) => {
  const isReal = mode === 'real';

  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [signalFilter, setSignalFilter] = useState<SignalFilter>('ALL');
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('all');
  const [showAllCandidates, setShowAllCandidates] = useState(false);

  const [config, setConfig] = useState<RallyHunterConfig>(DEFAULT_RALLY_HUNTER_CONFIG);
  const [spotSummary, setSpotSummary] = useState<RallyRadarScanSummary | null>(null);
  const [futuresSummary, setFuturesSummary] = useState<RallyRadarScanSummary | null>(null);
  const [candidates, setCandidates] = useState<RallyHunterCandidate[]>([]);
  const [autonomousDecisions, setAutonomousDecisions] = useState<
    Record<string, AutonomousRallyEntryDecision>
  >({});
  const [autoPickedSpotPairs, setAutoPickedSpotPairs] = useState<string[]>([]);
  const [autoPickedFuturesPairs, setAutoPickedFuturesPairs] = useState<string[]>([]);
  const [dataSource, setDataSource] = useState<'binance_live' | 'fallback'>('binance_live');
  const [syncedAtIso, setSyncedAtIso] = useState<string>('');

  const spotStorageKey = isReal ? undefined : 'smart_ai_binance_paper_spot_universe_v1';
  const futuresStorageKey = isReal ? undefined : PAPER_FUTURES_UNIVERSE_STORAGE_KEY;
  const [activeSpotPairs, setActiveSpotPairs] = useState<string[]>(() =>
    loadSavedAssetUniverse('spot', spotStorageKey)
  );
  const [activeFuturesPairs, setActiveFuturesPairs] = useState<string[]>(() =>
    loadSavedAssetUniverse('futures', futuresStorageKey)
  );

  useEffect(() => {
    setActiveSpotPairs(loadSavedAssetUniverse('spot', spotStorageKey));
    setActiveFuturesPairs(loadSavedAssetUniverse('futures', futuresStorageKey));
  }, [spotStorageKey, futuresStorageKey]);

  // Hands-free silent auto-sync: keeps local Paper/Real bot watchlists enriched automatically
  // with top live rally coins whenever Auto-Pilot is ON — ZERO manual "+ Add" needed!
  const syncAutoPickedPairsSilently = useCallback(
    (spotPicks: string[], futuresPicks: string[], enabled: boolean) => {
      if (!enabled) return;
      if (spotPicks.length > 0) {
        let nextSpot = loadSavedAssetUniverse('spot', spotStorageKey);
        let changed = false;
        for (const p of spotPicks.slice(0, 6)) {
          const res = addPairToUniverse(nextSpot, p, 'spot');
          if (res.changed) {
            nextSpot = res.pairs;
            changed = true;
          }
        }
        if (changed) {
          setActiveSpotPairs(saveAssetUniverse('spot', nextSpot, spotStorageKey));
        }
      }
      if (futuresPicks.length > 0) {
        let nextFut = loadSavedAssetUniverse('futures', futuresStorageKey);
        let changed = false;
        for (const p of futuresPicks.slice(0, 6)) {
          const res = addPairToUniverse(nextFut, p, 'futures');
          if (res.changed) {
            nextFut = res.pairs;
            changed = true;
          }
        }
        if (changed) {
          setActiveFuturesPairs(saveAssetUniverse('futures', nextFut, futuresStorageKey));
        }
      }
    },
    [spotStorageKey, futuresStorageKey]
  );

  const fetchRadar = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      try {
        const res = await fetch(
          `/api/binance/rally-hunter/scan?market=all${forceRefresh ? '&refresh=1' : ''}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as RallyScanApiResponse;
        if (data.ok) {
          const nextCfg = data.config ?? DEFAULT_RALLY_HUNTER_CONFIG;
          setConfig(nextCfg);
          setSpotSummary(data.spot ?? null);
          setFuturesSummary(data.futures ?? null);
          setCandidates(Array.isArray(data.candidates) ? data.candidates : []);
          setAutonomousDecisions(data.autonomousDecisions ?? {});
          const sPicks = Array.isArray(data.autoPickedSpotPairs)
            ? data.autoPickedSpotPairs
            : data.topDynamicSpotPairs ?? [];
          const fPicks = Array.isArray(data.autoPickedFuturesPairs)
            ? data.autoPickedFuturesPairs
            : data.topDynamicFuturesPairs ?? [];
          setAutoPickedSpotPairs(sPicks);
          setAutoPickedFuturesPairs(fPicks);
          if (data.source) setDataSource(data.source);
          if (data.syncedAtIso) setSyncedAtIso(data.syncedAtIso);
          syncAutoPickedPairsSilently(
            sPicks,
            fPicks,
            Boolean(nextCfg.enabled && nextCfg.autoInjectIntoScanners)
          );
        }
      } catch {
        // Keep last known radar snapshot cleanly
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [syncAutoPickedPairsSilently]
  );

  useEffect(() => {
    void fetchRadar(false);
    const id = window.setInterval(() => {
      void fetchRadar(false);
    }, 45_000);
    return () => window.clearInterval(id);
  }, [fetchRadar]);

  const toggle24x7Hunter = async () => {
    setSavingConfig(true);
    const nextEnabled = !config.enabled;
    try {
      const res = await fetch('/api/binance/rally-hunter/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: nextEnabled,
          run24x7: nextEnabled,
          autoInjectIntoScanners: nextEnabled,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { config?: RallyHunterConfig };
        if (json.config) setConfig(json.config);
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (marketFilter !== 'all' && c.market !== marketFilter) return false;
      if (signalFilter !== 'ALL' && c.signalType !== signalFilter) return false;
      return true;
    });
  }, [candidates, marketFilter, signalFilter]);

  const totalScannedPairs =
    (spotSummary?.scannedTotalPairs ?? 0) + (futuresSummary?.scannedTotalPairs ?? 0);
  const totalUpwardRallies =
    (spotSummary?.upwardRallyCount ?? 0) + (futuresSummary?.upwardRallyCount ?? 0);
  const totalCrashDumps = futuresSummary?.crashDumpCount ?? 0;
  const totalPreCoils =
    (spotSummary?.preRallyCoilCount ?? 0) + (futuresSummary?.preRallyCoilCount ?? 0);
  const totalLowerCircuitRebounds =
    (spotSummary?.lowerCircuitReboundCount ?? 0) +
    (futuresSummary?.lowerCircuitReboundCount ?? 0);
  const totalFomoSkipped =
    (spotSummary?.skippedFomoCount ?? 0) + (futuresSummary?.skippedFomoCount ?? 0);

  const autoPickedSpotSet = useMemo(() => new Set(autoPickedSpotPairs), [autoPickedSpotPairs]);
  const autoPickedFuturesSet = useMemo(
    () => new Set(autoPickedFuturesPairs),
    [autoPickedFuturesPairs]
  );

  const sniperReadyCount = useMemo(() => {
    return Object.values(autonomousDecisions).filter(
      (d) => d.approved && (d.action === 'ENTER_NOW_SNIPER' || d.action === 'ARM_LIMIT_PULLBACK')
    ).length;
  }, [autonomousDecisions]);

  const shellClass = isReal
    ? 'rounded-2xl border border-amber-500/35 bg-white dark:bg-[#0B1220] shadow-sm overflow-hidden'
    : 'rounded-2xl border border-indigo-500/35 bg-white dark:bg-[#0B1220] shadow-sm overflow-hidden';

  const headerBgClass = isReal
    ? 'bg-gradient-to-r from-amber-500/[0.08] via-emerald-500/[0.04] to-transparent border-b border-slate-200 dark:border-amber-500/20'
    : 'bg-gradient-to-r from-indigo-500/[0.09] via-sky-500/[0.05] to-transparent border-b border-slate-200 dark:border-indigo-500/20';

  const badgeIconClass = isReal
    ? 'w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0'
    : 'w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0';

  const activeFilterBtnClass = isReal
    ? 'bg-amber-500 text-slate-950 font-bold border-amber-500'
    : 'bg-indigo-600 text-white font-bold border-indigo-600';

  const idleFilterBtnClass =
    'bg-slate-50 dark:bg-[#111B2E] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600';

  return (
    <section
      data-testid={`shikari-rally-hunter-${mode}`}
      className={shellClass}
      aria-label={`Shikari 24/7 Autonomous Rally Hunter (${isReal ? 'Real' : 'Paper'})`}
    >
      {/* Header Row */}
      <div
        className={`px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 ${headerBgClass}`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className={badgeIconClass}>
            <Crosshair className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug">
                Shikari 24/7 Autonomous Rally Hunter
              </h3>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  isReal
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-indigo-700 dark:text-indigo-300'
                }`}
              >
                {isReal ? 'Real Auto-Pilot · Zero Confirmation' : 'Paper Auto-Pilot Mirror'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
              Bot khud 1,400+ coins pick karta hai, 15m/1h/4h sniper pullback par auto-entry leta hai &amp; Trailing TP se profit maximize karta hai (24x7 offline-ready)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto justify-start sm:justify-end">
          <button
            type="button"
            disabled={savingConfig}
            onClick={() => void toggle24x7Hunter()}
            data-testid={`shikari-toggle-24x7-${mode}`}
            className={`h-8 px-2.5 sm:px-3 rounded-lg text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
              config.enabled
                ? isReal
                  ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500'
                  : 'bg-indigo-600 text-white border-indigo-500 hover:bg-indigo-500'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Auto-Pilot 24x7: {config.enabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void fetchRadar(true)}
            aria-label={`Refresh Shikari ${mode} radar`}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111B2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Scan</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand Shikari Radar' : 'Collapse Shikari Radar'}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111B2E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
          >
            {collapsed ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
            <span>{collapsed ? 'Show' : 'Hide'}</span>
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* 4-Metric KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F182A]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                All-Binance Scanned
              </p>
              <p className="mt-1 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-slate-900 dark:text-white">
                {totalScannedPairs > 0 ? totalScannedPairs.toLocaleString() : '—'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {dataSource === 'binance_live' ? 'Live Spot + Futures' : 'Curated Snapshot'} ·{' '}
                {totalFomoSkipped} FOMO blocked
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F182A]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Upward Rallies (LONG)
              </p>
              <p className="mt-1 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-emerald-600 dark:text-emerald-400">
                {totalUpwardRallies}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {sniperReadyCount} MTF sniper entries armed
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F182A]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                Crash &amp; Lower Circuit
              </p>
              <p className="mt-1 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-slate-900 dark:text-white">
                <span className="text-rose-600 dark:text-rose-400">{totalCrashDumps}</span>
                <span className="text-slate-400 mx-1.5 text-sm">/</span>
                <span className="text-cyan-600 dark:text-cyan-400">{totalLowerCircuitRebounds}</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {totalCrashDumps} shorts · {totalLowerCircuitRebounds} floor rebounds · {totalPreCoils} coils
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F182A]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Auto-Picked By Bot
              </p>
              <p className="mt-1 text-lg sm:text-xl font-extrabold font-mono-num tabular-nums text-slate-900 dark:text-white">
                {activeSpotPairs.length}S · {activeFuturesPairs.length}F
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                100% hands-free · no manual confirm
              </p>
            </div>
          </div>

          {/* 5-Pillar Autonomous Rally Recognition & Lower Circuit Rebound Blueprint */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F182A]/80">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Bot className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>1. Hands-Free Auto-Pick (24x7 Server)</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                App band hone par bhi server har 45s me 1,400+ Binance coins &amp; meme tokens scan karke rally, crash aur lower-circuit rebound setups khud pick karta hai.
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F182A]/80">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>2. Sniper Entry + Lower Circuit Shield</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Rally me EMA-9 dip par entry &amp; lower-circuit crash me Falling-Knife block karke floor bounce + buyer absorption wick confirm hone par hi entry leta hai.
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F182A]/80">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Flame className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>3. Fast Rebound TP + Zero-Loss Trail</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Lower-circuit bounce me fast 45% TP1 (+3%–5.5%) par turant Fee-Cleared Break-Even lock, rally runners me 35%/35%/30% Profit-Only Peak Trail!
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Signal type filter"
            >
              {(
                [
                  ['ALL', `All Movers (${candidates.length})`],
                  ['UPWARD_RALLY', `Upward Rally (${totalUpwardRallies})`],
                  ['LOWER_CIRCUIT_REBOUND', `Lower Circuit Rebound (${totalLowerCircuitRebounds})`],
                  ['CRASH_DUMP', `Crash Short (${totalCrashDumps})`],
                  ['PRE_RALLY_COIL', `Pre-Rally Coil (${totalPreCoils})`],
                ] as Array<[SignalFilter, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  data-testid={`rally-filter-${val.toLowerCase()}`}
                  onClick={() => setSignalFilter(val)}
                  className={`h-8 px-2.5 rounded-lg text-xs border transition-colors ${
                    signalFilter === val ? activeFilterBtnClass : idleFilterBtnClass
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
              {(
                [
                  ['all', 'All'],
                  ['spot', 'Spot'],
                  ['futures', 'Futures'],
                ] as Array<[MarketFilter, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMarketFilter(m)}
                  className={`h-8 px-2.5 font-semibold transition-colors ${
                    marketFilter === m
                      ? isReal
                        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                        : 'bg-indigo-500/20 text-indigo-800 dark:text-indigo-200'
                      : 'bg-white dark:bg-[#111B2E] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Candidates List — Autonomous Auto-Pilot Status (Zero Manual "+ Add") */}
          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Scanning all Binance Spot &amp; Futures markets and verifying 15m/1h/4h sniper entries...
            </div>
          ) : filteredCandidates.length === 0 ? (
            <div className="py-7 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
              No coins currently match this filter without violating Anti-FOMO &amp; Liquidity Shields. Auto-Pilot scans every 45s automatically.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              {/* Desktop High-Density Table */}
              <div className="hidden md:block overflow-x-auto max-h-[390px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#111B2E] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Asset &amp; Desk</th>
                      <th className="py-2.5 px-3 font-semibold">Rally Score</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Live Price &amp; 24h</th>
                      <th className="py-2.5 px-3 font-semibold text-right">24h Vol</th>
                      <th className="py-2.5 px-3 font-semibold">Trailing TP &amp; Zero-Loss Plan</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Autonomous Bot Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                    {slicePreviewItems(filteredCandidates, showAllCandidates, 5).visibleItems.map((item) => {
                      const isLong = item.direction === 'LONG';
                      const decision = autonomousDecisions[item.id];
                      const isAutoPicked =
                        item.market === 'futures'
                          ? autoPickedFuturesSet.has(item.pair)
                          : autoPickedSpotSet.has(item.pair);
                      const statusBadge = getDecisionStatusBadge(decision, isAutoPicked);
                      const trailPct =
                        decision?.adaptiveTrailCallbackPct ??
                        item.stagePlan.runnerTrailCallbackPct;

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 dark:hover:bg-[#131F36]/70 transition-colors"
                        >
                          <td className="py-2.5 px-3 align-middle">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-900 dark:text-white font-mono-num">
                                {item.baseAsset}
                                <span className="text-slate-400 font-normal">/USDT</span>
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {item.market}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {item.setupLabel}
                            </p>
                          </td>

                          <td className="py-2.5 px-3 align-middle">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                  item.signalType === 'LOWER_CIRCUIT_REBOUND'
                                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                                    : isLong
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {isLong ? (
                                  <TrendingUp className="w-3 h-3" />
                                ) : (
                                  <TrendingDown className="w-3 h-3" />
                                )}
                                {item.signalType === 'LOWER_CIRCUIT_REBOUND'
                                  ? 'FLOOR BOUNCE'
                                  : item.direction}
                              </span>
                              <span className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                                {decision && decision.confidenceScore > 0
                                  ? decision.confidenceScore
                                  : item.rallyScore}
                                /100
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[210px]">
                              {decision && decision.confidenceScore > 0
                                ? `15m RSI ${decision.rsi15m} · ${decision.volumeSurgeRatio}x Vol`
                                : `Range ${item.rangePositionPct}% · ${item.pullbackFromHighPct}% off high`}
                            </p>
                          </td>

                          <td className="py-2.5 px-3 text-right align-middle font-mono-num tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {formatPriceSmart(item.lastPrice)}
                            </div>
                            <div
                              className={`text-[11px] font-bold ${
                                item.change24hPct >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {item.change24hPct >= 0 ? '+' : ''}
                              {item.change24hPct.toFixed(2)}%
                            </div>
                          </td>

                          <td className="py-2.5 px-3 text-right align-middle font-mono-num tabular-nums text-slate-700 dark:text-slate-300 font-semibold">
                            {formatCompactUsdtVolume(item.quoteVolumeUsdt)}
                          </td>

                          <td className="py-2.5 px-3 align-middle font-mono-num tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                            <div>
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                TP1 {formatPriceSmart(item.stagePlan.stage1TpPrice)}
                              </span>
                              <span className="mx-1.5 text-slate-400">·</span>
                              <span className="font-semibold text-sky-700 dark:text-sky-400">
                                TP2 {formatPriceSmart(item.stagePlan.stage2TpPrice)}
                              </span>
                            </div>
                            <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                              Zero-Loss BE: {formatPriceSmart(item.stagePlan.zeroLossBreakEvenPrice)} · ATR Trail {trailPct}%
                            </div>
                          </td>

                          <td className="py-2.5 px-3 text-right align-middle">
                            <div className="inline-flex flex-col items-end gap-1">
                              <div className="inline-flex items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${statusBadge.toneClass}`}
                                >
                                  {statusBadge.label}
                                </span>
                                {onSelectDesk && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onSelectDesk(
                                        isReal
                                          ? item.market === 'futures'
                                            ? 'futures_scalp'
                                            : 'live'
                                          : item.market === 'futures'
                                            ? 'futures_paper'
                                            : 'paper'
                                      )
                                    }
                                    className="h-6 px-2 rounded-md text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    Desk
                                  </button>
                                )}
                              </div>
                              <span className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400">
                                {statusBadge.subtext}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card Stack (< md) — Autonomous Status, Zero Manual "+ Add" */}
              <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800 max-h-[430px] overflow-y-auto">
                {slicePreviewItems(filteredCandidates, showAllCandidates, 4).visibleItems.map((item) => {
                  const isLong = item.direction === 'LONG';
                  const decision = autonomousDecisions[item.id];
                  const isAutoPicked =
                    item.market === 'futures'
                      ? autoPickedFuturesSet.has(item.pair)
                      : autoPickedSpotSet.has(item.pair);
                  const statusBadge = getDecisionStatusBadge(decision, isAutoPicked);
                  const trailPct =
                    decision?.adaptiveTrailCallbackPct ??
                    item.stagePlan.runnerTrailCallbackPct;

                  return (
                    <div key={`m-${item.id}`} className="p-3 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-slate-900 dark:text-white font-mono-num">
                              {item.baseAsset}/USDT
                            </span>
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {item.market}
                            </span>
                            <span
                              className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                                item.signalType === 'LOWER_CIRCUIT_REBOUND'
                                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                                  : isLong
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {item.signalType === 'LOWER_CIRCUIT_REBOUND'
                                ? 'FLOOR BOUNCE'
                                : item.direction}{' '}
                              ·{' '}
                              {decision && decision.confidenceScore > 0
                                ? decision.confidenceScore
                                : item.rallyScore}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.setupLabel} · Vol {formatCompactUsdtVolume(item.quoteVolumeUsdt)}
                          </p>
                        </div>

                        <div className="text-right font-mono-num tabular-nums shrink-0">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {formatPriceSmart(item.lastPrice)}
                          </div>
                          <div
                            className={`text-[11px] font-bold ${
                              item.change24hPct >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {item.change24hPct >= 0 ? '+' : ''}
                            {item.change24hPct.toFixed(2)}%
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="text-[11px] font-mono-num tabular-nums text-slate-600 dark:text-slate-400">
                          <div>
                            TP1 {formatPriceSmart(item.stagePlan.stage1TpPrice)} · TP2{' '}
                            {formatPriceSmart(item.stagePlan.stage2TpPrice)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Zero-Loss BE {formatPriceSmart(item.stagePlan.zeroLossBreakEvenPrice)} · Trail {trailPct}%
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${statusBadge.toneClass}`}
                          >
                            {statusBadge.label}
                          </span>
                          <div className="text-[10px] font-mono-num tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                            {statusBadge.subtext}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="px-3 pb-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#091020]">
                <ShowMoreAssetsButton
                  totalCount={filteredCandidates.length}
                  visibleCount={slicePreviewItems(filteredCandidates, showAllCandidates, 5).visibleCount}
                  defaultLimit={5}
                  expanded={showAllCandidates}
                  onToggle={() => setShowAllCandidates((v) => !v)}
                  nounPlural="candidates"
                  accent="amber"
                  testId={`rally-hunter-show-more-${mode}`}
                />
              </div>
            </div>
          )}

          {/* Footer Sync Readout */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Hands-Free Auto-Pick Active · Spot Shield ≥ {formatCompactUsdtVolume(config.minSpotVolumeUsdt)} · Futures Shield ≥ {formatCompactUsdtVolume(config.minFuturesVolumeUsdt)} · Max {config.maxFuturesLeverage}x Isolated
            </span>
            <span className="font-mono-num tabular-nums">
              {syncedAtIso
                ? `Updated ${new Date(syncedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                : 'Auto-refreshing every 45s'}
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
