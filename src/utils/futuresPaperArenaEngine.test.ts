import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFuturesEntryFilterPreset,
  DEFAULT_FUTURES_SCALP_CONFIG,
  evaluateFuturesScalpFromKlines,
  type FuturesKlineBar,
} from './binanceFuturesScalper.ts';
import {
  computeArenaLaneComparison,
  createInitialFuturesPaperArenaState,
  pauseFuturesPaperArena,
  startFuturesPaperArena,
  stepFuturesPaperArena,
} from './futuresPaperArenaEngine.ts';

function buildFlickeredBullBars(startPrice = 120): FuturesKlineBar[] {
  const bars: FuturesKlineBar[] = [];
  let p = startPrice;
  for (let i = 0; i < 30; i += 1) {
    const prev = p;
    const step = i % 3 === 1 ? 0.9988 : 1.0014;
    p = Number((p * step).toFixed(3));
    bars.push({
      openTime: 1700000000000 + i * 60_000,
      open: prev,
      high: Number((Math.max(prev, p) * 1.0012).toFixed(3)),
      low: Number((Math.min(prev, p) * 0.999).toFixed(3)),
      close: p,
      volume: i >= 26 ? 240 : 110,
      takerBuyBaseVolume: i >= 26 ? 165 : 58,
    });
  }
  const last = bars[bars.length - 1];
  bars[bars.length - 1] = {
    ...last,
    open: Number((last.close * 1.0004).toFixed(3)), // tiny 1m flicker blocks strict_sniper, passes balanced/fast
  };
  return bars;
}

test('3-Mode Paper Arena runs all 3 independent $10k lanes simultaneously on the same live candle tick', () => {
  let arena = createInitialFuturesPaperArenaState(DEFAULT_FUTURES_SCALP_CONFIG, 'balanced_growth');
  assert.equal(arena.isRunning, false);
  assert.equal(arena.lanes.strict_sniper.startingEquityUsdt, 10000);
  assert.equal(arena.lanes.balanced_active.startingEquityUsdt, 10000);
  assert.equal(arena.lanes.fast_active.startingEquityUsdt, 10000);
  assert.equal(arena.lanes.strict_sniper.config.entryFilterMode, 'strict_sniper');
  assert.equal(arena.lanes.balanced_active.config.entryFilterMode, 'balanced_active');
  assert.equal(arena.lanes.fast_active.config.entryFilterMode, 'fast_active');
  assert.equal(arena.lanes.fast_active.config.pullbackSniperEnabled, false);

  arena = startFuturesPaperArena(arena, '2026-12-15T18:00:00.000Z');
  assert.equal(arena.isRunning, true);
  assert.equal(arena.lanes.strict_sniper.isRunning, true);
  assert.equal(arena.lanes.balanced_active.isRunning, true);
  assert.equal(arena.lanes.fast_active.isRunning, true);

  const bars = buildFlickeredBullBars(120);
  const mark = bars[bars.length - 1].close;
  const arenaSetups = {
    strict_sniper: [
      evaluateFuturesScalpFromKlines({
        symbol: 'SOL',
        klines1m: bars,
        markPrice: mark,
        change24hPct: 2.2,
        config: applyFuturesEntryFilterPreset(DEFAULT_FUTURES_SCALP_CONFIG, 'strict_sniper'),
      }),
    ],
    balanced_active: [
      evaluateFuturesScalpFromKlines({
        symbol: 'SOL',
        klines1m: bars,
        markPrice: mark,
        change24hPct: 2.2,
        config: applyFuturesEntryFilterPreset(DEFAULT_FUTURES_SCALP_CONFIG, 'balanced_active'),
      }),
    ],
    fast_active: [
      evaluateFuturesScalpFromKlines({
        symbol: 'SOL',
        klines1m: bars,
        markPrice: mark,
        change24hPct: 2.2,
        config: applyFuturesEntryFilterPreset(DEFAULT_FUTURES_SCALP_CONFIG, 'fast_active'),
      }),
    ],
  };

  // Tick 1 clears 1-tick warmup, Tick 2 enters on fast_active & arms pullback sniper on balanced_active, while strict_sniper stays flat!
  arena = stepFuturesPaperArena(arena, arenaSetups, '2026-12-15T18:00:05.000Z');
  arena = stepFuturesPaperArena(arena, arenaSetups, '2026-12-15T18:00:10.000Z');

  assert.equal(arena.ticksProcessed, 2);
  assert.equal(arena.lanes.strict_sniper.positions.length, 0, 'strict_sniper should stay flat on 1m flicker');
  assert.equal(arena.lanes.strict_sniper.pendingSnipers.length, 0);
  assert.ok(
    arena.lanes.balanced_active.pendingSnipers.length >= 1 ||
      arena.lanes.balanced_active.positions.length >= 1,
    'balanced_active should arm or enter on strong flickered trend'
  );
  assert.equal(
    arena.lanes.fast_active.positions.length,
    1,
    'fast_active should open an immediate isolated position'
  );

  const summary = computeArenaLaneComparison(arena, arenaSetups);
  assert.equal(summary.lanes.length, 3);
  assert.equal(summary.lanes[0].qualifiedPairsNow, 0);
  assert.equal(summary.lanes[1].qualifiedPairsNow, 1);
  assert.equal(summary.lanes[2].qualifiedPairsNow, 1);

  const paused = pauseFuturesPaperArena(arena);
  assert.equal(paused.isRunning, false);
  assert.equal(paused.lanes.fast_active.isRunning, false);
});

test('Arena psychology & portfolio recommender adapts to Calm Preserver vs Active Scalper profiles', () => {
  const calmArena = createInitialFuturesPaperArenaState(
    DEFAULT_FUTURES_SCALP_CONFIG,
    'calm_preserver'
  );
  const calmSummary = computeArenaLaneComparison(calmArena);
  assert.equal(calmSummary.recommendedMode, 'strict_sniper');

  const activeArena = createInitialFuturesPaperArenaState(
    DEFAULT_FUTURES_SCALP_CONFIG,
    'active_scalper'
  );
  const activeSummary = computeArenaLaneComparison(activeArena);
  assert.equal(activeSummary.recommendedMode, 'fast_active');
});
