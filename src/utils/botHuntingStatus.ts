import {
  CYCLE_LANGUAGE_OPTIONS,
  resolveDefaultCycleLanguage,
  type CycleLanguageMode,
} from './cycleResearchBot';
import type { CountryCode } from '../types';

export const APP_LANGUAGE_STORAGE_KEY = 'smart_ai_preferred_language_v1';
export const APP_LANGUAGE_CHANGED_EVENT = 'smart_ai_language_changed';

export type BotHuntingPhase = 'IDLE' | 'WARMUP' | 'SNIPER_WAITING' | 'SCANNING';

export interface BotHuntingDisplayState {
  visible: boolean;
  phase: BotHuntingPhase;
  flashingHeadline: string;
  subMessage: string;
  compactToastTitle: string;
  compactToastSubtitle: string;
  language: CycleLanguageMode;
}

const VALID_LANG_CODES = new Set<string>(CYCLE_LANGUAGE_OPTIONS.map((o) => o.code));

export function isValidCycleLanguage(val: unknown): val is CycleLanguageMode {
  return typeof val === 'string' && VALID_LANG_CODES.has(val);
}

export function loadSavedAppLanguage(preferredCountry?: CountryCode): CycleLanguageMode {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
      if (isValidCycleLanguage(saved)) return saved;
    } catch {
      // Ignore storage access errors
    }
  }
  return resolveDefaultCycleLanguage(preferredCountry);
}

export function saveAppLanguage(lang: CycleLanguageMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, lang);
    window.dispatchEvent(new CustomEvent(APP_LANGUAGE_CHANGED_EVENT, { detail: lang }));
  } catch {
    // Ignore quota errors
  }
}

interface LocalizedHuntingStrings {
  scanningHeadline: string;
  scanningSub: (pairCount: number) => string;
  warmupHeadline: string;
  warmupSub: (ticksLeft: number) => string;
  sniperHeadline: string;
  sniperSub: (count: number, leadPair?: string) => string;
  toastScanningSub: string;
  toastWarmupSub: (ticksLeft: number) => string;
  toastSniperSub: (count: number, leadPair?: string) => string;
}

const LOCALIZED_STRINGS: Record<CycleLanguageMode, LocalizedHuntingStrings> = {
  en: {
    scanningHeadline: 'Searching for the best high-accuracy trade...',
    scanningSub: (n) =>
      `Scanning ${n} live pairs · 5m/1h trend, Anti-Chop Shield & Whale Filter active. Skipping weak entries.`,
    warmupHeadline: 'Warming up live market scanner...',
    warmupSub: (ticks) =>
      `Confirming live candles (${ticks} tick${ticks === 1 ? '' : 's'} left) before taking the first entry.`,
    sniperHeadline: 'Setup spotted — waiting for a better sniper entry price...',
    sniperSub: (count, pair) =>
      pair
        ? `${count} sniper${count === 1 ? '' : 's'} armed (${pair}) — waiting for pullback rate to maximize profit.`
        : `${count} sniper order${count === 1 ? '' : 's'} armed — waiting for pullback confirmation.`,
    toastScanningSub: 'Scanning live setups · High-Accuracy filter ON',
    toastWarmupSub: (ticks) => `Warm-up scan (${ticks} left) · Protecting capital`,
    toastSniperSub: (count, pair) =>
      pair ? `Sniper armed on ${pair} · Waiting better price` : `${count} sniper waiting better price`,
  },
  hinglish: {
    scanningHeadline: 'Best trade khoja jaa raha hai...',
    scanningSub: (n) =>
      `${n} live pairs scan ho rahe hain · 5m/1h trend, Anti-Chop Shield & Whale Filter ON. Galat entry block hai.`,
    warmupHeadline: 'Live market scan warm-up ho raha hai...',
    warmupSub: (ticks) =>
      `Pehli entry se pehle live candles verify ho rahi hain (${ticks} tick baaki).`,
    sniperHeadline: 'Achha setup mila — behtar sniper rate ka intezaar hai...',
    sniperSub: (count, pair) =>
      pair
        ? `${count} sniper ready (${pair}) — thode aur better rate par entry lega.`
        : `${count} sniper queue me hain — better entry rate ka intezaar chal raha hai.`,
    toastScanningSub: 'Live market scan chal raha hai · Safe entry filter ON',
    toastWarmupSub: (ticks) => `Market warm-up (${ticks} baaki) · Safe start`,
    toastSniperSub: (count, pair) =>
      pair ? `${pair} par sniper ready · Better rate ka intezaar` : `${count} sniper better rate par waiting`,
  },
  hi: {
    scanningHeadline: 'सबसे बेहतरीन ट्रेड खोजा जा रहा है...',
    scanningSub: (n) =>
      `${n} लाइव पेयर्स स्कैन हो रहे हैं · 5m/1h ट्रेंड और एंटी-चॉप शील्ड सक्रिय। कमजोर एंट्री ब्लॉक है।`,
    warmupHeadline: 'लाइव मार्केट स्कैन शुरू हो रहा है...',
    warmupSub: (ticks) =>
      `पहली एंट्री से पहले लाइव कैंडल की जांच हो रही है (${ticks} टिक बाकी)।`,
    sniperHeadline: 'अच्छा सेटअप मिला — बेहतर स्नाइपर रेट का इंतज़ार है...',
    sniperSub: (count, pair) =>
      pair
        ? `${count} स्नाइपर तैयार (${pair}) — बेहतर कीमत पर एंट्री की प्रतीक्षा।`
        : `${count} स्नाइपर कतार में हैं — बेहतर एंट्री कीमत का इंतज़ार।`,
    toastScanningSub: 'लाइव मार्केट स्कैन जारी · सुरक्षित फ़िल्टर चालू',
    toastWarmupSub: (ticks) => `वार्म-अप स्कैन (${ticks} बाकी)`,
    toastSniperSub: (count, pair) =>
      pair ? `${pair} स्नाइपर तैयार · बेहतर रेट का इंतज़ार` : `${count} स्नाइपर प्रतीक्षा में`,
  },
  mr: {
    scanningHeadline: 'सर्वोत्तम ट्रेड शोधला जात आहे...',
    scanningSub: (n) =>
      `${n} लाइव्ह पेअर्स स्कॅन सुरू आहे · 5m/1h ट्रेंड आणि अँटी-चॉप शील्ड सक्रिय. चुकीची एंट्री ब्लॉक केली आहे.`,
    warmupHeadline: 'लाइव्ह मार्केट स्कॅन सुरू होत आहे...',
    warmupSub: (ticks) =>
      `पहिल्या एंट्रीपूर्वी लाइव्ह कॅन्डल तपासणी सुरू आहे (${ticks} टिक बाकी).`,
    sniperHeadline: 'चांगला सेटअप मिळाला — चांगल्या स्नायपर दराची प्रतीक्षा आहे...',
    sniperSub: (count, pair) =>
      pair
        ? `${count} स्नायपर तयार (${pair}) — चांगल्या किमतीत एंट्रीसाठी प्रतीक्षा.`
        : `${count} स्नायपर रांगेत आहेत — चांगल्या एंट्री दराची प्रतीक्षा.`,
    toastScanningSub: 'लाइव्ह मार्केट स्कॅन सुरू · सुरक्षित फिल्टर ON',
    toastWarmupSub: (ticks) => `वॉर्म-अप स्कॅन (${ticks} बाकी)`,
    toastSniperSub: (count, pair) =>
      pair ? `${pair} स्नायपर तयार · चांगल्या दराची प्रतीक्षा` : `${count} स्नायपर प्रतीक्षेत`,
  },
  ja: {
    scanningHeadline: '最適なトレードを探しています...',
    scanningSub: (n) =>
      `${n}ペアをリアルタイムスキャン中 · 5m/1hトレンドとアンチチョップフィルターが有効です。`,
    warmupHeadline: 'ライブスキャナーをウォームアップ中...',
    warmupSub: (ticks) => `初回エントリー前にローソク足を確認中（残り${ticks}ティック）。`,
    sniperHeadline: '有望なセットアップを検出 — より有利な価格を待機中...',
    sniperSub: (count, pair) =>
      pair
        ? `${pair} でスナイパー待機中（${count}件）— 押し目・戻りを待っています。`
        : `${count}件のスナイパー注文が有利な価格を待機中です。`,
    toastScanningSub: '高精度フィルターでスキャン中',
    toastWarmupSub: (ticks) => `ウォームアップ中（残り${ticks}）`,
    toastSniperSub: (count, pair) =>
      pair ? `${pair} スナイパー待機中` : `スナイパー${count}件待機中`,
  },
  de: {
    scanningHeadline: 'Suche nach dem besten Trade...',
    scanningSub: (n) =>
      `Scanne ${n} Live-Paare · 5m/1h-Trend & Anti-Chop-Filter aktiv. Schwache Einstiege werden blockiert.`,
    warmupHeadline: 'Live-Marktscanner wird gestartet...',
    warmupSub: (ticks) => `Prüfe Live-Kerzen vor dem ersten Einstieg (noch ${ticks} Ticks).`,
    sniperHeadline: 'Setup erkannt — warte auf besseren Sniper-Einstieg...',
    sniperSub: (count, pair) =>
      pair
        ? `${count} Sniper aktiv (${pair}) — wartet auf besseren Rücksetzer-Preis.`
        : `${count} Sniper in Warteschlange — wartet auf optimalen Einstieg.`,
    toastScanningSub: 'Live-Scan aktiv · Sicherheitsfilter AN',
    toastWarmupSub: (ticks) => `Aufwärm-Scan (noch ${ticks})`,
    toastSniperSub: (count, pair) =>
      pair ? `Sniper auf ${pair} bereit · Wartet auf Preis` : `${count} Sniper wartet auf besseren Preis`,
  },
  fr: {
    scanningHeadline: 'Recherche du meilleur trade en cours...',
    scanningSub: (n) =>
      `Analyse de ${n} paires en direct · Tendance 5m/1h et filtre Anti-Chop actifs. Entrées risquées bloquées.`,
    warmupHeadline: 'Initialisation du scanner en direct...',
    warmupSub: (ticks) => `Vérification des bougies en direct (${ticks} cycles restants).`,
    sniperHeadline: 'Signal détecté — attente d’un meilleur prix d’entrée...',
    sniperSub: (count, pair) =>
      pair
        ? `${count} sniper armé (${pair}) — attente du repli pour optimiser le gain.`
        : `${count} sniper en attente d’un meilleur prix d’entrée.`,
    toastScanningSub: 'Scan en direct · Filtre haute précision ACTIF',
    toastWarmupSub: (ticks) => `Préchauffage (${ticks} restants)`,
    toastSniperSub: (count, pair) =>
      pair ? `Sniper prêt sur ${pair} · Attente prix` : `${count} sniper en attente`,
  },
};

export function resolveBotHuntingDisplay(input: {
  isRunning: boolean;
  openPositionsCount: number;
  pendingSnipersCount?: number;
  leadSniperPair?: string;
  warmupTicksRemaining?: number;
  scannedPairsCount?: number;
  language: CycleLanguageMode;
}): BotHuntingDisplayState {
  const strings = LOCALIZED_STRINGS[input.language] || LOCALIZED_STRINGS.en;

  if (!input.isRunning || input.openPositionsCount > 0) {
    return {
      visible: false,
      phase: 'IDLE',
      flashingHeadline: '',
      subMessage: '',
      compactToastTitle: '',
      compactToastSubtitle: '',
      language: input.language,
    };
  }

  const warmup = Math.max(0, Math.round(Number(input.warmupTicksRemaining) || 0));
  const snipers = Math.max(0, Math.round(Number(input.pendingSnipersCount) || 0));
  const pairs = Math.max(1, Math.round(Number(input.scannedPairsCount) || 6));

  if (warmup > 0) {
    return {
      visible: true,
      phase: 'WARMUP',
      flashingHeadline: strings.warmupHeadline,
      subMessage: strings.warmupSub(warmup),
      compactToastTitle: strings.warmupHeadline,
      compactToastSubtitle: strings.toastWarmupSub(warmup),
      language: input.language,
    };
  }

  if (snipers > 0) {
    return {
      visible: true,
      phase: 'SNIPER_WAITING',
      flashingHeadline: strings.sniperHeadline,
      subMessage: strings.sniperSub(snipers, input.leadSniperPair),
      compactToastTitle: strings.sniperHeadline,
      compactToastSubtitle: strings.toastSniperSub(snipers, input.leadSniperPair),
      language: input.language,
    };
  }

  return {
    visible: true,
    phase: 'SCANNING',
    flashingHeadline: strings.scanningHeadline,
    subMessage: strings.scanningSub(pairs),
    compactToastTitle: strings.scanningHeadline,
    compactToastSubtitle: strings.toastScanningSub,
    language: input.language,
  };
}
