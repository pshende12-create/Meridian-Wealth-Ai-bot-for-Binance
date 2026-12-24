import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileText,
  Loader2,
  Scale,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMPLIANCE_APP_NAME,
  COMPLIANCE_POLICY_VERSION,
  COMPLIANCE_SUPPORT_EMAIL,
  DELETE_ACCOUNT_CONFIRM_PHRASE,
  GOOGLE_PLAY_DATA_SAFETY_ROWS,
  isValidDeleteConfirmation,
  PRIVACY_POLICY_SECTIONS,
  TERMS_AND_RISK_SECTIONS,
} from '../utils/playStoreCompliance';

export type ComplianceTab = 'privacy' | 'terms' | 'data_safety' | 'delete_account';

interface Props {
  open: boolean;
  initialTab?: ComplianceTab;
  isSignedIn: boolean;
  userEmail?: string | null;
  onClose: () => void;
  onConfirmDeleteAccount: () => Promise<{ ok: boolean; message: string }>;
}

export const PlayStoreComplianceModal: React.FC<Props> = ({
  open,
  initialTab = 'privacy',
  isSignedIn,
  userEmail,
  onClose,
  onConfirmDeleteAccount,
}) => {
  const [activeTab, setActiveTab] = React.useState<ComplianceTab>(initialTab);
  const [confirmInput, setConfirmInput] = React.useState('');
  const [deleting, setDeleting] = React.useState(false);
  const [deleteFeedback, setDeleteFeedback] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setConfirmInput('');
      setDeleteFeedback(null);
    }
  }, [open, initialTab]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, deleting, onClose]);

  if (!open) return null;

  const canDelete = isValidDeleteConfirmation(confirmInput) && !deleting;

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete) return;
    setDeleting(true);
    setDeleteFeedback(null);
    try {
      const result = await onConfirmDeleteAccount();
      setDeleteFeedback(result);
      if (result.ok) {
        setConfirmInput('');
      }
    } catch (err) {
      setDeleteFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Account deletion failed. Please retry.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      data-testid="playstore-compliance-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="playstore-compliance-title"
      onClick={() => !deleting && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/80 dark:bg-[#080E1C]">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Google Play Compliance &amp; Legal Center · {COMPLIANCE_POLICY_VERSION}
              </span>
            </div>
            <h2
              id="playstore-compliance-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5"
            >
              {COMPLIANCE_APP_NAME}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            aria-label="Close legal center"
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-2 bg-white dark:bg-[#0B1222]">
          {(
            [
              { id: 'privacy', label: 'Privacy Policy', icon: FileText },
              { id: 'terms', label: 'Terms & Risk Disclaimer', icon: Scale },
              { id: 'data_safety', label: 'Play Data Safety', icon: Database },
              { id: 'delete_account', label: 'Delete My Account', icon: Trash2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`compliance-tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? t.id === 'delete_account'
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#0D6E4F] text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'privacy' && (
            <div className="space-y-4" data-testid="compliance-privacy-content">
              {PRIVACY_POLICY_SECTIONS.map((sec) => (
                <div
                  key={sec.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800"
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{sec.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{sec.summary}</p>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {sec.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Data Controller &amp; Support Contact:{' '}
                <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                  {COMPLIANCE_SUPPORT_EMAIL}
                </span>
              </p>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-4" data-testid="compliance-terms-content">
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/70 dark:border-amber-700/60 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <strong>Risk Notice:</strong> Cryptocurrency Spot and Leveraged Futures trading carries high financial risk. Always validate strategies in the free $10,000 Paper Trading Simulator before risking live capital.
                </p>
              </div>
              {TERMS_AND_RISK_SECTIONS.map((sec) => (
                <div
                  key={sec.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#091020] border border-slate-200/80 dark:border-slate-800"
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{sec.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{sec.summary}</p>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {sec.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'data_safety' && (
            <div className="space-y-4" data-testid="compliance-datasafety-content">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Summary prepared for the <strong>Google Play Data Safety</strong> disclosure form. All traffic uses HTTPS/TLS encryption, zero personal data is sold or shared with third-party data brokers, and users can delete all data in-app.
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Data Category</th>
                      <th className="px-3 py-2.5 font-bold">Collected</th>
                      <th className="px-3 py-2.5 font-bold">Shared</th>
                      <th className="px-3 py-2.5 font-bold">Encrypted</th>
                      <th className="px-3 py-2.5 font-bold">Deletable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {GOOGLE_PLAY_DATA_SAFETY_ROWS.map((row) => (
                      <tr key={row.category} className="bg-white dark:bg-[#0B1222]">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {row.category}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {row.purpose}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-semibold">
                          {row.collected ? 'Yes' : 'No'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          {row.sharedWithThirdParties ? 'Yes' : 'No'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          {row.encryptedInTransit ? 'TLS / AES' : 'No'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          {row.userCanDelete ? 'Yes' : 'No'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'delete_account' && (
            <form
              onSubmit={handleDelete}
              data-testid="compliance-delete-form"
              className="space-y-4"
            >
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300/80 dark:border-rose-800 space-y-2">
                <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 font-bold text-sm">
                  <Trash2 className="w-4 h-4 shrink-0" />
                  Permanent Account &amp; Data Deletion (Google Play Requirement)
                </div>
                <p className="text-xs text-rose-900/90 dark:text-rose-200/90 leading-relaxed">
                  {isSignedIn
                    ? `Signed in as ${userEmail || 'your Google account'}. Confirming below permanently wipes your cloud profile, saved bot defaults, portfolio holdings, alerts, referral stats, encrypted Binance API vault entry, and local device storage, then signs you out.`
                    : 'You are currently in Local Guest mode. Confirming below permanently clears all saved bot defaults, paper trading records, referrals, and local preferences from this device.'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="delete-account-confirm-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Type <span className="font-mono-num font-bold text-rose-600">{DELETE_ACCOUNT_CONFIRM_PHRASE}</span> to confirm permanent deletion:
                </label>
                <input
                  id="delete-account-confirm-input"
                  data-testid="delete-account-confirm-input"
                  type="text"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder="Type DELETE"
                  autoComplete="off"
                  className="w-full max-w-xs h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091020] text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  data-testid="delete-account-submit-btn"
                  disabled={!canDelete}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold"
                >
                  {deleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  {deleting ? 'Deleting Account & Data...' : 'Permanently Delete My Account & Data'}
                </button>
              </div>

              {deleteFeedback && (
                <div
                  data-testid="delete-account-feedback"
                  role="status"
                  className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                    deleteFeedback.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{deleteFeedback.message}</span>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
