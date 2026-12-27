import type { ExcalidrawElement } from '../types/excalidraw';

export interface CachedElementEntry<TBitmap = unknown> {
  key: string;
  bitmap: TBitmap;
  byteEstimate: number;
  lastUsedTick: number;
}

export interface ElementCacheStats {
  size: number;
  hits: number;
  misses: number;
  evictions: number;
  byteEstimate: number;
  hitRate: number;
}

/**
 * Quantizes zoom into coarse LOD buckets (e.g. 0.5, 0.75, 1.0, 1.5, 2.0, 4.0)
 * so smooth zooming does not churn the offscreen element bitmap cache on every wheel tick.
 */
export function getZoomCacheBucket(zoom: number): number {
  const safe = Math.max(0.1, zoom);
  if (safe < 0.35) return 0.25;
  if (safe < 0.65) return 0.5;
  if (safe < 0.88) return 0.75;
  if (safe < 1.25) return 1.0;
  if (safe < 1.75) return 1.5;
  if (safe < 2.5) return 2.0;
  if (safe < 3.5) return 3.0;
  return 4.0;
}

/**
 * Produces a stable invalidation key for an element's rendered RoughJS/text bitmap.
 */
export function buildElementCacheKey(
  el: Pick<
    ExcalidrawElement,
    'id' | 'version' | 'width' | 'height' | 'strokeColor' | 'backgroundColor' | 'text' | 'roughness' | 'opacity'
  >,
  zoom: number,
  theme: 'light' | 'dark'
): string {
  const bucket = getZoomCacheBucket(zoom);
  const w = Math.round(el.width);
  const h = Math.round(el.height);
  const txtLen = el.text ? el.text.length : 0;
  return `${el.id}|v${el.version}|${w}x${h}|${el.strokeColor}|${el.backgroundColor}|r${el.roughness}|o${el.opacity}|t${txtLen}|z${bucket}|${theme}`;
}

/**
 * Bounded LRU cache metadata manager for offscreen RoughJS / text element bitmaps.
 * Keeps memory predictable on 2,000–5,000+ element boards and supports deterministic testing.
 */
export class ElementBitmapCache<TBitmap = unknown> {
  private readonly maxEntries: number;
  private readonly maxBytes: number;
  private readonly map = new Map<string, CachedElementEntry<TBitmap>>();
  private tick = 0;
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private totalBytes = 0;

  constructor(options: { maxEntries?: number; maxBytes?: number } = {}) {
    this.maxEntries = Math.max(16, options.maxEntries ?? 600);
    this.maxBytes = Math.max(1024 * 1024, options.maxBytes ?? 64 * 1024 * 1024);
  }

  get(key: string): TBitmap | null {
    const entry = this.map.get(key);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    this.hits += 1;
    entry.lastUsedTick = ++this.tick;
    // Refresh insertion order for O(1) LRU eviction
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.bitmap;
  }

  set(key: string, bitmap: TBitmap, byteEstimate = 4096): void {
    const existing = this.map.get(key);
    if (existing) {
      this.totalBytes -= existing.byteEstimate;
      this.map.delete(key);
    }

    const safeBytes = Math.max(256, byteEstimate);
    this.map.set(key, {
      key,
      bitmap,
      byteEstimate: safeBytes,
      lastUsedTick: ++this.tick,
    });
    this.totalBytes += safeBytes;

    this.evictIfNeeded();
  }

  invalidateElement(elementId: string): number {
    const prefix = `${elementId}|`;
    let removed = 0;
    for (const [k, entry] of this.map.entries()) {
      if (k.startsWith(prefix)) {
        this.totalBytes -= entry.byteEstimate;
        this.map.delete(k);
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.map.clear();
    this.totalBytes = 0;
  }

  getStats(): ElementCacheStats {
    const total = this.hits + this.misses;
    return {
      size: this.map.size,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      byteEstimate: this.totalBytes,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }

  private evictIfNeeded(): void {
    while (this.map.size > this.maxEntries || this.totalBytes > this.maxBytes) {
      const oldestKey = this.map.keys().next().value as string | undefined;
      if (!oldestKey) break;
      const entry = this.map.get(oldestKey);
      if (entry) {
        this.totalBytes -= entry.byteEstimate;
      }
      this.map.delete(oldestKey);
      this.evictions += 1;
    }
  }
}

/**
 * Bounded LRU cache for compiled `Path2D` instances so steady pan/zoom frames
 * do not re-parse SVG path strings (rounded elbows, jump arcs, squircles, icons).
 */
export class Path2DCache {
  private readonly maxEntries: number;
  private readonly map = new Map<string, Path2D>();
  private hits = 0;
  private misses = 0;

  constructor(maxEntries = 1024) {
    this.maxEntries = Math.max(64, maxEntries);
  }

  get(svgPath: string): Path2D {
    const existing = this.map.get(svgPath);
    if (existing) {
      this.hits += 1;
      this.map.delete(svgPath);
      this.map.set(svgPath, existing);
      return existing;
    }
    this.misses += 1;
    const compiled = new Path2D(svgPath);
    this.map.set(svgPath, compiled);
    if (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value as string | undefined;
      if (oldest) this.map.delete(oldest);
    }
    return compiled;
  }

  clear(): void {
    this.map.clear();
  }

  getStats(): { size: number; hits: number; misses: number } {
    return { size: this.map.size, hits: this.hits, misses: this.misses };
  }
}
