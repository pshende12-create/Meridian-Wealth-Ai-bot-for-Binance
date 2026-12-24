export type PresentationLanguage = 'hinglish' | 'en';

export type ExpertQaCategory = 'all' | 'probability' | 'risk' | 'execution';

export interface PresentationEditionMeta {
  code: PresentationLanguage;
  badge: string;
  label: string;
  audience: string;
  tagline: string;
  pdfFilename: string;
  pdfTitle: string;
  pdfSubtitle: string;
}

export const PRESENTATION_EDITIONS: Record<PresentationLanguage, PresentationEditionMeta> = {
  en: {
    code: 'en',
    badge: 'PRO / INSTITUTIONAL EDITION · ENGLISH',
    label: 'Pro Edition (English)',
    audience: 'Experienced Traders, Financial Managers, Quants & Portfolio Allocators',
    tagline:
      'Complete institutional architecture, quantitative trading math, multi-asset intelligence, CFO risk governance, and due-diligence probability proof.',
    pdfFilename: 'Smart-Investment-Complete-Presentation-PRO-English.pdf',
    pdfTitle: 'Smart Investment — AI Research: Complete Institutional Platform Presentation',
    pdfSubtitle:
      'Pro-Level Technical Architecture · Automated Binance Spot & Futures Bot · 100-Point Gem Engine · CFO Risk Governance · Multi-Asset Research Suite',
  },
  hinglish: {
    code: 'hinglish',
    badge: 'EVERYDAY INVESTOR EDITION · SIMPLE HINGLISH',
    label: 'Normal Users (Hinglish)',
    audience: 'Normal Users, Beginners, Working Professionals & Everyday Investors',
    tagline:
      'Aasaan bhasha me poore app ke har feature ka guide — bina confusion ke smart investing, $10,000 Paper Bot practice, 24/7 AI Bot earning aur capital safety.',
    pdfFilename: 'Smart-Investment-Complete-Presentation-Normal-Hinglish.pdf',
    pdfTitle: 'Smart Investment — AI Research: Poore App Ki Aasaan Hinglish Presentation',
    pdfSubtitle:
      'Normal Users & Beginners Ke Liye Complete Guide · 24/7 Smart AI Bot · Multi-Bagger Gems · Lower Circuit Safety · Multi-Currency Wealth & Security',
  },
};

export interface AppSpecialtyModule {
  id: string;
  num: string;
  tabName: string;
  accent: 'amber' | 'emerald' | 'sky' | 'indigo' | 'rose' | 'teal';
  titlePro: string;
  titleNormal: string;
  metricPro: string;
  metricNormal: string;
  summaryPro: string;
  summaryNormal: string;
  highlightsPro: string[];
  highlightsNormal: string[];
}

export const APP_SPECIALTY_MODULES: AppSpecialtyModule[] = [
  {
    id: 'overview-studio',
    num: '01',
    tabName: 'Overview & Video Studio',
    accent: 'amber',
    titlePro: 'Unified Multi-Asset Command Center & Multilingual Explainer Studio',
    titleNormal: 'Home Dashboard, Net Worth & 8-Language Explainer Video',
    metricPro: '6 Asset Classes · 6 FX · 8 Languages',
    metricNormal: 'Sab Ek Jagah · 8 Bhashaon Me Video',
    summaryPro:
      'Consolidates Crypto, Global Equities, ETFs, Commodities, Bonds, and REITs in real time with country-prioritized market feeds (US, IN, UK, EU, JP, CH) and a built-in studio explainer video & PDF deck.',
    summaryNormal:
      'App kholte hi aapka total paisa (Net Worth), saare investments aur 8 bhashaon wala complete AI voice explainer video aur slides dikhte hain — apni country aur currency (INR/USD/EUR) me.',
    highlightsPro: [
      'Country-aware ticker prioritization (NASDAQ, NSE, LSE, TSE, SIX)',
      'Instant FX normalization across USD, EUR, GBP, JPY, INR & CHF',
      'Built-in 16:9 & 9:16 HD explainer video with locked Male/Female studio narration',
    ],
    highlightsNormal: [
      'Crypto, Stocks, ETF, Gold aur Bonds sab ek hi dashboard par track karein',
      'Apne desh ke hisaab se currency (₹, $, €, £) aur video language auto-select hoti hai',
      'Kisi ko bhi app samjhane ke liye direct Video aur PDF Presentation ready rehta hai',
    ],
  },
  {
    id: 'real-bot',
    num: '02',
    tabName: 'Real Bot (PRO)',
    accent: 'emerald',
    titlePro: 'Automated Binance Spot & Futures Execution Desk (Non-Custodial)',
    titleNormal: 'Real AI Trading Bot (24/7 Binance Auto-Earning Desk)',
    metricPro: '1,400+ Pairs · 5-Gate Sniper · 30% Vault',
    metricNormal: '24/7 Auto Trading · Withdrawals OFF',
    summaryPro:
      'Deterministic 5-layer quantitative engine executing Spot & Futures entries directly on the user’s Binance account with Withdrawals OFF, 30% Safety Vault lock, Half-Kelly sizing, and 3-stage Zero-Loss exits.',
    summaryNormal:
      'Jab aap office me hon ya so rahe hon, yeh Smart Bot 1,400+ Binance coins scan karke sirf high-probability safe setups par auto-trade karta hai aur profit lock karta rehta hai.',
    highlightsPro: [
      '15m EMA-9/21 pullback sniper aligned to 1H/4H EMA-20 + ≥1.25x volume surge',
      'Fee-cleared Zero-Loss Break-Even (+0.32% Spot / +0.25% Futures) at TP1',
      'Scheduled operating windows, live P&L CSV/PDF audit reports & profit alerts',
    ],
    highlightsNormal: [
      'Aapka paisa aapke apne Binance account me hi rehta hai — bot kabhi withdraw nahi kar sakta',
      '30% paisa hamesha Safety Vault me safe rehta hai, aur TP1 hit hote hi trade Zero-Loss ban jata hai',
      'Roz ka automatic P&L report, profit sound alert aur scheduled bot timing control milta hai',
    ],
  },
  {
    id: 'paper-bot',
    num: '03',
    tabName: 'Paper Bot ($10k)',
    accent: 'sky',
    titlePro: '1:1 Forward-Testing $10,000 Paper Trading Simulator',
    titleNormal: 'Free $10,000 Paper Bot (Bina 1 Rupaya Risk Kiye Seekhein)',
    metricPro: '$10,000 Virtual · 1:1 Engine Parity',
    metricNormal: 'Zero Real Loss · Live Market Practice',
    summaryPro:
      'Zero-risk live-market forward-testing desk running the exact same signal pipeline, fee assumptions, Super Brain autopsy loop, and exit math as the Real Bot for statistical validation prior to capital allocation.',
    summaryNormal:
      'Real paisa lagane se pehle app aapko $10,000 nakli (virtual) balance deta hai. Asli live market prices par bot ko chalte hue dekhein, uska win-rate check karein, aur 100% bharosa hone par hi real start karein.',
    highlightsPro: [
      'Identical Spot + Futures execution rules, 0.20% round-trip fee modeling & cooldowns',
      'Verify Profit Factor ≥ 1.6 and Max Drawdown < 8% across 30+ live trades',
      'Instant resettable ledger with full trade-by-trade PDF performance export',
    ],
    highlightsNormal: [
      'Beginners ke liye best: live market me bina tension ke practice aur testing',
      'Bilkul Real Bot jaise hi rules, charts aur profit calculation dikhte hain',
      'Jab khud apni aankhon se results dekh lein, tabhi Real Bot switch karein',
    ],
  },
  {
    id: 'gem-research',
    num: '04',
    tabName: 'Volatility & Gem Engine',
    accent: 'indigo',
    titlePro: '6-Factor 100-Point Volatility Cycle & Multi-Bagger Gem Engine',
    titleNormal: 'Multi-Bagger Gems Finder (Saste Me Sahi Asset Kaise Dhunde)',
    metricPro: '36+ Daily Gems · Score ≥ 84 · 3-Tranche',
    metricNormal: 'Small / Mid / Large Cap · 3 Hisso Me Buy',
    summaryPro:
      'Daily-refreshed quantitative scanner across Small, Mid, and Large-Cap Crypto & Global Equities scoring 200-EMA dislocation, cycle R:R asymmetry, Weekly RSI extremes, Extreme Fear whale data, and catalysts.',
    summaryNormal:
      'Yeh research bot roz market scan karke aise undervalued Crypto aur Global Stocks dhundta hai jo 200-day average se bohot saste mil rahe hon aur aane wale cycle me 2x se 10x tak grow kar sakte hain.',
    highlightsPro: [
      'Deterministic 100-point rubric; Weekly RSI ≥ 78 automatically blocked (score 34)',
      'Cap-tier sizing caps (Small 1.5–3%, Mid 3–5%, Large 8–14%) with 40/35/25 tranches',
      'Multilingual daily research briefs (English, Hinglish, Hindi, Marathi)',
    ],
    highlightsNormal: [
      'Mehange (overbought) coins ko auto-block karta hai taaki aap top par na phasein',
      'Ek saath poora paisa nahi lagwana: 40% pehli dip, 35% deep dip, 25% confirmation par',
      'Chhote, medium aur bade sabhi safe-to-high-growth options clearly alag dikhte hain',
    ],
  },
  {
    id: 'markets-forensic',
    num: '05',
    tabName: 'Markets & Radar',
    accent: 'teal',
    titlePro: 'Global Markets Terminal, Forensic Screener & Rally Hunter Radar',
    titleNormal: 'Live Global Markets, Screener & Rally Hunter Radar',
    metricPro: '3D Crypto Stats · D3 Charts · ⌘K Search',
    metricNormal: 'Buy / Hold / Avoid Signals · Live Charts',
    summaryPro:
      'Institutional cross-asset screener pairing 3D global crypto capitalization visuals, Rally Hunter breakout radar, Forensic Opportunity diagnostics, Sentiment Correlation charts, and interactive D3 historical comparisons.',
    summaryNormal:
      'Duniya bhar ke Crypto, US/India/Global Stocks, ETFs aur Gold ke live prices, clear BUY/HOLD signals, Rally Hunter radar aur interactive charts ek hi jagah — ⌘K dabakar koi bhi asset 1 second me search karein.',
    highlightsPro: [
      '4-factor Automated Signal Check (Trend, Momentum, Valuation, Risk)',
      'Forensic Opportunity Panel & Sentiment-vs-Price correlation telemetry',
      'Detailed Technical Charts with multi-timeframe zoom and Quick Explorer (⌘K)',
    ],
    highlightsNormal: [
      'Har asset ke aage simple BUY, HOLD ya WAIT signal likha hota hai',
      'Rally Hunter batata hai kaunse coins me abhi fresh momentum shuru ho raha hai',
      'Quick Explorer se kisi bhi stock ya crypto ka full health card turant dekhein',
    ],
  },
  {
    id: 'validate-advisor',
    num: '06',
    tabName: 'Validate & Advisor',
    accent: 'rose',
    titlePro: 'Pre-Trade Validation Workbench & Quantitative AI Strategy Advisor',
    titleNormal: 'Trade Check (Validate) & Personal AI Investment Advisor',
    metricPro: 'Signal Audit · Portfolio Risk Diagnostics',
    metricNormal: 'Entry Se Pehle Cross-Check · Smart Advice',
    summaryPro:
      'Dedicated pre-execution trade validator auditing live Binance liquidity, spread, technical confluence, and drawdown sensitivity alongside a portfolio-aware AI Advisor calibrating allocation to regional macro regimes.',
    summaryNormal:
      'Koi bhi trade lene se pehle Validate tab me check kar sakte hain ki setup sach me strong hai ya risky trap. Saath hi Advisor tab aapke portfolio ke hisaab se smart allocation aur rebalance guidance deta hai.',
    highlightsPro: [
      'Real Binance Validation Desk + Automated Signal Check Table before entry',
      'Portfolio concentration, beta, volatility, and Sharpe-style risk diagnostics',
      'Actionable country-aware allocation guidance across asset classes',
    ],
    highlightsNormal: [
      'Andaze se buy karne ke bajay pehle 1 click me asset ki safety validate karein',
      'Advisor batata hai aapka paisa zyada risky toh nahi ya kis asset me balance karein',
      'Har user ke country aur risk comfort ke hisaab se clear guidance milti hai',
    ],
  },
  {
    id: 'cashflow-export',
    num: '07',
    tabName: 'Cashflow & Exports',
    accent: 'amber',
    titlePro: 'Multi-Currency Treasury Ledger, Live FX Desk & CSV/PDF Research Exports',
    titleNormal: 'Multi-Currency Cashflow Accounts & Instant CSV / PDF Reports',
    metricPro: '6 Currencies · Live FX · Audit Exports',
    metricNormal: '6 Currency Wallets · 1-Click PDF / CSV',
    summaryPro:
      'Tracks multi-currency treasury reserves (USD, EUR, GBP, JPY, INR, CHF) with yield APY monitoring, instant FX conversion modeling, cashflow ledger tracking, and institutional CSV/PDF portfolio & bot reports.',
    summaryNormal:
      'Apne alag-alag currencies (INR, USD, EUR, GBP, JPY, CHF) ke cash balance, interest yield, deposits aur withdrawals ka hisaab rakhein — aur kabhi bhi apni research ya bot P&L ka CSV/PDF export karein.',
    highlightsPro: [
      'Real-time cross-currency conversion & treasury yield visibility',
      'One-click CSV and formatted PDF exports for holdings, research, and bot P&L',
      'Clean accounting audit trail for advisors, clients, and tax preparation',
    ],
    highlightsNormal: [
      'Saare deposits, FX conversion aur passive yield ek saaf ledger me dikhte hain',
      'CA, financial advisor ya family ke saath share karne ke liye instant PDF/CSV download',
      'Koi messy spreadsheet banane ki zaroorat nahi — sab auto-calculated rehta hai',
    ],
  },
  {
    id: 'security-custody',
    num: '08',
    tabName: 'Security & Pro Plan',
    accent: 'emerald',
    titlePro: 'Non-Custodial Custody Architecture, Asset Security Audit & Cloud Sync',
    titleNormal: '100% Safe Non-Custodial Security, Google Sync & Simple Pro Plan',
    metricPro: 'Withdrawals OFF · Cloud Sync · $10/mo Pro',
    metricNormal: 'Paisa Aapke Bank/Binance Me · Zero Lock-In',
    summaryPro:
      'Zero-custody architecture where client assets remain strictly on Binance with Withdrawals disabled, backed by Asset Security Audits, Google Auth / Firestore cloud sync, and transparent $10/mo Pro access.',
    summaryNormal:
      'Sabse badi baat: app kabhi aapka paisa apne paas nahi rakhta. Funds 100% aapke apne Binance account me safe rehte hain, Withdrawals OFF rehte hain, aur Google login se data har device par sync rehta hai.',
    highlightsPro: [
      'Read-only portfolio sync option + Trading-only API scope (Withdrawals permanently OFF)',
      'Built-in Asset Security Audit Panel & encrypted cloud preference sync',
      'Transparent $10/mo Pro tier (ad-free + Real Bot) & Binance Refer2Earn USDC onboarding',
    ],
    highlightsNormal: [
      'Aap chahein toh bina trading permission diye sirf Read-Only Binance sync use karein',
      'Asset Security Audit batata hai kaunsa coin/token safe hai aur kis me risk hai',
      'Free me Paper Bot, Research aur Slides use karein; Real Bot & Ad-Free ke liye sirf $10/mo Pro',
    ],
  },
];

export interface GemFactorItem {
  id: string;
  label: string;
  labelHinglish: string;
  maxPoints: number;
  color: string;
  rule: string;
  ruleHinglish: string;
}

export interface SafetyShieldItem {
  id: string;
  title: string;
  titleHinglish: string;
  trigger: string;
  protection: string;
  protectionHinglish: string;
  accent: 'emerald' | 'amber' | 'rose' | 'sky' | 'indigo' | 'teal';
}

export interface ExpertProbabilityQa {
  id: string;
  category: Exclude<ExpertQaCategory, 'all'>;
  audienceTag: string;
  question: string;
  questionHinglish: string;
  probabilityMetric: string;
  answer: string;
  answerHinglish: string;
}

export interface NormalUserQaItem {
  id: string;
  topic: string;
  badge: string;
  questionHinglish: string;
  answerHinglish: string;
  questionEn: string;
  answerEn: string;
}

export interface PresentationSlideMeta {
  id: string;
  number: string;
  shortTitle: string;
  shortTitleHinglish: string;
  title: string;
  titleHinglish: string;
  subtitle: string;
  subtitleHinglish: string;
}

export const PRESENTATION_SLIDES: PresentationSlideMeta[] = [
  {
    id: 'platform-blueprint',
    number: '01',
    shortTitle: 'All 8 Specialties',
    shortTitleHinglish: 'App Ke 8 Features',
    title: 'Complete Platform Architecture — All 8 Institutional Specialties',
    titleHinglish: 'Poore App Ka Aasaan Tour — Har Feature Ek Nazar Me (8 Specialties)',
    subtitle:
      'From 24/7 automated Binance Spot & Futures execution and $10k Paper forward-testing to 100-point Gem research, Global Markets, Validation, Cashflow Treasury, and Non-Custodial Security.',
    subtitleHinglish:
      'Ek hi app me sab kuch: 24/7 AI Trading Bot, Free $10,000 Paper Practice, Multi-Bagger Gems Finder, Live Global Markets, Trade Validation, AI Advisor, Multi-Currency Cashflow aur 100% Safe Security.',
  },
  {
    id: 'architecture',
    number: '02',
    shortTitle: '5-Layer Bot',
    shortTitleHinglish: '5-Layer Bot System',
    title: 'Institutional 5-Layer Automated Trade Decision Pipeline',
    titleHinglish: 'AI Trading Bot Kaise Kaam Karta Hai? (5-Layer Safety Pipeline)',
    subtitle:
      'How every Real Bot & Paper Bot order passes liquidity screening, 7-point multi-timeframe confluence, 6 anti-trap shields, and CFO sizing before a single dollar enters.',
    subtitleHinglish:
      'Ek bhi rupaya lagne se pehle bot 5 strict safety gates check karta hai — taaki andaze ya emotional trading ki jagah sirf disciplined safe entries hi le.',
  },
  {
    id: 'gem-selection',
    number: '03',
    shortTitle: 'Gem Selection',
    shortTitleHinglish: 'Gems Kaise Chune',
    title: '6-Factor Gem Selection Model (100-Point Quantitative Scoring Engine)',
    titleHinglish: 'Multi-Bagger Gems Kaise Select Hote Hain? (100-Point Formula)',
    subtitle:
      'Exact deterministic formula flagging Once-in-a-Lifetime Large, Mid, and Small-Cap wealth multipliers across Crypto & Global Equities with 3-tranche deployment.',
    subtitleHinglish:
      'Saste aur strong future-growth coins/stocks dhundne ka clear 6-step formula — overbought traps auto-block hote hain aur paisa 3 safe hisso (40/35/25) me lagta hai.',
  },
  {
    id: 'lower-circuit',
    number: '04',
    shortTitle: 'Lower Circuit',
    shortTitleHinglish: 'Lower Circuit Bounce',
    title: 'Lower Circuit Rebound Selection, Crash Short & Falling-Knife Shield',
    titleHinglish: 'Girte Market Me Safe Entry Kaise Hoti Hai? (Lower Circuit Shield)',
    subtitle:
      'How the bot separates terminal falling knives from verified floor-absorption reversals across Spot LONG, Futures LONG, and active Crash Dump SHORT setups.',
    subtitleHinglish:
      'Jab koi coin achanak -12% se -42% girta hai, bot girte hue chaaku ko nahi pakadta — sirf tab buy karta hai jab asli buyers floor defend karte dikhein.',
  },
  {
    id: 'entry-shields',
    number: '05',
    shortTitle: 'Entry & Shields',
    shortTitleHinglish: 'Entry & 6 Sawdhani',
    title: '7-Point Technical Sniper Checklist & 6 Anti-Trap Safety Shields',
    titleHinglish: 'Bot Kya Sawdhani Leta Hai? (7 Checks & 6 Suraksha Kavach)',
    subtitle:
      'Deterministic multi-timeframe alignment paired with behavioral, anti-FOMO, fee-floor, mistakecooldown, and crowd-squeeze defenses.',
    subtitleHinglish:
      'Normal traders jahan lalch (FOMO), jaldbazi aur revenge trading me loss karte hain, wahan bot ke 6 automatic suraksha kavach aapke paise ko bachate hain.',
  },
  {
    id: 'cfo-exit',
    number: '06',
    shortTitle: 'CFO & 3-Stage Exit',
    shortTitleHinglish: '30% Vault & Profit Lock',
    title: 'CFO Capital Governance & 3-Stage Zero-Loss Profit Ladder',
    titleHinglish: 'Paisa Safe Rakhkar Bada Profit Kaise Banta Hai? (30% Vault + 3-Stage Exit)',
    subtitle:
      '30% untouchable Safety Vault, Half-Kelly dynamic sizing, fee-cleared Zero-Loss Break-Even at TP1 (+0.32% Spot / +0.25% Futures), and uncapped trailing runners.',
    subtitleHinglish:
      '30% paisa hamesha locked reserve me rehta hai. Trade chalte hi TP1 par 35% profit book hota hai aur baki trade Zero-Loss Break-Even par safe ho kar bada rally ride karta hai.',
  },
  {
    id: 'super-brain',
    number: '07',
    shortTitle: 'Super Brain',
    shortTitleHinglish: 'Self-Learning Brain',
    title: '100% Local Quantitative Super Brain — Daily Self-Evolution ($0 API Cost)',
    titleHinglish: 'Roz Khud Seekhne Wala Super Brain (Khud & Dusro Ki Galtiyo Se)',
    subtitle:
      'Automated post-trade Loss Autopsies, Pattern DNA mining, 10 pre-armed Universal Crowd-Mistake Shields, and winning-symbol compounding up to 1.25x.',
    subtitleHinglish:
      'Har closed trade ke baad bot khud check karta hai kya sahi gaya aur kya galat. Day-1 se hi 10 aam retail galtiyan blocked rehti hain aur winning patterns ko boost milta hai.',
  },
  {
    id: 'markets-advisor',
    number: '08',
    shortTitle: 'Markets & Advisor',
    shortTitleHinglish: 'Markets, Check & Advisor',
    title: 'Global Markets Terminal, Forensic Screener, Trade Validator & AI Advisor',
    titleHinglish: 'Live Global Markets, Trade Check (Validate) & Smart AI Advisor',
    subtitle:
      'Cross-asset intelligence combining 3D Crypto Stats, Rally Hunter Radar, Forensic Opportunity Panels, Automated Signal Validation, and Portfolio Strategy Advice.',
    subtitleHinglish:
      'Sirf bot hi nahi — poora research toolkit: live Crypto/Stocks/ETF screener, Rally Hunter, entry se pehle Trade Validate desk, aur aapke portfolio ke liye personal AI Advisor.',
  },
  {
    id: 'treasury-security',
    number: '09',
    shortTitle: 'Treasury & Security',
    shortTitleHinglish: 'Cashflow, Safety & Plans',
    title: 'Multi-Currency Cashflow Treasury, Non-Custodial Custody & Pro Transparency',
    titleHinglish: 'Multi-Currency Cashflow, 100% Non-Custodial Safety & Free vs Pro Plan',
    subtitle:
      '6-currency FX accounts (USD/EUR/GBP/JPY/INR/CHF), CSV/PDF audit exports, Withdrawals-OFF Binance API architecture, Asset Security Audits, and transparent $10/mo Pro pricing.',
    subtitleHinglish:
      '6 currencies me cash & yield tracking, 1-click PDF/CSV reports, Binance Withdrawals OFF safety, Google Cloud sync, aur simple Free vs $10/month Pro plan ki poori jaankari.',
  },
  {
    id: 'expert-qa',
    number: '10',
    shortTitle: 'Pro & User Q&A',
    shortTitleHinglish: 'Aam Sawal & Jawab',
    title: 'Experienced Traders & Financial Managers — Institutional Probability & Risk Q&A',
    titleHinglish: 'Normal Users & Beginners Ke Sabse Aam Sawal aur Seedhe Jawab',
    subtitle:
      'Direct quantitative answers on expectancy math, Black Swan tail risk, slippage & fee drag, overfitting resistance, cap-tier variance, and non-custodial compliance.',
    subtitleHinglish:
      'Naye users ke dimaag me aane wale har important sawal ka seedha, imaandar aur bina jargon wala jawab — safety, starting budget, Paper Bot aur profit reality par.',
  },
];

export const GEM_SCORING_FACTORS: GemFactorItem[] = [
  {
    id: 'ema200',
    label: '200-Day EMA Deep Discount / Bear Leader',
    labelHinglish: '200-Day Average Se Sasta Daam (Deep Discount)',
    maxPoints: 26,
    color: '#10B981',
    rule: 'Crypto ≤ -35% or Stocks ≤ -12% below 200-EMA (or +10% bear-market leader with RSI ≤ 70)',
    ruleHinglish: 'Jab strong Crypto apne 200-day average se -35% (ya Stocks -12%) sasta mil raha ho — ya crash me bhi mazboot khada ho.',
  },
  {
    id: 'asymmetry',
    label: 'Asymmetric Upside & Risk/Reward Ratio',
    labelHinglish: 'Chhota Risk vs Bada Multi-Bagger Reward',
    maxPoints: 24,
    color: '#F59E0B',
    rule: 'Cycle-peak upside ≥ 4.0x with Risk/Reward ≥ 4.5x gets full 24 pts (min 2.6x R:R for flag)',
    ruleHinglish: 'Jahan loss ka risk chhota ho aur cycle upside 4x+ aur Risk/Reward kam se kam 2.6x–4.5x bada ho.',
  },
  {
    id: 'rsi',
    label: 'Oversold Daily & Weekly RSI Dislocation',
    labelHinglish: 'Oversold Zone (Zyada Gira Hua = Bounce Chance High)',
    maxPoints: 22,
    color: '#38BDF8',
    rule: 'Daily RSI ≤ 26 or Weekly RSI ≤ 28 (75%+ historical relief-bounce zone); Weekly ≥ 78 blocked',
    ruleHinglish: 'Daily RSI ≤ 26 ya Weekly RSI ≤ 28 par historical bounce chance 75%+ hota hai; Weekly RSI ≥ 78 (mehange coins) auto-block.',
  },
  {
    id: 'macro-whale',
    label: 'Macro Contrarian Whale Alignment',
    labelHinglish: 'Bade Investors (Whales) Ki Kharidari Ka Signal',
    maxPoints: 12,
    color: '#A78BFA',
    rule: 'Fear & Greed ≤ 25 (Extreme Fear) + ≥ 60% bearish retail positioning signals whale accumulation',
    ruleHinglish: 'Jab market me Extreme Fear (≤ 25/100) ho aur aam log dar kar bech rahe hon, tab smart money chupchaap buy karta hai.',
  },
  {
    id: 'catalysts',
    label: 'Structural Sector Tailwind & Catalysts',
    labelHinglish: 'Strong Future Sector & Real News Catalysts',
    maxPoints: 10,
    color: '#FB7185',
    rule: 'High-growth secular theme (AI, RWA, DeFi, Semis, Layer-1, Compute) with ≥ 2 active catalysts',
    ruleHinglish: 'AI, Semiconductors, RWA, DeFi aur Cloud Compute jaise fast-growing sectors + kam se kam 2 live growth triggers.',
  },
  {
    id: 'cap-tier',
    label: 'Cap-Tier Convexity Bonus',
    labelHinglish: 'Company / Coin Size Ke Hisaab Se Growth Bonus',
    maxPoints: 6,
    color: '#2DD4BF',
    rule: 'Small-Cap ≥ 3.5x (+6 pts), Mid-Cap ≥ 2.5x (+5 pts), Large-Cap core oversold/leader (+5 pts)',
    ruleHinglish: 'Small-Cap me high upside (+6 pts), Mid-Cap balanced growth (+5 pts), aur Large-Cap core safety (+5 pts).',
  },
];

export const SAFETY_SHIELDS: SafetyShieldItem[] = [
  {
    id: 'anti-fomo',
    title: 'Anti-FOMO Blow-Off Shield',
    titleHinglish: 'Lalch (FOMO) Rokne Wala Shield',
    trigger: 'Extended > 7.5% off floor or overbought RSI',
    protection: 'Blocks chasing vertical green candles and switches to WAIT_COOLOFF for a higher-low EMA-9 retest.',
    protectionHinglish: 'Jab koi coin achanak bohot upar bhaag chuka ho, bot top par nahi kharidta — thanda hokar safe pullback aane ka wait karta hai.',
    accent: 'amber',
  },
  {
    id: 'falling-knife',
    title: 'Falling-Knife Shield',
    titleHinglish: 'Girte Chaaku Se Bachane Wala Shield',
    trigger: 'Red breakdown at fresh lows · wick < 25%',
    protection: 'Strictly rejects Lower Circuit entries until sellers exhaust and a bullish absorption wick confirms defense.',
    protectionHinglish: 'Lagatar girte hue crash me blind buy block rakhta hai jab tak buyers floor par support aur green reversal wick na dikha dein.',
    accent: 'rose',
  },
  {
    id: 'crowd-squeeze',
    title: 'Crowd Squeeze & Funding Guard',
    titleHinglish: 'Bheed Ke Trap (Squeeze) Se Suraksha',
    trigger: 'Overcrowded retail Longs/Shorts + extreme funding',
    protection: 'Applies +8 score penalty or blocks overcrowded direction to avoid institutional stop-hunts and squeezes.',
    protectionHinglish: 'Jab poori bheed ek hi side trade kar rahi ho toh bade players stop-loss hunt karte hain — yeh shield us trap se bachata hai.',
    accent: 'indigo',
  },
  {
    id: 'mistake-cooldown',
    title: 'Anti-Revenge Mistake Cooldown',
    titleHinglish: 'Loss Ke Baad Revenge Trading Block',
    trigger: 'Recent stop-out on same coin',
    protection: 'Enforces 15–120 min cooldown, raises required score, and trims position size to 0.55x automatically.',
    protectionHinglish: 'Agar kisi coin me stop-loss hit ho jaye, toh bot gusse me dubara entry nahi leta — 15–120 min rukta hai aur next size aadha (0.55x) rakhta hai.',
    accent: 'sky',
  },
  {
    id: 'fee-session',
    title: 'Fee-Floor & Choppy Session Filter',
    titleHinglish: 'Brokerage Fee & Boring Market Filter',
    trigger: 'Low-edge micro-scalps vs 0.20% round-trip fee',
    protection: 'Enforces Limit-Maker preference, ≥ 2.5% min TP targets, and filters out historically choppy UTC hours.',
    protectionHinglish: 'Chhote-chhote trades me exchange fee profit na kha jaye, isliye bot kam se kam 2.5% target aur Limit-Maker orders prefer karta hai.',
    accent: 'teal',
  },
  {
    id: 'zero-loss-hold',
    title: 'Spot Zero-Loss Hold & Blue-Chip Guard',
    titleHinglish: 'Spot Panic-Sell Guard (Blue-Chip Safety)',
    trigger: '1.5%–3.5% normal Spot noise',
    protection: 'Optional Spot mode replaces premature panic stop-outs with TP-Only exits + staggered Smart Dip DCA on Blue-Chips.',
    protectionHinglish: 'Spot market ki normal 2–3% upar-niche movement par panic me loss book karne ke bajay Blue-Chip coins par Smart Dip DCA hold mode deta hai.',
    accent: 'emerald',
  },
];

export interface MarketAndToolItem {
  id: string;
  tag: string;
  titlePro: string;
  titleNormal: string;
  detailPro: string;
  detailNormal: string;
  metric: string;
}

export const MARKET_AND_VALIDATION_SPECIALTIES: MarketAndToolItem[] = [
  {
    id: 'global-screener',
    tag: 'Markets Tab',
    titlePro: 'Cross-Asset Screener Signal Board & 3D Crypto Telemetry',
    titleNormal: 'Live Global Screener (Crypto, Stocks, ETFs, Gold & Bonds)',
    detailPro:
      'Ranks global assets across 4 deterministic pillars (Trend, Momentum, Valuation, Risk) with real-time 24h deltas, country prioritization, and interactive 3D market dominance visuals.',
    detailNormal:
      'Har asset ke saamne clear BUY / HOLD / WAIT signal aur 4-point score dikhta hai — taaki aapko 50 websites kholne ki zaroorat na pade.',
    metric: '4/4 Signal Score · 6 Asset Classes',
  },
  {
    id: 'rally-forensic',
    tag: 'Opportunity Radar',
    titlePro: 'Rally Hunter Radar & Forensic Opportunity Diagnostics',
    titleNormal: 'Rally Hunter & Deep Opportunity Scanner',
    detailPro:
      'Detects early volatility expansion, breakout volume anomalies, and mean-reversion divergences across Spot & Futures before retail media coverage peaks.',
    detailNormal:
      'Kaunsa coin ya stock abhi fresh breakout dene wala hai aur kahan deep discount hai — yeh radar live highlight kar deta hai.',
    metric: 'Early Breakout + Pullback Alerts',
  },
  {
    id: 'd3-charts',
    tag: 'Visual Analytics',
    titlePro: 'Sentiment Correlation, Historical D3 Comparison & Technical Charts',
    titleNormal: 'Easy Visual Charts & Quick Explorer (⌘K)',
    detailPro:
      'Interactive multi-timeframe candlestick/area technical charts, cross-asset relative performance D3 overlays, and Fear/Greed vs price correlation curves.',
    detailNormal:
      'Keyboard par ⌘K dabakar ya Explore button par click karke kisi bhi coin/stock ka chart, risk aur live price 1 second me compare karein.',
    metric: 'Multi-Timeframe + ⌘K Instant Search',
  },
  {
    id: 'trade-validation',
    tag: 'Validate Tab',
    titlePro: 'Pre-Trade Real Binance Validation Desk & Signal Audit Table',
    titleNormal: 'Entry Se Pehle Trade Check (Validate Desk)',
    detailPro:
      'Audits live Binance orderbook liquidity, spread drag, EMA confluence, RSI dislocation, and risk-to-reward feasibility before capital is committed.',
    detailNormal:
      'Kisi dost ki tip ya news sun kar blind invest mat karein — Validate tab me daalkar 10 seconds me asli technical truth check karein.',
    metric: 'Pre-Execution Sanity Gate',
  },
  {
    id: 'ai-advisor',
    tag: 'Advisor Tab',
    titlePro: 'Portfolio-Aware Quantitative Strategy & Allocation Advisor',
    titleNormal: 'Personal AI Investment & Risk Advisor',
    detailPro:
      'Evaluates portfolio concentration, cap-tier beta, currency exposure, and drawdown sensitivity to output structured rebalancing and SIP/tranche actions.',
    detailNormal:
      'Aapke current portfolio ko dekh kar batata hai kis category me zyada risk hai aur long-term wealth banane ke liye balance kaise sudharein.',
    metric: 'Dynamic Allocation + Rebalance Guide',
  },
  {
    id: 'video-slides-studio',
    tag: 'Built-In Studio',
    titlePro: '8-Language Broadcast Explainer Video & Dual-Edition PDF Deck',
    titleNormal: '8-Language Audio/Video Explainer + Downloadable PDFs',
    detailPro:
      'Pre-generated single-presenter neural voiceovers (Male/Female locked across Parts 1–8) in 8 regional languages with 16:9 & 9:16 in-app cinema streaming and watermarked .pdf deck export.',
    detailNormal:
      'Apni bhasha (Hindi, Hinglish, English, German, French, Japanese) me Male ya Female voice ke saath video dekhein, aur client/family ke liye PDF download karein.',
    metric: '8 Languages · 128 Studio Voices',
  },
];

export interface TreasurySecurityItem {
  id: string;
  category: string;
  titlePro: string;
  titleNormal: string;
  pointsPro: string[];
  pointsNormal: string[];
}

export const TREASURY_SECURITY_ITEMS: TreasurySecurityItem[] = [
  {
    id: 'multi-fx',
    category: 'Multi-Currency Cashflow',
    titlePro: '6-Currency Treasury Reserves & Live FX Conversion Engine',
    titleNormal: '6 Currencies Me Cash & Interest Tracking (INR, USD, EUR...)',
    pointsPro: [
      'Real-time reserve tracking across USD, EUR, GBP, JPY, INR, and CHF with live FX parity',
      'Treasury APY yield monitoring, deposit/withdrawal ledger, and cash-vs-invested ratios',
      'Instant portfolio base-currency switching without distorting underlying cost basis',
    ],
    pointsNormal: [
      'Rupee (INR), Dollar (USD), Euro, Pound, Yen aur Franc sab ek hi Cashflow tab me track karein',
      'Live currency converter aur har reserve par milne wala annual yield (APY) saaf dikhta hai',
      'Deposits aur cash reserve ka clear hisaab — koi confusion ya manual Excel nahi',
    ],
  },
  {
    id: 'non-custodial',
    category: 'Non-Custodial Custody',
    titlePro: 'Zero-Custody Binance API Architecture (Withdrawals Permanently OFF)',
    titleNormal: '100% Non-Custodial Suraksha (Aapka Paisa Sirf Aapke Paas)',
    pointsPro: [
      'Client capital stays strictly inside the user’s personal Binance account at all times',
      'API keys enforce Read-Only or Spot/Futures Trading scopes—Withdrawals are strictly disabled',
      'Asset Security Audit Panel surfaces smart-contract, liquidity, and concentration risks',
    ],
    pointsNormal: [
      'App kabhi aapka paisa apne account me jama nahi karwata — sab aapke Binance me safe rehta hai',
      'Binance API key banate waqt Withdrawals hamesha OFF rehte hain, koi fund transfer nahi kar sakta',
      'Security tab me Asset Audit aur Cloud Google Sync se aapka setup hamesha secure rehta hai',
    ],
  },
  {
    id: 'plans-reports',
    category: 'Transparent Access & Reporting',
    titlePro: 'Audit-Ready CSV/PDF Exports & Transparent $10/mo Pro Model',
    titleNormal: 'Free vs $10/mo Pro Plan & 1-Click PDF / CSV Reports',
    pointsPro: [
      'Free Tier: Full $10,000 Paper Bot, Markets Screener, Gem Engine, Video Studio & PDF Decks',
      'Pro Tier ($10/mo): Unlocks Real Live USDT Bot execution, ad-free workspace & priority alerts',
      'One-click CSV & formatted PDF exports for holdings, bot P&L analytics, and compliance files',
    ],
    pointsNormal: [
      'Free me $10,000 Paper Bot, Gems Finder, Global Markets, Video aur PDF Presentations use karein',
      'Jab Real Live Bot chalana ho aur Ads hatane hon, tab sirf $10/month ka simple Pro Plan lein',
      'Binance naya account kholne par Refer2Earn USDC bonus (Code: GRO_28502_B1NQZ) bhi milta hai',
    ],
  },
];

export const EXPERT_PROBABILITY_QA: ExpertProbabilityQa[] = [
  {
    id: 'qa-expectancy',
    category: 'probability',
    audienceTag: 'Quant / Pro Trader',
    question: 'Does the bot guarantee a 100% win rate? What is the real probability & expectancy edge?',
    questionHinglish: 'Kya bot 100% win rate guarantee karta hai? Real mathematical probability & expectancy edge kya hai?',
    probabilityMetric: 'Expectancy E = (Win% × AvgWin) − (Loss% × AvgLoss)',
    answer:
      'No legitimate institutional model claims 100% wins. Profitability comes from positive expectancy: even at a 55%–65% win rate, pairing tight ATR invalidation stops with 3-stage asymmetric exits (TP1 Break-Even lock + TP2 + uncapped trailing runner) keeps Average Win 2.0x–3.5x larger than Average Loss.',
    answerHinglish:
      'Koi bhi genuine institutional model 100% win rate claim nahi karta. Real edge Positive Expectancy me hota hai: 55%–65% win rate par bhi jab Average Win, Average Loss se 2x–3.5x bada ho (TP1 Zero-Loss BE lock + Stage 3 uncapped runner), tab portfolio mathematically compound hota hai.',
  },
  {
    id: 'qa-black-swan',
    category: 'risk',
    audienceTag: 'Financial Manager / CRO',
    question: 'What happens during a sudden -30% Black Swan flash crash or exchange panic?',
    questionHinglish: 'Agar achanak -30% Black Swan flash crash aa jaye toh capital kaise bachega?',
    probabilityMetric: '30% Untouchable Vault + Half-Kelly Auto-Lockdown',
    answer:
      'Four layers absorb tail-risk: (1) 30% Safety Vault reserve is never deployed into active trades, (2) Futures positions carry hard ATR protective stops from entry, (3) Falling-Knife Shield blocks catching vertical red cascades, and (4) CFO Governance drops into Defensive Lockdown mode after drawdowns to cut size automatically.',
    answerHinglish:
      '4 safety layers ek saath kaam karti hain: (1) 30% Safety Vault kabhi trade me risk nahi hota, (2) Futures me entry ke saath hi hard ATR protective SL lagta hai, (3) Falling-Knife Shield vertical crash me buy karne se rokta hai, aur (4) Drawdown aate hi CFO Governor Defensive Lockdown me size kam kar deta hai.',
  },
  {
    id: 'qa-choppy-whipsaw',
    category: 'probability',
    audienceTag: 'Systematic Trader',
    question: 'How does the bot avoid death-by-a-thousand-cuts in sideways / choppy markets?',
    questionHinglish: 'Sideways ya choppy market me baar-baar fake breakouts aur whipsaw loss se kaise bachta hai?',
    probabilityMetric: 'MTF EMA-20 + Vol ≥ 1.25x + 15–120m Cooldown',
    answer:
      'Sideways chop destroys single-timeframe bots. Here, entries require 1H & 4H EMA-20 alignment, ≥ 1.25x volume surge confirmation, minimum 78/100 score, and choppy-UTC-session filtering. If a coin still stops out, Mistake Cooldown freezes that symbol for 15–120 minutes and raises its entry bar so the bot never bleeds repeatedly in a range.',
    answerHinglish:
      'Single-timeframe bots chop me bleed karte hain. Yeh bot 1H & 4H EMA-20 trend, ≥ 1.25x volume surge, ≥ 78/100 score aur choppy UTC session filter check karta hai. Agar kisi coin me loss ho bhi jaye, toh 15–120 min ka automatic Cooldown lag jata hai taaki baar-baar usi range me loss na ho.',
  },
  {
    id: 'qa-lower-circuit-scam',
    category: 'risk',
    audienceTag: 'Risk Analyst',
    question: 'In Lower Circuit Rebounds, what if a token collapses to zero (LUNA / delisting event)?',
    questionHinglish: 'Lower Circuit Rebound me agar koi coin LUNA/FTX ki tarah zero ya delist hone wala ho toh?',
    probabilityMetric: 'Liquidity Floor + Floor Absorption Wick + Fast 45/35/20 Exit',
    answer:
      'Three hard filters protect against terminal collapses: (1) high-liquidity Binance volume floors filter out micro-cap illiquid traps, (2) Falling-Knife Shield never buys a coin pinned at lows—it demands a verified floor bounce (+1.2% Spot / +2.5% Futures) with a ≥34% buyer-absorption wick and volume surge, and (3) Lower Circuit trades take faster profits (45% at TP1, tight 1.1%–2.6% trail) while Spot Zero-Loss Hold Mode restricts holds to Blue-Chips.',
    answerHinglish:
      '3 strict guards bachaate hain: (1) High-liquidity Binance volume filter micro-cap traps ko bahar rakhta hai, (2) Falling-Knife Shield bina floor bounce (+1.2% Spot / +2.5% Futures) aur ≥34% buyer wick ke kabhi buy nahi karta, aur (3) Lower Circuit trades me faster booking (45% TP1, 1.1%–2.6% tight trail) + Spot Blue-Chip Guard lagu hota hai.',
  },
  {
    id: 'qa-fees-slippage',
    category: 'execution',
    audienceTag: 'Prop Desk / Execution',
    question: 'Do Binance trading fees (0.20% round-trip), slippage, and Futures funding erode net alpha?',
    questionHinglish: 'Kya Binance ki 0.20% round-trip fee, slippage aur Futures funding rate net profit ko kha jayenge?',
    probabilityMetric: 'Fee-Cleared BE (+0.32% Spot / +0.25% Futures)',
    answer:
      'Fee drag is modeled explicitly inside the math. Zero-Loss Break-Even locks at +0.32% (Spot) and +0.25% (Futures) above entry—not 0.00%—so even a break-even stop exits net green after round-trip fees. The bot also prioritizes Limit-Maker TPs, enforces ≥ 2.5% TP floors, and penalizes crowded high-funding trades via the Crowd Squeeze Shield.',
    answerHinglish:
      'Fees ko math me pehle hi calculate kiya gaya hai. Zero-Loss Break-Even 0.00% par nahi balki +0.32% (Spot) aur +0.25% (Futures) par lock hota hai taaki fees katne ke baad bhi trade green rahe. Saath hi Limit-Maker TP, ≥ 2.5% TP floor aur Funding Squeeze Shield fee drag ko eliminate karte hain.',
  },
  {
    id: 'qa-overfitting',
    category: 'probability',
    audienceTag: 'Quant Researcher',
    question: 'How do we know the strategy is not overfitted to past bull-market data?',
    questionHinglish: 'Iska kya proof hai ki yeh strategy sirf past data par overfit (curve-fit) nahi ki gayi hai?',
    probabilityMetric: 'Deterministic Microstructure + 1:1 Paper Forward Test',
    answer:
      'Instead of opaque, curve-fitted black-box weights, every rule is grounded in universal market microstructure—200-day EMA mean reversion, weekly RSI extremes, ATR volatility scaling, buyer-absorption wicks, and Half-Kelly position sizing. More importantly, managers can forward-test live real-time markets on the identical $10,000 Paper Bot before deploying a single dollar of real USDT.',
    answerHinglish:
      'Isme koi curve-fitted black-box weights nahi hain — saare rules universal market physics par based hain (200-EMA, Weekly RSI, ATR volatility, absorption wicks, Half-Kelly sizing). Sabse bada proof: real USDT lagane se pehle aap 1:1 identical $10,000 Paper Bot par live market me forward-test karke win-rate aur profit factor verify kar sakte hain.',
  },
  {
    id: 'qa-gem-allocation',
    category: 'risk',
    audienceTag: 'Portfolio Manager',
    question: 'Small-Cap 10x gems carry high beta—how is portfolio variance controlled across Cap Tiers?',
    questionHinglish: 'Small-Cap 10x gems bohot volatile hote hain — portfolio risk kaise balance hota hai?',
    probabilityMetric: 'Small 1.5–3% · Mid 3–5% · Large 8–14% · 3-Tranche Entry',
    answer:
      'Capital is strictly tiered by market-cap risk: Small-Cap Gems are capped at 1.5%–3% per position, Mid-Caps at 3%–5%, and Core Large-Caps at 8%–14%. Every Gem uses staggered 3-tranche deployment (40% initial dip, 35% deep support, 25% breakout confirmation) with explicit invalidation stop-losses and automatic exclusion of Weekly RSI ≥ 78 overbought zones.',
    answerHinglish:
      'Capital ko Cap-Tier ke hisaab se limit kiya jata hai: Small-Cap Gems max 1.5%–3%, Mid-Cap 3%–5%, aur Core Large-Cap 8%–14%. Har Gem me ek saath paisa nahi lagta balki 3 tranches (40% current dip, 35% deep support, 25% confirmation breakout) me staggered entry hoti hai.',
  },
  {
    id: 'qa-custody-security',
    category: 'execution',
    audienceTag: 'Wealth Advisor / Compliance',
    question: 'Where do client funds sit? Can the bot ever withdraw or transfer user capital?',
    questionHinglish: 'Client ka paisa kahan rehta hai? Kya bot ya app kabhi funds withdraw kar sakta hai?',
    probabilityMetric: '100% Non-Custodial · Exchange Withdrawals OFF',
    answer:
      'Funds never leave the user’s personal Binance account. The app is strictly non-custodial: API keys require ONLY Reading/Trading permissions with Withdrawals permanently OFF, supported by built-in audit logs and MFA guardrails. Even if someone paused the app, assets remain safely custodied on Binance.',
    answerHinglish:
      'Funds 100% user ke apne Binance account me hi rehte hain (Non-Custodial). API key me sirf Reading/Trading permission hoti hai aur Withdrawals hamesha OFF rehte hain — bot kabhi paisa nikal ya transfer nahi kar sakta.',
  },
  {
    id: 'qa-futures-leverage',
    category: 'risk',
    audienceTag: 'Derivatives Trader',
    question: 'How is liquidation risk prevented in high-volatility Futures trading?',
    questionHinglish: 'High-volatility Futures me over-leveraging aur liquidation ka risk kaise roka jata hai?',
    probabilityMetric: 'Isolated ATR SL + Paper-First Gate + Half-Kelly Cap',
    answer:
      'Futures trades are gated behind Paper-first proof, strict ATR-calibrated stops positioned far inside liquidation distance, Half-Kelly dynamic sizing that caps per-trade risk, and automatic TP1 Break-Even protection so winners rapidly become zero-liquidation free rides.',
    answerHinglish:
      'Futures me liquidation se bachne ke liye ATR-based hard stop-loss liquidation price se bohot pehle lagta hai, Half-Kelly sizing per-trade margin cap rakhti hai, aur TP1 hit hote hi trade Break-Even par lock ho kar risk-free ho jata hai.',
  },
  {
    id: 'qa-live-validation',
    category: 'probability',
    audienceTag: 'Institutional Allocator',
    question: 'What statistical KPIs should an experienced trader verify before switching from Paper to Real USDT?',
    questionHinglish: 'Paper Bot se Real USDT bot par shift hone se pehle ek experienced trader ko kaunse numbers verify karne chahiye?',
    probabilityMetric: '30+ Closed Trades · Profit Factor ≥ 1.6 · Max DD < 8%',
    answer:
      'Before enabling Real capital, validate at least 25–30 closed Paper trades across both trending and pullback days: look for Profit Factor ≥ 1.6, positive Expectancy per trade after 0.20% fees, Max Drawdown kept under 8%, and verify that Stage-1 Break-Even locks + Mistake Cooldowns behaved cleanly under live volatility.',
    answerHinglish:
      'Real USDT start karne se pehle Paper Bot me kam se kam 25–30 closed trades check karein: Profit Factor ≥ 1.6, fees ke baad positive Expectancy, Max Drawdown < 8%, aur dekhein ki TP1 Break-Even lock aur Mistake Cooldown live volatility me cleanly kaam kar rahe hain.',
  },
];

export const NORMAL_USER_HINGLISH_QA: NormalUserQaItem[] = [
  {
    id: 'nu-beginner',
    topic: 'Beginners',
    badge: 'Zero Experience OK',
    questionHinglish: 'Kya mujhe pehle se trading ya charts aana zaroori hai?',
    answerHinglish:
      'Bilkul nahi! Yeh app specially normal working professionals aur beginners ke liye banaya gaya hai. Aap bas Free $10,000 Paper Bot ON karke dekh sakte hain ki bot khud kaise 1,400+ coins scan karta hai, safe entry leta hai aur profit book karta hai.',
    questionEn: 'Do I need prior trading or chart-reading experience to use this app?',
    answerEn:
      'Not at all. Start with the free $10,000 Paper Bot to watch automated scanning, safety shields, and staged exits operate live with zero real risk.',
  },
  {
    id: 'nu-safety',
    topic: 'Money Safety',
    badge: '100% Non-Custodial',
    questionHinglish: 'Kya mujhe apna paisa is app me deposit karna padega? Kya paisa safe hai?',
    answerHinglish:
      'Nahi! Aapko is app me 1 rupaya bhi deposit nahi karna. Aapka paisa 100% aapke apne Binance account me hi rehta hai. API key banate time Withdrawals hamesha OFF rehta hai, isliye koi bhi aapka paisa nikal ya transfer nahi kar sakta.',
    questionEn: 'Do I deposit funds into the app, and is my money safe?',
    answerEn:
      'No. Capital stays strictly inside your own Binance account with API Withdrawals permanently OFF.',
  },
  {
    id: 'nu-earn',
    topic: 'Bot Earning',
    badge: '24/7 Automated Math',
    questionHinglish: 'Kya sach me is app ke AI Bot se paisa banaya ja sakta hai?',
    answerHinglish:
      'Haan — disciplined tarike se! Bot koi magic ya overnight lottery nahi hai, balki 24/7 kaam karne wala strict math engine hai. Jab 5 safety gates pass hote hain tabhi entry leta hai, TP1 par Zero-Loss lock karta hai aur winners ko bada profit run karne deta hai. Pehle Paper Bot par khud live proof dekhein!',
    questionEn: 'Can users realistically earn money using the AI Trading Bot?',
    answerEn:
      'Yes—through disciplined positive-expectancy execution: 5 pre-entry gates, TP1 Zero-Loss Break-Even locks, and uncapped trailing runners, verifiable first on the $10k Paper Bot.',
  },
  {
    id: 'nu-start',
    topic: 'Getting Started',
    badge: '3 Simple Steps',
    questionHinglish: 'Naye user ko bilkul bina risk ke kaise shuruat karni chahiye?',
    answerHinglish:
      'Step 1: Paper Bot tab kholein aur $10,000 virtual balance se live market me bot ko 3–7 din chalte dekhein. Step 2: Home par Gems list aur Markets tab explore karein. Step 3: Jab khud results se satisfied ho jayein, tab Binance (Withdrawals OFF) connect karke chhote capital se Real Bot start karein.',
    questionEn: 'What is the safest step-by-step way for a new user to begin?',
    answerEn:
      '1) Test live markets on the $10,000 Paper Bot for several days, 2) explore the Gem Engine & Validate tab, 3) connect Binance (Withdrawals OFF) with modest capital only once comfortable.',
  },
  {
    id: 'nu-crash',
    topic: 'Market Crash',
    badge: '30% Vault + Shields',
    questionHinglish: 'Agar raat ko market achanak crash ho jaye toh kya mera poora paisa doob jayega?',
    answerHinglish:
      'Bilkul nahi. Pehli baat: aapke account ka 30% paisa hamesha Safety Vault me locked rehta hai (kabhi trade me nahi lagta). Dusri baat: Falling-Knife Shield girte market me entry rok deta hai aur Futures me hard stop-loss pehle se set rehta hai.',
    questionEn: 'If the market crashes overnight, can my entire balance get wiped out?',
    answerEn:
      'No: 30% remains untouchable in the Safety Vault, the Falling-Knife Shield blocks catching crashes, and Futures positions carry hard ATR stop-losses from entry.',
  },
  {
    id: 'nu-gems',
    topic: 'Gems & Investing',
    badge: 'Long-Term Wealth',
    questionHinglish: 'Trading Bot ke alawa long-term investing ke liye is app me kya khas hai?',
    answerHinglish:
      'App me roz refresh hone wala Multi-Bagger Gem Engine hai jo Crypto aur Global Stocks (USA, India, Europe, Japan) me undervalued Gems dhundta hai. Saath hi Global Holdings Ledger, AI Advisor, Validate Desk aur Multi-Currency Cashflow sab ek saath milte hain.',
    questionEn: 'Beyond the trading bot, what tools help long-term investors?',
    answerEn:
      'A daily-refreshed 6-Factor Gem Engine for Crypto & Global Equities, Multi-Currency Portfolio Ledger, Pre-Trade Validator, and Portfolio AI Advisor.',
  },
  {
    id: 'nu-lower-circuit',
    topic: 'Lower Circuit',
    badge: 'Smart Floor Bounce',
    questionHinglish: 'Lower Circuit Bounce kya hota hai? Kya girta coin kharidna risky nahi?',
    answerHinglish:
      'Girta coin bina dekhe kharidna bohot risky hai — isliye hamara bot aisa kabhi nahi karta! Jab koi strong coin -12% se -42% gir kar ruk jata hai aur bade buyers floor par wapas kharidari shuru karte hain (+1.2% bounce + volume jump), sirf tabhi bot safe rebound trade leta hai.',
    questionEn: 'What is a Lower Circuit Rebound and how is it kept safe?',
    answerEn:
      'The bot never buys blind falls; it only enters after capitulation stops and verified buyer absorption wicks + volume surges confirm a floor bounce.',
  },
  {
    id: 'nu-pricing',
    topic: 'Free vs Pro',
    badge: 'Transparent $10/mo',
    questionHinglish: 'Kya app use karne ke paise lagte hain? Free aur Pro ($10/mo) me kya farq hai?',
    answerHinglish:
      'App ka Paper Bot ($10,000 simulator), Multi-Bagger Gem Research, Global Markets, Validate Desk, Explainer Videos aur dono PDF Presentations 100% Free me explore kar sakte hain. Sirf Real Live USDT Bot aur Ad-Free experience ke liye $10/month ka simple Pro Plan hai — koi hidden profit commission nahi.',
    questionEn: 'What is free versus included in the $10/month Pro Plan?',
    answerEn:
      'Paper Bot ($10k), Gem Engine, Global Markets, Video Studio, and PDF Decks are free to explore; $10/mo Pro unlocks Real Live Bot execution and an ad-free workspace.',
  },
];

export function filterExpertQa(
  items: readonly ExpertProbabilityQa[],
  category: ExpertQaCategory,
  searchQuery = ''
): ExpertProbabilityQa[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    return (
      item.question.toLowerCase().includes(q) ||
      item.questionHinglish.toLowerCase().includes(q) ||
      item.answer.toLowerCase().includes(q) ||
      item.answerHinglish.toLowerCase().includes(q) ||
      item.audienceTag.toLowerCase().includes(q) ||
      item.probabilityMetric.toLowerCase().includes(q)
    );
  });
}

export function filterNormalUserQa(
  items: readonly NormalUserQaItem[],
  searchQuery = ''
): NormalUserQaItem[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter(
    (item) =>
      item.topic.toLowerCase().includes(q) ||
      item.badge.toLowerCase().includes(q) ||
      item.questionHinglish.toLowerCase().includes(q) ||
      item.answerHinglish.toLowerCase().includes(q) ||
      item.questionEn.toLowerCase().includes(q) ||
      item.answerEn.toLowerCase().includes(q)
  );
}

export function getGemTotalMaxPoints(factors: readonly GemFactorItem[] = GEM_SCORING_FACTORS): number {
  return factors.reduce((sum, f) => sum + f.maxPoints, 0);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintablePresentationHtml(lang: PresentationLanguage): string {
  const isHi = lang === 'hinglish';
  const edition = PRESENTATION_EDITIONS[lang];

  const moduleCards = APP_SPECIALTY_MODULES.map(
    (m) => `
      <div class="card">
        <div class="kicker">${escapeHtml(m.num)} · ${escapeHtml(m.tabName)} · ${escapeHtml(isHi ? m.metricNormal : m.metricPro)}</div>
        <h4>${escapeHtml(isHi ? m.titleNormal : m.titlePro)}</h4>
        <p>${escapeHtml(isHi ? m.summaryNormal : m.summaryPro)}</p>
      </div>`
  ).join('');

  const gemRows = GEM_SCORING_FACTORS.map(
    (f) => `
      <tr>
        <td><strong>${escapeHtml(isHi ? f.labelHinglish : f.label)}</strong></td>
        <td style="text-align:right;font-family:monospace;font-weight:700;color:${f.color};">${f.maxPoints} pts</td>
        <td>${escapeHtml(isHi ? f.ruleHinglish : f.rule)}</td>
      </tr>`
  ).join('');

  const shieldCards = SAFETY_SHIELDS.map(
    (s) => `
      <div class="card">
        <div class="kicker">${escapeHtml(s.trigger)}</div>
        <h4>${escapeHtml(isHi ? s.titleHinglish : s.title)}</h4>
        <p>${escapeHtml(isHi ? s.protectionHinglish : s.protection)}</p>
      </div>`
  ).join('');

  const qaBlocks = isHi
    ? NORMAL_USER_HINGLISH_QA.map(
        (qa, idx) => `
      <div class="qa-item">
        <div class="qa-meta">Q${idx + 1} · ${escapeHtml(qa.topic)} · <span class="metric">${escapeHtml(qa.badge)}</span></div>
        <h4>${escapeHtml(qa.questionHinglish)}</h4>
        <p>${escapeHtml(qa.answerHinglish)}</p>
      </div>`
      ).join('')
    : EXPERT_PROBABILITY_QA.map(
        (qa, idx) => `
      <div class="qa-item">
        <div class="qa-meta">Q${idx + 1} · ${escapeHtml(qa.audienceTag)} · <span class="metric">${escapeHtml(qa.probabilityMetric)}</span></div>
        <h4>${escapeHtml(qa.question)}</h4>
        <p>${escapeHtml(qa.answer)}</p>
      </div>`
      ).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(edition.pdfTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: #0B1120; color: #E2E8F0; margin: 0; padding: 32px; line-height: 1.55; }
    .container { max-width: 980px; margin: 0 auto; }
    .slide { background: #111827; border: 1px solid #1E293B; border-radius: 16px; padding: 28px; margin-bottom: 24px; page-break-inside: avoid; }
    h1 { font-size: 26px; margin: 0 0 8px; color: #F8FAFC; }
    h2 { font-size: 20px; margin: 0 0 10px; color: #FDE68A; }
    h4 { font-size: 14px; margin: 6px 0; color: #F8FAFC; }
    p { font-size: 13px; color: #CBD5E1; margin: 6px 0; }
    .kicker { font-size: 11px; color: #94A3B8; letter-spacing: 0.04em; text-transform: uppercase; font-weight: 600; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-top: 14px; }
    .card { background: #0F172A; border: 1px solid #1E293B; border-radius: 12px; padding: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12.5px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #1E293B; text-align: left; }
    th { color: #94A3B8; font-weight: 600; }
    .qa-item { background: #0F172A; border: 1px solid #1E293B; border-radius: 12px; padding: 14px; margin-top: 10px; }
    .qa-meta { font-size: 11px; color: #94A3B8; }
    .metric { color: #34D399; font-family: monospace; font-weight: 700; }
    @media print {
      body { background: #FFFFFF; color: #0F172A; padding: 12px; }
      .slide, .card, .qa-item { background: #FFFFFF; border-color: #CBD5E1; color: #0F172A; }
      h1, h2, h4 { color: #0F172A; }
      p { color: #334155; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="slide">
      <div class="kicker">${escapeHtml(edition.badge)}</div>
      <h1>${escapeHtml(edition.pdfTitle)}</h1>
      <p>${escapeHtml(edition.tagline)}</p>
      <div class="grid-2">${moduleCards}</div>
    </div>

    <div class="slide">
      <div class="kicker">Slide 03 · Gem Selection Model</div>
      <h2>${escapeHtml(isHi ? 'Gems Kaise Select Hote Hain? (100-Point Scoring Model)' : '6-Factor Gem Selection Model (100 Points)')}</h2>
      <table>
        <thead><tr><th>Factor</th><th style="text-align:right;">Max Weight</th><th>Rule &amp; Threshold</th></tr></thead>
        <tbody>${gemRows}</tbody>
      </table>
    </div>

    <div class="slide">
      <div class="kicker">Slide 05 · Lower Circuit Rebound &amp; Shields</div>
      <h2>${escapeHtml(isHi ? '6 Anti-Trap Safety Shields ("Bot Kya Sawdhani Leta Hai?")' : '6 Anti-Trap Safety Shields')}</h2>
      <div class="grid-2">${shieldCards}</div>
    </div>

    <div class="slide">
      <div class="kicker">Slide 10 · ${escapeHtml(isHi ? 'Normal Users Q&A' : 'Institutional Due Diligence')}</div>
      <h2>${escapeHtml(isHi ? 'Normal Users Ke Sabse Aam Sawal & Jawab' : 'Experienced Traders & Financial Managers — Probability & Risk Q&A')}</h2>
      ${qaBlocks}
    </div>
  </div>
</body>
</html>`;
}
