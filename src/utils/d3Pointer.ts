import * as d3 from 'd3';

export interface PointerLikePoint {
  clientX?: number;
  clientY?: number;
}

export interface PointerLikeEvent extends PointerLikePoint {
  touches?: ArrayLike<PointerLikePoint> | null;
  changedTouches?: ArrayLike<PointerLikePoint> | null;
  currentTarget?: EventTarget | null;
}

/**
 * Extracts a single finite pointer source (`MouseEvent`, `PointerEvent`, or active `Touch`)
 * from either mouse or touch events so D3's `SVGPoint` math never receives `NaN` / `undefined`.
 */
export function resolveFinitePointerSource(
  event: PointerLikeEvent | null | undefined
): { clientX: number; clientY: number } | null {
  if (!event) return null;

  let source: PointerLikePoint | undefined;
  if (event.touches && event.touches.length > 0) {
    source = event.touches[0];
  } else if (event.changedTouches && event.changedTouches.length > 0) {
    source = event.changedTouches[0];
  } else if ('touches' in event || 'changedTouches' in event) {
    // TouchEvent with empty touches/changedTouches — never fall through to undefined clientX
    return null;
  } else {
    source = event;
  }

  if (
    !source ||
    typeof source.clientX !== 'number' ||
    typeof source.clientY !== 'number' ||
    !Number.isFinite(source.clientX) ||
    !Number.isFinite(source.clientY)
  ) {
    return null;
  }

  return { clientX: source.clientX, clientY: source.clientY };
}

/**
 * Safely computes the X coordinate relative to an SVG element for mouse, pointer, and touch events.
 * Returns `null` if coordinates are non-finite or unavailable instead of throwing an SVGPoint TypeError.
 */
export function getSafeSvgPointerX(
  event: PointerLikeEvent | null | undefined,
  targetNode?: Element | null
): number | null {
  const source = resolveFinitePointerSource(event);
  if (!source) return null;

  const node =
    targetNode ??
    (event?.currentTarget instanceof Element ? event.currentTarget : null);

  if (node) {
    try {
      const [mx] = d3.pointer(source as unknown as MouseEvent, node);
      if (Number.isFinite(mx)) {
        return mx;
      }
    } catch {
      // Fall back to bounding client rect below
    }

    if (typeof node.getBoundingClientRect === 'function') {
      const rect = node.getBoundingClientRect();
      const relX = source.clientX - rect.left;
      if (Number.isFinite(relX)) {
        return relX;
      }
    }
  }

  return null;
}
