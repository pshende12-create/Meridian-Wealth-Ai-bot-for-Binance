export interface AssetListPreviewSlice<T> {
  visibleItems: T[];
  totalCount: number;
  visibleCount: number;
  remainingCount: number;
  hasMore: boolean;
  isExpanded: boolean;
  limit: number;
}

export function normalizePreviewLimit(defaultLimit: number): number {
  if (!Number.isFinite(defaultLimit)) return 4;
  return Math.max(1, Math.floor(defaultLimit));
}

/**
 * Pure deterministic preview slicer for multi-asset tables, cards, and ledgers.
 * Always operates on the already-sorted / filtered array so sorting top rows stays accurate.
 */
export function slicePreviewItems<T>(
  items: readonly T[],
  showAll: boolean,
  defaultLimit: number = 4
): AssetListPreviewSlice<T> {
  const limit = normalizePreviewLimit(defaultLimit);
  const totalCount = items.length;
  const hasMore = totalCount > limit;
  const isExpanded = Boolean(showAll) && hasMore;
  const visibleItems =
    isExpanded || !hasMore ? [...items] : items.slice(0, limit);
  const visibleCount = visibleItems.length;
  const remainingCount = Math.max(0, totalCount - visibleCount);

  return {
    visibleItems,
    totalCount,
    visibleCount,
    remainingCount,
    hasMore,
    isExpanded,
    limit,
  };
}

export function formatShowMoreButtonLabel(
  expanded: boolean,
  remainingCount: number,
  defaultLimit: number,
  nounPlural: string = 'assets'
): string {
  const limit = normalizePreviewLimit(defaultLimit);
  if (expanded) {
    return `Show Less (Top ${limit})`;
  }
  return `Show More (+${Math.max(0, remainingCount)} ${nounPlural})`;
}
