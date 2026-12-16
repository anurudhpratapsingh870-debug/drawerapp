import { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds, BoundsRect } from './excalidrawGeometry';
import { CanvasSpatialIndex } from './spatialIndex';

export interface WorldViewportBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  zoom: number;
}

export interface ViewportCullingOptions {
  scrollX: number;
  scrollY: number;
  zoom: number;
  viewportWidth: number;
  viewportHeight: number;
  padding?: number;
}

/**
 * Computes the world-space bounding box corresponding to the current screen viewport.
 */
export function computeWorldViewportBounds({
  scrollX,
  scrollY,
  zoom,
  viewportWidth,
  viewportHeight,
  padding = 180,
}: ViewportCullingOptions): WorldViewportBounds {
  const safeZoom = Math.max(zoom, 0.02);
  const padWorld = padding / safeZoom;

  return {
    minX: -scrollX / safeZoom - padWorld,
    minY: -scrollY / safeZoom - padWorld,
    maxX: (viewportWidth - scrollX) / safeZoom + padWorld,
    maxY: (viewportHeight - scrollY) / safeZoom + padWorld,
    zoom: safeZoom,
  };
}

/**
 * Fast Axis-Aligned Bounding Box (AABB) intersection check between an element and viewport bounds.
 */
export function isElementInViewportBounds(
  el: ExcalidrawElement,
  bounds: WorldViewportBounds
): boolean {
  if (el.isDeleted || el.isHidden) return false;

  const b: BoundsRect = getNormalizedBounds(el);
  return (
    b.maxX >= bounds.minX &&
    b.minX <= bounds.maxX &&
    b.maxY >= bounds.minY &&
    b.minY <= bounds.maxY
  );
}

/**
 * Filters a large list of elements to only those intersecting the visible world viewport.
 * Uses the R-tree spatial index when supplied for O(log N + K) board performance.
 */
export function cullElementsForViewport(
  elements: ExcalidrawElement[],
  bounds: WorldViewportBounds,
  includeAlwaysIds?: Set<string>,
  spatialIndex?: CanvasSpatialIndex | null
): ExcalidrawElement[] {
  if (spatialIndex && spatialIndex.size > 0) {
    return spatialIndex.queryViewport(bounds, includeAlwaysIds);
  }

  const result: ExcalidrawElement[] = [];

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (el.isDeleted || el.isHidden) continue;

    if (includeAlwaysIds && includeAlwaysIds.has(el.id)) {
      result.push(el);
      continue;
    }

    if (isElementInViewportBounds(el, bounds)) {
      result.push(el);
    }
  }

  return result;
}
