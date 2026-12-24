import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import {
  createInitialSortState,
  getAriaSort,
  toggleSortState,
  type SortDirection,
  type TableSortState,
} from '../utils/tableSort';

export function useTableSort<K extends string>(
  initialKey: K | null = null,
  initialDirection: SortDirection = 'desc',
  allowReset = true
) {
  const [sort, setSort] = React.useState<TableSortState<K>>(() =>
    createInitialSortState<K>(initialKey, initialDirection)
  );

  const onSort = React.useCallback(
    (key: K, defaultDir: SortDirection = 'desc') => {
      setSort((prev) => toggleSortState(prev, key, defaultDir, allowReset));
    },
    [allowReset]
  );

  const resetSort = React.useCallback(() => {
    setSort(createInitialSortState<K>(initialKey, initialDirection));
  }, [initialKey, initialDirection]);

  return { sort, onSort, resetSort };
}

interface SortableThProps<K extends string> {
  label: React.ReactNode;
  sortKey: K;
  sort: TableSortState<K>;
  onSort: (key: K, defaultDir?: SortDirection) => void;
  defaultDir?: SortDirection;
  align?: 'left' | 'right' | 'center';
  className?: string;
  title?: string;
  testId?: string;
}

export function SortableTh<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  defaultDir = 'desc',
  align = 'left',
  className = '',
  title,
  testId,
}: SortableThProps<K>) {
  const isActive = sort.key === sortKey;
  const ariaSort = getAriaSort(sort, sortKey);
  const justifyClass =
    align === 'right'
      ? 'justify-end text-right ml-auto'
      : align === 'center'
        ? 'justify-center text-center mx-auto'
        : 'justify-start text-left';

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={className}
    >
      <button
        type="button"
        data-testid={testId}
        title={
          title ||
          `Sort by ${typeof label === 'string' ? label : sortKey}${
            isActive ? ` (${sort.direction === 'asc' ? 'ascending' : 'descending'})` : ''
          }`
        }
        onClick={() => onSort(sortKey, defaultDir)}
        className={`inline-flex items-center gap-1 whitespace-nowrap select-none transition-colors cursor-pointer group ${justifyClass} ${
          isActive
            ? 'text-emerald-700 dark:text-emerald-400 font-bold'
            : 'hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          sort.direction === 'asc' ? (
            <ArrowUp className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown
            className="w-3 h-3 shrink-0 opacity-40 group-hover:opacity-85 transition-opacity"
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
}
