import React from 'react';
import {
  CheckCircle2,
  Coins,
  Loader2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { auth } from '../firebase';
import type { RealBotFuelLedgerAccount } from '../utils/serverFuelLedger';

interface Props {
  isCloudSignedIn: boolean;
}

interface Totals {
  totalCreditedUsdt: number;
  totalBaseFeesDeductedUsdt: number;
  totalProfitFuelDeductedUsdt: number;
  totalOutstandingBalanceUsdt: number;
}

export const OwnerFuelLedgerCard: React.FC<Props> = ({ isCloudSignedIn }) => {
  const [ledgers, setLedgers] = React.useState<RealBotFuelLedgerAccount[]>([]);
  const [totals, setTotals] = React.useState<Totals>({
    totalCreditedUsdt: 0,
    totalBaseFeesDeductedUsdt: 0,
    totalProfitFuelDeductedUsdt: 0,
    totalOutstandingBalanceUsdt: 0,
  });
  const [loading, setLoading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [targetEmail, setTargetEmail] = React.useState('');
  const [amountUsdt, setAmountUsdt] = React.useState('25');
  const [note, setNote] = React.useState('Binance Pay ID verified deposit');
  const [error, setError] = React.useState('');
  const [feedback, setFeedback] = React.useState('');

  const getHeaders = React.useCallback(async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    return token
      ? {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      : { 'Content-Type': 'application/json' };
  }, []);

  const loadLedgers = React.useCallback(async () => {
    if (!isCloudSignedIn) return;
    setLoading(true);
    setError('');
    try {
      const headers = await getHeaders();
      const res = await fetch('/api/real-bot/admin/fuel-ledgers', { headers });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        ledgers?: RealBotFuelLedgerAccount[];
        totals?: Totals;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not load server Fuel Ledgers.');
        return;
      }
      setLedgers(Array.isArray(data.ledgers) ? data.ledgers : []);
      if (data.totals) setTotals(data.totals);
    } catch {
      setError('Unable to reach server for Fuel Ledgers.');
    } finally {
      setLoading(false);
    }
  }, [getHeaders, isCloudSignedIn]);

  React.useEffect(() => {
    void loadLedgers();
  }, [loadLedgers]);

  const handleManualCredit = async (e: React.FormEvent) => {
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
      const res = await fetch('/api/real-bot/admin/fuel-adjust', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: targetEmail.trim(),
          amountUsdt: Number(amountUsdt),
          note: note.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: string;
        fuelBalanceUsdt?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not credit user fuel.');
        return;
      }
      setFeedback(
        `Credited ${Number(amountUsdt).toFixed(2)} USDT to ${data.email}. New server balance: ${(data.fuelBalanceUsdt ?? 0).toFixed(2)} USDT.`
      );
      setTargetEmail('');
      await loadLedgers();
    } catch {
      setError('Unable to reach server to credit fuel.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      data-testid="owner-fuel-ledger-card"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#0D6E4F]" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Admin Only: Server-Verified Fuel Ledger &amp; Commission Tracker
            </h2>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Tracks every user&apos;s tamper-proof server Fuel balance, verified BEP20/TRC20 USDT
            deposits, weekly base deductions, and High-Water Mark profit fuel % from{' '}
            <strong>real closed Spot &amp; Futures trades only</strong> (Paper Bot profits never
            charge fuel).
          </p>
        </div>

        <button
          type="button"
          onClick={loadLedgers}
          disabled={loading}
          className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <p className="text-slate-500">Total Deposited</p>
          <p className="font-mono-num font-bold text-slate-900 text-sm mt-0.5">
            ${totals.totalCreditedUsdt.toFixed(2)}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <p className="text-slate-500">Weekly Base Collected</p>
          <p className="font-mono-num font-bold text-emerald-700 text-sm mt-0.5">
            ${totals.totalBaseFeesDeductedUsdt.toFixed(2)}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <p className="text-slate-500">Real Profit Fuel %</p>
          <p className="font-mono-num font-bold text-emerald-700 text-sm mt-0.5">
            ${totals.totalProfitFuelDeductedUsdt.toFixed(2)}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
          <p className="text-slate-500">Users Fuel Remaining</p>
          <p className="font-mono-num font-bold text-slate-900 text-sm mt-0.5">
            ${totals.totalOutstandingBalanceUsdt.toFixed(2)}
          </p>
        </div>
      </div>

      <form onSubmit={handleManualCredit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end pt-2 border-t border-slate-200">
        <label className="md:col-span-4 space-y-1 text-xs">
          <span className="font-semibold text-slate-700 block">Credit User Email</span>
          <input
            type="email"
            required
            value={targetEmail}
            onChange={(e) => setTargetEmail(e.target.value)}
            placeholder="trader@gmail.com"
            className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
          />
        </label>
        <label className="md:col-span-2 space-y-1 text-xs">
          <span className="font-semibold text-slate-700 block">USDT Amount</span>
          <input
            type="number"
            required
            min="0.01"
            step="0.01"
            max="10000"
            value={amountUsdt}
            onChange={(e) => setAmountUsdt(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-slate-50 font-mono-num text-xs text-slate-900"
          />
        </label>
        <label className="md:col-span-4 space-y-1 text-xs">
          <span className="font-semibold text-slate-700 block">Audit Note</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Binance Pay ID verified deposit"
            className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900"
          />
        </label>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-9 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center justify-center gap-1 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Credit Fuel</span>
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-600">
          {error}
        </p>
      )}
      {feedback && (
        <p className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{feedback}</span>
        </p>
      )}

      {ledgers.length > 0 && (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2 px-3 font-semibold">User</th>
                <th className="py-2 px-3 font-semibold text-right">Fuel Balance</th>
                <th className="py-2 px-3 font-semibold text-right">Real Spot PnL</th>
                <th className="py-2 px-3 font-semibold text-right">Real Futures PnL</th>
                <th className="py-2 px-3 font-semibold text-right">HWM Peak</th>
                <th className="py-2 px-3 font-semibold text-right">Fuel Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledgers.map((l) => (
                <tr key={l.email} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-medium text-slate-900">{l.email}</td>
                  <td className="py-2 px-3 text-right font-mono-num font-bold text-slate-900">
                    {l.fuelBalanceUsdt.toFixed(2)} USDT
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-slate-700">
                    {l.realizedSpotProfitUsdt >= 0 ? '+' : ''}
                    {l.realizedSpotProfitUsdt.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-slate-700">
                    {l.realizedFuturesProfitUsdt >= 0 ? '+' : ''}
                    {l.realizedFuturesProfitUsdt.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-emerald-700 font-semibold">
                    ${l.highWaterMarkProfitUsdt.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono-num text-emerald-700 font-bold">
                    ${(l.totalBaseFeesDeductedUsdt + l.totalProfitFuelDeductedUsdt).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
