import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CurrencyCode, Expense, ExpenseCategory } from '../types';
import {
  classifyExpenseCategory,
  convertCurrency,
  formatMoney,
  type FinancialHealthSummary,
} from '../utils/finance';
import { BinanceAllBalancesCard } from './BinanceAllBalancesCard';
import { InfoGuideButton } from './InfoGuideButton';

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CHF'];

interface Props {
  baseCurrency: CurrencyCode;
  expenses: Expense[];
  health: FinancialHealthSummary;
  onAddExpense: (expense: Omit<Expense, 'id'>) => void;
  onDeleteExpense: (id: string) => void;
  onInvestSurplus: () => void;
  onOpenBinanceSetup?: () => void;
}

export const CashflowView: React.FC<Props> = ({
  baseCurrency,
  expenses,
  health,
  onAddExpense,
  onDeleteExpense,
  onInvestSurplus,
  onOpenBinanceSetup,
}) => {
  const [merchant, setMerchant] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [type, setType] = React.useState<'expense' | 'income'>('expense');
  const [currency, setCurrency] = React.useState<CurrencyCode>(baseCurrency);
  const [categoryOverride, setCategoryOverride] = React.useState<'auto' | ExpenseCategory>('auto');
  const [notes, setNotes] = React.useState('');
  const [formError, setFormError] = React.useState('');
  const [filterCategory, setFilterCategory] = React.useState<'ALL' | ExpenseCategory>('ALL');

  const detectedCategory = classifyExpenseCategory(merchant, type);
  const effectiveCategory = categoryOverride === 'auto' ? detectedCategory : categoryOverride;

  const filteredExpenses = React.useMemo(() => {
    return expenses
      .filter((e) =>
        filterCategory === 'ALL' ? true : e.category === filterCategory
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, filterCategory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedMerchant = merchant.trim();
    const numAmount = Number(amount);

    if (!trimmedMerchant) {
      setFormError('Enter a merchant or income source name.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError('Enter an amount greater than 0.');
      return;
    }

    onAddExpense({
      merchant: trimmedMerchant,
      category: effectiveCategory,
      type,
      amount: numAmount,
      currency,
      date: new Date().toISOString().slice(0, 10),
      automated: categoryOverride === 'auto',
      notes: notes.trim() || undefined,
    });

    setMerchant('');
    setAmount('');
    setNotes('');
    setCategoryOverride('auto');
  };

  const handleExportCsv = () => {
    const header = 'Date,Merchant,Type,Category,Amount,Currency,Automated\n';
    const rows = expenses
      .map(
        (e) =>
          `${e.date},"${e.merchant.replace(/"/g, '""')}",${e.type},${e.category},${e.amount},${e.currency},${e.automated}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ai-research-investment-pro-cashflow-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Live Binance Account All-Wallet Balances (Spot, Futures, Funding, Simple Earn, Cross Margin) */}
      <BinanceAllBalancesCard
        baseCurrency={baseCurrency}
        onOpenBinanceSetup={onOpenBinanceSetup}
      />

      {/* Monthly Financial Health Summary */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Monthly Financial Health
              </h2>
              <InfoGuideButton
                title="Monthly Financial Health"
                summary="Automatically calculates savings rate, emergency runway, and investable surplus (75% of net savings) from your logged income and expenses."
              />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
                new Date()
              )}{' '}
              · Live cashflow &amp; investable surplus
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onInvestSurplus}
              className="h-9 px-3.5 rounded-lg bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Invest Surplus
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-5 pt-5">
          <div>
            <p className="text-xs text-slate-500">Monthly Inflow</p>
            <p className="text-lg font-semibold font-mono-num text-[#15803D] mt-1">
              {formatMoney(health.monthlyIncome, baseCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Salary &amp; dividends</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Monthly Outflow</p>
            <p
              data-testid="monthly-expenses-total"
              className="text-lg font-semibold font-mono-num text-slate-900 mt-1"
            >
              {formatMoney(health.monthlyExpenses, baseCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
              {health.fixedExpenseRatioPct}% fixed costs
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Savings Rate</p>
            <p className="text-lg font-semibold font-mono-num text-[#0D6E4F] mt-1">
              {health.savingsRatePct}%
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Status: {health.healthRating}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Emergency Runway</p>
            <p className="text-lg font-semibold font-mono-num text-slate-900 mt-1">
              {health.emergencyRunwayMonths} mos
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Liquid FX coverage</p>
          </div>
          <div className="col-span-2 lg:col-span-1">
            <p className="text-xs text-slate-500">Investable Surplus</p>
            <p className="text-lg font-semibold font-mono-num text-slate-900 mt-1">
              {formatMoney(health.investableSurplus, baseCurrency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">75% of net savings</p>
          </div>
        </div>
      </section>

      {/* Automated Expense Entry + Category Breakdown Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Automated Expense Tracker
            </h2>
            <InfoGuideButton
              title="Automated Expense Tracker"
              summary="Type any merchant or income source to auto-classify spending and sync balances across currencies."
            />
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  type === 'expense'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setType('income')}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  type === 'income'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Income
              </button>
            </div>

            <div>
              <label
                htmlFor="expense-merchant"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Merchant or Description
              </label>
              <input
                id="expense-merchant"
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="e.g. Whole Foods Market, Uber, Netflix..."
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
              />
              {merchant.trim() && (
                <p className="text-xs text-[#0D6E4F] mt-1 font-medium">
                  Auto-classified category: {detectedCategory}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="expense-amount"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Amount
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="185.00"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 font-mono-num text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="expense-currency"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Currency
                </label>
                <select
                  id="expense-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 bg-white"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="expense-category"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Category
                </label>
                <select
                  id="expense-category"
                  value={categoryOverride}
                  onChange={(e) =>
                    setCategoryOverride(e.target.value as 'auto' | ExpenseCategory)
                  }
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 bg-white"
                >
                  <option value="auto">Auto ({detectedCategory})</option>
                  <option value="Housing">Housing</option>
                  <option value="Groceries">Groceries</option>
                  <option value="Transport">Transport</option>
                  <option value="Dining">Dining</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Subscriptions">Subscriptions</option>
                  <option value="Travel">Travel</option>
                  <option value="Health">Health</option>
                  <option value="Income">Income</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="expense-notes"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Notes (Optional)
                </label>
                <input
                  id="expense-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Card feed / memo"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Log {type === 'income' ? 'Income' : 'Expense'} Entry
            </button>
          </form>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Spending Breakdown ({baseCurrency})
            </h2>
            <InfoGuideButton
              title="Category Breakdown"
              summary="Visualizes monthly expenses grouped automatically by category."
            />
          </div>

          {health.byCategory.length === 0 ? (
            <div className="mt-4 h-64 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700/80 text-center px-4">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No spending records yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Log your first expense on the left to populate category analytics.
              </p>
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={health.byCategory}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => formatMoney(Number(v), baseCurrency, true)}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={92}
                    tick={{ fontSize: 12, fill: '#334155' }}
                  />
                  <Tooltip
                    formatter={(value) => [
                      formatMoney(Number(value), baseCurrency),
                      'Monthly Total',
                    ]}
                  />
                  <Bar dataKey="amount" fill="#0D6E4F" radius={[0, 6, 6, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Expense Ledger */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Cashflow Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {filteredExpenses.length} tracked records
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="cashflow-category-filter" className="text-xs text-slate-500">
              Filter:
            </label>
            <select
              id="cashflow-category-filter"
              value={filterCategory}
              onChange={(e) =>
                setFilterCategory(e.target.value as 'ALL' | ExpenseCategory)
              }
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-800 bg-white"
            >
              <option value="ALL">All Categories</option>
              <option value="Income">Income</option>
              <option value="Housing">Housing</option>
              <option value="Groceries">Groceries</option>
              <option value="Transport">Transport</option>
              <option value="Dining">Dining</option>
              <option value="Utilities">Utilities</option>
              <option value="Subscriptions">Subscriptions</option>
              <option value="Travel">Travel</option>
              <option value="Health">Health</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700/80">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              No cashflow entries recorded yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Add an income or expense entry above to track your personal cashflow.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredExpenses.map((item) => {
              const converted = convertCurrency(item.amount, item.currency, baseCurrency);
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.merchant}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.category} · {item.date} ·{' '}
                      {item.automated ? 'Auto-classified' : 'Manual'}
                      {item.notes ? ` · ${item.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono-num">
                      <p
                        className={`text-sm font-semibold ${
                          item.type === 'income' ? 'text-[#15803D]' : 'text-slate-900'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}
                        {formatMoney(item.amount, item.currency)}
                      </p>
                      {item.currency !== baseCurrency && (
                        <p className="text-[11px] text-slate-500">
                          ≈ {formatMoney(converted, baseCurrency)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(item.id)}
                      aria-label={`Delete ${item.merchant}`}
                      className="min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-[#B91C1C] hover:bg-red-50 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
