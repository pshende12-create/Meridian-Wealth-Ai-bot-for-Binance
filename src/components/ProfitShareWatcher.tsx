import React from 'react';
import { BOT_AUTO_REPORT_SYNCED_EVENT } from '../utils/botAutoReportClient';
import type { BotPnlTradeRecord } from '../utils/botPnlAnalytics';
import type { BotPaperSnapshotPayload, UnifiedBotAutoReport } from '../utils/botTelemetrySync';
import {
  extractAllShareableProfits,
  filterShareableProfitsByScope,
  loadDismissedProfitShareIds,
  markProfitShareIdDismissed,
  shouldAutoOpenProfitForSection,
  type ProfitShareActiveSection,
  type ProfitShareScope,
  type ShareableProfitSnapshot,
} from '../utils/profitShareEngine';
import {
  detectNewClosedProfitTrades,
  loadAlertedProfitTradeIds,
  loadProfitSoundSettings,
  markProfitTradeIdsAlerted,
  playProfitCelebrationSound,
  registerProfitAudioUnlock,
  registerProfitServiceWorker,
  triggerLocalSystemProfitNotification,
} from '../utils/profitSoundAlerts';
import { ProfitShareCelebrationModal } from './ProfitShareCelebrationModal';
import { ProfitSoundAlertModal } from './ProfitSoundAlertModal';

export const OPEN_PROFIT_SHARE_MODAL_EVENT = 'smart_ai_open_profit_share_modal_v1';
export const OPEN_PROFIT_SOUND_SETTINGS_EVENT = 'smart_ai_open_profit_sound_settings_v1';

export function requestOpenProfitShareModal(snapshot?: ShareableProfitSnapshot | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<ShareableProfitSnapshot | null>(OPEN_PROFIT_SHARE_MODAL_EVENT, {
      detail: snapshot ?? null,
    })
  );
}

export function requestOpenProfitSoundSettings(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_PROFIT_SOUND_SETTINGS_EVENT));
}

interface ProfitShareWatcherProps {
  isAppAdmin?: boolean;
  userId?: string | null;
  activeSection?: ProfitShareActiveSection;
}

interface ScopedPopupState {
  open: boolean;
  snapshot: ShareableProfitSnapshot | null;
}

export const ProfitShareWatcher: React.FC<ProfitShareWatcherProps> = ({
  isAppAdmin = false,
  activeSection = 'other',
}) => {
  // Completely separate Real Bot & Paper Bot profit sharing windows
  const [realPopup, setRealPopup] = React.useState<ScopedPopupState>({ open: false, snapshot: null });
  const [paperPopup, setPaperPopup] = React.useState<ScopedPopupState>({ open: false, snapshot: null });
  const [realHistory, setRealHistory] = React.useState<BotPnlTradeRecord[]>([]);
  const [paperHistory, setPaperHistory] = React.useState<BotPnlTradeRecord[]>([]);
  const [queuedScope, setQueuedScope] = React.useState<ProfitShareScope | null>(null);
  const [soundModalOpen, setSoundModalOpen] = React.useState(false);
  const [dismissedIds, setDismissedIds] = React.useState<string[]>(() =>
    typeof window !== 'undefined' ? loadDismissedProfitShareIds() : []
  );

  const dismissedIdsRef = React.useRef(dismissedIds);
  dismissedIdsRef.current = dismissedIds;
  const activeSectionRef = React.useRef(activeSection);
  activeSectionRef.current = activeSection;
  const baselineSeededRef = React.useRef(false);

  const checkLatestProfit = React.useCallback(async (allowAutoOpen: boolean) => {
    // Non-admin accounts must never receive server-side admin bot trades or sample popups
    if (!isAppAdmin) {
      return;
    }
    try {
      const [summaryRes, paperRes, archFutRes, archSpotRes, archPaperFutRes, archPaperSpotRes] =
        await Promise.all([
          fetch('/api/bot-auto-report/summary').catch(() => null),
          fetch('/api/bot-auto-report/paper-snapshot').catch(() => null),
          fetch('/api/bot-auto-report/archive?bot=futures').catch(() => null),
          fetch('/api/bot-auto-report/archive?bot=spot').catch(() => null),
          fetch('/api/bot-auto-report/archive?bot=paper_futures').catch(() => null),
          fetch('/api/bot-auto-report/archive?bot=paper_spot').catch(() => null),
        ]);

      let unifiedReport: UnifiedBotAutoReport | null = null;
      let paperFuturesSnapshot: BotPaperSnapshotPayload | null = null;
      let paperSpotSnapshot: BotPaperSnapshotPayload | null = null;
      const fetchedRealRecords: BotPnlTradeRecord[] = [];
      const fetchedPaperRecords: BotPnlTradeRecord[] = [];

      if (summaryRes && summaryRes.ok) {
        const json = (await summaryRes.json().catch(() => null)) as {
          ok?: boolean;
          report?: UnifiedBotAutoReport;
        } | null;
        if (json?.ok && json.report) unifiedReport = json.report;
      }

      if (paperRes && paperRes.ok) {
        const json = (await paperRes.json().catch(() => null)) as {
          ok?: boolean;
          paper_futures?: BotPaperSnapshotPayload | null;
          paper_spot?: BotPaperSnapshotPayload | null;
        } | null;
        if (json?.ok) {
          paperFuturesSnapshot = json.paper_futures ?? null;
          paperSpotSnapshot = json.paper_spot ?? null;
          if (Array.isArray(paperFuturesSnapshot?.records)) {
            fetchedPaperRecords.push(...paperFuturesSnapshot.records);
          }
          if (Array.isArray(paperSpotSnapshot?.records)) {
            fetchedPaperRecords.push(...paperSpotSnapshot.records);
          }
        }
      }

      const readArchive = async (res: Response | null, target: BotPnlTradeRecord[]) => {
        if (!res || !res.ok) return;
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          records?: BotPnlTradeRecord[];
        } | null;
        if (json?.ok && Array.isArray(json.records)) {
          target.push(...json.records);
        }
      };

      await Promise.all([
        readArchive(archFutRes, fetchedRealRecords),
        readArchive(archSpotRes, fetchedRealRecords),
        readArchive(archPaperFutRes, fetchedPaperRecords),
        readArchive(archPaperSpotRes, fetchedPaperRecords),
      ]);

      setRealHistory(fetchedRealRecords);
      setPaperHistory(fetchedPaperRecords);

      const allProfits = extractAllShareableProfits({
        unifiedReport,
        paperFuturesSnapshot,
        paperSpotSnapshot,
        extraRecords: [...fetchedRealRecords, ...fetchedPaperRecords],
      });

      const realWins = filterShareableProfitsByScope(allProfits, 'real');
      const paperWins = filterShareableProfitsByScope(allProfits, 'paper');
      const latestRealWin = realWins[0] ?? null;
      const latestPaperWin = paperWins[0] ?? null;

      // On first mount, silently seed historical closed trade IDs so old trades never
      // startle the user with a modal or sound on initial load.
      const existingAlerted = loadAlertedProfitTradeIds();
      if (!baselineSeededRef.current) {
        baselineSeededRef.current = true;
        if (allProfits.length > 0 && existingAlerted.length === 0) {
          markProfitTradeIdsAlerted(allProfits.map((p) => p.id));
        }
        setRealPopup((prev) => ({ ...prev, snapshot: prev.snapshot ?? latestRealWin }));
        setPaperPopup((prev) => ({ ...prev, snapshot: prev.snapshot ?? latestPaperWin }));
        return;
      }

      if (allProfits.length > 0) {
        const soundSettings = loadProfitSoundSettings();
        const newlyClosedWins = detectNewClosedProfitTrades(
          allProfits,
          existingAlerted,
          soundSettings.notifyPaperProfits
        );
        if (newlyClosedWins.length > 0) {
          markProfitTradeIdsAlerted(newlyClosedWins.map((p) => p.id));
          const newReal = filterShareableProfitsByScope(newlyClosedWins, 'real')[0] ?? null;
          const newPaper = filterShareableProfitsByScope(newlyClosedWins, 'paper')[0] ?? null;
          const leadWin = newReal ?? newPaper ?? newlyClosedWins[0];

          if (newReal) {
            setRealPopup((prev) => ({ ...prev, snapshot: newReal }));
          }
          if (newPaper) {
            setPaperPopup((prev) => ({ ...prev, snapshot: newPaper }));
          }

          // 1. Play celebratory profit chime + haptic vibration immediately (screen ON)
          if (soundSettings.soundEnabled) {
            void playProfitCelebrationSound({
              tone: soundSettings.tone,
              volume: soundSettings.volume,
              vibrate: soundSettings.vibrateEnabled,
            });
          }

          // 2. OS / Service Worker notification when tab is backgrounded / screen locked
          if (typeof document !== 'undefined' && document.hidden) {
            void triggerLocalSystemProfitNotification(leadWin);
          }

          if (allowAutoOpen) {
            const section = activeSectionRef.current;
            const canOpenReal = shouldAutoOpenProfitForSection(
              section,
              newReal,
              dismissedIdsRef.current
            );
            const canOpenPaper = shouldAutoOpenProfitForSection(
              section,
              newPaper,
              dismissedIdsRef.current
            );

            if (canOpenReal && newReal) {
              setRealPopup({ open: true, snapshot: newReal });
              if (canOpenPaper && newPaper) {
                // Keep Paper window queued so Real & Paper pop up separately (never overlapping)
                setQueuedScope('paper');
              }
            } else if (canOpenPaper && newPaper) {
              setPaperPopup({ open: true, snapshot: newPaper });
            }
          }
        }
      }
    } catch {
      // Non-fatal background check
    }
  }, [isAppAdmin]);

  React.useEffect(() => {
    void registerProfitServiceWorker();
    const cleanupAudioUnlock = registerProfitAudioUnlock();

    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string } | null;
      if (!msg?.type) return;
      if (msg.type === 'PROFIT_PUSH_RECEIVED') {
        const settings = loadProfitSoundSettings();
        if (settings.soundEnabled) {
          void playProfitCelebrationSound({
            tone: settings.tone,
            volume: settings.volume,
            vibrate: settings.vibrateEnabled,
          });
        }
        void checkLatestProfit(true);
      } else if (msg.type === 'OPEN_PROFIT_FROM_PUSH') {
        void checkLatestProfit(false).then(() => {
          const section = activeSectionRef.current;
          if (section === 'real') {
            setRealPopup((prev) => (prev.snapshot ? { ...prev, open: true } : prev));
          } else {
            setPaperPopup((prev) => (prev.snapshot ? { ...prev, open: true } : prev));
          }
        });
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    const initialTimer = window.setTimeout(() => {
      void checkLatestProfit(false);
    }, 1800);

    const onSynced = () => {
      void checkLatestProfit(true);
    };

    const onManualOpen = (ev: Event) => {
      const custom = ev as CustomEvent<ShareableProfitSnapshot | null>;
      const target = custom.detail;
      if (target && target.netPnlUsdt > 0) {
        if (target.isRealMoney) {
          setPaperPopup((prev) => ({ ...prev, open: false }));
          setRealPopup({ open: true, snapshot: target });
        } else {
          setRealPopup((prev) => ({ ...prev, open: false }));
          setPaperPopup({ open: true, snapshot: target });
        }
        return;
      }
      void checkLatestProfit(false).then(() => {
        if (activeSectionRef.current === 'real') {
          setPaperPopup((prev) => ({ ...prev, open: false }));
          setRealPopup((prev) => (prev.snapshot ? { ...prev, open: true } : prev));
        } else {
          setRealPopup((prev) => ({ ...prev, open: false }));
          setPaperPopup((prev) => (prev.snapshot ? { ...prev, open: true } : prev));
        }
      });
    };

    const onOpenSoundSettings = () => {
      setSoundModalOpen(true);
    };

    window.addEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
    window.addEventListener(OPEN_PROFIT_SHARE_MODAL_EVENT, onManualOpen);
    window.addEventListener(OPEN_PROFIT_SOUND_SETTINGS_EVENT, onOpenSoundSettings);
    const interval = window.setInterval(() => {
      void checkLatestProfit(true);
    }, 15_000);

    return () => {
      cleanupAudioUnlock();
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      window.clearTimeout(initialTimer);
      window.removeEventListener(BOT_AUTO_REPORT_SYNCED_EVENT, onSynced);
      window.removeEventListener(OPEN_PROFIT_SHARE_MODAL_EVENT, onManualOpen);
      window.removeEventListener(OPEN_PROFIT_SOUND_SETTINGS_EVENT, onOpenSoundSettings);
      window.clearInterval(interval);
    };
  }, [checkLatestProfit]);

  const handleDismissReal = React.useCallback(() => {
    setRealPopup((prev) => {
      if (prev.snapshot) {
        const next = markProfitShareIdDismissed(prev.snapshot.id);
        setDismissedIds(next);
      }
      return { ...prev, open: false };
    });
    if (queuedScope === 'paper') {
      setQueuedScope(null);
      setPaperPopup((prev) => (prev.snapshot ? { ...prev, open: true } : prev));
    }
  }, [queuedScope]);

  const handleDismissPaper = React.useCallback(() => {
    setPaperPopup((prev) => {
      if (prev.snapshot) {
        const next = markProfitShareIdDismissed(prev.snapshot.id);
        setDismissedIds(next);
      }
      return { ...prev, open: false };
    });
    if (queuedScope === 'real') {
      setQueuedScope(null);
      setRealPopup((prev) => (prev.snapshot ? { ...prev, open: true } : prev));
    }
  }, [queuedScope]);

  return (
    <>
      {/* Separate Real Bot Verified Profit Sharing Window */}
      <ProfitShareCelebrationModal
        open={realPopup.open && !paperPopup.open}
        snapshot={realPopup.snapshot}
        historyRecords={realHistory}
        onDismiss={handleDismissReal}
      />

      {/* Separate Paper Bot Practice Profit Sharing Window */}
      <ProfitShareCelebrationModal
        open={paperPopup.open && !realPopup.open}
        snapshot={paperPopup.snapshot}
        historyRecords={paperHistory}
        onDismiss={handleDismissPaper}
      />

      <ProfitSoundAlertModal
        open={soundModalOpen}
        onClose={() => setSoundModalOpen(false)}
      />
    </>
  );
};
