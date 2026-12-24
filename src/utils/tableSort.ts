/**
 * Pure, deterministic table sorting utilities shared across all data tables.
 * - Handles numbers, negative numbers, ISO dates/timestamps, booleans, and natural strings.
 * - Always places null / undefined / NaN / empty values at the bottom in both asc & desc modes.
 * - Preserves stable order on equal values.
 */

export type SortDirection = 'asc' | 'desc';

export interface TableSortState<K extends string = string> {
  key: K | null;
  direction: SortDirection;
  initialDirection?: SortDirection;
}

export function createInitialSortState<K extends string = string>(
  key: K | null = null,
  direction: SortDirection = 'desc'
): TableSortState<K> {
  return { key, direction, initialDirection: direction };
}

/**
 * Cycles column sort state cleanly:
 * - New column -> activates using `defaultDir` (defaults to 'desc' for numeric/date or caller-provided 'asc').
 * - Same column (1st click -> 2nd click) -> flips direction.
 * - Same column (2nd click -> 3rd click) -> resets to unsorted default order when `allowReset` is true.
 */
export function toggleSortState<K extends string>(
  prev: TableSortState<K>,
  key: K,
  defaultDir: SortDirection = 'desc',
  allowReset = true
): TableSortState<K> {
  if (prev.key !== key) {
    return { key, direction: defaultDir, initialDirection: defaultDir };
  }
  const startDir = prev.initialDirection ?? defaultDir;
  if (prev.direction === startDir) {
    return {
      key,
      direction: startDir === 'asc' ? 'desc' : 'asc',
      initialDirection: startDir,
    };
  }
  if (allowReset) {
    return { key: null, direction: defaultDir, initialDirection: defaultDir };
  }
  return { key, direction: startDir, initialDirection: startDir };
}

function isEmptySortValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return !Number.isFinite(val);
  if (typeof val === 'string') return val.trim().length === 0;
  return false;
}

function toComparableTimestamp(val: unknown): number | null {
  if (val instanceof Date) {
    const ms = val.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}(T|\s)/.test(val)) {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

export function compareSortValues(
  a: unknown,
  b: unknown,
  direction: SortDirection
): number {
  const aEmpty = isEmptySortValue(a);
  const bEmpty = isEmptySortValue(b);
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1; // Always push empty/null/NaN values to bottom
  if (bEmpty) return -1;

  const mult = direction === 'asc' ? 1 : -1;

  if (typeof a === 'number' && typeof b === 'number') {
    if (a === b) return 0;
    return (a < b ? -1 : 1) * mult;
  }

  if (typeof a === 'boolean' && typeof b === 'boolean') {
    if (a === b) return 0;
    return (a ? 1 : -1) * mult;
  }

  const aTs = toComparableTimestamp(a);
  const bTs = toComparableTimestamp(b);
  if (aTs !== null && bTs !== null) {
    if (aTs === bTs) return 0;
    return (aTs < bTs ? -1 : 1) * mult;
  }

  const aStr = String(a).trim();
  const bStr = String(b).trim();
  const cmp = aStr.localeCompare(bStr, undefined, { numeric: true, sensitivity: 'base' });
  return cmp * mult;
}

export function sortTableRows<T, K extends string>(
  rows: readonly T[],
  sort: TableSortState<K>,
  accessors: Record<K, (row: T) => unknown>
): T[] {
  if (!Array.isArray(rows) || rows.length <= 1 || !sort.key) {
    return Array.isArray(rows) ? [...rows] : [];
  }
  const getter = accessors[sort.key];
  if (!getter) return [...rows];

  return rows
    .map((row, idx) => ({ row, idx, val: getter(row) }))
    .sort((a, b) => {
      const cmp = compareSortValues(a.val, b.val, sort.direction);
      return cmp !== 0 ? cmp : a.idx - b.idx; // Stable tie-breaker
    })
    .map((entry) => entry.row);
}

export function getAriaSort<K extends string>(
  sort: TableSortState<K>,
  key: K
): 'ascending' | 'descending' | 'none' {
  if (sort.key !== key) return 'none';
  return sort.direction === 'asc' ? 'ascending' : 'descending';
}

/**
 * Parses human-readable financial labels like "$1.85T", "420B", "$12.4M", "350K", "₹2.4L" into a sortable number.
 */
export function parseCompactMetric(label: string | number | null | undefined): number {
  if (typeof label === 'number') return Number.isFinite(label) ? label : Number.NaN;
  if (!label || typeof label !== 'string') return Number.NaN;
  const cleaned = label.replace(/[,$€£¥₹\s+]/g, '').toUpperCase();
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)([TBMK])?/);
  if (!match) return Number.NaN;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return Number.NaN;
  const suffix = match[2];
  if (suffix === 'T') return base * 1e12;
  if (suffix === 'B') return base * 1e9;
  if (suffix === 'M') return base * 1e6;
  if (suffix === 'K') return base * 1e3;
  return base;
}
