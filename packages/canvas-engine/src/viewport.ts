export const DEFAULT_MIN_ZOOM = 0.1;
export const DEFAULT_MAX_ZOOM = 4.0;

export interface Point2D {
  x: number;
  y: number;
}

export interface ViewportTransform {
  scrollX: number;
  scrollY: number;
  zoom: number;
}

export function clampZoom(
  zoom: number,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM
): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(minZoom, Math.min(maxZoom, zoom));
}

export function screenToWorldPoint(
  screen: Point2D,
  viewport: ViewportTransform
): Point2D {
  const z = Math.max(0.01, viewport.zoom);
  return {
    x: (screen.x - viewport.scrollX) / z,
    y: (screen.y - viewport.scrollY) / z,
  };
}

export function worldToScreenPoint(
  world: Point2D,
  viewport: ViewportTransform
): Point2D {
  return {
    x: world.x * viewport.zoom + viewport.scrollX,
    y: world.y * viewport.zoom + viewport.scrollY,
  };
}

/**
 * Computes a new viewport anchored at a screen point (e.g. cursor during wheel zoom)
 * so the world coordinate under the cursor stays stationary.
 */
export function computeZoomAtPoint(
  viewport: ViewportTransform,
  anchorScreen: Point2D,
  nextZoomRaw: number,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM
): ViewportTransform {
  const nextZoom = clampZoom(nextZoomRaw, minZoom, maxZoom);
  const worldAnchor = screenToWorldPoint(anchorScreen, viewport);
  return {
    zoom: nextZoom,
    scrollX: anchorScreen.x - worldAnchor.x * nextZoom,
    scrollY: anchorScreen.y - worldAnchor.y * nextZoom,
  };
}
