import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBotPnlForTimeframe,
  buildAllTimeframeGrid,
  buildBotPnlCsv,
  consolidateClosedFuturesTrades,
  escapeSafeCsvCell,
  getBotPnlFileSlug,
  hasVerifiedTradeDirection,
  isNonTradeSettlementRecord,
  isPaperBotKind,
  mergePnlTradeRecords,
  normalizePaperFuturesToPnlRecords,
  normalizePaperSpotToPnlRecords,
  parseBinanceFuturesIncomeToPnlRecords,
  parseBinanceSpotMyTradesToPnlRecords,
  PNL_TIMEFRAMES,
  type BotPnlTradeRecord,
} from './botPnlAnalytics';
import type { BinanceBotClosedTrade, BinanceBotPosition } from './binanceAiBot';
import type { PaperFuturesClosedTrade, PaperFuturesPosition } from './binanceFuturesPaperEngine';

test('PNL_TIMEFRAMES includes all 10 requested windows from 1 Hr through 5 Years and All Time', () => {
  assert.deepEqual(
    PNL_TIMEFRAMES.map((t) => t.id),
    ['1h', '3h', '6h', '12h', '24h', '1w', '1m', '1y', '5y', 'all']
  );
});

test('isPaperBotKind and getBotPnlFileSlug cleanly separate Real vs Paper bots', () => {
  assert.equal(isPaperBotKind('spot'), false);
  assert.equal(isPaperBotKind('futures'), false);
  assert.equal(isPaperBotKind('paper_spot'), true);
  assert.equal(isPaperBotKind('paper_futures'), true);

  assert.equal(getBotPnlFileSlug('spot'), 'real-spot-bot');
  assert.equal(getBotPnlFileSlug('futures'), 'real-futures-scalp');
  assert.equal(getBotPnlFileSlug('paper_spot'), 'paper-spot-bot');
  assert.equal(getBotPnlFileSlug('paper_futures'), 'paper-futures-scalp');
});

test('buildAllTimeframeGrid accurately buckets trades across 1h, 3h, 6h, 12h, 24h, 1w, 1m, 1y, 5y, and all', () => {
  const nowMs = Date.parse('2026-12-09T18:00:00.000Z');
  const HOUR = 60 * 60 * 1000;
  const DAY = 24 * HOUR;

  const makeTrade = (id: string, ageMs: number, netPnlUsdt: number, symbol = 'BTC'): BotPnlTradeRecord => {
    const ts = nowMs - ageMs;
    const iso = new Date(ts).toISOString();
    return {
      id,
      botType: 'futures',
      source: 'binance_exchange',
      symbol,
      pair: `${symbol}/USDT`,
      side: 'LONG',
      status: 'CLOSED',
      orderId: id,
      leverage: 3,
      qty: 0.01,
      entryPrice: 50000,
      exitPrice: 50100,
      orderUsdt: 25,
      grossPnlUsdt: netPnlUsdt + 0.05,
      feeUsdt: 0.05,
      fundingUsdt: 0,
      netPnlUsdt,
      roiPct: (netPnlUsdt / 25) * 100,
      openedAtIso: iso,
      closedAtIso: iso,
      timestampMs: ts,
      note: 'Scalp fill',
    };
  };

  const records: BotPnlTradeRecord[] = [
    makeTrade('t-30m', 0.5 * HOUR, 1.5, 'BTC'),
    makeTrade('t-2h', 2 * HOUR, 2.0, 'ETH'),
    makeTrade('t-5h', 5 * HOUR, -1.0, 'SOL'),
    makeTrade('t-10h', 10 * HOUR, 3.0, 'BNB'),
    makeTrade('t-20h', 20 * HOUR, 1.0, 'XRP'),
    makeTrade('t-4d', 4 * DAY, 5.0, 'BTC'),
    makeTrade('t-20d', 20 * DAY, -2.5, 'DOGE'),
    makeTrade('t-200d', 200 * DAY, 15.0, 'ETH'),
    makeTrade('t-3y', 3 * 365 * DAY, 40.0, 'BTC'),
    makeTrade('t-6y', 6 * 365 * DAY, 100.0, 'SOL'),
  ];

  const grid = buildAllTimeframeGrid(records, nowMs);
  const byId = Object.fromEntries(grid.map((g) => [g.timeframe, g]));

  assert.equal(byId['1h'].trades, 1);
  assert.equal(byId['1h'].netPnlUsdt, 1.5);
  assert.equal(byId['3h'].trades, 2);
  assert.equal(byId['3h'].netPnlUsdt, 3.5);
  assert.equal(byId['6h'].trades, 3);
  assert.equal(byId['6h'].netPnlUsdt, 2.5);
  assert.equal(byId['12h'].trades, 4);
  assert.equal(byId['12h'].netPnlUsdt, 5.5);
  assert.equal(byId['24h'].trades, 5);
  assert.equal(byId['24h'].netPnlUsdt, 6.5);
  assert.equal(byId['1w'].trades, 6);
  assert.equal(byId['1w'].netPnlUsdt, 11.5);
  assert.equal(byId['1m'].trades, 7);
  assert.equal(byId['1m'].netPnlUsdt, 9.0);
  assert.equal(byId['1y'].trades, 8);
  assert.equal(byId['1y'].netPnlUsdt, 24.0);
  assert.equal(byId['5y'].trades, 9);
  assert.equal(byId['5y'].netPnlUsdt, 64.0);
  assert.equal(byId['all'].trades, 10);
  assert.equal(byId['all'].netPnlUsdt, 164.0);
});

test('parseBinanceFuturesIncomeToPnlRecords combines REALIZED_PNL and COMMISSION by tradeId cleanly', () => {
  const rows = [
    { symbol: 'BTCUSDT', incomeType: 'REALIZED_PNL', income: '2.40', time: 1765280000000, tradeId: '991' },
    { symbol: 'BTCUSDT', incomeType: 'COMMISSION', income: '-0.12', time: 1765280000000, tradeId: '991' },
    { symbol: 'ETHUSDT', incomeType: 'FUNDING_FEE', income: '-0.05', time: 1765283600000, tranId: '882' },
  ];
  const parsed = parseBinanceFuturesIncomeToPnlRecords(rows);
  assert.equal(parsed.length, 2);
  const btc = parsed.find((r) => r.symbol === 'BTC');
  assert.ok(btc);
  assert.equal(btc.grossPnlUsdt, 2.4);
  assert.equal(btc.feeUsdt, 0.12);
  assert.equal(btc.netPnlUsdt, 2.28);
});

test('parseBinanceSpotMyTradesToPnlRecords computes accurate FIFO Spot realized P&L after fees', () => {
  const fills = [
    { id: 1, orderId: 101, symbol: 'BNBUSDT', price: '450.00', qty: '0.1', quoteQty: '45.00', commission: '0.045', commissionAsset: 'USDT', time: 1765200000000, isBuyer: true },
    { id: 2, orderId: 102, symbol: 'BNBUSDT', price: '470.00', qty: '0.1', quoteQty: '47.00', commission: '0.047', commissionAsset: 'USDT', time: 1765210000000, isBuyer: false },
  ];
  const parsed = parseBinanceSpotMyTradesToPnlRecords('BNB', fills);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].symbol, 'BNB');
  assert.equal(parsed[0].entryPrice, 450.45);
  assert.equal(parsed[0].exitPrice, 470);
  // Proceeds 47.00 - cost 45.045 = 1.955 gross, minus 0.047 sell fee = 1.908 net
  assert.ok(Math.abs(parsed[0].netPnlUsdt - 1.908) < 0.01);
});

test('normalizePaperSpotToPnlRecords and normalizePaperFuturesToPnlRecords produce isolated paper_sim records', () => {
  const paperSpotClosed: BinanceBotClosedTrade[] = [
    {
      id: 'ps-1',
      symbol: 'BTC',
      pair: 'BTC/USDT',
      side: 'LONG',
      strategyName: 'Trend Breakout + Trailing Lock',
      entryPrice: 50000,
      exitPrice: 51500,
      allocatedUsdt: 500,
      realizedPnlUsdt: 14.0,
      returnPct: 2.8,
      outcome: 'TP2_PROFIT',
      openedAtIso: '2026-12-09T10:00:00.000Z',
      closedAtIso: '2026-12-09T12:00:00.000Z',
      note: 'TP1 + Trail',
    },
  ];
  const paperSpotOpen: BinanceBotPosition[] = [
    {
      id: 'ps-open-1',
      symbol: 'ETH',
      pair: 'ETH/USDT',
      side: 'LONG',
      strategyId: 'MOMENTUM_BREAKOUT',
      strategyName: 'Trend Breakout + Trailing Lock',
      entryPrice: 2000,
      currentPrice: 2040,
      stopLossPrice: 2003,
      initialStopLossPrice: 1960,
      tp1Price: 2080,
      tp2Price: 2150,
      tp3Price: 2220,
      tp1Hit: false,
      breakevenArmed: true,
      allocatedUsdt: 400,
      remainingUsdt: 400,
      riskUsdt: 8,
      rewardToRiskRatio: 3.0,
      realizedPnlUsdt: 0,
      unrealizedPnlUsdt: 8.0,
      openedAtIso: '2026-12-09T15:00:00.000Z',
      lastActionNote: 'BE locked',
    },
  ];
  const psRecs = normalizePaperSpotToPnlRecords(paperSpotClosed, paperSpotOpen);
  assert.equal(psRecs.length, 2);
  assert.equal(psRecs[0].botType, 'paper_spot');
  assert.equal(psRecs[0].source, 'paper_sim');
  assert.equal(psRecs[0].status, 'CLOSED');
  assert.equal(psRecs[1].status, 'OPEN');
  assert.equal(psRecs[1].netPnlUsdt, 8.0);

  const paperFutClosed: PaperFuturesClosedTrade[] = [
    {
      id: 'pf-1',
      pair: 'SOLUSDT',
      symbol: 'SOL',
      direction: 'SHORT',
      leverage: 3,
      marginUsdt: 50,
      notionalUsdt: 150,
      qty: 1.5,
      entryPrice: 100,
      exitPrice: 98.5,
      grossPnlUsdt: 2.25,
      feesUsdt: 0.12,
      netPnlUsdt: 2.13,
      roePct: 4.26,
      exitReason: 'PEAK_TRAIL',
      openedAtIso: '2026-12-09T14:00:00.000Z',
      closedAtIso: '2026-12-09T14:15:00.000Z',
      breakEvenSaved: false,
    },
  ];
  const paperFutOpen: PaperFuturesPosition[] = [
    {
      id: 'pf-open-1',
      pair: 'BTCUSDT',
      symbol: 'BTC',
      direction: 'LONG',
      leverage: 3,
      marginUsdt: 100,
      isolatedMarginUsdt: 100,
      notionalUsdt: 300,
      positionAmt: 0.006,
      entryPrice: 50000,
      markPrice: 50250,
      peakFavorablePrice: 50300,
      breakEvenStopPrice: 50070,
      activeStopLossPrice: 50070,
      activeTakeProfitPrice: 50500,
      targetTpPrice: 50500,
      liquidationPrice: 34000,
      unrealizedPnlUsdt: 1.5,
      roePct: 1.5,
      openFeeUsdt: 0.12,
      breakEvenLocked: true,
      trailingArmed: false,
      partialTp1Taken: false,
      setupScore: 86,
      setupLabel: 'Trend Sniper',
      openedAtIso: '2026-12-09T16:00:00.000Z',
      lastUpdatedIso: '2026-12-09T16:05:00.000Z',
    },
  ];
  const pfRecs = normalizePaperFuturesToPnlRecords(paperFutClosed, paperFutOpen);
  assert.equal(pfRecs.length, 2);
  assert.equal(pfRecs[0].botType, 'paper_futures');
  assert.equal(pfRecs[0].source, 'paper_sim');
  assert.equal(pfRecs[0].side, 'SHORT');
  assert.equal(pfRecs[1].status, 'OPEN');
  assert.equal(pfRecs[1].pair, 'BTC/USDT');
});

test('analyzeBotPnlForTimeframe computes totals, direction & session breakdowns, R:R, streaks, and hold time', () => {
  const nowMs = Date.parse('2026-12-09T18:00:00.000Z');
  const recs: BotPnlTradeRecord[] = [
    {
      id: '1', botType: 'futures', source: 'bot_ledger', symbol: 'BNB', pair: 'BNB/USDT', side: 'LONG',
      status: 'CLOSED', orderId: '1', leverage: 3, qty: 0.1, entryPrice: 450, exitPrice: 470,
      orderUsdt: 45, grossPnlUsdt: 2.0, feeUsdt: 0.09, fundingUsdt: 0, netPnlUsdt: 1.91, roiPct: 4.24,
      openedAtIso: '2026-12-09T09:00:00.000Z', closedAtIso: '2026-12-09T09:30:00.000Z',
      timestampMs: Date.parse('2026-12-09T09:30:00.000Z'), note: 'TP hit',
    },
    {
      id: '2', botType: 'futures', source: 'bot_ledger', symbol: 'SOL', pair: 'SOL/USDT', side: 'SHORT',
      status: 'CLOSED', orderId: '2', leverage: 3, qty: 1, entryPrice: 100, exitPrice: 101,
      orderUsdt: 100, grossPnlUsdt: -1.0, feeUsdt: 0.2, fundingUsdt: 0, netPnlUsdt: -1.2, roiPct: -1.2,
      openedAtIso: '2026-12-09T14:00:00.000Z', closedAtIso: '2026-12-09T14:10:00.000Z',
      timestampMs: Date.parse('2026-12-09T14:10:00.000Z'), note: 'SL hit',
    },
  ];
  const res = analyzeBotPnlForTimeframe({ records: recs, timeframe: '24h', nowMs });
  assert.equal(res.summary.wins, 1);
  assert.equal(res.summary.losses, 1);
  assert.equal(res.summary.winRatePct, 50);
  assert.equal(res.summary.netPnlUsdt, 0.71);
  assert.equal(res.summary.maxDrawdownUsdt, 1.2);
  assert.equal(res.summary.riskRewardRatio, 1.59);
  assert.equal(res.summary.maxWinStreak, 1);
  assert.equal(res.summary.maxLossStreak, 1);
  assert.equal(res.summary.avgHoldMinutes, 20);
  assert.equal(res.summary.bestTradePair, 'BNB/USDT');
  assert.equal(res.summary.worstTradePair, 'SOL/USDT');
  assert.equal(res.filteredTotals.count, 2);
  assert.equal(res.filteredTotals.totalVolumeUsdt, 145);
  assert.equal(res.filteredTotals.totalNetPnlUsdt, 0.71);
  assert.equal(res.directionBreakdown.length, 2);
  assert.equal(res.sessionBreakdown.length, 4);
  assert.equal(res.sessionBreakdown.filter((s) => s.trades > 0).length, 2);
  assert.equal(res.assetBreakdown[0].symbol, 'BNB');
});

test('analyzeBotPnlForTimeframe uses open-trade fallback for Best/Worst & open profit counts when 0 closed trades exist', () => {
  const nowMs = Date.parse('2026-12-09T18:00:00.000Z');
  const openOnly: BotPnlTradeRecord[] = [
    {
      id: 'o1', botType: 'spot', source: 'bot_ledger', symbol: 'BNB', pair: 'BNB/USDT', side: 'BUY',
      status: 'OPEN', orderId: 'o1', leverage: 1, qty: 0.05, entryPrice: 450, exitPrice: 456,
      orderUsdt: 22.5, grossPnlUsdt: 0.3, feeUsdt: 0.02, fundingUsdt: 0, netPnlUsdt: 0.28, roiPct: 1.24,
      openedAtIso: new Date(nowMs - 60000).toISOString(), closedAtIso: null,
      timestampMs: nowMs - 60000, note: 'Open runner',
    },
    {
      id: 'o2', botType: 'spot', source: 'bot_ledger', symbol: 'BTC', pair: 'BTC/USDT', side: 'BUY',
      status: 'OPEN', orderId: 'o2', leverage: 1, qty: 0.001, entryPrice: 50000, exitPrice: 49900,
      orderUsdt: 50, grossPnlUsdt: -0.1, feeUsdt: 0.05, fundingUsdt: 0, netPnlUsdt: -0.15, roiPct: -0.3,
      openedAtIso: new Date(nowMs - 30000).toISOString(), closedAtIso: null,
      timestampMs: nowMs - 30000, note: 'Open pullback',
    },
  ];
  const res = analyzeBotPnlForTimeframe({ records: openOnly, timeframe: '24h', nowMs });
  assert.equal(res.summary.closedTrades, 0);
  assert.equal(res.summary.openTrades, 2);
  assert.equal(res.summary.openInProfitCount, 1);
  assert.equal(res.summary.openInLossCount, 1);
  assert.equal(res.summary.bestWorstIncludesOpen, true);
  assert.equal(res.summary.bestTradeUsdt, 0.28);
  assert.equal(res.summary.bestTradePair, 'BNB/USDT');
  assert.equal(res.summary.worstTradeUsdt, -0.15);
  assert.equal(res.summary.worstTradePair, 'BTC/USDT');
});

test('escapeSafeCsvCell and buildBotPnlCsv neutralize spreadsheet formula injection and include TOTAL row', () => {
  assert.equal(escapeSafeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeSafeCsvCell('+SUM(A1:A2)'), `'+SUM(A1:A2)`);
  assert.equal(escapeSafeCsvCell(-1.25), '-1.25');

  const rec: BotPnlTradeRecord = {
    id: 'csv-1',
    botType: 'paper_spot',
    source: 'paper_sim',
    symbol: 'BTC',
    pair: 'BTC/USDT',
    side: 'LONG',
    status: 'CLOSED',
    orderId: 'csv-1',
    leverage: 1,
    qty: 0.01,
    entryPrice: 50000,
    exitPrice: 50500,
    orderUsdt: 500,
    grossPnlUsdt: 5.5,
    feeUsdt: 0.5,
    fundingUsdt: 0,
    netPnlUsdt: 5.0,
    roiPct: 1.0,
    openedAtIso: '2026-12-09T12:00:00.000Z',
    closedAtIso: '2026-12-09T13:00:00.000Z',
    timestampMs: Date.parse('2026-12-09T13:00:00.000Z'),
    note: 'Paper TP',
  };
  const grid = buildAllTimeframeGrid([rec], Date.parse('2026-12-09T18:00:00.000Z'));
  const analysis = analyzeBotPnlForTimeframe({
    records: [rec],
    timeframe: 'all',
    nowMs: Date.parse('2026-12-09T18:00:00.000Z'),
  });
  const csv = buildBotPnlCsv([rec], analysis.summary, grid, {
    botName: 'Paper Spot Simulator',
    botType: 'paper_spot',
    generatedAtIso: '2026-12-09T18:00:00.000Z',
  });
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /5 Years/);
  assert.match(csv, /All Time/);
  assert.match(csv, /^TOTAL,PAPER_SPOT,,1 trades,/m);
});

test('mergePnlTradeRecords guarantees unique ids when the same spot-ledger trade appears OPEN in archive and CLOSED in live ledger', () => {
  const sameId = 'spot-ledger-binance_live_spot-1797119051158-qkya';
  const archivedOpen: BotPnlTradeRecord = {
    id: sameId,
    botType: 'spot',
    source: 'bot_ledger',
    symbol: 'ETH',
    pair: 'ETH/USDT',
    side: 'BUY',
    status: 'OPEN',
    orderId: '998877',
    leverage: 1,
    qty: 0.01,
    entryPrice: 1500,
    exitPrice: null,
    orderUsdt: 15,
    grossPnlUsdt: 0,
    feeUsdt: 0.015,
    fundingUsdt: 0,
    netPnlUsdt: -0.015,
    roiPct: -0.1,
    openedAtIso: '2026-12-12T10:00:00.000Z',
    closedAtIso: null,
    timestampMs: Date.parse('2026-12-12T10:00:00.000Z'),
    note: 'Opened Spot',
  };
  const liveClosed: BotPnlTradeRecord = {
    ...archivedOpen,
    status: 'CLOSED',
    exitPrice: 1545,
    grossPnlUsdt: 0.45,
    feeUsdt: 0.03,
    netPnlUsdt: 0.42,
    roiPct: 2.8,
    closedAtIso: '2026-12-12T11:30:00.000Z',
    timestampMs: Date.parse('2026-12-12T11:30:00.000Z'),
    note: 'Closed TP',
  };
  const noOrderIdCopy: BotPnlTradeRecord = {
    ...archivedOpen,
    orderId: null,
  };

  const merged = mergePnlTradeRecords([archivedOpen], [liveClosed], [noOrderIdCopy]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, sameId);
  assert.equal(merged[0].status, 'CLOSED');
  assert.equal(merged[0].netPnlUsdt, 0.42);
});

test('excludes entry commission fees & funding from win/loss counts, consolidates partial fills, and keeps net P&L wallet-exact', () => {
  const baseMs = Date.parse('2026-12-23T11:12:50.000Z');
  const incomeRows = [
    // Entry fee split across 3 partial fills when opening TRUMP
    { symbol: 'TRUMPUSDT', incomeType: 'COMMISSION', income: '-0.0236', time: baseMs - 600_000, tradeId: '101' },
    { symbol: 'TRUMPUSDT', incomeType: 'COMMISSION', income: '-0.0127', time: baseMs - 600_000, tradeId: '102' },
    { symbol: 'TRUMPUSDT', incomeType: 'COMMISSION', income: '-0.0012', time: baseMs - 600_000, tradeId: '103' },
    // 1 Stop-Loss exit split across 3 partial fills at exact same second
    { symbol: 'TRUMPUSDT', incomeType: 'REALIZED_PNL', income: '-0.20', time: baseMs, tradeId: '201' },
    { symbol: 'TRUMPUSDT', incomeType: 'COMMISSION', income: '-0.01', time: baseMs, tradeId: '201' },
    { symbol: 'TRUMPUSDT', incomeType: 'REALIZED_PNL', income: '-0.30', time: baseMs, tradeId: '202' },
    { symbol: 'TRUMPUSDT', incomeType: 'COMMISSION', income: '-0.015', time: baseMs, tradeId: '202' },
    // 1 Winning OP trade
    { symbol: 'OPUSDT', incomeType: 'REALIZED_PNL', income: '0.7147', time: baseMs + 60_000, tradeId: '301' },
    { symbol: 'OPUSDT', incomeType: 'COMMISSION', income: '-0.0153', time: baseMs + 60_000, tradeId: '301' },
    // Funding fee settlement
    { symbol: 'DOTUSDT', incomeType: 'FUNDING_FEE', income: '-0.0030', time: baseMs + 120_000, tranId: '999' },
  ];

  const parsed = parseBinanceFuturesIncomeToPnlRecords(incomeRows);
  assert.equal(parsed.filter(isNonTradeSettlementRecord).length, 2); // 1 grouped entry fee + 1 funding
  const consolidated = consolidateClosedFuturesTrades(parsed);
  assert.equal(consolidated.length, 2); // 1 TRUMP loss + 1 OP win
  assert.equal(hasVerifiedTradeDirection(consolidated[0]), false);

  const analysis = analyzeBotPnlForTimeframe({
    records: parsed,
    timeframe: '24h',
    nowMs: baseMs + 300_000,
  });
  assert.equal(analysis.summary.closedTrades, 2);
  assert.equal(analysis.summary.wins, 1);
  assert.equal(analysis.summary.losses, 1);
  assert.equal(analysis.summary.winRatePct, 50);
  // Wallet-exact Net P&L = -0.0375 (entry fee) - 0.525 (TRUMP) + 0.6994 (OP) - 0.0030 (funding) = +0.1339 -> 0.13
  assert.equal(analysis.summary.netPnlUsdt, 0.13);
  assert.equal(analysis.directionBreakdown.length, 0); // unverified directions do NOT skew 100% LONG / 0% SHORT

  // Legacy un-grouped archive rows with old 'realized fill' note also consolidate cleanly
  const legacyPartial: BotPnlTradeRecord[] = [
    {
      id: 'bin-fut-trade-TRUMPUSDT-1', botType: 'futures', source: 'binance_exchange', symbol: 'TRUMP', pair: 'TRUMP/USDT',
      side: 'SHORT', status: 'CLOSED', orderId: '1', leverage: 3, qty: 0, entryPrice: 0, exitPrice: null, orderUsdt: 0,
      grossPnlUsdt: -0.2, feeUsdt: 0.01, fundingUsdt: 0, netPnlUsdt: -0.21, roiPct: 0,
      openedAtIso: new Date(baseMs).toISOString(), closedAtIso: new Date(baseMs).toISOString(),
      timestampMs: baseMs, note: 'Binance Futures realized fill #1',
    },
    {
      id: 'bin-fut-trade-TRUMPUSDT-2', botType: 'futures', source: 'binance_exchange', symbol: 'TRUMP', pair: 'TRUMP/USDT',
      side: 'SHORT', status: 'CLOSED', orderId: '2', leverage: 3, qty: 0, entryPrice: 0, exitPrice: null, orderUsdt: 0,
      grossPnlUsdt: -0.3, feeUsdt: 0.015, fundingUsdt: 0, netPnlUsdt: -0.315, roiPct: 0,
      openedAtIso: new Date(baseMs).toISOString(), closedAtIso: new Date(baseMs).toISOString(),
      timestampMs: baseMs, note: 'Binance Futures realized fill #2',
    },
    {
      id: 'bin-fut-trade-DOTUSDT-3', botType: 'futures', source: 'binance_exchange', symbol: 'DOT', pair: 'DOT/USDT',
      side: 'LONG', status: 'CLOSED', orderId: '3', leverage: 3, qty: 0, entryPrice: 0, exitPrice: null, orderUsdt: 0,
      grossPnlUsdt: 0, feeUsdt: 0.0374, fundingUsdt: 0, netPnlUsdt: -0.0374, roiPct: 0,
      openedAtIso: new Date(baseMs).toISOString(), closedAtIso: new Date(baseMs).toISOString(),
      timestampMs: baseMs, note: 'Binance Futures realized fill #3',
    },
  ];
  const legacyConsolidated = consolidateClosedFuturesTrades(legacyPartial);
  assert.equal(legacyConsolidated.length, 1);
  assert.equal(legacyConsolidated[0].netPnlUsdt, -0.525);
});


