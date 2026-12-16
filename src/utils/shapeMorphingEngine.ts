/**
 * Shape Morphing, Polygon Closure & Freeform Lasso Selection Engine.
 * Miro / FigJam parity:
 * - 'Tab' cycles shape variants (Rectangle -> Ellipse -> Diamond -> Rounded Rectangle -> Sticky)
 * - Freehand stroke closing when end is near start (<14px)
 * - Freeform lasso selection polygon hit-testing
 */

import { ElementType, ExcalidrawElement } from '../types/excalidraw';

export interface Point2D {
  x: number;
  y: number;
}

export type MorphableShapeType = 'rectangle' | 'ellipse' | 'diamond' | 'sticky';

export interface MorphTarget {
  type: MorphableShapeType;
  roundness: boolean;
}

const MORPH_SEQUENCE: MorphTarget[] = [
  { type: 'rectangle', roundness: false },
  { type: 'ellipse', roundness: false },
  { type: 'diamond', roundness: false },
  { type: 'rectangle', roundness: true },
  { type: 'sticky', roundness: false },
];

/**
 * Calculates next shape in the Tab-morph cycle.
 */
export function getNextMorphedShape(
  currentType: string,
  currentRoundness: boolean,
  backward = false
): MorphTarget {
  let currentIndex = MORPH_SEQUENCE.findIndex(
    (item) => item.type === currentType && Boolean(item.roundness) === Boolean(currentRoundness)
  );

  if (currentIndex === -1) {
    currentIndex = MORPH_SEQUENCE.findIndex((item) => item.type === currentType);
  }

  if (currentIndex === -1) {
    return { type: 'rectangle', roundness: false };
  }

  const step = backward ? -1 : 1;
  const nextIndex = (currentIndex + step + MORPH_SEQUENCE.length) % MORPH_SEQUENCE.length;
  return MORPH_SEQUENCE[nextIndex];
}

/**
 * Transforms an element to the next morphed shape while preserving text, bindings, and dimensions.
 */
export function morphElementShape(el: ExcalidrawElement, backward = false): ExcalidrawElement {
  if (
    el.type !== 'rectangle' &&
    el.type !== 'ellipse' &&
    el.type !== 'diamond' &&
    el.type !== 'sticky'
  ) {
    return el;
  }

  const target = getNextMorphedShape(el.type, Boolean(el.roundness), backward);

  return {
    ...el,
    type: target.type,
    roundness: target.roundness,
    shapeVariant: undefined,
    version: el.version + 1,
  };
}

/**
 * Checks if a freehand stroke or polyline ends within proximity (<threshold) of its starting point.
 */
export function isPolygonClosure(
  points: Point2D[],
  thresholdPx = 14
): boolean {
  if (!points || points.length < 4) return false;
  const first = points[0];
  const last = points[points.length - 1];
  const dist = Math.hypot(last.x - first.x, last.y - first.y);
  return dist <= thresholdPx;
}

/**
 * Snaps the final point of a stroke to match the starting point to form a closed polygon.
 */
export function closePolygonPoints(points: Point2D[]): Point2D[] {
  if (points.length < 3) return points;
  const closed = [...points];
  closed[closed.length - 1] = { ...closed[0] };
  return closed;
}

/**
 * Standard ray-casting algorithm to test whether a point is inside a polygon.
 */
export function isPointInPolygon(point: Point2D, polygon: Point2D[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Determines whether an element intersects or lies within a freeform lasso polygon.
 */
export function isElementInLassoPolygon(
  el: ExcalidrawElement,
  lassoPoints: Point2D[]
): boolean {
  if (lassoPoints.length < 3 || el.isDeleted) return false;

  const minX = Math.min(el.x, el.x + el.width);
  const maxX = Math.max(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const maxY = Math.max(el.y, el.y + el.height);
  const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };

  // Center inside polygon
  if (isPointInPolygon(center, lassoPoints)) return true;

  // Any bounding corner inside polygon
  const corners: Point2D[] = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
  return corners.some((corner) => isPointInPolygon(corner, lassoPoints));
}
