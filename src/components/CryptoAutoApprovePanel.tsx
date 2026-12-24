import React from 'react';
import { Check, CheckCircle2, Copy, Loader2, Pencil, RotateCcw, ShieldCheck } from 'lucide-react';
import { auth } from '../firebase';
import { QrCodeSvg } from './QrCodeSvg';

interface Props {
  merchantWallet: string | null;
  network: 'TRC20' | 'BEP20';
  walletSource?: 'admin_override' | 'env' | 'default';
  isAppAdmin?: boolean;
  payerEmail?: string;
  onAutoApproved: (payload: {
    amountUsdt: number;
    txHash: string;
    network: 'TRC20' | 'BEP20';
  }) => void;
  onWalletUpdated?: (payload: {
    usdtMerchantWallet: string;
    usdtNetwork: 'TRC20' | 'BEP20';
    usdtWalletSource: 'admin_override' | 'env' | 'default';
  }) => void;
}

export const CryptoAutoApprovePanel: React.FC<Props> = ({
  merchantWallet,
  network,
  walletSource = 'default',
  isAppAdmin = false,
  payerEmail = '',
  onAutoApproved,
  onWalletUpdated,
}) => {
  const [txHash, setTxHash] = React.useState('');
  const [verifying, setVerifying] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);

  const [editOpen, setEditOpen] = React.useState(false);
  const [draftNetwork, setDraftNetwork] = React.useState<'BEP20' | 'TRC20'>(network);
  const [draftWallet, setDraftWallet] = React.useState(merchantWallet || '');
  const [savingWallet, setSavingWallet] = React.useState(false);
  const [adminFeedback, setAdminFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    setDraftNetwork(network);
    setDraftWallet(merchantWallet || '');
  }, [network, merchantWallet]);

  const handleCopyWallet = async () => {
    if (!merchantWallet) return;
    try {
      await navigator.clipboard.writeText(merchantWallet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = txHash.trim();
    if (!clean) {
      setFeedback({ ok: false, text: `Paste your ${network} USDT Transaction Hash (TxID).` });
      return;
    }
    setVerifying(true);
    setFeedback(null);
    try {
      const idToken = await auth.currentUser?.getIdToken().catch(() => null);
      const headers: Record<string, string> = idToken
        ? {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          }
        : { 'Content-Type': 'application/json' };
      const res = await fetch('/api/binance-bot/billing/verify-usdt-topup', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          txHash: clean,
          network,
          email: payerEmail,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        amountUsdt?: number;
        txHash?: string;
        network?: 'TRC20' | 'BEP20';
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.amountUsdt || !data.txHash) {
        setFeedback({
          ok: false,
          text: data?.error || 'Could not verify transaction on blockchain yet. Please retry.',
        });
        return;
      }

      onAutoApproved({
        amountUsdt: data.amountUsdt,
        txHash: data.txHash,
        network: data.network === 'BEP20' ? 'BEP20' : 'TRC20',
      });
      setTxHash('');
      setFeedback({
        ok: true,
        text: `Auto-Approved! +${data.amountUsdt.toFixed(2)} USDT (${data.network}) verified on-chain and credited to your Fuel Wallet.`,
      });
    } catch {
      setFeedback({
        ok: false,
        text: 'Network error while verifying transaction. Please try again.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const submitAdminWalletUpdate = async (body: Record<string, unknown>) => {
    setSavingWallet(true);
    setAdminFeedback(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setAdminFeedback({ ok: false, text: 'Please sign in as Admin first.' });
        return;
      }
      const res = await fetch('/api/binance-bot/billing/admin/merchant-wallet', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        usdtMerchantWallet?: string;
        usdtNetwork?: 'BEP20' | 'TRC20';
        usdtWalletSource?: 'admin_override' | 'env' | 'default';
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.usdtMerchantWallet || !data.usdtNetwork) {
        setAdminFeedback({
          ok: false,
          text: data?.error || 'Could not update merchant wallet.',
        });
        return;
      }

      onWalletUpdated?.({
        usdtMerchantWallet: data.usdtMerchantWallet,
        usdtNetwork: data.usdtNetwork,
        usdtWalletSource: data.usdtWalletSource || 'admin_override',
      });
      setAdminFeedback({
        ok: true,
        text:
          body.resetToDefault === true
            ? `Reset to default ${data.usdtNetwork} wallet. QR code updated.`
            : `Saved! ${data.usdtNetwork} deposit wallet & live QR code updated.`,
      });
    } catch {
      setAdminFeedback({ ok: false, text: 'Network error while saving wallet.' });
    } finally {
      setSavingWallet(false);
    }
  };

  return (
    <div
      data-testid="crypto-auto-approve-panel"
      className="rounded-xl border border-emerald-500/30 bg-slate-50 dark:bg-[#07111F] p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Real USDT Auto-Approve Top-Up ({network})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            Instant On-Chain Verification
          </span>
          {isAppAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditOpen((prev) => !prev);
                setAdminFeedback(null);
              }}
              data-testid="admin-toggle-wallet-edit"
              className="h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1221] hover:border-emerald-500/60 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-colors"
            >
              <Pencil className="w-3 h-3" />
              <span>Admin: Replace Wallet</span>
            </button>
          )}
        </div>
      </div>

      {isAppAdmin && editOpen && (
        <div
          data-testid="admin-wallet-edit-form"
          className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300">
            <span className="font-semibold">
              Replace Owner Deposit Wallet (updates QR &amp; auto-approval immediately)
            </span>
            <span className="text-[10px] font-mono-num uppercase text-amber-700 dark:text-amber-300">
              Active: {walletSource}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={draftNetwork}
              onChange={(e) => setDraftNetwork(e.target.value === 'TRC20' ? 'TRC20' : 'BEP20')}
              aria-label="Deposit network"
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1221] text-xs font-bold text-slate-900 dark:text-white"
            >
              <option value="BEP20">BEP20 (BSC)</option>
              <option value="TRC20">TRC20 (TRON)</option>
            </select>
            <input
              type="text"
              value={draftWallet}
              onChange={(e) => setDraftWallet(e.target.value)}
              placeholder={
                draftNetwork === 'BEP20'
                  ? '0x... (42-char BEP20 address)'
                  : 'T... (34-char TRC20 address)'
              }
              data-testid="admin-wallet-address-input"
              className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1221] text-xs font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingWallet}
              onClick={() =>
                void submitAdminWalletUpdate({
                  wallet: draftWallet.trim(),
                  network: draftNetwork,
                })
              }
              data-testid="admin-wallet-save-btn"
              className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              {savingWallet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>Save Wallet</span>
            </button>
            <button
              type="button"
              disabled={savingWallet}
              onClick={() => void submitAdminWalletUpdate({ resetToDefault: true })}
              data-testid="admin-wallet-reset-btn"
              className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1221] hover:border-slate-400 disabled:opacity-60 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default</span>
            </button>
          </div>
          {adminFeedback && (
            <p
              role="status"
              className={`text-[11px] font-semibold ${
                adminFeedback.ok
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {adminFeedback.text}
            </p>
          )}
        </div>
      )}

      {merchantWallet ? (
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5">
          <QrCodeSvg
            value={merchantWallet}
            size={104}
            label={`Owner USDT ${network} deposit wallet QR code`}
          />
          <div className="min-w-0 flex-1 space-y-2 w-full">
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              1. Send <strong>USDT ({network === 'BEP20' ? 'BEP20 / BNB Smart Chain' : 'TRC20 / TRON'})</strong> to the owner wallet below (scan QR or copy address).<br />
              2. Paste the <strong>TxID / Transaction Hash</strong> — the app checks the blockchain and <strong>auto-approves &amp; credits</strong> your Fuel Wallet immediately.
            </p>
            <div className="flex items-center gap-2">
              <code
                data-testid="crypto-merchant-wallet-address"
                className="flex-1 min-w-0 truncate rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1221] px-2.5 py-1.5 text-[11px] font-mono-num text-slate-900 dark:text-white"
              >
                {merchantWallet}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyWallet()}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1221] hover:border-emerald-500/50 text-[11px] font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 leading-relaxed">
          Owner <strong>{network}</strong> USDT wallet is not configured yet.
        </p>
      )}

      <form onSubmit={(e) => void handleVerifySubmit(e)} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={txHash}
          onChange={(e) => setTxHash(e.target.value)}
          placeholder={
            network === 'BEP20'
              ? 'Paste BEP20 TxID (0x... 66 chars)'
              : 'Paste TRC20 TxID (64 hex chars)'
          }
          data-testid="crypto-auto-verify-txid-input"
          className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1221] text-xs font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        />
        <button
          type="submit"
          disabled={verifying || !merchantWallet}
          data-testid="crypto-auto-verify-submit-btn"
          className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {verifying ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Verifying Chain...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Verify &amp; Auto-Approve</span>
            </>
          )}
        </button>
      </form>

      {feedback && (
        <p
          role="status"
          data-testid="crypto-auto-verify-feedback"
          className={`text-[11px] font-semibold ${
            feedback.ok
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-rose-700 dark:text-rose-400'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
};
