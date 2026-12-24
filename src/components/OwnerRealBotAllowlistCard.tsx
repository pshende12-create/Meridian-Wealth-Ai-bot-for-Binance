import React from 'react';
import {
  CheckCircle2,
  Crown,
  Edit3,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { APP_ADMIN_EMAIL, auth } from '../firebase';
import {
  formatAllowlistPlanLabel,
  type RealBotAllowlistEntry,
  type RealBotAllowlistMode,
} from '../utils/realBotAccess';

interface Props {
  isCloudSignedIn: boolean;
  onAllowlistChanged?: () => void;
}

export const OwnerRealBotAllowlistCard: React.FC<Props> = ({
  isCloudSignedIn,
  onAllowlistChanged,
}) => {
  const [entries, setEntries] = React.useState<RealBotAllowlistEntry[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [removingEmail, setRemovingEmail] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const [feedback, setFeedback] = React.useState('');

  // Add / Edit form state
  const [email, setEmail] = React.useState('');
  const [label, setLabel] = React.useState('');
  const [mode, setMode] = React.useState<RealBotAllowlistMode>('free');
  const [weeklyBaseUsd, setWeeklyBaseUsd] = React.useState('0');
  const [weeklyBaseUsdt, setWeeklyBaseUsdt] = React.useState('0');
  const [profitSharePct, setProfitSharePct] = React.useState('0');
  const [editingEmail, setEditingEmail] = React.useState<string | null>(null);

  const getBearerHeader = React.useCallback(async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    return token
      ? {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      : { 'Content-Type': 'application/json' };
  }, []);

  const loadAllowlist = React.useCallback(async () => {
    if (!isCloudSignedIn) return;
    setLoading(true);
    setError('');
    try {
      const headers = await getBearerHeader();
      const res = await fetch('/api/real-bot/admin/allowlist', { headers });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        entries?: RealBotAllowlistEntry[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to load allowlist.');
        return;
      }
      setEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      setError('Unable to reach server to load allowlist.');
    } finally {
      setLoading(false);
    }
  }, [getBearerHeader, isCloudSignedIn]);

  React.useEffect(() => {
    void loadAllowlist();
  }, [loadAllowlist]);

  const resetForm = () => {
    setEmail('');
    setLabel('');
    setMode('free');
    setWeeklyBaseUsd('0');
    setWeeklyBaseUsdt('0');
    setProfitSharePct('0');
    setEditingEmail(null);
  };

  const startEdit = (item: RealBotAllowlistEntry) => {
    setEditingEmail(item.email);
    setEmail(item.email);
    setLabel(item.label || '');
    setMode(item.mode);
    setWeeklyBaseUsd(String(item.weeklyBaseUsd));
    setWeeklyBaseUsdt(String(item.weeklyBaseUsdt));
    setProfitSharePct(String(item.profitSharePct));
    setError('');
    setFeedback('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      const headers = await getBearerHeader();
      const res = await fetch('/api/real-bot/admin/allowlist', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email,
          label,
          mode,
          weeklyBaseUsd: mode === 'free' ? 0 : Number(weeklyBaseUsd) || 0,
          weeklyBaseUsdt: mode === 'free' ? 0 : Number(weeklyBaseUsdt) || 0,
          profitSharePct: mode === 'free' ? 0 : Number(profitSharePct) || 0,
          active: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        entry?: RealBotAllowlistEntry;
        entries?: RealBotAllowlistEntry[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to save allowed account.');
        return;
      }
      if (Array.isArray(data.entries)) {
        setEntries(data.entries);
      }
      setFeedback(
        `${data.entry?.email ?? email} saved as ${
          data.entry ? formatAllowlistPlanLabel(data.entry) : mode
        }.`
      );
      resetForm();
      onAllowlistChanged?.();
    } catch {
      setError('Network error saving allowed account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: RealBotAllowlistEntry) => {
    setError('');
    setFeedback('');
    try {
      const headers = await getBearerHeader();
      const res = await fetch('/api/real-bot/admin/allowlist', {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...item, active: !item.active }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        entries?: RealBotAllowlistEntry[];
      };
      if (res.ok && data.ok && Array.isArray(data.entries)) {
        setEntries(data.entries);
        onAllowlistChanged?.();
      }
    } catch {
      setError('Unable to update account status.');
    }
  };

  const handleRemove = async (targetEmail: string) => {
    setRemovingEmail(targetEmail);
    setError('');
    setFeedback('');
    try {
      const headers = await getBearerHeader();
      const res = await fetch(
        `/api/real-bot/admin/allowlist/${encodeURIComponent(targetEmail)}`,
        { method: 'DELETE', headers }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        entries?: RealBotAllowlistEntry[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Unable to remove account.');
        return;
      }
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      if (editingEmail === targetEmail) resetForm();
      setFeedback(`${targetEmail} removed from allowlist.`);
      onAllowlistChanged?.();
    } catch {
      setError('Unable to remove account.');
    } finally {
      setRemovingEmail(null);
    }
  };

  return (
    <section
      data-testid="owner-real-bot-allowlist-card"
      className="bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5" />
            <span>Admin Control · VIP Free &amp; Custom Access</span>
          </p>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Real Bot Allowed Accounts (Free / Optional Fee / Profit Share %)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
            Admin is always <strong>100% Free ($0 · 0% Profit Share)</strong>. Add trusted emails below and keep them completely free, or assign an editable custom weekly fee and profit share %. Everyone else gets the 15-day free period followed by automatic in-app Real Bot promotions.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{APP_ADMIN_EMAIL} · Always Free</span>
        </div>
      </div>

      {/* Add / Edit Allowlisted Account Form */}
      <form onSubmit={handleSave} className="space-y-3.5 p-4 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {editingEmail ? `Editing: ${editingEmail}` : 'Add Allowed Account'}
          </p>
          {editingEmail && (
            <button
              type="button"
              onClick={resetForm}
              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white inline-flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="allowlist-email" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
              User Google Email
            </label>
            <input
              id="allowlist-email"
              data-testid="allowlist-email-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@gmail.com"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="allowlist-label" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
              Label / Note (Optional)
            </label>
            <input
              id="allowlist-label"
              type="text"
              maxLength={80}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="VIP Partner / Family / Early Tester"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0D6E4F]"
            />
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
              Access Plan
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="allowlist-mode-free"
                onClick={() => {
                  setMode('free');
                  setWeeklyBaseUsd('0');
                  setWeeklyBaseUsdt('0');
                  setProfitSharePct('0');
                }}
                className={`h-9 rounded-lg border text-[11px] font-bold transition-colors ${
                  mode === 'free'
                    ? 'border-[#0D6E4F] bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-600 dark:text-slate-300'
                }`}
              >
                100% Free
              </button>
              <button
                type="button"
                data-testid="allowlist-mode-custom"
                onClick={() => setMode('custom')}
                className={`h-9 rounded-lg border text-[11px] font-bold transition-colors ${
                  mode === 'custom'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-600 dark:text-slate-300'
                }`}
              >
                Custom Fee / %
              </button>
            </div>
          </div>
        </div>

        {mode === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="space-y-1">
              <label htmlFor="allowlist-usd" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                Optional Weekly Fee ($ USD)
              </label>
              <input
                id="allowlist-usd"
                data-testid="allowlist-usd-input"
                type="number"
                min={0}
                max={500}
                step="0.5"
                value={weeklyBaseUsd}
                onChange={(e) => {
                  setWeeklyBaseUsd(e.target.value);
                  setWeeklyBaseUsdt(e.target.value);
                }}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-mono-num font-bold text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="allowlist-usdt" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                Optional Weekly Fee (USDT)
              </label>
              <input
                id="allowlist-usdt"
                type="number"
                min={0}
                max={500}
                step="0.5"
                value={weeklyBaseUsdt}
                onChange={(e) => setWeeklyBaseUsdt(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-mono-num font-bold text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="allowlist-pct" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                Optional Profit Share % (0–50%)
              </label>
              <input
                id="allowlist-pct"
                data-testid="allowlist-pct-input"
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={profitSharePct}
                onChange={(e) => setProfitSharePct(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-xs font-mono-num font-bold text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="submit"
            disabled={saving || !isCloudSignedIn}
            data-testid="allowlist-save-btn"
            className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{editingEmail ? 'Update Account Access' : 'Save Allowed Account'}</span>
          </button>

          {!isCloudSignedIn && (
            <span className="text-[11px] text-amber-600 dark:text-amber-400">
              Sign in as Admin to save changes.
            </span>
          )}
        </div>
      </form>

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
      {feedback && (
        <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{feedback}</span>
        </p>
      )}

      {/* Allowed Accounts List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#0D6E4F]" />
            <span>Allowed Accounts ({entries.length})</span>
          </h3>
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
        </div>

        {entries.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
            No extra accounts allowlisted yet. Only Admin ({APP_ADMIN_EMAIL}) has permanent free access right now.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {entries.map((item) => (
              <div
                key={item.email}
                data-testid={`allowlist-row-${item.email}`}
                className="p-3 sm:px-4 bg-white dark:bg-[#0B1222] flex flex-wrap items-center justify-between gap-2.5 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white break-all">
                      {item.email}
                    </span>
                    {item.label && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        · {item.label}
                      </span>
                    )}
                    {!item.active && (
                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase">
                        Paused
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono-num text-emerald-700 dark:text-emerald-400 font-semibold">
                    {formatAllowlistPlanLabel(item)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(item)}
                    className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {item.active ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`Edit ${item.email}`}
                    className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                  <button
                    type="button"
                    disabled={removingEmail === item.email}
                    onClick={() => void handleRemove(item.email)}
                    aria-label={`Remove ${item.email}`}
                    className="h-7 px-2 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-50"
                  >
                    {removingEmail === item.email ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
