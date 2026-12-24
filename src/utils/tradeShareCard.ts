import type { BotPnlTradeRecord } from './botPnlAnalytics.ts';

export interface Consolidated24hShareData {
  netPnl24hUsdt: number;
  wins24h: number;
  totalClosed24h: number;
  winRatePct: number;
  topTrades: BotPnlTradeRecord[];
}

export const PAPER_SHARE_DISCLAIMER = 'Simulated Paper Result ($0 real money)';
export const REAL_SHARE_DISCLAIMER = 'Historical Execution — Crypto trading involves risk';

export function formatSignedUsd(value: number): string {
  if (!Number.isFinite(value)) return '$0.00';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatSignedPct(value: number): string {
  if (!Number.isFinite(value)) return '0.00%';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

export function formatSharePrice(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) return '—';
  if (value < 1) return `$${value.toFixed(4)}`;
  if (value < 100) return `$${value.toFixed(2)}`;
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function getShareDisclaimer(isPaper: boolean): string {
  return isPaper ? PAPER_SHARE_DISCLAIMER : REAL_SHARE_DISCLAIMER;
}

export function getShareModeBadge(isPaper: boolean): string {
  return isPaper ? 'SIMULATED PAPER' : 'REAL EXECUTION';
}

/**
 * Selects top closed winning trades sorted descending by net realized profit (USDT).
 * Open, test, breakeven, and losing trades are strictly excluded.
 */
export function selectTopWinningTrades(
  records: readonly BotPnlTradeRecord[],
  maxCount = 5
): BotPnlTradeRecord[] {
  const safeMax = Number.isFinite(maxCount) ? Math.max(0, Math.floor(maxCount)) : 5;
  if (safeMax === 0) return [];
  return records
    .filter(
      (r) =>
        r.status === 'CLOSED' &&
        Number.isFinite(r.netPnlUsdt) &&
        r.netPnlUsdt > 0
    )
    .slice()
    .sort((a, b) => b.netPnlUsdt - a.netPnlUsdt)
    .slice(0, safeMax);
}

/**
 * Sums the realized net profit of a list of trades safely.
 */
export function sumTradesNetPnl(trades: readonly BotPnlTradeRecord[]): number {
  return trades.reduce((acc, t) => acc + (Number.isFinite(t.netPnlUsdt) ? t.netPnlUsdt : 0), 0);
}

export function buildIndividualTradeShareText(
  record: BotPnlTradeRecord,
  botName: string,
  isPaper: boolean
): string {
  const badge = getShareModeBadge(isPaper);
  const disclaimer = getShareDisclaimer(isPaper);
  const leverageText = record.leverage > 1 ? `${record.leverage}x` : '1x Spot';
  const entryText = formatSharePrice(record.entryPrice);
  const exitText = formatSharePrice(record.exitPrice);
  const lines = [
    `${badge} · ${botName}`,
    `${record.pair} (${record.side} · ${leverageText})`,
    `Net Profit: ${formatSignedUsd(record.netPnlUsdt)} (${formatSignedPct(record.roiPct)} ROI)`,
    `Entry → Exit: ${entryText} → ${exitText}`,
    '',
    disclaimer,
  ];
  return lines.join('\n');
}

export function buildConsolidated24hShareText(params: {
  botName: string;
  isPaper: boolean;
  netPnl24hUsdt: number;
  wins24h: number;
  totalClosed24h: number;
  winRatePct: number;
  topTrades: readonly BotPnlTradeRecord[];
}): string {
  const badge = getShareModeBadge(params.isPaper);
  const disclaimer = getShareDisclaimer(params.isPaper);
  const topTrades = selectTopWinningTrades(params.topTrades, 5);
  const lines = [
    `${badge} · 24H PROFIT SUMMARY`,
    `${params.botName}`,
    `24h Net P&L: ${formatSignedUsd(params.netPnl24hUsdt)}`,
    `Closed Trades: ${params.totalClosed24h} | Wins: ${params.wins24h} (${params.winRatePct.toFixed(1)}% Win Rate)`,
  ];

  if (topTrades.length > 0) {
    lines.push('');
    lines.push(`Top ${topTrades.length} Winning Trade${topTrades.length === 1 ? '' : 's'}:`);
    topTrades.forEach((t, idx) => {
      const lev = t.leverage > 1 ? `${t.leverage}x` : 'Spot';
      lines.push(
        `${idx + 1}. ${t.pair} (${t.side} · ${lev}): ${formatSignedUsd(t.netPnlUsdt)} (${formatSignedPct(t.roiPct)})`
      );
    });
  } else {
    lines.push('');
    lines.push('No closed winning trades in the last 24 hours.');
  }

  lines.push('');
  lines.push(disclaimer);
  return lines.join('\n');
}
