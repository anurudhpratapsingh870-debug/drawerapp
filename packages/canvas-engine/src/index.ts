import type { CalqueAppId } from '../../contracts/src/index.ts';

export interface CanvasElementRef {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  isDeleted?: boolean;
}

export interface CanvasViewportState {
  scrollX: number;
  scrollY: number;
  zoom: number;
}

export interface CanvasBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface CanvasSceneEnvelope {
  id: string;
  appId: CalqueAppId;
  title: string;
  elementCount: number;
  elements: CanvasElementRef[];
  viewport: CanvasViewportState;
  updatedAt: string;
}

export function computeCanvasBounds(elements: ReadonlyArray<CanvasElementRef>): CanvasBounds | null {
  const active = elements.filter((e) => !e.isDeleted);
  if (active.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + Math.max(0, el.width));
    maxY = Math.max(maxY, el.y + Math.max(0, el.height));
  }
  const width = Math.max(0, maxX - minX);
  const height = Math.max(0, maxY - minY);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    centerX: minX + width / 2,
    centerY: minY + height / 2,
  };
}

export function computeViewportFit(
  bounds: CanvasBounds,
  viewportWidth: number,
  viewportHeight: number,
  padding = 48
): CanvasViewportState {
  const availW = Math.max(64, viewportWidth - padding * 2);
  const availH = Math.max(64, viewportHeight - padding * 2);
  const rawZoom = Math.min(
    availW / Math.max(1, bounds.width),
    availH / Math.max(1, bounds.height)
  );
  const zoom = Math.max(0.15, Math.min(2, Number.isFinite(rawZoom) ? rawZoom : 1));
  return {
    zoom,
    scrollX: viewportWidth / (2 * zoom) - bounds.centerX,
    scrollY: viewportHeight / (2 * zoom) - bounds.centerY,
  };
}

export function computeCanvasSnapshotDelta(
  current: ReadonlyArray<CanvasElementRef>,
  snapshot: ReadonlyArray<CanvasElementRef>
): { addedIds: string[]; removedIds: string[]; unchangedCount: number } {
  const curSet = new Set(current.filter((e) => !e.isDeleted).map((e) => e.id));
  const snapSet = new Set(snapshot.filter((e) => !e.isDeleted).map((e) => e.id));
  const addedIds: string[] = [];
  const removedIds: string[] = [];
  let unchangedCount = 0;
  for (const id of snapSet) {
    if (!curSet.has(id)) addedIds.push(id);
    else unchangedCount += 1;
  }
  for (const id of curSet) {
    if (!snapSet.has(id)) removedIds.push(id);
  }
  return { addedIds, removedIds, unchangedCount };
}

export * from './viewport.ts';
export * from './geometry.ts';
export * from './colors.ts';
