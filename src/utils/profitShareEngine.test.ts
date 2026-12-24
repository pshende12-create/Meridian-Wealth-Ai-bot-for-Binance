import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCumulativeProfitSeries,
  buildProfitShareMessages,
  buildSocialShareUrls,
  buildTradePathSeries,
  computeTradePriceMovePct,
  extractAllShareableProfits,
  extractLatestShareableProfit,
  filterShareableProfitsByScope,
  formatSharePrice,
  formatTradeDurationCompact,
  shouldAutoOpenProfitForSection,
  shouldAutoOpenProfitPopup,
} from './profitShareEngine';
import { sanitizePaperSnapshotPayload } from './botTelemetrySync';
import type { BotPnlTradeRecord } from './botPnlAnalytics';

function makeRecord(overrides: Partial<BotPnlTradeRecord> = {}): BotPnlTradeRecord {
  return {
    id: 'rec-1',
    botType: 'paper_futures',
    source: 'paper_sim',
    symbol: 'SOL',
    pair: 'SOL/USDT',
    side: 'SHORT',
    status: 'CLOSED',
    orderId: 'ord-1',
    leverage: 3,
    qty: 2.5,
    entryPrice: 59.885,
    exitPrice: 57.9,
    orderUsdt: 50,
    grossPnlUsdt: 4.972,
    feeUsdt: 0.088,
    fundingUsdt: 0,
    netPnlUsdt: 4.884,
    roiPct: 9.77,
    openedAtIso: '2026-12-12T15:37:00.000Z',
    closedAtIso: '2026-12-12T15:41:32.000Z',
    timestampMs: Date.parse('2026-12-12T15:41:32.000Z'),
    note: 'Peak Trail / Quick TP Booked Profit',
    ...overrides,
  };
}

test('extractLatestShareableProfit strictly ignores losses, zero-pnl trades, and open trades', () => {
  const onlyBad = extractLatestShareableProfit({
    extraRecords: [
      makeRecord({ id: 'loss-1', netPnlUsdt: -1.45, roiPct: -2.9 }),
      makeRecord({ id: 'zero-1', netPnlUsdt: 0, roiPct: 0 }),
      makeRecord({ id: 'open-1', status: 'OPEN', netPnlUsdt: 55.2 }),
    ],
  });
  assert.equal(onlyBad, null);
});

test('extractLatestShareableProfit selects the newest closed profitable trade across Real and Paper bots', () => {
  const olderWin = makeRecord({
    id: 'win-old',
    pair: 'BTC/USDT',
    symbol: 'BTC',
    netPnlUsdt: 12.4,
    timestampMs: Date.parse('2026-12-12T10:00:00.000Z'),
    closedAtIso: '2026-12-12T10:00:00.000Z',
  });
  const latestLoss = makeRecord({
    id: 'loss-newest',
    pair: 'ETH/USDT',
    netPnlUsdt: -3.2,
    timestampMs: Date.parse('2026-12-12T16:00:00.000Z'),
    closedAtIso: '2026-12-12T16:00:00.000Z',
  });
  const newestWin = makeRecord({
    id: 'win-newest',
    botType: 'futures',
    pair: 'SOL/USDT',
    symbol: 'SOL',
    netPnlUsdt: 4.884,
    timestampMs: Date.parse('2026-12-12T15:41:32.000Z'),
    closedAtIso: '2026-12-12T15:41:32.000Z',
  });

  const picked = extractLatestShareableProfit({
    extraRecords: [olderWin, latestLoss, newestWin],
  });
  assert.ok(picked);
  assert.equal(picked.id, 'win-newest');
  assert.equal(picked.isRealMoney, true);
  assert.equal(picked.durationLabel, '4m 32s');
});

test('shouldAutoOpenProfitPopup only opens once per unseen profitable trade id', () => {
  const win = extractLatestShareableProfit({ extraRecords: [makeRecord({ id: 'win-42' })] });
  assert.ok(win);
  assert.equal(shouldAutoOpenProfitPopup(win, []), true);
  assert.equal(shouldAutoOpenProfitPopup(win, ['win-42']), false);
  assert.equal(shouldAutoOpenProfitPopup(null, []), false);
});

test('buildProfitShareMessages includes profit stats, paper-first verification, real bot, gems/entry study, and app link', () => {
  const win = extractLatestShareableProfit({ extraRecords: [makeRecord()] });
  assert.ok(win);
  const copy = buildProfitShareMessages(win, 'https://example-smart-invest.run.app/bot');
  assert.equal(copy.appUrl, 'https://example-smart-invest.run.app');
  assert.match(copy.hinglishCaption, /\+\$4\.88/);
  assert.match(copy.hinglishCaption, /Paper Trading Bot/i);
  assert.match(copy.hinglishCaption, /Real Auto-Bot/i);
  assert.match(copy.hinglishCaption, /Gems/i);
  assert.match(copy.hinglishCaption, /https:\/\/example-smart-invest\.run\.app/);
  assert.match(copy.englishCaption, /FREE \$10,000 Paper Trading Bot/i);
  assert.match(copy.englishCaption, /https:\/\/example-smart-invest\.run\.app/);

  const urls = buildSocialShareUrls(copy.hinglishCaption, copy.appUrl);
  assert.ok(urls.whatsappUrl.startsWith('https://wa.me/?text='));
  assert.ok(urls.telegramUrl.startsWith('https://t.me/share/url?'));
  assert.ok(urls.xUrl.startsWith('https://twitter.com/intent/tweet?text='));
});

test('formatTradeDurationCompact formats seconds, minutes, hours cleanly', () => {
  assert.equal(
    formatTradeDurationCompact('2026-12-12T15:37:00.000Z', '2026-12-12T15:41:32.000Z'),
    '4m 32s'
  );
  assert.equal(
    formatTradeDurationCompact('2026-12-12T15:00:00.000Z', '2026-12-12T16:15:00.000Z'),
    '1h 15m'
  );
  assert.equal(formatTradeDurationCompact(null, null), 'Auto-Booked');
});

test('sub-penny token prices stay distinct through telemetry sync and share formatting', () => {
  const sanitized = sanitizePaperSnapshotPayload({
    botType: 'paper_futures',
    records: [
      makeRecord({
        id: 'not-win',
        symbol: 'NOT',
        pair: 'NOT/USDT',
        side: 'LONG',
        entryPrice: 0.0002881,
        exitPrice: 0.00029686,
        netPnlUsdt: 2.458,
        roiPct: 8.94,
      }),
    ],
    openPositions: [
      {
        pair: 'NOT/USDT',
        symbol: 'NOT',
        direction: 'LONG',
        entryPrice: 0.0002881,
        markPrice: 0.00029686,
        unrealizedPnlUsdt: 2.46,
        roePct: 8.94,
        leverage: 3,
      },
    ],
  });
  assert.ok(sanitized);
  assert.equal(sanitized.records[0].entryPrice, 0.0002881);
  assert.equal(sanitized.records[0].exitPrice, 0.00029686);
  assert.equal(sanitized.openPositions[0].entryPrice, 0.0002881);
  assert.equal(sanitized.openPositions[0].markPrice, 0.00029686);
  assert.notEqual(
    formatSharePrice(sanitized.records[0].entryPrice),
    formatSharePrice(sanitized.records[0].exitPrice)
  );
  assert.equal(formatSharePrice(0.0002881), '$0.0002881');
  assert.equal(formatSharePrice(0.00029686), '$0.0002969');
});

test('computeTradePriceMovePct calculates favorable directional move for LONG and SHORT', () => {
  assert.equal(computeTradePriceMovePct(0.00936, 0.0092, 'SHORT'), 1.71);
  assert.equal(computeTradePriceMovePct(100, 104.5, 'LONG'), 4.5);
  assert.equal(computeTradePriceMovePct(0, 10, 'LONG'), null);
});

test('Real and Paper profit popups stay strictly separated by active section', () => {
  const profits = extractAllShareableProfits({
    extraRecords: [
      makeRecord({ id: 'real-1', botType: 'futures', source: 'binance_exchange', netPnlUsdt: 15 }),
      makeRecord({ id: 'paper-1', botType: 'paper_futures', source: 'paper_sim', netPnlUsdt: 32.94 }),
    ],
  });
  const realWin = filterShareableProfitsByScope(profits, 'real')[0] ?? null;
  const paperWin = filterShareableProfitsByScope(profits, 'paper')[0] ?? null;
  assert.equal(realWin?.id, 'real-1');
  assert.equal(paperWin?.id, 'paper-1');

  assert.equal(shouldAutoOpenProfitForSection('real', realWin, []), true);
  assert.equal(shouldAutoOpenProfitForSection('real', paperWin, []), false);
  assert.equal(shouldAutoOpenProfitForSection('paper', paperWin, []), true);
  assert.equal(shouldAutoOpenProfitForSection('paper', realWin, []), false);
  assert.equal(shouldAutoOpenProfitForSection('other', realWin, []), true);
  assert.equal(shouldAutoOpenProfitForSection('other', paperWin, []), true);
});

test('buildTradePathSeries uses live klines when present and honest Entry->Exit fallback otherwise', () => {
  const win = extractLatestShareableProfit({
    extraRecords: [makeRecord({ id: 'goat-1', symbol: 'GOAT', pair: 'GOAT/USDT', side: 'SHORT', entryPrice: 0.00936, exitPrice: 0.0092, netPnlUsdt: 32.94 })],
  });
  assert.ok(win);

  const fallback = buildTradePathSeries(win, []);
  assert.equal(fallback.source, 'entry_exit_span');
  assert.equal(fallback.points.length, 2);
  assert.equal(fallback.movePct, 1.71);

  const withKlines = buildTradePathSeries(
    win,
    [
      { t: 1000, o: 0.00936, h: 0.0094, l: 0.00933, c: 0.00936 },
      { t: 2000, o: 0.00935, h: 0.00935, l: 0.00928, c: 0.00929 },
      { t: 3000, o: 0.00929, h: 0.0093, l: 0.00919, c: 0.0092 },
    ],
    '5m'
  );
  assert.equal(withKlines.source, 'live_klines');
  assert.equal(withKlines.points.length, 3);
  assert.equal(withKlines.points[0].price, 0.00936);
  assert.equal(withKlines.points[2].price, 0.0092);
});

test('buildCumulativeProfitSeries scopes Real vs Paper records and tracks win rate & focus trade', () => {
  const records: BotPnlTradeRecord[] = [
    makeRecord({ id: 'p1', botType: 'paper_futures', netPnlUsdt: 10, timestampMs: 1000, closedAtIso: '2026-12-20T01:00:00Z' }),
    makeRecord({ id: 'p2', botType: 'paper_futures', netPnlUsdt: -4, timestampMs: 2000, closedAtIso: '2026-12-20T02:00:00Z' }),
    makeRecord({ id: 'p3', botType: 'paper_futures', netPnlUsdt: 24, timestampMs: 3000, closedAtIso: '2026-12-20T03:00:00Z' }),
    makeRecord({ id: 'r1', botType: 'futures', source: 'binance_exchange', netPnlUsdt: 50, timestampMs: 4000, closedAtIso: '2026-12-20T04:00:00Z' }),
  ];

  const paperCurve = buildCumulativeProfitSeries(records, 'paper', 'p3');
  assert.equal(paperCurve.totalTrades, 3);
  assert.equal(paperCurve.wins, 2);
  assert.equal(paperCurve.losses, 1);
  assert.equal(paperCurve.totalNetPnlUsdt, 30);
  assert.equal(paperCurve.winRatePct, 66.7);
  assert.equal(paperCurve.points[2].isFocus, true);

  const realCurve = buildCumulativeProfitSeries(records, 'real', 'r1');
  assert.equal(realCurve.totalTrades, 1);
  assert.equal(realCurve.totalNetPnlUsdt, 50);
  assert.equal(realCurve.winRatePct, 100);
});

test('buildProfitShareMessages includes entry price, exit price, move %, and exit reason', () => {
  const win = extractLatestShareableProfit({
    extraRecords: [makeRecord({ pair: 'GOAT/USDT', side: 'SHORT', entryPrice: 0.00936, exitPrice: 0.0092, note: 'Peak Trail TP Locked' })],
  });
  assert.ok(win);
  const copy = buildProfitShareMessages(win, 'https://example-smart-invest.run.app');
  assert.match(copy.englishCaption, /Entry: \$0\.009360/);
  assert.match(copy.englishCaption, /Exit: \$0\.009200/);
  assert.match(copy.englishCaption, /\+1\.71% move/);
  assert.match(copy.englishCaption, /Exit Reason: Peak Trail TP Locked/);
  assert.match(copy.hinglishCaption, /Exit Reason: Peak Trail TP Locked/);
});

