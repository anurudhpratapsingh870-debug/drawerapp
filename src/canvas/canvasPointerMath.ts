import type { Point } from '../types/excalidraw';
import {
  clampZoom,
  computeZoomAtPoint,
  screenToWorldPoint,
  worldToScreenPoint,
  normalizeRectBounds,
  type RectLike,
} from '../../packages/canvas-engine/src/index';

export const CLICK_DRAG_THRESHOLD_PX = 4;

export function getCanvasWorldPoint(
  screenPoint: Point,
  scrollX: number,
  scrollY: number,
  zoom: number
): Point {
  return screenToWorldPoint(screenPoint, { scrollX, scrollY, zoom });
}

export function getCanvasScreenPoint(
  worldPoint: Point,
  scrollX: number,
  scrollY: number,
  zoom: number
): Point {
  return worldToScreenPoint(worldPoint, { scrollX, scrollY, zoom });
}

export function computeWheelZoomViewport(
  current: { scrollX: number; scrollY: number; zoom: number },
  cursorScreen: Point,
  deltaY: number,
  minZoom = 0.1,
  maxZoom = 4.0
): { scrollX: number; scrollY: number; zoom: number } {
  const factor = Math.exp(-deltaY * 0.0015);
  const nextZoom = clampZoom(current.zoom * factor, minZoom, maxZoom);
  return computeZoomAtPoint(current, cursorScreen, nextZoom, minZoom, maxZoom);
}

export function computeMarqueeRect(startWorld: Point, currentWorld: Point): RectLike {
  return normalizeRectBounds({
    x: startWorld.x,
    y: startWorld.y,
    width: currentWorld.x - startWorld.x,
    height: currentWorld.y - startWorld.y,
  });
}

export function isClickWithinThreshold(a: Point, b: Point, thresholdPx = CLICK_DRAG_THRESHOLD_PX): boolean {
  return Math.hypot(b.x - a.x, b.y - a.y) <= thresholdPx;
}

export function clampPanOffset(value: number, limit = 25000): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-limit, Math.min(limit, value));
}
