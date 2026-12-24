/**
 * Dual-Edition Executive Widescreen PDF Presentation Generator (16:9 Landscape)
 *
 * Generates two completely distinct, publication-grade downloadable .pdf decks:
 *  1. Pro / Institutional Edition (English) — for experienced traders, financial managers & quants
 *  2. Everyday Investor Edition (Hinglish) — for normal users, beginners & working professionals
 *
 * Features:
 *  - Pure vector 16:9 presentation slides (jsPDF + jspdf-autotable)
 *  - Subtle diagonal brand watermark ("SMART INVESTMENT - AI RESEARCH") on every page
 *  - Real camera-scannable ISO vector QR codes + clickable links for:
 *      (a) App Launch / Download (PWA Install) URL
 *      (b) Binance Refer2Earn USDC Link (Code: GRO_28502_B1NQZ)
 */

import QRCode from 'qrcode';
import type { jsPDF as JsPdfInstance } from 'jspdf';
import {
  APP_SPECIALTY_MODULES,
  EXPERT_PROBABILITY_QA,
  GEM_SCORING_FACTORS,
  MARKET_AND_VALIDATION_SPECIALTIES,
  NORMAL_USER_HINGLISH_QA,
  PRESENTATION_EDITIONS,
  SAFETY_SHIELDS,
  TREASURY_SECURITY_ITEMS,
  type PresentationLanguage,
} from './presentationDeck';
import {
  BINANCE_REFERRAL_CODE,
  BINANCE_REFERRAL_LINK,
  resolveAppDownloadUrl,
} from './referral';
import { getActiveBinanceOnboardingOffer } from './binanceDecemberPromo';

// Widescreen 16:9 presentation slide geometry (mm)
const SLIDE_W = 297;
const SLIDE_H = 167;
const MARGIN_X = 14;
const CONTENT_W = SLIDE_W - MARGIN_X * 2;

type Rgb = [number, number, number];

const PALETTE = {
  obsidian: [11, 18, 34] as Rgb,
  slateDark: [15, 23, 42] as Rgb,
  slateCard: [248, 250, 252] as Rgb,
  slateBorder: [226, 232, 240] as Rgb,
  ink: [15, 23, 42] as Rgb,
  muted: [71, 85, 105] as Rgb,
  subtle: [148, 163, 184] as Rgb,
  white: [255, 255, 255] as Rgb,
  gold: [217, 119, 6] as Rgb,
  goldSoft: [254, 243, 199] as Rgb,
  goldText: [245, 208, 111] as Rgb,
  emerald: [13, 110, 79] as Rgb,
  emeraldBright: [16, 185, 129] as Rgb,
  emeraldSoft: [236, 253, 245] as Rgb,
  sky: [2, 132, 199] as Rgb,
  skySoft: [240, 249, 255] as Rgb,
  rose: [225, 29, 72] as Rgb,
  roseSoft: [255, 241, 242] as Rgb,
  indigo: [79, 70, 229] as Rgb,
};

/**
 * jsPDF built-in Helvetica supports WinAnsi (Latin-1).
 * Normalize mathematical symbols & smart dashes so PDF typography never renders garbled glyphs.
 */
function pdfSafe(input: string): string {
  return input
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/↑/g, '^')
    .replace(/×/g, 'x')
    .replace(/−/g, '-')
    .replace(/—/g, ' - ')
    .replace(/–/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/·/g, ' | ')
    .replace(/⌘/g, 'Cmd+')
    .replace(/₹/g, 'INR ')
    .replace(/€/g, 'EUR ')
    .replace(/£/g, 'GBP ')
    .replace(/¥/g, 'JPY ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  if (Number.isNaN(n)) return PALETTE.emerald;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Draws a real, camera-scannable ISO QR code using crisp vector rectangles inside jsPDF.
 * Includes a clean white quiet zone and subtle dark frame so phone cameras lock instantly.
 */
function drawVectorQrCode(
  doc: JsPdfInstance,
  url: string,
  x: number,
  y: number,
  sizeMm: number,
  borderColor: Rgb = PALETTE.slateBorder
): void {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const moduleCount = qr.modules.size;
  const quietZoneMm = 2.4;
  const innerSize = sizeMm - quietZoneMm * 2;
  const cell = innerSize / moduleCount;

  // Crisp white backing with subtle border for high scan contrast
  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...borderColor);
  doc.setLineWidth(0.45);
  doc.roundedRect(x, y, sizeMm, sizeMm, 2.2, 2.2, 'FD');

  doc.setFillColor(11, 18, 34);
  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (qr.modules.get(row, col)) {
        doc.rect(
          x + quietZoneMm + col * cell,
          y + quietZoneMm + row * cell,
          cell + 0.03,
          cell + 0.03,
          'F'
        );
      }
    }
  }

  // Make the entire QR box clickable in PDF viewers too!
  doc.link(x, y, sizeMm, sizeMm, { url });
}

/**
 * Draws a subtle diagonal executive brand watermark across the slide using GState opacity.
 * Preserves 100% legibility of foreground text while protecting brand ownership.
 */
function drawSlideWatermark(
  doc: JsPdfInstance,
  GStateCtor: new (params: { opacity: number }) => unknown,
  darkSlide: boolean,
  editionLabel: string
): void {
  doc.saveGraphicsState();
  try {
    doc.setGState(new GStateCtor({ opacity: darkSlide ? 0.055 : 0.055 }) as never);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    if (darkSlide) {
      doc.setTextColor(245, 208, 111);
    } else {
      doc.setTextColor(15, 23, 42);
    }
    doc.text('SMART INVESTMENT - AI RESEARCH', SLIDE_W / 2, SLIDE_H / 2 + 12, {
      align: 'center',
      angle: 28,
    });

    doc.setFontSize(12);
    doc.text(
      pdfSafe(`OFFICIAL ${editionLabel.toUpperCase()}  |  REF: ${BINANCE_REFERRAL_CODE}`),
      SLIDE_W / 2 + 8,
      SLIDE_H / 2 + 24,
      {
        align: 'center',
        angle: 28,
      }
    );
  } finally {
    doc.restoreGraphicsState();
  }
}

export interface GeneratedPresentationPdf {
  bytes: Uint8Array;
  filename: string;
  pageCount: number;
  editionLabel: string;
  appDownloadUrl: string;
  binanceReferralUrl: string;
  hasWatermark: boolean;
  hasQrCodes: boolean;
}

export async function buildPresentationPdfBytes(
  edition: PresentationLanguage,
  customAppUrl?: string
): Promise<GeneratedPresentationPdf> {
  const [{ jsPDF, GState }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableModule.default;
  const isHi = edition === 'hinglish';
  const meta = PRESENTATION_EDITIONS[edition];
  const appDownloadUrl = customAppUrl?.trim() || resolveAppDownloadUrl();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [SLIDE_W, SLIDE_H],
    compress: true,
  });

  const accentPrimary: Rgb = isHi ? PALETTE.emerald : PALETTE.gold;
  const generatedDate = new Date().toISOString().slice(0, 10);
  const darkPages = new Set<number>([1]);

  const drawSlideChrome = (
    slideNum: string,
    kicker: string,
    title: string,
    subtitle: string,
    darkSlide = false
  ) => {
    if (darkSlide) {
      darkPages.add(doc.getNumberOfPages());
      doc.setFillColor(...PALETTE.obsidian);
      doc.rect(0, 0, SLIDE_W, SLIDE_H, 'F');
      doc.setFillColor(...accentPrimary);
      doc.rect(0, 0, SLIDE_W, 2.2, 'F');
      return;
    }

    // Light crisp slide body with Obsidian Executive Masthead
    doc.setFillColor(...PALETTE.white);
    doc.rect(0, 0, SLIDE_W, SLIDE_H, 'F');

    // Masthead banner
    doc.setFillColor(...PALETTE.obsidian);
    doc.rect(0, 0, SLIDE_W, 27, 'F');

    // Accent strip on top
    doc.setFillColor(...accentPrimary);
    doc.rect(0, 0, SLIDE_W, 1.8, 'F');

    // Kicker + Slide Badge
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.goldText);
    doc.text(pdfSafe(`SLIDE ${slideNum}  |  ${kicker.toUpperCase()}`), MARGIN_X, 8.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.subtle);
    doc.text(
      pdfSafe(isHi ? 'Everyday Investor Edition (Hinglish)' : 'Institutional Pro Edition (English)'),
      SLIDE_W - MARGIN_X,
      8.2,
      { align: 'right' }
    );

    // Main Slide Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(...PALETTE.white);
    doc.text(pdfSafe(title), MARGIN_X, 16.2);

    // Slide Subtitle
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(203, 213, 225);
    const subLines = doc.splitTextToSize(pdfSafe(subtitle), CONTENT_W);
    doc.text(subLines[0] ?? '', MARGIN_X, 22.8);

    // Quiet footer rail
    doc.setDrawColor(...PALETTE.slateBorder);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, SLIDE_H - 9.5, SLIDE_W - MARGIN_X, SLIDE_H - 9.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...PALETTE.muted);
    doc.text(
      pdfSafe(
        `Smart Investment - AI Research  |  ${isHi ? 'Normal Users Hinglish Guide' : 'Pro Institutional Deck'}  |  Binance Code: ${BINANCE_REFERRAL_CODE}  |  ${generatedDate}`
      ),
      MARGIN_X,
      SLIDE_H - 4.8
    );
  };

  const drawCardBox = (
    x: number,
    y: number,
    w: number,
    h: number,
    bg: Rgb = PALETTE.slateCard,
    border: Rgb = PALETTE.slateBorder
  ) => {
    doc.setFillColor(...bg);
    doc.setDrawColor(...border);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, w, h, 2.5, 2.5, 'FD');
  };

  // ============================================================================
  // SLIDE 01: EXECUTIVE COVER SLIDE (DARK OBSIDIAN + QUICK ACCESS LINKS)
  // ============================================================================
  drawSlideChrome('01', '', '', '', true);

  // Decorative architectural grid lines on right side of cover
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.25);
  for (let gx = 195; gx <= 285; gx += 18) {
    doc.line(gx, 16, gx, 148);
  }
  for (let gy = 22; gy <= 148; gy += 18) {
    doc.line(195, gy, 285, gy);
  }

  // Edition Kicker
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(pdfSafe(meta.badge), MARGIN_X, 22);

  // Brand + Cover Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(25);
  doc.setTextColor(...PALETTE.white);
  const coverTitle = isHi
    ? 'Smart Investment - AI Research\nPoore App Ki Complete Presentation'
    : 'Smart Investment - AI Research\nInstitutional Platform Presentation';
  doc.text(pdfSafe(coverTitle), MARGIN_X, 37);

  // Audience & Subtitle
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  const coverDescLines = doc.splitTextToSize(pdfSafe(meta.tagline), 165);
  doc.text(coverDescLines, MARGIN_X, 60);

  // Target audience callout box
  doc.setFillColor(18, 28, 50);
  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.4);
  doc.roundedRect(MARGIN_X, 78, 166, 19, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.emeraldBright);
  doc.text(
    pdfSafe(isHi ? 'KISKE LIYE BANAYI GAYI HAI YEH EDITION' : 'DESIGNED SPECIFICALLY FOR'),
    MARGIN_X + 5,
    84.5
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.white);
  doc.text(pdfSafe(meta.audience), MARGIN_X + 5, 92);

  // Right-side 4 executive KPI tiles on Cover
  const coverStats = isHi
    ? [
        { k: '8 MODULES', v: 'Complete All-in-One App', s: 'Bot, Gems, Markets, Cashflow' },
        { k: '100% SAFE', v: 'Non-Custodial Security', s: 'Paisa Aapke Binance Me (Withdrawals OFF)' },
        { k: '$10,000 FREE', v: 'Paper Trading Simulator', s: 'Zero Risk Live Market Practice' },
        { k: 'QR & LINKS', v: 'Instant App + Binance Access', s: `Referral Code: ${BINANCE_REFERRAL_CODE}` },
      ]
    : [
        { k: '8 WORKSPACES', v: 'Full Multi-Asset Suite', s: 'Crypto, Equities, ETFs, FX, Bonds, REITs' },
        { k: '5-GATE ENGINE', v: '1,400+ Binance Pairs', s: 'MTF Sniper + 6 Anti-Trap Shields' },
        { k: '100-PT MODEL', v: '6-Factor Gem Scanner', s: '200-EMA, Weekly RSI, 3-Tranche Sizing' },
        { k: 'QR & DIRECT ACCESS', v: 'App Launch + Binance Desk', s: `Refer2Earn Code: ${BINANCE_REFERRAL_CODE}` },
      ];

  coverStats.forEach((st, idx) => {
    const sy = 22 + idx * 29;
    doc.setFillColor(17, 25, 45);
    doc.setDrawColor(...(idx === 0 ? accentPrimary : ([51, 65, 85] as Rgb)));
    doc.setLineWidth(0.45);
    doc.roundedRect(194, sy, 89, 24, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.goldText);
    doc.text(pdfSafe(st.k), 199, sy + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...PALETTE.white);
    doc.text(pdfSafe(st.v), 199, sy + 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(pdfSafe(st.s), 199, sy + 20);
  });

  // Executive Agenda Strip on Cover
  doc.setFillColor(15, 23, 42);
  doc.setDrawColor(30, 41, 59);
  doc.roundedRect(MARGIN_X, 102, 166, 36, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe(isHi ? 'IS DECK ME KYA COVER KIYA GAYA HAI (COMPLETE EDITION)' : 'EXECUTIVE AGENDA (COMPLETE INSTITUTIONAL EDITION)'),
    MARGIN_X + 5,
    109
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(226, 232, 240);
  const agendaLeft = isHi
    ? [
        '02-03. App Ke Sabhi 8 Khas Features',
        '04. 5-Layer AI Trading Bot Pipeline',
        '05. Multi-Bagger Gems (100-Pt Model)',
        '06-07. Lower Circuit & 6 Safety Shields',
      ]
    : [
        '02-03. Complete Platform Ecosystem (8 Modules)',
        '04. 5-Layer Institutional Trade Pipeline',
        '05. 6-Factor 100-Point Gem Engine',
        '06-07. Lower Circuit & 6 Anti-Trap Shields',
      ];
  const agendaRight = isHi
    ? [
        '08. 30% Safety Vault & 3-Stage Exit',
        '09. Self-Learning Brain & Markets',
        '10-11. Security & Normal Users Q&A',
        'LAST SLIDE: App & Binance QR Codes',
      ]
    : [
        '08. CFO Governance (30% Vault + Half-Kelly)',
        '09. Local Super Brain & Global Research',
        '10-12. Custody & Institutional Prob. Q&A',
        'FINAL SLIDE: App & Binance QR Codes',
      ];
  agendaLeft.forEach((line, i) => doc.text(pdfSafe(line), MARGIN_X + 5, 115.5 + i * 5.2));
  agendaRight.forEach((line, i) => doc.text(pdfSafe(line), MARGIN_X + 86, 115.5 + i * 5.2));

  // Direct clickable App + Binance link pills at bottom of cover
  doc.setFillColor(13, 110, 79);
  doc.roundedRect(MARGIN_X, 143, 79, 11, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.white);
  doc.textWithLink(
    pdfSafe(isHi ? 'Open / Install App (Click Here)' : 'Launch / Install App (Direct Link)'),
    MARGIN_X + 5,
    149.8,
    { url: appDownloadUrl }
  );
  doc.link(MARGIN_X, 143, 79, 11, { url: appDownloadUrl });

  doc.setFillColor(217, 119, 6);
  doc.roundedRect(MARGIN_X + 84, 143, 82, 11, 2, 2, 'F');
  doc.setTextColor(11, 18, 34);
  doc.textWithLink(
    pdfSafe(`Binance Refer2Earn (${BINANCE_REFERRAL_CODE})`),
    MARGIN_X + 89,
    149.8,
    { url: BINANCE_REFERRAL_LINK }
  );
  doc.link(MARGIN_X + 84, 143, 82, 11, { url: BINANCE_REFERRAL_LINK });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...PALETTE.subtle);
  doc.text(
    pdfSafe(`Generated ${generatedDate}  |  Watermarked Official Presentation`),
    SLIDE_W - MARGIN_X,
    150,
    { align: 'right' }
  );

  // ============================================================================
  // SLIDE 02: COMPLETE PLATFORM SPECIALTIES (MODULES 01-04)
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '02',
    isHi ? 'APP KE KHAS FEATURES (PART 1)' : 'PLATFORM ECOSYSTEM (MODULES 01-04)',
    isHi
      ? 'Poore App Ke Core Engines: Dashboard, Real Bot, Paper Bot & Gems'
      : 'Core Trading & Wealth Generation Workspaces (Modules 01-04)',
    isHi
      ? 'Ek hi jagah par portfolio tracking, 24/7 automated earning bot, zero-risk practice simulator aur multi-bagger gem finder.'
      : 'Unified command center integrating live Binance execution, 1:1 Paper forward-testing, and 100-point cross-asset gem selection.'
  );

  const renderModuleGrid = (modules: typeof APP_SPECIALTY_MODULES) => {
    const colW = (CONTENT_W - 6) / 2;
    const rowH = 58;
    modules.forEach((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = MARGIN_X + col * (colW + 6);
      const y = 33 + row * (rowH + 5);
      drawCardBox(x, y, colW, rowH, PALETTE.slateCard, PALETTE.slateBorder);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...accentPrimary);
      doc.text(
        pdfSafe(`${m.num}. ${m.tabName.toUpperCase()}  |  ${isHi ? m.metricNormal : m.metricPro}`),
        x + 4.5,
        y + 7
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...PALETTE.ink);
      const titleLines = doc.splitTextToSize(pdfSafe(isHi ? m.titleNormal : m.titlePro), colW - 9);
      doc.text(titleLines.slice(0, 2), x + 4.5, y + 13.5);

      const summaryY = y + (titleLines.length > 1 ? 22.5 : 19);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...PALETTE.muted);
      const sumLines = doc.splitTextToSize(pdfSafe(isHi ? m.summaryNormal : m.summaryPro), colW - 9);
      doc.text(sumLines.slice(0, 3), x + 4.5, summaryY);

      const bullets = isHi ? m.highlightsNormal : m.highlightsPro;
      let by = y + 38.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...PALETTE.ink);
      bullets.slice(0, 3).forEach((b) => {
        const bLines = doc.splitTextToSize(pdfSafe(`- ${b}`), colW - 9);
        doc.text(bLines[0] ?? '', x + 4.5, by);
        by += 5.4;
      });
    });
  };

  renderModuleGrid(APP_SPECIALTY_MODULES.slice(0, 4));

  // ============================================================================
  // SLIDE 03: COMPLETE PLATFORM SPECIALTIES (MODULES 05-08)
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '03',
    isHi ? 'APP KE KHAS FEATURES (PART 2)' : 'PLATFORM ECOSYSTEM (MODULES 05-08)',
    isHi
      ? 'Global Markets, Trade Validation, AI Advisor, Cashflow & Security'
      : 'Research Terminal, Pre-Trade Validation, FX Treasury & Non-Custodial Security',
    isHi
      ? 'Sirf bot hi nahi — poora investment ecosystem jo aapko sahi decision lene, cash manage karne aur 100% safe rehne me madad karta hai.'
      : 'Institutional market screening, pre-trade validation, 6-currency treasury accounting, and zero-custody API security architecture.'
  );
  renderModuleGrid(APP_SPECIALTY_MODULES.slice(4, 8));

  // ============================================================================
  // SLIDE 04: 5-LAYER AUTOMATED TRADE DECISION PIPELINE
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '04',
    isHi ? '5-LAYER AI TRADING BOT SYSTEM' : 'INSTITUTIONAL 5-LAYER PIPELINE',
    isHi
      ? 'Ek Bhi Rupaya Lagne Se Pehle Bot 5 Strict Safety Gates Pass Karta Hai'
      : 'Five Deterministic Approval Gates Before Any Capital Enters A Trade',
    isHi
      ? 'Agar 5 me se 1 bhi gate fail ho jaye, toh bot turant trade cancel kar deta hai — zero FOMO, zero emotional entry.'
      : 'Every Real Bot and $10k Paper Bot signal must pass liquidity, multi-timeframe sniper alignment, anti-trap shields, CFO sizing, and pre-locked exit math.'
  );

  const pipelineSteps = [
    {
      n: '01',
      title: 'Market Radar',
      stat: '1,400+ Pairs',
      desc: isHi
        ? 'High-volume Binance pairs scan + 4 proven setups filter'
        : 'High-liquidity Binance Spot & Futures universe + 4 setup filters',
      color: PALETTE.sky,
    },
    {
      n: '02',
      title: isHi ? 'Technical Sniper' : '7-Pt Sniper',
      stat: 'Score >= 78',
      desc: isHi
        ? '15m EMA-9/21 pullback + 1H/4H trend + 1.25x volume jump'
        : '15m EMA-9/21 pullback aligned with 1H/4H EMA-20 & >=1.25x vol',
      color: PALETTE.emeraldBright,
    },
    {
      n: '03',
      title: isHi ? '6 Suraksha Kavach' : '6 Safety Shields',
      stat: 'Zero Traps',
      desc: isHi
        ? 'Anti-FOMO, Falling-Knife, Squeeze & Revenge Cooldown'
        : 'Anti-FOMO, Falling-Knife, Funding Squeeze & Mistake Cooldown',
      color: PALETTE.gold,
    },
    {
      n: '04',
      title: isHi ? 'CFO Sizing' : 'CFO Governor',
      stat: '30% Vault Lock',
      desc: isHi
        ? '30% paisa safe lock + Half-Kelly smart trade size'
        : '30% untouchable Vault + Half-Kelly dynamic risk scaling',
      color: PALETTE.indigo,
    },
    {
      n: '05',
      title: '3-Stage Exit',
      stat: 'Zero-Loss BE',
      desc: isHi
        ? '35% TP1 (Zero-Loss) + 35% TP2 + 30% Uncapped Runner'
        : '35% TP1 (+0.32%/+0.25% BE) + 35% TP2 + 30% Trailing Runner',
      color: PALETTE.emerald,
    },
  ];

  const boxW = 49;
  const gapW = 6;
  const startY = 36;
  pipelineSteps.forEach((st, idx) => {
    const x = MARGIN_X + idx * (boxW + gapW);
    drawCardBox(x, startY, boxW, 56, PALETTE.obsidian, st.color);

    doc.setFillColor(...st.color);
    doc.roundedRect(x + 4, startY + 5, 11, 6.5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.white);
    doc.text(st.n, x + 9.5, startY + 9.7, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...PALETTE.white);
    doc.text(pdfSafe(st.title), x + 4, startY + 20);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...PALETTE.goldText);
    doc.text(pdfSafe(st.stat), x + 4, startY + 28);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    const dLines = doc.splitTextToSize(pdfSafe(st.desc), boxW - 8);
    doc.text(dLines.slice(0, 4), x + 4, startY + 35.5);

    if (idx < pipelineSteps.length - 1) {
      doc.setDrawColor(...PALETTE.subtle);
      doc.setLineWidth(0.7);
      const ax1 = x + boxW + 1;
      const ax2 = x + boxW + gapW - 1;
      const ay = startY + 28;
      doc.line(ax1, ay, ax2, ay);
      doc.line(ax2 - 1.8, ay - 1.6, ax2, ay);
      doc.line(ax2 - 1.8, ay + 1.6, ax2, ay);
    }
  });

  const botHalfW = (CONTENT_W - 6) / 2;
  drawCardBox(MARGIN_X, 99, botHalfW, 52, PALETTE.emeraldSoft, PALETTE.emeraldBright);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.emerald);
  doc.text(
    pdfSafe(isHi ? 'Normal Users Ke Liye 20-Second Summary' : 'Execution Parity: Real Bot (PRO) vs $10,000 Paper Bot'),
    MARGIN_X + 5,
    107
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...PALETTE.ink);
  const leftSummary = isHi
    ? 'Yeh bot ek 24/7 disciplined expert ki tarah kaam karta hai. Na lalch me top par kharidta hai, na girte crash me bina soche koodta hai. Jab sabhi 5 gates green hote hain tabhi entry leta hai, aur pehla profit (TP1) milte hi baki trade ko Zero-Loss Break-Even par lock kar deta hai.'
    : 'Both Real Bot (live Binance USDT) and Paper Bot ($10,000 virtual capital) run the exact same deterministic signal code, 0.20% round-trip fee calculation, Super Brain loss autopsy, and 3-stage exit ladder. Allocators can validate live Profit Factor >= 1.6 and Max Drawdown < 8% over 30+ real-time trades before deploying live USDT.';
  doc.text(doc.splitTextToSize(pdfSafe(leftSummary), botHalfW - 10), MARGIN_X + 5, 115);

  drawCardBox(MARGIN_X + botHalfW + 6, 99, botHalfW, 52, PALETTE.goldSoft, PALETTE.gold);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(146, 64, 14);
  doc.text(
    pdfSafe(isHi ? 'App Bot Se Paisa Kaise Banta Hai? (Real Formula)' : 'Quantitative Edge & Positive Expectancy Math'),
    MARGIN_X + botHalfW + 11,
    107
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...PALETTE.ink);
  const rightSummary = isHi
    ? 'Koi bhi genuine system 100% har trade jeetne ka jhootha wada nahi karta. Asli paisa banta hai "Chhota Loss, Bada Profit" ke math se: agar 60% trades jeetein aur winning trade loss se 2.5x-3.5x bada ho (Stage 3 Uncapped Runner ki wajah se), toh 24/7 compounding se regular wealth banti hai!'
    : 'Expectancy E = (Win% x AvgWin) - (Loss% x AvgLoss). By enforcing strict ATR invalidation stops on entries, locking fee-cleared Break-Even at TP1, and letting 30% trail uncapped winners, Average Win runs 2.0x-3.5x Average Loss—delivering durable positive expectancy even at a conservative 55%-65% win rate.';
  doc.text(doc.splitTextToSize(pdfSafe(rightSummary), botHalfW - 10), MARGIN_X + botHalfW + 11, 115);

  // ============================================================================
  // SLIDE 05: 6-FACTOR 100-POINT GEM SELECTION ENGINE
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '05',
    isHi ? 'MULTI-BAGGER GEMS ENGINE' : '6-FACTOR GEM SELECTION MODEL',
    isHi
      ? 'Multi-Bagger Gems Kaise Select Hote Hain? (100-Point Model)'
      : '6-Factor 100-Point Quantitative Gem Selection & 3-Tranche Sizing',
    isHi
      ? 'Daily refreshed Crypto & Global Stocks research jo saste me strong assets dhundta hai aur mehange top traps ko auto-block karta hai.'
      : 'Deterministic scoring engine evaluating 200-Day EMA discount, cycle R:R asymmetry, RSI extremes, contrarian whale flow, and sector catalysts.'
  );

  const leftGemW = 175;
  drawCardBox(MARGIN_X, 33, leftGemW, 118, PALETTE.slateCard, PALETTE.slateBorder);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...PALETTE.ink);
  doc.text(
    pdfSafe(isHi ? '100-Point Gem Score Ka Exact Breakdown' : '100-Point Deterministic Factor Weights'),
    MARGIN_X + 5,
    40.5
  );

  GEM_SCORING_FACTORS.forEach((f, idx) => {
    const fy = 47 + idx * 17;
    const fColor = hexToRgb(f.color);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...PALETTE.ink);
    doc.text(pdfSafe(isHi ? f.labelHinglish : f.label), MARGIN_X + 5, fy);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...fColor);
    doc.text(`${f.maxPoints} pts`, MARGIN_X + leftGemW - 5, fy, { align: 'right' });

    const barW = leftGemW - 10;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(MARGIN_X + 5, fy + 2, barW, 3.2, 1.2, 1.2, 'F');
    doc.setFillColor(...fColor);
    doc.roundedRect(MARGIN_X + 5, fy + 2, (f.maxPoints / 26) * barW, 3.2, 1.2, 1.2, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...PALETTE.muted);
    const rLines = doc.splitTextToSize(pdfSafe(isHi ? f.ruleHinglish : f.rule), barW);
    doc.text(rLines[0] ?? '', MARGIN_X + 5, fy + 9.2);
  });

  const rightX = MARGIN_X + leftGemW + 6;
  const rightW = CONTENT_W - leftGemW - 6;

  drawCardBox(rightX, 33, rightW, 56, PALETTE.obsidian, PALETTE.gold);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(pdfSafe(isHi ? 'GEM SELECTION THRESHOLDS' : 'QUALIFICATION & GUARDRAIL THRESHOLDS'), rightX + 5, 41);

  const thresholds = isHi
    ? [
        ['Once-in-a-Lifetime Gem', 'Score >= 84  |  R:R >= 2.6x', PALETTE.emeraldBright],
        ['High-Conviction Gem', 'Score 72 - 83', PALETTE.goldText],
        ['Overbought Auto-Block', 'Weekly RSI >= 78 (Blocked)', PALETTE.rose],
      ]
    : [
        ['Once-in-a-Lifetime Flag', 'Score >= 84  |  R:R >= 2.6x', PALETTE.emeraldBright],
        ['High-Conviction Watch', 'Score 72 - 83', PALETTE.goldText],
        ['Overbought Hard Block', 'Weekly RSI >= 78 -> Score 34', PALETTE.rose],
      ];
  thresholds.forEach(([label, val, col], idx) => {
    const ty = 50 + idx * 12.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...PALETTE.white);
    doc.text(pdfSafe(label as string), rightX + 5, ty);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...(col as Rgb));
    doc.text(pdfSafe(val as string), rightX + 5, ty + 4.8);
  });

  drawCardBox(rightX, 94, rightW, 57, PALETTE.emeraldSoft, PALETTE.emeraldBright);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.emerald);
  doc.text(
    pdfSafe(isHi ? '3-TRANCHE SAFE ENTRY (EK SAATH 100% NAHI)' : '3-TRANCHE DEPLOYMENT & CAP LIMITS'),
    rightX + 5,
    102
  );
  const tranches = isHi
    ? [
        '40% Tranche 1 -> Pehli 200-EMA discount dip par',
        '35% Tranche 2 -> Deep panic support par (better average)',
        '25% Tranche 3 -> Trend reclaim breakout confirm hone par',
        'Risk Cap -> Small 1.5-3% | Mid 3-5% | Large 8-14%',
      ]
    : [
        '40% Tranche 1 -> Initial 200-EMA discount entry',
        '35% Tranche 2 -> Deep panic support retest',
        '25% Tranche 3 -> Confirmed breakout reclaim',
        'Cap Risk Limits -> Small 1.5-3% | Mid 3-5% | Large 8-14%',
      ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.ink);
  tranches.forEach((t, idx) => {
    const tLines = doc.splitTextToSize(pdfSafe(t), rightW - 10);
    doc.text(tLines, rightX + 5, 110 + idx * 9.5);
  });

  // ============================================================================
  // SLIDE 06: LOWER CIRCUIT REBOUND & FALLING-KNIFE SHIELD
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '06',
    isHi ? 'LOWER CIRCUIT & CRASH SURAKSHA' : 'LOWER CIRCUIT REBOUND & CRASH SHORT',
    isHi
      ? 'Girta Chaaku Block, Sirf Confirmed Floor Bounce Par Safe Entry'
      : 'Separating Lethal Falling Knives From Institutional Floor Absorption',
    isHi
      ? 'Crash ke waqt bina soche buy karna sabse badi galti hai — hamara bot pehle selling rukne aur buyers ke aane ka saboot dekhta hai.'
      : 'Strict divergence logic differentiating terminal breakdowns (blocked or Futures Crash SHORT) from verified capitulation floor bounces.'
  );

  const halfW = (CONTENT_W - 6) / 2;
  drawCardBox(MARGIN_X, 34, halfW, 56, PALETTE.roseSoft, PALETTE.rose);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.rose);
  doc.text(
    pdfSafe(isHi ? 'BLOCKED: Falling-Knife Shield (NO BUY)' : 'BLOCKED: Falling-Knife Shield (REJECT_WEAK)'),
    MARGIN_X + 5,
    42
  );
  const blockedBullets = isHi
    ? [
        'Lagatar red candles naye 24h low par band ho rahi hon',
        'Candle ki nichli buyer wick 25% se kam ho (buyers gayab)',
        'Bot turant score ko 38 par cap karke BUY block kar deta hai',
        'Agar crash abhi tezi se gir raha hai toh Futures Bot SHORT dekhta hai',
      ]
    : [
        'Consecutive red breakdown candles closing pinned near fresh 24h lows',
        'Lower buyer-absorption wick < 25% -> zero institutional floor defense',
        'Deterministic score capped at 38/100; Spot & Futures LONG strictly blocked',
        'Prevents terminal LUNA/delisting knife-catching across all timeframes',
      ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.ink);
  blockedBullets.forEach((b, i) => doc.text(pdfSafe(`- ${b}`), MARGIN_X + 5, 51 + i * 8.8));

  drawCardBox(MARGIN_X + halfW + 6, 34, halfW, 56, PALETTE.emeraldSoft, PALETTE.emeraldBright);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.emerald);
  doc.text(
    pdfSafe(isHi ? 'APPROVED: Floor Bounce (SNIPER ENTRY)' : 'APPROVED: Verified Floor Bounce (SNIPER LONG)'),
    MARGIN_X + halfW + 11,
    42
  );
  const approvedBullets = isHi
    ? [
        'Deep flush (-12% se -42%) ke baad selling pressure thanda pad gaya ho',
        'Mazboot green candle + >= 34% nichli buyer wick + >= 1.25x volume jump',
        'Floor se verified bounce (+1.2% Spot / +2.5% Futures), par > +7.5% chase blocked',
        'Fast profit booking (45% TP1, 35% TP2, 20% tight 1.1%-2.6% trailing stop)',
      ]
    : [
        'Deep flush (-12%..-42% Spot / -18%..-42% Futures) followed by seller exhaustion',
        'Bullish absorption wick >= 34% + volume surge >= 1.25x + RSI <= 48',
        'Verified floor lift (+1.2% Spot / +2.5% Futures); chases > +7.5% rejected',
        'Accelerated Lower-Circuit exit ladder: 45% TP1 / 35% TP2 / 20% tight trail (1.1%-2.6%)',
      ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.ink);
  approvedBullets.forEach((b, i) =>
    doc.text(pdfSafe(`- ${b}`), MARGIN_X + halfW + 11, 51 + i * 8.8)
  );

  const lcModes = [
    {
      k: 'SPOT LOWER CIRCUIT LONG',
      m: '-12% to -42% Flush + >= +1.2% Bounce',
      d: isHi
        ? 'Sirf high-liquidity Binance Spot pairs par jab buyers floor defend karein.'
        : 'Verified Binance Spot USDT pairs with liquidity floor + absorption wick confirmation.',
      bg: PALETTE.slateCard,
      col: PALETTE.emerald,
    },
    {
      k: 'FUTURES LOWER CIRCUIT LONG',
      m: '-18% to -42% Flush + >= +2.5% Bounce',
      d: isHi
        ? 'Deep flush bounce par strict ATR stop-loss ke saath Futures LONG entry.'
        : 'Stricter flush & bounce confirmation with tight entry-calibrated ATR stop-loss.',
      bg: PALETTE.skySoft,
      col: PALETTE.sky,
    },
    {
      k: 'CRASH DUMP SHORT (FUTURES)',
      m: '-5.5% to -17.9% Active Breakdown',
      d: isHi
        ? 'Jab selling cascade abhi chal raha ho aur koi buyer support na ho, tab SHORT catch.'
        : 'When breakdown momentum accelerates near 24h lows with zero floor defense, trades SHORT.',
      bg: PALETTE.roseSoft,
      col: PALETTE.rose,
    },
  ];
  const thirdW = (CONTENT_W - 10) / 3;
  lcModes.forEach((mode, idx) => {
    const mx = MARGIN_X + idx * (thirdW + 5);
    drawCardBox(mx, 96, thirdW, 54, mode.bg, mode.col);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...mode.col);
    doc.text(pdfSafe(mode.k), mx + 4.5, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...PALETTE.ink);
    doc.text(pdfSafe(mode.m), mx + 4.5, 114);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.muted);
    doc.text(doc.splitTextToSize(pdfSafe(mode.d), thirdW - 9), mx + 4.5, 123);
  });

  // ============================================================================
  // SLIDE 07: 7-POINT SNIPER CHECKLIST & 6 ANTI-TRAP SAFETY SHIELDS
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '07',
    isHi ? 'BOT KYA SAWDHANI LETA HAI?' : '7-POINT SNIPER & 6 ANTI-TRAP SHIELDS',
    isHi
      ? '7 Technical Checkpoints aur 6 Automatic Suraksha Kavach'
      : '7-Point Technical Entry Checklist & 6 Behavioral / Microstructure Shields',
    isHi
      ? 'Insaan galti karta hai FOMO, panic aur revenge trading me — yeh 6 automatic shields har trade me aapki capital protect karte hain.'
      : 'Multi-timeframe deterministic confluence paired with automated defenses against FOMO chasing, falling knives, funding squeezes, revenge tilt, and fee erosion.'
  );

  drawCardBox(MARGIN_X, 32, CONTENT_W, 24, PALETTE.obsidian, PALETTE.slateBorder);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe(
      isHi
        ? '7 MANDATORY TECHNICAL CHECKS (SCORE >= 78/100 ZAROORI HAI)'
        : '7-POINT TECHNICAL SNIPER CHECKLIST (SCORE >= 78/100 REQUIRED)'
    ),
    MARGIN_X + 4,
    38.5
  );
  const checkpoints = [
    ['01 MTF Trend', '1H & 4H EMA-20'],
    ['02 Sniper Zone', '15m EMA-9/21 Dip'],
    ['03 RSI Band', 'Oversold / Healthy'],
    ['04 Volume', '>= 1.25x Surge'],
    ['05 Wick Ratio', 'Absorption >= 34%'],
    ['06 Volatility', '15m ATR Scaled'],
    ['07 Gate Score', 'Confidence >= 78'],
  ];
  const cpW = (CONTENT_W - 8) / 7;
  checkpoints.forEach(([k, v], i) => {
    const cx = MARGIN_X + 4 + i * cpW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...PALETTE.white);
    doc.text(pdfSafe(k), cx, 45.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...PALETTE.emeraldBright);
    doc.text(pdfSafe(v), cx, 51);
  });

  const shW = (CONTENT_W - 10) / 3;
  const shH = 42;
  SAFETY_SHIELDS.forEach((sh, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const sx = MARGIN_X + col * (shW + 5);
    const sy = 61 + row * (shH + 5);
    drawCardBox(sx, sy, shW, shH, PALETTE.slateCard, PALETTE.slateBorder);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...accentPrimary);
    doc.text(pdfSafe(`SHIELD 0${idx + 1}  |  ${sh.trigger}`), sx + 4, sy + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...PALETTE.ink);
    doc.text(pdfSafe(isHi ? sh.titleHinglish : sh.title), sx + 4, sy + 14.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    doc.setTextColor(...PALETTE.muted);
    const pLines = doc.splitTextToSize(pdfSafe(isHi ? sh.protectionHinglish : sh.protection), shW - 8);
    doc.text(pLines.slice(0, 4), sx + 4, sy + 21.5);
  });

  // ============================================================================
  // SLIDE 08: CFO CAPITAL GOVERNANCE & 3-STAGE ZERO-LOSS PROFIT LADDER
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '08',
    isHi ? 'CFO CAPITAL PROTECTION & PROFIT LOCK' : 'CFO GOVERNANCE & 3-STAGE EXIT LADDER',
    isHi
      ? '30% Safety Vault Lock, Half-Kelly Sizing & 3-Stage Zero-Loss Profit Maximizer'
      : 'Capital Preservation Governance & Asymmetric 3-Stage Zero-Loss Exit Architecture',
    isHi
      ? 'Pehle aapka mool paisa (capital) bachta hai, aur phir winning trades ko bina dar ke bada profit banane ka mauka milta hai.'
      : '30% untouchable reserve, Half-Kelly sizing (Compound vs Defensive Lockdown), fee-cleared Break-Even lock at TP1, and profit-only trailing runners.'
  );

  const exitW = 166;
  drawCardBox(MARGIN_X, 33, exitW, 118, PALETTE.obsidian, PALETTE.emeraldBright);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe('3-STAGE ZERO-LOSS PROFIT LADDER (35% / 35% / 30%)'),
    MARGIN_X + 5,
    42
  );

  const stages = [
    {
      step: 'STAGE 1  |  TP1 (BOOK 35%)',
      col: PALETTE.emeraldBright,
      head: isHi ? 'Pehla Target Hit -> Trade Zero-Loss Ban Jata Hai!' : 'Fee-Cleared Break-Even Lock (+0.32% Spot / +0.25% Futures)',
      body: isHi
        ? 'TP1 par 35% profit turant book hota hai aur baki 65% ka Stop-Loss entry se upar (+0.32% Spot / +0.25% Futures) shift ho jata hai — exchange fee katne ke baad bhi ZERO LOSS!'
        : 'Realizes 35% profit at TP1 and immediately ratchets the protective stop above entry (+0.32% Spot / +0.25% Futures) so round-trip 0.20% exchange fees are cleared and downside risk drops to zero.',
    },
    {
      step: 'STAGE 2  |  TP2 (BOOK 35%)',
      col: PALETTE.goldText,
      head: isHi ? 'Dusra Target Hit -> 70% Position Profit Me Safe!' : 'Core Profit Harvest — 70% Realized Gains Banked',
      body: isHi
        ? 'TP2 hit hone par agla 35% bhi cash me lock ho jata hai. Ab aapka 70% trade solid green profit me band ho chuka hai aur baki 30% free ride par chalta hai.'
        : 'Books an additional 35% at the second target zone, banking 70% realized profits while eliminating emotional hesitation during mid-rally pullbacks.',
    },
    {
      step: 'STAGE 3  |  30% UNCAPPED RUNNER',
      col: PALETTE.sky,
      head: isHi ? 'Profit-Only Trailing Stop -> Badi Rally Ride Karein' : 'Uncapped Profit-Only Trailing Stop (Never Drops Below BE)',
      body: isHi
        ? 'Baki 30% par koi upper cap nahi hota — trailing stop sirf UPAR badhta hai, kabhi Break-Even ke niche nahi girta. Bada breakout aaye toh full profit capture hota hai!'
        : 'Leaves 30% uncapped with a ratchet-only trailing stop that rises as price climbs and never retreats below Break-Even—capturing fat-tail multi-sigma breakouts.',
    },
  ];
  stages.forEach((st, idx) => {
    const sy = 49 + idx * 32;
    doc.setFillColor(18, 28, 48);
    doc.setDrawColor(...st.col);
    doc.setLineWidth(0.35);
    doc.roundedRect(MARGIN_X + 5, sy, exitW - 10, 28, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...st.col);
    doc.text(pdfSafe(st.step), MARGIN_X + 9, sy + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...PALETTE.white);
    doc.text(pdfSafe(st.head), MARGIN_X + 9, sy + 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(203, 213, 225);
    const bLines = doc.splitTextToSize(pdfSafe(st.body), exitW - 18);
    doc.text(bLines.slice(0, 2), MARGIN_X + 9, sy + 19.2);
  });

  const cfoX = MARGIN_X + exitW + 6;
  const cfoW = CONTENT_W - exitW - 6;
  drawCardBox(cfoX, 33, cfoW, 118, PALETTE.slateCard, PALETTE.slateBorder);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.ink);
  doc.text(pdfSafe(isHi ? 'CFO CAPITAL PROTECTION' : 'CFO CAPITAL GOVERNANCE'), cfoX + 5, 42);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.emerald);
  doc.text('30% Safety Vault', cfoX + 5, 50);
  doc.setTextColor(...PALETTE.sky);
  doc.text('70% Active Desk', cfoX + cfoW - 5, 50, { align: 'right' });

  const splitBarW = cfoW - 10;
  doc.setFillColor(...PALETTE.emeraldBright);
  doc.roundedRect(cfoX + 5, 52.5, splitBarW * 0.3, 6, 1.2, 1.2, 'F');
  doc.setFillColor(...PALETTE.sky);
  doc.roundedRect(cfoX + 5 + splitBarW * 0.3 + 1, 52.5, splitBarW * 0.7 - 1, 6, 1.2, 1.2, 'F');

  const cfoBlocks = [
    {
      h: '1. 30% Untouchable Safety Vault',
      p: isHi
        ? 'Account ka 30% paisa hamesha emergency reserve me locked rehta hai — bot kabhi 100% balance ek saath risk nahi karta.'
        : '30% of equity stays permanently ring-fenced from live trading exposure, guaranteeing survival during extreme macro shocks.',
    },
    {
      h: isHi ? '2. Half-Kelly Smart Position Sizing' : '2. Half-Kelly Dynamic Sizing',
      p: isHi
        ? 'Lagatar jeetne par controlled Compound Mode; agar drawdown aaye toh auto Defensive Lockdown me trade size chhota ho jata hai.'
        : 'Scales size dynamically using Half-Kelly math—expanding prudently in verified positive streaks and contracting instantly during drawdowns.',
    },
    {
      h: '3. Non-Custodial | Withdrawals OFF',
      p: isHi
        ? '100% funds aapke apne Binance wallet me safe rehte hain. API me Withdrawals permanently OFF rehta hai.'
        : 'Zero custody risk: all capital resides exclusively inside the user’s Binance account with API withdrawal privileges disabled.',
    },
  ];
  cfoBlocks.forEach((cb, idx) => {
    const cy = 67 + idx * 27;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.ink);
    doc.text(pdfSafe(cb.h), cfoX + 5, cy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...PALETTE.muted);
    doc.text(doc.splitTextToSize(pdfSafe(cb.p), cfoW - 10), cfoX + 5, cy + 5.5);
  });

  // ============================================================================
  // SLIDE 09: LOCAL SUPER BRAIN ($0 API) + GLOBAL MARKETS & ADVISOR TOOLS
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '09',
    isHi ? 'SUPER BRAIN & RESEARCH TOOLKIT' : 'LOCAL SUPER BRAIN & RESEARCH SUITE',
    isHi
      ? 'Daily Self-Learning Super Brain + Global Markets, Validate & AI Advisor'
      : '100% Local Quantitative Super Brain ($0 API) & Global Market Intelligence',
    isHi
      ? 'Bot roz khud aur dusro ki galtiyo se seekhta hai — saath hi aapko milta hai Global Screener, Rally Hunter, Trade Validator aur AI Advisor.'
      : 'Closed-loop post-trade Loss Autopsy & 10 Crowd Shields paired with institutional cross-asset screening, pre-trade validation, and portfolio advisory.'
  );

  drawCardBox(MARGIN_X, 32, CONTENT_W, 33, PALETTE.obsidian, PALETTE.gold);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe(
      isHi
        ? '100% LOCAL SUPER BRAIN (ZERO EXTRA AI BILL | IQ 118 -> 200 | 10 CROWD SHIELDS PRE-ARMED)'
        : '100% LOCAL QUANTITATIVE SUPER BRAIN ($0 EXTERNAL API COST | IQ 118 -> 200 | 10 UNIVERSAL CROWD SHIELDS)'
    ),
    MARGIN_X + 5,
    39.5
  );
  const brainLoop = isHi
    ? [
        ['1. Live / Paper Trade', 'Har trade ka entry, volume aur exit record hota hai'],
        ['2. Loss Autopsy', 'Galti ka karan pakadna: Shakeout, Tilt ya Fee Drag'],
        ['3. 10 Crowd Shields', 'Retail crowd ki 10 badi galtiyan Day-1 se blocked'],
        ['4. Winner Boost 1.25x', 'Jeetne wale strong coins ko automatic priority'],
      ]
    : [
        ['1. Execution Telemetry', 'Logs entry confluence, slippage, MAE/MFE & exit stage'],
        ['2. Automated Loss Autopsy', 'Classifies Tight-SL Shakeout, False Breakout, Tilt, Fee Drag'],
        ['3. 10 Crowd-Mistake Shields', 'Pre-blocks funding squeezes, FOMO chases & choppy UTC hours'],
        ['4. Adaptive Compounding', 'Tunes cooldowns, trails & prioritizes winners up to 1.25x'],
      ];
  const blW = (CONTENT_W - 10) / 4;
  brainLoop.forEach(([h, p], i) => {
    const bx = MARGIN_X + 5 + i * blW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...PALETTE.emeraldBright);
    doc.text(pdfSafe(h), bx, 47.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(226, 232, 240);
    doc.text(doc.splitTextToSize(pdfSafe(p), blW - 4), bx, 53);
  });

  const toolW = (CONTENT_W - 10) / 3;
  const toolH = 38;
  MARKET_AND_VALIDATION_SPECIALTIES.forEach((tool, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const tx = MARGIN_X + col * (toolW + 5);
    const ty = 70 + row * (toolH + 4.5);
    drawCardBox(tx, ty, toolW, toolH, PALETTE.slateCard, PALETTE.slateBorder);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...accentPrimary);
    doc.text(pdfSafe(`${tool.tag.toUpperCase()}  |  ${tool.metric}`), tx + 4, ty + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...PALETTE.ink);
    const thLines = doc.splitTextToSize(pdfSafe(isHi ? tool.titleNormal : tool.titlePro), toolW - 8);
    doc.text(thLines.slice(0, 2), tx + 4, ty + 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...PALETTE.muted);
    const tdY = ty + (thLines.length > 1 ? 22 : 19);
    const tdLines = doc.splitTextToSize(pdfSafe(isHi ? tool.detailNormal : tool.detailPro), toolW - 8);
    doc.text(tdLines.slice(0, 3), tx + 4, tdY);
  });

  // ============================================================================
  // SLIDE 10: MULTI-CURRENCY CASHFLOW, NON-CUSTODIAL SECURITY & PRO TRANSPARENCY
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    '10',
    isHi ? 'CASHFLOW, SECURITY & SIMPLE PLANS' : 'TREASURY, CUSTODY & TRANSPARENCY',
    isHi
      ? 'Multi-Currency Cashflow, 100% Safe Custody & Free vs $10/mo Pro Plan'
      : '6-Currency Treasury Ledger, Non-Custodial Custody & Commercial Transparency',
    isHi
      ? 'Aapka paisa aapke control me, saare exports 1 click me, aur bina kisi hidden profit-cut ke seedha aur imaandar pricing.'
      : 'Enterprise-grade multi-currency reserve accounting, zero-custody Binance API scope, audit exports, and flat $10/mo Pro access.'
  );

  const secColW = (CONTENT_W - 10) / 3;
  TREASURY_SECURITY_ITEMS.forEach((sec, idx) => {
    const sx = MARGIN_X + idx * (secColW + 5);
    drawCardBox(sx, 34, secColW, 76, PALETTE.slateCard, PALETTE.slateBorder);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...accentPrimary);
    doc.text(pdfSafe(sec.category.toUpperCase()), sx + 4.5, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...PALETTE.ink);
    const stLines = doc.splitTextToSize(pdfSafe(isHi ? sec.titleNormal : sec.titlePro), secColW - 9);
    doc.text(stLines.slice(0, 2), sx + 4.5, 49);

    const pts = isHi ? sec.pointsNormal : sec.pointsPro;
    let py = 62;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...PALETTE.muted);
    pts.forEach((pt) => {
      const lines = doc.splitTextToSize(pdfSafe(`- ${pt}`), secColW - 9);
      doc.text(lines.slice(0, 3), sx + 4.5, py);
      py += lines.slice(0, 3).length * 4.3 + 3.2;
    });
  });

  drawCardBox(MARGIN_X, 115, CONTENT_W, 37, PALETTE.obsidian, PALETTE.emeraldBright);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe(
      isHi
        ? 'AAJ HI BINA RISK KE KAISE SHURU KAREIN? (3 SIMPLE STEPS)'
        : 'INSTITUTIONAL VALIDATION & LIVE DEPLOYMENT ROADMAP (3 PHASES)'
    ),
    MARGIN_X + 5,
    123
  );
  const steps3 = isHi
    ? [
        'STEP 1: $10,000 Paper Bot ON Karein -> Live market me 0 risk ke saath bot ki accuracy dekhein.',
        'STEP 2: Gems & Validate Desk Use Karein -> Long-term multi-bagger coins/stocks research karein.',
        'STEP 3: Real Binance Connect (Withdrawals OFF) -> Apne Binance account me 24/7 auto-compounding start karein!',
      ]
    : [
        'PHASE 1: Forward-Test on $10,000 Paper Bot -> Audit 25-30+ live trades (Target Profit Factor >= 1.6, Max DD < 8%).',
        'PHASE 2: Audit Gem Engine & Cashflow Treasury -> Calibrate Cap-Tier limits & 3-tranche entries across currencies.',
        'PHASE 3: Enable Real Bot (Binance Withdrawals OFF) -> Deploy live USDT with 30% Vault lock & automated daily PDF P&L.',
      ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.white);
  steps3.forEach((line, i) => doc.text(pdfSafe(line), MARGIN_X + 5, 131 + i * 6.8));

  // ============================================================================
  // SLIDE 11+: AUDIENCE-SPECIFIC Q&A APPENDIX
  // ============================================================================
  if (isHi) {
    doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
    drawSlideChrome(
      '11',
      'NORMAL USERS Q&A (SIMPLE HINGLISH)',
      'Beginners & Everyday Investors Ke Sabse Aam Sawal aur Seedhe Jawab',
      'Safety, Paper Bot, starting budget, market crash aur bot earning se jude har sawal ka imaandar aur aasaan jawab.'
    );

    autoTable(doc, {
      startY: 32,
      margin: { left: MARGIN_X, right: MARGIN_X, bottom: 13 },
      head: [['Topic', 'Aam User Ka Sawal (Question)', 'Seedha & Aasaan Jawab (Answer)']],
      body: NORMAL_USER_HINGLISH_QA.map((q, idx) => [
        pdfSafe(`Q${idx + 1}. ${q.topic}\n(${q.badge})`),
        pdfSafe(q.questionHinglish),
        pdfSafe(q.answerHinglish),
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 7.7,
        cellPadding: 2.8,
        textColor: PALETTE.ink,
        lineColor: PALETTE.slateBorder,
        lineWidth: 0.2,
        valign: 'top',
      },
      headStyles: {
        fillColor: PALETTE.emerald,
        textColor: PALETTE.white,
        fontStyle: 'bold',
        fontSize: 8,
      },
      alternateRowStyles: {
        fillColor: PALETTE.slateCard,
      },
      columnStyles: {
        0: { cellWidth: 36, fontStyle: 'bold' },
        1: { cellWidth: 74, fontStyle: 'bold' },
        2: { cellWidth: CONTENT_W - 110 },
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 11) {
          doc.setFillColor(...PALETTE.obsidian);
          doc.rect(0, 0, SLIDE_W, 14, 'F');
          doc.setFillColor(...accentPrimary);
          doc.rect(0, 0, SLIDE_W, 1.5, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(...PALETTE.white);
          doc.text(
            pdfSafe('Normal Users Q&A (Continued)  |  Smart Investment AI Research'),
            MARGIN_X,
            9.5
          );
        }
      },
    });
  } else {
    doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
    drawSlideChrome(
      '11',
      'INSTITUTIONAL PROBABILITY & RISK DUE DILIGENCE',
      'Experienced Traders & Financial Managers — Quantitative Probability Q&A (Part 1)',
      'Direct mathematical responses on expectancy, Black Swan tail risk, sideways whipsaws, Lower Circuit collapses, and fee-cleared break-even execution.'
    );

    const renderQaTable = (rows: typeof EXPERT_PROBABILITY_QA, offset: number) => {
      autoTable(doc, {
        startY: 32,
        margin: { left: MARGIN_X, right: MARGIN_X, bottom: 13 },
        head: [['Role & Quantitative Metric', 'Due-Diligence Question', 'Institutional Engineering Answer']],
        body: rows.map((q, idx) => [
          pdfSafe(`Q${offset + idx + 1}. ${q.audienceTag}\n${q.probabilityMetric}`),
          pdfSafe(q.question),
          pdfSafe(q.answer),
        ]),
        styles: {
          font: 'helvetica',
          fontSize: 7.6,
          cellPadding: 2.8,
          textColor: PALETTE.ink,
          lineColor: PALETTE.slateBorder,
          lineWidth: 0.2,
          valign: 'top',
        },
        headStyles: {
          fillColor: PALETTE.obsidian,
          textColor: PALETTE.goldText,
          fontStyle: 'bold',
          fontSize: 8,
        },
        alternateRowStyles: {
          fillColor: PALETTE.slateCard,
        },
        columnStyles: {
          0: { cellWidth: 52, fontStyle: 'bold' },
          1: { cellWidth: 72, fontStyle: 'bold' },
          2: { cellWidth: CONTENT_W - 124 },
        },
      });
    };

    renderQaTable(EXPERT_PROBABILITY_QA.slice(0, 5), 0);

    doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
    drawSlideChrome(
      '12',
      'INSTITUTIONAL PROBABILITY & RISK DUE DILIGENCE',
      'Experienced Traders & Financial Managers — Quantitative Probability Q&A (Part 2)',
      'Overfitting resistance, Small/Mid/Large-Cap variance control, non-custodial compliance, Futures liquidation prevention, and Paper-to-Real KPIs.'
    );
    renderQaTable(EXPERT_PROBABILITY_QA.slice(5, 10), 5);
  }

  // ============================================================================
  // FINAL SLIDE: SCANNABLE QR CODES + APP DOWNLOAD LINK + BINANCE REFERRAL LINK
  // ============================================================================
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  const finalSlideNum = String(doc.getNumberOfPages()).padStart(2, '0');
  drawSlideChrome(
    finalSlideNum,
    isHi ? 'DIRECT APP ACCESS & BINANCE BONUS QR CODES' : 'DIRECT PLATFORM ACCESS & BINANCE ONBOARDING QR',
    isHi
      ? 'Scan Karein Ya Click Karein: App Download Link & Binance Refer2Earn USDC'
      : 'Launch App & Claim Binance Refer2Earn USDC — Scannable QR Codes & Direct Links',
    isHi
      ? 'Phone camera se QR code scan karein ya neeche diye gaye clickable links par tap karke turant $10,000 Paper Bot aur Binance setup shuru karein.'
      : 'Scan either ISO QR code with any mobile camera or click the embedded hyperlinks directly inside this PDF to launch the app and open Binance.'
  );

  const qrCardW = (CONTENT_W - 8) / 2;
  const qrCardH = 114;
  const qrY = 34;
  const qrSize = 46;

  // LEFT CARD: APP DOWNLOAD / LAUNCH LINK + QR CODE
  drawCardBox(MARGIN_X, qrY, qrCardW, qrCardH, PALETTE.obsidian, PALETTE.emeraldBright);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.emeraldBright);
  doc.text(
    pdfSafe(isHi ? 'STEP 1  |  APP LAUNCH & PWA INSTALL' : 'STEP 1  |  OFFICIAL APP ACCESS & PWA INSTALL'),
    MARGIN_X + 6,
    qrY + 9
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...PALETTE.white);
  doc.text(
    pdfSafe(isHi ? 'Smart Investment - AI Research App' : 'Launch Smart Investment - AI Research'),
    MARGIN_X + 6,
    qrY + 17.5
  );

  // Scannable Vector QR Code for App Download Link
  const appQrX = MARGIN_X + 6;
  const appQrY = qrY + 23;
  drawVectorQrCode(doc, appDownloadUrl, appQrX, appQrY, qrSize, PALETTE.emeraldBright);

  // Right-side info beside App QR
  const appInfoX = appQrX + qrSize + 6;
  const appInfoW = qrCardW - qrSize - 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe(isHi ? 'Camera Se Scan Karein' : 'Scan To Launch / Install'),
    appInfoX,
    appQrY + 6
  );

  const appInstallBullets = isHi
    ? [
        '1. Free $10,000 Paper Bot turant start karein',
        '2. 8-Language Explainer Video & Gems dekhein',
        '3. Mobile par "Add to Home Screen" karke App ki tarah install karein',
        '4. Desktop, Android & iOS sab par instant chalta hai',
      ]
    : [
        '1. Instant access to $10,000 Paper Bot & 6-Factor Gem Engine',
        '2. Multi-currency portfolio ledger & 8-language video studio',
        '3. Installable Web App (PWA): Add to Home Screen on iOS / Android',
        '4. Cloud sync with Google Sign-In across desktop & mobile',
      ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(226, 232, 240);
  let ay = appQrY + 13;
  appInstallBullets.forEach((line) => {
    const wrapped = doc.splitTextToSize(pdfSafe(line), appInfoW);
    doc.text(wrapped, appInfoX, ay);
    ay += wrapped.length * 4.2 + 2.4;
  });

  // Clickable App URL Box
  doc.setFillColor(18, 32, 54);
  doc.setDrawColor(...PALETTE.emeraldBright);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X + 6, qrY + 76, qrCardW - 12, 31, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.emeraldBright);
  doc.text(
    pdfSafe(isHi ? 'DIRECT APP DOWNLOAD / LAUNCH LINK (CLICKABLE):' : 'DIRECT APP DOWNLOAD / LAUNCH URL (CLICKABLE):'),
    MARGIN_X + 10,
    qrY + 83
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(125, 211, 252);
  const appUrlLines = doc.splitTextToSize(appDownloadUrl, qrCardW - 20);
  doc.text(appUrlLines.slice(0, 2), MARGIN_X + 10, qrY + 90);
  doc.link(MARGIN_X + 6, qrY + 76, qrCardW - 12, 31, { url: appDownloadUrl });

  doc.setFillColor(...PALETTE.emerald);
  doc.roundedRect(MARGIN_X + 10, qrY + 97.5, 58, 7, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...PALETTE.white);
  doc.textWithLink(
    pdfSafe(isHi ? 'Click To Open App ->' : 'Open App Now ->'),
    MARGIN_X + 14,
    qrY + 102.2,
    { url: appDownloadUrl }
  );

  // RIGHT CARD: BINANCE REFERRAL LINK + QR CODE + CODE (Time-gated December promo -> auto-reverts)
  const activeBinanceOffer = getActiveBinanceOnboardingOffer();
  const binX = MARGIN_X + qrCardW + 8;
  drawCardBox(binX, qrY, qrCardW, qrCardH, PALETTE.obsidian, PALETTE.gold);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe(
      activeBinanceOffer.isDecemberPromo
        ? isHi
          ? 'STEP 2  |  BINANCE DECEMBER OFFER (ENDS 31 DEC 2026)'
          : 'STEP 2  |  BINANCE DECEMBER TOURNAMENT (ENDS 31 DEC 2026)'
        : isHi
          ? 'STEP 2  |  BINANCE REFER2EARN USDC BONUS'
          : 'STEP 2  |  BINANCE ACCOUNT & REFER2EARN USDC'
    ),
    binX + 6,
    qrY + 9
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...PALETTE.white);
  doc.text(
    pdfSafe(isHi ? 'Binance Account Kholein & USDC Paayein' : 'Open Binance Account & Claim USDC'),
    binX + 6,
    qrY + 17.5
  );

  // Scannable Vector QR Code for Binance Referral Link
  const binQrX = binX + 6;
  const binQrY = qrY + 23;
  drawVectorQrCode(doc, activeBinanceOffer.url, binQrX, binQrY, qrSize, PALETTE.gold);

  // Right-side info beside Binance QR
  const binInfoX = binQrX + qrSize + 6;
  const binInfoW = qrCardW - qrSize - 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(pdfSafe(`REFERRAL CODE: ${activeBinanceOffer.code}`), binInfoX, binQrY + 6);

  const binBullets = isHi
    ? [
        '1. QR scan karke Binance par Sign Up & KYC complete karein',
        '2. P2P se zero buyer fee par USDT/USDC add karein',
        activeBinanceOffer.isDecemberPromo
          ? '3. December Tournament USDC rewards claim karein'
          : '3. Refer2Earn USDC reward claim karein',
        '4. API banate time Withdrawals hamesha OFF rakhein!',
      ]
    : [
        '1. Register via official link & complete Binance KYC',
        '2. Fund Spot wallet in USDT/USDC with global deep liquidity',
        activeBinanceOffer.isDecemberPromo
          ? '3. Complete first trade to unlock December Tournament USDC rewards'
          : '3. Unlock Refer2Earn USDC rewards for Spot trading tasks',
        '4. Create Trading/Read API key with Withdrawals permanently OFF',
      ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(226, 232, 240);
  let by = binQrY + 13;
  binBullets.forEach((line) => {
    const wrapped = doc.splitTextToSize(pdfSafe(line), binInfoW);
    doc.text(wrapped, binInfoX, by);
    by += wrapped.length * 4.2 + 2.4;
  });

  // Clickable Binance Referral URL Box
  doc.setFillColor(34, 24, 12);
  doc.setDrawColor(...PALETTE.gold);
  doc.setLineWidth(0.35);
  doc.roundedRect(binX + 6, qrY + 76, qrCardW - 12, 31, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.goldText);
  doc.text(
    pdfSafe(`OFFICIAL BINANCE REFERRAL LINK (CODE: ${activeBinanceOffer.code}):`),
    binX + 10,
    qrY + 83
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.1);
  doc.setTextColor(253, 230, 138);
  const binUrlLines = doc.splitTextToSize(activeBinanceOffer.url, qrCardW - 20);
  doc.text(binUrlLines.slice(0, 2), binX + 10, qrY + 89.5);
  doc.link(binX + 6, qrY + 76, qrCardW - 12, 31, { url: activeBinanceOffer.url });

  doc.setFillColor(...PALETTE.gold);
  doc.roundedRect(binX + 10, qrY + 97.5, 68, 7, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(11, 18, 34);
  doc.textWithLink(
    pdfSafe(
      isHi
        ? 'Binance Account Kholein ->'
        : activeBinanceOffer.isDecemberPromo
          ? 'Join December Offer ->'
          : 'Claim Refer2Earn USDC ->'
    ),
    binX + 14,
    qrY + 102.2,
    { url: activeBinanceOffer.url }
  );

  // ============================================================================
  // POST-PASS: STAMP WATERMARK + PAGE NUMBERS ON EVERY SINGLE PAGE
  // ============================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    drawSlideWatermark(doc, GState, darkPages.has(p), meta.label);
    if (p >= 2) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...PALETTE.muted);
      doc.text(`Page ${p} / ${totalPages}`, SLIDE_W - MARGIN_X, SLIDE_H - 4.8, { align: 'right' });
    }
  }

  const arrayBuffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);

  return {
    bytes,
    filename: meta.pdfFilename,
    pageCount: totalPages,
    editionLabel: meta.label,
    appDownloadUrl,
    binanceReferralUrl: BINANCE_REFERRAL_LINK,
    hasWatermark: true,
    hasQrCodes: true,
  };
}

export async function downloadPresentationPdf(
  edition: PresentationLanguage,
  customAppUrl?: string
): Promise<{ filename: string; pageCount: number }> {
  const { bytes, filename, pageCount } = await buildPresentationPdfBytes(edition, customAppUrl);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { filename, pageCount };
}
