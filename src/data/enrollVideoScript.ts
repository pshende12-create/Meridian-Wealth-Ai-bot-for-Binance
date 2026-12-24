export type EnrollVideoLang = 'hinglish' | 'en';

export interface EnrollVideoStep {
  id: string;
  stepNumber: number;
  durationSec: number;
  visualKind:
    | 'overview'
    | 'google_login'
    | 'binance_account'
    | 'api_keys'
    | 'ip_whitelist'
    | 'auto_connect'
    | 'plan_payment'
    | 'risk_launch';
  badge: { en: string; hinglish: string };
  title: { en: string; hinglish: string };
  summary: { en: string; hinglish: string };
  checklist: { en: string[]; hinglish: string[] };
  narration: { en: string; hinglish: string };
  warning?: { en: string; hinglish: string };
}

export const REAL_BOT_ENROLL_VIDEO_STEPS: EnrollVideoStep[] = [
  {
    id: 'enroll_01_overview',
    stepNumber: 1,
    durationSec: 16,
    visualKind: 'overview',
    badge: { en: 'STEP 01 · WELCOME', hinglish: 'STEP 01 · SHURUAAT' },
    title: {
      en: 'Start Your 15-Day Free Real Bot Trial',
      hinglish: 'Apna 15-Day Free Real Bot Trial Shuru Karein',
    },
    summary: {
      en: 'Real Spot & Real Futures AI Bots trade directly on your own Binance account — your money never leaves Binance.',
      hinglish: 'Real Spot aur Real Futures AI Bots seedha aapke apne Binance account par trade karte hain — aapka paisa hamesha Binance me hi safe rehta hai.',
    },
    checklist: {
      en: [
        '15 days free trial for every new signed-in user',
        'Admin & allowlisted VIP accounts get Free or Custom Plan',
        'Zero-withdrawal API security — bot can never withdraw funds',
      ],
      hinglish: [
        'Har naye login user ke liye 15 din bilkul free trial',
        'Admin aur allowlisted VIP accounts ke liye Free ya Custom Plan',
        'Zero-withdrawal API security — bot kabhi paisa withdraw nahi kar sakta',
      ],
    },
    narration: {
      en: 'Welcome to the Real Bot enrollment guide. Your funds always stay inside your own Binance account, never on our servers. Every new user gets a fifteen day free trial before choosing a plan, and admin-approved accounts can receive free or custom access.',
      hinglish: 'Real Bot enrollment guide me aapka swagat hai. Aapka paisa hamesha aapke apne Binance account me hi safe rehta hai. Har naye user ko pandrah din ka free trial milta hai, aur admin ke allow kiye gaye accounts ko free ya custom plan mil sakta hai.',
    },
  },
  {
    id: 'enroll_02_login',
    stepNumber: 2,
    durationSec: 14,
    visualKind: 'google_login',
    badge: { en: 'STEP 02 · ACCOUNT', hinglish: 'STEP 02 · LOGIN' },
    title: {
      en: 'Sign In Securely with Google',
      hinglish: 'Google Account se Safe Login Karein',
    },
    summary: {
      en: 'Tap Sign In at the top right so your trial countdown, settings, and VIP allowlist access sync automatically across devices.',
      hinglish: 'Top right par Sign In dabayein taaki aapka 15-day trial, bot settings, aur admin allowlist access har device par automatically sync ho.',
    },
    checklist: {
      en: [
        'Click Sign In with Google in the header',
        'Use the same email if Admin added you to VIP Free / Custom list',
        'Your Real Bot and Paper Bot settings remain completely isolated',
      ],
      hinglish: [
        'Header me Sign In with Google par click karein',
        'Agar Admin ne VIP Free ya Custom access diya hai to wahi email use karein',
        'Aapke Real Bot aur Paper Bot ki settings bilkul alag safe rehti hain',
      ],
    },
    narration: {
      en: 'Step two: Sign in with your Google account from the top header. This links your fifteen day trial timer, personal bot settings, and any free or custom VIP access granted by the admin directly to your email.',
      hinglish: 'Step do: Upar header se apne Google account se login karein. Isse aapka pandrah din ka trial, personal bot settings, aur admin se mila free ya custom access seedha aapke email se link ho jata hai.',
    },
  },
  {
    id: 'enroll_03_binance',
    stepNumber: 3,
    durationSec: 15,
    visualKind: 'binance_account',
    badge: { en: 'STEP 03 · BINANCE', hinglish: 'STEP 03 · BINANCE' },
    title: {
      en: 'Open Binance & Fund Your USDT Wallet',
      hinglish: 'Binance Account Kholein aur USDT Deposit Karein',
    },
    summary: {
      en: 'Have a verified Binance account with USDT in your Spot or USD-M Futures wallet before connecting the bot.',
      hinglish: 'Bot connect karne se pehle apne verified Binance account ke Spot ya Futures wallet me USDT ready rakhein.',
    },
    checklist: {
      en: [
        'Complete KYC on the official Binance app or website',
        'Deposit USDT (start small while testing — e.g. $50 to $100)',
        'Transfer desired margin into USD-M Futures wallet if using Futures Bot',
      ],
      hinglish: [
        'Official Binance app ya website par KYC complete karein',
        'USDT deposit karein (shuruaat chhote amount $50-$100 se karein)',
        'Futures Bot ke liye margin USD-M Futures wallet me transfer karein',
      ],
    },
    narration: {
      en: 'Step three: Make sure you have a verified Binance account with USDT ready. Start small while getting comfortable, such as fifty to one hundred dollars. For Futures scalping, transfer that margin into your USDT-M Futures wallet.',
      hinglish: 'Step teen: Apne verified Binance account me USDT ready rakhein. Shuruaat me chhota amount jaise pachas ya sau dollar se start karein. Futures bot ke liye utna balance Futures wallet me transfer kar lein.',
    },
  },
  {
    id: 'enroll_04_apikeys',
    stepNumber: 4,
    durationSec: 17,
    visualKind: 'api_keys',
    badge: { en: 'STEP 04 · API SECURITY', hinglish: 'STEP 04 · API SECURITY' },
    title: {
      en: 'Create Safe API Keys (Withdrawals OFF)',
      hinglish: 'Safe API Key Banayein (Withdrawals OFF Rakhein)',
    },
    summary: {
      en: 'In Binance API Management, create a System-generated API key with Reading and Trading enabled, and Withdrawals strictly disabled.',
      hinglish: 'Binance API Management me nayi API key banayein — sirf Reading aur Spot/Futures Trading ON karein, aur Withdrawals bilkul OFF rakhein.',
    },
    checklist: {
      en: [
        'Enable Reading: ON',
        'Enable Spot & Margin Trading / Enable Futures: ON',
        'Enable Withdrawals: STRICTLY OFF (never turn on)',
      ],
      hinglish: [
        'Enable Reading: ON rakhein',
        'Enable Spot / Enable Futures Trading: ON rakhein',
        'Enable Withdrawals: BILKUL OFF rakhein (kabhi ON na karein)',
      ],
    },
    warning: {
      en: 'Never enable withdrawals and never share your API Secret with anyone.',
      hinglish: 'Withdrawals kabhi ON na karein aur API Secret kisi ke sath share na karein.',
    },
    narration: {
      en: 'Step four is the most important for safety. Inside Binance API Management, create a new key and enable only Reading plus Spot or Futures trading. Keep Enable Withdrawals strictly turned off so your funds can never be moved out.',
      hinglish: 'Step chaar safety ke liye sabse zaroori hai. Binance API Management me nayi key banayein, sirf Reading aur Spot ya Futures trading ON karein, aur Withdrawals option bilkul OFF rakhein.',
    },
  },
  {
    id: 'enroll_05_ip',
    stepNumber: 5,
    durationSec: 15,
    visualKind: 'ip_whitelist',
    badge: { en: 'STEP 05 · TRUSTED IP', hinglish: 'STEP 05 · TRUSTED IP' },
    title: {
      en: 'Whitelist Server IP on Binance',
      hinglish: 'Server IP ko Binance me Whitelist Karein',
    },
    summary: {
      en: 'Binance requires IP restriction for trading keys. Copy the Server Outbound IP from Real Bot and paste it under Trusted IPs.',
      hinglish: 'Real Bot screen se Server Outbound IP copy karein aur Binance API Management ke Restrict access to trusted IPs me paste karke Save karein.',
    },
    checklist: {
      en: [
        'Open Real Bot tab and tap Copy Server IP',
        'Select "Restrict access to trusted IPs only" in Binance',
        'Paste the IP, confirm, and click Save on Binance',
      ],
      hinglish: [
        'Real Bot tab kholein aur Copy Server IP par click karein',
        'Binance me "Restrict access to trusted IPs only" chunein',
        'IP paste karein aur Binance par Save kar dein',
      ],
    },
    narration: {
      en: 'Step five: Copy the Server Outbound IP displayed inside the Real Bot tab. Paste it inside Binance under Restrict access to trusted IPs only, then save. This ensures only your app server can execute approved orders.',
      hinglish: 'Step paanch: Real Bot tab me dikhne wala Server Outbound IP copy karein aur Binance me Restrict access to trusted IPs only me paste karke Save kar dein. Isse extra security mil jati hai.',
    },
  },
  {
    id: 'enroll_06_connect',
    stepNumber: 6,
    durationSec: 15,
    visualKind: 'auto_connect',
    badge: { en: 'STEP 06 · VERIFY', hinglish: 'STEP 06 · CONNECT' },
    title: {
      en: 'Connect & Verify Your Live Balance',
      hinglish: 'Connect Karein aur Live Balance Verify Karein',
    },
    summary: {
      en: 'Save your API Key & Secret in your secure vault or server Secrets, then tap Verify / Auto-Connect to check permissions and live margin.',
      hinglish: 'API Key aur Secret save karke Auto-Connect / Verify dabayein — app khud check karega ki Withdrawals OFF hai aur aapka live balance dikhayega.',
    },
    checklist: {
      en: [
        'Automatic audit verifies Enable Withdrawals is OFF',
        'Live Free Margin & Wallet Total appear inside Real Bot',
        'Rate-limit shield & WebSocket protect your connection automatically',
      ],
      hinglish: [
        'Automatic security check verify karta hai ki Withdrawals OFF hai',
        'Real Bot me live Free Margin aur Wallet Balance dikh jata hai',
        'Built-in rate-limit shield aur WebSocket connection ko safe rakhte hain',
      ],
    },
    narration: {
      en: 'Step six: Once your keys are saved securely, tap Auto-Connect. The app verifies that withdrawals are disabled, confirms live trading permission, and displays your real Binance balance with rate-limit protection active.',
      hinglish: 'Step che: Keys securely save hone ke baad Auto-Connect dabayein. App check karega ki withdrawals OFF hain, live permission active hai, aur aapka real Binance balance screen par aa jayega.',
    },
  },
  {
    id: 'enroll_07_plan',
    stepNumber: 7,
    durationSec: 17,
    visualKind: 'plan_payment',
    badge: { en: 'STEP 07 · ENROLL PLAN', hinglish: 'STEP 07 · PLAN & PAY' },
    title: {
      en: 'Choose Plan or Pay via Binance Pay / BEP20 USDT',
      hinglish: 'Plan Chunein ya Binance Pay / BEP20 USDT se Pay Karein',
    },
    summary: {
      en: 'After your 15-day free trial, enroll easily with USDT (BEP20 QR + instant TX auto-verify) or USD. Admin-approved VIP accounts activate automatically.',
      hinglish: '15 din ke free trial ke baad BEP20 USDT QR scan karke TX hash se instant auto-approve karein ya USD option chunein. Admin-allowed VIP accounts seedha unlocked rehte hain.',
    },
    checklist: {
      en: [
        'Regular users: 15 days free, then weekly base + HWM Profit Fuel',
        'Scan BEP20 USDT QR or use Binance Pay — paste TX hash for auto-approval',
        'No profit fee is ever charged on losing trades or drawdowns',
      ],
      hinglish: [
        'Regular users: 15 din free, phir weekly base + HWM Profit Fuel',
        'BEP20 USDT QR scan karein ya Binance Pay use karein — TX hash se auto-approve',
        'Loss ya drawdown par kabhi koi profit share fee nahi lagti',
      ],
    },
    narration: {
      en: 'Step seven: After your fifteen day free trial ends, enroll right inside the Real Bot billing panel. Scan the BEP20 USDT QR code or pay via Binance Pay, paste your transaction hash, and access unlocks automatically. Remember, High-Water Mark profit fuel is never charged on losses.',
      hinglish: 'Step saat: Pandrah din ka free trial khatam hone ke baad Real Bot billing panel se seedha enroll karein. BEP20 USDT QR scan karein ya Binance Pay se pay karein, transaction hash paste karein aur access turant chalu ho jayega. Loss par kabhi profit fee nahi lagti.',
    },
  },
  {
    id: 'enroll_08_launch',
    stepNumber: 8,
    durationSec: 16,
    visualKind: 'risk_launch',
    badge: { en: 'STEP 08 · GO LIVE', hinglish: 'STEP 08 · START BOT' },
    title: {
      en: 'Set Risk Limits & Launch Real Bot Safely',
      hinglish: 'Risk Limit Set Karein aur Real Bot Safe Start Karein',
    },
    summary: {
      en: 'Start with low leverage (2x–3x), small margin per trade, Daily Max Loss Guard, and Auto Break-Even Lock before pressing Start.',
      hinglish: 'Start dabane se pehle low leverage (2x-3x), chhota margin per trade, Daily Max Loss limit aur Auto Break-Even Lock zaroor check karein.',
    },
    checklist: {
      en: [
        'Test your strategy in Paper Bot first if new',
        'Enable BTC Crash Shield & Daily Max Loss halt',
        'You can pause or Stop All bots anytime in one click',
      ],
      hinglish: [
        'Naye hain to pehle Paper Bot me strategy test karein',
        'BTC Crash Shield aur Daily Max Loss halt ON rakhein',
        'Aap kabhi bhi ek click me bot pause ya Stop All kar sakte hain',
      ],
    },
    narration: {
      en: 'Final step: Configure your risk limits before launching. Choose low leverage like two or three x, small margin per trade, and keep Daily Max Loss and Break-Even Lock turned on. You are now ready to trade smarter and stay in full control.',
      hinglish: 'Aakhiri step: Start karne se pehle apni risk limit set karein. Low leverage jaise do ya teen x, chhota margin, aur Daily Max Loss aur Break-Even Lock hamesha ON rakhein. Ab aap bilkul ready hain — safe aur smart trading karein!',
    },
  },
];

export function findEnrollVideoStepById(stepId: string): EnrollVideoStep | null {
  return REAL_BOT_ENROLL_VIDEO_STEPS.find((s) => s.id === stepId) ?? null;
}
