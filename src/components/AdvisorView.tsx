import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Compass,
  Loader2,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type {
  AIInsightReport,
  AdvisorChatMessage,
  CountryCode,
  CurrencyCode,
  GlobalMarketAsset,
  Holding,
  StrategyProfile,
} from '../types';
import {
  STRATEGY_TARGETS,
  computeRebalancePlan,
  formatMoney,
  type FinancialHealthSummary,
  type PortfolioSummary,
  type RiskAssessment,
} from '../utils/finance';
import { ForensicOpportunityPanel } from './ForensicOpportunityPanel';
import { formatUserFriendlyAiError } from '../utils/tradingVenue';
import { sortTableRows } from '../utils/tableSort';
import { SortableTh, useTableSort } from './SortableTableHeader';
import { InfoGuideButton } from './InfoGuideButton';

interface Props {
  preferredCountry: CountryCode;
  baseCurrency: CurrencyCode;
  strategyProfile: StrategyProfile;
  onChangeStrategy: (profile: StrategyProfile) => void;
  marketAssets: GlobalMarketAsset[];
  holdings: Holding[];
  summary: PortfolioSummary;
  risk: RiskAssessment;
  health: FinancialHealthSummary;
  onExploreMarkets: () => void;
  onSelectAsset: (asset: GlobalMarketAsset, isCustom?: boolean) => void;
}

export const AdvisorView: React.FC<Props> = ({
  preferredCountry,
  baseCurrency,
  strategyProfile,
  onChangeStrategy,
  marketAssets,
  holdings,
  summary,
  risk,
  health,
  onExploreMarkets,
  onSelectAsset,
}) => {
  const [advisorSubTab, setAdvisorSubTab] = React.useState<'forensic' | 'risk'>('forensic');
  const [aiReport, setAiReport] = React.useState<AIInsightReport | null>(null);
  const [loadingInsights, setLoadingInsights] = React.useState(false);
  const [insightsError, setInsightsError] = React.useState('');

  const [chatMessages, setChatMessages] = React.useState<AdvisorChatMessage[]>([
    {
      id: 'welcome',
      role: 'advisor',
      content:
        'Ask me to evaluate any investment opportunity, expose potential fake news or promoter spin, hedge multi-currency exposure, or optimize your monthly cash surplus—every response includes explicit risk warnings.',
      timestamp: 'Now',
    },
  ]);
  const [question, setQuestion] = React.useState('');
  const [sendingChat, setSendingChat] = React.useState(false);
  const [chatError, setChatError] = React.useState('');

  const { sort: rebalanceSort, onSort: onSortRebalance } = useTableSort<
    'assetClass' | 'current' | 'target' | 'delta' | 'guidance'
  >();

  const rebalancePlan = React.useMemo(() => {
    const base = computeRebalancePlan(holdings, strategyProfile, baseCurrency);
    return sortTableRows(base, rebalanceSort, {
      assetClass: (r) => r.label,
      current: (r) => r.currentPct,
      target: (r) => r.targetPct,
      delta: (r) => r.deltaAmount,
      guidance: (r) => r.diffPct,
    });
  }, [holdings, strategyProfile, baseCurrency, rebalanceSort]);

  const selectedStrategy = STRATEGY_TARGETS[strategyProfile];

  const handleGenerateInsights = async () => {
    setLoadingInsights(true);
    setInsightsError('');
    try {
      const res = await fetch('/api/advisor/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseCurrency,
          strategyProfile,
          summary,
          risk,
          health,
          holdings,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate AI advisor report.');
      }
      setAiReport(data as AIInsightReport);
    } catch (err) {
      setInsightsError(formatUserFriendlyAiError(err).message);
    } finally {
      setLoadingInsights(false);
    }
  };

  const handleAskAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;

    setChatError('');
    const userMsg: AdvisorChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setSendingChat(true);

    try {
      const res = await fetch('/api/advisor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          portfolioContext: {
            baseCurrency,
            strategyProfile,
            totalNetWorth: summary.totalNetWorth,
            byAssetClass: summary.byAssetClass,
            byCurrency: summary.byCurrency,
            risk,
            monthlySavingsRatePct: health.savingsRatePct,
            investableSurplus: health.investableSurplus,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Advisor could not respond right now.');
      }
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'advisor',
          content: data.reply,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } catch (err) {
      setChatError(formatUserFriendlyAiError(err).message);
    } finally {
      setSendingChat(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Advisor Workspace Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 min-w-0 max-w-full">
        <div
          role="tablist"
          aria-label="Advisor sections"
          className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl max-w-full overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={advisorSubTab === 'forensic'}
            onClick={() => setAdvisorSubTab('forensic')}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              advisorSubTab === 'forensic'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Signal Shield &amp; Gems
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={advisorSubTab === 'risk'}
            onClick={() => setAdvisorSubTab('risk')}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
              advisorSubTab === 'risk'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Risk, Rebalance &amp; AI Chat
          </button>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-slate-500">
          <span>Institutional risk &amp; integrity filter</span>
          <InfoGuideButton
            title="AI Financial Advisor Guide"
            summary="Use Signal Shield to audit hype vs fundamentals, or switch to Risk & AI Chat for portfolio rebalancing and allocation diagnostics."
            bullets={[
              'Flags low-liquidity traps and promoter-integrity anomalies automatically.',
              'Rebalance guidance adapts strictly to your real holdings and selected currency.',
            ]}
          />
        </div>
      </div>

      {advisorSubTab === 'forensic' ? (
        <ForensicOpportunityPanel
          preferredCountry={preferredCountry}
          baseCurrency={baseCurrency}
          strategyProfile={strategyProfile}
          marketAssets={marketAssets}
          holdings={holdings}
          onSelectAsset={onSelectAsset}
        />
      ) : (
        <>
      {/* Risk Assessment Report */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Portfolio Risk Assessment Report
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Quantitative concentration, annualized volatility, Sharpe efficiency, and drawdown stress scenarios
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateInsights}
            disabled={loadingInsights}
            className="h-10 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap self-start md:self-auto disabled:opacity-60"
          >
            {loadingInsights ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Compass className="w-4 h-4" />
            )}
            {loadingInsights ? 'Analyzing Portfolio...' : 'Generate AI Wealth Insights'}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 py-5 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Risk Posture</p>
            <p className="text-xl font-bold font-display text-slate-900 mt-1">
              {risk.riskTier}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
              {risk.weightedVolatilityPct}% est. annual volatility
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Diversification Index</p>
            <p className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {risk.diversificationScore} / 100
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Inverse Herfindahl concentration
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Risk-Adjusted Return</p>
            <p className="text-xl font-bold font-mono-num text-[#0D6E4F] mt-1">
              {risk.sharpeProxy.toFixed(2)} Sharpe
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Excess return over 4.2% T-bill
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Largest Position</p>
            <p className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {risk.maxSinglePositionSymbol} · {risk.maxSinglePositionPct}%
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
              Crypto weight: {risk.cryptoExposurePct}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-5">
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3">
              Risk Diagnostics &amp; Concentration Checks
            </h3>
            <div className="space-y-3">
              {risk.warnings.map((w) => (
                <div
                  key={w.title}
                  className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldAlert
                      className={`w-4 h-4 shrink-0 ${
                        w.severity === 'High'
                          ? 'text-[#B91C1C]'
                          : w.severity === 'Moderate'
                            ? 'text-[#B45309]'
                            : 'text-[#0D6E4F]'
                      }`}
                    />
                    <span className="font-semibold text-slate-900">{w.title}</span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`font-semibold ${
                        w.severity === 'High'
                          ? 'text-[#B91C1C]'
                          : w.severity === 'Moderate'
                            ? 'text-[#B45309]'
                            : 'text-[#0D6E4F]'
                      }`}
                    >
                      {w.severity} Priority
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {w.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3">
              Historical Stress-Test Scenarios
            </h3>
            <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl bg-[#F7F8FA]">
              {risk.stressTests.map((st) => (
                <div
                  key={st.scenario}
                  className="px-4 py-3.5 flex items-center justify-between gap-4"
                >
                  <span className="text-xs font-medium text-slate-800">
                    {st.scenario}
                  </span>
                  <div className="text-right font-mono-num shrink-0">
                    <p className="text-xs font-semibold text-[#B91C1C]">
                      {formatMoney(st.impactValue, baseCurrency)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {st.impactPct.toFixed(1)}% of net worth
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* AI-Driven Long-Term Wealth Insights (Gemini Output) */}
      {(aiReport || insightsError) && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                AI-Driven Wealth Growth Report
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Generated from your live multi-currency holdings, risk ratios, and monthly surplus
              </p>
            </div>
            {aiReport && (
              <span className="text-xs text-slate-500 font-mono-num">
                Updated {new Date(aiReport.generatedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          {insightsError ? (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-[#B91C1C]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">AI Advisor Unavailable</p>
                <p className="mt-1">{insightsError}</p>
              </div>
            </div>
          ) : (
            aiReport && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200/80">
                  <p className="font-display text-sm font-bold text-slate-900">
                    {aiReport.headline}
                  </p>
                  <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                    {aiReport.wealthOutlook}
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                      Recommended Diversification Actions
                    </h3>
                    <div className="space-y-2.5">
                      {(aiReport.diversificationActions ?? []).map((act, i) => (
                        <div
                          key={`${act.assetClass}-${i}`}
                          className="p-3.5 rounded-xl border border-slate-200"
                        >
                          <p className="text-xs font-semibold text-slate-900">
                            {act.assetClass} ·{' '}
                            <span className="text-[#0D6E4F]">{act.action}</span>
                          </p>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {act.rationale}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                      Risk Findings &amp; Long-Term Roadmap
                    </h3>
                    <div className="space-y-2.5">
                      {(aiReport.riskFindings ?? []).map((rf, i) => (
                        <div
                          key={`${rf.title}-${i}`}
                          className="p-3.5 rounded-xl border border-slate-200"
                        >
                          <p className="text-xs font-semibold text-slate-900">
                            {rf.title} ·{' '}
                            <span className="text-[#B45309]">{rf.severity}</span>
                          </p>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {rf.mitigation}
                          </p>
                        </div>
                      ))}
                      <div className="p-3.5 rounded-xl bg-[#0D6E4F]/5 border border-[#0D6E4F]/20">
                        <p className="text-xs font-semibold text-[#0D6E4F]">
                          3–10 Year Compounding Strategy
                        </p>
                        <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                          {aiReport.longTermStrategy}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          )}
        </section>
      )}

      {/* Diversification Strategy Rebalance + Interactive Advisor Chat */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Portfolio Diversification Strategy
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedStrategy.subtitle} · Target Return {selectedStrategy.expectedReturnPct}% / yr
              </p>
            </div>
            <button
              type="button"
              onClick={onExploreMarkets}
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
            >
              Explore Market Charts
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
            {(Object.keys(STRATEGY_TARGETS) as StrategyProfile[]).map((key) => {
              const s = STRATEGY_TARGETS[key];
              const active = strategyProfile === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeStrategy(key)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#0D6E4F] bg-[#0D6E4F]/5'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 leading-snug">
                    {s.name}
                  </p>
                  <p className="text-[11px] font-mono-num text-slate-500 mt-1">
                    ~{s.expectedReturnPct}% est. · {s.targetVolatilityPct}% vol
                  </p>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-left border-collapse min-w-[460px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <SortableTh label="Asset Class" sortKey="assetClass" sort={rebalanceSort} onSort={onSortRebalance} defaultDir="asc" className="py-2 pr-3" />
                  <SortableTh label="Current" sortKey="current" sort={rebalanceSort} onSort={onSortRebalance} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="Target" sortKey="target" sort={rebalanceSort} onSort={onSortRebalance} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label={`Delta (${baseCurrency})`} sortKey="delta" sort={rebalanceSort} onSort={onSortRebalance} align="right" className="py-2 px-2 text-right" />
                  <SortableTh label="Guidance" sortKey="guidance" sort={rebalanceSort} onSort={onSortRebalance} align="right" className="py-2 pl-2 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {rebalancePlan.map((row) => (
                  <tr key={row.assetClass} className="hover:bg-[#F7F8FA]">
                    <td className="py-3 pr-3 font-semibold text-slate-900">
                      {row.label}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                      {row.currentPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-2 text-right font-mono-num text-slate-900 font-semibold">
                      {row.targetPct}%
                    </td>
                    <td
                      className={`py-3 px-2 text-right font-mono-num font-semibold ${
                        row.deltaAmount > 0
                          ? 'text-[#15803D]'
                          : row.deltaAmount < 0
                            ? 'text-[#B45309]'
                            : 'text-slate-500'
                      }`}
                    >
                      {row.deltaAmount > 0 ? '+' : ''}
                      {formatMoney(row.deltaAmount, baseCurrency, true)}
                    </td>
                    <td className="py-3 pl-2 text-right font-semibold">
                      <span
                        className={
                          row.action === 'Buy'
                            ? 'text-[#0D6E4F]'
                            : row.action === 'Trim'
                              ? 'text-[#B45309]'
                              : 'text-slate-500'
                        }
                      >
                        {row.action === 'Buy'
                          ? `Add +${row.diffPct}%`
                          : row.action === 'Trim'
                            ? `Trim ${row.diffPct}%`
                            : 'On Target'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Interactive AI Strategist Chat */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col min-h-[420px]">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Ask Smart Investment- AI Research
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Context-aware guidance on global equities, crypto cycles, FX hedging, and taxes
            </p>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 max-h-72 pr-1">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`p-3.5 rounded-xl text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#0D6E4F] text-white ml-8'
                    : 'bg-[#F7F8FA] border border-slate-200/80 text-slate-800 mr-4'
                }`}
              >
                <p className="whitespace-pre-line">{msg.content}</p>
                <p
                  className={`text-[10px] mt-1.5 ${
                    msg.role === 'user' ? 'text-white/75' : 'text-slate-400'
                  }`}
                >
                  {msg.role === 'user' ? 'You' : 'AI Research Pro'} · {msg.timestamp}
                </p>
              </div>
            ))}
            {sendingChat && (
              <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-slate-200/80 text-xs text-slate-500 inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Evaluating portfolio metrics...
              </div>
            )}
          </div>

          {chatError && (
            <p role="alert" className="text-xs font-medium text-[#B91C1C] mt-3">
              {chatError}
            </p>
          )}

          <form onSubmit={handleAskAdvisor} className="mt-4 flex items-center gap-2">
            <label htmlFor="advisor-question-input" className="sr-only">
              Ask your financial advisor
            </label>
            <input
              id="advisor-question-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="How should I allocate my monthly surplus?"
              className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E4F]/30 focus:border-[#0D6E4F]"
            />
            <button
              type="submit"
              disabled={sendingChat}
              aria-label="Send question to AI advisor"
              className="h-11 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#09553C] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Ask
            </button>
          </form>
        </section>
      </div>
        </>
      )}
    </div>
  );
};
