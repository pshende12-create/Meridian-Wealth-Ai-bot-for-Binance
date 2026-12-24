import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeSvgPointerX, resolveFinitePointerSource } from './d3Pointer';

test('resolveFinitePointerSource extracts finite coordinates from MouseEvent and TouchEvent safely', () => {
  assert.deepEqual(
    resolveFinitePointerSource({ clientX: 145.5, clientY: 220 }),
    { clientX: 145.5, clientY: 220 }
  );

  // TouchEvent carries coordinates inside touches[0], NOT top-level clientX/clientY
  assert.deepEqual(
    resolveFinitePointerSource({
      touches: [{ clientX: 88, clientY: 310 }],
      changedTouches: [],
    }),
    { clientX: 88, clientY: 310 }
  );

  // TouchEvent with empty touches falls back to changedTouches[0]
  assert.deepEqual(
    resolveFinitePointerSource({
      touches: [],
      changedTouches: [{ clientX: 64, clientY: 120 }],
    }),
    { clientX: 64, clientY: 120 }
  );

  // TouchEvent with empty touches and empty changedTouches returns null safely
  assert.equal(
    resolveFinitePointerSource({
      touches: [],
      changedTouches: [],
    }),
    null
  );

  // Non-finite or missing clientX/clientY returns null instead of letting SVGPoint throw
  assert.equal(resolveFinitePointerSource({ clientX: Number.NaN, clientY: 100 }), null);
  assert.equal(resolveFinitePointerSource({ clientX: Number.POSITIVE_INFINITY, clientY: 100 }), null);
  assert.equal(resolveFinitePointerSource({}), null);
  assert.equal(resolveFinitePointerSource(null), null);
});

test('getSafeSvgPointerX never throws on TouchEvent or non-finite values and falls back to rect offset', () => {
  const fakeRectEl = {
    getBoundingClientRect: () => ({ left: 40, top: 10, width: 300, height: 200 }),
  } as unknown as Element;

  assert.equal(
    getSafeSvgPointerX(
      { touches: [{ clientX: 140, clientY: 80 }], changedTouches: [] },
      fakeRectEl
    ),
    100
  );

  assert.equal(
    getSafeSvgPointerX({ touches: [], changedTouches: [] }, fakeRectEl),
    null
  );

  assert.equal(
    getSafeSvgPointerX({ clientX: Number.NaN, clientY: Number.NaN }, fakeRectEl),
    null
  );
});
