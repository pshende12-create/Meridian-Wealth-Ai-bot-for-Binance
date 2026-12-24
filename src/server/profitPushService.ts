import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as webpushNamespace from 'web-push';
import type { PushSubscription } from 'web-push';

const webpush =
  (webpushNamespace as unknown as { default?: typeof webpushNamespace }).default ??
  webpushNamespace;

export interface StoredPushSubscriptionRecord {
  endpoint: string;
  subscription: PushSubscription;
  notifyPaperProfits: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ProfitPushEventPayload {
  tradeId: string;
  pair: string;
  symbol: string;
  side: 'LONG' | 'SHORT' | 'BUY' | 'SELL';
  botLabel: string;
  isRealMoney: boolean;
  netPnlUsdt: number;
  roiPct?: number;
  exitPrice?: number;
}

interface VapidKeyPair {
  publicKey: string;
  privateKey: string;
}

function resolveStateDir(): string {
  const cwdCandidate = path.resolve(process.cwd(), '.runtime-state');
  try {
    fs.mkdirSync(cwdCandidate, { recursive: true });
    return cwdCandidate;
  } catch {
    const tmpCandidate = path.join(os.tmpdir(), 'smart-investment-push-state');
    try {
      fs.mkdirSync(tmpCandidate, { recursive: true });
    } catch {
      // ignore
    }
    return tmpCandidate;
  }
}

const STATE_DIR = resolveStateDir();
const VAPID_FILE = path.join(STATE_DIR, 'profit-push-vapid.json');
const SUBS_FILE = path.join(STATE_DIR, 'profit-push-subscriptions.json');
const NOTIFIED_FILE = path.join(STATE_DIR, 'profit-push-notified.json');

let vapidKeys: VapidKeyPair | null = null;
let subscriptionsMap = new Map<string, StoredPushSubscriptionRecord>();
let notifiedTradeIds = new Set<string>();
let initialized = false;

function safeWriteJson(filePath: string, data: unknown): void {
  try {
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  } catch {
    // Non-fatal on read-only fs
  }
}

function ensureInitialized(): VapidKeyPair {
  if (initialized && vapidKeys) return vapidKeys;

  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();

  if (envPub && envPriv) {
    vapidKeys = { publicKey: envPub, privateKey: envPriv };
  } else {
    try {
      if (fs.existsSync(VAPID_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8')) as Partial<VapidKeyPair>;
        if (parsed.publicKey && parsed.privateKey) {
          vapidKeys = { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
        }
      }
    } catch {
      // Regenerate below
    }

    if (!vapidKeys) {
      vapidKeys = webpush.generateVAPIDKeys();
      safeWriteJson(VAPID_FILE, vapidKeys);
    }
  }

  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'mailto:alerts@smart-investment-ai.app';
  webpush.setVapidDetails(subject, vapidKeys.publicKey, vapidKeys.privateKey);

  // Restore saved push subscriptions
  try {
    if (fs.existsSync(SUBS_FILE)) {
      const list = JSON.parse(fs.readFileSync(SUBS_FILE, 'utf8'));
      if (Array.isArray(list)) {
        for (const rec of list) {
          if (rec && typeof rec.endpoint === 'string' && rec.subscription?.endpoint) {
            subscriptionsMap.set(rec.endpoint, rec as StoredPushSubscriptionRecord);
          }
        }
      }
    }
  } catch {
    // Non-fatal
  }

  // Restore deduplicated notified trade IDs
  try {
    if (fs.existsSync(NOTIFIED_FILE)) {
      const ids = JSON.parse(fs.readFileSync(NOTIFIED_FILE, 'utf8'));
      if (Array.isArray(ids)) {
        notifiedTradeIds = new Set(ids.filter((id): id is string => typeof id === 'string'));
      }
    }
  } catch {
    // Non-fatal
  }

  initialized = true;
  return vapidKeys;
}

function persistSubscriptions(): void {
  safeWriteJson(SUBS_FILE, Array.from(subscriptionsMap.values()));
}

function persistNotifiedIds(): void {
  const capped = Array.from(notifiedTradeIds).slice(-300);
  notifiedTradeIds = new Set(capped);
  safeWriteJson(NOTIFIED_FILE, capped);
}

export function getVapidPublicKey(): string {
  return ensureInitialized().publicKey;
}

export function getProfitPushStatus(): {
  vapidReady: boolean;
  subscribedDeviceCount: number;
} {
  ensureInitialized();
  return {
    vapidReady: Boolean(vapidKeys?.publicKey),
    subscribedDeviceCount: subscriptionsMap.size,
  };
}

export function upsertProfitPushSubscription(
  rawSub: unknown,
  notifyPaperProfits = true
): { ok: boolean; error?: string; count?: number } {
  ensureInitialized();
  if (!rawSub || typeof rawSub !== 'object') {
    return { ok: false, error: 'Missing PushSubscription payload.' };
  }
  const sub = rawSub as Partial<PushSubscription>;
  if (
    typeof sub.endpoint !== 'string' ||
    !sub.endpoint.startsWith('https://') ||
    !sub.keys ||
    typeof sub.keys.p256dh !== 'string' ||
    typeof sub.keys.auth !== 'string'
  ) {
    return { ok: false, error: 'Invalid PushSubscription endpoint or keys.' };
  }

  const nowIso = new Date().toISOString();
  const existing = subscriptionsMap.get(sub.endpoint);
  subscriptionsMap.set(sub.endpoint, {
    endpoint: sub.endpoint,
    subscription: {
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
    },
    notifyPaperProfits: Boolean(notifyPaperProfits),
    createdAtIso: existing?.createdAtIso ?? nowIso,
    updatedAtIso: nowIso,
  });
  persistSubscriptions();
  return { ok: true, count: subscriptionsMap.size };
}

export function removeProfitPushSubscription(endpoint: string): { ok: boolean; count: number } {
  ensureInitialized();
  if (typeof endpoint === 'string' && endpoint) {
    subscriptionsMap.delete(endpoint);
    persistSubscriptions();
  }
  return { ok: true, count: subscriptionsMap.size };
}

function formatUsd(val: number): string {
  const abs = Math.abs(val);
  const digits = abs >= 10 ? 2 : 3;
  return `+$${abs.toFixed(digits)}`;
}

/**
 * Broadcasts a high-priority Web Push notification with sound & vibration to all
 * subscribed mobile/desktop devices whenever a trade closes strictly in PROFIT (`netPnlUsdt > 0`).
 */
export async function broadcastProfitPushAlert(
  event: ProfitPushEventPayload,
  options?: { bypassDedup?: boolean }
): Promise<{ sent: number; failed: number; skippedReason?: string }> {
  ensureInitialized();

  // STRICT GUARD: Profit ONLY — never send sound alerts for losses or zero P&L
  if (!Number.isFinite(event.netPnlUsdt) || event.netPnlUsdt <= 0) {
    return { sent: 0, failed: 0, skippedReason: 'non_profitable' };
  }

  const tradeId = String(event.tradeId || '').trim();
  if (!options?.bypassDedup && tradeId && notifiedTradeIds.has(tradeId)) {
    return { sent: 0, failed: 0, skippedReason: 'duplicate' };
  }

  if (tradeId && !options?.bypassDedup) {
    notifiedTradeIds.add(tradeId);
    persistNotifiedIds();
  }

  const targets = Array.from(subscriptionsMap.values()).filter(
    (rec) => event.isRealMoney || rec.notifyPaperProfits
  );

  if (targets.length === 0) {
    return { sent: 0, failed: 0, skippedReason: 'no_subscribers' };
  }

  const profitStr = formatUsd(event.netPnlUsdt);
  const roiStr =
    typeof event.roiPct === 'number' && Number.isFinite(event.roiPct) && event.roiPct > 0
      ? ` (+${event.roiPct.toFixed(2)}%)`
      : '';
  const modeTag = event.isRealMoney ? 'REAL' : 'PAPER';

  const payload = JSON.stringify({
    title: `Profit Booked: ${profitStr}${roiStr} · ${event.pair}`,
    body: `${event.botLabel} (${modeTag}) closed ${event.side} in profit. Tap to view & share your win!`,
    tradeId: tradeId || `profit-${Date.now()}`,
    pair: event.pair,
    symbol: event.symbol,
    side: event.side,
    botLabel: event.botLabel,
    isRealMoney: event.isRealMoney,
    netPnlUsdt: Number(event.netPnlUsdt.toFixed(4)),
    roiPct: typeof event.roiPct === 'number' ? Number(event.roiPct.toFixed(2)) : 0,
    url: '/',
  });

  let sent = 0;
  let failed = 0;
  let removedAny = false;

  await Promise.all(
    targets.map(async (rec) => {
      try {
        await webpush.sendNotification(rec.subscription, payload, {
          urgency: 'high',
          TTL: 3600,
        });
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          subscriptionsMap.delete(rec.endpoint);
          removedAny = true;
        }
      }
    })
  );

  if (removedAny) {
    persistSubscriptions();
  }

  return { sent, failed };
}

export function markHistoricalProfitIdsSeen(tradeIds: string[]): void {
  ensureInitialized();
  let changed = false;
  for (const id of tradeIds) {
    if (id && !notifiedTradeIds.has(id)) {
      notifiedTradeIds.add(id);
      changed = true;
    }
  }
  if (changed) persistNotifiedIds();
}

export interface CampaignPushEventPayload {
  campaignCode: string;
  title: string;
  categoryLabel: string;
  rewardHighlight?: string | null;
  url?: string;
}

/**
 * Broadcasts a Web Push notification to all subscribed devices when a genuinely
 * new Upcoming/Ongoing Binance airdrop or reward campaign is auto-detected.
 */
export async function broadcastCampaignPushAlert(
  event: CampaignPushEventPayload
): Promise<{ sent: number; failed: number; skippedReason?: string }> {
  ensureInitialized();
  const dedupKey = `campaign:${String(event.campaignCode || '').trim()}`;
  if (!event.campaignCode || notifiedTradeIds.has(dedupKey)) {
    return { sent: 0, failed: 0, skippedReason: 'duplicate' };
  }

  notifiedTradeIds.add(dedupKey);
  persistNotifiedIds();

  const targets = Array.from(subscriptionsMap.values());
  if (targets.length === 0) {
    return { sent: 0, failed: 0, skippedReason: 'no_subscribers' };
  }

  const rewardPrefix = event.rewardHighlight ? `${event.rewardHighlight} · ` : '';
  const payload = JSON.stringify({
    title: `New Binance ${event.categoryLabel}: ${rewardPrefix}Tap to Join`,
    body: event.title.slice(0, 140),
    tradeId: dedupKey,
    url: event.url || '/#binance-airdrops-hub',
  });

  let sent = 0;
  let failed = 0;
  let removedAny = false;

  await Promise.all(
    targets.map(async (rec) => {
      try {
        await webpush.sendNotification(rec.subscription, payload, {
          urgency: 'normal',
          TTL: 7200,
        });
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          subscriptionsMap.delete(rec.endpoint);
          removedAny = true;
        }
      }
    })
  );

  if (removedAny) {
    persistSubscriptions();
  }

  return { sent, failed };
}
