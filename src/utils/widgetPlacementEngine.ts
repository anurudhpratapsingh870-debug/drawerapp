import { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds, BoundsRect } from './excalidrawGeometry';

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Checks if a proposed point (or bounding center) collides with any existing element's
 * center within a collision distance threshold.
 */
export function isLocationOccupied(
  point: Point2D,
  existingElements: ExcalidrawElement[],
  threshold = 64
): boolean {
  for (let i = existingElements.length - 1; i >= 0; i--) {
    const el = existingElements[i];
    if (el.isDeleted || el.isHidden || el.type === 'line' || el.type === 'arrow') continue;

    const b = getNormalizedBounds(el);
    const distSq = (b.centerX - point.x) ** 2 + (b.centerY - point.y) ** 2;
    if (distSq < threshold * threshold) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a smart non-colliding offset vector for new widgets or elements.
 * Generates an incremental spiral/diagonal displacement if the exact target
 * center is already occupied by existing canvas elements.
 */
export function computeSmartStaggerPlacement(
  targetPoint: Point2D,
  existingElements: ExcalidrawElement[],
  maxSteps = 8,
  stepDistance = 56
): Point2D {
  if (!isLocationOccupied(targetPoint, existingElements, stepDistance * 0.9)) {
    return { ...targetPoint };
  }

  // Radial spiral stagger steps: (+1,+1), (-1,+1), (+1,-1), (+2,+2), etc.
  const offsets = [
    { dx: 1, dy: 1 },
    { dx: -1, dy: 1 },
    { dx: 1, dy: -1 },
    { dx: 2, dy: 1 },
    { dx: -1, dy: 2 },
    { dx: 2, dy: 2 },
    { dx: 3, dy: 2 },
    { dx: -2, dy: 3 },
  ];

  for (let s = 0; s < Math.min(maxSteps, offsets.length); s++) {
    const candidate: Point2D = {
      x: targetPoint.x + offsets[s].dx * stepDistance,
      y: targetPoint.y + offsets[s].dy * stepDistance,
    };
    if (!isLocationOccupied(candidate, existingElements, stepDistance * 0.8)) {
      return candidate;
    }
  }

  // Fallback to incremental diagonal step
  return {
    x: targetPoint.x + (existingElements.length % 6 + 1) * stepDistance,
    y: targetPoint.y + (existingElements.length % 6 + 1) * stepDistance,
  };
}

/**
 * Shifts an incoming element or array of elements so that its bounding box
 * does not overlap existing non-frame/non-connector elements on the canvas.
 */
export function offsetElementsToPreventStacking<T extends ExcalidrawElement>(
  incoming: T[],
  existingElements: ExcalidrawElement[]
): T[] {
  if (incoming.length === 0 || existingElements.length === 0) return incoming;

  const blockers: BoundsRect[] = [];
  for (const el of existingElements) {
    if (el.isDeleted || el.isHidden || el.type === 'line' || el.type === 'arrow' || el.type === 'frame') {
      continue;
    }
    blockers.push(getNormalizedBounds(el));
  }
  if (blockers.length === 0) return incoming;

  // Calculate current bounding box of incoming elements
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of incoming) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  const currentCenter = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  const inW = Math.max(1, maxX - minX);
  const inH = Math.max(1, maxY - minY);

  const hasOverlapAtDelta = (dx: number, dy: number): boolean => {
    const pad = 16;
    const nMinX = minX + dx - pad;
    const nMaxX = maxX + dx + pad;
    const nMinY = minY + dy - pad;
    const nMaxY = maxY + dy + pad;
    for (const blk of blockers) {
      if (nMinX < blk.maxX && nMaxX > blk.minX && nMinY < blk.maxY && nMaxY > blk.minY) {
        return true;
      }
    }
    return false;
  };

  let deltaX = 0;
  let deltaY = 0;

  if (incoming.length === 1) {
    const staggeredCenter = computeSmartStaggerPlacement(currentCenter, existingElements);
    deltaX = Math.round(staggeredCenter.x - currentCenter.x);
    deltaY = Math.round(staggeredCenter.y - currentCenter.y);
  } else if (hasOverlapAtDelta(0, 0)) {
    // Search outwards in clean grid increments so multi-card groups land beside/below existing clusters
    const stepX = Math.min(260, Math.max(180, Math.round(inW * 0.45)));
    const stepY = Math.min(240, Math.max(160, Math.round(inH * 0.45)));
    let found = false;
    const rings = [
      { cx: 1, cy: 0 },
      { cx: 0, cy: 1 },
      { cx: -1, cy: 0 },
      { cx: 0, cy: -1 },
      { cx: 1, cy: 1 },
      { cx: -1, cy: 1 },
      { cx: 2, cy: 0 },
      { cx: 0, cy: 2 },
      { cx: 2, cy: 1 },
      { cx: 1, cy: 2 },
      { cx: 2, cy: 2 },
      { cx: 3, cy: 0 },
      { cx: 0, cy: 3 },
    ];
    for (const r of rings) {
      const candDx = r.cx * stepX;
      const candDy = r.cy * stepY;
      if (!hasOverlapAtDelta(candDx, candDy)) {
        deltaX = candDx;
        deltaY = candDy;
        found = true;
        break;
      }
    }
    if (!found) {
      const lowestY = blockers.reduce((acc, b) => Math.max(acc, b.maxY), maxY);
      deltaX = 0;
      deltaY = Math.round(lowestY - minY + 40);
    }
  }

  if (deltaX === 0 && deltaY === 0) return incoming;

  return incoming.map((el) => ({
    ...el,
    x: el.x + deltaX,
    y: el.y + deltaY,
    version: el.version + 1,
  }));
}
