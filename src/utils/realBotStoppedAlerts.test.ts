import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRealBotStoppedNotifications,
  isRealBotStoppedNotification,
  mergeRealBotStoppedNotifications,
} from './realBotStoppedAlerts';
import type { MarketNotification } from '../types';

test('buildRealBotStoppedNotifications notifies users with exact stop reason and Start Bot screen target', () => {
  const { alerts, signaturesById } = buildRealBotStoppedNotifications({
    realSpot: {
      botId: 'real_spot',
      isRunning: false,
      apiConnected: false,
      apiMessage: 'Trusted IP 34.34.244.143 mismatch on Binance',
    },
    realFutures: {
      botId: 'real_futures',
      isRunning: false,
      lastStopReason: 'Daily max loss limit ($15) reached',
      lastStopTriggerCode: 'max_loss',
      lastStoppedAtIso: '2026-12-15T14:20:00.000Z',
    },
  });

  assert.equal(alerts.length, 2);

  const futuresAlert = alerts.find((a) => a.id === 'real-bot-stopped-real_futures');
  assert.ok(futuresAlert);
  assert.equal(futuresAlert.actionBotDesk, 'futures_scalp');
  assert.equal(futuresAlert.actionTargetId, 'start-bot-screen-futures_scalp');
  assert.equal(futuresAlert.severity, 'alert');
  assert.ok(futuresAlert.detail.includes('Daily max loss limit ($15) reached'));
  assert.equal(isRealBotStoppedNotification(futuresAlert), true);

  const spotAlert = alerts.find((a) => a.id === 'real-bot-stopped-real_spot');
  assert.ok(spotAlert);
  assert.equal(spotAlert.actionBotDesk, 'live');
  assert.equal(spotAlert.actionTargetId, 'start-bot-screen-live');
  assert.equal(spotAlert.severity, 'alert');
  assert.ok(spotAlert.detail.includes('34.34.244.143'));
  assert.ok(signaturesById[spotAlert.id]);
});

test('mergeRealBotStoppedNotifications clears alert once bot starts running and respects dismissal until a new stop event occurs', () => {
  const baseNotifs: MarketNotification[] = [
    {
      id: 'n-1',
      title: 'Existing alert',
      detail: 'Normal alert',
      symbol: 'BTC',
      severity: 'info',
      timestamp: '5m ago',
      read: true,
    },
  ];

  // Step 1: Both real bots stopped -> 2 newly triggered alerts
  const stopped1 = buildRealBotStoppedNotifications({
    realSpot: { botId: 'real_spot', isRunning: false },
    realFutures: { botId: 'real_futures', isRunning: false },
  });
  const m1 = mergeRealBotStoppedNotifications(
    baseNotifs,
    stopped1.alerts,
    stopped1.signaturesById,
    {},
    {}
  );
  assert.equal(m1.newlyTriggered.length, 2);
  assert.equal(m1.next.length, 3);

  // Step 2: User dismisses Real Spot stopped alert -> should stay hidden for same stop signature
  const dismissed = {
    'real-bot-stopped-real_spot': stopped1.signaturesById['real-bot-stopped-real_spot'],
  };
  const m2 = mergeRealBotStoppedNotifications(
    m1.next,
    stopped1.alerts,
    stopped1.signaturesById,
    dismissed,
    stopped1.signaturesById
  );
  assert.equal(m2.newlyTriggered.length, 0);
  assert.equal(
    m2.next.some((n) => n.id === 'real-bot-stopped-real_spot'),
    false
  );
  assert.equal(
    m2.next.some((n) => n.id === 'real-bot-stopped-real_futures'),
    true
  );

  // Step 3: Real Futures starts running -> its stopped alert is automatically cleared
  const runningFutures = buildRealBotStoppedNotifications({
    realSpot: { botId: 'real_spot', isRunning: false },
    realFutures: { botId: 'real_futures', isRunning: true },
  });
  const m3 = mergeRealBotStoppedNotifications(
    m2.next,
    runningFutures.alerts,
    runningFutures.signaturesById,
    dismissed,
    stopped1.signaturesById
  );
  assert.equal(
    m3.next.some((n) => n.id === 'real-bot-stopped-real_futures'),
    false
  );

  // Step 4: Real Spot stops again later with a NEW reason -> re-notifies user!
  const stoppedNew = buildRealBotStoppedNotifications({
    realSpot: {
      botId: 'real_spot',
      isRunning: false,
      lastStopReason: '3 consecutive SL guard triggered',
      lastStopTriggerCode: 'consecutive_sl',
      lastStoppedAtIso: '2026-12-15T16:00:00.000Z',
    },
    realFutures: { botId: 'real_futures', isRunning: true },
  });
  const m4 = mergeRealBotStoppedNotifications(
    m3.next,
    stoppedNew.alerts,
    stoppedNew.signaturesById,
    dismissed,
    runningFutures.signaturesById
  );
  assert.equal(m4.newlyTriggered.length, 1);
  assert.equal(m4.newlyTriggered[0].id, 'real-bot-stopped-real_spot');
});
