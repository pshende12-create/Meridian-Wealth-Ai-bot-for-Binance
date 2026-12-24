import React from 'react';
import {
  BellRing,
  CheckCircle2,
  Download,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getExistingPushSubscription,
  getNotificationPermissionState,
  isPushSupportedOnDevice,
  loadProfitSoundSettings,
  playProfitCelebrationSound,
  saveProfitSoundSettings,
  subscribeDeviceForScreenOffPush,
  unsubscribeDeviceFromScreenOffPush,
  type ProfitSoundAlertSettings,
  type ProfitSoundTone,
} from '../utils/profitSoundAlerts';
import { usePWAInstall } from '../utils/usePWAInstall';

interface Props {
  open: boolean;
  onClose: () => void;
}

const TONE_OPTIONS: { id: ProfitSoundTone; label: string; subtitle: string }[] = [
  { id: 'ka-ching', label: 'Ka-Ching Cash', subtitle: 'Crisp profit chime' },
  { id: 'victory-bell', label: 'Victory Bell', subtitle: 'Ascending harp triad' },
  { id: 'soft-chime', label: 'Soft Ding', subtitle: 'Subtle institutional tone' },
];

export const ProfitSoundAlertModal: React.FC<Props> = ({ open, onClose }) => {
  const [settings, setSettings] = React.useState<ProfitSoundAlertSettings>(loadProfitSoundSettings);
  const [pushSubscribed, setPushSubscribed] = React.useState<boolean>(false);
  const [permissionState, setPermissionState] = React.useState<NotificationPermission | 'unsupported'>(
    getNotificationPermissionState
  );
  const [busyPush, setBusyPush] = React.useState(false);
  const [testingDelay, setTestingDelay] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'info' | 'warn'; text: string } | null>(
    null
  );
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  React.useEffect(() => {
    if (!open) return;
    setSettings(loadProfitSoundSettings());
    setPermissionState(getNotificationPermissionState());
    void getExistingPushSubscription().then((sub) => {
      const hasSub = Boolean(sub);
      setPushSubscribed(hasSub);
    });
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const pushSupported = isPushSupportedOnDevice();

  const updateSetting = <K extends keyof ProfitSoundAlertSettings>(
    key: K,
    value: ProfitSoundAlertSettings[K]
  ) => {
    const next = saveProfitSoundSettings({ ...settings, [key]: value });
    setSettings(next);

    // Sync notifyPaperProfits preference with server push subscription if active
    if (key === 'notifyPaperProfits' && pushSubscribed) {
      void getExistingPushSubscription().then((sub) => {
        if (!sub) return;
        void fetch('/api/profit-alerts/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subscription: sub.toJSON(),
            notifyPaperProfits: Boolean(value),
          }),
        }).catch(() => {});
      });
    }
  };

  const handleTestSoundNow = async () => {
    const played = await playProfitCelebrationSound({
      tone: settings.tone,
      volume: settings.volume,
      vibrate: settings.vibrateEnabled,
    });
    setFeedback(
      played
        ? {
            type: 'ok',
            text: `Played "${TONE_OPTIONS.find((t) => t.id === settings.tone)?.label}" profit sound!`,
          }
        : {
            type: 'warn',
            text: 'Browser audio is muted or unavailable — tap once on the page and unmute device volume.',
          }
    );
  };

  const handleToggleScreenOffPush = async () => {
    setBusyPush(true);
    setFeedback(null);
    try {
      if (pushSubscribed) {
        await unsubscribeDeviceFromScreenOffPush();
        setPushSubscribed(false);
        setSettings(loadProfitSoundSettings());
        setFeedback({
          type: 'info',
          text: 'Screen-OFF background push alerts paused on this device.',
        });
      } else {
        const res = await subscribeDeviceForScreenOffPush(settings.notifyPaperProfits);
        setPermissionState(res.permission ?? getNotificationPermissionState());
        setPushSubscribed(res.ok);
        setSettings(loadProfitSoundSettings());
        setFeedback({
          type: res.ok ? 'ok' : 'warn',
          text: res.message,
        });
        if (res.ok && settings.soundEnabled) {
          void playProfitCelebrationSound({
            tone: settings.tone,
            volume: settings.volume,
            vibrate: settings.vibrateEnabled,
          });
        }
      }
    } finally {
      setBusyPush(false);
    }
  };

  const handleSendDelayedLockScreenTest = async () => {
    setTestingDelay(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/profit-alerts/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delayMs: 5000 }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        error?: string;
      } | null;
      if (res.ok && json?.ok) {
        setFeedback({
          type: 'ok',
          text:
            json.message ||
            'Lock your phone screen right now! A real profit sound notification will ring in 5 seconds.',
        });
      } else {
        setFeedback({
          type: 'warn',
          text:
            json?.error ||
            'Please tap "Enable Screen-OFF Mobile Alerts" first before running the lock-screen test.',
        });
      }
    } catch {
      setFeedback({
        type: 'warn',
        text: 'Could not reach server to schedule lock-screen test push.',
      });
    } finally {
      setTestingDelay(false);
    }
  };

  const handleBackdropDismiss = (
    e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>
  ) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div
      data-testid="profit-sound-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profit-sound-modal-title"
      onClick={handleBackdropDismiss}
      onTouchStart={handleBackdropDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
    >
      <div
        data-testid="profit-sound-modal-card"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="w-full max-w-lg my-auto rounded-2xl border border-emerald-500/30 bg-white dark:bg-[#0B1221] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              Profit-Only Alerts · Never Rings on Losses
            </p>
            <h2
              id="profit-sound-modal-title"
              className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight"
            >
              Profit Sound Notifications (Screen ON &amp; OFF)
            </h2>
          </div>
          <button
            type="button"
            data-testid="profit-sound-modal-close-btn"
            onClick={onClose}
            aria-label="Close profit sound settings"
            className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* 1. Screen ON — Instant In-App Profit Sound */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080F1E] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  {settings.soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Screen-ON Profit Sound &amp; Vibration
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Plays instantly when any trade closes in profit while app is open
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                data-testid="profit-sound-enabled-toggle"
                onClick={() => updateSetting('soundEnabled', !settings.soundEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  settings.soundEnabled
                    ? 'bg-emerald-600'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Tone Selector */}
            <div className="grid grid-cols-3 gap-2">
              {TONE_OPTIONS.map((opt) => {
                const active = settings.tone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`profit-sound-tone-${opt.id}`}
                    onClick={() => {
                      updateSetting('tone', opt.id);
                      void playProfitCelebrationSound({
                        tone: opt.id,
                        volume: settings.volume,
                        vibrate: settings.vibrateEnabled,
                      });
                    }}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1221] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-bold leading-tight">{opt.label}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Volume + Test Chime */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 flex-1 min-w-[160px]">
                <span className="font-semibold whitespace-nowrap">Volume</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={Math.round(settings.volume * 100)}
                  onChange={(e) => updateSetting('volume', Number(e.target.value) / 100)}
                  className="w-full accent-emerald-600"
                />
                <span className="font-mono-num tabular-nums w-9 text-right text-[11px]">
                  {Math.round(settings.volume * 100)}%
                </span>
              </label>

              <button
                type="button"
                data-testid="profit-sound-test-chime-btn"
                onClick={() => void handleTestSoundNow()}
                className="h-9 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Test Sound</span>
              </button>
            </div>
          </div>

          {/* 2. Screen OFF — Mobile Background Web Push */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080F1E] p-3.5 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Screen-OFF Mobile Push &amp; Lock-Screen Sound
                  </p>
                  {pushSubscribed && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Active
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Wakes your phone with notification sound &amp; vibration even when your mobile
                  screen is locked or browser is closed (24/7 server push).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="profit-sound-enable-push-btn"
                onClick={() => void handleToggleScreenOffPush()}
                disabled={busyPush}
                className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-60 ${
                  pushSubscribed
                    ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1221] text-slate-800 dark:text-slate-200 hover:border-rose-500/50'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>
                  {busyPush
                    ? 'Configuring...'
                    : pushSubscribed
                      ? 'Disable Screen-OFF Push'
                      : 'Enable Screen-OFF Mobile Alerts'}
                </span>
              </button>

              {pushSubscribed && (
                <button
                  type="button"
                  data-testid="profit-sound-test-lockscreen-btn"
                  onClick={() => void handleSendDelayedLockScreenTest()}
                  disabled={testingDelay}
                  className="h-10 px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-60"
                >
                  <span>
                    {testingDelay ? 'Scheduling...' : 'Test Lock-Screen Push (5s)'}
                  </span>
                </button>
              )}
            </div>

            {!pushSupported && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                Open this app directly in Android Chrome or install to iPhone Home Screen to
                enable background Web Push notifications.
              </p>
            )}

            {permissionState === 'denied' && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400">
                Browser notification permission is currently blocked — allow notifications for this
                site in Chrome/Phone settings to hear alerts when screen is off.
              </p>
            )}
          </div>

          {/* 3. Scope Filter + Mobile Install Prompt */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                data-testid="profit-sound-paper-checkbox"
                checked={settings.notifyPaperProfits}
                onChange={(e) => updateSetting('notifyPaperProfits', e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-600"
              />
              <span>Also alert on Paper Bot closed profits (Real profits always alert)</span>
            </label>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                data-testid="profit-sound-install-pwa-btn"
                onClick={() => void install()}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Install Mobile App</span>
              </button>
            )}
          </div>

          {!isInstalled && isIOS && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
              iPhone tip: Tap Safari <strong>Share</strong> → <strong>Add to Home Screen</strong>,
              then open from your Home Screen to enable Screen-OFF lock-screen profit alerts.
            </p>
          )}

          {feedback && (
            <p
              role="status"
              data-testid="profit-sound-feedback"
              className={`text-xs font-semibold px-3 py-2 rounded-lg ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : feedback.type === 'warn'
                    ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
