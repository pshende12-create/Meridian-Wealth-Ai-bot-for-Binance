import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyExternalLink,
  isReferralAccountLink,
  shouldOpenInDefaultBrowser,
} from './linkRouting';
import { BINANCE_REFERRAL_CODE, BINANCE_REFERRAL_LINK } from './referral';

test('referral and open-account links route to the user default browser', () => {
  assert.equal(BINANCE_REFERRAL_CODE, 'GRO_28502_B1NQZ');
  assert.equal(
    BINANCE_REFERRAL_LINK,
    'https://www.binance.com/referral/earn-together/refer2earn-usdc/claim?hl=en-IN&ref=GRO_28502_B1NQZ&utm_source=referral_entrance'
  );
  assert.equal(isReferralAccountLink(BINANCE_REFERRAL_LINK), true);
  assert.equal(shouldOpenInDefaultBrowser(BINANCE_REFERRAL_LINK), true);
  assert.equal(classifyExternalLink(BINANCE_REFERRAL_LINK), 'default_browser');

  const registerUrl = `https://accounts.binance.com/register?ref=${BINANCE_REFERRAL_CODE}`;
  assert.equal(shouldOpenInDefaultBrowser(registerUrl), true);
  assert.equal(classifyExternalLink(registerUrl), 'default_browser');

  const mysteryBoxUrl = 'https://www.binance.com/en/activity/referral/offers/claim?ref=ABC123';
  assert.equal(shouldOpenInDefaultBrowser(mysteryBoxUrl), true);
});

test('verified market data and research source links stay inside the app', () => {
  const sourceUrls = [
    'https://www.coingecko.com/en/coins/bitcoin',
    'https://www.nseindia.com/get-quotes/equity?symbol=RELIANCE',
    'https://finance.yahoo.com/quote/NVDA',
    'https://www.google.com/finance/quote/RELIANCE:NSE',
    'https://fred.stlouisfed.org',
    'https://www.sec.gov/edgar/searchedgar/companysearch',
    'https://www.sebi.gov.in/',
    'https://www.binance.com/en/trade/BTC_USDT',
    'https://www.reuters.com/markets/us/',
  ];

  for (const url of sourceUrls) {
    assert.equal(
      isReferralAccountLink(url),
      false,
      `Expected source URL not to be classified as referral: ${url}`
    );
    assert.equal(
      shouldOpenInDefaultBrowser(url),
      false,
      `Expected source URL to open in-app: ${url}`
    );
    assert.equal(classifyExternalLink(url), 'in_app');
  }
});

test('explicit data-external-browser attribute overrides default classification cleanly', () => {
  assert.equal(
    shouldOpenInDefaultBrowser('https://partner.example.com/open-account', 'true'),
    true
  );
  assert.equal(classifyExternalLink('https://partner.example.com/open-account', 'true'), 'default_browser');

  assert.equal(shouldOpenInDefaultBrowser(BINANCE_REFERRAL_LINK, 'false'), false);
  assert.equal(classifyExternalLink(BINANCE_REFERRAL_LINK, 'false'), 'in_app');
});

test('non-http(s), internal app://, and unsafe javascript: schemes are safely ignored', () => {
  const ignoredUrls = [
    '',
    'javascript:alert(1)',
    'mailto:support@example.com',
    'app://data-sources',
    '/relative/path',
    'not-a-valid-url',
  ];

  for (const url of ignoredUrls) {
    assert.equal(isReferralAccountLink(url), false);
    assert.equal(shouldOpenInDefaultBrowser(url, 'true'), false);
    assert.equal(classifyExternalLink(url), 'ignore');
  }
});
