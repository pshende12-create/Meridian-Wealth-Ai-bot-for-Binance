import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Download,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  buildManagedUserStatementCsv,
  type ManagedBillingMode,
  type ManagedBinanceAccountPublicSummary,
  type ManagedOpenPosition,
  type ManagedTradeLogEntry,
} from '../utils/managedBinanceAccounts';
import type { RealBotFuelLedgerAccount } from '../utils/serverFuelLedger';
import type { VaultBinanceEnv } from '../utils/userApiKeyVault';

interface Props {
  isCloudSignedIn: boolean;
  onChanged?: () => void;
}

type UserTab = 'trades' | 'statement' | 'settings';

interface StatementPayload {
  ok?: boolean;
  account?: ManagedBinanceAccountPublicSummary;
  trades?: ManagedTradeLogEntry[];
  openPositions?: ManagedOpenPosition[];
  fuelLedger?: RealBotFuelLedgerAccount;
  error?: string;
}

function fmtSigned(v: number, digits = 2): string {
  const safe = Number.isFinite(v) ? v : 0;
  return `${safe > 0 ? '+' : safe < 0 ? '-' : ''}$${Math.abs(safe).toFixed(digits)}`;
}

export const OwnerManagedBinanceAccountsCard: React.FC<Props> = ({
  isCloudSignedIn,
  onChanged,
}) => {
  const [accounts, setAccounts] = React.useState<ManagedBinanceAccountPublicSummary[]>([]);
  const [persistentKeyOk, setPersistentKeyOk] = React.useState<boolean>(true);
  const [loading, setLoading] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<UserTab>('trades');

  const [statementLoading, setStatementLoading] = React.useState(false);
  const [selectedTrades, setSelectedTrades] = React.useState<ManagedTradeLogEntry[]>([]);
  const [selectedOpenPos, setSelectedOpenPos] = React.useState<ManagedOpenPosition[]>([]);
  const [selectedLedger, setSelectedLedger] = React.useState<RealBotFuelLedgerAccount | null>(null);

  const [showAddForm, setShowAddForm] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [showFuelBox, setShowFuelBox] = React.useState(false);
  const [creditAmount, setCreditAmount] = React.useState('25');
  const [error, setError] = React.useState('');
  const [feedback, setFeedback] = React.useState('');

  // Add form state (apiKey & apiSecret wiped immediately after save)
  const [label, setLabel] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [env, setEnv] = React.useState<VaultBinanceEnv>('live_global');
  const [apiKey, setApiKey] = React.useState('');
  const [apiSecret, setApiSecret] = React.useState('');
  const [spotEnabled, setSpotEnabled] = React.useState(true);
  const [futuresEnabled, setFuturesEnabled] = React.useState(true);
  const [autoTradeEnabled, setAutoTradeEnabled] = React.useState(false);
  const [spotOrderUsdt, setSpotOrderUsdt] = React.useState('15');
  const [futuresMarginUsdt, setFuturesMarginUsdt] = React.useState('10');
  const [futuresLeverage, setFuturesLeverage] = React.useState('3');
  const [tpPct, setTpPct] = React.useState('2.2');
  const [slPct, setSlPct] = React.useState('1.5');
  const [maxOpenPositions, setMaxOpenPositions] = React.useState('2');
  const [pairsText, setPairsText] = React.useState('BTCUSDT,ETHUSDT,SOLUSDT,BNBUSDT');
  const [billingMode, setBillingMode] = React.useState<ManagedBillingMode>('standard_plan');
  const [includeFreeTrial, setIncludeFreeTrial] = React.useState(true);
  const [customWeeklyBaseUsdt, setCustomWeeklyBaseUsdt] = React.useState('4');
  const [customProfitFuelRatePct, setCustomProfitFuelRatePct] = React.useState('10');
  const [customMinFuelBalanceUsdt, setCustomMinFuelBalanceUsdt] = React.useState('2');

  // Selected user Settings editor state
  const [editLabel, setEditLabel] = React.useState('');
  const [editEmail, setEditEmail] = React.useState('');
  const [editBillingMode, setEditBillingMode] = React.useState<ManagedBillingMode>('standard_plan');
  const [editIncludeFreeTrial, setEditIncludeFreeTrial] = React.useState(true);
  const [editWeeklyFee, setEditWeeklyFee] = React.useState('4');
  const [editProfitPct, setEditProfitPct] = React.useState('10');
  const [editMinFuel, setEditMinFuel] = React.useState('2');
  const [editSpotOrder, setEditSpotOrder] = React.useState('15');
  const [editFutMargin, setEditFutMargin] = React.useState('10');
  const [editFutLev, setEditFutLev] = React.useState('3');
  const [editSpotEnabled, setEditSpotEnabled] = React.useState(true);
  const [editFutEnabled, setEditFutEnabled] = React.useState(false);
  const [editTpPct, setEditTpPct] = React.useState('2.2');
  const [editSlPct, setEditSlPct] = React.useState('1.5');
  const [editMaxOpen, setEditMaxOpen] = React.useState('2');
  const [editPairsText, setEditPairsText] = React.useState('BTCUSDT,ETHUSDT,SOLUSDT,BNBUSDT');

  const getHeaders = React.useCallback(async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    return token
      ? {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      : { 'Content-Type': 'application/json' };
  }, []);

  const populateEditor = React.useCallback((acc: ManagedBinanceAccountPublicSummary) => {
    setEditLabel(acc.label);
    setEditEmail(acc.email);
    setEditBillingMode(acc.billing.billingMode);
    setEditIncludeFreeTrial(acc.billing.includeFreeTrial !== false);
    setEditWeeklyFee(String(acc.billing.weeklyBaseUsdt));
    setEditProfitPct(String(acc.billing.profitFuelRatePct));
    setEditMinFuel(String(acc.billing.minFuelBalanceUsdt));
    setEditSpotOrder(String(acc.spotOrderUsdt));
    setEditFutMargin(String(acc.futuresMarginUsdt));
    setEditFutLev(String(acc.futuresLeverage));
    setEditSpotEnabled(acc.spotEnabled);
    setEditFutEnabled(acc.futuresEnabled);
    setEditTpPct(String(acc.tpPct));
    setEditSlPct(String(acc.slPct));
    setEditMaxOpen(String(acc.maxOpenPositions));
    setEditPairsText(acc.pairs.join(','));
  }, []);

  const loadStatement = React.useCallback(
    async (accountId: string) => {
      if (!isCloudSignedIn) return;
      setStatementLoading(true);
      try {
        const headers = await getHeaders();
        const res = await fetch(
          `/api/real-bot/admin/managed-accounts/${encodeURIComponent(accountId)}/statement`,
          { headers }
        );
        const data = (await res.json().catch(() => ({}))) as StatementPayload;
        if (!res.ok || !data.ok) {
          setError(data.error || 'Could not load user statement.');
          return;
        }
        setSelectedTrades(Array.isArray(data.trades) ? data.trades : []);
        setSelectedOpenPos(Array.isArray(data.openPositions) ? data.openPositions : []);
        setSelectedLedger(data.fuelLedger ?? null);
        if (data.account) {
          setAccounts((prev) => prev.map((a) => (a.id === data.account!.id ? data.account! : a)));
          populateEditor(data.account);
        }
      } catch {
        setError('Unable to reach server for user statement.');
      } finally {
        setStatementLoading(false);
      }
    },
    [getHeaders, isCloudSignedIn, populateEditor]
  );

  const loadAccounts = React.useCallback(async () => {
    if (!isCloudSignedIn) return;
    setLoading(true);
    setError('');
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/real-bot/admin/managed-accounts', { headers });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        persistentMasterKeyConfigured?: boolean;
        accounts?: ManagedBinanceAccountPublicSummary[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not load managed Binance accounts.');
        return;
      }
      const list = Array.isArray(data.accounts) ? data.accounts : [];
      setPersistentKeyOk(Boolean(data.persistentMasterKeyConfigured));
      setAccounts(list);
      setSelectedId((prev) => {
        if (prev && list.some((a) => a.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch {
      setError('Unable to reach server for managed Binance accounts.');
    } finally {
      setLoading(false);
    }
  }, [getHeaders, isCloudSignedIn]);

  React.useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  React.useEffect(() => {
    if (!selectedId) {
      setSelectedTrades([]);
      setSelectedOpenPos([]);
      setSelectedLedger(null);
      return;
    }
    const found = accounts.find((a) => a.id === selectedId);
    if (found) populateEditor(found);
    setConfirmDeleteId(null);
    setShowFuelBox(false);
    void loadStatement(selectedId);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredAccounts = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) => a.label.toLowerCase().includes(q) || a.email.toLowerCase().includes(q)
    );
  }, [accounts, searchTerm]);

  const selectedAccount = React.useMemo(
    () => accounts.find((a) => a.id === selectedId) ?? null,
    [accounts, selectedId]
  );

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCloudSignedIn) {
      setError('Sign in with your Admin Google account first.');
      return;
    }
    setSubmitting(true);
    setError('');
    setFeedback('');
    try {
      const headers = await getHeaders();
      const pairs = pairsText
        .split(',')
        .map((p) => p.trim().toUpperCase())
        .filter(Boolean);
      const res = await fetch('/api/real-bot/admin/managed-accounts', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          label: label.trim(),
          email: email.trim(),
          env,
          apiKey: apiKey.trim(),
          apiSecret: apiSecret.trim(),
          spotEnabled,
          futuresEnabled,
          autoTradeEnabled,
          spotOrderUsdt: Number(spotOrderUsdt),
          futuresMarginUsdt: Number(futuresMarginUsdt),
          futuresLeverage: Number(futuresLeverage),
          tpPct: Number(tpPct),
          slPct: Number(slPct),
          maxOpenPositions: Number(maxOpenPositions),
          pairs,
          billingMode,
          includeFreeTrial,
          customWeeklyBaseUsdt: Number(customWeeklyBaseUsdt),
          customProfitFuelRatePct: Number(customProfitFuelRatePct),
          customMinFuelBalanceUsdt: Number(customMinFuelBalanceUsdt),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        account?: ManagedBinanceAccountPublicSummary;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not add managed Binance account.');
        return;
      }
      setApiKey('');
      setApiSecret('');
      setLabel('');
      setEmail('');
      setShowAddForm(false);
      setFeedback(
        data.message || 'Binance account verified (Zero-Withdrawal Guard PASSED) and encrypted.'
      );
      await loadAccounts();
      if (data.account?.id) {
        setSelectedId(data.account.id);
        setActiveTab('trades');
      }
      onChanged?.();
    } catch {
      setError('Unable to reach server to verify and save API key.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAuto = async (acc: ManagedBinanceAccountPublicSummary) => {
    setBusyId(acc.id);
    setError('');
    setFeedback('');
    try {
      const headers = await getHeaders();
      const res = await fetch(`/api/real-bot/admin/managed-accounts/${encodeURIComponent(acc.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ autoTradeEnabled: !acc.autoTradeEnabled }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not update 24h runner state.');
        return;
      }
      setFeedback(`${acc.label}: 24h Real Bot ${!acc.autoTradeEnabled ? 'STARTED' : 'PAUSED'}.`);
      await loadStatement(acc.id);
    } catch {
      setError('Network error updating account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefresh = async (acc: ManagedBinanceAccountPublicSummary) => {
    setBusyId(acc.id);
    setError('');
    setFeedback('');
    try {
      const headers = await getHeaders();
      const res = await fetch(
        `/api/real-bot/admin/managed-accounts/${encodeURIComponent(acc.id)}/refresh`,
        { method: 'POST', headers }
      );
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Balance refresh failed.');
        return;
      }
      setFeedback(`${acc.label}: Binance permissions & live balances refreshed.`);
      await loadStatement(acc.id);
    } catch {
      setError('Network error refreshing balances.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRunTickNow = async (acc: ManagedBinanceAccountPublicSummary) => {
    setBusyId(acc.id);
    setError('');
    setFeedback('');
    try {
      const headers = await getHeaders();
      const res = await fetch(
        `/api/real-bot/admin/managed-accounts/${encodeURIComponent(acc.id)}/tick`,
        { method: 'POST', headers }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        status?: string;
        error?: string;
      };
      if (!res.ok && !data.status) {
        setError(data.error || 'Tick execution failed.');
        return;
      }
      setFeedback(`${acc.label}: ${data.status || 'Tick completed'}`);
      await loadStatement(acc.id);
    } catch {
      setError('Network error running account tick.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    setBusyId(selectedAccount.id);
    setError('');
    setFeedback('');
    try {
      const headers = await getHeaders();
      const pairs = editPairsText
        .split(',')
        .map((p) => p.trim().toUpperCase())
        .filter(Boolean);
      const res = await fetch(
        `/api/real-bot/admin/managed-accounts/${encodeURIComponent(selectedAccount.id)}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            label: editLabel.trim(),
            email: editEmail.trim(),
            spotEnabled: editSpotEnabled,
            futuresEnabled: editFutEnabled,
            spotOrderUsdt: Number(editSpotOrder),
            futuresMarginUsdt: Number(editFutMargin),
            futuresLeverage: Number(editFutLev),
            tpPct: Number(editTpPct),
            slPct: Number(editSlPct),
            maxOpenPositions: Number(editMaxOpen),
            pairs,
            billingMode: editBillingMode,
            includeFreeTrial: editIncludeFreeTrial,
            customWeeklyBaseUsdt: Number(editWeeklyFee),
            customProfitFuelRatePct: Number(editProfitPct),
            customMinFuelBalanceUsdt: Number(editMinFuel),
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not save user settings.');
        return;
      }
      setFeedback(`${editLabel.trim() || selectedAccount.label}: Name, plan charges & trading settings saved.`);
      await loadStatement(selectedAccount.id);
      onChanged?.();
    } catch {
      setError('Network error saving settings.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreditFuel = async () => {
    if (!selectedAccount) return;
    const amt = Number(creditAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter a valid USDT amount to credit.');
      return;
    }
    setBusyId(selectedAccount.id);
    setError('');
    setFeedback('');
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/real-bot/admin/fuel-adjust', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: selectedAccount.email,
          amountUsdt: amt,
          note: `Admin Fuel top-up (${selectedAccount.label})`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        fuelBalanceUsdt?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not credit Fuel Wallet.');
        return;
      }
      setShowFuelBox(false);
      setFeedback(
        `Credited ${amt.toFixed(2)} USDT Fuel to ${selectedAccount.label}. Balance: ${(data.fuelBalanceUsdt ?? 0).toFixed(2)} USDT.`
      );
      await loadStatement(selectedAccount.id);
      onChanged?.();
    } catch {
      setError('Network error crediting Fuel Wallet.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (acc: ManagedBinanceAccountPublicSummary) => {
    setBusyId(acc.id);
    setError('');
    setFeedback('');
    try {
      const headers = await getHeaders();
      const res = await fetch(`/api/real-bot/admin/managed-accounts/${encodeURIComponent(acc.id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not remove managed account.');
        return;
      }
      setConfirmDeleteId(null);
      setFeedback(`${acc.label} removed and encrypted API secret wiped.`);
      await loadAccounts();
      onChanged?.();
    } catch {
      setError('Network error deleting account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadStatementCsv = () => {
    if (!selectedAccount) return;
    const csv = buildManagedUserStatementCsv({
      accountName: selectedAccount.label,
      email: selectedAccount.email,
      trades: selectedTrades,
      fuelEntries: selectedLedger?.entries ?? [],
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = selectedAccount.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'user';
    link.href = url;
    link.download = `statement-${safeName}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setFeedback(`Downloaded CSV statement for ${selectedAccount.label}.`);
  };

  return (
    <section
      data-testid="owner-managed-binance-card"
      className="rounded-2xl border border-emerald-500/35 bg-white dark:bg-[#0D1629] p-4 sm:p-5 space-y-4 shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
            <Users className="w-4 h-4" />
            <span>MULTI-USER REAL BOT CONSOLE · 24H SPOT &amp; FUTURES</span>
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            Managed Binance Users (Name Selector, Live Trades, Statement &amp; Admin Controls)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Select any user&apos;s name below to view their live Spot &amp; Futures trades, full profit/fuel statement (CSV export), editable name, plan charges, and 24h bot controls.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              void loadAccounts();
              if (selectedId) void loadStatement(selectedId);
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091220] hover:border-emerald-500/50 text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || statementLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            data-testid="managed-add-toggle-btn"
            onClick={() => setShowAddForm((v) => !v)}
            className="h-9 px-3 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddForm ? 'Close Form' : 'Add Binance User'}</span>
          </button>
        </div>
      </div>

      {!persistentKeyOk && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Preview mode: Set <span className="font-mono">VAULT_MASTER_KEY</span> in Settings → Secrets so encrypted API keys persist across server restarts.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Add User Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddAccount(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#091220] p-4 space-y-3"
        >
          <div className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
            <span>Connect &amp; Verify User&apos;s Binance API (Withdrawals Must Be Disabled)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>User Name (Display Label)</span>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs text-slate-900 dark:text-white"
              />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>User Email (Links Plan &amp; Fuel)</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@gmail.com"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs text-slate-900 dark:text-white"
              />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>Binance Environment</span>
              <select
                value={env}
                onChange={(e) => setEnv(e.target.value as VaultBinanceEnv)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs text-slate-900 dark:text-white"
              >
                <option value="live_global">Binance Global (Spot + Futures)</option>
                <option value="live_us">Binance US (Spot only)</option>
                <option value="testnet">Binance Testnet (Spot testing)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>Binance API Key</span>
              <input
                type="text"
                required
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste Binance API Key"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono text-slate-900 dark:text-white"
              />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>Binance API Secret</span>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                placeholder="Paste Binance API Secret (encrypted AES-256-GCM)"
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>Spot Order ($)</span>
              <input type="number" min={10} max={5000} value={spotOrderUsdt} onChange={(e) => setSpotOrderUsdt(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>Fut Margin ($)</span>
              <input type="number" min={5} max={2000} value={futuresMarginUsdt} onChange={(e) => setFuturesMarginUsdt(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>Leverage (x)</span>
              <input type="number" min={1} max={10} value={futuresLeverage} onChange={(e) => setFuturesLeverage(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>TP %</span>
              <input type="number" min={0.4} max={35} step="0.1" value={tpPct} onChange={(e) => setTpPct(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>SL %</span>
              <input type="number" min={0.4} max={20} step="0.1" value={slPct} onChange={(e) => setSlPct(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
            </label>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
              <span>Max Open</span>
              <input type="number" min={1} max={6} value={maxOpenPositions} onChange={(e) => setMaxOpenPositions(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
            </label>
          </div>

          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
            <span>Allowed Pairs (comma-separated)</span>
            <input type="text" value={pairsText} onChange={(e) => setPairsText(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono" />
          </label>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2.5">
            <div className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
              Plan &amp; Charges
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button type="button" onClick={() => setBillingMode('free')} className={`h-9 rounded-lg border text-xs font-bold ${billingMode === 'free' ? 'bg-emerald-600/20 border-emerald-500 text-emerald-700 dark:text-emerald-200' : 'bg-white dark:bg-[#0D1629] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
                Free ($0/wk · 0% Fuel)
              </button>
              <button type="button" onClick={() => setBillingMode('standard_plan')} className={`h-9 rounded-lg border text-xs font-bold ${billingMode === 'standard_plan' ? 'bg-sky-600/20 border-sky-500 text-sky-700 dark:text-sky-200' : 'bg-white dark:bg-[#0D1629] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
                Standard Plan (15d · $4 · 10%)
              </button>
              <button type="button" onClick={() => setBillingMode('custom')} className={`h-9 rounded-lg border text-xs font-bold ${billingMode === 'custom' ? 'bg-amber-600/20 border-amber-500 text-amber-800 dark:text-amber-200' : 'bg-white dark:bg-[#0D1629] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
                Custom Gas &amp; Fee
              </button>
            </div>
            {billingMode !== 'free' && (
              <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeFreeTrial}
                  onChange={(e) => setIncludeFreeTrial(e.target.checked)}
                />
                <span>Give 15-Day Free Trial first (then apply selected plan automatically)</span>
              </label>
            )}
            {billingMode === 'custom' && (
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[10px] font-semibold space-y-1">
                  <span>Weekly Fee (USDT)</span>
                  <input type="number" min={0} max={500} step="0.5" value={customWeeklyBaseUsdt} onChange={(e) => setCustomWeeklyBaseUsdt(e.target.value)} className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                </label>
                <label className="text-[10px] font-semibold space-y-1">
                  <span>Profit Fuel %</span>
                  <input type="number" min={0} max={50} step="0.5" value={customProfitFuelRatePct} onChange={(e) => setCustomProfitFuelRatePct(e.target.value)} className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                </label>
                <label className="text-[10px] font-semibold space-y-1">
                  <span>Min Fuel ($)</span>
                  <input type="number" min={0} max={200} step="0.5" value={customMinFuelBalanceUsdt} onChange={(e) => setCustomMinFuelBalanceUsdt(e.target.value)} className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                </label>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={spotEnabled} onChange={(e) => setSpotEnabled(e.target.checked)} />
              <span>Real Spot Bot</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={futuresEnabled} onChange={(e) => setFuturesEnabled(e.target.checked)} />
              <span>Real Futures Bot</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={autoTradeEnabled} onChange={(e) => setAutoTradeEnabled(e.target.checked)} />
              <span>Start 24h Auto-Trade Immediately</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="managed-submit-btn"
            className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{submitting ? 'Verifying with Binance...' : 'Verify, Encrypt & Add User'}</span>
          </button>
        </form>
      )}

      {/* User Name Selector Roster */}
      {accounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
          No managed Binance user accounts added yet. Click <strong>Add Binance User</strong> above to assign a user name, link their Binance API key, and manage their 24h Real Bot, statements, and charges.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Select User ({accounts.length})
              </div>
              {accounts.length > 2 && (
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search name or email..."
                    className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091220] text-xs"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {filteredAccounts.map((acc) => {
                const isSelected = acc.id === selectedId;
                const netProfit = acc.realizedSpotProfitUsdt + acc.realizedFuturesProfitUsdt;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    data-testid={`managed-user-select-${acc.id}`}
                    onClick={() => setSelectedId(acc.id)}
                    className={`px-3 py-2 rounded-xl border text-left transition flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-emerald-600/15 border-emerald-500 text-slate-900 dark:text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-[#091220] border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:border-emerald-500/40'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        !acc.canDeployNewRealTrades
                          ? 'bg-rose-500'
                          : acc.autoTradeEnabled
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate max-w-[160px]">{acc.label}</div>
                      <div className="text-[10px] font-mono-num text-slate-500 dark:text-slate-400">
                        {fmtSigned(netProfit)} · Fuel ${acc.fuelBalanceUsdt.toFixed(2)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dedicated Selected User Console */}
          {selectedAccount && (
            <div
              data-testid="managed-selected-user-console"
              className="rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-slate-50/70 dark:bg-[#091220] p-4 space-y-4"
            >
              {/* Selected User Header + Quick Admin Controls */}
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {selectedAccount.label}
                    </h4>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${
                        selectedAccount.autoTradeEnabled
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200 dark:bg-slate-800 border-slate-400/30 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {selectedAccount.autoTradeEnabled ? '24H ACTIVE' : 'PAUSED'}
                    </span>
                    {!selectedAccount.canDeployNewRealTrades && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded border bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300">
                        FUEL LOW
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {selectedAccount.apiKeyMasked}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>{selectedAccount.email}</span>
                    <span>Env: {selectedAccount.env}</span>
                    <span>Plan: <strong>{selectedAccount.billing.planLabel}</strong></span>
                    {selectedAccount.billing.inFreeTrial && selectedAccount.billing.trialEndsAtIso && (
                      <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                        Trial ends: {selectedAccount.billing.trialEndsAtIso.slice(0, 10)}
                      </span>
                    )}
                    <span>Status: <strong>{selectedAccount.lastTickStatus}</strong></span>
                  </div>
                  {selectedAccount.lastError && (
                    <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                      {selectedAccount.lastError}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === selectedAccount.id}
                    onClick={() => void handleToggleAuto(selectedAccount)}
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border disabled:opacity-50 ${
                      selectedAccount.autoTradeEnabled
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300'
                        : 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500'
                    }`}
                  >
                    {selectedAccount.autoTradeEnabled ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{selectedAccount.autoTradeEnabled ? 'Pause 24h' : 'Start 24h'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedAccount.id}
                    onClick={() => void handleRunTickNow(selectedAccount)}
                    className="h-8 px-2.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-[11px] font-bold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Run Tick</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedAccount.id}
                    onClick={() => void handleRefresh(selectedAccount)}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${busyId === selectedAccount.id ? 'animate-spin' : ''}`} />
                    <span>Balance</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFuelBox((v) => !v)}
                    className="h-8 px-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[11px] font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1"
                  >
                    <Coins className="w-3 h-3" />
                    <span>+Fuel</span>
                  </button>
                  {confirmDeleteId === selectedAccount.id ? (
                    <button
                      type="button"
                      disabled={busyId === selectedAccount.id}
                      onClick={() => void handleDelete(selectedAccount)}
                      className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold"
                    >
                      Confirm Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedAccount.id)}
                      className="h-8 px-2 rounded-lg border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center"
                      aria-label="Remove user"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {showFuelBox && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
                  <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    Credit USDT Fuel to {selectedAccount.label}:
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    className="w-24 h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num"
                  />
                  <button
                    type="button"
                    disabled={busyId === selectedAccount.id}
                    onClick={() => void handleCreditFuel()}
                    className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
                  >
                    Add Fuel
                  </button>
                </div>
              )}

              {/* KPI Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono-num text-[11px]">
                <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] font-sans text-slate-500">Spot Free USDT</div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {selectedAccount.cachedSpotUsdt === null ? '—' : `$${selectedAccount.cachedSpotUsdt.toFixed(2)}`}
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] font-sans text-slate-500">Futures Free USDT</div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {selectedAccount.cachedFuturesUsdt === null ? '—' : `$${selectedAccount.cachedFuturesUsdt.toFixed(2)}`}
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] font-sans text-slate-500">Fuel Wallet</div>
                  <div className="text-sm font-extrabold text-amber-700 dark:text-amber-300">
                    ${selectedAccount.fuelBalanceUsdt.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] font-sans text-slate-500">Realized Profit</div>
                  <div
                    className={`text-sm font-extrabold ${
                      selectedAccount.realizedSpotProfitUsdt + selectedAccount.realizedFuturesProfitUsdt >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {fmtSigned(selectedAccount.realizedSpotProfitUsdt + selectedAccount.realizedFuturesProfitUsdt)}
                  </div>
                </div>
                <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] font-sans text-slate-500">Commission Earned</div>
                  <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                    ${(selectedAccount.totalProfitFuelDeductedUsdt + selectedAccount.totalBaseFeesDeductedUsdt).toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Console Sub-Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  data-testid="managed-tab-trades"
                  onClick={() => setActiveTab('trades')}
                  className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                    activeTab === 'trades'
                      ? 'bg-[#0D6E4F] text-white'
                      : 'bg-white dark:bg-[#0D1629] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Live Trades ({selectedOpenPos.length} Open · {selectedTrades.length} Closed)</span>
                </button>
                <button
                  type="button"
                  data-testid="managed-tab-statement"
                  onClick={() => setActiveTab('statement')}
                  className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                    activeTab === 'statement'
                      ? 'bg-[#0D6E4F] text-white'
                      : 'bg-white dark:bg-[#0D1629] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Full Statement &amp; Fuel Ledger ({selectedLedger?.entries.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  data-testid="managed-tab-settings"
                  onClick={() => setActiveTab('settings')}
                  className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                    activeTab === 'settings'
                      ? 'bg-[#0D6E4F] text-white'
                      : 'bg-white dark:bg-[#0D1629] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Name, Plan &amp; Settings</span>
                </button>
              </div>

              {/* Tab 1: Live Real Bot Trades */}
              {activeTab === 'trades' && (
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 mb-1.5">
                      Active Open Positions ({selectedOpenPos.length}/{selectedAccount.maxOpenPositions})
                    </div>
                    {selectedOpenPos.length === 0 ? (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1629] p-3 text-xs text-slate-500">
                        No open positions right now for {selectedAccount.label}.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1629]">
                        <table className="w-full text-[11px] font-mono-num">
                          <thead className="bg-slate-100 dark:bg-slate-900/70 text-[10px] font-sans uppercase text-slate-500">
                            <tr>
                              <th className="py-2 px-2.5 text-left">Market / Pair</th>
                              <th className="py-2 px-2 text-left">Side</th>
                              <th className="py-2 px-2 text-right">Entry → Live</th>
                              <th className="py-2 px-2 text-right">TP / SL</th>
                              <th className="py-2 px-2.5 text-right">Unrealized P&amp;L</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {selectedOpenPos.map((p) => (
                              <tr key={p.id}>
                                <td className="py-2 px-2.5 font-bold text-slate-900 dark:text-white">
                                  {p.market.toUpperCase()} · {p.symbol}
                                </td>
                                <td className="py-2 px-2">
                                  {p.side} {p.leverage > 1 ? `${p.leverage}x` : 'Spot'}
                                </td>
                                <td className="py-2 px-2 text-right">
                                  ${p.entryPrice} → ${p.lastPrice}
                                </td>
                                <td className="py-2 px-2 text-right text-slate-500">
                                  +{p.tpPct}% / -{p.slPct}%
                                </td>
                                <td className={`py-2 px-2.5 text-right font-extrabold ${p.unrealizedPnlUsdt >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                                  {fmtSigned(p.unrealizedPnlUsdt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 mb-1.5">
                      Closed Real Bot Trades ({selectedTrades.length})
                    </div>
                    {selectedTrades.length === 0 ? (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1629] p-3 text-xs text-slate-500">
                        No closed trades recorded yet for {selectedAccount.label}.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1629]">
                        <table className="w-full text-[11px] font-mono-num">
                          <thead className="bg-slate-100 dark:bg-slate-900/70 text-[10px] font-sans uppercase text-slate-500">
                            <tr>
                              <th className="py-2 px-2.5 text-left">Closed</th>
                              <th className="py-2 px-2 text-left">Pair / Side</th>
                              <th className="py-2 px-2 text-right">Entry → Exit</th>
                              <th className="py-2 px-2 text-right">Net P&amp;L</th>
                              <th className="py-2 px-2 text-right">Fuel Fee</th>
                              <th className="py-2 px-2.5 text-left">Reason</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {selectedTrades.map((t) => (
                              <tr key={t.id}>
                                <td className="py-2 px-2.5 text-slate-500 whitespace-nowrap">
                                  {t.closedAtIso.slice(0, 16).replace('T', ' ')}
                                </td>
                                <td className="py-2 px-2 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                  {t.market.toUpperCase()} {t.symbol} · {t.side}{t.leverage > 1 ? ` ${t.leverage}x` : ''}
                                </td>
                                <td className="py-2 px-2 text-right whitespace-nowrap">
                                  ${t.entryPrice} → ${t.exitPrice}
                                </td>
                                <td className={`py-2 px-2 text-right font-extrabold whitespace-nowrap ${t.netPnlUsdt >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                                  {fmtSigned(t.netPnlUsdt)}
                                </td>
                                <td className="py-2 px-2 text-right text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                  {t.fuelDeductedUsdt > 0 ? `-$${t.fuelDeductedUsdt.toFixed(2)}` : '$0.00'}
                                </td>
                                <td className="py-2 px-2.5 font-sans text-slate-500 max-w-[200px] truncate">
                                  {t.reason}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 2: Full Statement & Fuel Ledger */}
              {activeTab === 'statement' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-slate-800 dark:text-white">
                      {selectedAccount.label} — Complete Profit &amp; Fuel Audit Statement
                    </div>
                    <button
                      type="button"
                      data-testid="managed-download-statement-csv"
                      onClick={handleDownloadStatementCsv}
                      className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV Statement</span>
                    </button>
                  </div>

                  {selectedLedger && (
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 font-mono-num text-[11px]">
                      <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2">
                        <div className="text-[10px] font-sans text-slate-500">Total Credited</div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">${selectedLedger.totalCreditedUsdt.toFixed(2)}</div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2">
                        <div className="text-[10px] font-sans text-slate-500">Weekly Fees</div>
                        <div className="font-bold">${selectedLedger.totalBaseFeesDeductedUsdt.toFixed(2)}</div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2">
                        <div className="text-[10px] font-sans text-slate-500">Profit Fuel %</div>
                        <div className="font-bold text-amber-700 dark:text-amber-300">${selectedLedger.totalProfitFuelDeductedUsdt.toFixed(2)}</div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2">
                        <div className="text-[10px] font-sans text-slate-500">Shortfall</div>
                        <div className="font-bold text-rose-600 dark:text-rose-400">${selectedLedger.totalShortfallUsdt.toFixed(2)}</div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2">
                        <div className="text-[10px] font-sans text-slate-500">HWM Profit</div>
                        <div className="font-bold text-sky-700 dark:text-sky-300">${selectedLedger.highWaterMarkProfitUsdt.toFixed(2)}</div>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-[#0D1629] border border-slate-200 dark:border-slate-800 p-2">
                        <div className="text-[10px] font-sans text-slate-500">Next Weekly</div>
                        <div className="font-bold text-slate-600 dark:text-slate-300">
                          {selectedLedger.nextWeeklyChargeAtIso ? selectedLedger.nextWeeklyChargeAtIso.slice(0, 10) : '—'}
                        </div>
                      </div>
                    </div>
                  )}

                  {!selectedLedger || selectedLedger.entries.length === 0 ? (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1629] p-3 text-xs text-slate-500">
                      No fuel ledger transactions recorded yet for {selectedAccount.label}.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1629]">
                      <table className="w-full text-[11px] font-mono-num">
                        <thead className="bg-slate-100 dark:bg-slate-900/70 text-[10px] font-sans uppercase text-slate-500">
                          <tr>
                            <th className="py-2 px-2.5 text-left">Date</th>
                            <th className="py-2 px-2 text-left">Type</th>
                            <th className="py-2 px-2 text-right">Amount</th>
                            <th className="py-2 px-2 text-right">Balance After</th>
                            <th className="py-2 px-2.5 text-left">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {selectedLedger.entries.map((entry) => (
                            <tr key={entry.id}>
                              <td className="py-2 px-2.5 text-slate-500 whitespace-nowrap">
                                {entry.atIso.slice(0, 16).replace('T', ' ')}
                              </td>
                              <td className="py-2 px-2 font-sans font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {entry.type}
                              </td>
                              <td className={`py-2 px-2 text-right font-extrabold whitespace-nowrap ${entry.amountUsdt >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}`}>
                                {fmtSigned(entry.amountUsdt)}
                              </td>
                              <td className="py-2 px-2 text-right whitespace-nowrap">
                                ${entry.balanceAfterUsdt.toFixed(2)}
                              </td>
                              <td className="py-2 px-2.5 font-sans text-slate-600 dark:text-slate-300">
                                {entry.note}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Rename User, Plan Charges & Bot Settings */}
              {activeTab === 'settings' && (
                <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                      <span>User Name (Editable Display Name)</span>
                      <input
                        type="text"
                        required
                        data-testid="managed-edit-name-input"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-bold"
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                      <span>Linked Email (Plan &amp; Fuel Wallet)</span>
                      <input
                        type="email"
                        required
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px] font-semibold">
                    <label className="space-y-1">
                      <span>Billing Mode</span>
                      <select
                        value={editBillingMode}
                        onChange={(e) => setEditBillingMode(e.target.value as ManagedBillingMode)}
                        className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs"
                      >
                        <option value="free">Free ($0 / 0%)</option>
                        <option value="standard_plan">Standard Plan (15d · $4 · 10%)</option>
                        <option value="custom">Custom Gas &amp; Fee</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span>Weekly Fee (USDT)</span>
                      <input type="number" min={0} max={500} step="0.5" disabled={editBillingMode !== 'custom'} value={editWeeklyFee} onChange={(e) => setEditWeeklyFee(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num disabled:opacity-40" />
                    </label>
                    <label className="space-y-1">
                      <span>Profit Fuel %</span>
                      <input type="number" min={0} max={50} step="0.5" disabled={editBillingMode !== 'custom'} value={editProfitPct} onChange={(e) => setEditProfitPct(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num disabled:opacity-40" />
                    </label>
                    <label className="space-y-1">
                      <span>Min Fuel ($)</span>
                      <input type="number" min={0} max={200} step="0.5" disabled={editBillingMode !== 'custom'} value={editMinFuel} onChange={(e) => setEditMinFuel(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num disabled:opacity-40" />
                    </label>
                  </div>

                  {editBillingMode !== 'free' && (
                    <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editIncludeFreeTrial}
                        onChange={(e) => setEditIncludeFreeTrial(e.target.checked)}
                      />
                      <span>Give 15-Day Free Trial first (then apply selected plan automatically)</span>
                    </label>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px] font-semibold">
                    <label className="space-y-1">
                      <span>Spot $</span>
                      <input type="number" min={10} max={5000} value={editSpotOrder} onChange={(e) => setEditSpotOrder(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                    </label>
                    <label className="space-y-1">
                      <span>Fut Margin $</span>
                      <input type="number" min={5} max={2000} value={editFutMargin} onChange={(e) => setEditFutMargin(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                    </label>
                    <label className="space-y-1">
                      <span>Leverage (x)</span>
                      <input type="number" min={1} max={10} value={editFutLev} onChange={(e) => setEditFutLev(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                    </label>
                    <label className="space-y-1">
                      <span>TP %</span>
                      <input type="number" min={0.4} max={35} step="0.1" value={editTpPct} onChange={(e) => setEditTpPct(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                    </label>
                    <label className="space-y-1">
                      <span>SL %</span>
                      <input type="number" min={0.4} max={20} step="0.1" value={editSlPct} onChange={(e) => setEditSlPct(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                    </label>
                    <label className="space-y-1">
                      <span>Max Open</span>
                      <input type="number" min={1} max={6} value={editMaxOpen} onChange={(e) => setEditMaxOpen(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono-num" />
                    </label>
                  </div>

                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                    <span>Allowed Pairs (comma-separated)</span>
                    <input type="text" value={editPairsText} onChange={(e) => setEditPairsText(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1629] text-xs font-mono" />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-4 text-xs font-semibold">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={editSpotEnabled} onChange={(e) => setEditSpotEnabled(e.target.checked)} />
                        <span>Real Spot Bot</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={editFutEnabled} onChange={(e) => setEditFutEnabled(e.target.checked)} />
                        <span>Real Futures Bot</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={busyId === selectedAccount.id}
                      data-testid="managed-save-settings-btn"
                      className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      {busyId === selectedAccount.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>Save User Settings</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
