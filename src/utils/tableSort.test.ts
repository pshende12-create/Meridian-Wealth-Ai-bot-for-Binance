import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareSortValues,
  createInitialSortState,
  getAriaSort,
  parseCompactMetric,
  sortTableRows,
  toggleSortState,
} from './tableSort';

test('toggleSortState cycles through initialDir -> flipped -> reset cleanly', () => {
  let state = createInitialSortState<'price' | 'symbol'>();
  assert.equal(state.key, null);

  state = toggleSortState(state, 'price', 'desc');
  assert.equal(state.key, 'price');
  assert.equal(state.direction, 'desc');
  assert.equal(getAriaSort(state, 'price'), 'descending');
  assert.equal(getAriaSort(state, 'symbol'), 'none');

  state = toggleSortState(state, 'price', 'desc');
  assert.equal(state.key, 'price');
  assert.equal(state.direction, 'asc');
  assert.equal(getAriaSort(state, 'price'), 'ascending');

  // 3rd click resets to default order
  state = toggleSortState(state, 'price', 'desc');
  assert.equal(state.key, null);

  // Switching to text column defaults to asc when passed 'asc'
  state = toggleSortState(state, 'symbol', 'asc');
  assert.equal(state.key, 'symbol');
  assert.equal(state.direction, 'asc');
});

test('sortTableRows sorts numeric values including negatives and pushes nulls/NaN to bottom', () => {
  const rows = [
    { id: 'a', pnl: -1.5 },
    { id: 'b', pnl: null as number | null },
    { id: 'c', pnl: 12.4 },
    { id: 'd', pnl: Number.NaN },
    { id: 'e', pnl: 0 },
  ];

  const desc = sortTableRows(rows, { key: 'pnl', direction: 'desc' }, { pnl: (r) => r.pnl });
  assert.deepEqual(
    desc.map((r) => r.id),
    ['c', 'e', 'a', 'b', 'd']
  );

  const asc = sortTableRows(rows, { key: 'pnl', direction: 'asc' }, { pnl: (r) => r.pnl });
  assert.deepEqual(
    asc.map((r) => r.id),
    ['a', 'e', 'c', 'b', 'd']
  );
});

test('sortTableRows handles ISO timestamps, natural strings, and preserves stability on ties', () => {
  const rows = [
    { id: 'first', symbol: 'SOL', ts: '2026-12-08T10:00:00.000Z', score: 90 },
    { id: 'second', symbol: 'BTC', ts: '2026-12-09T09:00:00.000Z', score: 90 },
    { id: 'third', symbol: 'avax', ts: '2026-12-07T08:00:00.000Z', score: 75 },
  ];

  type RowKey = 'symbol' | 'ts' | 'score';
  const accessors: Record<RowKey, (r: (typeof rows)[number]) => unknown> = {
    symbol: (r) => r.symbol,
    ts: (r) => r.ts,
    score: (r) => r.score,
  };

  const bySymbol = sortTableRows<(typeof rows)[number], RowKey>(
    rows,
    { key: 'symbol', direction: 'asc' },
    accessors
  );
  assert.deepEqual(
    bySymbol.map((r) => r.id),
    ['third', 'second', 'first']
  );

  const byTimeDesc = sortTableRows<(typeof rows)[number], RowKey>(
    rows,
    { key: 'ts', direction: 'desc' },
    accessors
  );
  assert.deepEqual(
    byTimeDesc.map((r) => r.id),
    ['second', 'first', 'third']
  );

  // Ties on score=90 preserve original order ('first' before 'second')
  const byScoreDesc = sortTableRows<(typeof rows)[number], RowKey>(
    rows,
    { key: 'score', direction: 'desc' },
    accessors
  );
  assert.deepEqual(
    byScoreDesc.map((r) => r.id),
    ['first', 'second', 'third']
  );
});

test('compareSortValues and parseCompactMetric handle booleans, natural strings, and T/B/M/K labels', () => {
  assert.ok(compareSortValues('Tier 2', 'Tier 10', 'asc') < 0);
  assert.ok(compareSortValues(true, false, 'desc') < 0);
  assert.ok(compareSortValues(false, true, 'asc') < 0);
  assert.equal(parseCompactMetric('$1.85T'), 1.85e12);
  assert.equal(parseCompactMetric('$420B'), 4.2e11);
  assert.equal(parseCompactMetric('12.5M'), 1.25e7);
  assert.equal(parseCompactMetric('350K'), 3.5e5);
  assert.ok(Number.isNaN(parseCompactMetric('N/A')));
});
