export const MIN_CANVAS_ZOOM = 0.1;
export const MAX_CANVAS_ZOOM = 5.0;

export const ZOOM_PRESET_LEVELS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5] as const;

export function clampCanvasZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  const clamped = Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, zoom));
  return Number(clamped.toFixed(2));
}

/** High-precision zoom clamping for smooth spring/pinch animation without 1% stepping jitter. */
export function clampCanvasZoomSmooth(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  const clamped = Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, zoom));
  return Number(clamped.toFixed(4));
}

export function computeZoomAroundPointSmooth(
  currZoom: number,
  currScrollX: number,
  currScrollY: number,
  targetZoom: number,
  anchorX: number,
  anchorY: number
): { zoom: number; scrollX: number; scrollY: number } {
  const safeCurrZoom = Math.max(MIN_CANVAS_ZOOM, currZoom || 1);
  const nextZoom = clampCanvasZoomSmooth(targetZoom);
  const worldX = (anchorX - currScrollX) / safeCurrZoom;
  const worldY = (anchorY - currScrollY) / safeCurrZoom;
  return {
    zoom: nextZoom,
    scrollX: anchorX - worldX * nextZoom,
    scrollY: anchorY - worldY * nextZoom,
  };
}

export function computeZoomAroundPoint(
  currZoom: number,
  currScrollX: number,
  currScrollY: number,
  targetZoom: number,
  anchorX: number,
  anchorY: number
): { zoom: number; scrollX: number; scrollY: number } {
  const safeCurrZoom = Math.max(MIN_CANVAS_ZOOM, currZoom || 1);
  const nextZoom = clampCanvasZoom(targetZoom);
  const worldX = (anchorX - currScrollX) / safeCurrZoom;
  const worldY = (anchorY - currScrollY) / safeCurrZoom;
  return {
    zoom: nextZoom,
    scrollX: Math.round(anchorX - worldX * nextZoom),
    scrollY: Math.round(anchorY - worldY * nextZoom),
  };
}

export interface AdaptiveGridMetrics {
  minorStepPx: number;
  majorStepPx: number;
  subStepPx: number | null;
  minorAlphaScale: number;
}

/**
 * Multi-resolution architectural grid LOD so panning/zooming between 10% and 500%
 * never creates noisy moire patterns at wide zoom-outs or overly sparse lines at macro zooms.
 */
export function computeAdaptiveGridStep(baseGridSize: number, zoom: number): AdaptiveGridMetrics {
  const safeBase = Math.max(8, baseGridSize || 24);
  const safeZoom = clampCanvasZoom(zoom);

  let multiplier = 1;
  if (safeZoom < 0.2) {
    multiplier = 8;
  } else if (safeZoom < 0.38) {
    multiplier = 4;
  } else if (safeZoom < 0.65) {
    multiplier = 2;
  }

  const minorStepPx = safeBase * multiplier * safeZoom;
  const majorStepPx = minorStepPx * 5;
  const subStepPx = safeZoom >= 2.2 ? (safeBase * safeZoom) / 2 : null;
  const minorAlphaScale = safeZoom < 0.25 ? 0.72 : safeZoom >= 2.0 ? 1.15 : 1;

  return {
    minorStepPx: Math.max(12, minorStepPx),
    majorStepPx: Math.max(60, majorStepPx),
    subStepPx,
    minorAlphaScale,
  };
}

export function clampPopoverPosition(
  desiredX: number,
  desiredY: number,
  popoverWidth: number,
  popoverHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  margin = 12
): { left: number; top: number } {
  const maxLeft = Math.max(margin, viewportWidth - popoverWidth - margin);
  const maxTop = Math.max(margin, viewportHeight - popoverHeight - margin);
  return {
    left: Math.round(Math.min(Math.max(margin, desiredX), maxLeft)),
    top: Math.round(Math.min(Math.max(margin, desiredY), maxTop)),
  };
}
