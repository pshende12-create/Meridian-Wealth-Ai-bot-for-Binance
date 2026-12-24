import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAllowlistPlanLabel,
  resolveRealBotEffectiveAccess,
  sanitizeAllowlistEntry,
  shouldGateLiveSignalsAndGems,
  shouldShowRecurringPromoModal,
} from './realBotAccess.ts';

test('admin always gets permanent free Real Bot access with zero fee and zero profit share', () => {
  const access = resolveRealBotEffectiveAccess({
    email: 'pshende12@gmail.com',
    isAdmin: true,
    allowlistEntry: null,
  });
  assert.equal(access.role, 'admin');
  assert.equal(access.freeForever, true);
  assert.equal(access.allowlisted, true);
  assert.equal(access.effectivePricing.weeklyBaseUsd, 0);
  assert.equal(access.effectivePricing.profitFuelRatePct, 0);
  assert.equal(access.shouldPromoteRealBot, false);
});

test('admin-allowlisted accounts support both Free and editable Custom optional fee/profit share', () => {
  const freeCheck = sanitizeAllowlistEntry(
    { email: 'VIP@Example.com', label: 'VIP Friend', mode: 'free' },
    'pshende12@gmail.com',
    '2026-12-21T00:00:00.000Z'
  );
  assert.equal(freeCheck.valid, true);
  assert.equal(freeCheck.entry?.email, 'vip@example.com');
  assert.equal(freeCheck.entry?.weeklyBaseUsd, 0);
  assert.equal(freeCheck.entry?.profitSharePct, 0);

  const freeAccess = resolveRealBotEffectiveAccess({
    email: 'vip@example.com',
    isAdmin: false,
    allowlistEntry: freeCheck.entry,
  });
  assert.equal(freeAccess.role, 'allowlisted_free');
  assert.equal(freeAccess.freeForever, true);
  assert.equal(freeAccess.shouldPromoteRealBot, false);

  const customCheck = sanitizeAllowlistEntry(
    {
      email: 'partner@example.com',
      label: 'Partner Plan',
      mode: 'custom',
      weeklyBaseUsd: 2,
      weeklyBaseUsdt: 2,
      profitSharePct: 5,
    },
    'pshende12@gmail.com'
  );
  assert.equal(customCheck.valid, true);
  assert.equal(formatAllowlistPlanLabel(customCheck.entry!), '$2/wk + 5% Profit Share');

  const customAccess = resolveRealBotEffectiveAccess({
    email: 'partner@example.com',
    isAdmin: false,
    allowlistEntry: customCheck.entry,
  });
  assert.equal(customAccess.role, 'allowlisted_custom');
  assert.equal(customAccess.freeForever, false);
  assert.equal(customAccess.allowlisted, true);
  assert.equal(customAccess.effectivePricing.weeklyBaseUsd, 2);
  assert.equal(customAccess.effectivePricing.profitFuelRatePct, 5);
  assert.equal(customAccess.shouldPromoteRealBot, false);
});

test('regular user triggers recurring promotion after 15-day free period and respects cooldown', () => {
  const startMs = Date.parse('2026-12-01T00:00:00.000Z');
  const endMs = startMs + 15 * 86_400_000;
  const trialRecord = {
    email: 'user@example.com',
    trialStartedAtIso: new Date(startMs).toISOString(),
    trialEndsAtIso: new Date(endMs).toISOString(),
  };

  // Day 5: no promo nudge yet
  const day5 = resolveRealBotEffectiveAccess({
    email: 'user@example.com',
    isAdmin: false,
    trialRecord,
    nowMs: startMs + 5 * 86_400_000,
  });
  assert.equal(day5.promoPhase, 'none');
  assert.equal(day5.trialExpired, false);
  assert.equal(shouldShowRecurringPromoModal({ access: day5, lastDismissedAtMs: 0 }), false);

  // Day 13: countdown reminder
  const day13 = resolveRealBotEffectiveAccess({
    email: 'user@example.com',
    isAdmin: false,
    trialRecord,
    nowMs: startMs + 13 * 86_400_000,
  });
  assert.equal(day13.promoPhase, 'trial_countdown');
  assert.equal(day13.daysRemainingInTrial, 2);

  // Day 16: expired — promote repeatedly with 24h cooldown
  const day16Ms = startMs + 16 * 86_400_000;
  const day16 = resolveRealBotEffectiveAccess({
    email: 'user@example.com',
    isAdmin: false,
    trialRecord,
    nowMs: day16Ms,
  });
  assert.equal(day16.promoPhase, 'expired_locked');
  assert.equal(day16.trialExpired, true);
  assert.equal(shouldShowRecurringPromoModal({ access: day16, lastDismissedAtMs: 0, nowMs: day16Ms }), true);
  assert.equal(
    shouldShowRecurringPromoModal({ access: day16, lastDismissedAtMs: day16Ms - 2 * 3_600_000, nowMs: day16Ms }),
    false
  );
  assert.equal(
    shouldShowRecurringPromoModal({ access: day16, lastDismissedAtMs: day16Ms - 25 * 3_600_000, nowMs: day16Ms }),
    true
  );
});

test('shouldGateLiveSignalsAndGems blankets live signals & Gems only for expired standard users', () => {
  const startMs = Date.parse('2026-12-01T00:00:00.000Z');
  const endMs = startMs + 15 * 86_400_000;
  const trialRecord = {
    email: 'free@example.com',
    trialStartedAtIso: new Date(startMs).toISOString(),
    trialEndsAtIso: new Date(endMs).toISOString(),
  };

  const activeTrial = resolveRealBotEffectiveAccess({
    email: 'free@example.com',
    isAdmin: false,
    trialRecord,
    nowMs: startMs + 5 * 86_400_000,
  });
  const expiredTrial = resolveRealBotEffectiveAccess({
    email: 'free@example.com',
    isAdmin: false,
    trialRecord,
    nowMs: endMs + 1000,
  });
  const adminAccess = resolveRealBotEffectiveAccess({
    email: 'pshende12@gmail.com',
    isAdmin: true,
    allowlistEntry: null,
  });

  assert.equal(shouldGateLiveSignalsAndGems(activeTrial, false), false);
  assert.equal(shouldGateLiveSignalsAndGems(expiredTrial, false), true);
  assert.equal(shouldGateLiveSignalsAndGems(expiredTrial, true), false);
  assert.equal(shouldGateLiveSignalsAndGems(adminAccess, true), false);
});
