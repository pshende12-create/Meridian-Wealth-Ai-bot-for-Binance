import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coerceDeskForMode,
  getBotDeskRunStatusBadge,
  resolveMirroredDesk,
  resolveModeForDesk,
} from './botWorkspace';

test('resolveModeForDesk separates real and paper desks strictly', () => {
  assert.equal(resolveModeForDesk('live'), 'real');
  assert.equal(resolveModeForDesk('futures_scalp'), 'real');
  assert.equal(resolveModeForDesk('paper'), 'paper');
  assert.equal(resolveModeForDesk('futures_paper'), 'paper');
});

test('coerceDeskForMode preserves Spot vs Futures market parity when switching sections', () => {
  assert.equal(coerceDeskForMode('real', 'paper'), 'live');
  assert.equal(coerceDeskForMode('real', 'futures_paper'), 'futures_scalp');
  assert.equal(coerceDeskForMode('paper', 'live'), 'paper');
  assert.equal(coerceDeskForMode('paper', 'futures_scalp'), 'futures_paper');
});

test('resolveMirroredDesk maps Spot<->Spot and Futures<->Futures 1:1', () => {
  assert.equal(resolveMirroredDesk('live'), 'paper');
  assert.equal(resolveMirroredDesk('paper'), 'live');
  assert.equal(resolveMirroredDesk('futures_scalp'), 'futures_paper');
  assert.equal(resolveMirroredDesk('futures_paper'), 'futures_scalp');
});

test('getBotDeskRunStatusBadge shows Running or Stopped alongside ACTIVE tab state', () => {
  assert.deepEqual(getBotDeskRunStatusBadge(true, true), {
    label: 'Running',
    isRunning: true,
    showActiveBadge: true,
    ariaStatusLabel: 'Running, Active tab',
  });
  assert.deepEqual(getBotDeskRunStatusBadge(false, true), {
    label: 'Stopped',
    isRunning: false,
    showActiveBadge: true,
    ariaStatusLabel: 'Stopped, Active tab',
  });
  assert.deepEqual(getBotDeskRunStatusBadge(true, false), {
    label: 'Running',
    isRunning: true,
    showActiveBadge: false,
    ariaStatusLabel: 'Running',
  });
  assert.deepEqual(getBotDeskRunStatusBadge(false, false), {
    label: 'Stopped',
    isRunning: false,
    showActiveBadge: false,
    ariaStatusLabel: 'Stopped',
  });
});

