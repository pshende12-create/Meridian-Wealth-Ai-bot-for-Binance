import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countRecentConsecutiveLosses,
  createDefaultBotRunSchedule,
  createInitialBotRunRuntime,
  evaluateBotAutoStop,
  formatDurationHoursLabel,
  formatRemainingDuration,
  sanitizeBotRunSchedule,
  startBotRunSession,
  stopBotRunSession,
  summarizeActiveAutoStopRules,
  updateBotRunScheduleState,
} from './botRunSchedule';

test('default bot run schedules enable manualStopOnly and continuous background reload persistence', () => {
  const realFutures = createDefaultBotRunSchedule('real_futures');
  assert.equal(realFutures.runMode, 'until_stopped');
  assert.equal(realFutures.persistAcrossReload, true);
  assert.equal(realFutures.manualStopOnly, true);
  assert.equal(realFutures.stopOnMaxLossEnabled, false);
  assert.equal(realFutures.stopOnConsecutiveSlEnabled, false);

  const realSpot = createDefaultBotRunSchedule('real_spot');
  assert.equal(realSpot.runMode, 'until_stopped');
  assert.equal(realSpot.persistAcrossReload, true);
  assert.equal(realSpot.manualStopOnly, true);
  assert.equal(realSpot.stopOnMaxLossEnabled, false);
  assert.equal(realSpot.stopOnConsecutiveSlEnabled, false);
});

test('manualStopOnly never auto-stops until the user manually stops the bot', () => {
  const base = createInitialBotRunRuntime('real_futures');
  const started = startBotRunSession({
    prev: base,
    nowIso: '2026-12-09T12:00:00.000Z',
    currentRealizedPnlUsdt: 100,
    currentClosedTradeCount: 5,
  });

  const evalRes = evaluateBotAutoStop({
    isRunning: true,
    schedule: started.schedule,
    session: started.session,
    currentRealizedPnlUsdt: -200,
    currentClosedTradeCount: 50,
    currentConsecutiveSl: 10,
  });
  assert.equal(evalRes.shouldStop, false);
  assert.deepEqual(summarizeActiveAutoStopRules(started.schedule), ['Background 24/7 · Manual Stop Only']);
});

test('sanitizeBotRunSchedule clamps invalid and out-of-range inputs safely', () => {
  const sanitized = sanitizeBotRunSchedule(
    {
      runMode: 'timed',
      durationHours: 9999,
      profitTargetUsdt: -50,
      maxLossUsdt: 0,
      maxTradesPerSession: 1000,
      maxConsecutiveSl: 0,
    },
    'real_futures'
  );
  assert.equal(sanitized.runMode, 'timed');
  assert.equal(sanitized.durationHours, 720);
  assert.equal(sanitized.profitTargetUsdt, 1);
  assert.equal(sanitized.maxLossUsdt, 1);
  assert.equal(sanitized.maxTradesPerSession, 500);
  assert.equal(sanitized.maxConsecutiveSl, 1);
});

test('startBotRunSession computes expiration for timed mode and stays open for until_stopped', () => {
  const base = createInitialBotRunRuntime('real_spot');
  const nowIso = '2026-12-09T12:00:00.000Z';

  const continuous = startBotRunSession({
    prev: base,
    nowIso,
    currentRealizedPnlUsdt: 12.5,
    currentClosedTradeCount: 3,
  });
  assert.equal(continuous.isRunning, true);
  assert.equal(continuous.session?.expiresAtIso, null);
  assert.equal(continuous.session?.baselineRealizedPnlUsdt, 12.5);
  assert.equal(continuous.session?.baselineClosedTradeCount, 3);

  const timed = startBotRunSession({
    prev: base,
    schedule: { runMode: 'timed', durationHours: 4 },
    nowIso,
    currentRealizedPnlUsdt: 0,
    currentClosedTradeCount: 0,
  });
  assert.equal(timed.session?.expiresAtIso, '2026-12-09T16:00:00.000Z');
});

test('evaluateBotAutoStop triggers DURATION_EXPIRED when timed session elapses', () => {
  const started = startBotRunSession({
    prev: createInitialBotRunRuntime('paper_futures'),
    schedule: { runMode: 'timed', durationHours: 1 },
    nowIso: '2026-12-09T12:00:00.000Z',
    currentRealizedPnlUsdt: 0,
    currentClosedTradeCount: 0,
  });

  const before = evaluateBotAutoStop({
    isRunning: started.isRunning,
    schedule: started.schedule,
    session: started.session,
    nowMs: Date.parse('2026-12-09T12:45:00.000Z'),
    currentRealizedPnlUsdt: 0,
    currentClosedTradeCount: 0,
    currentConsecutiveSl: 0,
  });
  assert.equal(before.shouldStop, false);
  assert.equal(before.remainingMs, 15 * 60 * 1000);

  const after = evaluateBotAutoStop({
    isRunning: started.isRunning,
    schedule: started.schedule,
    session: started.session,
    nowMs: Date.parse('2026-12-09T13:00:01.000Z'),
    currentRealizedPnlUsdt: 0,
    currentClosedTradeCount: 0,
    currentConsecutiveSl: 0,
  });
  assert.equal(after.shouldStop, true);
  assert.equal(after.triggerCode, 'DURATION_EXPIRED');
  assert.match(after.reason || '', /1 Hr timer completed/i);
});

test('evaluateBotAutoStop triggers PROFIT_TARGET, MAX_LOSS, CONSECUTIVE_SL, and MAX_TRADES accurately', () => {
  const base = createInitialBotRunRuntime('real_futures');
  const started = startBotRunSession({
    prev: base,
    schedule: {
      runMode: 'until_stopped',
      manualStopOnly: false,
      stopOnProfitTargetEnabled: true,
      profitTargetUsdt: 25,
      stopOnMaxLossEnabled: true,
      maxLossUsdt: 15,
      stopOnMaxTradesEnabled: true,
      maxTradesPerSession: 5,
      stopOnConsecutiveSlEnabled: true,
      maxConsecutiveSl: 3,
    },
    nowIso: '2026-12-09T12:00:00.000Z',
    currentRealizedPnlUsdt: 100,
    currentClosedTradeCount: 10,
  });

  // Profit target (+26 above 100 baseline)
  const profitEval = evaluateBotAutoStop({
    isRunning: true,
    schedule: started.schedule,
    session: started.session,
    currentRealizedPnlUsdt: 126,
    currentClosedTradeCount: 12,
    currentConsecutiveSl: 0,
  });
  assert.equal(profitEval.shouldStop, true);
  assert.equal(profitEval.triggerCode, 'PROFIT_TARGET');

  // Max loss (-16 below 100 baseline)
  const lossEval = evaluateBotAutoStop({
    isRunning: true,
    schedule: started.schedule,
    session: started.session,
    currentRealizedPnlUsdt: 84,
    currentClosedTradeCount: 12,
    currentConsecutiveSl: 1,
  });
  assert.equal(lossEval.shouldStop, true);
  assert.equal(lossEval.triggerCode, 'MAX_LOSS');

  // Consecutive SL (3 in a row)
  const slEval = evaluateBotAutoStop({
    isRunning: true,
    schedule: started.schedule,
    session: started.session,
    currentRealizedPnlUsdt: 95,
    currentClosedTradeCount: 13,
    currentConsecutiveSl: 3,
  });
  assert.equal(slEval.shouldStop, true);
  assert.equal(slEval.triggerCode, 'CONSECUTIVE_SL');

  // Max trades (5 closed in session)
  const tradesEval = evaluateBotAutoStop({
    isRunning: true,
    schedule: started.schedule,
    session: started.session,
    currentRealizedPnlUsdt: 110,
    currentClosedTradeCount: 15,
    currentConsecutiveSl: 0,
  });
  assert.equal(tradesEval.shouldStop, true);
  assert.equal(tradesEval.triggerCode, 'MAX_TRADES');

  // Safe mid-session stays running
  const okEval = evaluateBotAutoStop({
    isRunning: true,
    schedule: started.schedule,
    session: started.session,
    currentRealizedPnlUsdt: 108,
    currentClosedTradeCount: 12,
    currentConsecutiveSl: 1,
  });
  assert.equal(okEval.shouldStop, false);
  assert.equal(okEval.sessionPnlUsdt, 8);
  assert.equal(okEval.sessionTrades, 2);
});

test('live schedule updates recalculate timer and stopBotRunSession records reason', () => {
  const started = startBotRunSession({
    prev: createInitialBotRunRuntime('real_spot'),
    nowIso: '2026-12-09T10:00:00.000Z',
    currentRealizedPnlUsdt: 0,
    currentClosedTradeCount: 0,
  });
  const switchedToTimed = updateBotRunScheduleState({
    prev: started,
    patch: { runMode: 'timed', durationHours: 8 },
  });
  assert.equal(switchedToTimed.session?.expiresAtIso, '2026-12-09T18:00:00.000Z');

  const stopped = stopBotRunSession({
    prev: switchedToTimed,
    reason: 'Manual Stop',
    nowIso: '2026-12-09T11:00:00.000Z',
  });
  assert.equal(stopped.isRunning, false);
  assert.equal(stopped.lastStopReason, 'Manual Stop');
  assert.equal(stopped.session, null);
});

test('formatting helpers and consecutive loss counter work cleanly', () => {
  assert.equal(formatDurationHoursLabel(1), '1 Hr');
  assert.equal(formatDurationHoursLabel(72), '3 Days');
  assert.equal(formatRemainingDuration(null), 'Until Stopped');
  assert.equal(formatRemainingDuration(90 * 60 * 1000), '1h 30m left');
  assert.equal(countRecentConsecutiveLosses([-2, -1.5, -0.4, 5, -3]), 3);
  assert.equal(countRecentConsecutiveLosses([3, -2, -1]), 0);

  const tags = summarizeActiveAutoStopRules(
    sanitizeBotRunSchedule(
      {
        runMode: 'timed',
        manualStopOnly: false,
        durationHours: 4,
        stopOnProfitTargetEnabled: true,
        profitTargetUsdt: 30,
        stopOnMaxLossEnabled: true,
        maxLossUsdt: 15,
        stopOnConsecutiveSlEnabled: false,
        stopOnMaxTradesEnabled: true,
        maxTradesPerSession: 8,
      },
      'real_spot'
    )
  );
  assert.deepEqual(tags, ['Timer: 4 Hrs', 'Profit +$30', 'Max Loss -$15', 'Max 8 Trades']);

  // Switching back to manualStopOnly clears all auto-stop guards
  const backToManual = updateBotRunScheduleState({
    prev: createInitialBotRunRuntime('real_futures'),
    patch: { stopOnMaxLossEnabled: true, runMode: 'timed', durationHours: 2 },
  });
  assert.equal(backToManual.schedule.manualStopOnly, false);
  const lockedManual = updateBotRunScheduleState({
    prev: backToManual,
    patch: { manualStopOnly: true },
  });
  assert.equal(lockedManual.schedule.manualStopOnly, true);
  assert.equal(lockedManual.schedule.runMode, 'until_stopped');
  assert.equal(lockedManual.schedule.stopOnMaxLossEnabled, false);
  assert.equal(lockedManual.schedule.persistAcrossReload, true);
});
