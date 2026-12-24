import React from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { auth } from '../firebase';
import type { PublicVaultSummary, VaultBinanceEnv } from '../utils/userApiKeyVault';

interface Props {
  userId?: string | null;
  onSignInRequested?: () => void;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Fallback handled cleanly by server response
  }
  return headers;
}

export const MultiUserBinanceVaultCard: React.FC<Props> = ({ userId, onSignInRequested }) => {
  const [summary, setSummary] = React.useState<PublicVaultSummary | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [revoking, setRevoking] = React.useState(false);
  const [apiKey, setApiKey] = React.useState('');
  const [apiSecret, setApiSecret] = React.useState('');
  const [showSecret, setShowSecret] = React.useState(false);
  const [env, setEnv] = React.useState<VaultBinanceEnv>('live_global');
  const [label, setLabel] = React.useState('My Binance Trade-Only Key');
  const [notice, setNotice] = React.useState<{ ok: boolean; text: string } | null>(null);

  const loadVaultStatus = React.useCallback(async () => {
    if (!userId) {
      setSummary(null);
      return;
    }
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/binance-bot/vault/status', { headers });
      if (res.ok) {
        const json = (await res.json()) as PublicVaultSummary;
        setSummary(json);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [userId]);

  React.useEffect(() => {
    void loadVaultStatus();
  }, [loadVaultStatus]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      onSignInRequested?.();
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/binance-bot/vault/connect', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          apiKey: apiKey.trim(),
          apiSecret: apiSecret.trim(),
          env,
          label: label.trim() || 'My Binance Trade-Only Key',
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        summary?: PublicVaultSummary;
        message?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setNotice({
          ok: false,
          text: json.error || 'Could not encrypt and verify Binance API credentials.',
        });
        return;
      }
      if (json.summary) setSummary(json.summary);
      setApiKey('');
      setApiSecret('');
      setNotice({
        ok: true,
        text:
          json.message ||
          'Binance API key verified (Zero-Withdrawal Guard PASSED) and vaulted with AES-256-GCM.',
      });
    } catch {
      setNotice({ ok: false, text: 'Network error while connecting encrypted API vault.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    if (!userId) return;
    setRevoking(true);
    setNotice(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/binance-bot/vault', {
        method: 'DELETE',
        headers,
      });
      if (res.ok) {
        setSummary((prev) => (prev ? { ...prev, connected: false, apiKeyMasked: '' } : null));
        setNotice({ ok: true, text: 'Vaulted Binance API key permanently wiped from server memory.' });
      }
    } catch {
      setNotice({ ok: false, text: 'Failed to wipe vault key. Please retry.' });
    } finally {
      setRevoking(false);
    }
  };

  return (
    <section
      data-testid="multi-user-binance-vault-card"
      className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-slate-900 via-[#0B1426] to-[#081917] p-5 text-slate-100 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <Lock className="w-3.5 h-3.5" />
            Multi-User AES-256-GCM Encrypted Binance API Vault
          </div>
          <h3 className="font-display text-base font-bold text-white mt-0.5">
            Connect Your Personal Trade-Only Binance API Key
          </h3>
          <p className="text-xs text-slate-300 mt-0.5 max-w-2xl">
            Every worldwide user connects their own Binance API key isolated to their verified account UID. Secrets are encrypted server-side with AES-256-GCM, never stored in browser storage, and automatically rejected if Withdrawals are enabled.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-bold text-emerald-300">
          <ShieldCheck className="w-3.5 h-3.5" />
          Zero-Withdrawal Guard ON
        </span>
      </div>

      {!userId ? (
        <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            <strong className="text-white">Google Sign-In required</strong> to bind your encrypted Binance API vault strictly to your verified account ID.
          </div>
          {onSignInRequested && (
            <button
              type="button"
              data-testid="vault-signin-btn"
              onClick={onSignInRequested}
              className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap"
            >
              Sign In to Connect Vault
            </button>
          )}
        </div>
      ) : (
        <>
          {loading && !summary ? (
            <div className="text-xs text-slate-400 inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Checking your encrypted vault status...
            </div>
          ) : summary?.connected ? (
            <div
              data-testid="vault-connected-banner"
              className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{summary.label}</span>
                  <span className="font-mono-num text-slate-200 bg-slate-900/80 px-2 py-0.5 rounded">
                    {summary.apiKeyMasked}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">
                  Cipher: <strong>{summary.encryptionCipher}</strong> · Env:{' '}
                  <strong>{summary.env}</strong> · Withdrawals:{' '}
                  <strong className="text-emerald-300">Blocked</strong> · Spot:{' '}
                  <strong>{summary.spotTradingEnabled ? 'Enabled' : 'Read-Only'}</strong> · Futures:{' '}
                  <strong>{summary.futuresEnabled ? 'Enabled' : 'Off'}</strong>
                </div>
              </div>
              <button
                type="button"
                data-testid="vault-revoke-btn"
                onClick={handleRevoke}
                disabled={revoking}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-xs font-bold"
              >
                {revoking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Revoke &amp; Wipe Key
              </button>
            </div>
          ) : null}

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Binance API Key (Public)
              </label>
              <input
                type="text"
                data-testid="vault-api-key-input"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your Trade-Only Binance API Key"
                autoComplete="off"
                className="w-full h-10 px-3 rounded-xl bg-slate-950/80 border border-slate-700 text-xs font-mono-num text-white placeholder:text-slate-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Binance API Secret (Encrypted Server-Side)
              </label>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  data-testid="vault-api-secret-input"
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="Paste your Binance API Secret"
                  autoComplete="new-password"
                  className="w-full h-10 pl-3 pr-9 rounded-xl bg-slate-950/80 border border-slate-700 text-xs font-mono-num text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((v) => !v)}
                  aria-label={showSecret ? 'Hide secret' : 'Show secret'}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Binance Environment
              </label>
              <select
                data-testid="vault-env-select"
                value={env}
                onChange={(e) => setEnv(e.target.value as VaultBinanceEnv)}
                className="w-full h-10 px-3 rounded-xl bg-slate-950/80 border border-slate-700 text-xs font-semibold text-white"
              >
                <option value="live_global">Binance Global (api.binance.com)</option>
                <option value="live_us">Binance US (api.binance.us)</option>
                <option value="testnet">Binance Spot Testnet (testnet.binance.vision)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Account Label
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={48}
                className="w-full h-10 px-3 rounded-xl bg-slate-950/80 border border-slate-700 text-xs text-white"
              />
            </div>

            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-amber-200/90 inline-flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                Only enable <strong>Reading</strong> + <strong>Spot/Futures Trading</strong> on Binance — NEVER enable Withdrawals.
              </div>
              <button
                type="submit"
                data-testid="vault-connect-submit-btn"
                disabled={saving || !apiKey.trim() || !apiSecret.trim()}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-bold"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                {saving ? 'Verifying & Encrypting...' : 'Verify Zero-Withdrawal & Encrypt Key'}
              </button>
            </div>
          </form>
        </>
      )}

      {notice && (
        <div
          data-testid="vault-notice"
          role="status"
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            notice.ok
              ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/60 border border-rose-500/40 text-rose-200'
          }`}
        >
          {notice.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}
    </section>
  );
};
