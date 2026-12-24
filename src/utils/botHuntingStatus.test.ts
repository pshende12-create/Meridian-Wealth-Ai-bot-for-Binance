import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCycleLanguage, resolveBotHuntingDisplay } from './botHuntingStatus';

test('resolveBotHuntingDisplay hides when stopped or when an active trade is already open', () => {
  const stopped = resolveBotHuntingDisplay({
    isRunning: false,
    openPositionsCount: 0,
    language: 'hinglish',
  });
  assert.equal(stopped.visible, false);
  assert.equal(stopped.phase, 'IDLE');

  const tradeOpen = resolveBotHuntingDisplay({
    isRunning: true,
    openPositionsCount: 1,
    pendingSnipersCount: 1,
    language: 'en',
  });
  assert.equal(tradeOpen.visible, false);
  assert.equal(tradeOpen.phase, 'IDLE');
});

test('resolveBotHuntingDisplay shows localized flashing hunting states for WARMUP, SNIPER_WAITING, and SCANNING', () => {
  const scanHinglish = resolveBotHuntingDisplay({
    isRunning: true,
    openPositionsCount: 0,
    scannedPairsCount: 6,
    language: 'hinglish',
  });
  assert.equal(scanHinglish.visible, true);
  assert.equal(scanHinglish.phase, 'SCANNING');
  assert.match(scanHinglish.flashingHeadline, /Best trade khoja jaa raha hai/i);

  const scanEn = resolveBotHuntingDisplay({
    isRunning: true,
    openPositionsCount: 0,
    scannedPairsCount: 6,
    language: 'en',
  });
  assert.equal(scanEn.visible, true);
  assert.match(scanEn.flashingHeadline, /Searching for the best/i);

  const scanHindi = resolveBotHuntingDisplay({
    isRunning: true,
    openPositionsCount: 0,
    language: 'hi',
  });
  assert.equal(scanHindi.visible, true);
  assert.ok(scanHindi.flashingHeadline.includes('ट्रेड'));

  const sniperWait = resolveBotHuntingDisplay({
    isRunning: true,
    openPositionsCount: 0,
    pendingSnipersCount: 1,
    leadSniperPair: 'XRPUSDT',
    language: 'hinglish',
  });
  assert.equal(sniperWait.visible, true);
  assert.equal(sniperWait.phase, 'SNIPER_WAITING');
  assert.match(sniperWait.subMessage, /XRPUSDT/);

  const warmup = resolveBotHuntingDisplay({
    isRunning: true,
    openPositionsCount: 0,
    warmupTicksRemaining: 2,
    language: 'mr',
  });
  assert.equal(warmup.visible, true);
  assert.equal(warmup.phase, 'WARMUP');
  assert.ok(warmup.subMessage.includes('2'));

  assert.equal(isValidCycleLanguage('hinglish'), true);
  assert.equal(isValidCycleLanguage('invalid'), false);
});
