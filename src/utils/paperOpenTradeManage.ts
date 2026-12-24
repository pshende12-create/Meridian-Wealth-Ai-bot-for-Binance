import type { BinanceBotPosition, BinanceBotState } from './binanceAiBot';
import type { PaperFuturesPosition, PaperFuturesState } from './binanceFuturesPaperEngine';

export const PAPER_FUTURES_EXTERNAL_SYNC_EVENT = 'smart-ai-paper-futures-external-sync';

export interface PaperManageActionResult<TState> {
  nextState: TState;
  updated: boolean;
  message: string;
}

export function roundManagePrice(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (price >= 1000) return Number(price.toFixed(2));
  if (price >= 10) return Number(price.toFixed(3));
  if (price >= 1) return Number(price.toFixed(4));
  return Number(price.toFixed(6));
}

export function computePaperSpotBreakEvenTarget(pos: Pick<BinanceBotPosition, 'entryPrice' | 'side'>): number {
  const factor = pos.side === 'SHORT_HEDGE' ? 0.997 : 1.003;
  return roundManagePrice(pos.entryPrice * factor);
}

export function computePaperFuturesBreakEvenTarget(
  pos: Pick<PaperFuturesPosition, 'entryPrice' | 'direction'>
): number {
  const factor = pos.direction === 'SHORT' ? 0.9986 : 1.0014;
  return roundManagePrice(pos.entryPrice * factor);
}

export function lockPaperSpotBreakEven(
  state: BinanceBotState,
  positionId: string
): PaperManageActionResult<BinanceBotState> {
  const pos = state.positions.find((p) => p.id === positionId);
  if (!pos) {
    return { nextState: state, updated: false, message: 'Paper Spot position was not found.' };
  }

  const bePrice = computePaperSpotBreakEvenTarget(pos);
  const live = Number(pos.currentPrice) || pos.entryPrice;
  const isShort = pos.side === 'SHORT_HEDGE';

  if (pos.breakevenArmed && (isShort ? pos.stopLossPrice <= bePrice : pos.stopLossPrice >= bePrice)) {
    return {
      nextState: state,
      updated: false,
      message: `${pos.pair} Break-Even SL is already locked at $${pos.stopLossPrice}.`,
    };
  }

  const safeGapOk = isShort ? live < bePrice * 0.9995 : live > bePrice * 1.0005;
  if (!safeGapOk) {
    return {
      nextState: state,
      updated: false,
      message: `Live price ($${roundManagePrice(live)}) must clear fee-covered Break-Even ($${bePrice}) before locking SL.`,
    };
  }

  const nextStop = isShort
    ? Math.min(pos.stopLossPrice, bePrice)
    : Math.max(pos.stopLossPrice, bePrice);

  const nextPositions = state.positions.map((p) =>
    p.id === positionId
      ? {
          ...p,
          stopLossPrice: nextStop,
          breakevenArmed: true,
          riskUsdt: 0,
          lastActionNote: `Break-Even SL manually locked at $${nextStop} (+0.30% fee cushion).`,
        }
      : p
  );

  return {
    nextState: {
      ...state,
      positions: nextPositions,
    },
    updated: true,
    message: `${pos.pair} Stop-Loss locked at Break-Even ($${nextStop}) — risk reduced to $0.`,
  };
}

export function updatePaperSpotTargets(
  state: BinanceBotState,
  positionId: string,
  patch: { stopLossPrice?: number; takeProfitPrice?: number }
): PaperManageActionResult<BinanceBotState> {
  const pos = state.positions.find((p) => p.id === positionId);
  if (!pos) {
    return { nextState: state, updated: false, message: 'Paper Spot position was not found.' };
  }

  const live = Number(pos.currentPrice) || pos.entryPrice;
  const isShort = pos.side === 'SHORT_HEDGE';
  let nextSl = pos.stopLossPrice;
  let nextTp2 = pos.tp2Price;
  let nextTp1 = pos.tp1Price;
  let nextTp3 = pos.tp3Price;

  if (patch.stopLossPrice !== undefined) {
    const candidateSl = roundManagePrice(patch.stopLossPrice);
    if (!Number.isFinite(candidateSl) || candidateSl <= 0) {
      return { nextState: state, updated: false, message: 'Enter a valid positive Stop-Loss price.' };
    }
    if (!isShort && candidateSl >= live) {
      return {
        nextState: state,
        updated: false,
        message: `For LONG positions, Stop-Loss ($${candidateSl}) must stay below Live Spot ($${roundManagePrice(live)}).`,
      };
    }
    if (isShort && candidateSl <= live) {
      return {
        nextState: state,
        updated: false,
        message: `For SHORT positions, Stop-Loss ($${candidateSl}) must stay above Live Spot ($${roundManagePrice(live)}).`,
      };
    }
    nextSl = candidateSl;
  }

  if (patch.takeProfitPrice !== undefined) {
    const candidateTp = roundManagePrice(patch.takeProfitPrice);
    if (!Number.isFinite(candidateTp) || candidateTp <= 0) {
      return { nextState: state, updated: false, message: 'Enter a valid positive Take-Profit price.' };
    }
    if (!isShort && candidateTp <= live) {
      return {
        nextState: state,
        updated: false,
        message: `For LONG positions, Take-Profit ($${candidateTp}) must be above Live Spot ($${roundManagePrice(live)}).`,
      };
    }
    if (isShort && candidateTp >= live) {
      return {
        nextState: state,
        updated: false,
        message: `For SHORT positions, Take-Profit ($${candidateTp}) must be below Live Spot ($${roundManagePrice(live)}).`,
      };
    }
    nextTp2 = candidateTp;
    if (!isShort) {
      nextTp1 = Math.min(nextTp1, candidateTp);
      nextTp3 = Math.max(nextTp3, candidateTp);
    } else {
      nextTp1 = Math.max(nextTp1, candidateTp);
      nextTp3 = Math.min(nextTp3, candidateTp);
    }
  }

  const bePrice = computePaperSpotBreakEvenTarget(pos);
  const nextBreakevenArmed = isShort ? nextSl <= bePrice : nextSl >= bePrice;
  const qty = pos.entryPrice > 0 ? pos.remainingUsdt / pos.entryPrice : 0;
  const nextRisk = nextBreakevenArmed
    ? 0
    : Math.max(0, Number((Math.abs(pos.entryPrice - nextSl) * qty).toFixed(2)));

  const nextPositions = state.positions.map((p) =>
    p.id === positionId
      ? {
          ...p,
          stopLossPrice: nextSl,
          tp1Price: nextTp1,
          tp2Price: nextTp2,
          tp3Price: nextTp3,
          breakevenArmed: nextBreakevenArmed,
          riskUsdt: nextRisk,
          lastActionNote: `Targets updated via Manage: SL $${nextSl} · TP $${nextTp2}.`,
        }
      : p
  );

  return {
    nextState: {
      ...state,
      positions: nextPositions,
    },
    updated: true,
    message: `${pos.pair} updated — SL $${nextSl}, TP $${nextTp2}.`,
  };
}

export function lockPaperFuturesBreakEven(
  state: PaperFuturesState,
  positionId: string
): PaperManageActionResult<PaperFuturesState> {
  const pos = state.positions.find((p) => p.id === positionId || p.pair === positionId);
  if (!pos) {
    return { nextState: state, updated: false, message: 'Paper Futures position was not found.' };
  }

  const bePrice = computePaperFuturesBreakEvenTarget(pos);
  const live = Number(pos.markPrice) || pos.entryPrice;
  const isShort = pos.direction === 'SHORT';

  const currentSl = pos.activeStopLossPrice;
  if (
    pos.breakEvenLocked &&
    currentSl !== null &&
    (isShort ? currentSl <= bePrice : currentSl >= bePrice)
  ) {
    return {
      nextState: state,
      updated: false,
      message: `${pos.pair} Break-Even SL is already locked at $${currentSl}.`,
    };
  }

  const safeGapOk = isShort ? live < bePrice * 0.9995 : live > bePrice * 1.0005;
  if (!safeGapOk) {
    return {
      nextState: state,
      updated: false,
      message: `Mark price ($${roundManagePrice(live)}) must clear fee-covered Break-Even ($${bePrice}) before locking SL.`,
    };
  }

  const nextStop =
    currentSl !== null && currentSl > 0
      ? isShort
        ? Math.min(currentSl, bePrice)
        : Math.max(currentSl, bePrice)
      : bePrice;

  const nowIso = new Date().toISOString();
  return {
    nextState: {
      ...state,
      positions: state.positions.map((p) =>
        p.id === pos.id
          ? {
              ...p,
              activeStopLossPrice: nextStop,
              breakEvenLocked: true,
              lastUpdatedIso: nowIso,
            }
          : p
      ),
    },
    updated: true,
    message: `${pos.pair} Futures Break-Even SL locked at $${nextStop}.`,
  };
}

export function updatePaperFuturesTargets(
  state: PaperFuturesState,
  positionId: string,
  patch: { stopLossPrice?: number; takeProfitPrice?: number }
): PaperManageActionResult<PaperFuturesState> {
  const pos = state.positions.find((p) => p.id === positionId || p.pair === positionId);
  if (!pos) {
    return { nextState: state, updated: false, message: 'Paper Futures position was not found.' };
  }

  const live = Number(pos.markPrice) || pos.entryPrice;
  const isShort = pos.direction === 'SHORT';
  let nextSl = pos.activeStopLossPrice;
  let nextTp = pos.activeTakeProfitPrice ?? pos.targetTpPrice;

  if (patch.stopLossPrice !== undefined) {
    const candidateSl = roundManagePrice(patch.stopLossPrice);
    if (!Number.isFinite(candidateSl) || candidateSl <= 0) {
      return { nextState: state, updated: false, message: 'Enter a valid positive Stop-Loss price.' };
    }
    if (!isShort && candidateSl >= live) {
      return {
        nextState: state,
        updated: false,
        message: `For LONG Futures, Stop-Loss ($${candidateSl}) must stay below Live Mark ($${roundManagePrice(live)}).`,
      };
    }
    if (isShort && candidateSl <= live) {
      return {
        nextState: state,
        updated: false,
        message: `For SHORT Futures, Stop-Loss ($${candidateSl}) must stay above Live Mark ($${roundManagePrice(live)}).`,
      };
    }
    if (pos.liquidationPrice > 0) {
      if (!isShort && candidateSl <= pos.liquidationPrice) {
        return {
          nextState: state,
          updated: false,
          message: `Stop-Loss ($${candidateSl}) must stay safely above Liquidation ($${roundManagePrice(pos.liquidationPrice)}).`,
        };
      }
      if (isShort && candidateSl >= pos.liquidationPrice) {
        return {
          nextState: state,
          updated: false,
          message: `Stop-Loss ($${candidateSl}) must stay safely below Liquidation ($${roundManagePrice(pos.liquidationPrice)}).`,
        };
      }
    }
    nextSl = candidateSl;
  }

  if (patch.takeProfitPrice !== undefined) {
    const candidateTp = roundManagePrice(patch.takeProfitPrice);
    if (!Number.isFinite(candidateTp) || candidateTp <= 0) {
      return { nextState: state, updated: false, message: 'Enter a valid positive Take-Profit price.' };
    }
    if (!isShort && candidateTp <= live) {
      return {
        nextState: state,
        updated: false,
        message: `For LONG Futures, Take-Profit ($${candidateTp}) must be above Live Mark ($${roundManagePrice(live)}).`,
      };
    }
    if (isShort && candidateTp >= live) {
      return {
        nextState: state,
        updated: false,
        message: `For SHORT Futures, Take-Profit ($${candidateTp}) must be below Live Mark ($${roundManagePrice(live)}).`,
      };
    }
    nextTp = candidateTp;
  }

  const bePrice = computePaperFuturesBreakEvenTarget(pos);
  const nextBeLocked =
    nextSl !== null && nextSl > 0 ? (isShort ? nextSl <= bePrice : nextSl >= bePrice) : false;
  const nowIso = new Date().toISOString();

  return {
    nextState: {
      ...state,
      positions: state.positions.map((p) =>
        p.id === pos.id
          ? {
              ...p,
              activeStopLossPrice: nextSl,
              activeTakeProfitPrice: nextTp,
              targetTpPrice: nextTp ?? p.targetTpPrice,
              breakEvenLocked: nextBeLocked,
              lastUpdatedIso: nowIso,
            }
          : p
      ),
    },
    updated: true,
    message: `${pos.pair} Futures updated — SL $${nextSl ?? '—'}, TP $${nextTp ?? '—'}.`,
  };
}
