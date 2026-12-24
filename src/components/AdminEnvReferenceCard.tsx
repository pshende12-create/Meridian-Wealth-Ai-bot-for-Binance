import React from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  ADMIN_ENV_VAR_SPECS,
  type AdminEnvVarSpec,
  type EnvVarGroup,
} from '../utils/adminEnvReference';

interface Props {
  isCloudSignedIn: boolean;
}

type StatusMap = Record<string, boolean>;

const GROUPS: ('All' | EnvVarGroup)[] = [
  'All',
  'Core AI & App',
  'Binance Trading & Proxy',
  'Telegram & Alerts',
  'Payments & Billing',
  'WhatsApp & Email',
  'Ads & Play Store',
  'Security & External APIs',
];

export const AdminEnvReferenceCard: React.FC<Props> = ({ isCloudSignedIn }) => {
  const [statusMap, setStatusMap] = React.useState<StatusMap>({});
  const [loading, setLoading] = React.useState(false);
  const [statusError, setStatusError] = React.useState<string | null>(null);
  const [groupFilter, setGroupFilter] = React.useState<'All' | EnvVarGroup>('All');
  const [query, setQuery] = React.useState('');
  const [onlyMissing, setOnlyMissing] = React.useState(false);
  const [copiedName, setCopiedName] = React.useState<string | null>(null);

  const loadStatuses = React.useCallback(async () => {
    if (!isCloudSignedIn || !auth?.currentUser) return;
    setLoading(true);
    setStatusError(null);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/admin/env-status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        statusMap?: StatusMap;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok || !json.statusMap) {
        throw new Error(json?.error || 'Could not load environment status.');
      }
      setStatusMap(json.statusMap);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to check configured secrets.'
      );
    } finally {
      setLoading(false);
    }
  }, [isCloudSignedIn]);

  React.useEffect(() => {
    void loadStatuses();
  }, [loadStatuses]);

  const hasStatusData = Object.keys(statusMap).length > 0;
  const configuredCount = ADMIN_ENV_VAR_SPECS.filter(
    (spec) => statusMap[spec.name] === true
  ).length;

  const filteredSpecs = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return ADMIN_ENV_VAR_SPECS.filter((spec) => {
      if (groupFilter !== 'All' && spec.group !== groupFilter) return false;
      if (onlyMissing && hasStatusData && statusMap[spec.name] === true) return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.group.toLowerCase().includes(q) ||
        spec.formatHint.toLowerCase().includes(q) ||
        spec.whereToGet.toLowerCase().includes(q)
      );
    });
  }, [groupFilter, query, onlyMissing, hasStatusData, statusMap]);

  const handleCopy = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name);
      setCopiedName(name);
      window.setTimeout(() => {
        setCopiedName((prev) => (prev === name ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts; text remains select-all
    }
  };

  return (
    <section
      data-testid="admin-env-reference-card"
      className="bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-amber-700 dark:text-[#F5D06F]">
            <span>Admin Only</span>
            <span className="text-slate-400">·</span>
            <span>Read-Only Secrets Guide</span>
            {hasStatusData && (
              <>
                <span className="text-slate-400">·</span>
                <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                  {configuredCount} / {ADMIN_ENV_VAR_SPECS.length} configured
                </span>
              </>
            )}
          </div>
          <h2 className="mt-1 font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
            <span>Full Environment Variables Reference</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            AI Studio&apos;s Secrets popup shortens long names (for example{' '}
            <span className="font-mono-num">BINANCE_API_…</span>). Use this full-name guide to copy
            each exact variable name and check what value belongs inside{' '}
            <strong>Settings → Secrets</strong>. Secret values are never shown or entered here.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatuses()}
          disabled={loading || !isCloudSignedIn}
          className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Check Status</span>
        </button>
      </div>

      {statusError && (
        <div className="p-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
          {statusError}
        </div>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search full variable name or service..."
            className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
          />
        </div>

        <select
          aria-label="Filter environment variable group"
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value as 'All' | EnvVarGroup)}
          className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
        >
          {GROUPS.map((g) => (
            <option key={g} value={g}>
              {g === 'All' ? 'All Groups' : g}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setOnlyMissing((v) => !v)}
          className={`h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
            onlyMissing
              ? 'bg-amber-500 text-slate-950 border-amber-500'
              : 'bg-slate-50 dark:bg-[#091020] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Not Set Only
        </button>
      </div>

      {/* Full-Name Variable List */}
      <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border-t border-slate-200 dark:border-slate-800/80">
        {filteredSpecs.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No environment variables match the current filter.
          </div>
        ) : (
          filteredSpecs.map((spec: AdminEnvVarSpec) => {
            const isSet = statusMap[spec.name] === true;
            const isKnown = Object.prototype.hasOwnProperty.call(statusMap, spec.name);
            const isCopied = copiedName === spec.name;

            return (
              <div key={spec.name} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      {spec.group}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`font-semibold ${
                        spec.importance === 'Required'
                          ? 'text-rose-600 dark:text-rose-400'
                          : spec.importance === 'Recommended'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {spec.importance}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`font-semibold inline-flex items-center gap-1 ${
                        !isKnown
                          ? 'text-slate-400'
                          : isSet
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isKnown && isSet && <CheckCircle2 className="w-3 h-3" />}
                      {!isKnown ? 'Sign in to check' : isSet ? 'Configured' : 'Not Set'}
                    </span>
                  </div>

                  <div className="font-mono-num text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white break-all select-all">
                    {spec.name}
                  </div>

                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Value format:
                    </span>{' '}
                    <span className="font-mono-num">{spec.formatHint}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {spec.whereToGet}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(spec.name)}
                  className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#091020] hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 shrink-0 self-start cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Name</span>
                    </>
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span>
          Server status check returns only Configured / Not Set flags — secret values, prefixes, and
          lengths are never exposed to the browser.
        </span>
      </div>
    </section>
  );
};
