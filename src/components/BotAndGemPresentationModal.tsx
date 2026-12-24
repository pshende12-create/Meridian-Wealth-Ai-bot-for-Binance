import React from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileDown,
  Film,
  Loader2,
  Pause,
  Play,
  Presentation,
  QrCode,
  Search,
  X,
} from 'lucide-react';
import {
  APP_SPECIALTY_MODULES,
  EXPERT_PROBABILITY_QA,
  GEM_SCORING_FACTORS,
  MARKET_AND_VALIDATION_SPECIALTIES,
  NORMAL_USER_HINGLISH_QA,
  PRESENTATION_EDITIONS,
  PRESENTATION_SLIDES,
  SAFETY_SHIELDS,
  TREASURY_SECURITY_ITEMS,
  filterExpertQa,
  filterNormalUserQa,
  type ExpertQaCategory,
  type PresentationLanguage,
} from '../utils/presentationDeck';
import { downloadPresentationPdf } from '../utils/presentationPdfGenerator';
import {
  BINANCE_REFERRAL_CODE,
  BINANCE_REFERRAL_LINK,
  resolveAppDownloadUrl,
} from '../utils/referral';
import { PresentationVideoStudio } from './PresentationVideoStudio';
import { QrCodeSvg } from './QrCodeSvg';
import { getActiveBinanceOnboardingOffer } from '../utils/binanceDecemberPromo';
import type { CountryCode } from '../types';

export type PresentationModalMode = 'slides' | 'video';

interface Props {
  open: boolean;
  initialSlideIndex?: number;
  initialMode?: PresentationModalMode;
  preferredCountry?: CountryCode;
  onClose: () => void;
}

const ACCENT_BORDER_MAP = {
  emerald: 'border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10',
  amber: 'border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10',
  rose: 'border-rose-500/30 bg-rose-500/5 dark:bg-rose-500/10',
  sky: 'border-sky-500/30 bg-sky-500/5 dark:bg-sky-500/10',
  indigo: 'border-indigo-500/30 bg-indigo-500/5 dark:bg-indigo-500/10',
  teal: 'border-teal-500/30 bg-teal-500/5 dark:bg-teal-500/10',
} as const;

const ACCENT_TEXT_MAP = {
  emerald: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-700 dark:text-rose-400',
  sky: 'text-sky-700 dark:text-sky-400',
  indigo: 'text-indigo-700 dark:text-indigo-400',
  teal: 'text-teal-700 dark:text-teal-400',
} as const;

/* -------------------------------------------------------------------------- */
/*  Slide 1 Graphic: 5-Layer Institutional Decision Pipeline SVG              */
/* -------------------------------------------------------------------------- */
const PipelineFlowGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  const stages = [
    {
      num: '01',
      title: 'Market Radar',
      metric: '1,400+ Pairs',
      sub: isHi ? 'Liquidity + 4 Setups' : 'Volume & 4 Setups',
      color: '#38BDF8',
    },
    {
      num: '02',
      title: isHi ? 'Technical Sniper' : 'Tech Sniper',
      metric: '7 Checkpoints',
      sub: 'MTF EMA · RSI · Vol',
      color: '#10B981',
    },
    {
      num: '03',
      title: isHi ? 'Safety Shields' : '6 Anti-Traps',
      metric: 'Zero FOMO',
      sub: 'Knife · Squeeze Guard',
      color: '#F59E0B',
    },
    {
      num: '04',
      title: isHi ? 'CFO Sizing' : 'CFO Governor',
      metric: '30% Vault Lock',
      sub: 'Half-Kelly Dynamic',
      color: '#A78BFA',
    },
    {
      num: '05',
      title: '3-Stage Exit',
      metric: 'Zero-Loss BE',
      sub: '35 / 35 / 30 Trail',
      color: '#34D399',
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 sm:p-5 overflow-x-auto">
      <svg
        viewBox="0 0 920 220"
        className="w-full min-w-[680px] h-auto"
        role="img"
        aria-label="5-Layer Institutional Trade Decision Pipeline"
      >
        <defs>
          <linearGradient id="pipeBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#090F1E" />
          </linearGradient>
          <marker
            id="pipeArrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
          </marker>
        </defs>

        <rect x="0" y="0" width="920" height="220" rx="14" fill="url(#pipeBg)" />

        <text x="28" y="30" fill="#94A3B8" fontSize="11" fontWeight="600" letterSpacing="0.06em">
          LIVE BINANCE SPOT &amp; FUTURES STREAM → STRICT 5-GATE APPROVAL → EXECUTION
        </text>

        {stages.map((st, idx) => {
          const x = 22 + idx * 178;
          const y = 52;
          const w = 158;
          const h = 114;
          return (
            <g key={st.num}>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx="12"
                fill="#111C33"
                stroke={st.color}
                strokeOpacity="0.45"
                strokeWidth="1.4"
              />
              <rect x={x + 12} y={y + 12} width="32" height="20" rx="5" fill={st.color} fillOpacity="0.16" />
              <text
                x={x + 28}
                y={y + 26}
                textAnchor="middle"
                fill={st.color}
                fontSize="11"
                fontWeight="700"
                fontFamily="monospace"
              >
                {st.num}
              </text>
              <text x={x + 12} y={y + 52} fill="#F8FAFC" fontSize="13.5" fontWeight="700">
                {st.title}
              </text>
              <text
                x={x + 12}
                y={y + 76}
                fill={st.color}
                fontSize="12.5"
                fontWeight="700"
                fontFamily="monospace"
              >
                {st.metric}
              </text>
              <text x={x + 12} y={y + 98} fill="#94A3B8" fontSize="10.5">
                {st.sub}
              </text>

              {idx < stages.length - 1 && (
                <line
                  x1={x + w + 2}
                  y1={y + h / 2}
                  x2={x + w + 18}
                  y2={y + h / 2}
                  stroke="#64748B"
                  strokeWidth="1.8"
                  markerEnd="url(#pipeArrow)"
                />
              )}
            </g>
          );
        })}

        <rect x="22" y="178" width="876" height="28" rx="7" fill="#0B1325" stroke="#1E293B" />
        <text x="460" y="196" textAnchor="middle" fill="#CBD5E1" fontSize="11.5" fontWeight="500">
          {isHi
            ? 'Gate Fail = Instant Reject (No Trade) · All 5 Gates Pass = High-Probability Sniper Trade with Pre-Locked Zero-Loss Plan'
            : 'Any Gate Failed = Trade Rejected Automatically · All 5 Gates Passed = Verified Sniper Entry + Pre-Locked Exit Blueprint'}
        </text>
      </svg>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 2 Graphic: 6-Factor Gem Selection Donut + 3-Tranche Entry SVG       */
/* -------------------------------------------------------------------------- */
const GemScoringGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  const radius = 74;
  const cx = 105;
  const cy = 105;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = GEM_SCORING_FACTORS.map((f) => {
    const dashLen = (f.maxPoints / 100) * circumference;
    const dashOffset = -((cumulative / 100) * circumference);
    cumulative += f.maxPoints;
    return { ...f, dashLen, dashOffset };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 flex flex-col justify-between">
        <div className="text-xs font-semibold text-slate-300 mb-2">
          {isHi ? '100-Point Gem Score Composition' : '100-Point Weighted Scoring Ring'}
        </div>
        <svg
          viewBox="0 0 210 210"
          className="w-full max-w-[240px] mx-auto h-auto"
          role="img"
          aria-label="100-Point Gem Scoring Model Donut"
        >
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#1E293B" strokeWidth="18" />
          <g transform={`rotate(-90 ${cx} ${cy})`}>
            {segments.map((seg) => (
              <circle
                key={seg.id}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="18"
                strokeDasharray={`${Math.max(1, seg.dashLen - 2.5)} ${circumference}`}
                strokeDashoffset={seg.dashOffset}
              />
            ))}
          </g>
          <text x={cx} y={cy - 10} textAnchor="middle" fill="#F8FAFC" fontSize="26" fontWeight="800" fontFamily="monospace">
            100
          </text>
          <text x={cx} y={cy + 9} textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="600">
            MAX SCORE
          </text>
          <text x={cx} y={cy + 27} textAnchor="middle" fill="#34D399" fontSize="10" fontWeight="700" fontFamily="monospace">
            ≥ 84 = GEM
          </text>
        </svg>

        <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between text-slate-300">
            <span>Once-in-a-Lifetime Gem</span>
            <span className="font-mono-num font-bold text-emerald-400">Score ≥ 84 · R:R ≥ 2.6x</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>High-Conviction Gem</span>
            <span className="font-mono-num font-semibold text-amber-400">Score 72 – 83</span>
          </div>
          <div className="flex items-center justify-between text-rose-400">
            <span>Overbought Auto-Block</span>
            <span className="font-mono-num font-bold">Weekly RSI ≥ 78 (Score 34)</span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 space-y-2.5 flex-1">
          {GEM_SCORING_FACTORS.map((factor) => (
            <div key={factor.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {isHi ? factor.labelHinglish : factor.label}
                </span>
                <span className="font-mono-num font-bold shrink-0" style={{ color: factor.color }}>
                  {factor.maxPoints} pts
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${(factor.maxPoints / 26) * 100}%`, backgroundColor: factor.color }}
                />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                {isHi ? factor.ruleHinglish : factor.rule}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-300 font-semibold mb-2">
            <span>{isHi ? '3-Tranche Staggered Gem Entry (Ek Saath 100% Nahi)' : '3-Tranche Staggered Gem Deployment'}</span>
            <span className="font-mono-num text-amber-400">Small 1.5–3% · Mid 3–5% · Large 8–14%</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-emerald-500/12 border border-emerald-500/30 py-2 px-2">
              <p className="font-mono-num text-sm font-extrabold text-emerald-400">40%</p>
              <p className="text-[11px] text-slate-200 font-semibold">Tranche 1</p>
              <p className="text-[10px] text-slate-400">{isHi ? 'Current 200-EMA Dip' : 'Initial Discount Dip'}</p>
            </div>
            <div className="rounded-lg bg-sky-500/12 border border-sky-500/30 py-2 px-2">
              <p className="font-mono-num text-sm font-extrabold text-sky-400">35%</p>
              <p className="text-[11px] text-slate-200 font-semibold">Tranche 2</p>
              <p className="text-[10px] text-slate-400">{isHi ? 'Deep Panic Support' : 'Deep Support Retest'}</p>
            </div>
            <div className="rounded-lg bg-amber-500/12 border border-amber-500/30 py-2 px-2">
              <p className="font-mono-num text-sm font-extrabold text-amber-400">25%</p>
              <p className="text-[11px] text-slate-200 font-semibold">Tranche 3</p>
              <p className="text-[10px] text-slate-400">{isHi ? 'Breakout Confirmation' : 'Trend Reclaim Confirm'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 3 Graphic: Lower Circuit Candlestick Anatomy (Responsive 2-Panel)   */
/* -------------------------------------------------------------------------- */
const LowerCircuitAnatomyGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl border border-rose-500/40 bg-[#130D17] p-3.5">
          <svg
            viewBox="0 0 430 226"
            className="w-full h-auto"
            role="img"
            aria-label="Falling Knife Blocked Candlestick Diagram"
          >
            <text x="10" y="22" fill="#FB7185" fontSize="12.5" fontWeight="700">
              {isHi ? 'BLOCKED · Falling-Knife Shield (NO ENTRY)' : 'BLOCKED · Falling-Knife Shield (REJECT_WEAK)'}
            </text>
            <text x="10" y="39" fill="#94A3B8" fontSize="10.5">
              {isHi ? 'Red candles new low par close · Lower wick < 25%' : 'Closing red at fresh lows · Lower wick < 25% · Zero buyers'}
            </text>

            {[
              { x: 42, top: 60, bot: 96, hi: 52, lo: 100 },
              { x: 90, top: 92, bot: 130, hi: 86, lo: 134 },
              { x: 138, top: 124, bot: 162, hi: 118, lo: 166 },
              { x: 186, top: 156, bot: 192, hi: 150, lo: 196 },
              { x: 234, top: 182, bot: 212, hi: 176, lo: 216 },
            ].map((c, i) => (
              <g key={i}>
                <line x1={c.x} y1={c.hi} x2={c.x} y2={c.lo} stroke="#FB7185" strokeWidth="2" />
                <rect x={c.x - 10} y={c.top} width="20" height={c.bot - c.top} rx="2" fill="#E11D48" />
              </g>
            ))}

            <rect x="276" y="84" width="142" height="88" rx="10" fill="#1F0B14" stroke="#F43F5E" strokeOpacity="0.6" />
            <text x="347" y="106" textAnchor="middle" fill="#FDA4AF" fontSize="11" fontWeight="700">
              SHIELD BLOCKED
            </text>
            <text x="347" y="125" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
              Score capped at 38
            </text>
            <text x="347" y="143" textAnchor="middle" fill="#94A3B8" fontSize="9.5">
              {isHi ? 'Bot reversal wick ka' : 'Waiting buyer defense'}
            </text>
            <text x="347" y="158" textAnchor="middle" fill="#94A3B8" fontSize="9.5">
              {isHi ? 'wait kar raha hai' : 'candle near floor'}
            </text>
          </svg>
        </div>

        <div className="rounded-xl border border-emerald-500/45 bg-[#0B181A] p-3.5">
          <svg
            viewBox="0 0 430 226"
            className="w-full h-auto"
            role="img"
            aria-label="Lower Circuit Floor Bounce Approved Candlestick Diagram"
          >
            <text x="10" y="22" fill="#34D399" fontSize="12.5" fontWeight="700">
              {isHi ? 'APPROVED · Floor Bounce (SNIPER LONG)' : 'APPROVED · Floor Bounce (ENTER_NOW_SNIPER)'}
            </text>
            <text x="10" y="39" fill="#94A3B8" fontSize="10.5">
              {isHi ? 'Flush (-12%..-42%) + Wick ≥ 34% + Vol ≥ 1.25x + RSI ≤ 48' : 'Capitulation (-12%..-42%) + Wick ≥ 34% + Vol ≥ 1.25x'}
            </text>

            <line x1="10" y1="194" x2="418" y2="194" stroke="#10B981" strokeDasharray="5 4" strokeOpacity="0.6" />
            <text x="14" y="210" fill="#6EE7B7" fontSize="9.5" fontFamily="monospace">
              24H CAPITULATION FLOOR DEFENDED
            </text>

            <g>
              <line x1="44" y1="58" x2="44" y2="126" stroke="#FB7185" strokeWidth="2" />
              <rect x="34" y="64" width="20" height="54" rx="2" fill="#E11D48" />

              <line x1="92" y1="112" x2="92" y2="174" stroke="#FB7185" strokeWidth="2" />
              <rect x="82" y="118" width="20" height="48" rx="2" fill="#E11D48" />

              <line x1="142" y1="140" x2="142" y2="194" stroke="#34D399" strokeWidth="2.5" />
              <rect x="132" y="142" width="20" height="18" rx="2" fill="#10B981" />

              <line x1="192" y1="108" x2="192" y2="150" stroke="#34D399" strokeWidth="2.5" />
              <rect x="182" y="114" width="20" height="30" rx="2" fill="#10B981" />

              <path d="M 202 120 Q 236 88 264 78" fill="none" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 3" />
              <circle cx="192" cy="118" r="5" fill="#FDE68A" stroke="#10B981" strokeWidth="2" />
            </g>

            <rect x="266" y="64" width="152" height="118" rx="10" fill="#0B221D" stroke="#10B981" strokeOpacity="0.55" />
            <text x="342" y="84" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontWeight="700">
              SNIPER ENTRY ARMED
            </text>
            <text x="342" y="104" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontFamily="monospace">
              Bounce +1.2% / +2.5%
            </text>
            <text x="342" y="122" textAnchor="middle" fill="#38BDF8" fontSize="10" fontFamily="monospace">
              Vol Surge ≥ 1.25x
            </text>
            <text x="342" y="140" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="monospace">
              Fast Split 45/35/20
            </text>
            <text x="342" y="158" textAnchor="middle" fill="#94A3B8" fontSize="9.5">
              Tight Trail 1.1%–2.6%
            </text>
            <text x="342" y="173" textAnchor="middle" fill="#FB7185" fontSize="9">
              Blocked if &gt; +7.5% chase
            </text>
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10 p-3.5">
          <p className="text-[11px] font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
            SPOT LOWER CIRCUIT LONG
          </p>
          <p className="text-xs font-bold text-slate-900 dark:text-white mt-1">
            -12% to -42% Flush + ≥ +1.2% Bounce
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
            {isHi
              ? 'Sirf Binance Spot listed pairs par Spot Bot BUY leta hai jab floor defense + volume surge confirm ho.'
              : 'Spot Bot buys verified Binance Spot USDT pairs once floor defense, reversal wick, and volume surge confirm.'}
          </p>
        </div>
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 dark:bg-sky-500/10 p-3.5">
          <p className="text-[11px] font-mono-num font-bold text-sky-700 dark:text-sky-400">
            FUTURES LOWER CIRCUIT LONG
          </p>
          <p className="text-xs font-bold text-slate-900 dark:text-white mt-1">
            -18% to -42% Flush + ≥ +2.5% Bounce
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
            {isHi
              ? 'Futures-only ya Futures listed pairs par deep flush bounce + hard ATR SL ke saath LONG lagta hai.'
              : 'Stricter -18% flush & +2.5% bounce requirement for Futures LONG with tight initial ATR stop-loss.'}
          </p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 dark:bg-rose-500/10 p-3.5">
          <p className="text-[11px] font-mono-num font-bold text-rose-700 dark:text-rose-400">
            CRASH DUMP SHORT (FUTURES ONLY)
          </p>
          <p className="text-xs font-bold text-slate-900 dark:text-white mt-1">
            -5.5% to -17.9% Active Breakdown
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
            {isHi
              ? 'Jab crash abhi chal raha ho aur price 24h lows par pinned ho, toh Futures Bot rebound nahi balki SHORT catch karta hai.'
              : 'When selling cascade is still accelerating near lows without floor absorption, Futures Bot trades Crash SHORT instead.'}
          </p>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 4 Graphic: 7-Point Sniper Blueprint + 6 Safety Shields Grid         */
/* -------------------------------------------------------------------------- */
const EntryAndShieldsGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  const checkpoints = [
    { k: 'MTF Trend', v: '1H & 4H EMA-20' },
    { k: 'Sniper Zone', v: '15m EMA-9/21 Dip' },
    { k: 'RSI Band', v: 'Oversold / Healthy' },
    { k: 'Volume', v: '≥ 1.25x Surge' },
    { k: 'Wick Ratio', v: 'Absorption ≥ 34%' },
    { k: 'Volatility', v: '15m ATR Calibrated' },
    { k: 'Gate Score', v: 'Confidence ≥ 78' },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold text-slate-100">
            {isHi ? '7-Point Technical Sniper Gate (Entry Se Pehle Mandatory Checks)' : '7-Point Technical Sniper Checklist (Pre-Entry Gate)'}
          </span>
          <span className="text-[11px] font-mono-num text-emerald-400">
            ALL CHECKS → SCORE ≥ 78/100 REQUIRED
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {checkpoints.map((cp, idx) => (
            <div
              key={cp.k}
              className="rounded-lg bg-[#111C33] border border-slate-800 px-2.5 py-2 text-center"
            >
              <p className="text-[10px] font-mono-num text-amber-400 font-bold">0{idx + 1}</p>
              <p className="text-xs font-bold text-white mt-0.5">{cp.k}</p>
              <p className="text-[10.5px] text-slate-300 mt-0.5">{cp.v}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {SAFETY_SHIELDS.map((shield, idx) => (
          <div
            key={shield.id}
            className={`rounded-xl border p-3.5 ${ACCENT_BORDER_MAP[shield.accent]}`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className={`font-mono-num font-bold ${ACCENT_TEXT_MAP[shield.accent]}`}>
                SHIELD 0{idx + 1}
              </span>
              <span className="text-slate-500 dark:text-slate-400 truncate">{shield.trigger}</span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">
              {isHi ? shield.titleHinglish : shield.title}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {isHi ? shield.protectionHinglish : shield.protection}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 5 Graphic: 3-Stage Zero-Loss Exit Ladder + CFO 30% Vault SVG        */
/* -------------------------------------------------------------------------- */
const CfoAndExitLadderGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 overflow-x-auto">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-slate-100">
            {isHi ? '3-Stage Profit Maximizer & Zero-Loss Break-Even Ladder' : '3-Stage Zero-Loss Exit & Uncapped Runner Trajectory'}
          </span>
          <span className="font-mono-num text-[11px] text-emerald-400">
            35% TP1 · 35% TP2 · 30% Runner
          </span>
        </div>
        <svg
          viewBox="0 0 620 245"
          className="w-full min-w-[480px] h-auto"
          role="img"
          aria-label="3-Stage Zero-Loss Profit Maximizer Trajectory Diagram"
        >
          <defs>
            <linearGradient id="runnerFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="620" height="245" rx="12" fill="#0B1120" />

          <line x1="42" y1="196" x2="598" y2="196" stroke="#1E293B" strokeDasharray="3 3" />
          <line x1="42" y1="158" x2="598" y2="158" stroke="#334155" strokeDasharray="4 4" />
          <line x1="42" y1="112" x2="598" y2="112" stroke="#1E293B" strokeDasharray="3 3" />
          <line x1="42" y1="62" x2="598" y2="62" stroke="#1E293B" strokeDasharray="3 3" />

          <line x1="215" y1="149" x2="592" y2="149" stroke="#34D399" strokeWidth="1.6" strokeDasharray="6 4" />
          <text
            x="590"
            y="162"
            textAnchor="end"
            fill="#6EE7B7"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="700"
            style={{ paintOrder: 'stroke', stroke: '#0B1120', strokeWidth: 4 }}
          >
            FEE-CLEARED ZERO-LOSS BE (+0.32% Spot / +0.25% Fut)
          </text>

          <path
            d="M 215 149 L 330 149 L 330 120 L 430 120 L 430 88 L 530 88 L 530 68 L 575 68"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="2"
            strokeDasharray="4 3"
          />

          <path
            d="M 55 162 C 110 154, 155 132, 215 112 C 265 96, 295 104, 345 78 C 405 46, 460 54, 525 32 L 575 56 L 575 196 L 55 196 Z"
            fill="url(#runnerFill)"
          />
          <path
            d="M 55 162 C 110 154, 155 132, 215 112 C 265 96, 295 104, 345 78 C 405 46, 460 54, 525 32 L 575 56"
            fill="none"
            stroke="#10B981"
            strokeWidth="3"
          />

          <line x1="55" y1="196" x2="215" y2="196" stroke="#FB7185" strokeWidth="2" />
          <text x="58" y="212" fill="#FDA4AF" fontSize="9.5" fontFamily="monospace">
            Initial ATR SL (Futures)
          </text>

          <circle cx="55" cy="162" r="5" fill="#38BDF8" stroke="#0B1120" strokeWidth="2" />
          <text x="58" y="152" fill="#7DD3FC" fontSize="10.5" fontWeight="700">
            ENTRY
          </text>

          <circle cx="215" cy="112" r="6" fill="#34D399" stroke="#0B1120" strokeWidth="2" />
          <rect x="150" y="72" width="128" height="32" rx="6" fill="#0D2620" stroke="#10B981" strokeOpacity="0.6" />
          <text x="214" y="86" textAnchor="middle" fill="#6EE7B7" fontSize="10" fontWeight="700">
            TP1 · Book 35%
          </text>
          <text x="214" y="99" textAnchor="middle" fill="#CBD5E1" fontSize="9">
            Lock Zero-Loss BE
          </text>

          <circle cx="345" cy="78" r="6" fill="#F59E0B" stroke="#0B1120" strokeWidth="2" />
          <rect x="288" y="34" width="114" height="32" rx="6" fill="#241B0B" stroke="#F59E0B" strokeOpacity="0.6" />
          <text x="345" y="48" textAnchor="middle" fill="#FDE68A" fontSize="10" fontWeight="700">
            TP2 · Book 35%
          </text>
          <text x="345" y="61" textAnchor="middle" fill="#CBD5E1" fontSize="9">
            Realized Gains Safe
          </text>

          <circle cx="525" cy="32" r="6" fill="#A78BFA" stroke="#0B1120" strokeWidth="2" />
          <rect x="444" y="172" width="154" height="58" rx="8" fill="#131B2E" stroke="#F59E0B" strokeOpacity="0.5" />
          <text x="521" y="189" textAnchor="middle" fill="#FDE68A" fontSize="10" fontWeight="700">
            STAGE 3 · 30% RUNNER
          </text>
          <text x="521" y="204" textAnchor="middle" fill="#CBD5E1" fontSize="9.2">
            {isHi ? 'Stop sirf UPAR trail hota hai' : 'Profit-only trailing stop'}
          </text>
          <text x="521" y="218" textAnchor="middle" fill="#6EE7B7" fontSize="9.2">
            {isHi ? 'Kabhi BE ke niche nahi girta' : 'Never drops below BE floor'}
          </text>
        </svg>
      </div>

      <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 flex flex-col justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono-num font-bold text-amber-600 dark:text-amber-400">
            CFO CAPITAL GOVERNANCE
          </p>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
            {isHi ? 'Account Capital Kaise Protect Hota Hai?' : 'Portfolio Allocation & Custody Shield'}
          </h4>

          <div className="mt-3 space-y-1.5">
            <div className="flex justify-between text-[11px] font-mono-num font-bold">
              <span className="text-emerald-600 dark:text-emerald-400">30% Safety Vault</span>
              <span className="text-sky-600 dark:text-sky-400">70% Active Desk</span>
            </div>
            <div className="h-3.5 rounded-lg overflow-hidden flex border border-slate-200 dark:border-slate-700">
              <div className="w-[30%] bg-emerald-500" />
              <div className="w-[70%] bg-sky-500/80" />
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {isHi
                ? '30% capital hamesha untouched reserve rehta hai — kabhi 100% account ek trade me risk nahi hota.'
                : '30% reserve stays untouched at all times—the bot never exposes 100% of equity.'}
            </p>
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Half-Kelly Dynamic Sizing</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {isHi
                ? 'Winning streak me controlled Compound Mode; drawdown me auto Defensive Lockdown.'
                : 'Scales size up only on verified positive expectancy; shrinks immediately during drawdowns.'}
            </p>
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Non-Custodial · Withdrawals OFF</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {isHi
                ? '100% funds aapke apne Binance wallet me safe rehte hain — bot kabhi withdrawal nahi kar sakta.'
                : 'Funds remain 100% inside the user’s Binance account; API keys strictly disable withdrawals.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 6 Graphic: Daily Self-Evolving Local Super Brain Loop SVG           */
/* -------------------------------------------------------------------------- */
const SuperBrainLoopGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 flex items-center justify-center">
        <svg
          viewBox="0 0 520 270"
          className="w-full max-w-[520px] h-auto"
          role="img"
          aria-label="Local Quantitative Super Brain Daily Feedback Loop"
        >
          <rect x="0" y="0" width="520" height="270" rx="14" fill="#0A1020" />
          <ellipse cx="260" cy="135" rx="166" ry="86" fill="none" stroke="#334155" strokeWidth="1.8" strokeDasharray="6 5" />

          <circle cx="260" cy="135" r="52" fill="#111C33" stroke="#F59E0B" strokeWidth="2" />
          <text x="260" y="128" textAnchor="middle" fill="#FDE68A" fontSize="11.5" fontWeight="800">
            SUPER BRAIN
          </text>
          <text x="260" y="144" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontFamily="monospace">
            100% LOCAL · $0 API
          </text>
          <text x="260" y="158" textAnchor="middle" fill="#94A3B8" fontSize="8.8">
            IQ 118 → 200
          </text>

          <rect x="172" y="14" width="176" height="46" rx="10" fill="#10221D" stroke="#10B981" strokeOpacity="0.65" />
          <text x="260" y="34" textAnchor="middle" fill="#6EE7B7" fontSize="10.5" fontWeight="700">
            1. Live &amp; Paper Execution
          </text>
          <text x="260" y="49" textAnchor="middle" fill="#CBD5E1" fontSize="9">
            Spot · Futures · Lower Circuit
          </text>

          <rect x="352" y="110" width="154" height="50" rx="10" fill="#231219" stroke="#FB7185" strokeOpacity="0.65" />
          <text x="429" y="130" textAnchor="middle" fill="#FDA4AF" fontSize="10.5" fontWeight="700">
            2. Loss Autopsy
          </text>
          <text x="429" y="146" textAnchor="middle" fill="#CBD5E1" fontSize="9">
            Shakeout · Tilt · Fee Drag
          </text>

          <rect x="166" y="210" width="188" height="46" rx="10" fill="#121B32" stroke="#38BDF8" strokeOpacity="0.65" />
          <text x="260" y="230" textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontWeight="700">
            3. Pattern DNA &amp; Crowd Shields
          </text>
          <text x="260" y="245" textAnchor="middle" fill="#CBD5E1" fontSize="9">
            10 Universal Retail Traps Blocked
          </text>

          <rect x="14" y="110" width="154" height="50" rx="10" fill="#211B0D" stroke="#F59E0B" strokeOpacity="0.65" />
          <text x="91" y="130" textAnchor="middle" fill="#FDE68A" fontSize="10.5" fontWeight="700">
            4. Adaptive Tuning
          </text>
          <text x="91" y="146" textAnchor="middle" fill="#CBD5E1" fontSize="9">
            Cooldown · Trail · Size Boost
          </text>
        </svg>
      </div>

      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 flex flex-col justify-between gap-3">
        <div className="space-y-3">
          <div>
            <p className="text-[11px] font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
              SELF-LEARNING AUTOPSY
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
              {isHi
                ? 'Har losing trade ka automatic diagnosis hota hai: Tight-SL Shakeout, False Breakout, Revenge Re-Entry ya Fee Erosion — aur turant rule update hota hai.'
                : 'Every closed loss is automatically classified (Tight-SL Shakeout, False Breakout, Premature Tilt, Fee Drag) and converted into active guardrails.'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-mono-num font-bold text-amber-600 dark:text-amber-400">
              {isHi ? 'DUSRO KI GALTIYO SE SIKHNA (10 CROWD SHIELDS)' : '10 UNIVERSAL CROWD-MISTAKE SHIELDS'}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
              {isHi
                ? 'Day-1 se hi retail traders ki 10 sabse badi galtiyan (crowded leverage, chasing green wicks, revenge trades, weak UTC chop) pre-blocked rehti hain.'
                : 'Pre-armed from Day 1 against the 10 most expensive retail mistakes—overcrowded funding squeezes, blow-off chasing, tilt re-entries, and low-edge fee chop.'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-mono-num font-bold text-sky-600 dark:text-sky-400">
              PROFIT COMPOUNDING (UP TO 1.25x)
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
              {isHi
                ? 'Jo coins aur setups consistent green runners de rahe hain, brain unka TP target optimize karke un par priority aur size boost (up to 1.25x) deta hai.'
                : 'Tracks fast runners and missed upside to widen TP targets, tighten trailing callbacks, and prioritize proven winning symbols up to 1.25x.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 01 Graphic: Complete Platform Blueprint (All 8 App Specialties)     */
/* -------------------------------------------------------------------------- */
const PlatformBlueprintGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  const edition = PRESENTATION_EDITIONS[isHi ? 'hinglish' : 'en'];
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-mono-num font-bold text-amber-400">
            {edition.badge}
          </p>
          <p className="text-xs sm:text-sm font-semibold text-white">
            {isHi ? 'Kiske Liye: ' : 'Tailored For: '}
            <span className="text-emerald-400">{edition.audience}</span>
          </p>
        </div>
        <p className="text-[11px] text-slate-300 max-w-md leading-relaxed">
          {edition.tagline}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {APP_SPECIALTY_MODULES.map((mod) => (
          <article
            key={mod.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1528] p-3.5 flex flex-col justify-between gap-2.5"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className={`font-mono-num font-bold ${ACCENT_TEXT_MAP[mod.accent]}`}>
                  {mod.num} · {mod.tabName}
                </span>
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                {isHi ? mod.titleNormal : mod.titlePro}
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {isHi ? mod.summaryNormal : mod.summaryPro}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <p className="text-[10.5px] font-mono-num font-semibold text-slate-700 dark:text-amber-300">
                {isHi ? mod.metricNormal : mod.metricPro}
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 08 Graphic: Global Markets, Forensic Radar, Validation & AI Advisor */
/* -------------------------------------------------------------------------- */
const MarketsAndAdvisorGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
      {MARKET_AND_VALIDATION_SPECIALTIES.map((item, idx) => (
        <article
          key={item.id}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1528] p-4 flex flex-col justify-between gap-2.5"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-mono-num font-bold text-amber-700 dark:text-amber-400">
                0{idx + 1} · {item.tag}
              </span>
              <span className="font-mono-num text-emerald-700 dark:text-emerald-400 font-semibold truncate">
                {item.metric}
              </span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
              {isHi ? item.titleNormal : item.titlePro}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isHi ? item.detailNormal : item.detailPro}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Slide 09 Graphic: Treasury, Non-Custodial Security + Scannable QR Codes   */
/* -------------------------------------------------------------------------- */
const TreasurySecurityAndQrGraphic: React.FC<{ isHi: boolean }> = ({ isHi }) => {
  const appUrl = React.useMemo(() => resolveAppDownloadUrl(), []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {TREASURY_SECURITY_ITEMS.map((item) => (
          <article
            key={item.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1528] p-4 space-y-2"
          >
            <p className="text-[11px] font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
              {item.category}
            </p>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
              {isHi ? item.titleNormal : item.titlePro}
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {(isHi ? item.pointsNormal : item.pointsPro).map((pt) => (
                <li key={pt} className="flex items-start gap-2">
                  <span className="text-amber-500 font-bold mt-0.5">•</span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      {/* Live Scannable QR Codes & Direct Access Links (Also Embedded in Both Watermarked PDFs) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          data-testid="slide-app-qr-card"
          className="rounded-xl border border-emerald-500/35 bg-slate-950 p-4 flex items-center gap-4"
        >
          <QrCodeSvg
            value={appUrl}
            size={96}
            label="QR code to open or install Smart Investment AI Research app"
          />
          <div className="min-w-0 space-y-1.5">
            <p className="text-[11px] font-mono-num font-bold text-emerald-400">
              {isHi ? 'APP DOWNLOAD / LAUNCH QR' : 'OFFICIAL APP LAUNCH & PWA QR'}
            </p>
            <h4 className="text-sm font-bold text-white">
              {isHi ? 'Phone Se Scan Karke App Kholein' : 'Scan To Launch / Install Web App'}
            </h4>
            <p className="text-[11px] text-slate-300 truncate">{appUrl}</p>
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300"
            >
              <span>{isHi ? 'Direct App Link Kholein' : 'Open App Link'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {(() => {
          const activeBinanceOffer = getActiveBinanceOnboardingOffer();
          return (
            <div
              data-testid="slide-binance-qr-card"
              className="rounded-xl border border-amber-500/35 bg-slate-950 p-4 flex items-center gap-4"
            >
              <QrCodeSvg
                value={activeBinanceOffer.url}
                size={96}
                label={
                  activeBinanceOffer.isDecemberPromo
                    ? 'QR code for Binance December Referral Tournament'
                    : 'QR code for Binance Refer2Earn USDC onboarding'
                }
              />
              <div className="min-w-0 space-y-1.5">
                <p className="text-[11px] font-mono-num font-bold text-amber-400">
                  {activeBinanceOffer.isDecemberPromo
                    ? `BINANCE DEC OFFER (ENDS 31 DEC) · CODE: ${activeBinanceOffer.code}`
                    : `BINANCE REFER2EARN · CODE: ${activeBinanceOffer.code}`}
                </p>
                <h4 className="text-sm font-bold text-white">
                  {isHi
                    ? activeBinanceOffer.isDecemberPromo
                      ? 'Binance December Offer Join Karein & USDC Paayein'
                      : 'Binance Account Kholein & USDC Paayein'
                    : activeBinanceOffer.isDecemberPromo
                      ? 'Join Binance December Tournament & Claim USDC'
                      : 'Open Binance Account & Claim USDC'}
                </h4>
                <p className="text-[11px] text-slate-300">
                  {isHi
                    ? 'QR scan karein ya click karein — API me Withdrawals hamesha OFF rakhein.'
                    : 'Scan or click to register and unlock USDC rewards (API Withdrawals OFF).'}
                </p>
                <a
                  href={activeBinanceOffer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300"
                >
                  <span>
                    {isHi
                      ? activeBinanceOffer.isDecemberPromo
                        ? 'December Tournament Link Kholein'
                        : 'Binance Referral Link Kholein'
                      : activeBinanceOffer.isDecemberPromo
                        ? 'Join December Tournament'
                        : 'Claim Binance Refer2Earn'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Reusable Auto-Advancing Visual Slides Deck (Inline on Home + Inside Modal)*/
/* -------------------------------------------------------------------------- */
export interface PresentationSlidesDeckProps {
  initialSlideIndex?: number;
  autoPlaySlides?: boolean;
  suppressAutoplay?: boolean;
  slideIntervalSec?: number;
  variant?: 'inline' | 'modal';
  controlledLang?: PresentationLanguage;
  onControlledLangChange?: (lang: PresentationLanguage) => void;
  controlledSlideIndex?: number;
  onControlledSlideIndexChange?: (idx: number) => void;
  onJumpToVideo?: () => void;
}

export const PresentationSlidesDeck: React.FC<PresentationSlidesDeckProps> = ({
  initialSlideIndex = 0,
  autoPlaySlides = true,
  suppressAutoplay = false,
  slideIntervalSec = 8,
  variant = 'inline',
  controlledLang,
  onControlledLangChange,
  controlledSlideIndex,
  onControlledSlideIndexChange,
  onJumpToVideo,
}) => {
  const deckContainerRef = React.useRef<HTMLDivElement | null>(null);
  const [internalSlideIndex, setInternalSlideIndex] = React.useState(initialSlideIndex);
  const [internalLang, setInternalLang] = React.useState<PresentationLanguage>('en');
  const [qaCategory, setQaCategory] = React.useState<ExpertQaCategory>('all');
  const [qaSearch, setQaSearch] = React.useState('');
  const [showProQaInHinglish, setShowProQaInHinglish] = React.useState(false);
  const [downloadingEdition, setDownloadingEdition] = React.useState<PresentationLanguage | null>(null);
  const [downloadNotice, setDownloadNotice] = React.useState<string | null>(null);
  const [autoplayEnabled, setAutoplayEnabled] = React.useState<boolean>(autoPlaySlides);
  const [isInView, setIsInView] = React.useState<boolean>(variant === 'modal');
  const [isSearchFocused, setIsSearchFocused] = React.useState(false);
  const [elapsedMs, setElapsedMs] = React.useState(0);
  const elapsedMsRef = React.useRef(0);

  const slideIndex = controlledSlideIndex ?? internalSlideIndex;
  const setSlideIndex = React.useCallback(
    (updater: number | ((prev: number) => number)) => {
      const nextIdx =
        typeof updater === 'function' ? updater(slideIndex) : updater;
      const bounded =
        ((nextIdx % PRESENTATION_SLIDES.length) + PRESENTATION_SLIDES.length) %
        PRESENTATION_SLIDES.length;
      if (onControlledSlideIndexChange) {
        onControlledSlideIndexChange(bounded);
      } else {
        setInternalSlideIndex(bounded);
      }
      elapsedMsRef.current = 0;
      setElapsedMs(0);
    },
    [slideIndex, onControlledSlideIndexChange],
  );

  React.useEffect(() => {
    elapsedMsRef.current = 0;
    setElapsedMs(0);
  }, [slideIndex]);

  const lang = controlledLang ?? internalLang;
  const setLang = (next: PresentationLanguage) => {
    if (onControlledLangChange) onControlledLangChange(next);
    else setInternalLang(next);
  };

  // Observe inline visibility so slides automatically begin advancing as soon as the user reaches the slides screen
  React.useEffect(() => {
    if (variant === 'modal') {
      setIsInView(true);
      return;
    }
    const el = deckContainerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInView(entry.isIntersecting && entry.intersectionRatio >= 0.15);
      },
      { threshold: [0, 0.15, 0.35] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [variant]);

  const intervalMs = Math.max(3000, slideIntervalSec * 1000);
  const isActivelyAutoplaying =
    autoplayEnabled && !suppressAutoplay && isInView && !isSearchFocused;

  const setSlideIndexRef = React.useRef(setSlideIndex);
  React.useEffect(() => {
    setSlideIndexRef.current = setSlideIndex;
  }, [setSlideIndex]);

  // Smooth next -> next slide auto-advance loop (never update parent inside a state updater)
  React.useEffect(() => {
    if (!isActivelyAutoplaying) return;
    const stepMs = 100;
    const timer = window.setInterval(() => {
      const next = elapsedMsRef.current + stepMs;
      if (next >= intervalMs) {
        elapsedMsRef.current = 0;
        setElapsedMs(0);
        setSlideIndexRef.current((cur) => (cur + 1) % PRESENTATION_SLIDES.length);
      } else {
        elapsedMsRef.current = next;
        setElapsedMs(next);
      }
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [isActivelyAutoplaying, intervalMs]);

  const isHi = lang === 'hinglish';
  const currentSlide = PRESENTATION_SLIDES[slideIndex] ?? PRESENTATION_SLIDES[0];
  const filteredQa = filterExpertQa(EXPERT_PROBABILITY_QA, qaCategory, qaSearch);
  const filteredNormalQa = filterNormalUserQa(NORMAL_USER_HINGLISH_QA, qaSearch);
  const remainingSec = Math.max(1, Math.ceil((intervalMs - elapsedMs) / 1000));
  const progressPct = Math.min(100, Math.round((elapsedMs / intervalMs) * 100));

  const handleDownloadPdf = async (edition: PresentationLanguage) => {
    if (downloadingEdition) return;
    setDownloadingEdition(edition);
    setDownloadNotice(null);
    try {
      const { filename, pageCount } = await downloadPresentationPdf(edition);
      setDownloadNotice(
        `Downloaded ${filename} (${pageCount} widescreen slides · Watermarked · App & Binance QR Codes included).`
      );
    } catch {
      setDownloadNotice('Unable to generate PDF in this browser session. Please retry.');
    } finally {
      setDownloadingEdition(null);
    }
  };

  return (
    <div
      ref={deckContainerRef}
      data-testid={variant === 'inline' ? 'home-slides-deck' : 'modal-slides-deck'}
      data-slide-id={currentSlide.id}
      data-slide-index={slideIndex}
      data-edition={lang}
      data-autoplay-active={isActivelyAutoplaying ? 'true' : 'false'}
      className={
        variant === 'inline'
          ? 'rounded-2xl bg-white dark:bg-[#090F1E] border border-slate-200 dark:border-amber-500/30 shadow-sm overflow-hidden flex flex-col'
          : 'flex flex-col flex-1 min-h-0'
      }
    >
      {/* Inline Header (shown when rendered directly on Home tab below Video Presentation) */}
      {variant === 'inline' && (
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B1222] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
                <Presentation className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 dark:text-[#FDE68A] truncate">
                  Complete Platform Presentation (Slides 01–{PRESENTATION_SLIDES.length}) · Dual Edition + PDFs
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Slide {currentSlide.number} of {PRESENTATION_SLIDES.length} · Separate English (Pro) &amp; Hinglish (Normal Users) Decks with QR Codes &amp; Watermark
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="slides-autoplay-toggle"
                onClick={() => setAutoplayEnabled((prev) => !prev)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors border ${
                  autoplayEnabled
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                {autoplayEnabled ? (
                  <>
                    <Pause className="w-3 h-3 fill-current" />
                    <span>Autoplay ON · {remainingSec}s</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>Autoplay Paused</span>
                  </>
                )}
              </button>

              {/* Separate Audience Edition Switcher */}
              <div
                role="group"
                aria-label="Presentation audience edition"
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700"
              >
                <button
                  type="button"
                  data-testid="inline-deck-lang-en"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Pro Edition (English)
                </button>
                <button
                  type="button"
                  data-testid="inline-deck-lang-hinglish"
                  onClick={() => setLang('hinglish')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    lang === 'hinglish'
                      ? 'bg-white dark:bg-[#0D6E4F] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Normal Users (Hinglish)
                </button>
              </div>
            </div>
          </div>

          {/* Dedicated Downloadable PDF Presentation Files Bar (Pro English + Normal Hinglish) */}
          <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
              <QrCode className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                Downloadable Widescreen PDFs · Brand Watermark + App Download &amp; Binance Refer2Earn QR Codes
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="download-pro-pdf-btn"
                disabled={downloadingEdition !== null}
                onClick={() => void handleDownloadPdf('en')}
                className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-60"
              >
                {downloadingEdition === 'en' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>Pro PDF (English)</span>
              </button>

              <button
                type="button"
                data-testid="download-hinglish-pdf-btn"
                disabled={downloadingEdition !== null}
                onClick={() => void handleDownloadPdf('hinglish')}
                className="h-8 px-3 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-60"
              >
                {downloadingEdition === 'hinglish' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>Normal PDF (Hinglish)</span>
              </button>
            </div>
          </div>

          {downloadNotice && (
            <div
              data-testid="pdf-download-status"
              className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{downloadNotice}</span>
            </div>
          )}
        </div>
      )}

      {/* Slide Index Tab Strip */}
      <div
        role="tablist"
        aria-label="Presentation slides"
        className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 overflow-x-auto shrink-0 bg-white dark:bg-[#090F1E]"
      >
        <div className="flex items-center gap-1.5">
          {PRESENTATION_SLIDES.map((s, idx) => {
            const active = idx === slideIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`deck-slide-tab-${s.id}`}
                onClick={() => setSlideIndex(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="font-mono-num opacity-75 mr-1.5">{s.number}</span>
                {isHi ? s.shortTitleHinglish : s.shortTitle}
              </button>
            );
          })}
        </div>

        {variant === 'modal' && (
          <button
            type="button"
            data-testid="modal-slides-autoplay-toggle"
            onClick={() => setAutoplayEnabled((prev) => !prev)}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border ${
              autoplayEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
            }`}
          >
            {autoplayEnabled ? (
              <>
                <Pause className="w-3 h-3 fill-current" />
                <span>Auto {remainingSec}s</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>Auto Off</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Live Autoplay Progress Rail */}
      <div className="h-1 w-full bg-slate-100 dark:bg-slate-800/90 overflow-hidden shrink-0">
        <div
          className={`h-full transition-[width] duration-100 ease-linear ${
            isActivelyAutoplaying ? 'bg-amber-500' : 'bg-slate-400 dark:bg-slate-600'
          }`}
          style={{ width: `${autoplayEnabled ? progressPct : 0}%` }}
        />
      </div>

      {/* Slide Content Stage */}
      <div
        className={
          variant === 'modal'
            ? 'flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5'
            : 'px-4 sm:px-6 py-5 space-y-5'
        }
      >
        <div className="space-y-1">
          <p className="text-xs font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
            SLIDE {currentSlide.number} ·{' '}
            {(isHi ? currentSlide.shortTitleHinglish : currentSlide.shortTitle).toUpperCase()}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white text-balance">
            {isHi ? currentSlide.titleHinglish : currentSlide.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
            {isHi ? currentSlide.subtitleHinglish : currentSlide.subtitle}
          </p>
        </div>

        {currentSlide.id === 'platform-blueprint' && <PlatformBlueprintGraphic isHi={isHi} />}

        {currentSlide.id === 'architecture' && (
          <div className="space-y-4">
            <PipelineFlowGraphic isHi={isHi} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1528] p-4">
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {isHi ? 'New Users Ke Liye 20-Second Summary' : '20-Second Pitch for New Investors'}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {isHi
                    ? 'Yeh bot 24/7 disciplined trader ki tarah kaam karta hai — na FOMO me top par buy karta hai, na girte hue coin me blindly jump karta hai. 5 strict safety gates pass hone par hi entry leta hai aur TP1 hit hote hi trade ko Zero-Loss Break-Even par lock kar deta hai.'
                    : 'The bot operates like a 24/7 disciplined desk—never chasing vertical pumps or catching falling knives. It only enters when all 5 gates confirm, immediately locks Zero-Loss Break-Even at TP1, and keeps funds inside your own Binance account.'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1528] p-4">
                <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                  {isHi
                    ? 'Market Experts & Financial Managers Ke Liye Summary'
                    : '20-Second Pitch for Market Experts & Quants'}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {isHi
                    ? '100% deterministic local quant engine: 15m EMA-9/21 pullback sniper aligned with 1H/4H EMA-20 trend, ATR volatility scaling, ≥1.25x volume absorption, funding/crowd squeeze guards, 30% Vault + Half-Kelly sizing, aur 3-tier staged exits (35/35/30) with automated post-mortem cooldowns.'
                    : '100% deterministic local quantitative engine: 15m EMA-9/21 pullback sniper aligned to 1H/4H EMA-20 trend, ATR-normalized stops, ≥1.25x volume absorption, funding squeeze guards, 30% Vault + Half-Kelly risk governance, and 3-stage exits validated on a 1:1 $10k Paper Bot.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {currentSlide.id === 'gem-selection' && <GemScoringGraphic isHi={isHi} />}
        {currentSlide.id === 'lower-circuit' && <LowerCircuitAnatomyGraphic isHi={isHi} />}
        {currentSlide.id === 'entry-shields' && <EntryAndShieldsGraphic isHi={isHi} />}
        {currentSlide.id === 'cfo-exit' && <CfoAndExitLadderGraphic isHi={isHi} />}
        {currentSlide.id === 'super-brain' && <SuperBrainLoopGraphic isHi={isHi} />}
        {currentSlide.id === 'markets-advisor' && <MarketsAndAdvisorGraphic isHi={isHi} />}
        {currentSlide.id === 'treasury-security' && <TreasurySecurityAndQrGraphic isHi={isHi} />}

        {currentSlide.id === 'expert-qa' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              {isHi && !showProQaInHinglish ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Normal Users Everyday Guide ({filteredNormalQa.length} Q&amp;As)
                  </span>
                  <button
                    type="button"
                    data-testid="toggle-pro-qa-hinglish"
                    onClick={() => setShowProQaInHinglish(true)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-amber-500/50"
                  >
                    Switch to 10 Pro/Expert Q&amp;As
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {isHi && (
                    <button
                      type="button"
                      onClick={() => setShowProQaInHinglish(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap"
                    >
                      ← Simple User Q&amp;A
                    </button>
                  )}
                  {(
                    [
                      ['all', `All Questions (${EXPERT_PROBABILITY_QA.length})`],
                      ['probability', 'Probability & Math'],
                      ['risk', 'Risk & Drawdown'],
                      ['execution', 'Execution & Custody'],
                    ] as [ExpertQaCategory, string][]
                  ).map(([cat, label]) => (
                    <button
                      key={cat}
                      type="button"
                      data-testid={`qa-filter-${cat}`}
                      onClick={() => {
                        setQaCategory(cat);
                        elapsedMsRef.current = 0;
                        setElapsedMs(0);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        qaCategory === cat
                          ? 'bg-[#0D6E4F] text-white'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={qaSearch}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
                  onChange={(e) => setQaSearch(e.target.value)}
                  placeholder={
                    isHi ? 'Search safety, crash, fees, Paper Bot...' : 'Search expectancy, crash, fees...'
                  }
                  className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1528] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                />
              </div>
            </div>

            {isHi && !showProQaInHinglish ? (
              filteredNormalQa.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
                  Koi matching sawal nahi mila. Search clear karke dekhein.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredNormalQa.map((item, idx) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1528] p-4 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            Q{idx + 1} · {item.topic}
                          </span>
                          <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                            {item.badge}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {item.questionHinglish}
                        </h4>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          {item.answerHinglish}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )
            ) : filteredQa.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
                No matching questions found. Try clearing your search filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredQa.map((item, idx) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1528] p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          Q{idx + 1} · {item.audienceTag}
                        </span>
                        <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                          {item.probabilityMetric}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {isHi ? item.questionHinglish : item.question}
                      </h4>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {isHi ? item.answerHinglish : item.answer}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Navigation Controls */}
      <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B1222] flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          data-testid="deck-prev-btn"
          onClick={() => setSlideIndex((prev) => prev - 1)}
          className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500/40 inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        {onJumpToVideo && (
          <button
            type="button"
            onClick={onJumpToVideo}
            className="text-xs font-bold text-amber-700 dark:text-[#FDE68A] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Watch Video ↑</span>
            <span className="hidden sm:inline">
              {variant === 'inline'
                ? isHi
                  ? 'Upar Complete Explainer Video Dekhein ↑'
                  : 'Back to Complete Explainer Video Above ↑'
                : isHi
                  ? 'Complete Explainer Video Dekhein →'
                  : 'Watch Complete Explainer Video →'}
            </span>
          </button>
        )}

        <button
          type="button"
          data-testid="deck-next-btn"
          onClick={() => setSlideIndex((prev) => prev + 1)}
          className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <span>
            {slideIndex === PRESENTATION_SLIDES.length - 1
              ? 'Slide 01'
              : slideIndex === PRESENTATION_SLIDES.length - 2
                ? 'Expert Q&A'
                : 'Next Slide'}
          </span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Main Interactive Graphical Presentation & Motivational Video Modal        */
/* -------------------------------------------------------------------------- */
export const BotAndGemPresentationModal: React.FC<Props> = ({
  open,
  initialSlideIndex = 0,
  initialMode = 'slides',
  preferredCountry = 'US',
  onClose,
}) => {
  const [mode, setMode] = React.useState<PresentationModalMode>(initialMode);
  const [slideIndex, setSlideIndex] = React.useState(initialSlideIndex);
  const [lang, setLang] = React.useState<PresentationLanguage>('en');
  const [downloadingEdition, setDownloadingEdition] = React.useState<PresentationLanguage | null>(null);
  const [modalPdfNotice, setModalPdfNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setSlideIndex(initialSlideIndex);
      setMode(initialMode);
    }
  }, [open, initialSlideIndex, initialMode]);

  React.useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (mode === 'slides') {
        if (e.key === 'ArrowRight') {
          setSlideIndex((prev) => (prev + 1) % PRESENTATION_SLIDES.length);
        }
        if (e.key === 'ArrowLeft') {
          setSlideIndex((prev) => (prev - 1 + PRESENTATION_SLIDES.length) % PRESENTATION_SLIDES.length);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, mode, onClose]);

  if (!open) return null;

  const isHi = lang === 'hinglish';
  const currentSlide = PRESENTATION_SLIDES[slideIndex] ?? PRESENTATION_SLIDES[0];

  const handleModalDownloadPdf = async (edition: PresentationLanguage) => {
    if (downloadingEdition) return;
    setDownloadingEdition(edition);
    setModalPdfNotice(null);
    try {
      const { filename, pageCount } = await downloadPresentationPdf(edition);
      setModalPdfNotice(
        `Downloaded ${filename} (${pageCount} slides · Watermarked · App & Binance QR Codes included).`
      );
    } catch {
      setModalPdfNotice('Unable to generate PDF in this browser session. Please retry.');
    } finally {
      setDownloadingEdition(null);
    }
  };

  return (
    <div
      data-testid="presentation-deck-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Complete Platform Presentation & Motivational Video Studio"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 lg:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl max-h-[94vh] flex flex-col rounded-2xl bg-white dark:bg-[#090F1E] border border-slate-200 dark:border-amber-500/30 shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="px-3.5 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 shrink-0 bg-slate-50/80 dark:bg-[#0B1222]">
          <div className="flex items-center justify-between gap-2 min-w-0 w-full lg:w-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
                {mode === 'video' ? (
                  <Film className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
                ) : (
                  <Presentation className="w-4 h-4 text-amber-600 dark:text-[#F5D06F]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 dark:text-[#FDE68A] truncate">
                  Complete Platform Deck (Pro English &amp; Normal Hinglish) + Video
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {mode === 'video'
                    ? 'Complete HD Explainer Video · Locked Male/Female Studio Voice + Part 1–8 Export'
                    : `Slide ${currentSlide.number} of ${PRESENTATION_SLIDES.length} · Downloadable Watermarked PDFs with QR Codes`}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="deck-close-btn-mobile"
              onClick={onClose}
              aria-label="Close presentation"
              className="lg:hidden w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full lg:w-auto lg:justify-end">
            {/* Slides vs Motivational Video Switch */}
            <div
              role="group"
              aria-label="Presentation format"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700"
            >
              <button
                type="button"
                data-testid="deck-mode-slides"
                onClick={() => setMode('slides')}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  mode === 'slides'
                    ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>Slides ({PRESENTATION_SLIDES.length})</span>
              </button>
              <button
                type="button"
                data-testid="deck-mode-video"
                onClick={() => setMode('video')}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  mode === 'video'
                    ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span className="sm:hidden">Video</span>
                <span className="hidden sm:inline">Motivational Video</span>
              </button>
            </div>

            {/* Slides Audience Edition Toggle */}
            {mode === 'slides' && (
              <div
                role="group"
                aria-label="Presentation edition"
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700"
              >
                <button
                  type="button"
                  data-testid="deck-lang-en"
                  onClick={() => setLang('en')}
                  className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Pro (English)
                </button>
                <button
                  type="button"
                  data-testid="deck-lang-hinglish"
                  onClick={() => setLang('hinglish')}
                  className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                    lang === 'hinglish'
                      ? 'bg-white dark:bg-[#0D6E4F] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Normal (Hinglish)
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="modal-download-pro-pdf-btn"
              disabled={downloadingEdition !== null}
              onClick={() => void handleModalDownloadPdf('en')}
              className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              {downloadingEdition === 'en' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>Pro PDF</span>
            </button>

            <button
              type="button"
              data-testid="modal-download-hinglish-pdf-btn"
              disabled={downloadingEdition !== null}
              onClick={() => void handleModalDownloadPdf('hinglish')}
              className="h-8 px-2.5 rounded-lg bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              {downloadingEdition === 'hinglish' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>Hinglish PDF</span>
            </button>

            <button
              type="button"
              data-testid="deck-close-btn"
              onClick={onClose}
              aria-label="Close presentation"
              className="hidden lg:flex w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-600 dark:text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {modalPdfNotice && (
          <div className="px-4 sm:px-6 py-2 bg-emerald-500/10 border-b border-emerald-500/30 text-[11px] font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{modalPdfNotice}</span>
          </div>
        )}

        {/* Main Content: Either Auto-Advancing Slides Deck OR Autoplaying Video Studio */}
        {mode === 'slides' ? (
          <PresentationSlidesDeck
            variant="modal"
            autoPlaySlides={true}
            controlledLang={lang}
            onControlledLangChange={setLang}
            controlledSlideIndex={slideIndex}
            onControlledSlideIndexChange={setSlideIndex}
            onJumpToVideo={() => setMode('video')}
          />
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
              <PresentationVideoStudio
                preferredCountry={preferredCountry}
                autoPlayOnVisible={true}
              />
            </div>

            <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B1222] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMode('slides')}
                className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500/40 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back to {PRESENTATION_SLIDES.length} Visual Slides</span>
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                {isHi
                  ? 'Language switch karke complete voiceover ke saath Full Video ya Part 1–8 export karein'
                  : 'Switch language above to play & export complete Full Video or Part 1–8 clips'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSlideIndex(PRESENTATION_SLIDES.length - 1);
                  setMode('slides');
                }}
                className="h-9 px-4 rounded-xl bg-[#0D6E4F] hover:bg-[#0A5A40] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Open Q&amp;A Slide</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

