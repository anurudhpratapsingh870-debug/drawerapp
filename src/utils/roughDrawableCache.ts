import type { Drawable } from 'roughjs/bin/core';

/**
 * Bounded LRU cache for pre-generated RoughJS Drawable geometry.
 * Ensures panning and zooming across 500–2,000+ shapes never regenerates
 * RoughJS jitter paths on every animation frame, keeping 60–120fps fluid.
 */
export class RoughDrawableCache {
  private readonly cache = new Map<string, Drawable>();
  private readonly maxEntries: number;
  private hits = 0;
  private misses = 0;

  constructor(maxEntries = 1800) {
    this.maxEntries = Math.max(64, maxEntries);
  }

  getOrCreate(key: string, factory: () => Drawable): Drawable {
    const existing = this.cache.get(key);
    if (existing) {
      // Refresh recency for LRU eviction
      this.cache.delete(key);
      this.cache.set(key, existing);
      this.hits += 1;
      return existing;
    }

    const created = factory();
    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, created);
    this.misses += 1;
    return created;
  }

  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  get size(): number {
    return this.cache.size;
  }

  get stats(): { hits: number; misses: number; size: number } {
    return { hits: this.hits, misses: this.misses, size: this.cache.size };
  }
}

export function buildRoughDrawableKey(parts: Array<string | number | boolean | undefined>): string {
  return parts.map((p) => (p === undefined ? '' : String(p))).join('|');
}
