import type { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds, type BoundsRect } from './excalidrawGeometry';

export interface SpacingPillSegment {
  from: number;
  to: number;
  crossCoord: number;
}

export interface EqualGapIndicator {
  axis: 'x' | 'y';
  gapPx: number;
  segments: [SpacingPillSegment, SpacingPillSegment];
}

export interface EqualGapSnapResult {
  dx: number;
  dy: number;
  snappedX: boolean;
  snappedY: boolean;
  indicators: EqualGapIndicator[];
  midlineSnapX: number | null;
  midlineSnapY: number | null;
}

function overlapRange(a1: number, a2: number, b1: number, b2: number): [number, number] | null {
  const start = Math.max(a1, b1);
  const end = Math.min(a2, b2);
  return end > start ? [start, end] : null;
}

/**
 * Pure Figma-style equal-gap spacing pill and parent-frame midline snap engine.
 * Detects matching gaps between adjacent siblings along X/Y axes and returns
 * exact snap deltas plus spacing pill segments ready for overlay rendering.
 */
export function computeEqualGapSnaps(
  movingBounds: BoundsRect,
  siblings: ExcalidrawElement[],
  options: {
    threshold?: number;
    parentFrameBounds?: BoundsRect | null;
  } = {}
): EqualGapSnapResult {
  const threshold = options.threshold ?? 6;
  const parent = options.parentFrameBounds ?? null;

  let dx = 0;
  let dy = 0;
  let snappedX = false;
  let snappedY = false;
  let midlineSnapX: number | null = null;
  let midlineSnapY: number | null = null;
  const indicators: EqualGapIndicator[] = [];

  const sibBounds = siblings
    .filter((el) => !el.isDeleted && !el.isHidden && el.type !== 'arrow' && el.type !== 'line')
    .map((el) => getNormalizedBounds(el));

  // 1. Horizontal equal-gap detection (siblings sharing vertical band)
  const hBand = sibBounds
    .filter((b) => overlapRange(movingBounds.minY, movingBounds.maxY, b.minY, b.maxY) !== null)
    .sort((a, b) => a.minX - b.minX);

  let bestXDelta = threshold + 0.001;
  let bestXIndicator: EqualGapIndicator | null = null;

  const leftSibs = hBand.filter((b) => b.maxX <= movingBounds.minX + threshold);
  const rightSibs = hBand.filter((b) => b.minX >= movingBounds.maxX - threshold);

  // Case A: moving element is between left[last] and right[0]
  if (leftSibs.length > 0 && rightSibs.length > 0) {
    const L = leftSibs[leftSibs.length - 1];
    const R = rightSibs[0];
    const available = R.minX - L.maxX - movingBounds.width;
    if (available > 2) {
      const targetMinX = L.maxX + available / 2;
      const delta = targetMinX - movingBounds.minX;
      if (Math.abs(delta) < bestXDelta) {
        bestXDelta = Math.abs(delta);
        dx = delta;
        snappedX = true;
        const cross = movingBounds.centerY;
        const gap = Math.round(available / 2);
        bestXIndicator = {
          axis: 'x',
          gapPx: gap,
          segments: [
            { from: L.maxX, to: targetMinX, crossCoord: cross },
            { from: targetMinX + movingBounds.width, to: R.minX, crossCoord: cross },
          ],
        };
      }
    }
  }

  // Case B: moving element trails two left siblings [L1, L2, moving]
  if (leftSibs.length >= 2) {
    const L1 = leftSibs[leftSibs.length - 2];
    const L2 = leftSibs[leftSibs.length - 1];
    const gap = L2.minX - L1.maxX;
    if (gap > 2) {
      const targetMinX = L2.maxX + gap;
      const delta = targetMinX - movingBounds.minX;
      if (Math.abs(delta) < bestXDelta) {
        bestXDelta = Math.abs(delta);
        dx = delta;
        snappedX = true;
        const cross = movingBounds.centerY;
        bestXIndicator = {
          axis: 'x',
          gapPx: Math.round(gap),
          segments: [
            { from: L1.maxX, to: L2.minX, crossCoord: cross },
            { from: L2.maxX, to: targetMinX, crossCoord: cross },
          ],
        };
      }
    }
  }

  // Case C: moving element leads two right siblings [moving, R1, R2]
  if (rightSibs.length >= 2) {
    const R1 = rightSibs[0];
    const R2 = rightSibs[1];
    const gap = R2.minX - R1.maxX;
    if (gap > 2) {
      const targetMinX = R1.minX - gap - movingBounds.width;
      const delta = targetMinX - movingBounds.minX;
      if (Math.abs(delta) < bestXDelta) {
        bestXDelta = Math.abs(delta);
        dx = delta;
        snappedX = true;
        const cross = movingBounds.centerY;
        bestXIndicator = {
          axis: 'x',
          gapPx: Math.round(gap),
          segments: [
            { from: targetMinX + movingBounds.width, to: R1.minX, crossCoord: cross },
            { from: R1.maxX, to: R2.minX, crossCoord: cross },
          ],
        };
      }
    }
  }

  if (bestXIndicator) indicators.push(bestXIndicator);

  // 2. Vertical equal-gap detection (siblings sharing horizontal band)
  const vBand = sibBounds
    .filter((b) => overlapRange(movingBounds.minX, movingBounds.maxX, b.minX, b.maxX) !== null)
    .sort((a, b) => a.minY - b.minY);

  let bestYDelta = threshold + 0.001;
  let bestYIndicator: EqualGapIndicator | null = null;

  const topSibs = vBand.filter((b) => b.maxY <= movingBounds.minY + threshold);
  const bottomSibs = vBand.filter((b) => b.minY >= movingBounds.maxY - threshold);

  if (topSibs.length > 0 && bottomSibs.length > 0) {
    const T = topSibs[topSibs.length - 1];
    const B = bottomSibs[0];
    const available = B.minY - T.maxY - movingBounds.height;
    if (available > 2) {
      const targetMinY = T.maxY + available / 2;
      const delta = targetMinY - movingBounds.minY;
      if (Math.abs(delta) < bestYDelta) {
        bestYDelta = Math.abs(delta);
        dy = delta;
        snappedY = true;
        const cross = movingBounds.centerX;
        const gap = Math.round(available / 2);
        bestYIndicator = {
          axis: 'y',
          gapPx: gap,
          segments: [
            { from: T.maxY, to: targetMinY, crossCoord: cross },
            { from: targetMinY + movingBounds.height, to: B.minY, crossCoord: cross },
          ],
        };
      }
    }
  }

  if (topSibs.length >= 2) {
    const T1 = topSibs[topSibs.length - 2];
    const T2 = topSibs[topSibs.length - 1];
    const gap = T2.minY - T1.maxY;
    if (gap > 2) {
      const targetMinY = T2.maxY + gap;
      const delta = targetMinY - movingBounds.minY;
      if (Math.abs(delta) < bestYDelta) {
        bestYDelta = Math.abs(delta);
        dy = delta;
        snappedY = true;
        const cross = movingBounds.centerX;
        bestYIndicator = {
          axis: 'y',
          gapPx: Math.round(gap),
          segments: [
            { from: T1.maxY, to: T2.minY, crossCoord: cross },
            { from: T2.maxY, to: targetMinY, crossCoord: cross },
          ],
        };
      }
    }
  }

  if (bottomSibs.length >= 2) {
    const B1 = bottomSibs[0];
    const B2 = bottomSibs[1];
    const gap = B2.minY - B1.maxY;
    if (gap > 2) {
      const targetMinY = B1.minY - gap - movingBounds.height;
      const delta = targetMinY - movingBounds.minY;
      if (Math.abs(delta) < bestYDelta) {
        bestYDelta = Math.abs(delta);
        dy = delta;
        snappedY = true;
        const cross = movingBounds.centerX;
        bestYIndicator = {
          axis: 'y',
          gapPx: Math.round(gap),
          segments: [
            { from: targetMinY + movingBounds.height, to: B1.minY, crossCoord: cross },
            { from: B1.maxY, to: B2.minY, crossCoord: cross },
          ],
        };
      }
    }
  }

  if (bestYIndicator) indicators.push(bestYIndicator);

  // 3. Parent-frame midline snapping (fills in when no equal-gap snap won on that axis)
  if (parent) {
    if (!snappedX) {
      const delta = parent.centerX - movingBounds.centerX;
      if (Math.abs(delta) <= threshold) {
        dx = delta;
        snappedX = true;
        midlineSnapX = parent.centerX;
      }
    }
    if (!snappedY) {
      const delta = parent.centerY - movingBounds.centerY;
      if (Math.abs(delta) <= threshold) {
        dy = delta;
        snappedY = true;
        midlineSnapY = parent.centerY;
      }
    }
  }

  return { dx, dy, snappedX, snappedY, indicators, midlineSnapX, midlineSnapY };
}
