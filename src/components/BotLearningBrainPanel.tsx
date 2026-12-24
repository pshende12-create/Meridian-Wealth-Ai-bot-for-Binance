import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Brain,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  History,
  Layers,
  Lock,
  RefreshCw,
  SearchCheck,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import type { BotLearningBrainSummary } from '../utils/botLearningEngine';
import type {
  AllTimeCryptoHistorySummary,
  CoinAllTimeHistoricalProfile,
} from '../utils/cryptoHistoricalBrain';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { formatHoldDuration } from '../utils/tradeAutopsyChart';
import { TradeAutopsyReplayChart } from './TradeAutopsyReplayChart';
import { slicePreviewItems } from '../utils/assetListPreview';
import { ShowMoreAssetsButton } from './ShowMoreAssetsButton';

interface BotLearningBrainPanelProps {
  deskLabel: string;
  brain: BotLearningBrainSummary;
  adaptiveLearningEnabled: boolean;
  onToggleAdaptiveLearning?: (next: boolean) => void;
  disableStopLossHoldMode: boolean;
  onApplyZeroLossPreset?: () => void;
  savingPreset?: boolean;
}

type BrainTabKey = 'cfo' | 'patterns' | 'crowd' | 'autopsy' | 'history';

function fmtHistPrice(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '$0.00';
  if (val >= 1000) return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val >= 10) return `$${val.toFixed(2)}`;
  if (val >= 1) return `$${val.toFixed(3)}`;
  return `$${val.toFixed(4)}`;
}

export const BotLearningBrainPanel: React.FC<BotLearningBrainPanelProps> = ({
  deskLabel,
  brain,
  adaptiveLearningEnabled,
  onToggleAdaptiveLearning,
  disableStopLossHoldMode,
  onApplyZeroLossPreset,
  savingPreset = false,
}) => {
  const [activeTab, setActiveTab] = useState<BrainTabKey>('cfo');
  const [autopsyFilter, setAutopsyFilter] = useState<'ALL' | 'LOSS_AUTOPSY' | 'PROFIT_MAXIMIZER'>('ALL');
  const [historySummary, setHistorySummary] = useState<AllTimeCryptoHistorySummary | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [selectedHistSymbol, setSelectedHistSymbol] = useState<string>('BTC');
  const [showAllCoinProfiles, setShowAllCoinProfiles] = useState(false);
  const [showAllCrossGuards, setShowAllCrossGuards] = useState(false);
  const [showAllPostMortems, setShowAllPostMortems] = useState(false);
  const [showAllHistoryProfiles, setShowAllHistoryProfiles] = useState(false);

  useEffect(() => {
    setShowAllPostMortems(false);
  }, [autopsyFilter]);

  const fetchAllTimeHistory = useCallback(async (forceRefresh = false) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await fetch(
        forceRefresh ? '/api/binance-bot/historical-brain?refresh=1' : '/api/binance-bot/historical-brain'
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        ok?: boolean;
        summary?: AllTimeCryptoHistorySummary;
        error?: string;
      };
      if (json.ok && json.summary) {
        setHistorySummary(json.summary);
        setSelectedHistSymbol((prev) =>
          json.summary!.profiles.some((p) => p.symbol === prev)
            ? prev
            : json.summary!.profiles[0]?.symbol || 'BTC'
        );
      } else {
        throw new Error(json.error || 'Could not load all-time crypto history.');
      }
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Unable to sync historical candles.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllTimeHistory(false);
  }, [fetchAllTimeHistory]);

  const { sort: histSort, onSort: onSortHist } = useTableSort();

  const sortedHistoryProfiles = useMemo(() => {
    const rows = historySummary?.profiles ?? [];
    return sortTableRows(rows, histSort, {
      symbol: (p) => p.symbol,
      years: (p) => p.totalDailyCandles,
      verdict: (p) => p.entryVerdict,
      win30: (p) => p.historicalWinRate30dPct,
      tp: (p) => p.optimalTpPct,
      dca: (p) => p.optimalDcaDipStepPct,
      edge: (p) => p.historicalScoreBoost,
    });
  }, [historySummary, histSort]);

  const selectedHistProfile: CoinAllTimeHistoricalProfile | null = useMemo(() => {
    if (!historySummary || historySummary.profiles.length === 0) return null;
    return (
      historySummary.profiles.find((p) => p.symbol === selectedHistSymbol) ||
      historySummary.profiles[0]
    );
  }, [historySummary, selectedHistSymbol]);

  const statusBadgeClass = (status: string) => {
    switch (status) {
      case 'PROVEN_WINNER':
      case 'STRONG':
      case 'DOMINANT_EDGE':
      case 'PRIME_BUY_ZONE':
      case 'AGGRESSIVE_COMPOUND':
      case 'CROSS_BOT_WINNER_EDGE':
      case 'ACTIVE_GUARDING':
      case 'ZERO_RISK_SAFE':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'PULLBACK_ACCUMULATE':
      case 'BALANCED_GROWTH':
        return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
      case 'MISTAKE_GUARD':
      case 'AVOID_TRAP':
      case 'CAUTION_EXTENDED':
      case 'LOCKDOWN_DEFENSE':
      case 'CROSS_BOT_SHIELD':
      case 'ELEVATED':
        return 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30';
      case 'CAUTION':
      case 'WAIT_FOR_DIP':
      case 'CAPITAL_PRESERVATION':
      case 'TRIGGERED_BY_HISTORY':
      case 'LOW':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20';
    }
  };

  const tiltToneClass =
    brain.tiltProtection.status === 'TILT_SHIELD_ACTIVE'
      ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
      : brain.tiltProtection.status === 'DEFENSIVE_COOLDOWN'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
        : 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300';

  const lossAutopsyCount = brain.postMortems.filter((p) => p.outcomeType === 'LOSS_AUTOPSY').length;
  const profitMaxCount = brain.postMortems.filter((p) => p.outcomeType === 'PROFIT_MAXIMIZER').length;
  const visiblePostMortems =
    autopsyFilter === 'ALL'
      ? brain.postMortems
      : brain.postMortems.filter((p) => p.outcomeType === autopsyFilter);

  const formatSignedUsd = (val: number) =>
    `${val >= 0 ? '+' : '-'}$${Math.abs(val).toFixed(2)}`;

  const testIdSlug = deskLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const primeOrAccumulateCount = useMemo(() => {
    if (!historySummary) return 0;
    return historySummary.profiles.filter(
      (p) => p.entryVerdict === 'PRIME_BUY_ZONE' || p.entryVerdict === 'PULLBACK_ACCUMULATE'
    ).length;
  }, [historySummary]);

  const avgAllTimeWin30 = useMemo(() => {
    if (!historySummary || historySummary.profiles.length === 0) return 0;
    const sum = historySummary.profiles.reduce((acc, p) => acc + p.historicalWinRate30dPct, 0);
    return Number((sum / historySummary.profiles.length).toFixed(1));
  }, [historySummary]);

  const cfo = brain.financeManager;
  const patternBrain = brain.patternBrain;
  const crowdWisdom = brain.crowdWisdom;
  const evolution = brain.dailyEvolution;

  const coinProfilesPreview = useMemo(
    () => slicePreviewItems(brain.coinProfiles, showAllCoinProfiles, 5),
    [brain.coinProfiles, showAllCoinProfiles]
  );
  const crossGuardsPreview = useMemo(
    () => slicePreviewItems(crowdWisdom.crossBotGuards, showAllCrossGuards, 4),
    [crowdWisdom.crossBotGuards, showAllCrossGuards]
  );
  const postMortemsPreview = useMemo(
    () => slicePreviewItems(visiblePostMortems, showAllPostMortems, 4),
    [visiblePostMortems, showAllPostMortems]
  );
  const historyProfilesPreview = useMemo(
    () => slicePreviewItems(sortedHistoryProfiles, showAllHistoryProfiles, 5),
    [sortedHistoryProfiles, showAllHistoryProfiles]
  );

  return (
    <section
      data-testid={`bot-learning-brain-${testIdSlug}`}
      className="rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Header + 100% Local Super Brain IQ & Profit Catcher Grade */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500/20 via-violet-500/15 to-amber-500/20 border border-indigo-500/35 flex items-center justify-center shrink-0">
            <Brain className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                Local Quant Super Brain · {deskLabel}
              </h3>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 tabular-nums">
                IQ {evolution.superBrainIq} · {evolution.profitCatcherGrade}
              </span>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-md bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                Lvl {brain.level} · {brain.rankTitle}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                <Cpu className="w-3 h-3 shrink-0" />
                100% Local CFO + Pattern + Crowd AI · $0 API Cost
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/25 tabular-nums">
                <Shield className="w-3 h-3 shrink-0" />
                {crowdWisdom.activeUniversalShields} Crowd Shields Active
              </span>
              {historySummary && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/25 tabular-nums">
                  <History className="w-3 h-3 shrink-0" />
                  {historySummary.totalCandlesProcessed.toLocaleString()} All-Time Bars
                </span>
              )}
            </div>
          </div>
        </div>

        {onToggleAdaptiveLearning && (
          <button
            type="button"
            onClick={() => onToggleAdaptiveLearning(!adaptiveLearningEnabled)}
            aria-pressed={adaptiveLearningEnabled}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
              adaptiveLearningEnabled
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
          >
            {adaptiveLearningEnabled ? 'Super Brain Guard: ON' : 'Super Brain Guard: OFF'}
          </button>
        )}
      </div>

      {/* XP Mastery Progress Bar + Global Tilt & Discipline Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-7 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              Daily Compounding Expertise:{' '}
              <strong className="text-slate-800 dark:text-slate-200 tabular-nums">{brain.xp} XP</strong> /{' '}
              {brain.nextLevelXp} XP
            </span>
            <span className="tabular-nums font-semibold text-indigo-600 dark:text-indigo-400">
              Profit Catcher {evolution.profitCatcherScore}/100 · {brain.progressPct}% to Next Rank
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${Math.max(5, brain.progressPct)}%` }}
            />
          </div>
        </div>

        <div className={`lg:col-span-5 rounded-xl border px-3 py-2 flex items-start gap-2 ${tiltToneClass}`}>
          <Activity className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold leading-snug">{brain.tiltProtection.headline}</div>
            <div className="text-[10px] opacity-90 leading-snug mt-0.5">
              {brain.tiltProtection.actionTaken}
            </div>
          </div>
        </div>
      </div>

      {/* 5 Sub-Tabs Navigation */}
      <div
        role="tablist"
        aria-label={`${deskLabel} Super Brain modules`}
        className="grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-[#1E293B]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cfo'}
          data-testid="brain-tab-cfo"
          onClick={() => setActiveTab('cfo')}
          className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'cfo'
              ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>CFO &amp; Daily IQ</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'patterns'}
          data-testid="brain-tab-patterns"
          onClick={() => setActiveTab('patterns')}
          className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'patterns'
              ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0 text-indigo-500" />
          <span>Pattern Brain</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'crowd'}
          data-testid="brain-tab-crowd"
          onClick={() => setActiveTab('crowd')}
          className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'crowd'
              ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
          <span>Crowd Shields ({crowdWisdom.activeUniversalShields})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'autopsy'}
          data-testid="brain-tab-autopsy"
          onClick={() => setActiveTab('autopsy')}
          className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'autopsy'
              ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <SearchCheck className="w-3.5 h-3.5 shrink-0 text-rose-500" />
          <span>
            Autopsy{brain.postMortems.length > 0 ? ` (${brain.postMortems.length})` : ''}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          data-testid="brain-tab-history"
          onClick={() => setActiveTab('history')}
          className={`col-span-2 sm:col-span-1 px-2 py-2 rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'history'
              ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <History className="w-3.5 h-3.5 shrink-0 text-violet-500" />
          <span>All-Time Backtest</span>
        </button>
      </div>

      {/* TAB 1: WORLD'S BEST FINANCE MANAGER (CFO) & DAILY COMPOUNDING EXPERTISE */}
      {activeTab === 'cfo' && (
        <div className="space-y-4">
          {/* CFO Capital Governor Banner */}
          <div className="rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-indigo-500/5 to-emerald-500/10 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Finance Manager (CFO) Capital Governor
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${statusBadgeClass(cfo.capitalMode)}`}
                >
                  {cfo.capitalModeLabel}
                </span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${statusBadgeClass(cfo.riskOfRuinStatus)}`}
                >
                  Risk of Ruin: {cfo.riskOfRuinStatus.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white/90 dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Expectancy / Trade</div>
                <div
                  className={`text-sm sm:text-base font-bold tabular-nums mt-0.5 ${
                    cfo.expectancyPerTradeUsdt >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {cfo.expectancyPerTradeUsdt >= 0 ? '+' : '-'}$
                  {Math.abs(cfo.expectancyPerTradeUsdt).toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {cfo.expectancyPct >= 0 ? '+' : ''}
                  {cfo.expectancyPct.toFixed(2)}% edge · PF {brain.profitFactor.toFixed(2)}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white/90 dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Half-Kelly Optimal Size</div>
                <div className="text-sm sm:text-base font-bold tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
                  {cfo.recommendedSizeMultiplier.toFixed(2)}x ({cfo.halfKellyFractionPct}%)
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Stability Score: {cfo.profitStabilityScore}/100
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white/90 dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-amber-500" />
                  35% Profit Vault Lock
                </div>
                <div className="text-sm sm:text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                  ${cfo.profitVaultLockUsdt.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Protected house-money reserve
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-white/90 dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Drawdown Shield</div>
                <div
                  className={`text-sm sm:text-base font-bold tabular-nums mt-0.5 ${
                    cfo.currentDrawdownPct >= 2.5
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  -{cfo.currentDrawdownPct.toFixed(2)}%
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Max DD -{cfo.maxDrawdownPct.toFixed(2)}% (${cfo.maxDrawdownUsdt.toFixed(2)})
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong className="text-amber-700 dark:text-amber-300">CFO Executive Verdict: </strong>
              {cfo.cfoVerdict}
            </p>
          </div>

          {/* Institutional Discipline Gates: Sample Guard · Correlation Cap · Accuracy-Decay Halt */}
          {brain.sampleGuard && brain.accuracyDecayGuard && brain.correlationSummary && (
            <div
              data-testid={`institutional-discipline-gates-${testIdSlug}`}
              className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#111827]/70 p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Institutional Discipline Gates</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Pre-Trade Sample Filter · Cluster Cap · Edge Decay Circuit Breaker
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {/* 1. Statistical Sample Guard */}
                <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Statistical Sample Guard
                    </span>
                    <span
                      className={`text-[10px] font-bold tabular-nums ${
                        brain.sampleGuard.maturityTier === 'STATISTICALLY_VALIDATED'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : brain.sampleGuard.maturityTier === 'CALIBRATING'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {brain.sampleGuard.maturityTier === 'STATISTICALLY_VALIDATED'
                        ? 'VALIDATED'
                        : brain.sampleGuard.maturityTier === 'CALIBRATING'
                          ? 'CALIBRATING'
                          : 'WARM-UP CAP'}
                    </span>
                  </div>
                  <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {brain.sampleGuard.closedTradeCount} / {brain.sampleGuard.minInstitutionalSample} Trades{' '}
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      · Cap {brain.sampleGuard.winnerSizeCapMultiplier.toFixed(2)}x
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                    Bayesian weight {(brain.sampleGuard.bayesianShrinkageWeight * 100).toFixed(0)}% ·{' '}
                    {brain.sampleGuard.singleTradeNoiseDampedCount} single-trade noise coins damped.
                  </p>
                </div>

                {/* 2. Portfolio Correlation Cap */}
                <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Portfolio Correlation Cap
                    </span>
                    <span className="text-[10px] font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
                      MAX {brain.correlationSummary.maxSameClusterPerDirection} / CLUSTER
                    </span>
                  </div>
                  <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {brain.correlationSummary.openPositionCount} Open Tracked{' '}
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      · {brain.correlationSummary.clusterBuckets.length} Cluster
                      {brain.correlationSummary.clusterBuckets.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                    {brain.correlationSummary.mostConcentratedCluster
                      ? `Top cluster: ${brain.correlationSummary.mostConcentratedCluster}`
                      : 'Blocks 3+ same-direction entries inside correlated sector clusters.'}
                  </p>
                </div>

                {/* 3. Accuracy-Decay Auto-Halt */}
                <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Accuracy-Decay Circuit
                    </span>
                    <span
                      className={`text-[10px] font-bold tabular-nums ${
                        brain.accuracyDecayGuard.status === 'AUTO_HALTED'
                          ? 'text-rose-600 dark:text-rose-400'
                          : brain.accuracyDecayGuard.status === 'DECAY_WARNING'
                            ? 'text-amber-600 dark:text-amber-400'
                            : brain.accuracyDecayGuard.status === 'EDGE_HEALTHY'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {brain.accuracyDecayGuard.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {brain.accuracyDecayGuard.rollingWinRatePct.toFixed(0)}% Rolling WR{' '}
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      · PF {brain.accuracyDecayGuard.rollingProfitFactor.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                    {brain.accuracyDecayGuard.actionTaken}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Daily Compounding Expertise & Profit Catcher Mission */}
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Daily Compounding Expertise &amp; Profit Catcher Evolution</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold tabular-nums">
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  Mistake Elimination: {evolution.mistakeEliminationRatePct}%
                </span>
                <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                  Green Days Streak: {evolution.dailyGreenStreak}d
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200/80 dark:border-[#1E293B] bg-white/90 dark:bg-[#0D131F] p-2.5 flex items-start gap-2">
              <Target className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-900 dark:text-white">Today&apos;s Profit Catcher Directive: </strong>
                {evolution.todaysProfitCatcherMission}
              </div>
            </div>

            {evolution.dailyJournal.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#1E293B]">
                <table className="w-full text-left text-[11px] min-w-[520px]">
                  <thead className="bg-slate-50 dark:bg-[#111827] text-[10px] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">Date (UTC)</th>
                      <th className="px-2.5 py-1.5 font-semibold">W / L</th>
                      <th className="px-2.5 py-1.5 font-semibold">Net P&amp;L</th>
                      <th className="px-2.5 py-1.5 font-semibold">Daily XP</th>
                      <th className="px-2.5 py-1.5 font-semibold">Expertise Gained</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#1E293B]">
                    {evolution.dailyJournal.slice(0, 7).map((day) => (
                      <tr key={day.dateUtc} className="bg-white/70 dark:bg-[#0D131F]/70">
                        <td className="px-2.5 py-1.5 font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          {day.dateUtc}
                        </td>
                        <td className="px-2.5 py-1.5 tabular-nums text-slate-600 dark:text-slate-300">
                          {day.wins}W / {day.losses}L ({day.winRatePct.toFixed(0)}%)
                        </td>
                        <td
                          className={`px-2.5 py-1.5 tabular-nums font-bold ${
                            day.netPnlUsdt >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedUsd(day.netPnlUsdt)}
                        </td>
                        <td className="px-2.5 py-1.5 tabular-nums font-bold text-indigo-600 dark:text-indigo-400">
                          +{day.dailyXpGained} XP
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300">
                          {day.keyUpgrade}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {onApplyZeroLossPreset && (
            <div
              className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                disableStopLossHoldMode
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-amber-500/40 bg-amber-500/10'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {disableStopLossHoldMode ? (
                  <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {disableStopLossHoldMode
                      ? 'Zero-Loss Spot Hold Preset ACTIVE (Disable SL · TP-Only + Smart Dip DCA)'
                      : brain.recommendNoSlHoldMode
                        ? 'Super Brain Detected Tight-SL Shakeouts — Recommended Zero-Loss Spot Upgrade'
                        : 'Spot 1x Zero-Loss Hold Preset Available (No Auto-SL Loss · TP-Only + Dip DCA)'}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                    {disableStopLossHoldMode
                      ? 'Spot 1x trades hold patiently through dips without auto-selling at a loss, average down on confirmed bounces, and sell ONLY at TP-Only profit.'
                      : 'Turns ON Disable SL (TP-Only +2.5%), Smart Dip DCA (-4.5% step, max 2 equal buys), Blue-Chip Only, and Super Brain Guard in 1 click.'}
                  </p>
                </div>
              </div>

              {!disableStopLossHoldMode && (
                <button
                  type="button"
                  disabled={savingPreset}
                  onClick={onApplyZeroLossPreset}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-colors shrink-0 disabled:opacity-60"
                >
                  {savingPreset ? 'Applying...' : 'Apply Recommended Zero-Loss Settings'}
                </button>
              )}
            </div>
          )}

          {/* Active Super Brain Rules */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Autonomous Super Brain Rules ({brain.lessons.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {brain.lessons.slice(0, 6).map((lesson) => {
                const tone =
                  lesson.severity === 'critical'
                    ? 'border-rose-500/30 bg-rose-500/5'
                    : lesson.severity === 'warning'
                      ? 'border-amber-500/30 bg-amber-500/5'
                      : 'border-emerald-500/30 bg-emerald-500/5';
                return (
                  <div key={lesson.id} className={`rounded-xl border p-3 space-y-1 ${tone}`}>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      {lesson.severity === 'positive' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <ShieldAlert
                          className={`w-3.5 h-3.5 shrink-0 ${
                            lesson.severity === 'critical' ? 'text-rose-500' : 'text-amber-500'
                          }`}
                        />
                      )}
                      <span className="leading-snug">{lesson.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lesson.detail}
                    </p>
                    <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      Rule: {lesson.activeRule}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TRADING HISTORY PATTERN BRAIN + COIN SKILL + UTC SESSIONS */}
      {activeTab === 'patterns' && (
        <div className="space-y-4">
          {/* Winning Pattern DNA vs Losing Trap Signature */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Best Winning Pattern DNA
                </span>
                <span className="text-[10px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  Best Streak: {patternBrain.longestWinStreak}W
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                {patternBrain.bestWinningPatternSignature}
              </p>
            </div>

            <div className="rounded-xl border border-rose-500/35 bg-rose-500/5 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Detected Losing Trap Signature
                </span>
                <span className="text-[10px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                  Confidence: {patternBrain.patternConfidencePct}%
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                {patternBrain.worstLosingTrapSignature}
              </p>
            </div>
          </div>

          {/* Direction Edge + Setup DNA + Hold Duration Sweet Spot */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {[
              { title: 'Direction Edge (LONG vs SHORT)', rows: patternBrain.directionProfiles },
              { title: 'Strategy / Setup DNA', rows: patternBrain.setupProfiles },
              { title: 'Hold-Duration Sweet Spot', rows: patternBrain.holdDurationProfiles },
            ].map((section) => (
              <div
                key={section.title}
                className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#111827] p-3 space-y-2"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {section.title}
                </div>
                {section.rows.length > 0 ? (
                  <div className="space-y-1.5">
                    {section.rows.map((bucket) => (
                      <div
                        key={bucket.key}
                        className="rounded-lg border border-slate-200/80 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                            {bucket.label}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 text-[9px] font-bold rounded border shrink-0 ${statusBadgeClass(bucket.status)}`}
                          >
                            {bucket.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">
                            {bucket.wins}W / {bucket.losses}L ({bucket.winRatePct.toFixed(0)}%) · Avg{' '}
                            {bucket.avgRoiPct >= 0 ? '+' : ''}
                            {bucket.avgRoiPct}%
                          </span>
                          <span
                            className={`font-bold ${
                              bucket.netPnlUsdt >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatSignedUsd(bucket.netPnlUsdt)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Auto-mines win rates &amp; ROI automatically as closed trades accumulate.
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* UTC Session Win Rates */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              UTC Trading Session Win Rates &amp; Auto-Filters
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {brain.sessionProfiles.map((sess) => (
                <div
                  key={sess.key}
                  className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#111827] p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 truncate">
                      <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                      {sess.label.split(' (')[0]}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${statusBadgeClass(sess.status)}`}
                    >
                      {sess.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {sess.wins}W / {sess.losses}L ({sess.winRatePct.toFixed(0)}%)
                    </span>
                    <span
                      className={
                        sess.netPnlUsdt >= 0
                          ? 'font-bold text-emerald-600 dark:text-emerald-400'
                          : 'font-bold text-rose-600 dark:text-rose-400'
                      }
                    >
                      {formatSignedUsd(sess.netPnlUsdt)}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Score Filter: {sess.scorePenalty > 0 ? `+${sess.scorePenalty} stricter` : sess.scorePenalty < 0 ? `${sess.scorePenalty} edge` : 'Normal'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Per-Coin Skill Table */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Per-Coin Mistake Memory &amp; Dynamic Smart Sizing ({brain.coinProfiles.length} coins)
            </div>
            {brain.coinProfiles.length > 0 ? (
              <>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1E293B]">
                <table className="w-full text-left text-xs min-w-[540px]">
                  <thead className="bg-slate-50 dark:bg-[#111827] text-[11px] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Coin</th>
                      <th className="px-3 py-2 font-semibold">W / L</th>
                      <th className="px-3 py-2 font-semibold">Net P&amp;L</th>
                      <th className="px-3 py-2 font-semibold">Score Shift</th>
                      <th className="px-3 py-2 font-semibold">Smart Size</th>
                      <th className="px-3 py-2 font-semibold">Cooldown</th>
                      <th className="px-3 py-2 font-semibold">Learned Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#1E293B]">
                    {coinProfilesPreview.visibleItems.map((coin) => (
                      <tr key={coin.symbol} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-bold text-slate-900 dark:text-white">
                          {coin.symbol}/USDT
                        </td>
                        <td className="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                          {coin.wins}W / {coin.losses}L ({coin.winRatePct.toFixed(0)}%)
                        </td>
                        <td
                          className={`px-3 py-2 tabular-nums font-semibold ${
                            coin.netPnlUsdt >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedUsd(coin.netPnlUsdt)}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-slate-700 dark:text-slate-300">
                          {coin.scoreAdjustment > 0
                            ? `+${coin.scoreAdjustment} stricter`
                            : coin.scoreAdjustment < 0
                              ? `${coin.scoreAdjustment} winner edge`
                              : '0'}
                        </td>
                        <td
                          className={`px-3 py-2 tabular-nums font-bold ${
                            coin.sizeMultiplier > 1
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : coin.sizeMultiplier < 1
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {coin.sizeMultiplier.toFixed(2)}x
                        </td>
                        <td className="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                          {coin.cooldownMinutes > 0 ? `${coin.cooldownMinutes}m` : 'None'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded border ${statusBadgeClass(coin.status)}`}
                          >
                            {coin.status.replace('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ShowMoreAssetsButton
                totalCount={coinProfilesPreview.totalCount}
                visibleCount={coinProfilesPreview.visibleCount}
                defaultLimit={5}
                expanded={coinProfilesPreview.isExpanded}
                onToggle={() => setShowAllCoinProfiles((v) => !v)}
                nounPlural="coins"
                testId={`brain-coins-show-more-${testIdSlug}`}
                accent="indigo"
              />
            </>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No closed trades recorded yet — as soon as the first trade finishes, per-coin skill profiles and dynamic
                sizing multipliers appear here automatically.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SELF & "DUSRO KI GALTIYO SE SIKHNA" (CROWD MISTAKE SHIELDS + CROSS-BOT COLLECTIVE MEMORY) */}
      {activeTab === 'crowd' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                <Users className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Self &amp; Crowd Mistake Playbook (&quot;Dusro Ki Galtiyo Se Sikhe Shields&quot;)</span>
              </div>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 tabular-nums">
                {crowdWisdom.activeUniversalShields}/{crowdWisdom.totalUniversalShields} Shields Armed
              </span>
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              {crowdWisdom.collectiveWisdomHeadline}
            </p>
          </div>

          {/* Cross-Bot Shared Lessons (Spot <-> Futures Collective Memory) */}
          {crowdWisdom.crossBotGuards.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Cross-Bot Shared Lessons ({crowdWisdom.crossBotGuards.length} Coins Learned From Other Bots)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {crossGuardsPreview.visibleItems.map((g) => (
                  <div
                    key={g.symbol}
                    className={`rounded-xl border p-3 space-y-1 ${
                      g.action === 'CROSS_BOT_SHIELD'
                        ? 'border-rose-500/30 bg-rose-500/5'
                        : 'border-emerald-500/30 bg-emerald-500/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {g.symbol}/USDT · From {g.sourceBots.join('/')}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded border ${statusBadgeClass(g.action)}`}
                      >
                        {g.action === 'CROSS_BOT_SHIELD' ? 'MISTAKE SHIELD' : 'WINNER EDGE'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {g.lesson}
                    </p>
                  </div>
                ))}
              </div>
              <ShowMoreAssetsButton
                totalCount={crossGuardsPreview.totalCount}
                visibleCount={crossGuardsPreview.visibleCount}
                defaultLimit={4}
                expanded={crossGuardsPreview.isExpanded}
                onToggle={() => setShowAllCrossGuards((v) => !v)}
                nounPlural="guards"
                testId={`brain-guards-show-more-${testIdSlug}`}
                accent="emerald"
              />
            </div>
          )}

          {/* 10 Universal Retail-Trader Mistake Shields */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              10 Universal Retail-Trader Traps Encoded as Live Counter-Rules
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {crowdWisdom.universalShields.map((shield) => (
                <div
                  key={shield.id}
                  className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#111827] p-3 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {shield.crowdMistakeTitle}
                      </div>
                      <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                        Crowd Trap: {shield.retailLossRateLabel}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded border shrink-0 uppercase ${statusBadgeClass(shield.status)}`}
                    >
                      {shield.status === 'TRIGGERED_BY_HISTORY' ? 'HISTORY GUARD' : 'ACTIVE SHIELD'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    <strong className="text-slate-700 dark:text-slate-300">Mistake: </strong>
                    {shield.howOthersLose}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 leading-relaxed font-medium">
                    <strong>Super Brain Fix: </strong>
                    {shield.superBrainCounterRule}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TRADE AUTOPSY & PROFIT MAXIMIZER */}
      {activeTab === 'autopsy' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <Zap className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Profit Maximization Blueprint (Auto-Tuned Locally)</span>
              </div>
              {brain.profitOptimization.recommendedUseMakerTp && (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  Limit-Maker TP Recommended
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Avg Win / Avg Loss</div>
                <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5 text-slate-900 dark:text-white">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    +{brain.profitOptimization.avgWinPct.toFixed(2)}%
                  </span>{' '}
                  /{' '}
                  <span className="text-rose-600 dark:text-rose-400">
                    -{brain.profitOptimization.avgLossPct.toFixed(2)}%
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Actual R:R {brain.profitOptimization.actualRewardRiskRatio.toFixed(2)}x
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Suggested TP / Trail</div>
                <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5 text-indigo-600 dark:text-indigo-400">
                  +{brain.profitOptimization.recommendedTpTargetPct.toFixed(1)}% /{' '}
                  {brain.profitOptimization.recommendedTrailingCallbackPct.toFixed(2)}%
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  3-Tier progressive runner
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Est. Extra Upside</div>
                <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5 text-emerald-600 dark:text-emerald-400">
                  +${brain.profitOptimization.estimatedMissedUpsideUsdt.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {brain.profitOptimization.earlyExitCount + brain.profitOptimization.fastRunnerCount} runner ops
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Exchange Fee Drag</div>
                <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5 text-amber-600 dark:text-amber-400">
                  {brain.profitOptimization.feeDragPct.toFixed(1)}%
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  ${brain.profitOptimization.totalFeesPaidUsdt.toFixed(3)} total fees
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong className="text-indigo-700 dark:text-indigo-300">Next Optimization Action: </strong>
              {brain.profitOptimization.topOptimizationAction}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Per-Trade Entry Autopsy &amp; Profit Maximization Log
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `All (${brain.postMortems.length})` },
                  { id: 'LOSS_AUTOPSY', label: `SL / Loss Mistakes (${lossAutopsyCount})` },
                  { id: 'PROFIT_MAXIMIZER', label: `Win Maximizer (${profitMaxCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAutopsyFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    autopsyFilter === f.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 dark:bg-[#111827] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#1E293B]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {visiblePostMortems.length > 0 ? (
            <>
            <div className={postMortemsPreview.isExpanded ? 'space-y-3.5' : 'space-y-3.5'}>
              {postMortemsPreview.visibleItems.map((pm) => {
                const isLoss = pm.outcomeType === 'LOSS_AUTOPSY';
                const holdLabel = formatHoldDuration(pm.holdSeconds, pm.holdMinutes);
                return (
                  <div
                    key={`${pm.tradeId}-${pm.timestampIso}`}
                    data-testid={`autopsy-card-${pm.tradeId}`}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isLoss
                        ? 'border-rose-500/30 bg-rose-500/5'
                        : 'border-emerald-500/30 bg-emerald-500/5'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${
                            isLoss
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          {isLoss ? 'LOSS AUTOPSY' : 'PROFIT MAXIMIZER'}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {pm.pair}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded border uppercase tabular-nums ${
                            pm.side === 'SHORT'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                              : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                          }`}
                        >
                          {pm.side} {pm.leverage}x
                        </span>
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          · {pm.diagnosisLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
                        <span
                          className={
                            isLoss
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {formatSignedUsd(pm.netPnlUsdt)} ({pm.roiPct >= 0 ? '+' : ''}
                          {pm.roiPct.toFixed(2)}%)
                        </span>
                        {holdLabel !== '—' && (
                          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            · {holdLabel} hold
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Graphical Price/Timing Replay + Entry/Exit/Fee Evidence */}
                    <TradeAutopsyReplayChart postMortem={pm} />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] leading-relaxed">
                      <div className="rounded-lg bg-white/80 dark:bg-[#0D131F]/80 border border-slate-200/70 dark:border-[#1E293B] p-2.5">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-0.5">
                          {isLoss ? 'Root Cause Diagnosed' : 'Execution & Profit Capture Review'}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{pm.whyItHappened}</p>
                      </div>
                      <div className="rounded-lg bg-white/80 dark:bg-[#0D131F]/80 border border-slate-200/70 dark:border-[#1E293B] p-2.5">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-0.5">
                          {isLoss ? 'How To Avoid This Mistake Next Time' : 'How Profit Could Be Maximized'}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{pm.howToFixOrMaximize}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                        Auto-Rule Learned: {pm.autoRuleApplied}
                      </span>
                      {pm.estimatedExtraProfitUsdt > 0 && (
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {isLoss
                            ? `Avoidable Loss: +$${pm.estimatedExtraProfitUsdt.toFixed(3)} saved`
                            : `Extra Upside Potential: +$${pm.estimatedExtraProfitUsdt.toFixed(2)}`}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <ShowMoreAssetsButton
              totalCount={postMortemsPreview.totalCount}
              visibleCount={postMortemsPreview.visibleCount}
              defaultLimit={4}
              expanded={postMortemsPreview.isExpanded}
              onToggle={() => setShowAllPostMortems((v) => !v)}
              nounPlural="autopsies"
              testId={`brain-autopsy-show-more-${testIdSlug}`}
              accent="indigo"
            />
          </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E293B] p-5 text-center space-y-1.5">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                No closed trade autopsies in this filter yet
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                The moment any trade closes (profit or SL), the 100% Local Super Brain automatically dissects the entry
                mistake or shows exact 3-Tier trailing/TP steps to maximize future gains—with zero external API needed.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ALL-TIME CRYPTO HISTORICAL WALK-FORWARD BACKTESTER & TP CALIBRATOR */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                All-Time Crypto Historical Backtester &amp; Entry/TP Calibrator
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Walk-forward backtest across all-time Binance daily candles (since listing) auto-calibrates Entry Zones, realistic TP %, and Smart Dip DCA steps for the Live Bot.
              </p>
            </div>
            <button
              type="button"
              disabled={historyLoading}
              onClick={() => void fetchAllTimeHistory(true)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 transition-colors flex items-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
              {historyLoading ? 'Syncing All-Time...' : 'Resync All-Time Candles'}
            </button>
          </div>

          {historyError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {historyError}
            </div>
          )}

          {historySummary ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#111827] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">All-Time Bars Scanned</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {historySummary.totalCandlesProcessed.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Since {historySummary.earliestHistoryDate}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#111827] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Coins Calibrated</div>
                  <div className="text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                    {historySummary.totalCoinsAnalyzed} Pairs
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {historySummary.source === 'binance_all_time_live'
                      ? 'Live Binance 1D History'
                      : 'Cached / Offline Baseline'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#111827] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Prime / Buy Setups</div>
                  <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {primeOrAccumulateCount} / {historySummary.totalCoinsAnalyzed}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Value &amp; Pullback zones
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#111827] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Avg 30d Hit Rate</div>
                  <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {avgAllTimeWin30.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    At calibrated Optimal TP
                  </div>
                </div>
              </div>

              {selectedHistProfile && (
                <div
                  data-testid="alltime-coin-blueprint"
                  className="rounded-xl border border-violet-500/35 bg-violet-500/5 p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {selectedHistProfile.pair} All-Time Blueprint
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded border uppercase ${statusBadgeClass(selectedHistProfile.entryVerdict)}`}
                      >
                        {selectedHistProfile.entryVerdict.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {selectedHistProfile.yearsCovered} yrs ({selectedHistProfile.totalDailyCandles.toLocaleString()}d ·{' '}
                        {selectedHistProfile.historyStartDate} → {selectedHistProfile.historyEndDate})
                      </span>
                    </div>
                    <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      Now {fmtHistPrice(selectedHistProfile.currentPrice)} · RSI {selectedHistProfile.rsi14}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>ATL {fmtHistPrice(selectedHistProfile.allTimeLowPrice)}</span>
                      <span className="font-semibold text-violet-600 dark:text-violet-300">
                        Cycle Position: {selectedHistProfile.cyclePercentile}% ({selectedHistProfile.drawdownFromAthPct}% vs ATH)
                      </span>
                      <span>ATH {fmtHistPrice(selectedHistProfile.allTimeHighPrice)}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-indigo-500 to-amber-500"
                        style={{ width: `${Math.max(4, Math.min(100, selectedHistProfile.cyclePercentile))}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">Optimal Entry Zone</div>
                      <div className="text-xs font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                        {fmtHistPrice(selectedHistProfile.optimalEntryZoneLow)} –{' '}
                        {fmtHistPrice(selectedHistProfile.optimalEntryZoneHigh)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        200-EMA {fmtHistPrice(selectedHistProfile.ema200Price)} ({selectedHistProfile.ema200DiffPct >= 0 ? '+' : ''}
                        {selectedHistProfile.ema200DiffPct}%)
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">Calibrated Optimal TP</div>
                      <div className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                        +{selectedHistProfile.optimalTpPct}% ({fmtHistPrice(selectedHistProfile.optimalTpPrice)})
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        Median {selectedHistProfile.medianDaysToTp}d · Avg 14d peak +{selectedHistProfile.avgForwardUpside14dPct}%
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">All-Time Pattern Win Rate</div>
                      <div className="text-xs font-bold tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
                        {selectedHistProfile.historicalWinRate14dPct}% (14d) · {selectedHistProfile.historicalWinRate30dPct}% (30d)
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {selectedHistProfile.historicalMatchesCount} matched setups
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#0D131F] p-2.5">
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">Dip DCA &amp; Seasonality</div>
                      <div className="text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                        DCA -{selectedHistProfile.optimalDcaDipStepPct}% · SL -{selectedHistProfile.optimalSlBufferPct}%
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3 shrink-0" />
                        Best: {selectedHistProfile.bestCalendarMonths.join(', ')}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong className="text-violet-700 dark:text-violet-300">Historical Brain Verdict: </strong>
                    {selectedHistProfile.insightSummary}
                  </p>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1E293B]">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-50 dark:bg-[#111827] text-[11px] text-slate-500 dark:text-slate-400">
                    <tr>
                      <SortableTh label="Coin" sortKey="symbol" sort={histSort} onSort={onSortHist} className="px-3 py-2" />
                      <SortableTh label="History" sortKey="years" sort={histSort} onSort={onSortHist} className="px-3 py-2" />
                      <SortableTh label="Regime & Verdict" sortKey="verdict" sort={histSort} onSort={onSortHist} className="px-3 py-2" />
                      <SortableTh label="30d Win %" sortKey="win30" sort={histSort} onSort={onSortHist} className="px-3 py-2" />
                      <SortableTh label="Optimal TP" sortKey="tp" sort={histSort} onSort={onSortHist} className="px-3 py-2" />
                      <SortableTh label="DCA Dip" sortKey="dca" sort={histSort} onSort={onSortHist} className="px-3 py-2" />
                      <SortableTh label="Bot Edge" sortKey="edge" sort={histSort} onSort={onSortHist} className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#1E293B]">
                    {historyProfilesPreview.visibleItems.map((p) => {
                      const isSelected = selectedHistProfile?.symbol === p.symbol;
                      return (
                        <tr
                          key={p.symbol}
                          onClick={() => setSelectedHistSymbol(p.symbol)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-violet-500/10'
                              : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="px-3 py-2 font-bold text-slate-900 dark:text-white">
                            <div>{p.symbol}/USDT</div>
                            <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                              {fmtHistPrice(p.currentPrice)}
                            </div>
                          </td>
                          <td className="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                            <div>{p.yearsCovered} yrs</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {p.totalDailyCandles.toLocaleString()}d
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded border ${statusBadgeClass(p.entryVerdict)}`}
                            >
                              {p.entryVerdict.replace(/_/g, ' ')}
                            </span>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {p.currentRegime.replace(/_/g, ' ')} · RSI {p.rsi14}
                            </div>
                          </td>
                          <td className="px-3 py-2 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                            {p.historicalWinRate30dPct}%
                            <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              14d: {p.historicalWinRate14dPct}%
                            </div>
                          </td>
                          <td className="px-3 py-2 tabular-nums font-bold text-indigo-600 dark:text-indigo-400">
                            +{p.optimalTpPct}%
                            <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              {fmtHistPrice(p.optimalTpPrice)}
                            </div>
                          </td>
                          <td className="px-3 py-2 tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                            -{p.optimalDcaDipStepPct}%
                          </td>
                          <td
                            className={`px-3 py-2 tabular-nums font-bold ${
                              p.historicalScoreBoost > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : p.historicalScoreBoost < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {p.historicalScoreBoost > 0 ? `+${p.historicalScoreBoost}` : p.historicalScoreBoost} pts
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ShowMoreAssetsButton
                totalCount={historyProfilesPreview.totalCount}
                visibleCount={historyProfilesPreview.visibleCount}
                defaultLimit={5}
                expanded={historyProfilesPreview.isExpanded}
                onToggle={() => setShowAllHistoryProfiles((v) => !v)}
                nounPlural="coins"
                testId={`brain-history-show-more-${testIdSlug}`}
                accent="indigo"
              />
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E293B] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {historyLoading
                ? 'Downloading & running walk-forward backtest across all-time Binance daily candles (2017–Present)...'
                : 'Click Resync All-Time Candles to load multi-year historical crypto analysis.'}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
