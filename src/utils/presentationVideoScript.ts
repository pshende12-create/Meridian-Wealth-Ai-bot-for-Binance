import type { CountryCode } from '../types.ts';

export type VideoVoiceLanguage =
  | 'en-US'
  | 'en-GB'
  | 'hi-IN'
  | 'hinglish'
  | 'de-DE'
  | 'fr-FR'
  | 'ja-JP'
  | 'de-CH';

export type VideoOrientation = 'horizontal' | 'vertical';

export type VideoVoiceGender = 'male' | 'female';

export const DEFAULT_VIDEO_VOICE_GENDER: VideoVoiceGender = 'male';

export interface VideoLanguageOption {
  code: VideoVoiceLanguage;
  label: string;
  nativeLabel: string;
  regionLabel: string;
  bcp47: string;
  ttsVoiceName: 'Kore' | 'Fenrir' | 'Zephyr' | 'Puck' | 'Charon';
  ttsStyleDirective: string;
  edgeMaleVoice: string;
  edgeFemaleVoice: string;
  malePersonaLabel: string;
  femalePersonaLabel: string;
}

export const VIDEO_LANGUAGE_OPTIONS: readonly VideoLanguageOption[] = [
  {
    code: 'en-US',
    label: 'English (US)',
    nativeLabel: 'English (US)',
    regionLabel: 'United States / Default',
    bcp47: 'en-US',
    ttsVoiceName: 'Fenrir',
    ttsStyleDirective:
      'Confident, warm, inspiring American institutional keynote presenter. Clear pacing and motivational clarity.',
    edgeMaleVoice: 'en-US-AndrewMultilingualNeural',
    edgeFemaleVoice: 'en-US-AvaMultilingualNeural',
    malePersonaLabel: 'Andrew (Male)',
    femalePersonaLabel: 'Ava (Female)',
  },
  {
    code: 'en-GB',
    label: 'English (UK)',
    nativeLabel: 'English (UK)',
    regionLabel: 'United Kingdom',
    bcp47: 'en-GB',
    ttsVoiceName: 'Charon',
    ttsStyleDirective:
      'Composed, articulate British financial strategist delivering an inspiring keynote presentation.',
    edgeMaleVoice: 'en-GB-RyanNeural',
    edgeFemaleVoice: 'en-GB-SoniaNeural',
    malePersonaLabel: 'Ryan (Male)',
    femalePersonaLabel: 'Sonia (Female)',
  },
  {
    code: 'hi-IN',
    label: 'Hindi (India)',
    nativeLabel: 'हिन्दी (भारत)',
    regionLabel: 'India',
    bcp47: 'hi-IN',
    ttsVoiceName: 'Kore',
    ttsStyleDirective:
      'Warm, energetic, trustworthy Indian keynote speaker speaking natural, clear Hindi with motivational rhythm.',
    edgeMaleVoice: 'hi-IN-MadhurNeural',
    edgeFemaleVoice: 'hi-IN-SwaraNeural',
    malePersonaLabel: 'Madhur (Male)',
    femalePersonaLabel: 'Swara (Female)',
  },
  {
    code: 'hinglish',
    label: 'Hinglish (India)',
    nativeLabel: 'Hinglish (India)',
    regionLabel: 'India · Bilingual',
    bcp47: 'en-IN',
    ttsVoiceName: 'Puck',
    ttsStyleDirective:
      'Confident, modern Indian fintech mentor speaking natural conversational Hinglish with inspiring clarity.',
    edgeMaleVoice: 'en-IN-PrabhatNeural',
    edgeFemaleVoice: 'en-IN-NeerjaExpressiveNeural',
    malePersonaLabel: 'Prabhat (Male)',
    femalePersonaLabel: 'Neerja (Female)',
  },
  {
    code: 'de-DE',
    label: 'German (Eurozone)',
    nativeLabel: 'Deutsch (Europa)',
    regionLabel: 'Europe (Eurozone)',
    bcp47: 'de-DE',
    ttsVoiceName: 'Charon',
    ttsStyleDirective:
      'Precise, inspiring German institutional investment presenter with crisp articulation and calm authority.',
    edgeMaleVoice: 'de-DE-ChristophNeural',
    edgeFemaleVoice: 'de-DE-TanjaNeural',
    malePersonaLabel: 'Christoph (Male)',
    femalePersonaLabel: 'Tanja (Female)',
  },
  {
    code: 'fr-FR',
    label: 'French (Europe)',
    nativeLabel: 'Français (Europe)',
    regionLabel: 'Europe / Switzerland',
    bcp47: 'fr-FR',
    ttsVoiceName: 'Zephyr',
    ttsStyleDirective:
      'Refined, motivating French wealth management presenter with clear, poised keynote delivery.',
    edgeMaleVoice: 'fr-FR-YvesNeural',
    edgeFemaleVoice: 'fr-FR-YvetteNeural',
    malePersonaLabel: 'Yves (Male)',
    femalePersonaLabel: 'Yvette (Female)',
  },
  {
    code: 'ja-JP',
    label: 'Japanese (Japan)',
    nativeLabel: '日本語 (日本)',
    regionLabel: 'Japan',
    bcp47: 'ja-JP',
    ttsVoiceName: 'Kore',
    ttsStyleDirective:
      'Respectful, clear, uplifting Japanese financial presentation narrator with crisp professional pacing.',
    edgeMaleVoice: 'ja-JP-KeitaNeural',
    edgeFemaleVoice: 'ja-JP-NanamiNeural',
    malePersonaLabel: 'Keita (Male)',
    femalePersonaLabel: 'Nanami (Female)',
  },
  {
    code: 'de-CH',
    label: 'German (Switzerland)',
    nativeLabel: 'Deutsch (Schweiz)',
    regionLabel: 'Switzerland',
    bcp47: 'de-CH',
    ttsVoiceName: 'Fenrir',
    ttsStyleDirective:
      'Calm, authoritative Swiss private-banking presenter speaking clear Swiss Standard German with inspiring confidence.',
    edgeMaleVoice: 'de-CH-JanNeural',
    edgeFemaleVoice: 'de-CH-LeniNeural',
    malePersonaLabel: 'Jan (Male)',
    femalePersonaLabel: 'Leni (Female)',
  },
];

export const DEFAULT_VIDEO_LANGUAGE: VideoVoiceLanguage = 'en-US';

export function isValidVideoVoiceLanguage(value: unknown): value is VideoVoiceLanguage {
  return (
    typeof value === 'string' &&
    VIDEO_LANGUAGE_OPTIONS.some((opt) => opt.code === value)
  );
}

export function isValidVideoVoiceGender(value: unknown): value is VideoVoiceGender {
  return value === 'male' || value === 'female';
}

export function getVideoLanguageOption(code: VideoVoiceLanguage): VideoLanguageOption {
  return (
    VIDEO_LANGUAGE_OPTIONS.find((opt) => opt.code === code) ?? VIDEO_LANGUAGE_OPTIONS[0]
  );
}

/**
 * Returns the single, locked studio neural presenter voice ID for a language & gender.
 * Every slide (Part 1–8) uses this exact same voice so Male & Female voices are NEVER mixed.
 */
export function getStudioNeuralVoiceId(
  lang: VideoVoiceLanguage,
  gender: VideoVoiceGender = DEFAULT_VIDEO_VOICE_GENDER,
): string {
  const opt = getVideoLanguageOption(lang);
  return gender === 'female' ? opt.edgeFemaleVoice : opt.edgeMaleVoice;
}

export function getStudioPersonaLabel(
  lang: VideoVoiceLanguage,
  gender: VideoVoiceGender = DEFAULT_VIDEO_VOICE_GENDER,
): string {
  const opt = getVideoLanguageOption(lang);
  return gender === 'female' ? opt.femalePersonaLabel : opt.malePersonaLabel;
}

export function getStaticVoiceoverUrl(
  lang: VideoVoiceLanguage,
  sceneId: string,
  gender: VideoVoiceGender = DEFAULT_VIDEO_VOICE_GENDER,
): string {
  return `/assets/presentation-voiceovers/${gender}/${lang}/${sceneId}.mp3`;
}

export function resolveDefaultVideoLanguageForCountry(
  country?: CountryCode | string | null,
): VideoVoiceLanguage {
  switch (country) {
    case 'IN':
      return 'hi-IN';
    case 'GB':
      return 'en-GB';
    case 'EU':
      return 'de-DE';
    case 'JP':
      return 'ja-JP';
    case 'CH':
      return 'de-CH';
    case 'US':
    case 'GLOBAL':
    default:
      return 'en-US';
  }
}

export function getCanvasDimensionsForOrientation(orientation: VideoOrientation): {
  width: number;
  height: number;
} {
  return orientation === 'vertical'
    ? { width: 720, height: 1280 }
    : { width: 1280, height: 720 };
}

export type PresentationVideoVisualType =
  | 'hero_hook'
  | 'retail_problem'
  | 'five_layer_pipeline'
  | 'gem_donut'
  | 'lower_circuit_candles'
  | 'three_stage_ladder'
  | 'super_brain_orbit'
  | 'motivational_cta';

export interface LocalizedSceneText {
  kicker: string;
  headline: string;
  subline: string;
  statBadge: string;
  voiceover: string;
}

export interface PresentationVideoScene {
  id: string;
  index: number;
  startSec: number;
  endSec: number;
  accentHex: string;
  visualType: PresentationVideoVisualType;
  translations: Record<VideoVoiceLanguage, LocalizedSceneText>;
}

export const PRESENTATION_VIDEO_SCENES: readonly PresentationVideoScene[] = [
  {
    id: 'hero-hook',
    index: 1,
    startSec: 0,
    endSec: 9,
    accentHex: '#F59E0B',
    visualType: 'hero_hook',
    translations: {
      'en-US': {
        kicker: 'ACT 01 · AUTOMATED BOT WEALTH ENGINE',
        headline: 'Yes — Smart AI Bots Can Build Real Wealth 24/7',
        subline:
          'Smart Investment AI Research lets anyone earn with disciplined automated Spot & Futures bots—zero guesswork.',
        statBadge: '24/7 PROFIT BOT · NON-CUSTODIAL',
        voiceover:
          'Markets reward discipline, not emotion. With the Smart Investment AI Trading Bot, anyone can build real profits twenty-four seven—using institutional mathematics instead of fear and guesswork.',
      },
      'en-GB': {
        kicker: 'ACT 01 · AUTOMATED BOT WEALTH ENGINE',
        headline: 'Yes — Smart AI Bots Can Compound Real Wealth 24/7',
        subline:
          'Smart Investment AI Research turns 24/7 volatility into disciplined automated Spot & Futures profit.',
        statBadge: '24/7 PROFIT BOT · NON-CUSTODIAL',
        voiceover:
          'Financial markets reward discipline rather than emotion. With the Smart Investment AI Trading Bot, you can generate disciplined returns around the clock using institutional mathematics instead of guesswork.',
      },
      'hi-IN': {
        kicker: 'अध्याय 01 · ऑटोमेटेड बॉट से स्मार्ट कमाई',
        headline: 'हाँ — स्मार्ट AI बॉट से भी नियमित पैसा बनाया जा सकता है',
        subline:
          'Smart Investment AI Research का 24/7 ऑटोमेटेड स्पॉट और फ्यूचर्स बॉट सटीक गणित से लगातार मुनाफा कमाता है।',
        statBadge: '24/7 प्रॉफिट बॉट · नॉन-कस्टोडियल',
        voiceover:
          'बाज़ार भावनाओं को नहीं, अनुशासन को इनाम देता है। Smart Investment AI Trading Bot के साथ आप भी 24 घंटे ऑटोमेटेड ट्रेडिंग से नियमित पैसा बना सकते हैं—जहाँ डर और अंदाज़े की जगह सटीक गणित काम करता है।',
      },
      hinglish: {
        kicker: 'ACT 01 · AUTOMATED BOT SE SMART KAMAI',
        headline: 'Haan — App Ke AI Bot Se Bhi Real Paisa Banaya Ja Sakta Hai',
        subline:
          'Smart Investment AI Research ka 24/7 automated Spot aur Futures bot discipline aur math se profit compound karta hai.',
        statBadge: '24/7 PROFIT BOT · NON-CUSTODIAL',
        voiceover:
          'Markets emotion ko nahi, discipline ko reward karte hain. Smart Investment AI Trading Bot ke saath aap bhi 24/7 automated trading se real paisa bana sakte hain—jahan fear aur guesswork ki jagah institutional math kaam karta hai.',
      },
      'de-DE': {
        kicker: 'AKT 01 · AUTOMATISIERTER BOT-VERMÖGENSAUFBAU',
        headline: 'Ja — Mit Dem KI-Bot Lässt Sich 24/7 Geld Verdienen',
        subline:
          'Smart Investment AI Research nutzt automatisierte Spot- & Futures-Bots für disziplinierten Vermögensaufbau.',
        statBadge: '24/7 PROFIT-BOT · NON-CUSTODIAL',
        voiceover:
          'Märkte belohnen Disziplin, nicht Emotionen. Mit dem Smart Investment AI Trading Bot können auch Sie rund um die Uhr systematisch Gewinne erzielen—mit institutioneller Mathematik statt Zufall.',
      },
      'fr-FR': {
        kicker: 'ACTE 01 · CRÉATION DE RICHESSE PAR ROBOT IA',
        headline: 'Oui — Un Robot IA Peut Générer Des Gains 24/7',
        subline:
          'Smart Investment AI Research automatise le trading Spot et Futures avec une rigueur mathématique institutionnelle.',
        statBadge: 'ROBOT PROFIT 24/7 · NON-CUSTODIAL',
        voiceover:
          'Les marchés récompensent la discipline, jamais l’émotion. Avec le robot de trading Smart Investment AI, chacun peut générer des profits réguliers vingt-quatre heures sur vingt-quatre grâce aux mathématiques institutionnelles.',
      },
      'ja-JP': {
        kicker: '第1幕 · 自動AIボットで資産を築く',
        headline: 'AIトレーディングボットで24時間着実に収益を生む',
        subline:
          'Smart Investment AI Researchの自動現物・先物ボットが機関投資家レベルの数学で利益を積み上げます。',
        statBadge: '24時間自動収益ボット · 自己管理型',
        voiceover:
          '市場が報いるのは感情ではなく規律です。Smart Investment AIの自動トレーディングボットなら、誰でも24時間数学的なルールで着実に収益を積み上げることができます。',
      },
      'de-CH': {
        kicker: 'AKT 01 · AUTOMATISIERTER VERMÖGENSAUFBAU',
        headline: 'Ja — Mit Dem KI-Bot Lässt Sich Systematisch Geld Verdienen',
        subline:
          'Smart Investment AI Research verbindet 24/7 Spot- & Futures-Automatisierung mit präziser Risikokontrolle.',
        statBadge: '24/7 PROFIT-BOT · NON-CUSTODIAL',
        voiceover:
          'Finanzmärkte belohnen Disziplin statt Emotionen. Mit dem Smart Investment AI Trading Bot können Sie rund um die Uhr systematisch Erträge aufbauen—gestützt auf klare Mathematik und Risikokontrolle.',
      },
    },
  },
  {
    id: 'retail-problem',
    index: 2,
    startSec: 9,
    endSec: 18,
    accentHex: '#FB7185',
    visualType: 'retail_problem',
    translations: {
      'en-US': {
        kicker: 'ACT 02 · WHY 90% OF TRADERS LOSE',
        headline: 'FOMO Tops & Falling Knives Drain Capital',
        subline:
          'Humans chase green spikes, catch crashing knives blindly, and hesitate when stop-loss matters most.',
        statBadge: '6 ANTI-TRAP SHIELDS ACTIVE',
        voiceover:
          'Most traders fail for two simple reasons: chasing vertical pumps in greed, and catching falling knives without proof. Our six anti-trap shields block both automatically.',
      },
      'en-GB': {
        kicker: 'ACT 02 · WHY 90% OF TRADERS LOSE',
        headline: 'FOMO Spikes & Falling Knives Erode Capital',
        subline:
          'Retail traders chase late rallies, catch falling knives without proof, and hesitate at critical exits.',
        statBadge: '6 ANTI-TRAP SHIELDS ACTIVE',
        voiceover:
          'Most traders lose capital for two reasons: chasing vertical rallies out of greed, and buying falling knives without confirmation. Our six shields block both automatically.',
      },
      'hi-IN': {
        kicker: 'अध्याय 02 · 90% ट्रेडर्स क्यों हारते हैं',
        headline: 'FOMO टॉप और गिरते चाकू पूंजी खत्म कर देते हैं',
        subline:
          'इंसान लालच में टॉप पर खरीदता है, बिना पुष्टि गिरते कॉइन में कूदता है और स्टॉप-लॉस पर हिचकिचाता है।',
        statBadge: '6 एंटी-ट्रैप शील्ड सक्रिय',
        voiceover:
          'अधिकतर ट्रेडर्स दो गलतियों से नुकसान उठाते हैं: लालच में तेज़ उछाल के पीछे भागना, और बिना पुष्टि गिरते बाज़ार में कूदना। हमारे 6 सुरक्षा कवच दोनों को रोकते हैं।',
      },
      hinglish: {
        kicker: 'ACT 02 · 90% TRADERS KYUN HAARTE HAIN',
        headline: 'FOMO Tops Aur Girte Knives Capital Kha Jaate Hain',
        subline:
          'Insaan green pump me FOMO buy karta hai, bina floor confirm kiye girte coin me jump karta hai, aur exit par hesitate karta hai.',
        statBadge: '6 ANTI-TRAP SHIELDS ACTIVE',
        voiceover:
          'Zyada tar traders do galtiyon se haarte hain: greed me vertical pump chase karna, aur bina confirmation girta knife pakadna. Hamare 6 anti-trap shields dono ko block karte hain.',
      },
      'de-DE': {
        kicker: 'AKT 02 · WARUM 90% DER TRADER VERLIEREN',
        headline: 'FOMO-Spitzen Und Fallende Messer Kosten Kapital',
        subline:
          'Menschen kaufen aus Gier am Hochpunkt, greifen blind in Abstürze und zögern beim Stop-Loss.',
        statBadge: '6 ANTI-TRAP-SCHILDE AKTIV',
        voiceover:
          'Die meisten Trader scheitern an zwei Fehlern: aus Gier späten Anstiegen hinterherzulaufen und ohne Bestätigung ins fallende Messer zu greifen. Sechs Schutzschilde blockieren beides.',
      },
      'fr-FR': {
        kicker: 'ACTE 02 · POURQUOI 90% DES TRADERS PERDENT',
        headline: 'Les Pics FOMO Et Couteaux Qui Tombent Coûtent Cher',
        subline:
          'L’humain achète trop tard par avidité, rattrape des chutes sans preuve et hésite au stop-loss.',
        statBadge: '6 BOUCLIERS ANTI-PIÈGES ACTIFS',
        voiceover:
          'La plupart des traders échouent pour deux raisons : poursuivre les hausses verticales par avidité, et acheter des chutes sans confirmation. Nos six boucliers bloquent les deux.',
      },
      'ja-JP': {
        kicker: '第2幕 · 90%が負ける理由',
        headline: '高値掴みと落ちるナイフが資金を削る',
        subline:
          '人は急騰を追いかけ、底を確認せず下落に飛び込み、損切りをためらってしまいます。',
        statBadge: '6つの罠回避シールド稼働中',
        voiceover:
          '多くのトレーダーが負ける理由は2つです。欲で急騰を追いかけ、底を確認せずに落ちるナイフを掴むこと。6つの防御シールドが両方を自動で遮断します。',
      },
      'de-CH': {
        kicker: 'AKT 02 · WARUM 90% KAPITAL VERLIEREN',
        headline: 'FOMO-Käufe Und Fallende Messer Kosten Rendite',
        subline:
          'Emotionale Einstiege am Hochpunkt und unbestätigte Abstürze werden durch sechs Schutzschilde gestoppt.',
        statBadge: '6 ANTI-TRAP-SCHILDE AKTIV',
        voiceover:
          'Die meisten Verluste entstehen durch späte Gier-Käufe und ungesicherte Einstiege in Abstürze. Unsere sechs Schutzschilde blockieren beide Fallen automatisch.',
      },
    },
  },
  {
    id: 'five-layer-pipeline',
    index: 3,
    startSec: 18,
    endSec: 27,
    accentHex: '#38BDF8',
    visualType: 'five_layer_pipeline',
    translations: {
      'en-US': {
        kicker: 'ACT 03 · THE 5-LAYER SNIPER PIPELINE',
        headline: 'Five Strict Gates Before A Single Dollar Enters',
        subline:
          '1,400+ pairs scanned -> 7-point MTF technical sniper -> 6 safety shields -> CFO sizing -> 3-stage exit.',
        statBadge: '5 GATES · ZERO EMOTIONAL ENTRIES',
        voiceover:
          'Before a single dollar enters the market, every setup must pass five automated gates: liquidity radar, seven-point technical alignment, safety shields, CFO risk sizing, and staged exits.',
      },
      'en-GB': {
        kicker: 'ACT 03 · THE 5-LAYER SNIPER PIPELINE',
        headline: 'Five Strict Gates Before Any Capital Enters',
        subline:
          '1,400+ pairs scanned -> 7-point MTF technical sniper -> 6 safety shields -> CFO sizing -> 3-stage exit.',
        statBadge: '5 GATES · ZERO EMOTIONAL ENTRIES',
        voiceover:
          'Before a single pound or dollar enters the market, every trade must clear five automated gates: liquidity radar, seven-point technical alignment, safety shields, CFO sizing, and staged exits.',
      },
      'hi-IN': {
        kicker: 'अध्याय 03 · 5-लेयर संस्थागत पाइपलाइन',
        headline: 'एक भी रुपया लगने से पहले 5 सख्त जांच गेट',
        subline:
          '1,400+ पेयर स्कैन -> 7-पॉइंट टेक्निकल स्नाइपर -> 6 सुरक्षा कवच -> CFO साइज़िंग -> 3-स्टेज एग्ज़िट।',
        statBadge: '5 गेट्स · शून्य भावनात्मक एंट्री',
        voiceover:
          'एक भी डॉलर निवेश होने से पहले हर ट्रेड को 5 स्वचालित गेट पास करने होते हैं: लिक्विडिटी रडार, 7-पॉइंट टेक्निकल जांच, 6 सुरक्षा कवच, CFO रिस्क साइज़िंग और 3-स्टेज एग्ज़िट।',
      },
      hinglish: {
        kicker: 'ACT 03 · 5-LAYER INSTITUTIONAL PIPELINE',
        headline: 'Ek Dollar Lagane Se Pehle 5 Strict Gates',
        subline:
          '1,400+ pairs scan -> 7-point MTF sniper -> 6 safety shields -> CFO sizing -> 3-stage zero-loss exit.',
        statBadge: '5 GATES · ZERO EMOTIONAL ENTRIES',
        voiceover:
          'Ek bhi dollar enter hone se pehle har setup ko 5 automated gates pass karne padte hain: liquidity radar, 7-point technical sniper, safety shields, CFO sizing, aur staged exit.',
      },
      'de-DE': {
        kicker: 'AKT 03 · DIE 5-STUFEN-SNIPER-PIPELINE',
        headline: 'Fünf Strenge Prüfungen Vor Jedem Einsatz',
        subline:
          '1.400+ Paare -> 7-Punkte-Technik-Sniper -> 6 Schutzschilde -> CFO-Sizing -> 3-Stufen-Exit.',
        statBadge: '5 GATES · KEINE EMOTIONALEN ENTRIES',
        voiceover:
          'Bevor ein einziger Euro investiert wird, durchläuft jedes Setup fünf automatische Prüfungen: Liquiditätsradar, sieben technische Kriterien, Schutzschilde, CFO-Sizing und gestaffelte Exits.',
      },
      'fr-FR': {
        kicker: 'ACTE 03 · PIPELINE INSTITUTIONNEL EN 5 ÉTAPES',
        headline: 'Cinq Filtres Stricts Avant Chaque Entrée',
        subline:
          '1 400+ paires -> Sniper technique 7 points -> 6 boucliers -> Taille CFO -> Sortie en 3 paliers.',
        statBadge: '5 FILTRES · ZÉRO ENTRÉE ÉMOTIONNELLE',
        voiceover:
          'Avant qu’un seul euro n’entre sur le marché, chaque opportunité franchit cinq filtres automatiques : radar de liquidité, alignement technique en sept points, boucliers, gestion CFO et sorties échelonnées.',
      },
      'ja-JP': {
        kicker: '第3幕 · 5段階スナイパー検証',
        headline: '1ドル投じる前に5つの厳格な関門を通過',
        subline:
          '1,400銘柄監視 -> 7項目テクニカル -> 6つの安全盾 -> CFO資金配分 -> 3段階利確。',
        statBadge: '5段階ゲート · 感情エントリーゼロ',
        voiceover:
          '資金を投じる前に、すべての取引は5つの自動ゲートを通過します。流動性レーダー、7項目テクニカル整合、安全シールド、CFO資金管理、そして3段階決済です。',
      },
      'de-CH': {
        kicker: 'AKT 03 · 5-STUFEN-PRÜFPROZESS',
        headline: 'Fünf Strikte Filter Vor Jedem Kapital-Einsatz',
        subline:
          '1’400+ Paare -> 7-Punkte-Technik -> 6 Schutzschilde -> CFO-Risikosteuerung -> 3-Stufen-Exit.',
        statBadge: '5 FILTER · NULL EMOTIONALE EINSTIEGE',
        voiceover:
          'Bevor Kapital eingesetzt wird, prüft das System fünf strikte Stufen: Liquiditätsradar, sieben technische Signale, Schutzschilde, CFO-Positionsgrösse und gestaffelte Ausstiege.',
      },
    },
  },
  {
    id: 'gem-selection',
    index: 4,
    startSec: 27,
    endSec: 37,
    accentHex: '#10B981',
    visualType: 'gem_donut',
    translations: {
      'en-US': {
        kicker: 'ACT 04 · 100-POINT GEM SCORING ENGINE',
        headline: 'Spot True Asymmetric Gems At Deep Value',
        subline:
          '6 weighted quantitative factors score up to 100 pts. Only score >= 84 & R:R >= 2.6x earns the Gem Flag.',
        statBadge: 'SCORE >= 84 · 40% / 35% / 25% TRANCHES',
        voiceover:
          'How are gems selected? Six transparent factors totaling one hundred points measure deep 200-EMA discount, asymmetric reward, oversold RSI, whale accumulation, catalysts, and convexity. Only scores above eighty-four qualify.',
      },
      'en-GB': {
        kicker: 'ACT 04 · 100-POINT GEM SCORING ENGINE',
        headline: 'Identify Asymmetric Gems At Deep Value',
        subline:
          '6 weighted quantitative factors score up to 100 pts. Only score >= 84 & R:R >= 2.6x earns the Gem Flag.',
        statBadge: 'SCORE >= 84 · 40% / 35% / 25% TRANCHES',
        voiceover:
          'How are high-conviction gems chosen? Six weighted factors totalling one hundred points score 200-EMA discount, asymmetric upside, oversold RSI, institutional accumulation, catalysts, and convexity. Only eighty-four and above qualify.',
      },
      'hi-IN': {
        kicker: 'अध्याय 04 · 100-पॉइंट जेम चयन इंजन',
        headline: 'असली मल्टी-बैगर जेम्स को गहरी वैल्यू पर पहचानें',
        subline:
          '6 पारदर्शी फैक्टर 100 अंकों में स्कोर करते हैं। केवल 84+ स्कोर और 2.6x R:R को जेम फ्लैग मिलता है।',
        statBadge: 'स्कोर >= 84 · 40% / 35% / 25% किश्तें',
        voiceover:
          'जेम्स का चयन कैसे होता है? 6 पारदर्शी पैमाने 100 अंकों में 200-EMA डिस्काउंट, मल्टी-बैगर संभावित लाभ, ओवरसोल्ड RSI, व्हेल एक्यूमुलेशन और सेक्टर ताकत मापते हैं। केवल 84 से अधिक स्कोर ही पास होता है।',
      },
      hinglish: {
        kicker: 'ACT 04 · 100-POINT GEM SELECTION ENGINE',
        headline: 'Asli Multi-Bagger Gems Deep Value Par Pehchano',
        subline:
          '6 weighted factors 100 points me score karte hain. Sirf score >= 84 aur R:R >= 2.6x ko hi Gem Flag milta hai.',
        statBadge: 'SCORE >= 84 · 40% / 35% / 25% TRANCHES',
        voiceover:
          'Gems kaise select hote hain? 6 transparent factors 100 points me 200-EMA discount, multi-bagger upside, oversold RSI, whale alignment, sector tailwind aur convexity measure karte hain. Sirf 84 plus score qualify hota hai.',
      },
      'de-DE': {
        kicker: 'AKT 04 · 100-PUNKTE-GEM-BEWERTUNG',
        headline: 'Asymmetrische Gems Zum Tiefen Wert Finden',
        subline:
          '6 gewichtete Quant-Faktoren bewerten bis 100 Punkte. Nur Score >= 84 & R:R >= 2,6x erhält das Gem-Siegel.',
        statBadge: 'SCORE >= 84 · 40% / 35% / 25% TRANCHEN',
        voiceover:
          'Wie werden Gems ausgewählt? Sechs transparente Faktoren mit insgesamt hundert Punkten messen 200-EMA-Rabatt, Aufwärtspotenzial, überverkauften RSI, Großinvestoren-Signale und Katalysatoren. Nur ab vierundachtzig Punkten erfolgt die Freigabe.',
      },
      'fr-FR': {
        kicker: 'ACTE 04 · SCORE DE PÉPITES SUR 100 POINTS',
        headline: 'Repérez Les Vraies Pépites Asymétriques',
        subline:
          '6 facteurs pondérés notent sur 100 points. Seul un score >= 84 et R:R >= 2,6x obtient le label Gem.',
        statBadge: 'SCORE >= 84 · TRANCHES 40% / 35% / 25%',
        voiceover:
          'Comment sélectionnons-nous les pépites ? Six facteurs transparents sur cent points mesurent la décote sous la moyenne 200 jours, le potentiel asymétrique, le RSI survendu et l’accumulation institutionnelle. Seuls les scores supérieurs à quatre-vingt-quatre passent.',
      },
      'ja-JP': {
        kicker: '第4幕 · 100点満点ジェム評価エンジン',
        headline: '割安圏で真の非対称ジェム銘柄を発見',
        subline:
          '6つの定量指標で100点採点。スコア84点以上かつリスクリワード2.6倍以上のみ選定。',
        statBadge: 'スコア84+ · 40% / 35% / 25% 分割投資',
        voiceover:
          '有望銘柄はどう選ばれるのか？200日EMAからの乖離、上昇余地、売られ過ぎRSI、大口の蓄積、成長セクターなど6つの指標を100点満点で採点し、84点以上のみを厳選します。',
      },
      'de-CH': {
        kicker: 'AKT 04 · 100-PUNKTE-GEM-ANALYSE',
        headline: 'Asymmetrische Chancen Mit Tiefe Bewerten',
        subline:
          '6 quantitative Faktoren vergeben bis zu 100 Punkte. Erst ab Score >= 84 und R:R >= 2,6x entsteht ein Gem-Signal.',
        statBadge: 'SCORE >= 84 · 40% / 35% / 25% TRANCHEN',
        voiceover:
          'Sechs transparente Faktoren mit total hundert Punkten bewerten 200-EMA-Abschlag, Chancen-Risiko-Verhältnis, überverkauften RSI, institutionelle Akkumulation und Katalysatoren. Nur Werte ab vierundachtzig Punkten qualifizieren sich.',
      },
    },
  },
  {
    id: 'lower-circuit',
    index: 5,
    startSec: 37,
    endSec: 47,
    accentHex: '#F97316',
    visualType: 'lower_circuit_candles',
    translations: {
      'en-US': {
        kicker: 'ACT 05 · LOWER CIRCUIT REBOUND PRECISION',
        headline: 'Never Catch A Knife. Ride The Proven Floor.',
        subline:
          'Spot hunts -12% to -42% flushes with >= +1.2% bounce & bullish wick absorption. Futures shorts active dumps.',
        statBadge: 'WICK >= 0.34 · VOL >= 1.25x · 45/35/20 EXIT',
        voiceover:
          'During a lower circuit crash, our Falling-Knife Shield blocks blind entries at fresh lows. The bot waits for real floor bounce, bullish wick absorption, and volume surge before entering Spot or Futures.',
      },
      'en-GB': {
        kicker: 'ACT 05 · LOWER CIRCUIT REBOUND PRECISION',
        headline: 'Never Catch A Knife. Trade The Proven Floor.',
        subline:
          'Spot targets -12% to -42% flushes with >= +1.2% bounce & bullish wick absorption. Futures shorts active dumps.',
        statBadge: 'WICK >= 0.34 · VOL >= 1.25x · 45/35/20 EXIT',
        voiceover:
          'During a sharp lower-circuit sell-off, our Falling-Knife Shield blocks blind entries at fresh lows. The bot waits for confirmed floor defence, bullish wick absorption, and volume expansion.',
      },
      'hi-IN': {
        kicker: 'अध्याय 05 · लोअर सर्किट रिबाउंड सटीकता',
        headline: 'गिरता चाकू मत पकड़ो, पक्के फ्लोर पर सवारी करो',
        subline:
          'स्पॉट -12% से -42% गिरावट में +1.2% बाउंस और बुलिश विक पर खरीदता है; फ्यूचर्स सक्रिय गिरावट शॉर्ट करता है।',
        statBadge: 'विक >= 0.34 · वॉल्यूम >= 1.25x · 45/35/20 एग्ज़िट',
        voiceover:
          'लोअर सर्किट क्रैश में हमारा फॉलिंग-नाइफ शील्ड नए निचले स्तर पर अंधी एंट्री रोकता है। बॉट पक्के फ्लोर बाउंस, बुलिश विक और वॉल्यूम सर्ज की पुष्टि के बाद ही स्पॉट या फ्यूचर्स में प्रवेश करता है।',
      },
      hinglish: {
        kicker: 'ACT 05 · LOWER CIRCUIT REBOUND PRECISION',
        headline: 'Girta Knife Mat Pakdo. Confirmed Floor Par Ride Lo.',
        subline:
          'Spot -12% se -42% crash me >= +1.2% bounce aur wick absorption par buy karta hai. Futures active dump ko short karta hai.',
        statBadge: 'WICK >= 0.34 · VOL >= 1.25x · 45/35/20 EXIT',
        voiceover:
          'Lower circuit crash me hamara Falling-Knife Shield fresh lows par blind entry rok deta hai. Bot real floor bounce, bullish wick absorption aur volume surge confirm hone par hi Spot ya Futures entry leta hai.',
      },
      'de-DE': {
        kicker: 'AKT 05 · LOWER-CIRCUIT-REBOUND-PRÄZISION',
        headline: 'Kein Fallendes Messer. Nur Bestätigte Böden.',
        subline:
          'Spot nutzt -12% bis -42% Ausverkäufe ab +1,2% Rebound & starker Lunte. Futures shorten aktive Abbrüche.',
        statBadge: 'LUNTE >= 0,34 · VOL >= 1,25x · 45/35/20 EXIT',
        voiceover:
          'Bei starken Kurseinbrüchen blockiert der Falling-Knife-Schild blinde Käufe am Tief. Der Bot wartet auf bestätigte Bodenbildung, Käufer-Absorption und Volumenanstieg.',
      },
      'fr-FR': {
        kicker: 'ACTE 05 · PRÉCISION DES REBONDS EXTRÊMES',
        headline: 'Ne Rattrapez Pas Le Couteau. Suivez Le Plancher.',
        subline:
          'Le Spot capte les chutes de -12% à -42% dès +1,2% de rebond et mèche acheteuse. Futures vend les cassures.',
        statBadge: 'MÈCHE >= 0,34 · VOL >= 1,25x · SORTIE 45/35/20',
        voiceover:
          'Lors d’une chute brutale, notre bouclier bloque tout achat aveugle au plus bas. Le robot attend un vrai rebond de plancher, une mèche d’absorption acheteuse et un pic de volume.',
      },
      'ja-JP': {
        kicker: '第5幕 · 急落リバウンド精密戦略',
        headline: '落ちるナイフは掴まず、確かな底打ちに乗る',
        subline:
          '現物は-12%〜-42%急落後の+1.2%反発と下ヒゲ吸収を確認。先物は下落継続をショート。',
        statBadge: '下ヒゲ>=0.34 · 出来高>=1.25倍 · 45/35/20利確',
        voiceover:
          '急落相場では落下ナイフ防御シールドが安値更新での無謀な買いを遮断します。確かな底打ち反発、買い吸収の下ヒゲ、出来高急増を確認してから現物または先物に入ります。',
      },
      'de-CH': {
        kicker: 'AKT 05 · REBOUND-PRÄZISION BEI ABSTÜRZEN',
        headline: 'Kein Blindes Zugreifen. Erst Am Bewiesenen Boden.',
        subline:
          'Spot kauft -12% bis -42% Einbrüche erst nach +1,2% Rebound und Lunte. Futures nutzen aktive Abwärtstrends.',
        statBadge: 'LUNTE >= 0,34 · VOL >= 1,25x · 45/35/20 EXIT',
        voiceover:
          'In starken Ausverkäufen verhindert der Schutzschild unüberlegte Einstiege am Tiefpunkt. Erst wenn Bodenbildung, Kaufabsorption und Volumen bestätigt sind, erfolgt der Einstieg.',
      },
    },
  },
  {
    id: 'three-stage-exit',
    index: 6,
    startSec: 47,
    endSec: 57,
    accentHex: '#34D399',
    visualType: 'three_stage_ladder',
    translations: {
      'en-US': {
        kicker: 'ACT 06 · CFO VAULT & ZERO-LOSS EXITS',
        headline: 'Protect Capital First. Let Winners Run Free.',
        subline:
          '30% Safety Vault locked. TP1 books 35% & moves stop to Fee-Cleared Break-Even. TP3 trails uncapped.',
        statBadge: '30% VAULT · 35% / 35% / 30% RUNNER',
        voiceover:
          'Capital preservation comes first. Thirty percent stays locked in your Safety Vault, Half-Kelly caps risk, and the moment TP1 hits, your stop locks above trading fees for a risk-free runner.',
      },
      'en-GB': {
        kicker: 'ACT 06 · CFO VAULT & ZERO-LOSS EXITS',
        headline: 'Preserve Capital First. Let Winners Run Free.',
        subline:
          '30% Safety Vault locked. TP1 banks 35% & locks Fee-Cleared Break-Even. TP3 trails without a ceiling.',
        statBadge: '30% VAULT · 35% / 35% / 30% RUNNER',
        voiceover:
          'Capital preservation always comes first. Thirty percent stays locked inside your Safety Vault, Half-Kelly caps exposure, and at target one your stop shifts above fees for a risk-free runner.',
      },
      'hi-IN': {
        kicker: 'अध्याय 06 · CFO वॉल्ट और ज़ीरो-लॉस एग्ज़िट',
        headline: 'पहले पूंजी बचाएं, फिर विजेताओं को मुक्त दौड़ाएं',
        subline:
          '30% सेफ्टी वॉल्ट सुरक्षित। TP1 पर 35% मुनाफा बुक और स्टॉप फीस-क्लियर ब्रेक-ईवन पर लॉक।',
        statBadge: '30% वॉल्ट · 35% / 35% / 30% रनर',
        voiceover:
          'पूंजी की सुरक्षा सबसे पहले है। 30 प्रतिशत हमेशा सेफ्टी वॉल्ट में सुरक्षित रहता है, और पहला टारगेट हिट होते ही स्टॉप-लॉस फीस से ऊपर ब्रेक-ईवन पर लॉक हो जाता है।',
      },
      hinglish: {
        kicker: 'ACT 06 · CFO VAULT AUR ZERO-LOSS EXITS',
        headline: 'Pehle Capital Bachao. Phir Winners Ko Free Daudo.',
        subline:
          '30% Safety Vault locked. TP1 par 35% profit book aur stop Fee-Cleared Break-Even par. TP3 uncapped trail karta hai.',
        statBadge: '30% VAULT · 35% / 35% / 30% RUNNER',
        voiceover:
          'Capital protection sabse pehle hai. 30 percent hamesha Safety Vault me safe rehta hai, aur TP1 hit hote hi stop-loss fees clear karke Break-Even par lock ho jaata hai.',
      },
      'de-DE': {
        kicker: 'AKT 06 · CFO-TRESOR & ZERO-LOSS-EXITS',
        headline: 'Zuerst Kapital Schützen. Gewinner Frei Laufen Lassen.',
        subline:
          '30% Sicherheitstresor gesperrt. Bei TP1 werden 35% gesichert und der Stop über Gebühren auf Break-Even gesetzt.',
        statBadge: '30% TRESOR · 35% / 35% / 30% RUNNER',
        voiceover:
          'Kapitalerhalt hat oberste Priorität. Dreißig Prozent bleiben im Sicherheitstresor, Half-Kelly begrenzt das Risiko, und ab Ziel eins sichert der gebührenfreie Break-Even den freien Gewinnlauf.',
      },
      'fr-FR': {
        kicker: 'ACTE 06 · COFFRE CFO & SORTIES SANS PERTE',
        headline: 'Protégez Le Capital. Laissez Courir Les Gains.',
        subline:
          '30% de réserve sécurisée. TP1 encaisse 35% et verrouille le seuil de rentabilité frais inclus.',
        statBadge: 'COFFRE 30% · SORTIE 35% / 35% / 30%',
        voiceover:
          'La préservation du capital passe avant tout. Trente pour cent restent dans le coffre de sécurité, et dès le premier objectif atteint, votre stop passe au-dessus des frais pour un gain sans risque.',
      },
      'ja-JP': {
        kicker: '第6幕 · CFO金庫とゼロ損失決済',
        headline: 'まず元本を守り、勝ちトレードを伸ばし切る',
        subline:
          '30%の安全金庫を常時確保。TP1で35%利確し手数料込み建値ロック。残り30%は上限なし追随。',
        statBadge: '30%安全金庫 · 35% / 35% / 30% 分割決済',
        voiceover:
          '最優先は元本保護です。資金の30%は安全金庫に確保され、第1目標に到達した瞬間にストップを手数料以上の建値へ固定し、残りの利益を上限なく伸ばします。',
      },
      'de-CH': {
        kicker: 'AKT 06 · CFO-RESERVE & BREAK-EVEN-SCHUTZ',
        headline: 'Kapital Zuerst Sichern. Gewinner Frei Führen.',
        subline:
          '30% Sicherheitsreserve gesperrt. TP1 bucht 35% und setzt den Stop gebührenbereinigt auf Break-Even.',
        statBadge: '30% RESERVE · 35% / 35% / 30% RUNNER',
        voiceover:
          'Kapitalschutz steht an erster Stelle. Dreissig Prozent bleiben jederzeit als Reserve gesichert, und mit dem ersten Kursziel wird der Stop über die Gebühren auf Break-Even nachgezogen.',
      },
    },
  },
  {
    id: 'super-brain',
    index: 7,
    startSec: 57,
    endSec: 66,
    accentHex: '#A78BFA',
    visualType: 'super_brain_orbit',
    translations: {
      'en-US': {
        kicker: 'ACT 07 · SELF-EVOLVING LOCAL SUPER BRAIN',
        headline: 'Every Closed Trade Makes Tomorrow Smarter',
        subline:
          'Post-loss cooldowns (15-120m), 10 crowd-mistake shields, and 1.25x priority on proven green runners.',
        statBadge: '10 MISTAKE SHIELDS · 1:1 $10K PAPER LAB',
        voiceover:
          'After every closed trade, the local Super Brain audits winners and losers, enforces per-coin cooldowns after a loss, and sharpens tomorrow’s filters—verifiable anytime on your ten-thousand-dollar Paper Bot.',
      },
      'en-GB': {
        kicker: 'ACT 07 · SELF-EVOLVING LOCAL SUPER BRAIN',
        headline: 'Every Closed Trade Makes Tomorrow Sharper',
        subline:
          'Post-loss cooldowns (15-120m), 10 crowd-mistake shields, and 1.25x priority on proven runners.',
        statBadge: '10 MISTAKE SHIELDS · 1:1 $10K PAPER LAB',
        voiceover:
          'After every closed position, the local Super Brain audits outcomes, enforces post-loss cooldowns, and sharpens tomorrow’s filters—verifiable anytime on your ten-thousand-dollar Paper Bot.',
      },
      'hi-IN': {
        kicker: 'अध्याय 07 · रोज़ सीखने वाला लोकल सुपर ब्रेन',
        headline: 'हर बंद ट्रेड कल को और स्मार्ट बनाता है',
        subline:
          'नुकसान के बाद 15-120 मिनट कूलडाउन, 10 भीड़-गलती शील्ड और लगातार विजेताओं पर 1.25x प्राथमिकता।',
        statBadge: '10 मिस्टेक शील्ड्स · $10,000 पेपर लैब',
        voiceover:
          'हर बंद ट्रेड के बाद लोकल सुपर ब्रेन जीत और हार की समीक्षा करता है, नुकसान के बाद कूलडाउन लगाता है और अगले दिन के फ़िल्टर तेज करता है—जिसे आप 10,000 डॉलर पेपर बॉट पर लाइव परख सकते हैं।',
      },
      hinglish: {
        kicker: 'ACT 07 · DAILY SELF-EVOLVING SUPER BRAIN',
        headline: 'Har Closed Trade Kal Ko Aur Smart Banata Hai',
        subline:
          'Loss ke baad 15-120 min cooldown, 10 crowd-mistake shields, aur consistent winners par up to 1.25x boost.',
        statBadge: '10 MISTAKE SHIELDS · 1:1 $10K PAPER LAB',
        voiceover:
          'Har closed trade ke baad local Super Brain audit karta hai, loss ke baad cooldown lagata hai, aur agle din ke filters sharp karta hai—jise aap 10,000 dollar Paper Bot par live verify kar sakte hain.',
      },
      'de-DE': {
        kicker: 'AKT 07 · SELBSTLERNENDES LOKALES SUPER BRAIN',
        headline: 'Jeder Trade Macht Morgen Noch Präziser',
        subline:
          'Abkühlphasen nach Verlusten (15–120 Min.), 10 Fehler-Schilde und bis zu 1,25x Fokus auf starke Gewinner.',
        statBadge: '10 FEHLER-SCHILDE · $10K PAPER-LAB',
        voiceover:
          'Nach jedem abgeschlossenen Trade prüft das lokale Super Brain Gewinner und Verlierer, erzwingt Abkühlphasen und verfeinert die Filter für morgen—jederzeit im zehntausend Dollar Paper-Bot prüfbar.',
      },
      'fr-FR': {
        kicker: 'ACTE 07 · SUPER CERVEAU LOCAL AUTO-ÉVOLUTIF',
        headline: 'Chaque Trade Rend Demain Plus Intelligent',
        subline:
          'Pauses automatiques après perte (15-120 min), 10 boucliers anti-erreurs et boost 1,25x sur les gagnants.',
        statBadge: '10 BOUCLIERS · LABO PAPER $10 000',
        voiceover:
          'Après chaque position clôturée, le Super Cerveau local analyse les résultats, impose un temps de pause après une perte et affine les filtres de demain, vérifiable sur le robot Paper de dix mille dollars.',
      },
      'ja-JP': {
        kicker: '第7幕 · 毎日進化するローカル・スーパーブレイン',
        headline: 'すべての決済が明日の精度を高めていく',
        subline:
          '損失後の冷却期間(15-120分)、10の失敗防止シールド、勝ち銘柄への最大1.25倍優先配分。',
        statBadge: '10の失敗防御 · 1万ドル模擬ボット検証',
        voiceover:
          '決済のたびにローカルのスーパーブレインが勝敗を分析し、損失後の冷却期間を適用して明日の精度を磨きます。1万ドルの模擬ボットでいつでも検証できます。',
      },
      'de-CH': {
        kicker: 'AKT 07 · LOKALES LERNENDES SUPER BRAIN',
        headline: 'Jeder Abschluss Schärft Die Nächste Entscheidung',
        subline:
          'Pausen nach Verlusten (15–120 Min.), 10 Fehler-Schilde und bis zu 1,25x Priorität für bewährte Gewinner.',
        statBadge: '10 FEHLER-SCHILDE · $10K PAPER-LAB',
        voiceover:
          'Nach jedem abgeschlossenen Trade wertet das lokale Super Brain Resultate aus, setzt Pausen nach Verlusten und schärft die Filter—jederzeit risikofrei im Paper-Bot überprüfbar.',
      },
    },
  },
  {
    id: 'motivational-cta',
    index: 8,
    startSec: 66,
    endSec: 76,
    accentHex: '#FBBF24',
    visualType: 'motivational_cta',
    translations: {
      'en-US': {
        kicker: 'ACT 08 · EARN & COMPOUND WITH YOUR AI BOT',
        headline: 'Let The AI Bot Work For You 24/7. Grow Real Wealth.',
        subline:
          'Your Binance account. Withdrawals OFF. Prove live profits on the $10,000 Paper Bot, then compound real gains.',
        statBadge: 'BUILD REAL INCOME WITH AI BOT · READY TO LAUNCH',
        voiceover:
          'Yes, automated trading bots can genuinely make money when built on strict risk math. Your funds stay safe inside your own Binance account with withdrawals off—verify real profits on the Paper Bot first, then let discipline compound your wealth.',
      },
      'en-GB': {
        kicker: 'ACT 08 · EARN & COMPOUND WITH YOUR AI BOT',
        headline: 'Put The AI Bot To Work 24/7. Compound Real Returns.',
        subline:
          'Your own Binance account. Withdrawals OFF. Verify live gains on the $10,000 Paper Bot before scaling real capital.',
        statBadge: 'DISCIPLINED AI BOT RETURNS · READY TO LAUNCH',
        voiceover:
          'Automated trading bots can genuinely build steady profits when governed by strict risk mathematics. Your capital stays inside your own account with withdrawals off—verify every trade on the Paper Bot first, then compound steadily with discipline.',
      },
      'hi-IN': {
        kicker: 'अध्याय 08 · AI बॉट से नियमित कमाई शुरू करें',
        headline: 'ऐप के AI बॉट से भी पैसा बनाएं और संपत्ति बढ़ाएं',
        subline:
          'आपका अपना Binance अकाउंट, निकासी बंद। पहले $10,000 पेपर बॉट पर लाइव प्रॉफिट देखें, फिर रियल बॉट से कमाई शुरू करें।',
        statBadge: 'AI बॉट से स्मार्ट कमाई · लॉन्च के लिए तैयार',
        voiceover:
          'जी हाँ, सही रिस्क मैनेजमेंट और सटीक गणित वाले इस ऐप के AI बॉट से आप भी लगातार पैसा बना सकते हैं। आपका फंड हमेशा आपके अपने Binance अकाउंट में निकासी बंद सेटिंग के साथ सुरक्षित रहता है—पहले पेपर बॉट पर लाइव मुनाफा परखें, फिर अनुशासन से अपनी संपत्ति बढ़ाएं।',
      },
      hinglish: {
        kicker: 'ACT 08 · APP KE AI BOT SE REAL KAMAI SHURU KARO',
        headline: 'App Bot Se Bhi Paisa Banaya Ja Sakta Hai — Smart Discipline Se',
        subline:
          'Aapka Binance account, Withdrawals OFF. Pehle $10,000 Paper Bot par live profit dekho, phir Real Bot se compound karo.',
        statBadge: 'EARN WITH AUTOMATED AI BOT · READY TO LAUNCH',
        voiceover:
          'Ji haan, strict risk math aur 5 safety shields ke saath is app ke AI Bot se bhi real paisa banaya ja sakta hai. Aapka fund hamesha aapke Binance account me Withdrawals OFF ke saath safe rehta hai—pehle Paper Bot par live profit verify karo, phir discipline se apni wealth compound karo.',
      },
      'de-DE': {
        kicker: 'AKT 08 · MIT DEM KI-BOT SYSTEMATISCH VERDIENEN',
        headline: 'Lassen Sie Den KI-Bot 24/7 Für Ihr Kapital Arbeiten',
        subline:
          'Ihr Binance-Konto, Auszahlungen AUS. Prüfen Sie Live-Gewinne im $10.000 Paper-Bot und starten Sie danach real.',
        statBadge: 'AUTOMATISIERTE BOT-ERTRÄGE · STARTBEREIT',
        voiceover:
          'Ja, mit einem streng mathematischen Trading-Bot lässt sich nachhaltig Geld verdienen. Ihr Kapital bleibt bei deaktivierten Auszahlungen auf Ihrem eigenen Konto—prüfen Sie reale Gewinne zuerst im Paper-Bot und lassen Sie Disziplin Ihr Vermögen mehren.',
      },
      'fr-FR': {
        kicker: 'ACTE 08 · GAGNEZ ET CAPITALISEZ AVEC LE ROBOT IA',
        headline: 'Faites Travailler Le Robot IA 24/7 Pour Vos Gains',
        subline:
          'Votre compte Binance, retraits DÉSACTIVÉS. Vérifiez les profits sur le Paper Bot de $10 000 avant de passer en réel.',
        statBadge: 'REVENUS AUTOMATISÉS PAR ROBOT IA · PRÊT',
        voiceover:
          'Oui, un robot de trading guidé par des règles mathématiques strictes peut réellement générer des profits. Vos fonds restent sur votre compte avec les retraits désactivés—testez les résultats sur le Paper Bot puis faites croître votre capital avec discipline.',
      },
      'ja-JP': {
        kicker: '第8幕 · AIボットで今日から資産を育てる',
        headline: '24時間働くAIボットで確かな収益と複利を手に入れる',
        subline:
          '資金はご自身のBinance口座で出金権限オフ。1万ドル模擬ボットで実績を確認し、実運用で資産を成長。',
        statBadge: '自動AIボット資産運用 · 起動準備完了',
        voiceover:
          '厳格なリスク管理と数学を備えた自動ボットなら、着実に利益を積み上げることが可能です。資金は出金権限オフのご自身の口座に安全に保たれます。まず模擬ボットで収益を確認し、規律ある複利運用を始めましょう。',
      },
      'de-CH': {
        kicker: 'AKT 08 · SYSTEMATISCH ERTRÄGE MIT DEM KI-BOT',
        headline: 'Lassen Sie Den KI-Bot 24/7 Präzise Für Sich Arbeiten',
        subline:
          'Ihr eigenes Binance-Konto, Auszahlungen AUS. Prüfen Sie Resultate im $10’000 Paper-Bot vor dem Live-Start.',
        statBadge: 'DISZIPLINIERTE BOT-ERTRÄGE · STARTBEREIT',
        voiceover:
          'Ja, ein disziplinierter Trading-Bot mit klarem Risikomanagement kann nachhaltig Erträge erwirtschaften. Ihr Vermögen bleibt jederzeit auf Ihrem eigenen Konto ohne Auszahlungsrechte—prüfen Sie alles im Paper-Bot und lassen Sie die Mathematik für sich arbeiten.',
      },
    },
  },
];

export const TOTAL_PRESENTATION_VIDEO_SECONDS =
  PRESENTATION_VIDEO_SCENES[PRESENTATION_VIDEO_SCENES.length - 1]?.endSec ?? 76;

export const SCENE_VOICE_LEAD_IN_SEC = 0.35;
export const SCENE_VOICE_HOLD_OUT_SEC = 0.85;
export const MIN_PART_DURATION_SEC = 7.5;

export interface DynamicVideoSceneSlot {
  scene: PresentationVideoScene;
  partNumber: number; // 1..8
  startSec: number;
  endSec: number;
  durationSec: number;
  voiceDurationSec: number;
  leadInSec: number;
  holdOutSec: number;
  hasMeasuredVoice: boolean;
}

export interface DynamicVideoTimeline {
  slots: readonly DynamicVideoSceneSlot[];
  totalDurationSec: number;
}

export interface ResolvedVideoFrameState {
  clampedTimeSec: number;
  scene: PresentationVideoScene;
  partNumber: number;
  sceneIndexZeroBased: number;
  sceneElapsedSec: number;
  sceneDurationSec: number;
  sceneProgress: number; // 0..1
  voiceProgress: number; // 0..1 synced to actual narration window
  overallProgress: number; // 0..1
  slot: DynamicVideoSceneSlot;
}

/**
 * Estimates duration in seconds for a 24kHz 16-bit mono PCM WAV file (48,000 bytes/sec).
 */
export function estimateWavDurationSec(byteLength: number): number {
  if (!Number.isFinite(byteLength) || byteLength <= 44) return 0;
  const pcmBytes = Math.max(0, byteLength - 44);
  return Number((pcmBytes / 48000).toFixed(2));
}

/**
 * Estimates realistic natural narration duration for a scene before its Studio WAV is fetched,
 * so the initial timeline reflects complete spoken phrasing rather than truncating longer scripts.
 */
export function estimateFallbackNarrationSec(text: string, lang: VideoVoiceLanguage): number {
  const clean = text.trim();
  if (!clean) return 9;
  if (lang === 'ja-JP') {
    // Japanese natural keynote cadence: ~5.2 chars/sec
    return Math.max(8, Math.ceil((clean.length / 5.2) * 10) / 10);
  }
  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  // Institutional presenter cadence: ~2.15 words/sec for clear articulation (Hindi/DE/FR slightly more deliberate)
  const wordsPerSec = lang === 'hi-IN' || lang === 'de-DE' || lang === 'de-CH' ? 2.05 : 2.25;
  return Math.max(8, Math.ceil((wordCount / wordsPerSec) * 10) / 10);
}

/**
 * Builds a contiguous, zero-truncation timeline across all 8 slides where each slide's duration
 * expands dynamically to hold 100% of its actual Studio AI Voiceover + clean lead-in and hold-out pauses.
 */
export function buildDynamicVideoTimeline(
  measuredVoiceDurations?: Readonly<Record<string, number | undefined>>,
  lang: VideoVoiceLanguage = DEFAULT_VIDEO_LANGUAGE,
): DynamicVideoTimeline {
  const slots: DynamicVideoSceneSlot[] = [];
  let cursor = 0;

  for (let i = 0; i < PRESENTATION_VIDEO_SCENES.length; i += 1) {
    const scene = PRESENTATION_VIDEO_SCENES[i];
    const defaultDuration = Math.max(MIN_PART_DURATION_SEC, scene.endSec - scene.startSec);
    const measured = measuredVoiceDurations?.[scene.id];
    const hasMeasuredVoice = typeof measured === 'number' && Number.isFinite(measured) && measured > 0.5;
    const copy = getSceneText(scene, lang);

    const voiceDurationSec = hasMeasuredVoice
      ? Number(measured.toFixed(2))
      : estimateFallbackNarrationSec(copy.voiceover, lang);

    const requiredDuration = Number(
      Math.max(
        defaultDuration,
        voiceDurationSec + SCENE_VOICE_LEAD_IN_SEC + SCENE_VOICE_HOLD_OUT_SEC,
      ).toFixed(2),
    );

    const startSec = Number(cursor.toFixed(2));
    const endSec = Number((cursor + requiredDuration).toFixed(2));

    slots.push({
      scene,
      partNumber: i + 1,
      startSec,
      endSec,
      durationSec: requiredDuration,
      voiceDurationSec,
      leadInSec: SCENE_VOICE_LEAD_IN_SEC,
      holdOutSec: SCENE_VOICE_HOLD_OUT_SEC,
      hasMeasuredVoice,
    });

    cursor = endSec;
  }

  return {
    slots,
    totalDurationSec: Number(cursor.toFixed(2)),
  };
}

export function resolveDynamicVideoSceneAtTime(
  timeSec: number,
  timeline: DynamicVideoTimeline,
): ResolvedVideoFrameState {
  const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
  const totalSec = Math.max(0.001, timeline.totalDurationSec);
  const clampedTimeSec = Math.max(0, Math.min(totalSec, safeTime));

  let matchedIndex = timeline.slots.length - 1;
  for (let i = 0; i < timeline.slots.length; i += 1) {
    const slot = timeline.slots[i];
    if (clampedTimeSec >= slot.startSec && clampedTimeSec < slot.endSec) {
      matchedIndex = i;
      break;
    }
  }

  const slot = timeline.slots[matchedIndex];
  const sceneDurationSec = Math.max(0.001, slot.durationSec);
  const sceneElapsedSec = Math.max(0, Math.min(sceneDurationSec, clampedTimeSec - slot.startSec));
  const sceneProgress = Math.max(0, Math.min(1, sceneElapsedSec / sceneDurationSec));

  const voiceElapsed = Math.max(0, sceneElapsedSec - slot.leadInSec);
  const voiceProgress =
    slot.voiceDurationSec > 0
      ? Math.max(0, Math.min(1, voiceElapsed / slot.voiceDurationSec))
      : sceneProgress;

  const overallProgress = Math.max(0, Math.min(1, clampedTimeSec / totalSec));

  return {
    clampedTimeSec,
    scene: slot.scene,
    partNumber: slot.partNumber,
    sceneIndexZeroBased: matchedIndex,
    sceneElapsedSec,
    sceneDurationSec,
    sceneProgress,
    voiceProgress,
    overallProgress,
    slot,
  };
}

export function resolveVideoSceneAtTime(timeSec: number): ResolvedVideoFrameState {
  // Static baseline timeline preserving original 76s scene bounds for backward compatibility
  const staticSlots: DynamicVideoSceneSlot[] = PRESENTATION_VIDEO_SCENES.map((scene, idx) => {
    const dur = Math.max(0.001, scene.endSec - scene.startSec);
    return {
      scene,
      partNumber: idx + 1,
      startSec: scene.startSec,
      endSec: scene.endSec,
      durationSec: dur,
      voiceDurationSec: Math.max(1, dur - SCENE_VOICE_LEAD_IN_SEC - SCENE_VOICE_HOLD_OUT_SEC),
      leadInSec: SCENE_VOICE_LEAD_IN_SEC,
      holdOutSec: SCENE_VOICE_HOLD_OUT_SEC,
      hasMeasuredVoice: false,
    };
  });
  return resolveDynamicVideoSceneAtTime(timeSec, {
    slots: staticSlots,
    totalDurationSec: TOTAL_PRESENTATION_VIDEO_SECONDS,
  });
}

/**
 * Splits a voiceover caption into spoken vs upcoming segments synced to real narration progress,
 * handling both space-separated scripts (English, Hindi, German, French) and Japanese CJK.
 */
export function splitCaptionForProgress(
  text: string,
  voiceProgress: number,
): { spoken: string; upcoming: string; progressRatio: number } {
  const clean = text.trim();
  const ratio = Math.max(0, Math.min(1, Number.isFinite(voiceProgress) ? voiceProgress : 0));
  if (!clean) return { spoken: '', upcoming: '', progressRatio: ratio };
  if (ratio <= 0.01) return { spoken: '', upcoming: clean, progressRatio: 0 };
  if (ratio >= 0.99) return { spoken: clean, upcoming: '', progressRatio: 1 };

  const hasSpaces = clean.includes(' ');
  if (!hasSpaces) {
    const chars = Array.from(clean);
    const cut = Math.max(1, Math.min(chars.length, Math.round(chars.length * ratio)));
    return {
      spoken: chars.slice(0, cut).join(''),
      upcoming: chars.slice(cut).join(''),
      progressRatio: ratio,
    };
  }

  const words = clean.split(/\s+/);
  const cut = Math.max(1, Math.min(words.length, Math.round(words.length * ratio)));
  return {
    spoken: words.slice(0, cut).join(' '),
    upcoming: words.slice(cut).join(' '),
    progressRatio: ratio,
  };
}

export function getSceneText(
  scene: PresentationVideoScene,
  lang: VideoVoiceLanguage,
): LocalizedSceneText {
  return scene.translations[lang] ?? scene.translations[DEFAULT_VIDEO_LANGUAGE];
}

export function findVideoSceneById(sceneId: string): PresentationVideoScene | undefined {
  return PRESENTATION_VIDEO_SCENES.find((s) => s.id === sceneId);
}

export function formatVideoClock(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTranslateTtsLangCode(lang: VideoVoiceLanguage): string {
  switch (lang) {
    case 'en-GB':
      return 'en-GB';
    case 'hi-IN':
    case 'hinglish':
      return 'hi';
    case 'de-DE':
    case 'de-CH':
      return 'de';
    case 'fr-FR':
      return 'fr';
    case 'ja-JP':
      return 'ja';
    case 'en-US':
    default:
      return 'en-US';
  }
}

/**
 * Splits a full narration script into natural sentence/clause chunks <= maxChars
 * without losing any words or characters, supporting Latin, Devanagari, and CJK scripts.
 */
export function splitVoiceoverIntoTtsChunks(text: string, maxChars = 165): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const limit = Math.max(40, Math.floor(maxChars));
  if (normalized.length <= limit) return [normalized];

  // 1. Split on sentence/clause boundaries while keeping punctuation attached
  const rawSegments = normalized
    .split(/(?<=[।.!?。！？;:—–,])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  const flushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  const pushOversizedSegment = (segment: string) => {
    if (segment.includes(' ')) {
      const words = segment.split(/\s+/).filter(Boolean);
      for (const word of words) {
        if (!current) {
          if (word.length <= limit) {
            current = word;
          } else {
            const chars = Array.from(word);
            for (let i = 0; i < chars.length; i += limit) {
              chunks.push(chars.slice(i, i + limit).join(''));
            }
          }
        } else if (current.length + 1 + word.length <= limit) {
          current = `${current} ${word}`;
        } else {
          flushCurrent();
          if (word.length <= limit) {
            current = word;
          } else {
            const chars = Array.from(word);
            for (let i = 0; i < chars.length; i += limit) {
              chunks.push(chars.slice(i, i + limit).join(''));
            }
          }
        }
      }
      return;
    }

    // Space-less scripts (e.g. Japanese)
    const chars = Array.from(segment);
    for (let i = 0; i < chars.length; i += limit) {
      flushCurrent();
      chunks.push(chars.slice(i, i + limit).join(''));
    }
  };

  for (const seg of rawSegments) {
    const joiner = current && !seg.startsWith('、') && !seg.startsWith('。') && normalized.includes(' ') ? ' ' : '';
    if (!current) {
      if (seg.length <= limit) {
        current = seg;
      } else {
        pushOversizedSegment(seg);
      }
    } else if (current.length + joiner.length + seg.length <= limit) {
      current = `${current}${joiner}${seg}`;
    } else {
      flushCurrent();
      if (seg.length <= limit) {
        current = seg;
      } else {
        pushOversizedSegment(seg);
      }
    }
  }

  flushCurrent();
  return chunks;
}

