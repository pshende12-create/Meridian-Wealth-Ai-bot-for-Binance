import React from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Lock,
  Mail,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { MarketNotification } from '../types';
import { APP_BRAND_NAME, PRO_PLAN_PRICE_USD } from '../utils/subscription';
import { requestOpenProfitSoundSettings } from './ProfitShareWatcher';
import { isRealBotStoppedNotification } from '../utils/realBotStoppedAlerts';

interface Props {
  open: boolean;
  onClose: () => void;
  notifications: MarketNotification[];
  onMarkAllRead: () => void;
  onClearNotification: (id: string) => void;
  isPro: boolean;
  isAppAdmin?: boolean;
  admin6PmScheduleLabel?: string;
  isSendingAdminReport?: boolean;
  onSendAdmin6PmReportNow?: () => void;
  onOpenAdminTodayReport?: () => void;
  onOpenBotFromNotification?: (notification: MarketNotification) => void;
  subscriberEmail?: string;
  onOpenProModal: () => void;
}

export const NotificationDrawer: React.FC<Props> = ({
  open,
  onClose,
  notifications,
  onMarkAllRead,
  onClearNotification,
  isPro,
  isAppAdmin = false,
  admin6PmScheduleLabel = 'Next Auto-Alert: Today at 6:00 PM',
  isSendingAdminReport = false,
  onSendAdmin6PmReportNow,
  onOpenAdminTodayReport,
  onOpenBotFromNotification,
  subscriberEmail,
  onOpenProModal,
}) => {
  if (!open) return null;
  const realBotStoppedAlerts = notifications.filter(isRealBotStoppedNotification);
  const regularNotifications = notifications.filter((n) => !isRealBotStoppedNotification(n));
  const canViewNotifications = isPro || isAppAdmin;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Real-time market notifications"
      data-testid="notification-drawer"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Opportunity Notifications
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isPro
                ? 'Pro Active · Google Email (Gmail) & Mobile Push'
                : isAppAdmin
                  ? 'Admin Daily 6:00 PM Report & System Alerts Active'
                  : `Pro Exclusive ($${PRO_PLAN_PRICE_USD}/month)`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(canViewNotifications || realBotStoppedAlerts.length > 0) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Free Profit Sound Alerts (Screen ON & Screen OFF) */}
        <div className="px-6 py-3 bg-emerald-50/80 border-b border-emerald-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Volume2 className="w-4 h-4 text-[#0D6E4F] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900">
                Profit Sound Alerts (Free · Screen ON &amp; OFF)
              </p>
              <p className="text-[11px] text-slate-600 truncate">
                Rings when any trade closes in profit
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="drawer-profit-sound-btn"
            onClick={() => {
              onClose();
              requestOpenProfitSoundSettings();
            }}
            className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            Setup Sound
          </button>
        </div>

        {/* Admin Daily 6:00 PM Report Notification Schedule */}
        {isAppAdmin && (
          <div
            data-testid="admin-daily-6pm-schedule-banner"
            className="px-6 py-3 bg-indigo-50/90 dark:bg-indigo-950/60 border-b border-indigo-200/80 dark:border-indigo-500/30 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-indigo-950 dark:text-indigo-100 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  Admin Daily Report · 6:00 PM Auto-Alert
                </p>
                <p className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300 mt-0.5">
                  {admin6PmScheduleLabel}
                </p>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                6:00 PM ON
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onSendAdmin6PmReportNow && (
                <button
                  type="button"
                  data-testid="admin-send-6pm-report-now-btn"
                  disabled={isSendingAdminReport}
                  onClick={onSendAdmin6PmReportNow}
                  className="h-7 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-[11px] font-bold transition-colors"
                >
                  {isSendingAdminReport ? 'Sending...' : 'Send Today’s 6 PM Report Now'}
                </button>
              )}
              {onOpenAdminTodayReport && (
                <button
                  type="button"
                  data-testid="admin-drawer-open-report-btn"
                  onClick={onOpenAdminTodayReport}
                  className="h-7 px-3 rounded-lg border border-indigo-300 dark:border-indigo-400/50 bg-indigo-100/80 dark:bg-indigo-500/20 hover:bg-indigo-200/80 dark:hover:bg-indigo-500/30 text-indigo-950 dark:text-indigo-100 text-[11px] font-bold transition-colors"
                >
                  Open Full Report
                </button>
              )}
            </div>
          </div>
        )}

        {/* Real Bot Stopped Alerts — Visible to ALL Users (1-Tap Jump to Start Bot Screen) */}
        {realBotStoppedAlerts.length > 0 && (
          <div
            data-testid="real-bot-stopped-alerts-section"
            className="border-b border-rose-200 dark:border-rose-500/30 bg-rose-50/85 dark:bg-rose-950/35 divide-y divide-rose-200/70 dark:divide-rose-500/20"
          >
            {realBotStoppedAlerts.map((n) => (
              <div
                key={n.id}
                data-testid={`real-bot-stopped-item-${n.actionBotDesk ?? 'live'}`}
                className="px-5 py-3 flex items-start justify-between gap-2.5 hover:bg-rose-100/70 dark:hover:bg-rose-900/35 transition-colors"
              >
                <button
                  type="button"
                  data-testid={`real-bot-stopped-click-${n.actionBotDesk ?? 'live'}`}
                  onClick={() => onOpenBotFromNotification?.(n)}
                  className="flex-1 text-left min-w-0 group"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {n.severity === 'alert' ? 'Bot Stopped Alert' : 'Bot Inactive'}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="font-mono-num font-bold text-slate-800 dark:text-slate-200">
                      {n.symbol}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{n.timestamp}</span>
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-1 group-hover:underline">
                    {n.title}
                  </p>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                    {n.detail}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 group-hover:bg-rose-700 text-white text-[11px] font-bold shadow-sm transition-colors">
                    <Play className="w-3 h-3 fill-current" />
                    {n.actionLabel || 'Open Start Bot Screen →'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onClearNotification(n.id)}
                  aria-label={`Dismiss notification ${n.title}`}
                  className="min-h-[32px] min-w-[32px] rounded-lg hover:bg-rose-200/60 dark:hover:bg-rose-800/40 flex items-center justify-center text-rose-500 dark:text-rose-300 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {!canViewNotifications ? (
          <div
            data-testid="notification-pro-gate"
            className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#0D6E4F]/10 text-[#0D6E4F] flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-xs">
              <p className="text-xs font-bold text-[#0D6E4F] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {APP_BRAND_NAME}
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Buy Pro Version to Get Investment Opportunity Notifications
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Subscribe for{' '}
                <strong className="font-mono-num text-slate-900">
                  ${PRO_PLAN_PRICE_USD}/month
                </strong>{' '}
                via Google Pay to receive Strong Buy alerts, 24h volatility breakouts, and Target Price signals on your{' '}
                <strong>Google Email (Gmail)</strong> and{' '}
                <strong>Mobile Push Notifications</strong>.
              </p>
            </div>

            <div className="w-full max-w-xs p-3.5 rounded-xl bg-[#FAFBFD] border border-slate-200 text-left space-y-2 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0" />
                <span>Google Email (Gmail) instant alerts</span>
              </div>
              <div className="flex items-center gap-2">
                <Smartphone className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0" />
                <span>Mobile &amp; Browser Push triggers</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D6E4F] shrink-0" />
                <span>Pay securely via Google Pay ($10/month)</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProModal();
              }}
              className="h-11 px-5 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              Buy Pro Version (${PRO_PLAN_PRICE_USD}/mo)
            </button>
          </div>
        ) : (
          <>
            {isPro && (
              <div className="px-6 py-2.5 bg-emerald-50/70 border-b border-emerald-200/80 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#0D6E4F] font-medium truncate">
                  Pro Alerts → <strong className="font-mono-num">{subscriberEmail}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProModal();
                  }}
                  className="text-[#0D6E4F] font-semibold hover:underline shrink-0"
                >
                  Manage
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {regularNotifications.length === 0 ? (
                <div className="p-8 text-center">
                  <Bell className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-slate-700">No active notifications</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Create price alerts in Markets to receive real-time signals here.
                  </p>
                </div>
              ) : (
                regularNotifications.map((n) => {
                  const severityLabel =
                    n.severity === 'alert'
                      ? 'Triggered'
                      : n.severity === 'warning'
                        ? 'Threshold'
                        : 'Summary';
                  const severityColor =
                    n.severity === 'alert'
                      ? 'text-[#B91C1C]'
                      : n.severity === 'warning'
                        ? 'text-[#B45309]'
                        : 'text-[#0D6E4F]';

                  const isAdmin6Pm =
                    n.id.startsWith('admin-daily-6pm-') || n.symbol === 'ADMIN 6PM';

                  return (
                    <div
                      key={n.id}
                      data-testid={isAdmin6Pm ? 'admin-6pm-notification-item' : undefined}
                      className={`px-6 py-4 transition-colors ${
                        isAdmin6Pm
                          ? 'bg-emerald-50/60 border-l-4 border-emerald-600'
                          : n.read
                            ? 'bg-white'
                            : 'bg-[#F7F8FA]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className={`font-semibold ${severityColor}`}>
                              {isAdmin6Pm ? 'Daily 6 PM Brief' : severityLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num font-medium text-slate-700">
                              {n.symbol}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{n.timestamp}</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 mt-1">
                            {n.title}
                          </p>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {n.detail}
                          </p>
                          {isAdmin6Pm && onOpenAdminTodayReport && (
                            <button
                              type="button"
                              onClick={onOpenAdminTodayReport}
                              className="mt-2 inline-flex items-center text-[11px] font-bold text-[#0D6E4F] hover:underline"
                            >
                              Open Full 24h Stats &amp; Learning Report →
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onClearNotification(n.id)}
                          aria-label={`Dismiss notification ${n.title}`}
                          className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-slate-200/60 flex items-center justify-center text-slate-400 hover:text-slate-700 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
