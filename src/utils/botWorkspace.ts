/**
 * Pure workspace separation logic for Binance Smart AI Trading Bot.
 * Strictly separates:
 *  1) Real Live Spot Bot (api.binance.com 1x Spot — dedicated Spot engine)
 *  2) Real Futures Scalping Bot (fapi.binance.com USDT-M Isolated Scalper — aggressive short-time profit)
 *  3) Paper Simulator (virtual $10,000 demo funds, $0 real risk)
 * so users never mix Spot, Futures Leverage, or Paper balances/trades.
 */

export type BotWorkspaceDesk = 'live' | 'futures_scalp' | 'paper' | 'futures_paper';

export type LiveDeskSubTab = 'live_monitor' | 'live_setup' | 'billing';
export type FuturesDeskSubTab = 'futures_monitor' | 'futures_setup';
export type PaperDeskSubTab = 'scanner' | 'positions' | 'log' | 'guardrails';
export type FuturesPaperSubTab = 'fp_scanner' | 'fp_positions' | 'fp_log' | 'fp_rules';
export type BotSubTab =
  | LiveDeskSubTab
  | FuturesDeskSubTab
  | PaperDeskSubTab
  | FuturesPaperSubTab;

export const LIVE_DESK_TABS: readonly LiveDeskSubTab[] = [
  'live_monitor',
  'live_setup',
  'billing',
] as const;

export const FUTURES_DESK_TABS: readonly FuturesDeskSubTab[] = [
  'futures_monitor',
  'futures_setup',
] as const;

export const PAPER_DESK_TABS: readonly PaperDeskSubTab[] = [
  'scanner',
  'positions',
  'log',
  'guardrails',
] as const;

export const FUTURES_PAPER_DESK_TABS: readonly FuturesPaperSubTab[] = [
  'fp_scanner',
  'fp_positions',
  'fp_log',
  'fp_rules',
] as const;

export function sanitizeWorkspaceDesk(raw: unknown): BotWorkspaceDesk {
  if (raw === 'paper') return 'paper';
  if (raw === 'futures_scalp') return 'futures_scalp';
  if (raw === 'futures_paper') return 'futures_paper';
  return 'live';
}

export function isPaperWorkspaceDesk(desk: BotWorkspaceDesk): boolean {
  return desk === 'paper' || desk === 'futures_paper';
}

export function resolveDeskForSubTab(tab: BotSubTab): BotWorkspaceDesk {
  if (tab === 'live_monitor' || tab === 'live_setup' || tab === 'billing') {
    return 'live';
  }
  if (tab === 'futures_monitor' || tab === 'futures_setup') {
    return 'futures_scalp';
  }
  if (
    tab === 'fp_scanner' ||
    tab === 'fp_positions' ||
    tab === 'fp_log' ||
    tab === 'fp_rules'
  ) {
    return 'futures_paper';
  }
  return 'paper';
}

export function resolveDefaultSubTabForDesk(desk: BotWorkspaceDesk): BotSubTab {
  if (desk === 'live') return 'live_monitor';
  if (desk === 'futures_scalp') return 'futures_monitor';
  if (desk === 'futures_paper') return 'fp_scanner';
  return 'scanner';
}

export type BotEnvironmentMode = 'real' | 'paper';

export function resolveModeForDesk(desk: BotWorkspaceDesk): BotEnvironmentMode {
  return isPaperWorkspaceDesk(desk) ? 'paper' : 'real';
}

export function coerceDeskForMode(
  mode: BotEnvironmentMode,
  desk: BotWorkspaceDesk
): BotWorkspaceDesk {
  if (mode === 'real') {
    if (desk === 'live' || desk === 'futures_scalp') return desk;
    return desk === 'futures_paper' ? 'futures_scalp' : 'live';
  }
  if (desk === 'paper' || desk === 'futures_paper') return desk;
  return desk === 'futures_scalp' ? 'futures_paper' : 'paper';
}

export function resolveMirroredDesk(desk: BotWorkspaceDesk): BotWorkspaceDesk {
  if (desk === 'live') return 'paper';
  if (desk === 'paper') return 'live';
  if (desk === 'futures_scalp') return 'futures_paper';
  return 'futures_scalp';
}

export function isSubTabValidForDesk(desk: BotWorkspaceDesk, tab: BotSubTab): boolean {
  return resolveDeskForSubTab(tab) === desk;
}

export function coerceSubTabForDesk(desk: BotWorkspaceDesk, currentTab: BotSubTab): BotSubTab {
  return isSubTabValidForDesk(desk, currentTab)
    ? currentTab
    : resolveDefaultSubTabForDesk(desk);
}

export interface BotDeskRunStatusBadge {
  label: 'Running' | 'Stopped';
  isRunning: boolean;
  showActiveBadge: boolean;
  ariaStatusLabel: string;
}

export function getBotDeskRunStatusBadge(
  isRunning: boolean,
  isSelectedTab: boolean
): BotDeskRunStatusBadge {
  const label = isRunning ? 'Running' : 'Stopped';
  return {
    label,
    isRunning,
    showActiveBadge: isSelectedTab,
    ariaStatusLabel: isSelectedTab ? `${label}, Active tab` : label,
  };
}

