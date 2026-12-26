/**
 * Pure zero-dependency uniform-grid spatial index for fast viewport culling
 * and pointer hit-testing across thousands of canvas elements.
 *
 * Uses O(1) cell lookup for normal elements and a dedicated overflow bucket
 * for oversized elements (e.g. giant VPC frames) so large containers never
 * blow up cell memory or miss queries.
 */

export interface SpatialBounds {
  id: string;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface SpatialIndexOptions {
  /** World-unit width/height of each hash grid cell. Default 256. */
  cellSize?: number;
  /** Elements spanning more than this many cells go to the overflow list. Default 64. */
  maxCellsPerItem?: number;
}

export function rectsIntersect(a: SpatialBounds, b: Omit<SpatialBounds, 'id'>): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

export function pointInRect(x: number, y: number, r: SpatialBounds): boolean {
  return x >= r.minX && x <= r.maxX && y >= r.minY && y <= r.maxY;
}

function normalizeBounds(b: SpatialBounds): SpatialBounds {
  const minX = Number.isFinite(b.minX) ? Math.min(b.minX, b.maxX) : 0;
  const maxX = Number.isFinite(b.maxX) ? Math.max(b.minX, b.maxX) : minX;
  const minY = Number.isFinite(b.minY) ? Math.min(b.minY, b.maxY) : 0;
  const maxY = Number.isFinite(b.maxY) ? Math.max(b.minY, b.maxY) : minY;
  return { id: b.id, minX, minY, maxX, maxY };
}

export class SpatialIndex {
  private readonly cellSize: number;
  private readonly maxCellsPerItem: number;
  private readonly cells = new Map<string, Set<string>>();
  private readonly items = new Map<string, SpatialBounds>();
  private readonly itemCells = new Map<string, string[]>();
  private readonly overflow = new Set<string>();

  constructor(options: SpatialIndexOptions = {}) {
    this.cellSize = Math.max(16, options.cellSize ?? 256);
    this.maxCellsPerItem = Math.max(4, options.maxCellsPerItem ?? 64);
  }

  get size(): number {
    return this.items.size;
  }

  get overflowCount(): number {
    return this.overflow.size;
  }

  get cellCount(): number {
    return this.cells.size;
  }

  private cellKey(cx: number, cy: number): string {
    return `${cx}:${cy}`;
  }

  private toCellRange(minX: number, minY: number, maxX: number, maxY: number) {
    const cs = this.cellSize;
    return {
      cx0: Math.floor(minX / cs),
      cy0: Math.floor(minY / cs),
      cx1: Math.floor(maxX / cs),
      cy1: Math.floor(maxY / cs),
    };
  }

  insert(raw: SpatialBounds): void {
    const b = normalizeBounds(raw);
    if (this.items.has(b.id)) {
      this.remove(b.id);
    }
    this.items.set(b.id, b);

    const { cx0, cy0, cx1, cy1 } = this.toCellRange(b.minX, b.minY, b.maxX, b.maxY);
    const span = (cx1 - cx0 + 1) * (cy1 - cy0 + 1);
    if (span > this.maxCellsPerItem) {
      this.overflow.add(b.id);
      return;
    }

    const keys: string[] = [];
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const key = this.cellKey(cx, cy);
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = new Set<string>();
          this.cells.set(key, bucket);
        }
        bucket.add(b.id);
        keys.push(key);
      }
    }
    this.itemCells.set(b.id, keys);
  }

  bulkLoad(items: SpatialBounds[]): void {
    this.clear();
    for (let i = 0; i < items.length; i++) {
      this.insert(items[i]);
    }
  }

  update(next: SpatialBounds): void {
    this.insert(next);
  }

  remove(id: string): boolean {
    if (!this.items.has(id)) return false;
    this.items.delete(id);
    if (this.overflow.delete(id)) return true;

    const keys = this.itemCells.get(id);
    if (keys) {
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const bucket = this.cells.get(key);
        if (bucket) {
          bucket.delete(id);
          if (bucket.size === 0) {
            this.cells.delete(key);
          }
        }
      }
      this.itemCells.delete(id);
    }
    return true;
  }

  clear(): void {
    this.cells.clear();
    this.items.clear();
    this.itemCells.clear();
    this.overflow.clear();
  }

  /**
   * Returns all IDs whose bounding boxes intersect the query rectangle.
   * Optional padding supports stroke widths, shadows, or selection handles.
   */
  queryRect(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    padding = 0
  ): string[] {
    const q = {
      minX: Math.min(minX, maxX) - padding,
      minY: Math.min(minY, maxY) - padding,
      maxX: Math.max(minX, maxX) + padding,
      maxY: Math.max(minY, maxY) + padding,
    };

    const { cx0, cy0, cx1, cy1 } = this.toCellRange(q.minX, q.minY, q.maxX, q.maxY);
    const seen = new Set<string>();
    const results: string[] = [];

    const checkAndPush = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      const item = this.items.get(id);
      if (item && rectsIntersect(item, q)) {
        results.push(id);
      }
    };

    this.overflow.forEach(checkAndPush);

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const bucket = this.cells.get(this.cellKey(cx, cy));
        if (!bucket) continue;
        bucket.forEach(checkAndPush);
      }
    }
    return results;
  }

  /**
   * Returns all IDs whose bounding boxes contain the point (with optional hit tolerance).
   */
  queryPoint(x: number, y: number, tolerance = 0): string[] {
    return this.queryRect(x, y, x, y, tolerance);
  }
}

/**
 * Helper to derive SpatialBounds from an element-like record with x/y/width/height.
 */
export function boundsFromElement(el: {
  id: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  strokeWidth?: number;
}): SpatialBounds {
  const pad = Math.max(0, (el.strokeWidth ?? 0) * 0.5);
  const w = el.width ?? 0;
  const h = el.height ?? 0;
  const x0 = Math.min(el.x, el.x + w);
  const x1 = Math.max(el.x, el.x + w);
  const y0 = Math.min(el.y, el.y + h);
  const y1 = Math.max(el.y, el.y + h);
  return {
    id: el.id,
    minX: x0 - pad,
    minY: y0 - pad,
    maxX: x1 + pad,
    maxY: y1 + pad,
  };
}

import type { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds } from './excalidrawGeometry';

/**
 * ExcalidrawElement-aware wrapper over SpatialIndex preserving paint-order
 * viewport culling (`queryViewport`), marquee selection (`queryRect`), and
 * reverse paint-order hit-testing (`queryPointTopDown`).
 */
export class CanvasSpatialIndex {
  private readonly grid = new SpatialIndex({ cellSize: 256 });
  private elementsById = new Map<string, ExcalidrawElement>();
  private paintOrderById = new Map<string, number>();
  private orderedElements: ExcalidrawElement[] = [];

  get size(): number {
    return this.grid.size;
  }

  rebuild(elements: ExcalidrawElement[]): void {
    this.grid.clear();
    this.elementsById = new Map();
    this.paintOrderById = new Map();
    this.orderedElements = [];

    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (!el || el.isDeleted || el.isHidden) continue;
      const b = getNormalizedBounds(el);
      const pad = Math.max(0, (el.strokeWidth ?? 0) * 0.5) + 4;
      this.elementsById.set(el.id, el);
      this.paintOrderById.set(el.id, this.orderedElements.length);
      this.orderedElements.push(el);
      this.grid.insert({
        id: el.id,
        minX: b.minX - pad,
        minY: b.minY - pad,
        maxX: b.maxX + pad,
        maxY: b.maxY + pad,
      });
    }
  }

  queryRect(rect: { minX: number; minY: number; maxX: number; maxY: number }): ExcalidrawElement[] {
    const ids = this.grid.queryRect(rect.minX, rect.minY, rect.maxX, rect.maxY);
    const out: ExcalidrawElement[] = [];
    for (let i = 0; i < ids.length; i++) {
      const el = this.elementsById.get(ids[i]);
      if (el) out.push(el);
    }
    out.sort((a, b) => (this.paintOrderById.get(a.id) ?? 0) - (this.paintOrderById.get(b.id) ?? 0));
    return out;
  }

  queryViewport(
    bounds: { minX: number; minY: number; maxX: number; maxY: number },
    includeAlwaysIds?: Set<string>
  ): ExcalidrawElement[] {
    const ids = new Set(this.grid.queryRect(bounds.minX, bounds.minY, bounds.maxX, bounds.maxY));
    if (includeAlwaysIds && includeAlwaysIds.size > 0) {
      includeAlwaysIds.forEach((id) => {
        if (this.elementsById.has(id)) ids.add(id);
      });
    }
    const out: ExcalidrawElement[] = [];
    ids.forEach((id) => {
      const el = this.elementsById.get(id);
      if (el) out.push(el);
    });
    out.sort((a, b) => (this.paintOrderById.get(a.id) ?? 0) - (this.paintOrderById.get(b.id) ?? 0));
    return out;
  }

  queryPointTopDown(point: { x: number; y: number }, tolerance = 0): ExcalidrawElement[] {
    const ids = this.grid.queryPoint(point.x, point.y, tolerance);
    const out: ExcalidrawElement[] = [];
    for (let i = 0; i < ids.length; i++) {
      const el = this.elementsById.get(ids[i]);
      if (el) out.push(el);
    }
    out.sort((a, b) => (this.paintOrderById.get(b.id) ?? 0) - (this.paintOrderById.get(a.id) ?? 0));
    return out;
  }
}
