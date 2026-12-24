import test from 'node:test';
import assert from 'node:assert/strict';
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
  buildPrintablePresentationHtml,
  filterExpertQa,
  filterNormalUserQa,
  getGemTotalMaxPoints,
} from './presentationDeck.ts';
import { buildPresentationPdfBytes } from './presentationPdfGenerator.ts';
import {
  APP_SHARED_DOWNLOAD_URL,
  BINANCE_REFERRAL_CODE,
  BINANCE_REFERRAL_LINK,
} from './referral.ts';

test('Gem scoring factors sum to exactly 100 points and match 6-factor model', () => {
  assert.equal(GEM_SCORING_FACTORS.length, 6);
  assert.equal(getGemTotalMaxPoints(), 100);
});

test('Presentation deck includes all 10 complete platform slides, 8 app modules, and 6 safety shields', () => {
  assert.equal(PRESENTATION_SLIDES.length, 10);
  assert.equal(APP_SPECIALTY_MODULES.length, 8);
  assert.equal(MARKET_AND_VALIDATION_SPECIALTIES.length, 6);
  assert.equal(TREASURY_SECURITY_ITEMS.length, 3);
  assert.equal(SAFETY_SHIELDS.length, 6);
  assert.ok(PRESENTATION_SLIDES.some((s) => s.id === 'platform-blueprint'));
  assert.ok(PRESENTATION_SLIDES.some((s) => s.id === 'gem-selection'));
  assert.ok(PRESENTATION_SLIDES.some((s) => s.id === 'lower-circuit'));
  assert.ok(PRESENTATION_SLIDES.some((s) => s.id === 'markets-advisor'));
  assert.ok(PRESENTATION_SLIDES.some((s) => s.id === 'treasury-security'));
  assert.ok(PRESENTATION_SLIDES.some((s) => s.id === 'expert-qa'));
});

test('filterExpertQa and filterNormalUserQa filter cleanly for Pro and Normal editions', () => {
  assert.equal(EXPERT_PROBABILITY_QA.length, 10);
  assert.equal(NORMAL_USER_HINGLISH_QA.length, 8);

  const probOnly = filterExpertQa(EXPERT_PROBABILITY_QA, 'probability');
  assert.ok(probOnly.length >= 3);
  assert.ok(probOnly.every((q) => q.category === 'probability'));

  const riskOnly = filterExpertQa(EXPERT_PROBABILITY_QA, 'risk');
  assert.ok(riskOnly.length >= 3);
  assert.ok(riskOnly.every((q) => q.category === 'risk'));

  const blackSwan = filterExpertQa(EXPERT_PROBABILITY_QA, 'all', 'Black Swan');
  assert.equal(blackSwan.length, 1);
  assert.equal(blackSwan[0].id, 'qa-black-swan');

  const feeSearch = filterExpertQa(EXPERT_PROBABILITY_QA, 'execution', '0.20%');
  assert.equal(feeSearch.length, 1);
  assert.equal(feeSearch[0].id, 'qa-fees-slippage');

  const normalSafety = filterNormalUserQa(NORMAL_USER_HINGLISH_QA, 'Non-Custodial');
  assert.equal(normalSafety.length, 1);
  assert.equal(normalSafety[0].id, 'nu-safety');
});

test('buildPrintablePresentationHtml outputs distinct Pro English and Normal Hinglish HTML', () => {
  const hiHtml = buildPrintablePresentationHtml('hinglish');
  const enHtml = buildPrintablePresentationHtml('en');

  assert.match(hiHtml, /<!DOCTYPE html>/);
  assert.match(hiHtml, /Normal Users/i);
  assert.match(hiHtml, /Gems Kaise Select Hote Hain/i);
  assert.match(hiHtml, /Paper Bot/i);

  assert.match(enHtml, /PRO \/ INSTITUTIONAL EDITION/i);
  assert.match(enHtml, /6-Factor Gem Selection Model/i);
  assert.match(enHtml, /Black Swan/i);
});

test('buildPresentationPdfBytes generates valid watermarked multi-slide PDFs with QR codes & links for both editions', async () => {
  const proPdf = await buildPresentationPdfBytes('en');
  const normalPdf = await buildPresentationPdfBytes('hinglish');

  assert.equal(proPdf.filename, PRESENTATION_EDITIONS.en.pdfFilename);
  assert.equal(normalPdf.filename, PRESENTATION_EDITIONS.hinglish.pdfFilename);
  assert.notEqual(proPdf.filename, normalPdf.filename);

  assert.equal(proPdf.hasWatermark, true);
  assert.equal(proPdf.hasQrCodes, true);
  assert.equal(proPdf.appDownloadUrl, APP_SHARED_DOWNLOAD_URL);
  assert.equal(proPdf.binanceReferralUrl, BINANCE_REFERRAL_LINK);

  assert.equal(normalPdf.hasWatermark, true);
  assert.equal(normalPdf.hasQrCodes, true);
  assert.equal(normalPdf.appDownloadUrl, APP_SHARED_DOWNLOAD_URL);
  assert.equal(normalPdf.binanceReferralUrl, BINANCE_REFERRAL_LINK);

  // Verify real PDF magic header (%PDF-1.) and multi-slide page counts
  const proHeader = new TextDecoder().decode(proPdf.bytes.slice(0, 8));
  const normalHeader = new TextDecoder().decode(normalPdf.bytes.slice(0, 8));
  assert.match(proHeader, /^%PDF-1\./);
  assert.match(normalHeader, /^%PDF-1\./);

  assert.ok(proPdf.pageCount >= 12, `Expected >= 12 Pro slides, got ${proPdf.pageCount}`);
  assert.ok(normalPdf.pageCount >= 11, `Expected >= 11 Normal slides, got ${normalPdf.pageCount}`);
  assert.ok(proPdf.bytes.byteLength > 25_000, 'Pro PDF should contain rich vector slides & QR codes');
  assert.ok(normalPdf.bytes.byteLength > 25_000, 'Normal Hinglish PDF should contain rich vector slides & QR codes');

  // Verify embedded clickable URI annotations exist in the PDF stream
  const proRaw = new TextDecoder('latin1').decode(proPdf.bytes);
  assert.ok(proRaw.includes(APP_SHARED_DOWNLOAD_URL), 'Pro PDF must embed App download link URI');
  assert.ok(proRaw.includes(BINANCE_REFERRAL_CODE), 'Pro PDF must embed Binance referral code');
  const normalRaw = new TextDecoder('latin1').decode(normalPdf.bytes);
  assert.ok(normalRaw.includes(APP_SHARED_DOWNLOAD_URL), 'Hinglish PDF must embed App download link URI');
  assert.ok(normalRaw.includes(BINANCE_REFERRAL_CODE), 'Hinglish PDF must embed Binance referral code');
});
