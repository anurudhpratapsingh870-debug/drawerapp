import React, { lazy } from 'react';

type PrefetchFn = () => Promise<unknown>;

const prefetchedKeys = new Set<string>();
const inflightPrefetches = new Map<string, Promise<unknown>>();

let versionSkewCallback: ((message: string) => void) | null = null;

/**
 * Registers a non-destructive UI notifier (e.g., CalqueToast) for deploy
 * version-skew chunk errors so users never lose unsaved edits to a hard reload.
 */
export function registerVersionSkewNotifier(cb: (message: string) => void) {
  versionSkewCallback = cb;
}

/**
 * Returns false on data-saver mode or 2G connections so intent prefetching
 * never competes with critical assets or burns metered bandwidth.
 */
export function canPrefetch(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
    return false;
  }
  return true;
}

/**
 * Deduplicated dynamic import prefetcher safe to attach to onPointerEnter,
 * onFocus, or idle callbacks. Swallows network errors silently because the
 * actual click will retry through `lazyWithRetry`.
 */
export function prefetchModule(key: string, factory: PrefetchFn): void {
  if (!canPrefetch()) return;
  if (prefetchedKeys.has(key) || inflightPrefetches.has(key)) return;
  const promise = factory()
    .then(() => {
      prefetchedKeys.add(key);
    })
    .catch(() => {
      // Actual navigation retries with backoff via lazyWithRetry
    })
    .finally(() => {
      inflightPrefetches.delete(key);
    });
  inflightPrefetches.set(key, promise);
}

/**
 * Schedules background prefetch work during browser idle slices with a safe
 * timeout fallback on browsers without requestIdleCallback (Safari).
 */
export function scheduleIdlePrefetch(
  tasks: Array<{ key: string; factory: PrefetchFn }>,
  timeoutMs = 2500
): () => void {
  if (typeof window === 'undefined' || !canPrefetch()) return () => {};
  let cancelled = false;
  const run = () => {
    if (cancelled) return;
    for (const task of tasks) {
      prefetchModule(task.key, task.factory);
    }
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(run, { timeout: timeoutMs });
    return () => {
      cancelled = true;
      win.cancelIdleCallback?.(id);
    };
  }
  const timer = window.setTimeout(run, 1200);
  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /dynamically imported module|loading chunk|failed to fetch|importing a module script failed/i.test(
    msg
  );
}

/**
 * Resilient React.lazy wrapper with exponential backoff retries.
 * On persistent chunk failure (typically a deploy version skew), notifies
 * the registered toast handler instead of forcibly wiping unsaved work.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 3,
  baseDelayMs = 600
): React.LazyExoticComponent<T> {
  return lazy(
    () =>
      new Promise<{ default: T }>((resolve, reject) => {
        const attempt = (remaining: number, step: number) => {
          factory()
            .then(resolve)
            .catch((err: unknown) => {
              if (remaining > 0) {
                const wait = Math.min(3000, baseDelayMs * Math.pow(1.6, step));
                setTimeout(() => attempt(remaining - 1, step + 1), wait);
                return;
              }
              if (isChunkLoadError(err) && versionSkewCallback) {
                versionSkewCallback(
                  'A new version of Calque is available. Save your work and reload when ready.'
                );
              }
              reject(err);
            });
        };
        attempt(retries, 0);
      })
  );
}

/**
 * Central intent-prefetch registry for workspace routes & studios.
 * Calling `prefetchRouteChunk(routeKey)` on pointer-enter or focus ensures
 * switching tabs/studios feels instantaneous without inflating initial boot JS.
 */
export const ROUTE_PREFETCHERS: Record<string, PrefetchFn> = {
  'app-home': () => import('../components/pages/WorkspaceHomePage'),
  'app-ai': () => import('../components/pages/WorkspaceAiPage'),
  'app-files': () => import('../components/pages/WorkspaceFilesPage'),
  'app-projects': () => import('../components/pages/WorkspaceProjectsPage'),
  'app-templates': () => import('../components/pages/WorkspaceTemplatesPage'),
  'app-library': () => import('../components/pages/WorkspaceLibraryPage'),
  'app-styles': () => import('../components/pages/WorkspaceStylesPage'),
  'app-integrations': () => import('../components/pages/WorkspaceIntegrationsPage'),
  'app-settings': () => import('../components/pages/WorkspaceSettingsPage'),
  'studio-plan': () => import('../components/plan/PlanStudioApp'),
  'studio-frame': () => import('../components/frame/FrameStudioApp'),
  'studio-flow': () => import('../components/flow/FlowStudioApp'),
  'studio-atlas': () => import('../components/atlas/AtlasStudioApp'),
  'studio-deck': () => import('../components/deck/DeckStudioApp'),
  'studio-whiteboard': () => import('../components/WhiteboardEditor'),
  'editor-schema': () => import('../studios/schema/SchemaEditor'),
  'editor-sketch': () => import('../studios/sketch/SketchEditor'),
  'editor-workshop': () => import('../studios/workshop/WorkshopEditor'),
  'shell-schema': () => import('../components/shells/ArchitectWorkbenchShell'),
  'shell-sketch': () => import('../components/shells/SketchDesignShell'),
  'shell-workshop': () => import('../components/shells/WorkshopBoardShell'),
  'command-palette': () => import('../components/UnifiedCommandPalette'),
};

export function prefetchRouteChunk(routeKey: string): void {
  const fn = ROUTE_PREFETCHERS[routeKey];
  if (fn) prefetchModule(routeKey, fn);
}
