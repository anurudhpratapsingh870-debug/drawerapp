/**
 * Lightweight stale-while-revalidate (SWR) & in-flight GET deduplication utility.
 * Eliminates duplicate concurrent network fetches (e.g., StrictMode double-mounts
 * or multiple widgets reading `/api/workspace/state` and `/api/workspace/governance`).
 */

interface CacheEntry<T> {
  value: T;
  ts: number;
}

const DEFAULT_TTL_MS = 15_000;

export class SwrRequestCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();

  /** Returns cached value synchronously if present (even if stale). */
  peek<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    return entry ? (entry.value as T) : undefined;
  }

  /**
   * Executes `fetcher` with in-flight deduplication and optional TTL caching.
   * When `freshOnly` is false and a valid entry exists within `ttlMs`, returns
   * immediately with zero network round-trips.
   */
  async fetch<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: { ttlMs?: number; force?: boolean; cacheNull?: boolean }
  ): Promise<T> {
    const ttlMs = options?.ttlMs ?? DEFAULT_TTL_MS;
    const force = options?.force ?? false;

    if (!force) {
      const existing = this.store.get(key);
      if (existing && Date.now() - existing.ts < ttlMs) {
        return existing.value as T;
      }
      const pending = this.inflight.get(key);
      if (pending) {
        return pending as Promise<T>;
      }
    }

    const promise = fetcher()
      .then((value) => {
        if (value !== null && value !== undefined || options?.cacheNull) {
          this.store.set(key, { value, ts: Date.now() });
        }
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  invalidate(prefixOrKey?: string): void {
    if (!prefixOrKey) {
      this.store.clear();
      return;
    }
    for (const k of this.store.keys()) {
      if (k === prefixOrKey || k.startsWith(prefixOrKey)) {
        this.store.delete(k);
      }
    }
  }
}

export const apiSwrCache = new SwrRequestCache();
