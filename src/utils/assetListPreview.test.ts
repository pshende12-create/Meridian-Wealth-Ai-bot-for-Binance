import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatShowMoreButtonLabel,
  normalizePreviewLimit,
  slicePreviewItems,
} from './assetListPreview.ts';

test('slicePreviewItems returns empty state when list is empty', () => {
  const res = slicePreviewItems([], false, 4);
  assert.deepEqual(res.visibleItems, []);
  assert.equal(res.totalCount, 0);
  assert.equal(res.visibleCount, 0);
  assert.equal(res.remainingCount, 0);
  assert.equal(res.hasMore, false);
  assert.equal(res.isExpanded, false);
});

test('slicePreviewItems shows all items without toggle when total <= defaultLimit', () => {
  const items = ['BTC', 'ETH', 'BNB', 'SOL'];
  const res = slicePreviewItems(items, false, 4);
  assert.deepEqual(res.visibleItems, items);
  assert.equal(res.totalCount, 4);
  assert.equal(res.remainingCount, 0);
  assert.equal(res.hasMore, false);
  assert.equal(res.isExpanded, false);
});

test('slicePreviewItems caps collapsed list and expands completely when showAll=true', () => {
  const items = ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA'];
  const collapsed = slicePreviewItems(items, false, 4);
  assert.deepEqual(collapsed.visibleItems, ['BTC', 'ETH', 'BNB', 'SOL']);
  assert.equal(collapsed.totalCount, 7);
  assert.equal(collapsed.visibleCount, 4);
  assert.equal(collapsed.remainingCount, 3);
  assert.equal(collapsed.hasMore, true);
  assert.equal(collapsed.isExpanded, false);

  const expanded = slicePreviewItems(items, true, 4);
  assert.deepEqual(expanded.visibleItems, items);
  assert.equal(expanded.visibleCount, 7);
  assert.equal(expanded.remainingCount, 0);
  assert.equal(expanded.hasMore, true);
  assert.equal(expanded.isExpanded, true);
});

test('normalizePreviewLimit and formatShowMoreButtonLabel handle bounds cleanly', () => {
  assert.equal(normalizePreviewLimit(0), 1);
  assert.equal(normalizePreviewLimit(-5), 1);
  assert.equal(normalizePreviewLimit(Number.NaN), 4);
  assert.equal(normalizePreviewLimit(5.9), 5);

  assert.equal(
    formatShowMoreButtonLabel(false, 8, 4, 'setups'),
    'Show More (+8 setups)'
  );
  assert.equal(
    formatShowMoreButtonLabel(true, 0, 4, 'setups'),
    'Show Less (Top 4)'
  );
});
