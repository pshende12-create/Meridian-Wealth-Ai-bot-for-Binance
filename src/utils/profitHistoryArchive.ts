import { mergePnlTradeRecords, type BotPnlKind, type BotPnlTradeRecord } from './botPnlAnalytics.ts';

export type ArchiveBotScope = BotPnlKind | 'manual_paper';

export const PNL_ARCHIVE_STORAGE_PREFIX = 'smart_ai_bot_pnl_archive_v1_';
export const MANUAL_PAPER_ARCHIVE_KEY = `${PNL_ARCHIVE_STORAGE_PREFIX}manual_paper`;
export const PNL_ARCHIVE_UPDATED_EVENT = 'smart_ai_pnl_archive_updated';

export function getArchiveStorageKey(botType: ArchiveBotScope): string {
  return `${PNL_ARCHIVE_STORAGE_PREFIX}${botType}`;
}

export function loadArchivedProfitRecords(botType: ArchiveBotScope): BotPnlTradeRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getArchiveStorageKey(botType));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BotPnlTradeRecord[]) : [];
  } catch {
    return [];
  }
}

export function mergeProfitArchiveArrays(
  existing: BotPnlTradeRecord[],
  incoming: BotPnlTradeRecord[],
  options?: {
    markArchivedOnReset?: boolean;
    resetAtIso?: string;
    maxRecords?: number;
  }
): BotPnlTradeRecord[] {
  const maxRecords = Math.max(100, options?.maxRecords ?? 5000);
  const resetTag = options?.markArchivedOnReset
    ? ` [Reset Archive ${new Date(options.resetAtIso || Date.now()).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })}]`
    : '';

  const normalizedIncoming = (incoming || [])
    .filter((r) => r && r.status === 'CLOSED')
    .map((r) => {
      if (!resetTag || String(r.note || '').includes('[Reset Archive')) return r;
      return {
        ...r,
        note: `${r.note || 'Closed'}${resetTag}`,
      };
    });

  const normalizedExisting = (existing || []).filter((r) => r && r.status === 'CLOSED');
  const merged = mergePnlTradeRecords(normalizedExisting, normalizedIncoming).filter(
    (r) => r.status === 'CLOSED'
  );
  return merged.slice(0, maxRecords);
}

export function saveArchivedProfitRecords(
  botType: ArchiveBotScope,
  records: BotPnlTradeRecord[]
): BotPnlTradeRecord[] {
  const closedOnly = mergeProfitArchiveArrays([], records);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getArchiveStorageKey(botType), JSON.stringify(closedOnly));
      window.dispatchEvent(new CustomEvent(PNL_ARCHIVE_UPDATED_EVENT, { detail: { botType } }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return closedOnly;
}

export function archiveClosedProfitRecordsLocally(
  botType: ArchiveBotScope,
  incomingRecords: BotPnlTradeRecord[],
  options?: { markArchivedOnReset?: boolean; resetAtIso?: string }
): BotPnlTradeRecord[] {
  const existing = loadArchivedProfitRecords(botType);
  const merged = mergeProfitArchiveArrays(existing, incomingRecords, options);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getArchiveStorageKey(botType), JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent(PNL_ARCHIVE_UPDATED_EVENT, { detail: { botType } }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return merged;
}

export async function pushProfitArchiveToServer(
  botType: ArchiveBotScope,
  records: BotPnlTradeRecord[],
  resetAtIso?: string
): Promise<BotPnlTradeRecord[] | null> {
  const closedOnly = mergeProfitArchiveArrays([], records, {
    markArchivedOnReset: Boolean(resetAtIso),
    resetAtIso,
  });
  if (closedOnly.length === 0) return null;
  try {
    const res = await fetch('/api/bot-auto-report/archive', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        botType,
        resetAtIso: resetAtIso ?? null,
        records: closedOnly.slice(0, 500),
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { ok?: boolean; records?: BotPnlTradeRecord[] };
    if (Array.isArray(json.records)) {
      const synced = archiveClosedProfitRecordsLocally(botType, json.records);
      return synced;
    }
  } catch {
    // Non-fatal: local archive remains intact
  }
  return null;
}

export async function fetchProfitArchiveFromServer(
  botType: ArchiveBotScope
): Promise<BotPnlTradeRecord[]> {
  try {
    const res = await fetch(`/api/bot-auto-report/archive?bot=${encodeURIComponent(botType)}`);
    if (!res.ok) return [];
    const json = (await res.json()) as { ok?: boolean; records?: BotPnlTradeRecord[] };
    if (Array.isArray(json.records) && json.records.length > 0) {
      return archiveClosedProfitRecordsLocally(botType, json.records);
    }
  } catch {
    // Non-fatal fallback to local archive
  }
  return loadArchivedProfitRecords(botType);
}
