import type { ShareableProfitSnapshot } from './profitShareEngine';
import { formatSignedProfitUsdt } from './profitShareEngine';

export type ProfitSoundTone = 'ka-ching' | 'victory-bell' | 'soft-chime';

export interface ProfitSoundAlertSettings {
  soundEnabled: boolean;
  screenOffPushEnabled: boolean;
  tone: ProfitSoundTone;
  volume: number; // 0.1 to 1.0
  vibrateEnabled: boolean;
  notifyPaperProfits: boolean;
}

export const DEFAULT_PROFIT_SOUND_SETTINGS: ProfitSoundAlertSettings = {
  soundEnabled: true,
  screenOffPushEnabled: false,
  tone: 'ka-ching',
  volume: 0.88,
  vibrateEnabled: true,
  notifyPaperProfits: true,
};

export const PROFIT_SOUND_SETTINGS_KEY = 'smart_ai_profit_sound_settings_v1';
export const PROFIT_SOUND_ALERTED_IDS_KEY = 'smart_ai_profit_sound_alerted_ids_v1';
export const PROFIT_SOUND_SETTINGS_CHANGED_EVENT = 'smart_ai_profit_sound_settings_changed_v1';

export interface FormattedProfitAlertPayload {
  title: string;
  body: string;
  tag: string;
  tradeId: string;
  pair: string;
  netPnlUsdt: number;
  roiPct: number;
  botLabel: string;
}

export function sanitizeProfitSoundSettings(
  raw: Partial<ProfitSoundAlertSettings> | null | undefined
): ProfitSoundAlertSettings {
  const tone: ProfitSoundTone =
    raw?.tone === 'victory-bell' || raw?.tone === 'soft-chime' ? raw.tone : 'ka-ching';
  const rawVol = typeof raw?.volume === 'number' && Number.isFinite(raw.volume) ? raw.volume : 0.88;
  const volume = Math.min(1, Math.max(0.1, Number(rawVol.toFixed(2))));

  return {
    soundEnabled:
      typeof raw?.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : DEFAULT_PROFIT_SOUND_SETTINGS.soundEnabled,
    screenOffPushEnabled:
      typeof raw?.screenOffPushEnabled === 'boolean'
        ? raw.screenOffPushEnabled
        : DEFAULT_PROFIT_SOUND_SETTINGS.screenOffPushEnabled,
    tone,
    volume,
    vibrateEnabled:
      typeof raw?.vibrateEnabled === 'boolean'
        ? raw.vibrateEnabled
        : DEFAULT_PROFIT_SOUND_SETTINGS.vibrateEnabled,
    notifyPaperProfits:
      typeof raw?.notifyPaperProfits === 'boolean'
        ? raw.notifyPaperProfits
        : DEFAULT_PROFIT_SOUND_SETTINGS.notifyPaperProfits,
  };
}

export function loadProfitSoundSettings(): ProfitSoundAlertSettings {
  if (typeof window === 'undefined') return DEFAULT_PROFIT_SOUND_SETTINGS;
  try {
    const raw = window.localStorage.getItem(PROFIT_SOUND_SETTINGS_KEY);
    if (!raw) return DEFAULT_PROFIT_SOUND_SETTINGS;
    return sanitizeProfitSoundSettings(JSON.parse(raw) as Partial<ProfitSoundAlertSettings>);
  } catch {
    return DEFAULT_PROFIT_SOUND_SETTINGS;
  }
}

export function saveProfitSoundSettings(
  next: ProfitSoundAlertSettings
): ProfitSoundAlertSettings {
  const clean = sanitizeProfitSoundSettings(next);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFIT_SOUND_SETTINGS_KEY, JSON.stringify(clean));
      window.dispatchEvent(new CustomEvent(PROFIT_SOUND_SETTINGS_CHANGED_EVENT, { detail: clean }));
    } catch {
      // Non-fatal in private browsing
    }
  }
  return clean;
}

export function loadAlertedProfitTradeIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROFIT_SOUND_ALERTED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markProfitTradeIdsAlerted(ids: string[]): string[] {
  const existing = loadAlertedProfitTradeIds();
  const merged = Array.from(new Set([...ids.filter(Boolean), ...existing])).slice(0, 120);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFIT_SOUND_ALERTED_IDS_KEY, JSON.stringify(merged));
    } catch {
      // Non-fatal
    }
  }
  return merged;
}

/**
 * Pure detector: filters strictly profitable closed trades (`netPnlUsdt > 0`) that
 * have not yet been sounded/alerted, honoring `notifyPaperProfits`.
 */
export function detectNewClosedProfitTrades(
  candidates: ShareableProfitSnapshot[],
  alreadyAlertedIds: string[],
  notifyPaperProfits: boolean
): ShareableProfitSnapshot[] {
  const seen = new Set(alreadyAlertedIds);
  const out: ShareableProfitSnapshot[] = [];

  for (const trade of candidates) {
    if (!trade || !trade.id) continue;
    // STRICT RULE: Profit ONLY — never sound alerts for losses or zero P&L
    if (!Number.isFinite(trade.netPnlUsdt) || trade.netPnlUsdt <= 0) continue;
    if (!notifyPaperProfits && !trade.isRealMoney) continue;
    if (seen.has(trade.id)) continue;
    seen.add(trade.id);
    out.push(trade);
  }

  return out.sort((a, b) => Date.parse(b.closedAtIso) - Date.parse(a.closedAtIso));
}

/**
 * Builds the system / lock-screen notification payload for a profitable closed trade.
 */
export function formatProfitAlertNotification(
  snapshot: ShareableProfitSnapshot
): FormattedProfitAlertPayload {
  const profitStr = formatSignedProfitUsdt(snapshot.netPnlUsdt);
  const roiStr = snapshot.roiPct > 0 ? ` (+${snapshot.roiPct.toFixed(2)}%)` : '';
  const modeTag = snapshot.isRealMoney ? 'REAL' : 'PAPER';
  return {
    title: `Profit Booked: ${profitStr}${roiStr} · ${snapshot.pair}`,
    body: `${snapshot.botLabel} (${modeTag}) closed ${snapshot.side} in profit. Tap to view details & share your win!`,
    tag: `smart-profit-${snapshot.id}`,
    tradeId: snapshot.id,
    pair: snapshot.pair,
    netPnlUsdt: snapshot.netPnlUsdt,
    roiPct: snapshot.roiPct,
    botLabel: snapshot.botLabel,
  };
}

/**
 * Converts a URL-safe Base64 VAPID public key string into a Uint8Array
 * compatible with `PushManager.subscribe({ applicationServerKey })`.
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData =
    typeof atob === 'function'
      ? atob(base64)
      : Buffer.from(base64, 'base64').toString('binary');
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// ============================================================================
// Web Audio API Celebratory Profit Sound Synthesizer (Works Offline & Screen ON)
// ============================================================================

let sharedAudioCtx: AudioContext | null = null;
let audioUnlockRegistered = false;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

export function unlockProfitAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

export function registerProfitAudioUnlock(): () => void {
  if (typeof window === 'undefined' || audioUnlockRegistered) return () => {};
  audioUnlockRegistered = true;
  const onGesture = () => {
    unlockProfitAudio();
  };
  window.addEventListener('pointerdown', onGesture, { passive: true });
  window.addEventListener('keydown', onGesture, { passive: true });
  return () => {
    window.removeEventListener('pointerdown', onGesture);
    window.removeEventListener('keydown', onGesture);
    audioUnlockRegistered = false;
  };
}

function scheduleToneNote(
  ctx: AudioContext,
  master: GainNode,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(master);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Plays a crisp, unmistakable celebratory profit chime via Web Audio API
 * (zero external audio file failures) + optional mobile haptic vibration.
 */
export async function playProfitCelebrationSound(options?: {
  tone?: ProfitSoundTone;
  volume?: number;
  vibrate?: boolean;
}): Promise<boolean> {
  const settings = loadProfitSoundSettings();
  const tone = options?.tone ?? settings.tone;
  const volume = Math.min(1, Math.max(0.05, options?.volume ?? settings.volume));
  const vibrate = options?.vibrate ?? settings.vibrateEnabled;

  if (vibrate && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([160, 70, 240]);
    } catch {
      // Ignore on unsupported browsers
    }
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
  } catch {
    return false;
  }

  const master = ctx.createGain();
  master.gain.setValueAtTime(volume * 0.42, ctx.currentTime);
  master.connect(ctx.destination);

  if (tone === 'ka-ching') {
    // Crisp metallic cash-register "ka-ching" + ascending C major sparkle
    scheduleToneNote(ctx, master, 1046.5, 0.0, 0.14, 'triangle', 0.9); // C6
    scheduleToneNote(ctx, master, 1318.5, 0.07, 0.18, 'triangle', 0.95); // E6
    scheduleToneNote(ctx, master, 1567.98, 0.14, 0.28, 'sine', 1.0); // G6
    scheduleToneNote(ctx, master, 2093.0, 0.19, 0.52, 'sine', 0.85); // C7 shimmer
    scheduleToneNote(ctx, master, 2637.02, 0.21, 0.45, 'sine', 0.45); // E7 overtone
  } else if (tone === 'victory-bell') {
    // Rich ascending victory triad G5 -> B5 -> D6 -> G6
    scheduleToneNote(ctx, master, 783.99, 0.0, 0.24, 'sine', 0.85);
    scheduleToneNote(ctx, master, 987.77, 0.11, 0.26, 'sine', 0.9);
    scheduleToneNote(ctx, master, 1174.66, 0.22, 0.3, 'sine', 0.95);
    scheduleToneNote(ctx, master, 1567.98, 0.33, 0.58, 'triangle', 1.0);
  } else {
    // Soft institutional profit chime A5 -> E6
    scheduleToneNote(ctx, master, 880.0, 0.0, 0.26, 'sine', 0.75);
    scheduleToneNote(ctx, master, 1318.51, 0.12, 0.48, 'sine', 0.85);
  }

  return true;
}

// ============================================================================
// Service Worker + Screen-OFF Web Push Subscription Helpers
// ============================================================================

export function isPushSupportedOnDevice(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return window.Notification.permission;
}

export async function registerProfitServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch {
    return null;
  }
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupportedOnDevice()) return null;
  try {
    const reg =
      (await navigator.serviceWorker.getRegistration('/')) ||
      (await registerProfitServiceWorker());
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeDeviceForScreenOffPush(
  notifyPaperProfits = true
): Promise<{ ok: boolean; message: string; permission?: NotificationPermission | 'unsupported' }> {
  if (!isPushSupportedOnDevice()) {
    return {
      ok: false,
      permission: 'unsupported',
      message:
        'Background Web Push is not supported in this browser tab. On iPhone, tap Share -> Add to Home Screen first; on Android Chrome, open directly in Chrome.',
    };
  }

  let permission: NotificationPermission = window.Notification.permission;
  if (permission === 'default') {
    try {
      permission = await window.Notification.requestPermission();
    } catch {
      return {
        ok: false,
        permission,
        message: 'Notification permission prompt was blocked. Please allow notifications in browser settings.',
      };
    }
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      message:
        'Notifications are blocked for this site. Enable Notifications in your browser/phone site settings to hear alerts when screen is off.',
    };
  }

  const reg = await registerProfitServiceWorker();
  if (!reg) {
    return {
      ok: false,
      permission,
      message: 'Could not register background Service Worker on this origin.',
    };
  }

  try {
    await navigator.serviceWorker.ready;
    const keyRes = await fetch('/api/profit-alerts/vapid-public-key');
    const keyJson = (await keyRes.json().catch(() => null)) as {
      ok?: boolean;
      publicKey?: string;
    } | null;

    if (!keyRes.ok || !keyJson?.ok || !keyJson.publicKey) {
      return {
        ok: false,
        permission,
        message: 'Server push key is temporarily unavailable. Try again in a moment.',
      };
    }

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      const appServerKey = urlBase64ToUint8Array(keyJson.publicKey);
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      });
    }

    const saveRes = await fetch('/api/profit-alerts/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        notifyPaperProfits,
      }),
    });

    if (!saveRes.ok) {
      return {
        ok: false,
        permission,
        message: 'Could not save device push subscription on server.',
      };
    }

    const current = loadProfitSoundSettings();
    saveProfitSoundSettings({ ...current, screenOffPushEnabled: true, notifyPaperProfits });

    return {
      ok: true,
      permission,
      message:
        'Screen-OFF Mobile Push & Sound Alerts are now ACTIVE on this device! Your phone will ring & vibrate whenever any trade closes in profit.',
    };
  } catch (err) {
    return {
      ok: false,
      permission,
      message:
        err instanceof Error
          ? `Push setup failed: ${err.message}`
          : 'Could not enable background push on this device.',
    };
  }
}

export async function unsubscribeDeviceFromScreenOffPush(): Promise<void> {
  try {
    const sub = await getExistingPushSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => {});
      await fetch('/api/profit-alerts/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      }).catch(() => {});
    }
  } finally {
    const current = loadProfitSoundSettings();
    saveProfitSoundSettings({ ...current, screenOffPushEnabled: false });
  }
}

/**
 * Fires a local OS / Service Worker notification with sound & vibration
 * (especially useful when the browser tab is backgrounded / minimized).
 */
export async function triggerLocalSystemProfitNotification(
  snapshot: ShareableProfitSnapshot
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (window.Notification.permission !== 'granted') return false;

  const formatted = formatProfitAlertNotification(snapshot);
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(formatted.title, {
          body: formatted.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: formatted.tag,
          silent: false,
          data: {
            url: '/',
            tradeId: formatted.tradeId,
            pair: formatted.pair,
            netPnlUsdt: formatted.netPnlUsdt,
            roiPct: formatted.roiPct,
          },
        });
        return true;
      }
    }
    new window.Notification(formatted.title, {
      body: formatted.body,
      icon: '/pwa-192x192.png',
      tag: formatted.tag,
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}
