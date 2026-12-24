import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PROFIT_SOUND_SETTINGS,
  detectNewClosedProfitTrades,
  formatProfitAlertNotification,
  sanitizeProfitSoundSettings,
  urlBase64ToUint8Array,
} from './profitSoundAlerts';
import type { ShareableProfitSnapshot } from './profitShareEngine';

function makeTrade(overrides: Partial<ShareableProfitSnapshot> = {}): ShareableProfitSnapshot {
  return {
    id: 'paper_futures:SOLUSDT:1700000000000',
    botType: 'paper_futures',
    botLabel: 'Paper Futures Bot',
    isRealMoney: false,
    pair: 'SOL/USDT',
    symbol: 'SOL',
    side: 'SHORT',
    leverage: 10,
    entryPrice: 59.885,
    exitPrice: 57.9,
    orderUsdt: 50,
    grossPnlUsdt: 4.964,
    netPnlUsdt: 4.884,
    roiPct: 9.77,
    feeUsdt: 0.08,
    openedAtIso: '2026-12-12T09:55:28.000Z',
    closedAtIso: '2026-12-12T10:00:00.000Z',
    timestampMs: Date.parse('2026-12-12T10:00:00.000Z'),
    durationLabel: '4m 32s',
    exitNote: 'Take-Profit hit cleanly',
    ...overrides,
  };
}

test('detectNewClosedProfitTrades strictly ignores losses, zero P&L, and already-alerted trades', () => {
  const lossTrade = makeTrade({ id: 'loss-1', netPnlUsdt: -3.25 });
  const zeroTrade = makeTrade({ id: 'zero-1', netPnlUsdt: 0 });
  const seenWin = makeTrade({ id: 'win-seen', netPnlUsdt: 6.4 });
  const freshWin = makeTrade({
    id: 'win-fresh',
    netPnlUsdt: 11.2,
    closedAtIso: '2026-12-12T10:15:00.000Z',
    timestampMs: Date.parse('2026-12-12T10:15:00.000Z'),
  });

  const detected = detectNewClosedProfitTrades(
    [lossTrade, zeroTrade, seenWin, freshWin],
    ['win-seen'],
    true
  );

  assert.equal(detected.length, 1);
  assert.equal(detected[0].id, 'win-fresh');
});

test('detectNewClosedProfitTrades respects notifyPaperProfits=false (Real-Only mode)', () => {
  const paperWin = makeTrade({ id: 'paper-win', isRealMoney: false, netPnlUsdt: 5.0 });
  const realWin = makeTrade({
    id: 'real-win',
    botType: 'spot',
    botLabel: 'Real Spot Bot',
    isRealMoney: true,
    netPnlUsdt: 8.5,
  });

  const realOnly = detectNewClosedProfitTrades([paperWin, realWin], [], false);
  assert.equal(realOnly.length, 1);
  assert.equal(realOnly[0].id, 'real-win');

  const both = detectNewClosedProfitTrades([paperWin, realWin], [], true);
  assert.equal(both.length, 2);
});

test('formatProfitAlertNotification creates clear lock-screen notification title and body', () => {
  const payload = formatProfitAlertNotification(
    makeTrade({
      id: 'real-fut-1',
      botType: 'futures',
      botLabel: 'Real Futures Bot',
      isRealMoney: true,
      pair: 'BTC/USDT',
      side: 'LONG',
      netPnlUsdt: 14.75,
      roiPct: 18.4,
    })
  );

  assert.match(payload.title, /\+\$14\.75/);
  assert.match(payload.title, /\+18\.40%/);
  assert.match(payload.title, /BTC\/USDT/);
  assert.match(payload.body, /REAL/);
  assert.equal(payload.tag, 'smart-profit-real-fut-1');
});

test('sanitizeProfitSoundSettings clamps volume and validates tone safely', () => {
  const clean = sanitizeProfitSoundSettings({
    volume: 99,
    tone: 'invalid-tone' as never,
    soundEnabled: false,
  });
  assert.equal(clean.volume, 1);
  assert.equal(clean.tone, DEFAULT_PROFIT_SOUND_SETTINGS.tone);
  assert.equal(clean.soundEnabled, false);

  const quiet = sanitizeProfitSoundSettings({ volume: -5, tone: 'victory-bell' });
  assert.equal(quiet.volume, 0.1);
  assert.equal(quiet.tone, 'victory-bell');
});

test('urlBase64ToUint8Array decodes URL-safe base64 VAPID keys accurately', () => {
  // "Hello" in base64url is "SGVsbG8"
  const bytes = urlBase64ToUint8Array('SGVsbG8');
  assert.deepEqual(Array.from(bytes), [72, 101, 108, 108, 111]);
});
