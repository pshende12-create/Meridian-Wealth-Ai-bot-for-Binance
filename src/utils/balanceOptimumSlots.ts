export type MaxPositionsMode = 'auto' | 'manual';

export interface OptimumSpotSlotsInput {
  totalEquityUsdt: number;
  freeUsdt: number;
  orderUsdt: number;
  reserveVaultPct?: number;
  safeReentryEnabled?: boolean;
  disableStopLossHoldMode?: boolean;
  isPaper?: boolean;
}

export interface OptimumSlotsResult {
  effectiveMaxPositions: number;
  rawCapitalSlots: number;
  deployableUsdt: number;
  reservedUsdt: number;
  tierCap: number;
  maxHardCap: number;
  balanceBasisUsdt: number;
  tierLabel: string;
  reason: string;
}

export interface OptimumFuturesSlotsInput {
  walletBalanceUsdt: number;
  freeMarginUsdt?: number;
  marginPerTradeUsdt: number;
  leverage?: number;
  isPaper?: boolean;
}

/**
 * Computes the optimum number of concurrent Spot positions strictly from live USDT balance,
 * reserving the Safety Vault % and DCA headroom so win-rate and profit % never get choked.
 */
export function computeOptimumSpotMaxPositions(
  input: OptimumSpotSlotsInput
): OptimumSlotsResult {
  const isPaper = Boolean(input.isPaper);
  const maxHardCap = isPaper ? 6 : 5;
  const totalEquity = Math.max(0, Number(input.totalEquityUsdt) || 0);
  const freeUsdt = Math.max(0, Number(input.freeUsdt) || 0);
  const balanceBasisUsdt = Math.max(totalEquity, freeUsdt);
  const orderUsdt = Math.max(10, Number(input.orderUsdt) || 10);
  const reserveVaultPct = Math.min(80, Math.max(30, Number(input.reserveVaultPct ?? 30) || 30));

  const reservedUsdt = Number(((balanceBasisUsdt * reserveVaultPct) / 100).toFixed(2));
  const deployableUsdt = Number(Math.max(0, balanceBasisUsdt - reservedUsdt).toFixed(2));

  // Keep DCA reserve per active Spot slot so red dips can recover to green profit faster
  const dcaMultiplier = input.safeReentryEnabled
    ? input.disableStopLossHoldMode !== false
      ? 2.0
      : 1.5
    : 1.15;
  const slotBudget = Math.max(10, orderUsdt * dcaMultiplier);
  const rawCapitalSlots = deployableUsdt >= 10 ? Math.max(1, Math.floor(deployableUsdt / slotBudget)) : 1;

  let tierCap = 1;
  let tierLabel = 'Starter Spot (<$60 deployable)';
  if (isPaper) {
    if (deployableUsdt >= 1500) {
      tierCap = 6;
      tierLabel = 'Full Paper Diversification ($1.5k+ deployable)';
    } else if (deployableUsdt >= 600) {
      tierCap = 5;
      tierLabel = 'Balanced Paper ($600+ deployable)';
    } else if (deployableUsdt >= 250) {
      tierCap = 4;
      tierLabel = 'Active Paper ($250+ deployable)';
    } else if (deployableUsdt >= 120) {
      tierCap = 3;
      tierLabel = 'Growth Paper ($120+ deployable)';
    } else if (deployableUsdt >= 60) {
      tierCap = 2;
      tierLabel = 'Compact Paper ($60+ deployable)';
    }
  } else {
    if (deployableUsdt >= 400) {
      tierCap = 5;
      tierLabel = 'Pro Real Balance ($400+ deployable)';
    } else if (deployableUsdt >= 250) {
      tierCap = 4;
      tierLabel = 'Growth Real Balance ($250+ deployable)';
    } else if (deployableUsdt >= 120) {
      tierCap = 3;
      tierLabel = 'Balanced Real Balance ($120+ deployable)';
    } else if (deployableUsdt >= 60) {
      tierCap = 2;
      tierLabel = 'Compact Real Balance ($60+ deployable)';
    }
  }

  const effectiveMaxPositions = Math.max(
    1,
    Math.min(maxHardCap, tierCap, rawCapitalSlots)
  );

  return {
    effectiveMaxPositions,
    rawCapitalSlots,
    deployableUsdt,
    reservedUsdt,
    tierCap,
    maxHardCap,
    balanceBasisUsdt,
    tierLabel,
    reason: `Optimum ${effectiveMaxPositions} Spot slot(s) from $${balanceBasisUsdt.toFixed(2)} balance (${reserveVaultPct}% Vault $${reservedUsdt.toFixed(2)} + DCA reserve intact).`,
  };
}

/**
 * Computes the optimum number of concurrent Futures scalps strictly from Futures USDT wallet balance,
 * reserving a 40% margin buffer to absorb BTC volatility spikes without halting profitable trades.
 */
export function computeOptimumFuturesMaxPositions(
  input: OptimumFuturesSlotsInput
): OptimumSlotsResult {
  const isPaper = Boolean(input.isPaper);
  const maxHardCap = isPaper ? 6 : 4;
  const walletBalance = Math.max(0, Number(input.walletBalanceUsdt) || 0);
  const freeMargin = Math.max(0, Number(input.freeMarginUsdt ?? walletBalance) || 0);
  const balanceBasisUsdt = Math.max(walletBalance, freeMargin);
  const marginPerTrade = Math.max(5, Number(input.marginPerTradeUsdt) || 10);

  // Reserve 40% margin cushion for volatile wicks & circuit-breaker safety
  const reservedUsdt = Number((balanceBasisUsdt * 0.4).toFixed(2));
  const deployableUsdt = Number(Math.max(0, balanceBasisUsdt - reservedUsdt).toFixed(2));
  const rawCapitalSlots =
    deployableUsdt >= marginPerTrade
      ? Math.max(1, Math.floor(deployableUsdt / marginPerTrade))
      : 1;

  let tierCap = 1;
  let tierLabel = 'Micro Futures (<$35 wallet)';
  if (isPaper) {
    if (balanceBasisUsdt >= 1200) {
      tierCap = 6;
      tierLabel = 'Optimum Paper Futures ($1.2k+ wallet)';
    } else if (balanceBasisUsdt >= 400) {
      tierCap = 5;
      tierLabel = 'Active Paper Futures ($400+ wallet)';
    } else if (balanceBasisUsdt >= 180) {
      tierCap = 4;
      tierLabel = 'Standard Paper Futures ($180+ wallet)';
    } else if (balanceBasisUsdt >= 80) {
      tierCap = 3;
      tierLabel = 'Balanced Paper Futures ($80+ wallet)';
    } else if (balanceBasisUsdt >= 35) {
      tierCap = 2;
      tierLabel = 'Compact Paper Futures ($35+ wallet)';
    }
  } else {
    if (balanceBasisUsdt >= 180) {
      tierCap = 4;
      tierLabel = 'Full Real Futures ($180+ wallet)';
    } else if (balanceBasisUsdt >= 80) {
      tierCap = 3;
      tierLabel = 'Balanced Real Futures ($80+ wallet)';
    } else if (balanceBasisUsdt >= 35) {
      tierCap = 2;
      tierLabel = 'Compact Real Futures ($35+ wallet)';
    }
  }

  const effectiveMaxPositions = Math.max(
    1,
    Math.min(maxHardCap, tierCap, rawCapitalSlots)
  );

  return {
    effectiveMaxPositions,
    rawCapitalSlots,
    deployableUsdt,
    reservedUsdt,
    tierCap,
    maxHardCap,
    balanceBasisUsdt,
    tierLabel,
    reason: `Optimum ${effectiveMaxPositions} Futures slot(s) from $${balanceBasisUsdt.toFixed(2)} wallet (40% buffer $${reservedUsdt.toFixed(2)} protected).`,
  };
}

export function resolveEffectiveMaxPositions(params: {
  mode?: MaxPositionsMode | string | null;
  manualMax: number;
  optimumResult: OptimumSlotsResult;
}): number {
  if (params.mode === 'auto') {
    return params.optimumResult.effectiveMaxPositions;
  }
  const safeManual = Number.isFinite(params.manualMax) ? Math.round(params.manualMax) : 2;
  return Math.max(1, Math.min(params.optimumResult.maxHardCap === 6 ? 8 : params.optimumResult.maxHardCap, safeManual));
}
