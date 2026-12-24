import type { MarketNotification } from '../types';
import type { BotWorkspaceDesk } from './botWorkspace';

export type RealManagedBotId = 'real_spot' | 'real_futures';

export interface RealBotStoppedCheckInput {
  botId: RealManagedBotId;
  isRunning: boolean;
  lastStopReason?: string | null;
  lastStopTriggerCode?: string | null;
  lastStoppedAtIso?: string | null;
  apiConnected?: boolean;
  apiMessage?: string | null;
  freeUsdtBalance?: number | null;
}

export interface RealBotStoppedAlertBuildResult {
  alerts: MarketNotification[];
  signaturesById: Record<string, string>;
}

export const REAL_BOT_STOPPED_PREFIX = 'real-bot-stopped-';

function formatStopTimeShort(iso: string | null | undefined): string {
  if (!iso) return 'Stopped Now';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Stopped Now';
  try {
    return new Date(ms).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Stopped Now';
  }
}

function resolveDeskForRealBot(botId: RealManagedBotId): BotWorkspaceDesk {
  return botId === 'real_futures' ? 'futures_scalp' : 'live';
}

function resolveTargetAnchorForRealBot(botId: RealManagedBotId): string {
  return botId === 'real_futures'
    ? 'start-bot-screen-futures_scalp'
    : 'start-bot-screen-live';
}

function buildSingleStoppedNotification(
  input: RealBotStoppedCheckInput
): { notification: MarketNotification; signature: string } | null {
  if (input.isRunning) return null;

  const isFutures = input.botId === 'real_futures';
  const botName = isFutures ? 'Real Futures Bot' : 'Real Spot Bot';
  const symbol = isFutures ? 'REAL FUTURES' : 'REAL SPOT';
  const desk = resolveDeskForRealBot(input.botId);
  const anchorId = resolveTargetAnchorForRealBot(input.botId);
  const id = `${REAL_BOT_STOPPED_PREFIX}${input.botId}`;

  const stopReason = (input.lastStopReason || '').trim();
  const triggerCode = (input.lastStopTriggerCode || '').trim();
  const apiMsg = (input.apiMessage || '').trim();
  const apiDisconnected = input.apiConnected === false;

  let reasonText: string;
  let severity: MarketNotification['severity'] = 'warning';

  if (stopReason) {
    reasonText = `Stopped reason: ${stopReason}.`;
    const isCriticalTrigger =
      triggerCode === 'max_loss' ||
      triggerCode === 'consecutive_sl' ||
      /loss|error|fail|disconnect|margin|liquidation/i.test(stopReason);
    severity = isCriticalTrigger ? 'alert' : 'warning';
    if (apiDisconnected && apiMsg) {
      reasonText += ` Binance API issue: ${apiMsg}`;
      severity = 'alert';
    }
  } else if (apiDisconnected && apiMsg) {
    reasonText = `Bot stopped — Binance API disconnected (${apiMsg}).`;
    severity = 'alert';
  } else {
    reasonText = `${botName} is currently stopped and not taking live trades.`;
    severity = 'warning';
  }

  const detail = `${reasonText} Tap to open ${botName} Start screen.`;
  const signature = [
    input.botId,
    input.lastStoppedAtIso || 'never',
    triggerCode || 'none',
    stopReason || (apiDisconnected ? 'api_disconnected' : 'idle_stopped'),
  ].join('|');

  return {
    notification: {
      id,
      title: `${botName} Stopped — Tap to Start`,
      detail,
      symbol,
      severity,
      timestamp: formatStopTimeShort(input.lastStoppedAtIso),
      read: false,
      actionBotDesk: desk,
      actionTargetId: anchorId,
      actionLabel: `Start ${botName} →`,
    },
    signature,
  };
}

/**
 * Builds actionable App Notifications whenever Real Spot or Real Futures bot is stopped
 * for any reason (auto-stop guardrail, API disconnect, manual stop, or idle/not started).
 */
export function buildRealBotStoppedNotifications(params: {
  realSpot?: RealBotStoppedCheckInput | null;
  realFutures?: RealBotStoppedCheckInput | null;
}): RealBotStoppedAlertBuildResult {
  const alerts: MarketNotification[] = [];
  const signaturesById: Record<string, string> = {};

  const candidates = [params.realFutures, params.realSpot].filter(
    (item): item is RealBotStoppedCheckInput => Boolean(item)
  );

  for (const candidate of candidates) {
    const built = buildSingleStoppedNotification(candidate);
    if (built) {
      alerts.push(built.notification);
      signaturesById[built.notification.id] = built.signature;
    }
  }

  return { alerts, signaturesById };
}

/**
 * Merges active Real Bot stopped notifications into the existing notification list:
 * - Removes any stale stopped alert once that Real Bot is running again.
 * - Respects user dismissal for the same stop signature (re-alerts only on a new stop event).
 * - Preserves read state if the exact same stop signature was already shown.
 */
export function mergeRealBotStoppedNotifications(
  existing: MarketNotification[],
  activeAlerts: MarketNotification[],
  signaturesById: Record<string, string>,
  dismissedSignaturesById: Record<string, string>,
  previousSignaturesById: Record<string, string>
): {
  next: MarketNotification[];
  newlyTriggered: MarketNotification[];
} {
  const existingById = new Map(existing.map((n) => [n.id, n]));
  const nonStopped = existing.filter((n) => !n.id.startsWith(REAL_BOT_STOPPED_PREFIX));

  const visibleAlerts: MarketNotification[] = [];
  const newlyTriggered: MarketNotification[] = [];

  for (const alert of activeAlerts) {
    const sig = signaturesById[alert.id] || '';
    if (dismissedSignaturesById[alert.id] === sig && sig) {
      continue;
    }
    const prev = existingById.get(alert.id);
    const prevSig = previousSignaturesById[alert.id];
    const isSameEvent = Boolean(prev && prevSig === sig);
    const merged: MarketNotification = isSameEvent
      ? { ...alert, read: prev!.read }
      : alert;
    visibleAlerts.push(merged);
    if (!isSameEvent) {
      newlyTriggered.push(merged);
    }
  }

  return {
    next: [...visibleAlerts, ...nonStopped],
    newlyTriggered,
  };
}

export function isRealBotStoppedNotification(n: MarketNotification): boolean {
  return n.id.startsWith(REAL_BOT_STOPPED_PREFIX) && Boolean(n.actionBotDesk);
}
