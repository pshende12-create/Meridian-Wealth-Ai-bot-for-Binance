export const DEFAULT_PAPER_ACCOUNT_USDT = 10_000;
export const MIN_PAPER_ACCOUNT_USDT = 100;
export const MAX_PAPER_ACCOUNT_USDT = 10_000_000;

export const PAPER_ACCOUNT_PRESETS: readonly number[] = [
  1_000,
  5_000,
  10_000,
  25_000,
  50_000,
  100_000,
  250_000,
  500_000,
  1_000_000,
];

/**
 * Clamps and rounds any user-provided paper account size into safe bounds ($100 – $10,000,000).
 */
export function sanitizePaperAccountSize(
  raw: unknown,
  fallback: number = DEFAULT_PAPER_ACCOUNT_USDT
): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    return fallback;
  }
  const rounded = Math.round(num);
  return Math.min(MAX_PAPER_ACCOUNT_USDT, Math.max(MIN_PAPER_ACCOUNT_USDT, rounded));
}

/**
 * Formats compact account size labels such as $10k, $100k, $1M, $2.5M.
 */
export function formatCompactPaperAccount(amountUsdt: number): string {
  const safe = sanitizePaperAccountSize(amountUsdt);
  if (safe >= 1_000_000) {
    const millions = safe / 1_000_000;
    return Number.isInteger(millions)
      ? `$${millions}M`
      : `$${Number(millions.toFixed(2))}M`;
  }
  if (safe >= 1_000) {
    const thousands = safe / 1_000;
    return Number.isInteger(thousands)
      ? `$${thousands}k`
      : `$${Number(thousands.toFixed(1))}k`;
  }
  return `$${safe.toLocaleString('en-US')}`;
}

export function formatFullPaperAccount(amountUsdt: number): string {
  const safe = sanitizePaperAccountSize(amountUsdt);
  return `$${safe.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export interface PaperAccountAdjustmentResult {
  ok: boolean;
  nextStartingUsdt: number;
  nextFreeBalanceUsdt: number;
  deltaUsdt: number;
  message: string;
}

/**
 * Computes the safe wallet adjustment when the user changes their Paper Account size
 * while optionally holding open positions or closed P&L history.
 * - Preserves all realized P&L and open positions by shifting free balance by exact delta.
 * - Blocks shrinking below currently locked/negative free balance so accounting never breaks.
 */
export function computePaperAccountAdjustment(params: {
  currentStartingUsdt: number;
  currentFreeBalanceUsdt: number;
  targetStartingUsdt: number;
  openPositionsCount: number;
  closedTradesCount: number;
}): PaperAccountAdjustmentResult {
  const currentStart = sanitizePaperAccountSize(params.currentStartingUsdt);
  const nextStart = sanitizePaperAccountSize(params.targetStartingUsdt);
  const currentFree = Number.isFinite(params.currentFreeBalanceUsdt)
    ? params.currentFreeBalanceUsdt
    : currentStart;

  if (nextStart === currentStart) {
    return {
      ok: true,
      nextStartingUsdt: currentStart,
      nextFreeBalanceUsdt: Number(currentFree.toFixed(2)),
      deltaUsdt: 0,
      message: `Paper account is already set to ${formatFullPaperAccount(currentStart)} USDT.`,
    };
  }

  // Fresh account (no open or closed trades): directly set both to the chosen balance
  if (params.openPositionsCount === 0 && params.closedTradesCount === 0) {
    return {
      ok: true,
      nextStartingUsdt: nextStart,
      nextFreeBalanceUsdt: nextStart,
      deltaUsdt: nextStart - currentStart,
      message: `Paper account balance updated to ${formatFullPaperAccount(nextStart)} USDT ($0 real risk).`,
    };
  }

  const delta = nextStart - currentStart;
  const nextFree = Number((currentFree + delta).toFixed(2));

  if (nextFree < 0) {
    return {
      ok: false,
      nextStartingUsdt: currentStart,
      nextFreeBalanceUsdt: Number(currentFree.toFixed(2)),
      deltaUsdt: 0,
      message: `Cannot reduce account to ${formatFullPaperAccount(nextStart)} while funds are deployed in open trades/realized losses. Close positions or click Reset to start fresh at ${formatFullPaperAccount(nextStart)}.`,
    };
  }

  return {
    ok: true,
    nextStartingUsdt: nextStart,
    nextFreeBalanceUsdt: nextFree,
    deltaUsdt: delta,
    message: `Paper account ${delta > 0 ? 'increased' : 'adjusted'} from ${formatFullPaperAccount(currentStart)} to ${formatFullPaperAccount(nextStart)} USDT (${delta > 0 ? '+' : '-'}${formatFullPaperAccount(Math.abs(delta))} free balance). Existing trades & profit history preserved.`,
  };
}
