import { ExcalidrawElement, Point } from '../types/excalidraw';
import { getNormalizedBounds } from './excalidrawEngine';

export interface WorldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MinimapProjection {
  viewBoxMinX: number;
  viewBoxMinY: number;
  viewBoxWidth: number;
  viewBoxHeight: number;
  cameraRect: WorldRect;
  contentBounds: WorldRect | null;
  strokeUnit: number;
  elementCount: number;
}

export interface MinimapProjectionInput {
  elements: ExcalidrawElement[];
  scrollX: number;
  scrollY: number;
  zoom: number;
  viewportWidth: number;
  viewportHeight: number;
  boxWidth?: number;
  boxHeight?: number;
}

export function computeMinimapProjection({
  elements,
  scrollX,
  scrollY,
  zoom,
  viewportWidth,
  viewportHeight,
  boxWidth = 224,
  boxHeight = 136,
}: MinimapProjectionInput): MinimapProjection {
  const safeZoom = Math.max(0.05, Number.isFinite(zoom) ? zoom : 1);
  const safeVw = Math.max(160, Number.isFinite(viewportWidth) ? viewportWidth : 1280);
  const safeVh = Math.max(120, Number.isFinite(viewportHeight) ? viewportHeight : 720);
  const safeBoxW = Math.max(80, boxWidth);
  const safeBoxH = Math.max(60, boxHeight);

  const cameraRect: WorldRect = {
    x: -scrollX / safeZoom,
    y: -scrollY / safeZoom,
    width: safeVw / safeZoom,
    height: safeVh / safeZoom,
  };

  let contentMinX = Infinity;
  let contentMinY = Infinity;
  let contentMaxX = -Infinity;
  let contentMaxY = -Infinity;
  let visibleCount = 0;

  for (const el of elements) {
    if (el.isDeleted) continue;
    visibleCount += 1;
    const b = getNormalizedBounds(el);
    if (b.minX < contentMinX) contentMinX = b.minX;
    if (b.minY < contentMinY) contentMinY = b.minY;
    if (b.maxX > contentMaxX) contentMaxX = b.maxX;
    if (b.maxY > contentMaxY) contentMaxY = b.maxY;
  }

  const contentBounds: WorldRect | null =
    visibleCount > 0 && Number.isFinite(contentMinX)
      ? {
          x: contentMinX,
          y: contentMinY,
          width: Math.max(1, contentMaxX - contentMinX),
          height: Math.max(1, contentMaxY - contentMinY),
        }
      : null;

  // Include both scene elements and current camera viewport so off-canvas exploration stays navigable
  let worldMinX = Math.min(cameraRect.x, contentBounds ? contentBounds.x : cameraRect.x);
  let worldMinY = Math.min(cameraRect.y, contentBounds ? contentBounds.y : cameraRect.y);
  let worldMaxX = Math.max(
    cameraRect.x + cameraRect.width,
    contentBounds ? contentBounds.x + contentBounds.width : cameraRect.x + cameraRect.width
  );
  let worldMaxY = Math.max(
    cameraRect.y + cameraRect.height,
    contentBounds ? contentBounds.y + contentBounds.height : cameraRect.y + cameraRect.height
  );

  const rawW = Math.max(600, worldMaxX - worldMinX);
  const rawH = Math.max(380, worldMaxY - worldMinY);
  const padX = Math.max(140, rawW * 0.14);
  const padY = Math.max(110, rawH * 0.14);

  const centerWorldX = (worldMinX + worldMaxX) / 2;
  const centerWorldY = (worldMinY + worldMaxY) / 2;

  const targetWorldW = rawW + padX * 2;
  const targetWorldH = rawH + padY * 2;

  // Expand shorter axis to preserve 1:1 aspect ratio inside SVG boxWidth x boxHeight
  const boxRatio = safeBoxW / safeBoxH;
  let viewBoxWidth = targetWorldW;
  let viewBoxHeight = targetWorldH;

  if (targetWorldW / targetWorldH > boxRatio) {
    viewBoxHeight = targetWorldW / boxRatio;
  } else {
    viewBoxWidth = targetWorldH * boxRatio;
  }

  const viewBoxMinX = centerWorldX - viewBoxWidth / 2;
  const viewBoxMinY = centerWorldY - viewBoxHeight / 2;
  const strokeUnit = viewBoxWidth / safeBoxW;

  return {
    viewBoxMinX,
    viewBoxMinY,
    viewBoxWidth,
    viewBoxHeight,
    cameraRect,
    contentBounds,
    strokeUnit,
    elementCount: visibleCount,
  };
}

export function clientPointToMinimapWorld(
  relX: number,
  relY: number,
  projection: Pick<
    MinimapProjection,
    'viewBoxMinX' | 'viewBoxMinY' | 'viewBoxWidth' | 'viewBoxHeight'
  >
): Point {
  const clampedX = Math.max(0, Math.min(1, relX));
  const clampedY = Math.max(0, Math.min(1, relY));
  return {
    x: projection.viewBoxMinX + clampedX * projection.viewBoxWidth,
    y: projection.viewBoxMinY + clampedY * projection.viewBoxHeight,
  };
}

export function isWorldPointInRect(pt: Point, rect: WorldRect): boolean {
  return (
    pt.x >= rect.x &&
    pt.x <= rect.x + rect.width &&
    pt.y >= rect.y &&
    pt.y <= rect.y + rect.height
  );
}

export function centerScrollOnWorldPoint(
  worldX: number,
  worldY: number,
  zoom: number,
  viewportWidth: number,
  viewportHeight: number
): { scrollX: number; scrollY: number } {
  const safeZoom = Math.max(0.05, Number.isFinite(zoom) ? zoom : 1);
  return {
    scrollX: Math.round(viewportWidth / 2 - worldX * safeZoom),
    scrollY: Math.round(viewportHeight / 2 - worldY * safeZoom),
  };
}

export function samplePolylinePoints(points: Point[], maxSamples = 28): Point[] {
  if (points.length <= maxSamples || maxSamples < 2) return points;
  const out: Point[] = [];
  const step = (points.length - 1) / (maxSamples - 1);
  for (let i = 0; i < maxSamples; i++) {
    out.push(points[Math.round(i * step)]);
  }
  return out;
}
