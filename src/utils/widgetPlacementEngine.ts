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
 * Shifts an incoming element or array of elements so that its bounding center
 * aligns to a non-colliding, staggered canvas coordinate.
 */
export function offsetElementsToPreventStacking<T extends ExcalidrawElement>(
  incoming: T[],
  existingElements: ExcalidrawElement[]
): T[] {
  if (incoming.length === 0 || existingElements.length === 0) return incoming;

  // Calculate current bounding center of incoming elements
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of incoming) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  const currentCenter = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };

  const staggeredCenter = computeSmartStaggerPlacement(currentCenter, existingElements);
  const deltaX = Math.round(staggeredCenter.x - currentCenter.x);
  const deltaY = Math.round(staggeredCenter.y - currentCenter.y);

  if (deltaX === 0 && deltaY === 0) return incoming;

  return incoming.map((el) => ({
    ...el,
    x: el.x + deltaX,
    y: el.y + deltaY,
    version: el.version + 1,
  }));
}
